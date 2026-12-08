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
      <!-- 1. 雷达开关机热力分布与模式规律 -->
      <el-tab-pane v-if="showRadar" label="雷达开关机热力与模式规律" name="radar">
        <div class="ip-charts cols-2" style="margin-bottom: 10px">
          <ChartPanel title="雷达开关机区域热力分布" note="监测空域内开机搜索、转跟踪、火控照射与关机静默行为密度" is-chart :accent="ACCENT">
            <EChart :option="radarSwitchHeatOption" :height="275" />
          </ChartPanel>
          <ChartPanel title="典型空域雷达开关机规律特征" note="统计高频开机区段、关机静默段与主关联辐射源" :accent="ACCENT">
            <el-table :data="radarSwitchRows" height="275" size="small">
              <el-table-column prop="area" label="监测空域" width="112" show-overflow-tooltip />
              <el-table-column prop="radar" label="主关联雷达" min-width="96" show-overflow-tooltip />
              <el-table-column prop="onZone" label="高频开机区段" min-width="110" show-overflow-tooltip />
              <el-table-column prop="offZone" label="关机 / 静默段" min-width="110" show-overflow-tooltip />
              <el-table-column prop="rate" label="频次" width="72" align="center" class-name="mono" />
            </el-table>
          </ChartPanel>
        </div>
        <div class="ip-charts cols-2">
          <ChartPanel title="雷达活动 24 小时时段分布" is-chart :accent="ACCENT">
            <EChart :option="radarHourOption" :height="235" />
          </ChartPanel>
          <ChartPanel title="雷达工作模式占比分布" is-chart :accent="ACCENT">
            <EChart :option="modeDistOption" :height="235" />
          </ChartPanel>
        </div>
      </el-tab-pane>

      <!-- 2. 通信调制/频率/带宽规律 -->
      <el-tab-pane v-if="showComm" label="通信调制/频率/带宽规律" name="comm">
        <div class="ip-charts cols-2" style="margin-bottom: 10px">
          <ChartPanel title="通信调制样式与典型带宽规律" note="截获频次与典型占用带宽（kHz 对数尺度）" is-chart accent="#64b8ff">
            <EChart :option="commModBwOption" :height="265" />
          </ChartPanel>
          <ChartPanel title="通信调制、工作频率与带宽规律明细" accent="#64b8ff">
            <el-table :data="commModBwRows" height="265" size="small">
              <el-table-column prop="modulation" label="调制样式" width="96" show-overflow-tooltip />
              <el-table-column prop="freqBand" label="工作频段" min-width="115" class-name="mono" show-overflow-tooltip />
              <el-table-column prop="bandwidth" label="带宽" width="76" align="center" class-name="mono" />
              <el-table-column prop="radio" label="典型电台 / 链" min-width="102" show-overflow-tooltip />
              <el-table-column prop="pattern" label="使用规律特征" min-width="120" show-overflow-tooltip />
            </el-table>
          </ChartPanel>
        </div>
        <div class="ip-charts cols-2">
          <ChartPanel title="通信信号类型截获频次分布" is-chart accent="#64b8ff">
            <EChart :option="signalOption" :height="235" />
          </ChartPanel>
          <ChartPanel title="定频与跳频体制占比" is-chart accent="#17c7bb">
            <EChart :option="fixedHopOption" :height="235" />
          </ChartPanel>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import { emActivityData } from '../../data/analyses.js'
