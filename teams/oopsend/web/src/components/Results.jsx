import MemeCard from './MemeCard.jsx'
import SongCard from './SongCard.jsx'
import ExReaction from './ExReaction.jsx'
import { MEMES, ORIGINAL_LINES, REACTIONS, SONGS } from '../lib/extras.js'

// Σε κινητό και tablet όλα είναι σε μία στήλη. Σε PC γίνονται τρεις στήλες που χωράνε σε μία οθόνη.
const COLUMN = 'flex min-w-0 flex-col gap-4 lg:min-h-0 lg:gap-3'

export default function Results({ t, lang, result, message, onEdit, onReset }) {
  const { regret, cryingHours, tier, emoji, picks, flags } = result
  const meme = MEMES[tier][picks.meme]

  return (
    <section className="flex animate-pop flex-col gap-4 lg:grid lg:h-full lg:grid-cols-3 lg:grid-rows-[minmax(0,1fr)] lg:gap-5">
      <div className={`${COLUMN} lg:justify-center`}>
        <p className="ml-auto max-w-[85%] shrink-0 rounded-3xl rounded-br-md border-3 border-ink bg-grape px-4 py-3 font-bold break-words whitespace-pre-wrap text-white lg:py-2">
          <span className="lg:line-clamp-2">{message.trim()}</span>
        </p>

        <div className="card p-5 text-center sm:p-6 lg:p-4">
          <p className="text-5xl sm:text-6xl lg:text-4xl short:hidden" aria-hidden="true">{emoji}</p>
          <h2 className="mt-2 text-2xl font-extrabold lg:text-xl short:mt-0">{t.verdicts[tier]}</h2>
          <p className="mt-3 text-6xl font-extrabold tracking-tighter sm:text-7xl lg:mt-1 lg:text-6xl short:text-5xl">
            {regret}%
          </p>
          <p className="font-extrabold uppercase lg:text-sm">{t.results.regret}</p>
          <div className="mt-3 h-5 overflow-hidden rounded-full border-3 border-ink bg-white lg:mt-2 lg:h-4">
            <div className="h-full bg-hotpink" style={{ width: `${regret}%` }} />
          </div>
        </div>

        {/* Σε tablet οι δύο κάρτες μπαίνουν δίπλα δίπλα */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:gap-3">
          <div className="card flex items-center justify-between gap-4 bg-sky p-5 sm:flex-col-reverse sm:justify-center sm:gap-2 sm:text-center lg:flex-row lg:justify-between lg:p-3 lg:text-left">
            <div>
              <p className="text-sm font-extrabold uppercase">{t.results.cryingTime}</p>
              <p className="text-3xl font-extrabold min-[360px]:text-4xl lg:text-2xl">
                {cryingHours.toLocaleString(t.locale)} {t.results.hours}
              </p>
            </div>
            <span className="text-5xl lg:text-3xl" aria-hidden="true">😭</span>
          </div>

          <div className="card flex -rotate-1 flex-col justify-center bg-lime p-5 lg:p-3">
            <p className="text-sm font-extrabold uppercase">{t.results.roast}</p>
            <p className="mt-1 text-lg font-extrabold min-[360px]:text-xl sm:text-lg short:text-base">
              {t.roasts[tier][picks.roast]}
            </p>
          </div>
        </div>
      </div>

      <div className={COLUMN}>
        <ExReaction reaction={REACTIONS[tier][picks.reaction]} lang={lang} title={t.results.reaction} />
        <MemeCard key={meme.url} meme={meme} lang={lang} title={t.results.meme} fallback={t.results.memeFallback} />
      </div>

      <div className={`${COLUMN} lg:justify-center`}>
        <SongCard song={SONGS[lang][tier][picks.song]} line={ORIGINAL_LINES[tier][picks.line][lang]} t={t.results} />

        {flags.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-2 lg:gap-1.5">
            {flags.map((flag) => (
              <li key={flag} className="rounded-full border-2 border-ink bg-cream px-3 py-1 text-sm font-bold lg:px-2 lg:py-0.5 lg:text-xs">
                {t.flags[flag]}
              </li>
            ))}
          </ul>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onEdit} className="btn bg-cream lg:py-2.5">{t.results.edit}</button>
          <button type="button" onClick={onReset} className="btn bg-hotpink lg:py-2.5">{t.results.again}</button>
        </div>
      </div>
    </section>
  )
}
