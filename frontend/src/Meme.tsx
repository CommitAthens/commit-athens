import { useEffect, useState } from 'react'
import { cachedMeme, findMeme } from './giphy'

type Props = { query: string; top?: string; bottom?: string; className?: string }

// A meme GIF with optional top and bottom captions, image-macro style.
export default function Meme({ query, top, bottom, className = '' }: Props) {
  const [found, setFound] = useState<{ query: string; url: string | null } | null>(null)
  const url = found?.query === query ? found.url : cachedMeme(query)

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
      {url ? <img src={url} alt={query} loading="lazy" /> : <span className="meme-missing">{query}</span>}
      {top && <span className="meme-text meme-top">{top}</span>}
      {bottom && <span className="meme-text meme-bottom">{bottom}</span>}
    </div>
  )
}
