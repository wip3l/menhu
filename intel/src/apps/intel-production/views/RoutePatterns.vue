<template>
  <section class="ip-page ip-fluid">
    <!-- ============ 模式A:任务列表 ============ -->
    <template v-if="mode === 'list'">
      <div class="ip-toolbar">
        <div class="ip-toolbar-title">
          <i class="iconfont icon-trajectory" style="color: #7e5cf3; font-size: 20px"></i>
          <span class="text-ellipsis">{{ $t('intelProduction.views.routePatterns.list.title') }}</span>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button type="primary" @click="createVisible = true"><i class="iconfont icon-add"></i>&nbsp;{{ $t('intelProduction.create') }}</el-button>
        </div>
      </div>

      <form class="ip-filters" @submit.prevent>
        <div class="filter-field">
          <label for="rt-kw">{{ $t('intelProduction.taskName') }}</label>
          <el-input id="rt-kw" v-model="listFilters.kw" :placeholder="$t('intelProduction.views.routePatterns.filters.kwPlaceholder')" clearable />
        </div>
        <div class="filter-field">
          <label for="rt-status">{{ $t('intelProduction.status') }}</label>
          <el-select id="rt-status" v-model="listFilters.status" :placeholder="$t('intelProduction.views.routePatterns.filters.allStatus')" clearable>
            <el-option v-for="s in statuses" :key="s" :label="statusLabel(s)" :value="s" />
          </el-select>
        </div>
        <div class="filter-buttons">
          <el-button type="primary"><i class="iconfont icon-search"></i>&nbsp;{{ $t('intelProduction.query') }}</el-button>
          <el-button @click="resetList">{{ $t('intelProduction.reset') }}</el-button>
        </div>
      </form>

      <div class="ip-summary">
        <div>
          <span class="summary-title">{{ $t('intelProduction.views.routePatterns.list.summary') }}</span>
          <span class="summary-count">{{ $t('intelProduction.count', { total: filteredTasks.length }) }}</span>
        </div>
        <span class="sample-tip">{{ $t('intelProduction.views.routePatterns.list.tip') }}</span>
      </div>

      <div class="ip-table-wrap">
        <el-table :data="filteredTasks" height="100%" :row-key="(r) => r.id">
          <el-table-column prop="name" :label="$t('intelProduction.taskName')" min-width="230" show-overflow-tooltip />
          <el-table-column prop="scope" :label="$t('intelProduction.views.routePatterns.table.scope')" min-width="180" show-overflow-tooltip />
          <el-table-column prop="range" :label="$t('intelProduction.views.routePatterns.table.range')" min-width="180" />
          <el-table-column prop="area" :label="$t('intelProduction.views.routePatterns.table.area')" min-width="130" />
          <el-table-column prop="samples" :label="$t('intelProduction.views.routePatterns.table.samples')" min-width="106" align="center" />
          <el-table-column prop="routes" :label="$t('intelProduction.views.routePatterns.table.typicalRoutes')" min-width="106" align="center" />
          <el-table-column prop="creator" :label="$t('intelProduction.creator')" min-width="98" />
          <el-table-column prop="lastRun" :label="$t('intelProduction.lastAnalysisTime')" min-width="174" />
          <el-table-column :label="$t('intelProduction.status')" min-width="112" align="center">
            <template #default="{ row }"><el-tag :type="STATUS_TAG[row.status]" size="small">{{ row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column :label="$t('intelProduction.operation')" width="200" fixed="right">
            <template #default="{ row }">
              <el-button :disabled="!(row.hasResult || row.status === '已完成')" link type="primary" :title="$t('intelProduction.views.shared.result.viewResult')" :aria-label="$t('intelProduction.views.shared.result.viewResult')" @click="viewResult(row)"><i class="iconfont icon-details"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.open')" :aria-label="$t('intelProduction.open')" @click="openTask(row)"><i class="iconfont icon-enter"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.copy')" :aria-label="$t('intelProduction.copy')" @click="copyTask(row)"><i class="iconfont icon-copy"></i></el-button>
              <el-button link type="primary" :title="row.hasResult || row.status === '已完成' ? $t('intelProduction.rerun') : $t('intelProduction.startAnalysis')" :aria-label="row.hasResult || row.status === '已完成' ? $t('intelProduction.rerun') : $t('intelProduction.startAnalysis')" @click="rerunTask(row)"><i class="iconfont" :class="row.hasResult || row.status === '已完成' ? 'icon-refresh' : 'icon-start'"></i></el-button>
              <el-button link type="danger" :title="$t('intelProduction.remove')" :aria-label="$t('intelProduction.remove')" @click="removeTask(row)"><i class="iconfont icon-delete"></i></el-button>
            </template>
          </el-table-column>
          <template #empty>{{ $t('intelProduction.views.routePatterns.list.empty') }}</template>
        </el-table>
      </div>
      <footer class="ip-pagination space-between vertical-center">
        <span class="page-description">{{ $t('intelProduction.views.routePatterns.list.footer') }}</span>
        <el-pagination layout="total, prev, pager, next" :total="filteredTasks.length" :page-size="20" :current-page="1" />
      </footer>

      <el-dialog v-model="createVisible" :title="$t('intelProduction.views.routePatterns.create.title')" width="520px">
        <el-form label-width="90px">
          <el-form-item :label="$t('intelProduction.taskName')" required><el-input v-model="createForm.name" :placeholder="$t('intelProduction.views.routePatterns.create.namePlaceholder')" /></el-form-item>
          <el-form-item :label="$t('intelProduction.taskNote')"><el-input v-model="createForm.note" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="createVisible = false">{{ $t('oper.cancel') }}</el-button>
          <el-button type="primary" @click="submitCreate">{{ $t('intelProduction.views.routePatterns.create.saveTask') }}</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ============ 模式B:轨迹、机动与航线分析界面 ============ -->
    <template v-else>
      <div class="ip-toolbar">
        <el-button @click="mode = 'list'"><i class="iconfont icon-back"></i>&nbsp;{{ $t('intelProduction.backToList') }}</el-button>
        <div class="ip-toolbar-title">
          <i class="iconfont icon-trajectory" style="color: #7e5cf3; font-size: 20px"></i>
          <span class="text-ellipsis">{{ activeTask.name }}</span>
          <el-tag :type="STATUS_TAG[activeTask.status]" size="small">{{ activeTask.status }}</el-tag>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button v-if="analyzed" @click="analyzed = false"><i class="iconfont icon-spatio-temporal"></i>&nbsp;GIS圈选与范围</el-button>
          <ResultExportBar :name="activeTask.name" />
          <el-button v-if="analyzed && selectedRoute" type="success" plain @click="saveRoute">{{ $t('intelProduction.views.routePatterns.actions.saveRoute') }}</el-button>
        </div>
      </div>

      <map-workbench v-if="!analyzed && !running" :task="activeTask" @back="mode = 'list'" @analyze="runAnalysis" />

      <div v-else v-loading="running" class="ip-result">
        <StatCards :cards="overviewCards" :cols="4" style="margin-bottom: 12px" />
        <el-tabs v-model="tab" class="ip-result-tabs">
          <!-- 1. 主要航线生成 (3.3.1) -->
          <el-tab-pane label="主要航线生成" name="routes">
            <div class="ip-toolbar" style="padding: 0 0 12px">
              <span style="color: var(--custom-text-color-secondary)">{{ $t('intelProduction.views.routePatterns.routes.categoryCol') }}</span>
              <el-select v-model="routeCategoryFilter" clearable style="width: 180px" :placeholder="$t('intelProduction.views.routePatterns.routes.allCategories')">
                <el-option v-for="c in ROUTE_CATEGORIES" :key="c" :label="categoryLabel(c)" :value="c" />
              </el-select>
              <el-tag v-for="s in categoryStats" :key="s.key" size="small" effect="plain" :type="s.tag">
                {{ s.label }} {{ s.count }}
              </el-tag>
            </div>
            <div class="ip-charts cols-2" style="grid-template-columns: 1.7fr 1fr; margin-bottom: 12px">
              <div class="ip-gis-wrap" style="min-height: 380px">
                <AMapGis :areas="taskAreas" :tracks="routeTracks" :points="airportPoints" height="100%" />
              </div>
              <ChartPanel :title="$t('intelProduction.views.routePatterns.panels.clusterTitle')" :note="$t('intelProduction.views.routePatterns.routes.categoryNote')">
                <el-table :data="categorizedRoutes" height="340" size="small" @row-click="selectRoute">
                  <el-table-column prop="id" :label="$t('intelProduction.views.routePatterns.table.id')" width="90" />
                  <el-table-column prop="name" :label="$t('intelProduction.views.routePatterns.table.routeName')" min-width="156" show-overflow-tooltip />
                  <el-table-column :label="$t('intelProduction.views.routePatterns.routes.categoryCol')" width="112" align="center">
                    <template #default="{ row }">
                      <el-tag size="small" effect="plain" :type="categoryTag(row.category)">{{ categoryLabel(row.category) }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="kind" :label="$t('intelProduction.views.routePatterns.routes.rawKind')" width="122" />
                  <el-table-column prop="useCount" :label="$t('intelProduction.views.routePatterns.table.useCount')" width="102" align="center" />
                  <el-table-column :label="$t('intelProduction.views.routePatterns.table.sampleCount')" width="96" align="center">
                    <template #default="{ row }">{{ row.sampleCount }}</template>
                  </el-table-column>
                  <template #empty>{{ $t('intelProduction.views.routePatterns.routes.emptyCategory') }}</template>
                </el-table>
                <p class="ip-conclusion">
                  {{ $t('intelProduction.views.routePatterns.routes.categoryConclusion', { total: categorizedRoutes.length, inRoute: categoryCount['入航线'] || 0, taskRoute: categoryCount['任务航线'] || 0, outRoute: categoryCount['出航线'] || 0 }) }}
                </p>
              </ChartPanel>
            </div>
          </el-tab-pane>

          <!-- 2. 航线使用规律 (3.3.1) -->
          <el-tab-pane label="航线使用规律" name="usage">
            <div class="ip-charts cols-2">
              <ChartPanel :title="$t('intelProduction.views.routePatterns.usage.routeUseTitle')" is-chart :accent="ACCENT">
                <EChart :option="usageOption" :height="280" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.routePatterns.usage.hourTitle')" :note="$t('intelProduction.views.routePatterns.usage.hourNote')" is-chart :accent="ACCENT">
                <EChart :option="usageHourOption" :height="280" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.routePatterns.usage.typeTitle')" :note="$t('intelProduction.views.routePatterns.usage.typeNote')" is-chart :accent="ACCENT">
                <EChart :option="usageTypeOption" :height="280" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.routePatterns.usage.summaryTitle')">
                <p class="ip-conclusion">{{ $t('intelProduction.views.routePatterns.usage.summary') }}</p>
              </ChartPanel>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </template>

  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EChart from '../components/EChart.vue'
import ChartPanel from '../components/ChartPanel.vue'
import StatCards from '../components/StatCards.vue'
import ResultExportBar from '../components/ResultExportBar.vue'
import MapWorkbench from '@/apps/intel-production/components/MapWorkbench.vue'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import { routePatternsData, routeDetail } from '../data/analyses.js'
import {
  TASKS, STATUS_TAG, TARGET_TYPES, MODELS, AREAS, TASK_AREAS, TYPE_COLORS, AIRPORTS,
  ROUTES, routeById, airportById, HOURS, curveCoords, orbitCoords,
  // 航线三类归口(交流口径 2026-10-14)
  ROUTE_CATEGORIES, routeCategory, ALL_ROUTE_CATEGORIES,
} from '../data/world.js'
import { PALETTE, TOOLTIP, GRID, legend, catAxis, valAxis, barSeries, lineSeries } from '../utils/chart.js'
import { fmtCoord } from '../utils/geo.js'
import '../styles.css'

const { t } = useI18n()

const ACCENT = '#7e5cf3'
// 状态值与演示数据(TASKS)中的取值保持一致,仅显示标签走 i18n
const statuses = ['未分析', '分析中', '已完成', '分析失败']
const STATUS_LABEL_KEYS = {
  '未分析': 'intelProduction.views.routePatterns.statuses.notAnalyzed',
  '分析中': 'intelProduction.views.routePatterns.statuses.analyzing',
  '已完成': 'intelProduction.views.routePatterns.statuses.done',
  '分析失败': 'intelProduction.views.routePatterns.statuses.failed',
}
const statusLabel = (s) => (STATUS_LABEL_KEYS[s] ? t(STATUS_LABEL_KEYS[s]) : s)

// ---------- 任务列表 ----------
const mode = ref('list')
const tasks = ref(TASKS.route.map((t) => ({ ...t })))
const listFilters = reactive({ kw: '', status: '' })
const createVisible = ref(false)
const createForm = reactive({ name: '', note: '' })
// 查看已有结果:直接进入分析界面展示结果(参数设置、GIS与结果在同一界面,见功能文档 2.2.1)
const viewResult = (row) => {
  activeTask.value = row
  mode.value = 'analysis'
  analyzed.value = true
  tab.value = 'routes'
}

// ---------- 成果出口由 ResultExportBar 组件统一承载(整编→审核签发→发布/归档) ----------

const filteredTasks = computed(() =>
  tasks.value.filter((t) => (!listFilters.kw || t.name.includes(listFilters.kw)) && (!listFilters.status || t.status === listFilters.status))
)
const resetList = () => {
  listFilters.kw = ''
  listFilters.status = ''
}
const submitCreate = () => {
  if (!createForm.name.trim()) return window.$message.warning(t('intelProduction.views.routePatterns.msg.inputTaskName'))
  tasks.value.unshift({
    id: `T-RT-${String(tasks.value.length + 1).padStart(2, '0')}`,
    name: createForm.name,
    scope: createForm.note || t('intelProduction.views.routePatterns.msg.noObjectSet'),
    range: '2026-04-01 ~ 2026-09-30',
    area: t('intelProduction.views.routePatterns.msg.noAreaLimit'),
    creator: t('intelProduction.views.routePatterns.msg.currentUser'),
    created: '2026-10-12 10:50',
    lastRun: '—',
    status: '未分析',
    hasResult: false,
    saved: false,
    samples: 0,
    routes: 0,
  })
  createVisible.value = false
  createForm.name = ''
  createForm.note = ''
  window.$message.success(t('intelProduction.views.routePatterns.msg.taskCreated'))
}
const route = useRoute()
const openTask = (row) => {
  activeTask.value = row
  mode.value = 'analysis'
  analyzed.value = Boolean(row.hasResult || row.status === '已完成')
  tab.value = 'routes'
}
const applyRouteTask = () => {
  const tid = route.query.taskId
  const open = route.query.open
  if (!tid) return
  const found = tasks.value.find((x) => x.id === tid) || {
    id: tid,
    name: route.query.taskName || '主要航线分析任务',
    area: route.query.area || '不限区域',
    status: open === 'result' ? '已完成' : '未分析',
    hasResult: open === 'result',
  }
  activeTask.value = found
  mode.value = 'analysis'
  analyzed.value = open !== 'workbench'
  tab.value = 'routes'
}
onMounted(applyRouteTask)
watch(() => [route.query.taskId, route.query.open], applyRouteTask)
const copyTask = (row) => {
  tasks.value.unshift({ ...row, id: `${row.id}-C${Date.now() % 1000}`, name: `${row.name}${t('intelProduction.views.routePatterns.msg.copySuffix')}`, status: '未分析', lastRun: '—' })
  window.$message.success(t('intelProduction.views.routePatterns.msg.taskCopied'))
}
const rerunTask = (row) => {
  row.status = '分析中'
  setTimeout(() => {
    row.status = '已完成'
    row.hasResult = true
  }, 1600)
  window.$message.info(t('intelProduction.views.routePatterns.msg.rerunNewVersion'))
}
const removeTask = (row) => {
  tasks.value = tasks.value.filter((t) => t.id !== row.id)
  window.$message.success(t('intelProduction.views.routePatterns.msg.taskDeleted'))
}

// ---------- 分析界面 ----------
const data = routePatternsData()
const activeTask = ref(tasks.value[0])
const cond = reactive({ type: '', model: '', range: null, area: '' })
const running = ref(false)
const analyzed = ref(false)
const tab = ref('routes')
const noteText = ref('')
const selectedRouteId = ref('RT-01')
const singleTrackId = ref(data.tracks[0].id)

const modelOptions = computed(() => (cond.type ? MODELS[cond.type] || [] : []))
const resetCond = () => {
  cond.type = ''
  cond.model = ''
  cond.range = null
  cond.area = ''
}
const runAnalysis = () => {
  running.value = true
  analyzed.value = true
  tab.value = 'routes'
  setTimeout(() => {
    running.value = false
    window.$message.success(t('intelProduction.views.routePatterns.msg.analysisDone'))
  }, 1100)
}
const saveRoute = () => {
  window.$message.success(t('intelProduction.views.routePatterns.msg.routeSaved'))
}

const selectedRoute = computed(() => routeById(selectedRouteId.value))
const routeDetailData = computed(() => routeDetail(selectedRoute.value))

// ---------- 航线三类归口(交流口径 2026-10-14:入航线 / 任务航线 / 出航线) ----------
// 数据源为 ALL_ROUTE_CATEGORIES:转场航线(入/出)+ 各任务区区内作业航路(任务航线)。
// 注:区内作业航路的 id 为 TR-xx,不在原 ROUTES 中,因此单独列出,不与原 8 条转场航线混算。
const routeCategoryFilter = ref('')
const CATEGORY_TAG = { 入航线: 'primary', 任务航线: 'success', 出航线: 'warning' }
const categoryTag = (c) => CATEGORY_TAG[c] || 'info'
// 三类名称走 i18n(EN 模式显示 Inbound/In-Area/Outbound)
const CATEGORY_LABEL_KEY = { 入航线: 'inRoute', 任务航线: 'taskRoute', 出航线: 'outRoute' }
const categoryLabel = (c) => {
  const k = CATEGORY_LABEL_KEY[c]
  return k ? t(`intelProduction.views.routePatterns.routes.${k}`) : c
}
const allCategorizedRoutes = computed(() =>
  ALL_ROUTE_CATEGORIES.map((r) => ({ ...r, category: routeCategory(r.kind) }))
)
const categorizedRoutes = computed(() =>
  routeCategoryFilter.value
    ? allCategorizedRoutes.value.filter((r) => r.category === routeCategoryFilter.value)
    : allCategorizedRoutes.value
)
// 计数始终基于全集,便于在筛选状态下仍看到三类分布
const categoryCount = computed(() => {
  const acc = {}
  for (const r of allCategorizedRoutes.value) acc[r.category] = (acc[r.category] || 0) + 1
  return acc
})
const categoryStats = computed(() =>
  ROUTE_CATEGORIES.map((c) => ({ key: c, label: categoryLabel(c), count: categoryCount.value[c] || 0, tag: categoryTag(c) }))
)
// 当前高亮的航段下标(null = 全部等重显示),由表格行悬停/点击设置
const activeSegment = ref(null)
const setActiveSegment = (index) => {
  activeSegment.value = index
}
// 航段表格行高亮:与地图上被加粗的那一段对应(用数据自带下标,不依赖对象引用比较)
const segRowClass = ({ row }) => (row.index === activeSegment.value ? 'is-active-seg' : '')

// ---------- 单条轨迹 ----------
const single = computed(() => data.tracks.find((t) => t.id === singleTrackId.value) || data.tracks[0])
const singleTrackGis = computed(() => {
  const rt = routeById(single.value.routeId) || ROUTES[0]
  const orbit = orbitCoords([-10.35, 27.2], { kind: 'eight', rx: 0.4, ry: 0.22, turns: 3, rot: -0.3, steps: 30 })
  return [
    { name: t('intelProduction.views.routePatterns.single.outbound', { id: single.value.id }), coords: rt.coords, color: ACCENT, width: 2 },
    { name: t('intelProduction.views.routePatterns.single.orbitTrack'), coords: orbit, color: '#ef7777', width: 1.6 },
    { name: t('intelProduction.views.routePatterns.single.inbound', { id: single.value.id }), coords: [...(routeById('RT-07') || ROUTES[6]).coords].reverse(), color: '#17c7bb', width: 2, dashed: true },
  ]
})
const singleGisAreas = computed(() => TASK_AREAS.slice(0, 2))
const singleEndpoints = computed(() => [
  { name: airportById('AP-CMN').name, lon: airportById('AP-CMN').lon, lat: airportById('AP-CMN').lat, kind: 'airport' },
])
const onSingleChange = () => {
  window.$message.info(t('intelProduction.views.routePatterns.msg.switchedToTrack', { id: singleTrackId.value }))
}

// ---------- 典型航线 ----------
const taskAreas = TASK_AREAS
// 地图上的航线与右表筛选联动;颜色按三类归口区分(入=蓝 / 任务=紫 / 出=黄),
// 便于一眼看出"入航线从基地进任务区、任务航线在区内成环、出航线返航"的空间关系
const CATEGORY_COLOR = { 入航线: '#5298ff', 任务航线: '#aa87f5', 出航线: '#e6b01d' }
const routeTracks = computed(() =>
  categorizedRoutes.value.map((r) => ({
    name: r.name,
    coords: r.coords,
    color: CATEGORY_COLOR[r.category] || r.color,
    width: r.category === '任务航线' ? 1.6 : 1.9,
    dashed: r.category === '任务航线',
    inLegend: true,
  }))
)
const airportPoints = AIRPORTS.map((a) => ({ name: a.name, lon: a.lon, lat: a.lat, kind: 'airport' }))
const selectRoute = (row) => {
  selectedRouteId.value = row.id
  window.$message.info(t('intelProduction.views.routePatterns.msg.routeSelected', { id: row.id }))
}
const selectedRouteTracks = computed(() => {
  const r = selectedRoute.value
  const samples = [-0.35, 0, 0.4].map((o, i) => ({
    name: t('intelProduction.views.routePatterns.routes.sample', { n: i + 1 }),
    coords: r.coords.map(([x, y]) => [+(x + o * 0.18).toFixed(3), +(y + o * 0.22).toFixed(3)]),
    color: '#9ba8b8',
    width: 1,
    dashed: true,
    inLegend: false,
  }))
  // 主线按航段拆成 4 段分别着色,与右侧"航线分段"表格逐行对应;
  // 高亮当前选中航段,其余降低不透明度(AMap 不透明度作用在整条折线上,故逐段设置)
  const segs = routeDetailData.value.segments.map((s, i) => ({
    name: t('intelProduction.views.routePatterns.table.segWithNo', { n: i + 1 }),
    coords: s.coords,
    color: s.color,
    width: i === activeSegment.value ? 5 : 3.2,
    opacity: activeSegment.value === null || i === activeSegment.value ? 0.95 : 0.35,
    // 选中段抬到最上层,避免被相邻航段盖住接头处
    zIndex: i === activeSegment.value ? 60 : 45,
    inLegend: true,
  }))
  return [...samples, ...segs]
})
const selectedRoutePoints = computed(() =>
  routeDetailData.value.keyPoints.map((kp) => ({
    name: `KP${kp.order}`,
    lon: kp.pos[0],
    lat: kp.pos[1],
    kind: 'target',
    // 关键点用中性白,避免与任一航段配色撞色(航段色本身已占用蓝/青/紫/黄)
    color: '#ffffff',
  }))
)

const overviewCards = computed(() => [
  { label: t('intelProduction.views.routePatterns.overview.continuousTracks'), value: data.overview.trackCount, note: data.overview.integrity, color: ACCENT },
  { label: t('intelProduction.views.routePatterns.overview.typicalRoutes'), value: data.overview.routeCount, note: t('intelProduction.views.routePatterns.overview.routesNote'), color: '#5298ff' },
  { label: t('intelProduction.views.routePatterns.overview.targetsInvolved'), value: data.overview.targetCount, note: t('intelProduction.views.routePatterns.overview.adsbFlights', { n: data.overview.adsbFlights }) },
  { label: t('intelProduction.views.routePatterns.overview.totalDistance'), value: data.overview.totalDist, note: t('intelProduction.views.routePatterns.overview.manualTracks', { n: data.overview.manualTracks }), color: '#17c7bb' },
])

const profileOption = computed(() => {
  const p = data.singleTrack.profile
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID },
    xAxis: catAxis(p.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 3 } }),
    yAxis: [valAxis(t('intelProduction.views.routePatterns.chart.altM')), valAxis(t('intelProduction.views.routePatterns.chart.spdKmh'), { splitLine: { show: false } })],
    series: [
      lineSeries(t('intelProduction.views.routePatterns.chart.alt'), p.alt, ACCENT, { areaStyle: { color: 'rgba(126,92,243,0.12)' } }),
      lineSeries(t('intelProduction.views.routePatterns.chart.spd'), p.spd, '#17c7bb', { yAxisIndex: 1 }),
    ],
  }
})

const usageOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, bottom: 76 },
  xAxis: catAxis(ROUTES.map((r) => r.id), { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0, rotate: 34 } }),
  yAxis: valAxis(t('intelProduction.views.routePatterns.chart.useCount')),
  series: [barSeries(t('intelProduction.views.routePatterns.chart.useCount'), ROUTES.map((r) => r.useCount), ACCENT)],
}))
const usageHourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1 } }),
  yAxis: valAxis(t('intelProduction.views.routePatterns.chart.useCount')),
  series: [barSeries(t('intelProduction.views.routePatterns.chart.routeUsage'), data.routeUsage.hourMain, '#5298ff')],
}))
const usageTypeOption = computed(() => {
  const ts = data.routeUsage.typeStack
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, bottom: 76 },
    xAxis: catAxis(ts.routes, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0, rotate: 26 } }),
    yAxis: valAxis(t('intelProduction.views.routePatterns.chart.useCount')),
    series: ts.types.map((t, i) => ({
      name: t,
      type: 'bar',
      stack: 'total',
      data: ts.data.map((d) => d[i]),
      itemStyle: { color: PALETTE[i % PALETTE.length] },
      barMaxWidth: 30,
    })),
  }
})
const climbOption = computed(() => {
  const rows = data.climbStats
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID },
    xAxis: catAxis(rows.map((r) => r.route)),
    yAxis: valAxis('m/s'),
    series: [
      barSeries(t('intelProduction.views.routePatterns.chart.maxClimb'), rows.map((r) => r.maxClimb), ACCENT),
      barSeries(t('intelProduction.views.routePatterns.chart.maxDescend'), rows.map((r) => r.maxDescend), '#ef7777'),
    ],
  }
})

