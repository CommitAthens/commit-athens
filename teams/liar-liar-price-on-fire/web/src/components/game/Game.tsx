import { BarChart3, ChevronDown, Handshake, LogOut, Mic, RefreshCw, Send, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { acceptDeal, ApiError, newId, sendTurn, startRound, transcribeClip, walkAway, type Transcript } from "@/game/api";
import { findItem } from "@/game/catalog";
import { saveRound, type Prefs } from "@/game/history";
import { pct1, price } from "@/game/money";
import type { Currency, DeliveryCues, RoundPublic, TurnPublic } from "@/game/types";
import { voicePlayer } from "@/game/tts";
import { analyseDelivery, BrowserStt, cleanTranscript, cueParts, Mic as MicRecorder } from "@/game/voice";
import type { StallScene } from "@/game/scene/StallScene";
import { FacecamTile, Readout, useFacecam } from "./FacecamPanel";
import { Logo } from "./Logo";
import { PriceChart } from "./PriceChart";
import { Receipt } from "./Receipt";
import { Settings } from "./Settings";
import { TalkButton, type Phase } from "./TalkButton";
import { bestAsk, cx, isSpokenTurn, symbolFor } from "./util";

interface Props {
  itemId: string;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  onExit: () => void;
  onPlayAgain: () => void;
}

type Failure =
  | { kind: "start" }
  | { kind: "turn"; text: string; cues: DeliveryCues; turnId: string }
  | { kind: "action"; action: "accept" | "walk"; id: string };

const isOver = (r: RoundPublic | null) => r?.status === "deal" || r?.status === "no_deal";

export function Game({ itemId, prefs, setPrefs, onExit, onPlayAgain }: Props) {
  const found = findItem(itemId)!;
  const { market, item } = found;
  const cur = market.currency;

  const [round, setRound] = useState<RoundPublic | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [lastCues, setLastCues] = useState<DeliveryCues | null>(null);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [micBlocked, setMicBlocked] = useState(false);
  const [micNotice, setMicNotice] = useState(false);
  const [demo, setDemo] = useState<string | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [wide, setWide] = useState(true);
  const [touch, setTouch] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StallScene | null>(null);
  const micRef = useRef<MicRecorder | null>(null);
  const sttRef = useRef<BrowserStt | null>(null);
  const sttMode = useRef(false);
  const holding = useRef(false);
  const speakToken = useRef(0);
  const roundRef = useRef<RoundPublic | null>(null);
  const phaseRef = useRef<Phase>("loading");
  const roundId = useMemo(() => newId(), []);
  const opened = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const fc = useFacecam();

  phaseRef.current = phase;
  roundRef.current = round;
  if (!micRef.current) micRef.current = new MicRecorder();
  const mic = micRef.current;

  // Layout and input kind.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const coarse = window.matchMedia("(pointer: coarse)");
    const apply = () => {
      setWide(mq.matches);
      setTouch(coarse.matches);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // The 3D stall.
  useEffect(() => {
    let disposed = false;
    let scene: StallScene | null = null;
    (async () => {
      try {
        const { StallScene } = await import("@/game/scene/StallScene");
        if (disposed || !canvasRef.current) return;
        scene = new StallScene(canvasRef.current, { market, item, calm: prefs.calm, onProgress: (p) => setProgress(p) });
        scene.anchor = anchorRef.current;
        scene.setMouthSource(() => voicePlayer().mouth());
        sceneRef.current = scene;
        await scene.load();
      } catch (e) {
        console.error("scene_failed", e);
        if (!disposed) setSceneFailed(true);
      }
      if (!disposed) setSceneReady(true);
    })();
    return () => {
      disposed = true;
      scene?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId]);

  useEffect(() => sceneRef.current?.setCalm(prefs.calm), [prefs.calm, sceneReady]);
  useEffect(() => {
    voicePlayer().setVolume(prefs.volume);
    voicePlayer().setMuted(prefs.muted);
  }, [prefs.volume, prefs.muted]);

  // Clean up audio when leaving the round.
  useEffect(
    () => () => {
      speakToken.current++;
      voicePlayer().stop();
      micRef.current?.release();
      sttRef.current?.abort();
    },
    [],
  );

  const scene = () => sceneRef.current;

  const finishRound = useCallback((r: RoundPublic) => {
    setPhase("over");
    saveRound(r);
    window.setTimeout(() => setShowReceipt(true), 700);
  }, []);

  /** Plays one vendor line with his body language; the round moves on when he stops talking. */
  const speak = useCallback(
    (turn: TurnPublic, r: RoundPublic) => {
      const token = ++speakToken.current;
      setSubtitle(turn.vendorLine);
      setPhase(isOver(r) ? "over" : "speaking");
      scene()?.react(turn.action);
      if (turn.brain === "rules" && turn.index > 0 && isSpokenTurn(turn)) setDemo("The AI vendor is unreachable, so a rules-based vendor is answering.");
      const done = () => {
        if (token !== speakToken.current) return;
        scene()?.setState("idle");
        if (isOver(r)) finishRound(r);
        else setPhase((p) => (p === "speaking" ? "ready" : p));
      };
      void voicePlayer().say(r.roundId, turn.index, turn.vendorLine, {
        onStart: () => {
          if (token === speakToken.current) scene()?.setState("speaking");
        },
        onEnd: done,
        onFallback: () => setDemo("The vendor's voice service is unreachable, so your browser's own voice is speaking."),
      });
    },
    [finishRound],
  );

  // Open the round on the server while the stall loads.
  const begin = useCallback(async () => {
    setFailure(null);
    try {
      const r = await startRound(roundId, item.id);
      setRound(r);
    } catch (e) {
      console.error("start_failed", e);
      setFailure({ kind: "start" });
    }
  }, [roundId, item.id]);

  useEffect(() => {
    void begin();
  }, [begin]);

  useEffect(() => {
    if (!round || !sceneReady || opened.current) return;
    opened.current = true;
    speak(round.turns[0]!, round);
  }, [round, sceneReady, speak]);

  const submit = useCallback(
    async (text: string, cues: DeliveryCues, turnId = newId()) => {
      const r0 = roundRef.current;
      if (!r0) return;
      setFailure(null);
      setPending(text);
      setLastCues(cues);
      setPhase("thinking");
      scene()?.setState("thinking");
      try {
        const r = await sendTurn(r0.roundId, turnId, text, cues);
        setRound(r);
        setPending(null);
        speak(r.turns[r.turns.length - 1]!, r);
      } catch (e) {
        scene()?.setState("idle");
        if (e instanceof ApiError && e.status < 500) {
          setPending(null);
          setPhase("ready");
          toast.error(e.message === "round_over" ? "This round is already over." : "The stall could not take that turn.");
          return;
        }
        setFailure({ kind: "turn", text, cues, turnId });
        setPhase("ready");
      }
    },
    [speak],
  );

  const act = useCallback(
    async (action: "accept" | "walk", id = newId()) => {
      const r0 = roundRef.current;
      if (!r0) return;
      speakToken.current++;
      voicePlayer().stop();
      setFailure(null);
      setPhase("thinking");
      scene()?.setState("thinking");
      try {
        const r = action === "accept" ? await acceptDeal(r0.roundId, id) : await walkAway(r0.roundId, id);
        setRound(r);
        speak(r.turns[r.turns.length - 1]!, r);
      } catch (e) {
        scene()?.setState("idle");
        setPhase("ready");
        if (e instanceof ApiError && e.status < 500) toast.error("That move is not available right now.");
        else setFailure({ kind: "action", action, id });
      }
    },
    [speak],
  );

  const canTalk = (p: Phase) => (p === "ready" || p === "speaking") && !!roundRef.current && !isOver(roundRef.current);

  const press = useCallback(async () => {
    if (!canTalk(phaseRef.current) || holding.current) return;
    if (!prefs.micNotice) {
      setMicNotice(true);
      return;
    }
    if (micBlocked) {
      inputRef.current?.focus();
      return;
    }
    holding.current = true;
    voicePlayer().unlock();
    speakToken.current++;
    voicePlayer().stop();
    scene()?.setState("idle");
    const ok = await mic.ensure();
    if (!ok) {
      holding.current = false;
      setMicBlocked(true);
      setPhase("ready");
      toast(mic.state === "denied" ? "Microphone blocked. Type your offer instead." : "No microphone found. Type your offer instead.");
      window.setTimeout(() => inputRef.current?.focus(), 50);
      return;
    }
    if (!holding.current) return; // released while the permission prompt was open
    const started = mic.start(() => void releaseRef.current());
    if (!started) {
      holding.current = false;
      toast.error("The microphone could not start. Try again or type.");
      return;
    }
    if (sttMode.current) {
      sttRef.current ??= new BrowserStt();
      sttRef.current.start();
    }
    setPhase("recording");
    scene()?.setState("listening");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.micNotice, micBlocked, mic]);

  const release = useCallback(async () => {
    if (!holding.current) return;
    holding.current = false;
    if (!mic.recording) return;
    setPhase("transcribing");
    scene()?.setState("thinking");
    const cap = await mic.stop();
    if (!cap) {
      sttRef.current?.abort();
      setPhase("ready");
      scene()?.setState("idle");
      toast("Too short. Hold the button while you speak.");
      return;
    }
    let tr: Transcript | null = null;
    let raw = "";
    if (sttMode.current && sttRef.current) {
      raw = await sttRef.current.stop();
    } else {
      try {
        tr = await transcribeClip(roundRef.current!.roundId, newId(), cap.clip);
        raw = tr.text;
      } catch (e) {
        console.error("transcribe_failed", e);
        if (BrowserStt.supported()) {
          sttMode.current = true;
          setDemo("Transcription is unreachable, so your browser's own speech recognition is listening.");
          toast("Transcription is down. Switched to your browser's speech recognition: say it once more.");
        } else {
          setMicBlocked(true);
          toast("Transcription is down. Type your offer instead.");
        }
        setPhase("ready");
        scene()?.setState("idle");
        return;
      }
    }
    const text = cleanTranscript(raw);
    if (!text) {
      setPhase("ready");
      scene()?.setState("idle");
      toast("Didn't catch that. Say it again, or type it.");
      return;
    }
    const cues = analyseDelivery(cap, tr, raw, fc.label);
    await submit(text, cues);
  }, [mic, submit, fc.label]);

  const releaseRef = useRef(release);
  releaseRef.current = release;
  const pressRef = useRef(press);
  pressRef.current = press;

  const cancel = useCallback(() => {
    if (!holding.current && !mic.recording) return;
    holding.current = false;
    mic.cancel();
    sttRef.current?.abort();
    setPhase((p) => (p === "recording" ? "ready" : p));
    scene()?.setState("idle");
  }, [mic]);

  // SPACE is push-to-talk everywhere except text fields.
  useEffect(() => {
    const isField = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isField(e.target) || showReceipt || micNotice) return;
      e.preventDefault();
      if (e.repeat) return;
      void pressRef.current();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isField(e.target)) return;
      e.preventDefault();
      void releaseRef.current();
    };
    const blur = () => {
      if (holding.current || mic.recording) {
        cancel();
        toast("Recording cancelled: the window lost focus.");
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [cancel, mic, showReceipt, micNotice]);

  const sendTyped = (e: FormEvent) => {
    e.preventDefault();
    const text = typed.trim();
    if (!text || !canTalk(phaseRef.current)) return;
    speakToken.current++;
    voicePlayer().stop();
    setTyped("");
    void submit(text, { source: "text", expression: fc.label });
  };

  const retry = () => {
    const f = failure;
    if (!f) return;
    if (f.kind === "start") void begin();
    else if (f.kind === "turn") void submit(f.text, f.cues, f.turnId);
    else void act(f.action, f.id);
  };

  const replay = () => {
    const r = roundRef.current;
    if (!r || !(phase === "ready" || phase === "speaking" || phase === "over")) return;
    const t = r.turns[r.turns.length - 1]!;
    const token = ++speakToken.current;
    setSubtitle(t.vendorLine);
    void voicePlayer().say(r.roundId, t.index, t.vendorLine, {
      onStart: () => token === speakToken.current && scene()?.setState("speaking"),
      onEnd: () => token === speakToken.current && scene()?.setState("idle"),
    });
  };

  // Derived figures.
  const ask = round?.askUnit ?? item.openingAsk;
  const open = round?.openingAsk ?? item.openingAsk;
  const qty = round?.qty ?? 1;
  const change = ask - open;
  const best = round ? bestAsk(round) : open;
  const turns = round?.turns ?? [];
  const lastTurn = turns[turns.length - 1];
  const active = !!round && !isOver(round);
  const busy = phase === "loading" || phase === "recording" || phase === "transcribing" || phase === "thinking";
  const sym = symbolFor(market.id, item.name);
  const playerSpoke = turns.some(isSpokenTurn) || pending;
  const actionsDisabled = !active || busy;

  const priceBlock = (big: boolean) => (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="tnum text-[13px] text-mute">{sym}</span>
        <Patience n={round?.patience ?? 5} />
      </div>
      <div className="label-mono mt-2">{round?.status === "last_offer" ? "LAST OFFER" : "CURRENT ASK"}{qty > 1 ? ` · PER UNIT × ${qty}` : ""}</div>
      <div className={cx("tnum font-semibold leading-none tracking-tight", big ? "mt-1 text-[56px]" : "mt-0.5 text-[34px]")} aria-live="polite">
        {price(ask, cur)}
      </div>
      <div className={cx("tnum mt-1.5", big ? "text-[16px]" : "text-[13px]", change < 0 ? "text-down" : change > 0 ? "text-up" : "text-mute")}>
        {change < 0 ? "▼" : change > 0 ? "▲" : "–"} {price(Math.abs(change), cur)} · {pct1((Math.abs(change) / open) * 100)} {change <= 0 ? "off start" : "above start"}
      </div>
    </div>
  );

  const figures = (
    <div className="grid grid-cols-3 border-y border-line py-3">
      <Fig label="START" value={price(open, cur)} />
      <Fig label="BEST" value={price(best, cur)} className="border-x border-line px-3" />
      <Fig label="SAVED" value={price(Math.max(0, open - ask) * qty, cur)} className="pl-3" tone={open > ask ? "down" : undefined} />
    </div>
  );

  const transcript = (
    <Transcript turns={turns} pending={pending} vendor={market.vendor} currency={cur} />
  );

  const failureBanner = failure && (
    <div className="flex items-center gap-3 rounded-md border border-up/50 bg-panel px-3 py-2 text-[14px]" role="alert">
      <span className="flex-1">
        {failure.kind === "start" ? "The stall did not open." : failure.kind === "turn" ? "Your offer did not reach the vendor." : "That move did not go through."} Nothing was lost.
      </span>
      <button type="button" onClick={retry} className="flex items-center gap-1.5 rounded-md bg-bone px-3 py-1.5 font-semibold text-ink">
        <RefreshCw className="size-3.5" /> Retry
      </button>
    </div>
  );

  const typedForm = (
    <form onSubmit={sendTyped} className="flex gap-2">
      <input
        ref={inputRef}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        maxLength={300}
        placeholder={micBlocked ? "Type your offer…" : "Or type your offer…"}
        aria-label="Type your offer"
        disabled={!active}
        className="h-10 min-w-0 flex-1 rounded-md border border-line bg-ink/85 px-3 text-[14px] text-bone placeholder:text-mute focus:border-brass focus:outline-none"
      />
      <button type="submit" aria-label="Send" disabled={!typed.trim() || !canTalk(phase)} className="grid size-10 place-items-center rounded-md border border-line bg-panel text-bone hover:bg-raised disabled:opacity-40">
        <Send className="size-4" />
      </button>
    </form>
  );

  const tryChip = active && !playerSpoke && item.tryLine && (
    <button type="button" onClick={() => setTyped(item.tryLine)} className="max-w-full truncate rounded-full border border-line bg-ink/80 px-3 py-1 text-[13px] text-mute hover:text-bone">
      Try: <span className="text-bone">“{item.tryLine}”</span>
    </button>
  );

  const talk = (
    <TalkButton
      phase={phase}
      disabled={!round || phase === "loading" || phase === "over" || (busy && phase !== "recording")}
      micBlocked={micBlocked}
      level={() => mic.level()}
      onPress={() => void press()}
      onRelease={() => void release()}
      onCancel={cancel}
      compact={!wide}
      touch={touch}
    />
  );

  const acceptLabel = `Accept ${qty > 1 ? `${qty} × ` : ""}${price(ask, cur)}`;
  const actions = (
    <>
      <button
        type="button"
        onClick={() => void act("accept")}
        disabled={actionsDisabled}
        className="flex h-14 shrink-0 items-center gap-2 rounded-md border border-down/60 bg-ink/85 px-4 text-[15px] font-semibold text-down hover:bg-down/15 disabled:opacity-40"
      >
        <Handshake className="size-4" /> {acceptLabel}
      </button>
      <button
        type="button"
        onClick={() => void act("walk")}
        disabled={actionsDisabled}
        className="flex h-14 shrink-0 items-center gap-2 rounded-md border border-line bg-ink/85 px-4 text-[15px] font-semibold hover:bg-raised disabled:opacity-40"
      >
        <LogOut className="size-4" /> {round?.status === "last_offer" ? "Walk for good" : "Walk away"}
      </button>
    </>
  );

  const stage = (
    <div className="absolute inset-0 overflow-hidden">
      <img src={`${market.backdrop}.jpg`} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-ink/30" />
      <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-label={`${market.vendor}, the vendor, behind his stall`} role="img" />
      <div ref={anchorRef} className="pointer-events-none absolute inset-0" style={{ ["--hx" as string]: "50%", ["--hy" as string]: "22%" }}>
        {prefs.subtitles && subtitle && (
          <div
            className="absolute w-max max-w-[min(440px,88vw)]"
            style={{ left: wide ? "clamp(min(236px, 50%), var(--hx), max(calc(100% - 236px), 50%))" : "50%", top: wide ? "max(84px, calc(var(--hy) - 28px))" : "max(200px, calc(var(--hy) - 20px))", transform: "translate(-50%, -100%)" }}
          >
            <div key={subtitle} className="animate-rise rounded-md border border-line bg-ink/92 px-4 py-2.5 text-[15px] leading-snug text-bone shadow-xl sm:text-[17px]">
              <span className="label-mono mr-2 text-brass">{market.vendor.toUpperCase()}</span>
              {subtitle}
            </div>
          </div>
        )}
      </div>
      {(!sceneReady || phase === "loading") && (
        <div className="absolute inset-0 grid place-items-center bg-ink/70">
          <div className="w-56 text-center">
            <div className="text-[15px]">Setting up {market.vendor}'s stall…</div>
            <div className="mt-3 h-1 overflow-hidden rounded bg-raised">
              <div className="h-full bg-brass transition-[width] duration-300" style={{ width: `${Math.round(Math.max(0.05, progress) * 100)}%` }} />
            </div>
            <div className="tnum mt-2 text-[12px] text-mute">{Math.round(progress * 100)}%</div>
          </div>
        </div>
      )}
      {sceneFailed && sceneReady && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 rounded-md border border-line bg-ink/90 px-3 py-1.5 text-[13px] text-mute">3D is unavailable in this browser; the round still works.</div>
      )}
    </div>
  );

  const receiptBtn = phase === "over" && round?.receipt && !showReceipt && (
    <button type="button" onClick={() => setShowReceipt(true)} className="h-14 flex-1 rounded-md bg-brass px-6 text-[17px] font-semibold text-ink">
      View receipt
    </button>
  );

  const settings = <Settings prefs={prefs} onChange={setPrefs} onReplay={replay} canReplay={!!lastTurn && !busy} />;
  const demoBadge = demo && (
    <span title={demo} className="label-mono rounded-[4px] border border-brass/60 px-2 py-1 text-brass">
      DEMO MODE
    </span>
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-ink">
      {wide ? (
        <>
          <header className="flex h-14 shrink-0 items-center gap-4 border-b border-line px-5">
            <Logo />
            <nav className="flex items-center gap-2 text-[14px] text-mute" aria-label="Breadcrumb">
              <button type="button" onClick={onExit} className="hover:text-bone">Market and item</button>
              <span>›</span>
              <span className="text-bone">Bargaining</span>
            </nav>
            <span className="text-[14px] text-mute">· {market.name} · {item.name}</span>
            <div className="ml-auto flex items-center gap-3">
              {demoBadge}
              {settings}
              <button type="button" onClick={onExit} aria-label="Leave the round" className="grid size-9 place-items-center rounded-md text-mute hover:bg-raised hover:text-bone">
                <X className="size-5" />
              </button>
            </div>
          </header>
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_500px]">
            <section className="relative min-h-0">
              {stage}
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-4">
                {failureBanner}
                <div className="flex flex-wrap items-center gap-2">{tryChip}</div>
                <div className="flex items-center gap-2">
                  {receiptBtn || (
                    <>
                      {talk}
                      {actions}
                    </>
                  )}
                </div>
                <div className="max-w-[560px]">{typedForm}</div>
              </div>
            </section>
            <aside className="flex min-h-0 flex-col gap-4 border-l border-line bg-panel p-5">
              {priceBlock(true)}
              {figures}
              <PriceChart turns={turns} openingAsk={open} currency={cur} height={170} />
              <div className="label-mono -mb-2">TRANSCRIPT</div>
              <div className="min-h-0 flex-1">{transcript}</div>
              <div className="grid shrink-0 grid-cols-[210px_minmax(0,1fr)] gap-4 border-t border-line pt-4">
                <FacecamTile fc={fc} />
                <div>
                  <div className="label-mono mb-2">YOUR DELIVERY</div>
                  <Readout cues={lastCues} />
                </div>
              </div>
            </aside>
          </div>
        </>
      ) : (
        <section className="relative min-h-0 flex-1">
          {stage}
          <div className="absolute inset-x-0 top-0 flex items-start gap-2 bg-gradient-to-b from-ink/95 to-transparent p-3 pb-8">
            <div className="min-w-0 flex-1">{priceBlock(false)}</div>
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-1">
                {settings}
                <button type="button" onClick={onExit} aria-label="Leave the round" className="grid size-9 place-items-center rounded-md border border-line bg-panel/80">
                  <X className="size-4" />
                </button>
              </div>
              {demoBadge}
              <FacecamTile fc={fc} compact />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-ink via-ink/85 to-transparent p-3 pt-10 pb-[max(12px,env(safe-area-inset-bottom))]">
            {failureBanner}
            {tryChip && <div>{tryChip}</div>}
            <div className="rounded-md bg-ink/70 px-2 py-1.5">
              <Readout cues={lastCues} compact />
            </div>
            {receiptBtn || talk}
            <div className="flex gap-2 [&>button]:h-11 [&>button]:flex-1 [&>button]:justify-center [&>button]:px-2 [&>button]:text-[14px]">
              {actions}
              <button type="button" onClick={() => setSheet(true)} aria-label="Chart and transcript" className="flex !flex-none items-center gap-1 rounded-md border border-line bg-ink/85 !px-3">
                <BarChart3 className="size-4" />
              </button>
            </div>
            {typedForm}
          </div>
          {sheet && (
            <div className="fixed inset-0 z-40 flex flex-col justify-end bg-ink/50" onClick={() => setSheet(false)}>
              <div className="animate-rise flex max-h-[78dvh] flex-col gap-3 rounded-t-xl border-t border-line bg-panel p-4" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Chart and transcript">
                <button type="button" onClick={() => setSheet(false)} className="mx-auto flex items-center gap-1 text-[13px] text-mute">
                  <ChevronDown className="size-4" /> Chart & transcript
                </button>
                {figures}
                <PriceChart turns={turns} openingAsk={open} currency={cur} height={150} compact />
                <div className="min-h-[160px] flex-1 overflow-hidden">{transcript}</div>
              </div>
            </div>
          )}
        </section>
      )}

      {micNotice && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-4" role="dialog" aria-modal aria-labelledby="mic-title">
          <div className="animate-rise w-full max-w-md rounded-md border border-line bg-panel p-5">
            <div className="flex items-center gap-2">
              <Mic className="size-5 text-brass" />
              <h2 id="mic-title" className="text-[18px] font-semibold">Before the microphone turns on</h2>
            </div>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-bone/90">
              <li>It records only while you hold SPACE or the talk button.</li>
              <li>Pace, volume and pauses are measured here in your browser.</li>
              <li>The clip is sent to a transcription service only to be turned into text, and is not kept by this game.</li>
            </ul>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setPrefs({ ...prefs, micNotice: true });
                  setMicNotice(false);
                  toast("Now hold SPACE (or the talk button) while you speak.");
                }}
                className="h-11 flex-1 rounded-md bg-brass font-semibold text-ink"
              >
                Got it
              </button>
              <button
                type="button"
                onClick={() => {
                  setMicNotice(false);
                  setMicBlocked(true);
                  window.setTimeout(() => inputRef.current?.focus(), 50);
                }}
                className="h-11 flex-1 rounded-md border border-line font-semibold"
              >
                Type instead
              </button>
            </div>
          </div>
        </div>
      )}

      {showReceipt && round?.receipt && (
        <Receipt round={round} onClose={() => setShowReceipt(false)} onPlayAgain={onPlayAgain} onChangeItem={onExit} onChangeMarket={onExit} />
      )}
    </div>
  );
}

