import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { api } from './api'
import { useShop } from './shop'
import type { Kind } from './types'
import Icon from './Icon'
import Backdrop from './Backdrop'
import ClickEffects from './ClickEffects'
import Price from './Price'
import PickKind from './pages/PickKind'
import Store from './pages/Store'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Delivery from './pages/Delivery'

export default function App() {
  const { kind, chooseKind } = useShop()
  const [kinds, setKinds] = useState<Kind[]>([])

  useEffect(() => {
    api.getKinds().then((all) => {
      setKinds(all)
      // A link like /?as=witch opens the shop as that customer.
      const wanted = all.find((k) => k.id === new URLSearchParams(location.search).get('as'))
      if (wanted) chooseKind(wanted)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!kind) {
    return (
      <div className="shell">
        <ClickEffects emoji={['⭐', '🛍️']} />
        <div className="stage">
          <PickKind kinds={kinds} />
          <Footer />
        </div>
      </div>
    )
  }

  return (
    <div className="shell">
      <Backdrop key={kind.id} scene={kind.scene} />
      <ClickEffects emoji={kind.effects} />
      {/* Small customers get a small shop: everything inside the stage is drawn at kind.scale. */}
      <div className="stage" style={{ zoom: kind.scale ?? 1 }}>
        <Header kinds={kinds} />
        <main>
          <Routes>
            <Route path="/" element={<Store />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/delivery" element={<Delivery />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </div>
  )
}

function Header({ kinds }: { kinds: Kind[] }) {
  const { kind, cartCount, balance, search, setSearch, chooseKind, leaveShop } = useShop()
  const navigate = useNavigate()
  if (!kind) return null

  return (
    <header className="header">
      <div className="header-top">
        <Link
          to="/"
          className="brand"
          title="Choose who is shopping"
          onClick={leaveShop}
        >
          <span className="brand-icon">
            <Icon name={kind.icon} />
          </span>
          <span>
            <span className="brand-name">SHOP</span>
            <span className="brand-tagline">The Unnecessarily Necessary Store</span>
          </span>
        </Link>

        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            value={search}
            placeholder={kind.searchHint}
            aria-label={kind.searchHint}
            onChange={(event) => {
              setSearch(event.target.value)
              navigate('/')
            }}
          />
        </label>

        <div className="header-right">
          <div className="wallet">
            <span className="wallet-label">{kind.walletLabel}:</span>
            <Price amount={balance} />
          </div>
          <Link to="/cart" className="cart-pill" aria-label={`${kind.basketName}, ${cartCount} items`}>
            <Icon name={kind.cartIcon} />
            {cartCount}
          </Link>
        </div>
      </div>

      <nav className="personas" aria-label="Switch customer">
        <span className="store-name">{kind.storeName}</span>
        <div className="persona-tabs">
          {kinds.map((other) => (
            <button
              type="button"
              key={other.id}
              className={other.id === kind.id ? 'active' : ''}
              aria-current={other.id === kind.id ? 'page' : undefined}
              onClick={() => {
                chooseKind(other)
                navigate('/')
              }}
            >
              {other.persona}
            </button>
          ))}
        </div>
      </nav>
    </header>
  )
}

function Footer() {
  return (
    <footer className="footer">
      Photos from Wikimedia Commons · <a href="/photos/CREDITS.md">credits</a>
    </footer>
  )
}
