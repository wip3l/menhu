import { computed } from 'vue'
import { comprehensiveState, filteredCommunicationIntervals, analysisCandidateTargets, analysisBounds } from './comprehensiveAnalysisStore'
import { activityState } from './activityAnalysisStore'
import { activityDate, activityDateText } from '../mock/timeAnalysisData'
import { communicationSpatialRuns } from '../composables/communicationAnalysisGeometry'

export const communicationTargets = computed(() => analysisCandidateTargets.value.filter(t => filteredCommunicationIntervals.value.some(r => r.targetId === t.id)))
export const communicationFocusedTarget = computed(() => comprehensiveState.targetId || (communicationTargets.value.some(t => t.id === comprehensiveState.communicationTargetId) ? comprehensiveState.communicationTargetId : '') || communicationTargets.value[0]?.id || '')
export const communicationDetailRecords = computed(() => filteredCommunicationIntervals.value.filter(r => r.targetId === communicationFocusedTarget.value))
export const communicationSelectedRecords = computed(() => comprehensiveState.communicationSelectionActive ? filteredCommunicationIntervals.value.filter(r => comprehensiveState.selectedSessionIds.includes(r.id)) : communicationDetailRecords.value)
const minutes = (records: typeof filteredCommunicationIntervals.value) => records.reduce((sum, r) => sum + (r.end - r.start) * 60, 0)
export function communicationStatsFor(rows = filteredCommunicationIntervals.value) {
  return { targets: new Set(rows.map(r => r.targetId)).size, fusion: new Set(rows.map(r => r.fusionTargetId)).size,
    signals: new Set(rows.map(r => r.signalId)).size, types: new Set(rows.map(r => r.signal)).size, devices: new Set(rows.map(r => r.deviceId)).size,
    records: rows.length, minutes: minutes(rows), fixed: minutes(rows.filter(r => r.tuning === '定频')), hopping: minutes(rows.filter(r => r.tuning === '跳频')),
    first: rows.length ? Math.min(...rows.map(r => r.start)) : null, last: rows.length ? Math.max(...rows.map(r => r.end)) : null,
    regions: [...new Set(rows.map(r => r.region))], routes: [...new Set(rows.filter(r => r.points.length).map(r => r.routeName))], located: rows.filter(r => r.points.length).length }
}
export const communicationStats = computed(() => communicationStatsFor())
export function communicationFixedFor(records = filteredCommunicationIntervals.value) {
  const rows = records.filter(r => r.tuning === '定频' && r.frequenciesMHz.length === 1)
  return [...new Set(rows.map(r => r.frequenciesMHz[0]))].map(frequency => { const records = rows.filter(r => r.frequenciesMHz[0] === frequency); return { frequency, minutes: minutes(records), count: records.length, ids: records.map(r => r.id), targets: new Set(records.map(r => r.targetId)).size } }).sort((a, b) => b.minutes - a.minutes)
}
export const communicationFixedFrequencies = computed(() => communicationFixedFor())
export const communicationHoppingProfiles = computed(() => {
  const rows = filteredCommunicationIntervals.value.filter(r => r.tuning === '跳频')
  const key = (r: typeof rows[number]) => `${r.targetId}:${r.signal}:${[...r.frequenciesMHz].sort((a, b) => a - b).join(',')}:${r.hopRate ?? '?'}:${r.dwellMs ?? '?'}`
  return [...new Set(rows.map(key))].map(name => { const records = rows.filter(r => key(r) === name); return { ...records[0], profileId: name, count: records.length, minutes: minutes(records), ids: records.map(r => r.id) } })
})
export const communicationCompareGroups = computed(() => {
  const rows = filteredCommunicationIntervals.value
  const key = (r: typeof rows[number]) => comprehensiveState.communicationCompareBy === 'region' ? r.region : comprehensiveState.communicationCompareBy === 'route' ? r.routeName : comprehensiveState.communicationCompareBy === 'model' ? r.platformModel : r.platformType
  return [...new Set(rows.map(key))].map(name => { const records = rows.filter(r => key(r) === name); return { name, count: records.length, ids: records.map(r => r.id), fixed: minutes(records.filter(r => r.tuning === '定频')), hopping: minutes(records.filter(r => r.tuning === '跳频')), signals: [...new Set(records.map(r => r.signal))], frequencies: [...new Set(records.flatMap(r => r.frequenciesMHz))].sort((a, b) => a - b) } })
})
export const communicationTimeBuckets = computed(() => {
  const view = comprehensiveState.communicationTimeView
  const key = (hour: number) => { const date = activityDate(hour); if (view === 'hour') return `${String(date.getHours()).padStart(2, '0')}时`; if (view === 'month') return `${date.getFullYear()}年${date.getMonth() + 1}月`; if (view === 'week') date.setDate(date.getDate() - (date.getDay() + 6) % 7); return `${date.getMonth() + 1}月${date.getDate()}日${view === 'week' ? '当周' : ''}` }
  const start = 72 - comprehensiveState.hours
  const keys = view === 'hour' ? Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}时`) : [...new Set(Array.from({ length: Math.ceil(comprehensiveState.hours) }, (_, i) => key(start + i)))]
  const buckets = keys.map(label => ({ label, minutes: 0, count: 0, fixed: 0, hopping: 0, ids: [] as string[] }))
  const lookup = new Map(buckets.map(b => [b.label, b]))
  filteredCommunicationIntervals.value.forEach(r => {
    const first = lookup.get(key(r.start)); if (first) first.count++
    for (let hour = r.start; hour < r.end - 1e-7;) {
      const end = Math.min(r.end, Math.floor(hour + 1e-7) + 1), bucket = lookup.get(key(hour))
      if (bucket) { const duration = (end - hour) * 60; bucket.minutes += duration; bucket[r.tuning === '定频' ? 'fixed' : 'hopping'] += duration; if (!bucket.ids.includes(r.id)) bucket.ids.push(r.id) }
      hour = end
    }
  })
  return buckets
})
export function communicationTransitionsFor(detail = communicationDetailRecords.value) {
  const rows = detail.slice().sort((a, b) => a.start - b.start)
  return rows.flatMap((after, i) => {
    const before = rows[i - 1]
    if (!before || before.targetId !== after.targetId || before.deviceId !== after.deviceId || Math.abs(before.end - after.start) > 1e-7 || before.signal === after.signal || Math.abs(after.start - after.observedStart) > 1e-7) return []
    const point = after.points.find(p => Math.abs(p.hour - after.start) < 1e-7)
    return [{ id: `${before.id}→${after.id}`, before, after, hour: after.start, point: point ?? null, label: `${before.signal} → ${after.signal}` }]
  })
}
export const communicationTransitions = computed(() => communicationTransitionsFor())
export const communicationMapRuns = computed(() => {
  const bounds = analysisBounds.value
  if (!bounds) return []
  const records = communicationSelectedRecords.value.filter(r => r.targetId === communicationFocusedTarget.value && r.points.length)
  const sessions = [...new Set(records.map(r => `${r.targetId}:${r.points[0].hour}`))].slice(-3)
  return records.filter(r => sessions.includes(`${r.targetId}:${r.points[0].hour}`)).flatMap(record => communicationSpatialRuns(record, bounds, record.start, record.end).map((points, i) => ({ id: `${record.id}:${i}`, record, points })))
})
export const communicationMapTransitions = computed(() => communicationTransitions.value.filter(t => t.point && communicationMapRuns.value.some(run => run.record.id === t.after.id && run.points.some(p => Math.abs(p.hour - t.hour) < 1e-7))))
export function clearCommunicationSelection() { comprehensiveState.communicationSelectionActive = false; comprehensiveState.communicationSelectedHour = -1; comprehensiveState.selectedSessionIds = []; comprehensiveState.selectedTimeLabel = ''; activityState.focusedTargetId = '' }
export function chooseCommunicationTarget(id: string) { comprehensiveState.communicationTargetId = id; clearCommunicationSelection() }
export function selectCommunicationRecords(ids: string[], label = '', hour?: number) {
  comprehensiveState.communicationSelectionActive = true; comprehensiveState.selectedSessionIds = [...ids]; comprehensiveState.selectedTimeLabel = label
  const record = filteredCommunicationIntervals.value.find(r => ids.includes(r.id))
  if (record) { comprehensiveState.communicationTargetId = record.targetId; comprehensiveState.communicationSelectedHour = hour ?? record.start; activityState.focusedTargetId = comprehensiveState.mapLinked ? record.targetId : '' }
  else comprehensiveState.communicationSelectedHour = -1
}
export function selectCommunicationMoment(targetId: string, hour: number) {
  const record = filteredCommunicationIntervals.value.find(r => r.targetId === targetId && hour >= r.start && hour < r.end)
  selectCommunicationRecords(record ? [record.id] : [], activityDateText(hour), hour)
}
