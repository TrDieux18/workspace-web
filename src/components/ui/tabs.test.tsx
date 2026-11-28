import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

describe("Tabs orientation and switching", () => {
  it("stacks TabsList above TabsContent in horizontal mode and switches panels", () => {
    const { container } = render(
      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Info</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>
        <TabsContent value="info">Info Panel</TabsContent>
        <TabsContent value="security">Security Panel</TabsContent>
      </Tabs>
    );

    const root = container.querySelector('[data-slot="tabs"]');
    const list = container.querySelector('[data-slot="tabs-list"]');

    expect(root).toHaveAttribute("data-orientation", "horizontal");
    expect(root).toHaveClass("data-[orientation=horizontal]:flex-col");
    expect(root).not.toHaveClass("data-horizontal:flex-col");
    expect(list).toHaveClass("group-data-[orientation=horizontal]/tabs:h-9");

    expect(screen.getByText("Info Panel")).toBeVisible();
    expect(screen.queryByText("Security Panel")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Security" }));

    expect(screen.getByText("Security Panel")).toBeVisible();
  });
});
