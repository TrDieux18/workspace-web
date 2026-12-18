"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { useAuth } from "@/contexts/auth-context";
import { usePermissions } from "@/hooks/use-permissions";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { buildTasksReportCsv, downloadTextFile } from "@/lib/ics-export";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { useFeedback } from "@/contexts/feedback-context";
import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";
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
  RefreshCwIcon,
  FileSpreadsheetIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "#EF4444",
  high: "#F59E0B",
  medium: "#3B82F6",
  low: "#94A3B8",
};

export default function ReportsPage() {
  const { user } = useAuth();
  const { isAdmin, isWorkspaceAdmin } = usePermissions();
  const { currentWorkspace } = useWorkspace();
  const { t, tr, locale } = useI18n();
  const { toast } = useFeedback();

  const canViewTeam = isAdmin || isWorkspaceAdmin;
  const [scope, setScope] = useState<"personal" | "team">("team");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(0);

  const workspaceId = currentWorkspace?.id;
  const effectiveScope = canViewTeam ? scope : "personal";

  const fetchActivities = useCallback(async () => {
    if (!workspaceId) {
      setActivities([]);
      return;
    }

    try {
      const data = await apiClient.get<Activity[]>("/activities", {
        workspaceId,
      });
      setActivities(data || []);
    } catch (err) {
      console.error("Lỗi khi tải báo cáo công việc:", err);
    } finally {
      setIsRefreshing(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setNowMs(Date.now()));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await fetchActivities();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchActivities]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    void fetchActivities();
  };

  const currentUserId = user?.id;

  const scopedActivities = useMemo(() => {
    if (effectiveScope === "team" || !currentUserId) return activities;
    return activities.filter((a) =>
      a.assignees?.some((ass) => ass.userId === currentUserId)
    );
  }, [activities, effectiveScope, currentUserId]);

  const totalTasks = scopedActivities.length;
  const completedTasks = scopedActivities.filter(
    (a) => a.status === "completed"
  ).length;
  const inProgressTasks = scopedActivities.filter(
    (a) => a.status === "in_progress" || a.status === "new"
  ).length;

  const overdueTasks = scopedActivities.filter((a) => {
    if (a.status === "completed") return false;
    if (a.status === "overdue") return true;
    if (!a.endTime || nowMs === 0) return false;
    return new Date(a.endTime).getTime() < nowMs;
  }).length;

  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const stages = currentWorkspace?.stages || [];
  const statusData = stages.map((s) => ({
    name: localizeStageTitle(s, locale),
    count: scopedActivities.filter((a) => a.stageId === s.id).length,
    color: s.color || "#8B5CF6",
  }));

  const priorityCounts = scopedActivities.reduce<Record<string, number>>((acc, a) => {
    const p = a.priority || "medium";
    acc[p] = (acc[p] || 0) + 1;
    return acc;
  }, {});

  const priorityData = [
    {
      name: t("priority.urgent"),
      key: "urgent",
      count: priorityCounts["urgent"] || 0,
      color: PRIORITY_COLORS.urgent,
    },
    {
      name: t("priority.high"),
      key: "high",
      count: priorityCounts["high"] || 0,
      color: PRIORITY_COLORS.high,
    },
    {
      name: t("priority.medium"),
      key: "medium",
      count: priorityCounts["medium"] || 0,
      color: PRIORITY_COLORS.medium,
    },
    {
      name: t("priority.low"),
      key: "low",
      count: priorityCounts["low"] || 0,
      color: PRIORITY_COLORS.low,
    },
  ];

  // Member performance metrics for Team view
  const memberMetrics = useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        name: string;
        total: number;
        completed: number;
        inProgress: number;
        overdue: number;
      }
    >();

    for (const task of scopedActivities) {
      const assignees = task.assignees || [];
      if (assignees.length === 0) continue;

      const isOverdue =
        task.status === "overdue" ||
        Boolean(
          task.endTime &&
            nowMs > 0 &&
            task.status !== "completed" &&
            new Date(task.endTime).getTime() < nowMs
        );

      for (const ass of assignees) {
        const label = ass.user.name || ass.user.email.split("@")[0];
        const existing = map.get(ass.userId) || {
          userId: ass.userId,
          name: label,
          total: 0,
          completed: 0,
          inProgress: 0,
          overdue: 0,
        };
        existing.total += 1;
        if (task.status === "completed") existing.completed += 1;
        else if (isOverdue) existing.overdue += 1;
        else existing.inProgress += 1;
        map.set(ass.userId, existing);
      }
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [scopedActivities, nowMs]);

  const assigneeChartData = memberMetrics.map((m) => ({
    name: m.name,
    count: m.total,
  }));

  const todayTasks = scopedActivities.filter((a) => {
    if (!a.endTime || a.status === "completed" || nowMs === 0) return false;
    const due = new Date(a.endTime);
    const nowDate = new Date(nowMs);
    return (
      due.getFullYear() === nowDate.getFullYear() &&
      due.getMonth() === nowDate.getMonth() &&
      due.getDate() === nowDate.getDate()
    );
  });

  const upcomingTasks = scopedActivities
    .filter((a) => a.endTime && a.status !== "completed")
    .sort((a, b) => new Date(a.endTime!).getTime() - new Date(b.endTime!).getTime())
    .slice(0, 5);

  const handleExportReport = () => {
    if (scopedActivities.length === 0) {
      toast.info(
        tr("Chưa có dữ liệu công việc để xuất.", "No task data to export.")
      );
      return;
    }

    const csv = buildTasksReportCsv(
      scopedActivities.map((act) => ({
        name: act.name,
        stageTitle: act.stage?.title ? localizeStageTitle(act.stage.title, locale) : "",
        priority: act.priority || "medium",
        status: act.status,
        assigneesText: (act.assignees || [])
          .map((a) => a.user.name || a.user.email)
          .join("; "),
        dueDate: act.endTime
          ? new Date(act.endTime).toLocaleString(locale === "vi" ? "vi-VN" : "en-US")
          : "",
      })),
      [
        tr("Tên công việc", "Task Name"),
        tr("Giai đoạn", "Stage"),
        tr("Độ ưu tiên", "Priority"),
        tr("Trạng thái", "Status"),
        tr("Người thực hiện", "Assignees"),
        tr("Hạn chót", "Due Date"),
      ]
    );
    const slug = (currentWorkspace?.name || "workspace")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    downloadTextFile(
      `bao-cao-${slug || "workspace"}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );
    toast.success(
      tr(
        `Đã xuất báo cáo ${scopedActivities.length} công việc`,
        `Exported ${scopedActivities.length} tasks`
      )
    );
  };

  return (
    <>
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("nav.reports") },
          ]}
          actions={
            <div className="flex items-center gap-2">
              {canViewTeam && (
                <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setScope("team")}
                    className={cn(
                      "px-2.5 py-1 rounded-md cursor-pointer transition-colors",
                      scope === "team"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground"
                    )}
                  >
                    {tr("Nhóm (Admin)", "Team (Admin)")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope("personal")}
                    className={cn(
                      "px-2.5 py-1 rounded-md cursor-pointer transition-colors",
                      scope === "personal"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground"
                    )}
                  >
                    {tr("Cá nhân", "Personal")}
                  </button>
                </div>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={handleExportReport}
                className="gap-1.5 text-xs shadow-xs"
              >
                <FileSpreadsheetIcon className="size-3.5 text-emerald-600" />
                <span className="hidden sm:inline">
                  {tr("Xuất Excel", "Export CSV")}
                </span>
              </Button>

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
            </div>
          }
        />

        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-7xl mx-auto w-full overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                {effectiveScope === "team"
                  ? tr("Báo cáo Tổng quan Đội ngũ", "Team Overview Report")
                  : tr("Báo cáo Năng suất Cá nhân", "Personal Productivity Report")}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t("dashboard.realtimeMetrics")} ({currentWorkspace?.name})
              </p>
            </div>
            <span className="text-xs font-semibold text-purple-600 bg-purple-500/10 border border-purple-500/20 rounded-full px-3 py-1 self-start sm:self-auto">
              {tr("Hôm nay đến hạn:", "Due today:")} {todayTasks.length}{" "}
              {t("tasks.tasks").toLowerCase()}
            </span>
          </div>

          {/* 4 KPI Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <BarChart3Icon className="size-4 text-purple-600" />
                  {t("dashboard.statusDistribution")}
                </h4>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis dataKey="name" fontSize={11} stroke="#888888" />
                    <YAxis allowDecimals={false} fontSize={11} stroke="#888888" />
                    <Tooltip />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <TrendingUpIcon className="size-4 text-purple-600" />
                {t("dashboard.priorityBreakdown")}
              </h4>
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
                      fontSize={11}
                    >
                      {priorityData.map((entry, index) => (
                        <Cell key={`p-cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: "11px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <UsersIcon className="size-4 text-purple-600" />
                {t("dashboard.workloadByAssignee")}
              </h4>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={assigneeChartData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                    <XAxis type="number" allowDecimals={false} fontSize={11} stroke="#888888" />
                    <YAxis dataKey="name" type="category" fontSize={11} width={100} stroke="#888888" />
                    <Tooltip />
                    <Bar dataKey="count" fill="#7F56D9" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <CalendarIcon className="size-4 text-purple-600" />
                {t("dashboard.upcomingDeadlines")}
              </h4>
              <div className="space-y-2.5">
                {upcomingTasks.length > 0 ? (
                  upcomingTasks.map((task) => {
                    const isOverdue =
                      nowMs > 0 && new Date(task.endTime!).getTime() < nowMs;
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
                          {new Date(task.endTime!).toLocaleDateString(
                            locale === "vi" ? "vi-VN" : "en-US",
                            {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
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

          {/* Member Performance Table (Team View) */}
          {effectiveScope === "team" && memberMetrics.length > 0 && (
            <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <UsersIcon className="size-4 text-purple-600" />
                {tr("Hiệu suất hoàn thành theo thành viên", "Member Completion Performance")}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-4">{tr("Thành viên", "Member")}</th>
                      <th className="py-2 px-3 text-right">{tr("Tổng", "Total")}</th>
                      <th className="py-2 px-3 text-right">{t("dashboard.completedTasks")}</th>
                      <th className="py-2 px-3 text-right">{t("dashboard.inProgressTasks")}</th>
                      <th className="py-2 px-3 text-right">{t("dashboard.overdueTasks")}</th>
                      <th className="py-2 pl-4 w-44">{tr("Tỷ lệ", "Rate")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {memberMetrics.map((m) => {
                      const pct =
                        m.total > 0 ? Math.round((m.completed / m.total) * 100) : 0;
                      return (
                        <tr key={m.userId}>
                          <td className="py-2.5 pr-4 font-semibold">{m.name}</td>
                          <td className="py-2.5 px-3 text-right">{m.total}</td>
                          <td className="py-2.5 px-3 text-right text-emerald-600 font-semibold">
                            {m.completed}
                          </td>
                          <td className="py-2.5 px-3 text-right text-blue-600">
                            {m.inProgress}
                          </td>
                          <td className="py-2.5 px-3 text-right text-rose-600 font-semibold">
                            {m.overdue}
                          </td>
                          <td className="py-2.5 pl-4">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full bg-purple-600"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="w-9 text-right font-semibold">{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
    </>
  );
}
