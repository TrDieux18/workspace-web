"use client";

import React from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageToggle } from "@/components/language-toggle";
import { useWorkspace } from "@/contexts/workspace-context";

interface BreadcrumbPart {
  label: string;
  href?: string;
}

interface DashboardHeaderProps {
  breadcrumbs?: BreadcrumbPart[];
  children?: React.ReactNode;
  action?: React.ReactNode;
  actions?: React.ReactNode;
}

export function DashboardHeader({
  breadcrumbs,
  children,
  action,
  actions,
}: DashboardHeaderProps) {
  const finalAction = action || actions;
  const { currentWorkspace } = useWorkspace();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-2 border-b bg-background/95 backdrop-blur-xs px-3 sm:px-4 md:px-6 transition-[width,height] ease-linear z-10 sticky top-0">
      {/* Left: Sidebar trigger & Breadcrumbs */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-1 sm:mr-2 data-vertical:h-4" />
        <Breadcrumb>
          <BreadcrumbList className="text-xs">
            <BreadcrumbItem className="hidden sm:inline-flex">
              <BreadcrumbLink href="/dashboard">
                {currentWorkspace?.name || "Workspace"}
              </BreadcrumbLink>
            </BreadcrumbItem>

            {breadcrumbs && breadcrumbs.length > 0 && (
              <>
                <BreadcrumbSeparator className="hidden sm:inline-flex" />
                {breadcrumbs.map((b, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <React.Fragment key={idx}>
                      {idx > 0 && <BreadcrumbSeparator />}
                      <BreadcrumbItem>
                        {isLast ? (
                          <BreadcrumbPage className="font-semibold truncate max-w-[140px] sm:max-w-[200px]">
                            {b.label}
                          </BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink
                            href={b.href || "#"}
                            className="truncate max-w-[120px]"
                          >
                            {b.label}
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                    </React.Fragment>
                  );
                })}
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      {/* Center & Right: Search/Filters, Language, Theme, Notifications & Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Custom view switchers or search passed via children */}
        {children}

        {/* Language Switcher */}
        <LanguageToggle />

        {/* Theme Switcher (Light / Dark / System) */}
        <ThemeToggle />

        {/* Notifications */}
        <NotificationBell />

        {/* Action Button */}
        {finalAction}
      </div>
    </header>
  );
}
