"use client";

import * as React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ChevronsUpDownIcon, FolderKanbanIcon, PlusIcon, CheckIcon } from "lucide-react";
import { useI18n } from "@/contexts/i18n-context";
import { useWorkspace, Workspace } from "@/contexts/workspace-context";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";

export function TeamSwitcher() {
  const { isMobile } = useSidebar();
  const { workspaces, currentWorkspace, setCurrentWorkspace, isLoading } = useWorkspace();
  const { tr, t } = useI18n();
  const [createDialogOpen, setCreateDialogOpen] = React.useState(false);

  // Helper tạo icon chữ cái đại diện cho workspace
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                />
              }
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 font-bold text-white shadow-xs">
                {currentWorkspace ? (
                  getInitials(currentWorkspace.name)
                ) : (
                  <FolderKanbanIcon className="size-4" />
                )}
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {currentWorkspace?.name ||
                    (isLoading ? t("common.loading") : tr("Chưa chọn Workspace", "No workspace selected"))}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {currentWorkspace?._count?.activities !== undefined
                    ? `${currentWorkspace._count.activities} ${t("tasks.tasks").toLowerCase()}`
                    : "PTIT Workspace"}
                </span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-64"
              align="start"
              side={isMobile ? "bottom" : "right"}
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">
                  {t("nav.workspace")} ({workspaces.length})
                </DropdownMenuLabel>
                {workspaces.map((ws: Workspace) => {
                  const isSelected = ws.id === currentWorkspace?.id;
                  return (
                    <DropdownMenuItem
                      key={ws.id}
                      onClick={() => setCurrentWorkspace(ws)}
                      className="flex items-center gap-2.5 p-2 cursor-pointer"
                    >
                      <div className="flex size-7 items-center justify-center rounded-md bg-muted text-xs font-bold text-foreground border">
                        {getInitials(ws.name)}
                      </div>
                      <div className="flex flex-1 flex-col overflow-hidden">
                        <span className="truncate text-sm font-medium">{ws.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {ws.visibility === "public"
                            ? tr("Công khai", "Public")
                            : tr("Riêng tư", "Private")}
                        </span>
                      </div>
                      {isSelected && <CheckIcon className="size-4 text-primary" />}
                    </DropdownMenuItem>
                  );
                })}

                {workspaces.length === 0 && !isLoading && (
                  <div className="p-3 text-center text-xs text-muted-foreground">
                    {tr(
                      "Chưa có workspace nào. Hãy tạo một workspace mới!",
                      "No workspaces yet. Create a new one!"
                    )}
                  </div>
                )}
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuGroup>
                <DropdownMenuItem
                  onClick={() => setCreateDialogOpen(true)}
                  className="flex items-center gap-2 p-2 cursor-pointer font-medium text-primary"
                >
                  <div className="flex size-6 items-center justify-center rounded-md border border-dashed border-primary/40 bg-primary/10">
                    <PlusIcon className="size-3.5" />
                  </div>
                  <span>{t("nav.newWorkspace")}</span>
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>

      <CreateWorkspaceDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </>
  );
}
