export interface FilterMetric {
  name: string
  value: number
  max: number
}

export interface FilterGroup {
  title: string
  total?: string
  metrics: FilterMetric[]
}

export interface TrackPoint {
  id: number
  name: string
  type: '无人机' | '导弹' | '军舰' | '雷达' | '飞机'
  x: number
  y: number
  status: '在线' | '告警' | '锁定'
}

export interface TimelineTick {
  time: string
  active?: boolean
}

export interface AlertItem {
  title: string
  level: '高' | '中' | '低'
  location: string
  time: string
}
