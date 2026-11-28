"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { DashboardHeader } from "@/components/dashboard-header";
import { useI18n } from "@/contexts/i18n-context";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { KanbanBoard } from "@/components/tasks/kanban-board";
import { TaskListView } from "@/components/tasks/task-list-view";
import { CalendarView } from "@/components/tasks/calendar-view";
import { TimelineView } from "@/components/tasks/timeline-view";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { CreateWorkspaceDialog } from "@/components/create-workspace-dialog";
import { TaskDetailSheet } from "@/components/tasks/task-detail-sheet";
import { CommandPalette } from "@/components/command-palette";
import { Activity } from "@/types/activity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  KanbanIcon,
  ListTodoIcon,
  CalendarDaysIcon,
  ClockIcon,
  SearchIcon,
  PlusIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

function DashboardContent() {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const { t } = useI18n();
  const searchParams = useSearchParams();

  const initialViewParam = searchParams.get("view");
  const initialView: "board" | "list" | "calendar" | "timeline" =
    initialViewParam === "list"
      ? "list"
      : initialViewParam === "calendar"
      ? "calendar"
      : initialViewParam === "timeline"
      ? "timeline"
      : "board";

  const [activeView, setActiveView] = useState<"board" | "list" | "calendar" | "timeline">(
    initialView
  );
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Sheets
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const activeWorkspaceId = currentWorkspace?.id;
  useEffect(() => {
    if (!activeWorkspaceId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onActivityChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ workspaceId?: string }>).detail;
      if (detail?.workspaceId && detail.workspaceId !== activeWorkspaceId) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setRefreshTrigger((prev) => prev + 1);
      }, 400);
    };
    window.addEventListener("ptit:activity-changed", onActivityChanged);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("ptit:activity-changed", onActivityChanged);
    };
  }, [activeWorkspaceId]);

  const handleSelectTask = (activity: Activity) => {
    setSelectedTaskId(activity.id);
    setTaskDetailOpen(true);
  };

  const handleTaskCreated = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  const currentViewLabel =
    activeView === "board"
      ? t("nav.board")
      : activeView === "list"
      ? t("nav.list")
      : activeView === "calendar"
      ? t("nav.calendar")
      : t("nav.timeline");

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Top Header */}
        <DashboardHeader
          breadcrumbs={[{ label: currentViewLabel }]}
          action={
            <Button
              size="sm"
              onClick={() => setCreateDialogOpen(true)}
              className="h-8 gap-1.5 px-3 text-xs shadow-xs bg-purple-600 hover:bg-purple-700 text-white shrink-0"
            >
              <PlusIcon className="size-3.5" />
              <span className="hidden sm:inline">{t("tasks.addTask")}</span>
            </Button>
          }
        >
          {/* Search Input */}
          <div className="relative hidden sm:block w-36 md:w-48 lg:w-56">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              placeholder={t("dashboard.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 pr-10 text-xs bg-muted/40"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 hidden md:inline-flex items-center rounded border bg-muted px-1.5 py-0.5 text-[9px] font-mono text-muted-foreground">
              ⌘K
            </kbd>
          </div>

          {/* View Switcher Tabs (4 views) */}
          <div className="flex items-center rounded-lg border bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setActiveView("board")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-all cursor-pointer",
                activeView === "board"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <KanbanIcon className="size-3.5" />
              <span className="hidden md:inline">{t("nav.board")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("list")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-all cursor-pointer",
                activeView === "list"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ListTodoIcon className="size-3.5" />
              <span className="hidden md:inline">{t("nav.list")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("calendar")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-all cursor-pointer",
                activeView === "calendar"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <CalendarDaysIcon className="size-3.5" />
              <span className="hidden md:inline">{t("nav.calendar")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("timeline")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition-all cursor-pointer",
                activeView === "timeline"
                  ? "bg-card text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ClockIcon className="size-3.5" />
              <span className="hidden md:inline">{t("nav.timeline")}</span>
            </button>
          </div>
        </DashboardHeader>

        {/* Main Body */}
        <div className="flex flex-1 min-w-0 flex-col p-3 sm:p-4 md:p-6 overflow-hidden">
          {activeView === "board" ? (
            <KanbanBoard
              key={`board-${refreshTrigger}`}
              onSelectTask={handleSelectTask}
              onOpenCreateDialog={() => setCreateDialogOpen(true)}
              searchQuery={searchQuery}
            />
          ) : activeView === "list" ? (
            <TaskListView
              key={`list-${refreshTrigger}`}
              onSelectTask={handleSelectTask}
              onOpenCreateDialog={() => setCreateDialogOpen(true)}
              searchQuery={searchQuery}
            />
          ) : activeView === "calendar" ? (
            <CalendarView
              key={`cal-${refreshTrigger}`}
              onSelectTask={handleSelectTask}
              searchQuery={searchQuery}
            />
          ) : (
            <TimelineView
              key={`timeline-${refreshTrigger}`}
              onSelectTask={handleSelectTask}
              searchQuery={searchQuery}
            />
          )}
        </div>

        {/* Task Detail Slide-over Sheet */}
        <TaskDetailSheet
          activityId={selectedTaskId}
          open={taskDetailOpen}
          onOpenChange={setTaskDetailOpen}
          onTaskUpdated={() => setRefreshTrigger((prev) => prev + 1)}
        />

        {/* Create Task Dialog */}
        <CreateTaskDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          onTaskCreated={handleTaskCreated}
        />

        {/* Create Workspace Dialog */}
        <CreateWorkspaceDialog
          open={createWorkspaceOpen}
          onOpenChange={setCreateWorkspaceOpen}
        />

        {/* Global Command Palette (Cmd + K) */}
        <CommandPalette
          onOpenCreateTask={() => setCreateDialogOpen(true)}
          onOpenCreateWorkspace={() => setCreateWorkspaceOpen(true)}
          onSelectTask={handleSelectTask}
          onChangeView={(v) => setActiveView(v)}
        />
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm">
          Đang tải giao diện ClickUp...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
