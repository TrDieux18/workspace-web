"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/contexts/workspace-context";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api-client";
import { useI18n } from "@/contexts/i18n-context";
import {
  SettingsIcon,
  SaveIcon,
  AlertTriangleIcon,
  Trash2Icon,
  Loader2Icon,
  CheckIcon,
} from "lucide-react";

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const { currentWorkspace, refreshWorkspaces, setCurrentWorkspace, isLoading: isWsLoading } = useWorkspace();
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("private");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (currentWorkspace) {
      setName(currentWorkspace.name);
      setDescription(currentWorkspace.description || "");
      setVisibility(currentWorkspace.visibility || "private");
    }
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

  const handleDeleteWorkspace = async () => {
    if (!currentWorkspace?.id) return;
    const confirmName = prompt(
      `Hành động này không thể hoàn tác! Vui lòng nhập đúng tên workspace "${currentWorkspace.name}" để xác nhận xóa:`
    );

    if (confirmName !== currentWorkspace.name) {
      alert("Tên workspace không khớp. Hủy thao tác xóa.");
      return;
    }

    setIsDeleting(true);
    try {
      await apiClient.delete(`/workspaces/${currentWorkspace.id}`);
      setCurrentWorkspace(null);
      await refreshWorkspaces();
      router.push("/dashboard");
    } catch (err) {
      console.error("Lỗi khi xóa workspace:", err);
      alert("Chỉ chủ sở hữu (Owner) mới có quyền xóa workspace này.");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!currentWorkspace && !isWsLoading) {
    return (
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <div className="p-12 text-center text-sm text-muted-foreground">
            Vui lòng chọn một workspace từ sidebar để cấu hình.
          </div>
        </SidebarInset>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Responsive Dashboard Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("settings.title") },
          ]}
        />

        <div className="flex flex-1 flex-col gap-8 p-4 md:p-6 max-w-4xl mx-auto w-full overflow-y-auto">
          {/* Header */}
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
              <select
                id="ws-vis"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as any)}
                disabled={isSaving}
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
              >
                <option value="private">{t("settings.visibility")}: Private</option>
                <option value="public">{t("settings.visibility")}: Public</option>
              </select>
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

          {/* Danger Zone */}
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 md:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 text-destructive font-bold text-base">
              <AlertTriangleIcon className="size-5" />
              <span>{t("settings.dangerZone")}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("settings.deleteDesc")}
            </p>
            <div className="pt-2">
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteWorkspace}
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
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
