<template>
  <section class="ip-page ip-fluid" style="display: flex; flex-direction: column; gap: 12px; padding: 14px; overflow: auto">
    <div class="ip-toolbar" style="margin-bottom: 0">
      <div class="ip-toolbar-title">
        <i class="iconfont icon-trajectory" style="color: #38bdf8; font-size: 20px"></i>
        <span>起降分析与进近空域研判</span>
      </div>
      <div class="ip-toolbar-spacer"></div>
      <div class="ip-toolbar-actions" style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
        <el-date-picker
          v-model="timeRange"
          type="daterange"
          size="small"
          range-separator="~"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          style="width: 240px"
        />
        <span style="font-size: 14px; color: #9ec5ea">机场辐射半径 (km)：</span>
        <el-input-number v-model="radiusKm" :min="20" :max="250" :step="10" size="small" style="width: 110px" />
        <el-button size="small" type="primary" @click="applyAnalysis">重新分析</el-button>
        <ResultExportBar
          module="airportOps"
          :summary="`9座机场 ${radiusKm}km 辐射圈内累计识别 ${sortieRows.length} 次典型起降架次`"
        />
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1.45fr 1fr; gap: 12px; min-height: 330px">
      <div style="border: 1px solid #1f3652; border-radius: 8px; overflow: hidden; min-height: 330px">
        <AMapGis :areas="airportCircles" :points="airportPoints" :tracks="sortieTracks" height="100%" />
      </div>
      <div style="background: #0d1a2c; border: 1px solid #1f3652; border-radius: 8px; padding: 12px; display: flex; flex-direction: column">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
          <strong style="font-size: 14px; color: #e6f2ff">机场起降潮汐与进近频次统计（半径 {{ radiusKm }} km）</strong>
          <el-tag size="small" type="primary">9 座空军基地</el-tag>
        </div>
        <EChart :option="chartOption" style="height: 280px" />
      </div>
    </div>

    <div style="background: #0d1a2c; border: 1px solid #1f3652; border-radius: 8px; padding: 12px">
      <el-tabs v-model="activeTab">
        <el-tab-pane :label="`起降分析 (${filteredSorties.length})`" name="sorties">
          <div style="display: flex; gap: 10px; margin-bottom: 10px">
            <el-input v-model="keyword" size="small" placeholder="搜索目标名称 / 起降机场" clearable style="width: 260px" />
            <el-select v-model="selectedAirport" size="small" style="width: 220px">
              <el-option label="全部机场 (9)" value="全部" />
              <el-option v-for="ap in AIRPORTS" :key="ap.icao" :label="`${ap.name} (${ap.icao})`" :value="ap.name" />
            </el-select>
          </div>
          <el-table :data="filteredSorties" size="small" border stripe max-height="260">
            <el-table-column prop="name" label="名称" width="180" />
            <el-table-column prop="takeoffAirport" label="起飞机场" width="165" />
            <el-table-column prop="landingAirport" label="降落机场" width="165" />
            <el-table-column prop="takeoffTime" label="起飞时间" width="172" />
            <el-table-column prop="landingTime" label="降落时间" width="172" />
            <el-table-column prop="takeoffCoord" label="起飞经纬度" width="168" />
            <el-table-column prop="landingCoord" label="降落经纬度" width="168" />
            <el-table-column label="操作" width="114" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="focusSortie(row)">定位航迹</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="进近空域 (9)" name="approach">
          <el-table :data="AIRPORTS" size="small" border stripe max-height="270">
            <el-table-column prop="name" label="机场名称" width="185" />
            <el-table-column prop="icao" label="ICAO" width="85" />
            <el-table-column label="当前辐射半径" width="134">
              <template #default>{{ radiusKm }} km</template>
            </el-table-column>
            <el-table-column prop="sector" label="主进近空域扇区" width="176" />
            <el-table-column prop="dailySorties" label="日均起降架次" width="150" sortable />
            <el-table-column prop="fleet" label="常驻主力机型" min-width="200" />
            <el-table-column prop="status" label="空域异常状态" width="138">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === '高频演训' ? 'danger' : 'success'">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import EChart from '@/apps/intel-production/components/EChart.vue'
import ResultExportBar from '@/apps/intel-production/components/ResultExportBar.vue'

