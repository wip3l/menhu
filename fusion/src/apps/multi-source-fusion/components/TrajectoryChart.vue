<template>
  <div
    ref="container"
    class="trajectory-chart"
    role="img"
    :aria-label="$t('multiSourceFusion.chartAria')"
  />
</template>
<script setup>
import { ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts'
import { ensureEChartsMinFontTheme } from '../../../../../src/shared/echarts-min-font.js'

const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)
import { appStore } from '@/store/index.js'
import { PALETTE, TOOLTIP, LEGEND, AXIS_LABEL, AXIS_LINE, SPLIT_LINE } from '../utils/chart.js'

const props = defineProps({ records: { type: Array, default: () => [] } })
const { t, locale } = useI18n()
const container = ref()
let chart
let observer
const render = async () => {
  await nextTick()
  if (!container.value) return
  chart ||= echarts.init(container.value, ECHARTS_THEME)
  chart.setOption({
    color: PALETTE,
    tooltip: TOOLTIP,
    legend: {
      ...LEGEND,
      data: [t('multiSourceFusion.speed'), t('multiSourceFusion.altitude')],
      top: 0,
    },
    grid: { left: 64, right: 70, top: 40, bottom: 34 },
    xAxis: {
      type: 'category',
      data: props.records.map((record) => record.businessTime?.slice(11)),
      axisLabel: AXIS_LABEL,
      axisLine: AXIS_LINE,
      axisTick: { show: false },
    },
    yAxis: [
      {
        type: 'value',
        name: 'km/h',
        axisLabel: AXIS_LABEL,
        nameTextStyle: { color: '#5a6b80', fontSize: 14 },
        splitLine: SPLIT_LINE,
      },
      {
        type: 'value',
        name: 'm',
        axisLabel: AXIS_LABEL,
        nameTextStyle: { color: '#5a6b80', fontSize: 14 },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: t('multiSourceFusion.speed'),
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { width: 2 },
        data: props.records.map((record) => record.speed),
      },
      {
        name: t('multiSourceFusion.altitude'),
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { width: 2 },
        yAxisIndex: 1,
        data: props.records.map((record) => record.altitude),
      },
    ],
  })
  chart.resize()
}
watch(() => [props.records, appStore.theme, locale.value], render)
onMounted(() => {
  render()
  observer = new ResizeObserver(() => chart?.resize())
  observer.observe(container.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>

<style scoped>
/* 组件自带高度:融合子系统通过外层容器给高度,但跟踪页直接复用本组件,
   若无显式高度,echarts 会因容器为 0 而渲染空白。 */
.trajectory-chart {
  width: 100%;
  height: 240px;
}
</style>
