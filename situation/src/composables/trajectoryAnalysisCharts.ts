import { computed } from 'vue'
import { graphic, type EChartsCoreOption } from 'echarts/core'
import type { CustomSeriesRenderItem } from 'echarts'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { currentTrajectory, currentTrackPoint, routeCandidates, selectedRoute, routeUsageBuckets, routeGroups, routeStages } from '../stores/trajectoryAnalysisStore'
import { activityDateText } from '../mock/timeAnalysisData'

const palette = ['#4da8ff', '#56cabb', '#bd79d7', '#e8bb64', '#ee647c', '#78c7ef']
const tooltip = { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 12 } }
const axis = { axisLabel: { color: '#89a8bd', fontSize: 12 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 12 }, tooltip }
const labels: Record<string, string> = { altitude: '高度（米）', speed: '速度（千米/时）', heading: '航向（度）' }
export const trajectoryMetricLabel = computed(() => labels[comprehensiveState.trackMetric] ?? labels.altitude)
export const trajectoryProcessOption = computed<EChartsCoreOption | null>(() => {
  const record = currentTrajectory.value
  if (!record) return null
  const metric = comprehensiveState.trackMetric === 'speed' ? 'speed' : comprehensiveState.trackMetric === 'heading' ? 'heading' : 'altitude'
  if (record.points.every((p) => p[metric] === null)) return null
  return { ...base, grid: { left: 55, right: 18, top: 30, bottom: 32 }, xAxis: { ...axis, type: 'value', min: record.start, max: record.end, axisLabel: { color: '#89a8bd', fontSize: 12, formatter: (hour: number) => activityDateText(hour).split(' ')[1] } }, yAxis: { ...axis, type: 'value', name: labels[metric], max: metric === 'heading' ? 360 : undefined, nameTextStyle: { color: '#89a8bd', fontSize: 12 } }, tooltip: { ...tooltip, formatter: (e: { data: { value: number[] } }) => `${activityDateText(e.data.value[0])}<br/>${labels[metric]}：${e.data.value[1] === null ? '未知' : e.data.value[1].toFixed(1)}` }, series: record.runs.map((run) => ({ type: 'line', connectNulls: false, showSymbol: true, symbolSize: 3, lineStyle: { color: palette[0], width: 2 }, itemStyle: { color: palette[0] }, data: run.map((p) => ({ value: [p.hour, p[metric]], trajectoryId: record.id, pointHour: p.hour })), markLine: { symbol: 'none', label: { show: false }, data: [{ xAxis: currentTrackPoint.value?.hour ?? record.start, lineStyle: { color: '#e8bb64', type: 'dashed' } }] } })) }
})
const renderState: CustomSeriesRenderItem = (params, api) => {
  const start = api.coord([Number(api.value(0)), 0]), end = api.coord([Number(api.value(1)), 0])
  const shape = graphic.clipRectByRect({ x: start[0], y: start[1] - 16, width: Math.max(2, end[0] - start[0]), height: 32 }, params.coordSys as unknown as { x: number; y: number; width: number; height: number })
  return shape ? { type: 'rect', shape, style: { fill: palette[Number(api.value(3)) % palette.length] } } : null
}
export const trajectoryStateOption = computed<EChartsCoreOption | null>(() => {
  const r = currentTrajectory.value
  if (!r?.segments.length) return null
  const states = [...new Set(r.segments.map((s) => s.state))]
  return { ...base, grid: { left: 16, right: 16, top: 30, bottom: 30 }, xAxis: { ...axis, type: 'value', min: r.start, max: r.end, axisLabel: { color: '#89a8bd', fontSize: 12, formatter: (hour: number) => activityDateText(hour).split(' ')[1] } }, yAxis: { type: 'category', data: ['状态'], show: false }, legend: { top: 0, itemWidth: 8, itemHeight: 8, textStyle: { color: '#89a8bd', fontSize: 12 }, data: states.slice(0, 5) }, tooltip: { ...tooltip, formatter: (e: { data: { state: string; duration: number; distance: number; basis: string } }) => `${e.data.state}<br/>持续 ${e.data.duration.toFixed(1)}分钟 · 距离 ${e.data.distance.toFixed(1)}千米<br/>${e.data.basis}` }, series: states.map((state, i) => ({ type: 'custom', name: state, renderItem: renderState, encode: { x: [0, 1], y: 2 }, itemStyle: { color: palette[i % palette.length] }, data: r.segments.filter((s) => s.state === state).map((s) => ({ value: [s.start.hour, s.end.hour, 0, i], state, duration: (s.end.hour - s.start.hour) * 60, distance: s.distance, basis: s.basis, trajectoryId: r.id, pointHour: s.start.hour })) })) }
})
export const routeDeviationOption = computed<EChartsCoreOption | null>(() => {
  const route = selectedRoute.value
  if (!route) return null
  const rows = route.deviations.slice(-12)
  return { ...base, grid: { left: 46, right: 18, top: 26, bottom: 30 }, xAxis: { ...axis, type: 'category', data: rows.map((_, i) => `样本${i + 1}`), axisLabel: { color: '#89a8bd', fontSize: 12, interval: 2 } }, yAxis: { ...axis, type: 'value', name: '路径平均差（千米）', nameTextStyle: { color: '#89a8bd', fontSize: 12 } }, series: [{ type: 'bar', barMaxWidth: 20, itemStyle: { color: palette[1] }, data: rows.map((d) => ({ value: +d.distance.toFixed(2), trajectoryId: d.id })) }] }
})
export const routeUsageOption = computed<EChartsCoreOption | null>(() => {
  const buckets = routeUsageBuckets.value
  if (!buckets.some((b) => b.records.length)) return null
  return { ...base, grid: { left: 38, right: 14, top: 20, bottom: 30 }, xAxis: { ...axis, type: 'category', data: buckets.map((b) => b.label), axisLabel: { color: '#89a8bd', fontSize: 12, interval: Math.max(0, Math.floor(buckets.length / 8) - 1) } }, yAxis: { ...axis, type: 'value', minInterval: 1 }, tooltip: { ...tooltip, formatter: '{b}<br/>{c}条轨迹' }, series: [{ type: 'bar', barMaxWidth: 22, itemStyle: { color: palette[0] }, data: buckets.map((b) => ({ value: b.records.length, sessionIds: b.records.map((r) => r.id), label: `${b.label} · 航线使用` })) }] }
})
export const routeMotionOption = computed<EChartsCoreOption | null>(() => {
  const records = selectedRoute.value?.records ?? []
  if (!records.length) return null
  const names = ['爬升', '下降', '加速', '减速', '转向']
  const rows = names.map((name, i) => { const support = records.filter((r) => r.segments.some((s) => s.state.includes(name))); return { name, value: +(support.length / records.length * 100).toFixed(1), events: records.flatMap((r) => r.changes.filter((c) => c.name.includes(name))).length, sessionIds: support.map((r) => r.id), itemStyle: { color: palette[i] } } })
  return { ...base, grid: { left: 45, right: 14, top: 26, bottom: 28 }, xAxis: { ...axis, type: 'category', data: names }, yAxis: { ...axis, type: 'value', max: 100, name: '样本占比（%）', nameTextStyle: { color: '#89a8bd', fontSize: 12 } }, tooltip: { ...tooltip, formatter: (e: { data: typeof rows[number] }) => `${e.data.name}<br/>样本占比 ${e.data.value}%<br/>变化事件 ${e.data.events}次` }, series: [{ type: 'bar', barMaxWidth: 26, data: rows }] }
})
export const routeStageOption = computed<EChartsCoreOption | null>(() => {
  const stages = routeStages.value
  if (!stages.length) return null
  const metric = comprehensiveState.trackMetric === 'speed' ? 'speed' : comprehensiveState.trackMetric === 'heading' ? 'headingRange' : 'altitude'
  if (stages.every((s) => s[metric].average === null)) return null
  return { ...base, grid: { left: 55, right: 14, top: 34, bottom: 28 }, xAxis: { ...axis, type: 'category', data: stages.map((s) => s.name) }, yAxis: { ...axis, type: 'value', name: labels[metric === 'headingRange' ? 'heading' : metric], nameTextStyle: { color: '#89a8bd', fontSize: 12 } }, legend: { top: 0, itemWidth: 10, textStyle: { color: '#89a8bd', fontSize: 12 } }, series: ['min', 'average', 'max'].map((key, i) => ({ type: 'line', name: ['最低', '平均', '最高'][i], symbolSize: 4, connectNulls: false, lineStyle: { color: palette[i], width: 2 }, itemStyle: { color: palette[i] }, data: stages.map((s) => s[metric][key as 'min' | 'average' | 'max']) })) }
})
export const targetGroupOption = computed<EChartsCoreOption | null>(() => {
  const groups = routeGroups.value
  if (!groups.length) return null
  return { ...base, grid: { left: 104, right: 20, top: 28, bottom: 28 }, xAxis: { ...axis, type: 'value', name: '平均速度（千米/时）', nameTextStyle: { color: '#89a8bd', fontSize: 12 } }, yAxis: { ...axis, type: 'category', data: groups.map((g) => g.name), axisLabel: { color: '#a3c4da', fontSize: 12, width: 94, overflow: 'truncate' } }, tooltip: { ...tooltip, formatter: (e: { data: { name: string; value: number | null; count: number } }) => `${e.data.name}<br/>平均速度 ${e.data.value?.toFixed(1) ?? '未知'}千米/时<br/>支撑 ${e.data.count}条轨迹` }, series: [{ type: 'bar', barMaxWidth: 20, itemStyle: { color: palette[2] }, data: groups.map((g) => ({ name: g.name, value: g.speed.average, count: g.count, sessionIds: g.ids, label: g.name })) }] }
})
