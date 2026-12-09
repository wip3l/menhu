import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { networkSummaries, networkDetailRecords, networkMembers, networkPairs, networkOverlaps } from '../stores/networkAnalysisStore'
import { comprehensiveState, analysisStartHour } from '../stores/comprehensiveAnalysisStore'
import { parseNetworkMembers } from './networkAnalysisModel'
import { activityDateText } from '../mock/timeAnalysisData'

const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip: { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 14 } } }
const axis = { axisLabel: { color: '#89a8bd', fontSize: 14 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
export const networkObservationOption = computed<EChartsCoreOption | null>(() => {
  const rows = networkSummaries.value
  if (!rows.length) return null
  return { ...base, grid: { left: 90, right: 20, top: 15, bottom: 28 }, xAxis: { ...axis, type: 'value', minInterval: 1 }, yAxis: { ...axis, type: 'category', data: rows.map(r => r.networkNo) }, tooltip: { ...base.tooltip, formatter: '{b}<br/>{c}条组网观测' }, series: [{ type: 'bar', barMaxWidth: 22, data: rows.map(r => ({ name: r.networkNo, value: r.count, itemStyle: { color: r.color }, sessionIds: r.records.map(record => record.id), selectionLabel: r.networkNo })) }] }
})
export const networkMemberCountOption = computed<EChartsCoreOption | null>(() => {
  const rows = networkDetailRecords.value
  if (!rows.length) return null
  return { ...base, grid: { left: 48, right: 16, top: 25, bottom: 35 }, xAxis: { ...axis, type: 'value', min: analysisStartHour.value, max: 72, axisLabel: { color: '#89a8bd', fontSize: 14, formatter: (hour: number) => comprehensiveState.hours > 72 ? activityDateText(hour).split(' ')[0] : activityDateText(hour).split(' ')[1] } }, yAxis: { ...axis, type: 'value', minInterval: 1, name: '成员数', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...base.tooltip, formatter: (p: { data: { name: string; value: number[] } }) => `${p.data.name}<br/>${activityDateText(p.data.value[0])}<br/>本次记录出现${p.data.value[1]}个成员` }, series: [{ type: 'scatter', symbolSize: 9, itemStyle: { color: '#56cabb', opacity: .8 }, data: rows.map(r => ({ name: r.sourceId, value: [r.hour, parseNetworkMembers(r.targetNo).length], sessionIds: [r.id] })) }] }
})
export const networkPresenceOption = computed<EChartsCoreOption | null>(() => {
  const rows = networkDetailRecords.value.slice(-24), members = networkMembers.value.map(m => m.no)
  if (!rows.length) return null
  return { ...base, grid: { left: 58, right: 12, top: 12, bottom: 50 }, xAxis: { ...axis, type: 'category', data: rows.map(r => activityDateText(r.hour)), axisLabel: { color: '#89a8bd', fontSize: 14, formatter: (label: string) => label.replace(' ', '\n') }, splitArea: { show: false } }, yAxis: { ...axis, type: 'category', data: members }, visualMap: { show: false, min: 0, max: 1, inRange: { color: ['#102332', '#4da8ff'] } }, tooltip: { ...base.tooltip, formatter: (p: { data: { name: string; value: number[] } }) => `${p.data.name}<br/>${p.data.value[2] ? '本次记录出现' : '本次记录未出现'}` }, series: [{ type: 'heatmap', data: rows.flatMap((r, x) => members.map((no, y) => ({ name: `${no} · ${r.sourceId} · ${activityDateText(r.hour)}`, value: [x, y, parseNetworkMembers(r.targetNo).includes(no) ? 1 : 0], sessionIds: [r.id] }))), itemStyle: { borderColor: '#0b1b28', borderWidth: 2 } }] }
})
export const networkFrequencyOption = computed<EChartsCoreOption | null>(() => {
  const rows = networkMembers.value
  if (!rows.length) return null
  return { ...base, grid: { left: 58, right: 20, top: 12, bottom: 28 }, xAxis: { ...axis, type: 'value', minInterval: 1 }, yAxis: { ...axis, type: 'category', inverse: true, data: rows.map(r => r.no) }, tooltip: { ...base.tooltip, formatter: '{b}<br/>{c}条观测记录' }, series: [{ type: 'bar', barMaxWidth: 18, itemStyle: { color: '#4da8ff' }, data: rows.map(r => ({ name: r.no, value: r.count, sessionIds: r.ids, selectionLabel: `${r.no} · 出现记录` })) }] }
})
export const networkCooccurrenceOption = computed<EChartsCoreOption | null>(() => {
  const pairs = networkPairs.value
  if (!pairs.length) return null
  const nodes = [...new Set(pairs.flatMap(p => p.members))]
  return { ...base, tooltip: { ...base.tooltip, formatter: (p: { data: { name: string; count: number }; dataType: string }) => `${p.data.name}<br/>${p.dataType === 'edge' ? '同条记录共现' : '含该成员的支撑记录'}${p.data.count}次` }, series: [{ type: 'graph', layout: 'circular', roam: false, top: 30, bottom: 30, left: 50, right: 50, edgeSymbol: ['none', 'none'], label: { show: true, color: '#c7e5f4', fontSize: 14 },
    data: nodes.map((no, i) => { const ids = [...new Set(pairs.filter(p => p.members.includes(no)).flatMap(p => p.ids))]; return { id: no, name: no, count: ids.length, symbolSize: Math.min(42, 24 + Math.log2(ids.length + 1) * 2), itemStyle: { color: ['#4da8ff', '#56cabb', '#bd79d7', '#e8bb64'][i % 4] }, sessionIds: ids, label: { show: true } } }),
    links: pairs.map(p => ({ source: p.members[0], target: p.members[1], name: p.members.join(' · '), count: p.count, sessionIds: p.ids, lineStyle: { color: '#5a9cc6', width: Math.min(6, 1 + Math.log2(p.count + 1) * .45), opacity: .55 } })) }] }
})
export const networkOverlapOption = computed<EChartsCoreOption | null>(() => {
  const networks = networkSummaries.value
  if (!networks.length) return null
  return { ...base, grid: { left: 88, right: 18, top: 15, bottom: 33 }, xAxis: { ...axis, type: 'category', data: networks.map(n => n.networkNo) }, yAxis: { ...axis, type: 'category', data: networks.map(n => n.networkNo) }, visualMap: { show: false, min: 0, max: Math.max(1, ...networks.map(n => n.members.length)), inRange: { color: ['#102332', '#286da0', '#56b5e8'] } }, tooltip: { ...base.tooltip, formatter: (p: { data: { name: string; value: number[] } }) => `${p.data.name}<br/>共同观测成员${p.data.value[2]}个` }, series: [{ type: 'heatmap', label: { show: true, color: '#d4e9f6', fontSize: 14 }, data: networks.flatMap((a, x) => networks.map((b, y) => { const overlap = networkOverlaps.value.find(o => (o.a.networkNo === a.networkNo && o.b.networkNo === b.networkNo) || (o.a.networkNo === b.networkNo && o.b.networkNo === a.networkNo)); return { name: `${a.networkNo} · ${b.networkNo}`, value: [x, y, x === y ? a.members.length : overlap?.members.length ?? 0], sessionIds: x === y ? a.records.map(r => r.id) : overlap?.ids ?? [], label: { show: true } } })), itemStyle: { borderColor: '#0b1b28', borderWidth: 2 } }] }
})
