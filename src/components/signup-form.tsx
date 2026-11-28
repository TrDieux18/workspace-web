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
import {
  consumeGoogleOAuthCallback,
  startGoogleOAuth,
} from "@/lib/google-oauth";
import { Loader2Icon } from "lucide-react";

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const { register, loginWithGoogle } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handledOAuthRef = useRef(false);

  useEffect(() => {
    if (handledOAuthRef.current) return;
    const result = consumeGoogleOAuthCallback("signup");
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
          err instanceof Error ? err.message : "Đăng nhập Google thất bại"
        );
      } finally {
        setIsGoogleLoading(false);
      }
    });
  }, [loginWithGoogle]);

  const isBusy = isLoading || isGoogleLoading;

  const handleGoogleSignup = () => {
    setError(null);
    try {
      setIsGoogleLoading(true);
      startGoogleOAuth("signup");
    } catch (err: unknown) {
      setIsGoogleLoading(false);
      setError(
        err instanceof Error ? err.message : "Không thể khởi tạo đăng nhập Google"
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp!");
      return;
    }

    if (password.length < 6) {
      setError("Mật khẩu phải có ít nhất 6 ký tự!");
      return;
    }

    setIsLoading(true);

    try {
      await register({ name, email, password });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Đăng ký thất bại");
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
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Fill in the form below to create your account
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-center text-sm font-medium text-destructive">
            {error}
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="name">Full Name</FieldLabel>
          <Input
            id="name"
            type="text"
            placeholder="John Doe"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={isBusy}
            className="bg-background"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            placeholder="m@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isBusy}
            className="bg-background"
          />
          <FieldDescription>
            We&apos;ll use this to contact you. We will not share your email
            with anyone else.
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            type="password"
            value={password}
            placeholder="*********"
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={isBusy}
            className="bg-background"
          />
          <FieldDescription>
            Must be at least 6 characters long.
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
          <Input
            id="confirm-password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={isBusy}
            className="bg-background"
          />
          <FieldDescription>Please confirm your password.</FieldDescription>
        </Field>
        <Field>
          <Button type="submit" disabled={isBusy} className="w-full">
            {isLoading && <Loader2Icon className="mr-2 size-4 animate-spin" />}
            {isLoading ? "Creating account..." : "Create Account"}
          </Button>
        </Field>
        <FieldSeparator>Or continue with</FieldSeparator>
        <Field>
          <Button
            variant="outline"
            type="button"
            className="w-full"
            disabled={isBusy}
            onClick={handleGoogleSignup}
          >
            {isGoogleLoading ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <FcGoogle className="size-4" />
            )}
            {isGoogleLoading ? "Signing up with Google..." : "Sign up with Google"}
          </Button>
          <FieldDescription className="px-6 text-center">
            Already have an account?{" "}
            <a href="/login" className="underline underline-offset-4">
              Sign in
            </a>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  );
}
