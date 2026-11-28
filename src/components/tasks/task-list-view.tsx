"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace, Stage } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { PriorityBadge } from "./priority-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CalendarIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";

interface TaskListViewProps {
  onSelectTask: (activity: Activity) => void;
  onOpenCreateDialog: () => void;
  filterStageId?: string | null;
  searchQuery?: string;
}

export function TaskListView({
  onSelectTask,
  onOpenCreateDialog,
  filterStageId,
  searchQuery,
}: TaskListViewProps) {
  const { t, locale } = useI18n();
  const { currentWorkspace, isLoading: isWorkspaceLoading } = useWorkspace();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});
  const [addingInStage, setAddingInStage] = useState<string | null>(null);
  const [newTaskName, setNewTaskName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const workspaceId = currentWorkspace?.id;

  const fetchActivities = useCallback(async () => {
    if (!workspaceId) {
      setActivities([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const data = await apiClient.get<Activity[]>("/activities", {
        workspaceId,
      });
      setActivities(data || []);
    } catch (error) {
      console.error("Lỗi khi tải danh sách công việc:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchActivities();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchActivities]);

  const toggleStageCollapse = (stageId: string) => {
    setCollapsedStages((prev) => ({
      ...prev,
      [stageId]: !prev[stageId],
    }));
  };

  // Checkbox toggle hoàn thành công việc
  const handleToggleComplete = async (
    e: React.MouseEvent,
    activity: Activity,
    stages: Stage[]
  ) => {
    e.stopPropagation();

    const isCurrentlyCompleted = activity.status === "completed";
    let targetStageId = activity.stageId;
    const newStatus: Activity["status"] = isCurrentlyCompleted ? "in_progress" : "completed";

    // Nếu chuyển sang hoàn thành, tìm stage Done/Closed
    if (!isCurrentlyCompleted) {
      const doneStage =
        stages.find((s) => s.isCompleted) ||
        stages.find((s) => s.stageGroup === "done") ||
        stages[stages.length - 1];
      if (doneStage) targetStageId = doneStage.id;
    } else {
      // Nếu bỏ hoàn thành, chuyển về stage đầu tiên
      const firstStage = stages[0];
      if (firstStage) targetStageId = firstStage.id;
    }

    // Optimistic update
    setActivities((prev) =>
      prev.map((a) =>
        a.id === activity.id
          ? {
              ...a,
              status: newStatus,
              stageId: targetStageId,
            }
          : a
      )
    );

    try {
      await apiClient.patch(`/activities/${activity.id}`, {
        status: newStatus,
        stageId: targetStageId,
      });
    } catch (error) {
      console.error("Lỗi khi cập nhật trạng thái:", error);
      fetchActivities();
    }
  };

  // Thêm task nhanh ở cuối mỗi stage
  const handleQuickAdd = async (stageId: string) => {
    if (!newTaskName.trim() || !currentWorkspace?.id) return;

    setIsSubmitting(true);
    try {
      const newActivity = await apiClient.post<Activity>("/activities", {
        workspaceId: currentWorkspace.id,
        stageId,
        name: newTaskName.trim(),
      });
      setActivities((prev) => [newActivity, ...prev]);
      setNewTaskName("");
      setAddingInStage(null);
    } catch (error) {
      console.error("Lỗi khi tạo công việc:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isWorkspaceLoading || (isLoading && activities.length === 0)) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  const stages = currentWorkspace?.stages || [];

  const filteredActivities = activities.filter((a) => {
    if (filterStageId && a.stageId !== filterStageId) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = a.name.toLowerCase().includes(q);
      const matchDesc = a.description?.toLowerCase().includes(q);
      if (!matchName && !matchDesc) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-1 flex-col gap-4">
      {/* Top Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">
            {filteredActivities.length} {t("tasks.tasks")}
          </span>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              setIsRefreshing(true);
              fetchActivities();
            }}
            disabled={isRefreshing}
          >
            <RefreshCwIcon
              className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </Button>
        </div>

        <Button size="sm" onClick={onOpenCreateDialog} className="gap-1.5 shadow-xs">
          <PlusIcon className="size-4" />
          <span>{t("tasks.addTask")}</span>
        </Button>
      </div>

      {/* Grouped Stage Sections */}
      <div className="flex flex-col gap-6">
        {stages.map((stage) => {
          const stageActivities = filteredActivities.filter(
            (a) => a.stageId === stage.id
          );
          const isCollapsed = collapsedStages[stage.id];

          return (
            <div
              key={stage.id}
              className="rounded-2xl border bg-card/60 shadow-xs overflow-hidden"
            >
              {/* Stage Group Header */}
              <div
                onClick={() => toggleStageCollapse(stage.id)}
                className="flex items-center justify-between px-4 py-2.5 bg-muted/40 hover:bg-muted/60 transition-colors cursor-pointer select-none"
              >
                <div className="flex items-center gap-2.5">
                  {isCollapsed ? (
                    <ChevronRightIcon className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronDownIcon className="size-4 text-muted-foreground" />
                  )}
                  <span
                    className="size-2.5 rounded-full ring-2 ring-background shadow-xs"
                    style={{ backgroundColor: stage.color || "#3B82F6" }}
                  />
                  <span className="font-semibold text-sm tracking-tight text-foreground">
                    {localizeStageTitle(stage, locale)}
                  </span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                    {stageActivities.length}
                  </span>
                </div>

                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAddingInStage(stage.id);
                  }}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <PlusIcon className="size-3.5" />
                </Button>
              </div>

              {/* Stage Task Rows */}
              {!isCollapsed && (
                <div className="divide-y divide-border/40">
                  {stageActivities.map((activity) => {
                    const isCompleted = activity.status === "completed";
                    return (
                      <div
                        key={activity.id}
                        onClick={() => onSelectTask(activity)}
                        className="group flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors cursor-pointer"
                      >
                        {/* Checkbox completion */}
                        <button
                          type="button"
                          onClick={(e) => handleToggleComplete(e, activity, stages)}
                          className="flex size-5 shrink-0 items-center justify-center rounded-md border border-border text-primary hover:border-primary transition-colors cursor-pointer"
                        >
                          {isCompleted ? (
                            <CheckCircle2Icon className="size-4 fill-emerald-500 text-white" />
                          ) : (
                            <CircleIcon className="size-3.5 text-transparent group-hover:text-muted-foreground/40" />
                          )}
                        </button>

                        {/* Name */}
                        <div className="flex flex-1 items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "text-sm font-medium text-foreground truncate",
                              isCompleted && "line-through text-muted-foreground"
                            )}
                          >
                            {activity.name}
                          </span>
                        </div>

                        {/* Priority */}
                        <div className="hidden sm:block shrink-0">
                          <PriorityBadge priority={activity.priority} />
                        </div>

                        {/* Due Date */}
                        {activity.endTime && (
                          <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                            <CalendarIcon className="size-3" />
                            <span>
                              {new Date(activity.endTime).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
                                day: "2-digit",
                                month: "2-digit",
                              })}
                            </span>
                          </div>
                        )}

                        {/* Assignee Avatars */}
                        <div className="flex items-center -space-x-1.5 shrink-0">
                          {activity.assignees && activity.assignees.length > 0 ? (
                            activity.assignees.slice(0, 2).map((a) => (
                              <div
                                key={a.id}
                                title={a.user.name || a.user.email}
                                className="flex size-6 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 text-[10px] font-bold text-white ring-2 ring-card shadow-xs"
                              >
                                {(a.user.name || a.user.email).slice(0, 2).toUpperCase()}
                              </div>
                            ))
                          ) : (
                            <span className="text-[11px] text-muted-foreground/60 italic hidden lg:inline">
                              {t("tasks.unassigned")}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Inline Add Task Row */}
                  {addingInStage === stage.id ? (
                    <div className="p-3 bg-muted/20">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleQuickAdd(stage.id);
                        }}
                        className="flex items-center gap-2"
                      >
                        <Input
                          autoFocus
                          placeholder={t("tasks.taskNamePlaceholder")}
                          value={newTaskName}
                          onChange={(e) => setNewTaskName(e.target.value)}
                          disabled={isSubmitting}
                          className="h-8 text-sm"
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              setAddingInStage(null);
                              setNewTaskName("");
                            }
                          }}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          disabled={isSubmitting || !newTaskName.trim()}
                          className="h-8 px-3"
                        >
                          {isSubmitting ? (
                            <Loader2Icon className="size-3.5 animate-spin" />
                          ) : (
                            t("common.add")
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setAddingInStage(null);
                            setNewTaskName("");
                          }}
                          className="h-8 px-3"
                        >
                          {t("common.cancel")}
                        </Button>
                      </form>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingInStage(stage.id)}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-xs font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors cursor-pointer"
                    >
                      <PlusIcon className="size-3.5" />
                      <span>{t("tasks.addTaskInline")}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
