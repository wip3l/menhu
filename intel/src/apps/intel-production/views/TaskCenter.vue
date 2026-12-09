<template>
  <section class="ip-shell">
    <!-- ==================== 视图A：统一分析任务列表 ==================== -->
    <template v-if="!activeTask">
      <!-- 顶部统计与筛选卡片 -->
      <div class="ip-card ip-filter-card">
        <div class="ip-type-strip">
          <button
            type="button"
            class="ip-type-stat"
            :class="{ 'is-active': !filters.type }"
            @click="filters.type = ''"
          >
            <span class="ip-type-stat-label">
              <i class="iconfont icon-task-management" style="color: #64b8ff"></i>
              全部任务
            </span>
            <strong style="color: #64b8ff">{{ taskStore.tasks.length }}</strong>
          </button>
          <button
            v-for="tp in TASK_TYPES"
            :key="tp.key"
            type="button"
            class="ip-type-stat"
            :class="{ 'is-active': filters.type === tp.key }"
            @click="filters.type = filters.type === tp.key ? '' : tp.key"
          >
            <span class="ip-type-stat-label">
              <i class="iconfont" :class="tp.icon" :style="{ color: tp.color }"></i>
              {{ tp.shortLabel }}
            </span>
            <strong :style="{ color: tp.color }">{{ countByType[tp.key] || 0 }}</strong>
          </button>
        </div>

        <form class="ip-filter-row" @submit.prevent="page = 1">
          <div class="ip-filter-item">
            <label for="tc-kw">关键词</label>
            <el-input
              id="tc-kw"
              v-model="filters.kw"
              placeholder="搜索任务名称 / 参数 / 分析区域"
              clearable
              style="width: 245px"
            />
          </div>
          <div class="ip-filter-item">
            <label for="tc-type">任务类型</label>
            <el-select id="tc-type" v-model="filters.type" clearable placeholder="全部类型" style="width: 148px">
              <el-option v-for="tp in TASK_TYPES" :key="tp.key" :label="tp.label" :value="tp.key" />
            </el-select>
          </div>
          <div class="ip-filter-item">
            <label for="tc-status">任务状态</label>
            <el-select id="tc-status" v-model="filters.status" clearable placeholder="全部状态" style="width: 124px">
              <el-option v-for="s in STATUS_LIST" :key="s" :label="s" :value="s" />
            </el-select>
          </div>
          <div class="ip-filter-actions">
            <el-button @click="resetFilters">重置</el-button>
          </div>
          <div class="ip-filter-spacer"></div>
          <el-button type="primary" @click="openCreate()">
            <i class="iconfont icon-add"></i>新建分析任务
          </el-button>
        </form>
      </div>

      <!-- 任务列表表格卡片 -->
      <div class="ip-card ip-table-card">
        <header class="ip-table-head">
          <div class="ip-table-head-left">
            <span class="ip-section-title">分析任务列表</span>
            <span class="ip-count-pill">共 <b>{{ filteredTasks.length }}</b> 项任务</span>
          </div>
        </header>

        <div class="ip-table-body">
          <el-table :data="pagedTasks" height="100%" :row-key="(r) => r.id">
            <el-table-column label="任务名称" min-width="190">
              <template #default="{ row }">
                <button type="button" class="tc-name-link" :title="row.name" @click="openTask(row)">
                  {{ row.name }}
                </button>
                <div class="tc-sub-id mono">{{ row.id }}</div>
              </template>
            </el-table-column>

            <el-table-column label="任务类型" width="120" align="center">
              <template #default="{ row }">
                <span class="tc-type-pill" :style="{ '--tp-color': typeMeta(row.type).color }">
                  <i class="iconfont" :class="typeMeta(row.type).icon"></i>
                  {{ typeMeta(row.type).shortLabel }}
                </span>
              </template>
            </el-table-column>

            <el-table-column label="时间范围" width="144">
              <template #default="{ row }">
                <div class="tc-range-stack mono">
                  <span>{{ row.params?.timeRange?.[0] || '2026-04-01' }}</span>
                  <small>至 {{ row.params?.timeRange?.[1] || '2026-09-30' }}</small>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="对象筛选参数" min-width="260">
              <template #default="{ row }">
                <div class="ip-param-tags">
                  <span
                    v-for="(chip, idx) in formatObjectFilters(row)"
                    :key="idx"
                    class="ip-param-chip"
                    :class="chip.tone ? `is-${chip.tone}` : ''"
                    :title="chip.title || `${chip.label}：${chip.value}`"
                  >
                    <em>{{ chip.label }}:</em>{{ chip.value }}
                  </span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="区域 / 空间范围" min-width="160">
              <template #default="{ row }">
                <div class="tc-region-cell">
                  <span class="tc-region-name" :title="formatRegionInfo(row).text">{{ formatRegionInfo(row).text }}</span>
                  <span v-if="formatRegionInfo(row).kind" class="tc-region-kind">{{ formatRegionInfo(row).kind }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="状态 / 最近分析" width="156">
              <template #default="{ row }">
                <div class="tc-status-cell">
                  <el-tag :type="STATUS_TAG_MAP[row.status] || 'info'" size="small" effect="plain">
                    {{ row.status }}
                  </el-tag>
                  <small class="mono tc-time">{{ row.lastRunAt }}</small>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="操作" width="236" fixed="right">
              <template #default="{ row }">
                <div class="tc-ops">
                  <template v-if="hasTaskResult(row)">
                    <el-button link type="primary" @click="openTask(row, 'result')">查看结果</el-button>
                    <el-button link type="primary" @click="openTask(row, 'params')">任务参数</el-button>
                    <el-button link type="primary" :disabled="row.status === '分析中'" @click="rerun(row)">重算</el-button>
                  </template>
                  <template v-else>
                    <el-button link type="primary" @click="openTask(row, 'params')">配置并分析</el-button>
                  </template>
                  <el-button link type="danger" @click="confirmDelete(row)">删除</el-button>
                </div>
              </template>
            </el-table-column>

            <template #empty>
              <el-empty description="暂无匹配的分析任务，点击「新建分析任务」创建" :image-size="64" />
            </template>
          </el-table>
        </div>

        <footer class="ip-table-foot">
          <el-pagination
            layout="total, prev, pager, next"
            :total="filteredTasks.length"
            :page-size="pageSize"
            :current-page="page"
            @current-change="page = $event"
          />
        </footer>
      </div>
    </template>

    <!-- ==================== 视图B：统一任务工作台（任务参数 + 分析结果） ==================== -->
    <template v-else>
      <!-- 顶部工作台标题栏：含任务信息、已有结果时的参数/结果 Tab 切换、以及直接发起任务执行按钮 -->
      <header class="ip-card ip-head-bar tc-workspace-bar">
        <div class="ip-head-left tc-head-left">
          <el-button size="small" @click="backToList">
            <i class="iconfont icon-back"></i>返回任务列表
          </el-button>
          <span class="tc-type-pill" :style="{ '--tp-color': typeMeta(activeTask.type).color }">
            <i class="iconfont" :class="typeMeta(activeTask.type).icon"></i>
            {{ typeMeta(activeTask.type).label }}
          </span>
          <template v-if="activeTab === 'params' && editingTitle">
            <el-input
              ref="titleInputRef"
              v-model="taskDraft.name"
              size="small"
              maxlength="80"
              style="width: 280px"
              @blur="finishTitleEdit"
              @keyup.enter="finishTitleEdit"
            />
          </template>
          <div v-else class="tc-title-wrap">
            <h1 class="tc-result-title" :title="activeTab === 'params' ? taskDraft.name : activeTask.name">
              {{ activeTab === 'params' ? taskDraft.name : activeTask.name }}
            </h1>
            <button
              v-if="activeTab === 'params'"
              type="button"
              class="tc-rename-btn"
              title="修改任务名称"
              @click="startTitleEdit"
            >
              <i class="iconfont icon-edit"></i>
            </button>
          </div>
          <el-tag :type="STATUS_TAG_MAP[activeTask.status] || 'info'" size="small" effect="plain">
            {{ activeTask.status }}
          </el-tag>
        </div>

        <!-- 已有结果的任务：顶部通过 Tab 在「任务参数」与「分析结果」之间切换 -->
        <div
          v-if="activeTaskHasResult"
          class="tc-view-tabs"
          role="tablist"
          aria-label="任务视图切换"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'params'"
            :class="{ 'is-active': activeTab === 'params' }"
            @click="switchTab('params')"
          >
            <i class="iconfont icon-config"></i>
            任务参数
            <span v-if="isDraftDirty" class="tc-dirty-dot" title="参数有未保存修改"></span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'result'"
            :class="{ 'is-active': activeTab === 'result' }"
            @click="switchTab('result')"
          >
            <i class="iconfont icon-statistic-analysis"></i>
            分析结果
          </button>
        </div>

        <div class="ip-head-right">
          <template v-if="activeTab === 'params'">
            <el-button size="small" :disabled="running" @click="saveDraftParams">
              保存参数
            </el-button>
            <el-button size="small" type="primary" :loading="running" @click="executeFromParams">
              <i class="iconfont icon-analysis"></i>
              {{ activeTaskHasResult ? (isDraftDirty ? '保存并重新分析' : '重新分析') : '开始分析' }}
            </el-button>
          </template>
          <template v-else>
            <el-button size="small" :loading="running" @click="rerunActive">重新分析</el-button>
            <ResultExportBar :name="activeTask.name" :task-type="activeTask.type" />
          </template>
        </div>
      </header>

      <!-- Tab 1：任务参数与分析区域配置页面 -->
      <div v-if="activeTab === 'params'" v-loading="running" class="tc-param-stage">
        <TaskParamWorkspace
          ref="paramWorkspaceRef"
          :key="activeTask.id"
          :task="activeTask"
          :draft="taskDraft"
        />
      </div>

      <!-- Tab 2：任务分析结果页面 -->
      <template v-else>
        <!-- 当前任务参数口径条 -->
        <div class="ip-param-strip">
          <div class="ip-param-item">
            <span>时间范围</span>
            <strong class="mono">{{ formatTimeRange(activeTask.params) }}</strong>
          </div>
          <i class="ip-param-sep" aria-hidden="true"></i>
          <div class="ip-param-item">
            <span>对象筛选</span>
            <div class="ip-param-tags">
              <span
                v-for="(chip, idx) in formatObjectFilters(activeTask)"
                :key="idx"
                class="ip-param-chip"
                :class="chip.tone ? `is-${chip.tone}` : ''"
                :title="chip.title || `${chip.label}：${chip.value}`"
              >
                <em>{{ chip.label }}:</em>{{ chip.value }}
              </span>
            </div>
          </div>
          <i class="ip-param-sep" aria-hidden="true"></i>
          <div class="ip-param-item">
            <span>分析区域</span>
            <strong>{{ formatRegionInfo(activeTask).text }}</strong>
          </div>
        </div>

        <!-- 专属任务结果主体 -->
        <div v-loading="running" class="tc-result-body">
          <component :is="activeResultComponent" :key="`${activeTask.id}-${resultVersion}`" :task="activeTask" />
        </div>
      </template>
    </template>

    <!-- 新建任务弹窗（仅选择任务类型 + 填入任务名称） -->
    <TaskFormDialog
      v-model="dialogVisible"
      :preset-type="presetType"
      @confirm="handleCreateConfirm"
    />
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import TaskFormDialog from '../components/TaskFormDialog.vue'
import TaskParamWorkspace from '../components/TaskParamWorkspace.vue'
import ResultExportBar from '../components/ResultExportBar.vue'
import AreaResult from '../components/results/AreaResult.vue'
import TimeResult from '../components/results/TimeResult.vue'
import RouteResult from '../components/results/RouteResult.vue'
import AirportResult from '../components/results/AirportResult.vue'
import EmResult from '../components/results/EmResult.vue'
import CommNetResult from '../components/results/CommNetResult.vue'
import {
  STATUS_TAG_MAP,
  TASK_TYPES,
  TASK_TYPE_MAP,
  createTask,
  defaultParamsForType,
  deleteTask,
  formatObjectFilters,
  formatRegionInfo,
  formatTimeRange,
  markTaskDone,
  markTaskRunning,
  taskStore,
  updateTask,
} from '../store/tasks.js'
import '../styles.css'

const route = useRoute()
const router = useRouter()

const STATUS_LIST = ['已完成', '分析中', '未分析', '分析失败']
const RESULT_COMPONENTS = {
  area: AreaResult,
  time: TimeResult,
  route: RouteResult,
  airport: AirportResult,
  em: EmResult,
  commnet: CommNetResult,
}

const filters = reactive({
  kw: '',
  type: '',
  status: '',
})
const page = ref(1)
const pageSize = 10

const activeTaskId = ref('')
const activeTab = ref('params') // 'params' | 'result'
const running = ref(false)
const resultVersion = ref(0)

const paramWorkspaceRef = ref(null)
const titleInputRef = ref(null)
const editingTitle = ref(false)

const taskDraft = reactive({
  name: '',
  params: defaultParamsForType('area'),
})

const dialogVisible = ref(false)
const presetType = ref('')

const typeMeta = (key) => TASK_TYPE_MAP[key] || TASK_TYPES[0]
const hasTaskResult = (task) => Boolean(task && (task.hasResult || task.status === '已完成'))

const countByType = computed(() => {
  const map = {}
  for (const t of taskStore.tasks) {
    map[t.type] = (map[t.type] || 0) + 1
  }
  return map
})

const filteredTasks = computed(() => {
  const kw = filters.kw.trim().toLowerCase()
  return taskStore.tasks.filter((task) => {
    if (filters.type && task.type !== filters.type) return false
    if (filters.status && task.status !== filters.status) return false
    if (!kw) return true
    const pool = [
      task.id,
      task.name,
      typeMeta(task.type).label,
      formatTimeRange(task.params),
      formatRegionInfo(task).text,
      ...formatObjectFilters(task).map((c) => `${c.label}${c.value}`),
    ]
      .join(' ')
      .toLowerCase()
    return pool.includes(kw)
  })
})

const pagedTasks = computed(() => {
  const start = (page.value - 1) * pageSize
  return filteredTasks.value.slice(start, start + pageSize)
})

watch([() => filters.kw, () => filters.type, () => filters.status], () => {
  page.value = 1
})

const activeTask = computed(() => taskStore.tasks.find((t) => t.id === activeTaskId.value) || null)
const activeTaskHasResult = computed(() => hasTaskResult(activeTask.value))
const activeResultComponent = computed(() =>
  activeTask.value ? RESULT_COMPONENTS[activeTask.value.type] || AreaResult : null
)

const isDraftDirty = computed(() => {
  if (!activeTask.value) return false
  if (taskDraft.name.trim() !== activeTask.value.name) return true
  return JSON.stringify(taskDraft.params) !== JSON.stringify(activeTask.value.params)
})

const loadTaskIntoDraft = (task) => {
  if (!task) return
  editingTitle.value = false
  taskDraft.name = task.name
  taskDraft.params = {
    ...defaultParamsForType(task.type),
    ...JSON.parse(JSON.stringify(task.params || {})),
  }
}

const resetFilters = () => {
  filters.kw = ''
  filters.type = ''
  filters.status = ''
  page.value = 1
}

const openCreate = (type = '') => {
  presetType.value = type || filters.type || 'area'
  dialogVisible.value = true
}

const openTask = (task, preferredTab = '') => {
  if (!task) return
  activeTaskId.value = task.id
  loadTaskIntoDraft(task)
  const canShowResult = hasTaskResult(task)
  if (preferredTab === 'params') {
    activeTab.value = 'params'
  } else if (preferredTab === 'result' && canShowResult) {
    activeTab.value = 'result'
  } else {
    activeTab.value = canShowResult ? 'result' : 'params'
  }
}

const switchTab = (tab) => {
  if (tab === 'result' && !activeTaskHasResult.value) return
  if (activeTab.value === 'params' && tab === 'result') {
    paramWorkspaceRef.value?.syncPendingArea?.()
  }
  editingTitle.value = false
  activeTab.value = tab
}

const startTitleEdit = () => {
  editingTitle.value = true
  nextTick(() => {
    titleInputRef.value?.focus?.()
  })
}

const finishTitleEdit = () => {
  if (!taskDraft.name.trim() && activeTask.value) {
    taskDraft.name = activeTask.value.name
  }
  editingTitle.value = false
}

const backToList = () => {
  editingTitle.value = false
  activeTaskId.value = ''
  if (route.query.taskId) {
    router.replace({ name: 'taskCenter', query: filters.type ? { type: filters.type } : {} })
  }
}

const handleCreateConfirm = ({ type, name }) => {
  const created = createTask({ type, name, runNow: false })
  openTask(created, 'params')
  ElMessage.success(`已创建任务「${created.name}」，请设置分析区域与任务参数后发起分析`)
}

const saveDraftParams = () => {
  if (!activeTask.value) return
  const ok = paramWorkspaceRef.value?.prepareForSubmit({ requireAreaIfNeeded: false })
  if (!ok) return
  const trimmedName = taskDraft.name.trim()
  if (!trimmedName) {
    ElMessage.warning('任务名称不能为空')
    return
  }
  const updated = updateTask(activeTask.value.id, {
    name: trimmedName,
    params: taskDraft.params,
    runNow: false,
  })
  if (updated) {
    loadTaskIntoDraft(updated)
    ElMessage.success('任务参数与分析区域已保存')
  }
}

const runAnalysisFlow = (taskId, { switchToResult = true, doneText = '分析完成，结果已更新' } = {}) => {
  markTaskRunning(taskId)
  running.value = true
  setTimeout(() => {
    const doneTask = markTaskDone(taskId)
    running.value = false
    resultVersion.value += 1
    if (doneTask && activeTaskId.value === taskId) {
      loadTaskIntoDraft(doneTask)
      if (switchToResult) activeTab.value = 'result'
    }
    ElMessage.success(doneText)
  }, 650)
}

const executeFromParams = () => {
  if (!activeTask.value) return
  const ok = paramWorkspaceRef.value?.prepareForSubmit({ requireAreaIfNeeded: true })
  if (!ok) return
  const trimmedName = taskDraft.name.trim()
  if (!trimmedName) {
    ElMessage.warning('任务名称不能为空')
    return
  }
  const hadResult = activeTaskHasResult.value
  updateTask(activeTask.value.id, {
    name: trimmedName,
    params: taskDraft.params,
    runNow: false,
  })
  runAnalysisFlow(activeTask.value.id, {
    switchToResult: true,
    doneText: hadResult ? '任务参数已更新并重新分析完成' : `「${trimmedName}」分析完成，已切换至分析结果`,
  })
}

const rerun = (task) => {
  markTaskRunning(task.id)
  ElMessage.info(`正在重新执行「${task.name}」...`)
  setTimeout(() => {
    markTaskDone(task.id)
    resultVersion.value += 1
    ElMessage.success(`「${task.name}」重算完成`)
  }, 800)
}

const rerunActive = () => {
  if (!activeTask.value) return
  runAnalysisFlow(activeTask.value.id, { switchToResult: true })
}

const confirmDelete = async (task) => {
  try {
    await ElMessageBox.confirm(`确认删除分析任务「${task.name}」吗？`, '删除任务', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
    })
    deleteTask(task.id)
    ElMessage.success('任务已删除')
  } catch {
    /* 取消 */
  }
}

