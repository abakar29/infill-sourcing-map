/** 5-year value-add model. Money in dollars, rates as fractions. */
import type { Property } from './types'

export const SOURCES = {
  cbre: { name: 'CBRE Boston Metro Industrial Figures, Q1 2026', url: 'https://mktgdocs.cbre.com/2299/89113539-836f-4ccf-a246-60df5bd7ebbd-1498387585/Q1_2026_Boston_Industrial_Figu.pdf', says: 'Metro North average asking rent $19.46/SF NNN (all industrial types).' },
  lee: { name: 'Lee & Associates, Boston Industrial, Q3 2026', url: 'https://www.lee-associates.com/wp-content/uploads/2026/10/2026-Q3-Boston-MA-Industrial.pdf', says: 'Cap rate 6.5%, average sale $191.49/SF, vacancy 9.1%, small Class C sales $161-178/SF.' },
}

export interface Inputs {
  pricePsf: number; closingPct: number; inPlaceRent: number; marketRent: number; rentGrowth: number
  vacancy: number; downtimeMonths: number; freeMonths: number; commissionPct: number
  opexPsf: number; reservesPsf: number; exitCap: number; saleCostPct: number; ltv: number; rate: number
  upgrades: Record<string, boolean>
}

export const UPGRADES = [
  { id: 'refresh', label: 'LED, paint and office refresh', psf: 7, flat: 0, rentPsf: 1, rentFlat: 0 },
  { id: 'docks', label: 'Add 4 dock doors', psf: 0, flat: 180000, rentPsf: 0, rentFlat: 24000 },
  { id: 'power', label: 'Power upgrade', psf: 0, flat: 250000, rentPsf: 0, rentFlat: 30000 },
  { id: 'paving', label: 'Paving and truck parking', psf: 3, flat: 0, rentPsf: 0.4, rentFlat: 0 },
  { id: 'roof', label: 'New roof', psf: 12, flat: 0, rentPsf: 0.6, rentFlat: 0 },
]

/** Shared starting assumptions (all estimates); All editable in the app. */
export const DEFAULTS: Inputs = {
  pricePsf: 170, closingPct: 0.02, inPlaceRent: 12, marketRent: 15, rentGrowth: 0.03,
  vacancy: 0.07, downtimeMonths: 6, freeMonths: 2, commissionPct: 0.05,
  opexPsf: 4, reservesPsf: 0.2, exitCap: 0.0675, saleCostPct: 0.02, ltv: 0.6, rate: 0.0625,
  upgrades: { refresh: true, docks: true, power: false, paving: true, roof: false },
}

/** Starting assumptions for one property, from its real assessed value and age. Still estimates. */
export function defaultsFor(p: Pick<Property, 'sf' | 'assessed' | 'yearBuilt'>): Inputs {
  const y = p.yearBuilt || 1970
  const marketRent = y < 1970 ? 11.5 : y < 1990 ? 13 : y < 2005 ? 14.5 : 16.5
  // Offer estimate: 50% above assessed value per SF, kept between $160 and $250.
  const pricePsf = Math.round(Math.min(250, Math.max(160, (p.assessed / p.sf) * 1.5)))
  return { ...DEFAULTS, pricePsf, marketRent, inPlaceRent: Math.round((marketRent + 1.5) * 0.75 * 2) / 2 }
}

export const capex = (sf: number, on: Record<string, boolean>) => UPGRADES.reduce((s, u) => s + (on[u.id] ? u.psf * sf + u.flat : 0), 0)

/** Extra yearly rent per SF that the chosen upgrades are assumed to earn (estimates). */
export const rentLift = (sf: number, on: Record<string, boolean>) => UPGRADES.reduce((s, u) => s + (on[u.id] ? u.rentPsf + u.rentFlat / sf : 0), 0)

export function npv(rate: number, flows: number[]) { return flows.reduce((s, f, t) => s + f / (1 + rate) ** t, 0) }

/** Internal rate of return by bisection. null if the flows never break even in range. */
export function irr(flows: number[]): number | null {
  let lo = -0.99, hi = 2
  if (npv(lo, flows) * npv(hi, flows) > 0) return null
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2
    if (npv(lo, flows) * npv(mid, flows) <= 0) hi = mid
    else lo = mid
  }
  return (lo + hi) / 2
}

export function underwrite(p: Pick<Property, 'sf'>, i: Inputs, rentShock = 1) {
  const sf = p.sf
  const price = sf * i.pricePsf
  const work = capex(sf, i.upgrades)
  const totalCost = price * (1 + i.closingPct) + work
  const newRent = (i.marketRent + rentLift(sf, i.upgrades)) * rentShock
  const rent = (y: number) => newRent * (1 + i.rentGrowth) ** (y - 1)
  // Year 1: upgrade and re-lease (downtime + free rent). Years 2-6: stabilized. Year 6 only sets the sale price.
  const noi = [1, 2, 3, 4, 5, 6].map((y) => {
    if (y === 1) {
      const paid = Math.max(0, 12 - i.downtimeMonths - i.freeMonths) / 12
      return sf * rent(1) * paid - sf * i.opexPsf * (i.downtimeMonths / 12) - sf * i.reservesPsf
    }
    return sf * rent(y) * (1 - i.vacancy) - sf * i.opexPsf * i.vacancy - sf * i.reservesPsf
  })
  const commissions = sf * rent(1) * 5 * i.commissionPct // 5-year lease
  const exitValue = noi[5] / i.exitCap
  const netSale = exitValue * (1 - i.saleCostPct)
  const unlevered = [-totalCost, noi[0] - commissions, noi[1], noi[2], noi[3], noi[4] + netSale]
  const loan = price * i.ltv
  const interest = loan * i.rate
  const levered = [-(totalCost - loan), ...unlevered.slice(1).map((f, k) => f - interest - (k === 4 ? loan : 0))]
  const multiple = levered.slice(1).reduce((s, f) => s + f, 0) / -levered[0]
  const equity = -levered[0]
  return {
    price, work, newRent, totalCost, loan, equity, commissions, noi: noi.slice(0, 5), exitValue, unlevered, levered,
    goingInCap: (sf * i.inPlaceRent - sf * i.reservesPsf) / price,
    yieldOnCost: noi[1] / totalCost,
    unleveredIrr: irr(unlevered), leveredIrr: irr(levered), multiple,
    inRange: equity >= 5e6 && equity <= 25e6,
  }
}
export type Deal = ReturnType<typeof underwrite>

export function verdict(d: Deal): { label: string; tone: 'good' | 'mid' | 'bad' } {
  const r = d.leveredIrr ?? -1
  if (r >= 0.15) return { label: 'Pursue', tone: 'good' }
  if (r >= 0.11) return { label: 'Negotiate price', tone: 'mid' }
  return { label: 'Pass at this price', tone: 'bad' }
}