const timeRange = ref(['2026-09-01', '2026-11-30'])
const radiusKm = ref(100)
const activeTab = ref('sorties')
const keyword = ref('')
const selectedAirport = ref('全部')
const highlightedSortieId = ref('')

const AIRPORTS = [
  { name: '本格里尔空军基地', icao: 'GMFM', lon: -7.91, lat: 32.13, sector: '040°~115° 东北向进离场', dailySorties: 24, fleet: 'F-16V Block 70/72、F-16CJ Blk 52', status: '高频演训' },
  { name: '拉巴特-萨莱空军基地', icao: 'GMME', lon: -6.75, lat: 34.05, sector: '270°~035° 西北近海扇区', dailySorties: 19, fleet: '湾流 G550 预警机、20F-ECM 电子干扰机', status: '高频演训' },
  { name: '梅克内斯-巴萨廷基地', icao: 'GMFM2', lon: -5.52, lat: 33.88, sector: '060°~140° 东向边境通道', dailySorties: 16, fleet: 'F-5E 虎II、C-130H 运输机', status: '常态运行' },
  { name: '西迪苏利曼基地', icao: 'GMSL', lon: -6.05, lat: 34.23, sector: '030°~110° 东北向', dailySorties: 12, fleet: '幻影 F1CH 战斗机', status: '常态运行' },
  { name: '乌季达前进机场', icao: 'GMFO', lon: -1.92, lat: 34.78, sector: '120°~210° 东南部边境扇区', dailySorties: 14, fleet: '苍鹭 TP 侦察无人机、前沿轮驻战机', status: '高频演训' },
  { name: '盖尼特拉空军基地', icao: 'GMMY', lon: -6.60, lat: 34.30, sector: '290°~020° 滨海巡逻扇区', dailySorties: 11, fleet: '侦察无人机、海上巡逻机', status: '常态运行' },
  { name: '马拉喀什基地', icao: 'GMMX', lon: -8.04, lat: 31.61, sector: '080°~150° 东向转场', dailySorties: 9, fleet: '教练机、后勤支援运输机', status: '常态运行' },
  { name: '卡萨布兰卡基地', icao: 'GMMN', lon: -7.59, lat: 33.37, sector: '240°~330° 大西洋扇区', dailySorties: 8, fleet: '战略运输与加油支援', status: '常态运行' },
  { name: '阿加迪尔前进基地', icao: 'GMAD', lon: -9.41, lat: 30.32, sector: '130°~220° 南向扇区', dailySorties: 7, fleet: '轻型巡逻机、直升机', status: '常态运行' },
]

const sortieRows = [
  { id: 's-1', name: 'F-16V #001 (战隼编队)', takeoffAirport: '本格里尔空军基地', landingAirport: '本格里尔空军基地', takeoffTime: '2026-11-30 08:12', landingTime: '2026-11-30 09:45', takeoffCoord: '-7.91, 32.13', landingCoord: '-7.91, 32.13', path: [[-7.91, 32.13], [-5.2, 33.6], [-2.4, 34.4], [-5.4, 33.5], [-7.91, 32.13]] },
  { id: 's-2', name: '湾流 G550 预警机 #002', takeoffAirport: '拉巴特-萨莱空军基地', landingAirport: '拉巴特-萨莱空军基地', takeoffTime: '2026-11-30 07:40', landingTime: '2026-11-30 11:20', takeoffCoord: '-6.75, 34.05', landingCoord: '-6.75, 34.05', path: [[-6.75, 34.05], [-5.0, 34.3], [-3.2, 34.2], [-5.1, 33.9], [-6.75, 34.05]] },
  { id: 's-3', name: '20F-ECM 电子干扰机 #003', takeoffAirport: '拉巴特-萨莱空军基地', landingAirport: '梅克内斯-巴萨廷基地', takeoffTime: '2026-11-30 08:25', landingTime: '2026-11-30 10:18', takeoffCoord: '-6.75, 34.05', landingCoord: '-5.52, 33.88', path: [[-6.75, 34.05], [-4.8, 32.9], [-2.8, 32.2], [-5.52, 33.88]] },
  { id: 's-4', name: '苍鹭 TP 侦察无人机 #004', takeoffAirport: '乌季达前进机场', landingAirport: '乌季达前进机场', takeoffTime: '2026-11-30 06:55', landingTime: '2026-11-30 12:30', takeoffCoord: '-1.92, 34.78', landingCoord: '-1.92, 34.78', path: [[-1.92, 34.78], [-2.2, 33.9], [-2.5, 33.1], [-1.92, 34.78]] },
  { id: 's-5', name: 'F-5E 虎II 双机 #005', takeoffAirport: '梅克内斯-巴萨廷基地', landingAirport: '乌季达前进机场', takeoffTime: '2026-11-29 14:15', landingTime: '2026-11-29 15:35', takeoffCoord: '-5.52, 33.88', landingCoord: '-1.92, 34.78', path: [[-5.52, 33.88], [-3.8, 34.3], [-1.92, 34.78]] },
  { id: 's-6', name: '幻影 F1CH #006', takeoffAirport: '西迪苏利曼基地', landingAirport: '西迪苏利曼基地', takeoffTime: '2026-11-29 10:05', landingTime: '2026-11-29 11:40', takeoffCoord: '-6.05, 34.23', landingCoord: '-6.05, 34.23', path: [[-6.05, 34.23], [-4.1, 34.6], [-3.1, 34.1], [-6.05, 34.23]] },
]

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
  AIRPORTS.map((ap) => ({
    name: `${ap.name} (${radiusKm.value}km)`,
    kind: ap.status === '高频演训' ? 'task' : 'normal',
    color: ap.status === '高频演训' ? '#ff6477' : '#38bdf8',
    coords: buildCirclePolygon(ap.lon, ap.lat, radiusKm.value),
  }))
)

