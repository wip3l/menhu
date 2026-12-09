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

    <!-- 第一行：GIS 辐射圈态势 + 机场起降频次统计 -->
    <div class="ip-charts cols-2 ip-result-row ap-row--gis">
      <div class="ip-gis-wrap ap-gis-box">
        <AMapGis :areas="airportCircles" :points="airportPoints" :tracks="sortieTracks" height="100%" />
        <span class="ip-gis-tag">辐射半径 {{ radiusKm }} km · 点击下方架次定位航迹</span>
      </div>
      <ChartPanel :title="`机场日均起降频次统计（半径 ${radiusKm} km）`" :note="`覆盖 ${scopedAirports.length} 座空军基地`" is-chart :accent="ACCENT">
        <EChart :option="chartOption" :height="310" />
      </ChartPanel>
    </div>

    <!-- 第二行：基地起降潮汐分布（按时/按天/按周/按月） + 进近空域评估 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="基地起降潮汐分布" :note="tideNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="起降潮汐时间粒度">
            <button
              v-for="opt in TIDE_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': tideGranularity === opt.value }"
              @click="tideGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="tideOption" :height="265" />
      </ChartPanel>

      <ChartPanel :title="`各空军基地进近空域评估 (${scopedAirports.length})`" note="进近扇区、日均架次与演训运行状态" :accent="ACCENT">
        <el-table :data="scopedAirports" size="small" height="265">
          <el-table-column prop="name" label="基地名称" min-width="148" show-overflow-tooltip />
          <el-table-column prop="icao" label="ICAO" width="84" class-name="mono" />
          <el-table-column prop="sector" label="主进近空域扇区" min-width="156" show-overflow-tooltip />
          <el-table-column label="日均架次" width="102" align="center" class-name="mono">
            <template #default="{ row }">{{ Math.round(row.dailySorties * (radiusKm / 100)) }}</template>
          </el-table-column>
          <el-table-column label="空域状态" width="116" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="row.status === '高频演训' ? 'danger' : 'success'">
                {{ row.status }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </ChartPanel>
    </div>

    <!-- 第三行：典型起降架次明细（全宽表格） -->
    <div class="ip-result-row">
      <ChartPanel :title="`典型起降架次明细 (${scopedSorties.length})`" note="点击「定位航迹」在上方 GIS 地图高亮对应起降路径" :accent="ACCENT">
        <el-table :data="scopedSorties" size="small" max-height="250">
          <el-table-column prop="name" label="目标编队 / 机型" min-width="175" />
          <el-table-column prop="takeoffAirport" label="起飞机场" min-width="150" />
          <el-table-column prop="landingAirport" label="降落机场" min-width="150" />
          <el-table-column prop="takeoffTime" label="起飞时间" width="172" class-name="mono" />
          <el-table-column prop="landingTime" label="降落时间" width="172" class-name="mono" />
          <el-table-column label="操作" width="114" fixed="right" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="focusSortie(row)">
                {{ highlightedSortieId === row.id ? '取消高亮' : '定位航迹' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </ChartPanel>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AMapGis from '../AMapGis.vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import { HOURS, mulberry32 } from '../../data/world.js'
import { AIRPORT_BASES, getTaskAreas } from '../../store/tasks.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries } from '../../utils/chart.js'

const ACCENT = '#38bdf8'
const TIDE_GRANULARITIES = [
  { value: 'hour', label: '按时' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const highlightedSortieId = ref('')
const tideGranularity = ref('hour')
watch(() => props.task?.id, () => {
  highlightedSortieId.value = ''
  tideGranularity.value = 'hour'
})

const SORTIE_ROWS = [
  { id: 's-1', name: 'F-16V #001 (战隼编队)', targetType: '战斗机', takeoffAirport: '本格里尔空军基地', landingAirport: '本格里尔空军基地', takeoffTime: '2026-11-30 08:12', landingTime: '2026-11-30 09:45', path: [[-7.91, 32.13], [-5.2, 33.6], [-2.4, 34.4], [-5.4, 33.5], [-7.91, 32.13]] },
  { id: 's-2', name: '湾流 G550 预警机 #002', targetType: '预警机', takeoffAirport: '拉巴特-萨莱空军基地', landingAirport: '拉巴特-萨莱空军基地', takeoffTime: '2026-11-30 07:40', landingTime: '2026-11-30 11:20', path: [[-6.75, 34.05], [-5.0, 34.3], [-3.2, 34.2], [-5.1, 33.9], [-6.75, 34.05]] },
  { id: 's-3', name: '20F-ECM 电子干扰机 #003', targetType: '电子战飞机', takeoffAirport: '拉巴特-萨莱空军基地', landingAirport: '梅克内斯-巴萨廷基地', takeoffTime: '2026-11-30 08:25', landingTime: '2026-11-30 10:18', path: [[-6.75, 34.05], [-4.8, 32.9], [-2.8, 32.2], [-5.52, 33.88]] },
  { id: 's-4', name: '苍鹭 TP 侦察无人机 #004', targetType: '无人机', takeoffAirport: '乌季达前进机场', landingAirport: '乌季达前进机场', takeoffTime: '2026-11-30 06:55', landingTime: '2026-11-30 12:30', path: [[-1.92, 34.78], [-2.2, 33.9], [-2.5, 33.1], [-1.92, 34.78]] },
  { id: 's-5', name: 'F-5E 虎II 双机 #005', targetType: '战斗机', takeoffAirport: '梅克内斯-巴萨廷基地', landingAirport: '乌季达前进机场', takeoffTime: '2026-11-29 14:15', landingTime: '2026-11-29 15:35', path: [[-5.52, 33.88], [-3.8, 34.3], [-1.92, 34.78]] },
  { id: 's-6', name: '幻影 F1CH #006', targetType: '战斗机', takeoffAirport: '西迪苏利曼基地', landingAirport: '西迪苏利曼基地', takeoffTime: '2026-11-29 10:05', landingTime: '2026-11-29 11:40', path: [[-6.05, 34.23], [-4.1, 34.6], [-3.1, 34.1], [-6.05, 34.23]] },
]

const radiusKm = computed(() => Number(props.task?.params?.radiusKm || 100))

const scopedAirports = computed(() => {
  const names = props.task?.params?.airportNames || []
  if (!names.length) return AIRPORT_BASES
  const set = new Set(names)
  const matched = AIRPORT_BASES.filter((ap) => set.has(ap.name))
  return matched.length ? matched : AIRPORT_BASES
})

const scopedSorties = computed(() => {
  const apSet = new Set(scopedAirports.value.map((a) => a.name))
  const types = props.task?.params?.targetTypes || []
  const rows = SORTIE_ROWS.filter((r) => {
    const hitAp = apSet.has(r.takeoffAirport) || apSet.has(r.landingAirport)
    const hitType = !types.length || types.includes(r.targetType)
    return hitAp && hitType
  })
  return rows.length ? rows : SORTIE_ROWS.filter((r) => apSet.has(r.takeoffAirport) || apSet.has(r.landingAirport))
})

const kpis = computed(() => {
  const dailyTotal = scopedAirports.value.reduce((s, a) => s + Math.round(a.dailySorties * (radiusKm.value / 100)), 0)
  const highFreqCount = scopedAirports.value.filter((a) => a.status === '高频演训').length
  const topAp = [...scopedAirports.value].sort((a, b) => b.dailySorties - a.dailySorties)[0]
  return [
    { label: '纳入分析基地', value: `${scopedAirports.value.length} 座`, note: `高频演训基地 ${highFreqCount} 座`, color: '#38bdf8' },
    { label: '日均起降架次', value: `${dailyTotal} 架次`, note: `辐射半径 ${radiusKm.value} km 统计口径`, color: '#64b8ff' },
    { label: '识别典型航次', value: `${scopedSorties.value.length} 次`, note: '含本场训练与前沿转场架次', color: '#17c7bb' },
    { label: '最活跃枢纽', value: topAp ? topAp.name.replace(/空军基地|基地/, '') : '—', note: topAp ? topAp.sector : '', color: '#ef7777' },
  ]
})

function buildCirclePolygon(lon, lat, rKm) {
  const pts = []
  const dLat = rKm / 111
  const dLon = rKm / (111 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    pts.push([Number((lon + Math.cos(a) * dLon).toFixed(4)), Number((lat + Math.sin(a) * dLat).toFixed(4))])
  }
  return pts
}

const airportCircles = computed(() => [
  ...scopedAirports.value.map((ap) => ({
    name: `${ap.name} (${radiusKm.value}km)`,
    kind: ap.status === '高频演训' ? 'task' : 'normal',
    color: ap.status === '高频演训' ? '#ef7777' : '#38bdf8',
    coords: buildCirclePolygon(ap.lon, ap.lat, radiusKm.value),
  })),
  ...getTaskAreas(props.task),
])

const airportPoints = computed(() =>
  scopedAirports.value.map((ap) => ({
    name: `${ap.name} (${ap.icao})`,
    lon: ap.lon,
    lat: ap.lat,
    kind: 'airport',
    color: '#64b8ff',
    size: 9,
  }))
)

const sortieTracks = computed(() =>
  scopedSorties.value.map((r) => ({
    name: r.name,
    coords: r.path,
    color: highlightedSortieId.value === r.id ? '#ef7777' : '#17c7bb',
    width: highlightedSortieId.value === r.id ? 3.6 : 2,
    opacity: !highlightedSortieId.value || highlightedSortieId.value === r.id ? 0.92 : 0.3,
    dashed: highlightedSortieId.value !== r.id,
  }))
)

const chartOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { left: 118, right: 20, top: 12, bottom: 26 },
  xAxis: { type: 'value', axisLabel: { color: '#8b9cb0', fontSize: 14 }, splitLine: { lineStyle: { color: '#16273d' } } },
  yAxis: {
    type: 'category',
    data: scopedAirports.value.map((a) => a.name.replace(/空军基地/, '基地')).reverse(),
    axisLabel: { color: '#c5d4e4', fontSize: 14 },
    axisLine: { lineStyle: { color: '#243b57' } },
    axisTick: { show: false },
  },
  series: [
    {
      name: '日均起降架次',
      type: 'bar',
      data: scopedAirports.value.map((a) => Math.round(a.dailySorties * (radiusKm.value / 100))).reverse(),
      barMaxWidth: 16,
      itemStyle: { color: '#64b8ff', borderRadius: [0, 3, 3, 0] },
    },
  ],
}))

// 基地起降潮汐多粒度序列（按时 / 按天 / 按周 / 按月）
const tideBundle = computed(() => {
  const rand = mulberry32(20261130)
  const pad = (n) => String(n).padStart(2, '0')
  const baseScale = Math.max(0.35, (scopedAirports.value.length / AIRPORT_BASES.length) * (radiusKm.value / 100))

  const hourDep = HOURS.map((h) => {
    const hr = Number(h)
    const p1 = Math.exp(-((hr - 8) ** 2) / 5) * 32
    const p2 = Math.exp(-((hr - 14) ** 2) / 7) * 20
    return Math.max(1, Math.round((p1 + p2 + rand() * 4) * baseScale))
  })
  const hourArr = HOURS.map((h) => {
    const hr = Number(h)
    const p1 = Math.exp(-((hr - 10.5) ** 2) / 6) * 22
    const p2 = Math.exp(-((hr - 16) ** 2) / 6.5) * 30
    return Math.max(1, Math.round((p1 + p2 + rand() * 4) * baseScale))
  })

  const dayLabels = Array.from({ length: 30 }, (_, i) => `11-${pad(i + 1)}`)
  const dayDep = dayLabels.map((_, i) => {
    const wk = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.65 : 1.05
    return Math.max(4, Math.round((46 + rand() * 26) * wk * baseScale))
  })
  const dayArr = dayDep.map((v) => Math.max(3, Math.round(v * (0.9 + rand() * 0.16))))

  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekDep = weekLabels.map((_, i) => Math.max(24, Math.round((290 + rand() * 88) * (1 + Math.sin(i * 0.5) * 0.16) * baseScale)))
  const weekArr = weekDep.map((v) => Math.max(22, Math.round(v * (0.92 + rand() * 0.1))))

  const monthLabels = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']
  const monthDep = [980, 1120, 1060, 1190, 1260, 1340].map((v) => Math.max(80, Math.round(v * baseScale)))
  const monthArr = monthDep.map((v) => Math.max(75, Math.round(v * (0.94 + rand() * 0.08))))

  return {
    hour: { labels: HOURS, dep: hourDep, arr: hourArr },
    day: { labels: dayLabels, dep: dayDep, arr: dayArr },
    week: { labels: weekLabels, dep: weekDep, arr: weekArr },
    month: { labels: monthLabels, dep: monthDep, arr: monthArr },
  }
})

const tideNote = computed(() => {
  if (tideGranularity.value === 'day') return '按自然日统计近 30 日基地起飞与降落架次'
  if (tideGranularity.value === 'week') return '按自然周统计每周基地起飞与降落架次'
  if (tideGranularity.value === 'month') return '按月统计各月基地起飞与降落架次'
  return '按 00–23 时统计基地起飞与降落潮汐分布'
})

const tideOption = computed(() => {
  const g = tideGranularity.value
  const src = tideBundle.value[g] || tideBundle.value.hour
  const axisOpt = g === 'hour'
    ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }
    : g === 'day'
      ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
      : { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 48 },
    xAxis: catAxis(src.labels, axisOpt),
    yAxis: valAxis('架次'),
    series: [
      barSeries('起飞架次', src.dep, '#38bdf8'),
      barSeries('降落架次', src.arr, '#17c7bb'),
    ],
  }
})

function focusSortie(row) {
  if (highlightedSortieId.value === row.id) {
    highlightedSortieId.value = ''
    return
  }
  highlightedSortieId.value = row.id
  ElMessage.success(`已在地图高亮「${row.name}」起降航迹`)
}
</script>

<style scoped>
.ap-row--gis {
  grid-template-columns: 1.45fr 1fr;
}
.ap-gis-box {
  min-height: 350px;
}
</style>
