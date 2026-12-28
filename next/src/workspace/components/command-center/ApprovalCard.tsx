import { Check, CircleCheckBig, ShieldAlert, X } from "lucide-react";
import type { ApprovalRequest } from "../../types";
import { Button } from "../ui/button";

interface ApprovalCardProps {
  approval: ApprovalRequest;
  onResolve: (state: "approved" | "denied") => void;
}

export function ApprovalCard({ approval, onResolve }: ApprovalCardProps) {
  if (approval.state !== "pending") {
    const approved = approval.state === "approved";
    return (
      <div
        role="status"
        className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-line bg-surface-muted/50 px-4 py-3"
      >
        {approved ? (
          <CircleCheckBig className="h-4 w-4 shrink-0 text-tone-green" aria-hidden="true" />
        ) : (
          <X className="h-4 w-4 shrink-0 text-tone-red" aria-hidden="true" />
        )}
        <span className="text-[12.5px] font-medium text-ink">
          {approved ? "Approved" : "Denied"} — {approval.action}
        </span>
        <span className="text-[11.5px] text-ink-muted">
          {approved ? "Preview only; no live order was sent to Kite." : "Nothing was sent to Kite."}
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label={approval.title}
      className="mt-3 rounded-2xl border border-tone-amber-line bg-tone-amber-soft/60 p-4"
    >
      <div className="flex items-start gap-3.5">
        <span
          className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-tone-amber-line bg-surface text-tone-amber"
          aria-hidden="true"
        >
          <ShieldAlert className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink">{approval.title}</p>
          <p className="mt-0.5 text-[13px] text-ink-soft">{approval.action}</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {approval.meta.map((item) => (
              <span
                key={item}
                className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11.5px] font-medium text-ink-soft tabular-nums"
              >
                {item}
              </span>
            ))}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" onClick={() => onResolve("approved")}>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Approve
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onResolve("denied")}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Deny
            </Button>
            <span className="text-[11.5px] text-ink-muted">Nothing is sent without your approval.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
