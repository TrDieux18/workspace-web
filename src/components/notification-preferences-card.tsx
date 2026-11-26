"use client";

import React, { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { BellRingIcon, CheckIcon, Loader2Icon, MailIcon, SaveIcon } from "lucide-react";

type PreferenceType =
  | "task_assigned"
  | "task_comment"
  | "task_due"
  | "workspace_member"
  | "weekly_newsletter"
  | "security";

interface PreferenceRow {
  type: PreferenceType;
  enabled: boolean;
}

const PREF_META: Record<
  PreferenceType,
  { title: string; description: string }
> = {
  task_assigned: {
    title: "Giao việc mới",
    description: "Nhận thông báo & email khi bạn được phân công thực hiện công việc.",
  },
  task_comment: {
    title: "Bình luận & Trao đổi",
    description: "Nhận thông báo & email khi có bình luận mới trên công việc bạn tham gia/theo dõi.",
  },
  task_due: {
    title: "Nhắc hạn chót & Quá hạn",
    description: "Cron tự động & nhắc nhở gửi thông báo + email trước hạn 24h hoặc khi quá hạn.",
  },
  workspace_member: {
    title: "Thành viên Workspace",
    description: "Thông báo lời mời, duyệt yêu cầu và thay đổi vai trò thành viên.",
  },
  weekly_newsletter: {
    title: "Tổng hợp định kỳ",
    description: "Báo cáo tóm tắt tiến độ công việc hàng tuần qua email.",
  },
  security: {
    title: "Bảo mật tài khoản",
    description: "Cảnh báo đăng nhập và thay đổi mật khẩu.",
  },
};

export function NotificationPreferencesCard() {
  const [preferences, setPreferences] = useState<PreferenceRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await apiClient.get<PreferenceRow[]>(
          "/notifications/preferences"
        );
        if (!cancelled) {
          setPreferences(data || []);
        }
      } catch (err) {
        console.error("Lỗi khi tải cấu hình thông báo:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const togglePreference = (type: PreferenceType) => {
    setPreferences((prev) =>
      prev.map((item) =>
        item.type === type ? { ...item, enabled: !item.enabled } : item
      )
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updated = await apiClient.patch<PreferenceRow[]>(
        "/notifications/preferences",
        { preferences }
      );
      setPreferences(updated || preferences);
      setSavedOk(true);
      setTimeout(() => setSavedOk(false), 2000);
    } catch (err) {
      console.error("Lỗi khi lưu cấu hình thông báo:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border bg-card p-4 md:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
            <BellRingIcon className="size-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">
              Thông báo & Nhận Email (Resend)
            </h3>
            <p className="text-xs text-muted-foreground">
              Tùy chỉnh các sự kiện gửi thông báo trong hộp thư đến và qua email cá nhân.
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleSave}
          disabled={isSaving || isLoading}
          className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white self-start sm:self-auto"
        >
          {isSaving ? (
            <Loader2Icon className="size-3.5 animate-spin" />
          ) : savedOk ? (
            <CheckIcon className="size-3.5 text-emerald-300" />
          ) : (
            <SaveIcon className="size-3.5" />
          )}
          <span>{savedOk ? "Đã lưu" : "Lưu tùy chọn"}</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="py-6 flex justify-center">
          <Loader2Icon className="size-5 animate-spin text-purple-600" />
        </div>
      ) : (
        <div className="divide-y divide-border/60 rounded-xl border bg-muted/10">
          {preferences.map((pref) => {
            const meta = PREF_META[pref.type];
            return (
              <label
                key={pref.type}
                className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <span>{meta?.title || pref.type}</span>
                    <MailIcon className="size-3 text-muted-foreground" />
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {meta?.description}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={pref.enabled}
                  onChange={() => togglePreference(pref.type)}
                  className="size-4 accent-purple-600 cursor-pointer shrink-0"
                />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
