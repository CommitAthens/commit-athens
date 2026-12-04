import { Link } from 'react-router-dom'
import { useShop } from '../shop'
import Price from '../Price'
import Photo from '../Photo'
import QtyStepper from '../QtyStepper'

export default function Cart() {
  const { cart, cartTotal, setQty } = useShop()

  if (cart.length === 0) {
    return (
      <div className="empty">
        <Photo src="/photos/empty-cart.jpg" alt="A shopping cart abandoned in a stream" className="photo-hero" />
        <h1>Your cart is empty</h1>
        <Link to="/" className="button primary">
          Back to the store
        </Link>
      </div>
    )
  }

  return (
    <>
      <h1>Your cart</h1>
      <ul className="lines">
        {cart.map(({ product, qty }) => (
          <li key={product.id} className="card line">
            <Photo src={product.photo} alt="" className="photo-thumb" />
            <div className="line-name">
              <strong>{product.name}</strong>
              <span className="muted small">
                <Price amount={product.price} /> each
              </span>
            </div>
            <QtyStepper product={product} />
            <Price amount={product.price * qty} />
            <button className="link" onClick={() => setQty(product, 0)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="summary">
        <span>
          Subtotal <Price amount={cartTotal} />
        </span>
        <Link to="/checkout" className="button primary">
          Checkout
        </Link>
      </div>
    </>
  )
}
