import { onBeforeUnmount, onMounted, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import * as echarts from 'echarts/core'
import { BarChart, CustomChart, GraphChart, HeatmapChart, LineChart, PieChart, ScatterChart } from 'echarts/charts'
import { GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsCoreOption, EChartsType } from 'echarts/core'
import { ensureEChartsMinFontTheme } from '../../../src/shared/echarts-min-font.js'

echarts.use([BarChart, CustomChart, GraphChart, HeatmapChart, LineChart, PieChart, ScatterChart, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent, VisualMapComponent, CanvasRenderer])
const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)

export function useEChart(element: Ref<HTMLElement | null>, option: ComputedRef<EChartsCoreOption>) {
  const chart = shallowRef<EChartsType | null>(null)
  let observer: ResizeObserver | null = null

  onMounted(() => {
    if (!element.value) return
    const syncSize = () => {
      if (!element.value || !element.value.clientWidth || !element.value.clientHeight) return
      if (chart.value) chart.value.resize()
      else {
        const instance = echarts.init(element.value, ECHARTS_THEME, { renderer: 'canvas' })
        chart.value = instance
        instance.setOption(option.value)
      }
    }
    syncSize()
    observer = new ResizeObserver(syncSize)
    observer.observe(element.value)
  })

  watch(option, (value) => chart.value?.setOption(value, { notMerge: true }), { flush: 'post' })

  onBeforeUnmount(() => {
    observer?.disconnect()
    chart.value?.dispose()
    chart.value = null
  })

  return chart
}
