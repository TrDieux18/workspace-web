"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2Icon,
  ClockIcon,
  FolderKanbanIcon,
  Loader2Icon,
  LogInIcon,
  ShieldAlertIcon,
  UserPlusIcon,
} from "lucide-react";

interface InviteInfoResponse {
  kind: "invite" | "code";
  role: string;
  workspace: {
    id: string;
    name: string;
    description?: string | null;
    visibility: "public" | "private";
    avatars?: string | null;
    owner?: {
      id: string;
      name?: string | null;
      avatar?: string | null;
    } | null;
  };
}

interface VerifyInviteResponse {
  message: string;
  workspaceId: string;
  workspaceName: string;
  status: "active" | "pending";
}

export default function InviteMembersPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token;
  const { isAuthenticated, isLoading: isAuthLoading, user } = useAuth();
  const { refreshWorkspaces, selectWorkspaceById } = useWorkspace();

  const [inviteInfo, setInviteInfo] = useState<InviteInfoResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [joinResult, setJoinResult] = useState<VerifyInviteResponse | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    void (async () => {
      try {
        const data = await apiClient.get<InviteInfoResponse>(
          `/workspaces/invite-info/${encodeURIComponent(token)}`
        );
        if (!cancelled) {
          setInviteInfo(data);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Liên kết mời không hợp lệ hoặc đã hết hạn."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleJoinWorkspace = async () => {
    if (!token) return;
    setIsJoining(true);
    setJoinError(null);

    try {
      const result = await apiClient.post<VerifyInviteResponse>(
        `/workspaces/verify-invite/${encodeURIComponent(token)}`
      );
      setJoinResult(result);
      await refreshWorkspaces();
      if (result.status === "active" && result.workspaceId) {
        selectWorkspaceById(result.workspaceId);
      }
    } catch (err: unknown) {
      setJoinError(
        err instanceof Error ? err.message : "Không thể xác nhận tham gia workspace."
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-purple-50/40 to-indigo-50/40 dark:from-background dark:via-background dark:to-background flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 sm:p-8 shadow-lg space-y-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3">
            <Loader2Icon className="size-8 animate-spin text-purple-600" />
            <p className="text-sm text-muted-foreground">
              Đang kiểm tra liên kết mời...
            </p>
          </div>
        ) : loadError || !inviteInfo ? (
          <div className="text-center space-y-4 py-4">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlertIcon className="size-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold">Liên kết không hợp lệ</h1>
              <p className="text-sm text-muted-foreground">
                {loadError || "Liên kết mời không tồn tại hoặc đã hết hạn."}
              </p>
            </div>
            <Link href="/dashboard">
              <Button variant="outline" className="w-full">
                Về trang chính
              </Button>
            </Link>
          </div>
        ) : joinResult ? (
          <div className="text-center space-y-4 py-2">
            <div
              className={`mx-auto flex size-12 items-center justify-center rounded-full ${
                joinResult.status === "active"
                  ? "bg-emerald-500/15 text-emerald-600"
                  : "bg-amber-500/15 text-amber-600"
              }`}
            >
              {joinResult.status === "active" ? (
                <CheckCircle2Icon className="size-6" />
              ) : (
                <ClockIcon className="size-6" />
              )}
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold">
                {joinResult.status === "active"
                  ? "Tham gia thành công!"
                  : "Đã gửi yêu cầu tham gia"}
              </h1>
              <p className="text-sm text-muted-foreground">{joinResult.message}</p>
            </div>
            <Button
              onClick={() => router.push("/dashboard")}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white"
            >
              Đi tới Dashboard
            </Button>
          </div>
        ) : (
          <>
            <div className="text-center space-y-3">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-600 border border-purple-500/20">
                <FolderKanbanIcon className="size-7" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
                  Lời mời tham gia Workspace
                </p>
                <h1 className="text-2xl font-bold tracking-tight mt-1">
                  {inviteInfo.workspace.name}
                </h1>
                {inviteInfo.workspace.description && (
                  <p className="text-sm text-muted-foreground mt-1.5">
                    {inviteInfo.workspace.description}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl border bg-muted/30 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Chủ sở hữu:</span>
                <span className="font-semibold">
                  {inviteInfo.workspace.owner?.name || "Quản trị viên"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Chế độ hiển thị:</span>
                <span className="font-semibold capitalize">
                  {inviteInfo.workspace.visibility}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Vai trò dự kiến:</span>
                <span className="font-semibold capitalize">{inviteInfo.role}</span>
              </div>
            </div>

            {joinError && (
              <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                {joinError}
              </div>
            )}

            {isAuthLoading ? (
              <Button disabled className="w-full">
                <Loader2Icon className="mr-2 size-4 animate-spin" />
                Đang kiểm tra phiên đăng nhập...
              </Button>
            ) : isAuthenticated ? (
              <div className="space-y-3">
                <p className="text-xs text-center text-muted-foreground">
                  Đang đăng nhập dưới tên{" "}
                  <strong className="text-foreground">
                    {user?.name || user?.email}
                  </strong>
                </p>
                <Button
                  onClick={handleJoinWorkspace}
                  disabled={isJoining}
                  className="w-full gap-2 bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isJoining ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <UserPlusIcon className="size-4" />
                  )}
                  <span>Chấp nhận & Tham gia</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <Link
                  href={`/login?redirect=${encodeURIComponent(`/invite-members/${token}`)}`}
                  className="block"
                >
                  <Button className="w-full gap-2 bg-purple-600 hover:bg-purple-700 text-white">
                    <LogInIcon className="size-4" />
                    <span>Đăng nhập để tham gia</span>
                  </Button>
                </Link>
                <Link href="/signup" className="block">
                  <Button variant="outline" className="w-full">
                    Tạo tài khoản mới
                  </Button>
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
