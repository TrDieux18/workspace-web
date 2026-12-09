"use client";

import React, { useState, useEffect } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { useRealtime } from "@/contexts/realtime-context";
import { usePermissions } from "@/hooks/use-permissions";
import { resolveNotificationCta } from "@/lib/notification-cta";
import {
  InboxIcon,
  CheckCheckIcon,
  ClockIcon,
  Trash2Icon,
  Loader2Icon,
  CheckCircle2Icon,
  BellPlusIcon,
  SendIcon,
  MailCheckIcon,
  ArrowRightIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function InboxPage() {
  const { currentWorkspace } = useWorkspace();
  const { t, tr, locale } = useI18n();
  const { confirm, toast } = useFeedback();
  const { canSendReminders } = usePermissions();
  const {
    notifications,
    unreadCount,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    navigateToNotification,
  } = useRealtime();
  const [isLoading, setIsLoading] = useState(notifications.length === 0);
  const [filterType, setFilterType] = useState<"all" | "unread" | "read">("all");

  // Reminder Dialog State
  const [reminderOpen, setReminderOpen] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [isSendingReminder, setIsSendingReminder] = useState(false);
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);

  const members = currentWorkspace?.members || [];

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await refreshNotifications();
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshNotifications]);

  const handleMarkAsRead = async (id: string) => {
    await markAsRead(id);
  };

  const handleMarkAllAsRead = async () => {
    await markAllAsRead();
  };

  const handleClearAll = async () => {
    const ok = await confirm({
      title: tr("Xóa toàn bộ thông báo", "Clear all notifications"),
      description: tr(
        "Bạn có chắc muốn xóa toàn bộ thông báo trong hộp thư?",
        "Are you sure you want to clear all notifications in your inbox?"
      ),
      confirmLabel: tr("Xóa tất cả", "Clear all"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await clearAllNotifications();
      toast.success(tr("Đã xóa toàn bộ thông báo.", "Inbox cleared."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa thông báo.", "Could not clear notifications.")
      );
    }
  };

  const handleDelete = async (id: string) => {
    await deleteNotification(id);
  };

  const toggleRecipient = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSendReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedUserIds.length === 0 || !reminderTitle.trim() || !reminderMessage.trim()) {
      return;
    }

    setIsSendingReminder(true);
    setReminderFeedback(null);
    try {
      const res = await apiClient.post<{
        total: number;
        sentCount: number;
        emailSentCount: number;
      }>("/notifications/reminder", {
        userIds: selectedUserIds,
        title: reminderTitle.trim(),
        message: reminderMessage.trim(),
        sendEmail,
      });
      setReminderFeedback(
        `Đã gửi ${res.sentCount} thông báo trong app và ${res.emailSentCount} email qua Resend.`
      );
      setReminderTitle("");
      setReminderMessage("");
      setSelectedUserIds([]);
      await refreshNotifications();
    } catch (err: unknown) {
      setReminderFeedback(
        err instanceof Error ? err.message : "Không thể gửi nhắc nhở."
      );
    } finally {
      setIsSendingReminder(false);
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filterType === "unread") return !n.isRead;
    if (filterType === "read") return n.isRead;
    return true;
  });

  return (
    <>
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("inbox.title") },
          ]}
          actions={
            <div className="flex items-center gap-2">
              {canSendReminders && members.length > 0 && (
                <Button
                  size="sm"
                  onClick={() => {
                    setReminderFeedback(null);
                    setReminderOpen(true);
                  }}
                  className="gap-1.5 text-xs bg-purple-600 hover:bg-purple-700 text-white"
                >
                  <BellPlusIcon className="size-3.5" />
                  <span className="hidden sm:inline">{tr("Gửi nhắc nhở", "Send Reminder")}</span>
                </Button>
              )}
              {unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleMarkAllAsRead}
                  className="gap-1.5 text-xs shadow-xs"
                >
                  <CheckCheckIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t("inbox.markAllRead")}</span>
                </Button>
              )}
              {notifications.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearAll}
                  className="gap-1.5 text-xs text-rose-600 hover:text-rose-700"
                >
                  <Trash2Icon className="size-3.5" />
                  <span className="hidden sm:inline">{tr("Xóa hết", "Clear all")}</span>
                </Button>
              )}
            </div>
          }
        />

        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full overflow-y-auto">
          <div className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex size-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 shrink-0">
                <InboxIcon className="size-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  {t("inbox.title")} ({notifications.length})
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("inbox.subtitle")}
                </p>
              </div>
            </div>

            <div className="flex items-center rounded-xl border bg-muted/40 p-1 gap-1 text-xs font-semibold self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setFilterType("all")}
                className={cn(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  filterType === "all"
                    ? "bg-card text-foreground shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t("inbox.all")}
              </button>
              <button
                type="button"
                onClick={() => setFilterType("unread")}
                className={cn(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  filterType === "unread"
                    ? "bg-card text-purple-600 shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t("inbox.unread")} ({unreadCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterType("read")}
                className={cn(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer",
                  filterType === "read"
                    ? "bg-card text-foreground shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t("inbox.read")}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border bg-card/60 shadow-xs overflow-hidden divide-y divide-border/60">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2Icon className="size-6 animate-spin text-purple-600" />
              </div>
            ) : filteredNotifications.length > 0 ? (
              filteredNotifications.map((n) => {
                const cta = resolveNotificationCta(n, tr);
                return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (cta) {
                      void navigateToNotification(n);
                    } else if (!n.isRead) {
                      void handleMarkAsRead(n.id);
                    }
                  }}
                  className={cn(
                    "flex items-start justify-between gap-4 p-4 hover:bg-muted/30 transition-colors cursor-pointer group",
                    !n.isRead && "bg-purple-500/5"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "size-2.5 rounded-full mt-1.5 shrink-0",
                        !n.isRead
                          ? "bg-purple-600 ring-2 ring-purple-600/20"
                          : "bg-muted-foreground/30"
                      )}
                    />
                    <div className="space-y-1">
                      <h4
                        className={cn(
                          "text-sm text-foreground",
                          !n.isRead ? "font-bold" : "font-medium"
                        )}
                      >
                        {n.title}
                      </h4>
                      {n.message && (
                        <p className="text-xs text-muted-foreground">{n.message}</p>
                      )}
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground/80 pt-1">
                        <span className="inline-flex items-center gap-1.5">
                          <ClockIcon className="size-3" />
                          <span>
                            {new Date(n.createdAt).toLocaleString(
                              locale === "vi" ? "vi-VN" : "en-US"
                            )}
                          </span>
                        </span>
                        {cta && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void navigateToNotification(n);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-purple-600 hover:underline cursor-pointer"
                          >
                            <span>{cta.label}</span>
                            <ArrowRightIcon className="size-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!n.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleMarkAsRead(n.id);
                        }}
                        className="h-7 px-2 text-xs text-purple-600 hover:text-purple-700"
                      >
                        <CheckCircle2Icon className="size-3.5 mr-1" />
                        <span>{t("common.done")}</span>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(n.id);
                      }}
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-rose-600"
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  </div>
                </div>
                );
              })
            ) : (
              <div className="p-16 text-center text-xs text-muted-foreground">
                {t("inbox.emptyMessage")}
              </div>
            )}
          </div>
        </div>

        {/* Send Reminder Dialog */}
        <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MailCheckIcon className="size-4 text-purple-600" />
                {tr("Gửi nhắc nhở tới thành viên", "Send Reminder to Members")}
              </DialogTitle>
              <DialogDescription>
                {tr(
                  "Tạo thông báo trong hộp thư đến và gửi email nhắc nhở qua Resend.",
                  "Create inbox notifications and send reminder emails via Resend."
                )}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSendReminder} className="space-y-4">
              {reminderFeedback && (
                <div className="rounded-lg border border-purple-500/30 bg-purple-500/10 p-2.5 text-xs font-medium text-purple-700 dark:text-purple-300">
                  {reminderFeedback}
                </div>
              )}

              <div className="space-y-1.5">
                <Label>{tr("Chọn người nhận *", "Recipients *")}</Label>
                <div className="max-h-36 overflow-y-auto rounded-lg border p-2 space-y-1">
                  {members.map((m) => (
                    <label
                      key={m.userId}
                      className="flex items-center gap-2 rounded px-2 py-1 text-xs hover:bg-muted cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(m.userId)}
                        onChange={() => toggleRecipient(m.userId)}
                      />
                      <span className="font-medium truncate">
                        {m.user?.name || m.user?.email}
                      </span>
                      <span className="text-muted-foreground ml-auto text-[11px] truncate">
                        {m.user?.email}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rem-title">{tr("Tiêu đề *", "Subject *")}</Label>
                <Input
                  id="rem-title"
                  value={reminderTitle}
                  onChange={(e) => setReminderTitle(e.target.value)}
                  placeholder={tr("Nhắc nhở hoàn thiện báo cáo tuần...", "Reminder to finish weekly report...")}
                  required
                  disabled={isSendingReminder}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rem-msg">{tr("Nội dung *", "Message *")}</Label>
                <textarea
                  id="rem-msg"
                  rows={3}
                  value={reminderMessage}
                  onChange={(e) => setReminderMessage(e.target.value)}
                  placeholder={tr("Vui lòng kiểm tra và cập nhật tiến độ trước 17:00...", "Please review and update progress before 17:00...")}
                  required
                  disabled={isSendingReminder}
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-purple-600"
                />
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
                <span>{tr("Gửi kèm email thông báo qua Resend", "Also send notification email via Resend")}</span>
              </label>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReminderOpen(false)}
                >
                  {t("common.close")}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isSendingReminder ||
                    selectedUserIds.length === 0 ||
                    !reminderTitle.trim() ||
                    !reminderMessage.trim()
                  }
                  className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isSendingReminder ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <SendIcon className="size-3.5" />
                  )}
                  {tr("Gửi nhắc nhở", "Send Reminder")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
    </>
  );
}
