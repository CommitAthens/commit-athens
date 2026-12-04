const LINK = 'rounded-full border-2 border-ink px-4 py-2 text-sm font-extrabold hover:bg-lime lg:py-1.5'

export default function SongCard({ song, lang, t }) {
  return (
    <div className="card bg-violet-200 p-5 text-center lg:p-4">
      <p className="text-sm font-extrabold uppercase">{t.song}</p>
      <p className="mt-3 text-5xl short:hidden" aria-hidden="true">🎧</p>
      <p className="mt-2 text-2xl font-extrabold break-words">{song.title}</p>
      <p className="font-bold opacity-70">{song.artist}</p>
      <p className="mt-2 font-medium italic">{song.vibe[lang]}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <a href={song.listenUrl} target="_blank" rel="noreferrer" className={`${LINK} bg-white`}>
          {t.listen} ▶
        </a>
        <a href={song.lyricsUrl} target="_blank" rel="noreferrer" className={`${LINK} bg-hotpink`}>
          {t.lyrics} 📝
        </a>
      </div>
    </div>
  )
}
