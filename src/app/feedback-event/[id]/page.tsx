"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CalendarIcon,
  CheckCircle2Icon,
  Loader2Icon,
  MapPinIcon,
  ShieldAlertIcon,
  StarIcon,
  VideoIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PublicEventInfo {
  id: string;
  name: string;
  description?: string | null;
  type: "task" | "event";
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  onlineLink?: string | null;
}

export default function EventFeedbackPublicPage() {
  const params = useParams<{ id: string }>();
  const activityId = params?.id;

  const [eventInfo, setEventInfo] = useState<PublicEventInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [numPhone, setNumPhone] = useState("");
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!activityId) return;
    let cancelled = false;

    void (async () => {
      try {
        const data = await apiClient.get<PublicEventInfo>(
          `/activities/public/${encodeURIComponent(activityId)}`
        );
        if (!cancelled) {
          setEventInfo(data);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Không tìm thấy thông tin sự kiện."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activityId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityId) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await apiClient.post(`/activities/${encodeURIComponent(activityId)}/event-feedback`, {
        fullName: fullName.trim(),
        studentId: studentId.trim(),
        email: email.trim(),
        numPhone: numPhone.trim() || undefined,
        rating,
        comments: comments.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Không thể gửi đánh giá lúc này."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-purple-50/40 to-indigo-50/40 dark:from-background dark:via-background dark:to-background py-10 px-4 flex items-center justify-center">
      <div className="w-full max-w-xl rounded-2xl border bg-card p-6 sm:p-8 shadow-lg space-y-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2Icon className="size-8 animate-spin text-purple-600" />
            <p className="text-sm text-muted-foreground">Đang tải thông tin sự kiện...</p>
          </div>
        ) : loadError || !eventInfo ? (
          <div className="text-center py-8 space-y-3">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlertIcon className="size-6" />
            </div>
            <h1 className="text-lg font-bold">Không tìm thấy sự kiện</h1>
            <p className="text-sm text-muted-foreground">{loadError}</p>
          </div>
        ) : submitted ? (
          <div className="text-center py-8 space-y-4">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
              <CheckCircle2Icon className="size-7" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold">Cảm ơn bạn đã gửi đánh giá!</h1>
              <p className="text-sm text-muted-foreground">
                Phản hồi của bạn cho sự kiện <strong>{eventInfo.name}</strong> đã được ghi nhận.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2 border-b pb-5">
              <span className="inline-flex items-center rounded-full bg-purple-500/10 px-2.5 py-0.5 text-xs font-semibold text-purple-600">
                Khảo sát đánh giá sự kiện
              </span>
              <h1 className="text-2xl font-bold tracking-tight">{eventInfo.name}</h1>
              {eventInfo.description && (
                <p className="text-sm text-muted-foreground">{eventInfo.description}</p>
              )}

              <div className="flex flex-wrap gap-3 pt-2 text-xs text-muted-foreground">
                {eventInfo.startTime && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarIcon className="size-3.5 text-purple-600" />
                    {new Date(eventInfo.startTime).toLocaleString("vi-VN")}
                  </span>
                )}
                {eventInfo.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPinIcon className="size-3.5 text-purple-600" />
                    {eventInfo.location}
                  </span>
                )}
                {eventInfo.onlineLink && (
                  <span className="inline-flex items-center gap-1">
                    <VideoIcon className="size-3.5 text-purple-600" />
                    Trực tuyến
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {submitError && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {submitError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fb-name">Họ và tên *</Label>
                  <Input
                    id="fb-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    required
                    disabled={isSubmitting}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fb-sid">Mã sinh viên / Mã nhân sự *</Label>
                  <Input
                    id="fb-sid"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="PH12345"
                    required
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fb-email">Email *</Label>
                  <Input
                    id="fb-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@example.com"
                    required
                    disabled={isSubmitting}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fb-phone">Số điện thoại</Label>
                  <Input
                    id="fb-phone"
                    value={numPhone}
                    onChange={(e) => setNumPhone(e.target.value)}
                    placeholder="09xxxxxxxx"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Mức độ hài lòng *</Label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 rounded-md hover:scale-110 transition-transform cursor-pointer"
                      title={`${star} sao`}
                    >
                      <StarIcon
                        className={cn(
                          "size-7 transition-colors",
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground/40"
                        )}
                      />
                    </button>
                  ))}
                  <span className="text-sm font-semibold ml-2 text-foreground">
                    {rating}/5 sao
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fb-comments">Nhận xét & Góp ý</Label>
                <textarea
                  id="fb-comments"
                  rows={4}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Chia sẻ cảm nhận hoặc đề xuất cải thiện cho sự kiện..."
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-purple-600"
                />
              </div>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold"
              >
                {isSubmitting && <Loader2Icon className="mr-2 size-4 animate-spin" />}
                Gửi đánh giá
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
