"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2Icon,
  GalleryVerticalEndIcon,
  KeyRoundIcon,
  Loader2Icon,
} from "lucide-react";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Liên kết đặt lại mật khẩu thiếu token xác thực.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient.post<{ success: boolean; message: string }>(
        "/auth/reset-password",
        { token, newPassword }
      );
      setSuccessMessage(
        res?.message || "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập lại."
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-sm space-y-5">
      <div className="space-y-1 text-center">
        <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-purple-500/10 text-purple-600 mb-2">
          <KeyRoundIcon className="size-5" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">Đặt lại mật khẩu</h1>
        <p className="text-xs text-muted-foreground">
          Nhập mật khẩu mới cho tài khoản của bạn.
        </p>
      </div>

      {successMessage ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2Icon className="size-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
          <Link
            href="/login"
            className="inline-flex h-9 w-full items-center justify-center rounded-md bg-purple-600 hover:bg-purple-700 text-xs font-medium text-white transition-colors"
          >
            Đăng nhập ngay
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {!token && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              Liên kết không hợp lệ hoặc thiếu mã xác thực. Vui lòng yêu cầu lại tại trang Quên mật khẩu.
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs font-medium text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="new-password" className="text-xs">
              Mật khẩu mới
            </Label>
            <Input
              id="new-password"
              type="password"
              placeholder="Tối thiểu 6 ký tự"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              disabled={isLoading || !token}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-password" className="text-xs">
              Xác nhận mật khẩu mới
            </Label>
            <Input
              id="confirm-password"
              type="password"
              placeholder="Nhập lại mật khẩu mới"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              disabled={isLoading || !token}
            />
          </div>

          <Button
            type="submit"
            disabled={isLoading || !token}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white"
          >
            {isLoading && <Loader2Icon className="mr-2 size-4 animate-spin" />}
            Xác nhận đổi mật khẩu
          </Button>

          <div className="text-center">
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
            >
              Gửi lại liên kết đặt lại mật khẩu
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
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
        <Suspense
          fallback={
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              <span>Đang tải...</span>
            </div>
          }
        >
          <ResetPasswordContent />
        </Suspense>
      </div>

      <div />
    </div>
  );
}
