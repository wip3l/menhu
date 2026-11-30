import type { TargetCoordinate, TimelineSegment } from './entity'

export type ShipLayerType = '民船' | '军舰'
export type ShipCategory = '集装箱船' | '散货船' | '油轮' | '滚装船' | '拖轮' | '巡逻艇' | '驱逐舰' | '护卫舰' | '巡洋舰' | '两栖攻击舰' | '综合补给舰' | '潜艇' | '未分类军舰'

export interface ShipTarget {
  id: string
  name: string
  imo: string
  mmsi: string
  category: ShipCategory
  model?: string
  targetType?: ShipLayerType
  flag: string
  status: '航行中' | '锚泊' | '靠泊' | '作业中' | '巡航中'
  longitude: number
  latitude: number
  heading: number
  speed: number
  destination: string
  nearbyPort: string
  color: string
  timeline: TimelineSegment[]
  route?: TargetCoordinate[]
  routeProgress?: number
  routeDirection?: 1 | -1
  isFeatured?: boolean
}
