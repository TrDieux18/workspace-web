"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { KanbanColumn } from "./kanban-column";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  KanbanIcon,
  SlidersHorizontalIcon,
  CheckIcon,
} from "lucide-react";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { usePermissions } from "@/hooks/use-permissions";

interface KanbanBoardProps {
  onSelectTask: (activity: Activity) => void;
  onOpenCreateDialog: () => void;
  filterStageId?: string | null;
  searchQuery?: string;
}

const CARD_FIELDS = [
  { key: "description", label: "Mô tả ngắn" },
  { key: "priority", label: "Độ ưu tiên" },
  { key: "dueDate", label: "Hạn chót" },
  { key: "assignees", label: "Người thực hiện" },
];

export function KanbanBoard({
  onSelectTask,
  onOpenCreateDialog,
  filterStageId,
  searchQuery,
}: KanbanBoardProps) {
  const {
    currentWorkspace,
    refreshWorkspaces,
    isLoading: isWorkspaceLoading,
  } = useWorkspace();
  const { t, tr } = useI18n();
  const { confirm, toast } = useFeedback();
  const { canManageStages } = usePermissions();

  const cardFields = [
    { key: "description", label: tr("Mô tả ngắn", "Description") },
    { key: "priority", label: tr("Độ ưu tiên", "Priority") },
    { key: "dueDate", label: tr("Hạn chót", "Due date") },
    { key: "assignees", label: tr("Người thực hiện", "Assignees") },
  ];
  const cardSizeLabels: Record<"small" | "medium" | "large", string> = {
    small: tr("Nhỏ", "Small"),
    medium: tr("Vừa", "Medium"),
    large: tr("Lớn", "Large"),
  };
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(0);

  const [isAddingStage, setIsAddingStage] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState("");
  const [isCreatingStage, setIsCreatingStage] = useState(false);

  const workspaceId = currentWorkspace?.id;

  const fetchActivities = useCallback(async () => {
    if (!workspaceId) {
      setActivities([]);
      setIsLoading(false);
      return;
    }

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
    const id = requestAnimationFrame(() => setNowMs(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await fetchActivities();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchActivities]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    void fetchActivities();
  };

  const viewSettings = currentWorkspace?.viewSettings;
  const shownList = viewSettings?.fields?.shown ?? [
    "name",
    "description",
    "priority",
    "dueDate",
    "assignees",
  ];

  const handleUpdateViewSettings = async (patch: {
    cardSize?: string;
    maxVisibleAssignees?: number;
    fields?: { shown: string[] };
  }) => {
    if (!currentWorkspace?.id) return;
    try {
      await apiClient.patch(
        `/workspaces/${currentWorkspace.id}/view-settings`,
        patch
      );
      await refreshWorkspaces();
    } catch (error) {
      console.error("Lỗi khi lưu cấu hình thẻ:", error);
    }
  };

  const toggleFieldShown = (fieldKey: string) => {
    const set = new Set(shownList);
    if (set.has(fieldKey)) {
      set.delete(fieldKey);
    } else {
      set.add(fieldKey);
    }
    void handleUpdateViewSettings({
      fields: { shown: Array.from(set) },
    });
  };

  const handleDropTask = async (activityId: string, targetStageId: string) => {
    const originalActivities = [...activities];
    const targetActivity = activities.find((a) => a.id === activityId);
    if (!targetActivity || targetActivity.stageId === targetStageId) return;

    setActivities((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, stageId: targetStageId } : a
      )
    );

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

  const handleUpdateStage = async (
    stageId: string,
    data: { title?: string; color?: string }
  ) => {
    try {
      await apiClient.patch(`/stages/${stageId}`, data);
      await refreshWorkspaces();
    } catch (error) {
      console.error("Lỗi khi cập nhật stage:", error);
    }
  };

  const handleDeleteStage = async (stageId: string) => {
    const ok = await confirm({
      title: tr("Xóa cột quy trình", "Delete stage"),
      description: tr(
        "Bạn có chắc muốn xóa cột này? Các task trong cột sẽ được chuyển sang cột khác.",
        "Delete this stage? Tasks in this column will be moved to another stage."
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/stages/${stageId}`);
      await refreshWorkspaces();
      await fetchActivities();
      toast.success(tr("Đã xóa cột quy trình.", "Stage deleted."));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : tr("Không thể xóa cột quy trình.", "Could not delete stage.")
      );
    }
  };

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
        <h3 className="text-lg font-bold">
          {tr("Chưa chọn Không gian làm việc", "No Workspace Selected")}
        </h3>
        <p className="text-sm text-muted-foreground max-w-sm mt-1">
          {tr(
            "Vui lòng chọn hoặc tạo mới một Workspace từ thanh bên để xem bảng công việc.",
            "Select or create a workspace from the sidebar to view the board."
          )}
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
    <div className="flex flex-1 flex-col h-full min-w-0 overflow-hidden">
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

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                />
              }
            >
              <SlidersHorizontalIcon className="size-3.5" />
              <span className="hidden sm:inline">{tr("Hiển thị thẻ", "Card Display")}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 p-2 space-y-2 text-xs">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground px-1">
                  {tr("Kích thước thẻ", "Card Size")}
                </DropdownMenuLabel>
                <div className="grid grid-cols-3 gap-1 px-1">
                  {(["small", "medium", "large"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleUpdateViewSettings({ cardSize: sz })}
                      className={`rounded-md border px-2 py-1 text-[11px] cursor-pointer ${
                        (viewSettings?.cardSize || "medium") === sz
                          ? "border-purple-600 bg-purple-600/10 text-purple-600 font-bold"
                          : "hover:bg-muted"
                      }`}
                    >
                      {cardSizeLabels[sz]}
                    </button>
                  ))}
                </div>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground px-1">
                  {tr("Trường hiển thị", "Visible Fields")}
                </DropdownMenuLabel>
                <div className="space-y-1 px-1">
                  {cardFields.map((field) => {
                    const active = shownList.includes(field.key);
                    return (
                      <button
                        key={field.key}
                        type="button"
                        onClick={() => toggleFieldShown(field.key)}
                        className="flex w-full items-center justify-between rounded px-2 py-1 hover:bg-muted cursor-pointer"
                      >
                        <span>{field.label}</span>
                        {active && <CheckIcon className="size-3.5 text-purple-600" />}
                      </button>
                    );
                  })}
                </div>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="sm"
            onClick={onOpenCreateDialog}
            className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium h-8 text-xs"
          >
            <PlusIcon className="size-3.5" />
            <span>{t("tasks.addTask")}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-1 min-w-0 w-full gap-4 overflow-x-auto pb-4 pt-1 items-start">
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
              onUpdateStage={canManageStages ? handleUpdateStage : undefined}
              onDeleteStage={canManageStages ? handleDeleteStage : undefined}
              canManageStages={canManageStages}
              viewSettings={viewSettings}
              nowMs={nowMs}
            />
          );
        })}

        {canManageStages && (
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
        )}
      </div>
    </div>
  );
}
