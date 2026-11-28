import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SidebarInset } from "./sidebar";

describe("SidebarInset", () => {
  it("prevents flex blowout from wide children via min-w-0 and overflow-x-clip", () => {
    const { container } = render(
      <SidebarInset>
        <div className="min-w-[2000px]">Wide Kanban Board</div>
      </SidebarInset>
    );

    const inset = container.querySelector('[data-slot="sidebar-inset"]');
    expect(inset).not.toBeNull();
    expect(inset).toHaveClass("min-w-0", "overflow-x-clip");
  });
});
