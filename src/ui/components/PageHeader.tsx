import type { ReactNode } from "react";

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-6">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 font-mono text-[11px] leading-4 text-muted-foreground">{eyebrow}</p>
        )}
        <h2 className="font-display text-[30px] leading-[1.1] font-medium tracking-[-0.01em] text-foreground">
          {title}
        </h2>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-5 text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
