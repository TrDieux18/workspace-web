"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/i18n-context";
import { apiClient } from "@/lib/api-client";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  Loader2Icon,
  PauseIcon,
  PlayIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  TimerIcon,
} from "lucide-react";

type CronRunStatus = "idle" | "running" | "success" | "error";

interface CronJobItem {
  name: string;
  label: string;
  description: string;
  cronExpression: string;
  scheduleLabel: string;
  timezone: string;
  active: boolean;
  running: boolean;
  lastStatus: CronRunStatus;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastDurationMs: number | null;
  runCount: number;
  lastResult: Record<string, unknown> | null;
  lastError: string | null;
}

interface CronJobsResponse {
  enabled: boolean;
  timezone: string;
  jobs: CronJobItem[];
}

function formatDateTime(value: string | null) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("vi-VN");
}

function formatResultValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

const STATUS_BADGE_MAP: Record<CronRunStatus, { label: string; className: string }> = {
  idle: { label: "Chờ lịch", className: "bg-muted text-muted-foreground" },
  running: { label: "Đang chạy", className: "bg-sky-500/10 text-sky-600" },
  success: { label: "Thành công", className: "bg-emerald-500/10 text-emerald-600" },
  error: { label: "Lỗi", className: "bg-rose-500/10 text-rose-600" },
};

