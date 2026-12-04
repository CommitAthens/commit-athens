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

let kernel: Promise<void> | null = null;
function loadKernel(): Promise<void> {
  if (kernel) return kernel;
  kernel = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/hairline/kernel.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("hairline kernel failed to load"));
    document.head.appendChild(s);
  });
  return kernel;
}

// Figures load one at a time, since each script hands itself to the global hairline().
let queue: Promise<unknown> = Promise.resolve();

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
    queue = queue.then(async () => {
      await loadKernel();
      if (cancelled) return;
      const w = window as HairlineWindow;
      await new Promise<void>((resolve) => {
        w.hairline = (fig: Figure) => {
          if (cancelled) return resolve();
          const HL = w.HL!;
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
          resolve();
        };
        const s = document.createElement("script");
        s.src = `/hairline/${name}.js`;
        s.dataset.hairlineFigure = name;
        s.onerror = () => resolve();
        document.body.appendChild(s);
        s.onload = () => s.remove();
      });
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      handle.current?.destroy();
      handle.current = null;
      host.replaceChildren();
    };
  }, [name]);

  return <div ref={stage} className={className} />;
}
