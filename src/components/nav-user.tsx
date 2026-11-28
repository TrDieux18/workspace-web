"use client"

import Link from "next/link"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { useAuth } from "@/contexts/auth-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  ChevronsUpDownIcon,
  BadgeCheckIcon,
  BellIcon,
  GlobeIcon,
  HelpCircleIcon,
  LaptopIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from "lucide-react"
import { useI18n } from "@/contexts/i18n-context"
import { useOptionalOnboarding } from "@/contexts/onboarding-context"
import { useTheme } from "@/contexts/theme-context"
import { cn } from "@/lib/utils"

function getUserInitials(name: string, email: string): string {
  const source = (name || email || "U").trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export function NavUser({
  user,
}: {
  user: {
    name: string
    email: string
    avatar: string
  }
}) {
  const { isMobile } = useSidebar()
  const { logout } = useAuth()
  const { t, locale, setLocale } = useI18n()
  const onboarding = useOptionalOnboarding()
  const { theme, setTheme } = useTheme()
  const initials = getUserInitials(user.name, user.email)
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />
            }
          >
            <Avatar>
              <AvatarImage src={user.avatar} alt={user.name} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-60"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  <Avatar>
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs">{user.email}</span>
                  </div>
                </div>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link href="/dashboard/profile" />}>
                <UserIcon />
                <span>{t("nav.profile")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/dashboard/settings" />}>
                <BadgeCheckIcon />
                <span>{t("nav.settings")}</span>
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link href="/dashboard/inbox" />}>
                <BellIcon />
                <span>{t("inbox.notifications")}</span>
              </DropdownMenuItem>
              {onboarding && (
                <DropdownMenuItem onClick={onboarding.openGuide}>
                  <HelpCircleIcon />
                  <span>{t("nav.guide")}</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <div
              className="px-2 py-1.5 space-y-2 text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                  <GlobeIcon className="size-3.5 text-purple-600 dark:text-purple-400" />
                  <span>{locale === "vi" ? "Ngôn ngữ" : "Language"}</span>
                </span>
                <div className="inline-flex items-center rounded-md border bg-muted/60 p-0.5">
                  {(["vi", "en"] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      aria-pressed={locale === lang}
                      onClick={() => setLocale(lang)}
                      className={cn(
                        "rounded px-2 py-0.5 text-[11px] font-semibold uppercase transition-colors cursor-pointer",
                        locale === lang
                          ? "bg-background text-foreground shadow-2xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-muted-foreground font-medium">
                  <SunIcon className="size-3.5 text-amber-500" />
                  <span>{locale === "vi" ? "Giao diện" : "Theme"}</span>
                </span>
                <div className="inline-flex items-center rounded-md border bg-muted/60 p-0.5">
                  <button
                    type="button"
                    aria-pressed={theme === "light"}
                    title={locale === "vi" ? "Sáng" : "Light"}
                    onClick={() => setTheme("light")}
                    className={cn(
                      "rounded p-1 transition-colors cursor-pointer",
                      theme === "light"
                        ? "bg-background text-amber-500 shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <SunIcon className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={theme === "dark"}
                    title={locale === "vi" ? "Tối" : "Dark"}
                    onClick={() => setTheme("dark")}
                    className={cn(
                      "rounded p-1 transition-colors cursor-pointer",
                      theme === "dark"
                        ? "bg-background text-purple-400 shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <MoonIcon className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={theme === "system"}
                    title={locale === "vi" ? "Hệ thống" : "System"}
                    onClick={() => setTheme("system")}
                    className={cn(
                      "rounded p-1 transition-colors cursor-pointer",
                      theme === "system"
                        ? "bg-background text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <LaptopIcon className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
              <LogOutIcon />
              <span>{t("nav.logout")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
