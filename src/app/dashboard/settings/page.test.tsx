import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import WorkspaceSettingsPage from "./page";
import { I18nProvider } from "@/contexts/i18n-context";

const mockPush = vi.fn();
const mockSetCurrentWorkspace = vi.fn();
const mockRefreshWorkspaces = vi.fn().mockResolvedValue(undefined);
const mockDelete = vi.fn().mockResolvedValue({ ok: true });

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({
    user: { id: "user-1", email: "owner@ptit.edu.vn", name: "Owner" },
  }),
}));

vi.mock("@/contexts/workspace-context", () => ({
  useWorkspace: () => ({
    currentWorkspace: {
      id: "ws-1",
      name: "KTPM Lab",
      description: "Software Engineering Lab",
      visibility: "private" as const,
      ownerId: "user-1",
      inviteCode: "abc123",
    },
    setCurrentWorkspace: mockSetCurrentWorkspace,
    refreshWorkspaces: mockRefreshWorkspaces,
    isLoading: false,
  }),
}));

vi.mock("@/lib/api-client", () => ({
  apiClient: {
    delete: (...args: unknown[]) => mockDelete(...args),
    patch: vi.fn(),
    post: vi.fn(),
    upload: vi.fn(),
  },
}));

vi.mock("@/components/dashboard-header", () => ({
  DashboardHeader: ({ children }: { children?: ReactNode }) => (
    <div data-testid="dashboard-header">{children}</div>
  ),
}));

vi.mock("@/components/notification-preferences-card", () => ({
  NotificationPreferencesCard: () => (
    <div data-testid="notification-preferences" />
  ),
}));

describe("WorkspaceSettingsPage delete confirmation popup", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPush.mockClear();
    mockSetCurrentWorkspace.mockClear();
    mockRefreshWorkspaces.mockClear();
    mockDelete.mockClear();
  });

  it("opens a confirmation dialog and requires typing the workspace name before deleting", async () => {
    const promptSpy = vi.spyOn(window, "prompt");

    render(
      <I18nProvider>
        <WorkspaceSettingsPage />
      </I18nProvider>
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Xóa Workspace vĩnh viễn" })
    );

    expect(promptSpy).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();

    expect(screen.getByText("Xác nhận xóa Workspace")).toBeInTheDocument();
    const confirmInput = screen.getByLabelText(/Nhập tên workspace/i);
    const confirmDeleteBtn = screen.getByRole("button", {
      name: "Xóa vĩnh viễn",
    });

    expect(confirmDeleteBtn).toBeDisabled();

    fireEvent.change(confirmInput, { target: { value: "Wrong Name" } });
    expect(confirmDeleteBtn).toBeDisabled();

    fireEvent.change(confirmInput, { target: { value: "KTPM Lab" } });
    expect(confirmDeleteBtn).toBeEnabled();

    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith("/workspaces/ws-1");
      expect(mockSetCurrentWorkspace).toHaveBeenCalledWith(null);
      expect(mockRefreshWorkspaces).toHaveBeenCalled();
      expect(mockPush).toHaveBeenCalledWith("/dashboard");
    });

    promptSpy.mockRestore();
  });
});