function Fig({ label, value, className, tone }: { label: string; value: string; className?: string; tone?: "down" }) {
  return (
    <div className={className}>
      <div className="label-mono">{label}</div>
      <div className={cx("tnum mt-1 text-[18px]", tone === "down" && "text-down")}>{value}</div>
    </div>
  );
}

function Patience({ n }: { n: number }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-mute" title="How much patience the vendor has left">
      PATIENCE
      <span className="flex gap-0.5" aria-label={`${n} of 5`}>
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} className={cx("h-2 w-3 rounded-[2px]", i < n ? (n <= 1 ? "bg-up" : n <= 2 ? "bg-brass" : "bg-bone/70") : "bg-raised")} />
        ))}
      </span>
    </span>
  );
}

function Transcript({ turns, pending, vendor, currency }: { turns: TurnPublic[]; pending: string | null; vendor: string; currency: Currency }) {
  const box = useRef<HTMLDivElement>(null);
  const near = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (el && near.current) el.scrollTop = el.scrollHeight;
  }, [turns.length, pending]);
  return (
    <div
      ref={box}
      onScroll={(e) => {
        const el = e.currentTarget;
        near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
      }}
      className="thin-scroll h-full overflow-y-auto pr-1"
      aria-label="Transcript"
    >
      <ol className="space-y-3">
        {turns.map((t) => (
          <li key={t.id} className="space-y-1.5">
            {t.playerText && (
              <div className="text-[14px] leading-snug">
                <span className="label-mono mr-2">YOU</span>
                <span className={isSpokenTurn(t) ? "" : "text-mute italic"}>{isSpokenTurn(t) ? t.playerText : t.playerText.replace(/[()]/g, "")}</span>
                {t.cues?.source === "voice" && (
                  <div className="mt-0.5 font-mono text-[11px] text-mute">{cueParts(t.cues).map(([k, v]) => `${k} ${v}`).join(" · ")}</div>
                )}
              </div>
            )}
            <div className="text-[14px] leading-snug">
              <span className="label-mono mr-2 text-brass">{vendor.toUpperCase()}</span>
              {t.vendorLine}
              {t.delta !== 0 && (
                <span className={cx("tnum ml-2 text-[12px]", t.delta < 0 ? "text-down" : "text-up")}>
                  {t.delta < 0 ? "▼" : "▲"} {price(t.askUnit, currency)}
                </span>
              )}
            </div>
          </li>
        ))}
        {pending && (
          <li className="text-[14px] leading-snug text-mute">
            <span className="label-mono mr-2">YOU</span>
            {pending}
          </li>
        )}
      </ol>
    </div>
  );
}
