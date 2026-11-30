<template>
  <div ref="chartElement" class="event-rank-chart" role="img" aria-label="告警排名柱状图"></div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { alertState } from '../stores/alertStore'
import { useEChart } from '../composables/useEChart'

const chartElement = ref<HTMLElement | null>(null)
const eventRanks = computed(() => [...new Set(alertState.alerts.map((alert) => alert.category))].map((name) => ({ name, value: alertState.alerts.filter((alert) => alert.category === name).length })).sort((a, b) => b.value - a.value))
const option = computed<EChartsCoreOption>(() => ({
  textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 12 },
  animationDuration: 280,
  grid: { left: 122, right: 66, top: 7, bottom: 7 },
  xAxis: { type: 'value', max: Math.max(1, ...eventRanks.value.map((item) => item.value)) * 1.2, show: false },
  yAxis: {
    type: 'category', inverse: true, data: eventRanks.value.map((item) => item.name),
    axisLine: { show: false }, axisTick: { show: false },
    axisLabel: { color: '#c8d3dd', fontSize: 12, width: 110, overflow: 'truncate', formatter: (name: string, index: number) => `${String(index + 1).padStart(2, '0')}  ${name}` }
  },
  tooltip: {
    trigger: 'item', confine: true, backgroundColor: '#142b3b', borderColor: '#497087', textStyle: { color: '#e3f1f8', fontSize: 12 },
    formatter: (params: { name: string; value: number }) => `${params.name}<br/>告警数量：${params.value.toLocaleString('zh-CN')} 条`
  },
  series: [{ type: 'bar', data: eventRanks.value.map((item) => item.value), barWidth: 9, showBackground: true,
    backgroundStyle: { color: 'rgba(48, 75, 100, 0.7)' }, itemStyle: { color: '#ee596c', borderRadius: [0, 2, 2, 0] },
    label: { show: true, position: 'right', distance: 7, color: '#dfe9f2', fontSize: 12, formatter: (params: { value: number }) => params.value.toLocaleString('zh-CN') }
  }]
}))

useEChart(chartElement, option)
</script>

<style scoped>
.event-rank-chart { width: 100%; height: 94px; }
</style>