const applyRouteQuery = () => {
  const qType = String(route.query.type || '')
  if (qType && TASK_TYPE_MAP[qType]) {
    filters.type = qType
  }
  const qTaskId = String(route.query.taskId || '')
  if (qTaskId) {
    const found = taskStore.tasks.find((t) => t.id === qTaskId)
    if (found) {
      const qTab = String(route.query.tab || '')
      openTask(found, qTab === 'params' || qTab === 'result' ? qTab : '')
    }
  }
  const qCreate = String(route.query.create || '')
  if (qCreate && TASK_TYPE_MAP[qCreate]) {
    openCreate(qCreate)
    router.replace({ name: 'taskCenter' })
  }
}

onMounted(applyRouteQuery)
watch(() => route.query, applyRouteQuery, { deep: true })
</script>

<style scoped>
.tc-name-link {
  display: block;
  max-width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: #64b8ff;
  font-size: 14px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.tc-name-link:hover {
  color: #8cc8ff;
  text-decoration: underline;
}
.tc-sub-id {
  font-size: 14px;
  color: #6f86a0;
  line-height: 1.4;
}

.tc-type-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border: 1px solid color-mix(in srgb, var(--tp-color, #64b8ff) 42%, transparent);
  border-radius: 3px;
  background: color-mix(in srgb, var(--tp-color, #64b8ff) 13%, transparent);
  color: color-mix(in srgb, var(--tp-color, #64b8ff) 85%, #ffffff);
  font-size: 14px;
  white-space: nowrap;
  flex-shrink: 0;
}
.tc-type-pill i {
  font-size: 14px;
}

.tc-range-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
  line-height: 1.3;
  color: #c5d4e4;
  white-space: nowrap;
}
.tc-range-stack small {
  font-size: 14px;
  color: #8b9cb0;
}

.tc-region-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tc-region-name {
  font-size: 14px;
  color: #e2ecf5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tc-region-kind {
  font-size: 14px;
  color: #7d96ae;
}

.tc-status-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}
.tc-time {
  font-size: 14px;
  color: #7d96ae;
  white-space: nowrap;
}

.tc-ops {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.tc-ops .el-button {
  margin-left: 0;
  padding: 2px 2px;
  font-size: 14px;
}

/* 工作台顶栏 */
.tc-workspace-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 14px;
}
.tc-head-left {
  flex: 1;
  min-width: 0;
}
.tc-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.tc-result-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
  color: #ebf4fe;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 340px;
}
.tc-rename-btn {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: #7d96ae;
  cursor: pointer;
  flex-shrink: 0;
  transition: color 0.15s, border-color 0.15s, background 0.15s;
}
.tc-rename-btn:hover {
  color: #64b8ff;
  border-color: rgba(100, 184, 255, 0.4);
  background: rgba(100, 184, 255, 0.1);
}
.tc-rename-btn i {
  font-size: 14px;
}

/* 顶部「任务参数 / 分析结果」Tab 切换 */
.tc-view-tabs {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 5px;
  background: #081322;
  gap: 2px;
  flex-shrink: 0;
}
.tc-view-tabs button {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 13px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}
.tc-view-tabs button i {
  font-size: 14px;
}
.tc-view-tabs button:hover:not(.is-active) {
  color: #e2ecf5;
  background: rgba(255, 255, 255, 0.05);
}
.tc-view-tabs button.is-active {
  background: #64b8ff;
  color: #081525;
  font-weight: 600;
}
.tc-dirty-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e6b01d;
  box-shadow: 0 0 5px rgba(230, 176, 29, 0.85);
}
.tc-view-tabs button.is-active .tc-dirty-dot {
  background: #081525;
  box-shadow: none;
}

.tc-param-stage {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.tc-result-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
