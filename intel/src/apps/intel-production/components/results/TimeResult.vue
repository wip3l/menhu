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

    <el-tabs v-model="tab" class="ip-result-tabs">
      <!-- 1. 活动时段频次与热力 -->
      <el-tab-pane label="活动时段与热力分布" name="dist">
        <div class="ip-charts cols-2">
          <ChartPanel title="24 小时活动频次分布" :note="compareLabel" is-chart :accent="ACCENT">
            <EChart :option="hourOption" :height="255" />
          </ChartPanel>
          <ChartPanel title="星期 × 小时活动热力矩阵" note="横向为 00–23 时，纵向为周一至周日" is-chart :accent="ACCENT">
            <EChart :option="heatOption" :height="255" />
          </ChartPanel>
          <ChartPanel title="近 30 日活动频次走势" is-chart accent="#17c7bb">
            <EChart :option="dailyOption" :height="230" />
          </ChartPanel>
          <ChartPanel title="月度活动量变化" is-chart accent="#17c7bb">
            <EChart :option="monthlyOption" :height="230" />
          </ChartPanel>
        </div>
      </el-tab-pane>

      <!-- 2. 周期规律与研判结论 -->
      <el-tab-pane label="周期特征与规律研判" name="cycle">
        <div class="ip-charts cols-2" style="margin-bottom: 10px">
          <ChartPanel title="月度活动量与环比变化趋势" is-chart accent="#7e5cf3">
            <EChart :option="trendOption" :height="270" />
          </ChartPanel>
          <ChartPanel title="识别周期规律清单" note="满足重复性条件的周期可沉淀为规律基线" :accent="ACCENT">
            <el-table :data="data.cycles" height="270" size="small">
              <el-table-column prop="name" label="周期类型" width="90" />
              <el-table-column prop="period" label="周期长度" width="96" class-name="mono" />
              <el-table-column prop="repeats" label="重复次数" width="84" align="center" class-name="mono" />
              <el-table-column prop="evidence" label="规律支撑依据" min-width="190" show-overflow-tooltip />
              <el-table-column label="置信度" width="82" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.confidence === '稳定' ? 'success' : 'warning'" size="small" effect="plain">
                    {{ row.confidence }}
                  </el-tag>
                </template>
              </el-table-column>
            </el-table>
          </ChartPanel>
        </div>
        <ChartPanel title="时间规律研判结论" :accent="ACCENT">
          <p class="ip-conclusion">{{ data.overview.conclusion }}</p>
        </ChartPanel>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import { timePatternsData } from '../../data/analyses.js'
import { HOURS } from '../../data/world.js'
import { COMPARE_MODES } from '../../store/tasks.js'
import { TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../../utils/chart.js'

const ACCENT = '#64b8ff'
const props = defineProps({
  task: { type: Object, required: true },
})

const tab = ref('dist')
watch(() => props.task?.id, () => { tab.value = 'dist' })

const data = timePatternsData()

const filterScale = computed(() => {
  const p = props.task?.params || {}
  let s = 1
  if (p.targetTypes?.length && p.targetTypes.length < 5) s *= 0.4 + p.targetTypes.length * 0.14
  if (p.targetModels?.length) s *= 0.68
  if (p.areaIds?.length) s *= 0.76
  return Math.max(0.32, Math.min(1, s))
})

const compareLabel = computed(() => {
  const found = COMPARE_MODES.find((c) => c.value === props.task?.params?.compareMode)
  return found && found.value !== 'none' ? `对比维度：${found.label}` : '单时段分布'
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

const hourOption = computed(() => {
  const s = filterScale.value
  const showCompare = props.task?.params?.compareMode && props.task.params.compareMode !== 'none'
  const series = [barSeries('当前时段', data.hourMain.map((v) => Math.max(1, Math.round(v * s))), ACCENT)]
  if (showCompare) {
    series.push(barSeries('对比时段', data.hourCompare.map((v) => Math.max(1, Math.round(v * s))), '#e6b01d'))
  }
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 46 },
    xAxis: catAxis(HOURS, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 1 } }),
    yAxis: valAxis('活动次数'),
    series,
  }
})

const heatOption = computed(() => {
  const s = filterScale.value
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => `${data.heat.days[p.value[1]]} ${String(p.value[0]).padStart(2, '0')}:00<br/>活动频次：<b>${p.value[2]} 次</b>`,
    },
    grid: { left: 46, right: 14, top: 14, bottom: 52 },
    xAxis: catAxis(HOURS, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 1 } }),
    yAxis: catAxis(data.heat.days),
    visualMap: heatVisualMap(Math.round(120 * s)),
    series: [
      {
        type: 'heatmap',
        data: data.heat.data.map(([x, y, v]) => [x, y, Math.max(1, Math.round(v * s))]),
        itemStyle: { borderColor: '#0b1726', borderWidth: 1 },
      },
    ],
  }
})

const dailyOption = computed(() => {
  const s = filterScale.value
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID },
    xAxis: catAxis(data.daily.labels, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 4, formatter: (v) => v.slice(5) } }),
    yAxis: valAxis('活动次数'),
    series: [lineSeries('日活动次数', data.daily.values.map((v) => Math.max(1, Math.round(v * s))), '#17c7bb', { areaStyle: { color: 'rgba(23,199,187,0.14)' } })],
  }
})

const monthlyOption = computed(() => {
  const s = filterScale.value
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID },
    xAxis: catAxis(data.monthly.labels),
    yAxis: valAxis('活动次数'),
    series: [barSeries('月活动量', data.monthly.values.map((v) => Math.max(10, Math.round(v * s))), '#17c7bb')],
  }
})

const trendOption = computed(() => {
  const s = filterScale.value
  const vals = data.monthly.values.map((v) => Math.max(10, Math.round(v * s)))
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID },
    xAxis: catAxis(data.monthly.labels),
    yAxis: [valAxis('月活动量'), valAxis('环比 %', { splitLine: { show: false } })],
    series: [
      lineSeries('月活动量', vals, '#7e5cf3', { areaStyle: { color: 'rgba(126,92,243,0.14)' } }),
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
