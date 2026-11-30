import { computed } from 'vue'
import { entityTargets } from '../mock/entityData'
import { activityDate, activityDateText, activitySessions, type ActivitySession } from '../mock/timeAnalysisData'
import { analysisBounds, analysisStartHour, analysisTargets, comprehensiveState } from './comprehensiveAnalysisStore'

export type VisibleActivitySession = ActivitySession & { visibleStart: number; visibleEnd: number; visiblePoints: ActivitySession['points'] }

export function activitySessionsFor(targets = analysisTargets.value): VisibleActivitySession[] {
  const ids = new Set(targets.map((target) => target.id))
  const bounds = analysisBounds.value
  return activitySessions.flatMap((session) => {
    if (!ids.has(session.targetId) || session.end <= analysisStartHour.value || session.start >= 72) return []
    const visiblePoints = session.points.filter((point) => point.hour >= analysisStartHour.value && point.hour <= 72 && (!bounds || (point.position[0] >= bounds.west && point.position[0] <= bounds.east && point.position[1] >= bounds.south && point.position[1] <= bounds.north)))
    if (!visiblePoints.length) return []
    return [{ ...session, visibleStart: Math.max(session.start, analysisStartHour.value), visibleEnd: Math.min(session.end, 72), visiblePoints }]
  })
}
export const filteredActivitySessions = computed(() => activitySessionsFor())

export function timeStatsFor(sessions = filteredActivitySessions.value, targetCount = analysisTargets.value.length) {
  const duration = sessions.reduce((sum, session) => sum + (session.visibleEnd - session.visibleStart), 0)
  const hours = Array.from({ length: 24 }, (_, hour) => sessions.filter((session) => activityDate(session.visibleStart).getHours() === hour).length)
  const peak = Math.max(...hours)
  const peakHours = hours.flatMap((count, hour) => count === peak && peak > 0 ? [hour] : [])
  const regions = [...new Set(sessions.map((session) => session.region))]
  const sources = [...new Set(sessions.map((session) => session.source))]
  const earliest = sessions[0]?.visibleStart
  const latest = sessions.length ? Math.max(...sessions.map((session) => session.visibleEnd)) : undefined
  return { targets: targetCount, activeTargets: new Set(sessions.map((session) => session.targetId)).size, count: sessions.length, duration, average: sessions.length ? duration / sessions.length : 0, earliest, latest, peakHours, regions, sources }
}
export const timeAnalysisStats = computed(() => timeStatsFor())

export const selectedTimeSessions = computed(() => {
  const ids = comprehensiveState.selectedSessionIds
  const sessions = filteredActivitySessions.value
  if (!ids.length) return comprehensiveState.selectedTimeLabel ? [] : sessions.slice(-3)
  const selected = new Set(ids)
  return sessions.filter((session) => selected.has(session.id)).slice(-24)
})

export const timeIntervals = computed(() => {
  const groups = new Map<string, VisibleActivitySession[]>()
  filteredActivitySessions.value.forEach((session) => groups.set(session.targetId, [...(groups.get(session.targetId) ?? []), session]))
  return [...groups].flatMap(([targetId, sessions]) => sessions.slice(1).map((session, index) => ({ targetId, sessionId: session.id, hours: Math.max(0, session.visibleStart - sessions[index].visibleEnd) })))
})

export function timeCandidateFor(sessions = filteredActivitySessions.value) {
  const stats = timeStatsFor(sessions)
  const groups = new Map<string, Set<string>>()
  sessions.forEach((session) => {
    const date = activityDate(session.visibleStart)
    const key = `${session.targetId}:${date.getHours()}`
    const day = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
    groups.set(key, new Set([...(groups.get(key) ?? []), day]))
  })
  const coverageDays = stats.earliest === undefined || stats.latest === undefined ? 0 : (stats.latest - stats.earliest) / 24
  return [...groups].map(([key, days]) => ({ targetId: key.slice(0, key.lastIndexOf(':')), hour: Number(key.slice(key.lastIndexOf(':') + 1)), repeats: days.size, coverageDays })).filter((item) => item.repeats >= 3 && item.coverageDays >= 6).sort((a, b) => b.repeats - a.repeats)[0] ?? null
}
export const timeCandidate = computed(() => timeCandidateFor())

export const timeComparison = computed(() => {
  const key = comprehensiveState.compareBy
  const groups = new Map<string, VisibleActivitySession[]>()
  filteredActivitySessions.value.forEach((session) => {
    const target = entityTargets.find((item) => item.id === session.targetId)
    const name = key === 'model' ? target?.model : key === 'category' ? target?.category : key === 'country' ? target?.country : target?.name
    if (name) groups.set(name, [...(groups.get(name) ?? []), session])
  })
  return [...groups].map(([name, sessions]) => ({ name, count: sessions.length, average: sessions.reduce((sum, item) => sum + item.visibleEnd - item.visibleStart, 0) / sessions.length, region: [...new Set(sessions.map((item) => item.region))].join('、'), sessionIds: sessions.map((item) => item.id) })).sort((a, b) => b.count - a.count)
})

export function selectTimeSessions(sessionIds: string[], label: string) {
  comprehensiveState.selectedSessionIds = [...sessionIds]
  comprehensiveState.selectedTimeLabel = label
}

export function timeRangeLabel(hours: number) {
  return hours >= 24 && hours % 24 === 0 ? `近${hours / 24}天` : `近${hours}小时`
}

export { activityDate, activityDateText }
