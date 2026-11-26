"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Activity, ActivityPriority } from "@/types/activity";
import { useWorkspace } from "@/contexts/workspace-context";
import { apiClient } from "@/lib/api-client";
import { PriorityBadge } from "./priority-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CalendarIcon,
  CheckCircle2Icon,
  CheckSquareIcon,
  CircleIcon,
  ClockIcon,
  HistoryIcon,
  Loader2Icon,
  MessageSquareIcon,
  PlusIcon,
  SendIcon,
  Trash2Icon,
  UserIcon,
  UsersIcon,
  FlagIcon,
  ChevronDownIcon,
  CheckIcon,
  XIcon,
  PanelRightIcon,
  AppWindowIcon,
  SaveIcon,
  AlertTriangleIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { useI18n } from "@/contexts/i18n-context";

interface TaskDetailSheetProps {
  activityId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskUpdated?: () => void;
}

export function TaskDetailSheet({
  activityId,
  open,
  onOpenChange,
  onTaskUpdated,
}: TaskDetailSheetProps) {
  const { currentWorkspace } = useWorkspace();
  const { t } = useI18n();
  const [task, setTask] = useState<Activity | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const PRIORITY_CONFIG: Record<
    ActivityPriority,
    { label: string; color: string }
  > = {
    urgent: { label: t("priority.urgent"), color: "#EF4444" },
    high: { label: t("priority.high"), color: "#F59E0B" },
    medium: { label: t("priority.medium"), color: "#3B82F6" },
    low: { label: t("priority.low"), color: "#94A3B8" },
  };

  // View mode: Center Modal ("ở giữa màn" - ClickUp default) vs Side Sheet
  const [viewMode, setViewMode] = useState<"center" | "side">("center");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("clickup_task_view_mode");
      if (saved === "side" || saved === "center") {
        setViewMode(saved);
      }
    }
  }, []);

  const toggleViewMode = () => {
    const next = viewMode === "center" ? "side" : "center";
    setViewMode(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("clickup_task_view_mode", next);
    }
  };

  // Form states
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<ActivityPriority>("medium");
  const [stageId, setStageId] = useState("");
  const [endTime, setEndTime] = useState("");
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete modal confirmation
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Checklists
  const [newChecklistName, setNewChecklistName] = useState("");
  const [newItemContents, setNewItemContents] = useState<Record<string, string>>({});

  // Comments
  const [commentContent, setCommentContent] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Active tab in details
  const [activeTab, setActiveTab] = useState<"details" | "comments" | "activity">("details");

  const stages = currentWorkspace?.stages || [];
  const members = currentWorkspace?.members || [];

  // Tải chi tiết task khi activityId thay đổi
  useEffect(() => {
    if (!activityId || !open) {
      setTask(null);
      return;
    }

    let isMounted = true;
    setIsLoading(true);

    apiClient
      .get<Activity>(`/activities/${activityId}`)
      .then((data) => {
        if (!isMounted) return;
        setTask(data);
        setName(data.name);
        setDescription(data.description || "");
        setPriority(data.priority || "medium");
        setStageId(data.stageId || "");
        setEndTime(data.endTime ? data.endTime.slice(0, 16) : "");
        setSelectedAssigneeId(
          data.assignees && data.assignees.length > 0 ? data.assignees[0].userId : null
        );
      })
      .catch((err) => {
        console.error("Lỗi khi tải chi tiết task:", err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activityId, open]);

  // Lưu thông tin cơ bản
  const handleSaveBasic = async () => {
    if (!task) return;
    setIsSaving(true);
    try {
      const updated = await apiClient.patch<Activity>(`/activities/${task.id}`, {
        name: name.trim() || task.name,
        description: description || undefined,
        priority,
        stageId: stageId || undefined,
        endTime: endTime ? new Date(endTime).toISOString() : null,
        assigneeIds: selectedAssigneeId ? [selectedAssigneeId] : [],
      });
      setTask(updated);
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi cập nhật task:", err);
    } finally {
      setIsSaving(false);
    }
  };

  // Xóa task
  const handleDeleteTask = async () => {
    if (!task) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/activities/${task.id}`);
      setDeleteConfirmOpen(false);
      onOpenChange(false);
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi xóa task:", err);
      alert("Không thể xóa công việc này.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Toggle item trong checklist
  const handleToggleChecklistItem = async (itemId: string, currentDone: boolean) => {
    if (!task) return;
    try {
      await apiClient.patch(`/activities/checklist-items/${itemId}`, {
        isDone: !currentDone,
      });

      setTask((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          checklists: prev.checklists?.map((c) => ({
            ...c,
            items: c.items.map((i) =>
              i.id === itemId ? { ...i, isDone: !currentDone } : i
            ),
          })),
        };
      });
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi cập nhật checklist:", err);
    }
  };

  // Xóa item trong checklist
  const handleDeleteChecklistItem = async (checklistId: string, itemId: string) => {
    if (!task) return;
    try {
      await apiClient.delete(`/activities/checklist-items/${itemId}`);
      setTask((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          checklists: prev.checklists?.map((c) =>
            c.id === checklistId
              ? { ...c, items: c.items.filter((i) => i.id !== itemId) }
              : c
          ),
        };
      });
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi xóa mục checklist:", err);
    }
  };

  // Xóa cả checklist
  const handleDeleteChecklist = async (checklistId: string) => {
    if (!task) return;
    try {
      await apiClient.delete(`/activities/checklists/${checklistId}`);
      setTask((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          checklists: prev.checklists?.filter((c) => c.id !== checklistId),
        };
      });
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi xóa danh sách checklist:", err);
    }
  };

  // Thêm mục con vào checklist
  const handleAddChecklistItem = async (checklistId: string) => {
    const content = newItemContents[checklistId]?.trim();
    if (!content || !task) return;

    try {
      const newItem = await apiClient.post<any>(
        `/activities/checklists/${checklistId}/items`,
        { content }
      );

      setTask((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          checklists: prev.checklists?.map((c) =>
            c.id === checklistId
              ? { ...c, items: [...(c.items || []), newItem] }
              : c
          ),
        };
      });

      setNewItemContents((prev) => ({ ...prev, [checklistId]: "" }));
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi thêm mục checklist:", err);
    }
  };

  // Thêm checklist mới
  const handleAddChecklist = async () => {
    if (!newChecklistName.trim() || !task) return;

    try {
      const newCl = await apiClient.post<any>(
        `/activities/${task.id}/checklists`,
        { name: newChecklistName.trim() }
      );

      setTask((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          checklists: [...(prev.checklists || []), newCl],
        };
      });

      setNewChecklistName("");
      onTaskUpdated?.();
    } catch (err) {
      console.error("Lỗi khi tạo checklist:", err);
    }
  };

  // Gửi bình luận
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentContent.trim() || !task) return;

    setIsSubmittingComment(true);
    try {
      const newComment = await apiClient.post<any>(
        `/activities/${task.id}/comments`,
        { content: commentContent.trim() }
      );

      setTask((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          comments: [newComment, ...(prev.comments || [])],
        };
      });

      setCommentContent("");
    } catch (err) {
      console.error("Lỗi khi đăng bình luận:", err);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const currentStage = stages.find((s) => s.id === stageId) || task?.stage;
  const assignedMember = members.find((m) => m.userId === selectedAssigneeId);

  // Content JSX reused in both Center Dialog and Side Sheet
  const renderContent = () => {
    if (isLoading || !task) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-12">
          <Loader2Icon className="size-8 animate-spin text-purple-600" />
          <span className="text-xs text-muted-foreground">Đang tải chi tiết công việc...</span>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col h-full overflow-hidden">
        {/* Top Header Bar: Status, Priority, Save button & Close (NO OVERLAP) */}
        <div className="flex items-center justify-between border-b px-5 py-3 bg-muted/20 gap-3 shrink-0">
          {/* Left: Breadcrumb / Status & Priority Dropdowns */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground hidden sm:inline">
              {currentWorkspace?.name || "Workspace"} /
            </span>

            {/* ClickUp Stage / Status Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs hover:bg-muted/60 transition-colors cursor-pointer"
                  />
                }
              >
                <span
                  className="size-2 rounded-full shrink-0"
                  style={{ backgroundColor: currentStage?.color || "#8B5CF6" }}
                />
                <span>{currentStage?.title || t("tasks.status")}</span>
                <ChevronDownIcon className="size-3 text-muted-foreground ml-0.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48 p-1">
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
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: s.color || "#8B5CF6" }}
                      />
                      <span className={cn(s.id === stageId && "font-bold text-foreground")}>
                        {s.title}
                      </span>
                    </div>
                    {s.id === stageId && <CheckIcon className="size-3.5 text-purple-600" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* ClickUp Priority Flag Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs hover:bg-muted/60 transition-colors cursor-pointer"
                  />
                }
              >
                <FlagIcon
                  className="size-3.5 shrink-0"
                  style={{ color: PRIORITY_CONFIG[priority]?.color || "#94A3B8" }}
                />
                <span>{PRIORITY_CONFIG[priority]?.label || t("tasks.priority")}</span>
                <ChevronDownIcon className="size-3 text-muted-foreground ml-0.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-44 p-1">
                <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground">
                  {t("tasks.priority")}
                </DropdownMenuLabel>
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
                      <span className={cn(p === priority && "font-bold text-foreground")}>
                        {PRIORITY_CONFIG[p].label}
                      </span>
                    </div>
                    {p === priority && <CheckIcon className="size-3.5 text-purple-600" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Right: Save button, View Mode Switcher, Clean Close button */}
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

            {/* Switch between Center Modal ("ở giữa màn") & Side Sheet */}
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleViewMode}
              className="size-8 text-muted-foreground hover:text-foreground hover:bg-muted"
              title={
                viewMode === "center"
                  ? "Side peek"
                  : "Center modal"
              }
            >
              {viewMode === "center" ? (
                <PanelRightIcon className="size-4" />
              ) : (
                <AppWindowIcon className="size-4" />
              )}
            </Button>

            {/* Custom Close Button: ALWAYS visible and NEVER overlapping */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="size-8 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
              title="Close (ESC)"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
        </div>

        {/* Body Container: Split into Left Content (65%) and Right Attributes (35%) */}
        <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
          {/* Main Left Column: Title, Description, Checklists, Comments, Logs */}
          <div className="flex-1 flex flex-col overflow-y-auto p-6 space-y-6 lg:border-r border-border/60">
            {/* Task Title */}
            <div className="space-y-1">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tiêu đề công việc..."
                className="text-xl font-bold border-transparent hover:border-border focus:border-purple-600 px-2 h-auto py-1.5 shadow-none transition-colors"
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {t("tasks.description")}
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("tasks.descriptionPlaceholder")}
                className="w-full rounded-xl border border-input bg-card/60 p-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-purple-600 transition-all resize-y shadow-2xs"
              />
            </div>

            {/* Checklists Section */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <CheckSquareIcon className="size-4 text-purple-600" />
                  {t("tasks.checklists")}
                </span>
              </div>

              {task.checklists && task.checklists.length > 0 && (
                <div className="space-y-3">
                  {task.checklists.map((cl) => {
                    const total = cl.items?.length || 0;
                    const done = cl.items?.filter((i) => i.isDone).length || 0;
                    const percent = total > 0 ? Math.round((done / total) * 100) : 0;

                    return (
                      <div
                        key={cl.id}
                        className="rounded-xl border bg-card p-4 space-y-3 shadow-2xs"
                      >
                        {/* Checklist Header */}
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-foreground">
                            {cl.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground font-semibold">
                              {done}/{total} ({percent}%)
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteChecklist(cl.id)}
                              className="size-6 text-muted-foreground hover:text-rose-500"
                              title="Delete"
                            >
                              <Trash2Icon className="size-3.5" />
                            </Button>
                          </div>
                        </div>

                        {/* Progress bar */}
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full bg-purple-600 transition-all duration-300"
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        {/* Items */}
                        <div className="space-y-1.5 pt-1">
                          {cl.items?.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-muted/40 transition-colors group"
                            >
                              <div
                                onClick={() =>
                                  handleToggleChecklistItem(item.id, item.isDone)
                                }
                                className="flex items-center gap-2.5 flex-1 cursor-pointer"
                              >
                                {item.isDone ? (
                                  <CheckCircle2Icon className="size-4 fill-emerald-500 text-white shrink-0" />
                                ) : (
                                  <CircleIcon className="size-4 text-muted-foreground/60 shrink-0" />
                                )}
                                <span
                                  className={cn(
                                    "text-sm flex-1 text-foreground",
                                    item.isDone && "line-through text-muted-foreground"
                                  )}
                                >
                                  {item.content}
                                </span>
                              </div>

                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  handleDeleteChecklistItem(cl.id, item.id)
                                }
                                className="size-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-rose-500 transition-opacity"
                                title="Delete"
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            </div>
                          ))}

                          {/* Add item input */}
                          <div className="flex items-center gap-2 pt-1.5">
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
                                  handleAddChecklistItem(cl.id);
                                }
                              }}
                              className="h-8 text-xs bg-muted/30"
                            />
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAddChecklistItem(cl.id)}
                              className="h-8 text-xs shrink-0"
                            >
                              {t("common.add")}
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add new checklist row */}
              <div className="flex items-center gap-2 pt-1">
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

            {/* Bottom Tabs: Comments & Activity Log */}
            <div className="space-y-4 pt-2">
              <div className="flex border-b text-xs font-semibold text-muted-foreground">
                <button
                  type="button"
                  onClick={() => setActiveTab("details")}
                  className={cn(
                    "px-4 py-2 border-b-2 -mb-px transition-colors cursor-pointer",
                    activeTab === "details"
                      ? "border-purple-600 text-foreground font-bold"
                      : "border-transparent hover:text-foreground"
                  )}
                >
                  {t("tasks.detailsAndSubtasks")}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("comments")}
                  className={cn(
                    "px-4 py-2 border-b-2 -mb-px flex items-center gap-1.5 transition-colors cursor-pointer",
                    activeTab === "comments"
                      ? "border-purple-600 text-foreground font-bold"
                      : "border-transparent hover:text-foreground"
                  )}
                >
                  <MessageSquareIcon className="size-3.5" />
                  {t("tasks.comments")} ({task.comments?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("activity")}
                  className={cn(
                    "px-4 py-2 border-b-2 -mb-px flex items-center gap-1.5 transition-colors cursor-pointer",
                    activeTab === "activity"
                      ? "border-purple-600 text-foreground font-bold"
                      : "border-transparent hover:text-foreground"
                  )}
                >
                  <HistoryIcon className="size-3.5" />
                  {t("tasks.activityHistory")} ({task.logs?.length || 0})
                </button>
              </div>

              {/* Comments Stream */}
              {activeTab === "comments" && (
                <div className="space-y-4 pt-1">
                  <form onSubmit={handleAddComment} className="flex gap-2">
                    <Input
                      placeholder="Viết bình luận hoặc thảo luận với đồng nghiệp..."
                      value={commentContent}
                      onChange={(e) => setCommentContent(e.target.value)}
                      disabled={isSubmittingComment}
                      className="text-xs h-9 bg-card"
                    />
                    <Button
                      type="submit"
                      disabled={isSubmittingComment || !commentContent.trim()}
                      className="h-9 px-3 gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      {isSubmittingComment ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <SendIcon className="size-3.5" />
                      )}
                      <span>Gửi</span>
                    </Button>
                  </form>

                  <div className="space-y-2.5">
                    {task.comments && task.comments.length > 0 ? (
                      task.comments.map((comment) => (
                        <div
                          key={comment.id}
                          className="flex gap-3 rounded-xl border bg-card p-3 shadow-2xs"
                        >
                          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-xs">
                            {(comment.user.name || comment.user.email)
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-foreground">
                                {comment.user.name || comment.user.email}
                              </span>
                              <span className="text-muted-foreground text-[11px]">
                                {new Date(comment.createdAt).toLocaleTimeString("vi-VN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                            <p className="text-xs text-foreground/90 whitespace-pre-wrap">
                              {comment.content}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
                        Chưa có bình luận nào. Hãy gửi ý kiến trao đổi đầu tiên!
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Activity Logs */}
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
                            {new Date(log.createdAt).toLocaleString("vi-VN")}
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
          </div>

          {/* Right Sidebar: Attributes Panel (Dedicated full-width inputs - NO collision) */}
          <div className="w-full lg:w-80 shrink-0 bg-muted/10 overflow-y-auto p-5 space-y-5 border-t lg:border-t-0">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">
              {t("tasks.attributes")}
            </span>

            {/* Trạng thái (Stage) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">{t("tasks.stage")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors w-full cursor-pointer shadow-2xs"
                    />
                  }
                >
                  <div className="flex items-center gap-2 truncate">
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: currentStage?.color || "#8B5CF6" }}
                    />
                    <span className="font-semibold truncate">
                      {currentStage?.title || t("tasks.selectStage")}
                    </span>
                  </div>
                  <ChevronDownIcon className="size-3.5 text-muted-foreground shrink-0" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-64 p-1">
                  <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground">
                    {t("tasks.selectStage")}
                  </DropdownMenuLabel>
                  {stages.map((s) => (
                    <DropdownMenuItem
                      key={s.id}
                      onClick={() => setStageId(s.id)}
                      className="flex items-center justify-between text-xs cursor-pointer py-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: s.color || "#8B5CF6" }}
                        />
                        <span className={cn(s.id === stageId && "font-bold")}>{s.title}</span>
                      </div>
                      {s.id === stageId && <CheckIcon className="size-3.5 text-purple-600" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Độ ưu tiên (Priority) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">{t("tasks.priority")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors w-full cursor-pointer shadow-2xs"
                    />
                  }
                >
                  <div className="flex items-center gap-2 truncate">
                    <FlagIcon
                      className="size-3.5 shrink-0"
                      style={{ color: PRIORITY_CONFIG[priority]?.color || "#94A3B8" }}
                    />
                    <span className="font-semibold truncate">
                      {PRIORITY_CONFIG[priority]?.label}
                    </span>
                  </div>
                  <ChevronDownIcon className="size-3.5 text-muted-foreground shrink-0" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-64 p-1">
                  <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground">
                    {t("tasks.selectPriority")}
                  </DropdownMenuLabel>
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
                        <span className={cn(p === priority && "font-bold")}>
                          {PRIORITY_CONFIG[p].label}
                        </span>
                      </div>
                      {p === priority && <CheckIcon className="size-3.5 text-purple-600" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Người thực hiện (Assignee) */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">{t("tasks.assignee")}</label>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted/50 transition-colors w-full cursor-pointer shadow-2xs"
                    />
                  }
                >
                  <div className="flex items-center gap-2 truncate">
                    {assignedMember ? (
                      <>
                        <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-[10px] font-bold text-white">
                          {(assignedMember.user?.name || assignedMember.user?.email || "U")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <span className="font-semibold truncate">
                          {assignedMember.user?.name || assignedMember.user?.email}
                        </span>
                      </>
                    ) : (
                      <>
                        <UserIcon className="size-4 text-muted-foreground shrink-0" />
                        <span className="text-muted-foreground">{t("tasks.unassigned")}</span>
                      </>
                    )}
                  </div>
                  <ChevronDownIcon className="size-3.5 text-muted-foreground shrink-0" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-64 p-1">
                  <DropdownMenuLabel className="text-[10px] uppercase font-bold text-muted-foreground">
                    {t("tasks.assignTask")}
                  </DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => setSelectedAssigneeId(null)}
                    className="text-xs cursor-pointer py-1.5"
                  >
                    <UserIcon className="size-3.5 text-muted-foreground mr-2" />
                    <span>{t("tasks.unassign")}</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {members.map((m) => {
                    const isAssigned = selectedAssigneeId === m.userId;
                    const mName = m.user?.name || m.user?.email || "Member";
                    return (
                      <DropdownMenuItem
                        key={m.userId}
                        onClick={() => setSelectedAssigneeId(m.userId)}
                        className="flex items-center justify-between text-xs cursor-pointer py-1.5"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-purple-500/20 text-purple-600 text-[10px] font-bold">
                            {mName.slice(0, 2).toUpperCase()}
                          </div>
                          <span className={cn("truncate", isAssigned && "font-bold text-purple-600")}>
                            {mName}
                          </span>
                        </div>
                        {isAssigned && <CheckIcon className="size-3.5 text-purple-600" />}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Hạn chót (Due date) - Dedicated full width input with NO overlap */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 text-purple-600" />
                <span>{t("tasks.dueDate")}</span>
              </label>
              <Input
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-8 text-xs bg-background w-full shadow-2xs"
              />
            </div>

            {/* Meta Timestamps */}
            <div className="rounded-xl border bg-muted/20 p-3 space-y-2 text-[11px] text-muted-foreground">
              <div className="flex items-center justify-between">
                <span>{t("tasks.completionStatus")}:</span>
                <span className="font-semibold text-foreground capitalize">
                  {task.status}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{t("tasks.checklists")}:</span>
                <span className="font-semibold text-foreground">
                  {task.checklists?.length || 0} {t("tasks.lists")}
                </span>
              </div>
            </div>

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
        // ClickUp Signature Center Peek Modal ("ở giữa màn")
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            showCloseButton={false}
            className="sm:max-w-4xl md:max-w-5xl lg:max-w-5xl w-[95vw] h-[88vh] max-h-[850px] p-0 gap-0 overflow-hidden rounded-2xl border shadow-2xl flex flex-col bg-background"
          >
            {renderContent()}
          </DialogContent>
        </Dialog>
      ) : (
        // Side Sheet View (docked to right)
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="right"
            showCloseButton={false}
            className="w-full sm:max-w-2xl p-0 flex flex-col h-full bg-background overflow-hidden"
          >
            {renderContent()}
          </SheetContent>
        </Sheet>
      )}

      {/* Delete Confirmation Modal */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="max-w-md">
          <div className="flex items-center gap-2 text-rose-600">
            <AlertTriangleIcon className="size-5" />
            <h3 className="text-base font-bold">{t("tasks.deleteTaskConfirm")}</h3>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {t("tasks.deleteTaskDesc")}
          </p>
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
              {isDeleting ? <Loader2Icon className="size-3.5 animate-spin mr-1" /> : null}
              {t("tasks.confirmDelete")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
