// Turns raw parcels into public/data.json (no owner names or mailing addresses) and public/b/<id>.json (3D buildings).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { ownerType, outOfState } from '../src/lib/owner.ts'
import { miles, inRing, centroid } from '../src/lib/geo.ts'

const raw = JSON.parse(readFileSync('data/raw/parcels.json'))
const post = async (url, params) => {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, params ? { method: 'POST', headers: { 'User-Agent': 'portfolio-project' }, body: new URLSearchParams(params), signal: AbortSignal.timeout(120000) } : { headers: { 'User-Agent': 'portfolio-project' }, signal: AbortSignal.timeout(120000) })
      const j = await r.json(); if (!j.error) return j
    } catch {}
    await new Promise((s) => setTimeout(s, 5000))
  }
  throw new Error('failed ' + url)
}

// Census 2020 tract populations (Massachusetts)
const tr = await post('https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2020/MapServer/6/query', { where: "STATE='25'", outFields: 'POP100,CENTLAT,CENTLON', returnGeometry: 'false', f: 'json' })
const tracts = tr.features.map((f) => [+f.attributes.CENTLAT, +f.attributes.CENTLON, f.attributes.POP100])
// Highway exits from OpenStreetMap
const osm = await post('https://overpass-api.de/api/interpreter', { data: '[out:json][timeout:60];node["highway"="motorway_junction"](42.3,-71.4,42.75,-70.75);out;' })
const exits = osm.elements.map((e) => [e.lat, e.lon])
console.log('tracts', tracts.length, 'exits', exits.length)

// Merge records sharing a parcel (condo units)
const groups = new Map()
for (const f of raw) { const k = f.attributes.LOC_ID; groups.set(k, [...(groups.get(k) ?? []), f]) }
const names = new Map()
for (const fs of groups.values()) { const n = fs[0].attributes.OWNER1.trim().toUpperCase(); names.set(n, (names.get(n) ?? 0) + 1) }

const props = []
for (const fs of groups.values()) {
  const a = fs[0].attributes, ring = fs[0].geometry?.rings?.[0]
  if (!ring) continue
  const type = ownerType(a.OWNER1)
  if (type === 'Public/utility') continue
  const sf = Math.max(...fs.map((f) => f.attributes.BLD_AREA))
  const [lng, lat] = centroid(ring)
  const d = String(a.LS_DATE ?? '')
  const year = d.length === 8 && +d.slice(0, 4) > 1900 ? +d.slice(0, 4) : null
  props.push({
    id: a.LOC_ID.replace(/[^A-Za-z0-9_-]/g, ''),
    addr: a.SITE_ADDR.replace(/\s+/g, ' ').trim(), town: a.CITY, lat: +lat.toFixed(6), lng: +lng.toFixed(6),
    sf, yearBuilt: a.YEAR_BUILT || null, acres: a.LOT_SIZE || null, stories: parseFloat(a.STORIES) || null, use: String(a.USE_CODE),
    assessed: a.TOTAL_VAL, fy: a.FY, lastSaleYear: year, nominalSale: (a.LS_PRICE ?? 0) <= 100,
    ownerType: type, ownerProps: names.get(a.OWNER1.trim().toUpperCase()), outOfState: outOfState(a.OWN_STATE, a.OWN_ZIP),
    pop10: tracts.reduce((s, [y, x, p]) => (miles(lat, lng, y, x) <= 10 ? s + p : s), 0),
    exitMi: +Math.min(...exits.map(([y, x]) => miles(lat, lng, y, x))).toFixed(2),
    ring: ring.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]),
  })
}
console.log('properties', props.length)

// Real building outlines around each parcel
const B = 'https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Building_Structures/FeatureServer/0/query'
mkdirSync('public/b', { recursive: true })
const queue = [...props]; let n = 0, miss = 0
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let p; (p = queue.pop()); ) {
    const file = `public/b/${p.id}.json`
    if (!existsSync(file)) {
      const xs = p.ring.map((q) => q[0]), ys = p.ring.map((q) => q[1]), m = 0.0009
      try {
        const j = await post(B, { where: '1=1', geometry: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m].join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', geometryPrecision: '6', outFields: 'AREA_SQ_FT', resultRecordCount: '250', f: 'json' })
        const bs = j.features.map((f) => f.geometry.rings[0]).filter((r) => r.length > 3).map((r) => ({ t: inRing(...centroid(r), p.ring) ? 1 : 0, r }))
        writeFileSync(file, JSON.stringify(bs))
      } catch { miss++ }
    }
    if (++n % 100 === 0) console.log('buildings', n)
  }
}))
console.log('building files missing', miss)
writeFileSync('public/data.json', JSON.stringify(props))
