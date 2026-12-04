import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useShop } from '../shop'
import type { Kind } from '../types'
import Photo from '../Photo'

export default function PickKind() {
  const { chooseKind } = useShop()
  const navigate = useNavigate()
  const [kinds, setKinds] = useState<Kind[] | null>(null)

  useEffect(() => {
    api.getKinds().then(setKinds)
  }, [])

  return (
    <main className="page pick">
      <h1>Animal Shopping</h1>
      <p className="muted">First things first. What are you?</p>
      {!kinds && <p className="muted">Loading…</p>}
      <div className="kinds">
        {kinds?.map((kind) => (
          <button
            key={kind.id}
            className="kind-card"
            onClick={() => {
              chooseKind(kind)
              navigate('/')
            }}
          >
            <Photo src={kind.photo} alt={kind.name} />
            <strong>I'm a {kind.name.toLowerCase()}</strong>
            <span className="muted">{kind.tagline}</span>
            <span className="muted small">
              Pays in {kind.currency.name.toLowerCase()}
            </span>
          </button>
        ))}
      </div>
    </main>
  )
}
