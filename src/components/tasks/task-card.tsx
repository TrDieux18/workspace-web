"use client";

import React from "react";
import { Activity } from "@/types/activity";
import { PriorityBadge } from "./priority-badge";
import {
  CalendarIcon,
  CheckSquareIcon,
  MessageSquareIcon,
  MoreHorizontalIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/i18n-context";

interface TaskCardProps {
  activity: Activity;
  onClick: (activity: Activity) => void;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>, activity: Activity) => void;
  isDragging?: boolean;
}

export function TaskCard({
  activity,
  onClick,
  onDragStart,
  isDragging,
}: TaskCardProps) {
  const { t, locale } = useI18n();

  // Tính tổng checklist items và số lượng đã hoàn thành
  const allChecklistItems =
    activity.checklists?.flatMap((c) => c.items || []) || [];
  const completedChecklistItems = allChecklistItems.filter((i) => i.isDone);
  const totalChecklist = allChecklistItems.length;

  // Format hạn chót
  const formatDueDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const isOverdue = date.getTime() < Date.now();
    const formatted = date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
      day: "2-digit",
      month: "2-digit",
    });
    return { formatted, isOverdue };
  };

  const dueDateInfo = formatDueDate(activity.endTime);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({
        activityId: activity.id,
        sourceStageId: activity.stageId,
      })
    );
    e.dataTransfer.effectAllowed = "move";
    if (onDragStart) {
      onDragStart(e, activity);
    }
  };

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={() => onClick(activity)}
      className={cn(
        "group relative flex flex-col gap-2.5 rounded-xl border bg-card p-3.5 shadow-xs transition-all duration-150 hover:border-primary/40 hover:shadow-md cursor-grab active:cursor-grabbing",
        isDragging && "opacity-40 scale-95 border-dashed border-primary",
        activity.status === "completed" && "bg-muted/40"
      )}
    >
      {/* Header: Priority & Action */}
      <div className="flex items-center justify-between gap-2">
        <PriorityBadge priority={activity.priority} />
        {dueDateInfo && (
          <div
            className={cn(
              "flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
              dueDateInfo.isOverdue && activity.status !== "completed"
                ? "bg-red-500/10 text-red-600 dark:text-red-400 font-semibold"
                : "bg-muted text-muted-foreground"
            )}
          >
            <CalendarIcon className="size-3" />
            <span>{dueDateInfo.formatted}</span>
          </div>
        )}
      </div>

      {/* Task Title */}
      <h4
        className={cn(
          "text-sm font-medium leading-snug line-clamp-2 text-foreground group-hover:text-primary transition-colors",
          activity.status === "completed" && "line-through text-muted-foreground"
        )}
      >
        {activity.name}
      </h4>

      {/* Task Description snippet (if any) */}
      {activity.description && (
        <p className="text-xs text-muted-foreground line-clamp-1">
          {activity.description}
        </p>
      )}

      {/* Footer: Checklist, Comments & Assignees */}
      <div className="flex items-center justify-between pt-1 border-t border-border/50 text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          {totalChecklist > 0 && (
            <div
              className={cn(
                "flex items-center gap-1",
                completedChecklistItems.length === totalChecklist
                  ? "text-emerald-600 font-semibold"
                  : ""
              )}
            >
              <CheckSquareIcon className="size-3.5" />
              <span>
                {completedChecklistItems.length}/{totalChecklist}
              </span>
            </div>
          )}

          {(activity._count?.comments ?? 0) > 0 && (
            <div className="flex items-center gap-1">
              <MessageSquareIcon className="size-3.5" />
              <span>{activity._count?.comments}</span>
            </div>
          )}
        </div>

        {/* Assignees avatars */}
        <div className="flex items-center -space-x-1.5 ml-auto">
          {activity.assignees && activity.assignees.length > 0 ? (
            activity.assignees.slice(0, 3).map((assignee) => {
              const name = assignee.user.name || assignee.user.email;
              const initials = name.slice(0, 2).toUpperCase();
              return (
                <div
                  key={assignee.id}
                  title={name}
                  className="flex size-6 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-[10px] font-bold text-white ring-2 ring-background shadow-xs"
                >
                  {initials}
                </div>
              );
            })
          ) : (
            <span className="text-[11px] text-muted-foreground/60 italic">
              {t("tasks.unassigned")}
            </span>
          )}
          {activity.assignees && activity.assignees.length > 3 && (
            <div className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold ring-2 ring-background">
              +{activity.assignees.length - 3}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
