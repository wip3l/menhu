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
      <ChartPanel title="分时出动频次分布" :note="distNote" is-chart :accent="ACCENT">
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

    <!-- 第二行：目标出动强度与阶段变化趋势（按天/按周/按月） + 分时段出动特征与留空时长统计 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="目标出动强度与阶段变化趋势" :note="trendNote" is-chart accent="#7e5cf3">
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="出动强度时间粒度">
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

      <ChartPanel
        :title="statPanelMode === 'window' ? '分时段活动频次统计' : '单次留空时长分布'"
        :note="statPanelMode === 'window' ? '按全天 6 个战备时段统计频次、占比、覆盖观测日与平均留空时长' : '按单次连续活动时长分段统计出动架次分布'"
        :is-chart="statPanelMode === 'duration'"
        :accent="ACCENT"
      >
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="时段与时长统计切换">
            <button
              type="button"
              :class="{ 'is-active': statPanelMode === 'window' }"
              @click="statPanelMode = 'window'"
            >
              分时段统计
            </button>
            <button
              type="button"
              :class="{ 'is-active': statPanelMode === 'duration' }"
              @click="statPanelMode = 'duration'"
            >
              留空时长
            </button>
          </div>
        </template>
        <el-table v-if="statPanelMode === 'window'" :data="timeWindowRows" height="265" size="small">
          <el-table-column prop="window" label="时段区间" min-width="148" class-name="mono" />
          <el-table-column prop="count" label="出动频次" width="96" align="center" class-name="mono" />
          <el-table-column prop="share" label="全天占比" width="96" align="center" class-name="mono" />
          <el-table-column prop="activeDays" label="覆盖日数" width="96" align="center" class-name="mono" />
          <el-table-column prop="avgStay" label="平均留空" width="102" align="center" class-name="mono" />
          <el-table-column prop="dayPeak" label="单日峰值" width="96" align="center" class-name="mono" />
        </el-table>
        <EChart v-else :option="durationOption" :height="265" />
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

