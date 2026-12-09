"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { usePermissions } from "@/hooks/use-permissions";
import { apiClient } from "@/lib/api-client";
import {
  CalendarRangeIcon,
  EditIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

type SemesterStatus = "Ongoing" | "Upcoming" | "Completed";

interface SemesterBlock {
  id: string;
  name: string;
  semesterId: string;
}

interface SemesterItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  description?: string | null;
  status: SemesterStatus;
  year: number;
  blocks: SemesterBlock[];
  _count?: { activities: number };
}

interface SemestersResponse {
  items: SemesterItem[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

const STATUS_BADGE: Record<SemesterStatus, { label: string; variant: "default" | "secondary" | "outline" }> = {
  Ongoing: { label: "Đang diễn ra", variant: "default" },
  Upcoming: { label: "Sắp tới", variant: "secondary" },
  Completed: { label: "Đã kết thúc", variant: "outline" },
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("vi-VN");
}

export default function SemestersPage() {
  const { t, tr } = useI18n();
  const { confirm, toast } = useFeedback();
  const { userRole } = usePermissions();
  const canManageSemesters =
    userRole === "SUPERADMIN" || userRole === "CNBM" || userRole === "TM";

  const [semesters, setSemesters] = useState<SemesterItem[]>([]);
  const [activeSemester, setActiveSemester] = useState<SemesterItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Semester Form Dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editingSemester, setEditingSemester] = useState<SemesterItem | null>(null);
  const [name, setName] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<SemesterStatus>("Upcoming");
  const [description, setDescription] = useState("");
  const [initialBlocks, setInitialBlocks] = useState("Block 1, Block 2");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add Block Dialog
  const [blockTarget, setBlockTarget] = useState<SemesterItem | null>(null);
  const [blockName, setBlockName] = useState("");
  const [blockError, setBlockError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [listRes, activeRes] = await Promise.all([
      apiClient.get<SemestersResponse>("/semesters", {
        q: search.trim() || undefined,
        status: statusFilter || undefined,
        limit: 50,
      }),
      apiClient.get<SemesterItem>("/semesters/active").catch(() => null),
    ]);
    return { listRes, activeRes };
  }, [search, statusFilter]);

