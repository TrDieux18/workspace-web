"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarIcon,
  Loader2Icon,
  RefreshCwIcon,
  CheckCircle2Icon,
  FlagIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/i18n-context";

interface CalendarViewProps {
  onSelectTask: (activity: Activity) => void;
  searchQuery?: string;
}

export function CalendarView({ onSelectTask, searchQuery }: CalendarViewProps) {
  const { t, locale } = useI18n();
  const { currentWorkspace, isLoading: isWsLoading } = useWorkspace();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());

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
      console.error("Lỗi khi tải danh sách công việc:", error);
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

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  // Tính các ngày trong tháng
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0: CN, 1: T2...
  // Chuẩn hóa T2 là ngày 0 trong tuần
  const startOffset = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Tạo mảng 35 hoặc 42 ô
  const calendarDays: { day: number; isCurrentMonth: boolean; date: Date }[] = [];

  // Ngày tháng trước
  const prevMonthDays = new Date(year, month, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    calendarDays.push({
      day: d,
      isCurrentMonth: false,
      date: new Date(year, month - 1, d),
    });
  }

  // Ngày tháng này
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push({
      day: d,
      isCurrentMonth: true,
      date: new Date(year, month, d),
    });
  }

  // Ngày tháng sau để đủ bội số của 7
  const remaining = (7 - (calendarDays.length % 7)) % 7;
  for (let d = 1; d <= remaining; d++) {
    calendarDays.push({
      day: d,
      isCurrentMonth: false,
      date: new Date(year, month + 1, d),
    });
  }

  // Lọc task theo search
  const filteredActivities = activities.filter((a) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        a.name.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Gom task theo ngày (YYYY-MM-DD)
  const tasksByDateStr = filteredActivities.reduce<Record<string, Activity[]>>(
    (acc, task) => {
      if (!task.endTime) return acc;
      const d = new Date(task.endTime);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!acc[key]) acc[key] = [];
      acc[key].push(task);
      return acc;
    },
    {}
  );

  const todayStr = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  })();

  const weekDayNames =
    locale === "vi"
      ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const monthHeading =
    locale === "vi"
      ? `Tháng ${month + 1}, ${year}`
      : `${currentDate.toLocaleString("en-US", { month: "long" })} ${year}`;

  if (isWsLoading || (isLoading && activities.length === 0)) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2Icon className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-4 h-full">
      {/* Month Navigator Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-foreground">
            {monthHeading}
          </h2>
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handlePrevMonth}
              className="size-7"
            >
              <ChevronLeftIcon className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToday}
              className="h-7 px-2.5 text-xs font-semibold"
            >
              {t("tasks.todayBtn")}
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={handleNextMonth}
              className="size-7"
            >
              <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>

        <div className="text-xs text-muted-foreground font-medium">
          {t("tasks.hasDueDateCount", { count: filteredActivities.filter((a) => a.endTime).length })}
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 rounded-2xl border bg-card/60 shadow-xs overflow-hidden flex flex-col">
        {/* Week Day Header */}
        <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-semibold text-muted-foreground py-2">
          {weekDayNames.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 flex-1 auto-rows-fr divide-x divide-y divide-border/40">
          {calendarDays.map((calDay, idx) => {
            const dateStr = `${calDay.date.getFullYear()}-${String(calDay.date.getMonth() + 1).padStart(2, "0")}-${String(calDay.date.getDate()).padStart(2, "0")}`;
            const isToday = dateStr === todayStr;
            const dayTasks = tasksByDateStr[dateStr] || [];

            return (
              <div
                key={idx}
                className={cn(
                  "p-2 flex flex-col min-h-[90px] transition-colors overflow-hidden group hover:bg-muted/20",
                  !calDay.isCurrentMonth && "bg-muted/10 opacity-50",
                  isToday && "bg-primary/5 font-semibold"
                )}
              >
                {/* Day number */}
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full text-xs font-medium",
                      isToday
                        ? "bg-primary text-primary-foreground font-bold shadow-xs"
                        : "text-muted-foreground"
                    )}
                  >
                    {calDay.day}
                  </span>
                  {dayTasks.length > 0 && (
                    <span className="text-[10px] text-muted-foreground font-semibold">
                      {dayTasks.length}
                    </span>
                  )}
                </div>

                {/* Day Tasks Pills */}
                <div className="flex flex-col gap-1 overflow-y-auto flex-1">
                  {dayTasks.slice(0, 3).map((task) => {
                    const isCompleted = task.status === "completed";
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onSelectTask(task)}
                        title={task.name}
                        className={cn(
                          "flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium border shadow-2xs transition-all hover:scale-[1.02] cursor-pointer truncate",
                          isCompleted
                            ? "bg-muted/80 text-muted-foreground line-through border-transparent"
                            : "bg-card text-foreground border-border hover:border-primary/50"
                        )}
                      >
                        <span
                          className="size-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              task.stage?.color ||
                              (task.priority === "urgent"
                                ? "#EF4444"
                                : task.priority === "high"
                                ? "#F59E0B"
                                : "#3B82F6"),
                          }}
                        />
                        <span className="truncate flex-1">{task.name}</span>
                      </button>
                    );
                  })}
                  {dayTasks.length > 3 && (
                    <span className="text-[10px] text-muted-foreground font-medium pl-1">
                      +{dayTasks.length - 3} {t("common.more")}...
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
