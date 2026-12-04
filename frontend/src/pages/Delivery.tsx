import { Link, Navigate } from 'react-router-dom'
import { useShop } from '../shop'
import Price from '../Price'

export default function Delivery() {
  const { order } = useShop()

  if (!order) return <Navigate to="/" replace />

  const { delivery } = order

  return (
    <div className="delivery">
      <h1>{delivery.message}</h1>
      <p className="muted">
        Heading to <strong>{order.address}</strong>, {delivery.eta}.
      </p>

      <div className={`track ${delivery.fast ? 'fast' : ''}`}>
        <span>Shop</span>
        <div className="road">
          <img className="courier" src={delivery.photo} alt="Your courier" />
        </div>
        <span>You</span>
      </div>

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
          <li>
            <span>
              Delivery ({delivery.name})
              {delivery.fast && <span className="tag">Fast</span>}
            </span>
            <Price amount={order.deliveryFee} />
          </li>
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