import { HOURS } from '../../data/world.js'
import { PALETTE, TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../../utils/chart.js'

const ACCENT = '#ef7777'
const props = defineProps({
  task: { type: Object, required: true },
})

const payloadTypes = computed(() => {
  const list = props.task?.params?.payloadTypes
  return Array.isArray(list) && list.length ? list : ['radar', 'comm']
})
const showRadar = computed(() => payloadTypes.value.includes('radar'))
const showComm = computed(() => payloadTypes.value.includes('comm'))

const tab = ref(showRadar.value ? 'radar' : 'comm')
watch(
  () => [props.task?.id, payloadTypes.value.join(',')],
  () => {
    if (tab.value === 'radar' && !showRadar.value) tab.value = 'comm'
    else if (tab.value === 'comm' && !showComm.value) tab.value = 'radar'
    else if (!tab.value) tab.value = showRadar.value ? 'radar' : 'comm'
  },
  { immediate: true }
)

const data = computed(() => {
  const p = props.task?.params || {}
  return emActivityData({
    areaId: p.areaIds?.[0] || 'none',
    routeId: p.routeId || '',
  })
})

const kpis = computed(() => {
  const o = data.value.overview
  return [
    { label: '关联融合目标', value: `${o.targets} 个`, note: '按任务筛选条件命中目标', color: '#ef7777' },
    { label: '雷达辐射源', value: `${o.emitters} 部`, note: `观测工作模式 ${o.modes} 种`, color: '#e6b01d' },
    { label: '通信载荷目标', value: `${o.commTargets} 个`, note: `识别信号类型 ${o.signals} 类`, color: '#64b8ff' },
    { label: '有效状态观测', value: `${o.obsRecords} 条`, note: `可关联轨迹定位 ${o.locatedRecords} 条`, color: '#17c7bb' },
  ]
})

const RADAR_SWITCH_AREAS = ['任务区A1 巡逻区', '任务区A2 侦察区', '任务区B1 监视区', '任务区B2 待战区', '乌季达-特莱姆森边境', '直布罗陀监视区', '反潜任务区C1', '地中海西部D1']
const RADAR_SWITCH_PHASES = ['开机搜索', '转入跟踪', '火控照射', '间歇辐射', '关机静默']
const RADAR_SWITCH_MATRIX = [
  [28, 19, 8, 14, 11],
  [24, 15, 4, 21, 16],
  [31, 24, 12, 16, 10],
  [18, 11, 5, 19, 25],
  [34, 29, 17, 13, 22],
  [26, 16, 6, 18, 9],
  [21, 12, 2, 15, 8],
  [19, 13, 4, 11, 14],
]

const radarSwitchHeatOption = computed(() => {
  const pts = []
  RADAR_SWITCH_AREAS.forEach((_, yi) => {
    RADAR_SWITCH_PHASES.forEach((__, xi) => {
      pts.push([xi, yi, RADAR_SWITCH_MATRIX[yi][xi]])
    })
  })
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => `${RADAR_SWITCH_AREAS[p.value[1]]}<br/>${RADAR_SWITCH_PHASES[p.value[0]]}：<b>${p.value[2]} 次</b>`,
    },
    grid: { left: 126, right: 16, top: 10, bottom: 56 },
    xAxis: catAxis(RADAR_SWITCH_PHASES, { axisLabel: { color: '#8b9cb0', fontSize: 11 } }),
    yAxis: catAxis(RADAR_SWITCH_AREAS, { axisLabel: { color: '#c5d4e4', fontSize: 11 } }),
    visualMap: heatVisualMap(34, { orient: 'horizontal', left: 'center', bottom: 4, itemHeight: 110 }),
    series: [
      {
        type: 'heatmap',
        data: pts,
        label: { show: true, color: '#f1f5f9', fontSize: 11 },
        itemStyle: { borderColor: '#0b1726', borderWidth: 1 },
      },
    ],
  }
})

const radarSwitchRows = [
  { area: '乌季达-特莱姆森边境', radar: 'AN/APG-83 / APG-68(V)9', onZone: '距边境 38~55 km 开机搜索', offZone: '低空折返后距境 18 km 静默', rate: '4.6 次/架' },
  { area: '任务区B1 监视走廊', radar: 'AN/ALR-46 / EL/M-2075', onZone: '爬升至 9000m 后持续开机', offZone: '切入备用巡航扇区短暂关机', rate: '2.8 次/架' },
  { area: '任务区A1 巡逻空域', radar: 'AN/APQ-159 / AN/APG-66', onZone: '进入跑道形巡逻北端开机', offZone: '南段返航滑降阶段关机', rate: '3.2 次/架' },
  { area: '任务区B2 待战空域', radar: '20F-ECM / EL/M-2022', onZone: '突发抵近演练前 6 分钟开机', offZone: '待战盘旋期以间歇/静默为主', rate: '5.1 次/架' },
  { area: '任务区A2 侦察空域', radar: 'EL/M-2022 / SAR 合成孔径', onZone: '沿边纵深切线方向开启测绘', offZone: '完成扫描条带即转入被动接收', rate: '3.9 次/架' },
  { area: '反潜任务区C1', radar: 'AN/APS-143 海面搜索雷达', onZone: '2000m 以下低空往返段持续开机', offZone: '拉升返航离场后关机', rate: '2.1 次/架' },
]

const radarHourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 1 } }),
  yAxis: valAxis('观测次数'),
  series: [barSeries('雷达活动频次', data.value.radar.hourMain, ACCENT)],
}))

