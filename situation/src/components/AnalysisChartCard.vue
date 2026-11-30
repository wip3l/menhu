<template>
  <article class="analysis-chart-card">
    <header><div><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg><strong>{{ title }}</strong></div><div class="analysis-card-controls"><slot name="controls" /></div></header>
    <div v-if="$slots.metrics" class="analysis-card-metrics"><slot name="metrics" /></div>
    <div class="analysis-card-content">
      <slot v-if="$slots.default" />
      <template v-else>
        <div ref="chartElement" v-show="option" class="analysis-echart" :aria-label="title" role="img"></div>
        <div v-if="!option" class="analysis-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg><strong>{{ emptyTitle }}</strong><p>{{ emptyText }}</p><slot name="empty-actions" /></div>
      </template>
    </div>
    <footer :title="note"><span>{{ note }}</span></footer>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { useEChart } from '../composables/useEChart'
import type { AnalysisSelection } from '../composables/comprehensiveCharts'
const props = withDefaults(defineProps<{ title: string; icon: string; option?: EChartsCoreOption | null; note?: string; emptyTitle?: string; emptyText?: string }>(), { option: null, note: '', emptyTitle: '暂无记录', emptyText: '请调整分析条件。' })
const emit = defineEmits<{ select: [selection: AnalysisSelection] }>()
const chartElement = ref<HTMLElement | null>(null)
const chart = useEChart(chartElement, computed(() => props.option ?? { series: [] }))
watch(chart, (instance) => {
  if (!instance) return
  instance.on('click', (event) => {
    const data = event.data as (AnalysisSelection & { selectionLabel?: string }) | undefined
    if (data && (data.hour !== undefined || data.targetId || data.sessionIds || data.trajectoryId || data.routeId)) emit('select', { hour: data.hour, targetId: data.targetId, sessionIds: data.sessionIds, label: data.selectionLabel ?? (typeof data.label === 'string' ? data.label : undefined), trajectoryId: data.trajectoryId, routeId: data.routeId, pointHour: data.pointHour })
  })
})
</script>

<style scoped>
.analysis-chart-card { min-width: 0; min-height: 205px; display: flex; flex-direction: column; position: relative; background: rgba(7,16,24,.78); border: 1px solid rgba(74,137,181,.35); }
.analysis-chart-card::before, .analysis-chart-card::after { content: ''; position: absolute; width: 6px; height: 6px; pointer-events: none; border-color: #5baee7; border-style: solid; }
.analysis-chart-card::before { top: -1px; left: -1px; border-width: 1px 0 0 1px; }.analysis-chart-card::after { bottom: -1px; right: -1px; border-width: 0 1px 1px 0; }
.analysis-chart-card > header { display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 34px; flex: none; padding: 0 10px; background: rgba(16,31,44,.65); border-bottom: 1px solid rgba(74,137,181,.18); }
.analysis-chart-card > header > div:first-child { display: flex; align-items: center; gap: 6px; white-space: nowrap; }.analysis-chart-card strong { font-size: 13px; font-weight: 600; }.analysis-chart-card header svg { width: 16px; height: 16px; fill: #79c5f5; }
.analysis-card-controls { display: flex; min-width: 0; }.analysis-card-controls :deep(select) { max-width: 138px; height: 24px; border: 1px solid #35556d; color: #b7d8ec; background: #102332; font-size: 12px; outline: none; }
.analysis-card-content { flex: 1; min-height: 140px; position: relative; }.analysis-echart { width: 100%; height: 100%; min-height: 140px; }
.analysis-empty { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px; padding: 14px 22px; text-align: center; }.analysis-empty > svg { width: 30px; height: 30px; fill: #416886; }.analysis-empty > strong { color: #a9c4d7; }.analysis-empty p { margin: 0; font-size: 12px; color: #7897ad; line-height: 1.6; }
.analysis-chart-card footer { height: 24px; flex: none; padding: 0 10px; display: flex; align-items: center; color: #7d9cb2; border-top: 1px solid rgba(74,137,181,.15); font-size: 12px; }.analysis-chart-card footer span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.analysis-card-metrics { flex: none; }
</style>
