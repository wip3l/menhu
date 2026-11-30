import { computed } from 'vue'
import { entityTargets } from '../mock/entityData'
import { activityState } from './activityAnalysisStore'
import { comprehensiveState, filteredTrajectoryRecords, analysisBounds } from './comprehensiveAnalysisStore'
import { clusterTrajectories, meanRange, headingRange, trackPointAtHour } from '../composables/trajectoryAnalysisModel'
import { clipRegionSession, regionDistance } from '../composables/regionAnalysisGeometry'
import { activityDate, activityDateText } from '../mock/timeAnalysisData'

export const targetById = (id: string) => entityTargets.find((target) => target.id === id)
// 等模块初始化完成后再读取综合分析记录，避免循环依赖中提前访问常量。
export const filteredTrajectorySessions = computed(() => filteredTrajectoryRecords.value)
export const routeCandidates = computed(() => clusterTrajectories(filteredTrajectoryRecords.value))
export const currentTrajectory = computed(() => {
  const records = filteredTrajectoryRecords.value
  const selected = records.find((r) => r.id === comprehensiveState.trackSessionId) ?? routeCandidates.value.find((route) => route.id === comprehensiveState.trackRouteId)?.representative
  if (selected) return selected
  if (comprehensiveState.selectedSessionIds.length) return records.find((r) => comprehensiveState.selectedSessionIds.includes(r.id)) ?? null
  return records.filter((r) => r.altitude.average !== null).slice(-1)[0] ?? records.slice(-1)[0] ?? null
})
export const selectedRoute = computed(() => routeCandidates.value.find((route) => route.id === comprehensiveState.trackRouteId) ?? routeCandidates.value.find((route) => route.records.some((record) => record.id === currentTrajectory.value?.id)) ?? null)
export const selectedTrajectorySessions = computed(() => {
  if (comprehensiveState.trackRouteId && selectedRoute.value) return selectedRoute.value.records
  if (comprehensiveState.selectedSessionIds.length) return filteredTrajectoryRecords.value.filter((record) => comprehensiveState.selectedSessionIds.includes(record.id))
  return currentTrajectory.value ? [currentTrajectory.value] : []
})
export const currentTrackPoint = computed(() => currentTrajectory.value?.points.find((p) => Math.abs(p.hour - comprehensiveState.trackPointHour) < 1e-7) ?? currentTrajectory.value?.points[0] ?? null)
export const trajectoryStats = computed(() => {
  const records = selectedTrajectorySessions.value
  return { records: records.length, targets: new Set(records.map((r) => r.targetId)).size, distance: records.reduce((s, r) => s + r.distance, 0), hours: records.reduce((s, r) => s + r.observedHours, 0) }
})
export const trajectoryMapRecords = computed(() => selectedTrajectorySessions.value.map((r) => ({ ...r, visiblePoints: r.points, visibleRuns: r.runs })))
export function selectTrajectorySessions(ids: string[], label = '') {
  comprehensiveState.selectedSessionIds = ids; comprehensiveState.selectedTimeLabel = label; comprehensiveState.trackRouteId = ''; comprehensiveState.trackSessionId = ids.length === 1 ? ids[0] : ''; comprehensiveState.trackPointHour = -1
  activityState.focusedTargetId = ids.length === 1 ? filteredTrajectoryRecords.value.find((r) => r.id === ids[0])?.targetId ?? '' : ''
}
export function selectTrajectory(id: string) { selectTrajectorySessions([id], '所选轨迹') }
export function selectRoute(id: string) { comprehensiveState.trackRouteId = id; comprehensiveState.trackSessionId = ''; comprehensiveState.trackPointHour = -1; comprehensiveState.selectedSessionIds = []; comprehensiveState.selectedTimeLabel = '典型航线候选及全部样本' }
export function selectTrackPoint(id: string, hour: number) { selectTrajectory(id); comprehensiveState.trackPointHour = hour; comprehensiveState.selectedTimeLabel = activityDateText(hour) }
export function clearTrackSelection() { comprehensiveState.trackRouteId = ''; comprehensiveState.trackSessionId = ''; comprehensiveState.trackPointHour = -1 }
export const trajectoryBoundaryEvents = computed(() => {
  const record = currentTrajectory.value, bounds = analysisBounds.value
  if (!record || !bounds) return []
  return record.runs.flatMap((points, runIndex) => clipRegionSession({ ...record, points }, bounds, record.start - .001, record.end + .001)?.crossings.map((c, i) => ({ id: `${record.id}:边界:${runIndex}:${i}`, kind: c.kind === 'entry' ? '进入分析范围' : '离开分析范围', ...c.point })) ?? [])
})
export const routeKeyPoints = computed(() => {
  const route = selectedRoute.value
  if (!route) return []
  // 以代表样本的关键转向/机动点作参考，对其他样本按相对时间对齐。
  const r = route.representative
  const candidates = [r.points[0], ...r.changes.filter((c) => c.name !== '中断后恢复').map((c) => c.point), r.points[r.points.length - 1]]
  const points = candidates.filter((p, i) => !i || i === candidates.length - 1 || p.hour - candidates[i - 1].hour > (r.end - r.start) / 30)
  const stride = Math.max(1, Math.ceil(points.length / 10))
  return points.filter((_, i) => i % stride === 0 || i === points.length - 1).map((p, i) => {
    const relative = (p.hour - r.start) / Math.max(.001, r.end - r.start)
    const aligned = route.records.map((record) => trackPointAtHour(record, record.start + (record.end - record.start) * relative)).filter((point) => point !== null)
    return { id: `${route.id}:关键点:${i}`, order: i + 1, point: p, relativeMinutes: (p.hour - r.start) * 60, support: aligned.length, altitude: meanRange(aligned.map((p) => p.altitude)), speed: meanRange(aligned.map((p) => p.speed)), name: i === 0 ? '观测起点' : i === points.filter((_, j) => j % stride === 0 || j === points.length - 1).length - 1 ? '观测终点' : '机动关键点' }
  })
})
export const routeStages = computed(() => {
  const route = selectedRoute.value
  if (!route) return []
  return Array.from({ length: 5 }, (_, index) => {
    const subsets = route.records.map((r) => r.points.filter((p) => p.hour >= r.start + (r.end - r.start) * index / 5 && p.hour <= r.start + (r.end - r.start) * (index + 1) / 5))
    const points = subsets.flat()
    const segments = route.records.flatMap((r) => r.segments.filter((s) => s.start.hour < r.start + (r.end - r.start) * (index + 1) / 5 && s.end.hour > r.start + (r.end - r.start) * index / 5))
    return { name: `航线阶段${index + 1}`, support: subsets.filter((points) => points.length > 0).length, altitude: meanRange(points.map((p) => p.altitude)), speed: meanRange(points.map((p) => p.speed)), climbs: meanRange(segments.map((s) => s.climbRate)), states: [...new Set(segments.map((s) => s.state))].slice(0, 3).join('、') || '未知', turn: segments.reduce((sum, s) => sum + s.turn, 0), headingRange: headingRange(points.map((p) => p.heading)) }
  })
})
export const routeGroups = computed(() => {
  const records = selectedRoute.value?.records ?? []
  const key = (id: string) => { const t = targetById(id); return comprehensiveState.trackGroupBy === 'country' ? t?.country : comprehensiveState.trackGroupBy === 'category' ? t?.category : t?.model }
  return [...new Set(records.map((r) => key(r.targetId)))].map((name) => {
    const group = records.filter((r) => key(r.targetId) === name)
    return { name: name ?? '未知', count: group.length, ids: group.map((r) => r.id), altitude: meanRange(group.flatMap((r) => r.points.map((p) => p.altitude))), speed: meanRange(group.flatMap((r) => r.points.map((p) => p.speed))), turns: group.flatMap((r) => r.changes.filter((c) => c.name.includes('转向'))).length }
  })
})
export const routeUsageBuckets = computed(() => {
  const records = selectedRoute.value?.records ?? filteredTrajectoryRecords.value
  const key = (hour: number) => {
    const d = activityDate(hour)
    if (comprehensiveState.trackUsageView === 'hour') return `${String(d.getHours()).padStart(2, '0')}时`
    if (comprehensiveState.trackUsageView === 'month') return `${d.getFullYear()}年${d.getMonth() + 1}月`
    if (comprehensiveState.trackUsageView === 'week') { d.setDate(d.getDate() - (d.getDay() + 6) % 7) }
    return `${d.getMonth() + 1}月${d.getDate()}日${comprehensiveState.trackUsageView === 'week' ? '当周' : ''}`
  }
  const keys = comprehensiveState.trackUsageView === 'hour' ? Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}时`) : [...new Set(records.map((r) => key(r.start)))]
  return keys.map((label) => ({ label, records: records.filter((r) => key(r.start) === label) }))
})
export const routeEnvelope = (points: { position: [number, number] }[]) => points.length ? `${Math.min(...points.map((p) => p.position[0])).toFixed(3)}°～${Math.max(...points.map((p) => p.position[0])).toFixed(3)}° / ${Math.min(...points.map((p) => p.position[1])).toFixed(3)}°～${Math.max(...points.map((p) => p.position[1])).toFixed(3)}°` : '—'
export const directionText = (heading: number | null) => heading === null ? '未知' : ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(heading / 45) % 8]
