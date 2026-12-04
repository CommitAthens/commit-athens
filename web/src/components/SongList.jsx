export default function SongList({ songs, title, listen }) {
  return (
    <div className="card bg-violet-200 p-5">
      <p className="text-sm font-extrabold uppercase">{title}</p>
      <ul className="mt-3 flex flex-col gap-3">
        {songs.map((song) => (
          <li key={song.url}>
            <a
              href={song.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-2xl border-3 border-ink bg-cream p-3 hover:bg-lime"
            >
              <span className="text-2xl" aria-hidden="true">🎧</span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold break-words">{song.title}</span>
                <span className="block text-sm font-bold opacity-70">{song.artist}</span>
              </span>
              <span className="text-sm font-extrabold whitespace-nowrap">{listen} ▶</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
