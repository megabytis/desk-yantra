import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "./components/ui/theme";
import { ToastProvider } from "./components/ui/toast";
import { workspaceData } from "./mock-data";
import { WorkspaceApp } from "./WorkspaceApp";
import "./styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("Workspace root element was not found");

createRoot(container).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceApp data={workspaceData} />
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
