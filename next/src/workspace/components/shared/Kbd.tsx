import type { ReactNode } from "react";
import { cn } from "../../lib/format";

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-surface-muted px-1.5 text-[10.5px] leading-none font-medium text-ink-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
