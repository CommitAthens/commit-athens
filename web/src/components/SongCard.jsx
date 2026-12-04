const LINK = 'rounded-full border-2 border-ink px-4 py-2 text-sm font-extrabold hover:bg-lime lg:py-1'

export default function SongCard({ song, line, t }) {
  return (
    <div className="card bg-violet-200 p-5 text-center lg:p-3">
      <p className="text-sm font-extrabold uppercase">{t.song}</p>
      <p className="mt-2 text-xl font-extrabold break-words short:mt-1 short:text-base">{song.title}</p>
      <p className="font-bold opacity-70 short:text-xs">{song.artist}</p>

      <figure className="mt-3 lg:mt-2">
        <blockquote className="font-bold whitespace-pre-line italic lg:text-sm">“{line}”</blockquote>
        <figcaption className="mt-1 text-xs font-bold opacity-60">{t.originalLine}</figcaption>
      </figure>

      <iframe
        key={song.playerUrl}
        src={song.playerUrl}
        title={`${song.artist} - ${song.title}`}
        height="175"
        allow="autoplay *; encrypted-media *"
        sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-top-navigation-by-user-activation"
        className="mt-3 w-full rounded-xl lg:mt-2"
      />

      <div className="mt-3 flex flex-wrap justify-center gap-2 lg:mt-2">
        <a href={song.listenUrl} target="_blank" rel="noreferrer" className={`${LINK} bg-white short:hidden`}>
          {t.listen} ▶
        </a>
        <a href={song.lyricsUrl} target="_blank" rel="noreferrer" className={`${LINK} bg-hotpink`}>
          {t.lyrics} 📝
        </a>
      </div>
    </div>
  )
}
