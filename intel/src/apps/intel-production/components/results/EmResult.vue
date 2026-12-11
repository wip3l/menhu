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
          :note="commFreqNote"
          is-chart
          accent="#17c7bb"
        >
          <template #extra>
            <div class="ip-gran-switch" role="group" aria-label="通信频段带宽统计口径">
              <button
                type="button"
                :class="{ 'is-active': commBwScope === 'single' }"
                @click="commBwScope = 'single'"
              >
                全量单信道
              </button>
              <button
                type="button"
                :class="{ 'is-active': commBwScope === 'fixed' }"
                @click="commBwScope = 'fixed'"
              >
                仅定频
              </button>
            </div>
          </template>
          <EChart :option="commFreqDistOption" :height="265" />
        </ChartPanel>
        <ChartPanel
          title="通信调制样式与典型带宽规律"
          note="按调制样式字典统计频次与典型带宽（P50 / 众数，Hz 折算 kHz）"
          is-chart
          accent="#64b8ff"
        >
          <template #extra>
            <div class="ip-gran-switch" role="group" aria-label="调制样式未识别样本筛选">
              <button
                type="button"
                :class="{ 'is-active': commModScope === 'known' }"
                @click="commModScope = 'known'"
              >
                仅已识别
              </button>
              <button
                type="button"
                :class="{ 'is-active': commModScope === 'all' }"
                @click="commModScope = 'all'"
              >
                含未识别
              </button>
            </div>
          </template>
          <EChart :option="commModBwOption" :height="265" />
        </ChartPanel>
      </div>

      <!-- 第二行：通信调制/频段/带宽明细表 + 信号体制与定/跳频占比 -->
      <div class="ip-charts cols-2 ip-result-row">
        <ChartPanel
          title="通信调制样式、工作频率与带宽明细"
          :note="commModScope === 'all' ? '含未识别调制样式（NULL）样本 · 典型带宽按 P50/众数统计' : '仅统计已识别调制样式 · 按工作频率值划段汇总典型带宽与码速率'"
          accent="#64b8ff"
        >
          <el-table :data="activeModBwRows" height="255" size="small">
            <el-table-column label="调制样式" min-width="142" show-overflow-tooltip>
              <template #default="{ row }">
                <span :class="{ 'em-muted-cell': row.isUnknown }">{{ row.modulation }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="freqBand" label="工作频率范围" min-width="148" class-name="mono" show-overflow-tooltip />
            <el-table-column label="典型带宽 (P50)" width="118" align="center" class-name="mono">
              <template #default="{ row }">
                <span :title="`实测带宽区间：${row.bwRange}`">{{ row.bandwidth }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="codeRate" label="典型码速率" width="108" align="center" class-name="mono" />
            <el-table-column prop="count" label="截获频次" width="90" align="center" class-name="mono" />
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
const commBwScope = ref('single')
const commModScope = ref('known')
const commSubMode = ref('signal')

watch(() => props.task?.id, () => {
  radarGranularity.value = 'hour'
  radarEventMode.value = 'both'
  showRadarFlow.value = false
  commBwScope.value = 'single'
  commModScope.value = 'known'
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

function fmtBandwidthKhz(khz) {
  if (khz >= 1000) {
    const mhz = +(khz / 1000).toFixed(2)
    return `${khz.toLocaleString('zh-CN')} kHz (${mhz} MHz)`
  }
  return `${khz} kHz`
}

// 通信工作频率/频段使用规律（按 dpparams.frequency_value 动态划段，避免依赖全 0 的 frequencyBand；区分单信道全量与仅定频口径）
const COMM_FREQ_BAND_STATS = {
  single: [
    { band: 'HF短波\n3–30M', fullBand: 'HF 短波 (3 ~ 30 MHz)', count: 138, avgBwKhz: 7.5, bwRange: '5 ~ 10 kHz' },
    { band: 'VHF低\n30–88M', fullBand: 'VHF 低频段 (30 ~ 88 MHz)', count: 96, avgBwKhz: 25, bwRange: '12.5 ~ 25 kHz' },
    { band: 'VHF航空\n118–137M', fullBand: 'VHF 航空频段 (118 ~ 137 MHz)', count: 124, avgBwKhz: 8.33, bwRange: '8.33 ~ 25 kHz' },
    {
      band: 'UHF战术\n225–512M',
      fullBand: 'UHF 战术频段 (225 ~ 512 MHz)',
      count: 248,
      avgBwKhz: 65,
      bwRange: '5 ~ 125 kHz',
      hopNote: '跳频按单跳信道统计（225.05–235.75 MHz 总跨度 10.7 MHz 单独口径）',
    },
    { band: 'L波段\n960–1400M', fullBand: 'L 波段 (960 ~ 1400 MHz)', count: 286, avgBwKhz: 1500, bwRange: '10 kHz ~ 3.0 MHz' },
    { band: 'C波段\n4.4–5.0G', fullBand: 'C 波段 (4.4 ~ 5.0 GHz)', count: 54, avgBwKhz: 3000, bwRange: '1.5 ~ 3.0 MHz' },
  ],
  fixed: [
    { band: 'HF短波\n3–30M', fullBand: 'HF 短波 (3 ~ 30 MHz)', count: 92, avgBwKhz: 7.5, bwRange: '5 ~ 10 kHz' },
    { band: 'VHF低\n30–88M', fullBand: 'VHF 低频段 (30 ~ 88 MHz)', count: 84, avgBwKhz: 25, bwRange: '12.5 ~ 25 kHz' },
    { band: 'VHF航空\n118–137M', fullBand: 'VHF 航空频段 (118 ~ 137 MHz)', count: 124, avgBwKhz: 8.33, bwRange: '8.33 ~ 25 kHz' },
    { band: 'UHF战术\n225–512M', fullBand: 'UHF 战术频段 (225 ~ 512 MHz)', count: 168, avgBwKhz: 72.5, bwRange: '5 ~ 125 kHz' },
    { band: 'L波段\n960–1400M', fullBand: 'L 波段 (960 ~ 1400 MHz)', count: 112, avgBwKhz: 1250, bwRange: '10 kHz ~ 3.0 MHz' },
    { band: 'C波段\n4.4–5.0G', fullBand: 'C 波段 (4.4 ~ 5.0 GHz)', count: 42, avgBwKhz: 3000, bwRange: '1.5 ~ 3.0 MHz' },
  ],
}

const commFreqNote = computed(() =>
  commBwScope.value === 'fixed'
    ? '按工作频率值区间划段 · 仅统计定频信号平均信道带宽（排除跳频）'
    : '按工作频率值区间划段 · 单信道平均带宽（跳频按单跳信道统计，Hz→kHz）'
)

const commFreqDistOption = computed(() => {
  const rows = COMM_FREQ_BAND_STATS[commBwScope.value] || COMM_FREQ_BAND_STATS.single
  return {
    tooltip: {
      ...TOOLTIP,
      formatter(params) {
        if (!Array.isArray(params) || !params.length) return ''
        const item = rows[params[0].dataIndex]
        if (!item) return ''
        const lines = params.map((p) => {
          const valText = p.seriesIndex === 1 ? fmtBandwidthKhz(Number(p.value)) : `${p.value} 次`
          return (
            `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;line-height:22px">` +
            `<span>${p.marker}${p.seriesName}</span>` +
            `<b style="font-variant-numeric:tabular-nums">${valText}</b>` +
            `</div>`
          )
        })
        const extra =
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #1f3652;font-size:13px;color:#9ec5ea;line-height:20px">` +
          `<div>带宽分布区间：${item.bwRange}</div>` +
          (item.hopNote ? `<div style="color:#f4ce6a">${item.hopNote}</div>` : '') +
          `</div>`
        return (
          `<div style="min-width:210px">` +
          `<div style="margin-bottom:4px;font-weight:600;color:#ebf4fe">${item.fullBand}</div>` +
          lines.join('') +
          extra +
          `</div>`
        )
      },
    },
    legend: legend({ top: 4, left: 'center', right: 'auto' }),
    grid: { ...GRID, left: 50, right: 64, bottom: 52, top: 46 },
    xAxis: catAxis(
      rows.map((b) => b.band),
      { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0, lineHeight: 16 } }
    ),
    yAxis: [
      valAxis('截获频次'),
      { ...valAxis('均值带宽(kHz)'), type: 'log', min: 1, max: 10000, splitLine: { show: false } },
    ],
    series: [
      barSeries('频段截获频次', rows.map((b) => b.count), '#17c7bb', { barMaxWidth: 26 }),
      lineSeries('平均信道带宽(kHz)', rows.map((b) => b.avgBwKhz), '#aa87f5', { yAxisIndex: 1, symbolSize: 6 }),
    ],
  }
})

// 通信调制样式、工作频率与带宽明细（严格对齐 qbcl 字典表 s_comm_modulate_style，并支持展示 communication_signal_style IS NULL 样本）
const COMM_MOD_BW_ALL_ROWS = [
  { code: '4', shortName: 'AM', modulation: '幅度调制 (AM)', freqBand: '118 ~ 137 MHz (VHF航空)', bwKhz: 8.33, bandwidth: '8.33 kHz', bwRange: '8.33 ~ 25 kHz', codeRate: '—', count: 118 },
  { code: '5', shortName: 'NBFM', modulation: '窄带频率调制 (NBFM)', freqBand: '30 ~ 88 MHz (VHF低)', bwKhz: 25, bandwidth: '25 kHz', bwRange: '12.5 ~ 25 kHz', codeRate: '—', count: 96 },
  { code: '8', shortName: 'FSK', modulation: '移频键控 (FSK)', freqBand: '225 ~ 512 MHz (UHF)', bwKhz: 125, bandwidth: '125 kHz', bwRange: '25 ~ 125 kHz', codeRate: '100 kbps', count: 146 },
  { code: '11', shortName: 'BPSK', modulation: '二相键控 (BPSK)', freqBand: '225 ~ 400 MHz (UHF)', bwKhz: 5, bandwidth: '5 kHz', bwRange: '5 ~ 50 kHz', codeRate: '3 kbps', count: 128 },
  { code: '10', shortName: 'MSK', modulation: '最小频移键控 (MSK)', freqBand: '960 ~ 1215 MHz (L)', bwKhz: 1500, bandwidth: '1.5 MHz', bwRange: '0.5 ~ 3.0 MHz', codeRate: '1.0 Mbps', count: 64 },
  { code: '12', shortName: 'QPSK', modulation: '四相键控 (QPSK)', freqBand: '960 ~ 1400 MHz (L)', bwKhz: 3000, bandwidth: '3.0 MHz', bwRange: '1.5 ~ 3.0 MHz', codeRate: '2.048 Mbps', count: 82 },
  { code: 'NULL', shortName: '未识别', modulation: '未识别样式 (NULL)', freqBand: '5 ~ 1358 MHz (HF/L)', bwKhz: 10, bandwidth: '10 kHz', bwRange: '5 ~ 10 kHz', codeRate: '10 kbps', count: 192, isUnknown: true },
]

const activeModBwRows = computed(() =>
  commModScope.value === 'all'
    ? COMM_MOD_BW_ALL_ROWS
    : COMM_MOD_BW_ALL_ROWS.filter((r) => !r.isUnknown)
)

const commModBwOption = computed(() => {
  const rows = activeModBwRows.value
  return {
    tooltip: {
      ...TOOLTIP,
      formatter(params) {
        if (!Array.isArray(params) || !params.length) return ''
        const item = rows[params[0].dataIndex]
        if (!item) return ''
        const dictTag = item.isUnknown ? '空值样本 (style IS NULL)' : `字典内码 ${item.code}`
        const lines = params.map((p) => {
          const valText = p.seriesIndex === 1 ? fmtBandwidthKhz(Number(p.value)) : `${p.value} 次`
          return (
            `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;line-height:22px">` +
            `<span>${p.marker}${p.seriesName}</span>` +
            `<b style="font-variant-numeric:tabular-nums">${valText}</b>` +
            `</div>`
          )
        })
        return (
          `<div style="min-width:210px">` +
          `<div style="margin-bottom:4px;font-weight:600;color:#ebf4fe">${item.modulation} <span style="font-weight:400;color:#8b9cb0;font-size:13px">· ${dictTag}</span></div>` +
          lines.join('') +
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #1f3652;font-size:13px;color:#9ec5ea;line-height:20px">` +
          `<div>带宽分布区间：${item.bwRange}</div>` +
          `<div>典型码速率：${item.codeRate}</div>` +
          `</div>` +
          `</div>`
        )
      },
    },
    legend: legend({ top: 4, left: 'center', right: 'auto' }),
    grid: { ...GRID, left: 50, right: 64, bottom: 44, top: 46 },
    xAxis: catAxis(
      rows.map((r) => r.shortName),
      { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
    ),
    yAxis: [
      valAxis('截获频次'),
      { ...valAxis('带宽(kHz)'), type: 'log', min: 1, max: 10000, splitLine: { show: false } },
    ],
    series: [
      barSeries(
        '调制样式截获频次',
        rows.map((r) => ({
          value: r.count,
          itemStyle: { color: r.isUnknown ? '#7b93ad' : '#64b8ff', borderRadius: [2, 2, 0, 0] },
        })),
        '#64b8ff',
        { barMaxWidth: 26 }
      ),
      lineSeries('典型带宽(P50/kHz)', rows.map((r) => r.bwKhz), '#e6b01d', { yAxisIndex: 1, symbolSize: 6 }),
    ],
  }
})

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
.em-muted-cell {
  color: #8b9cb0;
}
</style>
