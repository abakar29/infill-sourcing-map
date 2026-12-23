import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import type { Scored } from '../App'
import { DEFAULT_WEIGHTS, type Weights } from '../lib/score'
import { num, title, tone } from '../lib/format'
import { AERIAL } from '../lib/tiles'

const SIZES = [['Any size', 0, 1e9], ['15k-40k SF', 0, 40000], ['40k-100k SF', 40000, 100000], ['100k-200k SF', 100000, 1e9]] as const

export function MapPage({ all, weights, onWeights }: { all: Scored[]; weights: Weights; onWeights: (w: Weights) => void }) {
  const [town, setTown] = useState('All towns')
  const [size, setSize] = useState(0)
  const [hover, setHover] = useState<string>()
  const [satellite, setSatellite] = useState(false)
  const [tune, setTune] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const dots = useRef(L.layerGroup())
  const base = useRef<L.TileLayer>(null)

  const [, lo, hi] = SIZES[size]
  const list = all.filter((p) => (town === 'All towns' || p.town === town) && p.sf >= lo && p.sf < hi)
  const towns = ['All towns', ...[...new Set(all.map((p) => p.town))].sort()]

  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false, preferCanvas: true }).setView([42.52, -71.1], 12)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    dots.current.addTo(m)
    map.current = m
    return () => { m.remove(); map.current = null }
  }, [])
  useEffect(() => {
    base.current?.remove()
    base.current = (satellite
      ? L.tileLayer(AERIAL, { maxZoom: 20, attribution: 'Imagery: MassGIS 2025' })
      : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'dark-tiles', attribution: '&copy; OpenStreetMap contributors' })
    ).addTo(map.current!)
  }, [satellite])
  useEffect(() => {
    dots.current.clearLayers()
    ;[...list].reverse().forEach((p) => {
      const on = p.id === hover
      L.circleMarker([p.lat, p.lng], { radius: on ? 11 : p.s.total >= 70 ? 7 : 5, color: on ? '#fff' : '#0b0f14', weight: on ? 3 : 1, fillColor: tone(p.s.total), fillOpacity: 0.95 })
        .bindTooltip(`${title(p.addr)}, ${title(p.town)}: ${p.s.total}`)
        .on('click', () => (location.hash = `#/p/${p.id}`))
        .addTo(dots.current)
    })
  }, [list, hover])

  return (
    <div className="mapwrap">
      <div ref={el} className="map" />
      <header className="bar">
        <div className="glass brand"><b>Infill Sourcing Map</b><span>Off-market industrial leads north of Boston</span></div>
        <nav>
          <button className="glass" onClick={() => setSatellite(!satellite)}>{satellite ? 'Street map' : 'Satellite'}</button>
          <button className="glass" aria-expanded={tune} onClick={() => setTune(!tune)}>Weights</button>
          <a className="glass" href="#/about">How it works</a>
        </nav>
      </header>
      {tune && (
        <div className="glass tune">
          {(['location', 'building', 'lead'] as const).map((k) => (
            <label key={k}><span>{k === 'lead' ? 'Off-market signals' : title(k)}</span>
              <input type="range" min={0} max={100} step={5} value={weights[k]} onChange={(e) => onWeights({ ...weights, [k]: +e.target.value })} />
              <em>{weights[k]}</em></label>
          ))}
          <button className="link" onClick={() => onWeights(DEFAULT_WEIGHTS)}>Reset</button>
        </div>
      )}
      <aside className="glass panel">
        <div className="stats">
          <div><b>{num(list.length)}</b><span>properties</span></div>
          <div><b>{num(list.filter((p) => p.s.lead >= 70).length)}</b><span>strong leads</span></div>
          <div><b>{num(list.filter((p) => p.s.total >= 70).length)}</b><span>score 70+</span></div>
        </div>
        <div className="filters">
          <select aria-label="Town" value={town} onChange={(e) => setTown(e.target.value)}>{towns.map((t) => <option key={t} value={t}>{title(t)}</option>)}</select>
          <select aria-label="Size" value={size} onChange={(e) => setSize(+e.target.value)}>{SIZES.map((s, i) => <option key={s[0]} value={i}>{s[0]}</option>)}</select>
        </div>
        <ol>
          {list.slice(0, 40).map((p, i) => (
            <li key={p.id}>
              <a href={`#/p/${p.id}`} onMouseEnter={() => setHover(p.id)} onMouseLeave={() => setHover(undefined)}>
                <span className="ring" style={{ '--v': p.s.total, '--c': tone(p.s.total) } as React.CSSProperties}><i>{p.s.total}</i></span>
                <span className="txt"><b>{i + 1}. {title(p.addr)}</b>
                  <small>{title(p.town)} · {num(p.sf)} SF · {p.yearBuilt ?? 'year n/a'}</small>
                  <span className="chips">{p.s.flags.slice(0, 2).map((f) => <em key={f.text}>{f.text.replace(' with one property in this set', ', single property')}</em>)}</span>
                </span>
              </a>
            </li>
          ))}
          {!list.length && <li className="muted pad">Nothing matches these filters.</li>}
          {list.length > 40 && <li className="muted pad">Showing the top 40 of {list.length}. Filter to see others.</li>}
        </ol>
      </aside>
    </div>
  )
}
