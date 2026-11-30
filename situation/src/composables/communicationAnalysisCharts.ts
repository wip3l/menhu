import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { communicationStats, communicationTimeBuckets, communicationFixedFrequencies, communicationCompareGroups } from '../stores/communicationAnalysisStore'
import { filteredCommunicationIntervals } from '../stores/comprehensiveAnalysisStore'

const colors = ['#4da8ff', '#bd79d7']
const base = { animation: false, textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 12 }, tooltip: { confine: true, backgroundColor: '#102637', borderColor: '#3b6985', textStyle: { color: '#dcebf5', fontSize: 12 } } }
const axis = { axisLabel: { color: '#89a8bd', fontSize: 12 }, axisLine: { lineStyle: { color: '#2d4e66' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: 'rgba(85,135,169,.16)', type: 'dashed' } } }
export const communicationTimeOption = computed<EChartsCoreOption | null>(() => {
  if (!filteredCommunicationIntervals.value.length) return null
  const rows = communicationTimeBuckets.value
  const tuningById = new Map(filteredCommunicationIntervals.value.map(r => [r.id, r.tuning]))
  return { ...base, color: colors, legend: { top: 0, textStyle: { color: '#9bbbd0', fontSize: 12 } }, grid: { left: 53, right: 16, top: 38, bottom: 34 },
    xAxis: { ...axis, type: 'category', data: rows.map(r => r.label) }, yAxis: { ...axis, type: 'value', name: '分钟', nameTextStyle: { fontSize: 12, color: '#89a8bd' } },
    series: ['定频', '跳频'].map((name, i) => ({ name, type: 'bar', stack: '观测时长', barMaxWidth: 18, data: rows.map(r => ({ value: +(i ? r.hopping : r.fixed).toFixed(2), label: r.label, sessionIds: r.ids.filter(id => tuningById.get(id) === name) })) })) }
})
export const communicationFixedOption = computed<EChartsCoreOption | null>(() => {
  const rows = communicationFixedFrequencies.value
  if (!rows.length) return null
  return { ...base, grid: { left: 75, right: 20, top: 12, bottom: 35 }, xAxis: { ...axis, type: 'value', name: '分钟', nameLocation: 'middle', nameGap: 22, nameTextStyle: { color: '#89a8bd', fontSize: 12 } },
    yAxis: { ...axis, type: 'category', inverse: true, data: rows.map(r => `${r.frequency}兆赫`) }, series: [{ type: 'bar', barMaxWidth: 16, itemStyle: { color: colors[0] }, data: rows.map(r => ({ value: +r.minutes.toFixed(2), sessionIds: r.ids, label: `${r.frequency}兆赫 · 定频` })) }] }
})
export const communicationTuningShareOption = computed<EChartsCoreOption | null>(() => {
  if (!communicationStats.value.records) return null
  return { ...base, tooltip: { ...base.tooltip, formatter: '{b}<br/>{c}分钟（{d}%）' }, color: colors, legend: { bottom: 4, textStyle: { color: '#9bbbd0', fontSize: 12 } }, series: [{ type: 'pie', radius: ['42%', '67%'], center: ['50%', '44%'], label: { color: '#b4d2e3', fontSize: 12, formatter: '{b}\n{d}%' }, data: ['定频', '跳频'].map((name, i) => ({ name, value: +(i ? communicationStats.value.hopping : communicationStats.value.fixed).toFixed(2), label: name, sessionIds: filteredCommunicationIntervals.value.filter(r => r.tuning === name).map(r => r.id) })) }] }
})
export const communicationComparisonOption = computed<EChartsCoreOption | null>(() => {
  const rows = communicationCompareGroups.value
  const tuningById = new Map(filteredCommunicationIntervals.value.map(r => [r.id, r.tuning]))
  if (!rows.length) return null
  return { ...base, color: colors, legend: { top: 0, textStyle: { color: '#9bbbd0', fontSize: 12 } }, grid: { left: 102, right: 20, top: 35, bottom: 35 }, xAxis: { ...axis, type: 'value', name: '分钟', nameLocation: 'middle', nameGap: 22, nameTextStyle: { color: '#89a8bd', fontSize: 12 } },
    yAxis: { ...axis, type: 'category', data: rows.map(r => r.name), axisLabel: { color: '#89a8bd', fontSize: 12, width: 90, overflow: 'truncate' } }, series: ['定频', '跳频'].map((name, i) => ({ name, type: 'bar', stack: '累计分钟', barMaxWidth: 16, data: rows.map(r => ({ value: +(i ? r.hopping : r.fixed).toFixed(2), label: r.name, sessionIds: r.ids.filter(id => tuningById.get(id) === name) })) })) }
})
