"use client";

import React, { useState } from "react";
import { Activity } from "@/types/activity";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ExternalLinkIcon,
  FileIcon,
  Link2Icon,
  Loader2Icon,
  PaperclipIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";

interface FilesLinksPanelProps {
  task: Activity;
  onRefreshTask: () => Promise<void>;
}

export function FilesLinksPanel({ task, onRefreshTask }: FilesLinksPanelProps) {
  const { tr } = useI18n();
  const { toast } = useFeedback();
  const [isUploading, setIsUploading] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const files = task.files || [];
  const links = task.links || [];

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files;
    e.target.value = "";
    if (!selected || selected.length === 0) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      Array.from(selected).forEach((f) => formData.append("files", f));
      await apiClient.upload(`/activities/${task.id}/files`, formData);
      await onRefreshTask();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể tải tệp lên.", "Could not upload files.")
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveFile = async (fileId: string) => {
    setBusyId(fileId);
    try {
      await apiClient.delete(`/activities/${task.id}/files/${fileId}`);
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) return;
    setIsAddingLink(true);
    try {
      await apiClient.post(`/activities/${task.id}/links`, {
        url: linkUrl.trim(),
        title: linkTitle.trim() || undefined,
      });
      setLinkUrl("");
      setLinkTitle("");
      await onRefreshTask();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("URL không hợp lệ.", "Invalid URL.")
      );
    } finally {
      setIsAddingLink(false);
    }
  };

  const handleRemoveLink = async (linkId: string) => {
    setBusyId(linkId);
    try {
      await apiClient.delete(`/activities/${task.id}/links/${linkId}`);
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pt-1">
      {/* Attached Files */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <PaperclipIcon className="size-3.5 text-purple-600" />
            {tr("Tệp đính kèm", "Attachments")} ({files.length})
          </h4>
          <label className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer">
            {isUploading ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              <UploadIcon className="size-3.5 text-purple-600" />
            )}
            <span>{tr("Tải tệp lên", "Upload files")}</span>
            <input
              type="file"
              multiple
              onChange={handleUploadFiles}
              disabled={isUploading}
              className="hidden"
            />
          </label>
        </div>

        {files.length > 0 ? (
          <div className="space-y-2">
            {files.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-xl border bg-card p-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileIcon className="size-4 text-purple-600 shrink-0" />
                  <div className="min-w-0">
                    <a
                      href={item.file.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-foreground hover:underline truncate block"
                    >
                      {item.file.originalName}
                    </a>
                    <span className="text-[11px] text-muted-foreground">
                      {(item.file.size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busyId === item.fileId}
                  onClick={() => handleRemoveFile(item.fileId)}
                  className="size-7 text-muted-foreground hover:text-rose-600 shrink-0"
                >
                  <Trash2Icon className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
            {tr("Chưa có tệp đính kèm.", "No attachments yet.")}
          </div>
        )}
      </div>

      {/* Attached Links */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Link2Icon className="size-3.5 text-purple-600" />
          {tr("Liên kết", "Links")} ({links.length})
        </h4>

        <form onSubmit={handleAddLink} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Input
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            placeholder={tr("Tiêu đề (tùy chọn)", "Title (optional)")}
            disabled={isAddingLink}
            className="h-8 text-xs"
          />
          <Input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            required
            disabled={isAddingLink}
            className="h-8 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            disabled={isAddingLink || !linkUrl.trim()}
            className="h-8 gap-1 text-xs bg-purple-600 hover:bg-purple-700 text-white"
          >
            {isAddingLink ? (
              <Loader2Icon className="size-3.5 animate-spin" />
            ) : (
              <PlusIcon className="size-3.5" />
            )}
            {tr("Gắn link", "Add link")}
          </Button>
        </form>

        {links.length > 0 ? (
          <div className="space-y-2">
            {links.map((link) => (
              <div
                key={link.id}
                className="flex items-start justify-between gap-3 rounded-xl border bg-card p-3 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-foreground hover:text-purple-600 inline-flex items-center gap-1"
                  >
                    <span className="truncate">{link.title}</span>
                    <ExternalLinkIcon className="size-3 shrink-0" />
                  </a>
                  {link.description && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2">
                      {link.description}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground truncate">
                    {link.siteName || link.url}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busyId === link.id}
                  onClick={() => handleRemoveLink(link.id)}
                  className="size-7 text-muted-foreground hover:text-rose-600 shrink-0"
                >
                  <Trash2Icon className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-6 text-center text-xs text-muted-foreground">
            {tr("Chưa có liên kết nào.", "No links yet.")}
          </div>
        )}
      </div>
    </div>
  );
}
