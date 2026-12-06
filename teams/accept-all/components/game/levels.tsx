"use client";

// All banner levels, in order. Each level shows one pop-up.
// - Click the right thing -> onCorrect(text) -> next level.
// - Click a trap -> onWrong(text) -> a funny toast. No penalty.
// - Click anything else -> nothing happens.
//
// The host clicks with the shared cursor, so these are normal buttons with onClick.

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

export type LevelProps = {
  onCorrect: (text: string) => void; // right click, go to the next level
  onHit: (text: string) => void; // right click, but stay on this level (boss)
  onWrong: (text: string) => void;
  cursor: RefObject<{ x: number; y: number }>;
};

type Level = {
  key: string;
  title: string; // read out by the narrator
  hint: string; // shown on the phones
  Component: (props: LevelProps) => ReactNode;
};

// ---------- Small helpers ----------

function Modal({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div
        className={`animate-pop-in rounded-2xl bg-white p-8 text-neutral-900 shadow-[0_20px_80px_rgba(0,0,0,0.45)] ${className}`}
        style={style}
      >
        {children}
      </div>
    </div>
  );
}

// Moves an element away when the cursor comes close. Gives up after maxEscapes.
// It only jumps sideways or down, so it never lands on the trap buttons above it.
function useRunaway(maxEscapes: number, range = 260) {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [escapes, setEscapes] = useState(0);
  return { ref, offset, escapes, setOffset, setEscapes, maxEscapes, range };
}

function useRunawayLoop(
  runaway: ReturnType<typeof useRunaway>,
  cursor: RefObject<{ x: number; y: number }>,
) {
  const { ref, escapes, setOffset, setEscapes, maxEscapes, range } = runaway;
  // These live in refs, so they survive when the effect restarts after a jump.
  const lastJump = useRef(0);
  const side = useRef(1);
  useEffect(() => {
    if (escapes >= maxEscapes) return;
    let frameId = 0;
    function check(now: number) {
      const el = ref.current;
      const c = cursor.current;
      if (el && c && now - lastJump.current > 600) {
        const box = el.getBoundingClientRect();
        const dx = c.x - (box.left + box.width / 2);
        const dy = c.y - (box.top + box.height / 2);
        if (Math.hypot(dx, dy) < 110) {
          lastJump.current = now;
          side.current = -side.current; // left, then right, then left
          setOffset({
            x: side.current * (range * 0.5 + Math.random() * range * 0.5),
            y: Math.random() * range * 0.3, // only down
          });
          setEscapes((n) => n + 1);
        }
      }
      frameId = requestAnimationFrame(check);
    }
    frameId = requestAnimationFrame(check);
    return () => cancelAnimationFrame(frameId);
  }, [ref, escapes, maxEscapes, range, cursor, setOffset, setEscapes, lastJump, side]);
}

// ---------- 1. Cookie wall ----------

function CookieWall({ onCorrect, onWrong }: LevelProps) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center pb-16">
      <div className="animate-pop-in w-[900px] rounded-2xl bg-white p-8 shadow-[0_20px_80px_rgba(0,0,0,0.45)]">
        <p className="text-4xl">🍪</p>
        <h3 className="mt-2 text-3xl font-black">We value your privacy</h3>
        <p className="mt-2 text-neutral-600">
          We and our 847 partners use cookies to know your shoe size, your mood and
          what you had for breakfast. By breathing, you agree.
        </p>
        <button
          className="mt-6 w-full rounded-xl bg-emerald-500 py-6 text-3xl font-black text-white"
          onClick={() => onWrong("847 partners now know your shoe size")}
        >
          ACCEPT ALL 🍪
        </button>
        <div className="mt-3 text-right">
          <button
            className="rounded px-2 py-1 text-base text-neutral-500 underline"
            data-target
          onClick={() => onCorrect("Rejected! The cookies are crying")}
          >
            reject all
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- 2. Newsletter ----------

