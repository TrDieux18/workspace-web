import type { AnchorHTMLAttributes } from "react";
import { render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppSidebar } from "./app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { I18nProvider } from "@/contexts/i18n-context";

const mockUsePathname = vi.fn(() => "/dashboard");
const mockUsePermissions = vi.fn(() => ({
  isAdmin: false,
  isSuperAdmin: false,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/contexts/auth-context", () => ({
  useAuth: () => ({
    user: {
      name: "Nguyen Van A",
      email: "a.nguyen@ptit.edu.vn",
      avatar: "",
    },
  }),
}));

vi.mock("@/hooks/use-permissions", () => ({
  usePermissions: () => mockUsePermissions(),
}));

vi.mock("@/components/team-switcher", () => ({
  TeamSwitcher: () => <div data-testid="team-switcher" />,
}));

vi.mock("@/components/nav-user", () => ({
  NavUser: () => <div data-testid="nav-user" />,
}));

function renderSidebar() {
  return render(
    <I18nProvider>
      <SidebarProvider>
        <AppSidebar />
      </SidebarProvider>
    </I18nProvider>
  );
}

describe("AppSidebar", () => {
  beforeAll(() => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  beforeEach(() => {
    window.localStorage.clear();
    mockUsePathname.mockReturnValue("/dashboard/docs");
    mockUsePermissions.mockReturnValue({
      isAdmin: false,
      isSuperAdmin: false,
    });
  });

  it("renders streamlined Work and Workspace groups without legacy Tasks/Projects items for GV", () => {
    renderSidebar();

    expect(screen.getByText("Công việc")).toBeInTheDocument();
    expect(screen.getByText("Không gian làm việc")).toBeInTheDocument();
    expect(screen.queryByText("Quản trị hệ thống")).not.toBeInTheDocument();
    expect(screen.queryByText("Chế độ xem Tasks")).not.toBeInTheDocument();
    expect(screen.queryByText("Projects")).not.toBeInTheDocument();

    const docsLink = screen.getByRole("link", { name: "Tài liệu" });
    expect(docsLink).toHaveAttribute("href", "/dashboard/docs");
    expect(docsLink).toHaveAttribute("data-active");

    const homeLink = screen.getByRole("link", { name: "Trang chủ" });
    expect(homeLink).toHaveAttribute("href", "/dashboard");
    expect(homeLink).not.toHaveAttribute("data-active");
  });

  it("shows System Admin items for admins and Tenants for superadmins", () => {
    mockUsePermissions.mockReturnValue({
      isAdmin: true,
      isSuperAdmin: true,
    });

    renderSidebar();

    expect(screen.getByText("Quản trị hệ thống")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Người dùng" })
    ).toHaveAttribute("href", "/dashboard/users");
    expect(
      screen.getByRole("link", { name: "Học kỳ" })
    ).toHaveAttribute("href", "/dashboard/semesters");
    expect(
      screen.getByRole("link", { name: "Tác vụ định kỳ (Cron)" })
    ).toHaveAttribute("href", "/dashboard/cron-jobs");
    expect(
      screen.getByRole("link", { name: "Đơn vị (Tenants)" })
    ).toHaveAttribute("href", "/dashboard/tenants");
  });
});
