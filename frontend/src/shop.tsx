import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { CartItem, Kind, Order, Product } from './types'

const STORAGE_KEY = 'animal-shopping-v7'

type State = { kind: Kind | null; cart: CartItem[]; order: Order | null; wallets: Record<string, number>; muted: boolean }

type Shop = State & {
  cartCount: number
  cartTotal: number
  /** What the current customer has left to spend. */
  balance: number
  search: string
  setSearch(search: string): void
  chooseKind(kind: Kind): void
  /** Replace the saved copy of the current persona with fresh data from the API. */
  refreshKind(kinds: Kind[]): void
  toggleMuted(): void
  /** Back to the "who are you?" picker. Wallets are kept. */
  leaveShop(): void
  setQty(product: Product, qty: number): void
  qtyOf(productId: string): number
  completeOrder(order: Order): void
}

const empty: State = { kind: null, cart: [], order: null, wallets: {}, muted: false }

function load(): State {
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') }
  } catch {
    return empty
  }
}

const ShopContext = createContext<Shop | null>(null)

export function ShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load)
  const [search, setSearch] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [state])

  // Each kind brings its own shop theme; apply it as CSS variables.
  const theme = state.kind?.theme
  useEffect(() => {
    const root = document.documentElement
    const names = Object.keys(theme ?? {}).map((key) => `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`)
    names.forEach((name, i) => root.style.setProperty(name, Object.values(theme ?? {})[i]))
    return () => names.forEach((name) => root.style.removeProperty(name))
  }, [theme])

  const walletOf = (s: State, kind: Kind) => s.wallets[kind.id] ?? kind.wallet

  const shop: Shop = {
    ...state,
    cartCount: state.cart.reduce((sum, item) => sum + item.qty, 0),
    cartTotal: state.cart.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    balance: state.kind ? walletOf(state, state.kind) : 0,
    search,
    setSearch,
    chooseKind: (kind) => {
      setSearch('')
      setState((s) => (s.kind?.id === kind.id ? s : { ...s, kind, cart: [], order: null }))
    },
    refreshKind: (kinds) =>
      setState((s) => {
        const fresh = kinds.find((k) => k.id === s.kind?.id)
        return fresh ? { ...s, kind: fresh } : s
      }),
    toggleMuted: () => setState((s) => ({ ...s, muted: !s.muted })),
    leaveShop: () => {
      setSearch('')
      setState((s) => ({ ...s, kind: null, cart: [], order: null }))
    },
    qtyOf: (productId) => state.cart.find((item) => item.product.id === productId)?.qty ?? 0,
    setQty: (product, qty) =>
      setState((s) => {
        const others = s.cart.filter((item) => item.product.id !== product.id)
        const exists = others.length !== s.cart.length
        if (qty <= 0) return { ...s, cart: others }
        if (!exists) return { ...s, cart: [...s.cart, { product, qty }] }
        return { ...s, cart: s.cart.map((item) => (item.product.id === product.id ? { product, qty } : item)) }
      }),
    completeOrder: (order) =>
      setState((s) => {
        if (!s.kind) return s
        return { ...s, cart: [], order, wallets: { ...s.wallets, [s.kind.id]: walletOf(s, s.kind) - order.total } }
      }),
  }

  return <ShopContext.Provider value={shop}>{children}</ShopContext.Provider>
}

export function useShop() {
  const shop = useContext(ShopContext)
  if (!shop) throw new Error('useShop must be used inside ShopProvider')
  return shop
}