const modeDistOption = computed(() => {
  const filterModes = props.task?.params?.radarModes || []
  const labels = data.value.radar.modeDist.labels
  const values = data.value.radar.modeDist.values
  const items = labels
    .map((l, i) => ({ name: l, value: values[i], itemStyle: { color: PALETTE[i % PALETTE.length] } }))
    .filter((item) => !filterModes.length || filterModes.includes(item.name))
  return {
    tooltip: { ...TOOLTIP_ITEM, formatter: '{b}: {c} 次 ({d}%)' },
    legend: legend(),
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '55%'],
        label: { color: '#c5d4e4', fontSize: 12 },
        data: items.length ? items : labels.map((l, i) => ({ name: l, value: values[i], itemStyle: { color: PALETTE[i % PALETTE.length] } })),
      },
    ],
  }
})

const commModBwRows = [
  { modulation: 'Link16 TDMA/MSK', freqBand: '960 ~ 1215 MHz (L)', bandwidth: '3.0 MHz', radio: 'MIDS-JTRS 战术数据链', pattern: '51频点伪随机跳频，多机协同态势分发高占比' },
  { modulation: 'FHSS-MSK 跳频', freqBand: '225 ~ 400 MHz (UHF)', bandwidth: '25 kHz', radio: 'AN/ARC-210(V) / HAVE QUICK II', pattern: '抵近边境与编队截击期由定频切换为高速跳频' },
  { modulation: 'AM / FM 语音定频', freqBand: '118 ~ 137 MHz (VHF)', bandwidth: '8.33/25 kHz', radio: 'AN/ARC-164 / 空管电台', pattern: '起降进离场与本场指挥阶段固定频点使用' },
  { modulation: 'QPSK 宽带测控', freqBand: '4.4 ~ 5.0 GHz (C)', bandwidth: '8 ~ 20 MHz', radio: '苍鹭 TP 视距/卫通测控链', pattern: '无人机回传光学/雷达载荷图像时宽带突增' },
  { modulation: 'BPSK / OQPSK', freqBand: '14.0 ~ 14.5 GHz (Ku)', bandwidth: '1.5 ~ 6 MHz', radio: 'G550 预警机 / 卫通链', pattern: '超视距长航时任务中作为主回传通道' },
  { modulation: 'FSK / DPSK', freqBand: '30 ~ 88 MHz (VHF低)', bandwidth: '25 ~ 50 kHz', radio: 'IDM-401 协同数据终端', pattern: '低空近距突防编队短突发报文，单次 1.2~4.5s' },
]

const commModBwOption = computed(() => {
  const mods = ['Link16\nTDMA', 'UHF\nFHSS', 'VHF\nAM/FM', 'C波段\nQPSK', 'Ku卫通\nOQPSK', 'IDM\nFSK']
  const counts = [148, 126, 94, 62, 54, 41]
  const bwKhz = [3000, 25, 25, 12000, 3600, 50]
  return {
    tooltip: { ...TOOLTIP },
    legend: legend({ top: 4, left: 'center', right: 'auto' }),
    grid: { ...GRID, left: 50, right: 62, bottom: 44, top: 48 },
    xAxis: catAxis(mods, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 0 } }),
    yAxis: [
      valAxis('截获频次'),
      { ...valAxis('带宽(kHz)'), type: 'log', min: 10, max: 20000, splitLine: { show: false } },
    ],
    series: [
      barSeries('截获频次', counts, '#64b8ff', { barMaxWidth: 26 }),
      lineSeries('典型带宽(kHz)', bwKhz, '#e6b01d', { yAxisIndex: 1, symbolSize: 6 }),
    ],
  }
})

const signalOption = computed(() => {
  const filterSignals = props.task?.params?.commSignals || []
  const pairs = data.value.comm.signalDist.labels
    .map((l, i) => ({ l, v: data.value.comm.signalDist.values[i] }))
    .filter((p) => !filterSignals.length || filterSignals.includes(p.l))
  const finalPairs = pairs.length ? pairs : data.value.comm.signalDist.labels.map((l, i) => ({ l, v: data.value.comm.signalDist.values[i] }))
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 54, bottom: 46 },
    xAxis: catAxis(finalPairs.map((p) => p.l), { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 0 } }),
    yAxis: valAxis('出现次数'),
    series: [barSeries('信号出现次数', finalPairs.map((p) => p.v), '#64b8ff')],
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
      label: { color: '#c5d4e4', fontSize: 12 },
      data: [
        { name: data.value.comm.fixedVsHop.labels[0], value: data.value.comm.fixedVsHop.values[0], itemStyle: { color: '#64b8ff' } },
        { name: data.value.comm.fixedVsHop.labels[1], value: data.value.comm.fixedVsHop.values[1], itemStyle: { color: '#17c7bb' } },
      ],
    },
  ],
}))
</script>
