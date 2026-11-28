"use client";

import React from "react";
import { ActivityPriority } from "@/types/activity";
import { useOptionalI18n } from "@/contexts/i18n-context";
import { FlagIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const priorityConfig: Record<
  ActivityPriority,
  { fallbackLabel: string; bg: string; text: string; iconColor: string }
> = {
  urgent: {
    fallbackLabel: "Khẩn cấp",
    bg: "bg-red-500/10 border-red-500/20",
    text: "text-red-600 dark:text-red-400",
    iconColor: "text-red-600 fill-red-600",
  },
  high: {
    fallbackLabel: "Cao",
    bg: "bg-amber-500/10 border-amber-500/20",
    text: "text-amber-600 dark:text-amber-400",
    iconColor: "text-amber-600 fill-amber-600",
  },
  medium: {
    fallbackLabel: "Trung bình",
    bg: "bg-blue-500/10 border-blue-500/20",
    text: "text-blue-600 dark:text-blue-400",
    iconColor: "text-blue-600 fill-blue-600",
  },
  low: {
    fallbackLabel: "Thấp",
    bg: "bg-gray-500/10 border-gray-500/20",
    text: "text-gray-600 dark:text-gray-400",
    iconColor: "text-gray-500 fill-gray-500",
  },
};

export function PriorityBadge({
  priority,
  showLabel = true,
  className,
}: {
  priority?: ActivityPriority | null;
  showLabel?: boolean;
  className?: string;
}) {
  const { t } = useOptionalI18n();
  if (!priority) return null;
  const config = priorityConfig[priority] || priorityConfig.medium;
  const translated = t(`priority.${priority}`);
  const label =
    translated && translated !== `priority.${priority}`
      ? translated
      : config.fallbackLabel;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium",
        config.bg,
        config.text,
        className
      )}
    >
      <FlagIcon className={cn("size-3", config.iconColor)} />
      {showLabel && <span>{label}</span>}
    </div>
  );
}
