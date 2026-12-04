"use client";

// Phone controller: joystick on the left, A button on the right.
// It sends its state to the host with the Realtime REST send (httpSend), so it does NOT
// join the input channel. It sends only when something changed, and never faster than
// the host allows (free plan message limit). A tap rides on the next state message.
// The room code comes from the URL: /play?room=K7Q4

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import {
  HEARTBEAT_MS,
  cleanRoomCode,
  eventsChannelName,
  inputChannelName,
  playerLook,
  type ClickEvent,
  type FullEvent,
  type InfoEvent,
  type PhonePopupEvent,
  type PlayerState,
} from "@/lib/game/room";
import { personalTitle, type AwardsEvent } from "@/lib/game/awards";
import { FakeCall, FakeChat } from "@/components/game/phone-trolls";
import { phoneSfx, setPhoneMuted, unlockPhoneAudio } from "@/lib/game/phone-sound";

// Fake pop-ups. The host sends one to ALL phones at the same time on some levels.
// Close it with the X, or wait: it closes by itself after POPUP_MS.
const PHONE_POPUPS = [
  { emoji: "⭐", title: "Rate this controller!", button: "Rate 5 stars" },
  { emoji: "📦", title: "Your joystick needs an update (4 GB)", button: "Update now" },
  { emoji: "📇", title: "Allow Controller to access your contacts?", button: "Allow" },
  { emoji: "💎", title: "Try Joystick Premium. 7 days free!", button: "Start free trial" },
  { emoji: "💌", title: "You have 1 new message from Sir Scroll-a-lot", button: "Read it" },
  { emoji: "🔔", title: "Turn on notifications for this button?", button: "Turn on" },
];
const POPUP_MS = 5000; // same as the 5 s pause on the big screen

type PhonePopup = (typeof PHONE_POPUPS)[number] & { id: number; corner: number; nope: number };
type MyAward = { emoji: string; title: string; detail: string };

function getPlayerId() {
  let id = sessionStorage.getItem("player-id");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("player-id", id);
  }
  return id;
}

// Ask the browser to keep the screen on. It forgets this when the page is hidden.
async function requestWakeLock() {
  try {
    await navigator.wakeLock?.request("screen");
  } catch {
    // Not supported. Fine.
  }
}

function vibrate(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern);
}

