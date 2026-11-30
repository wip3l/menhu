export type MilitaryBaseCategory = '联合基地' | '海军基地' | '空军基地' | '陆军基地' | '航空站' | '情报设施' | '航天防卫设施' | '雷达与后勤据点'

export interface MilitaryBaseTarget {
  id: string
  name: string
  aliases?: string[]
  country: string
  region: string
  category: MilitaryBaseCategory
  operator: string
  hostStatus: string
  status: string
  longitude: number
  latitude: number
  strategicRole: string
  stationedAssets: string[]
  description: string
  established?: string
  coordinateNote: string
  color: string
}
