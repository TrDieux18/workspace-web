"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { ClockIcon, FileTextIcon, Loader2Icon, ShieldAlertIcon } from "lucide-react";

interface PublicDoc {
  id: string;
  title: string;
  description?: string | null;
  type: "FILE" | "LINK";
  linkUrl?: string | null;
  folder?: { id: string; name: string } | null;
  file?: {
    id: string;
    url: string;
    originalName: string;
    mimeType: string;
    size: number;
  } | null;
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function ExamPublicViewer() {
  const searchParams = useSearchParams();
  const docId = searchParams.get("docId") || "";
  const durationMinutes = Math.max(1, Number(searchParams.get("duration") || "60") || 60);
  const expiresParam = searchParams.get("expires");

  const [doc, setDoc] = useState<PublicDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(docId));
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    if (!docId) return;
    if (expiresParam) {
      const exp = new Date(expiresParam).getTime();
      if (!Number.isNaN(exp) && Date.now() > exp) {
        return;
      }
    }
    let active = true;
    apiClient
      .get<PublicDoc>(`/documents/public/${docId}`)
      .then((res) => {
        if (active) setDoc(res);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Không thể tải đề thi công khai."
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [docId, expiresParam]);

  useEffect(() => {
    if (!docId) return;
    const storageKey = `exam_end_${docId}`;
    const stored = sessionStorage.getItem(storageKey);
    const now = Date.now();
    let endTime = stored ? parseInt(stored, 10) : 0;
    if (!endTime || Number.isNaN(endTime)) {
      endTime = now + durationMinutes * 60 * 1000;
      sessionStorage.setItem(storageKey, String(endTime));
    }

    const tick = () => {
      const currentNow = Date.now();
      if (expiresParam) {
        const exp = new Date(expiresParam).getTime();
        if (!Number.isNaN(exp) && currentNow > exp) {
          setIsExpired(true);
          setIsLoading(false);
          return;
        }
      }
      const remaining = Math.max(0, Math.floor((endTime - currentNow) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        sessionStorage.removeItem(storageKey);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [docId, durationMinutes, expiresParam]);

  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    const blockKeys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || ["F12", "F11", "PrintScreen"].includes(e.key)) {
        e.preventDefault();
      }
    };
    document.addEventListener("contextmenu", prevent);
    document.addEventListener("copy", prevent);
    document.addEventListener("cut", prevent);
    document.addEventListener("selectstart", prevent);
    window.addEventListener("keydown", blockKeys);
    return () => {
      document.removeEventListener("contextmenu", prevent);
      document.removeEventListener("copy", prevent);
      document.removeEventListener("cut", prevent);
      document.removeEventListener("selectstart", prevent);
      window.removeEventListener("keydown", blockKeys);
    };
  }, []);

  if (!docId) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="space-y-2">
          <FileTextIcon className="mx-auto size-10 text-muted-foreground" />
          <h1 className="text-lg font-semibold">Thiếu mã tài liệu (docId)</h1>
          <p className="text-sm text-muted-foreground">
            Vui lòng mở đường dẫn chia sẻ hợp lệ từ giảng viên.
          </p>
        </div>
      </div>
    );
  }

  if (isExpired || timeLeft === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="space-y-2">
          <ShieldAlertIcon className="mx-auto size-10 text-destructive" />
          <h1 className="text-xl font-bold">Đã hết thời gian làm bài!</h1>
          <p className="text-sm text-muted-foreground">
            Liên kết đề thi đã hết hạn hoặc hết thời lượng quy định.
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" />
        <span>Đang tải đề thi...</span>
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="space-y-2">
          <ShieldAlertIcon className="mx-auto size-10 text-destructive" />
          <h1 className="text-lg font-semibold">Không thể mở tài liệu</h1>
          <p className="text-sm text-muted-foreground">{error || "Tài liệu không tồn tại."}</p>
        </div>
      </div>
    );
  }

  const fileUrl = doc.file?.url || doc.linkUrl || "";
  const mime = doc.file?.mimeType || "";
  const fileName = doc.file?.originalName || "";
  const isPdf =
    mime.includes("pdf") || fileName.toLowerCase().endsWith(".pdf");
  const isImage = mime.startsWith("image/");
  const isOffice = /\.(doc|docx|xls|xlsx|ppt|pptx)$/i.test(fileName);

  const embedSrc = isPdf
    ? `${fileUrl}#toolbar=0&navpanes=0&scrollbar=0`
    : isOffice
      ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`
      : fileUrl;

  const isCritical = timeLeft <= 60;
  const isWarning = timeLeft <= 300 && !isCritical;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-background select-none">
      <div className="flex items-center justify-between border-b px-4 py-2.5 bg-card">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold">{doc.title}</h1>
          {doc.folder?.name && (
            <p className="text-xs text-muted-foreground truncate">{doc.folder.name}</p>
          )}
        </div>
        <div
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-bold text-white ${
            isCritical ? "bg-red-600" : isWarning ? "bg-amber-600" : "bg-zinc-800"
          }`}
        >
          <ClockIcon className="size-4" />
          <span>{formatCountdown(timeLeft)}</span>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {!fileUrl ? (
          <div className="p-6 max-w-3xl mx-auto prose text-sm whitespace-pre-wrap">
            {doc.description || "Không có nội dung."}
          </div>
        ) : isImage ? (
          <div className="flex h-full items-center justify-center p-4 overflow-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl} alt={doc.title} className="max-h-full max-w-full object-contain" />
          </div>
        ) : (
          <iframe
            src={embedSrc}
            title={doc.title}
            className="h-full w-full border-0"
          />
        )}
      </div>
    </div>
  );
}

export default function ExamPublicPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" />
          <span>Đang tải...</span>
        </div>
      }
    >
      <ExamPublicViewer />
    </Suspense>
  );
}
