import { communicationRecords } from '../mock/communicationAnalysisData'
import { networkMemberRegistry, type NetworkObservation } from '../mock/networkAnalysisData'
import { entityTargets } from '../mock/entityData'
import type { TargetCoordinate } from '../types/entity'

export function parseNetworkMembers(targetNo: string) { return [...new Set(targetNo.split(/[,，;；|、\s]+/).map(no => no.trim()).filter(Boolean))] }
export function networkMemberName(no: string) { return entityTargets.find(t => t.id === networkMemberRegistry[no])?.name ?? `${no} · 档案待关联` }
export function networkMemberPosition(record: NetworkObservation, no: string) {
  const targetId = networkMemberRegistry[no]
  if (!targetId) return null
  const states = communicationRecords.filter(r => r.targetId === targetId && record.hour >= r.observedStart - 1e-7 && record.hour <= r.observedEnd + 1e-7 && r.points.length)
  for (const state of states) {
    const exact = state.points.find(p => Math.abs(p.hour - record.hour) < 1e-7)
    if (exact) return { no, targetId, fusionTargetId: state.fusionTargetId, hour: record.hour, position: exact.position, interpolated: Boolean(exact.interpolated), source: state.source, track: state.points.filter(p => p.hour >= state.observedStart && p.hour <= state.observedEnd) }
    const next = state.points.findIndex(p => p.hour > record.hour)
    if (next <= 0) continue
    const a = state.points[next - 1], b = state.points[next]
    // 只在同一连续观测段的短时间间隔内插值，较远时刻的位置不用于本次组网观测。
    if (b.hour - a.hour > 1 / 6 + 1e-7) continue
    const ratio = (record.hour - a.hour) / (b.hour - a.hour)
    const position: TargetCoordinate = [a.position[0] + (b.position[0] - a.position[0]) * ratio, a.position[1] + (b.position[1] - a.position[1]) * ratio]
    return { no, targetId, fusionTargetId: state.fusionTargetId, hour: record.hour, position, interpolated: true, source: state.source, track: state.points.filter(p => p.hour >= state.observedStart && p.hour <= state.observedEnd) }
  }
  return null
}
export function memberFrequency(records: NetworkObservation[]) {
  const members = [...new Set(records.flatMap(r => parseNetworkMembers(r.targetNo)))]
  return members.map(no => { const rows = records.filter(r => parseNetworkMembers(r.targetNo).includes(no)); const peers = members.filter(other => other !== no).map(other => ({ no: other, count: rows.filter(r => parseNetworkMembers(r.targetNo).includes(other)).length })).filter(p => p.count).sort((a, b) => b.count - a.count)
    return { no, count: rows.length, ratio: records.length ? rows.length / records.length : 0, first: Math.min(...rows.map(r => r.hour)), last: Math.max(...rows.map(r => r.hour)), ids: rows.map(r => r.id), peers } }).sort((a, b) => b.count - a.count || a.no.localeCompare(b.no))
}
export function memberDifferences(records: NetworkObservation[]) {
  const sorted = records.slice().sort((a, b) => a.hour - b.hour || a.sourceId.localeCompare(b.sourceId))
  const previous = new Map<string, NetworkObservation>()
  return sorted.map(after => {
    const before = previous.get(after.networkNo); previous.set(after.networkNo, after)
    const current = parseNetworkMembers(after.targetNo), prior = before ? parseNetworkMembers(before.targetNo) : []
    const common = current.filter(no => prior.includes(no)), onlyAfter = current.filter(no => !prior.includes(no)), onlyBefore = prior.filter(no => !current.includes(no))
    return { before, after, common, onlyAfter, onlyBefore, delta: current.length - prior.length, overlap: before ? common.length / new Set([...current, ...prior]).size : null }
  })
}
export function memberCooccurrences(records: NetworkObservation[]) {
  const pairs = new Map<string, { members: string[]; records: NetworkObservation[] }>()
  records.forEach(record => { const members = parseNetworkMembers(record.targetNo).sort(); members.forEach((a, i) => members.slice(i + 1).forEach(b => { const key = `${a}|${b}`, pair = pairs.get(key) ?? { members: [a, b], records: [] }; pair.records.push(record); pairs.set(key, pair) })) })
  return [...pairs.values()].map(pair => ({ ...pair, count: pair.records.length, first: Math.min(...pair.records.map(r => r.hour)), last: Math.max(...pair.records.map(r => r.hour)), networks: [...new Set(pair.records.map(r => r.networkNo))], ids: pair.records.map(r => r.id) })).sort((a, b) => b.count - a.count)
}
export function targetNetworkProfile(targetId: string, records: NetworkObservation[]) {
  const no = Object.keys(networkMemberRegistry).find(key => networkMemberRegistry[key] === targetId)
  const rows = no ? records.filter(r => parseNetworkMembers(r.targetNo).includes(no)) : []
  return { no: no ?? '', records: rows, networks: [...new Set(rows.map(r => r.networkNo))].map(networkNo => { const records = rows.filter(r => r.networkNo === networkNo); return { networkNo, count: records.length, first: Math.min(...records.map(r => r.hour)), last: Math.max(...records.map(r => r.hour)), peers: memberFrequency(records).filter(member => member.no !== no), ids: records.map(r => r.id) } }) }
}
