import type { HTMLAttributes } from "react";
import { cn } from "../cn";

type BadgeVariant = "neutral" | "success" | "warning" | "destructive" | "primary";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "border-border bg-transparent text-muted-foreground",
  primary: "border-primary/25 bg-primary/10 text-primary",
  success: "border-success/25 bg-transparent text-success",
  warning: "border-warning/30 bg-transparent text-warning",
  destructive: "border-destructive/25 bg-destructive/10 text-destructive",
};

const dottedVariants: ReadonlyArray<BadgeVariant> = ["success", "warning", "destructive"];

export function Badge({ className, variant = "neutral", children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap",
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {dottedVariants.includes(variant) && (
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      )}
      {children}
    </span>
  );
}