void curveCoords
</script>

<style scoped>
/* 分析概览:结论与"分析边界"并排。两者均为纯文字,
   左右 1:1 分栏可把每行控制在 60~70 字符,避免整行通铺难读 */
.ip-overview-grid {
  margin-top: 12px;
}
/* 概览末尾的航线一览与上方双栏保持同样的 12px 间距 */
.ip-overview-routes {
  margin-top: 12px;
}
/* 航段色标:与 GIS 上该航段的线色一致,表格与地图逐行对应 */
.seg-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.seg-swatch {
  width: 12px;
  height: 3px;
  border-radius: 2px;
  flex: none;
}
/* 悬停/选中的航段行:与地图上被加粗高亮的那一段呼应 */
:deep(.el-table__row.is-active-seg) {
  background: var(--custom-fill-color-dark);
}
:deep(.el-table__row.is-active-seg td.el-table__cell) {
  background: var(--custom-fill-color-dark);
}
/* 边界说明为次级信息,弱化底色与文字层级,不与左侧结论争夺注意力 */
.ip-boundary-note {
  margin: 0;
  padding: 12px 14px;
  background: var(--custom-fill-color-lighter);
  border-left: 3px solid var(--custom-border-color);
  border-radius: 0 4px 4px 0;
  color: var(--custom-text-color-secondary);
  font-size: 14px;
  line-height: 22px;
}
</style>
