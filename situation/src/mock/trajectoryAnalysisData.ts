import { activitySessions } from './timeAnalysisData'
import { entityTargets } from './entityData'
import { regionDistance, regionHeading } from '../composables/regionAnalysisGeometry'
import { analyzeTrajectory, type RawTrajectory, type TrackPoint } from '../composables/trajectoryAnalysisModel'
import { clusterTrajectories } from '../composables/trajectoryAnalysisModel'
import { airportFusionRecords, airportReference } from './airportFlightData'
import { extractAirportLeg, type AirportSide } from '../composables/airportAnalysisModel'

// 各视图共用业务时钟和活动记录；地面目标不补造飞行高度。
function groundRecord(session: typeof activitySessions[number]): RawTrajectory {
  const points: TrackPoint[] = session.points.map((point, index, all) => {
    const a = index ? all[index - 1] : point, b = index ? point : all[1] ?? point
    return { ...point, altitude: null, speed: b.hour > a.hour ? regionDistance(a.position, b.position) / (b.hour - a.hour) : null, heading: b.hour > a.hour ? regionHeading(a.position, b.position) : null }
  })
  return { id: session.id, targetId: session.targetId, region: session.region, source: session.source, points }
}
function flightRecord(session: typeof activitySessions[number], index: number, variant = 0): RawTrajectory {
  const duration = session.end - session.start, loops = duration < .75 ? duration * 4 : Math.max(3, Math.round(duration * 4)), count = Math.ceil(loops * 24) + 1
  const westShift = Math.sin(index * .3) * .018 + variant * .012
  const positions = Array.from({ length: count }, (_, i): [number, number] => { const angle = i / (count - 1) * loops * Math.PI * 2; return [-1.87 + westShift + .21 * Math.cos(angle), 34.56 + .115 * Math.sin(angle)] })
  const weights = positions.slice(1).map((point, i) => regionDistance(positions[i], point) / (480 + 65 * Math.sin(i / 18) + variant * 22))
  const total = weights.reduce((a, b) => a + b, 0)
  let elapsed = 0
  const all: TrackPoint[] = positions.map((position, i) => {
    if (i) elapsed += weights[i - 1] / total * duration
    const progress = i / (count - 1)
    const altitude = duration < .75 ? 6500 + Math.sin(progress * Math.PI * 2) * duration * 150 : progress < .13 ? 2200 + progress / .13 * 4900 : progress > .86 ? 7100 - (progress - .86) / .14 * 4000 : 7100 + Math.sin(progress * Math.PI * 4) * 80 + variant * 180
    const previous = positions[Math.max(0, i - 1)], next = positions[Math.min(count - 1, i + 1)]
    const hours = i ? weights[i - 1] / total * duration : weights[0] / total * duration
    return { hour: session.start + elapsed + variant * .35, position, altitude: Math.round(altitude), speed: regionDistance(i ? previous : position, i ? position : next) / hours, heading: regionHeading(i ? previous : position, i ? position : next) }
  })
  // 保留部分航迹的观测空窗，图表、距离和地图均不跨空窗连接。
  const gap = index % 7 === 2 && variant === 0
  const points = gap ? all.filter((_, i) => i < Math.floor(count * .42) || i > Math.floor(count * .48)).map((p, i, list) => ({ ...p, breakBefore: i > 0 && p.hour - list[i - 1].hour > duration / count * 3 })) : all
  return { id: variant ? `${session.id}:关联样本:${variant}` : session.id, targetId: variant ? 'air-rmaf-ben-guerir-01' : session.targetId, region: session.region, source: '空情融合航迹', points: points.filter((p) => p.hour <= 72) }
}
const rawRecords: RawTrajectory[] = activitySessions.flatMap((session, index) => {
  const target = entityTargets.find((item) => item.id === session.targetId)
  if (target?.category === '军用飞机') return [flightRecord(session, index), ...(index % 3 === 0 ? [flightRecord(session, index, 1)] : [])]
  return target?.category === '电子目标' ? [groundRecord(session)] : []
})
export const trajectorySessions = [...rawRecords, ...airportFusionRecords.flatMap((record) => record.fusionTrack ? [record.fusionTrack] : [])].filter((record) => record.points.length >= 2).map(analyzeTrajectory).sort((a, b) => a.start - b.start)

// 机场视图查询共享进离场航线成果，不在界面筛选时重新聚类。
export const airportLegCatalog = airportFusionRecords.flatMap((record) => (['departure', 'arrival'] as AirportSide[]).flatMap((side) => {
  const association = record[side], airport = association && airportReference(association.airportId)
  const track = airport ? extractAirportLeg(record, side, [airport.longitude, airport.latitude]) : null
  return track && association ? [{ fusionId: record.fusionId, airportId: association.airportId, side, track }] : []
}))
export const airportRouteCatalog = [...new Set(airportLegCatalog.map((leg) => `${leg.airportId}:${leg.side}`))].flatMap((key) => {
  const legs = airportLegCatalog.filter((leg) => `${leg.airportId}:${leg.side}` === key), first = legs[0]
  return clusterTrajectories(legs.map((leg) => leg.track)).map((route, i) => ({ ...route, id: `机场航线:${key}:${i}`, name: `${airportReference(first.airportId)?.name ?? ''}·${first.side === 'departure' ? '离场' : '进场'}航线${i + 1}`, airportId: first.airportId, side: first.side }))
})
