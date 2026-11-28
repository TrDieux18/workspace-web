"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BellIcon,
  CheckCircle2Icon,
  CompassIcon,
  FileTextIcon,
  KanbanIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/contexts/i18n-context";
import { useOnboarding } from "@/contexts/onboarding-context";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";

interface GuideStep {
  id: string;
  badge: string;
  title: string;
  description: string;
  tips: string[];
  icon: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
}

export function OnboardingGuideDialog() {
  const router = useRouter();
  const { locale } = useI18n();
  const { isOpen, skipGuide, completeGuide } = useOnboarding();
  const { userRole, isAdmin, canSendReminders } = usePermissions();
  const [stepIndex, setStepIndex] = useState(0);

  const steps = useMemo<GuideStep[]>(() => {
    const isVi = locale === "vi";
    const baseSteps: GuideStep[] = [
      {
        id: "welcome",
        badge: isVi ? "Bước 1 • Khởi đầu" : "Step 1 • Getting Started",
        title: isVi
          ? "Chào mừng đến với PTIT Workspace"
          : "Welcome to PTIT Workspace",
        description: isVi
          ? "Không gian làm việc hợp nhất giúp bạn theo dõi công việc học kỳ, lịch thi, tài liệu và thông báo trong bộ môn."
          : "Your unified workspace for semester tasks, exam schedules, documents, and team notifications.",
        tips: isVi
          ? [
              "Dùng bộ chuyển Workspace ở góc trên bên trái để chuyển giữa không gian cá nhân và bộ môn.",
              "Nhấn tổ hợp phím Ctrl/Cmd + K để tìm nhanh công việc hoặc chuyển trang.",
              "Bạn có thể mở lại hướng dẫn này bất kỳ lúc nào qua nút (?) trên thanh tiêu đề.",
            ]
          : [
              "Use the workspace switcher in the top-left sidebar to switch between personal and team workspaces.",
              "Press Ctrl/Cmd + K anytime to quickly search tasks or jump across pages.",
              "Reopen this guide anytime from the (?) button in the header or your profile menu.",
            ],
        icon: <CompassIcon className="size-6 text-purple-600" />,
      },
      {
        id: "tasks",
        badge: isVi ? "Bước 2 • Công việc" : "Step 2 • Tasks & Views",
        title: isVi
          ? "Quản lý công việc trực quan"
          : "Visual Task Management",
        description: isVi
          ? "Theo dõi tiến độ bằng Bảng Kanban, Danh sách, Lịch hạn chót hoặc Dòng thời gian (Timeline)."
          : "Track progress with Kanban Board, List, Deadline Calendar, or Timeline views.",
        tips: isVi
          ? [
              "Kéo thả thẻ công việc giữa các cột để cập nhật trạng thái tức thì.",
              "Vào mục 'Việc của tôi' để lọc nhanh các đầu việc được giao trong hôm nay hoặc sắp quá hạn.",
            ]
          : [
              "Drag and drop task cards across columns to update workflow status immediately.",
              "Visit 'My Tasks' to filter assignments due today or overdue.",
            ],
        icon: <KanbanIcon className="size-6 text-blue-600" />,
        actionLabel: isVi ? "Xem Việc của tôi" : "Open My Tasks",
        actionHref: "/dashboard/my-tasks",
      },
      {
        id: "docs-exams",
        badge: isVi ? "Bước 3 • Tài liệu & Lịch thi" : "Step 3 • Docs & Exams",
        title: isVi
          ? "Kho tài liệu & Lịch coi thi"
          : "Documents & Exam Schedules",
        description: isVi
          ? "Lưu trữ đề thi, tài liệu quy trình theo thư mục và theo dõi lịch phân công coi thi tập trung."
          : "Organize exam banks and procedure docs by folder and track proctoring schedules.",
        tips: isVi
          ? [
              "Tạo thư mục theo môn học hoặc kỳ thi để phân loại đề và tài liệu chia sẻ.",
              "Truy cập mục Lịch thi để xem lịch phân công và xuất/kiểm tra dữ liệu.",
            ]
          : [
              "Organize folders by course or semester to keep shared materials structured.",
              "Open Exam Schedules to review assigned proctoring slots.",
            ],
        icon: <FileTextIcon className="size-6 text-emerald-600" />,
        actionLabel: isVi ? "Mở Lịch thi" : "Open Exam Schedules",
        actionHref: "/dashboard/exam-schedules",
      },
      {
        id: "notifications",
        badge: isVi ? "Bước 4 • Thông báo" : "Step 4 • Notifications",
        title: isVi
          ? "Cập nhật thông báo thời gian thực"
          : "Real-Time Notifications & Inbox",
        description: isVi
          ? "Nhận thông báo tức thì khi có công việc mới, bình luận hoặc nhắc nhở hạn chót."
          : "Receive instant alerts when you are assigned a task, mentioned, or reminded of deadlines.",
        tips: isVi
          ? [
              "Kiểm tra biểu tượng chuông ở góc trên bên phải hoặc vào Hộp thư đến để xem toàn bộ thông báo.",
              "Tùy chỉnh kênh nhận Email/In-app trong Hồ sơ hoặc Cài đặt thông báo.",
            ]
          : [
              "Use the bell icon in the header or open Inbox to review unread notifications.",
              "Customize email and in-app notification preferences in your Profile/Settings.",
            ],
        icon: <BellIcon className="size-6 text-amber-500" />,
        actionLabel: isVi ? "Mở Hộp thư đến" : "Open Inbox",
        actionHref: "/dashboard/inbox",
      },
    ];

    if (isAdmin || canSendReminders) {
      baseSteps.push({
        id: "permissions",
        badge: isVi ? "Bước 5 • Quản trị & Phân quyền" : "Step 5 • Roles & Admin",
        title: isVi
          ? `Quyền hạn vai trò ${userRole || "Quản lý"}`
          : `${userRole || "Manager"} Role Capabilities`,
        description: isVi
          ? "Tài khoản của bạn có quyền điều phối hoạt động học kỳ, gửi nhắc nhở và quản trị theo cấp bậc."
          : "Your role grants additional capabilities for coordinating semesters, reminders, and governance.",
        tips: isVi
          ? [
              "Trong mục Hộp thư đến, bạn có thể gửi nhắc nhở kèm email tới thành viên trong workspace.",
              ...(isAdmin
                ? [
                    "Bạn có quyền quản lý Người dùng, Học kỳ và Tác vụ định kỳ trong nhóm Quản trị bên trái.",
                  ]
                : []),
            ]
          : [
              "Use 'Send Reminder' inside Inbox to notify workspace members in-app and via email.",
              ...(isAdmin
                ? [
                    "Access Users, Semesters, and Scheduled Jobs under Settings & Admin in the sidebar.",
                  ]
                : []),
            ],
        icon: <ShieldCheckIcon className="size-6 text-rose-600" />,
      });
    }

    return baseSteps;
  }, [locale, userRole, isAdmin, canSendReminders]);

  const safeIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const currentStep = steps[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === steps.length - 1;
  const isVi = locale === "vi";

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setStepIndex(0);
      skipGuide();
    }
  };

  const handleSkip = () => {
    setStepIndex(0);
    skipGuide();
  };

  const handleFinish = () => {
    setStepIndex(0);
    completeGuide();
  };

  const handleQuickAction = (href: string) => {
    setStepIndex(0);
    completeGuide();
    router.push(href);
  };

  if (!currentStep) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg p-6 gap-5">
        <DialogHeader className="space-y-3">
          <div className="flex items-center justify-between gap-2 pr-6">
            <Badge
              variant="secondary"
              className="gap-1.5 text-[11px] font-semibold"
            >
              <SparklesIcon className="size-3 text-purple-600" />
              {currentStep.badge}
            </Badge>
            <span className="text-xs font-medium text-muted-foreground">
              {safeIndex + 1} / {steps.length}
            </span>
          </div>

          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-purple-600 transition-all duration-200"
              style={{ width: `${((safeIndex + 1) / steps.length) * 100}%` }}
            />
          </div>

          <div className="flex items-start gap-3 pt-1">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted/70 border">
              {currentStep.icon}
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-lg font-bold">
                {currentStep.title}
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm leading-relaxed">
                {currentStep.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-2.5 rounded-xl border bg-muted/30 p-3.5">
          {currentStep.tips.map((tip, idx) => (
            <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm">
              <CheckCircle2Icon className="size-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="text-foreground/90 leading-relaxed">{tip}</span>
            </div>
          ))}

          {currentStep.actionLabel && currentStep.actionHref && (
            <div className="pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickAction(currentStep.actionHref!)}
                className="h-7 text-xs gap-1.5"
              >
                <span>{currentStep.actionLabel}</span>
                <ArrowRightIcon className="size-3" />
              </Button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5">
          {steps.map((step, idx) => (
            <button
              key={step.id}
              type="button"
              aria-label={`${isVi ? "Bước" : "Step"} ${idx + 1}`}
              onClick={() => setStepIndex(idx)}
              className={cn(
                "h-2 rounded-full transition-all cursor-pointer",
                idx === safeIndex
                  ? "w-6 bg-purple-600"
                  : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50"
              )}
            />
          ))}
        </div>

        <DialogFooter className="-mx-6 -mb-6 px-6 py-4 flex-row items-center justify-between sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSkip}
            className="text-muted-foreground hover:text-foreground"
          >
            {isVi ? "Bỏ qua" : "Skip"}
          </Button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="gap-1"
              >
                <ArrowLeftIcon className="size-3.5" />
                <span>{isVi ? "Quay lại" : "Back"}</span>
              </Button>
            )}

            {isLast ? (
              <Button
                type="button"
                size="sm"
                onClick={handleFinish}
                className="bg-purple-600 hover:bg-purple-700 text-white gap-1"
              >
                <span>{isVi ? "Bắt đầu ngay" : "Get Started"}</span>
                <CheckCircle2Icon className="size-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
                }
                className="bg-purple-600 hover:bg-purple-700 text-white gap-1"
              >
                <span>{isVi ? "Tiếp theo" : "Next"}</span>
                <ArrowRightIcon className="size-3.5" />
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
