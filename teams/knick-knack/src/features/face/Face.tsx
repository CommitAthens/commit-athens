import { useEffect, useRef } from "react";
import { getObjectState, objectRadiusPx } from "../../shared/objectState";
import { getMouthOpen } from "./faceState";

/**
 * Cartoon face drawn on top of the 3D object. Follows objectState (same maths as the
 * viewer), so it stays glued to the object while you move/resize it.
 * Drawn in a 100-unit box centred on the face; scaled by the object's on-screen radius.
 * Animations: blink, eyes look where you move, mouth babbles while moving (or follows
 * setMouthOpen from faceState for real audio), brows up when fast, worried when tiny,
 * big grin when large.
 */

/** Face size and position relative to the object's radius. Tune for the real model. */
const FACE_SCALE = 0.55; // face width ≈ FACE_SCALE * radius * 1.1
const FACE_OFFSET_Y = 0.12; // + = lower on the object

export function Face() {
  const hostRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const faceRef = useRef<SVGGElement>(null);
  const eyesRef = useRef<SVGGElement[]>([]);
  const pupilsRef = useRef<SVGCircleElement[]>([]);
  const browsRef = useRef<SVGPathElement[]>([]);
  const mouthRef = useRef<SVGPathElement>(null);
  const tongueRef = useRef<SVGEllipseElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let raf = 0;
    const start = performance.now();
    let last = start;
    let prev = { ...getObjectState() };
    let vx = 0;
    let vy = 0;
    let speed = 0;
    let nextBlink = start + 1500;
    let blinkStart = -1;
    // Smoothed expression values
    let smile = 6;
    let brow = 0;
    let open = 0;

    const tick = (now: number) => {
      const dt = Math.max(1, now - last) / 1000;
      last = now;
      const t = (now - start) / 1000;
      const w = host.clientWidth;
      const h = host.clientHeight;
      const s = getObjectState();

      // Velocity in px/s, smoothed
      const rawVx = ((s.x - prev.x) * w) / dt;
      const rawVy = ((s.y - prev.y) * h) / dt;
      prev = { ...s };
      vx += (rawVx - vx) * 0.15;
      vy += (rawVy - vy) * 0.15;
      speed += (Math.hypot(vx, vy) - speed) * 0.15;
      const moving = speed > 60;
      const fast = speed > 700;

      // Placement: same mapping as the viewer
      const r = objectRadiusPx(s.scale, w, h);
      const k = (r * FACE_SCALE) / 50;
      const bob = Math.sin(t * 2.2) * 1.5;
      faceRef.current?.setAttribute(
        "transform",
        `translate(${s.x * w} ${s.y * h + r * FACE_OFFSET_Y}) scale(${k}) translate(0 ${bob})`,
      );

      // Blink every 2–5 s (130 ms)
      if (blinkStart < 0 && now >= nextBlink) blinkStart = now;
      let lid = 1;
      if (blinkStart >= 0) {
        const p = (now - blinkStart) / 130;
        lid = p < 0.5 ? 1 - p * 1.8 : p < 1 ? 0.1 + (p - 0.5) * 1.8 : 1;
        if (p >= 1) {
          blinkStart = -1;
          nextBlink = now + 2000 + Math.random() * 3000;
        }
      }
      eyesRef.current.forEach((eye, i) => {
        const cx = i === 0 ? -20 : 20;
        eye.setAttribute(
          "transform",
          `translate(${cx} -8) scale(1 ${fast ? lid * 1.15 : lid})`,
        );
      });

      // Pupils look in the direction of movement (idle: slow wander)
      const lookX = moving
        ? Math.max(-1, Math.min(1, vx / 600))
        : Math.sin(t * 0.7) * 0.4;
      const lookY = moving
        ? Math.max(-1, Math.min(1, vy / 600))
        : Math.cos(t * 0.5) * 0.25;
      pupilsRef.current.forEach((p) => {
        p.setAttribute("cx", String(lookX * 4.5));
        p.setAttribute("cy", String(lookY * 4.5));
      });

      // Expression targets
      const targetSmile = s.scale < 0.6 ? -5 : s.scale > 1.8 ? 11 : 6;
      const targetBrow = fast ? -5 : s.scale < 0.6 ? 3 : 0;
      smile += (targetSmile - smile) * 0.1;
      brow += (targetBrow - brow) * 0.15;

      // Mouth openness: real audio if provided, else babble while moving
      const external = getMouthOpen();
      const babble = moving
        ? 0.35 +
          0.65 *
            Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3 + 1)) *
            Math.min(1, speed / 400)
        : 0;
      const targetOpen = external ?? (fast ? 0.9 : babble);
      open += (targetOpen - open) * 0.35;

      browsRef.current.forEach((b, i) => {
        const sx = i === 0 ? -1 : 1;
        const tilt = s.scale < 0.6 ? 3 * sx : -1 * sx; // worried: inner ends up
        b.setAttribute(
          "d",
          `M ${sx * 11} ${-25 + brow + tilt} Q ${sx * 20} ${-29 + brow} ${sx * 29} ${-25 + brow - tilt}`,
        );
      });

      // Mouth: upper lip curve + lower lip curve, opening adds space between them
      const mw = 13 + open * 3;
      const o = open * 14;
      const my = 16;
      mouthRef.current?.setAttribute(
        "d",
        `M ${-mw} ${my} Q 0 ${my + smile - o * 0.25} ${mw} ${my} Q 0 ${my + smile + o + 2} ${-mw} ${my} Z`,
      );
      tongueRef.current?.setAttribute(
        "cy",
        String(my + smile * 0.5 + o * 0.55),
      );
      tongueRef.current?.setAttribute("ry", String(Math.max(0, o * 0.3)));
      tongueRef.current?.setAttribute(
        "rx",
        String(Math.max(0, mw * 0.5 * Math.min(1, open * 2))),
      );

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0">
      <svg
        ref={svgRef}
        className="absolute inset-0 h-full w-full"
        data-testid="face"
      >
        <defs>
          <clipPath id="mouth-clip">
            <use href="#mouth-shape" />
          </clipPath>
        </defs>
        <g ref={faceRef}>
          {/* cheeks */}
          <ellipse
            cx={-30}
            cy={10}
            rx={7}
            ry={4}
            fill="#fb7185"
            opacity={0.45}
          />
          <ellipse
            cx={30}
            cy={10}
            rx={7}
            ry={4}
            fill="#fb7185"
            opacity={0.45}
          />
          {[0, 1].map((i) => (
            <g
              key={i}
              ref={(el) => {
                if (el) eyesRef.current[i] = el;
              }}
            >
              <ellipse
                rx={11}
                ry={12}
                fill="white"
                stroke="#0f172a"
                strokeWidth={2.5}
              />
              <circle
                ref={(el) => {
                  if (el) pupilsRef.current[i] = el;
                }}
                r={5.5}
                fill="#0f172a"
              />
              <circle cx={2} cy={-3} r={1.8} fill="white" />
            </g>
          ))}
          {[0, 1].map((i) => (
            <path
              key={i}
              ref={(el) => {
                if (el) browsRef.current[i] = el;
              }}
              fill="none"
              stroke="#f8fafc"
              strokeWidth={3.5}
              strokeLinecap="round"
            />
          ))}
          <path
            id="mouth-shape"
            ref={mouthRef}
            fill="#881337"
            stroke="#f8fafc"
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <ellipse
            ref={tongueRef}
            cx={0}
            fill="#f87171"
            clipPath="url(#mouth-clip)"
          />
        </g>
      </svg>
    </div>
  );
}
