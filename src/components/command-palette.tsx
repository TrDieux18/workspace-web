"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/contexts/i18n-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { Activity } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import {
  SearchIcon,
  KanbanIcon,
  ListTodoIcon,
  CalendarDaysIcon,
  PlusIcon,
  FolderKanbanIcon,
  ArrowRightIcon,
} from "lucide-react";

interface CommandPaletteProps {
  onOpenCreateTask: () => void;
  onOpenCreateWorkspace: () => void;
  onSelectTask: (activity: Activity) => void;
  onChangeView: (view: "board" | "list" | "calendar" | "timeline") => void;
}

export function CommandPalette({
  onOpenCreateTask,
  onOpenCreateWorkspace,
  onSelectTask,
  onChangeView,
}: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { currentWorkspace, workspaces, setCurrentWorkspace } = useWorkspace();
  const { t, tr } = useI18n();
  const [activities, setActivities] = useState<Activity[]>([]);

  // Lắng nghe phím tắt Cmd+K hoặc Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Tải danh sách activities của workspace hiện tại khi mở
  useEffect(() => {
    if (open && currentWorkspace?.id) {
      apiClient
        .get<Activity[]>("/activities", { workspaceId: currentWorkspace.id })
        .then((data) => setActivities(data || []))
        .catch(() => {});
    }
  }, [open, currentWorkspace?.id]);

  const filteredTasks = activities.filter((item) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q)
    );
  });

  const filteredWorkspaces = workspaces.filter((w) => {
    if (!query) return true;
    return w.name.toLowerCase().includes(query.toLowerCase());
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="p-0 sm:max-w-xl gap-0 overflow-hidden bg-popover rounded-2xl border shadow-2xl">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b">
          <SearchIcon className="size-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            placeholder={tr(
              "Tìm kiếm công việc, workspace hoặc gõ lệnh... (Esc để thoát)",
              "Search tasks, workspaces, or commands... (Esc to close)"
            )}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="border-0 shadow-none focus-visible:ring-0 p-0 text-sm h-auto bg-transparent placeholder:text-muted-foreground/60"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-4">
          {/* Quick Actions */}
          <div className="space-y-1">
            <span className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              {tr("Thao tác nhanh", "Quick Actions")}
            </span>
            <div className="grid grid-cols-2 gap-1 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenCreateTask();
                }}
                className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors text-left cursor-pointer"
              >
                <span className="flex size-6 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <PlusIcon className="size-3.5" />
                </span>
                <span>{t("tasks.createTask")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenCreateWorkspace();
                }}
                className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors text-left cursor-pointer"
              >
                <span className="flex size-6 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
                  <FolderKanbanIcon className="size-3.5" />
                </span>
                <span>{t("nav.newWorkspace")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChangeView("board");
                }}
                className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors text-left cursor-pointer"
              >
                <KanbanIcon className="size-4 text-muted-foreground" />
                <span>{t("nav.board")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChangeView("list");
                }}
                className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors text-left cursor-pointer"
              >
                <ListTodoIcon className="size-4 text-muted-foreground" />
                <span>{t("nav.list")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChangeView("calendar");
                }}
                className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors text-left cursor-pointer"
              >
                <CalendarDaysIcon className="size-4 text-muted-foreground" />
                <span>{t("nav.calendar")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onChangeView("timeline");
                }}
                className="flex items-center gap-2 rounded-xl p-2 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors text-left cursor-pointer"
              >
                <CalendarDaysIcon className="size-4 text-muted-foreground" />
                <span>{t("nav.timeline")}</span>
              </button>
            </div>
          </div>

          {/* Tasks Results */}
          {filteredTasks.length > 0 && (
            <div className="space-y-1 border-t pt-2">
              <span className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t("tasks.tasks")} ({filteredTasks.length})
              </span>
              <div className="space-y-0.5 pt-1">
                {filteredTasks.slice(0, 6).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSelectTask(task);
                    }}
                    className="flex w-full items-center justify-between rounded-xl p-2 text-left text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: task.stage?.color || "#3B82F6" }}
                      />
                      <span className="truncate group-hover:text-primary">
                        {task.name}
                      </span>
                    </div>
                    <ArrowRightIcon className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Workspaces Switcher */}
          {workspaces.length > 0 && (
            <div className="space-y-1 border-t pt-2">
              <span className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                {t("nav.switchWorkspace")} ({workspaces.length})
              </span>
              <div className="space-y-0.5 pt-1">
                {filteredWorkspaces.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      setCurrentWorkspace(ws);
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl p-2 text-left text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <FolderKanbanIcon className="size-3.5 text-muted-foreground" />
                      <span>{ws.name}</span>
                    </div>
                    {ws.id === currentWorkspace?.id && (
                      <span className="text-[10px] text-primary font-semibold">
                        {tr("Đang chọn", "Current")}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
