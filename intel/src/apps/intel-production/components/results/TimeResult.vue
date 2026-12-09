<template>
  <div class="ip-result-stage">
    <!-- 核心指标 -->
    <div class="ip-kpi-grid">
      <div v-for="kpi in kpis" :key="kpi.label" class="ip-kpi-card">
        <span>{{ kpi.label }}</span>
        <strong :style="{ color: kpi.color }">{{ kpi.value }}</strong>
        <small>{{ kpi.note }}</small>
      </div>
    </div>

    <!-- 第一行：活动频次分布（支持按时/按天/按周/按月） + 星期×小时热力矩阵 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="活动频次分布" :note="distNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="活动频次时间粒度">
            <button
              v-for="opt in DIST_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': distGranularity === opt.value }"
              @click="distGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="distOption" :height="270" />
      </ChartPanel>

      <ChartPanel title="星期 × 小时活动热力矩阵" note="横向为 00–23 时，纵向为周一至周日" is-chart :accent="ACCENT">
        <EChart :option="heatOption" :height="270" />
      </ChartPanel>
    </div>

    <!-- 第二行：活动量与环比变化趋势（支持按天/按周/按月） + 识别周期规律清单 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="活动量与环比变化趋势" :note="trendNote" is-chart accent="#7e5cf3">
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="活动趋势时间粒度">
            <button
              v-for="opt in TREND_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': trendGranularity === opt.value }"
              @click="trendGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="trendOption" :height="265" />
      </ChartPanel>

      <ChartPanel title="识别周期规律清单" note="满足重复性条件的周期可沉淀为规律基线" :accent="ACCENT">
        <el-table :data="data.cycles" height="265" size="small">
          <el-table-column prop="name" label="周期类型" width="106" />
          <el-table-column prop="period" label="周期长度" width="106" class-name="mono" />
          <el-table-column prop="repeats" label="重复次数" width="102" align="center" class-name="mono" />
          <el-table-column prop="evidence" label="规律支撑依据" min-width="160" show-overflow-tooltip />
          <el-table-column label="置信度" width="104" align="center">
            <template #default="{ row }">
              <el-tag :type="row.confidence === '稳定' ? 'success' : 'warning'" size="small" effect="plain">
                {{ row.confidence }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </ChartPanel>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import { timePatternsData } from '../../data/analyses.js'
import { computeObjectFilterScale } from '../../data/taskFilterSchema.js'
import { HOURS, mulberry32 } from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../../utils/chart.js'

const ACCENT = '#64b8ff'
const DIST_GRANULARITIES = [
  { value: 'hour', label: '按时' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]
const TREND_GRANULARITIES = [
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const distGranularity = ref('hour')
const trendGranularity = ref('month')
watch(() => props.task?.id, () => {
  distGranularity.value = 'hour'
  trendGranularity.value = 'month'
})

const data = timePatternsData()

const filterScale = computed(() => {
  let s = computeObjectFilterScale(props.task)
  if (getTaskAreas(props.task).length) s *= 0.76
  return Math.max(0.32, Math.min(1, s))
})

const kpis = computed(() => {
  const s = filterScale.value
  const activeCount = Math.max(4, Math.round(data.overview.activeTargets * s))
  const totalCount = Math.max(activeCount, Math.round(data.overview.targetTotal * s))
  const actCount = Math.max(68, Math.round(1486 * s))
  const hours = Math.max(120, Math.round(2418 * s))
  return [
    { label: '活跃目标 / 总数', value: `${activeCount} / ${totalCount}`, note: '分析时段内有有效活动的目标', color: '#64b8ff' },
    { label: '累计活动次数', value: actCount.toLocaleString('zh-CN'), note: '覆盖 96.4% 有效观测日', color: '#17c7bb' },
    { label: '累计活动时长', value: `${hours.toLocaleString('zh-CN')} 小时`, note: `平均 ${data.overview.avgHours}`, color: '#e6b01d' },
    { label: '核心高峰时段', value: data.overview.peakHours, note: data.overview.repeat, color: '#aa87f5' },
  ]
})

const seriesBundle = computed(() => {
  const s = filterScale.value
  const rand = mulberry32(20260915)
  const dayLabels = data.daily.labels.map((v) => v.slice(5))
  const dayValues = data.daily.values.map((v, i) => {
    const wave = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.68 : 1.08
    return Math.max(2, Math.round((v * 1.4 + rand() * 5) * wave * s))
  })
  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekValues = weekLabels.map((_, i) => {
    const wave = 1 + Math.sin(i * 0.52) * 0.2
    return Math.max(18, Math.round((78 + rand() * 36) * wave * s))
  })
  const monthLabels = data.monthly.labels
  const monthValues = data.monthly.values.map((v) => Math.max(14, Math.round(v * s)))

  return {
    day: { labels: dayLabels, values: dayValues },
    week: { labels: weekLabels, values: weekValues },
    month: { labels: monthLabels, values: monthValues },
  }
})

const distNote = computed(() => {
  if (distGranularity.value === 'day') return '按自然日统计近 30 日活动频次'
  if (distGranularity.value === 'week') return '按自然周统计每周活动频次'
  if (distGranularity.value === 'month') return '按月统计各月活动频次'
  return '分析时段内 00–23 时活动频次汇总'
})

const trendNote = computed(() => {
  if (trendGranularity.value === 'day') return '按日统计活动量与日环比变化'
  if (trendGranularity.value === 'week') return '按自然周统计活动量与周环比变化'
  return '按月统计活动量与月环比变化'
})

const distOption = computed(() => {
  const g = distGranularity.value
  const s = filterScale.value
  let xLabels = HOURS
  let vals = data.hourMain.map((v) => Math.max(1, Math.round(v * s)))
  let axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }

  if (g === 'day') {
    xLabels = seriesBundle.value.day.labels
    vals = seriesBundle.value.day.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
  } else if (g === 'week') {
    xLabels = seriesBundle.value.week.labels
    vals = seriesBundle.value.week.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  } else if (g === 'month') {
    xLabels = seriesBundle.value.month.labels
    vals = seriesBundle.value.month.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  }

  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 46 },
    xAxis: catAxis(xLabels, axisOpt),
    yAxis: valAxis('活动次数'),
    series: [barSeries('活动次数', vals, ACCENT)],
  }
})

