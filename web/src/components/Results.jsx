import MemeCard from './MemeCard.jsx'
import SongList from './SongList.jsx'
import { MEMES, SONGS } from '../lib/extras.js'

export default function Results({ t, lang, result, message, onEdit, onReset }) {
  const { regret, cryingHours, tier, emoji, roastIndex, memeIndex, flags } = result
  const meme = MEMES[tier][memeIndex % MEMES[tier].length]

  return (
    <section className="flex animate-pop flex-col gap-4">
      <p className="ml-auto max-w-[85%] rounded-3xl rounded-br-md border-3 border-ink bg-grape px-4 py-3 font-bold break-words whitespace-pre-wrap text-white">
        {message.trim()}
      </p>

      <div className="card p-5 text-center sm:p-6">
        <p className="text-5xl sm:text-6xl" aria-hidden="true">{emoji}</p>
        <h2 className="mt-2 text-2xl font-extrabold">{t.verdicts[tier]}</h2>
        <p className="mt-3 text-6xl font-extrabold tracking-tighter sm:text-7xl">{regret}%</p>
        <p className="font-extrabold uppercase">{t.results.regret}</p>
        <div className="mt-3 h-5 overflow-hidden rounded-full border-3 border-ink bg-white">
          <div className="h-full bg-hotpink" style={{ width: `${regret}%` }} />
        </div>
      </div>

      {/* Από tablet και πάνω οι δύο κάρτες μπαίνουν δίπλα δίπλα */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card flex items-center justify-between gap-4 bg-sky p-5 sm:flex-col-reverse sm:justify-center sm:gap-2 sm:text-center">
          <div>
            <p className="text-sm font-extrabold uppercase">{t.results.cryingTime}</p>
            <p className="text-3xl font-extrabold min-[360px]:text-4xl">
              {cryingHours.toLocaleString(t.locale)} {t.results.hours}
            </p>
          </div>
          <span className="text-5xl" aria-hidden="true">😭</span>
        </div>

        <div className="card flex -rotate-1 flex-col justify-center bg-lime p-5">
          <p className="text-sm font-extrabold uppercase">{t.results.roast}</p>
          <p className="mt-1 text-lg font-extrabold min-[360px]:text-xl sm:text-lg">{t.roasts[tier][roastIndex]}</p>
        </div>
      </div>

      <MemeCard key={meme.url} meme={meme} lang={lang} title={t.results.meme} fallback={t.results.memeFallback} />

      <SongList songs={SONGS[lang][tier]} title={t.results.songs} listen={t.results.listen} />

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
