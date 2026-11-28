"use client";

import * as React from "react";
import { useTheme } from "@/contexts/theme-context";
import { useI18n } from "@/contexts/i18n-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { SunIcon, MoonIcon, LaptopIcon, CheckIcon } from "lucide-react";

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { tr } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
            title={tr("Giao diện", "Theme")}
          />
        }
      >
        {resolvedTheme === "dark" ? (
          <MoonIcon className="size-4 text-purple-400" />
        ) : (
          <SunIcon className="size-4 text-amber-500" />
        )}
        <span className="sr-only">Toggle theme</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36 p-1">
        <DropdownMenuItem
          onClick={() => setTheme("light")}
          className="flex items-center justify-between text-xs cursor-pointer py-1.5"
        >
          <div className="flex items-center gap-2">
            <SunIcon className="size-3.5 text-amber-500" />
            <span>{tr("Sáng", "Light")}</span>
          </div>
          {theme === "light" && <CheckIcon className="size-3.5 text-purple-600" />}
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => setTheme("dark")}
          className="flex items-center justify-between text-xs cursor-pointer py-1.5"
        >
          <div className="flex items-center gap-2">
            <MoonIcon className="size-3.5 text-purple-400" />
            <span>{tr("Tối", "Dark")}</span>
          </div>
          {theme === "dark" && <CheckIcon className="size-3.5 text-purple-600" />}
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => setTheme("system")}
          className="flex items-center justify-between text-xs cursor-pointer py-1.5"
        >
          <div className="flex items-center gap-2">
            <LaptopIcon className="size-3.5 text-muted-foreground" />
            <span>{tr("Hệ thống", "System")}</span>
          </div>
          {theme === "system" && <CheckIcon className="size-3.5 text-purple-600" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
