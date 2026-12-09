"use client";

import React, { useCallback, useEffect, useState } from "react";
import { DashboardHeader } from "@/components/dashboard-header";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api-client";
import { usePermissions } from "@/hooks/use-permissions";
import {
  Building2Icon,
  Edit2Icon,
  Loader2Icon,
  PlusIcon,
  PowerIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TenantItem {
  id: string;
  code: string;
  name: string;
  address?: string | null;
  status: "active" | "inactive" | "pending";
  schemaName: string;
  owner?: { id: string; name?: string | null; email: string } | null;
  _count?: { users: number };
}

export default function TenantsPage() {
  const { isSuperAdmin } = usePermissions();
  const { t, tr } = useI18n();
  const { confirm, toast } = useFeedback();

  const [tenants, setTenants] = useState<TenantItem[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<TenantItem | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState<"active" | "inactive" | "pending">("active");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchTenants = useCallback(async () => {
    if (!isSuperAdmin) {
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<TenantItem[]>("/tenants", {
        ...(search.trim() && { search: search.trim() }),
      });
      setTenants(data || []);
    } catch (err) {
      console.error("Lỗi khi tải danh sách đơn vị:", err);
    } finally {
      setIsLoading(false);
    }
  }, [isSuperAdmin, search]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!cancelled) {
        await fetchTenants();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchTenants]);

  const openCreateDialog = () => {
    setEditingTenant(null);
    setCode("");
    setName("");
    setAddress("");
    setStatus("active");
    setFormError(null);
    setDialogOpen(true);
  };

  const openEditDialog = (tenant: TenantItem) => {
    setEditingTenant(tenant);
    setCode(tenant.code);
    setName(tenant.name);
    setAddress(tenant.address || "");
    setStatus(tenant.status);
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFormError(null);

    try {
      if (editingTenant) {
        await apiClient.patch(`/tenants/${editingTenant.id}`, {
          name: name.trim(),
          address: address.trim() || null,
          status,
        });
      } else {
        await apiClient.post("/tenants", {
          code: code.trim(),
          name: name.trim(),
          address: address.trim() || undefined,
          status,
        });
      }
      setDialogOpen(false);
      await fetchTenants();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Không thể lưu đơn vị");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (id: string) => {
    try {
      await apiClient.patch(`/tenants/${id}/toggle-status`);
      await fetchTenants();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (tenant: TenantItem) => {
    const ok = await confirm({
      title: tr("Xóa mềm đơn vị", "Soft-delete tenant"),
      description: tr(
        `Bạn có chắc muốn xóa mềm đơn vị "${tenant.name}" (${tenant.code})?`,
        `Are you sure you want to soft-delete tenant "${tenant.name}" (${tenant.code})?`
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/tenants/${tenant.id}`);
      await fetchTenants();
      toast.success(tr("Đã xóa mềm đơn vị.", "Tenant deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa đơn vị.", "Could not delete tenant.")
      );
    }
  };

  return (
    <>
        <DashboardHeader
          breadcrumbs={[{ label: t("nav.tenants") }]}
          actions={
            isSuperAdmin ? (
              <Button
                size="sm"
                onClick={openCreateDialog}
                className="gap-1.5 text-xs bg-purple-600 hover:bg-purple-700 text-white"
              >
                <PlusIcon className="size-3.5" />
                <span>{tr("Thêm đơn vị", "Add Tenant")}</span>
              </Button>
            ) : null
          }
        />

        <div className="flex flex-1 flex-col gap-5 p-4 md:p-6 max-w-6xl mx-auto w-full overflow-y-auto">
          {!isSuperAdmin ? (
            <div className="rounded-2xl border bg-card p-10 text-center space-y-3">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <ShieldAlertIcon className="size-6" />
              </div>
              <h2 className="text-lg font-bold">
                {tr("Không có quyền truy cập", "Access Denied")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {tr(
                  "Chỉ tài khoản SUPERADMIN mới được phép quản lý các đơn vị (Tenants).",
                  "Only SUPERADMIN accounts can manage tenants."
                )}
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border bg-card p-4 md:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 shrink-0">
                    <Building2Icon className="size-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold tracking-tight">
                      {tr("Đơn vị / Cơ sở", "Tenants / Campuses")} ({tenants.length})
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {tr(
                        "Quản lý các đơn vị trực thuộc hệ thống (Shared-Schema Tenancy).",
                        "Manage organization tenants (Shared-Schema Tenancy)."
                      )}
                    </p>
                  </div>
                </div>

                <div className="relative w-full sm:w-64">
                  <SearchIcon className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tr("Tìm mã, tên, địa chỉ...", "Search code, name, address...")}
                    className="pl-8 h-8 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-2xl border bg-card shadow-xs overflow-hidden divide-y divide-border/60">
                {isLoading ? (
                  <div className="flex h-48 items-center justify-center">
                    <Loader2Icon className="size-6 animate-spin text-purple-600" />
                  </div>
                ) : tenants.length === 0 ? (
                  <div className="p-12 text-center text-xs text-muted-foreground">
                    {tr("Chưa có đơn vị nào.", "No tenants found.")}
                  </div>
                ) : (
                  tenants.map((tenant) => (
                    <div
                      key={tenant.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-muted/20"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="rounded bg-purple-500/10 px-2 py-0.5 text-[11px] font-bold text-purple-600">
                            {tenant.code}
                          </span>
                          <h3 className="text-sm font-semibold truncate">{tenant.name}</h3>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                              tenant.status === "active"
                                ? "bg-emerald-500/10 text-emerald-600"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {tenant.status}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {tenant.address || "Chưa cập nhật địa chỉ"} • Schema:{" "}
                          <code>{tenant.schemaName}</code>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs text-muted-foreground">
                          <UsersIcon className="size-3.5" />
                          {tenant._count?.users ?? 0}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleStatus(tenant.id)}
                          title="Bật/tắt trạng thái"
                          className="size-8"
                        >
                          <PowerIcon className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(tenant)}
                          title="Chỉnh sửa"
                          className="size-8"
                        >
                          <Edit2Icon className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(tenant)}
                          title="Xóa mềm"
                          className="size-8 text-muted-foreground hover:text-rose-600"
                        >
                          <Trash2Icon className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingTenant
                  ? tr("Cập nhật đơn vị", "Update Tenant")
                  : tr("Tạo đơn vị mới", "Create Tenant")}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              {formError && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-destructive font-medium">
                  {formError}
                </div>
              )}

              <div className="space-y-1">
                <Label>{tr("Mã đơn vị *", "Tenant Code *")}</Label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="PTIT_HN"
                  required
                  disabled={Boolean(editingTenant) || isSaving}
                />
              </div>

              <div className="space-y-1">
                <Label>{tr("Tên đơn vị *", "Tenant Name *")}</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="PTIT - Hanoi Campus"
                  required
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-1">
                <Label>{tr("Địa chỉ", "Address")}</Label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={tr("Số 13 Trịnh Văn Bô...", "Campus address...")}
                  disabled={isSaving}
                />
              </div>

              <div className="space-y-1">
                <Label>{tr("Trạng thái", "Status")}</Label>
                <Select
                  value={status}
                  onValueChange={(val) =>
                    setStatus(val as "active" | "inactive" | "pending")
                  }
                  disabled={isSaving}
                  className="h-9 bg-card"
                  options={[
                    { value: "active", label: tr("Hoạt động (active)", "active") },
                    { value: "inactive", label: tr("Tạm khóa (inactive)", "inactive") },
                    { value: "pending", label: tr("Chờ duyệt (pending)", "pending") },
                  ]}
                />
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isSaving && <Loader2Icon className="size-3.5 animate-spin mr-1" />}
                  {t("common.save")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
    </>
  );
}
