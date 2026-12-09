"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useOptionalI18n } from "@/contexts/i18n-context";
import { cn } from "@/lib/utils";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  InfoIcon,
  XIcon,
} from "lucide-react";

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "default";
}

export type ToastKind = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
  action?: ToastAction;
}

interface FeedbackContextType {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  toast: {
    success: (message: string) => void;
    error: (message: string) => void;
    info: (message: string, action?: ToastAction) => void;
  };
}

const FeedbackContext = createContext<FeedbackContextType | null>(null);

const TOAST_TTL_MS = 4000;

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const i18n = useOptionalI18n();
  const isVi = (i18n?.locale ?? "vi") === "vi";

  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const resolverRef = useRef<((value: boolean) => void) | null>(null);
  const nextToastIdRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const resolvePendingConfirm = useCallback((value: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setConfirmState(null);
    resolve?.(value);
  }, []);

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastKind, message: string, action?: ToastAction) => {
      const text = message.trim();
      if (!text) return;

      const id = nextToastIdRef.current++;
      setToasts((prev) => [...prev.slice(-4), { id, kind, message: text, action }]);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, TOAST_TTL_MS);
      timersRef.current.set(id, timer);
    },
    []
  );

  const confirm = useCallback((options: ConfirmOptions) => {
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }
    setConfirmState(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo<FeedbackContextType>(
    () => ({
      confirm,
      toast: {
        success: (message: string) => pushToast("success", message),
        error: (message: string) => pushToast("error", message),
        info: (message: string, action?: ToastAction) =>
          pushToast("info", message, action),
      },
    }),
    [confirm, pushToast]
  );

  const isDestructive = confirmState?.variant === "destructive";
  const defaultConfirmLabel = isVi ? "Xác nhận" : "Confirm";
  const defaultCancelLabel = isVi ? "Hủy" : "Cancel";
  const closeAriaLabel = isVi ? "Đóng thông báo" : "Dismiss notification";

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      <Dialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) resolvePendingConfirm(false);
        }}
      >
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle
              className={cn(
                "flex items-center gap-2",
                isDestructive && "text-destructive"
              )}
            >
              {isDestructive && (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                  <AlertTriangleIcon className="size-4" />
                </span>
              )}
              <span>{confirmState?.title}</span>
            </DialogTitle>
            <DialogDescription>{confirmState?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => resolvePendingConfirm(false)}
            >
              {confirmState?.cancelLabel || defaultCancelLabel}
            </Button>
            <Button
              type="button"
              variant={isDestructive ? "destructive" : "default"}
              onClick={() => resolvePendingConfirm(true)}
            >
              {confirmState?.confirmLabel || defaultConfirmLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role={item.kind === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium shadow-lg backdrop-blur-xs",
              item.kind === "error" &&
                "border-destructive/30 bg-background text-destructive",
              item.kind === "success" &&
                "border-emerald-500/30 bg-background text-emerald-700 dark:text-emerald-300",
              item.kind === "info" &&
                "border-blue-500/30 bg-background text-blue-700 dark:text-blue-300"
            )}
          >
            {item.kind === "error" ? (
              <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            ) : item.kind === "success" ? (
              <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
            ) : (
              <InfoIcon className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="flex-1 min-w-0 space-y-1.5">
              <span className="block leading-relaxed">{item.message}</span>
              {item.action && (
                <button
                  type="button"
                  onClick={() => {
                    item.action?.onClick();
                    dismissToast(item.id);
                  }}
                  className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                >
                  {item.action.label}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label={closeAriaLabel}
              className="rounded p-0.5 opacity-70 transition-opacity hover:opacity-100"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextType {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used within a FeedbackProvider");
  }
  return ctx;
}
