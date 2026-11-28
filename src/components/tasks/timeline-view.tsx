"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { PriorityBadge } from "./priority-badge";
import { Button } from "@/components/ui/button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  ClockIcon,
  CheckCircle2Icon,
  Loader2Icon,
  AlertCircleIcon,
  FilterIcon,
  PlusIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/i18n-context";
import {
  addDays,
  subDays,
  startOfWeek,
  eachDayOfInterval,
  format,
  isSameDay,
  isToday,
  differenceInDays,
} from "date-fns";

interface TimelineViewProps {
  onSelectTask: (activity: Activity) => void;
  searchQuery?: string;
}

export function TimelineView({ onSelectTask, searchQuery }: TimelineViewProps) {
  const { t, locale } = useI18n();
  const { currentWorkspace, isLoading: isWsLoading } = useWorkspace();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [baseDate, setBaseDate] = useState<Date>(new Date());
  const [viewDaysCount, setViewDaysCount] = useState<number>(14); // 14 days window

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
    } catch (error) {
      console.error("Lỗi khi tải danh sách công việc timeline:", error);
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

  // Generate date columns
  const startDate = useMemo(() => {
    return startOfWeek(baseDate, { weekStartsOn: 1 }); // Monday
  }, [baseDate]);

  const timelineDays = useMemo(() => {
    const days: Date[] = [];
    for (let i = 0; i < viewDaysCount; i++) {
      days.push(addDays(startDate, i));
    }
    return days;
  }, [startDate, viewDaysCount]);

  const endDate = useMemo(() => {
    return addDays(startDate, viewDaysCount - 1);
  }, [startDate, viewDaysCount]);

  // Filter tasks
  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      if (!searchQuery?.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        act.name.toLowerCase().includes(q) ||
        (act.description && act.description.toLowerCase().includes(q))
      );
    });
  }, [activities, searchQuery]);

  // Tasks with dates vs unscheduled
  const { scheduledTasks, unscheduledTasks } = useMemo(() => {
    const scheduled: Activity[] = [];
    const unscheduled: Activity[] = [];

    filteredActivities.forEach((act) => {
      if (act.endTime || act.startTime) {
        scheduled.push(act);
      } else {
        unscheduled.push(act);
      }
    });

    return { scheduledTasks: scheduled, unscheduledTasks: unscheduled };
  }, [filteredActivities]);

  const handlePrevRange = () => {
    setBaseDate((prev) => subDays(prev, 7));
  };

  const handleNextRange = () => {
    setBaseDate((prev) => addDays(prev, 7));
  };

  const handleToday = () => {
    setBaseDate(new Date());
  };

  // Calculate task bar positioning in timeline grid
  const getTaskBarStyle = (task: Activity) => {
    const taskStart = task.startTime ? new Date(task.startTime) : (task.endTime ? new Date(task.endTime) : new Date());
    const taskEnd = task.endTime ? new Date(task.endTime) : taskStart;

    // Days relative to start date
    const startDiff = differenceInDays(taskStart, startDate);
    const duration = Math.max(1, differenceInDays(taskEnd, taskStart) + 1);

    // If completely outside view window
    if (startDiff + duration < 0 || startDiff >= viewDaysCount) {
      return null;
    }

    const clampedStart = Math.max(0, startDiff);
    const clampedEnd = Math.min(viewDaysCount, startDiff + duration);
    const clampedSpan = Math.max(1, clampedEnd - clampedStart);

    return {
      gridColumnStart: clampedStart + 1,
      gridColumnEnd: `span ${clampedSpan}`,
    };
  };

  if (isWsLoading || isLoading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-2">
        <Loader2Icon className="size-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">{t("tasks.loadingTimeline")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col h-full bg-background rounded-xl border shadow-xs overflow-hidden">
      {/* Timeline Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 bg-muted/20">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleToday}
            className="h-8 text-xs font-semibold"
          >
            {t("tasks.todayBtn")}
          </Button>
          <div className="flex items-center rounded-md border bg-background p-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={handlePrevRange}
              className="size-7"
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNextRange}
              className="size-7"
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
          <span className="text-sm font-semibold text-foreground ml-1">
            {format(startDate, "dd/MM/yyyy")} - {format(endDate, "dd/MM/yyyy")}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Zoom duration switcher */}
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewDaysCount(7)}
              className={cn(
                "px-2.5 py-1 rounded font-medium transition-all cursor-pointer",
                viewDaysCount === 7
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t("tasks.oneWeek")}
            </button>
            <button
              type="button"
              onClick={() => setViewDaysCount(14)}
              className={cn(
                "px-2.5 py-1 rounded font-medium transition-all cursor-pointer",
                viewDaysCount === 14
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t("tasks.twoWeeks")}
            </button>
            <button
              type="button"
              onClick={() => setViewDaysCount(30)}
              className={cn(
                "px-2.5 py-1 rounded font-medium transition-all cursor-pointer",
                viewDaysCount === 30
                  ? "bg-background text-foreground shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t("tasks.oneMonth")}
            </button>
          </div>

          <span className="text-xs text-muted-foreground hidden md:inline-block">
            {t("tasks.scheduledCount", { count: scheduledTasks.length })} • {t("tasks.unscheduledCount", { count: unscheduledTasks.length })}
          </span>
        </div>
      </div>

      {/* Timeline Grid Body */}
      <div className="flex-1 overflow-auto">
        <div className="min-w-[800px] flex flex-col">
          {/* Header Row: Days */}
          <div
            className="grid border-b sticky top-0 bg-background z-10 shadow-2xs"
            style={{
              gridTemplateColumns: `240px repeat(${viewDaysCount}, minmax(44px, 1fr))`,
            }}
          >
            <div className="p-3 text-xs font-semibold text-muted-foreground border-r flex items-center bg-muted/30">
              {t("tasks.tasks")} ({filteredActivities.length})
            </div>
            {timelineDays.map((day, idx) => {
              const isCurrent = isToday(day);
              const isWeekend = day.getDay() === 0 || day.getDay() === 6;
              return (
                <div
                  key={idx}
                  className={cn(
                    "flex flex-col items-center justify-center p-2 text-center border-r text-xs transition-colors",
                    isWeekend ? "bg-muted/15" : "bg-background",
                    isCurrent && "bg-purple-50 dark:bg-purple-950/20 font-bold"
                  )}
                >
                  <span
                    className={cn(
                      "text-[10px] uppercase font-medium",
                      isCurrent ? "text-purple-600 dark:text-purple-400" : "text-muted-foreground"
                    )}
                  >
                    {day.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
                      weekday: "short",
                    })}
                  </span>
                  <span
                    className={cn(
                      "size-6 flex items-center justify-center rounded-full text-xs mt-0.5",
                      isCurrent
                        ? "bg-purple-600 text-white font-bold"
                        : "text-foreground font-semibold"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Task Rows */}
          {scheduledTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
              <CalendarIcon className="size-10 stroke-[1.5] text-muted-foreground/60 mb-2" />
              <p className="text-sm font-semibold">{t("tasks.noTimelineTasks")}</p>
              <p className="text-xs text-muted-foreground/80 mt-1 max-w-sm">
                {t("tasks.noTimelineTasksDesc")}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {scheduledTasks.map((task) => {
                const barStyle = getTaskBarStyle(task);
                const isCompleted = task.status === "completed";
                const stageColor = task.stage?.color || "#8B5CF6";

                return (
                  <div
                    key={task.id}
                    className="grid group hover:bg-muted/20 transition-colors"
                    style={{
                      gridTemplateColumns: `240px repeat(${viewDaysCount}, minmax(44px, 1fr))`,
                    }}
                  >
                    {/* Left Sticky Column: Task info */}
                    <div
                      onClick={() => onSelectTask(task)}
                      className="p-3 border-r flex items-center justify-between gap-2 cursor-pointer hover:bg-muted/40 transition-colors overflow-hidden"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: stageColor }}
                        />
                        <span
                          className={cn(
                            "text-xs font-medium truncate text-foreground",
                            isCompleted && "line-through text-muted-foreground"
                          )}
                          title={task.name}
                        >
                          {task.name}
                        </span>
                      </div>
                      {task.priority && <PriorityBadge priority={task.priority} />}
                    </div>

                    {/* Timeline Bar Track */}
                    <div
                      className="relative col-span-full grid items-center py-2 px-1"
                      style={{
                        gridColumn: `2 / span ${viewDaysCount}`,
                        gridTemplateColumns: `repeat(${viewDaysCount}, minmax(44px, 1fr))`,
                      }}
                    >
                      {/* Vertical Grid column guides */}
                      <div
                        className="absolute inset-0 grid pointer-events-none"
                        style={{
                          gridTemplateColumns: `repeat(${viewDaysCount}, minmax(44px, 1fr))`,
                        }}
                      >
                        {timelineDays.map((d, i) => (
                          <div
                            key={i}
                            className={cn(
                              "border-r border-dashed border-border/40 h-full",
                              isToday(d) && "bg-purple-500/5 border-purple-500/30"
                            )}
                          />
                        ))}
                      </div>

                      {/* The Horizontal Gantt Bar */}
                      {barStyle && (
                        <div
                          onClick={() => onSelectTask(task)}
                          style={barStyle}
                          className={cn(
                            "relative z-10 h-7 rounded-md px-2.5 flex items-center justify-between gap-1.5 cursor-pointer shadow-xs transition-all hover:scale-[1.01] hover:shadow-md text-white select-none text-xs font-medium",
                            isCompleted ? "opacity-75" : "opacity-95"
                          )}
                        >
                          <div
                            className="absolute inset-0 rounded-md -z-10"
                            style={{
                              backgroundColor: stageColor,
                              filter: isCompleted ? "grayscale(40%)" : "none",
                            }}
                          />
                          <span className="truncate drop-shadow-xs font-semibold">
                            {task.name}
                          </span>
                          <span className="text-[10px] shrink-0 opacity-85 font-mono">
                            {task.endTime ? format(new Date(task.endTime), "dd/MM") : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Unscheduled Tasks Section */}
          {unscheduledTasks.length > 0 && (
            <div className="mt-6 border-t p-4 bg-muted/10">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircleIcon className="size-4 text-amber-500" />
                <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  {t("tasks.unscheduled")} ({unscheduledTasks.length})
                </h4>
                <span className="text-[11px] text-muted-foreground">
                  {t("tasks.unscheduledHint")}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {unscheduledTasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task)}
                    className="p-2.5 rounded-lg border bg-card hover:bg-accent/40 cursor-pointer transition-all flex items-center justify-between gap-2 shadow-2xs hover:shadow-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: task.stage?.color || "#94A3B8" }}
                      />
                      <span className="text-xs font-medium truncate text-foreground">
                        {task.name}
                      </span>
                    </div>
                    {task.priority && <PriorityBadge priority={task.priority} />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
