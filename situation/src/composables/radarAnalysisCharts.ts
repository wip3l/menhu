import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { comprehensiveState, filteredRadarIntervals } from '../stores/comprehensiveAnalysisStore'
import { radarTimeBuckets, radarStats, radarDetailRecords, radarTransitionPairs, radarCompareGroups, radarParameterLabel } from '../stores/radarAnalysisStore'
import { radarModeColors } from '../mock/comprehensiveAnalysisData'
import { activityDateText } from '../mock/timeAnalysisData'

const colors = ['#4da8ff', '#56cabb', '#bd79d7', '#e8bb64']
const tooltip = { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 14 } }
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip }
const axis = { axisLabel: { color: '#89a8bd', fontSize: 14 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
export const radarActivityTimeOption = computed<EChartsCoreOption | null>(() => {
  if (!radarStats.value.records) return null
  const buckets = radarTimeBuckets.value, duration = comprehensiveState.radarTimeMetric === 'duration'
  const modes = radarStats.value.modes.map(m => m.name)
  return { ...base, legend: duration ? { top: 0, textStyle: { color: '#9cbacf', fontSize: 14 }, itemWidth: 9, itemHeight: 8 } : undefined, grid: { left: 52, right: 16, top: 38, bottom: 30 }, xAxis: { ...axis, type: 'category', data: buckets.map(b => b.label), axisLabel: { color: '#89a8bd', fontSize: 14, interval: Math.max(0, Math.ceil(buckets.length / 7) - 1) } }, yAxis: { ...axis, type: 'value', name: duration ? '观测分钟' : '状态区间', minInterval: duration ? undefined : 1, nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...tooltip, formatter: (e: { data: { value: number; label: string } }) => `${e.data.label}<br/>${e.data.value.toFixed(duration ? 1 : 0)}${duration ? '观测分钟' : '条状态区间'}` }, series: (duration ? modes : ['状态区间']).map((name, i) => ({ type: 'bar', name, stack: duration ? '观测时长' : undefined, barMaxWidth: 20, itemStyle: { color: radarModeColors[name] ?? colors[i % colors.length] }, data: buckets.map(b => ({ value: duration ? +b.modes[name].toFixed(3) : b.count, sessionIds: duration ? b.ids.filter(id => filteredRadarIntervals.value.find(r => r.id === id)?.mode === name) : b.startIds, label: `${b.label} · ${name}` })) })) }
})
function parameterDistribution(key: 'frequencyGHz' | 'priUs' | 'pwUs', step: number): EChartsCoreOption | null {
  const records = filteredRadarIntervals.value.filter(r => r[key] !== null)
  if (!records.length) return null
  const bins = [...new Set(records.map(r => Math.floor((r[key]! + 1e-8) / step)))].sort((a, b) => a - b)
  const digits = key === 'frequencyGHz' ? 2 : key === 'pwUs' ? 1 : 0
  return { ...base, grid: { left: 42, right: 16, top: 32, bottom: 40 }, xAxis: { ...axis, type: 'category', data: bins.map(n => `${(n * step).toFixed(digits)}～${((n + 1) * step).toFixed(digits)}`), axisLabel: { color: '#89a8bd', fontSize: 14, interval: Math.max(0, Math.ceil(bins.length / 5) - 1) } }, yAxis: { ...axis, type: 'value', name: '状态区间', nameTextStyle: { color: '#89a8bd', fontSize: 14 }, minInterval: 1 }, tooltip: { ...tooltip, formatter: (e: { data: { value: number; label: string } }) => `${radarParameterLabel(key)}<br/>${e.data.label}<br/>${e.data.value}条观测状态区间` }, series: [{ type: 'bar', barMaxWidth: 24, itemStyle: { color: key === 'frequencyGHz' ? colors[0] : key === 'priUs' ? colors[1] : colors[2] }, data: bins.map(n => { const rows = records.filter(r => Math.floor((r[key]! + 1e-8) / step) === n); return { value: rows.length, sessionIds: rows.map(r => r.id), label: `${(n * step).toFixed(digits)}～${((n + 1) * step).toFixed(digits)}` } }) }] }
}
export const radarRFDistributionOption = computed(() => parameterDistribution('frequencyGHz', .05))
export const radarPRIDistributionOption = computed(() => parameterDistribution('priUs', 50))
export const radarPWDistributionOption = computed(() => parameterDistribution('pwUs', .5))
export const radarPulseTrendOption = computed<EChartsCoreOption | null>(() => {
  const key = comprehensiveState.radarParameter === 'pwUs' ? 'pwUs' : 'priUs'
  const records = radarDetailRecords.value.filter(r => r[key] !== null)
  if (!records.length) return null
  return { ...base, grid: { left: 50, right: 16, top: 35, bottom: 32 }, xAxis: { ...axis, type: 'value', min: 72 - comprehensiveState.hours, max: 72, axisLabel: { color: '#89a8bd', fontSize: 14, formatter: (hour: number) => activityDateText(hour) } }, yAxis: { ...axis, type: 'value', scale: true, name: radarParameterLabel(key), nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, tooltip: { ...tooltip, formatter: (e: { data: { value: number[]; label: string } }) => `${e.data.label}<br/>${activityDateText(e.data.value[0])}<br/>${radarParameterLabel(key)}：${e.data.value[1]}` }, series: [...new Set(records.map(r => r.mode))].map(mode => ({ type: 'line', symbolSize: 3, connectNulls: false, lineStyle: { color: radarModeColors[mode] ?? colors[0], width: 2 }, itemStyle: { color: radarModeColors[mode] ?? colors[0] }, data: records.filter(r => r.mode === mode).flatMap(r => [...[r.start, r.end].map(hour => ({ value: [hour, r[key]], sessionIds: [r.id], label: `${r.emitterId} · ${r.mode}` })), { value: [r.end, null], sessionIds: [], label: '观测间隔' }]) })) }
})
export const radarConversionOption = computed<EChartsCoreOption | null>(() => {
  const pairs = radarTransitionPairs.value
  if (!pairs.length) return null
  return { ...base, grid: { left: 148, right: 26, top: 20, bottom: 28 }, xAxis: { ...axis, type: 'value', minInterval: 1 }, yAxis: { ...axis, type: 'category', data: pairs.map(p => p.name), axisLabel: { color: '#89a8bd', fontSize: 14, width: 138, overflow: 'truncate' }, splitLine: { show: false } }, tooltip: { ...tooltip, formatter: (e: { data: { value: number; located: number; label: string } }) => `${e.data.label}<br/>${e.data.value}次连续观测转换<br/>${e.data.located}次可可靠定位` }, series: [{ type: 'bar', barMaxWidth: 20, itemStyle: { color: colors[1] }, data: pairs.map(p => ({ value: p.count, located: p.located, sessionIds: p.ids, label: p.name })) }] }
})
export const radarParameterComparisonOption = computed<EChartsCoreOption | null>(() => {
  const key = comprehensiveState.radarCompareParameter === 'frequencyGHz' ? 'rf' : comprehensiveState.radarCompareParameter === 'pwUs' ? 'pw' : 'pri'
  const groups = radarCompareGroups.value
  if (!groups.length || groups.every(g => !g[key].count)) return null
  return { ...base, legend: { top: 0, textStyle: { color: '#9cbacf', fontSize: 14 }, itemWidth: 9 }, grid: { left: 55, right: 15, top: 42, bottom: 36 }, xAxis: { ...axis, type: 'category', data: groups.map(g => g.name), axisLabel: { color: '#89a8bd', fontSize: 14, width: 100, overflow: 'truncate', interval: 0 } }, yAxis: { ...axis, type: 'value', scale: true, name: radarParameterLabel(comprehensiveState.radarCompareParameter), nameTextStyle: { color: '#89a8bd', fontSize: 14 } }, series: (['min', 'max'] as const).map((range, i) => ({ type: 'bar', name: i ? '最高观测值' : '最低观测值', barMaxWidth: 18, itemStyle: { color: colors[i] }, data: groups.map(g => ({ value: g[key][range], sessionIds: g.ids, label: g.name })) })) }
})
