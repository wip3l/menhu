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

    <!-- ==================== 雷达辐射源开关机热力与特征参数规律 ==================== -->
    <template v-if="showRadar">
      <div v-if="showComm" class="ip-section-divider">
        <span class="ip-section-title" style="--ip-accent: #ef7777">雷达辐射源开关机区域热力与特征规律</span>
      </div>

      <!-- 第一行：雷达开关机区域热力图（GIS） + 典型空域开关机明细 -->
      <div class="ip-charts cols-2 ip-result-row em-row--gis">
        <ChartPanel
          title="雷达开关机区域热力分布（GIS）"
          :note="`辐射段 ${radarHeatResult.sessionCount} 次 · 开机 ${radarHeatResult.onCount} / 关机 ${radarHeatResult.offCount}`"
          :accent="ACCENT"
        >
          <template #extra>
            <div class="em-gis-controls">
              <div class="ip-gran-switch" role="group" aria-label="开关机热力切换">
                <button
                  type="button"
                  :class="{ 'is-active': radarEventMode === 'both' }"
                  @click="radarEventMode = 'both'"
                >
                  全部
                </button>
                <button
                  type="button"
                  :class="{ 'is-active': radarEventMode === 'on' }"
                  @click="radarEventMode = 'on'"
                >
                  仅开机
                </button>
                <button
                  type="button"
                  :class="{ 'is-active': radarEventMode === 'off' }"
                  @click="radarEventMode = 'off'"
                >
                  仅关机
                </button>
              </div>
              <button
                type="button"
                class="em-flow-btn"
                :class="{ 'is-active': showRadarFlow }"
                @click="showRadarFlow = !showRadarFlow"
              >
                开关机流向
              </button>
            </div>
          </template>
          <div class="ip-gis-wrap em-gis-box">
            <AMapGis
              :areas="taskAreas"
              :heatmap-layers="radarHeatLayers"
              :heatmap-visible="true"
              :links="showRadarFlow ? radarHeatResult.flowLinks : []"
              :show-legend="false"
              :show-area-labels="true"
              height="100%"
            />
            <span class="ip-gis-tag">暖色（红橙）：开机落区 · 冷色（青蓝）：关机落区</span>
          </div>
        </ChartPanel>

        <ChartPanel
          title="典型空域雷达开关机统计明细"
          note="依据辐射源连续辐射段首点（开机）与末点（关机）统计各空域落区频次"
          :accent="ACCENT"
        >
          <el-table :data="radarSwitchRows" height="320" size="small">
            <el-table-column prop="area" label="监测空域" min-width="126" show-overflow-tooltip />
            <el-table-column prop="radar" label="主关联雷达" min-width="126" show-overflow-tooltip />
            <el-table-column prop="onCount" label="开机次数" width="96" align="center" class-name="mono">
              <template #default="{ row }">
                <span style="color: #ff7e42; font-weight: 600">{{ row.onCount }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="offCount" label="关机次数" width="96" align="center" class-name="mono">
              <template #default="{ row }">
                <span style="color: #36d6e6; font-weight: 600">{{ row.offCount }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="avgOnAlt" label="平均开机高度" width="124" align="center" class-name="mono" />
          </el-table>
        </ChartPanel>
      </div>

      <!-- 第二行：监测空域雷达开关机频次对比 + 雷达活动频次分布 -->
      <div class="ip-charts cols-2 ip-result-row">
        <ChartPanel
          title="监测空域雷达开关机频次对比"
          note="对比各空域开机首点与关机末点落区次数"
          is-chart
          :accent="ACCENT"
        >
          <EChart :option="radarSwitchBarOption" :height="255" />
        </ChartPanel>
        <ChartPanel title="雷达活动频次分布" :note="radarFreqNote" is-chart :accent="ACCENT">
          <template #extra>
            <div class="ip-gran-switch" role="group" aria-label="雷达活动时间粒度">
              <button
                v-for="opt in RADAR_GRANULARITIES"
                :key="opt.value"
                type="button"
                :class="{ 'is-active': radarGranularity === opt.value }"
                @click="radarGranularity = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </template>
          <EChart :option="radarHourOption" :height="255" />
        </ChartPanel>
      </div>

      <!-- 第三行：工作模式占比 + 天线扫描类型 + 雷达射频类型 -->
      <div class="ip-charts cols-3 ip-result-row">
        <ChartPanel title="雷达工作模式占比" note="按截获工作模式分类汇总" is-chart :accent="ACCENT">
          <EChart :option="modeDistOption" :height="230" />
        </ChartPanel>
        <ChartPanel title="天线扫描类型分布" note="按雷达扫描体制统计观测频次" is-chart accent="#e6b01d">
          <EChart :option="antennaScanOption" :height="230" />
        </ChartPanel>
        <ChartPanel title="雷达射频类型分布" note="按射频调制特征统计观测占比" is-chart accent="#17c7bb">
          <EChart :option="rfTypeOption" :height="230" />
        </ChartPanel>
      </div>
    </template>

    <!-- ==================== 通信调制样式 / 工作频率 / 带宽规律 ==================== -->
    <template v-if="showComm">
      <div v-if="showRadar" class="ip-section-divider" style="margin-top: 4px">
        <span class="ip-section-title" style="--ip-accent: #64b8ff">通信载荷调制样式、工作频率与带宽规律</span>
      </div>

      <!-- 第一行：通信工作频率/频段使用规律 + 调制样式与典型带宽规律 -->
      <div class="ip-charts cols-2 ip-result-row">
        <ChartPanel
          title="通信工作频率与频段使用分布"
          note="统计各核心工作频段截获频次及平均信道占用带宽"
          is-chart
          accent="#17c7bb"
        >
          <EChart :option="commFreqDistOption" :height="265" />
        </ChartPanel>
        <ChartPanel
          title="通信调制样式与典型带宽规律"
          note="对比各调制样式截获频次与典型信道带宽（kHz 对数尺度）"
          is-chart
          accent="#64b8ff"
        >
          <EChart :option="commModBwOption" :height="265" />
        </ChartPanel>
      </div>

      <!-- 第二行：通信调制/频段/带宽明细表 + 信号体制与定/跳频占比 -->
      <div class="ip-charts cols-2 ip-result-row">
        <ChartPanel
          title="通信调制样式、工作频率与带宽明细"
          note="按调制样式汇总典型工作频段、信道带宽、码速率及截获频次"
          accent="#64b8ff"
        >
          <el-table :data="commModBwRows" height="255" size="small">
            <el-table-column prop="modulation" label="调制样式" min-width="116" show-overflow-tooltip />
            <el-table-column prop="freqBand" label="工作频率范围" min-width="142" class-name="mono" show-overflow-tooltip />
            <el-table-column prop="bandwidth" label="典型带宽" width="102" align="center" class-name="mono" />
            <el-table-column prop="codeRate" label="典型码速率" width="114" align="center" class-name="mono" />
            <el-table-column prop="count" label="截获频次" width="96" align="center" class-name="mono" />
          </el-table>
        </ChartPanel>

        <ChartPanel
          :title="commSubMode === 'signal' ? '通信信号体制截获频次分布' : '定频与跳频传输体制占比'"
          :note="commSubMode === 'signal' ? '按定频 / 跳频 / Link16 / IFF / TACAN / TTNT 分类统计' : '对比定频通信与跳频通信截获频次占比'"
          is-chart
          accent="#64b8ff"
        >
          <template #extra>
            <div class="ip-gran-switch" role="group" aria-label="通信体制统计切换">
              <button
                type="button"
                :class="{ 'is-active': commSubMode === 'signal' }"
                @click="commSubMode = 'signal'"
              >
                信号体制
              </button>
              <button
                type="button"
                :class="{ 'is-active': commSubMode === 'regime' }"
                @click="commSubMode = 'regime'"
              >
                定/跳频占比
              </button>
            </div>
          </template>
          <EChart v-if="commSubMode === 'signal'" :option="signalOption" :height="255" />
          <EChart v-else :option="fixedHopOption" :height="255" />
        </ChartPanel>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import AMapGis from '../AMapGis.vue'
import { emActivityData } from '../../data/analyses.js'
import { queryRadarSwitchHeatmap, summarizePolygonRadarSwitch } from '../../data/radarSwitchHeatmap.js'
import { AREAS, HOURS, mulberry32 } from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { PALETTE, TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries } from '../../utils/chart.js'

const ACCENT = '#ef7777'
const RADAR_GRANULARITIES = [
  { value: 'hour', label: '按时' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const radarGranularity = ref('hour')
const radarEventMode = ref('both')
const showRadarFlow = ref(false)
const commSubMode = ref('signal')

watch(() => props.task?.id, () => {
  radarGranularity.value = 'hour'
  radarEventMode.value = 'both'
  showRadarFlow.value = false
  commSubMode.value = 'signal'
})

const payloadTypes = computed(() => {
  const list = props.task?.params?.payloadTypes
  return Array.isArray(list) && list.length ? list : ['radar', 'comm']
})
const showRadar = computed(() => payloadTypes.value.includes('radar'))
const showComm = computed(() => payloadTypes.value.includes('comm'))

const taskAreas = computed(() => {
  const custom = getTaskAreas(props.task)
  return custom.length ? custom : AREAS.slice(0, 5)
})

const radarHeatResult = computed(() => {
  const p = props.task?.params || {}
  const customAreas = getTaskAreas(props.task)
  return queryRadarSwitchHeatmap({
    keyword: p.objectKeyword || '',
    rules: p.objectRules || null,
    timeRange: p.timeRange || ['2026-04-01', '2026-09-30'],
    eventMode: radarEventMode.value,
    areas: customAreas.length ? customAreas : AREAS,
    scopeAreaIds: customAreas.length ? customAreas.map((a) => a.id) : [],
    spatialMode: 'any_in',
  })
})

const radarHeatLayers = computed(() => {
  const layers = []
  if (radarHeatResult.value.onPoints.length) {
    layers.push({ points: radarHeatResult.value.onPoints, palette: 'warm' })
  }
  if (radarHeatResult.value.offPoints.length) {
    layers.push({ points: radarHeatResult.value.offPoints, palette: 'cool' })
  }
  return layers
})

const data = computed(() => {
  const p = props.task?.params || {}
  return emActivityData({
    areaId: p.areaIds?.[0] || 'none',
    routeId: '',
  })
})

const kpis = computed(() => {
  const o = data.value.overview
  return [
    { label: '关联融合目标', value: `${o.targets} 个`, note: '按任务筛选条件命中目标', color: '#ef7777' },
    { label: '雷达辐射源', value: `${o.emitters} 部`, note: `截获工作模式 ${o.modes} 种`, color: '#e6b01d' },
    { label: '通信载荷目标', value: `${o.commTargets} 个`, note: '覆盖 6 类主要通信信号体制', color: '#64b8ff' },
    { label: '有效状态观测', value: `${o.obsRecords} 条`, note: `可关联轨迹定位 ${o.locatedRecords} 条`, color: '#17c7bb' },
  ]
})

// 监测空域雷达开关机统计（若任务配置了自有分析区域，优先基于任务区域多边形实时汇总）
const DEFAULT_RADAR_SWITCH_ROWS = [
  { area: '乌季达东向边境区', radar: 'AN/APG-83 / APG-68', onCount: 72, offCount: 54, avgOnAlt: '9 420 m' },
  { area: '任务区域B1 监视区', radar: 'AN/APG-83 / EL/M-2075', onCount: 68, offCount: 52, avgOnAlt: '8 850 m' },
  { area: '任务区域A1 巡逻区', radar: 'AN/APQ-159 / AN/APG-66', onCount: 64, offCount: 44, avgOnAlt: '8 310 m' },
  { area: '反潜任务区域C1', radar: 'AN/APS-143 海面雷达', onCount: 58, offCount: 49, avgOnAlt: '1 680 m' },
  { area: '任务区域B2 待战区', radar: 'EL/M-2022 / SAR', onCount: 54, offCount: 46, avgOnAlt: '4 920 m' },
  { area: '直布罗陀监视区', radar: 'AN/ALR-46 / 电子战载荷', onCount: 52, offCount: 41, avgOnAlt: '9 150 m' },
  { area: '任务区域A2 侦察区', radar: 'EL/M-2022 侦察雷达', onCount: 46, offCount: 38, avgOnAlt: '9 640 m' },
  { area: '地中海西部D1', radar: 'S波段预警侦察雷达', onCount: 42, offCount: 35, avgOnAlt: '10 280 m' },
]

const radarSwitchRows = computed(() => {
  const customAreas = getTaskAreas(props.task)
  if (!customAreas.length) return DEFAULT_RADAR_SWITCH_ROWS
  return customAreas.map((a, idx) => {
    const st = summarizePolygonRadarSwitch(a.coords)
    return {
      area: a.name,
      radar: st.topEmitter && st.topEmitter !== '无命中辐射源' ? st.topEmitter : 'AN/APG-83 / EL/M-2022',
      onCount: st.onInCount,
      offCount: st.offInCount,
      avgOnAlt: ['8 850 m', '9 120 m', '7 640 m', '9 480 m'][idx % 4],
    }
  })
})

const radarSwitchBarOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend({ top: 2, left: 'center', right: 'auto' }),
  grid: { left: 46, right: 16, top: 36, bottom: 56 },
  xAxis: catAxis(
    radarSwitchRows.value.map((r) => r.area.replace(/监视区|巡逻区|待战区|侦察区/, '')),
    { axisLabel: { color: '#8b9cb0', fontSize: 14, rotate: 22 } }
  ),
  yAxis: valAxis('落区次数'),
  series: [
    barSeries('开机次数（首点）', radarSwitchRows.value.map((r) => r.onCount), '#ff7e42', { barMaxWidth: 16 }),
    barSeries('关机次数（末点）', radarSwitchRows.value.map((r) => r.offCount), '#36d6e6', { barMaxWidth: 16 }),
  ],
}))

const radarSeriesBundle = computed(() => {
  const rand = mulberry32(20260928)
  const dayLabels = data.value.radar.daily.labels.map((v) => v.slice(5))
  const dayVals = data.value.radar.daily.values
  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekVals = weekLabels.map((_, i) => Math.round((86 + rand() * 44) * (1 + Math.sin(i * 0.5) * 0.18)))
  return {
    day: { labels: dayLabels, values: dayVals },
    week: { labels: weekLabels, values: weekVals },
    month: { labels: data.value.radar.monthly.labels, values: data.value.radar.monthly.counts },
  }
})

const radarFreqNote = computed(() => {
  if (radarGranularity.value === 'day') return '按自然日统计近 30 日雷达观测频次'
  if (radarGranularity.value === 'week') return '按自然周统计每周雷达观测频次'
  if (radarGranularity.value === 'month') return '按月统计各月雷达观测频次'
  return '按 00–23 时统计雷达活动频次分布'
})

const radarHourOption = computed(() => {
  const g = radarGranularity.value
  let xLabels = HOURS
  let vals = data.value.radar.hourMain
  let axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }
  if (g === 'day') {
    xLabels = radarSeriesBundle.value.day.labels
    vals = radarSeriesBundle.value.day.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
  } else if (g === 'week') {
    xLabels = radarSeriesBundle.value.week.labels
    vals = radarSeriesBundle.value.week.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  } else if (g === 'month') {
    xLabels = radarSeriesBundle.value.month.labels
    vals = radarSeriesBundle.value.month.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  }
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 46 },
    xAxis: catAxis(xLabels, axisOpt),
    yAxis: valAxis('观测频次'),
    series: [barSeries('雷达观测频次', vals, ACCENT)],
  }
})

