import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChartCandlestick, Check, ChevronRight, Copy, Quote, ShieldCheck } from "lucide-react";
import { cn } from "../../lib/format";
import { copyToClipboard } from "../../lib/hooks";
import { accentTile, kiteGuardrailIcon, kitePromptIcon } from "../../lib/presentation";
import type { Accent, AssistantId, KiteData, KitePrompt } from "../../types";
import { PageHeader } from "../shared/PageHeader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { useToast } from "../ui/toast";

const PROMPT_ACCENTS: Accent[] = ["azure", "violet", "amber", "emerald"];

const FLOW_STEPS = ["Prompt", "Preview order", "You approve"];

export interface KiteMarketsHubProps {
  data: KiteData;
  onOpenAssistant: (id: AssistantId, prefill?: string) => void;
}

export function KiteMarketsHub({ data, onOpenAssistant }: KiteMarketsHubProps) {
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastCopied, setLastCopied] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const openAnalyst = () => onOpenAssistant("kite-analyst", lastCopied ?? undefined);

  const copyPrompt = async (item: KitePrompt) => {
    const ok = await copyToClipboard(item.prompt);
    if (!ok) {
      toast({ title: "Couldn't copy prompt", description: "Select the prompt text and copy it manually.", tone: "warning" });
      return;
    }
    setCopiedId(item.id);
    setLastCopied(item.prompt);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopiedId(null), 2200);
    toast({ title: "Prompt copied", description: `“${item.title}” is ready to paste into the Kite Analyst chat.`, tone: "success" });
  };

  return (
    <main className="nice-scroll h-full min-w-0 flex-1 overflow-y-auto panel-glass">
      <div className="mx-auto w-full max-w-[1160px] px-5 pt-8 pb-14 sm:px-8 lg:px-10">
        <PageHeader
          eyebrow="Kite Markets · Safety hub"
          title="Markets, with a safety brake"
          description="Your Kite analyst reads holdings and quotes through a connected MCP. Every order is previewed first and waits for your explicit approval."
          icon={ChartCandlestick}
          actions={
            <Button variant="primary" size="md" onClick={openAnalyst}>
              Open Kite Analyst Chat
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          }
        />

        <section className="card mt-7 p-6" aria-labelledby="kite-safety-title">
          <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex items-start gap-4">
              <span
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-tone-amber-line bg-tone-amber-soft text-tone-amber"
                aria-hidden="true"
              >
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="kite-safety-title" className="font-display text-[19px] leading-tight font-semibold tracking-[-0.025em] text-ink">
                    Trading safety
                  </h2>
                  <Badge tone="amber" dot>
                    {data.approvalMode}
                  </Badge>
                  <Badge tone={data.mcp.connected ? "green" : "red"} dot pulse={data.mcp.connected}>
                    {data.mcp.label} {data.mcp.connected ? "connected" : "offline"}
                  </Badge>
                </div>
                <p className="mt-2 max-w-2xl text-[13px] leading-[1.7] text-ink-soft">
                  Orders are never placed automatically. Your Kite analyst reads holdings and quotes, previews any order, and waits
                  for your explicit approval before anything reaches the broker.
                </p>
                <p className="mt-2 text-[11.5px] text-ink-muted">
                  {data.mcp.account} · {data.mcp.scope}
                </p>
              </div>
            </div>

            <ol className="flex shrink-0 flex-wrap items-center gap-1.5" aria-label="Approval flow">
              {FLOW_STEPS.map((step, index) => (
                <li key={step} className="flex items-center gap-1.5">
                  {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-ink-faint" aria-hidden="true" />}
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-medium whitespace-nowrap",
                      index === FLOW_STEPS.length - 1
                        ? "border-tone-green-line bg-tone-green-soft text-tone-green"
                        : "border-line bg-surface text-ink-soft",
                    )}
                  >
                    <span className="font-mono text-[10px] opacity-60" aria-hidden="true">
                      {index + 1}
                    </span>
                    {step}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mt-7" aria-labelledby="kite-prompts-title">
          <div className="flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <h2 id="kite-prompts-title" className="font-display text-[18px] font-semibold tracking-[-0.025em] text-ink">
                Quick prompts
              </h2>
              <p className="mt-1 text-[12.5px] text-ink-muted">
                Click a card to copy the prompt, then open the Kite Analyst chat and paste it in.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-ink-muted">
              <Quote className="h-3.5 w-3.5" aria-hidden="true" />
              {data.prompts.length} analyst prompts
            </span>
          </div>

          <div className="mt-3.5 grid gap-4 md:grid-cols-2">
            {data.prompts.map((item, index) => {
              const Icon = kitePromptIcon(item.id);
              const accent = PROMPT_ACCENTS[index % PROMPT_ACCENTS.length];
              const copied = copiedId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => copyPrompt(item)}
                  aria-label={`Copy prompt: ${item.title}`}
                  className={cn(
                    "card card-lift group flex w-full flex-col p-5 text-left",
                    copied && "border-tone-green-line shadow-[0_0_0_3px_var(--color-tone-green-soft),var(--shadow-card)]",
                  )}
                >
                  <span className="flex w-full items-start justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border", accentTile[accent])}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[14.5px] leading-5 font-semibold text-ink">{item.title}</span>
                        <span className="mt-0.5 block text-[12px] leading-5 text-ink-muted">{item.description}</span>
                      </span>
                    </span>
                    <span
                      className={cn(
                        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors",
                        copied
                          ? "border-tone-green-line bg-tone-green-soft text-tone-green"
                          : "border-line bg-surface text-ink-muted group-hover:border-line-strong group-hover:text-ink",
                      )}
                      aria-hidden="true"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </span>
                  </span>

                  <span className="mt-4 block w-full rounded-xl border border-line bg-surface-muted/60 px-3.5 py-3 font-mono text-[11.5px] leading-5 text-ink-soft">
                    “{item.prompt}”
                  </span>

                  <span
                    className={cn(
                      "mt-3 inline-flex items-center gap-1.5 text-[11.5px] font-medium transition-colors",
                      copied ? "text-tone-green" : "text-ink-muted group-hover:text-ink",
                    )}
                  >
                    {copied ? "Copied to clipboard" : "Click to copy"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-7" aria-labelledby="guardrails-title">
          <h2 id="guardrails-title" className="px-1 font-display text-[18px] font-semibold tracking-[-0.025em] text-ink">
            Built-in guardrails
          </h2>
          <div className="mt-3.5 grid gap-3.5 md:grid-cols-3">
            {data.guardrails.map((guardrail) => {
              const Icon = kiteGuardrailIcon(guardrail.id);
              return (
                <div key={guardrail.id} className="card flex items-start gap-3 p-4">
                  <span
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-ink-soft"
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{guardrail.label}</p>
                    <p className="mt-1 text-[12px] leading-5 text-ink-soft">{guardrail.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card mt-7 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between" aria-labelledby="kite-cta-title">
          <div className="flex items-start gap-3.5">
            <span
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-tone-violet-line bg-tone-violet-soft text-tone-violet"
              aria-hidden="true"
            >
              <ChartCandlestick className="h-5 w-5" />
            </span>
            <div>
              <h2 id="kite-cta-title" className="font-display text-[18px] font-semibold tracking-[-0.025em] text-ink">
                Open Kite Analyst Chat
              </h2>
              <p className="mt-1 max-w-xl text-[12.5px] leading-[1.65] text-ink-soft">
                {lastCopied
                  ? "Your copied prompt will be waiting in the composer — send it and the analyst will take it from there."
                  : "Your analyst already has your approval rules and the connected Kite MCP. Start with holdings or a risk check."}
              </p>
            </div>
          </div>
          <Button variant="primary" size="lg" onClick={openAnalyst} className="shrink-0">
            Open Kite Analyst Chat
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </section>
      </div>
    </main>
  );
}
