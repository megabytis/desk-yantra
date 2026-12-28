import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/format";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "soft" | "subtle";
type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(15,23,42,0.18),0_8px_20px_-10px_rgba(15,23,42,0.55)] hover:bg-primary-hover",
  secondary: "border border-line bg-surface text-ink shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-line-strong hover:bg-surface-muted",
  outline: "border border-line-strong bg-transparent text-ink hover:bg-surface-muted",
  ghost: "text-ink-soft hover:bg-surface-muted hover:text-ink",
  soft: "border border-brand-line bg-brand-soft text-brand hover:bg-brand-soft/70",
  subtle: "bg-surface-muted text-ink-soft hover:bg-line hover:text-ink",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-3 text-[12.5px]",
  md: "h-9 gap-2 px-4 text-[13px]",
  lg: "h-11 gap-2 px-5 text-sm",
  icon: "h-10 w-10 p-0",
  "icon-sm": "h-8 w-8 p-0",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium whitespace-nowrap transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
});
