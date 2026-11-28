"use client";

import { useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";

export type UserRole = "SUPERADMIN" | "CNBM" | "TM" | "GV";
export type WorkspaceRole = "owner" | "admin" | "member";
export type UserManageAction = "view" | "edit" | "delete" | "toggle-status";

export function canManageUser(
  actorRole: string | undefined,
  targetRole: string | undefined,
  actorId?: string,
  targetId?: string,
  action: UserManageAction = "view"
): boolean {
  if (!actorRole || !targetRole) return false;

  const isManagingSelf = Boolean(actorId && targetId && actorId === targetId);

  if (actorRole === "TM" || actorRole === "GV") {
    return isManagingSelf && (action === "view" || action === "edit");
  }

  if (actorRole === "SUPERADMIN") {
    if (isManagingSelf && (action === "delete" || action === "toggle-status")) {
      return false;
    }
    return true;
  }

  if (actorRole === "CNBM") {
    if (isManagingSelf) {
      return action === "view" || action === "edit";
    }
    return targetRole === "TM" || targetRole === "GV";
  }

  return false;
}

export function getCreatableRoles(actorRole: string | undefined): UserRole[] {
  switch (actorRole) {
    case "SUPERADMIN":
      return ["CNBM", "TM", "GV"];
    case "CNBM":
      return ["TM", "GV"];
    default:
      return [];
  }
}

export function getEditableRoles(
  actorRole: string | undefined,
  targetRole: string | undefined,
  isSelf: boolean
): UserRole[] {
  if (!actorRole || !targetRole || isSelf) return [];
  if (actorRole === "SUPERADMIN") {
    return ["SUPERADMIN", "CNBM", "TM", "GV"];
  }
  if (actorRole === "CNBM" && (targetRole === "TM" || targetRole === "GV")) {
    return ["TM", "GV"];
  }
  return [];
}

export function usePermissions() {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();

  return useMemo(() => {
    const userRole = (user?.role as UserRole | undefined) ?? undefined;
    const isSuperAdmin = userRole === "SUPERADMIN";
    const isAdmin = userRole === "SUPERADMIN" || userRole === "CNBM";
    const canSendReminders =
      userRole === "SUPERADMIN" || userRole === "CNBM" || userRole === "TM";

    let workspaceRole: WorkspaceRole | undefined;
    if (user && currentWorkspace) {
      if (currentWorkspace.ownerId === user.id) {
        workspaceRole = "owner";
      } else {
        workspaceRole = currentWorkspace.members?.find(
          (m) => m.userId === user.id && m.status === "active"
        )?.role;
      }
    }

    const isWorkspaceOwner = workspaceRole === "owner";
    const isWorkspaceAdmin =
      workspaceRole === "owner" || workspaceRole === "admin";

    return {
      userRole,
      isSuperAdmin,
      isAdmin,
      canManageUsers: isAdmin,
      canCreateUsers: isAdmin,
      canSendReminders,
      canManageStages: isWorkspaceAdmin,
      canManageUser: (
        targetRole: string | undefined,
        targetId?: string,
        action: UserManageAction = "view"
      ) => canManageUser(userRole, targetRole, user?.id, targetId, action),
      getCreatableRoles: () => getCreatableRoles(userRole),
      getEditableRoles: (targetRole: string | undefined, targetId?: string) =>
        getEditableRoles(
          userRole,
          targetRole,
          Boolean(user?.id && targetId && user.id === targetId)
        ),
      workspaceRole,
      isWorkspaceOwner,
      isWorkspaceAdmin,
    };
  }, [user, currentWorkspace]);
}