function Newsletter({ onCorrect, onWrong }: LevelProps) {
  return (
    <Modal className="w-[620px] text-center">
      <p className="text-5xl">📬</p>
      <h3 className="mt-3 text-3xl font-black">Wait! Before you go...</h3>
      <p className="mt-2 text-neutral-600">
        Get 14 emails a day about things you did not ask for.
      </p>
      <button
        className="mt-6 w-full rounded-xl bg-fuchsia-600 py-5 text-2xl font-black text-white"
        onClick={() => onWrong("Subscribed. Your inbox is gone")}
      >
        YES, SPAM ME
      </button>
      <button
        className="mt-4 text-sm text-neutral-400"
        data-target
          onClick={() => onCorrect("No newsletter. Freedom")}
      >
        No thanks, I prefer being uninformed and alone
      </button>
    </Modal>
  );
}

// ---------- 3. Location (buttons swap places) ----------

function Location({ onCorrect, onWrong }: LevelProps) {
  const [swapped, setSwapped] = useState(false);
  const [warn, setWarn] = useState(false); // buttons shake just before a swap
  useEffect(() => {
    // Swap every 3 s. The buttons shake for the last 0.5 s before it.
    let warnTimer: ReturnType<typeof setTimeout>;
    function planWarning() {
      warnTimer = setTimeout(() => setWarn(true), 2500);
    }
    planWarning();
    const swapTimer = setInterval(() => {
      setSwapped((s) => !s);
      setWarn(false);
      planWarning();
    }, 3000);
    return () => {
      clearTimeout(warnTimer);
      clearInterval(swapTimer);
    };
  }, []);

  const allow = (
    <button
      key="allow"
      className="flex-1 rounded-xl bg-blue-600 py-5 text-2xl font-bold text-white"
      onClick={() => onWrong("We now know you are in row 4")}
    >
      Allow
    </button>
  );
  const block = (
    <button
      key="block"
      className="flex-1 rounded-xl bg-neutral-200 py-5 text-2xl font-bold"
      data-target
          onClick={() => onCorrect("Location blocked. You are a ghost")}
    >
      Block
    </button>
  );

  return (
    <Modal className="w-[560px]">
      <p className="text-5xl">📍</p>
      <h3 className="mt-3 text-2xl font-black">
        dailyscroll.com wants to know your location
      </h3>
      <p className="mt-1 text-neutral-500">To show you news about your exact chair.</p>
      <div className={`mt-6 flex gap-4 ${warn ? "animate-shake" : ""}`}>
        {swapped ? [block, allow] : [allow, block]}
      </div>
    </Modal>
  );
}

// ---------- 4. Ad blocker (wait for the X) ----------

function AdBlocker({ onCorrect, onWrong }: LevelProps) {
  const [secondsLeft, setSecondsLeft] = useState(4);
  const [corner] = useState(() => Math.floor(Math.random() * 4));
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const cornerClass = ["top-2 left-2", "top-2 right-2", "bottom-2 left-2", "bottom-2 right-2"][corner];

  return (
    <Modal className="relative w-[640px] bg-amber-100 text-center">
      {secondsLeft <= 0 && (
        <button
          className={`absolute ${cornerClass} h-10 w-10 rounded-full bg-neutral-800 text-base text-white`}
          data-target
          onClick={() => onCorrect("Escaped the ad blocker guilt trip")}
        >
          ✕
        </button>
      )}
      <p className="text-5xl">😢</p>
      <h3 className="mt-3 text-3xl font-black">You are using an ad blocker</h3>
      <p className="mt-2 text-neutral-600">
        Our journalists need ads to buy food. Please think of the journalists.
      </p>
      <button
        className="mt-6 w-full rounded-xl bg-red-600 py-5 text-2xl font-black text-white"
        onClick={() => onWrong("Ad blocker off. 40 ads loaded")}
      >
        Disable my ad blocker
      </button>
      <p className="mt-3 text-sm text-neutral-500">
        {secondsLeft > 0 ? `You can close this in ${secondsLeft}...` : "Fine. Find the X."}
      </p>
    </Modal>
  );
}

