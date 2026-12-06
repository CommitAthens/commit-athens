import { Link, Navigate } from 'react-router-dom'
import { useShop } from '../shop'
import Price from '../Price'

export default function Delivery() {
  const { order, kind, balance } = useShop()

  if (!order || !kind) return <Navigate to="/" replace />

  const { delivery } = order

  return (
    <div className="delivery">
      <p className="confirmation">{delivery.message}</p>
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

      <section className="panel">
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
            <Price amount={order.deliveryFee} free />
          </li>
          <li className="receipt-total">
            <span>Paid</span>
            <Price amount={order.total} />
          </li>
          <li className="muted small">
            <span>{kind.walletLabel}</span>
            <Price amount={balance} />
          </li>
        </ul>
      </section>

      <Link to="/" className="pay">
        Keep Shopping
      </Link>
    </div>
  )
}
