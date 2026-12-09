import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FeedbackProvider, useFeedback } from "./feedback-context";
import { I18nProvider } from "./i18n-context";

function FeedbackHarness() {
  const { confirm, toast } = useFeedback();

  return (
    <div>
      <button
        type="button"
        onClick={async () => {
          const ok = await confirm({
            title: "Xác nhận xóa",
            description: "Bạn có chắc muốn xóa mục này?",
            confirmLabel: "Xóa ngay",
            variant: "destructive",
          });
          toast[ok ? "success" : "info"](ok ? "Đã xác nhận" : "Đã hủy");
        }}
      >
        Open Confirm
      </button>
      <button type="button" onClick={() => toast.error("Có lỗi xảy ra")}>
        Trigger Error
      </button>
    </div>
  );
}

describe("FeedbackProvider", () => {
  it("resolves confirm dialog true/false and displays corresponding toast", async () => {
    render(
      <I18nProvider>
        <FeedbackProvider>
          <FeedbackHarness />
        </FeedbackProvider>
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Open Confirm" }));
    expect(screen.getByText("Xác nhận xóa")).toBeInTheDocument();
    expect(
      screen.getByText("Bạn có chắc muốn xóa mục này?")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Xóa ngay" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Đã xác nhận");
    });

    fireEvent.click(screen.getByRole("button", { name: "Open Confirm" }));
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));

    await waitFor(() => {
      expect(screen.getAllByRole("status").pop()).toHaveTextContent("Đã hủy");
    });
  });

  it("renders error alerts and allows manual dismissal", () => {
    render(
      <I18nProvider>
        <FeedbackProvider>
          <FeedbackHarness />
        </FeedbackProvider>
      </I18nProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Trigger Error" }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Có lỗi xảy ra");

    fireEvent.click(screen.getByRole("button", { name: "Đóng thông báo" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
