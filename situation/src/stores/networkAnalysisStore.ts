import { computed } from 'vue'
import { comprehensiveState, analysisBounds, analysisSourceAlert, analysisStartHour, analysisTargets } from './comprehensiveAnalysisStore'
import { activityState } from './activityAnalysisStore'
import { networkObservations, networkCatalog, networkMemberRegistry } from '../mock/networkAnalysisData'
import { parseNetworkMembers, memberFrequency, memberDifferences, memberCooccurrences, networkMemberPosition, targetNetworkProfile } from '../composables/networkAnalysisModel'

const inside = (position: [number, number], bounds: NonNullable<typeof analysisBounds.value>) => position[0] >= bounds.west && position[0] <= bounds.east && position[1] >= bounds.south && position[1] <= bounds.north
export const networkScopeRecords = computed(() => {
  const bounds = analysisBounds.value
  if (!bounds) return []
  return networkObservations.filter(r => {
    if (r.hour < analysisStartHour.value || r.hour >= 72) return false
    const members = parseNetworkMembers(r.targetNo)
    if (comprehensiveState.scope === 'context' && analysisSourceAlert.value && !members.some(no => analysisSourceAlert.value!.targetIds.includes(networkMemberRegistry[no]))) return false
    if (comprehensiveState.scope === 'selection') return members.some(no => { const point = networkMemberPosition(r, no); return point && inside(point.position, bounds) })
    const area = r.observationArea
    return area.west <= bounds.east && area.east >= bounds.west && area.south <= bounds.north && area.north >= bounds.south
  })
})
export const networkCandidateIds = computed(() => [...new Set(networkScopeRecords.value.flatMap(r => parseNetworkMembers(r.targetNo).map(no => networkMemberRegistry[no]).filter(Boolean)))])
export function networkRecordsFor(targets = analysisTargets.value) {
  const ids = new Set(targets.map(t => t.id))
  return networkScopeRecords.value.filter(r => (!comprehensiveState.networkNo || r.networkNo === comprehensiveState.networkNo) && parseNetworkMembers(r.targetNo).some(no => ids.has(networkMemberRegistry[no])))
}
export const filteredNetworkRecords = computed(() => networkRecordsFor())
export const networkSummariesFor = (rows = filteredNetworkRecords.value) => networkCatalog.flatMap(network => {
  const records = rows.filter(r => r.networkNo === network.networkNo)
  return records.length ? [{ ...network, records, count: records.length, members: [...new Set(records.flatMap(r => parseNetworkMembers(r.targetNo)))], first: records[0].hour, last: records[records.length - 1].hour }] : []
})
export const networkSummaries = computed(() => networkSummariesFor())
export const networkFocusedNo = computed(() => comprehensiveState.networkNo || (networkSummaries.value.some(n => n.networkNo === comprehensiveState.networkFocusNo) ? comprehensiveState.networkFocusNo : '') || networkSummaries.value[0]?.networkNo || '')
export const networkDetailRecords = computed(() => filteredNetworkRecords.value.filter(r => r.networkNo === networkFocusedNo.value))
export const networkSelectedRecords = computed(() => comprehensiveState.networkSelectionActive ? filteredNetworkRecords.value.filter(r => comprehensiveState.selectedSessionIds.includes(r.id)) : networkDetailRecords.value)
export const networkCurrentRecord = computed(() => networkSelectedRecords.value.find(r => r.id === comprehensiveState.networkRecordId) ?? networkSelectedRecords.value[networkSelectedRecords.value.length - 1] ?? null)
export function networkStatsFor(records = filteredNetworkRecords.value) {
  const counts = records.map(r => parseNetworkMembers(r.targetNo).length)
  return { networks: networkSummariesFor(records).length, records: records.length, members: new Set(records.flatMap(r => parseNetworkMembers(r.targetNo))).size,
    maximum: counts.length ? Math.max(...counts) : 0, average: counts.length ? counts.reduce((sum, n) => sum + n, 0) / counts.length : 0,
    first: records[0]?.hour ?? null, last: records[records.length - 1]?.hour ?? null }
}
export const networkStats = computed(() => networkStatsFor())
export const networkMembers = computed(() => memberFrequency(networkDetailRecords.value))
export const networkDifferences = computed(() => memberDifferences(networkDetailRecords.value))
export const networkCurrentDifference = computed(() => networkDifferences.value.find(d => d.after.id === networkCurrentRecord.value?.id) ?? null)
export const networkPairs = computed(() => memberCooccurrences(comprehensiveState.networkPairScope === 'all' ? filteredNetworkRecords.value : networkDetailRecords.value))
export const networkCombinations = computed(() => {
  const rows = comprehensiveState.networkPairScope === 'all' ? filteredNetworkRecords.value : networkDetailRecords.value
  const combinations = new Map<string, typeof rows>()
  rows.forEach(r => { const key = parseNetworkMembers(r.targetNo).sort().join(' · '); combinations.set(key, [...(combinations.get(key) ?? []), r]) })
  return [...combinations].map(([name, records]) => ({ name, count: records.length, first: records[0].hour, last: records[records.length - 1].hour, ids: records.map(r => r.id), networks: [...new Set(records.map(r => r.networkNo))] })).sort((a, b) => b.count - a.count)
})
export const networkOverlapsFor = (summaries = networkSummaries.value) => summaries.flatMap((a, i, all) => all.slice(i + 1).map(b => {
  const members = a.members.filter(no => b.members.includes(no)), union = new Set([...a.members, ...b.members])
  const supports = [...a.records, ...b.records].filter(r => parseNetworkMembers(r.targetNo).some(no => members.includes(no)))
  const bByTime = new Map<number, typeof b.records>()
  b.records.forEach(record => bByTime.set(record.hour, [...(bByTime.get(record.hour) ?? []), record]))
  const simultaneous = a.records.flatMap(before => (bByTime.get(before.hour) ?? []).filter(after => parseNetworkMembers(before.targetNo).some(no => members.includes(no) && parseNetworkMembers(after.targetNo).includes(no))).map(after => ({ before, after })))
  return { a, b, members, ratio: union.size ? members.length / union.size : 0, first: supports.length ? Math.min(...supports.map(r => r.hour)) : null, last: supports.length ? Math.max(...supports.map(r => r.hour)) : null, ids: supports.map(r => r.id), simultaneous: simultaneous.length }
}))
export const networkOverlaps = computed(() => networkOverlapsFor())
export const networkTargetId = computed(() => comprehensiveState.targetId || (analysisTargets.value.some(t => t.id === comprehensiveState.networkMemberId) ? comprehensiveState.networkMemberId : '') || analysisTargets.value[0]?.id || '')
export const networkTargetProfile = computed(() => targetNetworkProfile(networkTargetId.value, filteredNetworkRecords.value))
export const networkCurrentMembers = computed(() => {
  const record = networkCurrentRecord.value
  return record ? parseNetworkMembers(record.targetNo).map(no => ({ no, targetId: networkMemberRegistry[no] ?? '', point: networkMemberPosition(record, no) })) : []
})
export const networkMapMembers = computed(() => {
  const bounds = analysisBounds.value
  return networkCurrentMembers.value.flatMap(member => member.point && bounds && (comprehensiveState.scope !== 'selection' || inside(member.point.position, bounds)) ? [member.point] : [])
})
export function clearNetworkSelection() { comprehensiveState.networkSelectionActive = false; comprehensiveState.networkRecordId = ''; comprehensiveState.selectedSessionIds = []; comprehensiveState.selectedTimeLabel = ''; activityState.focusedTargetId = '' }
export function chooseNetwork(no: string) { comprehensiveState.networkFocusNo = no; clearNetworkSelection() }
export function selectNetworkRecords(ids: string[], label = '', recordId = '') {
  comprehensiveState.networkSelectionActive = true; comprehensiveState.selectedSessionIds = [...ids]; comprehensiveState.selectedTimeLabel = label
  const records = filteredNetworkRecords.value.filter(r => ids.includes(r.id)), record = records.find(r => r.id === recordId) ?? records[records.length - 1]
  comprehensiveState.networkRecordId = record?.id ?? ''; if (record) comprehensiveState.networkFocusNo = record.networkNo
  activityState.focusedTargetId = ''
}
export function selectNetworkRecord(id: string) { selectNetworkRecords([id], '', id) }
