"use client";

// Trolls for the phone, after a player taps the trap button on a phone pop-up.
// - FakeChat: a chat app "sends" silly messages to people. Nothing is really sent.
// - FakeCall: an incoming call (iPhone or Android look). Answer it and a voice talks.
// Both are only drawn on the screen. No real messages, no real calls.

import { useEffect, useRef, useState } from "react";
import { getPhoneAudio, unlockPhoneAudio } from "@/lib/game/phone-sound";

// ---------- Fake chat ----------

const CHATS = [
  {
    contact: "Mom ❤️",
    sent: ["I accept all cookies 🍪", "please send me 14 emails a day"],
    reply: "are you ok?? call me",
  },
  {
    contact: "Boss",
    sent: ["can I get a raise in cookies", "sorry wrong chat"],
    reply: "See me in my office.",
  },
  {
    contact: "Ex 💔",
    sent: ["I still think about our cookie preferences", "do you accept me? (all)"],
    reply: "blocked.",
  },
  {
    contact: "Family group (47)",
    sent: ["IMPORTANT: I am now a cookie", "please respect my choice"],
    reply: "Grandma: 👍",
  },
];

type Bubble = { from: "me" | "them"; text: string };

export function FakeChat({ onDone }: { onDone: () => void }) {
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  const [chat] = useState(() => CHATS[Math.floor(Math.random() * CHATS.length)]);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [typing, setTyping] = useState("");
  const [finished, setFinished] = useState(false);

  // Type each message letter by letter, "send" it, then show the reply.
  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    async function run() {
      await wait(300);
      for (const message of chat.sent) {
        for (let i = 1; i <= message.length; i++) {
          if (cancelled) return;
          setTyping(message.slice(0, i));
          await wait(30);
        }
        await wait(150);
        setTyping("");
        setBubbles((old) => [...old, { from: "me", text: message }]);
        if (navigator.vibrate) navigator.vibrate(15);
        await wait(300);
      }
      await wait(700);
      if (cancelled) return;
      setBubbles((old) => [...old, { from: "them", text: chat.reply }]);
      if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
      await wait(600);
      setFinished(true);
      await wait(2500); // back to the game by itself
      if (!cancelled) onDoneRef.current();
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [chat]);

  const initials = chat.contact.replace(/[^A-Za-z ]/g, "").trim().slice(0, 2).toUpperCase();

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-white text-neutral-900">
      {/* Header */}
      <div className="flex items-center gap-3 border-b px-3 pb-3 pt-4 shadow-sm">
        <button className="px-2 text-2xl text-blue-600" onClick={onDone} aria-label="Back">
          ‹
        </button>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-fuchsia-500 font-bold text-white">
          {initials}
        </div>
        <div>
          <p className="font-bold leading-tight">{chat.contact}</p>
          <p className="text-xs text-green-600">Active now</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex flex-1 flex-col justify-end gap-2 overflow-hidden px-3 py-4">
        {bubbles.map((b, i) => (
          <div
            key={i}
            className={`animate-pop-in max-w-[75%] rounded-3xl px-4 py-2 text-[15px] ${
              b.from === "me"
                ? "self-end bg-gradient-to-br from-blue-500 to-violet-500 text-white"
                : "self-start bg-neutral-200"
            }`}
          >
            {b.text}
          </div>
        ))}
        {bubbles.some((b) => b.from === "me") && !finished && (
          <p className="self-end text-xs text-neutral-400">Seen ✓✓</p>
        )}
        {finished && (
          <p className="mt-2 text-center text-xs text-neutral-400">Fake chat. Nothing was sent 😉</p>
        )}
      </div>

      {/* Input bar with auto-typing */}
      <div className="flex items-center gap-2 border-t px-3 py-3">
        <div className="flex-1 rounded-full bg-neutral-100 px-4 py-2 text-[15px]">
          {typing || <span className="text-neutral-400">Aa</span>}
          {typing && <span className="animate-pulse">|</span>}
        </div>
        <span className="text-2xl text-blue-600">➤</span>
      </div>

      {finished && (
        <button
          className="mx-3 mb-4 rounded-2xl bg-neutral-900 py-3 font-bold text-white"
          onClick={onDone}
        >
          Back to the game
        </button>
      )}
    </div>
  );
}

// ---------- Fake call ----------

const CALLERS = ["Lord Cookie 🍪", "Cookie Support", "Unknown Caller", "Your Browser"];

const VOICE_LINES = [
  "Hello? Can you hear me?",
  "This is Lord Cookie. Did you accept all cookies?",
  "Bad connection. I will call again. Every day.",
];

function isIPhone() {
  // Test override: add ?os=ios or ?os=android to the URL.
  const os = new URLSearchParams(window.location.search).get("os");
  if (os) return os === "ios";
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

// Phones only allow sound after a tap. Call this inside the tap that starts a troll.
// The shared phone AudioContext lives in lib/game/phone-sound.ts.
export { unlockPhoneAudio };

// A simple ringtone with the Web Audio synth: two tones, on and off.
function useRingtone(active: boolean) {
  useEffect(() => {
    if (!active) return;
    unlockPhoneAudio();
    const ctx = getPhoneAudio()!;
    function ring() {
      const start = ctx.currentTime;
      for (const frequency of [440, 480]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.08, start);
        gain.gain.setValueAtTime(0, start + 1.2);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.2);
      }
      if (navigator.vibrate) navigator.vibrate([800, 400, 800]);
    }
    ring();
    const timer = setInterval(ring, 2500);
    return () => {
      clearInterval(timer);
      if (navigator.vibrate) navigator.vibrate(0);
    };
  }, [active]);
}

