"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";

const ONBOARDING_DONE_PREFIX = "ptit_onboarding_done_v1_";
const ONBOARDING_PENDING_PREFIX = "ptit_onboarding_pending_v1_";
const ONBOARDING_CHANGE_EVENT = "ptit:onboarding-change";

function safeGetItem(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / private mode errors.
  }
}

function safeRemoveItem(key: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}

function notifyOnboardingChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ONBOARDING_CHANGE_EVENT));
}

function subscribeOnboarding(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ONBOARDING_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(ONBOARDING_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function markOnboardingPending(userId: string): void {
  if (!userId) return;
  if (safeGetItem(`${ONBOARDING_DONE_PREFIX}${userId}`) === "1") return;
  safeSetItem(`${ONBOARDING_PENDING_PREFIX}${userId}`, "1");
  notifyOnboardingChange();
}

interface OnboardingContextType {
  isOpen: boolean;
  openGuide: () => void;
  closeGuide: () => void;
  skipGuide: () => void;
  completeGuide: () => void;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(
  undefined
);

export function OnboardingProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [manualOpen, setManualOpen] = useState(false);

  const userId = user?.id;
  const isDashboardRoute = Boolean(pathname?.startsWith("/dashboard"));

  const shouldAutoOpen = useSyncExternalStore(
    subscribeOnboarding,
    () => {
      if (!userId || !isDashboardRoute) return false;
      const isDone = safeGetItem(`${ONBOARDING_DONE_PREFIX}${userId}`) === "1";
      const isPending =
        safeGetItem(`${ONBOARDING_PENDING_PREFIX}${userId}`) === "1";
      return isPending && !isDone;
    },
    () => false
  );

  const isOpen = manualOpen || shouldAutoOpen;

  const markFinished = useCallback(() => {
    if (userId) {
      safeSetItem(`${ONBOARDING_DONE_PREFIX}${userId}`, "1");
      safeRemoveItem(`${ONBOARDING_PENDING_PREFIX}${userId}`);
      notifyOnboardingChange();
    }
    setManualOpen(false);
  }, [userId]);

  const openGuide = useCallback(() => {
    setManualOpen(true);
  }, []);

  const closeGuide = useCallback(() => {
    markFinished();
  }, [markFinished]);

  return (
    <OnboardingContext.Provider
      value={{
        isOpen,
        openGuide,
        closeGuide,
        skipGuide: markFinished,
        completeGuide: markFinished,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error("useOnboarding must be used within an OnboardingProvider");
  }
  return context;
}

export function useOptionalOnboarding() {
  return useContext(OnboardingContext);
}
