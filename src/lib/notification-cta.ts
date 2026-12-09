export interface NotificationRecord {
  id: string;
  title: string;
  message?: string | null;
  type: string;
  isRead: boolean;
  createdAt: string;
  data?: Record<string, unknown> | null;
}

export interface NotificationCta {
  href: string;
  workspaceId?: string;
  label: string;
}

type Translator = (vi: string, en: string) => string;

const defaultTr: Translator = (vi) => vi;

function readString(
  data: Record<string, unknown> | null | undefined,
  key: string
): string | undefined {
  const val = data?.[key];
  return typeof val === "string" && val.trim() ? val.trim() : undefined;
}

/** Validates internal navigation paths to block open-redirect URLs. */
function sanitizeInternalPath(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/dashboard")) return undefined;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return undefined;
  return trimmed;
}

export function resolveNotificationCta(
  notification: NotificationRecord,
  tr: Translator = defaultTr
): NotificationCta | null {
  const data = notification.data;
  const workspaceId = readString(data, "workspaceId");
  const activityId = readString(data, "activityId");
  const commentId = readString(data, "commentId");
  const messageId = readString(data, "messageId");
  const dataLabel = readString(data, "actionLabel");
  const safeFallback = sanitizeInternalPath(
    readString(data, "actionPath") || readString(data, "uri")
  );

  switch (notification.type) {
    case "task_mention":
    case "task_comment": {
      if (activityId) {
        const params = new URLSearchParams({
          taskId: activityId,
          tab: "comments",
        });
        if (commentId) params.set("commentId", commentId);
        return {
          href: `/dashboard?${params.toString()}`,
          workspaceId,
          label: dataLabel || tr("Xem bình luận", "View comment"),
        };
      }
      break;
    }

    case "task_assigned":
    case "task_due":
    case "task_overdue":
    case "reminder": {
      if (activityId) {
        const params = new URLSearchParams({
          taskId: activityId,
          tab: "details",
        });
        return {
          href: `/dashboard?${params.toString()}`,
          workspaceId,
          label: dataLabel || tr("Mở công việc", "Open task"),
        };
      }
      if (notification.type === "task_due" || notification.type === "task_overdue") {
        return {
          href: safeFallback || "/dashboard/my-tasks",
          workspaceId,
          label: dataLabel || tr("Xem việc của tôi", "Open My Tasks"),
        };
      }
      break;
    }

    case "chat_mention": {
      const href = messageId
        ? `/dashboard/chat?messageId=${encodeURIComponent(messageId)}`
        : "/dashboard/chat";
      return {
        href,
        workspaceId,
        label: dataLabel || tr("Mở phòng chat", "Open chat"),
      };
    }

    case "exam_reminder":
      return {
        href: "/dashboard/exam-schedules",
        workspaceId,
        label: dataLabel || tr("Xem lịch thi", "View exams"),
      };

    case "workspace_request_join":
      return {
        href: "/dashboard/members",
        workspaceId,
        label: dataLabel || tr("Duyệt thành viên", "Review members"),
      };

    case "workspace_invite":
    case "workspace_request_accepted":
      return {
        href: safeFallback || "/dashboard",
        workspaceId,
        label: dataLabel || tr("Mở workspace", "Open workspace"),
      };

    case "security":
      return {
        href: "/dashboard/profile",
        label: dataLabel || tr("Kiểm tra bảo mật", "Security settings"),
      };

    case "weekly_digest":
      return {
        href: "/dashboard/my-tasks",
        workspaceId,
        label: dataLabel || tr("Mở Việc của tôi", "Open My Tasks"),
      };

    default:
      break;
  }

  if (safeFallback) {
    return {
      href: safeFallback,
      workspaceId,
      label: dataLabel || tr("Xem chi tiết", "View details"),
    };
  }

  return null;
}
