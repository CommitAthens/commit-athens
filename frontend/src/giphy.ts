// Finds a meme GIF for a search phrase on Giphy. Results are remembered in
// localStorage so each phrase is only looked up once.
const KEY = import.meta.env.VITE_GIPHY_API_KEY as string | undefined
const CACHE_KEY = 'animal-shopping-memes'

const saved: Record<string, string> = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}')
const pending = new Map<string, Promise<string | null>>()

export const hasGiphyKey = Boolean(KEY)

export function cachedMeme(query: string): string | null {
  return saved[query] ?? null
}

export function findMeme(query: string): Promise<string | null> {
  if (saved[query]) return Promise.resolve(saved[query])
  if (!KEY) return Promise.resolve(null)

  let lookup = pending.get(query)
  if (!lookup) {
    lookup = search(query).catch(() => null)
    pending.set(query, lookup)
  }
  return lookup
}

async function search(query: string): Promise<string | null> {
  const params = new URLSearchParams({ api_key: KEY!, q: query, limit: '1', rating: 'g' })
  const response = await fetch(`https://api.giphy.com/v1/gifs/search?${params}`)
  if (!response.ok) return null
  const body = await response.json()
  const image = body.data?.[0]?.images?.fixed_height
  const url: string | null = image?.webp ?? image?.url ?? null
  if (url) {
    saved[query] = url
    localStorage.setItem(CACHE_KEY, JSON.stringify(saved))
  }
  return url
}
