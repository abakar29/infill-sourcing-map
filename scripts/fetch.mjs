// Downloads industrial parcels (with shapes) from MassGIS into data/raw/parcels.json (git-ignored).
// The server only answers quickly for map-area queries, so we walk a grid of tiles.
import { writeFileSync } from 'node:fs'
const U = 'https://services1.arcgis.com/hGdibHYSPO59RG1h/arcgis/rest/services/Massachusetts_Property_Tax_Parcels/FeatureServer/0/query'
const TOWNS = new Set(['WAKEFIELD','WOBURN','READING','STONEHAM','MELROSE','SAUGUS','LYNNFIELD','PEABODY','BURLINGTON','WILMINGTON','NORTH READING','MALDEN'])
const BOX = { w: -71.25, s: 42.40, e: -70.89, n: 42.60 }, NX = 6, NY = 4
const F = 'LOC_ID,SITE_ADDR,CITY,USE_CODE,BLD_AREA,YEAR_BUILT,LS_DATE,LS_PRICE,OWNER1,OWN_CITY,OWN_STATE,OWN_ZIP,LOT_SIZE,LOT_UNITS,TOTAL_VAL,FY,STORIES,ZONING'
const seen = new Map()
async function tile(g, offset) {
  const q = new URLSearchParams({ where: 'BLD_AREA>=15000', geometry: g, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: F, returnGeometry: 'true', outSR: '4326', geometryPrecision: '6', resultOffset: String(offset), resultRecordCount: '1000', f: 'json' })
  for (let i = 0; i < 4; i++) {
    try { const j = await (await fetch(U, { method: 'POST', body: q, signal: AbortSignal.timeout(120000) })).json(); if (j.features) return j } catch {}
    await new Promise((r) => setTimeout(r, 4000))
  }
  throw new Error('tile failed ' + g)
}
const dx = (BOX.e - BOX.w) / NX, dy = (BOX.n - BOX.s) / NY
const jobs = []
for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) jobs.push([BOX.w + i * dx, BOX.s + j * dy, BOX.w + (i + 1) * dx, BOX.s + (j + 1) * dy].map((v) => v.toFixed(4)).join(','))
let done = 0
async function worker() {
  for (let g; (g = jobs.pop()); ) {
    for (let off = 0; ; ) {
      const r = await tile(g, off)
      for (const f of r.features) {
        const a = f.attributes, u = String(a.USE_CODE)
        if (TOWNS.has(a.CITY) && a.BLD_AREA <= 200000 && (u.startsWith('4') || u.startsWith('316'))) seen.set(a.LOC_ID + '|' + a.SITE_ADDR, f)
      }
      if (!r.exceededTransferLimit) break
      off += r.features.length
    }
    console.log('tiles done', ++done, 'kept', seen.size)
  }
}
await Promise.all([worker(), worker(), worker()])
writeFileSync('data/raw/parcels.json', JSON.stringify([...seen.values()]))
console.log('saved', seen.size)
