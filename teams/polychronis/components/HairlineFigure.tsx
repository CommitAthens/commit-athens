"use client";

import { useEffect, useRef } from "react";

type Handle = { set: (v: number) => void; destroy: () => void };
type Figure = {
  name: string;
  means: string;
  range: [number, number, number];
  mount: (a: { stage: HTMLElement; svg: SVGSVGElement; read: { textContent: string } }, v: number) => Handle;
};
type HLKernel = {
  inject: (root: Document) => void;
  mk: (tag: string, attrs: Record<string, string>, parent: Element) => SVGSVGElement;
};
type HairlineWindow = Window & { HL?: HLKernel; hairline?: (f: Figure) => void };

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`failed to load ${src}`));
    document.head.appendChild(s);
  });
}

let kernel: Promise<void> | null = null;
const figures = new Map<string, Promise<Figure>>();

/**
 * Each figure script runs once: it declares top-level constants, so a second run would throw.
 * The figure it hands to the global hairline() is kept and mounted as many times as needed.
 */
function loadFigure(name: string): Promise<Figure> {
  const known = figures.get(name);
  if (known) return known;
  const p = (async () => {
    kernel ??= loadScript("/hairline/kernel.js");
    await kernel;
    const w = window as HairlineWindow;
    let got: Figure | null = null;
    w.hairline = (fig: Figure) => {
      got = fig;
    };
    await loadScript(`/hairline/${name}.js`);
    if (!got) throw new Error(`hairline figure ${name} did not register`);
    return got as Figure;
  })();
  figures.set(name, p);
  return p;
}

type Props = {
  /** Figure script under /public/hairline, such as "trunk". */
  name: string;
  /** The figure's own number on its range; changes call set(). */
  value?: number;
  onRead?: (text: string) => void;
  className?: string;
};

/** Mounts a Hairline figure (lucasmarkes/hairline) in the page and colours it with our tokens. */
export function HairlineFigure({ name, value, onRead, className = "" }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const handle = useRef<Handle | null>(null);
  const latest = useRef({ value, onRead });

  useEffect(() => {
    latest.current = { value, onRead };
    if (value !== undefined) handle.current?.set(value);
  }, [value, onRead]);

  useEffect(() => {
    let cancelled = false;
    const host = stage.current;
    if (!host) return;
    loadFigure(name)
      .then((fig) => {
        if (cancelled) return;
        const HL = (window as HairlineWindow).HL!;
        HL.inject(document);
        host.setAttribute("data-hairline", fig.name);
        host.setAttribute("role", "img");
        host.setAttribute("aria-label", fig.means);
        const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, host);
        let text = "rest";
        const read = {
          get textContent() {
            return text;
          },
          set textContent(v: string) {
            text = v;
            latest.current.onRead?.(v);
          },
        };
        handle.current = fig.mount({ stage: host, svg, read }, latest.current.value ?? fig.range[1]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      handle.current?.destroy();
      handle.current = null;
      host.replaceChildren();
    };
  }, [name]);

  // the frame keeps its shape before the figure arrives, so the layout never jumps
  return <div ref={stage} className={`aspect-[5/4] ${className}`} />;
}
