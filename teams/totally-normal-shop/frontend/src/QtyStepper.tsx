import { useShop } from './shop'
import type { Product } from './types'

export default function QtyStepper({ product, label }: { product: Product; label?: string }) {
  const { qtyOf, setQty } = useShop()
  const qty = qtyOf(product.id)

  if (qty === 0 && label) {
    return (
      <button type="button" className="add" onClick={() => setQty(product, 1)}>
        {label}
      </button>
    )
  }

  return (
    <div className="stepper">
      <button type="button" onClick={() => setQty(product, qty - 1)} aria-label={`Remove one ${product.name}`}>
        −
      </button>
      <span>{qty}</span>
      <button type="button" onClick={() => setQty(product, qty + 1)} aria-label={`Add one ${product.name}`}>
        +
      </button>
    </div>
  )
}
