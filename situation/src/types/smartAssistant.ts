import type { AssistantQuestionType } from '../mock/smartAssistantData'

export type AssistantEntityType = '军用飞机' | '电子目标' | '雷达目标' | '通信目标' | '机场' | '通信网' | '港口' | '军事基地' | '区域事件'

export interface AssistantMetric {
  label: string
  value: string
  tone?: 'blue' | 'green' | 'yellow' | 'red'
}

export interface AssistantResultTarget {
  id: string
  name: string
  type: AssistantEntityType
  description: string
  value?: string
}

export interface AssistantTable {
  columns: string[]
  rows: string[][]
}

export interface AssistantEventItem {
  eventId?: string
  time: string
  title: string
  description: string
  level: '提示' | '关注' | '异常'
  longitude: number
  latitude: number
  targetIds: string[]
}

export interface AssistantImageryResult {
  title: string
  location: string
  capturedAt: string
  status: string
  detected: Array<{ type: '军用飞机' | '军舰' | '民船'; count: number }>
  note: string
}

export interface AssistantMapCommand {
  center: [number, number]
  zoom: number
  bounds?: { west: number; south: number; east: number; north: number }
  circle?: { center: [number, number]; radiusKm: number }
  targetIds?: string[]
  militaryBaseIds?: string[]
  portIds?: string[]
  trajectoryIds?: string[]
  eventIds?: string[]
  eventPoints?: Array<{ longitude: number; latitude: number; label: string; level: '提示' | '关注' | '异常' }>
  regionPolygons?: Array<{ name: string; path: [number, number][]; value: number }>
  activityFocus?: {
    tabId: string
    hour: number
    scope: 'context' | 'border' | 'selection'
    label: string
    tracks: Array<{ targetId: string; points: Array<{ hour: number; position: [number, number] }> }>
    points: Array<{ targetId: string; hour: number; position: [number, number]; label: string }>
  }
}

export type ActivityFollowUpKind = 'region' | 'peak' | 'compare' | 'targets'
export interface AssistantActivityAction {
  label: string
  start: number
  end: number
  hour: number
  targetIds: string[]
  scope: 'context' | 'border' | 'selection'
  bounds: { west: number; south: number; east: number; north: number }
  alertId: string
}
export interface AssistantActivityResult {
  kind: 'discovery' | ActivityFollowUpKind
  scope: string
  sourceAlertId: string
  metrics: AssistantMetric[]
  periods: Array<{ label: string; time: string; detections: number; peak: string; action: AssistantActivityAction }>
  targets: Array<{ id: string; name: string; count: number; overlap: number; region: string; basis: string; action: AssistantActivityAction }>
  chart: { labels: string[]; values: number[]; baseline: number; hours: number[] }
  findings: Array<{ title: string; text: string }>
  actions: AssistantActivityAction[]
  note: string
}

export type AssistantActionType = '定位结果' | '加入时间轴' | '启动影像识别' | '查看识别历史' | '清除地图结果'

export interface AssistantQuestionPlan {
  id: string
  category: AssistantQuestionType
  question: string
  keywords: string[]
  understanding: string
  querySteps: string[]
  summary: string
  metrics?: AssistantMetric[]
  targets?: AssistantResultTarget[]
  table?: AssistantTable
  events?: AssistantEventItem[]
  imagery?: AssistantImageryResult
  insights?: string[]
  actions: AssistantActionType[]
  mapCommand: AssistantMapCommand
}

export type AssistantTaskStageStatus = '等待' | '执行中' | '完成' | '已取消'

export interface AssistantTaskStage {
  label: string
  detail: string
  status: AssistantTaskStageStatus
  startedAt?: number
  durationMs?: number
}

export type AssistantResultSection = 'metrics' | 'imagery' | 'table' | 'targets' | 'events' | 'insights' | 'actions'

export interface AssistantChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  status?: '思考中' | '生成中' | '已完成' | '已取消'
  stages?: AssistantTaskStage[]
  analysisDurationMs?: number
  visibleSections?: AssistantResultSection[]
  textComplete?: boolean
  planId?: string
  activityResult?: AssistantActivityResult
  activityVisibleCount?: number
}
