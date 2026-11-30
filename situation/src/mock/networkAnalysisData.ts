import { communicationRecords } from './communicationAnalysisData'
import type { ActivityBounds } from '../stores/activityAnalysisStore'

export type NetworkObservation = { id: string; sourceId: string; networkNo: string; hour: number; targetNo: string; source: string; region: string; observationArea: ActivityBounds; snapshotComplete: false }
export const networkCatalog = [
  { networkNo: '通信网-01', name: '东方地区通信观测网', color: '#4da8ff' },
  { networkNo: '通信网-02', name: '乌季达空域通信观测网', color: '#56cabb' },
  { networkNo: '通信网-03', name: '菲吉格方向通信观测网', color: '#bd79d7' }
]
export const networkMemberRegistry: Record<string, string> = { 'C-01': 'comm-oujda-01', 'C-02': 'comm-figuig-01', 'C-03': 'comm-taza-01', 'C-04': 'comm-air-ident-01', 'C-05': 'comm-air-link-01' }
const memberNo = (id: string) => Object.keys(networkMemberRegistry).find(no => networkMemberRegistry[no] === id)!
// 每条侦收源记录独立保存，原始成员字段保留；接口没有确认完整成员快照。
export const networkObservations: NetworkObservation[] = communicationRecords.filter((r, i) => i % 2 === 0 || r.start > 48).map((record, i) => {
  const network = networkCatalog[i % 3]
  const templates = [['C-01', 'C-02'], ['C-04', 'C-05'], ['C-02', 'C-05'], ['C-01', 'C-04', 'C-05'], ['C-01', 'C-02', 'C-04'], ['C-02', 'C-03']]
  const members = [...new Set([...templates[i % templates.length], memberNo(record.targetId), ...(i % 23 === 7 ? ['C-06'] : [])])]
  const south = record.region.includes('菲吉格')
  return { id: `组网观测-${i + 1}`, sourceId: `源组网记录-${String(i + 1).padStart(5, '0')}`, networkNo: network.networkNo, hour: record.start,
    targetNo: i % 3 === 0 ? ` ${members.join('， ')} ` : i % 3 === 1 ? members.join(';') : members.join(' | '),
    source: '组网侦收记录', region: south ? '菲吉格' : '乌季达', observationArea: south ? { west: -1.7, east: -1.1, south: 31.9, north: 32.4 } : { west: -2.3, east: -1.5, south: 34.3, north: 34.9 }, snapshotComplete: false as const }
}).sort((a, b) => a.hour - b.hour || a.sourceId.localeCompare(b.sourceId))
