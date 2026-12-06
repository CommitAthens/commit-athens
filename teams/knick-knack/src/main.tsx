import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { CapturePage } from "./pages/CapturePage";
import { DashboardPage } from "./pages/DashboardPage";
import { RoomPage } from "./pages/RoomPage";

// Two pages, no router needed: /capture (phone) and everything else (laptop dashboard).
const isCapture = location.pathname.startsWith("/capture");
const isRoom = location.pathname.startsWith("/room");
const sessionId = new URLSearchParams(location.search).get("s");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isCapture ? (
      <CapturePage sessionId={sessionId} />
    ) : isRoom ? (
      <RoomPage />
    ) : (
      <DashboardPage />
    )}
  </StrictMode>,
);
