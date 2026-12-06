import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type BadgeTone = "neutral" | "verified" | "warning" | "destructive";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-surface border-border text-muted-foreground",
  verified: "bg-verified/12 border-verified/25 text-accent-text",
  warning: "bg-warning/12 border-warning/25 text-warning",
  destructive: "bg-destructive/12 border-destructive/25 text-destructive-text",
};

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-medium tracking-wide",
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    />
  );
}
