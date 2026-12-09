import { describe, expect, it } from "vitest";
import { resolveNotificationCta } from "./notification-cta";

const base = {
  id: "n-1",
  title: "Notice",
  isRead: false,
  createdAt: new Date().toISOString(),
};

describe("resolveNotificationCta", () => {
  it("routes task_mention and task_comment directly to task comments tab with highlight", () => {
    const cta = resolveNotificationCta({
      ...base,
      type: "task_mention",
      data: {
        workspaceId: "ws-2",
        activityId: "act-9",
        commentId: "cmt-4",
      },
    });

    expect(cta).toEqual({
      href: "/dashboard?taskId=act-9&tab=comments&commentId=cmt-4",
      workspaceId: "ws-2",
      label: "Xem bình luận",
    });
  });

  it("routes chat_mention to workspace chat with messageId highlight", () => {
    const cta = resolveNotificationCta({
      ...base,
      type: "chat_mention",
      data: {
        workspaceId: "ws-1",
        messageId: "msg-77",
      },
    });

    expect(cta).toEqual({
      href: "/dashboard/chat?messageId=msg-77",
      workspaceId: "ws-1",
      label: "Mở phòng chat",
    });
  });

  it("routes task_assigned, exam_reminder, workspace_request_join, and security accurately", () => {
    expect(
      resolveNotificationCta({
        ...base,
        type: "task_assigned",
        data: { workspaceId: "ws-1", activityId: "act-2" },
      })?.href
    ).toBe("/dashboard?taskId=act-2&tab=details");

    expect(
      resolveNotificationCta({
        ...base,
        type: "exam_reminder",
        data: {},
      })?.href
    ).toBe("/dashboard/exam-schedules");

    expect(
      resolveNotificationCta({
        ...base,
        type: "workspace_request_join",
        data: { workspaceId: "ws-3" },
      })?.href
    ).toBe("/dashboard/members");

    expect(
      resolveNotificationCta({
        ...base,
        type: "security",
        data: {},
      })?.href
    ).toBe("/dashboard/profile");
  });

  it("blocks external or protocol-relative fallback URLs (open-redirect defense)", () => {
    expect(
      resolveNotificationCta({
        ...base,
        type: "custom_notice",
        data: { actionPath: "https://evil.example/phish" },
      })
    ).toBeNull();

    expect(
      resolveNotificationCta({
        ...base,
        type: "custom_notice",
        data: { actionPath: "//evil.example" },
      })
    ).toBeNull();

    expect(
      resolveNotificationCta({
        ...base,
        type: "custom_notice",
        data: { actionPath: "/dashboard/docs" },
      })?.href
    ).toBe("/dashboard/docs");
  });
});
