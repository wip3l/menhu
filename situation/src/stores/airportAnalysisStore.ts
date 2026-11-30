import { computed } from 'vue'
import { comprehensiveState, analysisBounds, analysisStartHour, analysisSourceAlert } from './comprehensiveAnalysisStore'
import { airportFusionRecords, airportReference, type AirportFusionRecord } from '../mock/airportFlightData'
import { airportLegCatalog, airportRouteCatalog, trajectorySessions } from '../mock/trajectoryAnalysisData'
import { activityDate, activityDateText } from '../mock/timeAnalysisData'
import { analyzeTrajectory, meanRange, resampleTrajectory, type AnalyzedTrajectory } from '../composables/trajectoryAnalysisModel'
import { regionHeading } from '../composables/regionAnalysisGeometry'
import { directionText } from './trajectoryAnalysisStore'
import type { AirportSide } from '../composables/airportAnalysisModel'

const references = new Set(airportFusionRecords.flatMap((r) => [r.departure?.airportId, r.arrival?.airportId]).filter((id): id is string => Boolean(id)))
export const scopedAirports = computed(() => [...references].flatMap((id) => {
  const airport = airportReference(id), bounds = analysisBounds.value
  return airport && bounds && airport.longitude >= bounds.west && airport.longitude <= bounds.east && airport.latitude >= bounds.south && airport.latitude <= bounds.north ? [airport] : []
}))
export const reliableAirportTime = (r: AirportFusionRecord, side: AirportSide) => { const a = r[side]; return Boolean(a?.reliable && a.time !== null && a.time >= analysisStartHour.value && a.time <= 72) }
export const airportCandidateRecords = computed(() => {
  const ids = new Set(scopedAirports.value.map((a) => a.id))
  return airportFusionRecords.filter((r) => {
    if (comprehensiveState.scope === 'context' && analysisSourceAlert.value && !analysisSourceAlert.value.targetIds.includes(r.entityId)) return false
    const inScope = (r.departure && ids.has(r.departure.airportId)) || (r.arrival && ids.has(r.arrival.airportId))
    return inScope && (reliableAirportTime(r, 'departure') || reliableAirportTime(r, 'arrival') || (r.associationHour >= analysisStartHour.value && r.associationHour <= 72))
  })
})
export const filteredAirportRecords = computed(() => airportCandidateRecords.value.filter((r) => (!comprehensiveState.airportId || r.departure?.airportId === comprehensiveState.airportId || r.arrival?.airportId === comprehensiveState.airportId) && (!comprehensiveState.targetId || r.fusionId === comprehensiveState.targetId || r.entityId === comprehensiveState.targetId) && (!comprehensiveState.model || r.model === comprehensiveState.model) && (!comprehensiveState.country || r.country === comprehensiveState.country)))
export const airportSideAssociated = (r: AirportFusionRecord, side: AirportSide) => Boolean(r[side] && scopedAirports.value.some((a) => a.id === r[side]!.airportId) && (!comprehensiveState.airportId || r[side]?.airportId === comprehensiveState.airportId))
export const currentAirport = computed(() => airportReference(comprehensiveState.airportId) ?? null)
export const airportScopeName = computed(() => currentAirport.value?.name ?? '范围内全部关联机场')
export const airportRoutes = computed(() => {
  const records = new Set(filteredAirportRecords.value.map((r) => r.fusionId)), airports = new Set(scopedAirports.value.map((a) => a.id))
  const legIds = new Set(airportLegCatalog.filter((leg) => records.has(leg.fusionId) && airports.has(leg.airportId) && (!comprehensiveState.airportId || leg.airportId === comprehensiveState.airportId)).map((leg) => leg.track.id))
  return airportRouteCatalog.flatMap((route) => {
    const support = route.records.filter((track) => legIds.has(track.id))
    if (!support.length) return []
    const representative = support.find((r) => r.id === route.representative.id) ?? support[0]
    return [{ ...route, records: support, representative, points: resampleTrajectory(representative), fusionIds: support.map((track) => airportLegCatalog.find((leg) => leg.track.id === track.id)!.fusionId) }]
  })
})
export const selectedAirportRoute = computed(() => airportRoutes.value.find((route) => route.id === comprehensiveState.airportRouteId) ?? null)
export const selectedAirportRecords = computed(() => {
  if (selectedAirportRoute.value) return filteredAirportRecords.value.filter((r) => selectedAirportRoute.value!.fusionIds.includes(r.fusionId))
  if (comprehensiveState.airportSelectionActive) return filteredAirportRecords.value.filter((r) => comprehensiveState.selectedSessionIds.includes(r.fusionId))
  if (comprehensiveState.airportRecordId) return filteredAirportRecords.value.filter((r) => r.fusionId === comprehensiveState.airportRecordId)
  return filteredAirportRecords.value.slice(-6)
})
export const currentAirportRecord = computed(() => selectedAirportRecords.value.find((r) => r.fusionId === comprehensiveState.airportRecordId) ?? selectedAirportRecords.value.slice(-1)[0] ?? null)
export function resetAirportSelection() { comprehensiveState.airportRecordId = ''; comprehensiveState.airportRouteId = ''; comprehensiveState.airportSelectionActive = false; comprehensiveState.selectedSessionIds = []; comprehensiveState.selectedTimeLabel = '' }
export function selectAirportRecords(ids: string[], label = '') { comprehensiveState.airportSelectionActive = true; comprehensiveState.selectedSessionIds = ids; comprehensiveState.airportRecordId = ids.length === 1 ? ids[0] : ''; comprehensiveState.airportRouteId = ''; comprehensiveState.selectedTimeLabel = label }
export function selectAirportRecord(id: string) { selectAirportRecords([id], '当前融合目标'); comprehensiveState.airportMapView = 'fusion' }
export function selectAirportRoute(id: string) { const route = airportRoutes.value.find((r) => r.id === id); if (!route) return; comprehensiveState.airportRouteId = id; comprehensiveState.airportRecordId = ''; comprehensiveState.airportSelectionActive = false; comprehensiveState.selectedSessionIds = []; comprehensiveState.airportMapView = route.side; comprehensiveState.selectedTimeLabel = route.name }
export function chooseAirport(id: string) { comprehensiveState.airportId = id; if (!filteredAirportRecords.value.some(r => r.fusionId === comprehensiveState.targetId || r.entityId === comprehensiveState.targetId)) comprehensiveState.targetId = ''; resetAirportSelection() }
const trackIndex = new Map(trajectorySessions.map((r) => [r.id, r]))
export const airportMapTracks = computed(() => {
  const view = comprehensiveState.airportMapView
  return selectedAirportRecords.value.flatMap((r) => {
    let track: AnalyzedTrajectory | undefined
    if (view === 'departure' || view === 'arrival') {
      if (!airportSideAssociated(r, view)) return []
      track = airportLegCatalog.find((leg) => leg.fusionId === r.fusionId && leg.side === view)?.track
    } else if (view === 'adsb') track = r.adsbTrack ? analyzeTrajectory(r.adsbTrack) : undefined
    else track = r.fusionTrack ? trackIndex.get(r.fusionTrack.id) : undefined
    return track ? [{ ...track, fusionId: r.fusionId, visiblePoints: track.points, visibleRuns: track.runs }] : []
  })
})
function peak(records: AirportFusionRecord[], side: AirportSide) { const counts = Array.from({ length: 24 }, (_, hour) => ({ hour, count: records.filter((r) => airportSideAssociated(r, side) && reliableAirportTime(r, side) && activityDate(r[side]!.time!).getHours() === hour).length })); const high = Math.max(...counts.map((c) => c.count)); return high ? counts.filter((c) => c.count === high).map((c) => `${String(c.hour).padStart(2, '0')}时`).slice(0, 3).join('、') : '未知' }
export const airportDirection = (track: AnalyzedTrajectory, side: AirportSide) => directionText(side === 'departure' ? regionHeading(track.points[0].position, track.points[track.points.length - 1].position) : regionHeading(track.points[track.points.length - 1].position, track.points[0].position))
const commonDirection = (records: AirportFusionRecord[], side: AirportSide) => { const ids = new Set(records.map((r) => r.fusionId)); const names = airportLegCatalog.filter((leg) => ids.has(leg.fusionId) && leg.side === side && (!comprehensiveState.airportId || leg.airportId === comprehensiveState.airportId) && scopedAirports.value.some((a) => a.id === leg.airportId)).map((leg) => airportDirection(leg.track, side)); return names.length ? [...new Set(names)].sort((a, b) => names.filter((n) => n === b).length - names.filter((n) => n === a).length)[0] : '未知' }
export const airportStats = computed(() => {
  const records = filteredAirportRecords.value
  return { targets: records.length, departure: records.filter((r) => airportSideAssociated(r, 'departure')).length, arrival: records.filter((r) => airportSideAssociated(r, 'arrival')).length, both: records.filter((r) => r.departure && r.arrival).length, reliableDeparture: records.filter((r) => airportSideAssociated(r, 'departure') && reliableAirportTime(r, 'departure')).length, reliableArrival: records.filter((r) => airportSideAssociated(r, 'arrival') && reliableAirportTime(r, 'arrival')).length, adsb: records.filter((r) => r.adsbTrack).length, manual: records.filter((r) => r.closedSource).length, complete: records.filter((r) => r.complete).length, departurePeak: peak(records, 'departure'), arrivalPeak: peak(records, 'arrival'), departureDirection: commonDirection(records, 'departure'), arrivalDirection: commonDirection(records, 'arrival'), models: [...new Set(records.map((r) => r.model))], types: [...new Set(records.map((r) => r.type))] }
})
export const airportTimeBuckets = computed(() => {
  const records = filteredAirportRecords.value, view = comprehensiveState.airportTimeView
  const key = (hour: number) => { const d = activityDate(hour); if (view === 'hour') return `${String(d.getHours()).padStart(2, '0')}时`; if (view === 'month') return `${d.getFullYear()}年${d.getMonth() + 1}月`; if (view === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7); return `${d.getMonth() + 1}月${d.getDate()}日${view === 'week' ? '当周' : ''}` }
  const keys = view === 'hour' ? Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}时`) : [...new Set(Array.from({ length: Math.ceil(comprehensiveState.hours / 24) + 1 }, (_, i) => key(Math.min(72, analysisStartHour.value + i * 24))))]
  return keys.map((label) => ({ label, departure: records.filter((r) => airportSideAssociated(r, 'departure') && reliableAirportTime(r, 'departure') && key(r.departure!.time!) === label), arrival: records.filter((r) => airportSideAssociated(r, 'arrival') && reliableAirportTime(r, 'arrival') && key(r.arrival!.time!) === label) }))
})
export const airportGroups = computed(() => {
  const records = filteredAirportRecords.value
  const key = (r: AirportFusionRecord) => comprehensiveState.airportGroupBy === 'type' ? r.type : comprehensiveState.airportGroupBy === 'category' ? r.category : comprehensiveState.airportGroupBy === 'country' ? r.country : r.model
  return [...new Set(records.map(key))].map((name) => { const subset = records.filter((r) => key(r) === name); const ids = new Set(subset.map((r) => r.fusionId)); return { name, records: subset, departure: subset.filter((r) => airportSideAssociated(r, 'departure')), arrival: subset.filter((r) => airportSideAssociated(r, 'arrival')), departurePeak: peak(subset, 'departure'), arrivalPeak: peak(subset, 'arrival'), departureDirection: commonDirection(subset, 'departure'), arrivalDirection: commonDirection(subset, 'arrival'), routes: airportRoutes.value.filter((route) => route.fusionIds.some((id) => ids.has(id))).map((route) => route.name) } })
})
export const airportRouteMotion = computed(() => { const records = selectedAirportRoute.value?.records ?? []; return { altitude: meanRange(records.flatMap((r) => r.points.map((p) => p.altitude))), speed: meanRange(records.flatMap((r) => r.points.map((p) => p.speed))), climbs: meanRange(records.flatMap((r) => r.segments.map((s) => s.climbRate))) } })
export const airportDateText = (value: number | null | undefined, reliable: boolean | undefined) => value === null || value === undefined ? '时间未知' : `${activityDateText(value)}${reliable ? '' : '（未核验）'}`
