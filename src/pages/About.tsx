import { SOURCES } from '../lib/model'

export function About({ count }: { count: number }) {
  return (
    <main className="page">
      <header className="head"><a className="btn ghost" href="#/">Back to map</a><h1>How it works</h1><span /></header>
      <section className="card"><h2>1. Find</h2><p>{count} industrial properties (15,000 to 200,000 SF) in 12 towns north of Boston, from Massachusetts public property records. Utility and government owners are removed.</p></section>
      <section className="card"><h2>2. Flag off-market leads</h2><ul>
        <li>Held 15+ years: 40 points (8 to 14 years: 20)</li><li>Individual or family-trust owner: 30. Other owner with only one property here: 20</li>
        <li>Out-of-state owner: 15</li><li>Last transfer at $100 or less: 15</li></ul><p className="muted small">Signals are capped at 100. They suggest who to call first; they do not prove an owner wants to sell. Owner names and mailing addresses are never published.</p></section>
      <section className="card"><h2>3. Score</h2><ul>
        <li><b>Location</b>: 60% people within 10 miles (500k = 0, 1.5M = 100), 40% miles to a highway exit (2 mi = 0, 0.25 mi = 100)</li>
        <li><b>Building</b>: 45% size fit (best 40k to 150k SF), 30% spare land (55% lot coverage = 0, 15% = 100), 25% age (1940 = 0, 2000 = 100)</li>
        <li><b>Priority</b>: weighted mix of location, building and lead signals (30 / 30 / 40, adjustable)</li></ul></section>
      <section className="card"><h2>4. Underwrite</h2><p>Five years, then sale. Year 1 loses the empty and free months. Years 2 to 5 collect market rent less vacancy, the owner's share of costs on empty space, and reserves. Sale value is year-6 income divided by the exit cap rate, less 2% selling costs. The loan is interest-only. Commissions are 5% of a 5-year lease.</p></section>
      <section className="card"><h2>Limits</h2><ul><li>No rent rolls, clear heights, dock counts or power data exist publicly: confirm on site.</li><li>Assessor records can be old or wrong. Lot coverage is approximate.</li><li>Distances are straight-line.</li></ul></section>
      <section className="card"><h2>Sources</h2><ul>
        <li><a href="https://www.mass.gov/info-details/massgis-data-property-tax-parcels">MassGIS property tax parcels, building outlines and 2025 aerial imagery</a></li>
        <li><a href="https://tigerweb.geo.census.gov/">U.S. Census Bureau, 2020 tract populations</a></li><li><a href="https://www.openstreetmap.org/copyright">OpenStreetMap (map and highway exits)</a></li>
        {Object.values(SOURCES).map((s) => <li key={s.url}><a href={s.url}>{s.name}</a>: {s.says}</li>)}</ul></section>
    </main>
  )
}
