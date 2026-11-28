import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  I18nProvider,
  localizeStageTitle,
  useI18n,
} from "./i18n-context";
import { PriorityBadge } from "@/components/tasks/priority-badge";

function LanguageHarness() {
  const { locale, setLocale, tr } = useI18n();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="greeting">{tr("Xin chào", "Hello")}</span>
      <PriorityBadge priority="urgent" />
      <button type="button" onClick={() => setLocale("en")}>
        Switch to EN
      </button>
      <button type="button" onClick={() => setLocale("vi")}>
        Switch to VI
      </button>
    </div>
  );
}

describe("localizeStageTitle", () => {
  it("localizes overdue stages across DB variants and locales", () => {
    expect(localizeStageTitle("OVERDUE", "vi")).toBe("Quá hạn");
    expect(localizeStageTitle("OVERDUE", "en")).toBe("Overdue");
    expect(localizeStageTitle("Over due", "vi")).toBe("Quá hạn");
    expect(localizeStageTitle({ title: "Anything", isOverdue: true }, "vi")).toBe(
      "Quá hạn"
    );
    expect(localizeStageTitle({ title: "Anything", isOverdue: true }, "en")).toBe(
      "Overdue"
    );
  });

  it("localizes standard workflow stage titles and preserves custom stage names", () => {
    expect(localizeStageTitle("To Do", "vi")).toBe("Cần làm");
    expect(localizeStageTitle("To Do", "en")).toBe("To Do");
    expect(localizeStageTitle("In Progress", "vi")).not.toBe("In Progress");
    expect(localizeStageTitle("In Progress", "en")).toBe("In Progress");
    expect(localizeStageTitle("Review", "vi")).not.toBe("Review");
    expect(localizeStageTitle("Review", "en")).toBe("In Review");
    expect(localizeStageTitle("Done", "vi")).toBe("Hoàn thành");
    expect(localizeStageTitle("Done", "en")).toBe("Done");
    expect(localizeStageTitle("Closed", "vi")).not.toBe("Closed");
    expect(localizeStageTitle("Closed", "en")).toBe("Closed");
    expect(localizeStageTitle({ title: "Sprint 1" }, "vi")).toBe("Sprint 1");
  });
});

describe("I18nProvider integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("switches PriorityBadge and tr() copy immediately when locale changes", () => {
    render(
      <I18nProvider>
        <LanguageHarness />
      </I18nProvider>
    );

    expect(screen.getByTestId("locale")).toHaveTextContent("vi");
    expect(screen.getByTestId("greeting")).toHaveTextContent("Xin chào");
    expect(screen.getByText("Khẩn cấp")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Switch to EN"));

    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("greeting")).toHaveTextContent("Hello");
    expect(screen.getByText("Urgent")).toBeInTheDocument();
  });
});