// 全天 6 个固定统计时段窗口（确定性分组统计，无主观文本推断）
const TACTICAL_WINDOWS = [
  { label: '00:00–06:00 凌晨', hours: [0, 1, 2, 3, 4, 5], avgStay: '1.1 小时', dayRatio: 0.24 },
  { label: '06:00–09:00 早间', hours: [6, 7, 8], avgStay: '1.4 小时', dayRatio: 0.62 },
  { label: '09:00–12:00 上午', hours: [9, 10, 11], avgStay: '1.9 小时', dayRatio: 0.89 },
  { label: '12:00–14:00 午间', hours: [12, 13], avgStay: '1.5 小时', dayRatio: 0.56 },
  { label: '14:00–18:00 下午', hours: [14, 15, 16, 17], avgStay: '1.8 小时', dayRatio: 0.84 },
  { label: '18:00–24:00 夜间', hours: [18, 19, 20, 21, 22, 23], avgStay: '1.3 小时', dayRatio: 0.45 },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const distGranularity = ref('hour')
const trendGranularity = ref('month')
const statPanelMode = ref('window')
watch(() => props.task?.id, () => {
  distGranularity.value = 'hour'
  trendGranularity.value = 'month'
  statPanelMode.value = 'window'
})

const data = timePatternsData()

const filterScale = computed(() => {
  let s = computeObjectFilterScale(props.task)
  if (getTaskAreas(props.task).length) s *= 0.76
  return Math.max(0.32, Math.min(1, s))
})

const scaledHourVals = computed(() =>
  data.hourMain.map((v) => Math.max(1, Math.round(v * filterScale.value)))
)

const peakShareText = computed(() => {
  const vals = scaledHourVals.value
  const total = vals.reduce((acc, v) => acc + v, 0) || 1
  const peakSum = [9, 10, 14, 15].reduce((acc, h) => acc + (vals[h] || 0), 0)
  return `主高峰时段合计占全天 ${((peakSum / total) * 100).toFixed(1)}%`
})

const kpis = computed(() => {
  const s = filterScale.value
  const activeCount = Math.max(4, Math.round(data.overview.activeTargets * s))
  const totalCount = Math.max(activeCount, Math.round(data.overview.targetTotal * s))
  const actCount = Math.max(68, Math.round(1486 * s))
  const hours = Math.max(120, Math.round(2418 * s))
  return [
    { label: '活跃目标 / 总数', value: `${activeCount} / ${totalCount}`, note: '分析时段内有有效侦察记录的目标', color: '#64b8ff' },
    { label: '累计出动频次', value: actCount.toLocaleString('zh-CN'), note: '覆盖 96.4% 有效观测日', color: '#17c7bb' },
    { label: '累计留空时长', value: `${hours.toLocaleString('zh-CN')} 小时`, note: `单次平均 ${data.overview.avgHours}`, color: '#e6b01d' },
    { label: '高峰活动时段', value: data.overview.peakHours, note: peakShareText.value, color: '#aa87f5' },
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

// 分时段确定性统计表（直接由小时频次分布聚合）
const timeWindowRows = computed(() => {
  const hourVals = scaledHourVals.value
  const totalHourSum = hourVals.reduce((acc, v) => acc + v, 0) || 1
  const totalActs = Math.max(68, Math.round(1486 * filterScale.value))
  const observedDays = 176
  return TACTICAL_WINDOWS.map((w) => {
    const rawSum = w.hours.reduce((acc, h) => acc + (hourVals[h] || 0), 0)
    const ratio = rawSum / totalHourSum
    const count = Math.max(1, Math.round(totalActs * ratio))
    const activeDays = Math.min(observedDays, Math.max(8, Math.round(observedDays * w.dayRatio * Math.min(1, filterScale.value + 0.18))))
    const dayPeak = Math.max(1, Math.round((count / Math.max(1, activeDays)) * 2.8))
    return {
      window: w.label,
      count: `${count} 次`,
      share: `${(ratio * 100).toFixed(1)}%`,
      activeDays: `${activeDays} 天`,
      avgStay: w.avgStay,
      dayPeak: `${dayPeak} 次/日`,
    }
  })
})

const durationOption = computed(() => {
  const s = filterScale.value
  const vals = data.duration.values.map((v) => Math.max(2, Math.round(v * s)))
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 48, bottom: 34 },
    xAxis: catAxis(data.duration.labels, { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }),
    yAxis: valAxis('出动频次'),
    series: [barSeries('出动频次', vals, '#17c7bb', { barMaxWidth: 32 })],
  }
})

const distNote = computed(() => {
  if (distGranularity.value === 'day') return '按自然日统计近 30 日出动频次'
  if (distGranularity.value === 'week') return '按自然周统计每周出动频次'
  if (distGranularity.value === 'month') return '按月统计各月出动频次'
  return '分析时段内 00–23 时出动频次汇总'
})

const trendNote = computed(() => {
  if (trendGranularity.value === 'day') return '按日统计目标出动频次及较前日增减幅'
  if (trendGranularity.value === 'week') return '按自然周统计目标出动频次及较上周增减幅'
  return '按月统计目标出动频次及较上月增减幅'
})

const distOption = computed(() => {
  const g = distGranularity.value
  let xLabels = HOURS
  let vals = scaledHourVals.value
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
    yAxis: valAxis('出动频次'),
    series: [barSeries('出动频次', vals, ACCENT)],
  }
})

const heatOption = computed(() => {
  const s = filterScale.value
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => `${data.heat.days[p.value[1]]} ${String(p.value[0]).padStart(2, '0')}:00<br/>出动频次：<b>${p.value[2]} 次</b>`,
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
  const label = g === 'day' ? '日出动频次' : g === 'week' ? '周出动频次' : '月出动频次'
  return {
    tooltip: { ...TOOLTIP },
    legend: legend({ left: 'center', right: 'auto', top: 2 }),
    grid: { ...GRID, top: 44, left: 48, right: 54 },
    xAxis: catAxis(src.labels, axisOpt),
    yAxis: [valAxis(label), valAxis('增减幅 %', { splitLine: { show: false } })],
    series: [
      lineSeries(label, vals, '#7e5cf3', { areaStyle: { color: 'rgba(126,92,243,0.14)' } }),
      lineSeries(
        '较上期变化率(%)',
        vals.map((v, i, a) => (i === 0 ? null : +(((v - a[i - 1]) / a[i - 1]) * 100).toFixed(1))),
        '#ef7777',
        { yAxisIndex: 1, connectNulls: false }
      ),
    ],
  }
})
</script>
