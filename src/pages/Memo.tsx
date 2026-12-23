import type { Scored } from '../App'
import { UPGRADES, underwrite, verdict, type Inputs } from '../lib/model'
import { num, pct, title, usd } from '../lib/format'
import { YEAR } from '../lib/score'

export function Memo({ p, i }: { p: Scored; i: Inputs }) {
  const d = underwrite(p, i), v = verdict(d)
  const stress = underwrite(p, { ...i, exitCap: i.exitCap + 0.005, marketRent: i.marketRent * 0.9 })
  const work = UPGRADES.filter((u) => i.upgrades[u.id]).map((u) => u.label.toLowerCase())
  const risks = [
    'Seller interest and asking price are unknown: this is a public-records lead, not a listing.',
    `Stress case (rent -10%, exit cap +0.5%): levered IRR falls to ${pct(stress.leveredIrr)}.`,
    `${i.downtimeMonths} empty months assumed; current tenants and lease dates are unknown.`,
    ...(p.yearBuilt && YEAR - p.yearBuilt > 40 ? [`Building is ${YEAR - p.yearBuilt} years old: check roof, clear height and environmental history.`] : []),
    ...(p.ownerProps > 1 ? [`Owner holds ${p.ownerProps} properties in this set and may be less motivated to sell.`] : []),
  ]
  return (
    <main className="page">
      <div className="head noprint"><a className="btn ghost" href={`#/p/${p.id}`}>Back</a><button className="btn" onClick={() => print()}>Print or save as PDF</button></div>
      <article className="memo">
        <header><div><small>INVESTMENT COMMITTEE DRAFT · SCREENING ONLY</small><h1>{title(p.addr)}, {title(p.town)}</h1>
          <p>{num(p.sf)} SF industrial · built {p.yearBuilt ?? 'n/a'} · {p.acres ?? '?'} acres</p></div>
          <div className="score"><b>{p.s.total}</b>/100</div></header>
        <p className="rec"><b>Recommendation: {v.label}.</b> Acquire at about {usd(d.price)} (${i.pricePsf}/SF), invest {usd(d.work)} in {work.join(', ') || 'no upgrades'}, and re-lease at ${i.marketRent.toFixed(2)}/SF NNN. Projected levered IRR {pct(d.leveredIrr)}, {d.multiple.toFixed(2)}x multiple over 5 years.</p>
        <h2>Why this lead</h2>
        <ul><li>{p.s.reasons.location}</li><li>{p.s.reasons.building}</li><li>{p.s.reasons.lead}</li></ul>
        <h2>Returns</h2>
        <table><tbody>
          <tr><th>Total cost</th><td>{usd(d.totalCost)}</td><th>Loan</th><td>{usd(d.loan)}</td></tr>
          <tr><th>Equity</th><td>{usd(d.equity)}</td><th>Sale value, year 5</th><td>{usd(d.exitValue)}</td></tr>
          <tr><th>Going-in cap</th><td>{pct(d.goingInCap)}</td><th>Yield on cost</th><td>{pct(d.yieldOnCost)}</td></tr>
          <tr><th>Unlevered IRR</th><td>{pct(d.unleveredIrr)}</td><th>Levered IRR</th><td>{pct(d.leveredIrr)}</td></tr>
          {[0, 1, 2].map((k) => <tr key={k}><th>NOI year {k * 2 + 1}</th><td>{usd(d.noi[k * 2])}</td><th /><td /></tr>)}
        </tbody></table>
        <h2>Risks</h2><ul>{risks.map((r) => <li key={r}>{r}</li>)}</ul>
        <h2>Next steps</h2>
        <ol><li>Confirm ownership at the registry of deeds and make an off-market approach.</li><li>Get the rent roll, lease dates and a site visit (docks, clear height, power).</li><li>Order environmental and roof reports; get contractor bids.</li></ol>
        <footer>Property facts: MassGIS assessor records. Population: 2020 Census. Highway exits: OpenStreetMap. Price, rents, costs and loan terms are estimates, not quotes. Market references: CBRE Q1 2026, Lee &amp; Associates Q3 2026.</footer>
      </article>
    </main>
  )
}
