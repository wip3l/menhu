import { communicationIntervals, type CommunicationInterval } from './comprehensiveAnalysisData'
import { entityTargets } from './entityData'
import { trajectorySessions } from './trajectoryAnalysisData'
import { activityDate } from './timeAnalysisData'
import type { TargetCoordinate } from '../types/entity'

export type CommunicationPoint = { hour: number; position: TargetCoordinate; interpolated?: boolean }
export type CommunicationRecord = CommunicationInterval & {
  id: string; signalId: string; fusionTargetId: string; platformType: string; platformModel: string;
  region: string; routeName: string; stage: string; source: string; observedStart: number; observedEnd: number;
  points: CommunicationPoint[]; sequenceComplete: false
}
export const communicationSignalColors: Record<string, string> = {
  敌我识别: '#4da8ff', 塔康导航: '#e8bb64', 十六号数据链: '#56cabb', 战术目标网络: '#bd79d7',
  微波中继: '#4da8ff', 甚高频话音: '#56cabb', 甚高频数据: '#bd79d7', 超高频数据: '#e8bb64'
}
export const communicationSignalNames = ['敌我识别', '塔康导航', '十六号数据链', '战术目标网络', '微波中继', '甚高频话音', '甚高频数据', '超高频数据']
export const communicationShortName = (id: string) => entityTargets.find(t => t.id === id)?.name.match(/C-\d+/)?.[0] ?? '通信目标'
export const communicationRecords: CommunicationRecord[] = []
function add(record: CommunicationInterval, id: string, region: string, routeName: string, stage: string, points: CommunicationPoint[], fusion: string, platformType = '地面机动目标', platformModel?: string) {
  const target = entityTargets.find(t => t.id === record.targetId)!
  communicationRecords.push({ ...record, deviceId: record.deviceId === 'device-c01' ? '发射设备-地面01' : record.deviceId === 'device-c02' ? '发射设备-地面02' : record.deviceId, id, signalId: `${communicationShortName(record.targetId)}·${record.signal}`, fusionTargetId: fusion,
    platformType, platformModel: platformModel ?? target.model, region, routeName: points.length ? routeName : '路径未可靠关联',
    stage: points.length ? stage : '仅时间关联', source: points.length ? '通信侦收与轨迹融合' : '通信侦收 · 时间关联',
    observedStart: record.start, observedEnd: record.end, points, sequenceComplete: false })
}
// 近期保留已有观测；没有轨迹定位依据的历史记录只保留时间关联。
communicationIntervals.forEach((record, i) => add(record, `通信状态-近期-${i}`, record.targetId.includes('figuig') ? '菲吉格' : '乌季达', '', '', [], record.targetId.includes('figuig') ? 'electronic-figuig-01' : 'electronic-oujda-01'))
;['comm-oujda-01', 'comm-figuig-01'].forEach((targetId, index) => {
  const target = entityTargets.find(t => t.id === targetId)!, start = index ? 58 : 57
  const cuts = [0, .8, 2.1, 3], points = cuts.map((hour, n) => ({ hour: start + hour, position: [...target.route![n]] as TargetCoordinate }))
  const signals = index ? ['甚高频话音', '甚高频数据', '甚高频话音'] : ['微波中继', '超高频数据', '微波中继']
  signals.forEach((signal, phase) => add({ targetId, start: start + cuts[phase], end: start + cuts[phase + 1], signal, tuning: phase === 1 ? '跳频' : '定频',
    frequenciesMHz: phase === 1 ? index ? [138, 142, 146, 150] : [225, 232, 240, 248] : [index ? 145.5 : 4200],
    deviceId: index ? '发射设备-地面02' : '发射设备-地面01', hopRate: phase === 1 ? index ? 100 : 200 : undefined, dwellMs: phase === 1 ? index ? 10 : 5 : undefined },
    `通信状态-近期机动-${index}-${phase}`, index ? '菲吉格' : '乌季达', index ? '菲吉格北部机动路径' : '乌季达南部机动路径', ['向外机动', '中段机动', '返回机动'][phase], points,
    index ? 'electronic-figuig-01' : 'electronic-oujda-01'))
})
const anchor = activityDate(72); anchor.setHours(0, 0, 0, 0)
const epoch = activityDate(0).getTime()
for (let day = 89; day >= 0; day--) {
  const base = (anchor.getTime() - day * 86400000 - epoch) / 3600000
  ;['comm-oujda-01', 'comm-figuig-01'].forEach((targetId, index) => {
    const target = entityTargets.find(t => t.id === targetId)!
    ;[7.4, 16.2].forEach((slot, slotIndex) => {
      const start = base + slot + index * .35 + day % 3 * .1
      if (start < -2088 || start + 3 > 48) return
      const cuts = [0, .8, 2.1, 3]
      const located = (day + slotIndex) % 5 !== 2
      const points = cuts.map((hour, n) => ({ hour: start + hour, position: [...target.route![n]] as TargetCoordinate }))
      const signals = index ? ['甚高频话音', '甚高频数据', '甚高频话音'] : ['微波中继', '超高频数据', '微波中继']
      signals.forEach((signal, phase) => {
        const hopping = phase === 1
        add({ targetId, start: start + cuts[phase], end: start + cuts[phase + 1], signal, tuning: hopping ? '跳频' : '定频',
          frequenciesMHz: hopping ? index ? [138, 142, 146, 150] : [225, 232, 240, 248] : [index ? 145.5 : day % 3 ? 4200 : 4500],
          deviceId: index ? '发射设备-地面02' : '发射设备-地面01', hopRate: hopping && day % 9 !== 3 ? index ? 100 : 200 : undefined,
          dwellMs: hopping && day % 9 !== 3 ? index ? 10 : 5 : undefined }, `通信状态-${day}-${index}-${slotIndex}-${phase}`,
          index ? '菲吉格' : '乌季达', index ? '菲吉格北部机动路径' : '乌季达南部机动路径', ['向外机动', '中段机动', '返回机动'][phase],
          located ? points : [], index ? 'electronic-figuig-01' : 'electronic-oujda-01')
      })
    })
  })
}
// 机载信号复用轨迹分析中的飞行样本；同一通信目标只选取时间不重叠的完整样本。
let latestCommunicationFlightEnd = -Infinity
trajectorySessions.filter(t => t.targetId === 'air-rmaf-ben-guerir-01' && t.start >= -2088 && t.end <= 72 && t.points.some(p => p.position[0] >= -3.4 && p.position[0] <= .15 && p.position[1] >= 31.75 && p.position[1] <= 35.35)).sort((a, b) => a.start - b.start).filter(track => {
  if (track.start < latestCommunicationFlightEnd - 1e-7) return false
  latestCommunicationFlightEnd = track.end; return true
}).forEach((track, flight) => {
  const runs: CommunicationPoint[][] = []
  track.points.forEach(p => { if (p.breakBefore || !runs.length) runs.push([]); runs[runs.length - 1].push({ hour: p.hour, position: p.position }) })
  runs.filter(run => run.length > 1).forEach((run, runIndex) => {
    const start = run[0].hour, end = run[run.length - 1].hour
    const cuts = [start, start + (end - start) * .28, start + (end - start) * .73, end]
    const pointAt = (hour: number): CommunicationPoint => {
      const exact = run.find(p => Math.abs(p.hour - hour) < 1e-7)
      if (exact) return exact
      const n = run.findIndex(p => p.hour > hour), a = run[n - 1], b = run[n], ratio = (hour - a.hour) / (b.hour - a.hour)
      return { hour, position: [a.position[0] + (b.position[0] - a.position[0]) * ratio, a.position[1] + (b.position[1] - a.position[1]) * ratio], interpolated: true }
    }
    const points = [...run, ...cuts.slice(1, -1).map(pointAt)].sort((a, b) => a.hour - b.hour)
    ;['comm-air-ident-01', 'comm-air-link-01'].forEach((targetId, sourceIndex) => {
      const signals = sourceIndex ? ['十六号数据链', '战术目标网络', '十六号数据链'] : ['敌我识别', '塔康导航', '敌我识别']
      signals.forEach((signal, phase) => {
        const located = flight % 6 !== 2
        add({ targetId, start: cuts[phase], end: cuts[phase + 1], signal, tuning: sourceIndex ? '跳频' : '定频',
          frequenciesMHz: sourceIndex ? phase === 1 ? [1770, 1810, 1850] : [969, 1008, 1050, 1113, 1206] : [phase === 1 ? 1138 : 1090],
          deviceId: sourceIndex ? '发射设备-机载02' : '发射设备-机载01', hopRate: sourceIndex && phase !== 1 ? 76900 : undefined,
          dwellMs: sourceIndex && phase !== 1 ? .013 : undefined }, `通信状态-机载-${flight}-${runIndex}-${sourceIndex}-${phase}`, track.region,
          '乌季达空域重复航线候选', ['前段飞行', '中段飞行', '后段飞行'][phase], located ? points : [], track.targetId, '空中目标', 'F-16C/D')
      })
    })
  })
})
communicationRecords.sort((a, b) => a.start - b.start || a.targetId.localeCompare(b.targetId))
