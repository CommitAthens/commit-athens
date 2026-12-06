// The fake news website behind all the banners. It is just decoration:
// nothing here has a click handler, so clicking it counts as "nothing".

// Before the surprise: a calm, normal news site. Nothing about pop-ups.
const CALM_HEADLINES = [
  "City opens new park with free Wi-Fi",
  "Local bakery wins regional award",
  "Weather: sunny with a chance of good news",
  "Study: reading together makes people happier",
  "Library extends opening hours",
];
const CALM_NAV = ["News", "World", "Tech", "Culture", "Opinion"];
const CALM_ADS = [
  { title: "Spring sale at your local bookshop", color: "bg-sky-200" },
  { title: "Learn a language in 10 minutes a day", color: "bg-emerald-200" },
  { title: "Fresh coffee, delivered", color: "bg-amber-200" },
];

// After the surprise: the real (evil) website.
const HEADLINES = [
  "BREAKING: Man reads terms and conditions, is now a lawyer",
  "Local cookie accepts itself",
  "Study: 94% of pop-ups are other pop-ups",
  "Chatbot asks if it can help for the 9,000th time today",
  "Newsletter subscribes to another newsletter",
  "Expert: the X button was never real",
];

const NAV = ["News", "Pop-ups", "More pop-ups", "Cookies", "Opinion (yours does not matter)"];

const SIDE_ADS = [
  { title: "Doctors HATE this one weird joystick", color: "bg-yellow-300" },
  { title: "Hot sandwiches in YOUR area", color: "bg-pink-300" },
  { title: "You won't believe what this cookie did next", color: "bg-lime-300" },
];

export function NewsPage({ blur, revealed }: { blur: boolean; revealed: boolean }) {
  const headlines = revealed ? HEADLINES : CALM_HEADLINES;
  const nav = revealed ? NAV : CALM_NAV;
  const ads = revealed ? SIDE_ADS : CALM_ADS;
  return (
    <div
      className={`absolute inset-0 overflow-hidden bg-[#f4efe6] text-neutral-900 transition-[filter] duration-500 ${
        blur ? "blur-[3px]" : ""
      }`}
    >
      {/* Breaking ticker */}
      <div
        className={`flex h-9 items-center overflow-hidden text-sm font-bold text-white ${
          revealed ? "bg-red-600" : "bg-neutral-800"
        }`}
      >
        <span className="z-10 bg-black px-3 py-2">{revealed ? "BREAKING" : "TODAY"}</span>
        <div className="relative flex-1 overflow-hidden whitespace-nowrap">
          <div className="animate-ticker inline-block">
            {headlines.join("   ///   ")}
          </div>
        </div>
      </div>

      {/* Masthead */}
      <header className="border-b-4 border-double border-neutral-900 px-10 pb-3 pt-4 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">
          {revealed ? "Est. 3 minutes ago. Free to read*" : "Independent news. Free to read."}
        </p>
        <h1 className="font-serif text-6xl font-black tracking-tight">The Daily Scroll</h1>
        <nav className="mt-2 flex justify-center gap-6 text-sm font-semibold uppercase">
          {nav.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </nav>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_280px] gap-8 px-10 pt-6">
        {/* Article */}
        <article>
          <p className="text-sm font-bold uppercase text-red-600">Exclusive</p>
          <h2 className="font-serif text-5xl font-black leading-tight">
            Local Room Finally Reads One Article
          </h2>
          <p className="mt-2 text-sm text-neutral-500">
            {revealed
              ? "By Staff Writer. Reading time: 4 seconds. Loading time: forever."
              : "By Staff Writer. Reading time: 4 seconds."}
          </p>
          <div className="mt-4 h-56 rounded bg-gradient-to-br from-sky-300 via-fuchsia-300 to-amber-200" />
          <div className="mt-4 space-y-3">
            {[90, 100, 85, 95, 70, 100, 80].map((width, i) => (
              <div
                key={i}
                className="h-3 rounded bg-neutral-300"
                style={{ width: `${width}%` }}
              />
            ))}
          </div>
        </article>

        {/* Side ads */}
        <aside className="space-y-4">
          {ads.map((ad) => (
            <div key={ad.title} className={`${ad.color} rounded p-4 shadow-md`}>
              <p className="text-[10px] uppercase text-neutral-600">Advertisement</p>
              <p className="font-black leading-tight">{ad.title}</p>
            </div>
          ))}
          <div className="rounded bg-black p-3 text-white">
            <p className="text-[10px] uppercase text-neutral-400">Autoplay video</p>
            <div className="mt-2 h-24 rounded bg-neutral-800" />
            <div className="mt-2 h-1 w-full bg-neutral-700">
              <div className="h-1 w-1/3 animate-pulse bg-red-500" />
            </div>
          </div>
        </aside>
      </div>

      {/* Sticky app bar */}
      <div className="absolute bottom-0 left-0 right-0 bg-neutral-900 py-3 text-center text-sm font-semibold text-white">
        {revealed
          ? "Download our app for a better experience. (It is the same website.)"
          : "Thanks for reading The Daily Scroll."}
      </div>
    </div>
  );
}
