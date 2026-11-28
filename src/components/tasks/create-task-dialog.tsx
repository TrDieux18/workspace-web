"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useWorkspace } from "@/contexts/workspace-context";
import { ActivityPriority } from "@/types/activity";
import { apiClient } from "@/lib/api-client";
import { Loader2Icon, PlusIcon } from "lucide-react";

import { localizeStageTitle, useI18n } from "@/contexts/i18n-context";

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTaskCreated: () => void;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  onTaskCreated,
}: CreateTaskDialogProps) {
  const { currentWorkspace } = useWorkspace();
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [stageId, setStageId] = useState("");
  const [priority, setPriority] = useState<ActivityPriority>("medium");
  const [endTime, setEndTime] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stages = currentWorkspace?.stages || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !currentWorkspace?.id) return;

    setIsLoading(true);
    setError(null);

    try {
      await apiClient.post("/activities", {
        workspaceId: currentWorkspace.id,
        stageId: stageId || stages[0]?.id,
        name: name.trim(),
        description: description.trim() || undefined,
        priority,
        endTime: endTime ? new Date(endTime).toISOString() : undefined,
      });

      setName("");
      setDescription("");
      setEndTime("");
      onTaskCreated();
      onOpenChange(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-purple-600/10 text-purple-600 dark:text-purple-400">
              <PlusIcon className="size-4" />
            </span>
            {t("tasks.createTask")}
          </DialogTitle>
          <DialogDescription>
            {currentWorkspace?.name || t("nav.workspace")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {error && (
            <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="task-name" className="text-xs font-semibold">
              {t("tasks.taskTitle")} *
            </Label>
            <Input
              id="task-name"
              placeholder={t("tasks.taskNamePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isLoading}
              autoFocus
              className="text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc" className="text-xs font-semibold">
              {t("tasks.description")}
            </Label>
            <textarea
              id="task-desc"
              rows={3}
              placeholder={t("tasks.descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
              className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-xs shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-purple-600 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-stage" className="text-xs font-semibold">
                {t("tasks.stage")}
              </Label>
              <Select
                id="task-stage"
                value={stageId || stages[0]?.id || ""}
                onValueChange={setStageId}
                disabled={isLoading}
                className="h-9 bg-card"
                options={stages.map((stage) => ({
                  value: stage.id,
                  label: localizeStageTitle(stage, locale),
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-priority" className="text-xs font-semibold">
                {t("tasks.priority")}
              </Label>
              <Select
                id="task-priority"
                value={priority}
                onValueChange={(val) => setPriority(val as ActivityPriority)}
                disabled={isLoading}
                className="h-9 bg-card"
                options={[
                  { value: "low", label: t("priority.low") },
                  { value: "medium", label: t("priority.medium") },
                  { value: "high", label: t("priority.high") },
                  { value: "urgent", label: t("priority.urgent") },
                ]}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-due" className="text-xs font-semibold">
              {t("tasks.dueDate")}
            </Label>
            <Input
              id="task-due"
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              disabled={isLoading}
              className="text-xs bg-card"
            />
          </div>

          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
              className="text-xs h-8"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isLoading || !name.trim()}
              className="text-xs h-8 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {isLoading && <Loader2Icon className="mr-1.5 size-3.5 animate-spin" />}
              {t("tasks.createTask")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
