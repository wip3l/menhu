export type PortCategory = '综合枢纽港' | '集装箱枢纽港' | '能源与散货港' | '运河门户港'

export interface PortTarget {
  id: string
  name: string
  country: string
  region: string
  category: PortCategory
  status: string
  longitude: number
  latitude: number
  locode: string
  waterArea: string
  throughputLevel: string
  mainCargo: string[]
  operator: string
  terminalFeatures: string
  strategicRole: string
  description: string
  coordinateNote: string
  color: string
}
