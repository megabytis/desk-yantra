import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  icon: LucideIcon;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, icon: Icon, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">{eyebrow}</p>
        </div>
        <h1 className="mt-3 font-display text-[30px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-ink sm:text-[34px]">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-[14px] leading-6 text-pretty text-ink-soft">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
