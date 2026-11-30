import { radarIntervals, radarTrackPoints, type RadarInterval, type RadarTrackPoint } from './comprehensiveAnalysisData'
import { activityDate } from './timeAnalysisData'
import { entityTargets } from './entityData'
import type { TargetCoordinate } from '../types/entity'

export type RadarStateRecord = RadarInterval & {
  id: string; emitterId: string; fusionTargetId: string; radarType: string; platformType: string; platformModel: string;
  region: string; routeId: string; routeName: string; priUs: number | null; pwUs: number | null;
  source: string; located: boolean; trajectoryStage: string; observedStart: number; observedEnd: number
}
export const radarSources = [
  { targetId: 'radar-oujda-01', emitterId: '辐射源-01', fusionTargetId: 'electronic-oujda-01', radarType: '对空监视雷达', region: '乌季达—陶里尔特', routeId: '雷达路径-01', routeName: '乌季达南部机动路径', baseRF: 1.3 },
  { targetId: 'radar-nador-01', emitterId: '辐射源-02', fusionTargetId: 'electronic-nador-01', radarType: '海岸监视雷达', region: '纳祖尔—阿尔卡曼', routeId: '雷达路径-02', routeName: '纳祖尔沿岸机动路径', baseRF: 9.4 }
]
function enrich(record: RadarInterval, id: string, located: boolean, stage: string, variation = 0): RadarStateRecord {
  const source = radarSources.find((s) => s.targetId === record.targetId)!
  const target = entityTargets.find((t) => t.id === record.targetId)!
  const tracking = record.mode === '跟踪模式', acquisition = record.mode === '捕获模式'
  return { ...record, ...source, id, platformType: '地面机动目标', platformModel: target.model, priUs: (tracking ? 480 : acquisition ? 660 : 980) + variation * 15 + (source.targetId.includes('nador') ? -100 : 0), pwUs: variation === 3 && tracking ? null : +(tracking ? 1.2 + variation * .08 : acquisition ? 2.2 + variation * .1 : 4.1 + variation * .18).toFixed(2), source: located ? '频谱监测与位置融合' : '频谱监测 · 时间关联', located, trajectoryStage: located ? stage : '轨迹阶段未关联', observedStart: record.start, observedEnd: record.end }
}
export const radarStateRecords: RadarStateRecord[] = radarIntervals.map((r, i) => enrich(r, `雷达状态-乌季达-${i + 1}`, true, i < 2 ? '向南机动段' : i < 4 ? '南部转向段' : '北向返回段', i % 4))
export const radarObservationTrack: RadarTrackPoint[] = [...radarTrackPoints]
const anchor = activityDate(72); anchor.setHours(0, 0, 0, 0)
const epoch = activityDate(0).getTime()
// 历史与近期观测共享业务时钟；空窗不补造状态，时间关联不补造位置。
for (let day = 89; day >= 0; day--) {
  const baseHour = (anchor.getTime() - day * 86400000 - epoch) / 3600000
  radarSources.forEach((source, sourceIndex) => {
    ;[7.2, 16.1].forEach((slot, slotIndex) => {
      const start = baseHour + slot + sourceIndex * .6 + day % 3 * .1
      if (start < -2088 || start + 3.1 > 72 || (sourceIndex === 0 && start + 3.1 > 48)) return
      const segment = 100 + day * 4 + sourceIndex * 2 + slotIndex
      const phases = [{ start: 0, end: 1.1, mode: '搜索模式', stage: '向外机动段' }, { start: 1.1, end: 1.6, mode: sourceIndex ? '捕获模式' : '跟踪模式', stage: '转向过渡段' }, { start: 1.6, end: 2.3, mode: '跟踪模式', stage: '稳定机动段' }, { start: 2.3, end: 3.1, mode: '搜索模式', stage: '返回机动段' }]
      const located = (day + slotIndex) % 7 !== 2
      const target = entityTargets.find((t) => t.id === source.targetId)!
      const positions: TargetCoordinate[] = (target.route ?? [[target.longitude, target.latitude]]).map((p) => [p[0], p[1]])
      phases.forEach((phase, phaseIndex) => {
        const record = enrich({ targetId: source.targetId, start: start + phase.start, end: start + phase.end, mode: phase.mode, pri: phase.mode === '搜索模式' ? '固定脉冲间隔' : phase.mode === '捕获模式' ? '抖动脉冲间隔' : '参差脉冲间隔', frequencyGHz: +(source.baseRF + (phase.mode === '跟踪模式' ? .08 : phase.mode === '捕获模式' ? .04 : 0) + Math.sin(day * .7 + slotIndex) * .025).toFixed(3) }, `雷达状态-${segment}-${phaseIndex}`, located, phase.stage, day % 4)
        radarStateRecords.push(record)
        if (!located) return
        const a = positions[phaseIndex % positions.length], b = positions[(phaseIndex + 1) % positions.length]
        ;[0, .5, 1].forEach((ratio) => {
          // 相邻状态的共同端点只保留后一个模式，避免同一时刻出现两种状态。
          if (ratio === 1 && phaseIndex < phases.length - 1) return
          radarObservationTrack.push({ targetId: source.targetId, hour: record.start + (record.end - record.start) * ratio, position: [a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio], mode: record.mode, frequencyGHz: record.frequencyGHz, segment })
        })
      })
    })
  })
}
radarStateRecords.sort((a, b) => a.start - b.start || a.targetId.localeCompare(b.targetId))
radarObservationTrack.sort((a, b) => a.targetId.localeCompare(b.targetId) || a.hour - b.hour)
