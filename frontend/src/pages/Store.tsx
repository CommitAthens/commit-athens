import { useEffect, useState } from 'react'
import { api } from '../api'
import { useShop } from '../shop'
import type { Product } from '../types'
import Price from '../Price'
import Photo from '../Photo'
import QtyStepper from '../QtyStepper'

export default function Store() {
  const { kind } = useShop()
  const [products, setProducts] = useState<Product[] | null>(null)

  useEffect(() => {
    if (kind) api.getProducts(kind.id).then(setProducts)
  }, [kind])

  if (!kind) return null

  return (
    <>
      <h1>The {kind.name} Store</h1>
      <p className="muted">
        {kind.tagline}. All prices in {kind.currency.name.toLowerCase()}.
      </p>
      {!products && <p className="muted">Loading…</p>}
      <div className="products">
        {products?.map((product) => (
          <article key={product.id} className="card product">
            <Photo src={product.photo} alt={product.name} />
            <strong>{product.name}</strong>
            <span className="muted small">{product.description}</span>
            <Price amount={product.price} />
            <QtyStepper product={product} />
          </article>
        ))}
      </div>
    </>
  )
}
