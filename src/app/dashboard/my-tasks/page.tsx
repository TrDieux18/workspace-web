"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { PriorityBadge } from "@/components/tasks/priority-badge";
import { TaskDetailSheet } from "@/components/tasks/task-detail-sheet";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/i18n-context";
import {
  CheckCircle2Icon,
  CalendarIcon,
  ClockIcon,
  AlertTriangleIcon,
  PlusIcon,
  UserCheckIcon,
  Loader2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function MyTasksPage() {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const { t, locale } = useI18n();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "assigned" | "today" | "upcoming" | "overdue" | "completed"
  >("assigned");

  const workspaceId = currentWorkspace?.id;

  const fetchActivities = useCallback(async () => {
    if (!workspaceId) {
      setActivities([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const data = await apiClient.get<Activity[]>("/activities", {
        workspaceId,
      });
      setActivities(data || []);
    } catch (err) {
      console.error("Lỗi khi tải công việc của tôi:", err);
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchActivities();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchActivities]);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const endOfToday = startOfToday + 24 * 60 * 60 * 1000;

  // Lọc theo các tiêu chí My Tasks
  const isAssignedToMe = (a: Activity) => {
    if (!user) return true;
    if (!a.assignees || a.assignees.length === 0) return true; // Hoặc hiển thị task chung
    return a.assignees.some((ass) => ass.userId === user.id || ass.user.email === user.email);
  };

  const assignedTasks = activities.filter(isAssignedToMe);
  const completedTasks = assignedTasks.filter((a) => a.status === "completed");
  const overdueTasks = assignedTasks.filter((a) => {
    if (a.status === "completed" || !a.endTime) return false;
    return new Date(a.endTime).getTime() < startOfToday;
  });
  const todayTasks = assignedTasks.filter((a) => {
    if (a.status === "completed" || !a.endTime) return false;
    const t = new Date(a.endTime).getTime();
    return t >= startOfToday && t < endOfToday;
  });
  const upcomingTasks = assignedTasks.filter((a) => {
    if (a.status === "completed" || !a.endTime) return false;
    return new Date(a.endTime).getTime() >= endOfToday;
  });

  const getDisplayedTasks = () => {
    switch (activeTab) {
      case "today":
        return todayTasks;
      case "upcoming":
        return upcomingTasks;
      case "overdue":
        return overdueTasks;
      case "completed":
        return completedTasks;
      default:
        return assignedTasks;
    }
  };

  const displayedTasks = getDisplayedTasks();

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Responsive Dashboard Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("myTasks.title") },
          ]}
          actions={
            <Button
              size="sm"
              onClick={() => setCreateDialogOpen(true)}
              className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
            >
              <PlusIcon className="size-4" />
              <span className="hidden sm:inline">{t("tasks.addTask")}</span>
            </Button>
          }
        />

        {/* Content Body */}
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full overflow-y-auto">
          {/* Workload Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
            <button
              type="button"
              onClick={() => setActiveTab("assigned")}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all cursor-pointer shadow-xs",
                activeTab === "assigned"
                  ? "border-purple-600 bg-purple-500/10 ring-2 ring-purple-500/20"
                  : "bg-card hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">{t("myTasks.assignedToMe")}</span>
                <UserCheckIcon className="size-4 text-purple-600" />
              </div>
              <h3 className="text-2xl font-bold">{assignedTasks.length}</h3>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("today")}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all cursor-pointer shadow-xs",
                activeTab === "today"
                  ? "border-blue-600 bg-blue-500/10 ring-2 ring-blue-500/20"
                  : "bg-card hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">{t("myTasks.today")}</span>
                <ClockIcon className="size-4 text-blue-500" />
              </div>
              <h3 className="text-2xl font-bold">{todayTasks.length}</h3>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("overdue")}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all cursor-pointer shadow-xs",
                activeTab === "overdue"
                  ? "border-red-500 bg-red-500/10 ring-2 ring-red-500/20"
                  : "bg-card hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">{t("myTasks.overdue")}</span>
                <AlertTriangleIcon className="size-4 text-red-500" />
              </div>
              <h3 className="text-2xl font-bold text-red-600">{overdueTasks.length}</h3>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("completed")}
              className={cn(
                "rounded-2xl border p-4 text-left transition-all cursor-pointer shadow-xs",
                activeTab === "completed"
                  ? "border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20"
                  : "bg-card hover:bg-muted/40"
              )}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">{t("myTasks.completed")}</span>
                <CheckCircle2Icon className="size-4 text-emerald-500" />
              </div>
              <h3 className="text-2xl font-bold text-emerald-600">{completedTasks.length}</h3>
            </button>
          </div>

          {/* Tasks List Table */}
          <div className="rounded-2xl border bg-card/60 shadow-xs overflow-hidden">
            <div className="p-4 border-b bg-muted/20 flex items-center justify-between">
              <h4 className="text-sm font-bold text-foreground">
                {t("tasks.tasks")} (
                {activeTab === "today"
                  ? t("myTasks.today")
                  : activeTab === "overdue"
                  ? t("myTasks.overdue")
                  : activeTab === "upcoming"
                  ? t("myTasks.upcoming")
                  : activeTab === "completed"
                  ? t("myTasks.completed")
                  : t("myTasks.assignedToMe")}
                : {displayedTasks.length})
              </h4>
            </div>

            <div className="divide-y divide-border/60">
              {isLoading ? (
                <div className="flex h-48 items-center justify-center">
                  <Loader2Icon className="size-6 animate-spin text-purple-600" />
                </div>
              ) : displayedTasks.length > 0 ? (
                displayedTasks.map((task) => {
                  const isCompleted = task.status === "completed";
                  return (
                    <div
                      key={task.id}
                      onClick={() => {
                        setSelectedTaskId(task.id);
                        setDetailOpen(true);
                      }}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/30 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 truncate">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{
                            backgroundColor: task.stage?.color || "#3B82F6",
                          }}
                        />
                        <span
                          className={cn(
                            "text-sm font-medium text-foreground truncate group-hover:text-purple-600 transition-colors",
                            isCompleted && "line-through text-muted-foreground"
                          )}
                        >
                          {task.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 md:gap-4 shrink-0">
                        <PriorityBadge priority={task.priority} />

                        {task.endTime && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <CalendarIcon className="size-3" />
                            <span>
                              {new Date(task.endTime).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
                                day: "2-digit",
                                month: "2-digit",
                              })}
                            </span>
                          </div>
                        )}

                        <span className="text-[11px] font-semibold text-muted-foreground rounded-md bg-muted px-2 py-0.5">
                          {task.stage?.title || "Task"}
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-12 text-center text-xs text-muted-foreground">
                  {t("myTasks.emptyMessage")}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Task Detail Sheet */}
        <TaskDetailSheet
          activityId={selectedTaskId}
          open={detailOpen}
          onOpenChange={setDetailOpen}
          onTaskUpdated={fetchActivities}
        />

        {/* Create Task Dialog */}
        <CreateTaskDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onTaskCreated={fetchActivities}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}
