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
      <!-- 1. 主要航线聚类与空间分布 -->
      <el-tab-pane label="主要航线生成与空间分布" name="routes">
        <div class="rt-cat-bar">
          <button
            type="button"
            class="rt-cat-btn"
            :class="{ 'is-active': !categoryFilter }"
            @click="categoryFilter = ''"
          >
            全部航线 <b>{{ taskScopedRoutes.length }}</b>
          </button>
          <button
            v-for="s in categoryStats"
            :key="s.key"
            type="button"
            class="rt-cat-btn"
            :class="{ 'is-active': categoryFilter === s.key }"
            @click="categoryFilter = categoryFilter === s.key ? '' : s.key"
          >
            <i class="rt-dot" :style="{ background: CATEGORY_COLOR[s.key] }"></i>
            {{ s.key }} <b>{{ s.count }}</b>
          </button>
        </div>

        <div class="ip-charts cols-2" style="grid-template-columns: 1.6fr 1fr">
          <div class="ip-gis-wrap" style="min-height: 400px">
            <AMapGis :areas="taskAreas" :tracks="routeTracks" :points="airportPoints" height="100%" />
            <span class="ip-gis-tag">点击右侧航线可高亮查看空间走向</span>
          </div>
          <ChartPanel title="聚类航线清单" note="按入航线 / 任务航线 / 出航线归口" :accent="ACCENT">
            <el-table
              :data="visibleRoutes"
              height="310"
              size="small"
              highlight-current-row
              @row-click="(r) => (highlightedId = highlightedId === r.id ? '' : r.id)"
            >
              <el-table-column prop="id" label="编号" width="68" class-name="mono" />
              <el-table-column prop="name" label="航线名称" min-width="145" show-overflow-tooltip />
              <el-table-column label="归口" width="82" align="center">
                <template #default="{ row }">
                  <el-tag size="small" effect="plain" :type="CATEGORY_TAG[row.category]">{{ row.category }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="useCount" label="使用频次" width="80" align="center" class-name="mono" />
            </el-table>
            <p class="ip-conclusion" style="margin-top: 10px">
              共提取符合条件的典型航线 {{ taskScopedRoutes.length }} 条（入航线 {{ categoryCount['入航线'] || 0 }}、任务航线 {{ categoryCount['任务航线'] || 0 }}、出航线 {{ categoryCount['出航线'] || 0 }}），入航线与出航线形成稳定的基地—任务区往返走廊。
            </p>
          </ChartPanel>
        </div>
      </el-tab-pane>

      <!-- 2. 航线使用规律 -->
      <el-tab-pane label="航线使用规律" name="usage">
        <div class="ip-charts cols-2">
          <ChartPanel title="典型航线使用频次对比" is-chart :accent="ACCENT">
            <EChart :option="usageOption" :height="265" />
          </ChartPanel>
          <ChartPanel title="航线启用时段分布（00–23时）" is-chart :accent="ACCENT">
            <EChart :option="usageHourOption" :height="265" />
          </ChartPanel>
          <ChartPanel title="各航线主力机型构成" is-chart :accent="ACCENT">
            <EChart :option="usageTypeOption" :height="255" />
          </ChartPanel>
          <ChartPanel title="航线使用规律研判摘要" :accent="ACCENT">
            <p class="ip-conclusion">
              1. 主力通道 RT-01（卡萨布兰卡—A1）与 RT-03（乌季达—B1）使用频次居首，承担超过 52% 的任务进出流量；
              2. 高峰出动窗口集中在 08:00–11:00 与 14:00–16:00，与时间规律分析结果高度一致；
              3. 战斗机与电子战飞机主要依托入/出航线高空快穿，无人机则多在任务区内形成长航时往返扫描航路。
            </p>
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
import AMapGis from '../AMapGis.vue'
import { routePatternsData } from '../../data/analyses.js'
import {
  AIRPORTS,
  ALL_ROUTE_CATEGORIES,
  HOURS,
  ROUTES,
  ROUTE_CATEGORIES,
  TASK_AREAS,
  routeCategory,
} from '../../data/world.js'
import { PALETTE, TOOLTIP, GRID, legend, catAxis, valAxis, barSeries } from '../../utils/chart.js'

const ACCENT = '#7e5cf3'
const CATEGORY_TAG = { 入航线: 'primary', 任务航线: 'success', 出航线: 'warning' }
const CATEGORY_COLOR = { 入航线: '#64b8ff', 任务航线: '#17c7bb', 出航线: '#e6b01d' }

const props = defineProps({
  task: { type: Object, required: true },
})

const data = routePatternsData()
const tab = ref('routes')
const categoryFilter = ref('')
const highlightedId = ref('')

watch(() => props.task?.id, () => {
  tab.value = 'routes'
  categoryFilter.value = ''
  highlightedId.value = ''
})

const taskScopedRoutes = computed(() => {
  const p = props.task?.params || {}
  const allowedCats = p.routeCategories?.length ? new Set(p.routeCategories) : new Set(ROUTE_CATEGORIES)
  const minSorties = Number(p.minSorties || 0)
  const areaIds = p.areaIds || []
  return ALL_ROUTE_CATEGORIES.map((r) => ({ ...r, category: routeCategory(r.kind) })).filter((r) => {
    if (!allowedCats.has(r.category)) return false
    if (minSorties > 0 && r.useCount < minSorties) return false
    if (areaIds.length && r.from && r.to) {
      const hitArea = areaIds.includes(r.from) || areaIds.includes(r.to) || areaIds.includes(r.areaId)
      // 若任务限定了区域，优先展示命中的航线；若未命中则保留全部避免空表
      if (!hitArea && areaIds.some((id) => ALL_ROUTE_CATEGORIES.some((x) => x.from === id || x.to === id || x.areaId === id))) {
        return false
      }
    }
    return true
  })
})

const visibleRoutes = computed(() =>
  categoryFilter.value ? taskScopedRoutes.value.filter((r) => r.category === categoryFilter.value) : taskScopedRoutes.value
)

const categoryCount = computed(() => {
  const acc = {}
  for (const r of taskScopedRoutes.value) acc[r.category] = (acc[r.category] || 0) + 1
  return acc
})

const categoryStats = computed(() =>
  ROUTE_CATEGORIES.filter((c) => !props.task?.params?.routeCategories?.length || props.task.params.routeCategories.includes(c)).map(
    (c) => ({ key: c, count: categoryCount.value[c] || 0 })
  )
)

const kpis = computed(() => [
  { label: '聚类典型航线', value: `${taskScopedRoutes.value.length} 条`, note: `入 ${categoryCount.value['入航线'] || 0} / 任务 ${categoryCount.value['任务航线'] || 0} / 出 ${categoryCount.value['出航线'] || 0}`, color: '#7e5cf3' },
  { label: '有效连续轨迹', value: `${data.overview.trackCount} 条`, note: data.overview.integrity, color: '#64b8ff' },
  { label: '关联目标总数', value: `${data.overview.targetCount} 个`, note: `ADS-B 融合航次 ${data.overview.adsbFlights}`, color: '#17c7bb' },
  { label: '累计统计航程', value: data.overview.totalDist, note: `聚类最小航次阈值 ≥ ${props.task?.params?.minSorties || 15}`, color: '#e6b01d' },
])

const taskAreas = TASK_AREAS
const airportPoints = AIRPORTS.slice(0, 8).map((a) => ({ name: a.name.replace(/空军基地.*$/, ''), lon: a.lon, lat: a.lat, kind: 'airport' }))

const routeTracks = computed(() =>
  visibleRoutes.value.map((r) => {
    const isHl = highlightedId.value === r.id
    return {
      name: r.name,
      coords: r.coords,
      color: isHl ? '#ef7777' : CATEGORY_COLOR[r.category] || r.color,
      width: isHl ? 4 : r.category === '任务航线' ? 1.8 : 2.2,
      opacity: !highlightedId.value || isHl ? 0.92 : 0.3,
      dashed: r.category === '任务航线' && !isHl,
      zIndex: isHl ? 65 : 42,
      inLegend: true,
    }
  })
)

const usageOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, bottom: 56 },
  xAxis: catAxis(ROUTES.map((r) => r.id), { axisLabel: { color: '#8b9cb0', fontSize: 11 } }),
  yAxis: valAxis('使用次数'),
  series: [barSeries('使用频次', ROUTES.map((r) => r.useCount), ACCENT)],
}))

const usageHourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 1 } }),
  yAxis: valAxis('使用次数'),
  series: [barSeries('航线启用次数', data.routeUsage.hourMain, '#64b8ff')],
}))

const usageTypeOption = computed(() => {
  const ts = data.routeUsage.typeStack
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, bottom: 56 },
    xAxis: catAxis(ts.routes, { axisLabel: { color: '#8b9cb0', fontSize: 11 } }),
    yAxis: valAxis('使用次数'),
    series: ts.types.map((tp, i) => ({
      name: tp,
      type: 'bar',
      stack: 'total',
      data: ts.data.map((d) => d[i]),
      itemStyle: { color: PALETTE[i % PALETTE.length] },
      barMaxWidth: 28,
    })),
  }
})
</script>

<style scoped>
.rt-cat-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.rt-cat-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border: 1px solid #1c3551;
  border-radius: 4px;
  background: #0d1b2c;
  color: #9fb4ca;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.16s, background 0.16s, color 0.16s;
}
.rt-cat-btn b {
  font-family: Consolas, monospace;
  color: #e2ecf5;
}
.rt-cat-btn.is-active {
  border-color: #64b8ff;
  background: rgba(100, 184, 255, 0.14);
  color: #ebf4fe;
}
.rt-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
</style>
