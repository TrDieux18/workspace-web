import React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HEARTBEAT_INTERVAL_MS,
  RealtimeProvider,
  useRealtime,
} from "./realtime-context";

type SocketHandler = (...args: unknown[]) => void;

const mockEmit = vi.fn();
const mockHandlers = new Map<string, SocketHandler[]>();
const mockSocket = {
  connected: true,
  on: vi.fn((event: string, fn: SocketHandler) => {
    const list = mockHandlers.get(event) || [];
    list.push(fn);
    mockHandlers.set(event, list);
  }),
  emit: mockEmit,
  connect: vi.fn(),
  disconnect: vi.fn(),
};

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => mockSocket),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/dashboard",
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: { id: "u-1", name: "User One", email: "u1@ptit.edu.vn" },
  }),
}));

const mockSelectWorkspaceById = vi.fn();
vi.mock("@/contexts/workspace-context", () => ({
  useWorkspace: () => ({
    currentWorkspace: { id: "ws-1", name: "KTPM", members: [] },
    selectWorkspaceById: mockSelectWorkspaceById,
  }),
}));

vi.mock("@/contexts/feedback-context", () => ({
  useFeedback: () => ({
    toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  }),
}));

vi.mock("@/contexts/i18n-context", () => ({
  useI18n: () => ({ tr: (viStr: string) => viStr }),
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    get: vi.fn().mockResolvedValue({ items: [], unreadCount: 0 }),
    patch: vi.fn().mockResolvedValue({}),
    post: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

function Probe() {
  const { isLive, onlineUserIds } = useRealtime();
  return (
    <div>
      <span data-testid="live">{isLive ? "live" : "offline"}</span>
      <span data-testid="online">{onlineUserIds.join(",")}</span>
    </div>
  );
}

describe("RealtimeProvider (WebSocket Ping-Heart)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockEmit.mockReset();
    mockHandlers.clear();
    mockSocket.connected = true;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ticket: "ticket-1",
        expiresInSeconds: 30,
        wsUrl: "http://localhost:3000",
      }),
    }) as never;

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("joins workspace, pings every 25s only when tab is visible, and updates online users", async () => {
    render(
      <RealtimeProvider>
        <Probe />
      </RealtimeProvider>
    );

    // Let fetchWsTicket resolve and connect handlers attach
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // Simulate Socket.IO 'connect'
    act(() => {
      for (const h of mockHandlers.get("connect") || []) h();
    });

    expect(screen.getByTestId("live")).toHaveTextContent("live");
    expect(mockEmit).toHaveBeenCalledWith(
      "workspace:join",
      { workspaceId: "ws-1" },
      expect.any(Function)
    );

    // Advance 25s -> emits Ping-Heart
    act(() => {
      vi.advanceTimersByTime(HEARTBEAT_INTERVAL_MS);
    });
    expect(mockEmit).toHaveBeenCalledWith("presence:ping", {
      workspaceId: "ws-1",
    });

    // Simulate hidden tab -> should NOT emit ping after another 25s
    mockEmit.mockClear();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    act(() => {
      vi.advanceTimersByTime(HEARTBEAT_INTERVAL_MS);
    });
    expect(mockEmit).not.toHaveBeenCalledWith("presence:ping", expect.anything());

    // Simulate returning to visible -> pings immediately!
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(mockEmit).toHaveBeenCalledWith("presence:ping", {
      workspaceId: "ws-1",
    });

    // Simulate presence:updated from server
    act(() => {
      for (const h of mockHandlers.get("presence:updated") || []) {
        h({
          workspaceId: "ws-1",
          userId: "u-2",
          status: "online",
          lastSeenAt: new Date().toISOString(),
          onlineUserIds: ["u-1", "u-2"],
        });
      }
    });
    expect(screen.getByTestId("online")).toHaveTextContent("u-1,u-2");
  });
});
