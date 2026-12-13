"use client";

/**
 * Sign in, create account, forgot password aur reset password forms.
 * Browser mein sirf basic check hota hai; asli validation backend (Zod) karta hai aur
 * uske field-wise errors yahan har input ke neeche dikhte hain.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/components/providers/StoreProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { ApiError, api } from "@/services/api";
import { safeNext } from "@/utils/redirect";
import type { User } from "@/types/api";

function useFormErrors() {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  function handle(error: unknown) {
    if (error instanceof ApiError) {
      setFieldErrors(error.fieldErrors);
      setFormError(Object.keys(error.fieldErrors).length > 0 ? null : error.message);
    } else {
      setFormError("Something went wrong. Please try again.");
    }
  }
  function reset() {
    setFieldErrors({});
    setFormError(null);
  }
  return { fieldErrors, formError, handle, reset };
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl border border-[#ff9d8d]/30 bg-[#a3372b]/25 px-4 py-3 text-sm text-[#ffd3cb]">
      {message}
    </p>
  );
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useStore();
  const toast = useToast();
  const { fieldErrors, formError, handle, reset } = useFormErrors();
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    reset();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const { user } = await api.post<{ user: User }>("/auth/login", { email: form.get("email"), password: form.get("password") });
      setUser(user);
      toast(`Welcome back, ${user.fullName.split(" ")[0]}.`);
      const next = safeNext(searchParams.get("next"));
      router.replace(user.role === "ADMIN" && next === "/" ? "/admin" : next);
      router.refresh();
    } catch (error) {
      handle(error);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError message={formError} />
      <TextField tone="glass" label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
      <TextField tone="glass" label="Password" name="password" type="password" autoComplete="current-password" required error={fieldErrors.password} />
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-white/80 underline underline-offset-4 transition-colors hover:text-white">
          Forgot your password?
        </Link>
      </div>
      <Button type="submit" variant="light" size="lg" loading={loading} className="w-full">
        Sign in
      </Button>
      <p className="text-center text-sm text-white/65">
        New to BooksBin?{" "}
        <Link href={`/register${searchParams.get("next") ? `?next=${encodeURIComponent(searchParams.get("next") ?? "")}` : ""}`} className="font-semibold text-white underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useStore();
  const toast = useToast();
  const { fieldErrors, formError, handle, reset } = useFormErrors();
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    reset();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      const { user } = await api.post<{ user: User }>("/auth/register", {
        fullName: form.get("fullName"),
        email: form.get("email"),
        password: form.get("password"),
      });
      setUser(user);
      toast("Your account is ready.");
      router.replace(safeNext(searchParams.get("next")));
      router.refresh();
    } catch (error) {
      handle(error);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError message={formError} />
      <TextField tone="glass" label="Full name" name="fullName" autoComplete="name" required error={fieldErrors.fullName} />
      <TextField tone="glass" label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
      <TextField tone="glass" label="Password" name="password" type="password" autoComplete="new-password" required error={fieldErrors.password} hint="At least 8 characters, with a letter and a number." />
      <Button type="submit" variant="light" size="lg" loading={loading} className="w-full">
        Create account
      </Button>
      <p className="text-center text-sm text-white/65">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-white underline underline-offset-4">
          Sign in
        </Link>
      </p>
      <p className="text-center text-sm text-white/65">
        Forgot your password?{" "}
        <Link href="/forgot-password" className="font-semibold text-white underline underline-offset-4">
          Reset it
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { fieldErrors, formError, handle, reset } = useFormErrors();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    reset();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      await api.post("/auth/forgot-password", { email: form.get("email") });
      setSent(true);
    } catch (error) {
      handle(error);
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-white/90">If an account exists for that email, we have sent a link to reset your password. It works for 30 minutes.</p>
        <p className="text-sm text-white/60">This demo store has no email service yet: the link is printed in the backend server log.</p>
        <Link href="/login" className="inline-block font-semibold text-white underline underline-offset-4">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError message={formError} />
      <TextField tone="glass" label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
      <Button type="submit" variant="light" size="lg" loading={loading} className="w-full">
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { fieldErrors, formError, handle, reset } = useFormErrors();
  const [loading, setLoading] = useState(false);
  const token = searchParams.get("token") ?? "";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    reset();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    try {
      await api.post("/auth/reset-password", { token, password: form.get("password") });
      toast("Password changed. Sign in with your new password.");
      router.replace("/login");
    } catch (error) {
      handle(error);
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <p className="text-center text-white/70">
        This reset link is incomplete.{" "}
        <Link href="/forgot-password" className="font-semibold text-white underline underline-offset-4">
          Request a new one
        </Link>
        .
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <FormError message={formError} />
      <TextField tone="glass" label="New password" name="password" type="password" autoComplete="new-password" required error={fieldErrors.password} hint="At least 8 characters, with a letter and a number." />
      <Button type="submit" variant="light" size="lg" loading={loading} className="w-full">
        Set new password
      </Button>
    </form>
  );
}
