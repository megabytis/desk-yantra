import { useCallback, useEffect, useState } from "react";
import { AutomationsPage } from "./components/automations/AutomationsPage";
import { CommandPalette } from "./components/CommandPalette";
import { CommandCenter } from "./components/command-center/CommandCenter";
import { ExportBusinessDashboard } from "./components/export/ExportBusinessDashboard";
import { JobHuntDashboard } from "./components/job-hunt/JobHuntDashboard";
import { KiteMarketsHub } from "./components/kite/KiteMarketsHub";
import { Rail } from "./components/Rail";
import { SettingsDialog } from "./components/SettingsDialog";
import { useToast } from "./components/ui/toast";
import type { AssistantId, Automation, ViewId, WorkspaceData } from "./types";

export interface WorkspaceAppProps {
  data: WorkspaceData;
}

export function WorkspaceApp({ data }: WorkspaceAppProps) {
  const { toast } = useToast();
  const [view, setView] = useState<ViewId>("command");
  const [assistantId, setAssistantId] = useState<AssistantId>(data.assistants[0]?.id ?? "desk-yantra");
  const [automations, setAutomations] = useState<Automation[]>(data.automations);
  const [runningSince, setRunningSince] = useState<Record<string, number>>({});
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newChatSignal, setNewChatSignal] = useState(0);
  const [prefill, setPrefill] = useState<{ assistantId: AssistantId; text: string; nonce: number } | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const navigate = useCallback((next: ViewId) => {
    setView(next);
    setPrefill(null);
  }, []);

  const startNewChatFromRail = useCallback(() => {
    setNewChatSignal((value) => value + 1);
    setView("command");
    setPrefill(null);
  }, []);

  const openAssistant = useCallback((id: AssistantId, text?: string) => {
    setAssistantId(id);
    setView("command");
    setPrefill(text ? { assistantId: id, text, nonce: Date.now() } : null);
  }, []);

  const handlePaletteAssistant = useCallback((id: AssistantId) => {
    setAssistantId(id);
    setPrefill(null);
    setView("command");
  }, []);

  const startAutomation = useCallback(
    (id: string) => {
      const item = automations.find((automation) => automation.id === id);
      if (!item) return;
      if (runningSince[id]) {
        toast({ title: `${item.name} is already running`, tone: "info" });
        return;
      }
      setRunningSince((previous) => ({ ...previous, [id]: Date.now() }));
      toast({ title: `${item.name} started`, description: "Running now — stop it any time from the card.", tone: "info" });
    },
    [automations, runningSince, toast],
  );

  const stopAutomation = useCallback(
    (id: string) => {
      const item = automations.find((automation) => automation.id === id);
      if (!item || !runningSince[id]) return;
      setRunningSince((previous) => {
        const next = { ...previous };
        delete next[id];
        return next;
      });
      setAutomations((previous) => previous.map((automation) => (automation.id === id ? { ...automation, lastRunLabel: "Just now" } : automation)));
      toast({ title: `${item.name} stopped`, description: "Progress so far was saved to the run log.", tone: "default" });
    },
    [automations, runningSince, toast],
  );

  const toggleAutomationStatus = useCallback(
    (id: string) => {
      const item = automations.find((automation) => automation.id === id);
      if (!item) return;
      const nextStatus: Automation["status"] = item.status === "active" ? "paused" : "active";
      setAutomations((previous) => previous.map((automation) => (automation.id === id ? { ...automation, status: nextStatus } : automation)));
      if (nextStatus === "paused" && runningSince[id]) {
        setRunningSince((previous) => {
          const next = { ...previous };
          delete next[id];
          return next;
        });
      }
      toast({
        title: `${item.name} ${nextStatus === "active" ? "resumed" : "paused"}`,
        description: nextStatus === "active" ? item.scheduleLabel : "Scheduled runs will skip until you resume it.",
        tone: "default",
      });
    },
    [automations, runningSince, toast],
  );

  const runFromPalette = useCallback(
    (id: string) => {
      startAutomation(id);
      setView("automations");
    },
    [startAutomation],
  );

  return (
    <div className="relative isolate flex h-dvh w-full overflow-hidden bg-canvas font-sans text-ink">
      <div className="aura-layer" aria-hidden="true" />

      <Rail
        activeView={view}
        onNavigate={navigate}
        onNewChat={startNewChatFromRail}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="relative flex min-h-0 min-w-0 flex-1">
        {view === "command" && (
          <CommandCenter
            assistants={data.assistants}
            automations={automations}
            runningSince={runningSince}
            activeAssistantId={assistantId}
            newChatSignal={newChatSignal}
            prefill={prefill}
            onPrefillConsumed={() => setPrefill(null)}
            onSelectAssistant={setAssistantId}
            onStartAutomation={startAutomation}
            onStopAutomation={stopAutomation}
            onOpenAutomations={() => navigate("automations")}
          />
        )}
        {view === "jobs" && <JobHuntDashboard data={data.jobHunt} />}
        {view === "export" && <ExportBusinessDashboard data={data.exportBusiness} />}
        {view === "kite" && <KiteMarketsHub data={data.kite} onOpenAssistant={openAssistant} />}
        {view === "automations" && (
          <AutomationsPage
            automations={automations}
            runningSince={runningSince}
            onStart={startAutomation}
            onStop={stopAutomation}
            onToggleStatus={toggleAutomationStatus}
          />
        )}
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        assistants={data.assistants}
        automations={automations}
        onNavigate={navigate}
        onSelectAssistant={handlePaletteAssistant}
        onNewChat={startNewChatFromRail}
        onRunAutomation={runFromPalette}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
