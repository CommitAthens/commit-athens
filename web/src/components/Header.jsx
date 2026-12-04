export default function Header({ t }) {
  return (
    <header className="text-center">
      <h1 className="text-6xl font-extrabold tracking-tighter">
        Oop<span className="inline-block -rotate-3 rounded-xl border-3 border-ink bg-lime px-2">Send</span>
      </h1>
      <p className="mt-3 text-lg font-bold">{t.tagline}</p>

      <div aria-hidden="true" className="mt-4 -rotate-1 overflow-hidden border-y-3 border-ink bg-ink py-1 text-lime">
        <div className="flex w-max animate-marquee text-sm font-extrabold uppercase whitespace-nowrap">
          <span>{t.ticker.repeat(2)}</span>
          <span>{t.ticker.repeat(2)}</span>
        </div>
      </div>
    </header>
  )
}
