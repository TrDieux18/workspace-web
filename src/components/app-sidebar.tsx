"use client";

import * as React from "react";
import { NavMain, type NavSectionGroup } from "@/components/nav-main";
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
import { useI18n } from "@/contexts/i18n-context";
import { useOptionalRealtime } from "@/contexts/realtime-context";
import { usePermissions } from "@/hooks/use-permissions";
import {
  BarChart3Icon,
  Building2Icon,
  CalendarCheck2Icon,
  CalendarRangeIcon,
  CheckSquareIcon,
  FileTextIcon,
  HomeIcon,
  InboxIcon,
  MessageSquareIcon,
  SettingsIcon,
  SlidersIcon,
  TimerIcon,
  UserCogIcon,
  UsersIcon,
} from "lucide-react";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth();
  const { t } = useI18n();
  const { isAdmin, isSuperAdmin } = usePermissions();
  const realtime = useOptionalRealtime();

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

  const groups: NavSectionGroup[] = [
    {
      label: t("nav.workGroup"),
      items: [
        {
          title: t("nav.home"),
          url: "/dashboard",
          icon: <HomeIcon className="size-4" />,
        },
        {
          title: t("nav.inbox"),
          url: "/dashboard/inbox",
          icon: <InboxIcon className="size-4" />,
          badge: realtime?.unreadCount || 0,
        },
        {
          title: t("nav.chat"),
          url: "/dashboard/chat",
          icon: <MessageSquareIcon className="size-4" />,
          badge: realtime?.unreadChatCount || 0,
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
      ],
    },
    {
      label: t("nav.workspaceGroup"),
      items: [
        {
          title: t("nav.members"),
          url: "/dashboard/members",
          icon: <UsersIcon className="size-4" />,
        },
        {
          title: t("nav.stages"),
          url: "/dashboard/stages",
          icon: <SlidersIcon className="size-4" />,
        },
        {
          title: t("nav.settings"),
          url: "/dashboard/settings",
          icon: <SettingsIcon className="size-4" />,
        },
      ],
    },
  ];

  if (isAdmin || isSuperAdmin) {
    groups.push({
      label: t("nav.systemAdminGroup"),
      items: [
        ...(isAdmin
          ? [
              {
                title: t("nav.users"),
                url: "/dashboard/users",
                icon: <UserCogIcon className="size-4" />,
              },
              {
                title: t("nav.semesters"),
                url: "/dashboard/semesters",
                icon: <CalendarRangeIcon className="size-4" />,
              },
              {
                title: t("nav.cronJobs"),
                url: "/dashboard/cron-jobs",
                icon: <TimerIcon className="size-4" />,
              },
            ]
          : []),
        ...(isSuperAdmin
          ? [
              {
                title: t("nav.tenants"),
                url: "/dashboard/tenants",
                icon: <Building2Icon className="size-4" />,
              },
            ]
          : []),
      ],
    });
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <TeamSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain groups={groups} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={currentUser} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
