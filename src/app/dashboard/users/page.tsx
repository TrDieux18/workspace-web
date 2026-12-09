"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Link from "next/link";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { usePermissions, type UserRole } from "@/hooks/use-permissions";
import { apiClient } from "@/lib/api-client";
import {
  DownloadIcon,
  EditIcon,
  Loader2Icon,
  PlusIcon,
  PowerIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
} from "lucide-react";

interface UserItem {
  id: string;
  email: string;
  username: string;
  name: string;
  phone?: string | null;
  major?: string | null;
  dateOfBirth?: string | null;
  role: UserRole;
  avatar?: string | null;
  isActive: boolean;
  createdAt: string;
}

interface UsersResponse {
  items: UserItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface ImportResult {
  total: number;
  successCount: number;
  failedCount: number;
  errors: Array<{ row: number; email?: string; error: string }>;
}

const ROLE_LABELS: Record<UserRole, string> = {
  SUPERADMIN: "Super Admin",
  CNBM: "CNBM",
  TM: "Trưởng môn",
  GV: "Giảng viên",
};

function getInitials(name: string, email: string): string {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export default function UsersPage() {
  const { t, tr } = useI18n();
  const { confirm, toast } = useFeedback();
  const { isLoading: isAuthLoading } = useAuth();
  const {
    isAdmin,
    canCreateUsers,
    canManageUser,
    getCreatableRoles,
    getEditableRoles,
  } = usePermissions();

  const [users, setUsers] = useState<UserItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);

  // Form Dialog State
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formMajor, setFormMajor] = useState("");
  const [formDob, setFormDob] = useState("");
  const [formRole, setFormRole] = useState<UserRole>("GV");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Import Dialog State
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    const params: Record<string, string | number | undefined> = {
      page,
      limit: 20,
      q: search.trim() || undefined,
      role: roleFilter || undefined,
      isActive: statusFilter || undefined,
    };
    return apiClient.get<UsersResponse>("/users", params);
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    if (isAuthLoading) return;
    let active = true;
    if (!isAdmin) {
      void Promise.resolve().then(() => {
        if (active) setIsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    loadUsers()
      .then((res) => {
        if (!active) return;
        setUsers(res.items || []);
        setMeta(res.meta || { total: 0, page: 1, limit: 20, totalPages: 1 });
      })
      .catch((err) => {
        console.error("Lỗi tải danh sách người dùng:", err);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthLoading, isAdmin, loadUsers, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setReloadTick((n) => n + 1);
  };

  const openCreateDialog = () => {
    const creatable = getCreatableRoles();
    setEditingUser(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormPhone("");
    setFormMajor("");
    setFormDob("");
    setFormRole(creatable[creatable.length - 1] || "GV");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditDialog = (u: UserItem) => {
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPassword("");
    setFormPhone(u.phone || "");
    setFormMajor(u.major || "");
    setFormDob(u.dateOfBirth ? u.dateOfBirth.slice(0, 10) : "");
    setFormRole(u.role);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      if (editingUser) {
        const editableRoles = getEditableRoles(editingUser.role, editingUser.id);
        await apiClient.patch(`/users/${editingUser.id}`, {
          name: formName.trim(),
          phone: formPhone.trim(),
          major: formMajor.trim(),
          dateOfBirth: formDob || undefined,
          ...(editableRoles.includes(formRole) && { role: formRole }),
        });
      } else {
        await apiClient.post("/users", {
          name: formName.trim(),
          email: formEmail.trim(),
          password: formPassword.trim() || undefined,
          phone: formPhone.trim() || undefined,
          major: formMajor.trim() || undefined,
          dateOfBirth: formDob || undefined,
          role: formRole,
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

  const handleToggleActive = async (u: UserItem) => {
    try {
      await apiClient.patch(`/users/${u.id}/toggle-active`);
      triggerReload();
      toast.success(
        tr("Đã cập nhật trạng thái tài khoản.", "Account status updated.")
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể đổi trạng thái.", "Could not change status.")
      );
    }
  };

  const handleDeleteUser = async (u: UserItem) => {
    const ok = await confirm({
      title: tr("Xóa người dùng", "Delete user"),
      description: tr(
        `Bạn có chắc muốn xóa người dùng "${u.name}" (${u.email})?`,
        `Are you sure you want to delete user "${u.name}" (${u.email})?`
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/users/${u.id}`);
      triggerReload();
      toast.success(tr("Đã xóa người dùng.", "User deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa người dùng.", "Could not delete user.")
      );
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setIsImporting(true);
    setImportError(null);
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      const res = await apiClient.upload<ImportResult>("/users/import", fd);
      setImportResult(res);
      triggerReload();
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : "Import thất bại");
    } finally {
      setIsImporting(false);
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch("/api/gateway/users/export");
      if (!res.ok) throw new Error("Export thất bại");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `users_export_${Date.now()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể export Excel.", "Could not export Excel.")
      );
    }
  };

  const canExport = isAdmin;
  const creatableRoles = getCreatableRoles();
  const editableRolesForTarget = editingUser
    ? getEditableRoles(editingUser.role, editingUser.id)
    : [];

  return (
    <>
      <DashboardHeader
        breadcrumbs={[{ label: t("nav.users") }]}
        actions={
          isAdmin ? (
            <div className="flex items-center gap-2">
              {canExport && (
                <Button size="sm" variant="outline" onClick={handleExport}>
                  <DownloadIcon className="size-4" />
                  <span className="hidden sm:inline">{tr("Xuất Excel", "Export Excel")}</span>
                </Button>
              )}
              {canCreateUsers && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setImportFile(null);
                      setImportResult(null);
                      setImportError(null);
                      setImportOpen(true);
                    }}
                  >
                    <UploadIcon className="size-4" />
                    <span className="hidden sm:inline">Import</span>
                  </Button>
                  <Button size="sm" onClick={openCreateDialog}>
                    <PlusIcon className="size-4" />
                    <span>{tr("Thêm mới", "Add user")}</span>
                  </Button>
                </>
              )}
            </div>
          ) : null
        }
      />

      {!isAuthLoading && !isAdmin ? (
        <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-4xl mx-auto w-full">
          <div className="rounded-2xl border bg-card p-10 text-center space-y-3">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <ShieldAlertIcon className="size-6" />
            </div>
            <h2 className="text-lg font-bold">{tr("Không có quyền truy cập", "Access denied")}</h2>
            <p className="text-sm text-muted-foreground">
              {tr(
                "Chỉ tài khoản SUPERADMIN hoặc CNBM mới được phép quản lý danh sách người dùng.",
                "Only SUPERADMIN or CNBM accounts can manage users."
              )}
            </p>
            <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
              {tr("Quay lại Trang chủ", "Back to Home")}
            </Button>
          </div>
        </div>
      ) : (
      <>
      <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-6xl mx-auto w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UsersIcon className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">{t("nav.users")}</h1>
              <p className="text-xs text-muted-foreground">
                {tr("Tổng số:", "Total:")} {meta.total} {tr("tài khoản", "accounts")}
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
                    setPage(1);
                    setSearch(e.target.value);
                  }}
                  placeholder="Tìm tên, email, SĐT..."
                  className="pl-8 w-52 sm:w-64"
                />
              </div>
              <Select
                value={roleFilter}
                onValueChange={(val) => {
                  setIsLoading(true);
                  setPage(1);
                  setRoleFilter(val);
                }}
                placeholder="Tất cả vai trò"
                className="w-40 h-9"
                options={[
                  { value: "", label: "Tất cả vai trò" },
                  { value: "SUPERADMIN", label: "Super Admin" },
                  { value: "CNBM", label: "CNBM" },
                  { value: "TM", label: "Trưởng môn" },
                  { value: "GV", label: "Giảng viên" },
                ]}
              />
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setIsLoading(true);
                  setPage(1);
                  setStatusFilter(val);
                }}
                placeholder="Tất cả trạng thái"
                className="w-44 h-9"
                options={[
                  { value: "", label: "Tất cả trạng thái" },
                  { value: "true", label: "Đang hoạt động" },
                  { value: "false", label: "Đã khóa" },
                ]}
              />
            </div>
          </div>

          <div className="rounded-xl border bg-card shadow-xs overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Người dùng</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead>Chuyên ngành</TableHead>
                  <TableHead>SĐT</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      <Loader2Icon className="size-4 animate-spin inline mr-2" />
                      {t("common.loading")}
                    </TableCell>
                  </TableRow>
                ) : users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      {t("common.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((u) => {
                    const allowEdit = canManageUser(u.role, u.id, "edit");
                    const allowToggle = canManageUser(u.role, u.id, "toggle-status");
                    const allowDelete = canManageUser(u.role, u.id, "delete");
                    return (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <Avatar className="size-8">
                              <AvatarImage src={u.avatar || ""} alt={u.name} />
                              <AvatarFallback>
                                {getInitials(u.name, u.email)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="font-medium truncate">{u.name}</div>
                              <div className="text-xs text-muted-foreground truncate">
                                @{u.username}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{u.email}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {ROLE_LABELS[u.role] || u.role}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {u.major || "-"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {u.phone || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={u.isActive ? "default" : "destructive"}>
                            {u.isActive ? "Hoạt động" : "Đã khóa"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            {allowEdit && (
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                title="Chỉnh sửa"
                                onClick={() => openEditDialog(u)}
                              >
                                <EditIcon className="size-3.5" />
                              </Button>
                            )}
                            {allowToggle && (
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                title={u.isActive ? "Khóa tài khoản" : "Mở khóa"}
                                onClick={() => handleToggleActive(u)}
                              >
                                <PowerIcon className="size-3.5" />
                              </Button>
                            )}
                            {allowDelete && (
                              <Button
                                size="icon-xs"
                                variant="ghost"
                                className="text-destructive"
                                title="Xóa"
                                onClick={() => handleDeleteUser(u)}
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Trang {meta.page} / {meta.totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => {
                  setIsLoading(true);
                  setPage((p) => Math.max(1, p - 1));
                }}
              >
                Trước
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= meta.totalPages}
                onClick={() => {
                  setIsLoading(true);
                  setPage((p) => p + 1);
                }}
              >
                Sau
              </Button>
            </div>
          </div>
        </div>

        {/* Create / Edit Dialog */}
        <Dialog open={formOpen} onOpenChange={setFormOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingUser ? "Cập nhật người dùng" : "Thêm người dùng mới"}
              </DialogTitle>
              <DialogDescription>
                {editingUser
                  ? editingUser.email
                  : "Tài khoản mới sẽ tự động được khởi tạo workspace cá nhân."}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveUser} className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="u-name">Họ và tên</Label>
                <Input
                  id="u-name"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>
              {!editingUser && (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="u-email">Email</Label>
                    <Input
                      id="u-email"
                      type="email"
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="u-pass">Mật khẩu (mặc định 123456 nếu để trống)</Label>
                    <Input
                      id="u-pass"
                      type="password"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="u-phone">Số điện thoại</Label>
                  <Input
                    id="u-phone"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="u-dob">Ngày sinh</Label>
                  <Input
                    id="u-dob"
                    type="date"
                    value={formDob}
                    onChange={(e) => setFormDob(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="u-major">Chuyên ngành</Label>
                <Input
                  id="u-major"
                  value={formMajor}
                  onChange={(e) => setFormMajor(e.target.value)}
                />
              </div>
              {(editingUser ? editableRolesForTarget.length > 0 : creatableRoles.length > 0) && (
                <div className="space-y-1">
                  <Label htmlFor="u-role">Vai trò</Label>
                  <Select
                    id="u-role"
                    value={formRole}
                    onValueChange={(val) => setFormRole(val as UserRole)}
                    className="h-9"
                    options={(editingUser
                      ? editableRolesForTarget
                      : creatableRoles
                    ).map((r) => ({
                      value: r,
                      label: ROLE_LABELS[r],
                    }))}
                  />
                </div>
              )}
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

        {/* Import Excel Dialog */}
        <Dialog open={importOpen} onOpenChange={setImportOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import người dùng từ Excel</DialogTitle>
              <DialogDescription>
                Hỗ trợ file .xlsx, .xls, .csv với các cột Họ và tên, Email, Vai trò, SĐT, Chuyên ngành.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleImportSubmit} className="space-y-3">
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                required
              />
              {importError && <p className="text-sm text-destructive">{importError}</p>}
              {importResult && (
                <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
                  <div>
                    Tổng: <strong>{importResult.total}</strong> · Thành công:{" "}
                    <strong className="text-emerald-600">{importResult.successCount}</strong> · Lỗi:{" "}
                    <strong className="text-destructive">{importResult.failedCount}</strong>
                  </div>
                  {importResult.errors.slice(0, 5).map((e, i) => (
                    <div key={i} className="text-destructive">
                      Dòng {e.row} ({e.email || "N/A"}): {e.error}
                    </div>
                  ))}
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setImportOpen(false)}>
                  {t("common.close")}
                </Button>
                <Button type="submit" disabled={isImporting || !importFile}>
                  {isImporting && <Loader2Icon className="size-4 animate-spin" />}
                  <span>Bắt đầu Import</span>
                </Button>
              </DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
      </>
      )}
    </>
  );
}
