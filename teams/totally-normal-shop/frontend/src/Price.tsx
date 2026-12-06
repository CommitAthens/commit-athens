import { useShop } from './shop'

export default function Price({ amount, free = false }: { amount: number; free?: boolean }) {
  const { kind } = useShop()
  if (!kind) return null
  if (free && amount === 0) return <span className="price">Free</span>
  return (
    <span className="price">
      {amount} {amount === 1 ? kind.currency.one : kind.currency.many}
    </span>
  )
}
