import { networkCandidateIds, filteredNetworkRecords, networkMapMembers } from './networkAnalysisStore'
import { computed, reactive } from 'vue'
import { entityTargets } from '../mock/entityData'
import { initialSituationAlerts } from '../mock/alertData'
import { activityObservations } from '../mock/comprehensiveAnalysisData'
import { communicationRecords } from '../mock/communicationAnalysisData'
import { communicationSpatialRuns } from '../composables/communicationAnalysisGeometry'
import { communicationSelectedRecords } from './communicationAnalysisStore'
import { radarSpatialRuns } from '../composables/radarAnalysisGeometry'
import { radarStateRecords, radarObservationTrack } from '../mock/radarAnalysisData'
import { trajectorySessions } from '../mock/trajectoryAnalysisData'
import { analyzeTrajectory, clipTrajectoryTime, trajectoryIntersects } from '../composables/trajectoryAnalysisModel'
import { activityState, type ActivityBounds } from './activityAnalysisStore'
import { activitySessions } from '../mock/timeAnalysisData'
import { clipRegionSession } from '../composables/regionAnalysisGeometry'
import { regionSessions, selectedRegionSessions } from './regionAnalysisStore'
import { selectedTrajectorySessions } from './trajectoryAnalysisStore'
import { radarSelectedRecords } from './radarAnalysisStore'
import { airportCandidateRecords, filteredAirportRecords, selectedAirportRecords } from './airportAnalysisStore'

