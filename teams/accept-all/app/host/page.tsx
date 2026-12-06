"use client";

// Host screen (laptop on the projector).
// - Makes a NEW room code on every page load. The QR code opens /play?room=CODE.
// - Only one host is active. A newer host closes the older one (control channel).
// - Listens to all phones on the input channel (phones send with REST, they do not join it).
// - If a channel breaks, it is rebuilt after 2 s and a red "reconnecting" badge shows.
// - Moves ONE cursor by the average of the joysticks that are pushed.
// - Clicks when 25% of the players tap A within 1.5 s (CLICK_VOTE_SHARE). Small room = 1 tap.
// - A wrong click has no penalty. Taps older than the last click or level change are ignored.
// - On a phone pop-up level the whole game pauses for 5 s (PAUSE_MS).
// - A click near a correct button (within MAGNET_PX) counts as a hit on it.
// - Phones busy with a pop-up or prank do not count for the cursor or the vote.
// - At most MAX_PLAYERS phones. Phone number 91 gets "room full".
// - On some levels, ALL phones get the same pop-up at the same time.
// - Runs the game: lobby (looks like a calm live blog) -> intro (just reading)
//   -> SURPRISE banner levels -> final boss -> won / lost.
// - Plays sounds, a narrator voice, and gives blame awards at the end.
//
// Keyboard (for the host):
//   SPACE = start / play again     ESC = back to lobby     D = show/hide debug stats
//   M = mute sound and voice        Arrow keys = move cursor    ENTER = force a click

import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { NewsPage } from "@/components/game/news-page";
import { LEVELS } from "@/components/game/levels";
import { say, sfx, toggleMute, unlockSound } from "@/lib/game/sound";
import { newTracker, pickAwards, sample, type Award, type Tracker } from "@/lib/game/awards";
import {
  CLICK_COOLDOWN_MS,
  CLICK_VOTE_SHARE,
  CURSOR_SPEED,
  HOST_CONTROL_CHANNEL,
  GAME_SECONDS,
  INFO_EVERY_MS,
  INTRO_MS,
  LEVEL_GUARD_MS,
  MAX_PLAYERS,
  PAUSE_MS,
  PHONE_POPUP_LEVELS,
  PLAYER_TIMEOUT_MS,
  TAP_WINDOW_MS,
  eventsChannelName,
  infoIntervalFor,
  inputChannelName,
  makeRoomCode,
  playerLook,
  sendIntervalFor,
  type ClickResult,
  type InfoEvent,
  type Phase,
  type PlayerState,
} from "@/lib/game/room";

// a = "has a fresh tap". tapAt = when the player really tapped (host clock).
// tapRecv = when the host got that tap.
type Player = PlayerState & { lastSeen: number; tapAt: number; tapRecv: number; a: boolean };

// A click this close to a correct button still hits it. Makes aiming easy.
const MAGNET_PX = 90;

