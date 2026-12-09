import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { airportGroups, airportTimeBuckets, airportRoutes, airportDirection, filteredAirportRecords, scopedAirports, selectedAirportRoute } from '../stores/airportAnalysisStore'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { activityDate } from '../mock/timeAnalysisData'

const colors = ['#4da8ff', '#56cabb', '#bd79d7', '#e8bb64']
const axis = { axisLabel: { color: '#89a8bd', fontSize: 14 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip: { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 14 } } }
type Bucket = { label: string; departure: { fusionId: string }[]; arrival: { fusionId: string }[] }
function pairedBars(rows: Bucket[]): EChartsCoreOption | null {
  if (!rows.some((r) => r.departure.length || r.arrival.length)) return null
  return { ...base, legend: { top: 4, textStyle: { color: '#9cbacf', fontSize: 14 }, itemWidth: 10, itemHeight: 8 }, grid: { left: 42, right: 16, top: 35, bottom: 30 }, xAxis: { ...axis, type: 'category', data: rows.map((r) => r.label), axisLabel: { color: '#89a8bd', fontSize: 14, interval: Math.max(0, Math.ceil(rows.length / 7) - 1), width: 80, overflow: 'truncate' } }, yAxis: { ...axis, type: 'value', minInterval: 1 }, series: (['departure', 'arrival'] as const).map((side, i) => ({ name: i ? '降落目标' : '起飞目标', type: 'bar', barMaxWidth: 18, itemStyle: { color: colors[i] }, data: rows.map((r) => ({ value: r[side].length, sessionIds: r[side].map((t) => t.fusionId), label: `${r.label} · ${i ? '降落' : '起飞'}目标` })) })) }
}
export const airportTimeOption = computed(() => pairedBars(airportTimeBuckets.value))
export const airportGroupOption = computed(() => pairedBars(airportGroups.value.map((g) => ({ ...g, label: g.name }))))
export const airportComparisonOption = computed(() => pairedBars(scopedAirports.value.filter((a) => !comprehensiveState.airportId || a.id === comprehensiveState.airportId).map((a) => ({ label: a.name.replace('国际机场', '').replace('机场', ''), departure: filteredAirportRecords.value.filter((r) => r.departure?.airportId === a.id), arrival: filteredAirportRecords.value.filter((r) => r.arrival?.airportId === a.id) }))))
export const airportDirectionOption = computed<EChartsCoreOption | null>(() => {
  const directions = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  const routes = airportRoutes.value
  if (!routes.length) return null
  return { ...base, legend: { top: 4, textStyle: { color: '#9cbacf', fontSize: 14 } }, grid: { left: 38, right: 16, top: 35, bottom: 28 }, xAxis: { ...axis, type: 'category', data: directions }, yAxis: { ...axis, type: 'value', minInterval: 1 }, series: (['departure', 'arrival'] as const).map((side, i) => ({ name: i ? '进场方向' : '离场方向', type: 'bar', barMaxWidth: 16, itemStyle: { color: colors[i] }, data: directions.map((name) => { const ids = [...new Set(routes.filter((r) => r.side === side).flatMap((r) => r.records.flatMap((track, index) => airportDirection(track, side) === name ? [r.fusionIds[index]] : [])))]; return { value: ids.length, sessionIds: ids, label: `${name}方向 · ${i ? '进场' : '离场'}` } }) })) }
})
export const airportCoverageOption = computed<EChartsCoreOption | null>(() => {
  const records = filteredAirportRecords.value
  if (!records.length) return null
  const groups = [records.filter((r) => r.adsbTrack && r.complete), records.filter((r) => r.closedSource && r.fusionTrack && r.complete), records.filter((r) => r.fusionTrack && !r.complete), records.filter((r) => !r.fusionTrack)]
  return { ...base, legend: { orient: 'vertical', right: 8, top: 'middle', textStyle: { color: '#9cbacf', fontSize: 14 }, itemWidth: 8 }, series: [{ type: 'pie', radius: ['40%', '68%'], center: ['28%', '50%'], label: { show: false, fontSize: 14 }, data: groups.map((g, i) => ({ name: ['广播式监视完整轨迹', '人工复核连续轨迹', '轨迹存在空窗', '仅机场标注'][i], value: g.length, sessionIds: g.map((r) => r.fusionId), label: ['广播式监视完整轨迹', '人工复核连续轨迹', '轨迹存在空窗', '仅机场标注'][i], itemStyle: { color: colors[i] } })) }] }
})
export const airportClassTimeOption = computed<EChartsCoreOption | null>(() => {
  const groups = airportGroups.value
  if (!groups.length) return null
  const rows = groups.flatMap((g, y) => Array.from({ length: 24 }, (_, hour) => { const support = g.records.filter((r) => (r.departure?.reliable && r.departure.time !== null && r.departure.time >= 72 - comprehensiveState.hours && r.departure.time <= 72 && (!comprehensiveState.airportId || r.departure.airportId === comprehensiveState.airportId) && scopedAirports.value.some((a) => a.id === r.departure?.airportId) && activityDate(r.departure.time).getHours() === hour)); return { value: [hour, y, support.length], sessionIds: support.map((r) => r.fusionId), label: `${g.name} · ${hour}时起飞` } }))
  return { ...base, grid: { left: 88, right: 20, top: 14, bottom: 46 }, xAxis: { ...axis, type: 'category', data: Array.from({ length: 24 }, (_, h) => `${h}时`), axisLabel: { color: '#89a8bd', fontSize: 14, interval: 3 }, splitLine: { show: false } }, yAxis: { ...axis, type: 'category', data: groups.map((g) => g.name), axisLabel: { color: '#89a8bd', fontSize: 14, width: 78, overflow: 'truncate' }, splitLine: { show: false } }, visualMap: { min: 0, max: Math.max(1, ...rows.map((r) => r.value[2])), orient: 'horizontal', left: 'center', bottom: 0, itemHeight: 85, itemWidth: 8, textStyle: { color: '#89a8bd', fontSize: 14 }, inRange: { color: ['#112c40', '#286fac', '#6dd4ff'] } }, series: [{ type: 'heatmap', data: rows, label: { show: false, fontSize: 14 } }] }
})

export const airportLegProcessOption = computed<EChartsCoreOption | null>(() => {
  const route = selectedAirportRoute.value
  if (!route) return null
  const record = route.representative
  return { ...base, grid: { left: 54, right: 54, top: 42, bottom: 30 }, legend: { top: 0, textStyle: { color: '#9cbacf', fontSize: 14 } }, xAxis: { ...axis, type: 'value', name: '分钟', nameTextStyle: { fontSize: 14, color: '#89a8bd' }, nameLocation: 'middle', nameGap: 20 }, yAxis: [{ ...axis, type: 'value', name: '高度（米）', nameTextStyle: { fontSize: 14, color: '#89a8bd' } }, { ...axis, type: 'value', name: '速度（千米/时）', nameTextStyle: { fontSize: 14, color: '#89a8bd' }, splitLine: { show: false } }], series: (['altitude', 'speed'] as const).map((metric, i) => ({ type: 'line', name: i ? '速度' : '高度', yAxisIndex: i, showSymbol: false, connectNulls: false, lineStyle: { width: 2, color: colors[i] }, itemStyle: { color: colors[i] }, data: record.points.map((p) => ({ value: [+((p.hour - record.start) * 60).toFixed(2), p[metric]], sessionIds: route.fusionIds, label: route.name })) })) }
})
