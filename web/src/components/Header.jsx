export default function Header({ t }) {
  return (
    <header className="min-w-0 text-center lg:text-left">
      <h1 className="text-5xl font-extrabold tracking-tighter min-[360px]:text-6xl md:text-7xl xl:text-8xl">
        Oop<span className="inline-block -rotate-3 rounded-xl border-3 border-ink bg-lime px-2">Send</span>
      </h1>
      <p className="mt-3 text-base font-bold text-balance sm:text-lg md:text-xl lg:mt-5 xl:text-2xl">{t.tagline}</p>

      <div aria-hidden="true" className="mt-4 -rotate-1 overflow-hidden border-y-3 border-ink bg-ink py-1 text-lime">
        <div className="flex w-max animate-marquee text-sm font-extrabold uppercase whitespace-nowrap">
          <span>{t.ticker.repeat(2)}</span>
          <span>{t.ticker.repeat(2)}</span>
        </div>
      </div>
    </header>
  )
}
