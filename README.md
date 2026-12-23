# Infill Sourcing Map

Finds, ranks and underwrites off-market industrial leads in 12 towns north of Boston, using public data.

- **525 real industrial properties** (15,000 to 200,000 SF) from Massachusetts property records
- **Off-market signals**: hold length, owner type, out-of-state owner, nominal transfers
- **0-100 priority score** with adjustable weights and plain explanations
- **3D view** of real building outlines on 2025 aerial imagery
- **5-year value-add model**: IRR, equity multiple, yield on cost, sensitivity table
- **One-page investment memo** for any property

## Run
```bash
npm install
npm run dev     # local app
npm test        # calculation tests
npm run data    # refresh property data (a few minutes)
```

## Data and limits
- MassGIS parcels, building outlines and imagery; 2020 Census; OpenStreetMap; CBRE Q1 2026 and Lee & Associates Q3 2026 market reports.
- Owner names and mailing addresses are never published.
- Prices, rents, costs, loan terms and building heights are **estimates**. A flag is a reason to call, not proof an owner will sell.
- Clear height, docks, power, tenants and leases are not in public data and need a site visit.
- Formulas are on the app's "How it works" page and in `src/lib/`.

## Publish (GitHub Pages)
Live site: https://abakar29.github.io/infill-sourcing-map/

The built `dist/` folder is served from the `gh-pages` branch. After changes: `npm test && npm run publish-site`.

Learning project. Not affiliated with any firm. Not investment advice.
