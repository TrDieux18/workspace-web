"use client";

import React, { useState } from "react";
import { Stage, WorkspaceViewSetting } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { TaskCard } from "./task-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  PlusIcon,
  MoreHorizontalIcon,
  Edit2Icon,
  Trash2Icon,
  PaletteIcon,
  Loader2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";

interface KanbanColumnProps {
  stage: Stage;
  activities: Activity[];
  onTaskClick: (activity: Activity) => void;
  onDropTask: (activityId: string, targetStageId: string) => void;
  onQuickAddTask: (stageId: string, name: string) => Promise<void>;
  onUpdateStage?: (stageId: string, data: { title?: string; color?: string }) => Promise<void>;
  onDeleteStage?: (stageId: string) => Promise<void>;
  canManageStages?: boolean;
  draggingActivityId?: string | null;
  viewSettings?: WorkspaceViewSetting | null;
  nowMs?: number;
}

const PRESET_COLORS = [
  "#64748B",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#10B981",
  "#06B6D4",
];

export function KanbanColumn({
  stage,
  activities,
  onTaskClick,
  onDropTask,
  onQuickAddTask,
  onUpdateStage,
  onDeleteStage,
  canManageStages = false,
  draggingActivityId,
  viewSettings,
  nowMs = 0,
}: KanbanColumnProps) {
  const { t, locale } = useI18n();
  const displayTitle = localizeStageTitle(stage, locale);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [taskName, setTaskName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState(stage.title);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    try {
      const dataStr = e.dataTransfer.getData("application/json");
      if (!dataStr) return;
      const data = JSON.parse(dataStr);
      if (data?.activityId) {
        onDropTask(data.activityId, stage.id);
      }
    } catch {
      // Ignored
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskName.trim()) return;

    setIsSubmitting(true);
    try {
      await onQuickAddTask(stage.id, taskName.trim());
      setTaskName("");
      setIsAddingTask(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveTitle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editedTitle.trim() || editedTitle === stage.title) {
      setIsEditingTitle(false);
      return;
    }
    try {
      await onUpdateStage?.(stage.id, { title: editedTitle.trim() });
    } finally {
      setIsEditingTitle(false);
    }
  };

  const handleChangeColor = async (color: string) => {
    await onUpdateStage?.(stage.id, { color });
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "flex h-full min-w-[280px] max-w-[320px] flex-1 flex-col rounded-2xl bg-muted/30 p-3 border transition-colors",
        isDragOver
          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
          : "border-border/60"
      )}
    >
      <div className="flex items-center justify-between pb-3 px-1">
        <div className="flex items-center gap-2 flex-1 mr-2 min-w-0">
          <span
            className="size-2.5 rounded-full ring-2 ring-background shadow-xs shrink-0"
            style={{ backgroundColor: stage.color || "#3B82F6" }}
          />
          {isEditingTitle && canManageStages ? (
            <form onSubmit={handleSaveTitle} className="flex-1">
              <Input
                autoFocus
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                onBlur={handleSaveTitle}
                className="h-6 text-xs px-1 font-semibold"
              />
            </form>
          ) : (
            <h3
              onDoubleClick={() => {
                if (canManageStages) setIsEditingTitle(true);
              }}
              className={cn(
                "font-semibold text-sm tracking-tight text-foreground truncate transition-colors",
                canManageStages && "cursor-pointer hover:text-primary"
              )}
            >
              {displayTitle}
            </h3>
          )}
          <span className="flex size-5 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground shrink-0">
            {activities.length}
          </span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setIsAddingTask(true)}
            className="text-muted-foreground hover:text-foreground"
          >
            <PlusIcon className="size-4" />
          </Button>

          {canManageStages && (
            <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-foreground"
                />
              }
            >
              <MoreHorizontalIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 text-xs">
              <DropdownMenuItem
                onClick={() => setIsEditingTitle(true)}
                className="gap-2 cursor-pointer"
              >
                <Edit2Icon className="size-3.5" />
                <span>{t("tasks.renameColumn")}</span>
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <div className="p-2 space-y-1.5">
                <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] font-medium">
                  <PaletteIcon className="size-3" />
                  <span>{t("tasks.chooseColumnColor")}</span>
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleChangeColor(c)}
                      className={cn(
                        "size-4 rounded-full border transition-transform hover:scale-125 cursor-pointer",
                        stage.color === c && "ring-2 ring-primary ring-offset-1"
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {onDeleteStage && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onDeleteStage(stage.id)}
                    className="gap-2 text-destructive focus:text-destructive cursor-pointer"
                  >
                    <Trash2Icon className="size-3.5" />
                    <span>{t("tasks.deleteColumn")}</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
        {activities.map((activity) => (
          <TaskCard
            key={activity.id}
            activity={activity}
            onClick={onTaskClick}
            isDragging={draggingActivityId === activity.id}
            viewSettings={viewSettings}
            nowMs={nowMs}
          />
        ))}

        {activities.length === 0 && !isAddingTask && (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground/70">
            {t("tasks.dragTaskHere")}
          </div>
        )}

        {isAddingTask && (
          <form
            onSubmit={handleQuickAdd}
            className="rounded-xl border bg-card p-3 shadow-sm space-y-2 animate-in fade-in-50 zoom-in-95"
          >
            <Input
              autoFocus
              placeholder={t("tasks.taskNamePlaceholder")}
              value={taskName}
              onChange={(e) => setTaskName(e.target.value)}
              disabled={isSubmitting}
              className="text-sm"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsAddingTask(false);
                  setTaskName("");
                }
              }}
            />
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsAddingTask(false);
                  setTaskName("");
                }}
                disabled={isSubmitting}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting || !taskName.trim()}
              >
                {isSubmitting ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  t("common.add")
                )}
              </Button>
            </div>
          </form>
        )}
      </div>

      {!isAddingTask && (
        <button
          onClick={() => setIsAddingTask(true)}
          className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/70 py-2 text-xs font-medium text-muted-foreground hover:border-primary/50 hover:bg-muted/50 hover:text-foreground transition-all cursor-pointer"
        >
          <PlusIcon className="size-3.5" />
          <span>{t("tasks.addTaskInline")}</span>
        </button>
      )}
    </div>
  );
}
