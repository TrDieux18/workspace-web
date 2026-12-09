"use client";

import React, { useEffect, useState } from "react";
import { useWorkspace } from "@/contexts/workspace-context";
import { DashboardHeader } from "@/components/dashboard-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/contexts/i18n-context";
import { useFeedback } from "@/contexts/feedback-context";
import { apiClient } from "@/lib/api-client";
import {
  ArrowLeftIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileTextIcon,
  FolderIcon,
  FolderPlusIcon,
  HistoryIcon,
  LinkIcon,
  Loader2Icon,
  PlusIcon,
  SaveIcon,
  SearchIcon,
  Share2Icon,
  ShuffleIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DocFolder {
  id: string;
  name: string;
  _count?: { documents: number };
}

interface AttachedFile {
  id: string;
  url: string;
  originalName: string;
  fileName: string;
  mimeType: string;
  size: number;
}

interface DocumentItem {
  id: string;
  title: string;
  description?: string | null;
  type: "FILE" | "LINK";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  folderId?: string | null;
  linkUrl?: string | null;
  viewCount: number;
  downloadCount: number;
  updatedAt: string;
  folder?: { id: string; name: string } | null;
  file?: AttachedFile | null;
  createdBy?: { id: string; name?: string | null; email: string };
}

interface RandomPickResult {
  randomId: string;
  folderId: string;
  folderName: string;
  documentId: string;
  title: string;
  fileUrl: string | null;
  fileName: string | null;
  pickedAt: string;
  document: DocumentItem;
}

interface HistoryEntry {
  randomId: string;
  folderId: string;
  folderName: string;
  documentId: string;
  title: string;
  fileUrl: string | null;
  fileName: string | null;
  pickedAt: string;
}

export default function DocsPage() {
  const { currentWorkspace } = useWorkspace();
  const { t, tr, locale } = useI18n();
  const { confirm, toast } = useFeedback();
  const workspaceId = currentWorkspace?.id;

  const [folders, setFolders] = useState<DocFolder[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<DocumentItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Active document editor
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editLinkUrl, setEditLinkUrl] = useState("");
  const [editStatus, setEditStatus] = useState<"DRAFT" | "PUBLISHED" | "ARCHIVED">("DRAFT");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Folder create / rename dialog
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState<DocFolder | null>(null);
  const [folderNameInput, setFolderNameInput] = useState("");
  const [isSavingFolder, setIsSavingFolder] = useState(false);

  // Upload File / Link Document dialog
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploadMode, setUploadMode] = useState<"FILE" | "LINK">("FILE");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadDesc, setUploadDesc] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadLinkUrl, setUploadLinkUrl] = useState("");
  const [uploadStatus, setUploadStatus] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED");
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Share Public Exam dialog
  const [shareOpen, setShareOpen] = useState(false);
  const [shareDuration, setShareDuration] = useState(60);
  const [shareCopied, setShareCopied] = useState(false);

  // Random Exam & History dialogs
  const [randomResult, setRandomResult] = useState<RandomPickResult | null>(null);
  const [randomError, setRandomError] = useState<string | null>(null);
  const [isRandomizing, setIsRandomizing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const selectDoc = (doc: DocumentItem | null) => {
    setActiveDoc(doc);
    if (doc) {
      setEditTitle(doc.title);
      setEditContent(doc.description || "");
      setEditLinkUrl(doc.linkUrl || "");
      setEditStatus(doc.status);
    }
  };

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;

    Promise.all([
      apiClient.get<DocFolder[]>("/documents/folders", { workspaceId }),
      apiClient.get<DocumentItem[]>("/documents", {
        workspaceId,
        folderId: selectedFolderId || undefined,
      }),
    ])
      .then(([foldersRes, docsRes]) => {
        if (!active) return;
        const safeFolders = foldersRes || [];
        const safeDocs = docsRes || [];
        setFolders(safeFolders);
        setDocuments(safeDocs);
        setActiveDoc((prev) => {
          if (prev) {
            const matched = safeDocs.find((d) => d.id === prev.id);
            if (matched) return matched;
          }
          const first = safeDocs[0] || null;
          if (first) {
            setEditTitle(first.title);
            setEditContent(first.description || "");
            setEditLinkUrl(first.linkUrl || "");
            setEditStatus(first.status);
          }
          return first;
        });
      })
      .catch((err) => {
        console.error("Lỗi khi tải tài liệu:", err);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId, selectedFolderId, reloadTick]);

  const triggerReload = () => {
    setIsLoading(true);
    setReloadTick((n) => n + 1);
  };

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
          ...(activeDoc.type === "LINK" && { linkUrl: editLinkUrl.trim() || undefined }),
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

  const handleCreateNewNote = async () => {
    if (!workspaceId) return;
    try {
      const newDoc = await apiClient.post<DocumentItem>("/documents", {
        workspaceId,
        folderId: selectedFolderId || undefined,
        title: "Tài liệu chưa đặt tên",
        description: "",
        type: "FILE",
        status: "DRAFT",
      });
      setDocuments((prev) => [newDoc, ...prev]);
      selectDoc(newDoc);
    } catch (err) {
      console.error("Lỗi khi tạo tài liệu mới:", err);
    }
  };

  const handleUploadDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !uploadTitle.trim()) return;
    setUploadError(null);
    setIsUploadingDoc(true);
    try {
      let fileId: string | undefined;
      if (uploadMode === "FILE") {
        if (!uploadFile) {
          setUploadError("Vui lòng chọn file để tải lên.");
          setIsUploadingDoc(false);
          return;
        }
        const fd = new FormData();
        fd.append("file", uploadFile);
        fd.append("workspaceId", workspaceId);
        fd.append("folder", "documents");
        const uploaded = await apiClient.upload<{ file: { id: string } }>("/upload/file", fd);
        fileId = uploaded.file.id;
      }

      const created = await apiClient.post<DocumentItem>("/documents", {
        workspaceId,
        folderId: selectedFolderId || undefined,
        title: uploadTitle.trim(),
        description: uploadDesc.trim() || undefined,
        type: uploadMode,
        status: uploadStatus,
        ...(fileId && { fileId }),
        ...(uploadMode === "LINK" && { linkUrl: uploadLinkUrl.trim() }),
      });

      setUploadDialogOpen(false);
      setUploadTitle("");
      setUploadDesc("");
      setUploadFile(null);
      setUploadLinkUrl("");
      setDocuments((prev) => [created, ...prev]);
      selectDoc(created);
      triggerReload();
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : "Tải lên thất bại.");
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    const ok = await confirm({
      title: tr("Xóa tài liệu", "Delete document"),
      description: tr(
        "Bạn có chắc muốn xóa tài liệu này? Thao tác này không thể hoàn tác.",
        "Are you sure you want to delete this document? This action cannot be undone."
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/documents/${id}`);
      const remaining = documents.filter((d) => d.id !== id);
      setDocuments(remaining);
      if (activeDoc?.id === id) {
        selectDoc(remaining[0] || null);
      }
      toast.success(tr("Đã xóa tài liệu.", "Document deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa tài liệu.", "Could not delete document.")
      );
    }
  };

  const handleDownloadDoc = async (doc: DocumentItem) => {
    try {
      const res = await apiClient.get<{ url: string; downloadCount: number }>(
        `/documents/${doc.id}/download`
      );
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === doc.id ? { ...d, downloadCount: res.downloadCount } : d
        )
      );
      if (activeDoc?.id === doc.id) {
        setActiveDoc({ ...activeDoc, downloadCount: res.downloadCount });
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể tải tài liệu.", "Could not download document.")
      );
    }
  };

  const handleSaveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderNameInput.trim() || !workspaceId) return;
    setIsSavingFolder(true);
    try {
      if (editingFolder) {
        const updated = await apiClient.patch<DocFolder>(
          `/documents/folders/${editingFolder.id}`,
          { name: folderNameInput.trim() }
        );
        setFolders((prev) =>
          prev.map((f) => (f.id === updated.id ? updated : f))
        );
      } else {
        const created = await apiClient.post<DocFolder>("/documents/folders", {
          workspaceId,
          name: folderNameInput.trim(),
        });
        setFolders((prev) => [...prev, created]);
      }
      setFolderDialogOpen(false);
      setEditingFolder(null);
      setFolderNameInput("");
    } catch (err) {
      console.error("Lỗi lưu thư mục:", err);
    } finally {
      setIsSavingFolder(false);
    }
  };

  const handleDeleteFolder = async (folder: DocFolder) => {
    const ok = await confirm({
      title: tr("Xóa thư mục", "Delete folder"),
      description: tr(
        `Bạn có chắc muốn xóa thư mục "${folder.name}"?`,
        `Are you sure you want to delete folder "${folder.name}"?`
      ),
      confirmLabel: t("common.delete"),
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await apiClient.delete(`/documents/folders/${folder.id}`);
      setFolders((prev) => prev.filter((f) => f.id !== folder.id));
      if (selectedFolderId === folder.id) {
        setIsLoading(true);
        setSelectedFolderId(null);
      }
      toast.success(tr("Đã xóa thư mục.", "Folder deleted."));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : tr("Không thể xóa thư mục.", "Could not delete folder.")
      );
    }
  };

  const handlePickRandomExam = async () => {
    if (!selectedFolderId) return;
    setRandomError(null);
    setIsRandomizing(true);
    try {
      const picked = await apiClient.get<RandomPickResult>(
        `/documents/folders/${selectedFolderId}/random`
      );
      setRandomResult(picked);
      if (picked.document) {
        selectDoc(picked.document);
      }
    } catch (err: unknown) {
      setRandomError(err instanceof Error ? err.message : "Không thể chọn đề ngẫu nhiên.");
    } finally {
      setIsRandomizing(false);
    }
  };

  const handleOpenHistory = async () => {
    if (!workspaceId) return;
    setHistoryOpen(true);
    setIsLoadingHistory(true);
    try {
      if (selectedFolderId) {
        const res = await apiClient.get<{ items: HistoryEntry[] }>(
          `/documents/folders/${selectedFolderId}/history`
        );
        setHistoryItems(res.items || []);
      } else {
        const res = await apiClient.get<{
          folders: Array<{ items: HistoryEntry[] }>;
        }>("/documents/history/all", { workspaceId });
        const flat = (res.folders || []).flatMap((f) => f.items || []);
        setHistoryItems(flat);
      }
    } catch (err) {
      console.error("Lỗi tải lịch sử:", err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const shareUrl =
    typeof window !== "undefined" && activeDoc
      ? `${window.location.origin}/exam-public?docId=${activeDoc.id}&duration=${shareDuration}`
      : "";

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  };

  const filteredDocs = documents.filter((d) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      d.title.toLowerCase().includes(q) ||
      d.description?.toLowerCase().includes(q)
    );
  });

  const activeFileUrl = activeDoc?.file?.url || activeDoc?.linkUrl || "";
  const activeMime = activeDoc?.file?.mimeType || "";
  const activeFileName = activeDoc?.file?.originalName || "";
  const isActivePdf =
    activeMime.includes("pdf") || activeFileName.toLowerCase().endsWith(".pdf");
  const isActiveImage = activeMime.startsWith("image/");

  return (
    <>
      <DashboardHeader
          breadcrumbs={[
            { label: currentWorkspace?.name || "Workspace", href: "/dashboard" },
            { label: t("docs.title") },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleOpenHistory}
                title="Lịch sử chọn đề ngẫu nhiên"
              >
                <HistoryIcon className="size-4" />
                <span className="hidden md:inline">Lịch sử đề</span>
              </Button>
              {selectedFolderId && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handlePickRandomExam}
                  disabled={isRandomizing}
                >
                  {isRandomizing ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <ShuffleIcon className="size-4" />
                  )}
                  <span className="hidden sm:inline">Chọn đề ngẫu nhiên</span>
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setUploadMode("FILE");
                  setUploadError(null);
                  setUploadDialogOpen(true);
                }}
              >
                <UploadIcon className="size-4" />
                <span className="hidden sm:inline">Upload / Link</span>
              </Button>
              <Button
                size="sm"
                onClick={handleCreateNewNote}
                className="gap-1.5 shadow-xs bg-purple-600 hover:bg-purple-700 text-white font-medium"
              >
                <PlusIcon className="size-4" />
                <span>{t("docs.createDoc")}</span>
              </Button>
            </div>
          }
        />

        {randomError && (
          <div className="border-b bg-destructive/10 px-4 py-2 text-xs text-destructive flex items-center justify-between">
            <span>{randomError}</span>
            <button type="button" onClick={() => setRandomError(null)} className="underline">
              Đóng
            </button>
          </div>
        )}

        {randomResult && (
          <div className="border-b bg-purple-500/10 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              Đề ngẫu nhiên từ <strong>{randomResult.folderName}</strong>:{" "}
              <strong>{randomResult.title}</strong>
            </span>
            <div className="flex items-center gap-2">
              {randomResult.fileUrl && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setShareOpen(true)}
                >
                  <Share2Icon className="size-3" />
                  <span>Chia sẻ /exam-public</span>
                </Button>
              )}
              <button
                type="button"
                onClick={() => setRandomResult(null)}
                className="text-muted-foreground hover:text-foreground underline"
              >
                Ẩn
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-1 overflow-hidden">
          <div
            className={cn(
              "w-full md:w-80 border-r bg-muted/20 flex flex-col h-full shrink-0",
              activeDoc && "hidden md:flex"
            )}
          >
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

            <div className="p-3 border-b space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1 pb-1">
                <span>{t("docs.folders")}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingFolder(null);
                    setFolderNameInput("");
                    setFolderDialogOpen(true);
                  }}
                  className="hover:text-purple-600 transition-colors cursor-pointer"
                  title={t("docs.createFolder")}
                >
                  <FolderPlusIcon className="size-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsLoading(true);
                  setSelectedFolderId(null);
                }}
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
                <div
                  key={f.id}
                  className={cn(
                    "group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                    selectedFolderId === f.id
                      ? "bg-purple-500/10 text-purple-600 font-semibold"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoading(true);
                      setSelectedFolderId(f.id);
                    }}
                    className="flex flex-1 items-center gap-2 truncate text-left cursor-pointer"
                  >
                    <FolderIcon className="size-3.5 shrink-0" />
                    <span className="truncate">{f.name}</span>
                  </button>
                  <div className="flex items-center gap-1">
                    {f._count?.documents !== undefined && (
                      <span className="text-[10px] opacity-70">
                        {f._count.documents}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFolder(f);
                        setFolderNameInput(f.name);
                        setFolderDialogOpen(true);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-foreground"
                      title="Đổi tên"
                    >
                      <EditIcon className="size-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteFolder(f)}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-destructive"
                      title="Xóa thư mục"
                    >
                      <Trash2Icon className="size-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {filteredDocs.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => selectDoc(doc)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl p-2.5 transition-colors cursor-pointer group",
                      isSelected
                        ? "bg-card border shadow-xs text-foreground font-semibold ring-1 ring-purple-500/30"
                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {doc.type === "LINK" ? (
                        <LinkIcon className="size-4 shrink-0 text-blue-600/80" />
                      ) : (
                        <FileTextIcon className="size-4 shrink-0 text-purple-600/70" />
                      )}
                      <div className="truncate">
                        <p className="text-xs truncate">{doc.title}</p>
                        <span className="text-[10px] text-muted-foreground font-normal">
                          {new Date(doc.updatedAt).toLocaleDateString(
                            locale === "vi" ? "vi-VN" : "en-US"
                          )}
                          {doc.file ? ` · ${doc.file.originalName}` : ""}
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

          <div
            className={cn(
              "flex-1 flex flex-col h-full bg-background overflow-hidden",
              !activeDoc && "hidden md:flex"
            )}
          >
            {activeDoc ? (
              <div className="flex flex-col h-full">
                <div className="flex flex-wrap items-center justify-between border-b px-4 md:px-6 py-3 bg-muted/10 gap-2">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => selectDoc(null)}
                      className="md:hidden h-8 px-2 text-xs gap-1"
                    >
                      <ArrowLeftIcon className="size-3.5" />
                      <span>{t("common.back")}</span>
                    </Button>

                    <Select
                      value={editStatus}
                      onValueChange={(val) =>
                        setEditStatus(
                          val as "DRAFT" | "PUBLISHED" | "ARCHIVED"
                        )
                      }
                      className="w-36 bg-card"
                      options={[
                        { value: "DRAFT", label: t("docs.draft") },
                        { value: "PUBLISHED", label: t("docs.published") },
                        { value: "ARCHIVED", label: "Archived" },
                      ]}
                    />

                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <EyeIcon className="size-3.5" />
                      <span>{activeDoc.viewCount}</span>
                    </span>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <DownloadIcon className="size-3.5" />
                      <span>{activeDoc.downloadCount ?? 0}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeFileUrl && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadDoc(activeDoc)}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <DownloadIcon className="size-3.5" />
                        <span>{tr("Tải xuống", "Download")}</span>
                      </Button>
                    )}
                    {activeDoc.status === "PUBLISHED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShareOpen(true)}
                        className="h-8 gap-1.5 text-xs"
                      >
                        <Share2Icon className="size-3.5" />
                        <span>{tr("Chia sẻ đề", "Share exam")}</span>
                      </Button>
                    )}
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
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-8 max-w-4xl mx-auto w-full space-y-4">
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder={t("docs.titlePlaceholder")}
                    className="text-xl sm:text-2xl font-bold border-0 shadow-none px-0 focus-visible:ring-0 h-auto placeholder:text-muted-foreground/50"
                  />

                  {activeDoc.type === "LINK" && (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editLinkUrl}
                        onChange={(e) => setEditLinkUrl(e.target.value)}
                        placeholder="https://..."
                      />
                      {editLinkUrl && (
                        <a
                          href={editLinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border px-3 py-2 text-xs hover:bg-muted"
                        >
                          <ExternalLinkIcon className="size-3.5" />
                          <span>Mở</span>
                        </a>
                      )}
                    </div>
                  )}

                  {activeDoc.file && (
                    <div className="rounded-xl border bg-muted/30 p-3 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 truncate">
                          <Badge variant="secondary">{activeDoc.file.mimeType}</Badge>
                          <span className="font-medium truncate">
                            {activeDoc.file.originalName}
                          </span>
                        </div>
                        <span className="text-muted-foreground shrink-0">
                          {(activeDoc.file.size / 1024).toFixed(1)} KB
                        </span>
                      </div>

                      {isActivePdf && (
                        <iframe
                          src={activeDoc.file.url}
                          title={activeDoc.title}
                          className="h-96 w-full rounded-lg border bg-white"
                        />
                      )}

                      {isActiveImage && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={activeDoc.file.url}
                          alt={activeDoc.title}
                          className="max-h-96 rounded-lg border object-contain"
                        />
                      )}
                    </div>
                  )}

                  <textarea
                    rows={14}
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
                  onClick={handleCreateNewNote}
                  className="mt-4 gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-medium"
                >
                  <PlusIcon className="size-4" />
                  <span>{t("docs.createDoc")}</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Folder Create / Rename Dialog */}
        <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FolderPlusIcon className="size-4 text-purple-600" />
                {editingFolder ? tr("Đổi tên thư mục", "Rename folder") : t("docs.createFolder")}
              </DialogTitle>
              <DialogDescription>{currentWorkspace?.name}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveFolder} className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="folder-name">{t("docs.folders")} *</Label>
                <Input
                  id="folder-name"
                  placeholder={tr("Ngân hàng đề, Quy trình, Tài liệu...", "Exam bank, Procedures, Docs...")}
                  value={folderNameInput}
                  onChange={(e) => setFolderNameInput(e.target.value)}
                  required
                  disabled={isSavingFolder}
                  autoFocus
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFolderDialogOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingFolder || !folderNameInput.trim()}
                  className="bg-purple-600 hover:bg-purple-700 text-white"
                >
                  {isSavingFolder && <Loader2Icon className="mr-2 size-4 animate-spin" />}
                  {editingFolder ? t("common.save") : t("common.create")}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Upload File / Link Document Dialog */}
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{tr("Thêm tài liệu File / Link", "Add File / Link document")}</DialogTitle>
              <DialogDescription>
                {tr(
                  "Tải file lên Cloudinary (PDF, Word, Excel, Ảnh) hoặc gắn liên kết ngoài.",
                  "Upload a file to Cloudinary (PDF, Word, Excel, Image) or attach an external link."
                )}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUploadDocSubmit} className="space-y-3">
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={uploadMode === "FILE" ? "default" : "outline"}
                  onClick={() => setUploadMode("FILE")}
                >
                  File Upload
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={uploadMode === "LINK" ? "default" : "outline"}
                  onClick={() => setUploadMode("LINK")}
                >
                  Link URL
                </Button>
              </div>
              <div className="space-y-1">
                <Label htmlFor="up-title">{tr("Tiêu đề *", "Title *")}</Label>
                <Input
                  id="up-title"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  required
                />
              </div>
              {uploadMode === "FILE" ? (
                <div className="space-y-1">
                  <Label htmlFor="up-file">{tr("Chọn File *", "Choose File *")}</Label>
                  <Input
                    id="up-file"
                    type="file"
                    onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                    required
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="up-link">URL *</Label>
                  <Input
                    id="up-link"
                    type="url"
                    placeholder="https://..."
                    value={uploadLinkUrl}
                    onChange={(e) => setUploadLinkUrl(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="up-desc">{tr("Mô tả", "Description")}</Label>
                <Input
                  id="up-desc"
                  value={uploadDesc}
                  onChange={(e) => setUploadDesc(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="up-status">{tr("Trạng thái", "Status")}</Label>
                <Select
                  id="up-status"
                  value={uploadStatus}
                  onValueChange={(val) =>
                    setUploadStatus(val as "DRAFT" | "PUBLISHED")
                  }
                  className="h-9"
                  options={[
                    { value: "PUBLISHED", label: t("docs.published") },
                    { value: "DRAFT", label: t("docs.draft") },
                  ]}
                />
              </div>
              {uploadError && <p className="text-sm text-destructive">{uploadError}</p>}
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setUploadDialogOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={isUploadingDoc}>
                  {isUploadingDoc && <Loader2Icon className="size-4 animate-spin" />}
                  <span>{t("docs.createDoc")}</span>
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Share Public Exam Dialog */}
        <Dialog open={shareOpen} onOpenChange={setShareOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{tr("Chia sẻ đề thi công khai", "Share public exam")}</DialogTitle>
              <DialogDescription>
                {tr(
                  "Người nhận mở đường dẫn dưới đây không cần đăng nhập (áp dụng với tài liệu PUBLISHED).",
                  "Recipients can open the link below without logging in (applies to PUBLISHED documents)."
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="share-dur">{tr("Thời lượng làm bài (phút)", "Duration (minutes)")}</Label>
                <Input
                  id="share-dur"
                  type="number"
                  min={1}
                  max={300}
                  value={shareDuration}
                  onChange={(e) => setShareDuration(Math.max(1, Number(e.target.value) || 60))}
                />
              </div>
              <div className="flex items-center gap-2">
                <Input value={shareUrl} readOnly className="text-xs" />
                <Button type="button" size="sm" onClick={handleCopyShareUrl}>
                  {shareCopied ? (
                    <CheckIcon className="size-4 text-emerald-500" />
                  ) : (
                    <CopyIcon className="size-4" />
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Random History Dialog */}
        <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Lịch sử chọn đề ngẫu nhiên</DialogTitle>
              <DialogDescription>
                {selectedFolderId
                  ? "Lịch sử trong thư mục đang chọn"
                  : "Lịch sử tất cả thư mục trong workspace"}
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {isLoadingHistory ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                  <Loader2Icon className="size-4 animate-spin" />
                  <span>{t("common.loading")}</span>
                </div>
              ) : historyItems.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Chưa có lịch sử chọn đề ngẫu nhiên.
                </p>
              ) : (
                historyItems.map((item) => (
                  <div
                    key={item.randomId}
                    className="flex items-center justify-between rounded-lg border p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{item.title}</p>
                      <p className="text-muted-foreground">
                        {item.folderName} · {new Date(item.pickedAt).toLocaleString("vi-VN")}
                      </p>
                    </div>
                    {item.fileUrl && (
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-purple-600 hover:underline shrink-0 ml-2"
                      >
                        Mở file
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
