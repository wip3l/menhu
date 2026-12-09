<template>
  <section class="ip-page ip-fluid">
    <!-- ============ 模式A:任务列表 ============ -->
    <template v-if="mode === 'list'">
      <div class="ip-toolbar">
        <div class="ip-toolbar-title">
          <i class="iconfont icon-time" style="color: #5298ff; font-size: 20px"></i>
          <span class="text-ellipsis">{{ $t('intelProduction.views.timePatterns.pageTitle') }}</span>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button type="primary" @click="createVisible = true"><i class="iconfont icon-add"></i>&nbsp;{{ $t('intelProduction.create') }}</el-button>
        </div>
      </div>

      <form class="ip-filters" @submit.prevent="loadList">
        <div class="filter-field">
          <label for="tm-kw">{{ $t('intelProduction.taskName') }}</label>
          <el-input id="tm-kw" v-model="listFilters.kw" :placeholder="$t('intelProduction.views.timePatterns.list.searchPlaceholder')" clearable />
        </div>
        <div class="filter-field">
          <label for="tm-status">{{ $t('intelProduction.status') }}</label>
          <el-select id="tm-status" v-model="listFilters.status" :placeholder="$t('intelProduction.views.timePatterns.filters.allStatus')" clearable>
            <el-option v-for="s in statuses" :key="s" :label="s" :value="s" />
          </el-select>
        </div>
        <div class="filter-buttons">
          <el-button type="primary" native-type="submit"><i class="iconfont icon-search"></i>&nbsp;{{ $t('intelProduction.query') }}</el-button>
          <el-button @click="resetList">{{ $t('intelProduction.reset') }}</el-button>
        </div>
      </form>

      <div class="ip-summary">
        <div>
          <span class="summary-title">{{ $t('intelProduction.views.timePatterns.list.summaryTitle') }}</span>
          <span class="summary-count">{{ $t('intelProduction.count', { total: filteredTasks.length }) }}</span>
        </div>
        <span class="sample-tip">{{ $t('intelProduction.views.timePatterns.list.tip') }}</span>
      </div>

      <div class="ip-table-wrap">
        <el-table :data="pagedTasks" height="100%" :row-key="(r) => r.id">
          <el-table-column prop="name" :label="$t('intelProduction.taskName')" min-width="220" show-overflow-tooltip />
          <el-table-column prop="note" :label="$t('intelProduction.taskNote')" min-width="200" show-overflow-tooltip />
          <el-table-column prop="scope" :label="$t('intelProduction.views.timePatterns.list.scopeCol')" min-width="160" show-overflow-tooltip />
          <el-table-column prop="range" :label="$t('intelProduction.views.timePatterns.filters.range')" min-width="180" />
          <el-table-column prop="area" :label="$t('intelProduction.views.timePatterns.filters.area')" min-width="110" />
          <el-table-column prop="creator" :label="$t('intelProduction.creator')" min-width="98" />
          <el-table-column prop="created" :label="$t('intelProduction.createTime')" min-width="174" />
          <el-table-column prop="lastRun" :label="$t('intelProduction.lastAnalysisTime')" min-width="174" />
          <el-table-column :label="$t('intelProduction.status')" min-width="112" align="center">
            <template #default="{ row }"><el-tag :type="STATUS_TAG[row.status]" size="small">{{ row.status }}</el-tag></template>
          </el-table-column>
          <el-table-column :label="$t('intelProduction.operation')" width="200" fixed="right">
            <template #default="{ row }">
              <el-button :disabled="!(row.hasResult || row.status === '已完成')" link type="primary" :title="$t('intelProduction.views.shared.result.viewResult')" :aria-label="$t('intelProduction.views.shared.result.viewResult')" @click="viewResult(row)"><i class="iconfont icon-details"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.open')" :aria-label="$t('intelProduction.open')" @click="openTask(row)"><i class="iconfont icon-enter"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.copy')" :aria-label="$t('intelProduction.copy')" @click="copyTask(row)"><i class="iconfont icon-copy"></i></el-button>
              <el-button link type="primary" :title="row.hasResult || row.status === '已完成' ? $t('intelProduction.rerun') : $t('intelProduction.startAnalysis')" :aria-label="row.hasResult || row.status === '已完成' ? $t('intelProduction.rerun') : $t('intelProduction.startAnalysis')" :disabled="row.status === '分析中'" @click="rerunTask(row)"><i class="iconfont" :class="row.hasResult || row.status === '已完成' ? 'icon-refresh' : 'icon-start'"></i></el-button>
              <el-button link type="danger" :title="$t('intelProduction.remove')" :aria-label="$t('intelProduction.remove')" @click="removeTask(row)"><i class="iconfont icon-delete"></i></el-button>
            </template>
          </el-table-column>
          <template #empty>{{ $t('intelProduction.views.timePatterns.list.empty') }}</template>
        </el-table>
      </div>
      <footer class="ip-pagination space-between vertical-center">
        <span class="page-description">{{ $t('intelProduction.views.timePatterns.list.footerDesc') }}</span>
        <el-pagination
          layout="total, prev, pager, next"
          :total="filteredTasks.length"
          :page-size="pageSize"
          :current-page="page"
          @current-change="page = $event"
        />
      </footer>

      <el-dialog v-model="createVisible" :title="$t('intelProduction.views.timePatterns.createDialog.title')" width="520px">
        <el-form label-width="90px">
          <el-form-item :label="$t('intelProduction.taskName')" required>
            <el-input v-model="createForm.name" :placeholder="$t('intelProduction.views.timePatterns.createDialog.namePlaceholder')" />
          </el-form-item>
          <el-form-item :label="$t('intelProduction.taskNote')">
            <el-input v-model="createForm.note" type="textarea" :rows="3" :placeholder="$t('intelProduction.views.timePatterns.createDialog.notePlaceholder')" />
          </el-form-item>
          <el-form-item :label="$t('intelProduction.views.timePatterns.createDialog.tagLabel')">
            <el-input v-model="createForm.tag" :placeholder="$t('intelProduction.views.timePatterns.createDialog.tagPlaceholder')" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="createVisible = false">{{ $t('oper.cancel') }}</el-button>
          <el-button type="primary" @click="submitCreate">{{ $t('intelProduction.views.timePatterns.createDialog.save') }}</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ============ 模式B:时间规律分析界面 ============ -->
    <template v-else>
      <div class="ip-toolbar">
        <el-button @click="mode = 'list'"><i class="iconfont icon-back"></i>&nbsp;{{ $t('intelProduction.backToList') }}</el-button>
        <div class="ip-toolbar-title">
          <i class="iconfont icon-time" style="color: #5298ff; font-size: 20px"></i>
          <span class="text-ellipsis">{{ activeTask.name }}</span>
          <el-tag :type="STATUS_TAG[activeTask.status]" size="small">{{ activeTask.status }}</el-tag>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button v-if="analyzed" @click="analyzed = false"><i class="iconfont icon-spatio-temporal"></i>&nbsp;GIS圈选与范围</el-button>
          <ResultExportBar :name="activeTask.name" />
        </div>
      </div>

      <map-workbench v-if="!analyzed && !running" :task="activeTask" @back="mode = 'list'" @analyze="runAnalysis" />

      <div v-else v-loading="running" class="ip-result">
        <StatCards :cards="overviewCards.slice(0, 4)" :cols="4" style="margin-bottom: 12px" />
        <el-tabs v-model="tab" class="ip-result-tabs">
          <!-- 1. 活动时段频次 (3.3.1) -->
          <el-tab-pane label="活动时段频次" name="dist">
            <div class="ip-charts cols-2">
              <ChartPanel :title="$t('intelProduction.views.timePatterns.panels.hourTitle')" :note="$t('intelProduction.views.timePatterns.panels.hourNote')" is-chart accent="#5298ff">
                <EChart :option="hourOption" :height="264" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.timePatterns.panels.heatTitle')" :note="$t('intelProduction.views.timePatterns.panels.heatNote')" is-chart accent="#5298ff">
                <EChart :option="heatOption" :height="264" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.timePatterns.panels.dailyTitle')" :note="$t('intelProduction.views.timePatterns.panels.dailyNote')" is-chart accent="#17c7bb">
                <EChart :option="dailyOption" :height="250" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.timePatterns.panels.monthlyTitle')" :note="$t('intelProduction.views.timePatterns.panels.monthlyNote')" is-chart accent="#17c7bb">
                <EChart :option="monthlyOption" :height="250" />
              </ChartPanel>
            </div>
          </el-tab-pane>

          <!-- 2. 周期与时段规律 (3.3.1) -->
          <el-tab-pane label="周期与时段规律" name="cycle">
            <div class="ip-charts cols-2">
              <ChartPanel :title="$t('intelProduction.views.timePatterns.panels.trendTitle')" :note="$t('intelProduction.views.timePatterns.panels.trendNote')" is-chart accent="#7e5cf3">
                <EChart :option="trendOption" :height="280" />
              </ChartPanel>
              <ChartPanel :title="$t('intelProduction.views.timePatterns.panels.cycleTitle')" :note="$t('intelProduction.views.timePatterns.panels.cycleNote')">
                <el-table :data="data.cycles" height="280">
                  <el-table-column prop="name" :label="$t('intelProduction.views.timePatterns.cycleCol.name')" width="112" />
                  <el-table-column prop="period" :label="$t('intelProduction.views.timePatterns.cycleCol.period')" width="118" />
                  <el-table-column prop="repeats" :label="$t('intelProduction.views.timePatterns.cycleCol.repeats')" width="104" align="center" />
                  <el-table-column prop="cover" :label="$t('intelProduction.views.timePatterns.cycleCol.cover')" min-width="176" />
                  <el-table-column prop="evidence" :label="$t('intelProduction.views.timePatterns.cycleCol.evidence')" min-width="200" show-overflow-tooltip />
                  <el-table-column :label="$t('intelProduction.views.timePatterns.cycleCol.conclusion')" width="112" align="center">
                    <template #default="{ row }">
                      <el-tag :type="row.confidence === '稳定' ? 'success' : 'warning'" size="small">{{ row.confidence }}</el-tag>
                    </template>
                  </el-table-column>
                </el-table>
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
import { timePatternsData } from '../data/analyses.js'
import { TASKS, STATUS_TAG, TARGET_TYPES, MODELS, AREAS, TYPE_COLORS, HOURS } from '../data/world.js'
import { PALETTE, TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../utils/chart.js'
import '../styles.css'

const { t } = useI18n()
const T = (key) => t(`intelProduction.views.timePatterns.${key}`)

const ACCENT = '#5298ff'
const data = timePatternsData()
const statuses = ['未分析', '分析中', '已完成', '分析失败']

// ---------- 任务列表 ----------
const mode = ref('list')
const tasks = ref(TASKS.time.map((t) => ({ ...t })))
const listFilters = reactive({ kw: '', status: '' })
const page = ref(1)
const pageSize = 8
const createVisible = ref(false)
const createForm = reactive({ name: '', note: '', tag: '' })

// ---------- 成果出口由 ResultExportBar 组件统一承载(整编→审核签发→发布/归档) ----------

// 查看已有结果:直接进入分析界面展示结果(时间规律不单独设计结果界面,见功能文档 2.2)
const viewResult = (row) => {
  activeTask.value = row
  mode.value = 'analysis'
  analyzed.value = true
  tab.value = 'dist'
}

const filteredTasks = computed(() =>
  tasks.value.filter(
    (t) =>
      (!listFilters.kw || t.name.includes(listFilters.kw)) && (!listFilters.status || t.status === listFilters.status)
  )
)
const pagedTasks = computed(() => filteredTasks.value.slice((page.value - 1) * pageSize, page.value * pageSize))

const loadList = () => (page.value = 1)
const resetList = () => {
  listFilters.kw = ''
  listFilters.status = ''
  page.value = 1
}
const submitCreate = () => {
  if (!createForm.name.trim()) return window.$message.warning(T('msg.nameRequired'))
  tasks.value.unshift({
    id: `T-TM-${String(tasks.value.length + 1).padStart(2, '0')}`,
    name: createForm.name,
    note: createForm.note || '—',
    scope: createForm.tag || T('msg.notSet'),
    range: '2026-04-01 ~ 2026-09-30',
    area: T('filters.allAreas'),
    creator: T('msg.currentUser'),
    created: '2026-10-12 10:30',
    lastRun: '—',
    status: '未分析',
    hasResult: false,
  })
  createVisible.value = false
  createForm.name = ''
  createForm.note = ''
  createForm.tag = ''
  window.$message.success(T('msg.created'))
}
const route = useRoute()
const openTask = (row) => {
  activeTask.value = row
  mode.value = 'analysis'
  analyzed.value = Boolean(row.hasResult || row.status === '已完成')
  tab.value = 'dist'
}
const applyRouteTask = () => {
  const tid = route.query.taskId
  const open = route.query.open
  if (!tid) return
  const found = tasks.value.find((x) => x.id === tid) || {
    id: tid,
    name: route.query.taskName || '时间规律分析任务',
    area: route.query.area || '不限区域',
    status: open === 'result' ? '已完成' : '未分析',
    hasResult: open === 'result',
  }
  activeTask.value = found
  mode.value = 'analysis'
  analyzed.value = open !== 'workbench'
  tab.value = 'dist'
}
onMounted(applyRouteTask)
watch(() => [route.query.taskId, route.query.open], applyRouteTask)
const copyTask = (row) => {
  tasks.value.unshift({ ...row, id: `${row.id}-C${Date.now() % 1000}`, name: `${row.name}${T('msg.copySuffix')}`, status: '未分析', hasResult: false, lastRun: '—' })
  window.$message.success(T('msg.copied'))
}
const rerunTask = (row) => {
  row.status = '分析中'
  row.lastRun = '2026-10-12 10:32'
  window.$message.info(T('msg.rerunSubmitted'))
  setTimeout(() => {
    row.status = '已完成'
    row.hasResult = true
  }, 1600)
}
const removeTask = (row) => {
  tasks.value = tasks.value.filter((t) => t.id !== row.id)
  window.$message.success(T('msg.deleted'))
}

// ---------- 分析界面 ----------
const activeTask = ref(tasks.value[0])
const cond = reactive({ type: '', model: '', range: null, area: '' })
const running = ref(false)
const analyzed = ref(false)
const tab = ref('dist')
const noteText = ref('')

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
  tab.value = 'dist'
  setTimeout(() => {
    running.value = false
    window.$message.success(T('msg.analysisDone'))
  }, 1100)
}

