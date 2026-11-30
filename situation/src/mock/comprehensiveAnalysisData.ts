import { initialSituationAlerts } from './alertData'
import { activityHours } from '../stores/activityAnalysisStore'
import type { TargetCoordinate } from '../types/entity'

export type ActivityObservation = { targetId: string; hour: number; count: number; position?: TargetCoordinate; durationMinutes?: number }
export type RadarInterval = { targetId: string; start: number; end: number; mode: string; pri: string; frequencyGHz: number }
export type RadarTrackPoint = { targetId: string; hour: number; position: TargetCoordinate; mode: string; frequencyGHz: number; segment: number }
export const radarModeColors: Record<string, string> = { 搜索模式: '#f4c44f', 跟踪模式: '#5bbcff', 捕获模式: '#bd79d7' }
export type CommunicationInterval = { targetId: string; start: number; end: number; signal: string; tuning: '定频' | '跳频'; frequenciesMHz: number[]; deviceId: string; fusionTargetId?: string; hopRate?: number; dwellMs?: number }

export const activityObservations: ActivityObservation[] = activityHours.flatMap((hour) => {
  const point = initialSituationAlerts[0].observations.find((item) => item.hour === hour.index)
  return [
    { targetId: 'electronic-oujda-01', hour: hour.index, count: Math.max(0, hour.values.电子 - (point ? 1 : 0)) },
    ...(point ? [{ targetId: 'electronic-figuig-01', hour: hour.index, count: 1, position: point.position }] : [])
  ]
})

// 连续观测区间用于模式时长统计；未覆盖的时段保持未知。
export const radarIntervals: RadarInterval[] = [
  { targetId: 'radar-oujda-01', start: 48, end: 50.5, mode: '搜索模式', pri: '固定脉冲间隔', frequencyGHz: 1.28 },
  { targetId: 'radar-oujda-01', start: 50.5, end: 52, mode: '跟踪模式', pri: '参差脉冲间隔', frequencyGHz: 1.34 },
  { targetId: 'radar-oujda-01', start: 53, end: 55.5, mode: '搜索模式', pri: '固定脉冲间隔', frequencyGHz: 1.26 },
  { targetId: 'radar-oujda-01', start: 55.5, end: 57, mode: '跟踪模式', pri: '抖动脉冲间隔', frequencyGHz: 1.38 },
  { targetId: 'radar-oujda-01', start: 62, end: 64, mode: '搜索模式', pri: '固定脉冲间隔', frequencyGHz: 1.3 },
  { targetId: 'radar-oujda-01', start: 64, end: 65.5, mode: '跟踪模式', pri: '参差脉冲间隔', frequencyGHz: 1.42 },
  { targetId: 'radar-oujda-01', start: 65.5, end: 68, mode: '搜索模式', pri: '固定脉冲间隔', frequencyGHz: 1.32 }
]

// 雷达机动航迹保留观测空窗，并在模式切换处提供可定位的控制点。
export const radarTrackPoints: RadarTrackPoint[] = [
  { targetId: 'radar-oujda-01', hour: 48, position: [-1.940, 34.735], mode: '搜索模式', frequencyGHz: 1.28, segment: 1 },
  { targetId: 'radar-oujda-01', hour: 49, position: [-1.956, 34.690], mode: '搜索模式', frequencyGHz: 1.28, segment: 1 },
  { targetId: 'radar-oujda-01', hour: 50, position: [-1.980, 34.635], mode: '搜索模式', frequencyGHz: 1.28, segment: 1 },
  { targetId: 'radar-oujda-01', hour: 50.5, position: [-2.000, 34.600], mode: '跟踪模式', frequencyGHz: 1.34, segment: 1 },
  { targetId: 'radar-oujda-01', hour: 51, position: [-2.020, 34.570], mode: '跟踪模式', frequencyGHz: 1.34, segment: 1 },
  { targetId: 'radar-oujda-01', hour: 52, position: [-2.055, 34.545], mode: '跟踪模式', frequencyGHz: 1.34, segment: 1 },
  { targetId: 'radar-oujda-01', hour: 53, position: [-2.085, 34.510], mode: '搜索模式', frequencyGHz: 1.26, segment: 2 },
  { targetId: 'radar-oujda-01', hour: 54, position: [-2.112, 34.462], mode: '搜索模式', frequencyGHz: 1.26, segment: 2 },
  { targetId: 'radar-oujda-01', hour: 55, position: [-2.110, 34.420], mode: '搜索模式', frequencyGHz: 1.26, segment: 2 },
  { targetId: 'radar-oujda-01', hour: 55.5, position: [-2.096, 34.397], mode: '跟踪模式', frequencyGHz: 1.38, segment: 2 },
  { targetId: 'radar-oujda-01', hour: 56, position: [-2.065, 34.378], mode: '跟踪模式', frequencyGHz: 1.38, segment: 2 },
  { targetId: 'radar-oujda-01', hour: 57, position: [-2.020, 34.390], mode: '跟踪模式', frequencyGHz: 1.38, segment: 2 },
  { targetId: 'radar-oujda-01', hour: 62, position: [-1.965, 34.452], mode: '搜索模式', frequencyGHz: 1.30, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 63, position: [-1.930, 34.505], mode: '搜索模式', frequencyGHz: 1.30, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 64, position: [-1.895, 34.558], mode: '跟踪模式', frequencyGHz: 1.42, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 65, position: [-1.862, 34.612], mode: '跟踪模式', frequencyGHz: 1.42, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 65.5, position: [-1.845, 34.642], mode: '搜索模式', frequencyGHz: 1.32, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 66, position: [-1.825, 34.675], mode: '搜索模式', frequencyGHz: 1.32, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 67, position: [-1.802, 34.720], mode: '搜索模式', frequencyGHz: 1.32, segment: 3 },
  { targetId: 'radar-oujda-01', hour: 68, position: [-1.782, 34.764], mode: '搜索模式', frequencyGHz: 1.32, segment: 3 }
]

// 跳频记录仅包含已观测的频率集合，不包含完整跳频序列。
export const communicationIntervals: CommunicationInterval[] = [
  { targetId: 'comm-oujda-01', start: 49, end: 51, signal: '微波中继', tuning: '定频', frequenciesMHz: [4200], deviceId: 'device-c01' },
  { targetId: 'comm-oujda-01', start: 53, end: 56, signal: '微波中继', tuning: '定频', frequenciesMHz: [4500], deviceId: 'device-c01' },
  { targetId: 'comm-oujda-01', start: 64, end: 67, signal: '微波中继', tuning: '定频', frequenciesMHz: [4200], deviceId: 'device-c01' },
  { targetId: 'comm-figuig-01', start: 54, end: 56, signal: '甚高频话音', tuning: '定频', frequenciesMHz: [145.5], deviceId: 'device-c02' },
  { targetId: 'comm-figuig-01', start: 64, end: 66, signal: '甚高频数据', tuning: '跳频', frequenciesMHz: [138, 142, 146, 150], deviceId: 'device-c02', hopRate: 100, dwellMs: 10 },
  { targetId: 'comm-figuig-01', start: 67, end: 68, signal: '甚高频话音', tuning: '定频', frequenciesMHz: [145.5], deviceId: 'device-c02' }
]
