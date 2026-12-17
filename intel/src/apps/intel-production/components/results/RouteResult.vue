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
        <template v-if="publishedVisibleCount > 0" #extra>
          <a
            class="rt-kb-summary-link"
            href="../#/tools/domain-knowledge?type=main_route"
            target="_blank"
            rel="noopener noreferrer"
            title="前往情报知识库查看已入库主航线"
          >
            <i class="rt-pub-dot"></i>已入库 {{ publishedVisibleCount }} 条 ↗
          </a>
        </template>
        <el-table
          :data="visibleRoutes"
          height="320"
          size="small"
          highlight-current-row
          @row-click="(r) => (highlightedId = highlightedId === r.id ? '' : r.id)"
        >
          <el-table-column prop="id" label="编号" width="84" class-name="mono" />
          <el-table-column prop="name" label="航线名称" min-width="150" show-overflow-tooltip />
          <el-table-column label="归口" width="102" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="CATEGORY_TAG[row.category]">{{ row.category }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="relatedAreaName" label="关联区域" min-width="114" show-overflow-tooltip />
          <el-table-column prop="useCount" label="使用频次" width="92" align="center" class-name="mono" />
          <el-table-column label="操作" width="136" align="center" fixed="right">
            <template #default="{ row }">
              <div v-if="publishedByCode[row.id]" class="rt-row-ops">
                <span
                  class="rt-pub-state"
                  :title="`已于 ${publishedByCode[row.id].publishedAt} 发布入情报知识库`"
                >
                  <i class="rt-pub-dot"></i>已入库
                </span>
                <el-button link type="primary" size="small" @click.stop="openPublishDialog(row)">
                  更新
                </el-button>
              </div>
              <el-button
                v-else
                link
                type="primary"
                size="small"
                @click.stop="openPublishDialog(row)"
              >
                发布入知识库
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </ChartPanel>
    </div>

    <!-- 发布入情报知识库确认弹窗 -->
    <el-dialog
      v-model="publishDialogVisible"
      :title="isUpdatingPublished ? '更新知识库主航线记录' : '发布主航线入知识库'"
      width="500px"
      append-to-body
    >
      <div v-if="publishingRoute" class="rt-pub-dialog">
        <div class="rt-pub-head">
          <div class="rt-pub-head-main">
            <span class="rt-pub-code mono">{{ publishingRoute.id }}</span>
            <el-tag size="small" effect="plain" :type="CATEGORY_TAG[publishForm.category]">{{ publishForm.category }}</el-tag>
            <span class="rt-pub-meta mono">频次 {{ publishingRoute.useCount }} 次</span>
            <span v-if="publishingRoute.distance" class="rt-pub-meta mono">约 {{ publishingRoute.distance }} km</span>
          </div>
          <small class="rt-pub-task">来源任务：{{ task?.name || '主要航线分析' }}</small>
        </div>

        <div class="rt-pub-hint">
          确认发布后，该聚类航线将作为<strong>「主航线」</strong>对象写入情报知识库并同步至共享主航线库，支持在知识库中查看专业视图与关联分析任务。
        </div>

        <div class="rt-pub-form">
          <label class="span-2">
            <span>主航线名称</span>
            <el-input v-model="publishForm.name" size="small" maxlength="60" placeholder="请输入入库主航线名称" />
          </label>
          <label>
            <span>航线归口</span>
            <el-select v-model="publishForm.category" size="small" style="width: 100%">
              <el-option v-for="cat in ROUTE_CATEGORIES" :key="cat" :label="cat" :value="cat" />
            </el-select>
          </label>
          <label>
            <span>关联区域</span>
            <el-select
              v-model="publishForm.relatedAreaName"
              size="small"
              filterable
              allow-create
              default-first-option
              style="width: 100%"
              placeholder="请选择或输入关联区域"
            >
              <el-option v-for="area in areaSelectOptions" :key="area.id" :label="area.name" :value="area.name" />
            </el-select>
          </label>
          <label class="span-2">
            <span>入库说明 / 研判备注</span>
            <el-input
              v-model="publishForm.note"
              type="textarea"
              :rows="3"
              maxlength="240"
              placeholder="简述该主航线的空间走向、关联空域与使用规律"
            />
          </label>
        </div>
      </div>

      <template #footer>
        <div class="rt-pub-footer">
          <a
            v-if="isUpdatingPublished"
            class="rt-kb-link"
            href="../#/tools/domain-knowledge?type=main_route"
            target="_blank"
            rel="noopener noreferrer"
          >
            前往情报知识库查看 ↗
          </a>
          <span v-else></span>
          <div class="rt-pub-footer-btns">
            <el-button size="small" @click="publishDialogVisible = false">取消</el-button>
            <el-button
              size="small"
              type="primary"
              :disabled="!publishForm.name.trim()"
              @click="confirmPublishToKb"
            >
              {{ isUpdatingPublished ? '确认更新知识库' : '确认发布入知识库' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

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
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import AMapGis from '../AMapGis.vue'
import { routePatternsData } from '../../data/analyses.js'
import {
  AIRPORTS,
  ALL_ROUTE_CATEGORIES,
  AREAS,
  HOURS,
  ROUTES,
  ROUTE_CATEGORIES,
  TASK_AREAS,
  airportById,
  areaById,
  mulberry32,
  routeCategory,
} from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { PALETTE, TOOLTIP, GRID, legend, catAxis, valAxis, barSeries } from '../../utils/chart.js'
import {
  STORAGE_KEYS,
  getPublishedKnowledgeRoutes,
  publishRouteToKnowledgeBase,
} from '../../../../../../src/shared/ew-knowledge-bridge.js'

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

const taskAreas = computed(() => {
  const list = getTaskAreas(props.task)
  return list.length ? list : TASK_AREAS
})

const areaSelectOptions = computed(() => {
  const map = new Map()
  for (const a of [...taskAreas.value, ...AREAS]) {
    if (a?.id && !map.has(a.id)) map.set(a.id, { id: a.id, name: a.name })
  }
  return [...map.values()]
})

const resolveRouteArea = (r) => {
  const candidates = [r.areaId, r.to, r.from].filter(Boolean)
  for (const id of candidates) {
    const fromTask = taskAreas.value.find((a) => a.id === id)
    if (fromTask) return { id: fromTask.id, name: fromTask.name }
    const fromWorld = areaById(id)
    if (fromWorld) return { id: fromWorld.id, name: fromWorld.name }
  }
  return { id: '', name: '—' }
}

const taskScopedRoutes = computed(() => {
  const p = props.task?.params || {}
  const allowedCats = p.routeCategories?.length ? new Set(p.routeCategories) : new Set(ROUTE_CATEGORIES)
  const minSorties = Number(p.minSorties || 0)
  const areaIds = p.areaIds || []
  return ALL_ROUTE_CATEGORIES.map((r) => {
    const area = resolveRouteArea(r)
    return {
      ...r,
      category: routeCategory(r.kind),
      relatedAreaId: area.id,
      relatedAreaName: area.name,
      originName: airportById(r.from)?.name || areaById(r.from)?.name || '',
      destinationName: airportById(r.to)?.name || areaById(r.to)?.name || '',
    }
  }).filter((r) => {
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

// ---------- 发布入情报知识库状态与交互 ----------
const publishedRoutes = ref(getPublishedKnowledgeRoutes())
const refreshPublishedRoutes = () => {
  publishedRoutes.value = getPublishedKnowledgeRoutes()
}
const onStorageSync = (e) => {
  if (e.key === null || e.key === STORAGE_KEYS.KB_PUBLISHED_ROUTES) refreshPublishedRoutes()
}
onMounted(() => window.addEventListener('storage', onStorageSync))
onBeforeUnmount(() => window.removeEventListener('storage', onStorageSync))

const publishedByCode = computed(() => {
  const map = {}
  for (const item of publishedRoutes.value) {
    if (item?.routeCode) map[item.routeCode] = item
  }
  return map
})

const publishedVisibleCount = computed(() =>
  visibleRoutes.value.filter((r) => Boolean(publishedByCode.value[r.id])).length
)

const publishDialogVisible = ref(false)
const publishingRoute = ref(null)
const publishForm = reactive({
  name: '',
  category: '入航线',
  relatedAreaName: '',
  note: '',
})

const isUpdatingPublished = computed(() =>
  Boolean(publishingRoute.value && publishedByCode.value[publishingRoute.value.id])
)

const openPublishDialog = (row) => {
  publishingRoute.value = row
  const existing = publishedByCode.value[row.id]
  publishForm.name = existing?.name || row.name
  publishForm.category = existing?.category || row.category
  publishForm.relatedAreaName =
    (existing?.relatedAreaName && existing.relatedAreaName !== '—' ? existing.relatedAreaName : '') ||
    (row.relatedAreaName && row.relatedAreaName !== '—' ? row.relatedAreaName : '')
  publishForm.note =
    existing?.note ||
    `由主要航线分析任务「${props.task?.name || '主要航线分析'}」聚类提取，归口「${row.category}」，关联区域：${row.relatedAreaName}，统计使用频次 ${row.useCount} 次。`
  publishDialogVisible.value = true
}

const confirmPublishToKb = () => {
  const row = publishingRoute.value
  if (!row) return
  const cleanName = publishForm.name.trim()
  if (!cleanName) {
    ElMessage.warning('请填写主航线名称')
    return
  }
  const selectedAreaName = String(publishForm.relatedAreaName || row.relatedAreaName || '—').trim()
  const matchedArea = areaSelectOptions.value.find((a) => a.name === selectedAreaName)
  const targetModels = Array.isArray(props.task?.params?.targetModels) && props.task.params.targetModels.length
    ? props.task.params.targetModels
    : Array.isArray(props.task?.params?.targetTypes) && props.task.params.targetTypes.length
      ? props.task.params.targetTypes
      : ['F-16V Block 70/72']

  const wasPublished = Boolean(publishedByCode.value[row.id])
  const record = publishRouteToKnowledgeBase({
    routeCode: row.id,
    name: cleanName,
    category: publishForm.category || row.category,
    color: CATEGORY_COLOR[publishForm.category || row.category] || row.color,
    relatedAreaId: matchedArea?.id || row.relatedAreaId || '',
    relatedAreaName: selectedAreaName || '—',
    from: row.from,
    to: row.to,
    originName: row.originName,
    destinationName: row.destinationName,
    coords: row.coords,
    useCount: row.useCount,
    sampleCount: row.sampleCount,
    targetCount: row.targetCount,
    distance: row.distance,
    typicalModels: targetModels,
    sourceTaskId: props.task?.id || '',
    sourceTaskName: props.task?.name || '主要航线分析',
    sourceTimeRange: props.task?.params?.timeRange || [],
    note: publishForm.note.trim(),
  })
  refreshPublishedRoutes()
  publishDialogVisible.value = false
  ElMessage.success(
    wasPublished
      ? `主航线「${record.name}」已在情报知识库更新`
      : `主航线「${record.name}」已成功发布入情报知识库`
  )
}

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
.ip-charts.rt-row--gis {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr);
}
@media (max-width: 1200px) {
  .ip-charts.rt-row--gis {
    grid-template-columns: 1fr;
  }
}
.rt-gis-box {
  min-height: 365px;
}
.rt-row-ops {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  white-space: nowrap;
}
.rt-row-ops .el-button {
  margin-left: 0;
  padding: 2px 2px;
}
.rt-pub-state {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #4ee396;
  font-size: 14px;
  white-space: nowrap;
}
.rt-pub-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #44dc8e;
  box-shadow: 0 0 6px rgba(68, 220, 142, 0.8);
  flex-shrink: 0;
}
.rt-kb-summary-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 9px;
  border: 1px solid rgba(68, 220, 142, 0.34);
  border-radius: 3px;
  background: rgba(68, 220, 142, 0.1);
  color: #79edb0;
  font-size: 14px;
  text-decoration: none;
  white-space: nowrap;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.rt-kb-summary-link:hover {
  border-color: rgba(68, 220, 142, 0.65);
  background: rgba(68, 220, 142, 0.18);
  color: #b4f7d3;
}
.rt-pub-dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rt-pub-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid #1c3551;
  border-radius: 5px;
  background: #0a1728;
}
.rt-pub-head-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.rt-pub-code {
  padding: 1px 7px;
  border: 1px solid rgba(126, 92, 243, 0.45);
  border-radius: 3px;
  background: rgba(126, 92, 243, 0.16);
  color: #d6c8ff;
  font-size: 14px;
  font-weight: 600;
}
.rt-pub-meta {
  font-size: 14px;
  color: #9fb4ca;
}
.rt-pub-task {
  font-size: 14px;
  color: #7d96ae;
}
.rt-pub-hint {
  padding: 9px 12px;
  border-radius: 4px;
  background: rgba(100, 184, 255, 0.1);
  border: 1px solid rgba(100, 184, 255, 0.3);
  color: #c7e2fc;
  font-size: 14px;
  line-height: 1.55;
}
.rt-pub-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}
.rt-pub-form label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 14px;
  color: #9bb1c7;
}
.rt-pub-form label.span-2 {
  grid-column: 1 / -1;
}
.rt-pub-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.rt-pub-footer-btns {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.rt-kb-link {
  color: #64b8ff;
  font-size: 14px;
  text-decoration: none;
}
.rt-kb-link:hover {
  color: #93ceff;
  text-decoration: underline;
}
</style>
