import { useEffect, useMemo, useRef, useState } from "react";
import { copyToClipboard, useMediaQuery } from "../../lib/hooks";
import { buildReplyMessage, buildThreadMessages, buildUserMessage } from "../../mock-chat";
import type { Assistant, AssistantId, Automation, ChatMessage, ThreadPreview } from "../../types";
import { useToast } from "../ui/toast";
import { ChatHeader } from "./ChatHeader";
import { ChatStage } from "./ChatStage";
import { Inspector } from "./Inspector";
import { OperationsDeck } from "./OperationsDeck";

function emptyChats(): Record<AssistantId, ChatMessage[]> {
  return { "desk-yantra": [], "kite-analyst": [], "export-orchestrator": [] };
}

export interface CommandCenterProps {
  assistants: Assistant[];
  automations: Automation[];
  runningSince: Record<string, number>;
  activeAssistantId: AssistantId;
  newChatSignal: number;
  prefill: { assistantId: AssistantId; text: string; nonce: number } | null;
  onPrefillConsumed: () => void;
  onSelectAssistant: (id: AssistantId) => void;
  onStartAutomation: (id: string) => void;
  onStopAutomation: (id: string) => void;
  onOpenAutomations: () => void;
}

export function CommandCenter({
  assistants,
  automations,
  runningSince,
  activeAssistantId,
  newChatSignal,
  prefill,
  onPrefillConsumed,
  onSelectAssistant,
  onStartAutomation,
  onStopAutomation,
  onOpenAutomations,
}: CommandCenterProps) {
  const { toast } = useToast();
  const isWide = useMediaQuery("(min-width: 1280px)");
  const [inspectorOpen, setInspectorOpen] = useState(isWide);
  const [deckOpen, setDeckOpen] = useState(false);
  const [chats, setChats] = useState<Record<AssistantId, ChatMessage[]>>(emptyChats);
  const [composerReset, setComposerReset] = useState(0);
  const [generating, setGenerating] = useState<Partial<Record<AssistantId, boolean>>>({});
  const timersRef = useRef<Partial<Record<AssistantId, number>>>({});
  const wasWideRef = useRef(isWide);
  const activeRef = useRef(activeAssistantId);
  activeRef.current = activeAssistantId;
  const lastNewChatRef = useRef(newChatSignal);

  const assistant = assistants.find((item) => item.id === activeAssistantId) ?? assistants[0];
  const workflow = automations.find((item) => item.featured) ?? automations[0];
  const messages = chats[activeAssistantId] ?? [];
  const isGenerating = Boolean(generating[activeAssistantId]);

  useEffect(() => {
    if (wasWideRef.current === isWide) return;
    wasWideRef.current = isWide;
    setInspectorOpen(isWide);
    if (isWide) setDeckOpen(false);
  }, [isWide]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((timer) => {
        if (timer) window.clearTimeout(timer);
      });
    };
  }, []);

  useEffect(() => {
    if (lastNewChatRef.current === newChatSignal) return;
    lastNewChatRef.current = newChatSignal;
    const id = activeRef.current;
    const timer = timersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete timersRef.current[id];
    }
    setGenerating((prev) => ({ ...prev, [id]: false }));
    setChats((prev) => ({ ...prev, [id]: [] }));
    setComposerReset((value) => value + 1);
    setDeckOpen(false);
  }, [newChatSignal]);

  const activePrefill = useMemo(
    () => (prefill && prefill.assistantId === activeAssistantId ? { text: prefill.text, nonce: prefill.nonce } : null),
    [prefill, activeAssistantId],
  );

  if (!assistant || !workflow) return null;

  const cancelTimer = (id: AssistantId) => {
    const timer = timersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete timersRef.current[id];
    }
  };

  const sendPrompt = (raw: string) => {
    const prompt = raw.trim();
    if (!prompt || generating[activeAssistantId] || timersRef.current[activeAssistantId]) return;
    const id = activeAssistantId;
    setChats((prev) => ({ ...prev, [id]: [...prev[id], buildUserMessage(prompt)] }));
    setGenerating((prev) => ({ ...prev, [id]: true }));
    timersRef.current[id] = window.setTimeout(() => {
      delete timersRef.current[id];
      setChats((prev) => ({ ...prev, [id]: [...prev[id], buildReplyMessage(id, prompt)] }));
      setGenerating((prev) => ({ ...prev, [id]: false }));
    }, 1000);
  };

  const stopGeneration = () => {
    cancelTimer(activeAssistantId);
    setGenerating((prev) => ({ ...prev, [activeAssistantId]: false }));
    toast({ title: "Stopped generating", description: `${assistant.name} stopped before replying.`, tone: "default" });
  };

  const startNewChat = () => {
    cancelTimer(activeAssistantId);
    setGenerating((prev) => ({ ...prev, [activeAssistantId]: false }));
    setChats((prev) => ({ ...prev, [activeAssistantId]: [] }));
    setComposerReset((value) => value + 1);
    onPrefillConsumed();
  };

  const handleSelectAssistant = (id: AssistantId) => {
    onSelectAssistant(id);
    onPrefillConsumed();
    setDeckOpen(false);
  };

  const openThread = (thread: ThreadPreview) => {
    const id = activeAssistantId;
    cancelTimer(id);
    setGenerating((prev) => ({ ...prev, [id]: false }));
    setChats((prev) => ({ ...prev, [id]: buildThreadMessages(id, thread.id, thread.title) }));
    if (!isWide) setInspectorOpen(false);
  };

  const handleCopy = async (text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      toast({ title: "Reply copied", description: "The full reply is on your clipboard.", tone: "success" });
    } else {
      toast({ title: "Couldn't copy reply", description: "Select the text and copy it manually.", tone: "warning" });
    }
  };

  const handleRetry = (message: ChatMessage) => {
    const id = message.assistantId ?? activeAssistantId;
    const list = chats[id] ?? [];
    const index = list.findIndex((item) => item.id === message.id);
    if (index < 0 || generating[id] || timersRef.current[id]) return;
    let prompt: string | null = null;
    for (let i = index - 1; i >= 0; i -= 1) {
      if (list[i].role === "user") {
        prompt = list[i].content;
        break;
      }
    }
    if (!prompt) return;
    const retryPrompt = prompt;
    cancelTimer(id);
    setChats((prev) => ({ ...prev, [id]: prev[id].slice(0, index) }));
    setGenerating((prev) => ({ ...prev, [id]: true }));
    timersRef.current[id] = window.setTimeout(() => {
      delete timersRef.current[id];
      setChats((prev) => ({ ...prev, [id]: [...prev[id], buildReplyMessage(id, retryPrompt)] }));
      setGenerating((prev) => ({ ...prev, [id]: false }));
    }, 1000);
  };

  const resolveApproval = (assistantId: AssistantId, messageId: string, approvalId: string, state: "approved" | "denied") => {
    setChats((prev) => ({
      ...prev,
      [assistantId]: prev[assistantId].map((message) =>
        message.id === messageId && message.approval?.id === approvalId
          ? { ...message, approval: { ...message.approval, state } }
          : message,
      ),
    }));
    if (state === "approved") {
      toast({ title: "Order approved", description: "Preview only — no live order was sent to Kite.", tone: "success" });
    } else {
      toast({ title: "Order denied", description: "Nothing was sent to Kite.", tone: "default" });
    }
  };

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <OperationsDeck
        assistants={assistants}
        workflow={workflow}
        workflowRunningSince={runningSince[workflow.id] ?? null}
        activeAssistantId={activeAssistantId}
        mobileOpen={deckOpen}
        onCloseMobile={() => setDeckOpen(false)}
        onSelectAssistant={handleSelectAssistant}
        onRunWorkflow={() => onStartAutomation(workflow.id)}
        onStopWorkflow={() => onStopAutomation(workflow.id)}
        onOpenAutomations={onOpenAutomations}
      />

      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <ChatHeader
          assistant={assistant}
          isGenerating={isGenerating}
          inspectorOpen={inspectorOpen}
          onToggleInspector={() => setInspectorOpen((value) => !value)}
          onNewChat={startNewChat}
          onOpenDeck={() => setDeckOpen(true)}
        />
        <ChatStage
          assistant={assistant}
          messages={messages}
          isGenerating={isGenerating}
          composerReset={composerReset}
          prefill={activePrefill}
          onPrefillApplied={onPrefillConsumed}
          onSend={sendPrompt}
          onStop={stopGeneration}
          onCopy={handleCopy}
          onRetry={handleRetry}
          onResolveApproval={resolveApproval}
        />
      </main>

      {inspectorOpen && (
        <Inspector
          assistant={assistant}
          isGenerating={isGenerating}
          liveMessageCount={messages.length}
          onClose={() => setInspectorOpen(false)}
          onOpenThread={openThread}
        />
      )}
    </div>
  );
}
