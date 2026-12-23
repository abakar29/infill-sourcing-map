import { useState } from 'react'
import type { Scored } from '../App'
import { Scene3D } from '../components/Scene3D'
import { defaultsFor, SOURCES, UPGRADES, underwrite, verdict, type Inputs } from '../lib/model'
import { num, pct, title, tone, usd } from '../lib/format'

const FIELDS: [keyof Omit<Inputs, 'upgrades'>, string, 'pct' | 'usd' | 'n', number][] = [
  ['pricePsf', 'Purchase price per SF', 'usd', 5], ['inPlaceRent', 'Rent today, per SF', 'usd', 0.5], ['marketRent', 'Market rent before upgrades', 'usd', 0.5],
  ['rentGrowth', 'Yearly rent growth', 'pct', 0.5], ['vacancy', 'Vacancy (years 2-5)', 'pct', 1], ['downtimeMonths', 'Empty months in year 1', 'n', 1],
  ['freeMonths', 'Free rent months', 'n', 1], ['exitCap', 'Exit cap rate', 'pct', 0.25], ['ltv', 'Loan share of price', 'pct', 5], ['rate', 'Loan interest rate', 'pct', 0.25],
]
const HELP: [string, string][] = [
  ['Levered IRR', 'Yearly return on your own cash, after the loan.'], ['Equity multiple', 'Total cash back divided by cash put in.'],
  ['Yield on cost', 'Year-2 operating income divided by everything spent.'], ['Cap rate', 'One year of income divided by price.'],
]

export default function PropertyPage({ p, i, onChange }: { p: Scored; i: Inputs; onChange: (i: Inputs) => void }) {
  const [details, setDetails] = useState(false)
  const d = underwrite(p, i), v = verdict(d)
  const max = Math.max(...d.noi.map(Math.abs))
  const rents = [-0.1, -0.05, 0, 0.05, 0.1], caps = [-0.005, -0.0025, 0, 0.0025, 0.005]

  return (
    <main className="page">
      <header className="head">
        <a className="btn ghost" href="#/">Back to map</a>
        <div><h1>{title(p.addr)}</h1><p className="muted">{title(p.town)}, MA · {num(p.sf)} SF · built {p.yearBuilt ?? 'n/a'} · {p.acres ?? '?'} acres · assessed {usd(p.assessed)} (FY{p.fy})</p></div>
        <a className="btn" href={`#/memo/${p.id}`}>Investment memo</a>
      </header>

      <div className="hero">
        <Scene3D p={p} />
        <div className="stack">
          <section className="card center-text">
            <div className="gauge" style={{ '--v': p.s.total, '--c': tone(p.s.total) } as React.CSSProperties}><b>{p.s.total}</b><span>priority score</span></div>
            {(['location', 'building', 'lead'] as const).map((k) => (
              <div className="meter" key={k}>
                <div><span>{k === 'lead' ? 'Off-market signals' : title(k)}</span><b>{p.s[k]}</b></div>
                <i><em style={{ width: `${p.s[k]}%` }} /></i>
                <small>{p.s.reasons[k]}</small>
              </div>
            ))}
          </section>
          <section className={`card verdict ${v.tone}`}>
            <span>{v.label}</span>
            <p>At {usd(d.price)}, the plan needs {usd(d.equity)} of cash and returns <b>{pct(d.leveredIrr)}</b> a year.{' '}
              {d.inRange ? 'The equity check fits a $5M to $25M buyer.' : 'The equity check is outside a $5M to $25M buyer\'s range.'}</p>
          </section>
        </div>
      </div>

      <section className="kpis">
        {([['Levered IRR', pct(d.leveredIrr)], ['Equity multiple', `${d.multiple.toFixed(2)}x`], ['Yield on cost', pct(d.yieldOnCost)], ['Going-in cap rate', pct(d.goingInCap)], ['Cash needed', usd(d.equity)], ['Sale value, year 5', usd(d.exitValue)]] as const)
          .map(([k, val]) => <div className="card" key={k}><span>{k}</span><b>{val}</b></div>)}
      </section>

      <div className="two">
        <section className="card">
          <h2>Value-add plan</h2>
          <div className="toggles">
            {UPGRADES.map((u) => {
              const on = !!i.upgrades[u.id]
              return <button key={u.id} aria-pressed={on} onClick={() => onChange({ ...i, upgrades: { ...i.upgrades, [u.id]: !on } })}>
                <b>{u.label}</b><span>{usd(u.psf * p.sf + u.flat)} cost · +${(u.rentPsf + u.rentFlat / p.sf).toFixed(2)}/SF rent</span></button>
            })}
          </div>
          <p className="muted small">New rent: <b>${d.newRent.toFixed(2)}/SF</b>. Upgrade costs and rent increases are estimates.</p>
          <div className="fields">
            {FIELDS.map(([k, label, kind, step]) => (
              <label key={k}><span>{label}</span>
                <input type="number" step={step} min={0} value={kind === 'pct' ? +(i[k] * 100).toFixed(2) : i[k]}
                  onChange={(e) => onChange({ ...i, [k]: Math.max(0, +e.target.value) / (kind === 'pct' ? 100 : 1) || (k === 'exitCap' ? 0.0675 : 0) })} />
                <em>{kind === 'pct' ? '%' : kind === 'usd' ? '$' : 'mo'}</em></label>
            ))}
          </div>
          <button className="link" onClick={() => onChange(defaultsFor(p))}>Reset to defaults</button>
        </section>

        <div className="stack">
          <section className="card">
            <h2>Operating income by year</h2>
            <div className="bars">
              {d.noi.map((n, y) => <div key={y}><b>{usd(n)}</b><i className={n < 0 ? 'neg' : ''} style={{ height: `${(Math.abs(n) / max) * 120}px` }} /><span>Year {y + 1}</span></div>)}
            </div>
            <p className="muted small">Year 1 is lower while upgrades happen and a new tenant moves in.</p>
          </section>
          <section className="card scroll">
            <h2>What if rent or exit price change?</h2>
            <table className="grid">
              <thead><tr><th>Exit cap \ Rent</th>{rents.map((r) => <th key={r}>{r > 0 ? '+' : ''}{r * 100}%</th>)}</tr></thead>
              <tbody>{caps.map((c) => <tr key={c}><th>{pct(i.exitCap + c, 2)}</th>{rents.map((r) => {
                const x = underwrite(p, { ...i, exitCap: i.exitCap + c }, 1 + r)
                return <td key={r} className={verdict(x).tone}>{pct(x.leveredIrr)}</td>
              })}</tr>)}</tbody>
            </table>
          </section>
        </div>
      </div>

      <button className="btn ghost" aria-expanded={details} onClick={() => setDetails(!details)}>{details ? 'Hide details' : 'Show details'}</button>
      {details && (
        <section className="card">
          <dl>{HELP.map(([k, t]) => <div key={k}><dt>{k}</dt><dd>{t}</dd></div>)}</dl>
          <p className="small muted">Default price is an estimate: 50% above assessed value per SF, kept between $160 and $250. Small Class C sales ran $161 to $178/SF. Rents are estimates set below the $19.46 Metro North average, which includes newer and flex space. Sources: {Object.values(SOURCES).map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.name}. </a>)}</p>
        </section>
      )}
    </main>
  )
}
