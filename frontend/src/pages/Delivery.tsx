import { Link, Navigate } from 'react-router-dom'
import { useShop } from '../shop'
import Price from '../Price'
import Meme from '../Meme'

export default function Delivery() {
  const { order } = useShop()

  if (!order) return <Navigate to="/" replace />

  return (
    <div className="delivery">
      <Meme query={order.delivery.meme} image={order.delivery.image} top="Order placed" bottom="On my way" className="meme-hero" />
      <h1>{order.delivery.message}</h1>
      <p className="muted">
        Heading to <strong>{order.address}</strong>, {order.delivery.eta}.
      </p>

      <section className="card">
        <h2>Order #{order.id}</h2>
        <ul className="receipt">
          {order.items.map(({ product, qty }) => (
            <li key={product.id}>
              <span>
                {product.name} × {qty}
              </span>
              <Price amount={product.price * qty} />
            </li>
          ))}
          <li className="receipt-total">
            <span>Paid</span>
            <Price amount={order.total} />
          </li>
        </ul>
      </section>

      <Link to="/" className="button primary">
        Keep shopping
      </Link>
    </div>
  )
}