const overviewCards = computed(() => [
  { label: T('cards.targetTotal'), value: data.overview.targetTotal, note: T('cards.noteTargets'), color: ACCENT },
  { label: T('cards.activeTargets'), value: data.overview.activeTargets, note: T('cards.noteActive') },
  { label: T('cards.activityTotal'), value: data.overview.activityTotal, note: T('cards.noteCount'), color: '#17c7bb' },
  { label: T('cards.totalHours'), value: data.overview.totalHours, note: T('cards.avgHoursNote', { v: data.overview.avgHours }) },
  { label: T('cards.peakHours'), value: data.overview.peakHours, note: data.overview.repeat },
  { label: T('cards.mainAreas'), value: data.overview.mainAreas, note: T('cards.noteAreas'), color: '#7e5cf3' },
  { label: T('cards.earliestLatest'), value: '—', note: `${data.overview.earliest} ~ ${data.overview.latest}`, color: '#e6b01d' },
  { label: T('cards.coverage'), value: '96.4%', note: data.overview.coverage, color: '#ef7777' },
])

const hourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1 } }),
  yAxis: valAxis(T('charts.activityCount')),
  series: [barSeries(T('charts.mainPeriod'), data.hourMain, ACCENT), barSeries(t('intelProduction.compareRange'), data.hourCompare, '#e6b01d')],
}))

