<template>
  <section class="ip-shell">
    <!-- ==================== 视图A：统一分析任务列表 ==================== -->
    <template v-if="!activeTask">
      <!-- 顶部统计与筛选卡片（对齐目标跟踪与分析系统视觉结构） -->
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
              placeholder="搜索任务名称 / 参数 / 区域"
              clearable
              style="width: 230px"
            />
          </div>
          <div class="ip-filter-item">
            <label for="tc-type">任务类型</label>
            <el-select id="tc-type" v-model="filters.type" clearable placeholder="全部类型" style="width: 145px">
              <el-option v-for="tp in TASK_TYPES" :key="tp.key" :label="tp.label" :value="tp.key" />
            </el-select>
          </div>
          <div class="ip-filter-item">
            <label for="tc-area">分析区域</label>
            <el-select id="tc-area" v-model="filters.areaId" clearable placeholder="全部区域" style="width: 155px">
              <el-option v-for="a in taskStore.areas" :key="a.id" :label="a.name" :value="a.id" />
            </el-select>
          </div>
          <div class="ip-filter-item">
            <label for="tc-status">任务状态</label>
            <el-select id="tc-status" v-model="filters.status" clearable placeholder="全部状态" style="width: 120px">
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
            <el-table-column label="任务名称" min-width="168">
              <template #default="{ row }">
                <button type="button" class="tc-name-link" :title="row.name" @click="openResult(row)">
                  {{ row.name }}
                </button>
                <div class="tc-sub-id mono">{{ row.id }}</div>
              </template>
            </el-table-column>

            <el-table-column label="任务类型" width="92" align="center">
              <template #default="{ row }">
                <span class="tc-type-pill" :style="{ '--tp-color': typeMeta(row.type).color }">
                  <i class="iconfont" :class="typeMeta(row.type).icon"></i>
                  {{ typeMeta(row.type).shortLabel }}
                </span>
              </template>
            </el-table-column>

            <el-table-column label="时间范围" width="128">
              <template #default="{ row }">
                <div class="tc-range-stack mono">
                  <span>{{ row.params?.timeRange?.[0] || '2026-04-01' }}</span>
                  <small>至 {{ row.params?.timeRange?.[1] || '2026-09-30' }}</small>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="对象筛选参数" min-width="165">
              <template #default="{ row }">
                <div class="ip-param-tags">
                  <span
                    v-for="(chip, idx) in formatObjectFilters(row)"
                    :key="idx"
                    class="ip-param-chip"
                    :class="chip.tone ? `is-${chip.tone}` : ''"
                    :title="`${chip.label}：${chip.value}`"
                  >
                    <em>{{ chip.label }}:</em>{{ chip.value }}
                  </span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="区域 / 空间范围" min-width="124">
              <template #default="{ row }">
                <div class="tc-region-cell">
                  <span class="tc-region-name" :title="formatRegionInfo(row).text">{{ formatRegionInfo(row).text }}</span>
                  <span v-if="formatRegionInfo(row).kind" class="tc-region-kind">{{ formatRegionInfo(row).kind }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="专项参数" min-width="138">
              <template #default="{ row }">
                <div class="ip-param-tags">
                  <span
                    v-for="(chip, idx) in formatExtraParams(row)"
                    :key="idx"
                    class="ip-param-chip"
                    :class="chip.tone ? `is-${chip.tone}` : ''"
                    :title="`${chip.label}：${chip.value}`"
                  >
                    <em>{{ chip.label }}:</em>{{ chip.value }}
                  </span>
                  <span v-if="!formatExtraParams(row).length" class="tc-muted">—</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="状态 / 最近分析" width="120">
              <template #default="{ row }">
                <div class="tc-status-cell">
                  <el-tag :type="STATUS_TAG_MAP[row.status] || 'info'" size="small" effect="plain">
                    {{ row.status }}
                  </el-tag>
                  <small class="mono tc-time">{{ row.lastRunAt }}</small>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="操作" width="166" fixed="right">
              <template #default="{ row }">
                <div class="tc-ops">
                  <el-button link type="primary" @click="openResult(row)">
                    {{ row.hasResult || row.status === '已完成' ? '查看结果' : '开始分析' }}
                  </el-button>
                  <el-button link type="primary" @click="openEdit(row)">参数</el-button>
                  <el-button link type="primary" :disabled="row.status === '分析中'" @click="rerun(row)">重算</el-button>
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

    <!-- ==================== 视图B：聚焦型任务分析结果 ==================== -->
    <template v-else>
      <!-- 紧凑结果顶栏 -->
      <header class="ip-card ip-head-bar">
        <div class="ip-head-left">
          <el-button size="small" @click="backToList">
            <i class="iconfont icon-back"></i>返回任务列表
          </el-button>
          <span class="tc-type-pill" :style="{ '--tp-color': typeMeta(activeTask.type).color }">
            <i class="iconfont" :class="typeMeta(activeTask.type).icon"></i>
            {{ typeMeta(activeTask.type).label }}
          </span>
          <h1 class="tc-result-title" :title="activeTask.name">{{ activeTask.name }}</h1>
          <el-tag :type="STATUS_TAG_MAP[activeTask.status] || 'info'" size="small" effect="plain">
            {{ activeTask.status }}
          </el-tag>
        </div>

        <div class="ip-head-right">
          <el-button size="small" @click="openEdit(activeTask)">调整参数</el-button>
          <el-button size="small" :loading="running" @click="rerunActive">重新分析</el-button>
          <ResultExportBar :name="activeTask.name" :task-type="activeTask.type" />
        </div>
      </header>

      <!-- 当前任务参数口径条（聚焦呈现，无冗余筛选控件） -->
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
        <template v-if="formatExtraParams(activeTask).length">
          <i class="ip-param-sep" aria-hidden="true"></i>
          <div class="ip-param-item">
            <span>专项参数</span>
            <div class="ip-param-tags">
              <span
                v-for="(chip, idx) in formatExtraParams(activeTask)"
                :key="idx"
                class="ip-param-chip"
                :class="chip.tone ? `is-${chip.tone}` : ''"
              >
                <em>{{ chip.label }}:</em>{{ chip.value }}
              </span>
            </div>
          </div>
        </template>
      </div>

      <!-- 专属任务结果主体 -->
      <div v-loading="running" class="tc-result-body">
        <component :is="activeResultComponent" :key="`${activeTask.id}-${resultVersion}`" :task="activeTask" />
      </div>
    </template>

    <!-- 统一新建 / 编辑任务参数弹窗 -->
    <TaskFormDialog
      v-model="dialogVisible"
      :edit-task="editingTask"
      :preset-type="presetType"
      :preset-area-id="presetAreaId"
      @saved="handleTaskSaved"
    />
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import TaskFormDialog from '../components/TaskFormDialog.vue'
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
  deleteTask,
  formatExtraParams,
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
  areaId: '',
  status: '',
})
const page = ref(1)
const pageSize = 10