const modeDistOption = computed(() => {
  const labels = data.value.radar.modeDist.labels
  const values = data.value.radar.modeDist.values
  return {
    tooltip: { ...TOOLTIP_ITEM, formatter: '{b}: {c} 次 ({d}%)' },
    legend: legend(),
    series: [
      {
        type: 'pie',
        radius: ['40%', '64%'],
        center: ['50%', '58%'],
        label: { color: '#c5d4e4', fontSize: 14 },
        data: labels.map((l, i) => ({ name: l, value: values[i], itemStyle: { color: PALETTE[i % PALETTE.length] } })),
      },
    ],
  }
})

const ANTENNA_SCAN_STATS = [
  { name: '扇形扫描', value: 196 },
  { name: '圆周扫描', value: 164 },
  { name: '电扫相控阵', value: 118 },
  { name: '圆锥扫描', value: 74 },
  { name: '固定波束', value: 32 },
]

const antennaScanOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { left: 86, right: 20, top: 14, bottom: 26 },
  xAxis: valAxis('观测数'),
  yAxis: {
    type: 'category',
    data: ANTENNA_SCAN_STATS.map((x) => x.name).reverse(),
    axisLabel: { color: '#c5d4e4', fontSize: 14 },
    axisLine: { lineStyle: { color: '#243b57' } },
    axisTick: { show: false },
  },
  series: [
    {
      name: '天线扫描类型',
      type: 'bar',
      data: ANTENNA_SCAN_STATS.map((x) => x.value).reverse(),
      barMaxWidth: 18,
      itemStyle: { color: '#e6b01d', borderRadius: [0, 3, 3, 0] },
    },
  ],
}))

