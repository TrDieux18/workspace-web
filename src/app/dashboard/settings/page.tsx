"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/contexts/workspace-context";
import { useAuth } from "@/contexts/auth-context";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/contexts/i18n-context";
import { NotificationPreferencesCard } from "@/components/notification-preferences-card";
import {
  SettingsIcon,
  SaveIcon,
  AlertTriangleIcon,
  Trash2Icon,
  Loader2Icon,
  CheckIcon,
  ImageIcon,
  CopyIcon,
  RefreshCwIcon,
  LogOutIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    currentWorkspace,
    refreshWorkspaces,
    setCurrentWorkspace,
    isLoading: isWsLoading,
  } = useWorkspace();
  const { t, tr } = useI18n();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("private");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);

  const isOwner = Boolean(currentWorkspace && user?.id === currentWorkspace.ownerId);

  useEffect(() => {
    if (!currentWorkspace) return;
    const syncFrame = requestAnimationFrame(() => {
      setName(currentWorkspace.name);
      setDescription(currentWorkspace.description || "");
      setVisibility(currentWorkspace.visibility || "private");
    });
    return () => cancelAnimationFrame(syncFrame);
  }, [currentWorkspace]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace?.id || !name.trim()) return;

    setIsSaving(true);
    try {
      await apiClient.patch(`/workspaces/${currentWorkspace.id}`, {
        name: name.trim(),
        description: description.trim() || undefined,
        visibility,
      });
      await refreshWorkspaces();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error("Lỗi khi cập nhật workspace:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !currentWorkspace?.id) return;

    setAvatarError(null);
    if (!file.type.startsWith("image/")) {
      setAvatarError(
        tr("Vui lòng chọn tệp hình ảnh.", "Please select an image file.")
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError(
        tr("Dung lượng ảnh tối đa 5MB.", "Maximum image size is 5MB.")
      );
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await apiClient.upload(`/workspaces/${currentWorkspace.id}/avatar`, formData, "PATCH");
      await refreshWorkspaces();
    } catch (err: unknown) {
      setAvatarError(
        err instanceof Error
          ? err.message
          : tr("Không thể tải lên ảnh đại diện", "Could not upload avatar")
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const inviteUrl =
    typeof window !== "undefined" && currentWorkspace?.inviteCode
      ? `${window.location.origin}/invite-members/${currentWorkspace.inviteCode}`
      : "";

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleRegenerateInvite = async () => {
    if (!currentWorkspace?.id) return;
    setIsRegenerating(true);
    try {
      await apiClient.post(
        `/workspaces/${currentWorkspace.id}/regenerate-invite-code`
      );
      await refreshWorkspaces();
    } catch (err) {
      console.error(err);
    } finally {
      setIsRegenerating(false);
    }
  };

  const openLeaveDialog = () => {
    setLeaveError(null);
    setLeaveDialogOpen(true);
  };

  const handleLeaveWorkspace = async () => {
    if (!currentWorkspace?.id) return;
    setLeaveError(null);
    setIsLeaving(true);
    try {
      await apiClient.post(`/workspaces/${currentWorkspace.id}/leave`);
      setLeaveDialogOpen(false);
      setCurrentWorkspace(null);
      await refreshWorkspaces();
      router.push("/dashboard");
    } catch (err: unknown) {
      setLeaveError(
        err instanceof Error
          ? err.message
          : tr("Không thể rời khỏi workspace.", "Could not leave workspace.")
      );
    } finally {
      setIsLeaving(false);
    }
  };

  const openDeleteDialog = () => {
    setDeleteConfirmInput("");
    setDeleteError(null);
    setDeleteDialogOpen(true);
  };

  const handleDeleteWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace?.id) return;

    if (deleteConfirmInput.trim() !== currentWorkspace.name) {
      setDeleteError(
        tr(
          "Tên workspace không khớp. Vui lòng nhập chính xác để xác nhận.",
          "Workspace name does not match. Please enter it exactly to confirm."
        )
      );
      return;
    }

    setDeleteError(null);
    setIsDeleting(true);
    try {
      await apiClient.delete(`/workspaces/${currentWorkspace.id}`);
      setDeleteDialogOpen(false);
      setCurrentWorkspace(null);
      await refreshWorkspaces();
      router.push("/dashboard");
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : tr(
              "Chỉ chủ sở hữu (Owner) mới có quyền xóa workspace này.",
              "Only the workspace owner can delete this workspace."
            )
      );
    } finally {
      setIsDeleting(false);
    }
  };

  if (!currentWorkspace && !isWsLoading) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground">
        {tr(
          "Vui lòng chọn một workspace từ sidebar để cấu hình.",
          "Please select a workspace from the sidebar to configure."
        )}
      </div>
    );
  }

  return (
    <>
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("settings.title") },
          ]}
        />

        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full overflow-y-auto">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 shrink-0">
              <SettingsIcon className="size-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {t("settings.title")}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                {t("settings.subtitle")} ({currentWorkspace?.name})
              </p>
            </div>
          </div>

          {/* Workspace Avatar Upload */}
          <div className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {currentWorkspace?.avatars ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={currentWorkspace.avatars}
                  alt={currentWorkspace.name}
                  className="size-16 rounded-2xl object-cover border"
                />
              ) : (
                <div className="flex size-16 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-600 font-bold text-xl border">
                  {(currentWorkspace?.name || "W").slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="text-sm font-bold">
                  {tr("Ảnh đại diện Workspace", "Workspace Avatar")}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    "PNG/JPG/WEBP tối đa 5MB, lưu trên Cloudinary.",
                    "PNG/JPG/WEBP up to 5MB, stored on Cloudinary."
                  )}
                </p>
                {avatarError && (
                  <p className="text-xs text-destructive mt-1">{avatarError}</p>
                )}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold hover:bg-muted cursor-pointer shrink-0">
              {isUploadingAvatar ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <ImageIcon className="size-4 text-purple-600" />
              )}
              <span>{tr("Đổi ảnh", "Change image")}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                disabled={isUploadingAvatar}
                className="hidden"
              />
            </label>
          </div>

          {/* Form General Settings */}
          <form
            onSubmit={handleSave}
            className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs space-y-5"
          >
            <h3 className="text-base font-bold text-foreground">
              {t("settings.general")}
            </h3>

            <div className="space-y-2">
              <Label htmlFor="ws-name">{t("settings.workspaceName")} *</Label>
              <Input
                id="ws-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={isSaving}
                className="bg-card"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ws-desc">{t("settings.description")}</Label>
              <Input
                id="ws-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isSaving}
                placeholder="Product workspace, team workflows..."
                className="bg-card"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ws-vis">{t("settings.visibility")}</Label>
              <Select
                id="ws-vis"
                value={visibility}
                onValueChange={(val) =>
                  setVisibility(val as "public" | "private")
                }
                disabled={isSaving}
                className="h-9 bg-card"
                options={[
                  { value: "private", label: `${t("settings.visibility")}: Private` },
                  { value: "public", label: `${t("settings.visibility")}: Public` },
                ]}
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                disabled={isSaving || !name.trim()}
                className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
              >
                {isSaving ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : saveSuccess ? (
                  <CheckIcon className="size-4 text-emerald-300" />
                ) : (
                  <SaveIcon className="size-4" />
                )}
                <span>{saveSuccess ? t("common.saved") : t("common.save")}</span>
              </Button>
            </div>
          </form>

          {/* Notification & Email Preferences */}
          <NotificationPreferencesCard />

          {/* Shareable Invite Link */}
          <div className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs space-y-3">
            <h3 className="text-base font-bold">
              {tr("Liên kết mời thành viên", "Member Invite Link")}
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input readOnly value={inviteUrl} className="text-xs font-mono" />
              <div className="flex gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyInvite}
                  className="gap-1.5 text-xs"
                >
                  {copiedInvite ? (
                    <CheckIcon className="size-3.5 text-emerald-600" />
                  ) : (
                    <CopyIcon className="size-3.5" />
                  )}
                  {copiedInvite ? tr("Đã chép", "Copied") : tr("Sao chép", "Copy")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isRegenerating}
                  onClick={handleRegenerateInvite}
                  className="gap-1.5 text-xs"
                >
                  <RefreshCwIcon
                    className={cn("size-3.5", isRegenerating && "animate-spin")}
                  />
                  {tr("Tạo mã mới", "Regenerate")}
                </Button>
              </div>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 md:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 text-destructive font-bold text-base">
              <AlertTriangleIcon className="size-5" />
              <span>{t("settings.dangerZone")}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {isOwner
                ? t("settings.deleteDesc")
                : tr(
                    "Bạn có thể rời khỏi workspace này nếu không còn tham gia làm việc.",
                    "You can leave this workspace if you are no longer collaborating."
                  )}
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              {!isOwner && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={openLeaveDialog}
                  disabled={isLeaving}
                  className="gap-2 shadow-xs"
                >
                  <LogOutIcon className="size-4" />
                  <span>{tr("Rời khỏi Workspace", "Leave Workspace")}</span>
                </Button>
              )}
              {isOwner && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={openDeleteDialog}
                  disabled={isDeleting}
                  className="gap-2 shadow-xs"
                >
                  {isDeleting ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <Trash2Icon className="size-4" />
                  )}
                  <span>{t("settings.deleteWorkspace")}</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Confirm Delete Workspace Dialog */}
        <Dialog
          open={deleteDialogOpen}
          onOpenChange={(open) => {
            if (!isDeleting) {
              setDeleteDialogOpen(open);
              if (!open) setDeleteError(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <span className="flex size-8 items-center justify-center rounded-lg bg-destructive/10">
                  <AlertTriangleIcon className="size-4" />
                </span>
                <span>
                  {tr("Xác nhận xóa Workspace", "Confirm Workspace Deletion")}
                </span>
              </DialogTitle>
              <DialogDescription>
                {tr(
                  "Hành động này không thể hoàn tác. Toàn bộ công việc, quy trình, tài liệu và thành viên thuộc workspace này sẽ bị xóa vĩnh viễn.",
                  "This action cannot be undone. All tasks, stages, documents, and memberships in this workspace will be permanently deleted."
                )}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleDeleteWorkspace} className="space-y-4">
              <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs text-muted-foreground space-y-1.5">
                <p>
                  {tr(
                    "Vui lòng nhập chính xác tên workspace dưới đây để xác nhận:",
                    "Please type the workspace name below to confirm:"
                  )}
                </p>
                <p className="font-mono font-semibold text-foreground select-all">
                  {currentWorkspace?.name}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="delete-workspace-confirm">
                  {tr(
                    "Nhập tên workspace để xác nhận",
                    "Type workspace name to confirm"
                  )}
                </Label>
                <Input
                  id="delete-workspace-confirm"
                  value={deleteConfirmInput}
                  onChange={(e) => setDeleteConfirmInput(e.target.value)}
                  placeholder={currentWorkspace?.name || ""}
                  disabled={isDeleting}
                  autoFocus
                />
              </div>

              {deleteError && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
                  {deleteError}
                </div>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDeleteDialogOpen(false)}
                  disabled={isDeleting}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={
                    isDeleting ||
                    deleteConfirmInput.trim() !== (currentWorkspace?.name || "")
                  }
                  className="gap-1.5"
                >
                  {isDeleting ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <Trash2Icon className="size-4" />
                  )}
                  <span>{tr("Xóa vĩnh viễn", "Delete permanently")}</span>
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirm Leave Workspace Dialog */}
        <Dialog
          open={leaveDialogOpen}
          onOpenChange={(open) => {
            if (!isLeaving) {
              setLeaveDialogOpen(open);
              if (!open) setLeaveError(null);
            }
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <span className="flex size-8 items-center justify-center rounded-lg bg-destructive/10">
                  <LogOutIcon className="size-4" />
                </span>
                <span>{tr("Rời khỏi Workspace", "Leave Workspace")}</span>
              </DialogTitle>
              <DialogDescription>
                {tr(
                  `Bạn có chắc muốn rời khỏi workspace "${currentWorkspace?.name || ""}"? Bạn sẽ cần được mời lại nếu muốn tiếp tục tham gia.`,
                  `Are you sure you want to leave "${currentWorkspace?.name || ""}"? You will need a new invitation to rejoin.`
                )}
              </DialogDescription>
            </DialogHeader>

            {leaveError && (
              <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
                {leaveError}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLeaveDialogOpen(false)}
                disabled={isLeaving}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleLeaveWorkspace}
                disabled={isLeaving}
                className="gap-1.5"
              >
                {isLeaving ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <LogOutIcon className="size-4" />
                )}
                <span>{tr("Xác nhận rời", "Confirm leave")}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </>
  );
}
