<template>
  <section class="ip-page ip-fluid">
    <!-- ============ 模式A:区域分析任务列表 ============ -->
    <template v-if="mode === 'list'">
      <div class="ip-toolbar">
        <div class="ip-toolbar-title">
          <i class="iconfont icon-spatio-temporal" style="color: #17c7bb; font-size: 20px"></i>
          <span class="text-ellipsis">{{ $t('intelProduction.views.areaActivity.list.title') }}</span>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button @click="openAreaManager"><i class="iconfont icon-gis-service"></i>&nbsp;区域动态管理</el-button>
          <el-button type="primary" @click="createVisible = true"><i class="iconfont icon-add"></i>&nbsp;{{ $t('intelProduction.create') }}</el-button>
        </div>
      </div>

      <form class="ip-filters" @submit.prevent="page = 1">
        <div class="filter-field">
          <label for="ar-kw">{{ $t('intelProduction.taskName') }}</label>
          <el-input id="ar-kw" v-model="listFilters.kw" :placeholder="$t('intelProduction.views.areaActivity.filters.namePlaceholder')" clearable />
        </div>
        <div class="filter-field">
          <label for="ar-kind">{{ $t('intelProduction.views.areaActivity.filters.areaKind') }}</label>
          <el-select id="ar-kind" v-model="listFilters.kind" :placeholder="$t('intelProduction.views.areaActivity.filters.kindAll')" clearable>
            <el-option :label="$t('intelProduction.views.areaActivity.filters.kindTask')" value="任务区域" />
            <el-option :label="$t('intelProduction.views.areaActivity.filters.kindNormal')" value="普通区域" />
            <el-option :label="$t('intelProduction.views.areaActivity.filters.kindTemp')" value="临时分析区域" />
          </el-select>
        </div>
        <div class="filter-field">
          <label for="ar-status">{{ $t('intelProduction.status') }}</label>
          <el-select id="ar-status" v-model="listFilters.status" :placeholder="$t('intelProduction.views.areaActivity.filters.statusAll')" clearable>
            <el-option v-for="s in statuses" :key="s" :label="statusLabel(s)" :value="s" />
          </el-select>
        </div>
        <div class="filter-buttons">
          <el-button type="primary" native-type="submit"><i class="iconfont icon-search"></i>&nbsp;{{ $t('intelProduction.query') }}</el-button>
          <el-button @click="resetList">{{ $t('intelProduction.reset') }}</el-button>
        </div>
      </form>

      <div class="ip-summary">
        <div>
          <span class="summary-title">{{ $t('intelProduction.views.areaActivity.list.taskList') }}</span>
          <span class="summary-count">{{ $t('intelProduction.count', { total: filteredTasks.length }) }}</span>
        </div>
        <span class="sample-tip">{{ $t('intelProduction.views.areaActivity.list.sampleTip') }}</span>
      </div>

      <div class="ip-table-wrap">
        <el-table :data="filteredTasks" height="100%" :row-key="(r) => r.id">
          <el-table-column prop="name" :label="$t('intelProduction.taskName')" min-width="230" show-overflow-tooltip />
          <el-table-column prop="area" :label="$t('intelProduction.views.areaActivity.filters.area')" min-width="130" />
          <el-table-column :label="$t('intelProduction.views.areaActivity.filters.areaKind')" min-width="110" align="center">
            <template #default="{ row }">
              <el-tag :type="row.areaKind === '任务区域' ? 'danger' : 'info'" size="small" effect="plain">{{ kindLabel(row.areaKind) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="range" :label="$t('intelProduction.views.areaActivity.filters.analysisRange')" min-width="170" />
          <el-table-column prop="scope" :label="$t('intelProduction.views.areaActivity.list.scope')" min-width="150" show-overflow-tooltip />
          <el-table-column prop="creator" :label="$t('intelProduction.creator')" min-width="98" />
          <el-table-column prop="lastRun" :label="$t('intelProduction.lastAnalysisTime')" min-width="174" />
          <el-table-column :label="$t('intelProduction.status')" min-width="112" align="center">
            <template #default="{ row }"><el-tag :type="STATUS_TAG[row.status]" size="small">{{ statusLabel(row.status) }}</el-tag></template>
          </el-table-column>
          <el-table-column :label="$t('intelProduction.views.areaActivity.list.archived')" min-width="106" align="center">
            <template #default="{ row }">{{ row.archived ? $t('intelProduction.views.areaActivity.list.yes') : $t('intelProduction.views.areaActivity.list.no') }}</template>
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
          <template #empty>{{ $t('intelProduction.views.areaActivity.list.empty') }}</template>
        </el-table>
      </div>
      <footer class="ip-pagination space-between vertical-center">
        <span class="page-description">{{ $t('intelProduction.views.areaActivity.list.pageDesc') }}</span>
        <el-pagination layout="total, prev, pager, next" :total="filteredTasks.length" :page-size="20" :current-page="1" />
      </footer>

      <el-dialog v-model="createVisible" :title="$t('intelProduction.views.areaActivity.create.title')" width="520px">
        <el-form label-width="90px">
          <el-form-item :label="$t('intelProduction.taskName')" required><el-input v-model="createForm.name" :placeholder="$t('intelProduction.views.areaActivity.create.namePlaceholder')" /></el-form-item>
          <el-form-item :label="$t('intelProduction.taskNote')"><el-input v-model="createForm.note" type="textarea" :rows="3" /></el-form-item>
          <el-form-item :label="$t('intelProduction.views.areaActivity.create.tag')"><el-input v-model="createForm.tag" :placeholder="$t('intelProduction.views.areaActivity.create.tagPlaceholder')" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="createVisible = false">{{ $t('oper.cancel') }}</el-button>
          <el-button type="primary" @click="submitCreate">{{ $t('intelProduction.views.areaActivity.create.saveTask') }}</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ============ 模式B:区域活动与任务区域行为分析界面 ============ -->
    <template v-else>
      <div class="ip-toolbar">
        <el-button @click="mode = 'list'"><i class="iconfont icon-back"></i>&nbsp;{{ $t('intelProduction.backToList') }}</el-button>
        <div class="ip-toolbar-title">
          <i class="iconfont icon-spatio-temporal" style="color: #17c7bb; font-size: 20px"></i>
          <span class="text-ellipsis">{{ activeTask.name }}</span>
          <el-tag :type="STATUS_TAG[activeTask.status]" size="small">{{ statusLabel(activeTask.status) }}</el-tag>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button v-if="analyzed" @click="analyzed = false"><i class="iconfont icon-spatio-temporal"></i>&nbsp;GIS圈选与范围</el-button>
          <el-button @click="openAreaManager"><i class="iconfont icon-gis-service"></i>&nbsp;区域动态管理</el-button>
          <ResultExportBar :name="activeTask.name" />
          <el-button v-if="analyzed && data.isTask" type="success" plain @click="saveToArchive">{{ $t('intelProduction.views.areaActivity.analysis.saveToArchive') }}</el-button>
        </div>
      </div>

      <map-workbench v-if="!analyzed && !running" :task="activeTask" @back="mode = 'list'" @analyze="runAnalysis" />

      <div v-else v-loading="running" class="ip-result">
        <StatCards :cards="overviewCards.slice(0, 4)" :cols="4" style="margin-bottom: 12px" />
        <el-tabs v-model="tab" class="ip-result-tabs">
          <!-- 1. 区域热力分析 (3.3.1) -->
          <el-tab-pane label="区域热力分析" name="hot">
            <div class="ip-charts cols-2" style="margin-bottom: 12px">
              <ChartPanel :title="$t('intelProduction.views.areaActivity.hot.heatTitle')" :note="$t('intelProduction.views.areaActivity.hot.heatNote')" is-chart :accent="ACCENT">
                <EChart :option="heatOption" :height="320" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.areaActivity.hot.summaryTitle')">
                <div class="ip-kv" style="margin-bottom: 12px">
                  <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.hot.passRange') }}</span><span class="kv-value">{{ data.overview.hotRange }}</span></div>
                  <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.hot.stayRange') }}</span><span class="kv-value">{{ hotStay }}</span></div>
                  <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.hot.supportTracks') }}</span><span class="kv-value">{{ $t('intelProduction.views.areaActivity.hot.unitTracks', { n: data.enterLeave.length * 12 }) }}</span></div>
                  <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.hot.trend') }}</span><span class="kv-value">{{ $t('intelProduction.views.areaActivity.hot.trendText') }}</span></div>
                </div>
                <el-table :data="hotSectorRows" size="small" height="170">
                  <el-table-column prop="sector" label="高密空域栅格" min-width="132" />
                  <el-table-column prop="coord" label="核心坐标" min-width="136" />
                  <el-table-column prop="density" label="热力密度" width="102" align="center" />
                  <el-table-column prop="dominant" label="高频机型" min-width="120" show-overflow-tooltip />
                </el-table>
              </ChartPanel>
            </div>
          </el-tab-pane>

          <!-- 2. 空域边界与轨迹分布 (3.3.1) -->
          <el-tab-pane label="空域边界与轨迹分布" name="dist">
            <div class="ip-charts cols-2" style="grid-template-columns: 1.6fr 1fr">
              <div class="ip-gis-wrap" style="min-height: 380px">
                <AMapGis :areas="gisAreas" :tracks="sampleTracks" :height="'100%'" />
              </div>
              <div style="display: flex; flex-direction: column; gap: 12px; min-width: 0">
                <ChartPanel :title="$t('intelProduction.views.areaActivity.dist.summaryTitle')">
                  <div class="ip-kv">
                    <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.overview.areaBoundary') }}</span><span class="kv-value">{{ data.area.name }}</span></div>
                    <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.dist.targetsInArea') }}</span><span class="kv-value is-strong">{{ $t('intelProduction.views.areaActivity.dist.unitTargets', { n: data.overview.targetCount }) }}</span></div>
                    <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.dist.mainTypes') }}</span><span class="kv-value">{{ data.overview.mainTypes }}</span></div>
                    <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.dist.hotRange') }}</span><span class="kv-value">{{ data.overview.hotRange }}</span></div>
                    <div class="kv-item"><span class="kv-label">{{ $t('intelProduction.views.areaActivity.dist.peakHours') }}</span><span class="kv-value">{{ data.overview.peakHours }}</span></div>
                  </div>
                </ChartPanel>
                <ChartPanel :title="$t('intelProduction.views.areaActivity.overview.conclusionTitle')" :accent="ACCENT">
                  <p class="ip-conclusion">{{ data.overview.conclusion }}</p>
                </ChartPanel>
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </template>

    <result-detail v-if="resultTask" :task="resultTask" @close="resultTask = null" />

    <!-- ============ 3.3.1 区域动态管理抽屉 ============ -->
    <el-drawer v-model="areaMgrVisible" title="GIS 监测区域动态管理（划定与边界调整）" size="780px">
      <div style="display: flex; flex-direction: column; gap: 14px; height: 100%">
        <div class="ip-gis-wrap" style="height: 260px; flex-shrink: 0">
          <AMapGis :areas="managedAreas" height="100%" />
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between">
          <span style="font-size: 14px; color: #b7c2d4">当前纳管空域 {{ managedAreas.length }} 个，支持动态调整监测范围或划定新空域并实时联动热力分析</span>
          <el-button type="primary" size="small" @click="startNewArea"><i class="iconfont icon-add"></i>&nbsp;新增监测区域</el-button>
        </div>
        <el-table :data="managedAreas" size="small" height="220" highlight-current-row @row-click="editManagedArea">
          <el-table-column prop="id" label="编码" width="90" />
          <el-table-column prop="name" label="区域名称" min-width="140" />
          <el-table-column label="类型" width="114" align="center">
            <template #default="{ row }">
              <el-tag :type="row.kind === 'task' ? 'danger' : 'info'" size="small" effect="plain">{{ row.kind === 'task' ? '任务区域' : '普通区域' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="taskKind" label="任务性质" width="106" align="center">
            <template #default="{ row }">{{ row.taskKind || '—' }}</template>
          </el-table-column>
          <el-table-column label="中心坐标" min-width="145">
            <template #default="{ row }">{{ fmtCoord(row.center[0], row.center[1], 2) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="212" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click.stop="editManagedArea(row)">调边界</el-button>
              <el-button link type="success" size="small" @click.stop="analyzeManagedArea(row)">热力分析</el-button>
              <el-button v-if="row.custom" link type="danger" size="small" @click.stop="deleteManagedArea(row.id)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <div style="padding: 12px 14px; border: 1px solid var(--custom-border-color-light); border-radius: 6px; background: var(--custom-fill-color-light)">
          <div style="font-size: 14px; font-weight: 600; color: var(--custom-text-color-primary); margin-bottom: 10px">
            {{ areaForm.isNew ? '新增地理监测空域' : `动态调整区域边界：${areaForm.id}` }}
          </div>
          <el-form label-width="86px" size="small">
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px">
              <el-form-item label="区域名称" required><el-input v-model="areaForm.name" placeholder="如：贝沙尔前沿电子警戒区" /></el-form-item>
              <el-form-item label="区域类型">
                <el-select v-model="areaForm.kind" style="width: 100%">
                  <el-option label="任务区域" value="task" />
                  <el-option label="普通区域" value="normal" />
                </el-select>
              </el-form-item>
              <el-form-item label="任务性质">
                <el-select v-model="areaForm.taskKind" :disabled="areaForm.kind !== 'task'" style="width: 100%">
                  <el-option v-for="tk in ['巡逻', '侦察', '待战', '跟踪监视', '反潜']" :key="tk" :label="tk" :value="tk" />
                </el-select>
              </el-form-item>
              <el-form-item label="边界中心经度"><el-input-number v-model="areaForm.centerLon" :step="0.2" :precision="2" :min="-16" :max="12" style="width: 100%" /></el-form-item>
              <el-form-item label="边界中心纬度"><el-input-number v-model="areaForm.centerLat" :step="0.2" :precision="2" :min="24" :max="39" style="width: 100%" /></el-form-item>
              <el-form-item label="经度跨度(°)"><el-input-number v-model="areaForm.lonSpan" :step="0.2" :precision="2" :min="0.4" :max="5" style="width: 100%" /></el-form-item>
              <el-form-item label="纬度跨度(°)"><el-input-number v-model="areaForm.latSpan" :step="0.2" :precision="2" :min="0.4" :max="4" style="width: 100%" /></el-form-item>
              <el-form-item label="区域备注"><el-input v-model="areaForm.note" placeholder="活动特征与监测重点" /></el-form-item>
            </div>
            <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px">
              <el-button size="small" @click="resetAreaOverrides">恢复默认边界</el-button>
              <el-button type="primary" size="small" @click="saveManagedArea">{{ areaForm.isNew ? '确认划定区域' : '保存边界调整' }}</el-button>
            </div>
          </el-form>
        </div>
      </div>
    </el-drawer>
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import EChart from '../components/EChart.vue'
import ChartPanel from '../components/ChartPanel.vue'
import StatCards from '../components/StatCards.vue'
import MapWorkbench from '@/apps/intel-production/components/MapWorkbench.vue'
import ResultDetail from '@/apps/intel-production/components/ResultDetail.vue'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import ResultExportBar from '../components/ResultExportBar.vue'
import { areaActivityData, areaSampleTracks } from '../data/analyses.js'
import { TASKS, STATUS_TAG, TARGET_TYPES, AREAS, TYPE_COLORS, HOURS, patternTrack } from '../data/world.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../utils/chart.js'
import { fmtCoord } from '../utils/geo.js'
import { confidenceLevel, CONFIDENCE_TAG } from '../utils/confidence.js'
import '../styles.css'

const { t } = useI18n()
const P = 'intelProduction.views.areaActivity'

const ACCENT = '#17c7bb'
const statuses = ['未分析', '分析中', '已完成', '分析失败']
const statusLabel = (s) =>
  ({ 未分析: t(`${P}.statusMap.notAnalyzed`), 分析中: t(`${P}.statusMap.inProgress`), 已完成: t(`${P}.statusMap.completed`), 分析失败: t(`${P}.statusMap.failed`) })[s] || s
const kindLabel = (k) =>
  ({ 任务区域: t(`${P}.filters.kindTask`), 普通区域: t(`${P}.filters.kindNormal`), 临时分析区域: t(`${P}.filters.kindTemp`) })[k] || k

// ---------- 任务列表 ----------
const mode = ref('list')
const tasks = ref(TASKS.area.map((t) => ({ ...t })))
const listFilters = reactive({ kw: '', kind: '', status: '' })
const createVisible = ref(false)
const createForm = reactive({ name: '', note: '', tag: '' })
const resultTask = ref(null)

const filteredTasks = computed(() =>
  tasks.value.filter(
    (t) =>
      (!listFilters.kw || t.name.includes(listFilters.kw)) &&
      (!listFilters.kind || t.areaKind === listFilters.kind) &&
      (!listFilters.status || t.status === listFilters.status)
  )
)
const resetList = () => {
  listFilters.kw = ''
  listFilters.kind = ''
  listFilters.status = ''
}
const submitCreate = () => {
  if (!createForm.name.trim()) return window.$message.warning(t(`${P}.messages.nameRequired`))
  tasks.value.unshift({
    id: `T-AR-${String(tasks.value.length + 1).padStart(2, '0')}`,
    name: createForm.name,
    note: createForm.note,
    scope: createForm.tag || t(`${P}.filters.kindAll`),
    range: '2026-04-01 ~ 2026-09-30',
    area: '临时分析区域',
    areaKind: '临时分析区域',
    creator: t(`${P}.list.currentUser`),
    created: '2026-10-12 10:40',
    lastRun: '—',
    status: '未分析',
    hasResult: false,
    archived: false,
  })
  createVisible.value = false
  createForm.name = ''
  createForm.note = ''
  window.$message.success(t(`${P}.messages.taskCreated`))
}
const route = useRoute()
const viewResult = (row) => {
  activeTask.value = row
  const area = managedAreas.value.find((a) => a.name === row.area) || AREAS.find((a) => a.name === row.area)
  cond.areaId = area && AREAS.some((x) => x.id === area.id) ? area.id : 'TA-A1'
  onAreaChange()
  mode.value = 'analysis'
  analyzed.value = true
  tab.value = 'hot'
}
const openTask = (row) => {
  activeTask.value = row
  const area = managedAreas.value.find((a) => a.name === row.area) || AREAS.find((a) => a.name === row.area)
  cond.areaId = area && AREAS.some((x) => x.id === area.id) ? area.id : 'TA-A1'
  onAreaChange()
  mode.value = 'analysis'
  analyzed.value = Boolean(row.hasResult || row.status === '已完成')
  tab.value = 'hot'
}
const applyRouteTask = () => {
  const tid = route.query.taskId
  const open = route.query.open
  if (!tid) return
  const found = tasks.value.find((x) => x.id === tid) || {
    id: tid,
    name: route.query.taskName || '区域活动分析任务',
    area: route.query.area || '任务区域A1',
    status: open === 'result' ? '已完成' : '未分析',
    hasResult: open === 'result',
  }
  if (open === 'workbench') {
    activeTask.value = found
    const area = AREAS.find((a) => a.name === found.area)
    cond.areaId = area ? area.id : 'TA-A1'
    onAreaChange()
    mode.value = 'analysis'
    analyzed.value = false
  } else {
    viewResult(found)
  }
}
onMounted(applyRouteTask)
watch(() => [route.query.taskId, route.query.open], applyRouteTask)
const copyTask = (row) => {
  tasks.value.unshift({ ...row, id: `${row.id}-C${Date.now() % 1000}`, name: `${row.name}${t(`${P}.list.copySuffix`)}`, status: '未分析', lastRun: '—', archived: false })
  window.$message.success(t(`${P}.messages.taskCopied`))
}
const rerunTask = (row) => {
  row.status = '分析中'
  window.$message.info(t(`${P}.messages.rerunInfo`))
  setTimeout(() => {
    row.status = '已完成'
    row.hasResult = true
  }, 1600)
}
const removeTask = (row) => {
  tasks.value = tasks.value.filter((t) => t.id !== row.id)
  window.$message.success(t(`${P}.messages.taskRemoved`))
}

// ---------- 分析界面 ----------
const activeTask = ref(tasks.value[0])
const cond = reactive({ areaId: 'TA-A1', range: null, type: '', compare: '' })
const running = ref(false)
const analyzed = ref(false)
const tab = ref('hot')
const noteText = ref('')
const data = ref(areaActivityData(cond.areaId))

const onAreaChange = () => {
  data.value = areaActivityData(cond.areaId)
}
const resetCond = () => {
  cond.range = null
  cond.type = ''
  cond.compare = ''
}
const runAnalysis = () => {
  running.value = true
  analyzed.value = true
  tab.value = 'hot'
  setTimeout(() => {
    running.value = false
    window.$message.success(t(`${P}.messages.analysisDone`))
  }, 1100)
}
const saveToArchive = () => {
  activeTask.value.archived = true
  window.$message.success(t(`${P}.messages.archived`))
}

const gisAreas = computed(() => {
  const override = managedAreas.value.find((a) => a.id === data.value.area.id)
  return [override || data.value.area]
})

// ---------- 3.3.1 区域动态管理(划定 / 调整边界 / 持久化) ----------
const AREA_STORE_KEY = 'ew_intel_managed_areas_v1'
function loadManagedAreas() {
  try {
    const raw = localStorage.getItem(AREA_STORE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {}
  return AREAS.map((a) => ({ ...a, coords: a.coords.map((c) => [...c]), center: [...a.center] }))
}
const managedAreas = ref(loadManagedAreas())
const areaMgrVisible = ref(false)
const areaForm = reactive({
  isNew: false,
  id: 'TA-A1',
  name: '',
  kind: 'task',
  taskKind: '巡逻',
  centerLon: -10.35,
  centerLat: 27.2,
  lonSpan: 1.4,
  latSpan: 1.1,
  note: '',
})
function persistManagedAreas() {
  try {
    localStorage.setItem(AREA_STORE_KEY, JSON.stringify(managedAreas.value))
  } catch {}
}
function fillAreaForm(area) {
  const lons = area.coords.map((c) => c[0])
  const lats = area.coords.map((c) => c[1])
  areaForm.isNew = false
  areaForm.id = area.id
  areaForm.name = area.name
  areaForm.kind = area.kind
  areaForm.taskKind = area.taskKind || '巡逻'
  areaForm.centerLon = Number(area.center[0].toFixed(2))
  areaForm.centerLat = Number(area.center[1].toFixed(2))
  areaForm.lonSpan = Number(Math.max(0.4, Math.max(...lons) - Math.min(...lons)).toFixed(2))
  areaForm.latSpan = Number(Math.max(0.4, Math.max(...lats) - Math.min(...lats)).toFixed(2))
  areaForm.note = area.note || ''
}
const openAreaManager = () => {
  fillAreaForm(managedAreas.value.find((a) => a.id === cond.areaId) || managedAreas.value[0])
  areaMgrVisible.value = true
}
const editManagedArea = (row) => {
  if (row) fillAreaForm(row)
}
const startNewArea = () => {
  areaForm.isNew = true
  areaForm.id = `TA-M${managedAreas.value.length + 1}`
  areaForm.name = ''
  areaForm.kind = 'task'
  areaForm.taskKind = '侦察'
  areaForm.centerLon = -2.35
  areaForm.centerLat = 33.4
  areaForm.lonSpan = 1.2
  areaForm.latSpan = 1.0
  areaForm.note = '根据近期多源融合航迹动态划定的重点监视空域'
}
const saveManagedArea = () => {
  if (!areaForm.name.trim()) return window.$message.warning('请输入区域名称')
  const hw = areaForm.lonSpan / 2
  const hh = areaForm.latSpan / 2
  const cx = Number(areaForm.centerLon)
  const cy = Number(areaForm.centerLat)
  const coords = [
    [+(cx - hw).toFixed(2), +(cy - hh).toFixed(2)],
    [+(cx + hw).toFixed(2), +(cy - hh - 0.08).toFixed(2)],
    [+(cx + hw + 0.12).toFixed(2), +(cy + hh).toFixed(2)],
    [+(cx - hw + 0.06).toFixed(2), +(cy + hh + 0.08).toFixed(2)],
  ]
  const color = areaForm.kind === 'task' ? '#ef7777' : '#17c7bb'
  if (areaForm.isNew) {
    managedAreas.value.push({
      id: areaForm.id,
      name: areaForm.name.trim(),
      kind: areaForm.kind,
      taskKind: areaForm.kind === 'task' ? areaForm.taskKind : undefined,
      color,
      coords,
      center: [cx, cy],
      note: areaForm.note,
      custom: true,
    })
    window.$message.success(`已划定新监测区域：${areaForm.name}`)
  } else {
    const idx = managedAreas.value.findIndex((a) => a.id === areaForm.id)
    if (idx > -1) {
      managedAreas.value[idx] = {
        ...managedAreas.value[idx],
        name: areaForm.name.trim(),
        kind: areaForm.kind,
        taskKind: areaForm.kind === 'task' ? areaForm.taskKind : undefined,
        color,
        coords,
        center: [cx, cy],
        note: areaForm.note,
      }
      window.$message.success(`已更新区域 ${areaForm.name} 的 GIS 监测边界`)
    }
  }
  persistManagedAreas()
}
const deleteManagedArea = (id) => {
  managedAreas.value = managedAreas.value.filter((a) => a.id !== id)
  persistManagedAreas()
  window.$message.success('已移除自定义区域')
}
const resetAreaOverrides = () => {
  managedAreas.value = AREAS.map((a) => ({ ...a, coords: a.coords.map((c) => [...c]), center: [...a.center] }))
  persistManagedAreas()
  fillAreaForm(managedAreas.value[0])
  window.$message.success('已恢复系统默认区域边界')
}
const analyzeManagedArea = (row) => {
  cond.areaId = AREAS.some((a) => a.id === row.id) ? row.id : 'TA-A1'
  data.value = {
    ...areaActivityData(cond.areaId),
    area: row,
  }
  activeTask.value = {
    ...activeTask.value,
    name: `${row.name}空域热力与活动规律分析`,
    area: row.name,
  }
  areaMgrVisible.value = false
  mode.value = 'analysis'
  analyzed.value = true
  running.value = false
  tab.value = 'hot'
}

const hotSectorRows = computed(() => {
  const d = data.value.heat
  const top = [...d.data]
    .sort((a, b) => b[2] - a[2])
    .slice(0, 5)
  const models = ['F-16V Block 70/72', '20F-ECM 电子干扰机', 'F-5E 虎II', '苍鹭 TP 无人机', '湾流 G550 预警机']
  return top.map((cell, idx) => ({
    sector: `${data.value.area.id}-G${idx + 1} 核心栅格`,
    coord: fmtCoord(d.lonBins[cell[0]], d.latBins[cell[1]], 2),
    density: `${cell[2]} 航次/格`,
    dominant: models[idx % models.length],
  }))
})
const sampleTracks = computed(() => areaSampleTracks(data.value.area, 4))
const patternTracks = computed(() =>
  data.value.patterns.slice(0, 3).map((p, i) => ({
    name: t(`${P}.charts.patternTrackName`, { kind: p.kind }),
    coords: patternTrack(p.kind, data.value.area.center, i),
    color: ['#ef7777', '#e6b01d', '#5298ff'][i],
    width: 1.6,
  }))
)
const hotStay = computed(() =>
  t(`${P}.charts.aroundKm`, {
    coord: fmtCoord(data.value.area.center[0] - 0.1, data.value.area.center[1] + 0.1, 1),
    n: 22,
  })
)

const overviewCards = computed(() => [
  { label: t(`${P}.cards.targets`), value: data.value.overview.targetCount, note: t(`${P}.cards.targetsNote`), color: ACCENT },
  { label: t(`${P}.cards.records`), value: data.value.overview.records, note: t(`${P}.cards.recordsNote`) },
  { label: t(`${P}.cards.totalHours`), value: data.value.overview.totalHours, note: t(`${P}.cards.avgStay`, { v: data.value.overview.avgStay }), color: '#5298ff' },
  { label: t(`${P}.cards.peak`), value: data.value.overview.peakHours, note: t(`${P}.cards.peakNote`) },
  { label: t(`${P}.cards.hotRange`), value: data.value.overview.hotRange, note: t(`${P}.cards.hotRangeNote`), color: '#7e5cf3' },
  { label: t(`${P}.cards.mainTypes`), value: data.value.overview.mainTypes, note: t(`${P}.cards.mainTypesNote`), color: '#e6b01d' },
  { label: t(`${P}.cards.enterLeave`), value: `${data.value.overview.enterCount} / ${data.value.overview.leaveCount}`, note: t(`${P}.cards.lostUncounted`, { n: data.value.overview.lostCount }), color: '#ef7777' },
  {
    label: t(`${P}.cards.behaviors`),
    value: data.value.isTask ? t(`${P}.cards.unitItems`, { n: data.value.behaviors.length }) : '—',
    note: data.value.isTask ? t(`${P}.cards.behaviorsNote`) : t(`${P}.cards.noBehaviorsNote`),
    color: '#aa87f5',
  },
])

const hourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1 } }),
  yAxis: valAxis(t(`${P}.charts.axisActivityCount`)),
  series: [barSeries(t(`${P}.charts.seriesMainPeriod`), data.value.hourMain, ACCENT), barSeries(t(`${P}.charts.seriesComparePeriod`), data.value.hourCompare, '#e6b01d')],
}))
const monthlyOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.value.monthly.labels),
  yAxis: valAxis(t(`${P}.charts.axisRecordCount`)),
  series: [lineSeries(t(`${P}.charts.seriesMonthly`), data.value.monthly.values, ACCENT, { areaStyle: { color: 'rgba(23,199,187,0.12)' } })],
}))
const periodOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.value.periodCompare.labels),
  yAxis: valAxis(t(`${P}.charts.axisRecordCount`)),
  series: [barSeries(t(`${P}.charts.axisRecordCount`), data.value.periodCompare.values, '#5298ff', { barWidth: 56 })],
}))
const enterOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 80 },
  xAxis: valAxis(t(`${P}.charts.axisEnterCount`)),
  yAxis: catAxis(data.value.hotPoints.enters.map((p) => p.name)),
  series: [barSeries(t(`${P}.charts.axisEnterCount`), data.value.hotPoints.enters.map((p) => p.count), ACCENT, { barMaxWidth: 16 })],
}))
const leaveOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 80 },
  xAxis: valAxis(t(`${P}.charts.axisLeaveCount`)),
  yAxis: catAxis(data.value.hotPoints.leaves.map((p) => p.name)),
  series: [barSeries(t(`${P}.charts.axisLeaveCount`), data.value.hotPoints.leaves.map((p) => p.count), '#e6b01d', { barMaxHeight: 16 })],
}))
const heatOption = computed(() => {
  const d = data.value.heat
  return {
    tooltip: {
      ...TOOLTIP,
      trigger: 'item',
      formatter: (p) => `${fmtCoord(d.lonBins[p.value[0]], d.latBins[p.value[1]])}<br/>${t(`${P}.charts.trackDensity`)} ${p.value[2]}`,
    },
    grid: { left: 52, right: 20, top: 18, bottom: 64 },
    xAxis: catAxis(d.lonBins.map((x) => x.toFixed(2)), { axisLabel: { color: '#a6b0c0', fontSize: 14, rotate: 38 } }),
    yAxis: catAxis(d.latBins.map((y) => y.toFixed(2))),
    visualMap: heatVisualMap(24, { orient: 'vertical', left: 4, top: 'center', itemHeight: 80 }),
    series: [{ type: 'heatmap', data: d.data, itemStyle: { borderColor: '#16161a', borderWidth: 1 } }],
  }
})
</script>
