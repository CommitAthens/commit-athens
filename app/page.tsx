"use client";

import Link from "next/link";
import { Dialogue } from "@/components/Dialogue";
import { FaceStage } from "@/components/face/FaceStage";
import { FigurativeCoffin } from "@/components/FigurativeCoffin";
import { LifeWalker } from "@/components/LifeWalker";

function Cloud({ top, left, scale = 1 }: { top: string; left: string; scale?: number }) {
  return <span aria-hidden="true" className="cloud" style={{ top, left, transform: `scale(${scale})` }} />;
}

/** The mock's room-scan photo, drawn instead of an emoji: three guests, one boxed. */
function RoomScan() {
  return (
    <div className="relative mt-3 grid h-40 place-items-center overflow-hidden rounded-[18px] bg-white/40">
      <svg viewBox="0 0 220 120" className="h-full w-full" aria-hidden="true">
        {[
          [50, 0.9],
          [110, 1.05],
          [170, 0.95],
        ].map(([x, s], k) => (
          <g key={k} transform={`translate(${x} 120) scale(${s})`}>
            <path d="M-30 0c0-26 12-38 30-38s30 12 30 38z" fill={["#bfe3ff", "#ffb3c7", "#d9ccf2"][k]} />
            <circle cy="-54" r="17" fill="#ffd9bf" />
            <path d="M-18 -58c2-14 34-14 36 0-8-5-28-5-36 0z" fill={["#6b4a32", "#9c9c9c", "#5a3b2e"][k]} />
          </g>
        ))}
      </svg>
      <div className="absolute left-[38%] top-[14%] h-[78%] w-[26%] rounded-xl border-[3px] border-dashed border-[var(--accent)]" style={{ animation: "pulse-ring 2.4s var(--ease-lift) infinite" }} />
      <div className="absolute left-[38%] top-[14%] h-[78%] w-[26%] rounded-xl border-[3px] border-dashed border-[var(--accent)]">
        <b className="absolute -left-[3px] -top-[14px] rounded-lg bg-[var(--accent)] px-2 py-0.5 text-[0.7rem] text-white">Aunt 94%</b>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <LifeWalker />
      <main className="with-walker flex flex-col">
        {/* HERO */}
        <section id="hero" className="relative flex min-h-[88vh] flex-col justify-center gap-6 pb-12 pt-20">
          <Cloud top="12%" left="58%" />
          <Cloud top="62%" left="74%" scale={0.7} />
          <p className="eyebrow rv">A voice concierge for every ceremony</p>
          <h1 className="hero-title rv text-[clamp(3.2rem,8.5vw,7rem)]">Polychronis</h1>
          <p className="lead rv">Talk to him. Smile at him. He plans every ceremony of your life, for many years</p>
          <div className="grid max-w-[46rem] gap-4 sm:grid-cols-2">
            <div className="card rv">
              <span className="tag">ElevenAgents</span>
              <h3 className="mt-2 text-2xl">The concierge</h3>
              <p className="mt-1 font-bold opacity-80">Talks, and drives the screen with tools. Tap Ask Polychronis to start</p>
            </div>
            <div className="card rv">
              <span className="tag">Voice Design</span>
              <h3 className="mt-2 text-2xl">Face to voice</h3>
              <p className="mt-1 font-bold opacity-80">Your smile becomes a brand-new voice</p>
              <a href="#face" className="btn mt-3">Hear my face</a>
            </div>
          </div>
          <p className="eyebrow">Scroll through a life</p>
        </section>

        {/* FACE TO VOICE: the backend's live scanner, given room of its own */}
        <section id="face" className="relative grid scroll-mt-24 items-center gap-8 py-16 md:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="eyebrow rv">Voice Design</p>
            <h2 className="rv mt-3 text-[clamp(2.2rem,5vw,3.6rem)]">What does your face sound like?</h2>
            <p className="lead rv mt-4">Smile at the camera. Polychronis reads your face on this device and designs a voice to match</p>
          </div>
          <div className="rv mx-auto w-full max-w-md">
            <FaceStage />
          </div>
        </section>

        {/* HATCH */}
        <section id="hatch" className="relative flex min-h-screen flex-col justify-center gap-6 py-16">
          <Cloud top="8%" left="62%" />
          <Cloud top="70%" left="80%" scale={0.6} />
          <p className="eyebrow rv">Hatch, the baptism</p>
          <h2 className="rv text-[clamp(2.2rem,5vw,4rem)]">
            Whose grandpa
            <br />
            is it, really?
          </h2>
          <p className="lead rv">Baby photo. Two grandfathers. One scientific verdict that ends a family war</p>
          <div className="grid max-w-[61rem] gap-4 md:grid-cols-[1fr_1.2fr]">
            <div className="card rv">
              <span className="tag">Grandpa resemblance</span>
              <h3 className="mt-2 text-2xl">Landmark math</h3>
              <p className="mt-3 font-bold opacity-80">Grandpa Nikos, 62%</p>
              <div className="bar mt-1.5" style={{ ["--w" as string]: 0.62 }}><i /></div>
              <p className="mt-3 font-bold opacity-80">Grandpa Stavros, 38%</p>
              <div className="bar mt-1.5" style={{ ["--w" as string]: 0.38 }}><i style={{ opacity: 0.5 }} /></div>
              <p className="mt-3 font-bold opacity-80">Winner gets the name</p>
              <Link href="/hatch" className="btn mt-4">Run the face-off</Link>
            </div>
            <div className="rv">
              <p className="mb-5 flex items-center gap-2"><span className="tag">Eleven v4 + Voice Design</span><span className="font-bold opacity-80">The baby, at 30</span></p>
              <Dialogue
                tone="hatch"
                speaker="Nikos junior, age 30"
                lines={[{ text: "[laughs] Grandpa Nikos, thank you for the name. Please note the nose is entirely yours.", respect: "Thank you, Grandpa Nikos, for the name." }]}
              />
            </div>
          </div>
        </section>

        {/* MATCH */}
        <section id="match" className="relative flex min-h-screen flex-col justify-center gap-6 py-16">
          <p className="eyebrow rv">Match, the wedding</p>
          <h2 className="rv text-[clamp(2.2rem,5vw,4rem)]">
            Find the aunt
            <br />
            before she finds you
          </h2>
          <p className="lead rv">Point the camera at the room. Polychronis boxes the aunts and predicts the question</p>
          <div className="grid max-w-[61rem] gap-4 md:grid-cols-3">
            <div className="card rv">
              <span className="tag">Aunt Detector</span>
              <h3 className="mt-2 text-2xl">Room scan</h3>
              <RoomScan />
              <p className="mt-3 font-bold opacity-80">Time to &ldquo;and when is YOUR turn?&rdquo;: 3 min</p>
              <Link href="/match" className="btn mt-3">Scan a room</Link>
            </div>
            <div className="rv md:col-span-2">
              <p className="mb-5 flex items-center gap-2"><span className="tag">Voice Design</span><span className="font-bold opacity-80">The aunt voice asks the judge directly</span></p>
              <Dialogue
                tone="match"
                speaker="Aunt Voula"
                lines={[
                  { text: "[mischievously] And when is YOUR turn, darling?", respect: "Everyone is here. Enjoy the celebration." },
                  { text: "[whispers] I saved you a seat next to someone whose mother I know.", respect: "Everyone is here. Enjoy the celebration." },
                ]}
              />
              <div className="card mt-4">
                <span className="tag">Text to Dialogue</span>
                <h3 className="mt-2 text-2xl">Heckled best man</h3>
                <p className="mt-1 font-bold opacity-80">Two relatives, one speech, zero mercy. On the wedding page</p>
              </div>
            </div>
          </div>
        </section>

        {/* DISPATCH */}
        <section id="dispatch" className="relative flex min-h-screen flex-col justify-center gap-6 py-16">
          <p className="eyebrow rv">Dispatch, your final vacation, planned by you</p>
          <h2 className="rv text-[clamp(2.2rem,5vw,4rem)]">
            Plan your send-off.
            <br />
            Check-out is flexible
          </h2>
          <p className="lead rv">A coffin shaped like the life you lived, after Ghana&apos;s figurative coffins. Pick it like a luxury trip</p>
          <div className="rv grid max-w-[61rem] grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["caique", "Caïque", "#b9d8ff", "For the captain"],
                ["plane", "Aeroplane", "#d9ccf2", "For the frequent flyer"],
                ["fish", "Red mullet", "#ffb3c7", "For the fisherman"],
                ["olive", "Kalamata olive", "#c9e6a3", "For the farmer"],
              ] as const
            ).map(([shape, name, color, who], k) => (
              <Link
                key={shape}
                href="/dispatch"
                className="card !p-3 text-[var(--color-night)]"
                style={{ background: "rgb(255 249 242 / 0.92)", transform: `rotate(${[-2, 1, -1, 2][k]}deg)` }}
              >
                <FigurativeCoffin shape={shape} color={color} photo={null} name={name} />
                <span className="block text-center font-display text-lg font-extrabold">{name}</span>
                <span className="block text-center text-xs font-bold opacity-70">{who}</span>
              </Link>
            ))}
          </div>
          <div className="grid max-w-[61rem] gap-4 md:grid-cols-2">
            <div className="rv">
              <p className="mb-5 flex items-center gap-2"><span className="tag">Soil sommelier</span><span className="font-bold opacity-80">Santorini pumice</span></p>
              <Dialogue
                tone="dispatch"
                speaker="The sommelier"
                lines={[{ text: "[inhales deeply] Santorini pumice. [whispers] Notes of sea salt and, unmistakably, oregano. An excellent year.", respect: "Santorini volcanic soil, a calm place by the sea." }]}
              />
            </div>
            <div className="rv">
              <p className="mb-5 flex items-center gap-2"><span className="tag">Voice cloning, opt-in</span><span className="font-bold opacity-80">Your eulogy, your voice</span></p>
              <Dialogue
                tone="dispatch"
                speaker="You, eventually"
                lines={[{ text: "[warmly] Thank you all for coming. I planned this myself, so everything is exactly on time.", respect: "Thank you all for coming." }]}
              />
            </div>
          </div>
          <div className="rv">
            <Link href="/dispatch" className="btn">Design your coffin</Link>
          </div>
        </section>

        {/* CLOSE */}
        <section id="close" className="relative flex min-h-[80vh] flex-col justify-center gap-6 py-16">
          <p className="eyebrow rv">Checkout</p>
          <h2 className="rv text-[clamp(2.2rem,5vw,4rem)]">Your Forever Package</h2>
          <div className="card rv max-w-[29rem]">
            <h3 className="text-2xl">Caïque, Santorini pumice, sea view</h3>
            <p className="mt-1 font-bold opacity-80">Departure date: TBD (hopefully never)</p>
            <Link href="/dispatch" className="btn mt-4">Book it</Link>
          </div>
          <p className="lead rv">Polychronis. For every ceremony of your life. Many years</p>
        </section>
      </main>
    </>
  );
}
