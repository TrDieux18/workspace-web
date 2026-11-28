"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  EventFeedbackItem,
  EventFeedbackStats,
} from "@/types/activity";
import { useI18n } from "@/contexts/i18n-context";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  Loader2Icon,
  MessageSquarePlusIcon,
  StarIcon,
} from "lucide-react";

interface FeedbackPanelProps {
  task: Activity;
  onRefreshTask: () => Promise<void>;
}

export function FeedbackPanel({ task, onRefreshTask }: FeedbackPanelProps) {
  const { tr, locale } = useI18n();
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [eventFeedbacks, setEventFeedbacks] = useState<EventFeedbackItem[]>([]);
  const [stats, setStats] = useState<EventFeedbackStats | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const feedbacks = task.feedbacks || [];

  useEffect(() => {
    if (task.type !== "event") return;
    let cancelled = false;

    void (async () => {
      try {
        const [fbList, fbStats] = await Promise.all([
          apiClient.get<EventFeedbackItem[]>(
            `/activities/${task.id}/event-feedbacks`
          ),
          apiClient.get<EventFeedbackStats>(
            `/activities/${task.id}/event-feedback-stats`
          ),
        ]);
        if (!cancelled) {
          setEventFeedbacks(fbList || []);
          setStats(fbStats);
        }
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [task.id, task.type]);

  const handleSubmitInternal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setIsSubmitting(true);
    try {
      await apiClient.post(`/activities/${task.id}/feedback`, {
        content: content.trim(),
      });
      setContent("");
      await onRefreshTask();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const publicFeedbackUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/feedback-event/${task.id}`
      : `/feedback-event/${task.id}`;

  const handleCopyPublicUrl = async () => {
    await navigator.clipboard.writeText(publicFeedbackUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="space-y-6 pt-1 text-xs">
      {/* Public Event Feedback Section */}
      {task.type === "event" && (
        <div className="rounded-xl border bg-purple-500/5 border-purple-500/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-bold text-foreground">
              {tr("Khảo sát sự kiện công khai", "Public Event Survey")}
            </h4>
            <a
              href={`/feedback-event/${task.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-purple-600 hover:underline font-medium"
            >
              {tr("Mở biểu mẫu", "Open form")}
              <ExternalLinkIcon className="size-3" />
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={publicFeedbackUrl}
              className="h-8 text-[11px] font-mono bg-background"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopyPublicUrl}
              className="h-8 gap-1 shrink-0"
            >
              {copiedLink ? (
                <CheckIcon className="size-3.5 text-emerald-600" />
              ) : (
                <CopyIcon className="size-3.5" />
              )}
              {copiedLink ? tr("Đã chép", "Copied") : tr("Chép link", "Copy link")}
            </Button>
          </div>

          {stats && (
            <div className="flex items-center gap-4 pt-1">
              <div className="flex items-center gap-1 font-bold text-sm text-amber-600">
                <StarIcon className="size-4 fill-amber-400 text-amber-400" />
                <span>{stats.averageRating}</span>
              </div>
              <span className="text-muted-foreground">
                {tr("Tổng lượt đánh giá:", "Total responses:")}{" "}
                <strong>{stats.total}</strong>
              </span>
            </div>
          )}

          {eventFeedbacks.length > 0 && (
            <div className="space-y-2 max-h-48 overflow-y-auto pt-1">
              {eventFeedbacks.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border bg-background p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {item.fullName} ({item.studentId})
                    </span>
                    <span className="text-amber-600 font-bold">
                      {item.rating} ★
                    </span>
                  </div>
                  {item.comments && (
                    <p className="text-muted-foreground">{item.comments}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Internal Feedback */}
      <div className="space-y-3">
        <h4 className="font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <MessageSquarePlusIcon className="size-3.5 text-purple-600" />
          {tr("Phản hồi nội bộ", "Internal Feedback")} ({feedbacks.length})
        </h4>

        <form onSubmit={handleSubmitInternal} className="flex gap-2">
          <Input
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={tr("Nhập phản hồi hoặc nhận xét nội bộ...", "Add internal feedback...")}
            disabled={isSubmitting}
            className="h-8 text-xs"
          />
          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting || !content.trim()}
            className="h-8 bg-purple-600 hover:bg-purple-700 text-white shrink-0"
          >
            {isSubmitting && <Loader2Icon className="size-3.5 animate-spin mr-1" />}
            {tr("Gửi", "Send")}
          </Button>
        </form>

        {feedbacks.length > 0 ? (
          <div className="space-y-2">
            {feedbacks.map((fb) => (
              <div key={fb.id} className="rounded-xl border bg-card p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {fb.user.name || fb.user.email}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(fb.submittedAt).toLocaleString(
                      locale === "vi" ? "vi-VN" : "en-US"
                    )}
                  </span>
                </div>
                <p className="text-foreground/90 whitespace-pre-wrap">{fb.content}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
            {tr("Chưa có phản hồi nội bộ nào.", "No internal feedback yet.")}
          </div>
        )}
      </div>
    </div>
  );
}
