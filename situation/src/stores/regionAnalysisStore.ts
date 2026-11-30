import { computed } from 'vue'
import { entityTargets } from '../mock/entityData'
import { activityDate, activityDateText, activitySessions } from '../mock/timeAnalysisData'
import { analysisBounds, analysisStartHour, analysisTargets, comprehensiveState } from './comprehensiveAnalysisStore'
import { selectTimeSessions } from './timeAnalysisStore'
import { clipRegionSession, clipRegionToCells, regionDistance, regionDirection, regionHeading, type RegionSession } from '../composables/regionAnalysisGeometry'
import { communicationIntervals, radarIntervals } from '../mock/comprehensiveAnalysisData'

export type RegionTransition = {
  session: RegionSession
  targetName: string
  enter: { time: number; position: [number, number]; direction: string }
  leave: { time: number; position: [number, number]; direction: string }
  stayHours: number
  distanceKm: number
  reliableRoute: boolean
}

function transitionOf(session: RegionTransition['session']): RegionTransition {
  const points = session.visiblePoints
  const first = session.crossings.find((item) => item.kind === 'entry')?.point ?? points[0]
  const last = session.crossings.filter((item) => item.kind === 'exit').pop()?.point ?? points[points.length - 1]
  const firstRun = session.visibleRuns.find((run) => run.includes(first)) ?? session.visibleRuns[0]
  const lastRun = session.visibleRuns.find((run) => run.includes(last)) ?? session.visibleRuns[session.visibleRuns.length - 1]
  const next = firstRun[1] ?? first
  const beforeLast = lastRun[lastRun.length - 2] ?? last
  const distance = session.visibleRuns.reduce((sum, run) => sum + run.slice(1).reduce((length, point, index) => length + regionDistance(run[index].position, point.position), 0), 0)
  return {
    session,
    targetName: entityTargets.find((target) => target.id === session.targetId)?.name ?? session.targetId,
    enter: { time: first.hour, position: first.position, direction: regionDirection(first.position, next.position) },
    leave: { time: last.hour, position: last.position, direction: regionDirection(beforeLast.position, last.position) },
    stayHours: session.observedHours,
    distanceKm: distance,
    reliableRoute: false
  }
}

export function regionSessionsFor(targets = analysisTargets.value, applyHotspot = true): RegionSession[] {
  const bounds = analysisBounds.value
  if (!bounds) return []
  const ids = new Set(targets.map((target) => target.id))
  return activitySessions.flatMap((session) => {
    if (!ids.has(session.targetId) || session.end <= analysisStartHour.value || session.start >= 72) return []
    const visible = clipRegionSession(session, bounds, analysisStartHour.value, 72)
    const focused = visible && applyHotspot ? clipRegionToCells(visible, comprehensiveState.regionHotspotBounds) : visible
    return focused ? [focused] : []
  })
}
export const regionSessions = computed(() => regionSessionsFor())
export const selectedRegionSessions = computed(() => {
  const ids = new Set(comprehensiveState.selectedSessionIds)
  return ids.size ? regionSessions.value.filter((session) => ids.has(session.id)).slice(-24) : comprehensiveState.selectedTimeLabel ? [] : regionSessions.value.slice(-6)
})
export const regionTransitionsFor = (sessions = regionSessions.value) => sessions.map(transitionOf)
export const regionTransitions = computed(() => regionTransitionsFor())
export function regionStatsFor(sessions = regionSessions.value) {
  const transitions = regionTransitionsFor(sessions)
  const regions = [...new Set(sessions.map((session) => session.region))]
  const byHour = Array.from({ length: 24 }, (_, hour) => sessions.filter((session) => activityDate(session.visibleStart).getHours() === hour).length)
  const peak = Math.max(0, ...byHour)
  const peakHours = byHour.flatMap((count, hour) => count === peak && peak > 0 ? [hour] : [])
  const totalStay = transitions.reduce((sum, item) => sum + item.stayHours, 0)
  const totalDistance = transitions.reduce((sum, item) => sum + item.distanceKm, 0)
  const earliest = sessions.length ? Math.min(...sessions.map((session) => session.visibleStart)) : undefined
  const latest = sessions.length ? Math.max(...sessions.map((session) => session.visibleEnd)) : undefined
  const targetCounts = [...new Set(sessions.map((session) => session.targetId))].map((targetId) => ({ targetId, name: entityTargets.find((target) => target.id === targetId)?.name ?? targetId, count: sessions.filter((session) => session.targetId === targetId).length })).sort((a, b) => b.count - a.count)
  return { targets: new Set(sessions.map((session) => session.targetId)).size, sessions: sessions.length, entries: sessions.reduce((sum, session) => sum + session.crossings.filter((item) => item.kind === 'entry').length, 0), exits: sessions.reduce((sum, session) => sum + session.crossings.filter((item) => item.kind === 'exit').length, 0), totalStay, averageStay: transitions.length ? totalStay / transitions.length : 0, totalDistance, regions, peakHours, peakCount: peak, earliest, latest, targetCounts, sources: [...new Set(sessions.map((session) => session.source))] }
}
export const regionStats = computed(() => regionStatsFor())

