"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { KanbanColumn } from "./kanban-column";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  KanbanIcon,
  XIcon,
} from "lucide-react";
import { useI18n } from "@/contexts/i18n-context";

interface KanbanBoardProps {
  onSelectTask: (activity: Activity) => void;
  onOpenCreateDialog: () => void;
  filterStageId?: string | null;
  searchQuery?: string;
}

export function KanbanBoard({
  onSelectTask,
  onOpenCreateDialog,
  filterStageId,
  searchQuery,
}: KanbanBoardProps) {
  const { currentWorkspace, refreshWorkspaces, isLoading: isWorkspaceLoading } = useWorkspace();
  const { t } = useI18n();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Thêm cột mới
  const [isAddingStage, setIsAddingStage] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState("");
  const [isCreatingStage, setIsCreatingStage] = useState(false);

  const fetchActivities = useCallback(async () => {
    if (!currentWorkspace?.id) {
      setActivities([]);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<Activity[]>("/activities", {
        workspaceId: currentWorkspace.id,
      });
      setActivities(data || []);
    } catch (error) {
      console.error("Lỗi khi tải danh sách công việc:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [currentWorkspace?.id]);

  useEffect(() => {
    setIsLoading(true);
    fetchActivities();
  }, [fetchActivities]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchActivities();
  };

  // Kéo thả chuyển cột với OPTIMISTIC UPDATE
  const handleDropTask = async (activityId: string, targetStageId: string) => {
    const originalActivities = [...activities];
    const targetActivity = activities.find((a) => a.id === activityId);
    if (!targetActivity || targetActivity.stageId === targetStageId) return;

    // 1. Optimistic Update UI tức thì
    setActivities((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, stageId: targetStageId } : a
      )
    );

    // 2. Gửi API Gateway ngầm
    try {
      const updated = await apiClient.patch<Activity>(
        `/activities/${activityId}/move`,
        {
          targetStageId,
        }
      );
      setActivities((prev) =>
        prev.map((a) => (a.id === activityId ? updated : a))
      );
    } catch (error) {
      console.error("Lỗi khi di chuyển task:", error);
      setActivities(originalActivities);
    }
  };

  // Thêm nhanh task trực tiếp trong cột
  const handleQuickAddTask = async (stageId: string, name: string) => {
    if (!currentWorkspace?.id) return;

    try {
      const newActivity = await apiClient.post<Activity>("/activities", {
        workspaceId: currentWorkspace.id,
        stageId,
        name,
      });
      setActivities((prev) => [newActivity, ...prev]);
    } catch (error) {
      console.error("Lỗi khi tạo công việc nhanh:", error);
    }
  };

  // Cập nhật stage
  const handleUpdateStage = async (stageId: string, data: { title?: string; color?: string }) => {
    try {
      await apiClient.patch(`/stages/${stageId}`, data);
      await refreshWorkspaces();
    } catch (error) {
      console.error("Lỗi khi cập nhật stage:", error);
    }
  };

  // Xóa stage
  const handleDeleteStage = async (stageId: string) => {
    if (!confirm("Bạn có chắc muốn xóa cột này? Các task trong cột sẽ được chuyển sang cột khác.")) return;
    try {
      await apiClient.delete(`/stages/${stageId}`);
      await refreshWorkspaces();
      await fetchActivities();
    } catch (error) {
      console.error("Lỗi khi xóa stage:", error);
    }
  };

  // Thêm cột mới
  const handleCreateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageTitle.trim() || !currentWorkspace?.id) return;

    setIsCreatingStage(true);
    try {
      await apiClient.post("/stages", {
        workspaceId: currentWorkspace.id,
        title: newStageTitle.trim(),
      });
      setNewStageTitle("");
      setIsAddingStage(false);
      await refreshWorkspaces();
    } catch (error) {
      console.error("Lỗi khi tạo cột mới:", error);
    } finally {
      setIsCreatingStage(false);
    }
  };

  if (isWorkspaceLoading || (isLoading && activities.length === 0)) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!currentWorkspace) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed p-12 text-center">
        <KanbanIcon className="size-12 text-muted-foreground/50 mb-3" />
        <h3 className="text-lg font-bold">Chưa chọn Không gian làm việc</h3>
        <p className="text-sm text-muted-foreground max-w-sm mt-1">
          Vui lòng chọn hoặc tạo mới một Workspace từ thanh bên để xem bảng công việc.
        </p>
      </div>
    );
  }

  const stages = currentWorkspace.stages || [];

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
    <div className="flex flex-1 flex-col h-full overflow-hidden">
      {/* Board Controls */}
      <div className="flex items-center justify-between pb-3 sm:pb-4 gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-semibold text-foreground">
            {filteredActivities.length} {t("tasks.tasks")}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="size-7 p-0 text-muted-foreground hover:text-foreground"
          >
            <RefreshCwIcon
              className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </Button>
        </div>

        <Button
          size="sm"
          onClick={onOpenCreateDialog}
          className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium h-8 text-xs"
        >
          <PlusIcon className="size-3.5" />
          <span>{t("tasks.addTask")}</span>
        </Button>
      </div>

      {/* Columns Container (Horizontal Scroll) */}
      <div className="flex flex-1 gap-4 overflow-x-auto pb-4 pt-1 items-start">
        {stages.map((stage) => {
          const stageActivities = filteredActivities.filter(
            (a) => a.stageId === stage.id
          );
          return (
            <KanbanColumn
              key={stage.id}
              stage={stage}
              activities={stageActivities}
              onTaskClick={onSelectTask}
              onDropTask={handleDropTask}
              onQuickAddTask={handleQuickAddTask}
              onUpdateStage={handleUpdateStage}
              onDeleteStage={handleDeleteStage}
            />
          );
        })}

        {/* Add Stage Column */}
        <div className="flex h-fit min-w-[240px] max-w-[280px] flex-col rounded-2xl border border-dashed border-border/80 p-3 hover:border-purple-500/50 transition-colors">
          {isAddingStage ? (
            <form onSubmit={handleCreateStage} className="space-y-2">
              <Input
                autoFocus
                placeholder={t("stages.stageNamePlaceholder")}
                value={newStageTitle}
                onChange={(e) => setNewStageTitle(e.target.value)}
                disabled={isCreatingStage}
                className="h-8 text-xs bg-card"
                onKeyDown={(e) => {
                  if (e.key === "Escape") setIsAddingStage(false);
                }}
              />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsAddingStage(false)}
                  disabled={isCreatingStage}
                  className="h-7 text-xs px-2"
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isCreatingStage || !newStageTitle.trim()}
                  className="h-7 text-xs px-2.5 bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isCreatingStage ? (
                    <Loader2Icon className="size-3 animate-spin" />
                  ) : (
                    t("common.create")
                  )}
                </Button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingStage(true)}
              className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-muted-foreground hover:text-purple-600 transition-colors cursor-pointer"
            >
              <PlusIcon className="size-4" />
              <span>{t("stages.addStage")}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
