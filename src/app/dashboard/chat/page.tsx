"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";
import {
  useRealtime,
  type ChatImageAttachment,
  type ChatTaskReference,
  type WorkspaceChatMessage,
} from "@/contexts/realtime-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { apiClient } from "@/lib/api-client";
import {
  detectComposerTrigger,
  normalizeSearchText,
  replaceComposerTrigger,
} from "@/lib/chat-composer";
import { cn } from "@/lib/utils";
import type { Activity, ActivityPriority } from "@/types/activity";
import {
  ArrowRightIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClipboardListIcon,
  ImagePlusIcon,
  ListPlusIcon,
  Loader2Icon,
  MessageSquareIcon,
  PinIcon,
  PinOffIcon,
  SearchIcon,
  SendIcon,
  Trash2Icon,
  UsersIcon,
  XIcon,
} from "lucide-react";

interface MessagesResponse {
  items: WorkspaceChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

interface UploadFileResponse {
  url: string;
  file?: {
    originalName?: string;
    mimeType?: string;
    size?: number;
  };
}

const MAX_IMAGES_PER_MESSAGE = 5;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_TASKS_PER_MESSAGE = 10;

const PRIORITY_DOT_COLOR: Record<string, string> = {
  urgent: "bg-red-500",
  high: "bg-amber-500",
  medium: "bg-blue-500",
  low: "bg-slate-400",
};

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
  const router = useRouter();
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
    togglePinChatMessage,
    emitTyping,
    subscribeChat,
    subscribeTyping,
    subscribeActivity,
  } = useRealtime();

  const searchParams = useSearchParams();
  const highlightMessageId = searchParams.get("messageId");
  const workspaceId = currentWorkspace?.id;

  const [messages, setMessages] = useState<WorkspaceChatMessage[]>([]);
  const [pinnedMessages, setPinnedMessages] = useState<WorkspaceChatMessage[]>([]);
  const [pinnedExpanded, setPinnedExpanded] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [draft, setDraft] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [dismissedTriggerKey, setDismissedTriggerKey] = useState<string | null>(
    null
  );

  const [pendingImages, setPendingImages] = useState<ChatImageAttachment[]>([]);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<ChatTaskReference[]>([]);
  const [workspaceTasks, setWorkspaceTasks] = useState<Activity[]>([]);
  const [previewImage, setPreviewImage] = useState<ChatImageAttachment | null>(
    null
  );

  // Create Task from Chat Message dialog state
  const [taskModalMessage, setTaskModalMessage] =
    useState<WorkspaceChatMessage | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStageId, setTaskStageId] = useState("");
  const [taskPriority, setTaskPriority] = useState<ActivityPriority>("medium");
  const [isCreatingTask, setIsCreatingTask] = useState(false);

  const [typingUserIds, setTypingUserIds] = useState<string[]>([]);
  const [showMembersDrawer, setShowMembersDrawer] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);

  const members = useMemo(
    () =>
      (currentWorkspace?.members || []).filter(
        (m) => m.status === "active" && m.user
      ),
    [currentWorkspace?.members]
  );

  const stages = useMemo(
    () =>
      [...(currentWorkspace?.stages || [])].sort(
        (a, b) => a.position - b.position
      ),
    [currentWorkspace?.stages]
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

  const focusMessageById = useCallback((id: string) => {
    requestAnimationFrame(() => {
      const target = document.getElementById(`msg-${id}`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  const loadWorkspaceTasks = useCallback(async (wsId: string) => {
    try {
      const data = await apiClient.get<Activity[]>("/activities", {
        workspaceId: wsId,
        includeSubTasks: true,
      });
      setWorkspaceTasks(Array.isArray(data) ? data : []);
    } catch {
      // Ignored: slash command still degrades gracefully if empty
    }
  }, []);

  const loadMessages = useCallback(
    async (wsId: string, searchTerm?: string) => {
      const trimmedSearch = searchTerm?.trim() || undefined;
      const res = await apiClient.get<MessagesResponse>(
        `/workspaces/${wsId}/chat/messages`,
        { limit: 50, ...(trimmedSearch ? { search: trimmedSearch } : {}) }
      );
      return res;
    },
    []
  );

  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    void (async () => {
      setIsLoading(true);
      clearUnreadChat();
      try {
        const [res, pinned] = await Promise.all([
          loadMessages(workspaceId),
          apiClient
            .get<WorkspaceChatMessage[]>(
              `/workspaces/${workspaceId}/chat/pinned`
            )
            .catch(() => [] as WorkspaceChatMessage[]),
          loadWorkspaceTasks(workspaceId),
        ]);
        if (!cancelled) {
          setMessages(res?.items || []);
          setNextCursor(res?.nextCursor || null);
          setHasMore(Boolean(res?.hasMore));
          setPinnedMessages(Array.isArray(pinned) ? pinned : []);
          if (highlightMessageId) {
            focusMessageById(highlightMessageId);
          } else {
            scrollToBottom();
          }
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : tr(
                  "Không thể tải lịch sử trò chuyện.",
                  "Failed to load chat history."
                )
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    workspaceId,
    clearUnreadChat,
    highlightMessageId,
    scrollToBottom,
    focusMessageById,
    loadWorkspaceTasks,
    loadMessages,
    toast,
    tr,
  ]);

  // Debounced server-side chat search when searchOpen is active
  useEffect(() => {
    if (!workspaceId || !searchOpen) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await loadMessages(workspaceId, searchQuery);
          if (!cancelled) {
            setMessages(res?.items || []);
            setNextCursor(res?.nextCursor || null);
            setHasMore(Boolean(res?.hasMore));
          }
        } catch {
          // Ignored
        }
      })();
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [workspaceId, searchOpen, searchQuery, loadMessages]);

  useEffect(() => {
    if (!workspaceId) return;
    return subscribeActivity((evt) => {
      if (
        evt.workspaceId === workspaceId &&
        (evt.action === "created" ||
          evt.action === "updated" ||
          evt.action === "moved" ||
          evt.action === "deleted")
      ) {
        void loadWorkspaceTasks(workspaceId);
      }
    });
  }, [workspaceId, subscribeActivity, loadWorkspaceTasks]);

  useEffect(() => {
    if (!workspaceId) return;
    return subscribeChat((evt) => {
      if (evt.workspaceId !== workspaceId) return;
      if (evt.action === "created" && evt.message) {
        const incoming = evt.message;
        if (!searchQuery.trim()) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
        }
        clearUnreadChat();
        const el = scrollContainerRef.current;
        const nearBottom =
          !el || el.scrollHeight - el.scrollTop - el.clientHeight < 140;
        if (nearBottom || incoming.userId === user?.id) {
          scrollToBottom();
        }
      } else if (evt.action === "deleted") {
        setMessages((prev) => prev.filter((m) => m.id !== evt.messageId));
        setPinnedMessages((prev) => prev.filter((m) => m.id !== evt.messageId));
      } else if (evt.action === "pinned") {
        const nextPinned = Boolean(evt.isPinned);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === evt.messageId ? { ...m, isPinned: nextPinned } : m
          )
        );
        setPinnedMessages((prev) => {
          if (!nextPinned) {
            return prev.filter((m) => m.id !== evt.messageId);
          }
          if (!evt.message) return prev;
          const without = prev.filter((m) => m.id !== evt.messageId);
          return [evt.message, ...without].slice(0, 10);
        });
      }
    });
  }, [
    workspaceId,
    searchQuery,
    subscribeChat,
    clearUnreadChat,
    scrollToBottom,
    user?.id,
  ]);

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
      const trimmedSearch = searchQuery.trim() || undefined;
      const res = await apiClient.get<MessagesResponse>(
        `/workspaces/${workspaceId}/chat/messages`,
        {
          cursor: nextCursor,
          limit: 50,
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
        }
      );
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = (res?.items || []).filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
      setNextCursor(res?.nextCursor || null);
      setHasMore(Boolean(res?.hasMore));
    } catch {
      toast.error(
        tr("Không thể tải tin nhắn cũ hơn.", "Could not load older messages.")
      );
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);

  const activeTrigger = useMemo(
    () => detectComposerTrigger(draft, cursorPos),
    [draft, cursorPos]
  );

  const triggerKey = activeTrigger
    ? `${activeTrigger.kind}:${activeTrigger.startIndex}`
    : null;
  const isTriggerDismissed = Boolean(
    triggerKey && dismissedTriggerKey === triggerKey
  );

  const mentionCandidates = useMemo(() => {
    if (!activeTrigger || activeTrigger.kind !== "@" || isTriggerDismissed) {
      return [];
    }
    const query = normalizeSearchText(activeTrigger.query);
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
          isOnline: onlineSet.has(u.id),
        };
      })
      .filter((c) => {
        if (!c.handle) return false;
        if (!query) return true;
        return (
          normalizeSearchText(c.handle).includes(query) ||
          normalizeSearchText(c.name).includes(query) ||
          normalizeSearchText(c.email).includes(query)
        );
      })
      .slice(0, 8);
  }, [activeTrigger, isTriggerDismissed, members, user?.id, onlineSet]);

  const taskCandidates = useMemo(() => {
    if (!activeTrigger || activeTrigger.kind !== "/" || isTriggerDismissed) {
      return [];
    }
    const query = normalizeSearchText(activeTrigger.query);
    return workspaceTasks
      .filter((task) => {
        if (!query) return true;
        return (
          normalizeSearchText(task.name).includes(query) ||
          normalizeSearchText(task.stage?.title || "").includes(query)
        );
      })
      .slice(0, 8);
  }, [activeTrigger, isTriggerDismissed, workspaceTasks]);

  const activeSuggestionsCount =
    activeTrigger?.kind === "@"
      ? mentionCandidates.length
      : activeTrigger?.kind === "/"
        ? taskCandidates.length
        : 0;

  const safeSuggestionIndex =
    activeSuggestionsCount > 0
      ? Math.min(activeSuggestionIndex, activeSuggestionsCount - 1)
      : 0;

  const applyMention = (handle: string) => {
    if (!activeTrigger || activeTrigger.kind !== "@") return;
    const { nextText, nextCursor } = replaceComposerTrigger(
      draft,
      activeTrigger,
      `@${handle} `
    );
    setDraft(nextText);
    setCursorPos(nextCursor);
    setActiveSuggestionIndex(0);
    setDismissedTriggerKey(null);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const applyTaskSuggestion = (task: Activity) => {
    if (!activeTrigger || activeTrigger.kind !== "/") return;
    const { nextText, nextCursor } = replaceComposerTrigger(
      draft,
      activeTrigger,
      `/${task.name} `
    );
    setDraft(nextText);
    setCursorPos(nextCursor);
    setActiveSuggestionIndex(0);
    setDismissedTriggerKey(null);
    setSelectedTasks((prev) => {
      if (prev.some((item) => item.id === task.id)) return prev;
      if (prev.length >= MAX_TASKS_PER_MESSAGE) return prev;
      return [
        ...prev,
        {
          id: task.id,
          name: task.name,
          priority: task.priority ?? null,
          status: task.status,
          stageTitle: task.stage?.title ?? null,
          stageColor: task.stage?.color ?? null,
        },
      ];
    });
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const uploadImageFiles = async (files: File[]) => {
    if (!workspaceId || files.length === 0) return;

    const remainingSlots = MAX_IMAGES_PER_MESSAGE - pendingImages.length;
    if (remainingSlots <= 0) {
      toast.error(
        tr(
          `Mỗi tin nhắn chỉ đính kèm tối đa ${MAX_IMAGES_PER_MESSAGE} ảnh.`,
          `Maximum ${MAX_IMAGES_PER_MESSAGE} images per message.`
        )
      );
      return;
    }

    const candidates = files.slice(0, remainingSlots);
    const validFiles: File[] = [];
    for (const file of candidates) {
      if (!file.type.startsWith("image/")) {
        toast.error(
          tr(
            `"${file.name}" không phải tệp hình ảnh hợp lệ.`,
            `"${file.name}" is not a valid image file.`
          )
        );
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(
          tr(
            `Ảnh "${file.name}" vượt quá giới hạn 10 MB.`,
            `Image "${file.name}" exceeds 10 MB limit.`
          )
        );
        continue;
      }
      validFiles.push(file);
    }
    if (validFiles.length === 0) return;

    setIsUploadingImages(true);
    try {
      const uploadedList = await Promise.all(
        validFiles.map(async (file) => {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("workspaceId", workspaceId);
          formData.append("folder", "chat");
          const res = await apiClient.upload<UploadFileResponse>(
            "/upload/file",
            formData
          );
          return {
            url: res.url,
            name: res.file?.originalName || file.name,
            mimeType: res.file?.mimeType || file.type,
            size: res.file?.size ?? file.size,
          } satisfies ChatImageAttachment;
        })
      );

      setPendingImages((prev) =>
        [...prev, ...uploadedList].slice(0, MAX_IMAGES_PER_MESSAGE)
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể tải ảnh lên.", "Could not upload image.")
      );
    } finally {
      setIsUploadingImages(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (picked.length > 0) {
      void uploadImageFiles(picked);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const clipboardFiles = Array.from(e.clipboardData?.files || []).filter(
      (f) => f.type.startsWith("image/")
    );
    if (clipboardFiles.length > 0) {
      e.preventDefault();
      void uploadImageFiles(clipboardFiles);
    }
  };

  const handleDraftChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const nextCursor = e.target.selectionStart ?? val.length;
    setDraft(val);
    setCursorPos(nextCursor);
    setActiveSuggestionIndex(0);
    setDismissedTriggerKey(null);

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

  const canSubmit =
    Boolean(workspaceId) &&
    !isSending &&
    !isUploadingImages &&
    (Boolean(draft.trim()) || pendingImages.length > 0 || selectedTasks.length > 0);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSubmit || !workspaceId) return;

    const content = draft.trim();
    const attachmentsSnapshot = [...pendingImages];
    const tasksSnapshot = [...selectedTasks];

    setIsSending(true);
    setDraft("");
    setCursorPos(0);
    setPendingImages([]);
    setSelectedTasks([]);
    setDismissedTriggerKey(null);
    emitTyping(workspaceId, false);

    try {
      const created = await sendChatMessage(workspaceId, {
        content,
        attachments: attachmentsSnapshot,
        taskIds: tasksSnapshot.map((item) => item.id),
      });
      if (!searchQuery.trim()) {
        setMessages((prev) =>
          prev.some((m) => m.id === created.id) ? prev : [...prev, created]
        );
      }
      scrollToBottom();
    } catch (err) {
      setDraft(content);
      setPendingImages(attachmentsSnapshot);
      setSelectedTasks(tasksSnapshot);
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể gửi tin nhắn.", "Could not send message.")
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (activeSuggestionsCount > 0 && activeTrigger) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveSuggestionIndex((prev) => (prev + 1) % activeSuggestionsCount);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveSuggestionIndex(
          (prev) => (prev - 1 + activeSuggestionsCount) % activeSuggestionsCount
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        if (activeTrigger.kind === "@") {
          const picked = mentionCandidates[safeSuggestionIndex];
          if (picked) applyMention(picked.handle);
        } else {
          const picked = taskCandidates[safeSuggestionIndex];
          if (picked) applyTaskSuggestion(picked);
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDismissedTriggerKey(triggerKey);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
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
      setPinnedMessages((prev) => prev.filter((m) => m.id !== messageId));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa tin nhắn.", "Could not delete message.")
      );
    }
  };

  const handleTogglePin = async (msg: WorkspaceChatMessage) => {
    if (!workspaceId) return;
    try {
      const updated = await togglePinChatMessage(workspaceId, msg.id);
      toast.success(
        updated.isPinned
          ? tr("Đã ghim tin nhắn.", "Message pinned.")
          : tr("Đã bỏ ghim tin nhắn.", "Message unpinned.")
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể cập nhật trạng thái ghim.", "Could not update pin state.")
      );
    }
  };

  const openCreateTaskFromMessage = (msg: WorkspaceChatMessage) => {
    const author = msg.user?.name || msg.user?.email || "User";
    const cleaned = msg.content.trim();
    const defaultTitle = cleaned
      ? cleaned.split("\n")[0].slice(0, 120)
      : tr(`Task từ tin nhắn của ${author}`, `Task from ${author}'s message`);

    const imageLines = (msg.metadata?.images || [])
      .map((img) => `- ${img.name || "Image"}: ${img.url}`)
      .join("\n");
    const fullDescription = [
      cleaned || tr("Được tạo từ kênh thảo luận chung.", "Created from workspace chat."),
      imageLines ? `\n${tr("Ảnh đính kèm", "Images")}:\n${imageLines}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    setTaskTitle(defaultTitle);
    setTaskDescription(fullDescription);
    setTaskStageId(stages[0]?.id || "");
    setTaskPriority("medium");
    setTaskModalMessage(msg);
  };

  const handleCreateTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !taskTitle.trim() || isCreatingTask) return;

    setIsCreatingTask(true);
    try {
      const created = await apiClient.post<Activity>("/activities", {
        workspaceId,
        name: taskTitle.trim(),
        description: taskDescription.trim() || undefined,
        type: "task",
        priority: taskPriority,
        stageId: taskStageId || undefined,
      });
      setTaskModalMessage(null);
      toast.info(
        tr(`Đã tạo công việc "${created.name}"`, `Created task "${created.name}"`),
        {
          label: tr("Mở công việc", "Open task"),
          onClick: () =>
            router.push(`/dashboard?taskId=${encodeURIComponent(created.id)}&tab=details`),
        }
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể tạo công việc.", "Could not create task.")
      );
    } finally {
      setIsCreatingTask(false);
    }
  };

  const onlineMembers = members.filter((m) => onlineSet.has(m.userId));
  const offlineMembers = members.filter((m) => !onlineSet.has(m.userId));

  const typingNames = typingUserIds
    .map((id) => {
      const m = members.find((item) => item.userId === id);
      return (
        m?.user?.name || m?.user?.email?.split("@")[0] || tr("Ai đó", "Someone")
      );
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
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant={searchOpen ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                if (searchOpen) {
                  setSearchQuery("");
                }
                setSearchOpen((prev) => !prev);
              }}
              className="gap-1.5 text-xs h-8"
              title={tr("Tìm kiếm tin nhắn", "Search messages")}
            >
              <SearchIcon className="size-3.5" />
              <span className="hidden sm:inline">{t("common.search")}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowMembersDrawer((prev) => !prev)}
              className="lg:hidden gap-1.5 text-xs h-8"
            >
              <UsersIcon className="size-3.5" />
              <span>{onlineMembers.length}</span>
            </Button>
          </div>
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
                <p className="text-[11px] text-muted-foreground truncate">
                  {tr(
                    "Gõ @ để nhắc thành viên, / để tìm & gắn task, hoặc dán/chọn ảnh để gửi",
                    "Type @ to mention members, / to attach tasks, or paste/upload images"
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
                {isLive
                  ? "WebSocket Live"
                  : tr("Đang kết nối lại...", "Reconnecting...")}
              </span>
            </div>
          </div>

          {/* Search Bar */}
          {searchOpen && (
            <div className="flex items-center gap-2 border-b bg-muted/30 px-4 py-2">
              <SearchIcon className="size-3.5 text-muted-foreground shrink-0" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr(
                  "Tìm kiếm theo nội dung tin nhắn...",
                  "Search message history..."
                )}
                className="h-8 text-xs bg-background"
                autoFocus
              />
              {searchQuery && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                  className="h-7 px-2 text-xs"
                >
                  <XIcon className="size-3.5" />
                </Button>
              )}
            </div>
          )}

          {/* Pinned Messages Banner */}
          {pinnedMessages.length > 0 && (
            <div className="border-b bg-amber-500/5 px-4 py-2 text-xs">
              <button
                type="button"
                onClick={() => setPinnedExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PinIcon className="size-3.5 text-amber-600 shrink-0" />
                  <span className="font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                    {tr("Tin nhắn đã ghim", "Pinned")} ({pinnedMessages.length})
                  </span>
                  <span className="truncate text-muted-foreground">
                    {pinnedMessages[0].content ||
                      tr("[Hình ảnh / Đính kèm]", "[Image / Attachment]")}
                  </span>
                </div>
                {pinnedExpanded ? (
                  <ChevronUpIcon className="size-3.5 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronDownIcon className="size-3.5 text-muted-foreground shrink-0" />
                )}
              </button>

              {pinnedExpanded && (
                <div className="mt-2 space-y-1.5 border-t border-amber-500/20 pt-2 max-h-36 overflow-y-auto">
                  {pinnedMessages.map((pm) => (
                    <div
                      key={pm.id}
                      onClick={() => focusMessageById(pm.id)}
                      className="flex items-center justify-between gap-2 rounded-lg bg-background/80 px-2.5 py-1.5 hover:bg-background cursor-pointer border border-amber-500/15"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-foreground mr-1.5">
                          {pm.user?.name || pm.user?.email}:
                        </span>
                        <span className="text-muted-foreground truncate">
                          {pm.content ||
                            tr("[Hình ảnh / Đính kèm]", "[Image / Attachment]")}
                        </span>
                      </div>
                      {canModerate && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleTogglePin(pm);
                          }}
                          className="text-muted-foreground hover:text-amber-600 p-0.5 cursor-pointer"
                          title={tr("Bỏ ghim", "Unpin")}
                        >
                          <PinOffIcon className="size-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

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
                  {isLoadingOlder && (
                    <Loader2Icon className="size-3 animate-spin mr-1.5" />
                  )}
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
                  {searchQuery.trim()
                    ? tr(
                        "Không tìm thấy tin nhắn phù hợp.",
                        "No matching messages found."
                      )
                    : tr("Chưa có tin nhắn nào.", "No messages yet.")}
                </p>
                {!searchQuery.trim() && (
                  <p className="text-xs">
                    {tr(
                      "Hãy bắt đầu cuộc trò chuyện chung cho workspace này!",
                      "Start a conversation for this workspace!"
                    )}
                  </p>
                )}
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.userId === user?.id;
                const displayName = msg.user?.name || msg.user?.email || "User";
                const canDelete = isMine || canModerate;
                const isHighlighted = highlightMessageId === msg.id;
                const images = msg.metadata?.images || [];
                const taskRefs = msg.metadata?.taskRefs || [];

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
                        "max-w-[80%] sm:max-w-[68%] space-y-1.5",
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
                        {msg.isPinned && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-600">
                            <PinIcon className="size-2.5" />
                            {tr("Đã ghim", "Pinned")}
                          </span>
                        )}
                      </div>

                      <div
                        className={cn(
                          "relative rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs border space-y-2 text-left",
                          isMine
                            ? "bg-purple-600/10 border-purple-500/20 text-foreground"
                            : "bg-card border-border text-foreground",
                          msg.isPinned && "border-amber-500/40",
                          isHighlighted && "ring-2 ring-purple-500"
                        )}
                      >
                        {msg.content && (
                          <p className="whitespace-pre-wrap break-words">
                            {renderContentWithMentions(msg.content)}
                          </p>
                        )}

                        {images.length > 0 && (
                          <div
                            className={cn(
                              "grid gap-1.5",
                              images.length === 1 ? "grid-cols-1" : "grid-cols-2"
                            )}
                          >
                            {images.map((img, idx) => (
                              <button
                                key={`${img.url}-${idx}`}
                                type="button"
                                onClick={() => setPreviewImage(img)}
                                className="group/img relative overflow-hidden rounded-xl border bg-muted/30 cursor-zoom-in block"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.url}
                                  alt={img.name || tr("Ảnh đính kèm", "Attachment")}
                                  loading="lazy"
                                  className={cn(
                                    "w-full object-cover transition-transform duration-200 group-hover/img:scale-[1.02]",
                                    images.length === 1
                                      ? "max-h-72 max-w-sm"
                                      : "h-36"
                                  )}
                                />
                              </button>
                            ))}
                          </div>
                        )}

                        {taskRefs.length > 0 && (
                          <div className="space-y-1.5 pt-0.5">
                            {taskRefs.map((taskRef) => (
                              <Link
                                key={taskRef.id}
                                href={`/dashboard?taskId=${encodeURIComponent(
                                  taskRef.id
                                )}&tab=details`}
                                className="flex items-center justify-between gap-2 rounded-xl border bg-background/85 px-2.5 py-2 hover:border-purple-500/50 hover:bg-purple-500/5 transition-colors"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <CheckSquareIcon className="size-3.5 text-purple-600 shrink-0" />
                                  <span
                                    className={cn(
                                      "size-2 rounded-full shrink-0",
                                      PRIORITY_DOT_COLOR[taskRef.priority || "medium"] ||
                                        "bg-slate-400"
                                    )}
                                  />
                                  <span className="font-medium text-foreground truncate">
                                    {taskRef.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {taskRef.stageTitle && (
                                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                      {taskRef.stageTitle}
                                    </span>
                                  )}
                                  <ArrowRightIcon className="size-3 text-purple-600" />
                                </div>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Hover Actions: Create Task, Pin, Delete */}
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => openCreateTaskFromMessage(msg)}
                        className="p-1 text-muted-foreground hover:text-purple-600 cursor-pointer"
                        title={tr("Tạo Task từ tin nhắn", "Create Task from message")}
                      >
                        <ListPlusIcon className="size-3.5" />
                      </button>
                      {canModerate && (
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(msg)}
                          className={cn(
                            "p-1 cursor-pointer",
                            msg.isPinned
                              ? "text-amber-600 hover:text-amber-700"
                              : "text-muted-foreground hover:text-amber-600"
                          )}
                          title={
                            msg.isPinned
                              ? tr("Bỏ ghim tin nhắn", "Unpin message")
                              : tr("Ghim tin nhắn", "Pin message")
                          }
                        >
                          {msg.isPinned ? (
                            <PinOffIcon className="size-3.5" />
                          ) : (
                            <PinIcon className="size-3.5" />
                          )}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteMessage(msg.id)}
                          className="p-1 text-muted-foreground hover:text-rose-600 cursor-pointer"
                          title={tr("Xóa tin nhắn", "Delete message")}
                        >
                          <Trash2Icon className="size-3.5" />
                        </button>
                      )}
                    </div>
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
                {tr(
                  "đang nhập...",
                  typingNames.length > 1 ? "are typing..." : "is typing..."
                )}
              </p>
            )}

            {/* Autocomplete Popover for @member & /task */}
            {activeTrigger && activeSuggestionsCount > 0 && (
              <div className="absolute bottom-full left-3 right-3 mb-1.5 rounded-xl border bg-popover p-1.5 shadow-xl z-20 max-h-60 overflow-y-auto">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {activeTrigger.kind === "@"
                    ? tr("Nhắc đến thành viên (@)", "Mention member (@)")
                    : tr(
                        "Đề xuất công việc (/) — Enter để chọn",
                        "Suggest task (/) — Enter to select"
                      )}
                </div>

                {activeTrigger.kind === "@"
                  ? mentionCandidates.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyMention(c.handle)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs cursor-pointer text-left transition-colors",
                          idx === safeSuggestionIndex
                            ? "bg-purple-500/15 text-foreground"
                            : "hover:bg-muted"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[9px] font-bold text-white">
                            {c.name.slice(0, 2).toUpperCase()}
                            {c.isOnline && (
                              <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full bg-emerald-500 ring-1 ring-background" />
                            )}
                          </span>
                          <span className="font-medium truncate">{c.name}</span>
                        </div>
                        <span className="text-[11px] text-purple-600 font-mono shrink-0">
                          @{c.handle}
                        </span>
                      </button>
                    ))
                  : taskCandidates.map((task, idx) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => applyTaskSuggestion(task)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs cursor-pointer text-left transition-colors",
                          idx === safeSuggestionIndex
                            ? "bg-purple-500/15 text-foreground"
                            : "hover:bg-muted"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ClipboardListIcon className="size-3.5 text-purple-600 shrink-0" />
                          <span
                            className={cn(
                              "size-2 rounded-full shrink-0",
                              PRIORITY_DOT_COLOR[task.priority || "medium"] ||
                                "bg-slate-400"
                            )}
                          />
                          <span className="font-medium truncate">{task.name}</span>
                        </div>
                        {task.stage?.title && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
                            {task.stage.title}
                          </span>
                        )}
                      </button>
                    ))}
              </div>
            )}

            {/* Pending Attached Task Chips & Image Previews */}
            {(pendingImages.length > 0 ||
              selectedTasks.length > 0 ||
              isUploadingImages) && (
              <div className="flex flex-wrap items-center gap-2 px-1">
                {selectedTasks.map((taskRef) => (
                  <span
                    key={taskRef.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 px-2 py-1 text-[11px] font-medium text-purple-700 dark:text-purple-300 max-w-xs"
                  >
                    <ClipboardListIcon className="size-3 shrink-0" />
                    <span className="truncate">{taskRef.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTasks((prev) =>
                          prev.filter((item) => item.id !== taskRef.id)
                        )
                      }
                      className="rounded hover:bg-purple-500/20 p-0.5 cursor-pointer"
                      aria-label={tr("Bỏ gắn task", "Remove task")}
                    >
                      <XIcon className="size-3" />
                    </button>
                  </span>
                ))}

                {pendingImages.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="relative size-14 rounded-lg border overflow-hidden bg-muted group/thumb"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.name || "preview"}
                      className="size-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPendingImages((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="absolute top-0.5 right-0.5 rounded-full bg-black/70 p-0.5 text-white hover:bg-black cursor-pointer"
                      aria-label={tr("Xóa ảnh", "Remove image")}
                    >
                      <XIcon className="size-3" />
                    </button>
                  </div>
                ))}

                {isUploadingImages && (
                  <div className="flex size-14 items-center justify-center rounded-lg border border-dashed text-muted-foreground">
                    <Loader2Icon className="size-4 animate-spin text-purple-600" />
                  </div>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />

            <form onSubmit={handleSend} className="flex items-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={
                  !workspaceId ||
                  isUploadingImages ||
                  pendingImages.length >= MAX_IMAGES_PER_MESSAGE
                }
                onClick={() => fileInputRef.current?.click()}
                title={tr(
                  "Gửi ảnh (tối đa 5 ảnh)",
                  "Upload images (max 5)"
                )}
                className="h-9 w-9 shrink-0 text-muted-foreground hover:text-purple-600"
              >
                {isUploadingImages ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <ImagePlusIcon className="size-4" />
                )}
              </Button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={handleDraftChange}
                onClick={(e) =>
                  setCursorPos(e.currentTarget.selectionStart ?? draft.length)
                }
                onKeyUp={(e) =>
                  setCursorPos(e.currentTarget.selectionStart ?? draft.length)
                }
                onPaste={handlePaste}
                onKeyDown={handleKeyDown}
                placeholder={tr(
                  "Nhập tin nhắn (@ người, / task, dán ảnh)... Enter để gửi",
                  "Type a message (@ member, / task, paste image)... Enter to send"
                )}
                className="flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-purple-600 max-h-28"
              />
              <Button
                type="submit"
                size="sm"
                disabled={!canSubmit}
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

      {/* Image Lightbox Modal */}
      <Dialog
        open={Boolean(previewImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewImage(null);
        }}
      >
        <DialogContent className="sm:max-w-3xl p-2 bg-background/95">
          <DialogTitle className="sr-only">
            {previewImage?.name || tr("Xem ảnh đính kèm", "View image attachment")}
          </DialogTitle>
          {previewImage && (
            <div className="flex flex-col items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewImage.url}
                alt={previewImage.name || "attachment"}
                className="max-h-[80vh] w-auto rounded-lg object-contain"
              />
              {previewImage.name && (
                <p className="text-xs text-muted-foreground pb-1">
                  {previewImage.name}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Quick Create Task from Chat Message Dialog */}
      <Dialog
        open={Boolean(taskModalMessage)}
        onOpenChange={(open) => {
          if (!open) setTaskModalMessage(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ListPlusIcon className="size-4 text-purple-600" />
              {tr("Tạo công việc từ tin nhắn", "Create Task from Message")}
            </DialogTitle>
            <DialogDescription>
              {tr(
                "Chuyển nhanh nội dung trao đổi thành công việc mới trên bảng Kanban.",
                "Turn this chat message into a tracked task on your Kanban board."
              )}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTaskSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>{tr("Tiêu đề công việc *", "Task Title *")}</Label>
              <Input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t("tasks.description")}</Label>
              <textarea
                rows={4}
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                className="w-full rounded-xl border border-input bg-background p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-purple-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{t("tasks.stage")}</Label>
                <Select
                  value={taskStageId}
                  onValueChange={setTaskStageId}
                  options={stages.map((s) => ({
                    value: s.id,
                    label: localizeStageTitle(s.title, locale),
                  }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("tasks.priority")}</Label>
                <Select
                  value={taskPriority}
                  onValueChange={(v) => setTaskPriority(v as ActivityPriority)}
                  options={[
                    { value: "low", label: t("priority.low") },
                    { value: "medium", label: t("priority.medium") },
                    { value: "high", label: t("priority.high") },
                    { value: "urgent", label: t("priority.urgent") },
                  ]}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTaskModalMessage(null)}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={!taskTitle.trim() || isCreatingTask}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                {isCreatingTask && (
                  <Loader2Icon className="size-3.5 animate-spin mr-1.5" />
                )}
                {t("common.create")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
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
