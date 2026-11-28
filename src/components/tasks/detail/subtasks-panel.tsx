"use client";

import React, { useState } from "react";
import { Activity, ActivityProgress } from "@/types/activity";
import { useI18n } from "@/contexts/i18n-context";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CheckCircle2Icon,
  CircleIcon,
  ExternalLinkIcon,
  ListTodoIcon,
  Loader2Icon,
  PlusIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SubtasksPanelProps {
  task: Activity;
  progress: ActivityProgress | null;
  onRefreshTask: () => Promise<void>;
  onSelectSubTask?: (subTaskId: string) => void;
}

export function SubtasksPanel({
  task,
  progress,
  onRefreshTask,
  onSelectSubTask,
}: SubtasksPanelProps) {
  const { tr } = useI18n();
  const [title, setTitle] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const subTasks = task.subTasks || [];

  const handleCreateSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsCreating(true);
    try {
      await apiClient.post("/activities", {
        workspaceId: task.workspaceId,
        parentId: task.id,
        stageId: task.stageId || undefined,
        name: title.trim(),
        type: "task",
      });
      setTitle("");
      await onRefreshTask();
    } catch (err) {
      console.error("Lỗi khi tạo sub-task:", err);
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleSubtask = async (sub: Activity) => {
    setTogglingId(sub.id);
    try {
      const nextStatus = sub.status === "completed" ? "in_progress" : "completed";
      await apiClient.patch(`/activities/${sub.id}`, { status: nextStatus });
      await onRefreshTask();
    } catch (err) {
      console.error("Lỗi khi cập nhật sub-task:", err);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {progress && (
        <div className="rounded-xl border bg-muted/20 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-1.5">
              <ListTodoIcon className="size-3.5 text-purple-600" />
              {tr("Tiến độ tổng thể", "Overall Progress")}
            </span>
            <span className="font-bold text-purple-600">{progress.percentage}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-purple-600 transition-all"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Sub-task: {progress.completedSubTasks}/{progress.totalSubTasks} • Checklist:{" "}
            {progress.completedChecklistItems}/{progress.totalChecklistItems}
          </p>
        </div>
      )}

      <div className="space-y-2">
        {subTasks.length > 0 ? (
          subTasks.map((sub) => {
            const done = sub.status === "completed";
            return (
              <div
                key={sub.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs hover:bg-muted/30"
              >
                <button
                  type="button"
                  disabled={togglingId === sub.id}
                  onClick={() => handleToggleSubtask(sub)}
                  className="flex items-center gap-2.5 flex-1 text-left cursor-pointer"
                >
                  {togglingId === sub.id ? (
                    <Loader2Icon className="size-4 animate-spin text-purple-600 shrink-0" />
                  ) : done ? (
                    <CheckCircle2Icon className="size-4 fill-emerald-500 text-white shrink-0" />
                  ) : (
                    <CircleIcon className="size-4 text-muted-foreground shrink-0" />
                  )}
                  <span className={cn("font-medium", done && "line-through text-muted-foreground")}>
                    {sub.name}
                  </span>
                </button>
                {onSelectSubTask && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => onSelectSubTask(sub.id)}
                    className="size-7 text-muted-foreground"
                    title="Mở sub-task"
                  >
                    <ExternalLinkIcon className="size-3.5" />
                  </Button>
                )}
              </div>
            );
          })
        ) : (
          <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
            {tr("Chưa có công việc con nào.", "No sub-tasks yet.")}
          </div>
        )}
      </div>

      <form onSubmit={handleCreateSubtask} className="flex items-center gap-2">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tr("Thêm công việc con...", "Add a sub-task...")}
          disabled={isCreating}
          className="h-8 text-xs"
        />
        <Button
          type="submit"
          size="sm"
          disabled={isCreating || !title.trim()}
          className="h-8 gap-1 text-xs bg-purple-600 hover:bg-purple-700 text-white shrink-0"
        >
          {isCreating ? (
            <Loader2Icon className="size-3.5 animate-spin" />
          ) : (
            <PlusIcon className="size-3.5" />
          )}
          {tr("Thêm", "Add")}
        </Button>
      </form>
    </div>
  );
}
