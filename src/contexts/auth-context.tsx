"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { markOnboardingPending } from "@/contexts/onboarding-context";

export interface User {
  id: string;
  email: string;
  username?: string;
  name?: string;
  role: string;
  phone?: string;
  major?: string | null;
  dateOfBirth?: string | null;
  avatar?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RegisterDto {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (dto: LoginDto, redirectTo?: string) => Promise<void>;
  register: (dto: RegisterDto) => Promise<void>;
  loginWithGoogle: (
    code: string,
    redirectUri: string,
    redirectTo?: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getCachedUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isSubscribed = true;
    let meSettled = false;

    // Hydrate cached session via microtask (<0.1ms, no rAF frame stall) so workspaces & tasks load in parallel with /api/auth/me
    queueMicrotask(() => {
      if (!meSettled && isSubscribed) {
        const cached = getCachedUser();
        if (cached) setUser(cached);
      }
    });

    // Verify session via Next.js Route Handler /api/auth/me
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) throw new Error("Chưa đăng nhập");
        const json = await res.json();
        const userData: User = json.data || json;
        meSettled = true;
        if (isSubscribed) {
          setUser(userData);
          localStorage.setItem("user", JSON.stringify(userData));
        }
      })
      .catch(() => {
        meSettled = true;
        if (isSubscribed) {
          setUser(null);
          localStorage.removeItem("user");
          localStorage.removeItem("cached_workspaces_v1");
        }
      })
      .finally(() => {
        if (isSubscribed) setIsLoading(false);
      });

    return () => {
      isSubscribed = false;
    };
  }, []);

  const login = async (dto: LoginDto, redirectTo?: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dto),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.message || "Đăng nhập thất bại");
    }

    const userData: User = data.user;
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
    const safeRedirect =
      redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
        ? redirectTo
        : "/dashboard";
    router.push(safeRedirect);
  };

  const register = async (dto: RegisterDto) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dto),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.message || "Đăng ký thất bại");
    }

    const userData: User = data.user;
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
    markOnboardingPending(userData.id);
    router.push("/dashboard");
  };

  const loginWithGoogle = async (
    code: string,
    redirectUri: string,
    redirectTo?: string
  ) => {
    const res = await fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, redirectUri }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(data?.message || "Đăng nhập Google thất bại");
    }

    const userData: User = data.user;
    setUser(userData);
    localStorage.setItem("user", JSON.stringify(userData));
    if (data.isNewUser) {
      markOnboardingPending(userData.id);
    }

    const safeRedirect =
      redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
        ? redirectTo
        : "/dashboard";
    router.push(safeRedirect);
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      localStorage.removeItem("user");
      router.push("/login");
    }
  };

  const refreshProfile = async () => {
    const res = await fetch("/api/auth/me");
    if (res.ok) {
      const data = await res.json();
      const userData: User = data.data || data;
      setUser(userData);
      localStorage.setItem("user", JSON.stringify(userData));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        loginWithGoogle,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
