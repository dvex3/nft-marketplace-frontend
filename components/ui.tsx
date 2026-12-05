"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

// ---------------------------------------------------------------------------
// Button — primary (solid), outline, danger and ghost variants
// ---------------------------------------------------------------------------

type ButtonVariant = "primary" | "outline" | "danger" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:opacity-90 disabled:hover:opacity-100",
  outline:
    "border border-line bg-surface text-foreground hover:bg-black/[0.03] dark:hover:bg-white/[0.06]",
  danger: "border border-danger/30 text-danger hover:bg-danger/10",
  ghost: "text-muted hover:text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
};

export function Button({
  variant = "primary",
  loading = false,
  className = "",
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants[variant]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : null}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-md border border-line bg-surface overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-9 w-full rounded-md border border-line bg-surface px-3 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-primary/20 ${className}`}
      {...rest}
    />
  );
}

// ---------------------------------------------------------------------------
// Label — small-caps monospace label (Fira Code, 12px, tracked)
// ---------------------------------------------------------------------------

export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`label-caps text-muted ${className}`}>{children}</span>;
}

// ---------------------------------------------------------------------------
// Inline transaction status
// ---------------------------------------------------------------------------

export type TxState =
  | { status: "idle" }
  | { status: "pending"; message: string }
  | { status: "success"; message: string }
  | { status: "error"; message: string };

export function TxStatus({ state }: { state: TxState }) {
  if (state.status === "idle") return null;
  const color =
    state.status === "success"
      ? "text-success"
      : state.status === "error"
        ? "text-danger"
        : "text-muted";
  const icon =
    state.status === "success" ? "✓" : state.status === "error" ? "✕" : "…";
  return (
    <p className={`label-caps flex items-center gap-1.5 ${color}`} role="status">
      <span aria-hidden>{icon}</span>
      {state.message}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`label-caps inline-flex items-center rounded-sm border border-line px-2 py-0.5 text-muted ${className}`}
    >
      {children}
    </span>
  );
}