function formatTime(totalSeconds: number) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function formatHumanTime(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours} h ${minutes} min`;
  if (minutes > 0) return `${minutes} min`;
  return `${Math.round(totalSeconds)} s`;
}

// Short, neutral texts for the phones. No cookie jokes before the phones know the story.
function phoneText(result: ClickResult, levelChanged: boolean) {
  if (result === "wrong") return "Wrong button!";
  return levelChanged ? "Next banner!" : "Nice!";
}

export default function HostPage() {
  // ----- Screen state -----
  const [joinUrl, setJoinUrl] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [offline, setOffline] = useState(false); // a channel is down, we are rebuilding it
  const [phase, setPhase] = useState<Phase>("lobby");
  const [level, setLevel] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(GAME_SECONDS);
  const [players, setPlayers] = useState<{ id: string; a: boolean }[]>([]);
  const [votes, setVotes] = useState({ holding: 0, needed: 1 });
  const [messagesPerSecond, setMessagesPerSecond] = useState(0);
  const [showDebug, setShowDebug] = useState(false);
  const [toast, setToast] = useState<{ id: number; result: ClickResult; text: string } | null>(null);
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number; result: ClickResult } | null>(null);
  const [score, setScore] = useState({ wrong: 0, secondsUsed: 0, players: 0 });
  const [awardList, setAwardList] = useState<Award[]>([]);
  const [muted, setMuted] = useState(false);
  const [pauseLeft, setPauseLeft] = useState(0); // seconds of the phone pause left (5..1)
  const [inactive, setInactive] = useState(false); // a newer host screen took over

  // ----- Values the game loop reads (refs do not re-render) -----
  const playersRef = useRef(new Map<string, Player>());
  const cursor = useRef({ x: 400, y: 300 });
  const cursorEl = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keys = useRef({ x: 0, y: 0 });
  const forceClick = useRef(false);
  const messageCount = useRef(0);
  const eventsChannel = useRef<RealtimeChannel | null>(null);
  const screenRef = useRef<HTMLElement>(null);
  const inactiveRef = useRef(false);

  const phaseRef = useRef<Phase>("lobby");
  const levelRef = useRef(0);
  const endsAt = useRef(0);
  const startedAt = useRef(0);
  const wrongClicks = useRef(0);
  const clickResult = useRef<{ result: ClickResult; text: string }>({ result: "nothing", text: "" });
  const nextId = useRef(1);
  const trackers = useRef(new Map<string, Tracker>());
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Taps made before this time are ignored (set after a click, a level change, a pause).
  const tapsFrom = useRef(0);
  // No click can happen before this time (guard after a level change).
  const noClickUntil = useRef(0);
  // The game is paused until this time (phone pop-up). The clock is frozen.
  const pausedUntil = useRef(0);

  // ----- Game actions -----

  // The surprise: after a calm intro, the first banner slams in.
  const reveal = useCallback(() => {
    if (phaseRef.current !== "intro") return;
    phaseRef.current = "playing";
    const now = Date.now();
    startedAt.current = now;
    endsAt.current = now + GAME_SECONDS * 1000;
    noClickUntil.current = now + LEVEL_GUARD_MS;
    tapsFrom.current = now + LEVEL_GUARD_MS;
    setPhase("playing");
    sfx.wrong();
    screenRef.current?.animate(
      [
        { transform: "translate(0, 0)" },
        { transform: "translate(-20px, 10px)" },
        { transform: "translate(16px, -12px)" },
        { transform: "translate(0, 0)" },
      ],
      { duration: 450 },
    );
    say("Oh no. Before you read, please review our cookie preferences.", true);
  }, []);

  // Every phone gets the same pop-up at the same moment. The room laughs together.
  // The game waits for PAUSE_MS: the clock stops, the cursor stays, taps are ignored.
  const startPhonePause = useCallback(() => {
    const kind = Math.floor(Math.random() * 1000);
    eventsChannel.current?.send({ type: "broadcast", event: "phonePopup", payload: { kind } });
    pausedUntil.current = Date.now() + PAUSE_MS;
    endsAt.current += PAUSE_MS; // the clock does not lose these seconds
    setPauseLeft(Math.ceil(PAUSE_MS / 1000));
  }, []);

  const startGame = useCallback(() => {
    if (phaseRef.current === "intro" || phaseRef.current === "playing") return;
    unlockSound(); // browsers allow sound only after a key press or click
    trackers.current = new Map();
    say("Welcome to The Daily Scroll. Today's story: local room finally reads one article. Enjoy.", true);
    const now = Date.now();
    phaseRef.current = "intro";
    levelRef.current = 0;
    startedAt.current = now;
    endsAt.current = now + INTRO_MS + GAME_SECONDS * 1000;
    wrongClicks.current = 0;
    pausedUntil.current = 0;
    noClickUntil.current = 0;
    tapsFrom.current = now;
    // Start in the middle of the screen, not on a trap from the last game.
    cursor.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    setPauseLeft(0);
    setPhase("intro");
    setLevel(0);
    setToast(null);
    if (revealTimer.current) clearTimeout(revealTimer.current);
    revealTimer.current = setTimeout(reveal, INTRO_MS);
  }, [reveal]);

  const endGame = useCallback((result: "won" | "lost") => {
    if (phaseRef.current !== "playing") return;
    phaseRef.current = result;
    pausedUntil.current = 0;
    setPauseLeft(0);
    setPhase(result);
    setToast(null);

    // Blame awards: show them on screen and send every phone its own stats.
    const awards = pickAwards(trackers.current);
    setAwardList(awards.awards);
    eventsChannel.current?.send({ type: "broadcast", event: "awards", payload: awards });

    if (result === "won") {
      sfx.win();
      say("You read the article. Humanity is saved. Barely.", true);
    } else {
      sfx.lose();
      say("Session expired. Please accept cookies to try again.", true);
    }
    setScore({
      wrong: wrongClicks.current,
      secondsUsed: Math.round((Date.now() - startedAt.current) / 1000),
      players: playersRef.current.size,
    });
  }, []);

  const backToLobby = useCallback(() => {
    if (revealTimer.current) clearTimeout(revealTimer.current);
    phaseRef.current = "lobby";
    pausedUntil.current = 0;
    setPauseLeft(0);
    setPhase("lobby");
    setToast(null);
  }, []);

  const onCorrect = useCallback(
    (text: string) => {
      if (phaseRef.current !== "playing") return;
      clickResult.current = { result: "correct", text };
      const next = levelRef.current + 1;
      if (next >= LEVELS.length) {
        endGame("won");
        return;
      }
      levelRef.current = next;
      setLevel(next);
      // No click and no old tap for a moment: this stops a double click into the next level.
      const guardEnd = Date.now() + LEVEL_GUARD_MS;
      noClickUntil.current = guardEnd;
      tapsFrom.current = guardEnd;
      if (PHONE_POPUP_LEVELS.includes(next)) {
        startPhonePause();
        noClickUntil.current = pausedUntil.current;
        tapsFrom.current = pausedUntil.current;
      }
    },
    [endGame, startPhonePause],
  );

  // Right click on the boss: counts as correct, but we stay on the level.
  const onHit = useCallback((text: string) => {
    if (phaseRef.current !== "playing") return;
    clickResult.current = { result: "correct", text };
  }, []);

  // Wrong click: only a funny toast and a sound. No time penalty.
  const onWrong = useCallback((text: string) => {
    if (phaseRef.current !== "playing") return;
    clickResult.current = { result: "wrong", text };
    wrongClicks.current += 1;
  }, []);

  // ----- Keyboard -----
  useEffect(() => {
    function onKey(e: KeyboardEvent, down: boolean) {
      if (inactiveRef.current) return;
      const k = e.key;
      if (k === "ArrowLeft") keys.current.x = down ? -1 : 0;
      if (k === "ArrowRight") keys.current.x = down ? 1 : 0;
      if (k === "ArrowUp") keys.current.y = down ? -1 : 0;
      if (k === "ArrowDown") keys.current.y = down ? 1 : 0;
      if (!down) return;
      if (k === "Enter") forceClick.current = true;
      if (k === " " && (phaseRef.current === "lobby" || phaseRef.current === "won" || phaseRef.current === "lost")) {
        e.preventDefault();
        startGame();
      }
      if (k === "Escape") backToLobby();
      if (k === "d" || k === "D") setShowDebug((s) => !s);
      if (k === "m" || k === "M") setMuted(toggleMute());
    }
    const down = (e: KeyboardEvent) => onKey(e, true);
    const up = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [startGame, backToLobby]);

  // ----- Network + game loop -----
  useEffect(() => {
    const room = makeRoomCode(); // new code on every load
    setRoomCode(room);
    setJoinUrl(`${window.location.origin}/play?room=${room}`);
    cursor.current = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    const supabase = createClient();
    const fullSentAt = new Map<string, number>(); // phones we told "room full"
    let closed = false;
    let inputCh: RealtimeChannel | null = null;
    let eventsCh: RealtimeChannel | null = null;
    const channelOk = { input: false, events: false };

    // One phone sent its state. Taps ride on it (a counter), so we compare with the last counter.
    function onState(state: PlayerState) {
      messageCount.current += 1;
      const now = Date.now();
      const old = playersRef.current.get(state.id);
      if (!old && playersRef.current.size >= MAX_PLAYERS) {
        // Room is full. Tell this phone (max once per 5 s per phone).
        if (now - (fullSentAt.get(state.id) ?? 0) > 5000) {
          fullSentAt.set(state.id, now);
          eventsChannel.current?.send({ type: "broadcast", event: "full", payload: { id: state.id } });
        }
        return;
      }
      const player: Player = {
        ...state,
        a: old?.a ?? false,
        tapAt: old?.tapAt ?? 0,
        tapRecv: old?.tapRecv ?? 0,
        lastSeen: now,
      };
      // A new phone has no old counter, so its first counter is not a tap.
      const newTaps = old ? state.taps - old.taps : 0;
      if (newTaps > 0 && !state.busy) {
        player.tapAt = now - state.tapAgo; // when the player really tapped
        player.tapRecv = now;
        if (phaseRef.current === "playing") {
          if (!trackers.current.has(state.id)) trackers.current.set(state.id, newTracker());
          trackers.current.get(state.id)!.taps += newTaps;
        }
      }
      playersRef.current.set(state.id, player);
    }

    // Show the red badge if a channel is down. Rebuild a broken channel after 2 s.
    function onStatus(which: "input" | "events", ch: RealtimeChannel, status: string) {
      const current = which === "input" ? inputCh : eventsCh;
      if (ch !== current) return; // news from an old channel
      const good = status === "SUBSCRIBED";
      channelOk[which] = good;
      setOffline(!(channelOk.input && channelOk.events));
      if (which === "events") eventsChannel.current = good ? ch : null;
      if (good || closed) return;
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        if (which === "input") inputCh = null;
        else eventsCh = null;
        setTimeout(async () => {
          await supabase.removeChannel(ch);
          if (closed) return;
          if (which === "input") connectInput();
          else connectEvents();
        }, 2000);
      }
    }

    // 1. Listen to the phones.
    function connectInput() {
      const ch = supabase.channel(inputChannelName(room));
      inputCh = ch;
      ch.on("broadcast", { event: "state" }, ({ payload }) => onState(payload as PlayerState)).subscribe(
        (status) => onStatus("input", ch, status),
      );
    }

    // 2. Channel to talk to the phones. Tell them the status as soon as it is ready.
    function connectEvents() {
      const ch = supabase.channel(eventsChannelName(room));
      eventsCh = ch;
      ch.subscribe((status) => {
        onStatus("events", ch, status);
        if (status === "SUBSCRIBED" && ch === eventsCh) sendInfo();
      });
    }

    connectInput();
    connectEvents();

    // Only one active host: tell the others we started, and close if a newer one starts.
    const myStart = Date.now();
    const controlCh = supabase.channel(HOST_CONTROL_CHANNEL);
    controlCh
      .on("broadcast", { event: "hostActive" }, ({ payload }) => {
        if (closed || inactiveRef.current) return;
        if ((payload as { startedAt: number }).startedAt > myStart) goInactive();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          controlCh.send({ type: "broadcast", event: "hostActive", payload: { code: room, startedAt: myStart } });
        }
      });

    // Close this screen: tell the phones, stop the loop, remove the game channels.
    async function goInactive() {
      inactiveRef.current = true;
      setInactive(true);
      cancelAnimationFrame(frameId);
      if (revealTimer.current) clearTimeout(revealTimer.current);
      try {
        await eventsChannel.current?.send({ type: "broadcast", event: "roomClosed", payload: {} });
      } catch {
        // Phones will time out on their own. Fine.
      }
      closed = true; // no more rebuilds
      eventsChannel.current = null;
      if (inputCh) supabase.removeChannel(inputCh);
      if (eventsCh) supabase.removeChannel(eventsCh);
    }

    function sendInfo() {
      const count = playersRef.current.size;
      const levelIndex = levelRef.current;
      const currentPhase = phaseRef.current;
      const hints: Record<Phase, string> = {
        lobby: "Get ready. Practice moving the cursor!",
        intro: "Enjoy the article 📖",
        playing: LEVELS[levelIndex]?.hint ?? "",
        won: "YOU DID IT. Look at the big screen!",
        lost: "Session expired. Look at the big screen.",
      };
      const now = Date.now();
      const info: InfoEvent = {
        players: count,
        sendEveryMs: sendIntervalFor(count),
        phase: currentPhase,
        level: levelIndex + 1,
        levelTotal: LEVELS.length,
        hint: hints[currentPhase],
        // While paused the clock is frozen at endsAt - pausedUntil.
        secondsLeft: Math.max(0, Math.round((endsAt.current - Math.max(now, pausedUntil.current)) / 1000)),
        pauseMs: Math.max(0, pausedUntil.current - now),
      };
      eventsChannel.current?.send({ type: "broadcast", event: "info", payload: info });
    }

    function clickUnderCursor() {
      const { x, y } = cursor.current;
      const levelBefore = levelRef.current;
      clickResult.current = { result: "nothing", text: "" };
      const hit = document.elementFromPoint(x, y);
      const onButton = hit instanceof HTMLElement && hit.closest("button");
      if (onButton) {
        (onButton as HTMLElement).click(); // may call onCorrect / onWrong
      } else {
        // Missed every button? If a correct button is close, click it anyway (magnet).
        let nearest: HTMLElement | null = null;
        let nearestDistance = MAGNET_PX;
        for (const el of document.querySelectorAll<HTMLElement>("[data-target]")) {
          const box = el.getBoundingClientRect();
          const dx = Math.max(box.left - x, 0, x - box.right);
          const dy = Math.max(box.top - y, 0, y - box.bottom);
          const distance = Math.hypot(dx, dy);
          if (distance <= nearestDistance) {
            nearest = el;
            nearestDistance = distance;
          }
        }
        if (nearest) nearest.click();
        else if (hit instanceof HTMLElement) hit.click();
      }

      const { result, text } = clickResult.current;
      const levelChanged = levelRef.current !== levelBefore;

      // Remember who voted for a wrong click (for the blame awards).
      if (result === "wrong") {
        for (const p of playersRef.current.values()) {
          if (!p.a || p.busy) continue;
          if (!trackers.current.has(p.id)) trackers.current.set(p.id, newTracker());
          trackers.current.get(p.id)!.wrongVotes += 1;
        }
      }

      // A click on nothing: only a tiny shrug ripple and a soft sound.
      // No narrator, no toast, nothing sent to the phones.
      const id = nextId.current++;
      setRipple({ id, x, y, result });
      if (phaseRef.current === "lobby") sfx.click();
      if (result === "nothing") {
        if (phaseRef.current === "playing") sfx.nothing();
        return;
      }

      // Sound + narrator. The game-over lines are said by endGame.
      if (phaseRef.current === "playing") {
        sfx[result]();
        if (levelChanged) {
          sfx.newLevel();
          const look = PHONE_POPUP_LEVELS.includes(levelRef.current) ? " Look at your phone." : "";
          say(`${text}. Next: ${LEVELS[levelRef.current].title}.${look}`, true);
        } else {
          say(text);
        }
      }
      setToast({ id, result, text });
      eventsChannel.current?.send({
        type: "broadcast",
        event: "click",
        payload: { result, text: phoneText(result, levelChanged) },
      });
    }

    let lastFrame = performance.now();
    let lastClickAt = 0;
    let lastInfoAt = 0;
    let lastInfoLevel = "";
    let lastInfoCount = -1;
    let lastUiAt = 0;
    let lastSampleAt = 0;
    let lastTickSecond = 0;
    let frameId = 0;

    function frame(now: number) {
      const seconds = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;
      const time = Date.now();
      const paused = time < pausedUntil.current;

      // Forget phones we have not heard from.
      for (const [id, p] of playersRef.current) {
        if (time - p.lastSeen > PLAYER_TIMEOUT_MS) playersRef.current.delete(id);
      }
      const all = [...playersRef.current.values()];
      const count = all.length;

      // A player "votes" for a click if they tapped A a moment ago, and after the last
      // click or level change (older taps are ignored).
      for (const p of all) p.a = p.tapAt > tapsFrom.current && time - p.tapRecv < TAP_WINDOW_MS;

      // Players that count: not busy with a pop-up or prank on their phone.
      const active = all.filter((p) => !p.busy);

      // Move the cursor: average of the players who push (idle players do not slow it down).
      // Paused = the cursor stays where it is.
      let moveX = keys.current.x;
      let moveY = keys.current.y;
      const pushing = active.filter((p) => Math.hypot(p.x, p.y) > 0.1);
      if (pushing.length > 0) {
        moveX += pushing.reduce((sum, p) => sum + p.x, 0) / pushing.length;
        moveY += pushing.reduce((sum, p) => sum + p.y, 0) / pushing.length;
      }
      if (!paused) {
        cursor.current.x = Math.min(Math.max(cursor.current.x + moveX * CURSOR_SPEED * seconds, 0), window.innerWidth - 1);
        cursor.current.y = Math.min(Math.max(cursor.current.y + moveY * CURSOR_SPEED * seconds, 0), window.innerHeight - 1);
      }
      if (cursorEl.current) {
        cursorEl.current.style.transform = `translate(${cursor.current.x}px, ${cursor.current.y}px)`;
      }

      // Draw every player's push as a small colored dot around the cursor.
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx) {
        if (canvas.width !== window.innerWidth) canvas.width = window.innerWidth;
        if (canvas.height !== window.innerHeight) canvas.height = window.innerHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#000";
        for (const p of all) {
          const px = cursor.current.x + p.x * 90;
          const py = cursor.current.y + p.y * 90;
          ctx.globalAlpha = p.busy ? 0.15 : p.x === 0 && p.y === 0 ? 0.35 : 0.95;
          ctx.fillStyle = playerLook(p.id).color;
          ctx.beginPath();
          ctx.arc(px, py, p.a ? 10 : 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Blame awards: sample every player 4 times per second while playing (not paused).
      if (phaseRef.current === "playing" && !paused && time - lastSampleAt >= 250) {
        lastSampleAt = time;
        let toTarget: { x: number; y: number } | null = null;
        const targetEl = document.querySelector("[data-target]");
        if (targetEl) {
          const box = targetEl.getBoundingClientRect();
          const dx = box.left + box.width / 2 - cursor.current.x;
          const dy = box.top + box.height / 2 - cursor.current.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 30) toTarget = { x: dx / distance, y: dy / distance };
        }
        for (const p of active) {
          if (!trackers.current.has(p.id)) trackers.current.set(p.id, newTracker());
          sample(trackers.current.get(p.id)!, p, toTarget);
        }
      }

      // Time left. While paused the clock is frozen (endsAt was moved by the pause).
      const left = (endsAt.current - Math.max(time, pausedUntil.current)) / 1000;

      // Clock tick in the last 30 seconds (faster beep in the last 10).
      if (phaseRef.current === "playing" && !paused) {
        const whole = Math.ceil(left);
        if (whole <= 30 && whole > 0 && whole !== lastTickSecond) {
          lastTickSecond = whole;
          sfx.tick(whole <= 10);
        }
      }

      // Vote: CLICK_VOTE_SHARE (25%) of the active players must have tapped A.
      const holding = active.filter((p) => p.a).length;
      const needed = Math.max(1, Math.ceil(active.length * CLICK_VOTE_SHARE));
      const voteWins = active.length > 0 && holding >= needed;
      const canClick =
        (phaseRef.current === "lobby" || phaseRef.current === "playing") &&
        !paused &&
        time >= noClickUntil.current &&
        time - lastClickAt > CLICK_COOLDOWN_MS;
      if ((voteWins || forceClick.current) && canClick) {
        lastClickAt = time;
        clickUnderCursor();
        // One tap = one click. Taps before this moment never count again.
        tapsFrom.current = Math.max(tapsFrom.current, time);
      }
      forceClick.current = false;

      // Time is up?
      if (phaseRef.current === "playing" && time >= endsAt.current) {
        endGame("lost");
      }

      // Tell the phones: at once on a new phase or level. Other changes (players
      // joining) and the 10 s refresh wait for infoIntervalFor, so the total stays low.
      const levelKey = `${phaseRef.current}|${levelRef.current}`;
      const waited = time - lastInfoAt;
      if (
        levelKey !== lastInfoLevel ||
        (count !== lastInfoCount && waited > infoIntervalFor(count)) ||
        waited > INFO_EVERY_MS
      ) {
        sendInfo();
        lastInfoAt = time;
        lastInfoLevel = levelKey;
        lastInfoCount = count;
      }

      // Update the React parts 5 times per second.
      if (time - lastUiAt >= 200) {
        setVotes({ holding, needed });
        setSecondsLeft(left);
        setPlayers(all.map((p) => ({ id: p.id, a: p.a })));
        setPauseLeft(paused ? Math.ceil((pausedUntil.current - time) / 1000) : 0);
        lastUiAt = time;
      }

      frameId = requestAnimationFrame(frame);
    }
    frameId = requestAnimationFrame(frame);

    const statsTimer = setInterval(() => {
      setMessagesPerSecond(messageCount.current);
      messageCount.current = 0;
    }, 1000);

    return () => {
      closed = true;
      eventsChannel.current = null;
      if (revealTimer.current) clearTimeout(revealTimer.current);
      cancelAnimationFrame(frameId);
      clearInterval(statsTimer);
      if (inputCh) supabase.removeChannel(inputCh);
      if (eventsCh) supabase.removeChannel(eventsCh);
      supabase.removeChannel(controlCh);
    };
  }, [endGame]);

  // Hide the toast after a moment.
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  const CurrentLevel = LEVELS[level]?.Component;
  const votePercent = Math.min(100, (votes.holding / votes.needed) * 100);
  const lowTime = secondsLeft < 30;

  return (
    <main
      ref={screenRef}
      className={`fixed inset-0 overflow-hidden ${phase === "playing" || phase === "intro" ? "cursor-none" : ""}`}
    >
      {/* Preload the boss background so it does not pop in late */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/boss/lord_cookie_2400.jpg" alt="" className="pointer-events-none absolute h-px w-px opacity-0" />
      <NewsPage blur={phase === "playing"} revealed={phase !== "lobby" && phase !== "intro"} />

      {/* Channel problem: we are rebuilding it */}
      {offline && (
        <div className="pointer-events-none absolute left-3 top-3 z-[60] animate-pulse rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
          reconnecting...
        </div>
      )}

      {/* ----- Playing ----- */}
      {phase === "playing" && CurrentLevel && (
        <>
          <div className="absolute inset-0 bg-black/30" />
          <CurrentLevel key={level} onCorrect={onCorrect} onHit={onHit} onWrong={onWrong} cursor={cursor} />

          {/* Top HUD */}
          <div className="pointer-events-none absolute left-1/2 top-12 flex -translate-x-1/2 items-center gap-4">
            <div className="rounded-full bg-black/85 px-5 py-2 text-lg font-bold text-white">
              Banner {level + 1} / {LEVELS.length}
            </div>
            <div
              className={`rounded-full px-6 py-2 font-mono text-4xl font-black text-white ${
                lowTime ? "animate-pulse bg-red-600" : "bg-black/85"
              }`}
            >
              {formatTime(secondsLeft)}
            </div>
            <div className="rounded-full bg-black/85 px-5 py-2 text-lg font-bold text-white">
              👥 {players.length}
            </div>
          </div>
        </>
      )}

      {/* Vote meter (always, so the room can practise in the lobby too) */}
      {(phase === "lobby" || phase === "playing") && (
        <div
          className={`pointer-events-none absolute left-1/2 z-30 w-[520px] -translate-x-1/2 rounded-2xl bg-black/85 p-3 text-white ${
            phase === "lobby" ? "bottom-6" : "top-[112px]"
          }`}
        >
          <div className="flex justify-between text-sm font-bold">
            <span>TAP A TO CLICK</span>
            <span>
              {votes.holding} / {votes.needed} needed
            </span>
          </div>
          <div className="mt-2 h-4 overflow-hidden rounded-full bg-neutral-700">
            <div
              className={`h-4 rounded-full transition-[width] duration-200 ${
                votePercent >= 100 ? "bg-green-400" : "bg-yellow-400"
              }`}
              style={{ width: `${votePercent}%` }}
            />
          </div>
        </div>
      )}

      {/* ----- Lobby: looks like a calm live blog. No word about banners! ----- */}
      {phase === "lobby" && (
        <div className="absolute inset-0 flex items-center justify-center gap-16 bg-[#f4efe6]/95 p-10 text-neutral-900">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-sm font-black uppercase tracking-[0.3em] text-red-600">
              <span className="h-3 w-3 animate-pulse rounded-full bg-red-600" /> Live reading session
            </p>
            <h1 className="mt-3 font-serif text-7xl font-black leading-[0.95]">The Daily Scroll</h1>
            <p className="mt-6 text-sm font-bold uppercase tracking-widest text-neutral-500">Today&apos;s story</p>
            <p className="mt-1 font-serif text-4xl font-bold leading-tight">
              &quot;Local Room Finally Reads One Article&quot;
            </p>
            <p className="mt-4 text-xl text-neutral-600">
              Read it together, live. {players.length || "0"} readers in the room.
            </p>
            <ul className="mt-8 space-y-3 text-xl">
              <li>📱 Your phone becomes a reading controller.</li>
              <li>🕹️ Everyone moves <b>one shared reading cursor</b>.</li>
              <li>🅰️ Tap <b>A</b> to click links. Together.</li>
              <li>⏱️ Estimated reading time: <b>4 seconds</b>.</li>
            </ul>
            {/* Only a real mouse click on the laptop counts. Group clicks are ignored. */}
            <button
              className="mt-10 rounded-full bg-neutral-900 px-10 py-5 text-2xl font-black text-white"
              onClick={(e) => {
                if (e.isTrusted) startGame();
              }}
            >
              START READING ▶
            </button>
            <p className="mt-3 text-sm text-neutral-500">Host: press SPACE.</p>
          </div>

          <div className="flex flex-col items-center">
            <p className="mb-3 text-lg font-bold">Scan to read along</p>
            <div className="rounded-3xl border-4 border-neutral-900 bg-white p-5">
              {joinUrl && <QRCode value={joinUrl} size={300} />}
            </div>
            <p className="mt-3 max-w-[340px] break-all text-center text-sm text-neutral-500">{joinUrl}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-neutral-500">Room {roomCode}</p>
            <div className="mt-6 flex max-w-[420px] flex-wrap justify-center gap-2">
              {players.slice(0, 24).map((p) => {
                const look = playerLook(p.id);
                return (
                  <span
                    key={p.id}
                    className="animate-pop-in rounded-full px-3 py-1 text-sm font-bold text-black"
                    style={{ background: look.color }}
                  >
                    {look.name}
                  </span>
                );
              })}
              {players.length > 24 && (
                <span className="rounded-full bg-neutral-300 px-3 py-1 text-sm">
                  +{players.length - 24} more
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ----- Intro: just reading... for now ----- */}
      {phase === "intro" && (
        <div className="pointer-events-none absolute left-1/2 top-12 -translate-x-1/2 rounded-full bg-black/80 px-6 py-2 text-lg font-bold text-white">
          📖 Reading together... {players.length} readers
        </div>
      )}

      {/* ----- Won ----- */}
      {phase === "won" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-600/95 p-6 text-center text-white">
          <p className="text-6xl">🏆</p>
          <h1 className="mt-2 text-5xl font-black">YOU READ THE ARTICLE</h1>
          <div className="mt-4 max-w-3xl rounded-2xl bg-white p-5 text-left text-neutral-900">
            <p className="text-sm font-bold uppercase text-red-600">The full article</p>
            <p className="mt-1 font-serif text-3xl font-black">
              Scientists confirm: nobody reads articles anymore.
            </p>
            <p className="mt-1 text-neutral-500">The end. Thank you for reading.</p>
          </div>
          <Stats score={score} />
          <Awards awards={awardList} />
          <p className="mt-4 text-lg opacity-80">Press SPACE to play again</p>
        </div>
      )}

      {/* ----- Lost ----- */}
      {phase === "lost" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-700/95 p-6 text-center text-white">
          <p className="text-6xl">⌛🍪</p>
          <h1 className="mt-2 text-5xl font-black">SESSION EXPIRED</h1>
          <p className="mt-3 text-2xl">
            You got through {level} of {LEVELS.length} banners.
          </p>
          <p className="mt-1 text-xl opacity-80">Please accept cookies to try again.</p>
          <Stats score={score} />
          <Awards awards={awardList} />
          <p className="mt-4 text-lg opacity-80">Press SPACE to try again</p>
        </div>
      )}

      {/* The game is paused: everybody looks at the phones */}
      {phase === "playing" && pauseLeft > 0 && (
        <div className="pointer-events-none absolute inset-0 z-[45] flex items-center justify-center bg-fuchsia-900/70">
          <div className="animate-wobble rounded-3xl bg-fuchsia-600 px-14 py-8 text-center text-white shadow-2xl">
            <p className="whitespace-nowrap text-6xl font-black">📱 LOOK AT YOUR PHONE</p>
            <p className="mt-2 text-9xl font-black leading-none">{pauseLeft}</p>
          </div>
        </div>
      )}

      {/* Click toast (not on the end screens, it would cover the title) */}
      {toast && (phase === "playing" || phase === "lobby") && (
        <div className="pointer-events-none absolute left-1/2 top-[200px] z-40 -translate-x-1/2">
          <div
            key={toast.id}
            className={`animate-pop-in rounded-2xl px-8 py-4 text-3xl font-black text-white shadow-2xl ${
              toast.result === "correct" ? "bg-green-600" : "bg-red-600"
            }`}
          >
            {toast.result === "correct" ? "✅ " : "❌ "}
            {toast.text}
          </div>
        </div>
      )}

      {/* Click ripple (a small one for a click on nothing) */}
      {ripple && phase !== "won" && phase !== "lost" && (
        <span
          key={ripple.id}
          className={`pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full ${
            ripple.result === "nothing" ? "h-8 w-8" : "h-16 w-16"
          } ${ripple.result === "correct" ? "bg-green-400" : ripple.result === "wrong" ? "bg-red-500" : "bg-white"}`}
          style={{ left: ripple.x, top: ripple.y, animationIterationCount: 1, animationFillMode: "forwards" }}
        />
      )}

      {/* Player dots + shared cursor (pointer-events-none, so clicks hit what is under them) */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-40" />
      <div
        ref={cursorEl}
        className="pointer-events-none absolute left-0 top-0 z-50"
        style={{ transform: "translate(400px, 300px)" }}
      >
        <svg
          width="64"
          height="64"
          viewBox="0 0 24 24"
          className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]"
          style={{ marginLeft: -8, marginTop: -5 }}
        >
          <path d="M3 2l7 19 2.5-7.5L20 11z" fill="#facc15" stroke="#111" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        <span className="ml-8 rounded-full bg-black px-3 py-1 text-base font-bold text-white">
          everyone ({players.length})
        </span>
      </div>

      {/* A newer host screen is open: this one is closed */}
      {inactive && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center bg-black p-8 text-center text-white">
          <p className="text-4xl font-black">This screen is closed. A newer host screen is open.</p>
        </div>
      )}

      {/* Debug stats (press D) */}
      {showDebug && (
        <div className="pointer-events-none absolute bottom-16 left-4 z-50 rounded-lg bg-black/80 px-3 py-2 font-mono text-xs text-white">
          <p>room: {roomCode}</p>
          <p>players: {players.length}</p>
          <p>
            state msgs in/s: {messagesPerSecond} <span className="text-neutral-400">(free max 100)</span>
          </p>
          <p className="text-neutral-400">phones send with REST (httpSend), host listens once</p>
          <p>sound: {muted ? "muted (M)" : "on (M to mute)"}</p>
          <p className="text-neutral-400">D show/hide · ESC lobby · arrows + ENTER force a click</p>
        </div>
      )}
    </main>
  );
}

function Stats({ score }: { score: { wrong: number; secondsUsed: number; players: number } }) {
  const items = [
    { label: "Time used", value: formatTime(score.secondsUsed) },
    { label: "Wrong clicks", value: String(score.wrong) },
    { label: "Players", value: String(score.players) },
    {
      label: "Human time wasted",
      value: formatHumanTime(score.secondsUsed * Math.max(1, score.players)),
    },
  ];
  return (
    <div className="mt-4 grid grid-cols-4 gap-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl bg-black/25 px-5 py-2">
          <p className="text-3xl font-black">{item.value}</p>
          <p className="text-sm uppercase tracking-wider opacity-80">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

function Awards({ awards }: { awards: Award[] }) {
  if (awards.length === 0) return null;
  return (
    <div className="mt-4 flex max-w-[1240px] justify-center gap-3">
      {awards.map((award) => {
        const look = playerLook(award.id);
        return (
          <div key={award.title} className="animate-pop-in w-52 rounded-2xl bg-white/95 p-3 text-neutral-900">
            <p className="text-3xl">{award.emoji}</p>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">{award.title}</p>
            <p className="mt-1 text-lg font-black leading-tight" style={{ color: look.color, WebkitTextStroke: "0.4px #000" }}>
              {look.name}
            </p>
            <p className="text-sm text-neutral-600">{award.detail}</p>
          </div>
        );
      })}
    </div>
  );
}