export default function CronJobsPage() {
  const { isAdmin } = usePermissions();
  const { t, tr, locale } = useI18n();
  const dateLocale = locale === "vi" ? "vi-VN" : "en-US";
  const statusLabels: Record<CronRunStatus, string> = {
    idle: tr("Chờ lịch", "Idle"),
    running: tr("Đang chạy", "Running"),
    success: tr("Thành công", "Success"),
    error: tr("Lỗi", "Error"),
  };

  const [enabled, setEnabled] = useState(true);
  const [timezone, setTimezone] = useState("Asia/Ho_Chi_Minh");
  const [jobs, setJobs] = useState<CronJobItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [forceRun, setForceRun] = useState(false);
  const [runningJob, setRunningJob] = useState<string | null>(null);
  const [togglingJob, setTogglingJob] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    if (!isAdmin) {
      setIsLoading(false);
      return;
    }

    try {
      setErrorMessage(null);
      const data = await apiClient.get<CronJobsResponse>("/cron-jobs");
      setEnabled(Boolean(data?.enabled));
      setTimezone(data?.timezone || "Asia/Ho_Chi_Minh");
      setJobs(data?.jobs || []);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể tải danh sách cron job"
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await loadJobs();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadJobs]);

  const handleRunNow = async (name: string) => {
    setRunningJob(name);
    setErrorMessage(null);
    try {
      const response = await apiClient.post<{ job: CronJobItem }>(
        `/cron-jobs/${name}/run`,
        { force: forceRun }
      );
      if (response?.job) {
        setJobs((prev) =>
          prev.map((item) => (item.name === name ? response.job : item))
        );
      } else {
        await loadJobs();
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : `Không thể chạy cron job "${name}"`
      );
      await loadJobs();
    } finally {
      setRunningJob(null);
    }
  };

  const handleToggle = async (name: string) => {
    setTogglingJob(name);
    setErrorMessage(null);
    try {
      const updated = await apiClient.patch<CronJobItem>(`/cron-jobs/${name}/toggle`);
      if (updated?.name) {
        setJobs((prev) =>
          prev.map((item) => (item.name === name ? updated : item))
        );
      } else {
        await loadJobs();
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : `Không thể đổi trạng thái "${name}"`
      );
    } finally {
      setTogglingJob(null);
    }
  };

  const activeCount = jobs.filter((job) => job.active).length;

  return (
    <>
        <DashboardHeader
          breadcrumbs={[{ label: t("nav.cronJobs") }]}
          actions={
            isAdmin ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadJobs()}
                disabled={isLoading}
                className="gap-1.5 text-xs"
              >
                <RefreshCwIcon className={cn("size-3.5", isLoading && "animate-spin")} />
                <span>{t("common.refresh")}</span>
              </Button>
            ) : null
          }
        />

        <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-6xl mx-auto w-full overflow-y-auto">
          {!isAdmin ? (
            <div className="rounded-2xl border bg-card p-10 text-center space-y-3">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <ShieldAlertIcon className="size-6" />
              </div>
              <h2 className="text-lg font-bold">
                {tr("Không có quyền truy cập", "Access Denied")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "Chỉ tài khoản Quản trị (SUPERADMIN / CNBM) mới được phép quản lý tác vụ định kỳ.",
                  "Only administrators (SUPERADMIN / CNBM) can manage scheduled jobs."
                )}
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border bg-card p-4 md:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 shrink-0">
                    <TimerIcon className="size-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-bold tracking-tight">
                        {tr("Lịch tác vụ tự động", "Automated Job Schedule")} ({activeCount}/{jobs.length} {tr("đang bật", "active")})
                      </h2>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                          enabled
                            ? "bg-emerald-500/10 text-emerald-600"
                            : "bg-amber-500/10 text-amber-600"
                        )}
                      >
                        {enabled ? "CRON_ENABLED=true" : "CRON_ENABLED=false"}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {timezone}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {tr(
                        "Theo dõi lịch chạy, tạm dừng hoặc kích hoạt chạy thủ công để kiểm tra gửi thông báo & email.",
                        "Monitor schedules, pause/resume jobs, or trigger manual runs for notifications and email delivery."
                      )}
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={forceRun}
                    onChange={(e) => setForceRun(e.target.checked)}
                    className="size-3.5 accent-purple-600 rounded"
                  />
                  <span>
                    {tr("Bỏ qua chống trùng 24h khi chạy tay", "Bypass 24h dedup on manual run")}
                  </span>
                </label>
              </div>

              {errorMessage && (
                <div className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-xs text-destructive flex items-center gap-2">
                  <AlertCircleIcon className="size-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {isLoading ? (
                <div className="rounded-2xl border bg-card flex h-48 items-center justify-center">
                  <Loader2Icon className="size-6 animate-spin text-purple-600" />
                </div>
              ) : jobs.length === 0 ? (
                <div className="rounded-2xl border bg-card p-12 text-center text-xs text-muted-foreground">
                  {tr("Chưa có cron job nào được đăng ký.", "No scheduled jobs registered.")}
                </div>
              ) : (
                <div className="grid gap-4">
                  {jobs.map((job) => {
                    const statusBadge = STATUS_BADGE_MAP[job.lastStatus];
                    const isRunningNow = runningJob === job.name || job.running;
                    const isTogglingNow = togglingJob === job.name;

                    return (
                      <div
                        key={job.name}
                        className="rounded-2xl border bg-card p-5 shadow-xs space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-bold">{job.label}</h3>
                              <code className="rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                                {job.name}
                              </code>
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                  job.active
                                    ? "bg-emerald-500/10 text-emerald-600"
                                    : "bg-amber-500/10 text-amber-600"
                                )}
                              >
                                {job.active ? tr("Đang bật", "Active") : tr("Đã tạm dừng", "Paused")}
                              </span>
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                  statusBadge.className
                                )}
                              >
                                {statusLabels[job.lastStatus] || statusBadge.label}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">{job.description}</p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleToggle(job.name)}
                              disabled={isTogglingNow || isRunningNow}
                              className="gap-1.5 text-xs"
                            >
                              {isTogglingNow ? (
                                <Loader2Icon className="size-3.5 animate-spin" />
                              ) : job.active ? (
                                <PauseIcon className="size-3.5" />
                              ) : (
                                <PlayIcon className="size-3.5" />
                              )}
                              <span>
                                {job.active ? tr("Tạm dừng", "Pause") : tr("Kích hoạt", "Resume")}
                              </span>
                            </Button>

                            <Button
                              size="sm"
                              onClick={() => void handleRunNow(job.name)}
                              disabled={isRunningNow || isTogglingNow}
                              className="gap-1.5 text-xs bg-purple-600 hover:bg-purple-700 text-white"
                            >
                              {isRunningNow ? (
                                <Loader2Icon className="size-3.5 animate-spin" />
                              ) : (
                                <PlayIcon className="size-3.5" />
                              )}
                              <span>{tr("Chạy ngay", "Run Now")}</span>
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs rounded-xl bg-muted/40 p-3">
                          <div>
                            <div className="text-[11px] text-muted-foreground">
                              {tr("Lịch chạy", "Schedule")}
                            </div>
                            <div className="font-medium mt-0.5 flex items-center gap-1.5">
                              <ClockIcon className="size-3.5 text-muted-foreground shrink-0" />
                              <span>{job.scheduleLabel}</span>
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-muted-foreground">
                              {tr("Lần chạy tiếp theo", "Next run")}
                            </div>
                            <div className="font-medium mt-0.5">
                              {job.nextRunAt
                                ? new Date(job.nextRunAt).toLocaleString(dateLocale)
                                : "—"}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-muted-foreground">
                              {tr("Lần chạy gần nhất", "Last run")}
                            </div>
                            <div className="font-medium mt-0.5">
                              {job.lastRunAt
                                ? new Date(job.lastRunAt).toLocaleString(dateLocale)
                                : "—"}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-muted-foreground">
                              {tr("Thống kê phiên", "Run stats")}
                            </div>
                            <div className="font-medium mt-0.5">
                              {job.runCount} {tr("lần", "runs")}
                              {job.lastDurationMs !== null ? ` • ${job.lastDurationMs} ms` : ""}
                            </div>
                          </div>
                        </div>

                        {job.lastError && (
                          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-600 flex items-start gap-2">
                            <AlertCircleIcon className="size-4 shrink-0 mt-0.5" />
                            <span>{job.lastError}</span>
                          </div>
                        )}

                        {job.lastResult && Object.keys(job.lastResult).length > 0 && (
                          <div className="flex items-center gap-2 flex-wrap pt-1">
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                              <CheckCircle2Icon className="size-3.5" />
                              {tr("Kết quả gần nhất:", "Last result:")}
                            </span>
                            {Object.entries(job.lastResult).map(([key, value]) => (
                              <span
                                key={key}
                                className="rounded-md border bg-background px-2 py-0.5 text-[11px]"
                              >
                                <span className="text-muted-foreground">{key}: </span>
                                <span className="font-semibold">{formatResultValue(value)}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
    </>
  );
}
