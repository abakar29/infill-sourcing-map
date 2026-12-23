/** Turns a public-record owner name into a category. The name itself is never published. */
export type OwnerType = 'Individual' | 'Family trust' | 'LLC' | 'Company' | 'Institution' | 'Public/utility'

export function ownerType(name: string): OwnerType {
  const n = ` ${name.toUpperCase().replace(/[.,]/g, '')} `
  const has = (re: RegExp) => re.test(n)
  if (has(/ (TOWN OF|CITY OF|COMMONWEALTH|AUTHORITY|TELEPHONE|VERIZON|ELECTRIC|GAS CO|MBTA|HOUSING) /)) return 'Public/utility'
  if (has(/ (REIT|PROLOGIS|LINK LOGISTICS|EXETER|BLACKSTONE|BRE |DUKE REALTY|TERRENO|CABOT|LP|L P) /)) return 'Institution'
  if (has(/ (TRUST|TRUSTEE|TRUSTEES|TR|TRS|TTEE) /)) return 'Family trust'
  if (has(/ (LLC|LLP) /)) return 'LLC'
  if (has(/ (INC|CORP|CORPORATION|CO|COMPANY|LTD|REALTY|PROPERTIES|ASSOCIATES|PARTNERS|GROUP|ENTERPRISES) /)) return 'Company'
  return 'Individual'
}

/** Is the owner's mailing address outside Massachusetts? Returns null if unknown. */
export function outOfState(state: string | null | undefined, zip: string | null | undefined): boolean | null {
  const s = (state ?? '').trim().toUpperCase()
  if (s) return s !== 'MA'
  const z = (zip ?? '').trim()
  if (/^\d{5}/.test(z)) return !(z.startsWith('01') || z.startsWith('02') || z.startsWith('05501') || z.startsWith('05544'))
  return null
}
