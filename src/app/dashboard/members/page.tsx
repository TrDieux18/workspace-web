"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace, WorkspaceMember } from "@/contexts/workspace-context";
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
import { useFeedback } from "@/contexts/feedback-context";
import { useOptionalRealtime } from "@/contexts/realtime-context";
import {
  UsersIcon,
  UserPlusIcon,
  Trash2Icon,
  MailIcon,
  Loader2Icon,
  Share2Icon,
  CopyIcon,
  CheckIcon,
  RefreshCwIcon,
  CrownIcon,
  LogOutIcon,
  UserCheckIcon,
  UserXIcon,
  SearchIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PersonalInvitation {
  id: string;
  workspaceId: string;
  role: string;
  workspace: {
    id: string;
    name: string;
    description?: string | null;
    owner?: { name?: string | null; email: string } | null;
  };
}

interface InviteApiResponse {
  message: string;
  invitedCount: number;
  emailResults?: Array<{ email: string; sent: boolean; reason?: string }>;
}

export default function MembersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    currentWorkspace,
    refreshWorkspaces,
    setCurrentWorkspace,
  } = useWorkspace();
  const { t, tr, locale } = useI18n();
  const { confirm, toast } = useFeedback();
  const realtime = useOptionalRealtime();
  const onlineSet = new Set(realtime?.onlineUserIds || []);
  const lastSeenByUserId = realtime?.lastSeenByUserId || {};

  const [activeTab, setActiveTab] = useState<"members" | "invitations" | "requests">(
    "members"
  );
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [pendingInvites, setPendingInvites] = useState<WorkspaceMember[]>([]);
  const [joinRequests, setJoinRequests] = useState<WorkspaceMember[]>([]);
  const [myInvitations, setMyInvitations] = useState<PersonalInvitation[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const workspaceId = currentWorkspace?.id;
  const workspaceOwnerId = currentWorkspace?.ownerId;
  const currentUserId = user?.id;

  const myMemberRecord = members.find((m) => m.userId === currentUserId);
  const isOwner = Boolean(workspaceId && currentUserId === workspaceOwnerId);
  const isAdmin = isOwner || myMemberRecord?.role === "admin";

  const loadCollaborationData = useCallback(async () => {
    try {
      const personal = await apiClient
        .get<PersonalInvitation[]>("/workspaces/invitations")
        .catch(() => [] as PersonalInvitation[]);
      setMyInvitations(personal || []);

      if (!workspaceId) {
        setMembers([]);
        setPendingInvites([]);
        setJoinRequests([]);
        setIsLoading(false);
        return;
      }

      const memberList = await apiClient.get<WorkspaceMember[]>(
        `/workspaces/${workspaceId}/members`
      );
      setMembers(memberList || []);

      const me = memberList?.find((m) => m.userId === currentUserId);
      const canManage =
        currentUserId === workspaceOwnerId || me?.role === "admin";

      if (canManage) {
        const [invList, reqList] = await Promise.all([
          apiClient
            .get<WorkspaceMember[]>(`/workspaces/${workspaceId}/invitations`)
            .catch(() => [] as WorkspaceMember[]),
          apiClient
            .get<WorkspaceMember[]>(`/workspaces/${workspaceId}/join-requests`)
            .catch(() => [] as WorkspaceMember[]),
        ]);
        setPendingInvites(invList || []);
        setJoinRequests(reqList || []);
      } else {
        setPendingInvites([]);
        setJoinRequests([]);
      }
    } catch (err) {
      console.error("Lỗi khi tải thành viên:", err);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, workspaceOwnerId, currentUserId]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await loadCollaborationData();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadCollaborationData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !currentWorkspace?.id) return;

    setIsInviting(true);
    setInviteError(null);
    setInviteFeedback(null);

    try {
      const res = await apiClient.post<InviteApiResponse>(
        `/workspaces/${currentWorkspace.id}/invite`,
        {
          email: email.trim(),
          role,
        }
      );
      const emailSent = res.emailResults?.[0]?.sent;
      setInviteFeedback(
        emailSent
          ? "Đã gửi lời mời và email thông báo qua Resend."
          : "Đã tạo lời mời và thông báo trong hệ thống."
      );
      setEmail("");
      await loadCollaborationData();
    } catch (err: unknown) {
      setInviteError(err instanceof Error ? err.message : "Không thể mời thành viên");
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!currentWorkspace?.id) return;
    const ok = await confirm({
      title: tr("Xóa thành viên", "Remove member"),
      description: tr(
        "Bạn có chắc muốn xóa thành viên này khỏi workspace?",
        "Are you sure you want to remove this member from the workspace?"
      ),
      confirmLabel: t("members.remove"),
      variant: "destructive",
    });
    if (!ok) return;

    setActionBusyId(memberId);
    try {
      await apiClient.delete(`/workspaces/${currentWorkspace.id}/members/${memberId}`);
      await loadCollaborationData();
      toast.success(tr("Đã xóa thành viên khỏi workspace.", "Member removed."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa thành viên.", "Could not remove member.")
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRoleChange = async (
    targetUserId: string,
    newRole: "admin" | "member"
  ) => {
    if (!currentWorkspace?.id) return;
    setActionBusyId(targetUserId);
    try {
      await apiClient.patch(
        `/workspaces/${currentWorkspace.id}/members/${targetUserId}/role`,
        { role: newRole }
      );
      await loadCollaborationData();
      toast.success(tr("Đã cập nhật vai trò thành viên.", "Member role updated."));
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể đổi vai trò.", "Could not update role.")
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleTransferOwnership = async (targetUserId: string, name: string) => {
    if (!currentWorkspace?.id) return;
    const ok = await confirm({
      title: tr("Chuyển quyền sở hữu", "Transfer ownership"),
      description: tr(
        `Chuyển quyền sở hữu workspace "${currentWorkspace.name}" cho ${name}? Vai trò của bạn sẽ trở thành Admin.`,
        `Transfer ownership of "${currentWorkspace.name}" to ${name}? Your role will become Admin.`
      ),
      confirmLabel: tr("Chuyển quyền", "Transfer"),
      variant: "destructive",
    });
    if (!ok) return;

    setActionBusyId(targetUserId);
    try {
      await apiClient.patch(
        `/workspaces/${currentWorkspace.id}/transfer-ownership`,
        { newOwnerId: targetUserId }
      );
      await refreshWorkspaces();
      await loadCollaborationData();
      toast.success(tr("Đã chuyển quyền sở hữu.", "Ownership transferred."));
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể chuyển quyền sở hữu.", "Could not transfer ownership.")
      );
    } finally {
      setActionBusyId(null);
    }
  };

  const handleLeaveWorkspace = async () => {
    if (!currentWorkspace?.id) return;
    const ok = await confirm({
      title: tr("Rời khỏi Workspace", "Leave Workspace"),
      description: tr(
        `Bạn có chắc muốn rời khỏi workspace "${currentWorkspace.name}"?`,
        `Are you sure you want to leave "${currentWorkspace.name}"?`
      ),
      confirmLabel: tr("Rời workspace", "Leave workspace"),
      variant: "destructive",
    });
    if (!ok) return;

    try {
      await apiClient.post(`/workspaces/${currentWorkspace.id}/leave`);
      setCurrentWorkspace(null);
      await refreshWorkspaces();
      router.push("/dashboard");
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể rời khỏi workspace.", "Could not leave workspace.")
      );
    }
  };

  const handleRevokeInvite = async (targetUserId: string) => {
    if (!currentWorkspace?.id) return;
    setActionBusyId(targetUserId);
    try {
      await apiClient.delete(
        `/workspaces/${currentWorkspace.id}/invitations/${targetUserId}`
      );
      await loadCollaborationData();
    } catch (err) {
      console.error(err);
    } finally {
      setActionBusyId(null);
    }
  };

  const handleJoinRequestDecision = async (
    targetUserId: string,
    decision: "accept" | "reject"
  ) => {
    if (!currentWorkspace?.id) return;
    setActionBusyId(targetUserId);
    try {
      await apiClient.post(
        `/workspaces/${currentWorkspace.id}/join-requests/${targetUserId}/${decision}`
      );
      await loadCollaborationData();
    } catch (err) {
      console.error(err);
    } finally {
      setActionBusyId(null);
    }
  };

  const handlePersonalInviteDecision = async (
    workspaceId: string,
    decision: "accept-invitation" | "reject-invitation"
  ) => {
    setActionBusyId(workspaceId);
    try {
      await apiClient.post(`/workspaces/${workspaceId}/${decision}`);
      await refreshWorkspaces();
      await loadCollaborationData();
    } catch (err) {
      console.error(err);
    } finally {
      setActionBusyId(null);
    }
  };

  const shareUrl =
    typeof window !== "undefined" && currentWorkspace?.inviteCode
      ? `${window.location.origin}/invite-members/${currentWorkspace.inviteCode}`
      : "";

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2000);
  };

  const handleRegenerateCode = async () => {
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

  const filteredMembers = members.filter((m) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      m.user?.name?.toLowerCase().includes(q) ||
      m.user?.email.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("members.title") },
          ]}
          actions={
            <div className="flex items-center gap-2">
              {currentWorkspace && !isOwner && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleLeaveWorkspace}
                  className="gap-1.5 text-rose-600 hover:text-rose-700"
                >
                  <LogOutIcon className="size-3.5" />
                  <span className="hidden sm:inline">Rời workspace</span>
                </Button>
              )}
              {isAdmin && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShareOpen(true)}
                    className="gap-1.5"
                  >
                    <Share2Icon className="size-3.5" />
                    <span className="hidden sm:inline">Link mời</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setInviteFeedback(null);
                      setInviteError(null);
                      setInviteOpen(true);
                    }}
                    className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
                  >
                    <UserPlusIcon className="size-4" />
                    <span>{t("members.inviteMember")}</span>
                  </Button>
                </>
              )}
            </div>
          }
        />

        <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-5xl mx-auto w-full overflow-y-auto">
          {/* Personal Pending Invitations */}
          {myInvitations.length > 0 && (
            <div className="rounded-2xl border border-purple-500/30 bg-purple-500/5 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-purple-700 dark:text-purple-300">
                <MailIcon className="size-4" />
                <span>Bạn có {myInvitations.length} lời mời tham gia workspace</span>
              </div>
              <div className="space-y-2">
                {myInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-card p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{inv.workspace.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Chủ sở hữu: {inv.workspace.owner?.name || inv.workspace.owner?.email} • Vai trò: {inv.role}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={actionBusyId === inv.workspaceId}
                        onClick={() =>
                          handlePersonalInviteDecision(inv.workspaceId, "reject-invitation")
                        }
                      >
                        Từ chối
                      </Button>
                      <Button
                        size="sm"
                        disabled={actionBusyId === inv.workspaceId}
                        onClick={() =>
                          handlePersonalInviteDecision(inv.workspaceId, "accept-invitation")
                        }
                        className="bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        Chấp nhận
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Header Banner */}
          <div className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

            <div className="relative w-full sm:w-64">
              <SearchIcon className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm tên hoặc email..."
                className="pl-8 h-9 text-xs"
              />
            </div>
          </div>

          {/* Collaboration Tabs */}
          {isAdmin && (
            <div className="flex items-center gap-2 border-b text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab("members")}
                className={cn(
                  "px-4 py-2 border-b-2 -mb-px cursor-pointer transition-colors",
                  activeTab === "members"
                    ? "border-purple-600 text-foreground font-bold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tr("Thành viên", "Members")} ({members.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("invitations")}
                className={cn(
                  "px-4 py-2 border-b-2 -mb-px cursor-pointer transition-colors",
                  activeTab === "invitations"
                    ? "border-purple-600 text-foreground font-bold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tr("Lời mời đang chờ", "Pending invites")} ({pendingInvites.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className={cn(
                  "px-4 py-2 border-b-2 -mb-px cursor-pointer transition-colors",
                  activeTab === "requests"
                    ? "border-purple-600 text-foreground font-bold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tr("Yêu cầu tham gia", "Join requests")} ({joinRequests.length})
              </button>
            </div>
          )}

          {/* Tab Content */}
          <div className="rounded-2xl border bg-card/60 shadow-xs overflow-hidden">
            <div className="divide-y divide-border/60">
              {isLoading ? (
                <div className="flex h-48 items-center justify-center">
                  <Loader2Icon className="size-6 animate-spin text-purple-600" />
                </div>
              ) : activeTab === "members" ? (
                filteredMembers.length > 0 ? (
                  filteredMembers.map((member) => {
                    const name = member.user?.name || member.user?.email || "User";
                    const memberIsOwner = member.role === "owner";
                    const isOnline = onlineSet.has(member.userId);
                    const lastSeenAt = lastSeenByUserId[member.userId];
                    return (
                      <div
                        key={member.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 truncate">
                          <div className="relative flex size-10 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-sm font-bold text-white shadow-xs shrink-0">
                            {name.slice(0, 2).toUpperCase()}
                            <span
                              className={cn(
                                "absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-card",
                                isOnline ? "bg-emerald-500" : "bg-muted-foreground/40"
                              )}
                              title={
                                isOnline
                                  ? tr("Đang trực tuyến", "Online")
                                  : lastSeenAt
                                    ? `${tr("Hoạt động gần nhất", "Last seen")}: ${new Date(lastSeenAt).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")}`
                                    : tr("Ngoại tuyến", "Offline")
                              }
                            />
                          </div>
                          <div className="truncate">
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-semibold text-foreground truncate">
                                {name}
                              </h4>
                              <span
                                className={cn(
                                  "text-[10px] font-medium",
                                  isOnline ? "text-emerald-600" : "text-muted-foreground"
                                )}
                              >
                                {isOnline
                                  ? tr("● Đang online", "● Online")
                                  : tr("Ngoại tuyến", "Offline")}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {member.user?.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isAdmin && !memberIsOwner ? (
                            <Select
                              value={member.role}
                              disabled={actionBusyId === member.userId}
                              onValueChange={(val) =>
                                handleRoleChange(
                                  member.userId,
                                  val as "admin" | "member"
                                )
                              }
                              className="w-32 bg-card"
                              options={[
                                { value: "member", label: t("members.member") },
                                { value: "admin", label: t("members.admin") },
                              ]}
                            />
                          ) : (
                            <span
                              className={cn(
                                "rounded-md px-2.5 py-1 text-xs font-semibold capitalize border",
                                memberIsOwner
                                  ? "bg-purple-500/10 text-purple-600 border-purple-500/20"
                                  : member.role === "admin"
                                    ? "bg-blue-500/10 text-blue-600 border-blue-500/20"
                                    : "bg-muted text-muted-foreground border-transparent"
                              )}
                            >
                              {memberIsOwner
                                ? t("members.owner")
                                : member.role === "admin"
                                  ? t("members.admin")
                                  : t("members.member")}
                            </span>
                          )}

                          {isOwner && !memberIsOwner && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={actionBusyId === member.userId}
                              onClick={() => handleTransferOwnership(member.userId, name)}
                              className="h-8 px-2 text-xs text-amber-600 hover:text-amber-700"
                              title={tr("Chuyển quyền Owner", "Transfer Ownership")}
                            >
                              <CrownIcon className="size-4" />
                            </Button>
                          )}

                          {isAdmin && !memberIsOwner && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={actionBusyId === member.id}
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
                    {t("members.emptyMessage") || tr("Chưa có thành viên nào.", "No members yet.")}
                  </div>
                )
              ) : activeTab === "invitations" ? (
                pendingInvites.length > 0 ? (
                  pendingInvites.map((inv) => {
                    const name = inv.user?.name || inv.user?.email || "User";
                    return (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between px-4 sm:px-6 py-4"
                      >
                        <div>
                          <h4 className="text-sm font-semibold">{name}</h4>
                          <p className="text-xs text-muted-foreground">
                            {inv.user?.email} • {t("members.role")}: {inv.role}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionBusyId === inv.userId}
                          onClick={() => handleRevokeInvite(inv.userId)}
                          className="text-rose-600 hover:text-rose-700"
                        >
                          {tr("Thu hồi", "Revoke")}
                        </Button>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-12 text-center text-sm text-muted-foreground">
                    {tr("Không có lời mời nào đang chờ xác nhận.", "No pending invitations.")}
                  </div>
                )
              ) : joinRequests.length > 0 ? (
                joinRequests.map((req) => {
                  const name = req.user?.name || req.user?.email || "User";
                  return (
                    <div
                      key={req.id}
                      className="flex items-center justify-between px-4 sm:px-6 py-4"
                    >
                      <div>
                        <h4 className="text-sm font-semibold">{name}</h4>
                        <p className="text-xs text-muted-foreground">{req.user?.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={actionBusyId === req.userId}
                          onClick={() =>
                            handleJoinRequestDecision(req.userId, "reject")
                          }
                          className="gap-1 text-rose-600"
                        >
                          <UserXIcon className="size-3.5" />
                          {tr("Từ chối", "Reject")}
                        </Button>
                        <Button
                          size="sm"
                          disabled={actionBusyId === req.userId}
                          onClick={() =>
                            handleJoinRequestDecision(req.userId, "accept")
                          }
                          className="gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          <UserCheckIcon className="size-3.5" />
                          {tr("Duyệt", "Approve")}
                        </Button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-12 text-center text-sm text-muted-foreground">
                  {tr("Không có yêu cầu tham gia nào.", "No join requests.")}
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
                {tr(
                  "Gửi lời mời tham gia workspace qua email (Resend) và thông báo nội bộ.",
                  "Send a workspace invitation via email (Resend) and in-app notification."
                )}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleInvite} className="space-y-4 py-2">
              {inviteError && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
                  {inviteError}
                </div>
              )}
              {inviteFeedback && (
                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  {inviteFeedback}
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
                <Select
                  id="invite-role"
                  value={role}
                  onValueChange={(val) => setRole(val as "member" | "admin")}
                  disabled={isInviting}
                  className="h-9 bg-card"
                  options={[
                    { value: "member", label: t("members.member") },
                    { value: "admin", label: t("members.admin") },
                  ]}
                />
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
                  {tr("Gửi lời mời", "Send invite")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Share Invite Link Dialog */}
        <Dialog open={shareOpen} onOpenChange={setShareOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Share2Icon className="size-4 text-purple-600" />
                Chia sẻ liên kết mời nhanh
              </DialogTitle>
              <DialogDescription>
                Bất kỳ ai có tài khoản truy cập liên kết này đều có thể tham gia (hoặc gửi yêu cầu nếu workspace đặt chế độ Private).
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="flex items-center gap-2">
                <Input readOnly value={shareUrl} className="text-xs font-mono" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyShareLink}
                  className="shrink-0 gap-1"
                >
                  {copiedShareLink ? (
                    <>
                      <CheckIcon className="size-3.5 text-emerald-600" />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      Chép
                    </>
                  )}
                </Button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">
                  Mã mời: <code>{currentWorkspace?.inviteCode || "Chưa có"}</code>
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isRegenerating}
                  onClick={handleRegenerateCode}
                  className="gap-1.5 text-xs"
                >
                  <RefreshCwIcon
                    className={cn("size-3.5", isRegenerating && "animate-spin")}
                  />
                  Tạo mã mới
                </Button>
              </div>
            </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
