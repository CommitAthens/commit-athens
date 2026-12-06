"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PolychronisPanel, type ChatMessage } from "@/components/PolychronisPanel";
import { speak, type SpeakHandle } from "@/components/voice";
import { clientTools } from "@/lib/agent/tools";
import { api } from "@/lib/client/api";
import { dispatchTool, getBus, useBusState, useToolEvents } from "@/lib/client/store";

type ConciergeMessage = ChatMessage & { respectMode: boolean };

export function ConciergeDock() {
  return (
    <ConversationProvider>
      <Dock />
    </ConversationProvider>
  );
}

function Dock() {
  const router = useRouter();
  const { respectMode } = useBusState();
  const [open, setOpen] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [messages, setMessages] = useState<ConciergeMessage[]>([]);
  const speech = useRef<SpeakHandle | null>(null);
  const nextMessageId = useRef(0);
  const launcher = useRef<HTMLButtonElement>(null);

  function addMessage(role: ChatMessage["role"], text: string) {
    const message = { id: String(nextMessageId.current++), role, text, respectMode: getBus().getState().respectMode };
    setMessages((previous) => [...previous, message]);
  }

  function runTool(name: string, args: unknown) {
    const reply = dispatchTool(name, args);
    // setCeremony changes state but does not emit a tool event.
    if (name === "setCeremony" && reply.startsWith("Opened ")) {
      router.push(`/${getBus().getState().ceremony}`);
    }
    return reply;
  }

  const { startSession, endSession, sendUserMessage, sendContextualUpdate, status } = useConversation({
    clientTools: Object.fromEntries(
      Object.values(clientTools).map(({ name }) => [name, (args: unknown) => runTool(name, args ?? {})]),
    ),
    onMessage: ({ message, role }) => addMessage(role === "agent" ? "polychronis" : "user", message),
    onError: () => setStatusMessage("Voice is unavailable. You can still type a message."),
  });
  const connected = status === "connected";
  const busy = connecting || status === "connecting";

  function say(text: string) {
    speech.current?.stop();
    speech.current = speak(text, getBus().getState().respectMode);
  }

  useToolEvents((event) => {
    if (event.kind === "openCamera") router.push("/#face");
    if (event.kind === "playVerdict") say(event.text);
  });

  useEffect(() => {
    let previous = getBus().getState().respectMode;
    const unsubscribe = getBus().subscribe((state) => {
      if (state.respectMode === previous) return;
      previous = state.respectMode;
      speech.current?.stop();
    });
    return () => {
      unsubscribe();
      speech.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (connected) {
      sendContextualUpdate(respectMode
        ? "Respect Mode is on. Speak gently and briefly, without jokes or audio tags."
        : "Respect Mode is off. Resume your usual concierge tone.");
    }
  }, [connected, respectMode, sendContextualUpdate]);

  async function toggleMic() {
    if (connected) {
      endSession();
      return;
    }
    if (busy) return;

    speech.current?.stop();
    setConnecting(true);
    setStatusMessage("");
    try {
      const { mode, token } = await api.agentToken();
      if (mode === "live" && token) {
        startSession({
          conversationToken: token,
          connectionType: "webrtc",
          dynamicVariables: { respect_mode: String(getBus().getState().respectMode) },
        });
      } else {
        setStatusMessage("Type a message to use Polychronis without a live microphone.");
      }
    } catch {
      setStatusMessage("Voice is unavailable. You can still type a message.");
    } finally {
      setConnecting(false);
    }
  }

  function send(text: string) {
    if (connected) {
      sendUserMessage(text);
      return;
    }
    addMessage("user", text);
    const reply = chatReply(text);
    addMessage("polychronis", reply);
    say(reply);
  }

  function chatReply(text: string) {
    const request = text.toLowerCase();
    if (/\brespect\b/.test(request)) {
      const on = !/\b(off|disable|stop)\b/.test(request);
      return `${runTool("setRespectMode", { on })}.`;
    }

    if (/\b(scan|smile|three ceremonies|3 ceremonies)\b/.test(request)) {
      runTool("scanFace", {});
      return respectMode
        ? "Please use the Face-to-Voice section when you are ready."
        : "Smile for me, darling. Let's start with Face-to-Voice.";
    }

    if (/\b(weddings?|match)\b/.test(request)) {
      runTool("setCeremony", { ceremony: "match" });
      return respectMode ? "I've opened the wedding section." : "Welcome to Match. Shall we meet the wedding party?";
    }
    if (/\b(funerals?|dispatch|send[ -]off)\b/.test(request)) {
      runTool("setCeremony", { ceremony: "dispatch" });
      return respectMode
        ? "I've opened the send-off section. Take all the time you need."
        : "[warmly] Welcome to Dispatch, your final vacation. All inclusive, ocean views, checkout: never.";
    }
    if (/\b(baptisms?|hatch)\b/.test(request)) {
      runTool("setCeremony", { ceremony: "hatch" });
      return respectMode ? "I've opened the baptism section." : "Welcome to Hatch. Let's see who the little one takes after.";
    }
    return "I can open Baptism, Wedding, Dispatch, or Face-to-Voice. Which would you like?";
  }

  function close() {
    setOpen(false);
    launcher.current?.focus();
    speech.current?.stop();
    if (connected) endSession();
  }

  return (
    <aside className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-[30rem] flex-col items-end gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {open && (
        <div
          id="polychronis-dock"
          className="pointer-events-auto w-full rounded-[var(--radius-m)] bg-paper p-2 chunky"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !busy) close();
          }}
        >
          <PolychronisPanel
            messages={messages.filter((message) => !respectMode || message.role === "user" || message.respectMode)}
            onSend={send}
            listening={connected}
            onMicToggle={() => void toggleMic()}
            micDisabled={busy}
            thinking={busy}
            statusMessage={statusMessage}
          />
        </div>
      )}
      <button
        ref={launcher}
        type="button"
        aria-label={open ? "Close Polychronis" : "Open Polychronis"}
        aria-expanded={open}
        aria-controls={open ? "polychronis-dock" : undefined}
        disabled={busy}
        onClick={() => open ? close() : setOpen(true)}
        className="pointer-events-auto chunky flex min-h-11 items-center gap-2 rounded-full bg-gold px-4 text-ink"
      >
        <span aria-hidden="true" className="font-display text-xl">Π</span>
        <span className="hud">{open ? "Close" : "Ask Polychronis"}</span>
      </button>
    </aside>
  );
}
