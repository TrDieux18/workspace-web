"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  align?: "start" | "center" | "end";
}

export function Select({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Chọn...",
  disabled = false,
  className,
  contentClassName,
  align = "start",
}: SelectProps) {
  const selected = options.find((opt) => opt.value === value);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        render={
          <button
            id={id}
            type="button"
            disabled={disabled}
            className={cn(
              "group flex h-8 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-2.5 text-left text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500/25 focus-visible:border-purple-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
              className
            )}
          />
        }
      >
        <span
          className={cn(
            "truncate",
            !selected && "text-muted-foreground font-normal"
          )}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 group-data-[popup-open]:rotate-180" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={align}
        sideOffset={6}
        className={cn(
          "w-(--anchor-width) min-w-[160px] max-h-64 overflow-y-auto rounded-xl border border-border/80 bg-popover p-1 shadow-xl ring-0",
          contentClassName
        )}
      >
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <DropdownMenuItem
              key={option.value}
              disabled={option.disabled}
              onClick={() => onValueChange(option.value)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer transition-colors",
                isSelected
                  ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 font-semibold focus:bg-purple-500/15 focus:text-purple-700 dark:focus:text-purple-300"
                  : "text-foreground focus:bg-muted/70"
              )}
            >
              <span className="truncate">{option.label}</span>
              {isSelected && (
                <CheckIcon className="size-3.5 shrink-0 text-purple-600" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
