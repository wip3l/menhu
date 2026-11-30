import { computed } from 'vue'
import { comprehensiveState, filteredRadarIntervals, filteredRadarTrackPoints, analysisCandidateTargets } from './comprehensiveAnalysisStore'
import { activityState } from './activityAnalysisStore'
import { activityDate, activityDateText } from '../mock/timeAnalysisData'
import { radarObservationTrack, type RadarStateRecord } from '../mock/radarAnalysisData'

export const radarEmitters = computed(() => analysisCandidateTargets.value.filter(t => filteredRadarIntervals.value.some(r => r.targetId === t.id)))
export const radarFocusedEmitter = computed(() => comprehensiveState.targetId || (radarEmitters.value.some(t => t.id === comprehensiveState.radarEmitterId) ? comprehensiveState.radarEmitterId : '') || radarEmitters.value[0]?.id || '')
export const radarDetailRecords = computed(() => filteredRadarIntervals.value.filter(r => r.targetId === radarFocusedEmitter.value))
export const radarSelectedRecords = computed(() => comprehensiveState.radarSelectionActive ? filteredRadarIntervals.value.filter(r => comprehensiveState.selectedSessionIds.includes(r.id)) : radarDetailRecords.value)
export const radarMapPoints = computed(() => {
  const records = radarSelectedRecords.value.filter(r => r.targetId === radarFocusedEmitter.value)
  const covered = (hour: number) => records.some(r => r.located && hour >= r.start - 1e-7 && hour <= r.end + 1e-7)
  const points = filteredRadarTrackPoints.value.filter(p => p.targetId === radarFocusedEmitter.value && records.some(r => r.located && r.mode === p.mode && p.hour >= r.start - 1e-7 && p.hour <= r.end + 1e-7))
  const segments = [...new Set(points.map(p => p.segment))].slice(-3)
  return points.filter(p => segments.includes(p.segment)).map((p, i, all) => ({ ...p, breakBefore: p.breakBefore || !i || all[i - 1].segment !== p.segment || !covered((all[i - 1].hour + p.hour) / 2) }))
})
export const radarParameterLabel = (key: string) => key === 'frequencyGHz' ? '射频（吉赫兹）' : key === 'pwUs' ? '脉宽（微秒）' : '脉冲重复间隔（微秒）'
export const radarParameterRange = (records: RadarStateRecord[], key: 'frequencyGHz' | 'priUs' | 'pwUs') => {
  const values = records.flatMap(r => r[key] === null ? [] : [r[key]!])
  return { min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null, count: values.length }
}
export function radarStatsFor(records = filteredRadarIntervals.value) {
  const minutes = records.reduce((sum, r) => sum + (r.end - r.start) * 60, 0)
  const modes = [...new Set(records.map(r => r.mode))].map(name => ({ name, count: records.filter(r => r.mode === name).length, minutes: records.filter(r => r.mode === name).reduce((sum, r) => sum + (r.end - r.start) * 60, 0) })).sort((a, b) => b.minutes - a.minutes)
  return { records: records.length, sources: new Set(records.map(r => r.emitterId)).size, fusion: new Set(records.map(r => r.fusionTargetId)).size, modes, minutes, first: records.length ? Math.min(...records.map(r => r.start)) : null, last: records.length ? Math.max(...records.map(r => r.end)) : null, types: [...new Set(records.map(r => r.radarType))], regions: [...new Set(records.map(r => r.region))], routes: [...new Set(records.filter(r => r.located).map(r => r.routeName))], located: records.filter(r => r.located).length, rf: radarParameterRange(records, 'frequencyGHz'), pri: radarParameterRange(records, 'priUs'), pw: radarParameterRange(records, 'pwUs') }
}
export const radarStats = computed(() => radarStatsFor())
export const radarTimeBuckets = computed(() => {
  const view = comprehensiveState.radarTimeView
  const key = (hour: number) => { const d = activityDate(hour); if (view === 'hour') return `${String(d.getHours()).padStart(2, '0')}时`; if (view === 'month') return `${d.getFullYear()}年${d.getMonth() + 1}月`; if (view === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7); return `${d.getMonth() + 1}月${d.getDate()}日${view === 'week' ? '当周' : ''}` }
  const start = 72 - comprehensiveState.hours
  const keys = view === 'hour' ? Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}时`) : [...new Set(Array.from({ length: Math.ceil(comprehensiveState.hours / 24) + 1 }, (_, i) => key(Math.min(72 - 1e-7, start + i * 24))))]
  const modes = radarStats.value.modes.map(m => m.name)
  const buckets = keys.map(label => ({ label, count: 0, minutes: 0, ids: [] as string[], startIds: [] as string[], modes: Object.fromEntries(modes.map(m => [m, 0])) as Record<string, number> }))
  const lookup = new Map(buckets.map(b => [b.label, b]))
  filteredRadarIntervals.value.forEach(r => {
    const first = lookup.get(key(r.start)); if (first) { first.count++; first.startIds.push(r.id) }
    for (let hour = r.start; hour < r.end - 1e-7;) {
      const end = Math.min(r.end, Math.floor(hour + 1e-7) + 1), bucket = lookup.get(key(hour))
      if (bucket) { const minutes = (end - hour) * 60; bucket.minutes += minutes; bucket.modes[r.mode] += minutes; if (!bucket.ids.includes(r.id)) bucket.ids.push(r.id) }
      hour = end
    }
  })
  return buckets
})
export const radarModeParameters = computed(() => radarStats.value.modes.map(mode => { const rows = filteredRadarIntervals.value.filter(r => r.mode === mode.name); return { ...mode, ids: rows.map(r => r.id), rf: radarParameterRange(rows, 'frequencyGHz'), pri: radarParameterRange(rows, 'priUs'), pw: radarParameterRange(rows, 'pwUs') } }))
export const radarCompareGroups = computed(() => {
  const key = (r: RadarStateRecord) => comprehensiveState.radarCompareBy === 'type' ? r.platformType : comprehensiveState.radarCompareBy === 'region' ? r.region : comprehensiveState.radarCompareBy === 'route' ? r.located ? r.routeName : '路径未可靠关联' : r.platformModel
  const records = filteredRadarIntervals.value
  return [...new Set(records.map(key))].map(name => { const rows = records.filter(r => key(r) === name); return { name, count: rows.length, ids: rows.map(r => r.id), modes: [...new Set(rows.map(r => r.mode))], rf: radarParameterRange(rows, 'frequencyGHz'), pri: radarParameterRange(rows, 'priUs'), pw: radarParameterRange(rows, 'pwUs'), minutes: rows.reduce((sum, r) => sum + (r.end - r.start) * 60, 0) } })
})
export function radarTransitionsFor(detail = radarDetailRecords.value) {
  const records = detail.slice().sort((a, b) => a.start - b.start)
  return records.flatMap((after, i) => {
    const before = records[i - 1]
    if (!before || before.emitterId !== after.emitterId || Math.abs(before.end - after.start) > 1e-7 || before.mode === after.mode || Math.abs(after.start - after.observedStart) > 1e-7) return []
    const point = after.located ? radarObservationTrack.find(p => p.targetId === after.targetId && Math.abs(p.hour - after.start) < 1e-7 && p.mode === after.mode) : undefined
    return [{ id: `${before.id}→${after.id}`, before, after, hour: after.start, position: point?.position ?? null, stage: point ? after.trajectoryStage : '仅时间关联', label: `${before.mode} → ${after.mode}` }]
  })
}
export const radarTransitions = computed(() => radarTransitionsFor())
export const radarModeOccurrences = computed(() => { const records = radarDetailRecords.value.slice().sort((a, b) => a.start - b.start); return [...new Set(records.map(r => r.mode))].map(name => { const rows = records.filter(r => r.mode === name); const occurrences = records.filter((r, i) => r.mode === name && (!records[i - 1] || records[i - 1].mode !== name || Math.abs(records[i - 1].end - r.start) > 1e-7)).length; return { name, occurrences, intervals: rows.length, minutes: rows.reduce((sum, r) => sum + (r.end - r.start) * 60, 0), ids: rows.map(r => r.id) } }) })
export const radarTransitionPairs = computed(() => [...new Set(radarTransitions.value.map(t => t.label))].map(name => { const transitions = radarTransitions.value.filter(t => t.label === name); return { name, count: transitions.length, ids: [...new Set(transitions.flatMap(t => [t.before.id, t.after.id]))], located: transitions.filter(t => t.position).length } }))
export function clearRadarSelection() { comprehensiveState.radarSelectionActive = false; comprehensiveState.selectedSessionIds = []; comprehensiveState.radarSelectedHour = -1; comprehensiveState.selectedTimeLabel = ''; activityState.focusedTargetId = '' }
export function chooseRadarEmitter(id: string) { comprehensiveState.radarEmitterId = id; clearRadarSelection() }
export function selectRadarRecords(ids: string[], label = '', hour?: number) {
  comprehensiveState.radarSelectionActive = true; comprehensiveState.selectedSessionIds = [...ids]; comprehensiveState.selectedTimeLabel = label
  const record = filteredRadarIntervals.value.find(r => ids.includes(r.id))
  if (record) { comprehensiveState.radarEmitterId = record.targetId; comprehensiveState.radarSelectedHour = hour ?? record.start; activityState.focusedTargetId = comprehensiveState.mapLinked ? record.targetId : '' }
  else comprehensiveState.radarSelectedHour = -1
}
export function selectRadarMoment(targetId: string, hour: number) {
  const record = filteredRadarIntervals.value.find(r => r.targetId === targetId && hour >= r.start && hour < r.end) ?? filteredRadarIntervals.value.find(r => r.targetId === targetId && Math.abs(hour - r.end) < 1e-7)
  selectRadarRecords(record ? [record.id] : [], activityDateText(hour), hour)
}