const heatOption = computed(() => {
  const s = filterScale.value
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => `${data.heat.days[p.value[1]]} ${String(p.value[0]).padStart(2, '0')}:00<br/>活动频次：<b>${p.value[2]} 次</b>`,
    },
    grid: { left: 46, right: 14, top: 14, bottom: 60 },
    xAxis: catAxis(HOURS, { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }),
    yAxis: catAxis(data.heat.days),
    visualMap: heatVisualMap(Math.round(120 * s), { orient: 'horizontal', left: 'center', bottom: 4, itemHeight: 110 }),
    series: [
      {
        type: 'heatmap',
        data: data.heat.data.map(([x, y, v]) => [x, y, Math.max(1, Math.round(v * s))]),
        itemStyle: { borderColor: '#0b1726', borderWidth: 1 },
      },
    ],
  }
})

const trendOption = computed(() => {
  const g = trendGranularity.value
  const src = seriesBundle.value[g] || seriesBundle.value.month
  const vals = src.values
  const axisOpt = g === 'day'
    ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
    : { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  const label = g === 'day' ? '日活动量' : g === 'week' ? '周活动量' : '月活动量'
  return {
    tooltip: { ...TOOLTIP },
    legend: legend({ left: 'center', right: 'auto', top: 2 }),
    grid: { ...GRID, top: 44, left: 48, right: 50 },
    xAxis: catAxis(src.labels, axisOpt),
    yAxis: [valAxis(label), valAxis('环比 %', { splitLine: { show: false } })],
    series: [
      lineSeries(label, vals, '#7e5cf3', { areaStyle: { color: 'rgba(126,92,243,0.14)' } }),
      lineSeries(
        '环比变化(%)',
        vals.map((v, i, a) => (i === 0 ? null : +(((v - a[i - 1]) / a[i - 1]) * 100).toFixed(1))),
        '#ef7777',
        { yAxisIndex: 1, connectNulls: false }
      ),
    ],
  }
})
</script>