const RF_TYPE_STATS = [
  { name: '频率捷变', value: 184 },
  { name: '固定频率', value: 152 },
  { name: '脉组捷变', value: 126 },
  { name: '频率分集', value: 78 },
  { name: '线性调频', value: 44 },
]

const rfTypeOption = computed(() => ({
  tooltip: { ...TOOLTIP_ITEM, formatter: '{b}: {c} 次 ({d}%)' },
  legend: legend(),
  series: [
    {
      type: 'pie',
      radius: ['40%', '64%'],
      center: ['50%', '58%'],
      label: { color: '#c5d4e4', fontSize: 14 },
      data: RF_TYPE_STATS.map((item, i) => ({
        name: item.name,
        value: item.value,
        itemStyle: { color: ['#17c7bb', '#64b8ff', '#aa87f5', '#e6b01d', '#ef7777'][i % 5] },
      })),
    },
  ],
}))

// 通信工作频率/频段使用规律（对应文档 3.3.2 工作频率使用规律）
const COMM_FREQ_BAND_STATS = [
  { band: 'VHF低\n30–88MHz', count: 96, avgBwKhz: 25 },
  { band: 'VHF航空\n118–137MHz', count: 142, avgBwKhz: 8.33 },
  { band: 'UHF战术\n225–400MHz', count: 218, avgBwKhz: 37.5 },
  { band: 'L波段\n960–1215MHz', count: 284, avgBwKhz: 1500 },
  { band: 'C波段\n4.4–5.0GHz', count: 64, avgBwKhz: 4000 },
  { band: 'Ku/Ka\n卫通频段', count: 52, avgBwKhz: 6000 },
]

const commFreqDistOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend({ top: 4, left: 'center', right: 'auto' }),
  grid: { ...GRID, left: 50, right: 62, bottom: 52, top: 46 },
  xAxis: catAxis(
    COMM_FREQ_BAND_STATS.map((b) => b.band),
    { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0, lineHeight: 16 } }
  ),
  yAxis: [
    valAxis('截获频次'),
    { ...valAxis('均值带宽(kHz)'), type: 'log', min: 5, max: 10000, splitLine: { show: false } },
  ],
  series: [
    barSeries('频段截获频次', COMM_FREQ_BAND_STATS.map((b) => b.count), '#17c7bb', { barMaxWidth: 26 }),
    lineSeries('平均信道带宽(kHz)', COMM_FREQ_BAND_STATS.map((b) => b.avgBwKhz), '#aa87f5', { yAxisIndex: 1, symbolSize: 6 }),
  ],
}))

// 通信调制样式、工作频率与带宽明细
const commModBwRows = [
  { modulation: 'AM 调幅', freqBand: '118 ~ 137 MHz (VHF)', bandwidth: '8.33 kHz', codeRate: '—', count: 118 },
  { modulation: 'FM 调频', freqBand: '30 ~ 88 MHz (VHF低)', bandwidth: '25 kHz', codeRate: '—', count: 96 },
  { modulation: 'FSK 频移键控', freqBand: '225 ~ 400 MHz (UHF)', bandwidth: '25 kHz', codeRate: '16 kbps', count: 84 },
  { modulation: 'BPSK 二相相移', freqBand: '225 ~ 400 MHz (UHF)', bandwidth: '50 kHz', codeRate: '32 kbps', count: 62 },
  { modulation: 'QPSK 四相相移', freqBand: '960 ~ 1215 MHz (L)', bandwidth: '1.5 MHz', codeRate: '2.048 Mbps', count: 48 },
  { modulation: '8PSK 八相相移', freqBand: '4.4 ~ 5.0 GHz (C)', bandwidth: '4.0 MHz', codeRate: '8.448 Mbps', count: 34 },
]

const commModBwOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend({ top: 4, left: 'center', right: 'auto' }),
  grid: { ...GRID, left: 50, right: 62, bottom: 44, top: 46 },
  xAxis: catAxis(
    ['AM', 'FM', 'FSK', 'BPSK', 'QPSK', '8PSK'],
    { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  ),
  yAxis: [
    valAxis('截获频次'),
    { ...valAxis('带宽(kHz)'), type: 'log', min: 5, max: 10000, splitLine: { show: false } },
  ],
  series: [
    barSeries('调制样式截获频次', commModBwRows.map((r) => r.count), '#64b8ff', { barMaxWidth: 26 }),
    lineSeries('典型带宽(kHz)', [8.33, 25, 25, 50, 1500, 4000], '#e6b01d', { yAxisIndex: 1, symbolSize: 6 }),
  ],
}))

const COMM_SIGNAL_SUBTABLES = [
  { label: '定频', count: 266 },
  { label: '跳频', count: 242 },
  { label: 'Link16', count: 158 },
  { label: 'IFF', count: 128 },
  { label: 'TACAN', count: 96 },
  { label: 'TTNT', count: 84 },
]

const signalOption = computed(() => {
  const filterSignals = props.task?.params?.commSignals || []
  const pairs = COMM_SIGNAL_SUBTABLES.filter((p) => !filterSignals.length || filterSignals.includes(p.label))
  const finalPairs = pairs.length ? pairs : COMM_SIGNAL_SUBTABLES
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 54, bottom: 42 },
    xAxis: catAxis(finalPairs.map((p) => p.label), { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }),
    yAxis: valAxis('截获次数'),
    series: [barSeries('信号截获次数', finalPairs.map((p) => p.count), '#64b8ff')],
  }
})

const fixedHopOption = computed(() => ({
  tooltip: { ...TOOLTIP_ITEM, formatter: '{b}: {c} 次 ({d}%)' },
  legend: legend(),
  series: [
    {
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '55%'],
      label: { color: '#c5d4e4', fontSize: 14 },
      data: [
        { name: data.value.comm.fixedVsHop.labels[0], value: data.value.comm.fixedVsHop.values[0], itemStyle: { color: '#64b8ff' } },
        { name: data.value.comm.fixedVsHop.labels[1], value: data.value.comm.fixedVsHop.values[1], itemStyle: { color: '#17c7bb' } },
      ],
    },
  ],
}))
</script>

<style scoped>
.em-row--gis {
  grid-template-columns: 1.35fr 1fr;
}
.em-gis-box {
  height: 320px;
}
.em-gis-controls {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.em-flow-btn {
  height: 24px;
  padding: 0 9px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  color: #8b9cb0;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s, background 0.15s, color 0.15s;
}
.em-flow-btn.is-active {
  border-color: rgba(239, 119, 119, 0.72);
  background: rgba(239, 119, 119, 0.18);
  color: #ffb0b0;
}
</style>
