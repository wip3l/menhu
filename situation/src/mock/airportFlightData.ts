import { entityTargets } from './entityData'
import { activityDate, activityEpoch } from './timeAnalysisData'
import { regionDistance, regionHeading } from '../composables/regionAnalysisGeometry'
import type { RawTrajectory, TrackPoint } from '../composables/trajectoryAnalysisModel'

export type AirportAssociation = { airportId: string; time: number | null; reliable: boolean; source: string }
export type AirportFusionRecord = { fusionId: string; entityId: string; type: string; model: string; category: string; country: string; departure: AirportAssociation | null; arrival: AirportAssociation | null; associationHour: number; source: string; annotation: string; closedSource: boolean; complete: boolean; fusionTrack: RawTrajectory | null; adsbTrack: RawTrajectory | null }
export const airportReference = (id: string) => entityTargets.find((t) => t.id === id && t.category === '机场')
const oujda = 'airport-oujda-oud', nador = 'airport-nador-ndr'
const platforms = [
  { entityId: 'air-rmaf-oujda-01', type: '战斗机', model: 'F-5E/F' },
  { entityId: 'air-rmaf-ben-guerir-01', type: '战斗机', model: 'F-16C/D' },
  { entityId: 'air-rmaf-kenitra-01', type: '运输机', model: 'C-130H' }
]
function flightTrack(fusionId: string, entityId: string, start: number, from: string, to: string, variation: number): RawTrajectory {
  const departure = airportReference(from)!, arrival = airportReference(to)!
  const a: [number, number] = [departure.longitude, departure.latitude], b: [number, number] = [arrival.longitude, arrival.latitude]
  const round = from === to
  const controls: [number, number][] = round ? [a, [a[0] + .055, a[1] - .085], [a[0] + .12, a[1] - .20], [-1.70,34.43], [-1.62,34.36], [-1.74,34.48], [a[0] + .035,a[1] - .17], [a[0] + .018,a[1] - .08], a] : [a, [a[0] - .09, a[1] - .035], [a[0] - .26, a[1] - .065], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .12], [b[0] + .25, b[1] - .065], [b[0] + .075,b[1] - .018], b]
  const positions: [number, number][] = []
  controls.slice(1).forEach((control, j) => { const previous = controls[j]; for (let k = j ? 1 : 0; k <= 8; k++) { const ratio = k / 8; positions.push([previous[0] + (control[0] - previous[0]) * ratio + Math.sin(Math.PI * ratio) * Math.sin(variation) * .006, previous[1] + (control[1] - previous[1]) * ratio + Math.sin(Math.PI * ratio) * Math.cos(variation) * .004]) } })
  const lengths = positions.slice(1).map((p, i) => regionDistance(positions[i], p))
  const totalDistance = lengths.reduce((a, b) => a + b, 0)
  const speedWeights = lengths.map((distance, i) => distance / (i < 9 ? 200 + i * 15 : i > lengths.length - 10 ? 180 + (lengths.length - i) * 12 : 430 + 30 * Math.sin(i / 9)))
  let elapsed = 0, cumulative = 0
  const points: TrackPoint[] = positions.map((position, i) => {
    if (i) { elapsed += speedWeights[i - 1]; cumulative += lengths[i - 1] }
    const progress = cumulative / totalDistance
    return { hour: start + elapsed, position, altitude: Math.round(progress < .25 ? progress / .25 * 6200 : progress > .72 ? (1 - progress) / .28 * 6200 : 6200 + Math.sin(progress * 12) * 140), speed: i ? lengths[i - 1] / speedWeights[i - 1] : 200, heading: regionHeading(i ? positions[i - 1] : position, i ? position : positions[1]) }
  })
  return { id: `${fusionId}:融合航迹`, targetId: entityId, region: round ? '乌季达任务观察区' : '乌季达—纳祖尔空中走廊', source: '空情融合航迹', points }
}
const anchor = activityDate(72); anchor.setHours(0, 0, 0, 0)
export const airportFusionRecords: AirportFusionRecord[] = []
for (let day = 89; day >= 0; day--) {
  const dayHour = (anchor.getTime() - day * 86400000 - activityEpoch) / 3600000
  ;[6.6, 8.1, 11.4, 16.2, 18.5, 21.3].forEach((slot, slotIndex) => {
    const sequence = day * 6 + slotIndex, platform = platforms[sequence % platforms.length], start = dayHour + slot + (day % 4) / 20
    if (start < 72 - 2160 || start > 70.5) return
    const from = slotIndex % 3 === 1 ? nador : oujda, to = slotIndex % 3 === 2 ? oujda : from === oujda ? nador : oujda
    const fusionId = `融合目标-${String(sequence + 1).padStart(4, '0')}`
    const raw = flightTrack(fusionId, platform.entityId, start, from, to, sequence)
    const mode = sequence % 10, annotationOnly = mode === 9, partial = mode === 8, manual = mode === 6 || mode === 7 || annotationOnly
    const missingTime = mode === 7 || annotationOnly
    const actualEnd = raw.points[raw.points.length - 1].hour
    const source = manual ? '人工复核标注' : '广播式自动相关监视与空情融合'
    const points = partial ? raw.points.filter((_, i) => i < 14 || i > 22).map((p, i, list) => ({ ...p, breakBefore: i > 0 && p.hour - list[i - 1].hour > .08 })) : raw.points
    const fusionTrack = annotationOnly ? null : { ...raw, source, points: missingTime ? points.slice(2, -2) : points }
    const adsbTrack = manual || annotationOnly ? null : { ...raw, id: `${fusionId}:广播式监视航迹`, source: '广播式自动相关监视', points: partial ? points : points.filter((_, i) => i % 2 === 0 || i === points.length - 1) }
    airportFusionRecords.push({ fusionId, ...platform, category: '军用飞机', country: '摩洛哥', departure: { airportId: from, time: missingTime ? null : start, reliable: !missingTime, source }, arrival: mode === 9 && slotIndex % 2 === 0 ? null : { airportId: to, time: missingTime ? null : actualEnd, reliable: !missingTime, source }, associationHour: actualEnd, source, closedSource: manual, complete: !annotationOnly && !partial, fusionTrack, adsbTrack, annotation: annotationOnly ? '闭源资料人工标注起降机场，未提供可验证时间及连续航迹。' : missingTime ? '机场关联已人工核对；起降时刻缺少独立核验，首末观测点不能直接作为起降时间。' : partial ? '广播式监视与融合航迹中段存在空窗，不能形成完整进离场航线。' : manual ? '闭源空情记录经人工复核机场及起降时刻，未关联广播式监视航迹。' : '机场及起降时刻由广播式监视和融合轨迹交叉核对。' })
  })
}
// 近期记录与边境观察期使用同一业务时钟。
airportFusionRecords.sort((a, b) => a.associationHour - b.associationHour)
