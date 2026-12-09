"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { useI18n } from "@/contexts/i18n-context";
import {
  useRealtime,
  type WorkspaceChatMessage,
} from "@/contexts/realtime-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { apiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  Loader2Icon,
  MessageSquareIcon,
  SendIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";

interface MessagesResponse {
  items: WorkspaceChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

function renderContentWithMentions(content: string) {
  const parts = content.split(/(@[a-zA-Z0-9._-]{2,64})/g);
  return parts.map((part, idx) =>
    /^@[a-zA-Z0-9._-]{2,64}$/.test(part) ? (
      <span
        key={idx}
        className="rounded bg-purple-500/15 px-1 py-0.5 font-semibold text-purple-700 dark:text-purple-300"
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function WorkspaceChatContent() {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const { tr, t, locale } = useI18n();
  const { confirm, toast } = useFeedback();
  const {
    isLive,
    onlineUserIds,
    lastSeenByUserId,
    clearUnreadChat,
    sendChatMessage,
    deleteChatMessage,
    emitTyping,
    subscribeChat,
    subscribeTyping,
  } = useRealtime();

  const searchParams = useSearchParams();
  const highlightMessageId = searchParams.get("messageId");
  const workspaceId = currentWorkspace?.id;

  const [messages, setMessages] = useState<WorkspaceChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);
  const [showMembersDrawer, setShowMembersDrawer] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);

  const members = useMemo(
    () => (currentWorkspace?.members || []).filter((m) => m.status === "active" && m.user),
    [currentWorkspace?.members]
  );

  const currentMemberRole = !user?.id || !currentWorkspace
    ? null
    : currentWorkspace.ownerId === user.id
      ? "owner"
      : members.find((m) => m.userId === user.id)?.role || "member";

  const canModerate =
    currentMemberRole === "owner" ||
    currentMemberRole === "admin" ||
    user?.role === "SUPERADMIN";

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  }, []);

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    void (async () => {
      setIsLoading(true);
      clearUnreadChat();
      try {
        const res = await apiClient.get<MessagesResponse>(
          `/workspaces/${workspaceId}/chat/messages`,
          { limit: 50 }
        );
        if (!cancelled) {
          setMessages(res?.items || []);
          setNextCursor(res?.nextCursor || null);
          setHasMore(Boolean(res?.hasMore));
          if (highlightMessageId) {
            requestAnimationFrame(() => {
              const target = document.getElementById(`msg-${highlightMessageId}`);
              target?.scrollIntoView({ behavior: "smooth", block: "center" });
            });
          } else {
            scrollToBottom();
          }
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : tr("Không thể tải lịch sử trò chuyện.", "Failed to load chat history.")
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [workspaceId, clearUnreadChat, highlightMessageId, scrollToBottom, toast, tr]);

  useEffect(() => {
    if (!workspaceId) return;
    return subscribeChat((evt) => {
      if (evt.workspaceId !== workspaceId) return;
      if (evt.action === "created" && evt.message) {
        const incoming = evt.message;
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
        clearUnreadChat();
        const el = scrollContainerRef.current;
        const nearBottom =
          !el || el.scrollHeight - el.scrollTop - el.clientHeight < 140;
        if (nearBottom || incoming.userId === user?.id) {
          scrollToBottom();
        }
      } else if (evt.action === "deleted") {
        setMessages((prev) => prev.filter((m) => m.id !== evt.messageId));
      }
    });
  }, [workspaceId, subscribeChat, clearUnreadChat, scrollToBottom, user?.id]);

  useEffect(() => {
    if (!workspaceId) return;
    const expiryMap = new Map<string, ReturnType<typeof setTimeout>>();
    const unsub = subscribeTyping((evt) => {
      if (evt.workspaceId !== workspaceId || evt.userId === user?.id) return;
      const existingTimer = expiryMap.get(evt.userId);
      if (existingTimer) clearTimeout(existingTimer);

      if (evt.isTyping) {
        setTypingUserIds((prev) =>
          prev.includes(evt.userId) ? prev : [...prev, evt.userId]
        );
        const timeout = setTimeout(() => {
          expiryMap.delete(evt.userId);
          setTypingUserIds((prev) => prev.filter((id) => id !== evt.userId));
        }, 3500);
        expiryMap.set(evt.userId, timeout);
      } else {
        expiryMap.delete(evt.userId);
        setTypingUserIds((prev) => prev.filter((id) => id !== evt.userId));
      }
    });

    return () => {
      unsub();
      expiryMap.forEach((timer) => clearTimeout(timer));
      expiryMap.clear();
    };
  }, [workspaceId, subscribeTyping, user?.id]);

  const handleLoadOlder = async () => {
    if (!workspaceId || !nextCursor || isLoadingOlder) return;
    setIsLoadingOlder(true);
    try {
      const res = await apiClient.get<MessagesResponse>(
        `/workspaces/${workspaceId}/chat/messages`,
        { cursor: nextCursor, limit: 50 }
      );
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = (res?.items || []).filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
      setNextCursor(res?.nextCursor || null);
      setHasMore(Boolean(res?.hasMore));
    } catch {
      toast.error(tr("Không thể tải tin nhắn cũ hơn.", "Could not load older messages."));
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const mentionCandidates = useMemo(() => {
    const match = draft.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    if (!match) return [];
    const query = match[1].toLowerCase();
    return members
      .filter((member) => member.user && member.user.id !== user?.id)
      .map((member) => {
        const u = member.user!;
        const handle = (u.username || u.email.split("@")[0] || "").trim();
        return {
          id: u.id,
          name: u.name || u.email,
          email: u.email,
          handle,
        };
      })
      .filter(
        (c) =>
          c.handle &&
          (!query ||
            c.handle.toLowerCase().includes(query) ||
            c.name.toLowerCase().includes(query) ||
            c.email.toLowerCase().includes(query))
      )
      .slice(0, 6);
  }, [draft, members, user?.id]);

  const applyMention = (handle: string) => {
    setDraft((prev) => prev.replace(/(^|\s)@[a-zA-Z0-9._-]*$/, `$1@${handle} `));
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!workspaceId) return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1500 && val.trim()) {
      lastTypingEmitRef.current = now;
      emitTyping(workspaceId, true);
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      emitTyping(workspaceId, false);
    }, 2000);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!workspaceId || !draft.trim() || isSending) return;
    const content = draft.trim();
    setIsSending(true);
    setDraft("");
    emitTyping(workspaceId, false);
    try {
      const created = await sendChatMessage(workspaceId, content);
      setMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created]
      );
      scrollToBottom();
    } catch (err) {
      setDraft(content);
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể gửi tin nhắn.", "Could not send message.")
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!workspaceId) return;
    const ok = await confirm({
      title: tr("Xóa tin nhắn", "Delete message"),
      description: tr(
        "Bạn có chắc muốn xóa tin nhắn này khỏi kênh thảo luận chung?",
        "Are you sure you want to delete this message from the workspace chat?"
      ),
      confirmLabel: tr("Xóa", "Delete"),
      variant: "destructive",
    });
    if (!ok) return;

