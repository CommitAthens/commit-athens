/**
 * Figurative coffins, after Ghana's abebuu adekai: in Teshie, carpenters carve coffins in the shape of
 * the life someone lived, a fish for a fisherman, a plane for a traveller. Here, the Greek edition.
 * Drawn as side views in line, filled with the chosen finish; the photo sits in a medallion.
 */
export type ShapeId = "classic" | "fish" | "caique" | "plane" | "bouzouki" | "olive";

export type Shape = { id: ShapeId; name: string; forWhom: string; price: number };

export const SHAPES: Shape[] = [
  { id: "classic", name: "Classic", forWhom: "Six sides, timeless", price: 0 },
  { id: "fish", name: "Red mullet", forWhom: "For the fisherman", price: 2400 },
  { id: "caique", name: "Caïque", forWhom: "For the captain", price: 3100 },
  { id: "plane", name: "Aeroplane", forWhom: "For the frequent flyer", price: 3600 },
  { id: "bouzouki", name: "Bouzouki", forWhom: "For the musician", price: 2800 },
  { id: "olive", name: "Kalamata olive", forWhom: "For the farmer", price: 1900 },
];

type Art = { body: string[]; detail: string[]; medal: { x: number; y: number; r: number } };

const ART: Record<Exclude<ShapeId, "classic">, Art> = {
  fish: {
    body: [
      "M60 130 C 110 58, 262 58, 318 130 C 262 202, 110 202, 60 130 Z",
      "M316 130 L 372 86 L 360 130 L 372 174 Z",
      "M176 80 C 196 44, 244 46, 256 82 Z",
    ],
    detail: [
      "M140 98 C 152 118, 152 142, 140 162",
      "M190 150 C 210 162, 236 162, 252 150",
      "M200 110 C 214 100, 234 100, 246 110",
      "M266 120 C 276 112, 290 112, 298 120 M266 140 C 276 148, 290 148, 298 140",
    ],
    medal: { x: 214, y: 130, r: 30 },
  },
  caique: {
    body: [
      "M36 150 L 364 150 C 352 192, 300 216, 200 216 C 100 216, 50 194, 36 150 Z",
      "M150 106 L 240 106 L 240 150 L 150 150 Z",
    ],
    detail: [
      "M364 150 C 374 128, 374 108, 364 92",
      "M36 150 C 28 130, 30 114, 40 100",
      "M48 166 L 352 166",
      "M164 118 L 186 118 L 186 136 L 164 136 Z M204 118 L 226 118 L 226 136 L 204 136 Z",
      "M290 150 L 290 46 M290 50 L 328 62 L 290 74",
    ],
    medal: { x: 110, y: 188, r: 22 },
  },
  plane: {
    body: [
      "M40 140 C 40 120, 70 110, 110 110 L 318 110 C 350 110, 372 124, 374 134 C 372 146, 350 154, 318 154 L 110 154 C 70 154, 40 152, 40 140 Z",
      "M168 138 L 232 138 L 194 226 L 160 226 Z",
      "M74 112 L 52 56 L 86 56 L 120 112 Z",
    ],
    detail: [
      "M136 126 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M160 126 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M184 126 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M208 126 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0 M232 126 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0",
      "M340 118 C 352 122, 360 128, 362 132 L 340 132 Z",
      "M110 154 L 318 154",
    ],
    medal: { x: 286, y: 132, r: 18 },
  },
  bouzouki: {
    body: [
      "M78 130 C 78 66, 204 58, 232 112 C 240 124, 240 136, 232 148 C 204 202, 78 194, 78 130 Z",
      "M230 122 L 352 122 L 352 138 L 230 138 Z",
      "M350 116 L 388 108 L 388 152 L 350 144 Z",
    ],
    detail: [
      "M120 126 L 384 122 M120 130 L 384 130 M120 134 L 384 138",
      "M250 122 L 250 138 M272 122 L 272 138 M292 122 L 292 138 M310 122 L 310 138 M326 122 L 326 138 M340 122 L 340 138",
      "M96 160 C 120 178, 170 180, 200 166",
    ],
    medal: { x: 150, y: 130, r: 28 },
  },
  olive: {
    body: [
      "M88 150 C 88 78, 300 68, 322 140 C 332 202, 110 222, 88 150 Z",
      "M338 96 C 358 58, 396 58, 392 70 C 382 92, 360 102, 338 96 Z",
    ],
    detail: ["M318 124 C 334 106, 344 92, 352 76", "M346 92 C 362 80, 378 72, 390 68", "M120 120 C 140 100, 170 92, 196 92"],
    medal: { x: 206, y: 148, r: 40 },
  },
};

type Props = { shape: Exclude<ShapeId, "classic">; color: string; photo: string | null; name: string };

export function FigurativeCoffin({ shape, color, photo, name }: Props) {
  const art = ART[shape];
  const clip = `medal-${shape}`;
  return (
    <svg viewBox="0 0 420 260" role="img" aria-label={`${name} coffin`} className="anim-float block w-full" style={{ ["--tilt" as string]: "0deg" }}>
      <defs>
        <clipPath id={clip}>
          <circle cx={art.medal.x} cy={art.medal.y} r={art.medal.r} />
        </clipPath>
      </defs>
      {/* the shadow on the workshop floor */}
      <ellipse cx="210" cy="238" rx="150" ry="9" fill="var(--color-night)" opacity="0.12" />
      {art.body.map((d, k) => (
        <path key={k} d={d} fill={color} stroke="var(--color-night)" strokeWidth="2.2" strokeLinejoin="round" />
      ))}
      {art.detail.map((d, k) => (
        <path key={k} d={d} fill="none" stroke="var(--color-night)" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      ))}
      {photo ? (
        <image href={photo} x={art.medal.x - art.medal.r} y={art.medal.y - art.medal.r} width={art.medal.r * 2} height={art.medal.r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
      ) : (
        <circle cx={art.medal.x} cy={art.medal.y} r={art.medal.r} fill="var(--color-cream)" opacity="0.55" />
      )}
      <circle cx={art.medal.x} cy={art.medal.y} r={art.medal.r} fill="none" stroke="var(--color-gold-deep)" strokeWidth="3" />
    </svg>
  );
}
