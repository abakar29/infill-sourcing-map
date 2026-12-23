import type { Property } from './types'

export const YEAR = 2026
export interface Weights { location: number; building: number; lead: number }
export const DEFAULT_WEIGHTS: Weights = { location: 30, building: 30, lead: 40 }

/** Straight-line 0-100 scale between the value that scores 0 and the one that scores 100. */
export const scale = (v: number, zero: number, full: number) => Math.round(Math.max(0, Math.min(1, (v - zero) / (full - zero))) * 100)

/** 100 for 40k-150k SF (fits a $5M-$25M equity check), fading outside. */
export const sizeFit = (sf: number) => (sf < 40000 ? scale(sf, 10000, 40000) : sf > 150000 ? scale(sf, 260000, 150000) : 100)

export const coverage = (p: Property) => (p.acres ? p.sf / (p.stories || 1) / (p.acres * 43560) : null)

export interface Flag { points: number; text: string }

/** Public-record clues that an owner may sell off-market. */
export function leadFlags(p: Property): Flag[] {
  const flags: Flag[] = []
  const held = p.lastSaleYear ? YEAR - p.lastSaleYear : null
  if (held !== null && held >= 15) flags.push({ points: 40, text: `Held ${held} years` })
  else if (held !== null && held >= 8) flags.push({ points: 20, text: `Held ${held} years` })
  if (p.ownerType === 'Individual' || p.ownerType === 'Family trust') flags.push({ points: 30, text: `${p.ownerType} owner` })
  else if (p.ownerType !== 'Institution' && p.ownerProps === 1) flags.push({ points: 20, text: `${p.ownerType} with one property in this set` })
  if (p.outOfState) flags.push({ points: 15, text: 'Out-of-state owner' })
  if (p.nominalSale) flags.push({ points: 15, text: 'Last transfer at $100 or less (likely family or internal)' })
  return flags
}

export function score(p: Property, w: Weights = DEFAULT_WEIGHTS) {
  const people = scale(p.pop10, 500000, 1500000)
  const highway = scale(p.exitMi, 2, 0.25)
  const location = Math.round(people * 0.6 + highway * 0.4)
  const cov = coverage(p)
  const size = sizeFit(p.sf)
  const room = cov === null ? 50 : scale(cov, 0.55, 0.15)
  const age = p.yearBuilt ? scale(p.yearBuilt, 1940, 2000) : 50
  const building = Math.round(size * 0.45 + room * 0.3 + age * 0.25)
  const flags = leadFlags(p)
  const lead = Math.min(100, flags.reduce((s, f) => s + f.points, 0))
  const tw = w.location + w.building + w.lead
  const total = tw ? Math.round((location * w.location + building * w.building + lead * w.lead) / tw) : 0
  const reasons = {
    location: `${(p.pop10 / 1e6).toFixed(2)}M people within 10 miles, ${p.exitMi} mi to a highway exit.`,
    building: `${p.sf.toLocaleString('en-US')} SF${p.yearBuilt ? `, built ${p.yearBuilt}` : ''}${cov === null ? '' : `, building covers ${Math.round(cov * 100)}% of the lot`}.`,
    lead: flags.length ? flags.map((f) => f.text).join('; ') + '.' : 'No off-market signals in public records.',
  }
  return { total, location, building, lead, flags, reasons }
}
