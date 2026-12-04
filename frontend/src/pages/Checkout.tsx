import { useEffect, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useShop } from '../shop'
import type { DeliveryOption } from '../types'
import Price from '../Price'

export default function Checkout() {
  const { kind, cart, cartTotal, balance, completeOrder } = useShop()
  const navigate = useNavigate()
  // Each persona's usual address is filled in already; they can still change it.
  const [address, setAddress] = useState(kind?.addressHint ?? '')
  const [options, setOptions] = useState<DeliveryOption[] | null>(null)
  const [deliveryId, setDeliveryId] = useState('standard')
  const [paying, setPaying] = useState(false)

  const kindId = kind?.id
  useEffect(() => {
    if (kindId) api.getDeliveryOptions(kindId).then(setOptions)
  }, [kindId])

  if (!kind) return null
  if (cart.length === 0 && !paying) return <Navigate to="/cart" replace />

  const delivery = options?.find((option) => option.id === deliveryId) ?? options?.[0]
  const total = cartTotal + (delivery?.fee ?? 0)
  const short = total - balance

  async function pay(event: FormEvent) {
    event.preventDefault()
    if (!kind || !delivery || short > 0) return
    setPaying(true)
    const order = await api.placeOrder({ kindId: kind.id, items: cart, address: address.trim(), deliveryId: delivery.id })
    completeOrder(order)
    navigate('/delivery', { replace: true })
  }

  return (
    <form onSubmit={pay} className="checkout">
      <h1>Checkout</h1>

      <section className="panel">
        <h2>Where Should We Bring It?</h2>
        <input
          required
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder={kind.addressHint}
          aria-label="Delivery address"
        />
      </section>

      <section className="panel">
        <h2>Delivery</h2>
        {!options && <p className="muted">Loading…</p>}
        <div className="options">
          {options?.map((option) => (
            <label key={option.id} className={`option ${option.id === delivery?.id ? 'selected' : ''}`}>
              <input
                type="radio"
                name="delivery"
                checked={option.id === delivery?.id}
                onChange={() => setDeliveryId(option.id)}
              />
              <span className="option-text">
                <strong>
                  {option.name}
                  {option.fast && <span className="tag">Fast</span>}
                </strong>
                <span className="muted small">{option.description}</span>
              </span>
              <Price amount={option.fee} free />
            </label>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Your Order</h2>
        <ul className="receipt">
          {cart.map(({ product, qty }) => (
            <li key={product.id}>
              <span>
                {product.name} × {qty}
              </span>
              <Price amount={product.price * qty} />
            </li>
          ))}
          {delivery && (
            <li>
              <span>Delivery ({delivery.name})</span>
              <Price amount={delivery.fee} free />
            </li>
          )}
          <li className="receipt-total">
            <span>Total</span>
            <Price amount={total} />
          </li>
          <li className="muted small">
            <span>{kind.walletLabel}</span>
            <Price amount={balance} />
          </li>
        </ul>
      </section>

      {short > 0 && (
        <p className="warning">
          You are <Price amount={short} /> short. Kindly remove something, or choose a slower delivery.
        </p>
      )}

      <button className="pay large" disabled={paying || !delivery || short > 0}>
        {paying ? (
          'Paying…'
        ) : (
          <>
            {kind.payLabel} · <Price amount={total} />
          </>
        )}
      </button>
    </form>
  )
}