export default function PlayPage() {
  const [look, setLook] = useState({ name: "", color: "#facc15", glow: "rgba(250,204,21,0.35)" });
  const [connected, setConnected] = useState(false);
  const [info, setInfo] = useState<InfoEvent | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [aHeld, setAHeld] = useState(false);
  const [feedback, setFeedback] = useState<(ClickEvent & { id: number }) | null>(null);
  const [popup, setPopup] = useState<PhonePopup | null>(null);
  const [myAward, setMyAward] = useState<MyAward | null>(null);
  const [troll, setTroll] = useState<"chat" | "call" | null>(null);
  const [roomFull, setRoomFull] = useState(false);
  const [noRoom, setNoRoom] = useState(false); // no room code in the URL
  const [roomClosed, setRoomClosed] = useState(false); // host opened a newer room
  const [tapLabel, setTapLabel] = useState<"idle" | "wait" | "sent">("idle");

  // Current input. Refs, because the send loop reads them without re-rendering.
  const input = useRef({ x: 0, y: 0, a: false });
  const sendEveryMs = useRef(2500); // careful default until the host tells us
  const stick = useRef({ centerX: 0, centerY: 0, maxDistance: 1 });
  const endsAtLocal = useRef(0);
  const clockFrom = useRef(0); // the clock is frozen until this time (pause)
  const taps = useRef({ count: 0, lastAt: 0, pending: false }); // taps wait here for the next slot
  const sendNow = useRef<() => void>(() => {});
  const wakeLockAsked = useRef(false);
  const busy = useRef(false); // pop-up or troll open: we do not count for the cursor or vote
  const stopped = useRef(false); // room full: stop sending
  const playerId = useRef("");
  const lastPhase = useRef(""); // to play win / lose only once
  const pauseSoundUntil = useRef(0); // no second whoosh until this time
  const [muted, setMuted] = useState(false);

  // Remember the mute choice for this tab.
  useEffect(() => {
    const saved = sessionStorage.getItem("phone-muted") === "1";
    setMuted(saved);
    setPhoneMuted(saved);
  }, []);

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setPhoneMuted(next);
    sessionStorage.setItem("phone-muted", next ? "1" : "0");
    unlockPhoneAudio();
  }

  useEffect(() => {
    const supabase = createClient();
    const id = getPlayerId();
    playerId.current = id;
    setLook(playerLook(id));

    function showPopup(kind: number) {
      const pick = PHONE_POPUPS[kind % PHONE_POPUPS.length];
      setPopup({ ...pick, id: Date.now(), corner: Math.floor(Math.random() * 4), nope: 0 });
      input.current = { x: 0, y: 0, a: false };
      setKnob({ x: 0, y: 0 });
      setAHeld(false);
      vibrate([60, 40, 60]);
      phoneSfx.popup(); // silent if the phone was never unlocked by a tap
    }

    // Test switches: /play?test=popup (show a pop-up right away),
    // /play?test=chat or /play?test=call (open a troll right away).
    const test = new URLSearchParams(window.location.search).get("test");
    if (test === "popup") showPopup(Math.floor(Math.random() * PHONE_POPUPS.length));
    if (test === "chat" || test === "call") setTroll(test);

    const room =
      cleanRoomCode(new URLSearchParams(window.location.search).get("room")) || (test ? "TEST" : "");
    if (!room) {
      setNoRoom(true);
      return;
    }

    let inputCh: RealtimeChannel | null = null;
    let eventsCh: RealtimeChannel | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    // Listen to the host. (We never join the input channel. We only send on it with REST.)
    function connect() {
      inputCh = supabase.channel(inputChannelName(room));
      const ch = supabase.channel(eventsChannelName(room));
      eventsCh = ch;
      ch.on("broadcast", { event: "info" }, ({ payload }) => {
        const next = payload as InfoEvent;
        if (next.phase !== lastPhase.current) {
          if (next.phase === "won") phoneSfx.win();
          if (next.phase === "lost") phoneSfx.lose();
          lastPhase.current = next.phase;
        }
        // Whoosh once per pause (info can repeat during the pause).
        if (next.pauseMs > 0 && Date.now() > pauseSoundUntil.current) {
          phoneSfx.pause();
          pauseSoundUntil.current = Date.now() + next.pauseMs + 1000;
        }
        if (next.phase === "lobby" || next.phase === "intro" || next.phase === "playing") setMyAward(null);
        if (next.phase !== "playing") {
          setPopup(null);
          setTroll(null);
        }
        setInfo((old) => {
          // New banner? Give a small buzz.
          if (old && next.phase === "playing" && old.level !== next.level) vibrate(30);
          return next;
        });
        sendEveryMs.current = next.sendEveryMs;
        // During a pause the clock does not run.
        endsAtLocal.current = Date.now() + next.pauseMs + next.secondsLeft * 1000;
        clockFrom.current = Date.now() + next.pauseMs;
        setSecondsLeft(next.secondsLeft);
      })
        .on("broadcast", { event: "click" }, ({ payload }) => {
          const click = payload as ClickEvent;
          if (click.result === "correct") phoneSfx.correct();
          if (click.result === "wrong") phoneSfx.wrong();
          vibrate(click.result === "correct" ? [40, 40, 40] : click.result === "wrong" ? 250 : 20);
          setFeedback({ ...click, id: Date.now() });
        })
        // The same pop-up on every phone at the same time.
        .on("broadcast", { event: "phonePopup" }, ({ payload }) => {
          showPopup((payload as PhonePopupEvent).kind);
        })
        .on("broadcast", { event: "full" }, ({ payload }) => {
          if ((payload as FullEvent).id !== id) return;
          // Room full: stop, remove the channels, try again after 10 s.
          stopped.current = true;
          setRoomFull(true);
          setConnected(false);
          disconnect();
          retryTimer = setTimeout(() => {
            stopped.current = false;
            setRoomFull(false);
            connect();
          }, 10000);
        })
        .on("broadcast", { event: "roomClosed" }, () => {
          // Room closed: stop sending, remove the channels, no retry.
          stopped.current = true;
          setRoomClosed(true);
          setConnected(false);
          clearTimeout(retryTimer);
          disconnect();
        })
        .on("broadcast", { event: "awards" }, ({ payload }) => {
          const { awards, personal } = payload as AwardsEvent;
          const mine = awards.find((a) => a.id === id);
          const stats = personal[id];
          if (mine) {
            setMyAward({ emoji: mine.emoji, title: mine.title, detail: `You ${mine.detail}.` });
          } else if (stats) {
            const t = personalTitle(stats);
            setMyAward({
              ...t,
              detail: `You pushed the right way ${stats.rightWayPct}% of the time and tapped A ${stats.taps} times.`,
            });
          } else {
            setMyAward(null);
          }
        })
        .subscribe((status) => setConnected(status === "SUBSCRIBED"));
    }

    function disconnect() {
      if (eventsCh) supabase.removeChannel(eventsCh);
      if (inputCh) supabase.removeChannel(inputCh);
      eventsCh = null;
      inputCh = null;
    }

    connect();

    // Send loop: check 10 times per second if we should send. One REST message at a time.
    let lastSent = { x: 99, y: 99, taps: 0, busy: false }; // forces a first send
    let lastSentAt = 0;
    let sending = false;

    function sendIfDue() {
      const channel = inputCh;
      if (!channel || stopped.current || sending) return;

      const now = Date.now();
      if (now - lastSentAt < sendEveryMs.current) return;

      // Round, so tiny finger shakes do not count as a change.
      // Busy (pop-up or troll open) = send zero input and busy: true.
      const isBusy = busy.current;
      const current = {
        x: isBusy ? 0 : Math.round(input.current.x * 10) / 10,
        y: isBusy ? 0 : Math.round(input.current.y * 10) / 10,
        taps: taps.current.count,
        busy: isBusy,
      };
      const changed =
        current.x !== lastSent.x ||
        current.y !== lastSent.y ||
        current.taps !== lastSent.taps ||
        current.busy !== lastSent.busy;
      const heartbeatDue = now - lastSentAt >= HEARTBEAT_MS;
      if (!changed && !heartbeatDue) return;

      const state: PlayerState = { id, ...current, tapAgo: Math.max(0, now - taps.current.lastAt) };
      const hadTap = taps.current.pending;
      sending = true;
      lastSentAt = now;
      channel
        .httpSend("state", state)
        .then((result) => {
          if (!result.success) return; // not sent: try again at the next slot
          lastSent = current;
          if (hadTap && current.taps === taps.current.count) {
            taps.current.pending = false;
            setTapLabel("sent");
            setTimeout(() => setTapLabel((l) => (l === "sent" ? "idle" : l)), 700);
          }
        })
        .catch(() => {
          // Network problem. The next slot tries again.
        })
        .finally(() => {
          sending = false;
        });
    }
    sendNow.current = sendIfDue;
    const sendTimer = setInterval(sendIfDue, 100);

    // Local countdown between host updates (frozen during a pause).
    const clockTimer = setInterval(() => {
      if (endsAtLocal.current) {
        const from = Math.max(Date.now(), clockFrom.current);
        setSecondsLeft(Math.max(0, Math.ceil((endsAtLocal.current - from) / 1000)));
      }
    }, 250);

    // The browser drops the wake lock when the page is hidden. Ask again when it is back.
    function onVisible() {
      if (document.visibilityState === "visible" && wakeLockAsked.current) requestWakeLock();
    }
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      sendNow.current = () => {};
      clearInterval(sendTimer);
      clearInterval(clockTimer);
      clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", onVisible);
      disconnect();
    };
  }, []);

  // Busy while a pop-up or troll is open.
  useEffect(() => {
    busy.current = popup !== null || troll !== null;
  }, [popup, troll]);

  // The pop-up closes by itself after a while, so nobody is stuck.
  const popupId = popup?.id;
  useEffect(() => {
    if (!popupId) return;
    const timer = setTimeout(() => setPopup(null), POPUP_MS);
    return () => clearTimeout(timer);
  }, [popupId]);

  // Hide the click feedback after a moment.
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 1600);
    return () => clearTimeout(timer);
  }, [feedback]);

  // Keep the screen on while playing (supported on most new phones).
  async function keepScreenOn() {
    if (wakeLockAsked.current) return;
    wakeLockAsked.current = true;
    await requestWakeLock();
  }

  // ----- Joystick -----
  function moveKnob(clientX: number, clientY: number) {
    const { centerX, centerY, maxDistance } = stick.current;
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maxDistance) {
      dx = (dx / distance) * maxDistance;
      dy = (dy / distance) * maxDistance;
    }
    setKnob({ x: dx, y: dy });
    // Small dead zone: a tiny touch does not move the cursor.
    const strength = Math.hypot(dx, dy) / maxDistance;
    const dead = strength < 0.15;
    input.current.x = dead ? 0 : dx / maxDistance;
    input.current.y = dead ? 0 : dy / maxDistance;
  }

  function onStickDown(e: React.PointerEvent<HTMLDivElement>) {
    keepScreenOn();
    unlockPhoneAudio();
    const box = e.currentTarget.getBoundingClientRect();
    stick.current = {
      centerX: box.left + box.width / 2,
      centerY: box.top + box.height / 2,
      maxDistance: box.width * 0.3,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    moveKnob(e.clientX, e.clientY);
  }

  function onStickMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    moveKnob(e.clientX, e.clientY);
  }

  function onStickUp() {
    setKnob({ x: 0, y: 0 });
    input.current.x = 0;
    input.current.y = 0;
  }

  // ----- A button (tap = vote for a click) -----
  // The tap is counted here and sent with the next state message (never faster than
  // the host allows). "Sent!" shows only after the message really went out.
  function tapA() {
    keepScreenOn();
    unlockPhoneAudio();
    phoneSfx.tap();
    vibrate(15);
    setAHeld(true);
    setTimeout(() => setAHeld(false), 150);
    if (stopped.current || busy.current) return;
    const t = taps.current;
    t.count += 1;
    t.lastAt = Date.now();
    t.pending = true;
    setTapLabel("wait");
    sendNow.current(); // sends at once if a slot is free
  }

  const phase = info?.phase ?? "lobby";
  const aLabel = aHeld
    ? "Click!"
    : tapLabel === "wait"
      ? "Wait..."
      : tapLabel === "sent"
        ? "Sent!"
        : "Tap to click";
  const isOver = phase === "won" || phase === "lost";
  const lowTime = phase === "playing" && secondsLeft <= 30;

  return (
    <main
      className="no-touch-ui fixed inset-0 overflow-hidden bg-[#0a0a0a] text-white"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 120%, ${look.glow}, transparent 60%)`,
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="flex h-full flex-col px-4 pb-4 pt-3">
        {/* ----- Top bar ----- */}
        <header className="flex items-center justify-between gap-2 text-sm">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ background: look.color, boxShadow: `0 0 12px ${look.color}` }}
            />
            <span className="truncate font-bold">{look.name}</span>
          </div>

          {phase === "playing" && info && (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/10 px-3 py-1 font-bold">
                {info.level}/{info.levelTotal}
              </span>
              <span
                className={`rounded-full px-3 py-1 font-mono font-black ${
                  lowTime ? "animate-pulse bg-red-600" : "bg-white/10"
                }`}
              >
                {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 text-neutral-400">
            <button onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>
              {muted ? "🔇" : "🔊"}
            </button>
            <span>👥 {info?.players ?? "?"}</span>
            <span
              className={`h-2.5 w-2.5 rounded-full ${connected ? "bg-green-400" : "animate-pulse bg-red-500"}`}
            />
          </div>
        </header>

        {/* ----- Hint ----- */}
        <section className="mt-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center">
          {!connected ? (
            <p className="text-lg font-bold text-neutral-300">Connecting...</p>
          ) : phase === "lobby" ? (
            <>
              <p className="text-xs uppercase tracking-[0.25em] text-neutral-400">Welcome, reader 📰</p>
              <p className="text-lg font-black leading-tight">
                Move the shared reading cursor. Tap A to click links.
              </p>
              <p className="mt-1 text-sm text-neutral-400">Your colored dot near the big cursor is you.</p>
            </>
          ) : phase === "intro" ? (
            <>
              <p className="text-xs uppercase tracking-[0.25em] text-neutral-400">Now reading</p>
              <p className="text-xl font-black">{info?.hint}</p>
            </>
          ) : (
            <>
              <p className="text-xs uppercase tracking-[0.25em] text-neutral-400">Mission</p>
              <p className="text-xl font-black leading-tight text-yellow-300">🎯 {info?.hint}</p>
            </>
          )}
        </section>

        {/* ----- Controls ----- */}
        <section className="flex flex-1 items-center justify-between gap-4 pt-3 portrait:items-end portrait:pb-12">
          {/* Joystick */}
          <div
            className="relative aspect-square shrink-0 rounded-full border border-white/15 bg-white/5 shadow-[inset_0_0_40px_rgba(0,0,0,0.6)]"
            style={{ width: "min(46vw, 58vh, 280px)" }}
            onPointerDown={onStickDown}
            onPointerMove={onStickMove}
            onPointerUp={onStickUp}
            onPointerCancel={onStickUp}
          >
            {/* Direction marks */}
            <span className="absolute left-1/2 top-2 -translate-x-1/2 text-white/30">▲</span>
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-white/30">▼</span>
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-white/30">◀</span>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-white/30">▶</span>
            {/* Knob */}
            <div
              className="absolute left-1/2 top-1/2 aspect-square w-[42%] rounded-full"
              style={{
                transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
                background: `radial-gradient(circle at 35% 30%, #ffffff, ${look.color} 70%)`,
                boxShadow: `0 8px 24px rgba(0,0,0,0.6), 0 0 24px ${look.glow}`,
              }}
            />
          </div>

          {/* A button */}
          <div className="flex shrink-0 flex-col items-center gap-2">
            <button
              className={`relative aspect-square rounded-full text-6xl font-black transition-all duration-75 ${
                aHeld
                  ? "scale-95 bg-green-400 text-black shadow-[0_0_50px_rgba(74,222,128,0.8)]"
                  : "bg-gradient-to-b from-neutral-700 to-neutral-900 text-white shadow-[0_10px_0_#000,0_14px_30px_rgba(0,0,0,0.6)]"
              }`}
              style={{ width: "min(34vw, 44vh, 200px)" }}
              onPointerDown={tapA}
            >
              A
            </button>
            <span className="text-xs font-bold uppercase tracking-widest text-neutral-400">
              {aLabel}
            </span>
          </div>
        </section>
      </div>

      {/* ----- Phone pop-up (blocks the controls) ----- */}
      {popup && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-6">
          <div
            key={popup.nope}
            className={`relative w-full max-w-sm rounded-3xl bg-white p-6 text-center text-neutral-900 shadow-2xl ${
              popup.nope > 0 ? "animate-shake" : "animate-pop-in"
            }`}
          >
            <button
              className={`absolute h-7 w-7 rounded-full bg-neutral-200 text-xs text-neutral-500 ${
                ["left-2 top-2", "right-2 top-2", "bottom-2 left-2", "bottom-2 right-2"][popup.corner]
              }`}
              onClick={() => setPopup(null)}
            >
              ✕
            </button>
            <p className="text-5xl">{popup.emoji}</p>
            <p className="mt-3 text-2xl font-black leading-tight">{popup.title}</p>
            <p className="mt-1 text-sm text-neutral-500">Your controller is locked until you answer.</p>
            <button
              className="mt-5 w-full rounded-2xl bg-blue-600 py-4 text-xl font-black text-white"
              onClick={() => {
                vibrate(80);
                setPopup((p) => (p ? { ...p, nope: p.nope + 1 } : p));
                // First tap on the trap: troll time. A fake chat or a fake call.
                if (popup.nope === 0) {
                  unlockPhoneAudio();
                  setTroll(Math.random() < 0.5 ? "chat" : "call");
                }
              }}
            >
              {popup.nope > 0 ? "Nice try. Find the X" : popup.button}
            </button>
          </div>
        </div>
      )}

      {/* ----- Trolls (fake chat / fake call) ----- */}
      {troll === "chat" && <FakeChat onDone={() => setTroll(null)} />}
      {troll === "call" && <FakeCall onDone={() => setTroll(null)} />}

      {/* ----- Click feedback flash ----- */}
      {feedback && (
        <div
          key={feedback.id}
          className={`pointer-events-none absolute inset-0 flex items-center justify-center p-6 ${
            feedback.result === "correct"
              ? "bg-green-500/90"
              : feedback.result === "wrong"
                ? "bg-red-600/90"
                : "bg-neutral-800/80"
          }`}
        >
          <div className="animate-pop-in text-center">
            <p className="text-7xl">
              {feedback.result === "correct" ? "✅" : feedback.result === "wrong" ? "❌" : "🤷"}
            </p>
            <p className="mt-3 text-2xl font-black">{feedback.text}</p>
          </div>
        </div>
      )}

      {/* ----- No room code in the link ----- */}
      {noRoom && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0a0a] p-8 text-center">
          <p className="text-7xl">📷</p>
          <p className="mt-4 text-3xl font-black">Scan the QR code on the big screen</p>
          <p className="mt-2 text-lg text-neutral-400">It opens this page with your room code.</p>
        </div>
      )}

      {/* ----- Room closed (a newer host screen is open) ----- */}
      {roomClosed && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0a0a] p-8 text-center">
          <p className="text-3xl font-black">This room is closed.</p>
          <p className="mt-2 text-lg text-neutral-400">Scan the new QR code on the big screen.</p>
        </div>
      )}

      {/* ----- Room full ----- */}
      {roomFull && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0a0a] p-8 text-center">
          <p className="text-7xl">🪑</p>
          <p className="mt-4 text-3xl font-black">The reading room is full</p>
          <p className="mt-2 text-lg text-neutral-400">90 readers max. Watch the big screen and cheer!</p>
        </div>
      )}

      {/* ----- Game over ----- */}
      {isOver && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center p-6 text-center ${
            phase === "won" ? "bg-emerald-600" : "bg-red-700"
          }`}
        >
          <p className="text-8xl">{phase === "won" ? "🏆" : "⌛"}</p>
          <p className="mt-4 text-4xl font-black">
            {phase === "won" ? "YOU READ THE ARTICLE" : "SESSION EXPIRED"}
          </p>
          {myAward ? (
            <div className="animate-pop-in mt-6 w-full max-w-sm rounded-3xl bg-white p-5 text-neutral-900">
              <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">Your award</p>
              <p className="text-5xl">{myAward.emoji}</p>
              <p className="text-2xl font-black">{myAward.title}</p>
              <p className="mt-1 text-sm text-neutral-600">{myAward.detail}</p>
            </div>
          ) : (
            <p className="mt-2 text-lg opacity-90">Look at the big screen.</p>
          )}
        </div>
      )}
    </main>
  );
}