export type AnalysisDimension = 'activity' | 'region' | 'track' | 'airport' | 'radar' | 'communication' | 'network'
export function defaultAnalysisSettings() {
  return { dimension: 'activity' as AnalysisDimension, scope: 'context' as 'context' | 'border' | 'selection', hours: 72, targetId: '', model: '', country: '', timeView: 'heatmap', metric: 'count', trackView: 'positions', networkNo: '', networkFocusNo: '', networkRecordId: '', networkSelectionActive: false, networkPairScope: 'network', networkMemberId: '', networkConnections: true, communicationTargetId: '', communicationSignal: '', communicationTuning: '', communicationTimeView: 'hour', communicationCompareBy: 'type', communicationSelectionActive: false, communicationSelectedHour: -1, radarShare: 'mode', radarEmitterId: '', radarMode: '', radarTimeView: 'hour', radarTimeMetric: 'duration', radarParameter: 'priUs', radarCompareBy: 'model', radarCompareParameter: 'priUs', radarSelectionActive: false, radarSelectedHour: -1, mapLinked: true, distribution: 'hour', durationView: 'duration', trendView: 'day', compareBy: 'target', regionHeatEnabled: true, regionHeatMetric: 'frequency', regionHeatSize: 5, regionHeatThreshold: .6, regionHotspotId: '', regionHotspotBounds: [] as ActivityBounds[], regionHotspotName: '', regionTimeView: 'hour', regionGroupBy: 'category', trackSessionId: '', trackRouteId: '', trackPointHour: -1, trackMetric: 'altitude', trackUsageView: 'hour', trackGroupBy: 'model', airportId: '', airportRecordId: '', airportRouteId: '', airportSelectionActive: false, airportMapView: 'fusion', airportTimeView: 'hour', airportGroupBy: 'model', selectedSessionIds: [] as string[], selectedTimeLabel: '' }
}
export type AnalysisSettings = ReturnType<typeof defaultAnalysisSettings>
export const comprehensiveState = reactive(defaultAnalysisSettings())
export const analysisContext = reactive({ alertId: '' })
const borderBounds: ActivityBounds = { west: -3.4, south: 31.75, east: .15, north: 35.35 }
export const analysisSourceAlert = computed(() => initialSituationAlerts.find((alert) => alert.id === analysisContext.alertId))
export const analysisStartHour = computed(() => 72 - comprehensiveState.hours)
export const analysisBounds = computed(() => comprehensiveState.scope === 'selection' ? activityState.selectedBounds : comprehensiveState.scope === 'context' && analysisSourceAlert.value ? analysisSourceAlert.value.bounds : borderBounds)
export const analysisScopeName = computed(() => comprehensiveState.scope === 'selection' ? '地图选区' : comprehensiveState.scope === 'context' && analysisSourceAlert.value ? analysisSourceAlert.value.zoneName : '边境观察区')
const categoryByDimension = { activity: '电子目标', region: '', track: '', airport: '', radar: '雷达目标', communication: '通信目标', network: '通信目标' }
export function analysisCandidatesFor(dimension: AnalysisDimension) {
  const bounds = analysisBounds.value
  if (!bounds) return []
  return entityTargets.filter((target) => {
    const inContext = comprehensiveState.scope !== 'context' || !analysisSourceAlert.value || analysisSourceAlert.value.targetIds.includes(target.id)
    if (dimension === 'network') return networkCandidateIds.value.includes(target.id)
    if (dimension === 'communication') {
      const records = communicationRecords.filter(r => r.targetId === target.id && r.end > analysisStartHour.value && r.start < 72)
      if (comprehensiveState.scope === 'selection') return inContext && records.some(r => communicationSpatialRuns(r, bounds, Math.max(r.start, analysisStartHour.value), Math.min(r.end, 72)).length)
      const inBounds = records.some(r => r.points.some(p => p.position[0] >= bounds.west && p.position[0] <= bounds.east && p.position[1] >= bounds.south && p.position[1] <= bounds.north)) || (target.longitude >= bounds.west && target.longitude <= bounds.east && target.latitude >= bounds.south && target.latitude <= bounds.north)
      return inContext && records.length > 0 && inBounds
    }
    if (dimension === 'radar') {
      const records = radarStateRecords.filter(r => r.targetId === target.id && r.end > analysisStartHour.value && r.start < 72)
      const positions = radarObservationTrack.filter(p => p.targetId === target.id && p.hour >= analysisStartHour.value && p.hour <= 72)
      if (comprehensiveState.scope === 'selection') return inContext && records.some(r => radarSpatialRuns(r, bounds, Math.max(r.start, analysisStartHour.value), Math.min(72, r.end)).length > 0)
      return inContext && records.length > 0 && (positions.some(p => p.position[0] >= bounds.west && p.position[0] <= bounds.east && p.position[1] >= bounds.south && p.position[1] <= bounds.north) || (target.longitude >= bounds.west && target.longitude <= bounds.east && target.latitude >= bounds.south && target.latitude <= bounds.north))
    }
    if (dimension === 'airport') return airportCandidateRecords.value.some((r) => r.entityId === target.id)
    if (dimension === 'region') return inContext && activitySessions.some((session) => session.targetId === target.id && session.end > analysisStartHour.value && session.start < 72 && clipRegionSession(session, bounds, analysisStartHour.value, 72))
    if (dimension === 'track') return inContext && trajectorySessions.some((session) => session.targetId === target.id && session.end > analysisStartHour.value && session.start < 72 && trajectoryIntersects(session, bounds, analysisStartHour.value, 72))
    // 时间规律框选仅使用有坐标的活动记录；其他范围可使用已登记点位。
    const points = dimension === 'activity'
      ? activitySessions.flatMap(record => record.targetId === target.id ? record.points.map(point => point.position) : [])
      : initialSituationAlerts.find((alert) => alert.primaryTargetId === target.id)?.observations.map((point) => point.position) ?? [[target.longitude, target.latitude]]
    const inBounds = points.some(([longitude, latitude]) => longitude >= bounds.west && longitude <= bounds.east && latitude >= bounds.south && latitude <= bounds.north)
    const inCategory = dimension === 'activity' ? activitySessions.some(record => record.targetId === target.id) : target.category === categoryByDimension[dimension]
    return inCategory && inContext && inBounds
  })
}
export const analysisCandidateTargets = computed(() => analysisCandidatesFor(comprehensiveState.dimension))
export const analysisTargets = computed(() => comprehensiveState.dimension === 'airport' ? analysisCandidateTargets.value.filter(target => filteredAirportRecords.value.some(r => r.entityId === target.id)) : analysisCandidateTargets.value.filter((target) => (!comprehensiveState.targetId || target.id === comprehensiveState.targetId) && (!comprehensiveState.model || target.model === comprehensiveState.model) && (!comprehensiveState.country || target.country === comprehensiveState.country)))
export const filteredActivityObservations = computed(() => activityObservations.filter((record) => {
  if (record.hour < analysisStartHour.value || !analysisTargets.value.some((target) => target.id === record.targetId)) return false
  const bounds = analysisBounds.value
  if (comprehensiveState.scope === 'selection' && !record.position) return false
  return !record.position || !bounds || (record.position[0] >= bounds.west && record.position[0] <= bounds.east && record.position[1] >= bounds.south && record.position[1] <= bounds.north)
}))
export function radarIntervalsFor(targets = analysisTargets.value) {
  const ids = new Set(targets.map(t => t.id)), bounds = analysisBounds.value
  return radarStateRecords.flatMap(record => {
    if (!ids.has(record.targetId) || record.end <= analysisStartHour.value || record.start >= 72 || (comprehensiveState.radarMode && record.mode !== comprehensiveState.radarMode)) return []
    const start = Math.max(record.start, analysisStartHour.value), end = Math.min(record.end, 72)
    if (comprehensiveState.scope !== 'selection') return [{ ...record, start, end }]
    if (!bounds || !record.located) return []
    return radarSpatialRuns(record, bounds, start, end).map((run, i) => ({ ...record, id: `${record.id}:选区:${i}`, start: run[0].hour, end: run[run.length - 1].hour }))
  })
}
export const filteredRadarIntervals = computed(() => radarIntervalsFor())
export const filteredRadarTrackPoints = computed(() => {
  const bounds = analysisBounds.value
  if (!bounds) return []
  const records = filteredRadarIntervals.value
  const points = new Map<string, { targetId: string; hour: number; position: [number, number]; mode: string; frequencyGHz: number; segment: number; interpolated?: boolean }>()
  records.filter(r => r.located).forEach(record => {
    const sourcePoint = radarObservationTrack.find(p => p.targetId === record.targetId && p.hour >= record.observedStart && p.hour <= record.observedEnd)
    if (!sourcePoint) return
    radarSpatialRuns(record, bounds, record.start, record.end).forEach(run => run.forEach(point => points.set(`${record.targetId}:${point.hour}`, { ...point, targetId: record.targetId, mode: record.mode, frequencyGHz: record.frequencyGHz, segment: sourcePoint.segment, interpolated: !radarObservationTrack.some(p => p.targetId === record.targetId && Math.abs(p.hour - point.hour) < 1e-7) })))
  })
  const sorted = [...points.values()].sort((a, b) => a.targetId.localeCompare(b.targetId) || a.hour - b.hour)
  return sorted.map((point, i) => {
    const previous = sorted[i - 1]
    return { ...point, breakBefore: !previous || previous.targetId !== point.targetId || previous.segment !== point.segment || !records.some(r => r.located && r.targetId === point.targetId && (previous.hour + point.hour) / 2 >= r.start && (previous.hour + point.hour) / 2 <= r.end) }
  })
})
export function communicationIntervalsFor(targets = analysisTargets.value) {
  const ids = new Set(targets.map(t => t.id)), bounds = analysisBounds.value
  return communicationRecords.flatMap(record => {
    if (!ids.has(record.targetId) || record.end <= analysisStartHour.value || record.start >= 72 || (comprehensiveState.communicationSignal && record.signal !== comprehensiveState.communicationSignal) || (comprehensiveState.communicationTuning && record.tuning !== comprehensiveState.communicationTuning)) return []
    const start = Math.max(record.start, analysisStartHour.value), end = Math.min(record.end, 72)
    if (comprehensiveState.scope !== 'selection') return [{ ...record, start, end }]
    if (!bounds) return []
    return communicationSpatialRuns(record, bounds, start, end).map((run, i) => ({ ...record, id: `${record.id}:选区:${i}`, start: run[0].hour, end: run[run.length - 1].hour }))
  })
}
export const filteredCommunicationIntervals = computed(() => communicationIntervalsFor())
export function trajectoryRecordsFor(targets = analysisTargets.value) {
  const bounds = analysisBounds.value
  const ids = new Set(targets.map((target) => target.id))
  return trajectorySessions.flatMap((session) => {
    if (!ids.has(session.targetId) || session.end <= analysisStartHour.value || session.start >= 72 || !bounds || !trajectoryIntersects(session, bounds, analysisStartHour.value, 72)) return []
    const clipped = clipTrajectoryTime(session, analysisStartHour.value, 72)
    return clipped ? [analyzeTrajectory(clipped)] : []
  })
}
export const filteredTrajectoryRecords = computed(() => trajectoryRecordsFor())
export const currentAnalysisRecords = computed(() => comprehensiveState.dimension === 'network' ? filteredNetworkRecords.value : comprehensiveState.dimension === 'airport' ? filteredAirportRecords.value : comprehensiveState.dimension === 'region' ? regionSessions.value : comprehensiveState.dimension === 'track' ? filteredTrajectoryRecords.value : comprehensiveState.dimension === 'activity' ? filteredActivityObservations.value : comprehensiveState.dimension === 'radar' ? filteredRadarIntervals.value : filteredCommunicationIntervals.value)
export const analysisMapTargetIds = computed(() => {
  if (!comprehensiveState.mapLinked) return []
  if (comprehensiveState.dimension === 'network') return networkMapMembers.value.map(m => m.targetId)
  if (comprehensiveState.dimension === 'airport') return [...new Set(selectedAirportRecords.value.map((r) => r.entityId))]
  if (comprehensiveState.dimension === 'region') return [...new Set(selectedRegionSessions.value.map((session) => session.targetId))]
  if (comprehensiveState.dimension === 'track') {
    return [...new Set(selectedTrajectorySessions.value.map((record) => record.targetId))]
  }
  if (comprehensiveState.dimension === 'activity') return [...new Set(filteredActivityObservations.value.filter((record) => record.hour === activityState.selectedHour && record.count > 0).map((record) => record.targetId))]
  if (comprehensiveState.dimension === 'radar') return [...new Set(radarSelectedRecords.value.map(r => r.targetId))]
  return [...new Set(communicationSelectedRecords.value.map(r => r.targetId))]
})
export function switchAnalysisDimension(dimension: AnalysisDimension) {
  comprehensiveState.dimension = dimension
  comprehensiveState.regionHotspotId = ''
  comprehensiveState.regionHotspotBounds = []
  comprehensiveState.regionHotspotName = ''
  comprehensiveState.targetId = ''
  comprehensiveState.model = ''
  comprehensiveState.country = ''
  comprehensiveState.selectedSessionIds = []
  comprehensiveState.selectedTimeLabel = ''
  comprehensiveState.trackSessionId = ''
  comprehensiveState.trackRouteId = ''
  comprehensiveState.trackPointHour = -1
  comprehensiveState.networkNo = ''; comprehensiveState.networkFocusNo = ''; comprehensiveState.networkRecordId = ''; comprehensiveState.networkSelectionActive = false; comprehensiveState.networkMemberId = ''
  comprehensiveState.communicationTargetId = ''; comprehensiveState.communicationSignal = ''; comprehensiveState.communicationTuning = ''; comprehensiveState.communicationSelectionActive = false; comprehensiveState.communicationSelectedHour = -1
  comprehensiveState.radarEmitterId = ''; comprehensiveState.radarMode = ''; comprehensiveState.radarSelectionActive = false; comprehensiveState.radarSelectedHour = -1
  comprehensiveState.airportRecordId = ''
  comprehensiveState.airportRouteId = ''
  comprehensiveState.airportSelectionActive = false
  activityState.focusedTargetId = ''
  if (['radar', 'communication', 'network'].includes(dimension) && comprehensiveState.scope === 'context' && analysisSourceAlert.value && !analysisTargets.value.length) comprehensiveState.scope = 'border'
}
export function resetAnalysisFilters() {
  const dimension = comprehensiveState.dimension
  Object.assign(comprehensiveState, defaultAnalysisSettings(), { dimension })
  activityState.selectedBounds = null
}
