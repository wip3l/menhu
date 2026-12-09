<template>
  <figure class="report-chart">
    <figcaption>{{ chart.title }}</figcaption>
    <div v-if="chart.empty" class="report-chart-empty">当前条件下暂无有效统计数据</div>
    <div v-else ref="element" class="report-chart-canvas" />
    <p>{{ chart.caption }}</p>
  </figure>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useEChart } from '../composables/useEChart'
import type { ReportChart } from '../composables/analysisReportCharts'
const props = defineProps<{ chart: ReportChart }>()
const element = ref<HTMLElement | null>(null)
useEChart(element, computed(() => props.chart.option))
</script>

<style scoped>
.report-chart { margin: 0; min-width: 0; height: 282px; background: #fff; border: 1px solid #dce5ef; padding: 12px 12px 8px; border-radius: 3px; overflow: hidden; }
figcaption { font-size: 14px; font-weight: 700; color: #203d5c; }
.report-chart-canvas, .report-chart-empty { height: 216px; width: 100%; }
.report-chart-empty { display: grid; place-items: center; font-size: 14px; color: #728297; }
p { margin: 0; font-size: 14px; line-height: 1.5; color: #617389; }
</style>
