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

export type Currency = {
  name: string
  one: string
  many: string
  /** Write the unit right after the number, like "20km". */
  joined?: boolean
}

export type Kind = {
  id: string
  name: string
  /** How the customer says what they are, like "I'm a monkey". */
  iAm: string
  /** Name for all customers of this kind, like "Monkeys". */
  plural: string
  photo: string
  tagline: string
  currency: Currency
  addressHint: string
  theme: Theme
}

export type Product = {
  id: string
  kindId: string
  name: string
  photo: string
  description: string
  price: number
}

export type CartItem = { product: Product; qty: number }

export type DeliveryOption = {
  id: string
  name: string
  description: string
  fee: number
  eta: string
  fast: boolean
}

export type Order = {
  id: string
  kindId: string
  items: CartItem[]
  subtotal: number
  deliveryFee: number
  total: number
  address: string
  delivery: { name: string; fast: boolean; photo: string; message: string; eta: string }
}
