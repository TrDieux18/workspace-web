import { describe, expect, it } from "vitest";
import { buildExamSchedulesIcs, buildTasksReportCsv } from "./ics-export";

describe("ics-export and CSV utilities", () => {
  it("generates valid RFC 5545 VCALENDAR with Asia/Ho_Chi_Minh session conversion and escaping", () => {
    const ics = buildExamSchedulesIcs(
      [
        {
          id: "exam-1",
          examDate: "2026-12-20T00:00:00.000Z",
          examSession: 1, // 07:30-09:00 +07 -> 00:30-02:00 UTC
          subjectCode: "INT1434",
          className: "D22CQCN01-B",
          room: "302",
          building: "A2",
          campus: "Hà Đông",
          examType: "Tự luận, Vấn đáp",
          examiner1: "Thầy A",
        },
      ],
      new Date("2026-12-18T12:00:00.000Z")
    );

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("UID:exam-1@ptit-workspace");
    expect(ics).toContain("DTSTART:20261220T003000Z");
    expect(ics).toContain("DTEND:20261220T020000Z");
    expect(ics).toContain("SUMMARY:INT1434 (D22CQCN01-B) Ca 1");
    expect(ics).toContain("LOCATION:302 - A2 - Hà Đông");
    expect(ics).toContain("Hình thức: Tự luận\\, Vấn đáp");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("builds UTF-8 BOM CSV with proper quoting for commas and quotes", () => {
    const csv = buildTasksReportCsv(
      [
        {
          name: 'Soạn đề "Cuối kỳ", đợt 1',
          stageTitle: "Đang thực hiện",
          priority: "high",
          status: "in_progress",
          assigneesText: "An; Bình",
          dueDate: "20/12/2026",
        },
      ],
      ["Tên", "Giai đoạn", "Ưu tiên", "Trạng thái", "Phụ trách", "Hạn"]
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Soạn đề ""Cuối kỳ"", đợt 1",Đang thực hiện,high,in_progress,An; Bình,20/12/2026');
  });
});
