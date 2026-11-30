import type { ActivityBounds, ActivityKind } from '../stores/activityAnalysisStore'
import { figuigRestrictedRegion } from './observationRegionData'

export type AlertStatus = '待研判' | '研判中' | '已研判'
export type AlertLevel = '高' | '中' | '低'

export interface SituationAlert {
  id: string
  title: string
  summary: string
  level: AlertLevel
  category: string
  region: string
  model: string
  triggerHour: number
  updatedHour: number
  kind: ActivityKind
  targetIds: string[]
  primaryTargetId: string
  evidence: string[]
  zoneName: string
  detectionHours: number[]
  observations: { hour: number; position: [number, number] }[]
  firstPoint: [number, number]
  bounds: ActivityBounds
  path: [number, number][]
  center: [number, number]
  unread: boolean
  status: AlertStatus
}

const bounds = { west: -1.68, south: 32.02, east: -1.1, north: 32.35 }
const observations: SituationAlert['observations'] = [
  { hour: 53, position: [-1.412, 32.184] },
  { hour: 54, position: [-1.452, 32.207] },
  { hour: 55, position: [-1.505, 32.24] },
  { hour: 56, position: [-1.574, 32.272] },
  { hour: 57, position: [-1.53, 32.251] },
  { hour: 64, position: [-1.386, 32.198] },
  { hour: 65, position: [-1.342, 32.176] },
  { hour: 66, position: [-1.298, 32.153] },
  { hour: 67, position: [-1.255, 32.128] },
  { hour: 68, position: [-1.223, 32.112] }
]

export const initialSituationAlerts: SituationAlert[] = [
  {
    id: 'border-electronic-new',
    title: '电子目标禁区突现告警',
    summary: '菲吉格边境禁区内首次检出电子目标 E-02，后续时段重复检出，需研判其活动规律与任务意图。',
    level: '高', category: '区域告警', region: '摩洛哥·东方大区·菲吉格省',
    model: '电子目标禁区突现检测', triggerHour: 53, updatedHour: 68, kind: '电子',
    targetIds: ['electronic-figuig-01'],
    primaryTargetId: 'electronic-figuig-01',
    evidence: ['目标类型识别为电子目标。', '首次检出位置位于菲吉格边境禁区边界内。', '首次触发后在两个时段共检出 10 次。'],
    zoneName: '菲吉格边境禁区', detectionHours: observations.map((item) => item.hour), observations,
    firstPoint: [-1.412, 32.184], bounds, path: figuigRestrictedRegion.path, center: [-1.39, 32.18], unread: true, status: '待研判'
  }
]
