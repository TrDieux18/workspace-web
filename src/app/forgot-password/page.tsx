"use client";

import { useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  GalleryVerticalEndIcon,
  Loader2Icon,
  MailIcon,
} from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<{ success: boolean; message: string }>(
        "/auth/forgot-password",
        { email: email.trim() }
      );
      setSubmittedMessage(
        res?.message ||
          "Nếu email tồn tại trong hệ thống, liên kết đặt lại mật khẩu đã được gửi."
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể gửi yêu cầu đặt lại mật khẩu"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-svh flex flex-col justify-between p-6 md:p-10 bg-muted/20">
      <div className="flex justify-center md:justify-start">
        <Link href="/login" className="flex items-center gap-2 font-medium">
          <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <GalleryVerticalEndIcon className="size-4" />
          </div>
          <span>PTIT Workspace</span>
        </Link>
      </div>

      <div className="flex flex-1 items-center justify-center py-8">
        <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-sm space-y-5">
          <div className="space-y-1 text-center">
            <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-purple-500/10 text-purple-600 mb-2">
              <MailIcon className="size-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">Quên mật khẩu</h1>
            <p className="text-xs text-muted-foreground">
              Nhập email tài khoản của bạn để nhận liên kết đặt lại mật khẩu.
            </p>
          </div>

          {submittedMessage ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2Icon className="size-4 shrink-0 mt-0.5" />
                <span>{submittedMessage}</span>
              </div>
              <Link
                href="/login"
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border text-xs font-medium hover:bg-muted transition-colors"
              >
                <ArrowLeftIcon className="size-3.5" />
                Quay lại đăng nhập
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="forgot-email" className="text-xs">
                  Email
                </Label>
                <Input
                  id="forgot-email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </div>

              <Button
                type="submit"
                disabled={isLoading || !email.trim()}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white"
              >
                {isLoading && <Loader2Icon className="mr-2 size-4 animate-spin" />}
                Gửi liên kết đặt lại mật khẩu
              </Button>

              <div className="text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                >
                  <ArrowLeftIcon className="size-3" />
                  Quay lại đăng nhập
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>

      <div />
    </div>
  );
}
