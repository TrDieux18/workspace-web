"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FcGoogle } from "react-icons/fc";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/contexts/i18n-context";
import {
  consumeGoogleOAuthCallback,
  startGoogleOAuth,
} from "@/lib/google-oauth";
import { Loader2Icon } from "lucide-react";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const { login, loginWithGoogle } = useAuth();
  const { tr } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handledOAuthRef = useRef(false);

  useEffect(() => {
    if (handledOAuthRef.current) return;
    const result = consumeGoogleOAuthCallback("login");
    if (!result) return;
    handledOAuthRef.current = true;

    void Promise.resolve().then(async () => {
      if ("error" in result) {
        setError(result.error);
        return;
      }

      setIsGoogleLoading(true);
      setError(null);
      try {
        await loginWithGoogle(result.code, result.redirectUri, result.redirectTo);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : tr("Đăng nhập Google thất bại", "Google sign-in failed")
        );
      } finally {
        setIsGoogleLoading(false);
      }
    });
  }, [loginWithGoogle, tr]);

  const isBusy = isLoading || isGoogleLoading;

  const handleGoogleLogin = () => {
    setError(null);
    try {
      const params =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : null;
      const redirectTo = params?.get("redirect") || undefined;
      setIsGoogleLoading(true);
      startGoogleOAuth("login", redirectTo);
    } catch (err: unknown) {
      setIsGoogleLoading(false);
      setError(
        err instanceof Error
          ? err.message
          : tr("Không thể khởi tạo đăng nhập Google", "Could not start Google sign-in")
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const params =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : null;
      const redirectTo = params?.get("redirect") || undefined;
      await login({ email, password }, redirectTo);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : tr("Đăng nhập thất bại", "Sign in failed")
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn("flex flex-col gap-6", className)}
      {...props}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">
            {tr("Đăng nhập tài khoản", "Login to your account")}
          </h1>
          <p className="text-sm text-balance text-muted-foreground">
            {tr(
              "Nhập email của bạn để đăng nhập vào hệ thống",
              "Enter your email below to login to your account"
            )}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-center text-sm font-medium text-destructive">
            {error}
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="name@ptit.edu.vn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isBusy}
          />
        </Field>
        <Field>
          <div className="flex items-center">
            <FieldLabel htmlFor="password">
              {tr("Mật khẩu", "Password")}
            </FieldLabel>
            <a
              href="/forgot-password"
              className="ml-auto text-sm underline-offset-4 hover:underline"
            >
              {tr("Quên mật khẩu?", "Forgot your password?")}
            </a>
          </div>
          <Input
            id="password"
            type="password"
            placeholder="*********"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isBusy}
          />
        </Field>
        <Field>
          <Button type="submit" disabled={isBusy} className="w-full">
            {isLoading && <Loader2Icon className="mr-2 size-4 animate-spin" />}
            {isLoading
              ? tr("Đang đăng nhập...", "Signing in...")
              : tr("Đăng nhập", "Login")}
          </Button>
        </Field>
        <FieldSeparator>{tr("Hoặc tiếp tục với", "Or continue with")}</FieldSeparator>
        <Field>
          <Button
            variant="outline"
            type="button"
            className="w-full"
            disabled={isBusy}
            onClick={handleGoogleLogin}
          >
            {isGoogleLoading ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <FcGoogle className="size-4" />
            )}
            {isGoogleLoading
              ? tr("Đang đăng nhập bằng Google...", "Signing in with Google...")
              : tr("Đăng nhập bằng Google", "Login with Google")}
          </Button>
          <FieldDescription className="text-center">
            {tr("Chưa có tài khoản?", "Don't have an account?")}{" "}
            <a href="/signup" className="underline underline-offset-4">
              {tr("Đăng ký", "Sign up")}
            </a>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  );
}
