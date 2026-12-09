<template>
  <div ref="chartElement" class="alert-trend-chart" role="slider" tabindex="0" aria-label="电子目标检出时段与边境活动参考，选择观测时刻" :aria-valuemin="0" :aria-valuemax="71" :aria-valuenow="selectedHour" :aria-valuetext="formatActivityTime(activityHours[selectedHour].time, true)" @keydown.left.prevent="inspectAlertHour(selectedHour - 1, alert.id)" @keydown.right.prevent="inspectAlertHour(selectedHour + 1, alert.id)" @keydown.home.prevent="inspectAlertHour(0, alert.id)" @keydown.end.prevent="inspectAlertHour(71, alert.id)"></div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import type { SituationAlert } from '../mock/alertData'
import { activityHours, activityState, formatActivityTime } from '../stores/activityAnalysisStore'
import { alertState, inspectAlertHour } from '../stores/alertStore'
import { activeBottomTab } from '../stores/bottomPanelStore'
import { useEChart } from '../composables/useEChart'

const props = defineProps<{ alert: SituationAlert; compact?: boolean }>()
const chartElement = ref<HTMLElement | null>(null)
const selectedHour = computed(() => activeBottomTab.value?.alertId === props.alert.id
  ? activeBottomTab.value.kind === 'activity' ? activityState.selectedHour : activeBottomTab.value.selectedHour ?? alertState.selectedHour
  : alertState.selectedHour)
const option = computed<EChartsCoreOption>(() => ({
  textStyle: { fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 },
  animation: false,
  grid: [{ left: 50, right: 20, top: props.compact ? 20 : 26, height: '22%' }, { left: 50, right: 20, top: '59%', bottom: 24 }],
  xAxis: [0, 1].map((gridIndex) => ({ type: 'category', gridIndex, boundaryGap: true, data: activityHours.map((hour) => hour.index),
    axisLine: { lineStyle: { color: '#355366' } }, axisTick: { show: false }, axisLabel: { show: gridIndex === 1, color: '#87a2b5', fontSize: 14, interval: (index: number) => index % 24 === 0 || index === 71, hideOverlap: true, formatter: (value: string) => { const time = activityHours[Number(value)].time; return `${time.getDate()}日 ${time.getHours()}时` } }
  })),
  yAxis: [
    { type: 'value', gridIndex: 0, min: 0, max: 1, name: '目标检出', nameTextStyle: { color: '#87a2b5', fontSize: 14 }, axisLabel: { color: '#87a2b5', fontSize: 14, formatter: (value: number) => value === 1 ? '有' : value === 0 ? '无' : '' }, splitLine: { show: false } },
    { type: 'value', gridIndex: 1, min: 0, name: '边境参考', nameTextStyle: { color: '#87a2b5', fontSize: 14 }, splitNumber: 2, axisLabel: { color: '#87a2b5', fontSize: 14 }, splitLine: { lineStyle: { color: 'rgba(117,156,180,.14)' } } }
  ],
  tooltip: { trigger: 'axis', confine: true, backgroundColor: '#142b3b', borderColor: '#497087', textStyle: { color: '#e3f1f8', fontSize: 14 }, formatter: (params: Array<{ axisValue: string }>) => {
    const index = Number(params[0]?.axisValue)
    const hour = activityHours[index]
    return hour ? `${formatActivityTime(hour.time, true)}<br/>电子目标 E-02：${props.alert.detectionHours.includes(index) ? '检出' : '未检出'}<br/>边境电子活动参考：${hour.values.电子} 条` : ''
  } },
  series: [
    { type: 'bar', name: '目标检出', xAxisIndex: 0, yAxisIndex: 0, data: activityHours.map((hour) => props.alert.detectionHours.includes(hour.index) ? 1 : 0), barWidth: '85%', itemStyle: { color: '#73bce8' }, markLine: { silent: true, symbol: 'none', label: { show: false, fontSize: 14 }, data: [
      { xAxis: props.alert.triggerHour, lineStyle: { color: '#ee596c', width: 2 }, label: { show: true, formatter: '首次发现', position: 'insideEndTop', color: '#ff8391', fontSize: 14 } },
      { xAxis: selectedHour.value, lineStyle: { color: '#c3dcea', type: 'dashed', width: 1 } }
    ] } },
    { type: 'line', name: '区域电子活动', xAxisIndex: 1, yAxisIndex: 1, data: activityHours.map((hour) => hour.values.电子), showSymbol: false, lineStyle: { color: '#6d9fb8', width: 2 }, itemStyle: { color: '#6d9fb8' }, areaStyle: { color: 'rgba(57,154,216,.08)' } }
  ]
}))
const chart = useEChart(chartElement, option)
watch(chart, (instance) => {
  if (!instance) return
  instance.getZr().on('click', (event) => {
    const point = [event.offsetX, event.offsetY]
    const gridIndex = instance.containPixel({ gridIndex: 0 }, point) ? 0 : instance.containPixel({ gridIndex: 1 }, point) ? 1 : -1
    if (gridIndex < 0) return
    const index = instance.convertFromPixel({ xAxisIndex: gridIndex }, event.offsetX)
    if (typeof index === 'number' && Number.isFinite(index)) inspectAlertHour(Math.round(index), props.alert.id)
  })
}, { flush: 'post' })
</script>

<style scoped>
.alert-trend-chart { height: 215px; width: 100%; cursor: crosshair; }
.alert-trend-chart:focus-visible { outline: 2px solid #7ac9ed; outline-offset: 2px; }
</style>