export function FakeCall({ onDone }: { onDone: () => void }) {
  const [caller] = useState(() => CALLERS[Math.floor(Math.random() * CALLERS.length)]);
  const [ios] = useState(() => isIPhone());
  const [state, setState] = useState<"ringing" | "talking" | "ended">("ringing");
  const [declines, setDeclines] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const finalDecline = useRef(false); // true once the call is really over

  useRingtone(state === "ringing");

  // Nobody answers? Stop ringing after 7 s and go back to the game.
  useEffect(() => {
    if (state !== "ringing") return;
    const timer = setTimeout(() => {
      finalDecline.current = true;
      setState("ended");
    }, 7000);
    return () => clearTimeout(timer);
  }, [state]);

  // Call timer while talking.
  useEffect(() => {
    if (state !== "talking") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);

  // After "Call ended", go back to the game (unless they call again).
  // onDone is kept in a ref, so parent re-renders do not restart the timer.
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (state !== "ended" || declines === 1 && !finalDecline.current) return;
    const timer = setTimeout(() => onDoneRef.current(), 1500);
    return () => clearTimeout(timer);
  }, [state, declines]);

  // Stop the voice if this screen closes.
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function answer() {
    setState("talking");
    // Phones only allow speech that starts inside a tap, so queue all lines now.
    const speech = window.speechSynthesis;
    if (!speech) {
      setTimeout(endCall, 4000);
      return;
    }
    speech.cancel();
    VOICE_LINES.forEach((text, i) => {
      const line = new SpeechSynthesisUtterance(text);
      line.rate = 0.95;
      line.pitch = 0.7;
      if (i === VOICE_LINES.length - 1) line.onend = endCall;
      speech.speak(line);
    });
    setTimeout(endCall, 9000); // safety stop: short call
  }

  function endCall() {
    finalDecline.current = true;
    window.speechSynthesis?.cancel();
    setState("ended");
  }

  function decline() {
    if (declines === 0) {
      // Troll: they call again right away.
      setDeclines(1);
      setState("ended");
      setTimeout(() => setState("ringing"), 1200);
      return;
    }
    endCall();
  }

  const timer = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const status =
    state === "ringing"
      ? declines > 0
        ? "Calling again..."
        : ios
          ? "mobile"
          : "Incoming call"
      : state === "talking"
        ? timer
        : "Call ended";

  // ----- iPhone look -----
  if (ios) {
    return (
      <div className="absolute inset-0 z-30 flex flex-col items-center justify-between bg-gradient-to-b from-neutral-700 via-neutral-800 to-black px-8 pb-14 pt-20 text-white">
        <div className="text-center">
          <p className="text-4xl font-light">{caller}</p>
          <p className="mt-2 text-lg text-white/70">{status}</p>
        </div>

        {state === "talking" && (
          <div className="grid grid-cols-3 gap-x-8 gap-y-6 text-center text-xs">
            {["mute", "keypad", "speaker", "add call", "FaceTime", "contacts"].map((label) => (
              <div key={label} className="flex flex-col items-center gap-2">
                <span className="h-16 w-16 rounded-full bg-white/20" />
                {label}
              </div>
            ))}
          </div>
        )}

        {state === "ringing" ? (
          <div className="flex w-full justify-between">
            <CallButton color="bg-red-500" label="Decline" icon="✆" rotate onClick={decline} />
            <CallButton color="bg-green-500" label="Accept" icon="✆" onClick={answer} />
          </div>
        ) : (
          <CallButton color="bg-red-500" label="End" icon="✆" rotate onClick={endCall} />
        )}
      </div>
    );
  }

  // ----- Android look -----
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-between bg-[#1b1c22] px-8 pb-16 pt-16 text-white">
      <div className="flex flex-col items-center text-center">
        <p className="text-sm text-white/60">{status}</p>
        <div className="mt-6 flex h-28 w-28 items-center justify-center rounded-full bg-[#7c9cff] text-5xl font-medium text-[#0d1b4d]">
          {caller.charAt(0)}
        </div>
        <p className="mt-6 text-3xl">{caller}</p>
        <p className="mt-1 text-white/60">Mobile +00 000 COOKIE</p>
      </div>

      {state === "talking" && (
        <div className="grid grid-cols-3 gap-6 text-center text-xs text-white/80">
          {["Keypad", "Mute", "Speaker", "Add call", "Hold", "Record"].map((label) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <span className="h-14 w-14 rounded-full bg-white/10" />
              {label}
            </div>
          ))}
        </div>
      )}

      {state === "ringing" ? (
        <div className="flex w-full items-end justify-between">
          <CallButton color="bg-[#e46962]" label="Decline" icon="✆" rotate onClick={decline} />
          <div className="mb-8 text-center text-xs text-white/50">
            <span className="block animate-bounce text-xl">⌃</span>
            Swipe up to answer
          </div>
          <CallButton color="bg-[#6dd58c]" label="Answer" icon="✆" onClick={answer} />
        </div>
      ) : (
        <CallButton color="bg-[#e46962]" label="End call" icon="✆" rotate onClick={endCall} />
      )}
    </div>
  );
}

function CallButton({
  color,
  label,
  icon,
  rotate,
  onClick,
}: {
  color: string;
  label: string;
  icon: string;
  rotate?: boolean;
  onClick: () => void;
}) {
  return (
    <button className="flex flex-col items-center gap-2" onClick={onClick}>
      <span className={`flex h-20 w-20 items-center justify-center rounded-full text-4xl text-white ${color}`}>
        <span className={rotate ? "rotate-[135deg]" : ""}>{icon}</span>
      </span>
      <span className="text-sm">{label}</span>
    </button>
  );
}
