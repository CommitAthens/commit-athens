import { Link } from 'react-router-dom'
import { useShop } from '../shop'
import Icon from '../Icon'
import Price from '../Price'
import Photo from '../Photo'
import QtyStepper from '../QtyStepper'

export default function Cart() {
  const { kind, cart, cartTotal, balance, setQty } = useShop()
  if (!kind) return null

  if (cart.length === 0) {
    return (
      <section className="panel empty">
        <Photo src="/photos/empty-cart.webp" alt="A shopping cart abandoned in a stream" className="photo-hero" />
        <h1>{kind.basketName}</h1>
        <p className="muted">{kind.emptyBasket}</p>
        <Link to="/" className="pay">
          Back To The Shop
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <h1>
        <Icon name={kind.cartIcon} /> {kind.basketName}
      </h1>
      <ul className="lines">
        {cart.map(({ product, qty }) => (
          <li key={product.id} className="line">
            <Photo src={product.photo} alt="" className="photo-thumb" />
            <div className="line-name">
              <strong>{product.name}</strong>
              <span className="muted small">
                <Price amount={product.price} /> each
              </span>
            </div>
            <QtyStepper product={product} />
            <Price amount={product.price * qty} />
            <button type="button" className="link" onClick={() => setQty(product, 0)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <div className="basket-total">
        <div>
          <span className="label">Basket Total</span>
          <Price amount={cartTotal} />
          <span className="muted small">
            <Price amount={Math.max(0, balance - cartTotal)} /> left
          </span>
        </div>
        <Link to="/checkout" className="pay">
          Checkout
        </Link>
      </div>
    </section>
  )
}
