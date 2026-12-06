import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useShop } from '../shop'
import type { Product } from '../types'
import Icon from '../Icon'
import Price from '../Price'
import Photo from '../Photo'
import QtyStepper from '../QtyStepper'

export default function Store() {
  const { kind, cart, cartTotal, balance, search, setQty } = useShop()
  const [loaded, setLoaded] = useState<{ kindId: string; products: Product[] } | null>(null)

  const kindId = kind?.id
  useEffect(() => {
    if (kindId) api.getProducts(kindId).then((products) => setLoaded({ kindId, products }))
  }, [kindId])

  if (!kind) return null

  const products = loaded?.kindId === kind.id ? loaded.products : null
  const wanted = search.trim().toLowerCase()
  const shown = products?.filter((product) =>
    `${product.name} ${product.tag} ${product.description}`.toLowerCase().includes(wanted),
  )

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="chip">{kind.hero.chip}</span>
          <h1>{kind.hero.title}</h1>
          <p>{kind.hero.subtitle}</p>
          <div className="hero-actions">
            <a href="#catalog" className="cta">
              {kind.hero.cta}
            </a>
            <span className="hero-note">{kind.hero.note}</span>
          </div>
        </div>
        <div className="portrait">
          <img src={kind.photo} alt={kind.persona} />
          <span>{kind.hero.caption}</span>
        </div>
      </section>

      <section id="catalog" className="catalog">
        <div className="catalog-head">
          <h2>{kind.catalogTitle}</h2>
          <span className="mono">{kind.currencyNote}</span>
        </div>
        {!shown && <p className="muted">Loading…</p>}
        {shown?.length === 0 && <p className="muted">Nothing matches “{search}”. Regrettable.</p>}
        <div className={`products ${kind.layout}`}>
          {shown?.map((product) => (
            <article key={product.id} className="product">
              <div className="product-photo">
                <Photo src={product.photo} alt={product.name} />
                <span className="tag">{product.tag}</span>
              </div>
              <div className="product-body">
                <div>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                </div>
                <div className="product-buy">
                  <Price amount={product.price} />
                  <QtyStepper product={product} label={kind.addLabel} />
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="basket" aria-label={kind.basketName}>
        <div className="basket-items">
          <h2>
            <Icon name={kind.cartIcon} /> {kind.basketName}
          </h2>
          <ul>
            {cart.length === 0 && <li className="muted">{kind.emptyBasket}</li>}
            {cart.map(({ product, qty }) => (
              <li key={product.id} className="basket-chip">
                {qty}× {product.name} (<Price amount={product.price * qty} />)
                <button type="button" onClick={() => setQty(product, 0)} aria-label={`Remove ${product.name}`}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="basket-total">
          <div>
            <span className="label">Basket Total</span>
            <Price amount={cartTotal} />
            <span className="muted small">
              <Price amount={Math.max(0, balance - cartTotal)} /> left
            </span>
          </div>
          {cart.length > 0 && (
            <Link to="/checkout" className="pay">
              Checkout
            </Link>
          )}
        </div>
      </section>
    </>
  )
}
