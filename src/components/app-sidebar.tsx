"use client";

import * as React from "react";
import { NavMain } from "@/components/nav-main";
import { NavProjects } from "@/components/nav-projects";
import { NavUser } from "@/components/nav-user";
import { TeamSwitcher } from "@/components/team-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/auth-context";
import { useWorkspace } from "@/contexts/workspace-context";
import { useI18n } from "@/contexts/i18n-context";
import { usePermissions } from "@/hooks/use-permissions";
import {
  HomeIcon,
  InboxIcon,
  CheckSquareIcon,
  FileTextIcon,
  BarChart3Icon,
  LayoutDashboardIcon,
  FolderOpenIcon,
  CalendarCheck2Icon,
} from "lucide-react";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth();
  const { currentWorkspace } = useWorkspace();
  const { t } = useI18n();
  const { isAdmin, isSuperAdmin } = usePermissions();

  const currentUser = user
    ? {
        name: user.name || user.email.split("@")[0],
        email: user.email,
        avatar: user.avatar || "",
      }
    : {
        name: "User",
        email: "",
        avatar: "",
      };

  const adminItems = [
    ...(isAdmin
      ? [
          {
            title: t("nav.users"),
            url: "/dashboard/users",
          },
          {
            title: t("nav.semesters"),
            url: "/dashboard/semesters",
          },
          {
            title: t("nav.cronJobs"),
            url: "/dashboard/cron-jobs",
          },
        ]
      : []),
    ...(isSuperAdmin
      ? [
          {
            title: t("nav.tenants"),
            url: "/dashboard/tenants",
          },
        ]
      : []),
    {
      title: t("nav.members"),
      url: "/dashboard/members",
    },
    {
      title: t("nav.stages"),
      url: "/dashboard/stages",
    },
    {
      title: t("nav.settings"),
      url: "/dashboard/settings",
    },
  ];

  const navMain = [
    {
      title: t("nav.home"),
      url: "/dashboard",
      icon: <HomeIcon className="size-4" />,
    },
    {
      title: t("nav.inbox"),
      url: "/dashboard/inbox",
      icon: <InboxIcon className="size-4" />,
    },
    {
      title: t("nav.myTasks"),
      url: "/dashboard/my-tasks",
      icon: <CheckSquareIcon className="size-4" />,
    },
    {
      title: t("nav.docs"),
      url: "/dashboard/docs",
      icon: <FileTextIcon className="size-4" />,
    },
    {
      title: t("nav.examSchedules"),
      url: "/dashboard/exam-schedules",
      icon: <CalendarCheck2Icon className="size-4" />,
    },
    {
      title: t("nav.reports"),
      url: "/dashboard/reports",
      icon: <BarChart3Icon className="size-4" />,
    },
    {
      title: t("nav.views"),
      url: "/dashboard",
      icon: <LayoutDashboardIcon className="size-4" />,
      isActive: true,
      items: [
        {
          title: t("nav.board"),
          url: "/dashboard?view=board",
        },
        {
          title: t("nav.list"),
          url: "/dashboard?view=list",
        },
        {
          title: t("nav.calendar"),
          url: "/dashboard?view=calendar",
        },
        {
          title: t("nav.timeline"),
          url: "/dashboard?view=timeline",
        },
      ],
    },
    {
      title: t("nav.admin"),
      url: "#",
      icon: <FolderOpenIcon className="size-4" />,
      isActive: false,
      items: adminItems,
    },
  ];

  const stageProjects =
    currentWorkspace?.stages?.map((stage) => ({
      name: stage.title,
      url: `/dashboard?view=board&stageId=${stage.id}`,
      icon: (
        <span
          className="size-2 rounded-full inline-block mr-1"
          style={{ backgroundColor: stage.color || "#3B82F6" }}
        />
      ),
    })) || [];

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} />
        {stageProjects.length > 0 && <NavProjects projects={stageProjects} />}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={currentUser} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
