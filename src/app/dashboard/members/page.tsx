"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace, WorkspaceMember } from "@/contexts/workspace-context";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  UsersIcon,
  UserPlusIcon,
  ShieldCheckIcon,
  Trash2Icon,
  MailIcon,
  Loader2Icon,
  AlertTriangleIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function MembersPage() {
  const { currentWorkspace, isLoading: isWsLoading } = useWorkspace();
  const { t } = useI18n();
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Invite Dialog State
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    if (!currentWorkspace?.id) {
      setMembers([]);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<WorkspaceMember[]>(
        `/workspaces/${currentWorkspace.id}/members`
      );
      setMembers(data || []);
    } catch (err) {
      console.error("Lỗi khi tải thành viên:", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace?.id]);

  useEffect(() => {
    setIsLoading(true);
    fetchMembers();
  }, [fetchMembers]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !currentWorkspace?.id) return;

    setIsInviting(true);
    setInviteError(null);

    try {
      await apiClient.post(`/workspaces/${currentWorkspace.id}/members`, {
        email: email.trim(),
        role,
      });
      setEmail("");
      setInviteOpen(false);
      await fetchMembers();
    } catch (err: unknown) {
      setInviteError(err instanceof Error ? err.message : "Không thể mời thành viên");
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!confirm("Bạn có chắc muốn xóa thành viên này khỏi workspace?")) return;
    if (!currentWorkspace?.id) return;

    try {
      await apiClient.delete(`/workspaces/${currentWorkspace.id}/members/${memberId}`);
      await fetchMembers();
    } catch (err) {
      console.error("Lỗi khi xóa thành viên:", err);
    }
  };

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Responsive Dashboard Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("members.title") },
          ]}
          actions={
            <Button
              size="sm"
              onClick={() => setInviteOpen(true)}
              className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
            >
              <UserPlusIcon className="size-4" />
              <span>{t("members.inviteMember")}</span>
            </Button>
          }
        />

        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full overflow-y-auto">
          {/* Header Banner */}
          <div className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 shrink-0">
                <UsersIcon className="size-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground">
                  {t("members.title")} ({members.length})
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  {t("members.subtitle")} ({currentWorkspace?.name})
                </p>
              </div>
            </div>
          </div>

          {/* Members Table */}
          <div className="rounded-2xl border bg-card/60 shadow-xs overflow-hidden">
            <div className="divide-y divide-border/60">
              {isLoading ? (
                <div className="flex h-48 items-center justify-center">
                  <Loader2Icon className="size-6 animate-spin text-purple-600" />
                </div>
              ) : members.length > 0 ? (
                members.map((member) => {
                  const name = member.user?.name || member.user?.email || "User";
                  const isOwner = member.role === "owner";
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between px-4 sm:px-6 py-4 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 truncate">
                        <div className="flex size-10 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-sm font-bold text-white shadow-xs shrink-0">
                          {name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="truncate">
                          <h4 className="text-sm font-semibold text-foreground truncate">
                            {name}
                          </h4>
                          <p className="text-xs text-muted-foreground truncate">
                            {member.user?.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span
                          className={cn(
                            "rounded-md px-2.5 py-1 text-xs font-semibold capitalize border",
                            isOwner
                              ? "bg-purple-500/10 text-purple-600 border-purple-500/20"
                              : member.role === "admin"
                              ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                              : "bg-muted text-muted-foreground border-transparent"
                          )}
                        >
                          {member.role === "owner"
                            ? t("members.owner")
                            : member.role === "admin"
                            ? t("members.admin")
                            : t("members.member")}
                        </span>

                        {!isOwner && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveMember(member.id)}
                            className="h-8 px-2 text-xs text-muted-foreground hover:text-rose-600 transition-colors"
                            title={t("members.remove")}
                          >
                            <Trash2Icon className="size-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-12 text-center text-sm text-muted-foreground">
                  {t("members.emptyMessage") || "Chưa có thành viên nào."}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Invite Dialog */}
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
                  <UserPlusIcon className="size-4" />
                </span>
                {t("members.inviteModalTitle")}
              </DialogTitle>
              <DialogDescription>
                {t("members.inviteModalDesc")}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleInvite} className="space-y-4 py-2">
              {inviteError && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
                  {inviteError}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="invite-email">{t("common.email") || "Email"} *</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder={t("members.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isInviting}
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="invite-role">{t("members.role")}</Label>
                <select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as any)}
                  disabled={isInviting}
                  className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
                >
                  <option value="member">{t("members.member")}</option>
                  <option value="admin">{t("members.admin")}</option>
                </select>
              </div>

              <DialogFooter className="mt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInviteOpen(false)}
                  disabled={isInviting}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isInviting || !email.trim()}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isInviting && <Loader2Icon className="mr-2 size-4 animate-spin" />}
                  {t("members.inviteMember")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </SidebarInset>
    </SidebarProvider>
  );
}
