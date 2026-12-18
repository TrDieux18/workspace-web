export interface ExamScheduleIcsInput {
  id: string;
  examDate: string;
  examSession: number;
  building?: string | null;
  campus?: string | null;
  room?: string | null;
  subjectCode?: string | null;
  sessionCode?: string | null;
  examType?: string | null;
  className?: string | null;
  lecturer?: string | null;
  examiner1?: string | null;
  examiner2?: string | null;
}

const SESSION_WINDOW_UTC_OFFSET_7: Record<
  number,
  { startHour: number; startMin: number; endHour: number; endMin: number }
> = {
  1: { startHour: 7, startMin: 30, endHour: 9, endMin: 0 },
  2: { startHour: 9, startMin: 30, endHour: 11, endMin: 0 },
  3: { startHour: 13, startMin: 0, endHour: 14, endMin: 30 },
  4: { startHour: 15, startMin: 0, endHour: 16, endMin: 30 },
  5: { startHour: 17, startMin: 30, endHour: 19, endMin: 0 },
};

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatUtcIcsStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/** Converts a PTIT exam date + session slot (UTC+7) to an RFC 5545 VCALENDAR string. */
export function buildExamSchedulesIcs(
  exams: ExamScheduleIcsInput[],
  now = new Date()
): string {
  const dtStamp = formatUtcIcsStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PTIT Workspace//Exam Schedules//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const exam of exams) {
    const parsedDate = new Date(exam.examDate);
    if (Number.isNaN(parsedDate.getTime())) continue;

    // Extract YYYY-MM-DD in UTC+7 wall time
    const vnDate = new Date(parsedDate.getTime() + 7 * 60 * 60 * 1000);
    const year = vnDate.getUTCFullYear();
    const month = vnDate.getUTCMonth();
    const day = vnDate.getUTCDate();

    const slot = SESSION_WINDOW_UTC_OFFSET_7[exam.examSession] ?? SESSION_WINDOW_UTC_OFFSET_7[1];
    // Store instant as UTC minus 7 hours from Asia/Ho_Chi_Minh wall time
    const startUtc = new Date(
      Date.UTC(year, month, day, slot.startHour - 7, slot.startMin, 0)
    );
    const endUtc = new Date(
      Date.UTC(year, month, day, slot.endHour - 7, slot.endMin, 0)
    );

    const summaryParts = [
      exam.subjectCode || "Ca thi PTIT",
      exam.className ? `(${exam.className})` : "",
      `Ca ${exam.examSession}`,
    ].filter(Boolean);

    const locationParts = [exam.room, exam.building, exam.campus].filter(Boolean);
    const descParts = [
      exam.examType ? `Hình thức: ${exam.examType}` : "",
      exam.sessionCode ? `Mã ca: ${exam.sessionCode}` : "",
      exam.lecturer ? `Giảng viên: ${exam.lecturer}` : "",
      exam.examiner1 || exam.examiner2
        ? `Cán bộ coi thi: ${[exam.examiner1, exam.examiner2].filter(Boolean).join(", ")}`
        : "",
    ].filter(Boolean);

    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(exam.id)}@ptit-workspace`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatUtcIcsStamp(startUtc)}`,
      `DTEND:${formatUtcIcsStamp(endUtc)}`,
      `SUMMARY:${escapeIcsText(summaryParts.join(" "))}`,
      ...(locationParts.length > 0
        ? [`LOCATION:${escapeIcsText(locationParts.join(" - "))}`]
        : []),
      ...(descParts.length > 0
        ? [`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`]
        : []),
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR", "");
  return lines.join("\r\n");
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface TaskCsvRowInput {
  name: string;
  stageTitle?: string | null;
  priority?: string | null;
  status: string;
  assigneesText: string;
  dueDate?: string | null;
}

/** Builds a UTF-8 BOM CSV string compatible with Microsoft Excel for Vietnamese text. */
export function buildTasksReportCsv(
  rows: TaskCsvRowInput[],
  headers: [string, string, string, string, string, string]
): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.name,
        row.stageTitle || "",
        row.priority || "medium",
        row.status,
        row.assigneesText,
        row.dueDate || "",
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(",")
    );
  }
  return `\uFEFF${lines.join("\r\n")}`;
}

/** Triggers a client-side file download cleanly and revokes its object URL. */
export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
