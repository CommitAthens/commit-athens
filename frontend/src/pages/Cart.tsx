import { Link } from 'react-router-dom'
import { useShop } from '../shop'
import Price from '../Price'
import Meme from '../Meme'
import QtyStepper from '../QtyStepper'

export default function Cart() {
  const { cart, cartTotal, setQty } = useShop()

  if (cart.length === 0) {
    return (
      <div className="empty">
        <Meme query="empty shopping cart" image="https://i.imgflip.com/1c1uej.jpg" top="Such empty" bottom="Much nothing" className="meme-hero" />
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
            <Meme query={product.meme} image={product.image} className="meme-thumb" />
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
          Total <Price amount={cartTotal} />
        </span>
        <Link to="/checkout" className="button primary">
          Checkout
        </Link>
      </div>
    </>
  )
}
