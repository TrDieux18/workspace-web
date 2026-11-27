"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "./auth-context";

export interface Stage {
  id: string;
  workspaceId: string;
  title: string;
  position: number;
  color?: string | null;
  stageGroup: "not_started" | "active" | "done" | "closed";
  isCompleted: boolean;
  _count?: { activities: number };
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: "owner" | "admin" | "member";
  status: "active" | "pending" | "reject";
  user?: {
    id: string;
    name?: string | null;
    username?: string | null;
    email: string;
    avatar?: string | null;
  };
}

export interface WorkspaceViewSetting {
  id: string;
  workspaceId: string;
  cardSize: string;
  stackFields: boolean;
  showEmptyFields: boolean;
  maxVisibleAssignees: number;
  fields?: {
    shown?: string[];
    popular?: string[];
    hidden?: string[];
  } | null;
}

export interface Workspace {
  id: string;
  name: string;
  description?: string | null;
  visibility: "public" | "private";
  avatars?: string | null;
  inviteCode?: string | null;
  ownerId: string;
  stages?: Stage[];
  members?: WorkspaceMember[];
  viewSettings?: WorkspaceViewSetting | null;
  _count?: {
    members: number;
    activities: number;
    stages: number;
  };
}

interface WorkspaceContextType {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  isLoading: boolean;
  setCurrentWorkspace: (workspace: Workspace | null) => void;
  createWorkspace: (data: { name: string; description?: string }) => Promise<Workspace>;
  refreshWorkspaces: () => Promise<void>;
  selectWorkspaceById: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshWorkspaces = useCallback(async () => {
    if (!isAuthenticated) {
      setWorkspaces([]);
      setCurrentWorkspace(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const data = await apiClient.get<Workspace[]>("/workspaces");
      setWorkspaces(data || []);

      // Khôi phục workspace đã chọn trước đó hoặc chọn cái đầu tiên
      const savedWorkspaceId = typeof window !== "undefined" ? localStorage.getItem("selected_workspace_id") : null;
      const found = data?.find((w) => w.id === savedWorkspaceId);

      if (found) {
        setCurrentWorkspace(found);
      } else if (data && data.length > 0) {
        setCurrentWorkspace(data[0]);
        if (typeof window !== "undefined") {
          localStorage.setItem("selected_workspace_id", data[0].id);
        }
      } else {
        setCurrentWorkspace(null);
      }
    } catch (error) {
      console.error("Lỗi khi tải danh sách workspace:", error);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void refreshWorkspaces();
    });
    return () => cancelAnimationFrame(id);
  }, [refreshWorkspaces]);

  const handleSetCurrentWorkspace = (workspace: Workspace | null) => {
    setCurrentWorkspace(workspace);
    if (typeof window !== "undefined") {
      if (workspace) {
        localStorage.setItem("selected_workspace_id", workspace.id);
      } else {
        localStorage.removeItem("selected_workspace_id");
      }
    }
  };

  const selectWorkspaceById = (id: string) => {
    const ws = workspaces.find((w) => w.id === id);
    if (ws) {
      handleSetCurrentWorkspace(ws);
    }
  };

  const createWorkspace = async (data: { name: string; description?: string }) => {
    const newWs = await apiClient.post<Workspace>("/workspaces", data);
    setWorkspaces((prev) => [newWs, ...prev]);
    handleSetCurrentWorkspace(newWs);
    return newWs;
  };

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        currentWorkspace,
        isLoading,
        setCurrentWorkspace: handleSetCurrentWorkspace,
        createWorkspace,
        refreshWorkspaces,
        selectWorkspaceById,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
}