const airportPoints = computed(() =>
  AIRPORTS.map((ap) => ({
    name: `${ap.name} (${ap.icao})`,
    lon: ap.lon,
    lat: ap.lat,
    kind: 'airport',
    color: '#64b8ff',
    size: 10,
  }))
)

const filteredSorties = computed(() =>
  sortieRows.filter((r) => {
    const matchAp =
      selectedAirport.value === '全部' ||
      r.takeoffAirport === selectedAirport.value ||
      r.landingAirport === selectedAirport.value
    const kw = keyword.value.trim().toLowerCase()
    return matchAp && (!kw || r.name.toLowerCase().includes(kw) || r.takeoffAirport.toLowerCase().includes(kw))
  })
)

const sortieTracks = computed(() =>
  filteredSorties.value.map((r) => ({
    name: r.name,
    coords: r.path,
    color: highlightedSortieId.value === r.id ? '#ff6477' : '#2bd4a7',
    width: highlightedSortieId.value === r.id ? 3.5 : 2,
    dashed: highlightedSortieId.value !== r.id,
  }))
)

const chartOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 120, right: 20, top: 14, bottom: 24 },
  xAxis: { type: 'value', axisLabel: { color: '#9bb4cc' }, splitLine: { lineStyle: { color: '#172940' } } },
  yAxis: { type: 'category', data: AIRPORTS.map((a) => a.name).reverse(), axisLabel: { color: '#cfe4f9', fontSize: 14 } },
  series: [
    {
      name: '日均起降架次',
      type: 'bar',
      data: AIRPORTS.map((a) => Math.round(a.dailySorties * (radiusKm.value / 100))).reverse(),
      barWidth: 13,
      itemStyle: { color: '#64b8ff', borderRadius: [0, 4, 4, 0] },
    },
  ],
}))

function focusSortie(row) {
  highlightedSortieId.value = row.id
  ElMessage.success(`已在地图高亮「${row.name}」起降航迹`)
}

function applyAnalysis() {
  ElMessage.success(`已按辐射半径 ${radiusKm.value} km 重算 9 座机场起降与进近空域统计`)
}
</script>

<style scoped>
:deep(.el-table) {
  --el-table-bg-color: #0d1a2c;
  --el-table-tr-bg-color: #0d1a2c;
  --el-table-header-bg-color: #10233a;
  --el-table-row-hover-bg-color: #142a44;
  --el-table-border-color: #1c314b;
  --el-table-text-color: #d6e4f2;
  --el-table-header-text-color: #9ec5ea;
  background-color: #0d1a2c;
  color: #d6e4f2;
}
:deep(.el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell) {
  background: #102035;
}
</style>
