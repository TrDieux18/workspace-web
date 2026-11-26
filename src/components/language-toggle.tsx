"use client";

import * as React from "react";
import { useI18n, Locale } from "@/contexts/i18n-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { GlobeIcon, CheckIcon } from "lucide-react";

export function LanguageToggle() {
  const { locale, setLocale } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
            title="Ngôn ngữ / Language"
          />
        }
      >
        <GlobeIcon className="size-3.5 text-purple-600 dark:text-purple-400" />
        <span className="uppercase font-mono text-[11px] font-bold">
          {locale}
        </span>
        <span className="sr-only">Switch language</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-36 p-1">
        <DropdownMenuItem
          onClick={() => setLocale("vi")}
          className="flex items-center justify-between text-xs cursor-pointer py-1.5"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm">🇻🇳</span>
            <span className={locale === "vi" ? "font-bold text-foreground" : ""}>
              Tiếng Việt
            </span>
          </div>
          {locale === "vi" && <CheckIcon className="size-3.5 text-purple-600" />}
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => setLocale("en")}
          className="flex items-center justify-between text-xs cursor-pointer py-1.5"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm">🇬🇧</span>
            <span className={locale === "en" ? "font-bold text-foreground" : ""}>
              English
            </span>
          </div>
          {locale === "en" && <CheckIcon className="size-3.5 text-purple-600" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
