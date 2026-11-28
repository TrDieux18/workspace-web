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
import { CameraIcon, CheckIcon, KeyRoundIcon, Loader2Icon, SaveIcon, UserIcon } from "lucide-react";

const ROLE_LABELS: Record<string, string> = {
  SUPERADMIN: "Super Admin",
  CNBM: "Chủ nhiệm bộ môn",
  TM: "Trưởng môn",
  GV: "Giảng viên",
};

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

function formatDisplayDate(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("vi-VN");
}

function ProfileInfoForm({
  user,
  onUpdated,
}: {
  user: User;
  onUpdated: () => Promise<void>;
}) {
  const { tr, locale } = useI18n();
  const [name, setName] = useState(user.name || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [major, setMajor] = useState(user.major || "");
  const [dateOfBirth, setDateOfBirth] = useState(toDateInputValue(user.dateOfBirth));
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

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
      setStatusMsg({ type: "ok", text: "Đã cập nhật thông tin cá nhân." });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Cập nhật thất bại.";
      setStatusMsg({ type: "err", text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tr("Thông tin cá nhân", "Personal Information")}</CardTitle>
        <CardDescription>
          {tr(
            "Cập nhật thông tin liên hệ và chuyên môn của tài khoản.",
            "Update your contact details and academic specialization."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email</Label>
              <Input id="profile-email" value={user.email} disabled />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-username">{tr("Tên đăng nhập", "Username")}</Label>
              <Input id="profile-username" value={user.username || "-"} disabled />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">{tr("Họ và tên", "Full Name")}</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr("Nhập họ và tên", "Enter full name")}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">{tr("Số điện thoại", "Phone")}</Label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xx xxx xxx"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-major">{tr("Chuyên ngành", "Major / Field")}</Label>
              <Input
                id="profile-major"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder={tr("VD: Lập trình Web", "e.g., Web Engineering")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-dob">{tr("Ngày sinh", "Date of Birth")}</Label>
              <Input
                id="profile-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground sm:grid-cols-2">
            <div>
              {tr("Ngày tạo tài khoản:", "Created at:")}{" "}
              {user.createdAt
                ? new Date(user.createdAt).toLocaleDateString(
                    locale === "vi" ? "vi-VN" : "en-US"
                  )
                : "-"}
            </div>
            <div>
              {tr("Cập nhật lần cuối:", "Last updated:")}{" "}
              {user.updatedAt
                ? new Date(user.updatedAt).toLocaleDateString(
                    locale === "vi" ? "vi-VN" : "en-US"
                  )
                : "-"}
            </div>
          </div>

          {statusMsg && (
            <p
              className={
                statusMsg.type === "ok"
                  ? "text-sm text-emerald-600 flex items-center gap-1.5"
                  : "text-sm text-destructive"
              }
            >
              {statusMsg.type === "ok" && <CheckIcon className="size-4" />}
              {statusMsg.text}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={isSaving}>
              {isSaving ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SaveIcon className="size-4" />
              )}
              <span>Lưu thay đổi</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ChangePasswordForm() {
  const { tr } = useI18n();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (newPassword.length < 6) {
      setStatusMsg({ type: "err", text: "Mật khẩu mới phải có ít nhất 6 ký tự." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: "err", text: "Xác nhận mật khẩu mới không khớp." });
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
      setStatusMsg({ type: "ok", text: "Đổi mật khẩu thành công." });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Đổi mật khẩu thất bại.";
      setStatusMsg({ type: "err", text: msg });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Đổi mật khẩu</CardTitle>
        <CardDescription>
          Nhập mật khẩu hiện tại và mật khẩu mới (tối thiểu 6 ký tự).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Mật khẩu hiện tại</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-password">Mật khẩu mới</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Xác nhận mật khẩu mới</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          {statusMsg && (
            <p
              className={
                statusMsg.type === "ok"
                  ? "text-sm text-emerald-600 flex items-center gap-1.5"
                  : "text-sm text-destructive"
              }
            >
              {statusMsg.type === "ok" && <CheckIcon className="size-4" />}
              {statusMsg.text}
            </p>
          )}

          <Button type="submit" disabled={isSaving}>
            {isSaving ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <KeyRoundIcon className="size-4" />
            )}
            <span>Cập nhật mật khẩu</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ProfilePage() {
  const { user, isLoading, refreshProfile } = useAuth();
  const { t, tr } = useI18n();
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    if (!file.type.startsWith("image/")) {
      setAvatarError("Chỉ chấp nhận file ảnh.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAvatarError("Kích thước ảnh tối đa 5MB.");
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
      setAvatarError(err instanceof Error ? err.message : "Upload ảnh đại diện thất bại.");
    } finally {
      setIsUploadingAvatar(false);
      e.target.value = "";
    }
  };

  return (
    <>
        <DashboardHeader breadcrumbs={[{ label: t("nav.profile") }]} />

        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 max-w-4xl mx-auto w-full">
          {isLoading || !user ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground p-6">
              <Loader2Icon className="size-4 animate-spin" />
              <span>{t("common.loading")}</span>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 shadow-xs">
                <Avatar className="size-16 text-lg">
                  <AvatarImage src={user.avatar || ""} alt={user.name || user.email} />
                  <AvatarFallback>{getInitials(user.name, user.email)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight truncate">
                      {user.name || user.email}
                    </h1>
                    <Badge variant="secondary">
                      {ROLE_LABELS[user.role] || user.role}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                  {avatarError && (
                    <p className="text-xs text-destructive">{avatarError}</p>
                  )}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">
                  {isUploadingAvatar ? (
                    <Loader2Icon className="size-3.5 animate-spin" />
                  ) : (
                    <CameraIcon className="size-3.5" />
                  )}
                  <span>{tr("Đổi ảnh đại diện", "Change Avatar")}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isUploadingAvatar}
                    onChange={handleAvatarChange}
                  />
                </label>
              </div>

              <Tabs defaultValue="info" className="w-full">
                <TabsList>
                  <TabsTrigger value="info">
                    <UserIcon className="size-4" />
                    <span>{tr("Thông tin cá nhân", "Personal Info")}</span>
                  </TabsTrigger>
                  <TabsTrigger value="password">
                    <KeyRoundIcon className="size-4" />
                    <span>{tr("Đổi mật khẩu", "Change Password")}</span>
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
            </>
          )}
        </div>
    </>
  );
}
