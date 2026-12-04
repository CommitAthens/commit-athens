import { useShop } from './shop'

export default function Price({ amount }: { amount: number }) {
  const { kind } = useShop()
  return (
    <span className="price">
      {amount} {amount === 1 ? kind?.currency.one : kind?.currency.many}
    </span>
  )
}
