import { useState } from 'react'

export default function MemeCard({ meme, lang, title, fallback }) {
  const [failed, setFailed] = useState(false)

  return (
    <figure className="card overflow-hidden">
      <figcaption className="border-b-3 border-ink p-4">
        <p className="text-sm font-extrabold uppercase">{title}</p>
        <p className="mt-1 text-lg font-extrabold">{meme.caption[lang]}</p>
      </figcaption>
      {failed ? (
        <p className="p-6 text-center font-bold">{fallback}</p>
      ) : (
        <img
          src={meme.url}
          alt={meme.name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="max-h-80 w-full bg-ink object-contain"
        />
      )}
    </figure>
  )
}
