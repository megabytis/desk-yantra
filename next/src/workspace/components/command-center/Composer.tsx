import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, ChevronDown, Sparkles, Square } from "lucide-react";
import { cn } from "../../lib/format";
import type { Assistant } from "../../types";
import { Kbd } from "../shared/Kbd";
import { DropdownMenu } from "../ui/dropdown-menu";

const MODELS = [
  { name: "Claude Sonnet 4.6", provider: "Anthropic", hint: "Balanced reasoning & tool use" },
  { name: "GPT-5.2", provider: "OpenAI", hint: "Fast, strong at structured data" },
  { name: "Gemini 3 Pro", provider: "Google", hint: "Long context & document analysis" },
];

export interface ComposerProps {
  assistant: Assistant;
  isGenerating: boolean;
  onSend: (prompt: string) => void;
  onStop: () => void;
  variant?: "hero" | "docked";
  autoFocus?: boolean;
  prefill?: { text: string; nonce: number } | null;
  onPrefillApplied?: () => void;
}

export function Composer({ assistant, isGenerating, onSend, onStop, variant = "hero", autoFocus = false, prefill = null, onPrefillApplied }: ComposerProps) {
  const [value, setValue] = useState("");
  const [model, setModel] = useState(assistant.model);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  useEffect(() => {
    setModel(assistant.model);
  }, [assistant.id, assistant.model]);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(node.scrollHeight, 160)}px`;
  }, [value]);

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  useEffect(() => {
    if (!prefill || !prefill.text) return;
    setValue(prefill.text);
    onPrefillApplied?.();
    const timer = window.setTimeout(() => {
      const node = textareaRef.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(prefill.text.length, prefill.text.length);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [prefill]);

  const submit = () => {
    const prompt = value.trim();
    if (!prompt || isGenerating) return;
    onSend(prompt);
    setValue("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "relative w-full rounded-[28px] border border-line bg-surface transition-all duration-200 focus-within:border-brand-line focus-within:shadow-[0_0_0_4px_var(--color-brand-soft),var(--shadow-float)]",
        variant === "hero" ? "p-3 shadow-float" : "p-2.5 shadow-float",
      )}
    >
      <label htmlFor={inputId} className="sr-only">
        Message {assistant.name}
      </label>
      <textarea
        id={inputId}
        ref={textareaRef}
        rows={1}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={`Ask ${assistant.name} to run a workflow, draft an email, or analyse anything…`}
        className="nice-scroll block max-h-40 min-h-[76px] w-full resize-none bg-transparent px-2.5 pt-1.5 pb-1 text-[15px] leading-6 text-ink placeholder:text-ink-muted focus-visible:outline-none sm:min-h-[48px]"
      />
      <div className="mt-1 flex items-center justify-between gap-2 px-0.5 pb-0.5">
        <DropdownMenu
          menuLabel="Choose model"
          side="top"
          align="start"
          className="w-[292px]"
          items={MODELS.map((option) => ({
            id: option.name,
            label: option.name,
            description: `${option.provider} · ${option.hint}`,
            selected: model === option.name,
            onSelect: () => setModel(option.name),
          }))}
          trigger={(triggerProps) => (
            <button
              type="button"
              {...triggerProps}
              className="inline-flex items-center gap-2 rounded-full px-2 py-1.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
                <Sparkles className="h-3 w-3" />
              </span>
              <span className="max-w-[148px] truncate">{model}</span>
              <ChevronDown
                className={cn("h-3.5 w-3.5 text-ink-muted transition-transform duration-200", triggerProps["aria-expanded"] && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          )}
        />

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 text-[11.5px] text-ink-muted sm:inline-flex">
            <Kbd>↵</Kbd> to send
          </span>
          {isGenerating ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(15,23,42,0.18),0_10px_22px_-10px_rgba(15,23,42,0.6)] transition-all duration-200 hover:bg-primary-hover active:scale-95"
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!value.trim()}
              aria-label="Send message"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(15,23,42,0.18),0_10px_22px_-10px_rgba(15,23,42,0.6)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            >
              <ArrowUp className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
