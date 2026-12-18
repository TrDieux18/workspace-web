"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api-client";
import { buildExamSchedulesIcs, downloadTextFile } from "@/lib/ics-export";
import { usePermissions } from "@/hooks/use-permissions";
import {
  CalendarCheck2Icon,
  CalendarPlusIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  LinkIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";

interface ExamScheduleItem {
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
  department?: string | null;
  examiner1?: string | null;
  examiner2?: string | null;
}

interface ExamScheduleListResponse {
  items: ExamScheduleItem[];
  total: number;
  page: number;
  limit: number;
}

interface ImportResult {
  successCount: number;
  failureCount: number;
  errors: Array<{ row: number; error: string }>;
}

export default function ExamSchedulesPage() {
  const { userRole } = usePermissions();
  const { t, tr, locale } = useI18n();
  const { confirm, toast } = useFeedback();
  const canManage =
    userRole === "SUPERADMIN" || userRole === "CNBM" || userRole === "TM";

  const [items, setItems] = useState<ExamScheduleItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [importOpen, setImportOpen] = useState(false);
  const [sheetUrl, setSheetUrl] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [examDate, setExamDate] = useState("");
  const [examSession, setExamSession] = useState("1");
  const [subjectCode, setSubjectCode] = useState("");
  const [className, setClassName] = useState("");
  const [room, setRoom] = useState("");
  const [building, setBuilding] = useState("");
  const [campus, setCampus] = useState("");
  const [examType, setExamType] = useState("");
  const [lecturer, setLecturer] = useState("");
  const [examiner1, setExaminer1] = useState("");
  const [examiner2, setExaminer2] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const fetchSchedules = useCallback(async () => {
    try {
      const data = await apiClient.get<ExamScheduleListResponse>(
        "/exam-schedules",
        {
          page,
          limit: 20,
          ...(search.trim() && { search: search.trim() }),
          ...(fromDate && { fromDate }),
          ...(toDate && { toDate }),
        }
      );
      setItems(data?.items || []);
      setTotal(data?.total || 0);
    } catch (err) {
      console.error("Lỗi khi tải lịch thi:", err);
    } finally {
      setIsLoading(false);
    }
  }, [page, search, fromDate, toDate]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await fetchSchedules();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchSchedules]);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsImporting(true);
    setImportError(null);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await apiClient.upload<ImportResult>(
        "/exam-schedules/import",
        formData
      );
      setImportResult(res);
      await fetchSchedules();
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Import Excel thất bại");
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetUrl.trim()) return;

    setIsImporting(true);
    setImportError(null);
    setImportResult(null);
    try {
      const res = await apiClient.post<ImportResult>("/exam-schedules/import-url", {
        url: sheetUrl.trim(),
      });
      setImportResult(res);
      setSheetUrl("");
      await fetchSchedules();
    } catch (err: unknown) {
      setImportError(
        err instanceof Error ? err.message : "Import Google Sheets thất bại"
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examDate) return;
    setIsCreating(true);
    try {
      await apiClient.post("/exam-schedules", {
        examDate,
        examSession: Number(examSession) || 1,
        subjectCode: subjectCode.trim() || undefined,
        className: className.trim() || undefined,
        room: room.trim() || undefined,
        building: building.trim() || undefined,
        campus: campus.trim() || undefined,
        examType: examType.trim() || undefined,
        lecturer: lecturer.trim() || undefined,
        examiner1: examiner1.trim() || undefined,
        examiner2: examiner2.trim() || undefined,
      });
      setCreateOpen(false);
      setSubjectCode("");
      setClassName("");
      setRoom("");
      await fetchSchedules();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể tạo lịch thi.", "Could not create exam schedule.")
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: tr("Xóa lịch thi", "Delete exam schedule"),
      description: tr(
        "Bạn có chắc muốn xóa lịch thi này?",
        "Are you sure you want to delete this exam schedule?"
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/exam-schedules/${id}`);
      await fetchSchedules();
      toast.success(tr("Đã xóa lịch thi.", "Exam schedule deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa lịch thi.", "Could not delete exam schedule.")
      );
    }
  };

  const handleExportIcs = () => {
    if (items.length === 0) {
      toast.info(
        tr("Không có lịch thi nào để xuất.", "No exam schedules to export.")
      );
      return;
    }
    const ics = buildExamSchedulesIcs(items);
    downloadTextFile(
      "ptit-exam-schedules.ics",
      ics,
      "text/calendar;charset=utf-8"
    );
    toast.success(
      tr(
        `Đã xuất ${items.length} ca thi ra file .ics`,
        `Exported ${items.length} exam sessions to .ics`
      )
    );
  };

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <>
        <DashboardHeader
          breadcrumbs={[{ label: t("nav.examSchedules") }]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportIcs}
                className="gap-1.5 text-xs"
              >
                <CalendarPlusIcon className="size-3.5 text-purple-600" />
                <span className="hidden sm:inline">
                  {tr("Xuất lịch (.ics)", "Export .ics")}
                </span>
              </Button>
              {canManage && (
                <>
                  <a
                    href="/api/gateway/exam-schedules/template"
                    download="exam-schedule-template.xlsx"
                  >
                    <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                      <DownloadIcon className="size-3.5" />
                      <span className="hidden sm:inline">{tr("Mẫu Excel", "Excel Template")}</span>
                    </Button>
                  </a>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setImportResult(null);
                      setImportError(null);
                      setImportOpen(true);
                    }}
                    className="gap-1.5 text-xs"
                  >
                    <FileSpreadsheetIcon className="size-3.5 text-emerald-600" />
                    <span>Import</span>
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setCreateOpen(true)}
                    className="gap-1.5 text-xs bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    <PlusIcon className="size-3.5" />
                    <span className="hidden sm:inline">{tr("Thêm lịch thi", "Add Schedule")}</span>
                  </Button>
                </>
              )}
            </div>
          }
        />

        <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-7xl mx-auto w-full overflow-y-auto">
          <div className="rounded-2xl border bg-card p-4 md:p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 shrink-0">
                <CalendarCheck2Icon className="size-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight">
                  {t("nav.examSchedules")} ({total})
                </h2>
                <p className="text-xs text-muted-foreground">
                  {tr(
                    "Tra cứu và import danh sách ca thi từ Excel hoặc Google Sheets.",
                    "Browse and import exam sessions from Excel or Google Sheets."
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-56">
                <SearchIcon className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={tr("Mã môn, lớp, phòng, giảng viên...", "Subject, class, room, lecturer...")}
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-36 text-xs"
              />
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="h-8 w-36 text-xs"
              />
            </div>
          </div>

          <div className="rounded-2xl border bg-card shadow-xs overflow-hidden">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2Icon className="size-6 animate-spin text-purple-600" />
              </div>
            ) : items.length === 0 ? (
              <div className="p-12 text-center text-xs text-muted-foreground">
                {tr("Chưa có dữ liệu lịch thi phù hợp.", "No matching exam schedules found.")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/30 text-left text-muted-foreground">
                      <th className="py-2.5 px-3">{tr("Ngày thi", "Exam Date")}</th>
                      <th className="py-2.5 px-3">{tr("Ca", "Session")}</th>
                      <th className="py-2.5 px-3">{tr("Mã môn", "Subject")}</th>
                      <th className="py-2.5 px-3">{tr("Lớp", "Class")}</th>
                      <th className="py-2.5 px-3">{tr("Phòng / Tòa", "Room / Building")}</th>
                      <th className="py-2.5 px-3">{tr("Loại thi", "Format")}</th>
                      <th className="py-2.5 px-3">{tr("Giảng viên", "Lecturer")}</th>
                      <th className="py-2.5 px-3">{tr("Giám thị", "Proctors")}</th>
                      {canManage && <th className="py-2.5 px-3 text-right">{t("common.delete")}</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/20">
                        <td className="py-2.5 px-3 font-medium">
                          {new Date(item.examDate).toLocaleDateString(
                            locale === "vi" ? "vi-VN" : "en-US"
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-purple-600">
                          {tr(`Ca ${item.examSession}`, `Session ${item.examSession}`)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          {item.subjectCode || "-"}
                        </td>
                        <td className="py-2.5 px-3">{item.className || "-"}</td>
                        <td className="py-2.5 px-3">
                          {[item.room, item.building, item.campus]
                            .filter(Boolean)
                            .join(" / ") || "-"}
                        </td>
                        <td className="py-2.5 px-3">{item.examType || "-"}</td>
                        <td className="py-2.5 px-3">{item.lecturer || "-"}</td>
                        <td className="py-2.5 px-3 text-muted-foreground">
                          {[item.examiner1, item.examiner2].filter(Boolean).join(", ") ||
                            "-"}
                        </td>
                        {canManage && (
                          <td className="py-2.5 px-3 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(item.id)}
                              className="size-7 text-muted-foreground hover:text-rose-600"
                            >
                              <Trash2Icon className="size-3.5" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trước
              </Button>
              <span>
                Trang {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau
              </Button>
            </div>
          )}
        </div>

        {/* Import Dialog */}
        <Dialog open={importOpen} onOpenChange={setImportOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Import lịch thi hàng loạt</DialogTitle>
              <DialogDescription>
                Tải lên tệp Excel (.xlsx/.xls) hoặc nhập đường dẫn Google Sheets công khai.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              {importError && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-destructive font-medium">
                  {importError}
                </div>
              )}
              {importResult && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Thành công: {importResult.successCount} • Lỗi:{" "}
                    {importResult.failureCount}
                  </p>
                  {importResult.errors.slice(0, 5).map((err, idx) => (
                    <p key={idx} className="text-[11px] text-rose-600">
                      Dòng {err.row}: {err.error}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Chọn file Excel</Label>
                <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-4 hover:bg-muted/40 cursor-pointer">
                  {isImporting ? (
                    <Loader2Icon className="size-4 animate-spin text-purple-600" />
                  ) : (
                    <FileSpreadsheetIcon className="size-4 text-emerald-600" />
                  )}
                  <span className="font-medium">Chọn tệp .xlsx hoặc .xls</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleImportExcel}
                    disabled={isImporting}
                    className="hidden"
                  />
                </label>
              </div>

              <form onSubmit={handleImportUrl} className="space-y-2 pt-2 border-t">
                <Label htmlFor="sheet-url">Hoặc từ Google Sheets URL</Label>
                <div className="flex gap-2">
                  <Input
                    id="sheet-url"
                    value={sheetUrl}
                    onChange={(e) => setSheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    disabled={isImporting}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isImporting || !sheetUrl.trim()}
                    className="h-8 gap-1 bg-purple-600 hover:bg-purple-700 text-white shrink-0"
                  >
                    <LinkIcon className="size-3.5" />
                    Import
                  </Button>
                </div>
              </form>
            </div>
          </DialogContent>
        </Dialog>

        {/* Manual Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Thêm lịch thi mới</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateManual} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Ngày thi *</Label>
                  <Input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Ca thi *</Label>
                  <Input
                    type="number"
                    min={1}
                    value={examSession}
                    onChange={(e) => setExamSession(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Mã môn</Label>
                  <Input
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    placeholder="PRO1014"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Lớp</Label>
                  <Input
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="WD19301"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Phòng</Label>
                  <Input
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="T301"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Tòa</Label>
                  <Input
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="Tòa T"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Campus</Label>
                  <Input
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    placeholder="HN"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Loại thi</Label>
                  <Input
                    value={examType}
                    onChange={(e) => setExamType(e.target.value)}
                    placeholder="Thực hành / Trắc nghiệm"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Giảng viên</Label>
                  <Input
                    value={lecturer}
                    onChange={(e) => setLecturer(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Giám thị 1</Label>
                  <Input
                    value={examiner1}
                    onChange={(e) => setExaminer1(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Giám thị 2</Label>
                  <Input
                    value={examiner2}
                    onChange={(e) => setExaminer2(e.target.value)}
                  />
                </div>
              </div>

            <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isCreating}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isCreating && <Loader2Icon className="size-3.5 animate-spin mr-1" />}
                  {t("common.save")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
    </>
  );
}
