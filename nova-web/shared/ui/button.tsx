import { clsx } from "clsx";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
}

const variantStyles: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost:
    "bg-transparent text-text-secondary px-4 py-2 rounded " +
    "hover:bg-[var(--bg-tertiary)] transition-colors duration-120",
};

export function Button({
  variant = "primary",
  loading,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(variantStyles[variant], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="skeleton inline-block w-16 h-5" /> : children}
    </button>
  );
}
