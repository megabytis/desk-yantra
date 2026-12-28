import { useEffect, useRef } from "react";
import { Briefcase, ChartCandlestick, Globe, Workflow, type LucideIcon } from "lucide-react";
import { greetingFor } from "../../lib/format";
import { useNow } from "../../lib/hooks";
import type { Assistant, AssistantId, ChatMessage } from "../../types";
import { AiOrb } from "./AiOrb";
import { Composer } from "./Composer";
import { MessageList } from "./MessageList";

const QUICK_ACTIONS: { id: string; label: string; icon: LucideIcon; prompt: string }[] = [
  { id: "quick-jobs", label: "Job Hunt", icon: Briefcase, prompt: "Run today's India job hunt and summarise the top matches." },
  { id: "quick-kite", label: "Kite Portfolio", icon: ChartCandlestick, prompt: "Review my Kite portfolio and flag the biggest risks." },
  { id: "quick-export", label: "Export Audit", icon: Globe, prompt: "Audit my export suppliers and compare the UAE and KSA lanes." },
  { id: "quick-automations", label: "Automations", icon: Workflow, prompt: "Show me how the Daily India Job Hunt automation is configured." },
];

export interface ChatStageProps {
  assistant: Assistant;
  messages: ChatMessage[];
  isGenerating: boolean;
  composerReset: number;
  prefill: { text: string; nonce: number } | null;
  onPrefillApplied: () => void;
  onSend: (prompt: string) => void;
  onStop: () => void;
  onCopy: (text: string) => void;
  onRetry: (message: ChatMessage) => void;
  onResolveApproval: (assistantId: AssistantId, messageId: string, approvalId: string, state: "approved" | "denied") => void;
}

export function ChatStage({
  assistant,
  messages,
  isGenerating,
  composerReset,
  prefill,
  onPrefillApplied,
  onSend,
  onStop,
  onCopy,
  onRetry,
  onResolveApproval,
}: ChatStageProps) {
  const now = useNow(30_000);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hasMessages = messages.length > 0;

  useEffect(() => {
    if (!hasMessages) return;
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [hasMessages, messages.length, isGenerating]);

  if (!hasMessages) {
    const greeting = greetingFor(new Date(now));
    return (
      <div className="nice-scroll relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8 sm:px-8">
        <div className="mx-auto flex w-full max-w-[780px] flex-col items-center text-center animate-rise">
          <AiOrb />
          <p className="mt-1 inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-ink-muted uppercase">
            <span className="relative inline-flex h-1.5 w-1.5" aria-hidden="true">
              <span className="absolute inset-0 rounded-full bg-tone-green animate-ping-soft" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-tone-green" />
            </span>
            AI is ready
          </p>

          <h1 className="mt-5 font-display text-[30px] leading-[1.1] font-semibold tracking-[-0.035em] text-balance sm:text-[42px]">
            <span className="text-ink-muted">{greeting},</span> <span className="text-ink">{"what's on your mind?"}</span>
          </h1>
          <p className="mt-3 max-w-[560px] text-[14px] leading-6 text-pretty text-ink-soft">
            {assistant.name} · {assistant.role} · {assistant.approvals}
          </p>

          <div className="mt-8 w-full text-left">
            <Composer
              key={`${assistant.id}-${composerReset}`}
              variant="hero"
              assistant={assistant}
              isGenerating={isGenerating}
              onSend={onSend}
              onStop={onStop}
              prefill={prefill}
              onPrefillApplied={onPrefillApplied}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Quick actions">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => onSend(action.prompt)}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-[12.5px] font-medium text-primary-foreground shadow-[0_8px_18px_-10px_rgba(15,23,42,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover active:scale-95 disabled:pointer-events-none disabled:opacity-45"
                >
                  <Icon className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                  {action.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="nice-scroll min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-3 sm:px-8">
        <div className="mx-auto w-full max-w-[800px]">
          <MessageList
            messages={messages}
            assistant={assistant}
            isGenerating={isGenerating}
            onCopy={onCopy}
            onRetry={onRetry}
            onResolveApproval={onResolveApproval}
          />
        </div>
      </div>

      <div className="relative z-10 shrink-0 px-4 pb-4 sm:px-8 sm:pb-5">
        <div className="mx-auto w-full max-w-[800px]">
          <Composer
            key={`${assistant.id}-${composerReset}`}
            variant="docked"
            assistant={assistant}
            isGenerating={isGenerating}
            onSend={onSend}
            onStop={onStop}
            prefill={prefill}
            onPrefillApplied={onPrefillApplied}
          />
          <p className="mt-2.5 text-center text-[11px] text-ink-muted">
            Desk Yantra pauses at approval gates and can make mistakes. Review important details.
          </p>
        </div>
      </div>
    </div>
  );
}
