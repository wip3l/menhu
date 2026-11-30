export interface TimelineSegment {
  start: number
  width: number
}

export type TargetCoordinate = [number, number]

export const movingEntityCategories = ['军用飞机', '电子目标', '雷达目标', '通信目标'] as const
export type MovingEntityCategory = typeof movingEntityCategories[number]

export function isMovingEntityCategory(category: string): category is MovingEntityCategory {
  return movingEntityCategories.includes(category as MovingEntityCategory)
}

export interface EntityTarget {
  id: string
  name: string
  registration: string
  category: string
  model: string
  operator: string
  country: string
  region?: string
  status: string
  longitude: number
  latitude: number
  heading: number
  speed: number
  altitude: number
  color: string
  timeline: TimelineSegment[]
  route?: TargetCoordinate[]
  routeProgress?: number
  routeDirection?: 1 | -1
  departureAirport?: string
  arrivalAirport?: string
  isFeatured?: boolean
  role?: string
  band?: string
  coverage?: string
  description?: string
}
