import { cn } from "../../lib/format";

/** Decorative luminous orb — the one signature flourish of the Command Center. */
export function AiOrb({ className }: { className?: string }) {
  return (
    <div className={cn("ai-orb", className)} aria-hidden="true">
      <span className="ai-orb__halo" />
      <span className="ai-orb__ring animate-orb-spin" />
      <span className="ai-orb__ring ai-orb__ring--dashed animate-orb-spin-reverse" />
      <span className="ai-orb__sphere" />
      <span className="ai-orb__spark" style={{ top: "8px", right: "24px" }} />
      <span className="ai-orb__spark" style={{ bottom: "16px", left: "14px", animationDelay: "1.1s" }} />
    </div>
  );
}
