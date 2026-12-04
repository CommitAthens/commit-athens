import type { SoundName } from './sounds'

// Colours for one persona's storefront. Applied as CSS variables (camelCase -> --kebab-case).
export type Theme = {
  surface: string
  surfaceLow: string
  card: string
  text: string
  muted: string
  line: string
  primary: string
  onPrimary: string
  primaryHover: string
  headerBg: string
  headerText: string
  headerMuted: string
  heroBg: string
  heroText: string
  heroTitle: string
  heroChipBg: string
  heroChipText: string
  ctaBg: string
  ctaText: string
  heroNote: string
  productBg: string
  productBgAlt: string
  productText: string
  productMuted: string
  productPrice: string
  badgeBg: string
  badgeText: string
  addBg: string
  addText: string
  addHover: string
  payBg: string
  payText: string
  shadow: string
}

export type Currency = { name: string; one: string; many: string }

export type Kind = {
  id: string
  /** The customer, like "Gary the Gorilla". */
  persona: string
  /** Their storefront, like "Jungle Pop Paradise". */
  storeName: string
  photo: string
  /** Material Symbols icon names. */
  icon: string
  cartIcon: string
  currency: Currency
  /** Starting balance in their currency. */
  wallet: number
  walletLabel: string
  hero: { chip: string; title: string; subtitle: string; cta: string; note: string; caption: string }
  catalogTitle: string
  currencyNote: string
  addLabel: string
  basketName: string
  emptyBasket: string
  payLabel: string
  searchHint: string
  addressHint: string
  /** Sound played when a button is clicked. The sounds are in src/sounds.ts. */
  sound: SoundName
  /** Emoji that burst out of buttons when clicked. */
  effects: string[]
  /** The animated background behind the storefront. */
  scene: {
    /** Up to four big pieces of scenery, placed around the edges. */
    scenery: string[]
    /** Small things drifting down the page. */
    floaters: string[]
    /** A character that crosses the screen every now and then. */
    flyer: string
    flyerMove: 'swing' | 'fly' | 'drive'
    /** Mirror the flyer so it faces the way it moves. */
    flyerFlip: boolean
  }
  /** Shrinks the whole shop for very small customers: 0.4 draws everything at 40% size. */
  scale?: number
  /** "row" puts the photo beside the text, like a parts catalogue. */
  layout: 'grid' | 'row'
  theme: Theme
}

export type Product = {
  id: string
  kindId: string
  name: string
  tag: string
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