export const regionTimeBuckets = computed(() => {
  const mode = comprehensiveState.regionTimeView
  const keyFor = (hour: number) => {
    const date = activityDate(hour)
    if (mode === 'hour') return `${String(date.getHours()).padStart(2, '0')}时`
    if (mode === 'month') return `${date.getFullYear()}年${date.getMonth() + 1}月`
    if (mode === 'week') { const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()); day.setDate(day.getDate() - (day.getDay() + 6) % 7); return `${day.getMonth() + 1}月${day.getDate()}日当周` }
    return `${date.getMonth() + 1}月${date.getDate()}日`
  }
  const labels = new Set<string>()
  if (mode === 'hour') for (let hour = 0; hour < 24; hour++) labels.add(`${String(hour).padStart(2, '0')}时`)
  else {
    labels.add(keyFor(analysisStartHour.value))
    for (let hour = analysisStartHour.value; hour < 72; hour += 1) labels.add(keyFor(hour))
  }
  return [...labels].map((label) => { const items = regionSessions.value.filter((session) => keyFor(session.visibleStart) === label); return { label, value: items.length, sessionIds: items.map((session) => session.id) } })
})

export const regionGrid = computed(() => {
  const cells = new Map<string, { longitude: number; latitude: number; value: number; sessionIds: string[] }>()
  regionSessions.value.forEach((session) => session.visiblePoints.forEach((point) => { const longitude = Number((Math.round(point.position[0] * 20) / 20).toFixed(2)); const latitude = Number((Math.round(point.position[1] * 20) / 20).toFixed(2)); const key = `${longitude}:${latitude}`; const item = cells.get(key) ?? { longitude, latitude, value: 0, sessionIds: [] }; item.value += 1; if (!item.sessionIds.includes(session.id)) item.sessionIds.push(session.id); cells.set(key, item) }))
  return [...cells.values()]
})

export const regionShapesFor = (sessions = regionSessions.value) => sessions.map((session) => {
  const points = session.visiblePoints
  const first = points[0]?.position
  const last = points[points.length - 1]?.position
  const distance = session.visibleRuns.reduce((sum, run) => sum + run.slice(1).reduce((length, point, index) => length + regionDistance(run[index].position, point.position), 0), 0)
  const close = first && last ? regionDistance(first, last) < Math.max(.8, distance / 10) : false
  const turns = session.visibleRuns.flatMap((run) => { const headings = run.slice(1).map((point, index) => regionHeading(run[index].position, point.position)); return headings.slice(1).map((heading, index) => Math.min(Math.abs(heading - headings[index]), 360 - Math.abs(heading - headings[index]))) })
  const turnCount = turns.filter((turn) => turn > 35).length
  const shape = session.visibleRuns.length > 1 ? '分段轨迹' : close && points.length >= 6 ? '闭合往返候选' : turns.some((turn) => turn >= 135) ? '往返轨迹候选' : turnCount >= 3 ? '不规则转向候选' : '单向经过候选'
  const longitude = points.map((point) => point.position[0]), latitude = points.map((point) => point.position[1])
  return { id: session.id, shape, targetId: session.targetId, targetName: entityTargets.find((target) => target.id === session.targetId)?.name ?? session.targetId, time: activityDateText(session.visibleStart), points: points.length, distanceKm: distance, turnCount, maxTurn: Math.max(0, ...turns), center: [(Math.min(...longitude) + Math.max(...longitude)) / 2, (Math.min(...latitude) + Math.max(...latitude)) / 2] as [number, number], widthKm: (Math.max(...longitude) - Math.min(...longitude)) * 111 * Math.cos((first?.[1] ?? 34) * Math.PI / 180), heightKm: (Math.max(...latitude) - Math.min(...latitude)) * 111, sessionIds: [session.id] }
}).sort((a, b) => b.distanceKm - a.distanceKm)
export const regionShapeCandidates = computed(() => regionShapesFor())

export function selectRegionSessions(ids: string[], label: string) {
  selectTimeSessions(ids, label)
}

