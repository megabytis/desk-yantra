import type { ReactNode } from "react";
import { cn } from "../../lib/format";
import type { BadgeTone } from "../../lib/presentation";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "border-tone-slate-line bg-tone-slate-soft text-tone-slate",
  blue: "border-tone-blue-line bg-tone-blue-soft text-tone-blue",
  violet: "border-tone-violet-line bg-tone-violet-soft text-tone-violet",
  amber: "border-tone-amber-line bg-tone-amber-soft text-tone-amber",
  green: "border-tone-green-line bg-tone-green-soft text-tone-green",
  red: "border-tone-red-line bg-tone-red-soft text-tone-red",
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: "bg-tone-slate",
  blue: "bg-tone-blue",
  violet: "bg-tone-violet",
  amber: "bg-tone-amber",
  green: "bg-tone-green",
  red: "bg-tone-red",
};

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  pulse?: boolean;
  className?: string;
  children: ReactNode;
}

export function Badge({ tone = "neutral", dot = false, pulse = false, className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11.5px] leading-5 font-semibold tracking-[0.01em]",
        toneClasses[tone],
        className,
      )}
    >
      {dot && (
        <span className="relative inline-flex h-1.5 w-1.5" aria-hidden="true">
          {pulse && <span className={cn("absolute inset-0 rounded-full animate-ping-soft", dotClasses[tone])} />}
          <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", dotClasses[tone])} />
        </span>
      )}
      {children}
    </span>
  );
}

export function ToneIconTile({
  tone = "neutral",
  size = "md",
  className,
  children,
}: {
  tone?: BadgeTone;
  size?: "sm" | "md" | "lg";
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border",
        toneClasses[tone],
        size === "sm" && "h-7 w-7",
        size === "md" && "h-9 w-9",
        size === "lg" && "h-11 w-11",
        className,
      )}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
