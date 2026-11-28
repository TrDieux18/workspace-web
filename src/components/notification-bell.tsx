"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/contexts/i18n-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { apiClient } from "@/lib/api-client";
import { BellIcon, CheckCheckIcon, ClockIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  message?: string | null;
  type: string;
  isRead: boolean;
  createdAt: string;
}

interface WorkspaceActivityEventPayload {
  action: "created" | "updated" | "moved" | "deleted" | "commented";
  activityId: string;
  workspaceId: string;
  actorId: string;
}

export function NotificationBell() {
  const { user } = useAuth();
  const { t, tr, locale } = useI18n();
  const { currentWorkspace } = useWorkspace();
  const currentUserId = user?.id;
  const workspaceId = currentWorkspace?.id;

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLive, setIsLive] = useState<boolean>(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiClient.get<{
        items: NotificationItem[];
        unreadCount: number;
      }>("/notifications");
      setNotifications(data?.items || []);
      setUnreadCount(data?.unreadCount || 0);
    } catch {
      // Ignored
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await fetchNotifications();
      }
    })();

    const fallbackInterval = setInterval(() => {
      void fetchNotifications();
    }, 300_000);

    if (!currentUserId || typeof EventSource === "undefined") {
      return () => {
        cancelled = true;
        clearInterval(fallbackInterval);
      };
    }

    const streamUrl = workspaceId
      ? `/api/events/stream?workspaceId=${encodeURIComponent(workspaceId)}`
      : "/api/events/stream";

    const es = new EventSource(streamUrl);
    es.onopen = () => {
      if (!cancelled) setIsLive(true);
    };
    es.onerror = () => {
      if (!cancelled) setIsLive(false);
    };

    es.addEventListener("notification", (event) => {
      if (cancelled) return;
      try {
        const incoming = JSON.parse(
          (event as MessageEvent<string>).data
        ) as NotificationItem;
        if (!incoming?.id) return;
        setNotifications((prev) => {
          if (prev.some((item) => item.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 50);
        });
        if (!incoming.isRead) {
          setUnreadCount((prev) => prev + 1);
        }
      } catch {
        // Ignored
      }
    });

    es.addEventListener("activity", (event) => {
      if (cancelled) return;
      try {
        const payload = JSON.parse(
          (event as MessageEvent<string>).data
        ) as WorkspaceActivityEventPayload;
        if (payload?.actorId && payload.actorId !== currentUserId) {
          window.dispatchEvent(
            new CustomEvent("ptit:activity-changed", { detail: payload })
          );
        }
      } catch {
        // Ignored
      }
    });

    return () => {
      cancelled = true;
      setIsLive(false);
      clearInterval(fallbackInterval);
      es.close();
    };
  }, [fetchNotifications, currentUserId, workspaceId]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await apiClient.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignored
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await apiClient.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignored
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative text-muted-foreground hover:text-foreground size-8"
          />
        }
      >
        <BellIcon className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-xs animate-in zoom-in">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-80 p-0 shadow-xl rounded-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm">{t("inbox.notifications")}</span>
            {isLive && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600"
                title={tr("Đang nhận thông báo trực tiếp qua SSE", "Receiving real-time updates via SSE")}
              >
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                {unreadCount} {tr("mới", "new")}
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllAsRead}
              className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
            >
              <CheckCheckIcon className="size-3.5" />
              <span>{t("inbox.markAllRead")}</span>
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/40">
          {notifications.length > 0 ? (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.isRead && handleMarkAsRead(n.id)}
                className={cn(
                  "flex items-start gap-3 p-3.5 hover:bg-muted/40 transition-colors cursor-pointer",
                  !n.isRead && "bg-primary/5"
                )}
              >
                <div
                  className={cn(
                    "size-2 rounded-full mt-1.5 shrink-0",
                    !n.isRead ? "bg-primary" : "bg-transparent"
                  )}
                />
                <div className="flex-1 space-y-1">
                  <h5 className="text-xs font-semibold text-foreground leading-snug">
                    {n.title}
                  </h5>
                  {n.message && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2">
                      {n.message}
                    </p>
                  )}
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground/80 pt-0.5">
                    <ClockIcon className="size-2.5" />
                    <span>
                      {new Date(n.createdAt).toLocaleTimeString(
                        locale === "vi" ? "vi-VN" : "en-US",
                        {
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "2-digit",
                          month: "2-digit",
                        }
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground">
              {tr("Không có thông báo mới nào", "No new notifications")}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
