"use client";

import React, { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/i18n-context";
import { useOptionalRealtime } from "@/contexts/realtime-context";
import { resolveNotificationCta } from "@/lib/notification-cta";
import { ArrowRightIcon, BellIcon, CheckCheckIcon, ClockIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const { t, tr, locale } = useI18n();
  const realtime = useOptionalRealtime();
  const [open, setOpen] = useState(false);

  const notifications = realtime?.notifications ?? [];
  const unreadCount = realtime?.unreadCount ?? 0;
  const isLive = realtime?.isLive ?? false;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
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
        className="w-80 sm:w-96 p-0 shadow-xl rounded-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm">{t("inbox.notifications")}</span>
            {isLive && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600"
                title={tr(
                  "Đang kết nối WebSocket thời gian thực",
                  "Connected via real-time WebSocket"
                )}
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
          {unreadCount > 0 && realtime && (
            <button
              type="button"
              onClick={() => void realtime.markAllAsRead()}
              className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
            >
              <CheckCheckIcon className="size-3.5" />
              <span>{t("inbox.markAllRead")}</span>
            </button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/40">
          {notifications.length > 0 ? (
            notifications.map((n) => {
              const cta = resolveNotificationCta(n, tr);
              return (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!realtime) return;
                    if (cta) {
                      setOpen(false);
                      void realtime.navigateToNotification(n);
                    } else if (!n.isRead) {
                      void realtime.markAsRead(n.id);
                    }
                  }}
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
                  <div className="flex-1 space-y-1 min-w-0">
                    <h5 className="text-xs font-semibold text-foreground leading-snug">
                      {n.title}
                    </h5>
                    {n.message && (
                      <p className="text-[11px] text-muted-foreground line-clamp-2">
                        {n.message}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-1 text-[10px] text-muted-foreground/80">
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
                      {cta && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-purple-600 dark:text-purple-400">
                          {cta.label}
                          <ArrowRightIcon className="size-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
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
