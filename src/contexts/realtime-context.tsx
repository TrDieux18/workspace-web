"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import { useFeedback } from "@/contexts/feedback-context";
import { useI18n } from "@/contexts/i18n-context";
import { useWorkspace } from "@/contexts/workspace-context";
import {
  resolveNotificationCta,
  type NotificationRecord,
} from "@/lib/notification-cta";

export const HEARTBEAT_INTERVAL_MS = 25_000;

export interface WorkspaceActivityEventPayload {
  action: "created" | "updated" | "moved" | "deleted" | "commented";
  activityId: string;
  workspaceId: string;
  actorId: string;
  commentId?: string;
}

export interface ChatUserSummary {
  id: string;
  name?: string | null;
  username?: string | null;
  email: string;
  avatar?: string | null;
}

export interface ChatImageAttachment {
  url: string;
  name?: string;
  mimeType?: string;
  size?: number;
}

export interface ChatTaskReference {
  id: string;
  name: string;
  priority: string | null;
  status: string;
  stageTitle: string | null;
  stageColor: string | null;
}

export interface WorkspaceChatMetadata {
  images?: ChatImageAttachment[];
  taskRefs?: ChatTaskReference[];
}

export type SendChatMessagePayload =
  | string
  | {
      content?: string;
      attachments?: ChatImageAttachment[];
      taskIds?: string[];
    };

export interface WorkspaceChatMessage {
  id: string;
  workspaceId: string;
  userId: string;
  content: string;
  metadata?: WorkspaceChatMetadata | null;
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
  user: ChatUserSummary;
}

export interface WorkspaceChatEventPayload {
  action: "created" | "deleted" | "pinned";
  workspaceId: string;
  messageId: string;
  isPinned?: boolean;
  message?: WorkspaceChatMessage;
}

export interface ChatTypingEventPayload {
  workspaceId: string;
  userId: string;
  isTyping: boolean;
}

export interface WorkspacePresenceEventPayload {
  workspaceId: string;
  userId: string;
  status: "online" | "offline";
  lastSeenAt: string;
  onlineUserIds: string[];
}

interface RealtimeTicketResponse {
  ticket: string;
  expiresInSeconds: number;
  wsUrl: string;
}

interface WorkspaceSnapshotResponse {
  ok: boolean;
  onlineUserIds?: string[];
  lastSeenByUserId?: Record<string, string>;
}

interface RealtimeContextType {
  isLive: boolean;
  onlineUserIds: string[];
  lastSeenByUserId: Record<string, string>;
  notifications: NotificationRecord[];
  unreadCount: number;
  unreadChatCount: number;
  refreshNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
  clearUnreadChat: () => void;
  navigateToNotification: (notification: NotificationRecord) => Promise<void>;
  sendChatMessage: (
    workspaceId: string,
    payload: SendChatMessagePayload
  ) => Promise<WorkspaceChatMessage>;
  deleteChatMessage: (workspaceId: string, messageId: string) => Promise<void>;
  togglePinChatMessage: (
    workspaceId: string,
    messageId: string,
    isPinned?: boolean
  ) => Promise<WorkspaceChatMessage>;
  emitTyping: (workspaceId: string, isTyping: boolean) => void;
  subscribeChat: (handler: (evt: WorkspaceChatEventPayload) => void) => () => void;
  subscribeTyping: (handler: (evt: ChatTypingEventPayload) => void) => () => void;
  subscribeActivity: (
    handler: (evt: WorkspaceActivityEventPayload) => void
  ) => () => void;
}

const RealtimeContext = createContext<RealtimeContextType | null>(null);

