import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "default" | "sm" | "icon";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-hover disabled:opacity-40 disabled:pointer-events-none",
  secondary:
    "bg-card border border-border text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:pointer-events-none",
  ghost:
    "bg-transparent text-muted-foreground hover:text-foreground hover:bg-surface-hover disabled:opacity-40 disabled:pointer-events-none",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: "min-h-[44px] px-5 py-2.5 text-sm font-medium",
  sm: "min-h-[44px] px-3.5 py-2 text-sm font-medium",
  icon: "min-h-[44px] min-w-[44px] p-2.5",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  className,
  variant = "primary",
  size = "default",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-mono transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-hover cursor-pointer",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  );
}
