"use client";

import React, { useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth, type User } from "@/contexts/auth-context";
import { useI18n } from "@/contexts/i18n-context";
import { apiClient } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  AlertCircleIcon,
  CalendarIcon,
  CameraIcon,
  CheckCircle2Icon,
  ClockIcon,
  EyeIcon,
  EyeOffIcon,
  GraduationCapIcon,
  KeyRoundIcon,
  Loader2Icon,
  MailIcon,
  PhoneIcon,
  RotateCcwIcon,
  SaveIcon,
  ShieldCheckIcon,
  UserIcon,
} from "lucide-react";

function getRoleLabel(role: string, locale: string): string {
  const map: Record<string, { vi: string; en: string }> = {
    SUPERADMIN: { vi: "Super Admin", en: "Super Admin" },
    CNBM: { vi: "Chủ nhiệm bộ môn", en: "Department Head" },
    TM: { vi: "Trưởng môn", en: "Subject Lead" },
    GV: { vi: "Giảng viên", en: "Lecturer" },
  };
  const entry = map[role];
  if (!entry) return role;
  return locale === "vi" ? entry.vi : entry.en;
}

function getInitials(name?: string, email?: string): string {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function formatLocalizedDate(iso?: string | null, locale = "vi"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US");
}

function ProfileInfoForm({
  user,
  onUpdated,
}: {
  user: User;
  onUpdated: () => Promise<void>;
}) {
  const { tr } = useI18n();
  const initialName = user.name || "";
  const initialPhone = user.phone || "";
  const initialMajor = user.major || "";
  const initialDob = toDateInputValue(user.dateOfBirth);

  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [major, setMajor] = useState(initialMajor);
  const [dateOfBirth, setDateOfBirth] = useState(initialDob);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const isDirty =
    name !== initialName ||
    phone !== initialPhone ||
    major !== initialMajor ||
    dateOfBirth !== initialDob;

  const handleReset = () => {
    setName(initialName);
    setPhone(initialPhone);
    setMajor(initialMajor);
    setDateOfBirth(initialDob);
    setStatusMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setIsSaving(true);
    try {
      await apiClient.patch("/auth/profile", {
        name: name.trim() || undefined,
        phone: phone.trim(),
        major: major.trim(),
        dateOfBirth: dateOfBirth || undefined,
      });
      await onUpdated();
      setStatusMsg({
        type: "ok",
        text: tr(
          "Đã cập nhật thông tin cá nhân.",
          "Personal information updated."
        ),
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : tr("Cập nhật thất bại.", "Update failed.");
      setStatusMsg({ type: "err", text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <UserIcon className="size-4 text-purple-600" />
          <span>{tr("Thông tin cá nhân", "Personal Information")}</span>
        </CardTitle>
        <CardDescription>
          {tr(
            "Cập nhật thông tin liên hệ và chuyên môn hiển thị với đồng nghiệp trong workspace.",
            "Update your contact details and academic specialization visible to workspace members."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Read-only account identifiers */}
          <div className="rounded-xl border bg-muted/30 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {tr("Định danh tài khoản", "Account Identifiers")}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {tr("Do quản trị viên cấp", "Managed by admin")}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-email">Email</Label>
                <Input
                  id="profile-email"
                  value={user.email}
                  disabled
                  className="bg-background/70"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-username">
                  {tr("Tên đăng nhập", "Username")}
                </Label>
                <Input
                  id="profile-username"
                  value={user.username || "—"}
                  disabled
                  className="bg-background/70"
                />
              </div>
            </div>
          </div>

          {/* Editable details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">
                {tr("Họ và tên", "Full Name")} *
              </Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr("Nhập họ và tên", "Enter full name")}
                required
                disabled={isSaving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">
                {tr("Số điện thoại", "Phone")}
              </Label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xx xxx xxx"
                disabled={isSaving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-major">
                {tr("Chuyên ngành / Bộ môn", "Major / Department")}
              </Label>
              <Input
                id="profile-major"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder={tr("VD: Kỹ thuật phần mềm", "e.g., Software Engineering")}
                disabled={isSaving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-dob">
                {tr("Ngày sinh", "Date of Birth")}
              </Label>
              <Input
                id="profile-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                disabled={isSaving}
              />
            </div>
          </div>

          {statusMsg && (
            <div
              role="status"
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium",
                statusMsg.type === "ok"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              )}
            >
              {statusMsg.type === "ok" ? (
                <CheckCircle2Icon className="size-4 shrink-0" />
              ) : (
                <AlertCircleIcon className="size-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={!isDirty || isSaving}
              className="gap-1.5"
            >
              <RotateCcwIcon className="size-3.5" />
              <span>{tr("Hoàn tác", "Reset")}</span>
            </Button>
            <Button
              type="submit"
              disabled={isSaving || !name.trim()}
              className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {isSaving ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SaveIcon className="size-4" />
              )}
              <span>{tr("Lưu thay đổi", "Save changes")}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  minLength,
  required,
  disabled,
  showLabel,
  hideLabel,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  minLength?: number;
  required?: boolean;
  disabled?: boolean;
  showLabel: string;
  hideLabel: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          minLength={minLength}
          required={required}
          disabled={disabled}
          className="pr-10"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? hideLabel : showLabel}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground transition-colors"
        >
          {visible ? (
            <EyeOffIcon className="size-4" />
          ) : (
            <EyeIcon className="size-4" />
          )}
        </button>
      </div>
    </div>
  );
}

function ChangePasswordForm() {
  const { tr } = useI18n();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const passwordsMismatch =
    Boolean(confirmPassword) && newPassword !== confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (newPassword.length < 6) {
      setStatusMsg({
        type: "err",
        text: tr(
          "Mật khẩu mới phải có ít nhất 6 ký tự.",
          "New password must be at least 6 characters."
        ),
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({
        type: "err",
        text: tr(
          "Xác nhận mật khẩu mới không khớp.",
          "Password confirmation does not match."
        ),
      });
      return;
    }

    setIsSaving(true);
    try {
      await apiClient.patch("/auth/change-password", {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setStatusMsg({
        type: "ok",
        text: tr("Đổi mật khẩu thành công.", "Password changed successfully."),
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : tr("Đổi mật khẩu thất bại.", "Failed to change password.");
      setStatusMsg({ type: "err", text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const showLabel = tr("Hiện mật khẩu", "Show password");
  const hideLabel = tr("Ẩn mật khẩu", "Hide password");

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <ShieldCheckIcon className="size-4 text-purple-600" />
          <span>{tr("Đổi mật khẩu", "Change Password")}</span>
        </CardTitle>
        <CardDescription>
          {tr(
            "Bảo vệ tài khoản bằng mật khẩu mạnh (tối thiểu 6 ký tự). Nếu đăng nhập lần đầu bằng Google, hãy đặt mật khẩu qua luồng Quên mật khẩu.",
            "Keep your account secure with at least 6 characters. If you signed up with Google, set a password via Forgot Password."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-lg">
          <PasswordInput
            id="current-password"
            label={tr("Mật khẩu hiện tại", "Current password")}
            value={currentPassword}
            onChange={setCurrentPassword}
            required
            disabled={isSaving}
            showLabel={showLabel}
            hideLabel={hideLabel}
          />
          <PasswordInput
            id="new-password"
            label={tr("Mật khẩu mới", "New password")}
            value={newPassword}
            onChange={setNewPassword}
            minLength={6}
            required
            disabled={isSaving}
            showLabel={showLabel}
            hideLabel={hideLabel}
          />
          <div className="space-y-1">
            <PasswordInput
              id="confirm-password"
              label={tr("Xác nhận mật khẩu mới", "Confirm new password")}
              value={confirmPassword}
              onChange={setConfirmPassword}
              minLength={6}
              required
              disabled={isSaving}
              showLabel={showLabel}
              hideLabel={hideLabel}
            />
            {passwordsMismatch && (
              <p className="text-xs text-destructive">
                {tr(
                  "Mật khẩu xác nhận chưa khớp.",
                  "Passwords do not match yet."
                )}
              </p>
            )}
          </div>

          {statusMsg && (
            <div
              role="status"
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium",
                statusMsg.type === "ok"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/30 bg-destructive/10 text-destructive"
              )}
            >
              {statusMsg.type === "ok" ? (
                <CheckCircle2Icon className="size-4 shrink-0" />
              ) : (
                <AlertCircleIcon className="size-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="pt-2 border-t flex justify-end">
            <Button
              type="submit"
              disabled={isSaving || passwordsMismatch}
              className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {isSaving ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <KeyRoundIcon className="size-4" />
              )}
              <span>{tr("Cập nhật mật khẩu", "Update password")}</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ProfilePage() {
  const { user, isLoading, refreshProfile } = useAuth();
  const { t, tr, locale } = useI18n();
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    if (!file.type.startsWith("image/")) {
      setAvatarError(
        tr("Chỉ chấp nhận file ảnh.", "Only image files are accepted.")
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError(
        tr("Kích thước ảnh tối đa 5MB.", "Maximum image size is 5MB.")
      );
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "avatars");
      const uploaded = await apiClient.upload<{ url: string }>("/upload/file", fd);
      await apiClient.patch("/auth/profile", { avatar: uploaded.url });
      await refreshProfile();
    } catch (err: unknown) {
      setAvatarError(
        err instanceof Error
          ? err.message
          : tr("Upload ảnh đại diện thất bại.", "Failed to upload avatar.")
      );
    } finally {
      setIsUploadingAvatar(false);
      e.target.value = "";
    }
  };

  return (
    <>
      <DashboardHeader breadcrumbs={[{ label: t("nav.profile") }]} />

      <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-5xl mx-auto w-full">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("nav.profile")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {tr(
              "Quản lý thông tin tài khoản, ảnh đại diện và bảo mật đăng nhập.",
              "Manage your account details, avatar, and sign-in security."
            )}
          </p>
        </div>

        {isLoading || !user ? (
          <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
            <Card className="p-6 flex items-center justify-center min-h-64 text-sm text-muted-foreground gap-2">
              <Loader2Icon className="size-4 animate-spin" />
              <span>{t("common.loading")}</span>
            </Card>
            <Card className="p-6 flex items-center justify-center min-h-64 text-sm text-muted-foreground">
              {t("common.loading")}
            </Card>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
            {/* Left column: Identity Summary Card */}
            <Card className="pt-0 gap-0">
              <div className="h-20 bg-gradient-to-r from-purple-600/25 via-indigo-500/20 to-sky-500/20 border-b" />
              <div className="px-5 pb-5">
                <div className="-mt-10 flex items-end justify-between gap-3">
                  <div className="relative">
                    <Avatar className="size-20 ring-4 ring-card shadow-sm text-xl">
                      <AvatarImage
                        src={user.avatar || ""}
                        alt={user.name || user.email}
                      />
                      <AvatarFallback>
                        {getInitials(user.name, user.email)}
                      </AvatarFallback>
                    </Avatar>
                    <label
                      htmlFor="profile-avatar-upload"
                      title={tr("Đổi ảnh đại diện", "Change Avatar")}
                      className="absolute -bottom-1 -right-1 flex size-8 cursor-pointer items-center justify-center rounded-full border bg-card text-foreground shadow-xs hover:bg-muted transition-colors"
                    >
                      {isUploadingAvatar ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <CameraIcon className="size-3.5" />
                      )}
                      <input
                        id="profile-avatar-upload"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={isUploadingAvatar}
                        onChange={handleAvatarChange}
                      />
                    </label>
                  </div>

                  <Badge
                    variant="secondary"
                    className={cn(
                      "mb-1 border",
                      user.isActive !== false
                        ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-muted text-muted-foreground"
                    )}
                  >
                    {user.isActive !== false
                      ? tr("Đang hoạt động", "Active")
                      : tr("Tạm khóa", "Inactive")}
                  </Badge>
                </div>

                <div className="mt-4 space-y-1.5">
                  <h2 className="text-lg font-bold tracking-tight truncate">
                    {user.name || user.email}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">
                      {getRoleLabel(user.role, locale)}
                    </Badge>
                    {user.username && (
                      <span className="text-xs text-muted-foreground truncate">
                        @{user.username}
                      </span>
                    )}
                  </div>
                </div>

                <label
                  htmlFor="profile-avatar-upload"
                  className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium hover:bg-muted transition-colors"
                >
                  {isUploadingAvatar ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <CameraIcon className="size-3.5 text-purple-600" />
                  )}
                  <span>{tr("Đổi ảnh đại diện", "Change Avatar")}</span>
                </label>

                {avatarError && (
                  <p className="mt-2 text-xs text-destructive">{avatarError}</p>
                )}

                <div className="mt-5 pt-4 border-t space-y-3 text-xs">
                  <div className="flex items-start gap-2.5 text-muted-foreground">
                    <MailIcon className="size-4 shrink-0 mt-0.5 text-foreground/70" />
                    <span className="truncate text-foreground">{user.email}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <PhoneIcon className="size-4 shrink-0 text-foreground/70" />
                    <span>{user.phone || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <GraduationCapIcon className="size-4 shrink-0 text-foreground/70" />
                    <span className="truncate">{user.major || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <CalendarIcon className="size-4 shrink-0 text-foreground/70" />
                    <span>
                      {tr("Ngày sinh:", "DOB:")}{" "}
                      {formatLocalizedDate(user.dateOfBirth, locale)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 text-muted-foreground">
                    <ClockIcon className="size-4 shrink-0 text-foreground/70" />
                    <span>
                      {tr("Tham gia:", "Joined:")}{" "}
                      {formatLocalizedDate(user.createdAt, locale)}
                    </span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Right column: Profile & Security Tabs */}
            <Tabs defaultValue="info" className="w-full">
              <TabsList className="grid w-full max-w-md grid-cols-2">
                <TabsTrigger value="info" className="gap-1.5">
                  <UserIcon className="size-4" />
                  <span>{tr("Thông tin cá nhân", "Personal Info")}</span>
                </TabsTrigger>
                <TabsTrigger value="password" className="gap-1.5">
                  <KeyRoundIcon className="size-4" />
                  <span>{tr("Bảo mật & Mật khẩu", "Security & Password")}</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="info" className="mt-4">
                <ProfileInfoForm
                  key={`${user.id}:${user.updatedAt || ""}`}
                  user={user}
                  onUpdated={refreshProfile}
                />
              </TabsContent>

              <TabsContent value="password" className="mt-4">
                <ChangePasswordForm />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </div>
    </>
  );
}
