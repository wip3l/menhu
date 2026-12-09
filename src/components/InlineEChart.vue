<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ensureEChartsMinFontTheme } from '../shared/echarts-min-font.js'

const ECHARTS_THEME = ensureEChartsMinFontTheme(echarts)

const props = defineProps({
  option: { type: Object, required: true },
  height: { type: [Number, String], default: 220 },
})
const emit = defineEmits(['chartClick'])

const elRef = ref(null)
let chart = null
let ro = null

function render() {
  if (!elRef.value || !props.option) return
  if (!chart) {
    chart = echarts.init(elRef.value, ECHARTS_THEME)
    chart.on('click', params => emit('chartClick', params))
  }
  chart.setOption(props.option, true)
}

onMounted(() => {
  render()
  if (typeof ResizeObserver !== 'undefined' && elRef.value) {
    ro = new ResizeObserver(() => chart?.resize())
    ro.observe(elRef.value)
  }
})

watch(() => props.option, render, { deep: true })

onBeforeUnmount(() => {
  ro?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div
    ref="elRef"
    :style="{ width: '100%', height: typeof height === 'number' ? `${height}px` : height }"
  />
</template>
