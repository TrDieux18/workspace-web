"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace, Stage } from "@/contexts/workspace-context";
import { apiClient } from "@/lib/api-client";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { usePermissions } from "@/hooks/use-permissions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SlidersIcon,
  PlusIcon,
  Trash2Icon,
  ArrowUpIcon,
  ArrowDownIcon,
  CheckCircle2Icon,
  Loader2Icon,
  Edit2Icon,
  AlertTriangleIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const PRESET_COLORS = [
  "#64748B", // Slate
  "#3B82F6", // Blue
  "#8B5CF6", // Violet (ClickUp brand)
  "#EC4899", // Pink
  "#EF4444", // Red
  "#F59E0B", // Amber
  "#10B981", // Emerald
  "#06B6D4", // Cyan
  "#6366F1", // Indigo
];

export default function StagesPage() {
  const { currentWorkspace, refreshWorkspaces } = useWorkspace();
  const { t, tr, locale } = useI18n();
  const { toast } = useFeedback();
  const { canManageStages } = usePermissions();
  const [stages, setStages] = useState<Stage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Dialog states
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newColor, setNewColor] = useState("#8B5CF6");

  const [editStage, setEditStage] = useState<Stage | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editColor, setEditColor] = useState("");

  const [deleteStage, setDeleteStage] = useState<Stage | null>(null);

  const workspaceId = currentWorkspace?.id;

  const fetchStages = useCallback(async () => {
    if (!workspaceId) {
      setStages([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const data = await apiClient.get<Stage[]>("/stages", {
        workspaceId,
      });
      setStages(data || []);
    } catch (err) {
      console.error("Lỗi khi tải stages:", err);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchStages();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchStages]);

  const handleCreateStage = async () => {
    if (!newTitle.trim() || !currentWorkspace?.id) return;
    setIsSaving(true);
    try {
      await apiClient.post("/stages", {
        workspaceId: currentWorkspace.id,
        title: newTitle.trim(),
        color: newColor,
        position: stages.length,
      });
      setNewTitle("");
      setAddDialogOpen(false);
      await fetchStages();
      await refreshWorkspaces();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể tạo cột quy trình mới.", "Could not create stage.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateStage = async () => {
    if (!editStage || !editTitle.trim()) return;
    setIsSaving(true);
    try {
      await apiClient.patch(`/stages/${editStage.id}`, {
        title: editTitle.trim(),
        color: editColor,
      });
      setEditStage(null);
      await fetchStages();
      await refreshWorkspaces();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể cập nhật cột quy trình.", "Could not update stage.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteStage = async () => {
    if (!deleteStage) return;
    setIsSaving(true);
    try {
      await apiClient.delete(`/stages/${deleteStage.id}`);
      setDeleteStage(null);
      await fetchStages();
      await refreshWorkspaces();
      toast.success(tr("Đã xóa cột quy trình.", "Stage deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa cột quy trình.", "Could not delete stage.")
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    if (!canManageStages || !currentWorkspace?.id) return;
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= stages.length) return;

    const newStages = [...stages];
    const temp = newStages[index];
    newStages[index] = newStages[targetIndex];
    newStages[targetIndex] = temp;

    setStages(newStages);

    try {
      await apiClient.post("/stages/reorder", {
        workspaceId: currentWorkspace.id,
        stages: newStages.map((s, position) => ({ id: s.id, position })),
      });
      await refreshWorkspaces();
    } catch (err) {
      console.error("Lỗi khi reorder stages:", err);
      fetchStages();
    }
  };

  return (
    <>
        {/* Responsive Dashboard Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("stages.title") },
          ]}
          actions={
            canManageStages ? (
              <Button
                size="sm"
                onClick={() => setAddDialogOpen(true)}
                className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
              >
                <PlusIcon className="size-4" />
                <span>{t("stages.addStage")}</span>
              </Button>
            ) : null
          }
        />

        {/* Content Body */}
        <div className="flex flex-1 flex-col p-4 md:p-6 max-w-4xl mx-auto w-full space-y-6 overflow-y-auto">
          <div className="space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <SlidersIcon className="size-5 text-purple-600" />
              {t("stages.title")}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t("stages.subtitle")}
            </p>
          </div>

          {!canManageStages && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
              {tr(
                "Chỉ Owner hoặc Admin của workspace mới có quyền chỉnh sửa cột quy trình. Bạn đang xem ở chế độ chỉ đọc.",
                "Only workspace Owners or Admins can edit workflow stages. You are in read-only mode."
              )}
            </div>
          )}

          {isLoading ? (
            <div className="flex h-64 items-center justify-center">
              <Loader2Icon className="size-8 animate-spin text-purple-600" />
            </div>
          ) : stages.length === 0 ? (
            <div className="rounded-xl border border-dashed p-12 text-center">
              <p className="text-sm font-semibold">{t("stages.title")}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {t("stages.addStageDesc")}
              </p>
              {canManageStages && (
                <Button
                  size="sm"
                  onClick={() => setAddDialogOpen(true)}
                  className="mt-4 text-xs h-8 bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {t("stages.addStage")}
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border bg-card shadow-2xs divide-y divide-border/60 overflow-hidden">
                {stages.map((stage, idx) => (
                  <div
                    key={stage.id}
                    className="flex items-center justify-between p-4 hover:bg-muted/20 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-muted-foreground w-6 text-center">
                        #{idx + 1}
                      </span>
                      <span
                        className="size-3.5 rounded-full shadow-2xs shrink-0"
                        style={{ backgroundColor: stage.color || "#8B5CF6" }}
                      />
                      <div>
                        <h4 className="text-sm font-semibold text-foreground">
                          {localizeStageTitle(stage, locale)}
                        </h4>
                        <span className="text-[11px] text-muted-foreground">
                          {stage._count?.activities || 0} {t("tasks.tasks").toLowerCase()}
                        </span>
                      </div>
                    </div>

                    {canManageStages && (
                      <div className="flex items-center gap-1.5">
                        {/* Move Up / Down */}
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, "up")}
                          className="size-8"
                          title={t("stages.moveUp")}
                        >
                          <ArrowUpIcon className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={idx === stages.length - 1}
                          onClick={() => handleMove(idx, "down")}
                          className="size-8"
                          title={t("stages.moveDown")}
                        >
                          <ArrowDownIcon className="size-4" />
                        </Button>

                        {/* Edit Button */}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditStage(stage);
                            setEditTitle(stage.title);
                            setEditColor(stage.color || "#8B5CF6");
                          }}
                          className="size-8 text-muted-foreground hover:text-foreground"
                          title={t("common.save")}
                        >
                          <Edit2Icon className="size-4" />
                        </Button>

                        {/* Delete Button */}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteStage(stage)}
                          className="size-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                          title={t("stages.deleteStage")}
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Add Stage Modal */}
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t("stages.addStage")}</DialogTitle>
              <DialogDescription>
                {t("stages.addStageDesc")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{t("stages.stageName")}</label>
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t("stages.stageNamePlaceholder")}
                  className="text-xs"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">{t("stages.color")}</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewColor(c)}
                      className={cn(
                        "size-7 rounded-full transition-transform cursor-pointer shadow-2xs border-2",
                        newColor === c ? "scale-110 border-foreground ring-2 ring-purple-500/40" : "border-transparent"
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAddDialogOpen(false)}
                className="text-xs h-8"
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                onClick={handleCreateStage}
                disabled={!newTitle.trim() || isSaving}
                className="text-xs h-8 bg-purple-600 hover:bg-purple-700 text-white"
              >
                {isSaving ? <Loader2Icon className="size-3.5 animate-spin mr-1" /> : null}
                {t("common.create")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Stage Modal */}
        <Dialog open={!!editStage} onOpenChange={(open) => !open && setEditStage(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{t("stages.title")}</DialogTitle>
              <DialogDescription>
                {t("stages.subtitle")}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">{t("stages.stageName")}</label>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder={t("stages.stageNamePlaceholder")}
                  className="text-xs"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">{t("stages.color")}</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditColor(c)}
                      className={cn(
                        "size-7 rounded-full transition-transform cursor-pointer shadow-2xs border-2",
                        editColor === c ? "scale-110 border-foreground ring-2 ring-purple-500/40" : "border-transparent"
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditStage(null)}
                className="text-xs h-8"
              >
                {t("common.cancel")}
              </Button>
              <Button
                size="sm"
                onClick={handleUpdateStage}
                disabled={!editTitle.trim() || isSaving}
                className="text-xs h-8 bg-purple-600 hover:bg-purple-700 text-white"
              >
                {isSaving ? <Loader2Icon className="size-3.5 animate-spin mr-1" /> : null}
                {t("common.save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Modal */}
        <Dialog open={!!deleteStage} onOpenChange={(open) => !open && setDeleteStage(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-rose-600">
                <AlertTriangleIcon className="size-5" />
                {t("stages.confirmDelete")}
              </DialogTitle>
              <DialogDescription>
                {deleteStage?.title}
                {deleteStage?._count?.activities ? (
                  <span className="block mt-1 font-semibold text-rose-500">
                    {deleteStage._count.activities} {t("tasks.tasks").toLowerCase()}
                  </span>
                ) : null}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteStage(null)}
                className="text-xs h-8"
              >
                {t("common.cancel")}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeleteStage}
                disabled={isSaving}
                className="text-xs h-8"
              >
                {isSaving ? <Loader2Icon className="size-3.5 animate-spin mr-1" /> : null}
                {t("common.delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </>
  );
}
