import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PriorityBadge } from "./priority-badge";

describe("PriorityBadge", () => {
  it("renders nothing when priority is null or undefined", () => {
    const { container: nullContainer } = render(<PriorityBadge priority={null} />);
    const { container: undefContainer } = render(<PriorityBadge />);

    expect(nullContainer).toBeEmptyDOMElement();
    expect(undefContainer).toBeEmptyDOMElement();
  });

  it("renders Vietnamese labels and merges custom classes", () => {
    const { rerender } = render(
      <PriorityBadge priority="urgent" className="custom-badge" />
    );
    expect(screen.getByText("Khẩn cấp")).toBeInTheDocument();
    expect(screen.getByText("Khẩn cấp").parentElement).toHaveClass("custom-badge");

    rerender(<PriorityBadge priority="high" />);
    expect(screen.getByText("Cao")).toBeInTheDocument();

    rerender(<PriorityBadge priority="medium" />);
    expect(screen.getByText("Trung bình")).toBeInTheDocument();

    rerender(<PriorityBadge priority="low" />);
    expect(screen.getByText("Thấp")).toBeInTheDocument();
  });

  it("hides text label when showLabel is false", () => {
    const { container } = render(
      <PriorityBadge priority="urgent" showLabel={false} />
    );

    expect(screen.queryByText("Khẩn cấp")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});
