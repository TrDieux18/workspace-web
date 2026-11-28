import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingGuideDialog } from "@/components/onboarding-guide-dialog";
import {
  OnboardingProvider,
  markOnboardingPending,
  useOnboarding,
} from "@/contexts/onboarding-context";
import { I18nProvider } from "@/contexts/i18n-context";

const mockAuth = {
  user: { id: "user-new-1", email: "gv@ptit.edu.vn", role: "GV" },
};

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => ({
    userRole: "GV",
    isAdmin: false,
    canSendReminders: false,
  }),
}));

function ManualTriggerButton() {
  const { openGuide } = useOnboarding();
  return (
    <button type="button" onClick={openGuide}>
      Mở hướng dẫn
    </button>
  );
}

describe("OnboardingGuideDialog", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("auto-opens for pending new user, navigates steps, skips and persists done state, and allows manual reopen", () => {
    markOnboardingPending("user-new-1");

    const { rerender } = render(
      <I18nProvider>
        <OnboardingProvider>
          <ManualTriggerButton />
          <OnboardingGuideDialog />
        </OnboardingProvider>
      </I18nProvider>
    );

    expect(
      screen.getByText("Chào mừng đến với PTIT Workspace")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp theo/i }));
    expect(screen.getByText("Quản lý công việc trực quan")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Quay lại/i }));
    expect(
      screen.getByText("Chào mừng đến với PTIT Workspace")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Bỏ qua/i }));
    expect(
      screen.queryByText("Chào mừng đến với PTIT Workspace")
    ).not.toBeInTheDocument();
    expect(localStorage.getItem("ptit_onboarding_done_v1_user-new-1")).toBe(
      "1"
    );

    // Calling markOnboardingPending again after skip must not re-open automatically.
    markOnboardingPending("user-new-1");
    rerender(
      <I18nProvider>
        <OnboardingProvider>
          <ManualTriggerButton />
          <OnboardingGuideDialog />
        </OnboardingProvider>
      </I18nProvider>
    );
    expect(
      screen.queryByText("Chào mừng đến với PTIT Workspace")
    ).not.toBeInTheDocument();

    // User can always reopen manually.
    fireEvent.click(screen.getByRole("button", { name: "Mở hướng dẫn" }));
    expect(
      screen.getByText("Chào mừng đến với PTIT Workspace")
    ).toBeInTheDocument();
  });
});
