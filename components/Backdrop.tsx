/** The attract-mode backdrop: the Polychronion hymn's own word, drifting past in rows behind the app. */
const ROWS = [
  { word: "Πολυχρόνιον", dur: 90, dir: 1, size: "text-[9rem]", tone: "text-dispatch" },
  { word: "Many years", dur: 70, dir: -1, size: "text-[6rem]", tone: "text-match" },
  { word: "Χρόνια πολλά", dur: 110, dir: 1, size: "text-[11rem]", tone: "text-hatch" },
];

export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 flex flex-col justify-around overflow-hidden opacity-70">
      {ROWS.map((r, k) => (
        <div key={k} className="flex whitespace-nowrap">
          <div
            className={`flex shrink-0 gap-16 pr-16 font-display leading-none ${r.size} ${r.tone}`}
            style={{ animation: `${r.dir > 0 ? "drift-l" : "drift-r"} ${r.dur}s linear infinite` }}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i}>{r.word}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