// ---------- 5. Chatbot (follows the cursor) ----------

function Chatbot({ onCorrect, onWrong, cursor }: LevelProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const bodyClicked = useRef(false);
  useEffect(() => {
    const pos = { x: window.innerWidth - 460, y: window.innerHeight - 420 };
    let last = performance.now();
    let frameId = 0;
    function follow(now: number) {
      const seconds = (now - last) / 1000;
      last = now;
      const c = cursor.current;
      const box = boxRef.current;
      if (c && box) {
        // Keep the "–" button a short move away from the cursor (up and to the right).
        const targetX = c.x - 260;
        const targetY = c.y - 120;
        const speed = Math.min(1, 0.9 * seconds);
        pos.x += (targetX - pos.x) * speed;
        pos.y += (targetY - pos.y) * speed;
        // The whole box stays on screen and below the HUD and the vote meter.
        pos.x = Math.min(Math.max(pos.x, 8), window.innerWidth - box.offsetWidth - 8);
        pos.y = Math.min(Math.max(pos.y, 190), Math.max(190, window.innerHeight - box.offsetHeight - 8));
        box.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      }
      frameId = requestAnimationFrame(follow);
    }
    frameId = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frameId);
  }, [cursor]);

  return (
    <div ref={boxRef} className="absolute left-0 top-0 w-[400px]">
      <div className="animate-pop-in overflow-hidden rounded-2xl bg-white shadow-[0_20px_80px_rgba(0,0,0,0.45)]">
        <div className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
          <span className="font-bold">Scrolly 🤖 (online, always)</span>
          <button
            className="h-10 w-10 rounded bg-white/25 text-2xl font-black leading-none"
            data-target
            onClick={() => onCorrect("Scrolly minimized. For now")}
          >
            –
          </button>
        </div>
        <div
          className="space-y-3 p-4"
          onClick={() => {
            // Only the first click on the chat body is a wrong click.
            if (bodyClicked.current) return;
            bodyClicked.current = true;
            onWrong("Scrolly: 'Great question! Let me transfer you'");
          }}
        >
          <p className="w-fit rounded-xl bg-neutral-100 px-3 py-2">Hi! 👋 I am Scrolly!</p>
          <p className="w-fit rounded-xl bg-neutral-100 px-3 py-2">Can I help you?</p>
          <p className="w-fit rounded-xl bg-neutral-100 px-3 py-2">Can I help you now?</p>
          <p className="w-fit rounded-xl bg-neutral-100 px-3 py-2">What about now?</p>
          <p className="text-xs text-neutral-400">Scrolly is typing...</p>
        </div>
      </div>
    </div>
  );
}

// ---------- 6. Captcha (the checkbox runs away) ----------

function Captcha({ onCorrect, onWrong, cursor }: LevelProps) {
  const runaway = useRunaway(2, 220);
  useRunawayLoop(runaway, cursor);
  const tired = runaway.escapes >= runaway.maxEscapes;
  const tiles = ["😐", "🫠", "😶", "🙃", "😬", "🥲", "😑", "😮‍💨", "🫥"];

  return (
    <Modal className="w-[560px]">
      <h3 className="text-2xl font-black">Select all squares with regret</h3>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {tiles.map((tile, i) => (
          <button
            key={i}
            className="flex h-20 items-center justify-center rounded bg-neutral-100 text-4xl"
            onClick={() => onWrong("Wrong square. All squares have regret")}
          >
            {tile}
          </button>
        ))}
      </div>
      <div className="mt-6 flex h-16 items-center justify-center">
        <button
          ref={runaway.ref}
          className="flex items-center gap-3 rounded-lg border-2 border-neutral-300 bg-neutral-50 px-4 py-3 text-lg font-semibold transition-transform duration-200"
          style={{ transform: `translate(${runaway.offset.x}px, ${runaway.offset.y}px)` }}
          data-target
          onClick={() => onCorrect("You are officially not a robot")}
        >
          <span className="h-6 w-6 rounded border-2 border-neutral-500 bg-white" />
          {tired ? "fine. i am tired." : "I am not a robot"}
        </button>
      </div>
    </Modal>
  );
}

