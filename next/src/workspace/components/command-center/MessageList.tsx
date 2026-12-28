import { Copy, RotateCcw } from "lucide-react";
import { cn, formatMessageTime } from "../../lib/format";
import { accentTile, assistantIcons } from "../../lib/presentation";
import type { Assistant, ChatMessage } from "../../types";
import { ApprovalCard } from "./ApprovalCard";
import { MarkdownContent } from "./Markdown";
import { ToolTimeline } from "./ToolTimeline";

export interface MessageListProps {
  messages: ChatMessage[];
  assistant: Assistant;
  isGenerating: boolean;
  onCopy: (text: string) => void;
  onRetry: (message: ChatMessage) => void;
  onResolveApproval: (assistantId: Assistant["id"], messageId: string, approvalId: string, state: "approved" | "denied") => void;
}

function ThinkingBubble({ assistant }: { assistant: Assistant }) {
  const Icon = assistantIcons[assistant.id];
  return (
    <div role="status" aria-live="polite" className="animate-fade-in">
      <div className="flex items-start gap-3">
        <span
          className={cn("mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border", accentTile[assistant.accent])}
          aria-hidden="true"
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-ink-muted">
            {assistant.name} is working through your request
          </p>
          <div className="card mt-2 inline-flex items-center gap-3 rounded-2xl px-4 py-3.5">
            <span className="flex items-center gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-ink-muted animate-thinking" style={{ animationDelay: "0ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-ink-muted animate-thinking" style={{ animationDelay: "160ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-ink-muted animate-thinking" style={{ animationDelay: "320ms" }} />
            </span>
            <span className="text-[12.5px] text-ink-muted">Checking sources &amp; preparing a reply…</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MessageList({ messages, assistant, isGenerating, onCopy, onRetry, onResolveApproval }: MessageListProps) {
  const Icon = assistantIcons[assistant.id];

  return (
    <div className="space-y-7">
      {messages.map((message) => {
        if (message.role === "user") {
          return (
            <div key={message.id} className="flex justify-end animate-rise">
              <div className="max-w-[82%] rounded-[22px] rounded-br-md bg-user-bubble px-4 py-2.5 text-[14.5px] leading-6 text-ink shadow-[inset_0_0_0_1px_var(--color-line)] sm:max-w-[72%]">
                {message.content}
              </div>
            </div>
          );
        }

        const approval = message.approval;
        return (
          <article key={message.id} className="msg-group animate-rise">
            <div className="flex items-start gap-3">
              <span
                className={cn("mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border", accentTile[assistant.accent])}
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-ink">{assistant.name}</span>
                    <span className="hidden truncate text-[11.5px] text-ink-muted sm:inline">{assistant.model}</span>
                    <span className="shrink-0 text-[11.5px] text-ink-muted tabular-nums">{formatMessageTime(message.createdAt)}</span>
                  </div>
                  <div className="msg-actions flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onCopy(message.content)}
                      aria-label="Copy reply"
                      title="Copy reply"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRetry(message)}
                      aria-label="Retry reply"
                      title="Retry reply"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="card mt-2 rounded-2xl p-4 sm:p-5">
                  <MarkdownContent content={message.content} />
                </div>

                {message.steps && message.steps.length > 0 && (
                  <div className="mt-3">
                    <ToolTimeline steps={message.steps} />
                  </div>
                )}

                {approval && (
                  <ApprovalCard
                    approval={approval}
                    onResolve={(state) => onResolveApproval(assistant.id, message.id, approval.id, state)}
                  />
                )}
              </div>
            </div>
          </article>
        );
      })}

      {isGenerating && <ThinkingBubble assistant={assistant} />}
    </div>
  );
}