async function fetchWsTicket(): Promise<RealtimeTicketResponse> {
  const res = await fetch("/api/realtime/ticket", {
    method: "POST",
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error("Could not acquire WebSocket ticket");
  }
  return (await res.json()) as RealtimeTicketResponse;
}

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const { currentWorkspace, selectWorkspaceById } = useWorkspace();
  const { toast } = useFeedback();
  const { tr } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  const currentUserId = user?.id;
  const workspaceId = currentWorkspace?.id;

  const [isLive, setIsLive] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [lastSeenByUserId, setLastSeenByUserId] = useState<Record<string, string>>(
    {}
  );
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const socketRef = useRef<Socket | null>(null);
  const activeWorkspaceRef = useRef<string | undefined>(workspaceId);
  const pathnameRef = useRef(pathname);
  const currentUserIdRef = useRef(currentUserId);
  const notificationsRef = useRef<NotificationRecord[]>(notifications);
  const chatListenersRef = useRef<Set<(evt: WorkspaceChatEventPayload) => void>>(
    new Set()
  );
  const typingListenersRef = useRef<Set<(evt: ChatTypingEventPayload) => void>>(
    new Set()
  );
  const activityListenersRef = useRef<
    Set<(evt: WorkspaceActivityEventPayload) => void>
  >(new Set());

  useEffect(() => {
    activeWorkspaceRef.current = workspaceId;
  }, [workspaceId]);

  useEffect(() => {
    pathnameRef.current = pathname;
    if (pathname === "/dashboard/chat") {
      const id = requestAnimationFrame(() => setUnreadChatCount(0));
      return () => cancelAnimationFrame(id);
    }
  }, [pathname]);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await apiClient.get<{
        items: NotificationRecord[];
        unreadCount: number;
      }>("/notifications");
      setNotifications(data?.items || []);
      setUnreadCount(data?.unreadCount || 0);
    } catch {
      // Ignore transient notification fetch failures
    }
  }, [isAuthenticated]);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await apiClient.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignored
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await apiClient.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignored
    }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      await apiClient.delete(`/notifications/${id}`);
      const target = notificationsRef.current.find((item) => item.id === id);
      setNotifications((prev) => prev.filter((item) => item.id !== id));
      if (target && !target.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch {
      // Ignored
    }
  }, []);

  const clearAllNotifications = useCallback(async () => {
    await apiClient.patch("/notifications/clear-all");
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const navigateToNotification = useCallback(
    async (notification: NotificationRecord) => {
      if (!notification.isRead) {
        void markAsRead(notification.id);
      }

      const cta = resolveNotificationCta(notification, tr);
      if (!cta) return;

      if (cta.workspaceId && cta.workspaceId !== activeWorkspaceRef.current) {
        selectWorkspaceById(cta.workspaceId);
      }
      router.push(cta.href);
    },
    [markAsRead, router, selectWorkspaceById, tr]
  );

  const navigateRef = useRef(navigateToNotification);
  useEffect(() => {
    navigateRef.current = navigateToNotification;
  }, [navigateToNotification]);

  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const trRef = useRef(tr);
  useEffect(() => {
    trRef.current = tr;
  }, [tr]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void refreshNotifications();
    });
    const fallbackTimer = setInterval(() => {
      void refreshNotifications();
    }, 300_000);
    return () => {
      cancelAnimationFrame(id);
      clearInterval(fallbackTimer);
    };
  }, [refreshNotifications]);

  // Persistent single WebSocket connection for the authenticated session
  useEffect(() => {
    if (!isAuthenticated || !currentUserId) {
      return;
    }

    let disposed = false;
    let activeSocket: Socket | null = null;

    const sendHeartbeatIfActive = () => {
      const wsId = activeWorkspaceRef.current;
      if (
        !activeSocket?.connected ||
        !wsId ||
        (typeof document !== "undefined" &&
          document.visibilityState !== "visible") ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        return;
      }
      activeSocket.emit("presence:ping", { workspaceId: wsId });
    };

    const joinWorkspaceRoom = (wsId: string) => {
      if (!activeSocket?.connected || !wsId) return;
      activeSocket.emit(
        "workspace:join",
        { workspaceId: wsId },
        (ack?: WorkspaceSnapshotResponse) => {
          if (disposed || !ack?.ok) return;
          if (Array.isArray(ack.onlineUserIds)) {
            setOnlineUserIds(ack.onlineUserIds);
          }
          if (ack.lastSeenByUserId) {
            setLastSeenByUserId(ack.lastSeenByUserId);
          }
        }
      );
    };

    const connectSocket = async () => {
      try {
        const initialTicket = await fetchWsTicket();
        if (disposed) return;

        let initialPendingTicket: string | null = initialTicket.ticket;
        const socket = io(`${initialTicket.wsUrl}/realtime`, {
          transports: ["websocket", "polling"],
          reconnection: true,
          reconnectionDelay: 1500,
          reconnectionDelayMax: 10000,
          auth: (cb) => {
            if (initialPendingTicket) {
              const ticket = initialPendingTicket;
              initialPendingTicket = null;
              cb({ ticket });
              return;
            }
            fetchWsTicket()
              .then((res) => cb({ ticket: res.ticket }))
              .catch(() => cb({ ticket: "" }));
          },
        });

        activeSocket = socket;
        socketRef.current = socket;

        socket.on("connect", () => {
          if (disposed) return;
          setIsLive(true);
          if (activeWorkspaceRef.current) {
            joinWorkspaceRoom(activeWorkspaceRef.current);
          }
        });

        socket.on("disconnect", () => {
          if (!disposed) {
            setIsLive(false);
          }
        });

        socket.on("notification:new", (incoming: NotificationRecord) => {
          if (disposed || !incoming?.id) return;
          setNotifications((prev) => {
            if (prev.some((item) => item.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 50);
          });
          if (!incoming.isRead) {
            setUnreadCount((prev) => prev + 1);
          }
          const cta = resolveNotificationCta(incoming, trRef.current);
          toastRef.current.info(
            incoming.title,
            cta
              ? {
                  label: cta.label,
                  onClick: () => void navigateRef.current(incoming),
                }
              : undefined
          );
        });

        socket.on("activity:changed", (payload: WorkspaceActivityEventPayload) => {
          if (disposed || !payload) return;
          for (const listener of activityListenersRef.current) {
            listener(payload);
          }
          if (
            payload.actorId &&
            payload.actorId !== currentUserIdRef.current &&
            typeof window !== "undefined"
          ) {
            window.dispatchEvent(
              new CustomEvent("ptit:activity-changed", { detail: payload })
            );
          }
        });

        socket.on("chat:message", (payload: WorkspaceChatEventPayload) => {
          if (disposed || !payload) return;
          for (const listener of chatListenersRef.current) {
            listener(payload);
          }
          const senderId = payload.message?.userId;
          if (
            payload.workspaceId === activeWorkspaceRef.current &&
            senderId &&
            senderId !== currentUserIdRef.current &&
            pathnameRef.current !== "/dashboard/chat"
          ) {
            setUnreadChatCount((prev) => prev + 1);
          }
        });

        socket.on("chat:deleted", (payload: WorkspaceChatEventPayload) => {
          if (disposed || !payload) return;
          for (const listener of chatListenersRef.current) {
            listener(payload);
          }
        });

        socket.on("chat:pinned", (payload: WorkspaceChatEventPayload) => {
          if (disposed || !payload) return;
          for (const listener of chatListenersRef.current) {
            listener(payload);
          }
        });

        socket.on("chat:typing", (payload: ChatTypingEventPayload) => {
          if (disposed || !payload) return;
          for (const listener of typingListenersRef.current) {
            listener(payload);
          }
        });

        socket.on("presence:updated", (payload: WorkspacePresenceEventPayload) => {
          if (disposed || !payload) return;
          if (payload.workspaceId !== activeWorkspaceRef.current) return;
          if (Array.isArray(payload.onlineUserIds)) {
            setOnlineUserIds(payload.onlineUserIds);
          }
          if (payload.userId && payload.lastSeenAt) {
            setLastSeenByUserId((prev) => ({
              ...prev,
              [payload.userId]: payload.lastSeenAt,
            }));
          }
        });
      } catch {
        if (!disposed) setIsLive(false);
      }
    };

    void connectSocket();

    // Facebook Ping-Heart: periodic ping + immediate ping on tab focus/online
    const heartbeatTimer = setInterval(
      sendHeartbeatIfActive,
      HEARTBEAT_INTERVAL_MS
    );

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendHeartbeatIfActive();
      }
    };
    const handleOnline = () => {
      if (activeSocket && !activeSocket.connected) {
        activeSocket.connect();
      } else {
        sendHeartbeatIfActive();
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }
    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
    }

    return () => {
      disposed = true;
      setIsLive(false);
      clearInterval(heartbeatTimer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
      }
      if (activeSocket) {
        activeSocket.disconnect();
        if (socketRef.current === activeSocket) {
          socketRef.current = null;
        }
      }
    };
  }, [isAuthenticated, currentUserId]);

  // Switch Socket.IO workspace room & load persistent unread chat count when workspace changes
  useEffect(() => {
    if (!isAuthenticated || !workspaceId) return;
    let cancelled = false;

    const loadUnread = async () => {
      if (pathnameRef.current === "/dashboard/chat") {
        setUnreadChatCount(0);
        return;
      }
      try {
        const res = await apiClient.get<{ unreadCount: number }>(
          `/workspaces/${workspaceId}/chat/unread-count`
        );
        if (!cancelled) {
          setUnreadChatCount(res?.unreadCount || 0);
        }
      } catch {
        // Ignored
      }
    };
    void loadUnread();

    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit(
        "workspace:join",
        { workspaceId },
        (ack?: WorkspaceSnapshotResponse) => {
          if (cancelled || !ack?.ok) return;
          if (Array.isArray(ack.onlineUserIds)) {
            setOnlineUserIds(ack.onlineUserIds);
          }
          if (ack.lastSeenByUserId) {
            setLastSeenByUserId(ack.lastSeenByUserId);
          }
        }
      );
    }

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, workspaceId]);

  const clearUnreadChat = useCallback(() => {
    setUnreadChatCount(0);
    const wsId = activeWorkspaceRef.current;
    if (!wsId || !isAuthenticated) return;

    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit("chat:read", { workspaceId: wsId });
    } else {
      void apiClient
        .post(`/workspaces/${wsId}/chat/read`)
        .catch(() => undefined);
    }
  }, [isAuthenticated]);

  const sendChatMessage = useCallback(
    async (targetWorkspaceId: string, rawPayload: SendChatMessagePayload) => {
      const normalized =
        typeof rawPayload === "string"
          ? { content: rawPayload }
          : {
              content: rawPayload.content ?? "",
              ...(rawPayload.attachments?.length
                ? { attachments: rawPayload.attachments }
                : {}),
              ...(rawPayload.taskIds?.length
                ? { taskIds: rawPayload.taskIds }
                : {}),
            };

      const socket = socketRef.current;
      if (socket?.connected) {
        return new Promise<WorkspaceChatMessage>((resolve, reject) => {
          socket.emit(
            "chat:send",
            { workspaceId: targetWorkspaceId, ...normalized },
            (ack?: {
              ok?: boolean;
              message?: WorkspaceChatMessage;
              error?: string;
            }) => {
              if (ack?.ok && ack.message) {
                resolve(ack.message);
              } else {
                reject(
                  new Error(ack?.error || "Không thể gửi tin nhắn qua WebSocket")
                );
              }
            }
          );
        }).catch(() =>
          apiClient.post<WorkspaceChatMessage>(
            `/workspaces/${targetWorkspaceId}/chat/messages`,
            normalized
          )
        );
      }

      return apiClient.post<WorkspaceChatMessage>(
        `/workspaces/${targetWorkspaceId}/chat/messages`,
        normalized
      );
    },
    []
  );

  const deleteChatMessage = useCallback(
    async (targetWorkspaceId: string, messageId: string) => {
      const socket = socketRef.current;
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit(
            "chat:delete",
            { workspaceId: targetWorkspaceId, messageId },
            (ack?: { ok?: boolean }) => {
              if (ack?.ok) resolve();
              else reject(new Error("Could not delete message"));
            }
          );
        }).catch(() =>
          apiClient.delete(
            `/workspaces/${targetWorkspaceId}/chat/messages/${messageId}`
          )
        );
        return;
      }

      await apiClient.delete(
        `/workspaces/${targetWorkspaceId}/chat/messages/${messageId}`
      );
    },
    []
  );

  const togglePinChatMessage = useCallback(
    async (targetWorkspaceId: string, messageId: string, isPinned?: boolean) => {
      return apiClient.patch<WorkspaceChatMessage>(
        `/workspaces/${targetWorkspaceId}/chat/messages/${messageId}/pin`,
        isPinned === undefined ? {} : { isPinned }
      );
    },
    []
  );

  const emitTyping = useCallback((targetWorkspaceId: string, isTyping: boolean) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit("chat:typing", { workspaceId: targetWorkspaceId, isTyping });
  }, []);

  const subscribeChat = useCallback(
    (handler: (evt: WorkspaceChatEventPayload) => void) => {
      chatListenersRef.current.add(handler);
      return () => {
        chatListenersRef.current.delete(handler);
      };
    },
    []
  );

  const subscribeTyping = useCallback(
    (handler: (evt: ChatTypingEventPayload) => void) => {
      typingListenersRef.current.add(handler);
      return () => {
        typingListenersRef.current.delete(handler);
      };
    },
    []
  );

  const subscribeActivity = useCallback(
    (handler: (evt: WorkspaceActivityEventPayload) => void) => {
      activityListenersRef.current.add(handler);
      return () => {
        activityListenersRef.current.delete(handler);
      };
    },
    []
  );

  const value = useMemo<RealtimeContextType>(
    () => ({
      isLive,
      onlineUserIds,
      lastSeenByUserId,
      notifications,
      unreadCount,
      unreadChatCount,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      deleteNotification,
      clearAllNotifications,
      clearUnreadChat,
      navigateToNotification,
      sendChatMessage,
      deleteChatMessage,
      togglePinChatMessage,
      emitTyping,
      subscribeChat,
      subscribeTyping,
      subscribeActivity,
    }),
    [
      isLive,
      onlineUserIds,
      lastSeenByUserId,
      notifications,
      unreadCount,
      unreadChatCount,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      deleteNotification,
      clearAllNotifications,
      clearUnreadChat,
      navigateToNotification,
      sendChatMessage,
      deleteChatMessage,
      togglePinChatMessage,
      emitTyping,
      subscribeChat,
      subscribeTyping,
      subscribeActivity,
    ]
  );

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime(): RealtimeContextType {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error("useRealtime must be used within a RealtimeProvider");
  }
  return ctx;
}

export function useOptionalRealtime(): RealtimeContextType | null {
  return useContext(RealtimeContext);
}
