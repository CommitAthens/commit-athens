import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { CapturePage } from "./pages/CapturePage";
import { DashboardPage } from "./pages/DashboardPage";

// Two pages, no router needed: /capture (phone) and everything else (laptop dashboard).
const isCapture = location.pathname.startsWith("/capture");
const sessionId = new URLSearchParams(location.search).get("s");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isCapture ? <CapturePage sessionId={sessionId} /> : <DashboardPage />}
  </StrictMode>,
);