  useEffect(() => {
    let active = true;
    loadData()
      .then(({ listRes, activeRes }) => {
        if (!active) return;
        setSemesters(listRes.items || []);
        setActiveSemester(activeRes);
      })
      .catch((err) => {
        console.error("Lỗi tải danh sách học kỳ:", err);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadData, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setReloadTick((n) => n + 1);
  };

  const openCreateDialog = () => {
    setEditingSemester(null);
    setName("");
    setYear(new Date().getFullYear());
    setStartDate("");
    setEndDate("");
    setStatus("Upcoming");
    setDescription("");
    setInitialBlocks("Block 1, Block 2");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditDialog = (sem: SemesterItem) => {
    setEditingSemester(sem);
    setName(sem.name);
    setYear(sem.year);
    setStartDate(sem.startDate.slice(0, 10));
    setEndDate(sem.endDate.slice(0, 10));
    setStatus(sem.status);
    setDescription(sem.description || "");
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      if (editingSemester) {
        await apiClient.patch(`/semesters/${editingSemester.id}`, {
          name: name.trim(),
          year: Number(year),
          startDate,
          endDate,
          status,
          description: description.trim(),
        });
      } else {
        const blocks = initialBlocks
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((bName) => ({ name: bName }));
        await apiClient.post("/semesters", {
          name: name.trim(),
          year: Number(year),
          startDate,
          endDate,
          status,
          description: description.trim() || undefined,
          blocks: blocks.length > 0 ? blocks : undefined,
        });
      }
      setFormOpen(false);
      triggerReload();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Thao tác thất bại");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSemester = async (sem: SemesterItem) => {
    const ok = await confirm({
      title: tr("Xóa học kỳ", "Delete semester"),
      description: tr(
        `Bạn có chắc muốn xóa học kỳ "${sem.name}"?`,
        `Are you sure you want to delete semester "${sem.name}"?`
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/semesters/${sem.id}`);
      triggerReload();
      toast.success(tr("Đã xóa học kỳ.", "Semester deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa học kỳ.", "Could not delete semester.")
      );
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTarget || !blockName.trim()) return;
    setBlockError(null);
    try {
      await apiClient.post(`/semesters/${blockTarget.id}/blocks`, {
        name: blockName.trim(),
      });
      setBlockTarget(null);
      setBlockName("");
      triggerReload();
    } catch (err: unknown) {
      setBlockError(err instanceof Error ? err.message : "Không thể thêm block");
    }
  };

  const handleRemoveBlock = async (semesterId: string, blockId: string) => {
    try {
      await apiClient.delete(`/semesters/${semesterId}/blocks/${blockId}`);
      triggerReload();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa block.", "Could not delete block.")
      );
    }
  };

  return (
    <>
      <DashboardHeader
        breadcrumbs={[{ label: t("nav.semesters") }]}
          actions={
            canManageSemesters ? (
              <Button size="sm" onClick={openCreateDialog}>
                <PlusIcon className="size-4" />
                <span>Tạo học kỳ</span>
              </Button>
            ) : undefined
          }
        />

        <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-6xl mx-auto w-full">
          {activeSemester && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardDescription>Học kỳ đang diễn ra</CardDescription>
                    <CardTitle className="text-lg">{activeSemester.name}</CardTitle>
                  </div>
                  <Badge>{formatDate(activeSemester.startDate)} → {formatDate(activeSemester.endDate)}</Badge>
                </div>
              </CardHeader>
            </Card>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarRangeIcon className="size-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">{t("nav.semesters")}</h1>
                <p className="text-xs text-muted-foreground">
                  Quản lý chu kỳ học kỳ, thời gian và các Block học phần
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <SearchIcon className="size-4 text-muted-foreground absolute left-2.5 top-2.5" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setIsLoading(true);
                    setSearch(e.target.value);
                  }}
                  placeholder="Tìm tên học kỳ..."
                  className="pl-8 w-52"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setIsLoading(true);
                  setStatusFilter(val);
                }}
                placeholder="Tất cả trạng thái"
                className="w-44 h-9"
                options={[
                  { value: "", label: "Tất cả trạng thái" },
                  { value: "Ongoing", label: "Đang diễn ra" },
                  { value: "Upcoming", label: "Sắp tới" },
                  { value: "Completed", label: "Đã kết thúc" },
                ]}
              />
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" />
              <span>{t("common.loading")}</span>
            </div>
          ) : semesters.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                {t("common.empty")}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {semesters.map((sem) => {
                const badge = STATUS_BADGE[sem.status];
                return (
                  <Card key={sem.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-base">{sem.name}</CardTitle>
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                          </div>
                          <CardDescription className="mt-1">
                            Năm {sem.year} · {formatDate(sem.startDate)} → {formatDate(sem.endDate)} ·{" "}
                            {sem._count?.activities ?? 0} hoạt động
                          </CardDescription>
                        </div>
                        {canManageSemesters && (
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => openEditDialog(sem)}
                              title="Chỉnh sửa"
                            >
                              <EditIcon className="size-3.5" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() => handleDeleteSemester(sem)}
                              title="Xóa"
                            >
                              <Trash2Icon className="size-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {sem.description && (
                        <p className="text-xs text-muted-foreground">{sem.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-muted-foreground mr-1">
                          Blocks:
                        </span>
                        {sem.blocks.length === 0 && (
                          <span className="text-xs text-muted-foreground">Chưa có block</span>
                        )}
                        {sem.blocks.map((b) => (
                          <Badge key={b.id} variant="secondary" className="gap-1">
                            <span>{b.name}</span>
                            {canManageSemesters && (
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(sem.id, b.id)}
                                className="hover:text-destructive"
                                aria-label={`Xóa ${b.name}`}
                              >
                                <XIcon className="size-3" />
                              </button>
                            )}
                          </Badge>
                        ))}
                        {canManageSemesters && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setBlockTarget(sem);
                              setBlockName("");
                              setBlockError(null);
                            }}
                          >
                            <PlusIcon className="size-3" />
                            <span>Block</span>
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Create / Edit Semester Dialog */}
        <Dialog open={formOpen} onOpenChange={setFormOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingSemester ? "Cập nhật học kỳ" : "Tạo học kỳ mới"}
              </DialogTitle>
              <DialogDescription>
                Thời gian giữa các học kỳ không được trùng lặp; chỉ có tối đa 1 học kỳ đang diễn ra.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveSemester} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 space-y-1">
                  <Label htmlFor="s-name">Tên học kỳ</Label>
                  <Input
                    id="s-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Fall 2026"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="s-year">Năm</Label>
                  <Input
                    id="s-year"
                    type="number"
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="s-start">Ngày bắt đầu</Label>
                  <Input
                    id="s-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="s-end">Ngày kết thúc</Label>
                  <Input
                    id="s-end"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="s-status">Trạng thái</Label>
                <Select
                  id="s-status"
                  value={status}
                  onValueChange={(val) => setStatus(val as SemesterStatus)}
                  className="h-9"
                  options={[
                    { value: "Upcoming", label: "Sắp tới (Upcoming)" },
                    { value: "Ongoing", label: "Đang diễn ra (Ongoing)" },
                    { value: "Completed", label: "Đã kết thúc (Completed)" },
                  ]}
                />
              </div>
              {!editingSemester && (
                <div className="space-y-1">
                  <Label htmlFor="s-blocks">Blocks khởi tạo (cách nhau dấu phẩy)</Label>
                  <Input
                    id="s-blocks"
                    value={initialBlocks}
                    onChange={(e) => setInitialBlocks(e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="s-desc">Mô tả</Label>
                <Input
                  id="s-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              {formError && <p className="text-sm text-destructive">{formError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2Icon className="size-4 animate-spin" />}
                  <span>{t("common.save")}</span>
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Add Block Dialog */}
        <Dialog open={!!blockTarget} onOpenChange={(o) => !o && setBlockTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Thêm Block cho {blockTarget?.name}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddBlock} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="b-name">Tên Block</Label>
                <Input
                  id="b-name"
                  value={blockName}
                  onChange={(e) => setBlockName(e.target.value)}
                  placeholder="VD: Block 1"
                  required
                />
              </div>
              {blockError && <p className="text-sm text-destructive">{blockError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setBlockTarget(null)}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit">{t("common.add")}</Button>
              </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
