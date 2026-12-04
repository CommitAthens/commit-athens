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
  /** Search phrase for the meme GIF that represents this. */
  meme: string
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
  delivery: { meme: string; message: string; eta: string }
}