export function formatRegionDuration(hours: number) {
  return hours < 1 ? `${Math.round(hours * 60)}分钟` : `${hours.toFixed(1)}小时`
}
export function regionTargetName(id: string) { return entityTargets.find((target) => target.id === id)?.name ?? id }

export const regionGroups = computed(() => {
  const groups = new Map<string, RegionTransition[]>()
  for (const item of regionTransitions.value) {
    const target = entityTargets.find((target) => target.id === item.session.targetId)
    const by = comprehensiveState.regionGroupBy
    const name = (by === 'model' ? target?.model : by === 'country' ? target?.country : by === 'target' ? target?.name : target?.category) ?? '未分类目标'
    groups.set(name, [...(groups.get(name) ?? []), item])
  }
  return [...groups].map(([name, records]) => ({ name, targets: new Set(records.map((item) => item.session.targetId)).size, count: records.length, averageStay: records.reduce((sum, item) => sum + item.stayHours, 0) / records.length, regions: [...new Set(records.map((item) => item.session.region))], directions: [...new Set(records.filter((item) => item.session.entryObserved).map((item) => item.enter.direction))], sessionIds: records.map((item) => item.session.id) })).sort((a, b) => b.count - a.count)
})

export const regionCoActivities = computed(() => {
  const sessions = [...regionSessions.value].sort((a, b) => a.visibleStart - b.visibleStart)
  const overlaps: { id: string; names: string[]; start: number; end: number; duration: number; region: string; sessionIds: string[] }[] = []
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i], b = sessions[j]
      if (b.visibleStart >= a.visibleEnd) break
      if (a.targetId === b.targetId) continue
      for (const ar of a.visibleRuns) for (const br of b.visibleRuns) {
        const start = Math.max(ar[0].hour, br[0].hour), end = Math.min(ar[ar.length - 1].hour, br[br.length - 1].hour)
        const center = (run: typeof ar): [number, number] => [run.reduce((sum, p) => sum + p.position[0], 0) / run.length, run.reduce((sum, p) => sum + p.position[1], 0) / run.length]
        if (end <= start || regionDistance(center(ar), center(br)) > 50) continue
        overlaps.push({ id: `${a.id}:${b.id}:${start}`, names: [regionTargetName(a.targetId), regionTargetName(b.targetId)], start, end, duration: end - start, region: a.region === b.region ? a.region : `${a.region} / ${b.region}`, sessionIds: [a.id, b.id] })
      }
    }
  }
  return overlaps.sort((a, b) => b.start - a.start)
})

export const regionElectromagnetic = computed(() => {
  const bounds = analysisBounds.value
  if (!bounds || !regionSessions.value.length) return []
  const inBounds = (id: string) => {
    const target = entityTargets.find((target) => target.id === id)
    return target && target.longitude >= bounds.west && target.longitude <= bounds.east && target.latitude >= bounds.south && target.latitude <= bounds.north
  }
  const overlaps = (start: number, end: number) => regionSessions.value.filter((session) => session.visibleRuns.some((run) => run[0].hour < end && run[run.length - 1].hour > start))
  const radar = radarIntervals.filter((item) => inBounds(item.targetId)).map((item) => ({ targetId: item.targetId, kind: '雷达' as const, start: item.start, end: item.end, state: `${item.mode} · ${item.frequencyGHz.toFixed(2)}吉赫兹`, parameter: item.pri }))
  const communication = communicationIntervals.filter((item) => inBounds(item.targetId)).map((item) => ({ targetId: item.targetId, kind: '通信' as const, start: item.start, end: item.end, state: `${item.signal} · ${item.tuning}`, parameter: `${item.frequenciesMHz.join('、')}兆赫` }))
  return [...radar, ...communication].flatMap((item) => {
    const start = Math.max(item.start, analysisStartHour.value), end = Math.min(item.end, 72)
    if (end <= start) return []
    const sessions = overlaps(start, end)
    if (!sessions.length) return []
    return [{ ...item, start, end, name: regionTargetName(item.targetId), sessionIds: sessions.map((session) => session.id), association: '区域内时间重合；目标关联未确认' }]
  }).sort((a, b) => b.start - a.start)
})

export const regionBehaviorCandidates = computed(() => {
  return regionShapeCandidates.value.filter((item) => item.turnCount >= 1).slice(0, 8).map((item) => ({ ...item, behavior: item.shape.includes('往返') ? '往返活动候选' : '转向活动候选', confidence: item.points >= 6 ? '中' : '低', basis: `${item.points}个轨迹点 · ${item.turnCount}次超过35°的转向 · 覆盖${item.distanceKm.toFixed(1)}千米`, missing: '缺少可靠任务属性与目标电磁关联，保留行为候选' }))
})
