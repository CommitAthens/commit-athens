import { useShop } from '../shop'
import type { Kind } from '../types'
import Photo from '../Photo'

export default function PickKind({ kinds }: { kinds: Kind[] }) {
  const { chooseKind } = useShop()

  return (
    <main className="pick">
      <span className="chip">The Unnecessarily Necessary Store</span>
      <h1>Welcome To Totally Normal Shop. Who Are You?</h1>
      <p className="muted">Kindly tell us who is shopping, so we may fetch the right nonsense.</p>
      {kinds.length === 0 && <p className="muted">Loading…</p>}
      <div className="kinds">
        {kinds.map((kind) => (
          <button type="button" key={kind.id} className="kind-card" onClick={() => chooseKind(kind)}>
            <Photo src={kind.photo} alt="" />
            <strong>{kind.persona}</strong>
            <span className="muted">{kind.storeName}</span>
            <span className="tag">Pays in {kind.currency.name}</span>
          </button>
        ))}
      </div>
    </main>
  )
}