    try {
      await deleteChatMessage(workspaceId, messageId);
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa tin nhắn.", "Could not delete message.")
      );
    }
  };

  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);
  const onlineMembers = members.filter((m) => onlineSet.has(m.userId));
  const offlineMembers = members.filter((m) => !onlineSet.has(m.userId));

  const typingNames = typingUserIds
    .map((id) => {
      const m = members.find((item) => item.userId === id);
      return m?.user?.name || m?.user?.email?.split("@")[0] || tr("Ai đó", "Someone");
    })
    .slice(0, 3);

  const memberListContent = (
    <div className="space-y-4">
      <div>
        <h4 className="px-2 text-[11px] font-bold uppercase tracking-wider text-emerald-600 mb-2">
          {tr("Đang hoạt động", "Online")} ({onlineMembers.length})
        </h4>
        <div className="space-y-1">
          {onlineMembers.map((m) => {
            const name = m.user?.name || m.user?.email || "User";
            return (
              <div
                key={m.userId}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs hover:bg-muted/50"
              >
                <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-[10px] font-bold text-white">
                  {name.slice(0, 2).toUpperCase()}
                  <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
                </span>
                <span className="truncate font-medium text-foreground">{name}</span>
              </div>
            );
          })}
          {onlineMembers.length === 0 && (
            <p className="px-2 text-xs text-muted-foreground">
              {tr("Chưa có thành viên online", "No online members")}
            </p>
          )}
        </div>
      </div>

      <div>
        <h4 className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
          {tr("Ngoại tuyến", "Offline")} ({offlineMembers.length})
        </h4>
        <div className="space-y-1">
          {offlineMembers.map((m) => {
            const name = m.user?.name || m.user?.email || "User";
            const lastSeen = lastSeenByUserId[m.userId];
            return (
              <div
                key={m.userId}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs opacity-75"
              >
                <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                  {name.slice(0, 2).toUpperCase()}
                  <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-muted-foreground/40 ring-2 ring-background" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{name}</p>
                  {lastSeen && (
                    <p className="truncate text-[10px] text-muted-foreground">
                      {new Date(lastSeen).toLocaleTimeString(
                        locale === "vi" ? "vi-VN" : "en-US",
                        { hour: "2-digit", minute: "2-digit" }
                      )}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <DashboardHeader
        breadcrumbs={[
          { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
          { label: t("nav.chat") },
        ]}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowMembersDrawer((prev) => !prev)}
            className="lg:hidden gap-1.5 text-xs"
          >
            <UsersIcon className="size-3.5" />
            <span>{onlineMembers.length}</span>
          </Button>
        }
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: General Chat Stream */}
        <div className="flex flex-1 flex-col min-w-0 min-h-0">
          <div className="flex items-center justify-between border-b bg-card/50 px-4 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex size-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600 shrink-0">
                <MessageSquareIcon className="size-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold truncate">
                  {tr("Kênh thảo luận chung", "General Chat")} —{" "}
                  {currentWorkspace?.name || "Workspace"}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {tr(
                    "Gõ @ để nhắc đến thành viên trong workspace",
                    "Type @ to mention any workspace member"
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                  isLive
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-amber-500/10 text-amber-600"
                )}
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full",
                    isLive ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  )}
                />
                {isLive ? "WebSocket Live" : tr("Đang kết nối lại...", "Reconnecting...")}
              </span>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-muted/10"
          >
            {hasMore && (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleLoadOlder}
                  disabled={isLoadingOlder}
                  className="text-xs h-7"
                >
                  {isLoadingOlder && <Loader2Icon className="size-3 animate-spin mr-1.5" />}
                  {tr("Tải tin nhắn cũ hơn", "Load older messages")}
                </Button>
              </div>
            )}

            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2Icon className="size-6 animate-spin text-purple-600" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center text-muted-foreground gap-2">
                <MessageSquareIcon className="size-8 opacity-30" />
                <p className="text-sm font-medium">
                  {tr("Chưa có tin nhắn nào.", "No messages yet.")}
                </p>
                <p className="text-xs">
                  {tr(
                    "Hãy bắt đầu cuộc trò chuyện chung cho workspace này!",
                    "Start a conversation for this workspace!"
                  )}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.userId === user?.id;
                const displayName = msg.user?.name || msg.user?.email || "User";
                const canDelete = isMine || canModerate;
                const isHighlighted = highlightMessageId === msg.id;

                return (
                  <div
                    id={`msg-${msg.id}`}
                    key={msg.id}
                    className={cn(
                      "flex items-end gap-2.5 group",
                      isMine ? "flex-row-reverse" : "flex-row"
                    )}
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[10px] font-bold text-white">
                      {displayName.slice(0, 2).toUpperCase()}
                    </span>
                    <div
                      className={cn(
                        "max-w-[78%] sm:max-w-[68%] space-y-1",
                        isMine ? "items-end text-right" : "items-start text-left"
                      )}
                    >
                      <div
                        className={cn(
                          "flex items-center gap-2 text-[11px] text-muted-foreground",
                          isMine && "justify-end"
                        )}
                      >
                        <span className="font-semibold text-foreground/90">
                          {displayName}
                        </span>
                        <span>
                          {new Date(msg.createdAt).toLocaleTimeString(
                            locale === "vi" ? "vi-VN" : "en-US",
                            { hour: "2-digit", minute: "2-digit" }
                          )}
                        </span>
                      </div>
                      <div
                        className={cn(
                          "relative rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words shadow-2xs border",
                          isMine
                            ? "bg-purple-600/10 border-purple-500/20 text-foreground"
                            : "bg-card border-border text-foreground",
                          isHighlighted && "ring-2 ring-purple-500"
                        )}
                      >
                        {renderContentWithMentions(msg.content)}
                      </div>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteMessage(msg.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-rose-600 transition-opacity cursor-pointer"
                        title={tr("Xóa tin nhắn", "Delete message")}
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Typing indicator + Composer */}
          <div className="border-t bg-card p-3 space-y-2 relative">
            {typingNames.length > 0 && (
              <p className="text-[11px] text-muted-foreground italic px-1">
                {typingNames.join(", ")}{" "}
                {tr("đang nhập...", typingNames.length > 1 ? "are typing..." : "is typing...")}
              </p>
            )}

            {mentionCandidates.length > 0 && (
              <div className="absolute bottom-full left-3 right-3 mb-1 rounded-xl border bg-popover p-1.5 shadow-lg z-20 max-h-44 overflow-y-auto">
                {mentionCandidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => applyMention(c.handle)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs hover:bg-muted cursor-pointer text-left"
                  >
                    <span className="font-medium truncate">{c.name}</span>
                    <span className="text-[11px] text-purple-600 font-mono">
                      @{c.handle}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSend} className="flex items-end gap-2">
              <textarea
                rows={1}
                value={draft}
                onChange={(e) => handleDraftChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={tr(
                  "Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)",
                  "Type a message... (Enter to send, Shift+Enter for newline)"
                )}
                className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-purple-600 max-h-28"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!draft.trim() || isSending || !workspaceId}
                className="h-9 px-3.5 bg-purple-600 hover:bg-purple-700 text-white gap-1.5 shrink-0"
              >
                {isSending ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <SendIcon className="size-3.5" />
                )}
                <span className="hidden sm:inline">{tr("Gửi", "Send")}</span>
              </Button>
            </form>
          </div>
        </div>

        {/* Right: Online / Offline Members Column */}
        <aside
          className={cn(
            "w-64 shrink-0 border-l bg-card/40 overflow-y-auto p-3",
            showMembersDrawer
              ? "fixed right-0 top-16 bottom-0 z-30 bg-background shadow-xl lg:static lg:shadow-none"
              : "hidden lg:block"
          )}
        >
          {memberListContent}
        </aside>
      </div>
    </>
  );
}

export default function WorkspaceChatPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-muted-foreground">
          Loading chat...
        </div>
      }
    >
      <WorkspaceChatContent />
    </Suspense>
  );
}
