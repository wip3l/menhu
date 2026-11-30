import { activityHours } from '../stores/activityAnalysisStore'
import { initialSituationAlerts } from './alertData'
import type { TargetCoordinate } from '../types/entity'

export type ActivitySession = {
  id: string
  targetId: string
  region: string
  start: number
  end: number
  source: string
  points: { hour: number; position: TargetCoordinate }[]
}

export const activityEpoch = activityHours[0].time.getTime()
export const activityDate = (hour: number) => new Date(activityEpoch + hour * 3600000)
export const activityDateText = (hour: number) => {
  const date = activityDate(hour)
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
const seeds: { targetId: string; region: string; path: TargetCoordinate[]; hours: number[]; duration: number; source: string }[] = [
  { targetId: 'electronic-oujda-01', region: '乌季达观察区', path: [[-1.94,34.735],[-1.98,34.635],[-2.08,34.51],[-2.065,34.378],[-1.93,34.505],[-1.825,34.675]], hours: [7,18], duration: 2.8, source: '地面频谱监测站' },
  { targetId: 'electronic-nador-01', region: '纳祖尔沿岸观察区', path: [[-2.865,35.205],[-2.96,35.17],[-3.10,35.12],[-3.214,35.092],[-3.05,35.158]], hours: [6,16], duration: 1.6, source: '沿岸频谱监测站' },
  { targetId: 'air-rmaf-oujda-01', region: '乌季达任务观察区', path: [[-1.96,34.78],[-1.85,34.63],[-1.70,34.43],[-1.62,34.36],[-1.72,34.48],[-1.87,34.68],[-1.96,34.78]], hours: [8,19], duration: 1.2, source: '空情融合航迹' }
]

// 全部统计共享活动记录；近期重点活动与现有告警及电磁观测使用同一时间基准。
export const activitySessions: ActivitySession[] = []
const anchor = activityDate(72)
anchor.setHours(0,0,0,0)
for (let day = 89; day >= 0; day--) {
  const date = new Date(anchor.getTime() - day * 86400000)
  const dayHour = (date.getTime() - activityEpoch) / 3600000
  seeds.forEach((seed, targetIndex) => {
    if ((day + targetIndex) % 9 === 0) return
    seed.hours.forEach((hour, slot) => {
      if (date.getDay() === 0 && slot === 1 && targetIndex === 2) return
      const start = dayHour + hour + ((day * 7 + targetIndex * 11 + slot) % 5 - 2) / 12
      if (start >= 48 || start < 72 - 2160) return
      const duration = seed.duration + ((day + targetIndex * 3) % 7) / 10 + (day < 14 ? .35 : 0)
      const end = Math.min(start + duration, 48)
      activitySessions.push({ id: `${seed.targetId}:${day}:${slot}`, targetId: seed.targetId, region: seed.region, start, end, source: seed.source, points: seed.path.map((position, index) => ({ hour: index === seed.path.length - 1 ? end : start + (end - start) * index / (seed.path.length - 1), position: [position[0] + Math.sin(day * .3) * .006, position[1] + Math.cos(day * .4) * .004] })) })
    })
  })
}
const recent = [
  { seed: 0, start: 48, end: 52 }, { seed: 0, start: 53, end: 57 }, { seed: 0, start: 62, end: 68 },
  { seed: 1, start: 49, end: 51.5 }, { seed: 1, start: 64, end: 67 },
  { seed: 2, start: 53.25, end: 55.25 }, { seed: 2, start: 64.25, end: 66.5 }
]
recent.forEach(({seed: seedIndex, start, end}, index) => {
  const seed = seeds[seedIndex]
  activitySessions.push({ id: `recent:${index}`, targetId: seed.targetId, region: seed.region, start, end, source: seed.source, points: seed.path.map((position, pointIndex) => ({ hour: pointIndex === seed.path.length - 1 ? end : start + (end - start) * pointIndex / (seed.path.length - 1), position })) })
})
const alert = initialSituationAlerts[0]
;[[53,57],[64,68]].forEach(([start,end], index) => {
  activitySessions.push({ id: `${alert.id}:${index}`, targetId: alert.primaryTargetId, region: alert.zoneName, start, end, source: '边境电子侦察站', points: alert.observations.filter(point => point.hour >= start && point.hour <= end) })
})
activitySessions.sort((a,b) => a.start - b.start)
