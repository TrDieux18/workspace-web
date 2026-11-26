"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardHeader } from "@/components/dashboard-header";
import {
  SidebarInset,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/contexts/i18n-context";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api-client";
import {
  FileTextIcon,
  FolderIcon,
  PlusIcon,
  Trash2Icon,
  SaveIcon,
  EyeIcon,
  FolderPlusIcon,
  Loader2Icon,
  SearchIcon,
  CheckIcon,
  ArrowLeftIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DocFolder {
  id: string;
  name: string;
  _count?: { documents: number };
}

interface DocumentItem {
  id: string;
  title: string;
  description?: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  folderId?: string | null;
  viewCount: number;
  updatedAt: string;
  folder?: { id: string; name: string } | null;
  createdBy?: { id: string; name?: string | null; email: string };
}

export default function DocsPage() {
  const { currentWorkspace, isLoading: isWsLoading } = useWorkspace();
  const { t, locale } = useI18n();
  const [folders, setFolders] = useState<DocFolder[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<DocumentItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Editing state for active document
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editStatus, setEditStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Create folder dialog
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  // Fetch folders and documents
  const fetchData = useCallback(async () => {
    if (!currentWorkspace?.id) {
      setFolders([]);
      setDocuments([]);
      setIsLoading(false);
      return;
    }

    try {
      const [foldersRes, docsRes] = await Promise.all([
        apiClient.get<DocFolder[]>("/documents/folders", {
          workspaceId: currentWorkspace.id,
        }),
        apiClient.get<DocumentItem[]>("/documents", {
          workspaceId: currentWorkspace.id,
          folderId: selectedFolderId || undefined,
        }),
      ]);

      setFolders(foldersRes || []);
      setDocuments(docsRes || []);

      if (docsRes && docsRes.length > 0 && !activeDoc) {
        setActiveDoc(docsRes[0]);
        setEditTitle(docsRes[0].title);
        setEditContent(docsRes[0].description || "");
        setEditStatus(docsRes[0].status as any);
      }
    } catch (err) {
      console.error("Lỗi khi tải tài liệu:", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentWorkspace?.id, selectedFolderId]);

  useEffect(() => {
    setIsLoading(true);
    fetchData();
  }, [fetchData]);

  // Chọn document để đọc/sửa
  const handleSelectDoc = (doc: DocumentItem) => {
    setActiveDoc(doc);
    setEditTitle(doc.title);
    setEditContent(doc.description || "");
    setEditStatus(doc.status as any);
  };

  // Lưu tài liệu
  const handleSaveDoc = async () => {
    if (!activeDoc) return;
    setIsSaving(true);
    try {
      const updated = await apiClient.patch<DocumentItem>(
        `/documents/${activeDoc.id}`,
        {
          title: editTitle,
          description: editContent,
          status: editStatus,
        }
      );
      setActiveDoc(updated);
      setDocuments((prev) =>
        prev.map((d) => (d.id === updated.id ? updated : d))
      );
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err) {
      console.error("Lỗi khi lưu tài liệu:", err);
    } finally {
      setIsSaving(false);
    }
  };

  // Tạo tài liệu mới
  const handleCreateNewDoc = async () => {
    if (!currentWorkspace?.id) return;

    try {
      const newDoc = await apiClient.post<DocumentItem>("/documents", {
        workspaceId: currentWorkspace.id,
        folderId: selectedFolderId || undefined,
        title: "Tài liệu chưa đặt tên",
        description: "",
        status: "DRAFT",
      });

      setDocuments((prev) => [newDoc, ...prev]);
      handleSelectDoc(newDoc);
    } catch (err) {
      console.error("Lỗi khi tạo tài liệu mới:", err);
    }
  };

  // Xóa tài liệu
  const handleDeleteDoc = async (id: string) => {
    if (!confirm("Bạn có chắc muốn xóa tài liệu này?")) return;

    try {
      await apiClient.delete(`/documents/${id}`);
      const remaining = documents.filter((d) => d.id !== id);
      setDocuments(remaining);
      if (activeDoc?.id === id) {
        if (remaining.length > 0) {
          handleSelectDoc(remaining[0]);
        } else {
          setActiveDoc(null);
        }
      }
    } catch (err) {
      console.error("Lỗi khi xóa tài liệu:", err);
    }
  };

  // Tạo thư mục mới
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !currentWorkspace?.id) return;

    setIsCreatingFolder(true);
    try {
      const folder = await apiClient.post<DocFolder>("/documents/folders", {
        workspaceId: currentWorkspace.id,
        name: newFolderName.trim(),
      });
      setFolders((prev) => [...prev, folder]);
      setNewFolderName("");
      setCreateFolderOpen(false);
    } catch (err) {
      console.error("Lỗi khi tạo thư mục:", err);
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const filteredDocs = documents.filter((d) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.title.toLowerCase().includes(q) ||
      d.description?.toLowerCase().includes(q)
    );
  });

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        {/* Responsive Top Header */}
        <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("docs.title") },
          ]}
          actions={
            <Button
              size="sm"
              onClick={handleCreateNewDoc}
              className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
            >
              <PlusIcon className="size-4" />
              <span>{t("docs.createDoc")}</span>
            </Button>
          }
        />

        {/* Docs Split Layout */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left Panel: Folders & Docs List (Responsive: hide on mobile if doc is active) */}
          <div
            className={cn(
              "w-full md:w-80 border-r bg-muted/20 flex flex-col h-full shrink-0",
              activeDoc && "hidden md:flex"
            )}
          >
            {/* Search */}
            <div className="p-3 border-b">
              <div className="relative">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  placeholder={t("common.search")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 pl-8 text-xs bg-card"
                />
              </div>
            </div>

            {/* Folders list */}
            <div className="p-3 border-b space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1 pb-1">
                <span>{t("docs.folders")}</span>
                <button
                  type="button"
                  onClick={() => setCreateFolderOpen(true)}
                  className="hover:text-purple-600 transition-colors cursor-pointer"
                  title={t("docs.createFolder")}
                >
                  <FolderPlusIcon className="size-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSelectedFolderId(null)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  selectedFolderId === null
                    ? "bg-purple-500/10 text-purple-600 font-semibold"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <FileTextIcon className="size-3.5" />
                <span>{t("docs.allDocs")}</span>
              </button>

              {folders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFolderId(f.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    selectedFolderId === f.id
                      ? "bg-purple-500/10 text-purple-600 font-semibold"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <FolderIcon className="size-3.5" />
                    <span className="truncate">{f.name}</span>
                  </div>
                  {f._count?.documents !== undefined && (
                    <span className="text-[10px] opacity-70">
                      {f._count.documents}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Documents List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredDocs.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => handleSelectDoc(doc)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl p-2.5 transition-colors cursor-pointer group",
                      isSelected
                        ? "bg-card border shadow-xs text-foreground font-semibold ring-1 ring-purple-500/30"
                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileTextIcon className="size-4 shrink-0 text-purple-600/70" />
                      <div className="truncate">
                        <p className="text-xs truncate">{doc.title}</p>
                        <span className="text-[10px] text-muted-foreground font-normal">
                          {new Date(doc.updatedAt).toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US")}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDoc(doc.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-rose-600 transition-opacity"
                    >
                      <Trash2Icon className="size-3.5" />
                    </button>
                  </div>
                );
              })}

              {filteredDocs.length === 0 && !isLoading && (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  {t("docs.emptyMessage")}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Document Editor / Reader (Responsive: hide on mobile if no doc selected) */}
          <div
            className={cn(
              "flex-1 flex flex-col h-full bg-background overflow-hidden",
              !activeDoc && "hidden md:flex"
            )}
          >
            {activeDoc ? (
              <div className="flex flex-col h-full">
                {/* Editor Top Bar */}
                <div className="flex items-center justify-between border-b px-4 md:px-6 py-3 bg-muted/10 gap-2">
                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Mobile Back Button */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveDoc(null)}
                      className="md:hidden h-8 px-2 text-xs gap-1"
                    >
                      <ArrowLeftIcon className="size-3.5" />
                      <span>{t("common.back")}</span>
                    </Button>

                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as any)}
                      className="rounded-md border bg-card px-2 py-1 text-xs font-semibold shadow-xs"
                    >
                      <option value="DRAFT">{t("docs.draft")}</option>
                      <option value="PUBLISHED">{t("docs.published")}</option>
                    </select>

                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <EyeIcon className="size-3.5" />
                      <span className="hidden sm:inline">{activeDoc.viewCount} {locale === "vi" ? "lượt xem" : "views"}</span>
                    </span>
                  </div>

                  <Button
                    size="sm"
                    onClick={handleSaveDoc}
                    disabled={isSaving}
                    className="h-8 gap-1.5 text-xs font-medium bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    {isSaving ? (
                      <Loader2Icon className="size-3.5 animate-spin" />
                    ) : saveSuccess ? (
                      <CheckIcon className="size-3.5 text-emerald-300" />
                    ) : (
                      <SaveIcon className="size-3.5" />
                    )}
                    <span>{saveSuccess ? t("common.saved") : t("common.save")}</span>
                  </Button>
                </div>

                {/* Editor Content Area */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-8 max-w-3xl mx-auto w-full space-y-4">
                  {/* Title */}
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder={t("docs.titlePlaceholder")}
                    className="text-xl sm:text-2xl font-bold border-0 shadow-none px-0 focus-visible:ring-0 h-auto placeholder:text-muted-foreground/50"
                  />

                  {/* Body Textarea */}
                  <textarea
                    rows={20}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    placeholder={t("docs.contentPlaceholder")}
                    className="w-full resize-none border-0 bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-0"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-12 text-center">
                <FileTextIcon className="size-12 text-muted-foreground/40 mb-3" />
                <h3 className="text-lg font-bold">{t("docs.selectPrompt")}</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-1">
                  {t("docs.subtitle")}
                </p>
                <Button
                  size="sm"
                  onClick={handleCreateNewDoc}
                  className="mt-4 gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-medium"
                >
                  <PlusIcon className="size-4" />
                  <span>{t("docs.createDoc")}</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Create Folder Dialog */}
        <Dialog open={createFolderOpen} onOpenChange={setCreateFolderOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FolderPlusIcon className="size-4 text-purple-600" />
                {t("docs.createFolder")}
              </DialogTitle>
              <DialogDescription>
                {currentWorkspace?.name}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleCreateFolder} className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="folder-name">{t("docs.folders")} *</Label>
                <Input
                  id="folder-name"
                  placeholder="Engineering, Guides, Product Specs..."
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  required
                  disabled={isCreatingFolder}
                  autoFocus
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateFolderOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isCreatingFolder || !newFolderName.trim()}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isCreatingFolder && <Loader2Icon className="mr-2 size-4 animate-spin" />}
                  {t("common.create")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </SidebarInset>
    </SidebarProvider>
  );
}
