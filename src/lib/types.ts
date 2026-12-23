import type { OwnerType } from './owner'
import type { Ring } from './geo'
export interface Property {
  id: string; addr: string; town: string; lat: number; lng: number; sf: number; yearBuilt: number | null
  acres: number | null; stories: number | null; use: string; assessed: number; fy: number
  lastSaleYear: number | null; nominalSale: boolean; ownerType: OwnerType; ownerProps: number
  outOfState: boolean | null; pop10: number; exitMi: number; ring: Ring
}
