export type NewsEventLevel = '提示' | '关注' | '异常'

export interface NewsEventTarget {
  id: string
  name: string
  summary: string
  occurredAt: string
  occurredDate: string
  country: string
  region: string
  category: string
  level: NewsEventLevel
  longitude: number
  latitude: number
  coordinateAccuracy: '城市代表点' | '设施代表点' | '海域估算点'
  coordinateNote: string
  thumbnail: string
  sourceName: string
  sourceUrl: string
  relatedTargetIds: string[]
  status: string
  color: string
}
