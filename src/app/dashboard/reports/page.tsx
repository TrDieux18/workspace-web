"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/i18n-context";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  BarChart3Icon,
  CheckCircle2Icon,
  ClockIcon,
  AlertTriangleIcon,
  ListTodoIcon,
  TrendingUpIcon,
  UsersIcon,
  CalendarIcon,
  Loader2Icon,
  RefreshCwIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "#EF4444",
  high: "#F59E0B",
  medium: "#3B82F6",
  low: "#94A3B8",
};

const STATUS_COLORS: Record<string, string> = {
  new: "#64748B",
  in_progress: "#3B82F6",
  completed: "#10B981",
  overdue: "#EF4444",
};

export default function ReportsPage() {
  const { currentWorkspace, isLoading: isWsLoading } = useWorkspace();
  const { t, locale } = useI18n();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchActivities = useCallback(async () => {
    if (!currentWorkspace?.id) {
      setActivities([]);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<Activity[]>("/activities", {
        workspaceId: currentWorkspace.id,
      });
      setActivities(data || []);
    } catch (err) {
      console.error("Lỗi khi tải báo cáo công việc:", err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [currentWorkspace?.id]);

  useEffect(() => {
    setIsLoading(true);
    fetchActivities();
  }, [fetchActivities]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchActivities();
  };

  // --- Real Analytics Calculations ---
  const totalTasks = activities.length;
  const completedTasks = activities.filter((a) => a.status === "completed").length;
  const inProgressTasks = activities.filter(
    (a) => a.status === "in_progress" || a.status === "new"
  ).length;

  const now = Date.now();
  const overdueTasks = activities.filter((a) => {
    if (a.status === "completed" || !a.endTime) return false;
    return new Date(a.endTime).getTime() < now;
  }).length;

  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Chart 1: Tasks by Stage / Status
  const stages = currentWorkspace?.stages || [];
  const statusData = stages.map((s) => ({
    name: s.title,
    count: activities.filter((a) => a.stageId === s.id).length,
    color: s.color || "#8B5CF6",
  }));

  // Chart 2: Tasks by Priority
  const priorityCounts = activities.reduce<Record<string, number>>((acc, a) => {
    const p = a.priority || "medium";
    acc[p] = (acc[p] || 0) + 1;
    return acc;
  }, {});

  const priorityData = [
    { name: t("priority.urgent"), key: "urgent", count: priorityCounts["urgent"] || 0, color: PRIORITY_COLORS.urgent },
    { name: t("priority.high"), key: "high", count: priorityCounts["high"] || 0, color: PRIORITY_COLORS.high },
    { name: t("priority.medium"), key: "medium", count: priorityCounts["medium"] || 0, color: PRIORITY_COLORS.medium },
    { name: t("priority.low"), key: "low", count: priorityCounts["low"] || 0, color: PRIORITY_COLORS.low },
  ];

  // Chart 3: Workload by Assignee
  const assigneeMap: Record<string, { name: string; count: number }> = {};
  activities.forEach((a) => {
    if (a.assignees && a.assignees.length > 0) {
      a.assignees.forEach((ass) => {
        const uName = ass.user.name || ass.user.email.split("@")[0];
        if (!assigneeMap[uName]) {
          assigneeMap[uName] = { name: uName, count: 0 };
        }
        assigneeMap[uName].count += 1;
      });
    } else {
      const unassignedLabel = t("tasks.unassigned");
      if (!assigneeMap[unassignedLabel]) {
        assigneeMap[unassignedLabel] = { name: unassignedLabel, count: 0 };
      }
      assigneeMap[unassignedLabel].count += 1;
    }
  });
  const assigneeData = Object.values(assigneeMap);

  // Upcoming Deadlines (Next 5 tasks)
  const upcomingTasks = activities
    .filter((a) => a.endTime && a.status !== "completed")
    .sort((a, b) => new Date(a.endTime!).getTime() - new Date(b.endTime!).getTime())
    .slice(0, 5);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Responsive Dashboard Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("nav.reports") },
          ]}
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="gap-1.5 text-xs shadow-xs"
            >
              <RefreshCwIcon
                className={cn("size-3.5", isRefreshing && "animate-spin")}
              />
              <span>{t("common.refresh")}</span>
            </Button>
          }
        />

        {/* Content Body */}
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full overflow-y-auto">
          {/* Banner Title */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {t("dashboard.productivityReport")}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t("dashboard.realtimeMetrics")} ({currentWorkspace?.name})
              </p>
            </div>
          </div>

          {/* 4 KPI Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Total Tasks */}
            <div className="rounded-2xl border bg-card p-4 shadow-xs flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.totalTasks")}
                </span>
                <h3 className="text-2xl font-bold text-foreground">{totalTasks}</h3>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                <ListTodoIcon className="size-5" />
              </div>
            </div>

            {/* Completed */}
            <div className="rounded-2xl border bg-card p-4 shadow-xs flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.completedTasks")}
                </span>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold text-foreground">
                    {completedTasks}
                  </h3>
                  <span className="text-xs font-semibold text-emerald-600">
                    ({completionRate}%)
                  </span>
                </div>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <CheckCircle2Icon className="size-5" />
              </div>
            </div>

            {/* In Progress */}
            <div className="rounded-2xl border bg-card p-4 shadow-xs flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.inProgressTasks")}
                </span>
                <h3 className="text-2xl font-bold text-foreground">
                  {inProgressTasks}
                </h3>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                <ClockIcon className="size-5" />
              </div>
            </div>

            {/* Overdue */}
            <div className="rounded-2xl border bg-card p-4 shadow-xs flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("dashboard.overdueTasks")}
                </span>
                <h3 className="text-2xl font-bold text-red-600">{overdueTasks}</h3>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-red-500/10 text-red-600">
                <AlertTriangleIcon className="size-5" />
              </div>
            </div>
          </div>

          {/* Charts Row 1: Status & Priority */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Tasks by Stage */}
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <BarChart3Icon className="size-4 text-purple-600" />
                  {t("dashboard.statusDistribution")}
                </h4>
                <span className="text-xs text-muted-foreground">
                  {stages.length} {t("tasks.stage").toLowerCase()}
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="name" fontSize={11} stroke="#888888" />
                    <YAxis allowDecimals={false} fontSize={11} stroke="#888888" />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        border: "1px solid var(--border)",
                        fontSize: "12px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Tasks by Priority */}
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <TrendingUpIcon className="size-4 text-purple-600" />
                  {t("dashboard.priorityBreakdown")}
                </h4>
              </div>
              <div className="h-64 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      innerRadius={45}
                      paddingAngle={4}
                      label={({ name, percent }: { name?: string; percent?: number }) =>
                        percent && percent > 0 ? `${name || ""} ${(percent * 100).toFixed(0)}%` : ""
                      }
                      fontSize={11}
                    >
                      {priorityData.map((entry, index) => (
                        <Cell key={`p-cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        border: "1px solid var(--border)",
                        fontSize: "12px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                      }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: "11px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Workload & Deadlines */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 3: Workload by Assignee */}
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <UsersIcon className="size-4 text-purple-600" />
                  {t("dashboard.workloadByAssignee")}
                </h4>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={assigneeData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis type="number" allowDecimals={false} fontSize={11} stroke="#888888" />
                    <YAxis dataKey="name" type="category" fontSize={11} width={90} stroke="#888888" />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        backgroundColor: "var(--card)",
                        color: "var(--foreground)",
                        border: "1px solid var(--border)",
                        fontSize: "12px",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                      }}
                    />
                    <Bar dataKey="count" fill="#7F56D9" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Upcoming Deadlines */}
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CalendarIcon className="size-4 text-purple-600" />
                  {t("dashboard.upcomingDeadlines")}
                </h4>
              </div>
              <div className="space-y-2.5">
                {upcomingTasks.length > 0 ? (
                  upcomingTasks.map((task) => {
                    const isOverdue = new Date(task.endTime!).getTime() < now;
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl border bg-muted/20 text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: task.stage?.color || "#3B82F6" }}
                          />
                          <span className="font-semibold text-foreground truncate">
                            {task.name}
                          </span>
                        </div>
                        <span
                          className={cn(
                            "font-medium shrink-0 px-2 py-0.5 rounded-md",
                            isOverdue
                              ? "bg-red-500/10 text-red-600 font-bold"
                              : "text-muted-foreground"
                          )}
                        >
                          {new Date(task.endTime!).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
                    {t("dashboard.noUpcomingDeadlines")}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
