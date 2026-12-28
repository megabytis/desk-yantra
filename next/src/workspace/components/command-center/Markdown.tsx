import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, SquareTerminal } from "lucide-react";
import { copyToClipboard } from "../../lib/hooks";
import { cn } from "../../lib/format";
import { useToast } from "../ui/toast";

function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return extractText(node.props.children);
  return "";
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    if (!ok) {
      toast({ title: "Couldn't copy code", description: "Select the block and copy it manually.", tone: "warning" });
      return;
    }
    setCopied(true);
    toast({ title: "Code copied", tone: "success" });
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-code-line bg-code-bg text-code-fg shadow-[0_10px_30px_-18px_rgba(2,6,16,0.7)]">
      <div className="flex items-center justify-between border-b border-code-line px-3.5 py-2">
        <span className="inline-flex items-center gap-2 font-mono text-[10.5px] font-medium tracking-[0.14em] text-code-muted uppercase">
          <SquareTerminal className="h-3.5 w-3.5" aria-hidden="true" />
          {lang ?? "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-code-muted transition-colors hover:bg-code-hover hover:text-code-fg"
        >
          {copied ? <Check className="h-3 w-3 text-tone-green" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="nice-scroll overflow-x-auto p-3.5 text-[12.5px] leading-6">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}

const components: Components = {
  h1: ({ children }) => <h3 className="mt-4 font-display text-[17px] font-semibold tracking-[-0.02em] text-ink first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="mt-4 font-display text-[16px] font-semibold tracking-[-0.02em] text-ink first:mt-0">{children}</h3>,
  h3: ({ children }) => <h3 className="mt-4 text-[14.5px] font-semibold text-ink first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="text-[14px] leading-[1.7] text-ink-soft [&:not(:first-child)]:mt-3">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  em: ({ children }) => <em className="text-ink-soft italic">{children}</em>,
  a: ({ node: _node, href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-brand underline decoration-brand/30 underline-offset-2 transition-colors hover:decoration-brand"
    >
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-4 marker:text-ink-faint">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1.5 pl-5 marker:font-medium marker:text-ink-muted">{children}</ol>,
  li: ({ children }) => <li className="pl-1 text-[14px] leading-[1.65] text-ink-soft">{children}</li>,
  blockquote: ({ children }) => <blockquote className="mt-3 border-l-2 border-line-strong pl-3.5 text-ink-muted italic">{children}</blockquote>,
  hr: () => <hr className="my-5 border-line" />,
  pre: ({ children }) => {
    const child = Children.toArray(children).find((node) =>
      isValidElement<{ className?: string; children?: ReactNode }>(node),
    ) as { props: { className?: string; children?: ReactNode } } | undefined;
    if (!child) return null;
    const lang = /language-([\w+-]+)/.exec(child.props.className ?? "")?.[1];
    const code = extractText(child.props.children).replace(/\n$/, "");
    return <CodeBlock code={code} lang={lang} />;
  },
  code: ({ node: _node, className, children }) => (
    <code className={cn("rounded-md border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[12.5px] text-ink", className)}>
      {children}
    </code>
  ),
  table: ({ children }) => (
    <div className="nice-scroll mt-4 overflow-x-auto rounded-xl border border-line">
      <table className="w-full border-collapse text-left text-[13px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-surface-muted/70">{children}</thead>,
  tr: ({ children }) => <tr className="transition-colors hover:bg-surface-muted/40">{children}</tr>,
  th: ({ node: _node, children, className, ...props }) => (
    <th
      scope="col"
      className={cn(
        "border-b border-line px-3.5 py-2.5 text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap text-ink-muted uppercase",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  ),
  td: ({ node: _node, children, className, ...props }) => (
    <td className={cn("border-t border-line px-3.5 py-2.5 whitespace-nowrap text-ink-soft tabular-nums", className)} {...props}>
      {children}
    </td>
  ),
};

export function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="md-content">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
