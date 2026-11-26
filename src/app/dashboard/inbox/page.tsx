"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/contexts/i18n-context";
import {
  InboxIcon,
  CheckCheckIcon,
  ClockIcon,
  BellIcon,
  Trash2Icon,
  Loader2Icon,
  CheckCircle2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  message?: string | null;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export default function InboxPage() {
  const { currentWorkspace } = useWorkspace();
  const { t, locale } = useI18n();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState<"all" | "unread" | "read">("all");

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await apiClient.get<{
        items: NotificationItem[];
        unreadCount: number;
      }>("/notifications");
      setNotifications(data?.items || []);
      setUnreadCount(data?.unreadCount || 0);
    } catch (err) {
      console.error("Lỗi khi tải thông báo:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchNotifications();
  }, [fetchNotifications]);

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

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {
      // Ignored
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filterType === "unread") return !n.isRead;
    if (filterType === "read") return n.isRead;
    return true;
  });

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Responsive Dashboard Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("inbox.title") },
          ]}
          actions={
            unreadCount > 0 ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAllAsRead}
                className="gap-1.5 text-xs shadow-xs"
              >
                <CheckCheckIcon className="size-3.5" />
                <span>{t("inbox.markAllRead")}</span>
              </Button>
            ) : null
          }
        />

        {/* Content Body */}
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full overflow-y-auto">
          {/* Header Banner */}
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

            {/* Filter buttons */}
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

          {/* Notifications List */}
          <div className="rounded-2xl border bg-card/60 shadow-xs overflow-hidden divide-y divide-border/60">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2Icon className="size-6 animate-spin text-purple-600" />
              </div>
            ) : filteredNotifications.length > 0 ? (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.isRead && handleMarkAsRead(n.id)}
                  className={cn(
                    "flex items-start justify-between gap-4 p-4 hover:bg-muted/30 transition-colors cursor-pointer group",
                    !n.isRead && "bg-purple-500/5"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "size-2.5 rounded-full mt-1.5 shrink-0",
                        !n.isRead ? "bg-purple-600 ring-2 ring-purple-600/20" : "bg-muted-foreground/30"
                      )}
                    />
                    <div className="space-y-1">
                      <h4 className={cn("text-sm text-foreground", !n.isRead ? "font-bold" : "font-medium")}>
                        {n.title}
                      </h4>
                      {n.message && (
                        <p className="text-xs text-muted-foreground">
                          {n.message}
                        </p>
                      )}
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/80 pt-1">
                        <ClockIcon className="size-3" />
                        <span>
                          {new Date(n.createdAt).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}
                        </span>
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
                          handleMarkAsRead(n.id);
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
                        handleDelete(n.id);
                      }}
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-rose-600"
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-16 text-center text-xs text-muted-foreground">
                {t("inbox.emptyMessage")}
              </div>
            )}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
