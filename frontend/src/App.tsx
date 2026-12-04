import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { useShop } from './shop'
import PickKind from './pages/PickKind'
import Store from './pages/Store'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Delivery from './pages/Delivery'

export default function App() {
  const { kind, cartCount, resetKind } = useShop()

  if (!kind)
    return (
      <>
        <PickKind />
        <Footer />
      </>
    )

  return (
    <>
      <header className="header">
        <Link to="/" className="brand">
          Animal Shopping
        </Link>
        <div className="header-right">
          <button className="link" onClick={resetKind} title="Change what you are">
            {kind.name} · change
          </button>
          <Link to="/cart" className="cart-link">
            Cart{cartCount > 0 && <span className="badge">{cartCount}</span>}
          </Link>
        </div>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<Store />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/delivery" element={<Delivery />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}

function Footer() {
  return (
    <footer className="footer muted small">
      Photos from Wikimedia Commons · <a href="/photos/CREDITS.md">credits</a>
    </footer>
  )
}
