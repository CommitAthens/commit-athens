import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useShop } from '../shop'
import Price from '../Price'

export default function Checkout() {
  const { kind, cart, cartTotal, completeOrder } = useShop()
  const navigate = useNavigate()
  const [address, setAddress] = useState('')
  const [paying, setPaying] = useState(false)

  if (!kind) return null
  if (cart.length === 0 && !paying) return <Navigate to="/cart" replace />

  async function pay(event: FormEvent) {
    event.preventDefault()
    if (!kind) return
    setPaying(true)
    const order = await api.placeOrder({ kindId: kind.id, items: cart, address: address.trim() })
    completeOrder(order)
    navigate('/delivery', { replace: true })
  }

  return (
    <form onSubmit={pay} className="checkout">
      <h1>Checkout</h1>

      <section className="card">
        <h2>Your order</h2>
        <ul className="receipt">
          {cart.map(({ product, qty }) => (
            <li key={product.id}>
              <span>
                {product.name} × {qty}
              </span>
              <Price amount={product.price * qty} />
            </li>
          ))}
          <li className="receipt-total">
            <span>Total</span>
            <Price amount={cartTotal} />
          </li>
        </ul>
      </section>

      <section className="card">
        <h2>Where should we bring it?</h2>
        <input
          required
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder={kind.addressHint}
          aria-label="Delivery address"
        />
      </section>

      <section className="card">
        <h2>Payment</h2>
        <p className="muted">
          {kind.name}s pay in {kind.currency.many}. No cards, no cash.
        </p>
      </section>

      <button className="primary large" disabled={paying}>
        {paying ? 'Paying…' : (
          <>
            Pay <Price amount={cartTotal} />
          </>
        )}
      </button>
    </form>
  )
}
