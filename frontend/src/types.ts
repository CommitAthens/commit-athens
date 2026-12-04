export type Theme = {
  bg: string
  card: string
  text: string
  muted: string
  line: string
  accent: string
  accentDark: string
  onAccent: string
  border: string
  radius: string
  font: string
}

export type Kind = {
  id: string
  name: string
  /** Search phrase for a meme GIF (used when a Giphy key is set). */
  meme: string
  /** Meme image shown when there is no GIF. */
  image: string
  tagline: string
  currency: { name: string; one: string; many: string }
  addressHint: string
  theme: Theme
}

export type Product = {
  id: string
  kindId: string
  name: string
  meme: string
  image: string
  description: string
  price: number
}

export type CartItem = { product: Product; qty: number }

export type Order = {
  id: string
  kindId: string
  items: CartItem[]
  total: number
  address: string
  delivery: { meme: string; image: string; message: string; eta: string }
}
