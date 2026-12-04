import { useShop } from './shop'
import type { Product } from './types'

export default function QtyStepper({ product }: { product: Product }) {
  const { qtyOf, setQty } = useShop()
  const qty = qtyOf(product.id)

  if (qty === 0) {
    return (
      <button className="primary" onClick={() => setQty(product, 1)}>
        Add to cart
      </button>
    )
  }

  return (
    <div className="stepper">
      <button onClick={() => setQty(product, qty - 1)} aria-label={`Remove one ${product.name}`}>
        −
      </button>
      <span>{qty}</span>
      <button onClick={() => setQty(product, qty + 1)} aria-label={`Add one ${product.name}`}>
        +
      </button>
    </div>
  )
}
