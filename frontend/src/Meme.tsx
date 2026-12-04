import { useEffect, useState } from 'react'
import { cachedMeme, findMeme, hasGiphyKey } from './giphy'

type Props = { query: string; image: string; top?: string; bottom?: string; className?: string }

// A meme with optional top and bottom captions, image-macro style.
// Shows a Giphy GIF for `query` when a key is set, otherwise the meme `image`.
export default function Meme({ query, image, top, bottom, className = '' }: Props) {
  const [found, setFound] = useState<{ query: string; url: string | null } | null>(null)
  const gif = found?.query === query ? found.url : cachedMeme(query)
  const searching = hasGiphyKey && found?.query !== query && !gif
  const url = gif ?? (searching ? null : image)

  useEffect(() => {
    let current = true
    findMeme(query).then((result) => {
      if (current) setFound({ query, url: result })
    })
    return () => {
      current = false
    }
  }, [query])

  return (
    <div className={`meme ${className}`}>
      {url && <img src={url} alt={query} loading="lazy" />}
      {top && <span className="meme-text meme-top">{top}</span>}
      {bottom && <span className="meme-text meme-bottom">{bottom}</span>}
    </div>
  )
}
