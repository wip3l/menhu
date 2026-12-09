import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { activityDateText } from '../mock/timeAnalysisData'
import { regionGrid, regionGroups, regionSessions, regionShapeCandidates, regionStats, regionTransitions, regionTimeBuckets } from '../stores/regionAnalysisStore'

const palette = ['#3f9df3', '#56cabb', '#bd79d7', '#e8bb64', '#ee647c']
const tooltip = { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 14 } }
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip }
const axis = { axisLabel: { color: '#89a8bd', fontSize: 14 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
const selectionData = (sessionIds: string[], label: string) => ({ sessionIds, label })

export const regionTimeChangeOption = computed<EChartsCoreOption | null>(() => {
  if (!regionSessions.value.length) return null
  const data = regionTimeBuckets.value
  return { ...base, grid: { left: 38, right: 16, top: 24, bottom: 40 }, xAxis: { ...axis, type: 'category', data: data.map((item) => item.label), axisLabel: { ...axis.axisLabel, hideOverlap: true, interval: Math.max(0, Math.ceil(data.length / 6) - 1) } }, yAxis: { ...axis, type: 'value', minInterval: 1, name: '活动次数', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...tooltip, formatter: (item: { data: { value: number; label: string } }) => `${item.data.label}<br/>${item.data.value}次活动` }, series: [{ type: 'bar', barMaxWidth: 18, itemStyle: { color: palette[1] }, data }] }
})

export const regionStayOption = computed<EChartsCoreOption | null>(() => {
  const records = regionTransitions.value
  if (!records.length) return null
  const sorted = [...records].sort((a, b) => b.stayHours - a.stayHours).slice(0, 12)
  return { ...base, grid: { left: 92, right: 18, top: 12, bottom: 25 }, xAxis: { ...axis, type: 'value', name: '小时', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, yAxis: { ...axis, type: 'category', data: sorted.map((item) => item.targetName.match(/[A-Z]-\d+/)?.[0] ?? item.targetName), axisLabel: { ...axis.axisLabel, width: 75, overflow: 'truncate' } }, tooltip: { ...tooltip, formatter: (item: { data: { value: number; label: string } }) => `${item.data.label}<br/>停留 ${item.data.value.toFixed(1)} 小时` }, series: [{ type: 'bar', barMaxWidth: 14, itemStyle: { color: palette[2] }, data: sorted.map((item) => ({ value: item.stayHours, ...selectionData([item.session.id], `${item.targetName} · ${activityDateText(item.session.visibleStart)}`) })) }] }
})

export const regionEntryExitOption = computed<EChartsCoreOption | null>(() => {
  const records = regionTransitions.value
  if (!records.length) return null
  return { ...base, grid: { left: 50, right: 16, top: 20, bottom: 28 }, xAxis: { ...axis, type: 'value', scale: true, name: '经度', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, yAxis: { ...axis, type: 'value', scale: true, name: '纬度', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...tooltip, formatter: (item: { data: { name: string; value: number[]; label: string } }) => `${item.data.name}<br/>${item.data.label}<br/>经度 ${item.data.value[0].toFixed(3)}°<br/>纬度 ${item.data.value[1].toFixed(3)}°` }, series: [{ type: 'scatter', symbolSize: 10, itemStyle: { color: palette[0] }, data: records.map((item) => ({ name: `${item.targetName} · ${item.session.entryObserved ? '进入' : '首次观测'}`, value: item.enter.position, ...selectionData([item.session.id], `${activityDateText(item.enter.time)} · ${item.session.entryObserved ? '边界进入（插值）' : '首次观测'}`) })) }, { type: 'scatter', symbolSize: 10, itemStyle: { color: palette[4] }, data: records.map((item) => ({ name: `${item.targetName} · ${item.session.exitObserved ? '离开' : '末次观测'}`, value: item.leave.position, ...selectionData([item.session.id], `${activityDateText(item.leave.time)} · ${item.session.exitObserved ? '边界离开（插值）' : '末次观测'}`) })) }, ...records.slice(-24).flatMap((item) => item.session.visibleRuns.map((run) => ({ type: 'line', symbol: 'none', lineStyle: { color: 'rgba(93,172,225,.48)', width: 1 }, data: run.map((point) => ({ name: item.targetName, value: point.position, sessionIds: [item.session.id], label: '区域内观测轨迹' })) })))] }
})

export const regionHeatOption = computed<EChartsCoreOption | null>(() => {
  const cells = regionGrid.value
  if (!cells.length) return null
  const range = (values: number[]) => { const min = Math.min(...values), max = Math.max(...values); return Array.from({ length: Math.round((max - min) * 20) + 1 }, (_, index) => Number((min + index / 20).toFixed(2))) }
  const longitudes = range(cells.map((item) => item.longitude))
  const latitudes = range(cells.map((item) => item.latitude))
  return { ...base, grid: { left: 55, right: 15, top: 15, bottom: 55 }, xAxis: { ...axis, type: 'category', data: longitudes.map((value) => `${value.toFixed(2)}°`), axisLabel: { ...axis.axisLabel, hideOverlap: true }, splitArea: { show: false } }, yAxis: { ...axis, type: 'category', data: latitudes.map((value) => `${value.toFixed(2)}°`), axisLabel: { ...axis.axisLabel, hideOverlap: true }, splitArea: { show: false } }, visualMap: { min: 0, max: Math.max(...cells.map((item) => item.value), 1), calculable: false, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 8, itemHeight: 80, text: ['密集', '稀疏'], textStyle: { color: '#89a8bd', fontSize: 14 }, inRange: { color: ['#123047', '#246790', '#3f9df3', '#d75d73'] } }, tooltip: { ...tooltip, formatter: (item: { data: { longitude: number; latitude: number; value: number[]; sessionIds: string[] } }) => `统计网格<br/>经度 ${item.data.longitude.toFixed(2)}°<br/>纬度 ${item.data.latitude.toFixed(2)}°<br/>${item.data.value[2]}个轨迹点 · ${item.data.sessionIds.length}条活动记录` }, series: [{ type: 'heatmap', data: cells.map((cell) => ({ value: [longitudes.indexOf(cell.longitude), latitudes.indexOf(cell.latitude), cell.value], longitude: cell.longitude, latitude: cell.latitude, sessionIds: cell.sessionIds, label: '高频活动范围' })), itemStyle: { borderWidth: 1, borderColor: '#0c1c29' } }] }

})

export const regionShapeOption = computed<EChartsCoreOption | null>(() => {
  const records = regionShapeCandidates.value.slice(0, 10)
  if (!records.length) return null
  const labels = [...new Set(records.map((item) => item.shape))]
  return { ...base, grid: { left: 96, right: 18, top: 12, bottom: 24 }, xAxis: { ...axis, type: 'value', name: '活动距离（千米）', nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, yAxis: { ...axis, type: 'category', data: records.map((item) => item.targetName.match(/[A-Z]-\d+/)?.[0] ?? item.targetName), axisLabel: { ...axis.axisLabel, width: 75, overflow: 'truncate' } }, tooltip: { ...tooltip, formatter: (item: { data: { value: number; shape: string; time: string } }) => `${item.data.shape}<br/>${item.data.time}<br/>覆盖 ${item.data.value.toFixed(1)} 千米` }, series: [{ type: 'bar', barMaxWidth: 13, itemStyle: { color: (params: { dataIndex: number }) => palette[labels.indexOf(records[params.dataIndex].shape) % palette.length] }, data: records.map((item) => ({ value: item.distanceKm, shape: item.shape, time: item.time, ...selectionData(item.sessionIds, item.shape) })) }] }
})

export const regionSummaryText = computed(() => {
  const stats = regionStats.value
  if (!stats.sessions) return '当前范围内暂无可分析的区域活动记录。'
  const peak = stats.peakHours.length ? `${String(stats.peakHours[0]).padStart(2, '0')}时` : '未形成明显高频时段'
  const main = stats.regions.slice(0, 2).join('、') || '当前区域'
  return `共观测到${stats.sessions}次区域活动，主要分布于${main}，${peak}活动相对集中。边界穿越由相邻点插值估计；未观测到穿越时仅标记首末观测点；高频范围属于空间统计结果，需结合任务背景进一步研判。`
})

export const regionCoverageText = computed(() => {
  const stats = regionStats.value
  return stats.earliest === undefined ? '覆盖时间：—' : `覆盖时间：${activityDateText(stats.earliest)} — ${activityDateText(stats.latest ?? stats.earliest)}`
})

export const regionManeuverOption = computed<EChartsCoreOption | null>(() => {
  const buckets = [{ name: '直行/弱转向', min: 0, max: 1 }, { name: '1—2次转向', min: 1, max: 3 }, { name: '3—4次转向', min: 3, max: 5 }, { name: '5次以上', min: 5, max: Infinity }].map((bucket) => {
    const items = regionShapeCandidates.value.filter((item) => item.turnCount >= bucket.min && item.turnCount < bucket.max)
    return { name: bucket.name, value: items.length, sessionIds: items.map((item) => item.id), label: bucket.name }
  })
  if (!regionSessions.value.length) return null
  return { ...base, grid: { left: 40, right: 16, top: 20, bottom: 35 }, xAxis: { ...axis, type: 'category', data: buckets.map((item) => item.name), axisLabel: { ...axis.axisLabel, hideOverlap: true } }, yAxis: { ...axis, type: 'value', minInterval: 1 }, tooltip: { ...tooltip, formatter: '{b}<br/>{c}条轨迹' }, series: [{ type: 'bar', barMaxWidth: 25, itemStyle: { color: palette[1] }, data: buckets }] }
})
export const regionComparisonOption = computed<EChartsCoreOption | null>(() => {
  const groups = regionGroups.value
  if (!groups.length) return null
  return { ...base, grid: { left: 110, right: 20, top: 18, bottom: 30 }, xAxis: { ...axis, type: 'value', minInterval: 1 }, yAxis: { ...axis, type: 'category', data: groups.map((item) => item.name), axisLabel: { ...axis.axisLabel, width: 96, overflow: 'truncate' } }, tooltip: { ...tooltip, formatter: (event: { data: { name: string; value: number; targets: number; averageStay: number } }) => `${event.data.name}<br/>${event.data.targets}个目标 · ${event.data.value}次活动<br/>平均停留 ${event.data.averageStay.toFixed(1)}小时` }, series: [{ type: 'bar', barMaxWidth: 22, itemStyle: { color: palette[0] }, data: groups.map((item) => ({ ...item, value: item.count, label: item.name })) }] }
})
