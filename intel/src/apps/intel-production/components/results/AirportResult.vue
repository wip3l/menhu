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

    <!-- GIS 辐射圈态势 + 潮汐统计 -->
    <div class="ip-charts cols-2" style="grid-template-columns: 1.45fr 1fr">
      <div class="ip-gis-wrap" style="min-height: 320px">
        <AMapGis :areas="airportCircles" :points="airportPoints" :tracks="sortieTracks" height="100%" />
        <span class="ip-gis-tag">辐射半径 {{ radiusKm }} km · 点击下方架次定位航迹</span>
      </div>
      <ChartPanel :title="`机场日均起降频次统计（半径 ${radiusKm} km）`" :note="`覆盖 ${scopedAirports.length} 座空军基地`" is-chart :accent="ACCENT">
        <EChart :option="chartOption" :height="290" />
      </ChartPanel>
    </div>

    <!-- 起降明细与进近空域 -->
    <el-tabs v-model="tab" class="ip-result-tabs" style="flex: 0 0 auto">
      <el-tab-pane :label="`典型起降架次 (${scopedSorties.length})`" name="sorties">
        <ChartPanel title="起降架次明细" note="点击「定位航迹」在上方 GIS 地图高亮对应起降路径" :accent="ACCENT">
          <el-table :data="scopedSorties" size="small" max-height="240">
            <el-table-column prop="name" label="目标编队 / 机型" min-width="175" />
            <el-table-column prop="takeoffAirport" label="起飞机场" min-width="150" />
            <el-table-column prop="landingAirport" label="降落机场" min-width="150" />
            <el-table-column prop="takeoffTime" label="起飞时间" width="142" class-name="mono" />
            <el-table-column prop="landingTime" label="降落时间" width="142" class-name="mono" />
            <el-table-column label="操作" width="94" fixed="right" align="center">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="focusSortie(row)">
                  {{ highlightedSortieId === row.id ? '取消高亮' : '定位航迹' }}
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </ChartPanel>
      </el-tab-pane>

      <el-tab-pane :label="`进近空域评估 (${scopedAirports.length})`" name="approach">
        <ChartPanel title="各空军基地进近扇区与演训状态" :accent="ACCENT">
          <el-table :data="scopedAirports" size="small" max-height="240">
            <el-table-column prop="name" label="基地名称" min-width="165" />
            <el-table-column prop="icao" label="ICAO" width="84" class-name="mono" />
            <el-table-column prop="sector" label="主进近空域扇区" min-width="175" />
            <el-table-column label="日均架次" width="92" align="center" class-name="mono">
              <template #default="{ row }">{{ Math.round(row.dailySorties * (radiusKm / 100)) }}</template>
            </el-table-column>
            <el-table-column prop="fleet" label="常驻主力机型" min-width="200" show-overflow-tooltip />
            <el-table-column label="空域状态" width="102" align="center">
              <template #default="{ row }">
                <el-tag size="small" effect="plain" :type="row.status === '高频演训' ? 'danger' : 'success'">
                  {{ row.status }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </ChartPanel>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AMapGis from '../AMapGis.vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import { AIRPORT_BASES } from '../../store/tasks.js'
import { TOOLTIP } from '../../utils/chart.js'

const ACCENT = '#38bdf8'
const props = defineProps({
  task: { type: Object, required: true },
})

const tab = ref('sorties')
const highlightedSortieId = ref('')
watch(() => props.task?.id, () => {
  tab.value = 'sorties'
  highlightedSortieId.value = ''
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

const airportCircles = computed(() =>
  scopedAirports.value.map((ap) => ({
    name: `${ap.name} (${radiusKm.value}km)`,
    kind: ap.status === '高频演训' ? 'task' : 'normal',
    color: ap.status === '高频演训' ? '#ef7777' : '#38bdf8',
    coords: buildCirclePolygon(ap.lon, ap.lat, radiusKm.value),
  }))
)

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
  xAxis: { type: 'value', axisLabel: { color: '#8b9cb0', fontSize: 11 }, splitLine: { lineStyle: { color: '#16273d' } } },
  yAxis: {
    type: 'category',
    data: scopedAirports.value.map((a) => a.name.replace(/空军基地/, '基地')).reverse(),
    axisLabel: { color: '#c5d4e4', fontSize: 11 },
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

function focusSortie(row) {
  if (highlightedSortieId.value === row.id) {
    highlightedSortieId.value = ''
    return
  }
  highlightedSortieId.value = row.id
  ElMessage.success(`已在地图高亮「${row.name}」起降航迹`)
}
</script>
