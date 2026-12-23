import { describe, expect, it } from 'vitest'
import { miles, inRing } from './geo'
import { ownerType, outOfState } from './owner'
import { score, scale, sizeFit, leadFlags, coverage } from './score'
import { irr, npv, capex, rentLift, underwrite, verdict, defaultsFor, DEFAULTS } from './model'
import type { Property } from './types'

const P: Property = {
  id: 'x', addr: '1 A ST', town: 'WOBURN', lat: 42.5, lng: -71.1, sf: 100000, yearBuilt: 1970, acres: 5, stories: 1, use: '401',
  assessed: 1e7, fy: 2026, lastSaleYear: 2000, nominalSale: false, ownerType: 'Family trust', ownerProps: 1, outOfState: false,
  pop10: 1000000, exitMi: 0.25, ring: [],
}

describe('geo', () => {
  it('one degree of latitude is about 69 miles', () => expect(miles(42, -71, 43, -71)).toBeCloseTo(69.1, 0))
  it('point in polygon', () => {
    const sq: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]
    expect(inRing(0.5, 0.5, sq)).toBe(true)
    expect(inRing(2, 0.5, sq)).toBe(false)
  })
})

describe('owner classification', () => {
  it.each([
    ['SMITH JOHN', 'Individual'], ['SWIFT NINA TRUSTEES', 'Family trust'], ['27 WALNUT REALTY LLC', 'LLC'],
    ['ACME CORP', 'Company'], ['PROLOGIS LP', 'Institution'], ['NEW ENGLAND TELEPHONE COMPANY', 'Public/utility'],
  ])('%s is %s', (n, t) => expect(ownerType(n)).toBe(t))
  it('uses state, then ZIP, else unknown', () => {
    expect(outOfState('NH', '')).toBe(true)
    expect(outOfState('', '01801')).toBe(false)
    expect(outOfState(null, '91203')).toBe(true)
    expect(outOfState('', '')).toBeNull()
  })
})

describe('scoring', () => {
  it('scale works both directions and clamps', () => {
    expect(scale(5, 0, 10)).toBe(50)
    expect(scale(0.25, 2, 0.25)).toBe(100)
    expect(scale(99, 0, 10)).toBe(100)
  })
  it('size fit', () => { expect(sizeFit(25000)).toBe(50); expect(sizeFit(100000)).toBe(100); expect(sizeFit(205000)).toBe(50) })
  it('coverage = footprint / lot', () => expect(coverage(P)).toBeCloseTo(100000 / (5 * 43560)))
  it('lead flags add up: held 26y (40) + trust (30)', () => expect(leadFlags(P).reduce((s, f) => s + f.points, 0)).toBe(70))
  it('location = 0.6*people(50) + 0.4*highway(100) = 70', () => expect(score(P).location).toBe(70))
  it('weights can isolate one part', () => expect(score(P, { location: 0, building: 0, lead: 1 }).total).toBe(70))
})

describe('model', () => {
  it('defaults follow assessed value and age', () => {
    expect(defaultsFor({ sf: 100000, assessed: 1.2e7, yearBuilt: 1960 }).pricePsf).toBe(180)
    expect(defaultsFor({ sf: 100000, assessed: 1e6, yearBuilt: 1960 }).pricePsf).toBe(160)
    expect(defaultsFor({ sf: 100000, assessed: 5e7, yearBuilt: 2010 })).toMatchObject({ pricePsf: 250, marketRent: 16.5, inPlaceRent: 13.5 })
  })
  it('irr: -100 then 110 is 10%', () => expect(irr([-100, 110])).toBeCloseTo(0.1, 6))
  it('npv at the irr is zero', () => { const f = [-1000, 80, 80, 80, 1200]; expect(npv(irr(f)!, f)).toBeCloseTo(0, 4) })
  it('irr is null when there is no payback', () => expect(irr([-100, -5])).toBeNull())
  it('capex = per-SF items plus flat items', () => expect(capex(1000, { refresh: true, docks: true })).toBe(7000 + 180000))

  it('upgrades raise rent: $1/SF refresh + $24k docks over 24,000 SF = $2/SF', () => expect(rentLift(24000, { refresh: true, docks: true })).toBeCloseTo(2))
  it('turning an upgrade on raises the new rent and sale value', () => {
    const off = underwrite(P, { ...DEFAULTS, upgrades: {} }), on = underwrite(P, { ...DEFAULTS, upgrades: { refresh: true } })
    expect(on.newRent - off.newRent).toBeCloseTo(1)
    expect(on.exitValue).toBeGreaterThan(off.exitValue)
  })

  // Hand check: 100,000 SF, flat rent $10, no extras.
  const i = { ...DEFAULTS, pricePsf: 100, closingPct: 0, marketRent: 10, inPlaceRent: 10, rentGrowth: 0, vacancy: 0, downtimeMonths: 0, freeMonths: 0,
    commissionPct: 0, opexPsf: 0, reservesPsf: 0, exitCap: 0.1, saleCostPct: 0, ltv: 0.5, rate: 0.1, upgrades: {} }
  const d = underwrite(P, i)
  it('price and NOI', () => { expect(d.price).toBe(1e7); expect(d.noi[1]).toBeCloseTo(1e6); expect(d.yieldOnCost).toBeCloseTo(0.1) })
  it('buy at 10% cap, sell at 10% cap: IRR 10%', () => expect(d.unleveredIrr).toBeCloseTo(0.1, 6))
  it('loan at the same 10% keeps levered IRR at 10%', () => { expect(d.equity).toBeCloseTo(5e6); expect(d.leveredIrr).toBeCloseTo(0.1, 6); expect(d.multiple).toBeCloseTo(1.5) })
  it('equity range and verdict', () => { expect(d.inRange).toBe(true); expect(verdict(d).tone).toBe('bad') })
  it('downtime lowers year-1 NOI', () => expect(underwrite(P, { ...i, downtimeMonths: 6 }).noi[0]).toBeCloseTo(5e5))
})
