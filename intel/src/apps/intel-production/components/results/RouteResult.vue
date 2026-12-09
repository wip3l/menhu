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

    <!-- 航线归口快速筛选条 -->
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

    <!-- 第一行：GIS 空间分布 + 聚类航线清单 -->
    <div class="ip-charts cols-2 ip-result-row rt-row--gis">
      <div class="ip-gis-wrap rt-gis-box">
        <AMapGis :areas="taskAreas" :tracks="routeTracks" :points="airportPoints" height="100%" />
        <span class="ip-gis-tag">点击右侧航线可高亮查看空间走向</span>
      </div>
      <ChartPanel title="聚类航线清单" note="按入航线 / 任务航线 / 出航线归口，点击行高亮对应航线" :accent="ACCENT">
        <el-table
          :data="visibleRoutes"
          height="320"
          size="small"
          highlight-current-row
          @row-click="(r) => (highlightedId = highlightedId === r.id ? '' : r.id)"
        >
          <el-table-column prop="id" label="编号" width="90" class-name="mono" />
          <el-table-column prop="name" label="航线名称" min-width="156" show-overflow-tooltip />
          <el-table-column label="归口" width="110" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="CATEGORY_TAG[row.category]">{{ row.category }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="useCount" label="使用频次" width="102" align="center" class-name="mono" />
        </el-table>
      </ChartPanel>
    </div>

    <!-- 第二行：航线启用频次分布（按时/按天/按周/按月） + 典型航线使用频次对比 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="航线启用频次分布" :note="usageGranNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="ip-gran-switch" role="group" aria-label="航线启用时间粒度">
            <button
              v-for="opt in USAGE_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': usageGranularity === opt.value }"
              @click="usageGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="usageHourOption" :height="265" />
      </ChartPanel>

      <ChartPanel title="典型航线使用频次对比" note="按航线编号对比累计启用航次" is-chart :accent="ACCENT">
        <EChart :option="usageOption" :height="265" />
      </ChartPanel>
    </div>

    <!-- 第三行：各航线主力机型构成（全宽展示避免航线名称挤压） -->
    <div class="ip-result-row">
      <ChartPanel title="各航线主力机型构成" note="展示典型航线上的多目标类型堆叠航次分布" is-chart :accent="ACCENT">
        <EChart :option="usageTypeOption" :height="245" />
      </ChartPanel>
    </div>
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
  mulberry32,
  routeCategory,
} from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { PALETTE, TOOLTIP, GRID, legend, catAxis, valAxis, barSeries } from '../../utils/chart.js'

const ACCENT = '#7e5cf3'
const CATEGORY_TAG = { 入航线: 'primary', 任务航线: 'success', 出航线: 'warning' }
const CATEGORY_COLOR = { 入航线: '#64b8ff', 任务航线: '#17c7bb', 出航线: '#e6b01d' }
const USAGE_GRANULARITIES = [
  { value: 'hour', label: '按时' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const data = routePatternsData()
const categoryFilter = ref('')
const highlightedId = ref('')
const usageGranularity = ref('hour')

watch(() => props.task?.id, () => {
  categoryFilter.value = ''
  highlightedId.value = ''
  usageGranularity.value = 'hour'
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
  { label: '有效连续轨迹', value: `${data.overview.trackCount} 条`, note: '完整轨迹 71% · 首尾缺失 29%', color: '#64b8ff' },
  { label: '关联目标总数', value: `${data.overview.targetCount} 个`, note: `ADS-B 融合航次 ${data.overview.adsbFlights}`, color: '#17c7bb' },
  { label: '累计统计航程', value: data.overview.totalDist, note: `聚类最小航次阈值 ≥ ${props.task?.params?.minSorties || 15}`, color: '#e6b01d' },
])

const taskAreas = computed(() => {
  const list = getTaskAreas(props.task)
  return list.length ? list : TASK_AREAS
})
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

const usageSeriesBundle = computed(() => {
  const rand = mulberry32(20260922)
  const pad = (n) => String(n).padStart(2, '0')
  const scale = Math.max(0.4, Math.min(1.1, visibleRoutes.value.length / Math.max(1, ALL_ROUTE_CATEGORIES.length)))
  const dayLabels = Array.from({ length: 30 }, (_, i) => `09-${pad(i + 1)}`)
  const dayVals = dayLabels.map((_, i) => {
    const wk = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.65 : 1.05
    return Math.max(1, Math.round((8 + rand() * 11) * wk * scale))
  })
  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekVals = weekLabels.map((_, i) => Math.max(5, Math.round((34 + rand() * 22) * (1 + Math.sin(i * 0.5) * 0.18) * scale)))
  const monthLabels = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
  const monthVals = [62, 74, 88, 96, 84, 92].map((v) => Math.max(10, Math.round(v * scale)))
  return {
    day: { labels: dayLabels, values: dayVals },
    week: { labels: weekLabels, values: weekVals },
    month: { labels: monthLabels, values: monthVals },
  }
})

const usageGranNote = computed(() => {
  if (usageGranularity.value === 'day') return '按自然日统计近 30 天航线启用次数'
  if (usageGranularity.value === 'week') return '按自然周统计每周航线启用次数'
  if (usageGranularity.value === 'month') return '按月统计各月航线启用次数'
  return '按 00–23 时统计航线启用频次分布'
})

const usageHourOption = computed(() => {
  const g = usageGranularity.value
  let xLabels = HOURS
  let vals = data.routeUsage.hourMain
  let axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }
  if (g === 'day') {
    xLabels = usageSeriesBundle.value.day.labels
    vals = usageSeriesBundle.value.day.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
  } else if (g === 'week') {
    xLabels = usageSeriesBundle.value.week.labels
    vals = usageSeriesBundle.value.week.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  } else if (g === 'month') {
    xLabels = usageSeriesBundle.value.month.labels
    vals = usageSeriesBundle.value.month.values
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  }
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, left: 46 },
    xAxis: catAxis(xLabels, axisOpt),
    yAxis: valAxis('使用次数'),
    series: [barSeries('航线启用次数', vals, '#64b8ff')],
  }
})

const usageOption = computed(() => {
  const list = visibleRoutes.value.length ? visibleRoutes.value.slice(0, 10) : ROUTES
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID, bottom: 42 },
    xAxis: catAxis(list.map((r) => r.id), { axisLabel: { color: '#8b9cb0', fontSize: 14 } }),
    yAxis: valAxis('使用次数'),
    series: [barSeries('使用频次', list.map((r) => r.useCount), ACCENT)],
  }
})

const usageTypeOption = computed(() => {
  const ts = data.routeUsage.typeStack
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, bottom: 42 },
    xAxis: catAxis(ts.routes, { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }),
    yAxis: valAxis('使用次数'),
    series: ts.types.map((tp, i) => ({
      name: tp,
      type: 'bar',
      stack: 'total',
      data: ts.data.map((d) => d[i]),
      itemStyle: { color: PALETTE[i % PALETTE.length] },
      barMaxWidth: 32,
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
  flex-shrink: 0;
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
  font-size: 14px;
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
.rt-row--gis {
  grid-template-columns: 1.55fr 1fr;
}
.rt-gis-box {
  min-height: 365px;
}
</style>
