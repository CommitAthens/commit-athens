import { useShop } from './shop'

export default function Price({ amount }: { amount: number }) {
  const { kind } = useShop()
  if (!kind) return null
  const { one, many, joined } = kind.currency
  return (
    <span className="price">
      {amount}
      {joined ? '' : ' '}
      {amount === 1 ? one : many}
    </span>
  )
}
