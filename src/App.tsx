import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import type { Property } from './lib/types'
import { DEFAULT_WEIGHTS, score, type Weights } from './lib/score'
import { defaultsFor, type Inputs } from './lib/model'
import { MapPage } from './pages/MapPage'
import { Memo } from './pages/Memo'
import { About } from './pages/About'
const PropertyPage = lazy(() => import('./pages/PropertyPage'))

export type Scored = Property & { s: ReturnType<typeof score> }

export default function App() {
  const [data, setData] = useState<Property[]>()
  const [error, setError] = useState(false)
  const [hash, setHash] = useState(location.hash)
  const [weights, setWeights] = useState<Weights>(DEFAULT_WEIGHTS)
  const [inputs, setInputs] = useState<Record<string, Inputs>>({})
  useEffect(() => {
    fetch('./data.json').then((r) => r.json()).then(setData).catch(() => setError(true))
    const on = () => { setHash(location.hash); window.scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const all = useMemo<Scored[]>(() => (data ?? []).map((p) => ({ ...p, s: score(p, weights) })).sort((a, b) => b.s.total - a.s.total), [data, weights])

  if (error) return <p className="center">Could not load the property data.</p>
  if (!data) return <p className="center">Loading properties...</p>

  const [, page, id] = hash.split('/')
  const p = all.find((x) => x.id === id)
  if (page === 'about') return <About count={all.length} />
  if (p) {
    const i = inputs[p.id] ?? defaultsFor(p)
    if (page === 'memo') return <Memo p={p} i={i} />
    return (
      <Suspense fallback={<p className="center">Loading 3D...</p>}>
        <PropertyPage key={p.id} p={p} i={i} onChange={(n) => setInputs((m) => ({ ...m, [p.id]: n }))} />
      </Suspense>
    )
  }
  return <MapPage all={all} weights={weights} onWeights={setWeights} />
}
