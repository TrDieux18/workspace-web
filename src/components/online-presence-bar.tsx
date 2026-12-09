"use client";

import React from "react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/contexts/i18n-context";
import { useOptionalRealtime } from "@/contexts/realtime-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { MessageSquareIcon } from "lucide-react";

export function OnlinePresenceBar() {
  const { currentWorkspace } = useWorkspace();
  const { tr } = useI18n();
  const realtime = useOptionalRealtime();

  if (!currentWorkspace || !realtime) return null;

  const onlineSet = new Set(realtime.onlineUserIds);
  const activeMembers = (currentWorkspace.members || []).filter(
    (m) => m.status === "active" && m.user
  );
  const onlineMembers = activeMembers.filter((m) => onlineSet.has(m.userId));
  const displayCount = Math.max(onlineMembers.length, realtime.onlineUserIds.length);
  const visibleAvatars = onlineMembers.slice(0, 4);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="hidden sm:inline-flex items-center gap-2 rounded-full border bg-card/80 px-2.5 py-1 text-xs hover:bg-muted/70 transition-colors cursor-pointer"
            title={tr("Thành viên đang hoạt động", "Online workspace members")}
          />
        }
      >
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <span
            className={`size-2 rounded-full ${
              realtime.isLive ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground/40"
            }`}
          />
          <span>
            {displayCount} {tr("online", "online")}
          </span>
        </span>
        {visibleAvatars.length > 0 && (
          <div className="flex -space-x-1.5">
            {visibleAvatars.map((m) => {
              const label = m.user?.name || m.user?.email || "U";
              return (
                <span
                  key={m.userId}
                  className="inline-flex size-5 items-center justify-center rounded-full bg-gradient-to-tr from-emerald-500 to-teal-600 text-[9px] font-bold text-white ring-2 ring-background"
                  title={label}
                >
                  {label.slice(0, 2).toUpperCase()}
                </span>
              );
            })}
          </div>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-0 rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b bg-muted/30">
          <span className="text-xs font-semibold">
            {tr("Đang hoạt động", "Online now")} ({displayCount})
          </span>
          <Link
            href="/dashboard/chat"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-600 hover:underline"
          >
            <MessageSquareIcon className="size-3" />
            <span>{tr("Mở Chat", "Open Chat")}</span>
          </Link>
        </div>
        <div className="max-h-64 overflow-y-auto divide-y divide-border/40">
          {onlineMembers.length > 0 ? (
            onlineMembers.map((m) => {
              const name = m.user?.name || m.user?.email || "User";
              return (
                <div key={m.userId} className="flex items-center gap-2.5 px-3.5 py-2 text-xs">
                  <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-[10px] font-bold text-white">
                    {name.slice(0, 2).toUpperCase()}
                    <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate text-foreground">{name}</p>
                    <p className="text-[10px] text-emerald-600 font-medium">
                      {tr("Đang trực tuyến", "Online")}
                    </p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-4 text-center text-xs text-muted-foreground">
              {tr("Chưa có ai khác đang online", "No one else online right now")}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
