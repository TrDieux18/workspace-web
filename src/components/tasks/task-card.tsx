"use client";

import React from "react";
import { Activity } from "@/types/activity";
import { WorkspaceViewSetting } from "@/contexts/workspace-context";
import { PriorityBadge } from "./priority-badge";
import {
  CalendarIcon,
  CheckSquareIcon,
  Link2Icon,
  MapPinIcon,
  MessageSquareIcon,
  PaperclipIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/i18n-context";

interface TaskCardProps {
  activity: Activity;
  onClick: (activity: Activity) => void;
  onDragStart?: (e: React.DragEvent<HTMLDivElement>, activity: Activity) => void;
  isDragging?: boolean;
  viewSettings?: WorkspaceViewSetting | null;
  nowMs?: number;
}

export function TaskCard({
  activity,
  onClick,
  onDragStart,
  isDragging,
  viewSettings,
  nowMs = 0,
}: TaskCardProps) {
  const { t, tr, locale } = useI18n();

  const shownFields = new Set(
    viewSettings?.fields?.shown ?? [
      "name",
      "description",
      "priority",
      "dueDate",
      "assignees",
    ]
  );
  const showAll = !viewSettings?.fields?.shown;
  const isShown = (key: string) => showAll || shownFields.has(key);
  const maxAssignees = viewSettings?.maxVisibleAssignees ?? 3;
  const cardSize = viewSettings?.cardSize || "medium";

  const allChecklistItems =
    activity.checklists?.flatMap((c) => c.items || []) || [];
  const completedChecklistItems = allChecklistItems.filter((i) => i.isDone);
  const totalChecklist = allChecklistItems.length;

  const formatDueDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const isOverdue = nowMs > 0 && date.getTime() < nowMs;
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
        "group relative flex min-w-0 flex-col rounded-xl border bg-card shadow-xs transition-all duration-150 hover:border-primary/40 hover:shadow-md cursor-grab active:cursor-grabbing",
        cardSize === "small"
          ? "gap-1.5 p-2.5"
          : cardSize === "large"
            ? "gap-3 p-4"
            : "gap-2.5 p-3.5",
        isDragging && "opacity-40 scale-95 border-dashed border-primary",
        activity.status === "completed" && "bg-muted/40"
      )}
    >
      {/* Header: Priority/Type & Due Date */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {isShown("priority") && <PriorityBadge priority={activity.priority} />}
          {activity.type === "event" && (
            <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-purple-600">
              {tr("Sự kiện", "Event")}
            </span>
          )}
        </div>
        {isShown("dueDate") && dueDateInfo && (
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
          "text-sm font-medium leading-snug line-clamp-2 break-words text-foreground group-hover:text-primary transition-colors",
          activity.status === "completed" && "line-through text-muted-foreground"
        )}
      >
        {activity.name}
      </h4>

      {/* Description / Event Location */}
      {isShown("description") && activity.description && (
        <p className="text-xs text-muted-foreground line-clamp-1 break-words">
          {activity.description}
        </p>
      )}
      {activity.type === "event" && activity.location && (
        <p className="text-[11px] text-muted-foreground inline-flex items-center gap-1 truncate">
          <MapPinIcon className="size-3 shrink-0" />
          <span className="truncate">{activity.location}</span>
        </p>
      )}

      {/* Footer: Meta & Assignees */}
      <div className="flex items-center justify-between pt-1 border-t border-border/50 text-xs text-muted-foreground">
        <div className="flex items-center gap-2.5">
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

          {(activity._count?.files ?? 0) > 0 && (
            <div className="flex items-center gap-0.5">
              <PaperclipIcon className="size-3" />
              <span>{activity._count?.files}</span>
            </div>
          )}

          {(activity._count?.links ?? 0) > 0 && (
            <div className="flex items-center gap-0.5">
              <Link2Icon className="size-3" />
              <span>{activity._count?.links}</span>
            </div>
          )}
        </div>

        {isShown("assignees") && (
          <div className="flex items-center -space-x-1.5 ml-auto">
            {activity.assignees && activity.assignees.length > 0 ? (
              activity.assignees.slice(0, maxAssignees).map((assignee) => {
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
            {activity.assignees && activity.assignees.length > maxAssignees && (
              <div className="flex size-6 items-center justify-center rounded-full bg-muted text-[10px] font-bold ring-2 ring-background">
                +{activity.assignees.length - maxAssignees}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