// ---------- 7. Fake update ----------

function FakeUpdate({ onCorrect, onWrong }: LevelProps) {
  return (
    <Modal className="w-[640px] bg-neutral-900 text-white">
      <p className="text-5xl">⚠️</p>
      <h3 className="mt-3 text-3xl font-black">Your browser is 3 seconds old</h3>
      <p className="mt-2 text-neutral-300">
        Please install <b>TotallyNotAVirus.exe</b> (2 TB) to keep reading.
      </p>
      <div className="mt-4 h-3 w-full rounded bg-neutral-700">
        <div className="h-3 w-[1%] rounded bg-green-500" />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-3">
        {["Install now", "Install tonight", "Install in 5 min"].map((label) => (
          <button
            key={label}
            className="rounded-xl bg-blue-600 py-4 text-lg font-bold"
            onClick={() => onWrong("Installing... 1 of 9,000 files")}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4 text-center">
        <button
          className="rounded px-2 py-1 text-base text-neutral-400 underline"
          data-target
          onClick={() => onCorrect("Remind me never. Legend")}
        >
          remind me never
        </button>
      </div>
    </Modal>
  );
}

// ---------- 8. Paywall ----------

function Paywall({ onCorrect, onWrong }: LevelProps) {
  const plans = [
    { name: "Basic", price: "€0.99/mo*", color: "bg-sky-500" },
    { name: "Premium", price: "€4.99/mo", color: "bg-violet-600" },
    { name: "Forever", price: "€899 once", color: "bg-amber-500" },
  ];
  return (
    <Modal className="w-[820px] text-center">
      <h3 className="text-3xl font-black">You have read 0 of your 0 free articles</h3>
      <p className="mt-1 text-neutral-500">Choose a plan to keep almost reading.</p>
      <div className="mt-6 grid grid-cols-3 gap-4">
        {plans.map((plan) => (
          <button
            key={plan.name}
            className={`${plan.color} rounded-xl px-4 py-8 text-white`}
            onClick={() => onWrong(`Subscribed to ${plan.name}. Card charged`)}
          >
            <p className="text-lg font-bold">{plan.name}</p>
            <p className="text-3xl font-black">{plan.price}</p>
          </button>
        ))}
      </div>
      <p className="mt-6 text-base text-neutral-600">
        *Then €89/week. Cancel by fax. By scrolling you agree to everything. You may also{" "}
        <button
          className="rounded bg-neutral-100 px-2 py-1 text-base font-bold text-neutral-600 underline"
          data-target
          onClick={() => onCorrect("Maybe later = never. Nice")}
        >
          maybe later
        </button>
        .
      </p>
    </Modal>
  );
}

// ---------- 9. Rate us ----------

function RateUs({ onCorrect, onWrong }: LevelProps) {
  return (
    <Modal className="w-[600px] text-center">
      <p className="text-5xl">🥺</p>
      <h3 className="mt-3 text-3xl font-black">Enjoying The Daily Scroll?</h3>
      <p className="mt-1 text-neutral-500">Rate us. (Only one answer is correct.)</p>
      <div className="mt-6 flex justify-center gap-3">
        {[1, 2, 3, 4, 5].map((stars) => (
          <button
            key={stars}
            className="text-6xl transition-transform"
            data-target={stars === 5 ? true : undefined}
            onClick={() =>
              stars === 5
                ? onCorrect("5 stars. We knew you loved us")
                : onWrong(`${stars} star${stars > 1 ? "s" : ""}? Here is a survey`)
            }
          >
            ⭐
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-neutral-400">1 star ... 5 stars</p>
    </Modal>
  );
}

// ---------- 10. Continue reading ----------

function ContinueReading({ onCorrect, onWrong }: LevelProps) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center">
      <div className="animate-pop-in w-[900px] rounded-t-2xl bg-white p-8 text-center shadow-[0_-20px_80px_rgba(0,0,0,0.35)]">
        <p className="font-serif text-2xl">
          &quot;In a shocking turn of events, a room full of people...&quot;
        </p>
        <div className="mt-6 flex justify-center gap-4">
          <button
            className="rounded-xl bg-neutral-200 px-6 py-4 text-lg font-bold"
            onClick={() => onWrong("Shared on 6 social networks you do not use")}
          >
            Share before reading
          </button>
          <button
            className="rounded-xl bg-neutral-900 px-10 py-4 text-lg font-black text-white"
            data-target
          onClick={() => onCorrect("Opening article...")}
          >
            Continue reading ▼
          </button>
          <button
            className="rounded-xl bg-neutral-200 px-6 py-4 text-lg font-bold"
            onClick={() => onWrong("Listening mode: a robot reads it at 0.5x")}
          >
            Listen instead
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- 11. Cookie wall returns ----------

function CookieWallReturns({ onCorrect, onWrong, cursor }: LevelProps) {
  const runaway = useRunaway(1, 300);
  useRunawayLoop(runaway, cursor);
  return (
    <Modal className="w-[760px] border-8 border-red-600 text-center">
      <p className="text-6xl">🍪🍪🍪</p>
      <h3 className="mt-3 text-4xl font-black">Our cookie policy changed</h3>
      <p className="mt-2 text-neutral-600">
        Since you last answered 3 minutes ago. Please answer again. Forever.
      </p>
      <button
        className="mt-6 w-full rounded-xl bg-emerald-500 py-6 text-3xl font-black text-white"
        onClick={() => onWrong("Accepted. Cookies are now in charge")}
      >
        ACCEPT ALL (AGAIN) 🍪
      </button>
      <div className="mt-4 flex justify-center">
        <button
          ref={runaway.ref}
          className="rounded bg-neutral-100 px-4 py-3 text-lg font-bold text-neutral-600 transition-transform duration-200"
          style={{ transform: `translate(${runaway.offset.x}px, ${runaway.offset.y}px)` }}
          data-target
          onClick={() => onCorrect("REJECTED. Humanity wins")}
        >
          reject all
        </button>
      </div>
    </Modal>
  );
}

// ---------- 12. Final boss ----------

const BOSS_HP = 3;
// Boss lines, one per hit. Shuffled once per fight so none repeats.
const BOSS_LINES = [
  "Ouch! That was a premium click",
  "Hey! My cookies are crumbling",
  "Rude. I had a whole speech",
  "My terms did not cover this",
  "Stop it. I am only a banner",
  "That click was not in my consent form",
];
// Fake site pop-ups. Shuffled once per fight, so no text shows twice.
const MINION_TEXTS = [
  "Allow notifications?",
  "Rate your boss fight",
  "Your session is about to expire",
  "We updated our privacy policy",
  "Subscribe to Boss Weekly?",
  "Download the boss app",
  "Enable location for better bossing",
  "You have 1 new terms and conditions",
  "Cookies miss you",
  "Join 3 million bosses today",
];

// Fresh shuffled copy of a list.
function shuffled<T>(list: T[]): T[] {
  return [...list].sort(() => Math.random() - 0.5);
}

function FinalBoss({ onCorrect, onHit, onWrong }: LevelProps) {
  const [hp, setHp] = useState(BOSS_HP);
  // The weak spot (reject button) drifts inside its own strip, below the trap buttons.
  const stripRef = useRef<HTMLDivElement>(null);
  const spotRef = useRef<HTMLButtonElement>(null);
  const hpRef = useRef(BOSS_HP);
  const [minion, setMinion] = useState<{ id: number; x: number; y: number; text: string } | null>(null);
  const [hurt, setHurt] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [boast, setBoast] = useState(""); // the boss line after a hit
  const lines = useRef(shuffled(BOSS_LINES));
  const hits = useRef(0);

  // One minion at a time, every 6 s. Each text is used once, then no more minions.
  // Minions pop up on the left or right side, mid screen: not on the face or the weak spot.
  useEffect(() => {
    const texts = shuffled(MINION_TEXTS);
    let id = 0;
    const timer = setInterval(() => {
      const text = texts.pop();
      if (!text) return;
      id += 1;
      const mine = { id, x: Math.random() < 0.5 ? 3 + Math.random() * 12 : 64 + Math.random() * 12, y: 38 + Math.random() * 10, text };
      setMinion(mine);
      setTimeout(() => setMinion((old) => (old?.id === mine.id ? null : old)), 5000);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  // Drift loop: move at a speed set by HP, bounce off the strip edges.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let x = 100;
    let y = 10;
    let angle = 0.5; // direction in radians
    const tick = (now: number) => {
      const strip = stripRef.current;
      const btn = spotRef.current;
      if (strip && btn) {
        const dt = Math.min(0.05, (now - last) / 1000);
        const speed = 40 * (5 - hpRef.current) + 40; // 3 HP: 120, 2 HP: 160, 1 HP: 200 px/s
        let vx = Math.cos(angle) * speed;
        let vy = Math.sin(angle) * speed;
        const maxX = Math.max(0, strip.clientWidth - btn.offsetWidth);
        const maxY = Math.max(0, strip.clientHeight - btn.offsetHeight);
        x += vx * dt;
        y += vy * dt;
        if (x < 0 || x > maxX) { x = Math.min(maxX, Math.max(0, x)); vx = -vx; }
        if (y < 0 || y > maxY) { y = Math.min(maxY, Math.max(0, y)); vy = -vy; }
        angle = Math.atan2(vy, vx);
        btn.style.transform = `translate(${x}px, ${y}px)`;
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  function hit() {
    hits.current += 1;
    const hpLeft = hp - 1;
    if (hpLeft <= 0) {
      onCorrect("LORD COOKIE IS DEFEATED");
      return;
    }
    hpRef.current = hpLeft; // the drift gets faster
    const line = lines.current[hits.current - 1];
    setHp(hpLeft);
    setHurt((h) => h + 1);
    setBoast(line);
    setShaking(true);
    setTimeout(() => setShaking(false), 450);
    onHit(`${line}. Lord Cookie has ${hpLeft} HP left`);
  }

  // The weak spot stays big (150 px).
  const spotWidth = 150;

  return (
    <div className="absolute inset-0">
      {/* Boss background: light over the face (upper middle), dark at the bottom for text */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/boss/lord_cookie_2400.jpg" alt="" className="fixed inset-0 z-0 h-full w-full object-cover object-[50%_8%]" />
      <div className="fixed inset-0 z-0 bg-gradient-to-b from-black/20 via-transparent via-45% to-black/75" />
      {/* Text group sits low, over the robe. No box, so the face stays clear. */}
      <div
        key={hurt}
        className={`animate-pop-in absolute inset-x-0 bottom-3 z-10 mx-auto w-[1000px] max-w-full text-center text-amber-100 [text-shadow:0_2px_6px_rgba(0,0,0,0.9)] ${shaking ? "animate-shake" : ""}`}
      >
        <h3 className="text-2xl font-black">LORD COOKIE, KEEPER OF CONSENT</h3>

        {/* Health bar */}
        <div className="mx-auto mt-1 h-5 w-[500px] max-w-full overflow-hidden rounded-full border-2 border-amber-950 bg-black/50">
          <div
            className="h-full bg-red-600 transition-[width] duration-300"
            style={{ width: `${(hp / BOSS_HP) * 100}%` }}
          />
        </div>
        <p className="text-sm font-bold">HP {hp} / {BOSS_HP}</p>

        <p className="mt-1 font-serif text-lg italic">{boast ? `"${boast}"` : "\"ACCEPT ME. ACCEPT ALL OF ME.\""}</p>

        {/* Big trap buttons */}
        <div className="mt-2 flex justify-center gap-4">
          {["ACCEPT ALL", "ACCEPT MOST", "ACCEPT ANYWAY"].map((label) => (
            <button
              key={label}
              className="rounded-xl bg-emerald-600 px-6 py-2 text-xl font-black text-white [text-shadow:none]"
              onClick={() => onWrong("Lord Cookie grows stronger")}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Weak spot strip: the spot drifts around inside it all the time */}
        <div ref={stripRef} className="relative mt-2 h-24">
          <button
            ref={spotRef}
            data-target
            className="absolute left-0 top-0 z-10 rounded-lg border-2 border-red-700 bg-white py-2 text-lg font-black text-red-700 shadow"
            style={{ width: spotWidth }}
            onClick={hit}
          >
            reject 🗡️
          </button>
        </div>
      </div>

      {/* Minion pop-up: X closes it, Allow is a trap */}
      {minion && (
        <div
          key={minion.id}
          className="animate-pop-in absolute z-10 w-64 rounded-xl border-4 border-neutral-900 bg-white p-3 text-left shadow-xl"
          style={{ left: `${minion.x}%`, top: `${minion.y}%` }}
        >
          <button
            aria-label="Close"
            className="absolute right-1 top-1 h-7 w-7 rounded bg-neutral-200 text-sm font-black"
            onClick={() => setMinion(null)}
          >
            X
          </button>
          <p className="pr-7 font-black">{minion.text}</p>
          <button
            className="mt-2 w-full rounded bg-emerald-600 py-1 text-sm font-bold text-white"
            onClick={() => onWrong("You said yes to a pop-up")}
          >
            Allow
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- The order ----------

// The levels in the game, in order. 9 levels fit a 2.5 minute game.
export const LEVELS: Level[] = [
  { key: "cookies", title: "The cookie wall", hint: "Something blocks the article. Look at the big screen!", Component: CookieWall },
  { key: "location", title: "Location request", hint: "Say no. Careful, the buttons swap!", Component: Location },
  { key: "adblock", title: "The ad blocker guilt trip", hint: "Wait for the X. Then close it.", Component: AdBlocker },
  { key: "chatbot", title: "Scrolly the chatbot", hint: "Make the helper go away ( – ). It follows you!", Component: Chatbot },
  { key: "captcha", title: "The captcha", hint: "Prove you are human. The checkbox runs away.", Component: Captcha },
  { key: "paywall", title: "The paywall", hint: "Read the small print.", Component: Paywall },
  { key: "rate", title: "Rate us", hint: "Only one answer is right.", Component: RateUs },
  { key: "cookies-again", title: "The cookies are back", hint: "IT IS BACK. Same trick again!", Component: CookieWallReturns },
  { key: "boss", title: "Final boss. Lord Cookie", hint: "BOSS! Hit its weak spot 3 times!", Component: FinalBoss },
];

// Extra levels, not used now. Move one into LEVELS to add it back (adds about 15 s).
export const EXTRA_LEVELS: Level[] = [
  { key: "newsletter", title: "The newsletter", hint: "Say no. Politely.", Component: Newsletter },
  { key: "update", title: "A suspicious update", hint: "Do NOT install. Find 'remind me never'.", Component: FakeUpdate },
  { key: "continue", title: "Continue reading", hint: "Click CONTINUE READING.", Component: ContinueReading },
];
