<template>
  <span ref="chartElement" class="alert-sparkline" role="img" :aria-label="`${alert.kind}活动72小时走势`"></span>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import type { SituationAlert } from '../mock/alertData'
import { activityHours } from '../stores/activityAnalysisStore'
import { useEChart } from '../composables/useEChart'

const props = defineProps<{ alert: SituationAlert }>()
const chartElement = ref<HTMLElement | null>(null)
const option = computed<EChartsCoreOption>(() => ({
  animation: false,
  grid: { left: 1, right: 1, top: 2, bottom: 2 },
  xAxis: { type: 'category', boundaryGap: false, show: false, data: activityHours.map((hour) => hour.index) },
  yAxis: { type: 'value', show: false, min: 0 },
  series: [{ type: 'line', data: activityHours.map((hour) => hour.values[props.alert.kind]),
    showSymbol: false, silent: true, lineStyle: { color: '#ee596c', width: 1.8 },
    itemStyle: { color: '#ee596c' }, areaStyle: { color: 'rgba(238,89,108,.11)' }
  }]
}))
useEChart(chartElement, option)
</script>

<style scoped>
.alert-sparkline { display: block; width: 66px; height: 32px; }
</style>
