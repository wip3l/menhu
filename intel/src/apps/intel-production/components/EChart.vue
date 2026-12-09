<template>
  <div ref="chartRef" class="echart-box" :style="boxStyle"></div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import * as echarts from 'echarts'
import { ensureEChartsMinFontTheme } from '../../../../../src/shared/echarts-min-font.js'

const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)

const props = defineProps({
  option: { type: Object, default: null },
  height: { type: [Number, String], default: 300 },
})

const emit = defineEmits(['ready'])

const chartRef = ref()
let chart = null
let resizeObserver = null
let readyEmitted = false

const boxStyle = computed(() => ({
  height: typeof props.height === 'number' ? `${props.height}px` : props.height,
  width: '100%',
}))

const render = () => {
  if (!chart || !props.option) return
  chart.setOption(props.option, true)
}

onMounted(() => {
  chart = echarts.init(chartRef.value, ECHARTS_THEME)
  render()
  if (!readyEmitted) {
    readyEmitted = true
    emit('ready', chart)
  }
  resizeObserver = new ResizeObserver(() => chart && chart.resize())
  resizeObserver.observe(chartRef.value)
})
watch(() => props.option, render, { deep: true })
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<style scoped>
.echart-box {
  min-width: 0;
}
</style>