const heatOption = computed(() => ({
  tooltip: { ...TOOLTIP_ITEM, formatter: (p) => `${WEEKDAY_LABELS[p.value[1]]} ${String(p.value[0]).padStart(2, '0')}:00<br/>${T('charts.heatTooltip', { n: p.value[2] })}` },
  grid: { left: 46, right: 16, top: 18, bottom: 62 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1 }, splitArea: { show: true, areaStyle: { color: ['#1b1d22', '#181a1f'] } } }),
  yAxis: catAxis(data.heat.days, { splitArea: { show: true, areaStyle: { color: ['#1b1d22', '#181a1f'] } } }),
  visualMap: heatVisualMap(120),
  series: [
    {
      type: 'heatmap',
      data: data.heat.data,
      label: { show: false },
      itemStyle: { borderColor: '#16161a', borderWidth: 1 },
      emphasis: { itemStyle: { shadowBlur: 6, shadowColor: 'rgba(82,152,255,0.5)' } },
    },
  ],
}))
const WEEKDAY_LABELS = data.heat.days

const dailyOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.daily.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 4, formatter: (v) => v.slice(5) } }),
  yAxis: valAxis(T('charts.activityCount')),
  series: [lineSeries(T('charts.dailyActivity'), data.daily.values, '#17c7bb', { areaStyle: { color: 'rgba(23,199,187,0.12)' } })],
}))

const monthlyOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.monthly.labels),
  yAxis: valAxis(T('charts.activityCount')),
  series: [barSeries(T('charts.monthlyActivity'), data.monthly.values, '#17c7bb')],
}))

const weekdayOption = computed(() => {
  const work = data.weekday.slice(0, 5).reduce((s, v) => s + v, 0)
  const rest = data.weekday.slice(5).reduce((s, v) => s + v, 0)
  return {
    tooltip: { ...TOOLTIP_ITEM, formatter: (p) => T('charts.weekdayTooltip', { b: p.name, c: p.value, d: p.percent }) },
    legend: legend(),
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '54%'],
        label: { color: '#a6b0c0' },
        data: [
          { name: T('charts.workday'), value: work, itemStyle: { color: ACCENT } },
          { name: T('charts.restday'), value: rest, itemStyle: { color: '#e6b01d' } },
        ],
      },
    ],
  }
})

const durationOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.duration.labels),
  yAxis: valAxis(T('charts.activityCount')),
  series: [barSeries(T('charts.durationDist'), data.duration.values, '#e6b01d')],
}))
const intervalOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.interval.labels),
  yAxis: valAxis(T('charts.activityCount')),
  series: [barSeries(T('charts.intervalDist'), data.interval.values, '#f39c3d')],
}))
const trendOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.monthly.labels),
  yAxis: valAxis(T('charts.activityCount')),
  series: [
    lineSeries(T('charts.monthlyVolume'), data.monthly.values, '#7e5cf3', { areaStyle: { color: 'rgba(126,92,243,0.12)' } }),
    lineSeries(T('charts.momChange'), data.monthly.values.map((v, i, a) => (i === 0 ? null : +(((v - a[i - 1]) / a[i - 1]) * 100).toFixed(1))), '#ef7777', { yAxisIndex: 1, connectNulls: false }),
  ],
  yAxis: [valAxis(T('charts.activityCount')), valAxis(T('charts.momPct'), { splitLine: { show: false } })],
}))

const spatioPeriodOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID, bottom: 60 },
  xAxis: catAxis(data.spatio.periods, { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
  yAxis: valAxis(T('charts.activityCount')),
  series: data.spatio.periodAreas.map((name, i) =>
    barSeries(name, data.spatio.periodMatrix.map((row) => row[i]), PALETTE[i % PALETTE.length])
  ),
}))
const spatioMonthOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID },
  xAxis: catAxis(data.monthly.labels),
  yAxis: valAxis(T('charts.activityCount')),
  series: data.spatio.monthSeries.map((s, i) => lineSeries(s.name, s.values, PALETTE[i % PALETTE.length])),
}))

const compareOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID, bottom: 84 },
  xAxis: catAxis(data.typeCompare.types, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0, rotate: 34 } }),
  yAxis: [valAxis(T('charts.activityCount')), valAxis(T('charts.avgDurationH'), { splitLine: { show: false } })],
  series: [
    barSeries(T('charts.activityQty'), data.typeCompare.counts, ACCENT),
    lineSeries(T('charts.avgDuration'), data.typeCompare.avgDurations, '#e6b01d', { yAxisIndex: 1 }),
  ],
}))

const groupRows = computed(() =>
  data.typeCompare.types.map((t, i) => ({
    type: t,
    targets: [4, 3, 5, 2, 6, 4, 3, 2][i] ?? 3,
    count: data.typeCompare.counts[i],
    avg: T('groupCol.avgValue', { v: data.typeCompare.avgDurations[i] }),
    peak: i % 2 ? '14:00-16:00' : '09:00-11:00',
  }))
)

</script>
