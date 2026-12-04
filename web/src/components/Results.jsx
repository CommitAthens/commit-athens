export default function Results({ t, result, message, onEdit, onReset }) {
  const { regret, cryingHours, tier, emoji, roastIndex, flags } = result

  return (
    <section className="flex animate-pop flex-col gap-4">
      <p className="ml-auto max-w-[85%] rounded-3xl rounded-br-md border-3 border-ink bg-grape px-4 py-3 font-bold break-words whitespace-pre-wrap text-white">
        {message.trim()}
      </p>

      <div className="card p-6 text-center">
        <p className="text-6xl" aria-hidden="true">{emoji}</p>
        <h2 className="mt-2 text-2xl font-extrabold">{t.verdicts[tier]}</h2>
        <p className="mt-4 text-7xl font-extrabold tracking-tighter">{regret}%</p>
        <p className="font-extrabold uppercase">{t.results.regret}</p>
        <div className="mt-3 h-5 overflow-hidden rounded-full border-3 border-ink bg-white">
          <div className="h-full bg-hotpink" style={{ width: `${regret}%` }} />
        </div>
      </div>

      <div className="card flex items-center justify-between gap-4 bg-sky p-5">
        <div>
          <p className="font-extrabold uppercase">{t.results.cryingTime}</p>
          <p className="text-4xl font-extrabold">{cryingHours.toLocaleString(t.locale)} {t.results.hours}</p>
        </div>
        <span className="text-5xl" aria-hidden="true">😭</span>
      </div>

      <div className="card -rotate-1 bg-lime p-5">
        <p className="text-sm font-extrabold uppercase">{t.results.roast}</p>
        <p className="mt-1 text-xl font-extrabold">{t.roasts[tier][roastIndex]}</p>
      </div>

      {flags.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-2">
          {flags.map((flag) => (
            <li key={flag} className="rounded-full border-2 border-ink bg-cream px-3 py-1 text-sm font-bold">
              {t.flags[flag]}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onEdit} className="btn bg-cream">{t.results.edit}</button>
        <button type="button" onClick={onReset} className="btn bg-hotpink">{t.results.again}</button>
      </div>
    </section>
  )
}