const activeTaskId = ref('')
const running = ref(false)
const resultVersion = ref(0)

const dialogVisible = ref(false)
const editingTask = ref(null)
const presetType = ref('')
const presetAreaId = ref('')

const typeMeta = (key) => TASK_TYPE_MAP[key] || TASK_TYPES[0]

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
    if (filters.areaId && !(task.params?.areaIds || []).includes(filters.areaId)) return false
    if (!kw) return true
    const pool = [
      task.id,
      task.name,
      typeMeta(task.type).label,
      formatTimeRange(task.params),
      formatRegionInfo(task).text,
      ...formatObjectFilters(task).map((c) => `${c.label}${c.value}`),
      ...formatExtraParams(task).map((c) => `${c.label}${c.value}`),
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

watch([() => filters.kw, () => filters.type, () => filters.areaId, () => filters.status], () => {
  page.value = 1
})

const activeTask = computed(() => taskStore.tasks.find((t) => t.id === activeTaskId.value) || null)
const activeResultComponent = computed(() => (activeTask.value ? RESULT_COMPONENTS[activeTask.value.type] || AreaResult : null))

const resetFilters = () => {
  filters.kw = ''
  filters.type = ''
  filters.areaId = ''
  filters.status = ''
  page.value = 1
}

const openCreate = (type = '', areaId = '') => {
  editingTask.value = null
  presetType.value = type || filters.type || 'area'
  presetAreaId.value = areaId
  dialogVisible.value = true
}

const openEdit = (task) => {
  editingTask.value = task
  presetType.value = task.type
  presetAreaId.value = ''
  dialogVisible.value = true
}

const openResult = (task) => {
  activeTaskId.value = task.id
  if (!task.hasResult && task.status !== '已完成') {
    runAnalysisFlow(task.id)
  }
}

const backToList = () => {
  activeTaskId.value = ''
  if (route.query.taskId) {
    router.replace({ name: 'taskCenter', query: filters.type ? { type: filters.type } : {} })
  }
}

const runAnalysisFlow = (taskId) => {
  markTaskRunning(taskId)
  running.value = true
  setTimeout(() => {
    markTaskDone(taskId)
    running.value = false
    resultVersion.value += 1
    ElMessage.success('分析完成，结果已更新')
  }, 650)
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
  runAnalysisFlow(activeTask.value.id)
}

const handleTaskSaved = ({ id, type, name, params, runNow }) => {
  if (id) {
    const updated = updateTask(id, { type, name, params, runNow })
    if (updated && activeTaskId.value === id) {
      running.value = true
      setTimeout(() => {
        running.value = false
        resultVersion.value += 1
        ElMessage.success('任务参数已更新，分析结果已刷新')
      }, 500)
    } else {
      ElMessage.success('任务参数已保存')
    }
    return
  }

  const created = createTask({ type, name, params, runNow })
  if (runNow) {
    activeTaskId.value = created.id
    running.value = true
    setTimeout(() => {
      running.value = false
      resultVersion.value += 1
      ElMessage.success(`已创建任务「${created.name}」并生成分析结果`)
    }, 550)
  } else {
    ElMessage.success(`已保存任务「${created.name}」`)
  }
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
    if (found) activeTaskId.value = found.id
  }
  const qCreate = String(route.query.create || '')
  if (qCreate && TASK_TYPE_MAP[qCreate]) {
    openCreate(qCreate, String(route.query.areaId || ''))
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
  font-size: 13px;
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
  font-size: 11px;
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
  font-size: 11.5px;
  white-space: nowrap;
}
.tc-type-pill i {
  font-size: 12px;
}

.tc-range-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11.5px;
  line-height: 1.3;
  color: #c5d4e4;
  white-space: nowrap;
}
.tc-range-stack small {
  font-size: 11px;
  color: #8b9cb0;
}

.tc-region-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tc-region-name {
  font-size: 12.5px;
  color: #e2ecf5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tc-region-kind {
  font-size: 11px;
  color: #7d96ae;
}

.tc-status-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}
.tc-time {
  font-size: 11px;
  color: #7d96ae;
}

.tc-muted {
  color: #60758c;
  font-size: 12px;
}

.tc-ops {
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.tc-ops .el-button {
  margin-left: 0;
  padding: 2px 2px;
  font-size: 12px;
}

.tc-result-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: #ebf4fe;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 420px;
}

.tc-result-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
