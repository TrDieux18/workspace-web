"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Activity,
  ActivityCategory,
  ActivityPriority,
  ActivityProgress,
  ActivitySemesterRef,
  ActivityType,
} from "@/types/activity";
import { useWorkspace } from "@/contexts/workspace-context";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SubtasksPanel } from "./detail/subtasks-panel";
import { FilesLinksPanel } from "./detail/files-links-panel";
import { CommentsPanel } from "./detail/comments-panel";
import { PeoplePanel } from "./detail/people-panel";
import { FeedbackPanel } from "./detail/feedback-panel";
import {
  AlertTriangleIcon,
  AppWindowIcon,
  ArrowLeftIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CheckIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  CircleIcon,
  ClockIcon,
  FlagIcon,
  HistoryIcon,
  Loader2Icon,
  MessageSquareIcon,
  MessageSquarePlusIcon,
  PanelRightIcon,
  PaperclipIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { useOptionalRealtime } from "@/contexts/realtime-context";

interface TaskDetailSheetProps {
  activityId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskUpdated?: () => void;
  initialTab?: DetailTab;
  highlightCommentId?: string | null;
}

type DetailTab = "details" | "files" | "comments" | "feedback" | "people" | "activity";

export function TaskDetailSheet({
  activityId,
  open,
  onOpenChange,
  onTaskUpdated,
  initialTab,
  highlightCommentId,
}: TaskDetailSheetProps) {
  const { currentWorkspace } = useWorkspace();
  const { t, tr, locale } = useI18n();
  const { toast } = useFeedback();
  const realtime = useOptionalRealtime();

  const [subTaskOverrideId, setSubTaskOverrideId] = useState<string | null>(null);
  const activeTaskId = subTaskOverrideId || activityId;

  const [task, setTask] = useState<Activity | null>(null);
  const [progress, setProgress] = useState<ActivityProgress | null>(null);
  const [categories, setCategories] = useState<ActivityCategory[]>([]);
  const [semesters, setSemesters] = useState<ActivitySemesterRef[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [viewMode, setViewMode] = useState<"center" | "side">("center");
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab || "details");

  // Form states
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<ActivityType>("task");
  const [priority, setPriority] = useState<ActivityPriority>("medium");
  const [stageId, setStageId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [estimateTime, setEstimateTime] = useState("");
  const [location, setLocation] = useState("");
  const [onlineLink, setOnlineLink] = useState("");
  const [mandatory, setMandatory] = useState(false);
  const [instructorCount, setInstructorCount] = useState("");
  const [studentCount, setStudentCount] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [newChecklistName, setNewChecklistName] = useState("");
  const [newItemContents, setNewItemContents] = useState<Record<string, string>>({});

  const PRIORITY_CONFIG: Record<ActivityPriority, { label: string; color: string }> = {
    urgent: { label: t("priority.urgent"), color: "#EF4444" },
    high: { label: t("priority.high"), color: "#F59E0B" },
    medium: { label: t("priority.medium"), color: "#3B82F6" },
    low: { label: t("priority.low"), color: "#94A3B8" },
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("clickup_task_view_mode");
    if (saved === "side" || saved === "center") {
      const id = requestAnimationFrame(() => setViewMode(saved));
      return () => cancelAnimationFrame(id);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      const id = requestAnimationFrame(() => setSubTaskOverrideId(null));
      return () => cancelAnimationFrame(id);
    }
    if (initialTab) {
      const id = requestAnimationFrame(() => setActiveTab(initialTab));
      return () => cancelAnimationFrame(id);
    }
  }, [open, activityId, initialTab]);

  const toggleViewMode = () => {
    const next = viewMode === "center" ? "side" : "center";
    setViewMode(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("clickup_task_view_mode", next);
    }
  };

  const applyTaskData = (data: Activity) => {
    setTask(data);
    setName(data.name);
    setDescription(data.description || "");
    setType(data.type || "task");
    setPriority(data.priority || "medium");
    setStageId(data.stageId || "");
    setCategoryId(data.categoryId || "");
    setSemesterId(data.semesterId || "");
    setStartTime(data.startTime ? data.startTime.slice(0, 16) : "");
    setEndTime(data.endTime ? data.endTime.slice(0, 16) : "");
    setEstimateTime(data.estimateTime != null ? String(data.estimateTime) : "");
    setLocation(data.location || "");
    setOnlineLink(data.onlineLink || "");
    setMandatory(Boolean(data.mandatory));
    setInstructorCount(data.instructorCount != null ? String(data.instructorCount) : "");
    setStudentCount(data.studentCount != null ? String(data.studentCount) : "");
  };

  const refreshTask = useCallback(async () => {
    if (!activeTaskId) return;
    const [detail, prog] = await Promise.all([
      apiClient.get<Activity>(`/activities/${activeTaskId}`),
      apiClient
        .get<ActivityProgress>(`/activities/${activeTaskId}/progress`)
        .catch(() => null),
    ]);
    applyTaskData(detail);
    setProgress(prog);
  }, [activeTaskId]);

  useEffect(() => {
    if (!activeTaskId || !open) return;
    let cancelled = false;

    void (async () => {
      setIsLoading(true);
      try {
        const [detail, prog, catList, semList] = await Promise.all([
          apiClient.get<Activity>(`/activities/${activeTaskId}`),
          apiClient
            .get<ActivityProgress>(`/activities/${activeTaskId}/progress`)
            .catch(() => null),
          apiClient
            .get<ActivityCategory[]>("/activities/category")
            .catch(() => [] as ActivityCategory[]),
          apiClient
            .get<
              | ActivitySemesterRef[]
              | { items?: ActivitySemesterRef[]; data?: ActivitySemesterRef[] }
            >("/semesters", { limit: 100 })
            .catch(() => [] as ActivitySemesterRef[]),
        ]);
        if (!cancelled) {
          applyTaskData(detail);
          setProgress(prog);
          setCategories(Array.isArray(catList) ? catList : []);
          const sems = Array.isArray(semList)
            ? semList
            : Array.isArray(semList?.items)
              ? semList.items
              : Array.isArray(semList?.data)
                ? semList.data
                : [];
          setSemesters(sems);
        }
      } catch (err) {
        console.error("Lỗi khi tải chi tiết task:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTaskId, open]);

  // Live refresh comments & details while TaskDetailSheet is open
  useEffect(() => {
    if (!open || !activeTaskId || !realtime) return;
    return realtime.subscribeActivity((evt) => {
      if (
        evt.activityId === activeTaskId &&
        (evt.action === "commented" || evt.action === "updated")
      ) {
        void refreshTask();
      }
    });
  }, [open, activeTaskId, realtime, refreshTask]);

  const handleSaveBasic = async () => {
    if (!task) return;
    setIsSaving(true);
    try {
      await apiClient.patch(`/activities/${task.id}`, {
        name: name.trim() || task.name,
        description: description || undefined,
        type,
        priority,
        stageId: stageId || undefined,
        categoryId: categoryId || null,
        semesterId: semesterId || null,
        startTime: startTime ? new Date(startTime).toISOString() : null,
        endTime: endTime ? new Date(endTime).toISOString() : null,
        estimateTime: estimateTime ? Number(estimateTime) : null,
        location: location.trim() || null,
        onlineLink: onlineLink.trim() || null,
        mandatory,
        instructorCount: instructorCount ? Number(instructorCount) : null,
        studentCount: studentCount ? Number(studentCount) : null,
      });
      await refreshTask();
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi cập nhật task:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!task) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/activities/${task.id}`);
      setDeleteConfirmOpen(false);
      onOpenChange(false);
      onTaskUpdated?.();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa công việc này.", "Could not delete this task.")
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAddChecklist = async () => {
    if (!newChecklistName.trim() || !task) return;
    try {
      await apiClient.post(`/activities/${task.id}/checklists`, {
        name: newChecklistName.trim(),
      });
      setNewChecklistName("");
      await refreshTask();
      onTaskUpdated?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChecklist = async (checklistId: string) => {
    try {
      await apiClient.delete(`/activities/checklists/${checklistId}`);
      await refreshTask();
      onTaskUpdated?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddChecklistItem = async (checklistId: string) => {
    const content = newItemContents[checklistId]?.trim();
    if (!content) return;
    try {
      await apiClient.post(`/activities/checklists/${checklistId}/items`, { content });
      setNewItemContents((prev) => ({ ...prev, [checklistId]: "" }));
      await refreshTask();
      onTaskUpdated?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleChecklistItem = async (itemId: string, currentDone: boolean) => {
    try {
      await apiClient.patch(`/activities/checklist-items/${itemId}`, {
        isDone: !currentDone,
      });
      await refreshTask();
      onTaskUpdated?.();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    try {
      await apiClient.delete(`/activities/checklist-items/${itemId}`);
      await refreshTask();
      onTaskUpdated?.();
    } catch (err) {
      console.error(err);
    }
  };

  const stages = currentWorkspace?.stages || [];
  const members = currentWorkspace?.members || [];
  const currentStage = stages.find((s) => s.id === stageId) || task?.stage;

  const renderContent = () => {
    if (isLoading || !task) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-12">
          <Loader2Icon className="size-8 animate-spin text-purple-600" />
          <span className="text-xs text-muted-foreground">
            {tr("Đang tải chi tiết công việc...", "Loading task details...")}
          </span>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col h-full overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b px-5 py-3 bg-muted/20 gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {subTaskOverrideId && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setSubTaskOverrideId(null)}
                className="h-7 px-2 text-xs gap-1"
              >
                <ArrowLeftIcon className="size-3.5" />
                {tr("Task cha", "Parent task")}
              </Button>
            )}
            <span className="text-xs text-muted-foreground hidden sm:inline">
              {currentWorkspace?.name || "Workspace"} /
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs hover:bg-muted/60 cursor-pointer"
                  />
                }
              >
                <span
                  className="size-2 rounded-full shrink-0"
                  style={{ backgroundColor: currentStage?.color || "#8B5CF6" }}
                />
                <span>
                  {currentStage ? localizeStageTitle(currentStage, locale) : t("tasks.status")}
                </span>
                <ChevronDownIcon className="size-3 text-muted-foreground ml-0.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 p-1">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground">
                    {t("tasks.stage")}
                  </DropdownMenuLabel>
                  {stages.map((s) => (
                    <DropdownMenuItem
                      key={s.id}
                      onClick={() => setStageId(s.id)}
                      className="flex items-center justify-between text-xs cursor-pointer py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: s.color || "#8B5CF6" }}
                        />
                        <span className={cn(s.id === stageId && "font-bold")}>
                          {localizeStageTitle(s, locale)}
                        </span>
                      </div>
                      {s.id === stageId && <CheckIcon className="size-3.5 text-purple-600" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs hover:bg-muted/60 cursor-pointer"
                  />
                }
              >
                <FlagIcon
                  className="size-3.5 shrink-0"
                  style={{ color: PRIORITY_CONFIG[priority]?.color || "#94A3B8" }}
                />
                <span>{PRIORITY_CONFIG[priority]?.label}</span>
                <ChevronDownIcon className="size-3 text-muted-foreground ml-0.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44 p-1">
                {(["urgent", "high", "medium", "low"] as ActivityPriority[]).map((p) => (
                  <DropdownMenuItem
                    key={p}
                    onClick={() => setPriority(p)}
                    className="flex items-center justify-between text-xs cursor-pointer py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <FlagIcon
                        className="size-3.5"
                        style={{ color: PRIORITY_CONFIG[p].color }}
                      />
                      <span>{PRIORITY_CONFIG[p].label}</span>
                    </div>
                    {p === priority && <CheckIcon className="size-3.5 text-purple-600" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleSaveBasic}
              disabled={isSaving}
              className="h-8 gap-1.5 px-3 text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white shadow-xs"
            >
              {isSaving ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <SaveIcon className="size-3.5" />
              )}
              <span>{isSaving ? t("tasks.saving") : t("tasks.saveChanges")}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleViewMode}
              className="size-8 text-muted-foreground"
              title={viewMode === "center" ? "Side peek" : "Center modal"}
            >
              {viewMode === "center" ? (
                <PanelRightIcon className="size-4" />
              ) : (
                <AppWindowIcon className="size-4" />
              )}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="size-8 text-muted-foreground rounded-lg"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
          {/* Main Left Column */}
          <div className="flex-1 min-w-0 flex flex-col overflow-y-auto p-6 space-y-5 lg:border-r border-border/60">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("tasks.taskNamePlaceholder")}
              className="text-xl font-bold border-transparent hover:border-border focus:border-purple-600 px-2 h-auto py-1.5 shadow-none"
            />

            {/* Tab Bar */}
            <div className="flex flex-wrap border-b text-xs font-semibold text-muted-foreground gap-1">
              {(
                [
                  { id: "details", label: tr("Chi tiết", "Details"), icon: CheckSquareIcon },
                  {
                    id: "files",
                    label: `${tr("Tệp & Link", "Files & Links")} (${(task.files?.length || 0) + (task.links?.length || 0)})`,
                    icon: PaperclipIcon,
                  },
                  {
                    id: "comments",
                    label: `${t("tasks.comments")} (${task.comments?.length || 0})`,
                    icon: MessageSquareIcon,
                  },
                  {
                    id: "feedback",
                    label: tr("Phản hồi", "Feedback"),
                    icon: MessageSquarePlusIcon,
                  },
                  {
                    id: "people",
                    label: `${tr("Nhân sự", "People")} (${task.assignees?.length || 0})`,
                    icon: UsersIcon,
                  },
                  {
                    id: "activity",
                    label: `${tr("Lịch sử", "Activity")} (${task.logs?.length || 0})`,
                    icon: HistoryIcon,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "px-3 py-2 border-b-2 -mb-px flex items-center gap-1.5 transition-colors cursor-pointer",
                      activeTab === tab.id
                        ? "border-purple-600 text-foreground font-bold"
                        : "border-transparent hover:text-foreground"
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeTab === "details" && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    {t("tasks.description")}
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("tasks.descriptionPlaceholder")}
                    className="w-full rounded-xl border border-input bg-card/60 p-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-purple-600"
                  />
                </div>

                {/* Subtasks */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    {tr("Công việc con (Sub-tasks)", "Sub-tasks")}
                  </span>
                  <SubtasksPanel
                    task={task}
                    progress={progress}
                    onRefreshTask={refreshTask}
                    onSelectSubTask={(subId) => setSubTaskOverrideId(subId)}
                  />
                </div>

                {/* Checklists */}
                <div className="space-y-3">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <CheckSquareIcon className="size-4 text-purple-600" />
                    {t("tasks.checklists")}
                  </span>

                  {task.checklists &&
                    task.checklists.map((cl) => {
                      const total = cl.items?.length || 0;
                      const done = cl.items?.filter((i) => i.isDone).length || 0;
                      const percent = total > 0 ? Math.round((done / total) * 100) : 0;
                      return (
                        <div
                          key={cl.id}
                          className="rounded-xl border bg-card p-4 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm">{cl.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground font-semibold">
                                {done}/{total} ({percent}%)
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteChecklist(cl.id)}
                                className="size-6 text-muted-foreground hover:text-rose-500"
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            </div>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className="h-full bg-purple-600"
                              style={{ width: `${percent}%` }}
                            />
                          </div>

                          <div className="space-y-1">
                            {cl.items?.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 p-1 rounded-lg hover:bg-muted/40 group"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleChecklistItem(item.id, item.isDone)
                                  }
                                  className="flex items-center gap-2 flex-1 text-left cursor-pointer"
                                >
                                  {item.isDone ? (
                                    <CheckCircle2Icon className="size-4 fill-emerald-500 text-white shrink-0" />
                                  ) : (
                                    <CircleIcon className="size-4 text-muted-foreground/60 shrink-0" />
                                  )}
                                  <span
                                    className={cn(
                                      "text-sm",
                                      item.isDone && "line-through text-muted-foreground"
                                    )}
                                  >
                                    {item.content}
                                  </span>
                                </button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteChecklistItem(item.id)}
                                  className="size-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-rose-500"
                                >
                                  <Trash2Icon className="size-3.5" />
                                </Button>
                              </div>
                            ))}

                            <div className="flex items-center gap-2 pt-1">
                              <Input
                                placeholder={t("tasks.checklistItemPlaceholder")}
                                value={newItemContents[cl.id] || ""}
                                onChange={(e) =>
                                  setNewItemContents((prev) => ({
                                    ...prev,
                                    [cl.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    void handleAddChecklistItem(cl.id);
                                  }
                                }}
                                className="h-8 text-xs"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleAddChecklistItem(cl.id)}
                                className="h-8 text-xs"
                              >
                                {t("common.add")}
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                  <div className="flex items-center gap-2">
                    <Input
                      placeholder={t("tasks.checklistPlaceholder")}
                      value={newChecklistName}
                      onChange={(e) => setNewChecklistName(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleAddChecklist}
                      disabled={!newChecklistName.trim()}
                      className="h-9 text-xs gap-1 shrink-0"
                    >
                      <PlusIcon className="size-3.5" />
                      {t("tasks.addChecklist")}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "files" && (
              <FilesLinksPanel task={task} onRefreshTask={refreshTask} />
            )}
            {activeTab === "comments" && (
              <CommentsPanel
                task={task}
                onRefreshTask={refreshTask}
                highlightCommentId={highlightCommentId}
              />
            )}
            {activeTab === "feedback" && (
              <FeedbackPanel task={task} onRefreshTask={refreshTask} />
            )}
            {activeTab === "people" && (
              <PeoplePanel task={task} members={members} onRefreshTask={refreshTask} />
            )}

            {activeTab === "activity" && (
              <div className="space-y-2.5 pt-1">
                {task.logs && task.logs.length > 0 ? (
                  task.logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 rounded-lg border bg-muted/20 p-2.5 text-xs"
                    >
                      <ClockIcon className="size-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      <div className="flex-1">
                        <p className="font-medium text-foreground">
                          {log.message || log.action}
                        </p>
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString(
                            locale === "vi" ? "vi-VN" : "en-US"
                          )}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
                    {t("tasks.noHistory")}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="w-full lg:w-72 shrink-0 bg-muted/10 overflow-y-auto p-5 space-y-4 border-t lg:border-t-0 text-xs">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              {t("tasks.attributes")}
            </span>

            <div className="space-y-1.5">
              <label className="font-semibold">{tr("Loại hoạt động", "Activity Type")}</label>
              <Select
                value={type}
                onValueChange={(val) => setType(val as ActivityType)}
                options={[
                  { value: "task", label: tr("Công việc (Task)", "Task") },
                  { value: "event", label: tr("Sự kiện (Event)", "Event") },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">{tr("Danh mục", "Category")}</label>
              <Select
                value={categoryId}
                onValueChange={setCategoryId}
                placeholder={tr("-- Không chọn --", "-- None --")}
                options={[
                  { value: "", label: tr("-- Không chọn --", "-- None --") },
                  ...categories.map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">{tr("Học kỳ", "Semester")}</label>
              <Select
                value={semesterId}
                onValueChange={setSemesterId}
                placeholder={tr("-- Không gắn học kỳ --", "-- No semester --")}
                options={[
                  { value: "", label: tr("-- Không gắn học kỳ --", "-- No semester --") },
                  ...semesters.map((sem) => ({
                    value: sem.id,
                    label: sem.name,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 text-purple-600" />
                {t("tasks.startDate")}
              </label>
              <Input
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-8 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 text-purple-600" />
                {t("tasks.dueDate")}
              </label>
              <Input
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-8 text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold">
                {tr("Thời gian ước tính (phút)", "Estimated Time (min)")}
              </label>
              <Input
                type="number"
                min={0}
                value={estimateTime}
                onChange={(e) => setEstimateTime(e.target.value)}
                placeholder={tr("VD: 120", "e.g., 120")}
                className="h-8 text-xs bg-background"
              />
            </div>

            {type === "event" && (
              <div className="space-y-3 rounded-xl border bg-background p-3">
                <span className="text-[11px] font-bold uppercase text-purple-600 block">
                  {tr("Thông tin Sự kiện", "Event Details")}
                </span>
                <div className="space-y-1">
                  <label className="font-medium">{tr("Địa điểm", "Location")}</label>
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={tr("Hội trường / Phòng...", "Hall / Room...")}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-medium">{tr("Link trực tuyến", "Online Link")}</label>
                  <Input
                    value={onlineLink}
                    onChange={(e) => setOnlineLink(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    className="h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="font-medium">{tr("Số GV", "Lecturers")}</label>
                    <Input
                      type="number"
                      min={0}
                      value={instructorCount}
                      onChange={(e) => setInstructorCount(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium">{tr("Số SV", "Students")}</label>
                    <Input
                      type="number"
                      min={0}
                      value={studentCount}
                      onChange={(e) => setStudentCount(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mandatory}
                    onChange={(e) => setMandatory(e.target.checked)}
                  />
                  <span>{tr("Bắt buộc tham gia", "Mandatory attendance")}</span>
                </label>
              </div>
            )}

            <div className="pt-3 border-t">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteConfirmOpen(true)}
                className="w-full text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20 justify-start gap-2 h-8"
              >
                <Trash2Icon className="size-3.5" />
                <span>{t("tasks.deleteTask")}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {viewMode === "center" ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-4xl md:max-w-5xl lg:max-w-5xl w-[95vw] h-[88vh] max-h-[850px] p-0 gap-0 overflow-hidden rounded-2xl border shadow-2xl flex flex-col bg-background"
          >
            {renderContent()}
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-full data-[side=right]:w-full data-[side=right]:sm:max-w-4xl p-0 gap-0 flex flex-col h-full bg-background overflow-hidden"
          >
            {renderContent()}
          </SheetContent>
        </Sheet>
      )}

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="max-w-md">
          <div className="flex items-center gap-2 text-rose-600">
            <AlertTriangleIcon className="size-5" />
            <h3 className="text-base font-bold">{t("tasks.deleteTaskConfirm")}</h3>
          </div>
          <p className="text-xs text-muted-foreground mt-2">{t("tasks.deleteTaskDesc")}</p>
          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteConfirmOpen(false)}
              className="text-xs h-8"
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteTask}
              disabled={isDeleting}
              className="text-xs h-8"
            >
              {isDeleting && <Loader2Icon className="size-3.5 animate-spin mr-1" />}
              {t("tasks.confirmDelete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
