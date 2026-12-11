<script setup>
import { computed, ref, watch } from 'vue'
import {
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiDeleteOutline,
  mdiFileDocumentOutline,
  mdiMagnify,
  mdiPlayOutline,
  mdiRefresh,
  mdiSitemapOutline,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import {
  getSharedPipelineLogs,
  getSharedPipelines,
  saveSharedPipelineLogs,
} from '../../shared/ew-ontology-store.js'

const props = defineProps({
  initialTaskId: { type: String, default: '' },
})
const emit = defineEmits(['notify', 'updated'])

const RUN_STATUSES = ['提交成功', '正在执行', '准备停止', '停止', '失败', '成功', '串行等待']

const logs = ref(getSharedPipelineLogs())
const pipelines = ref(getSharedPipelines())

const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const taskFilter = ref(props.initialTaskId || '')
const statusFilter = ref('')

const detailLog = ref(null)
const modelPreviewLog = ref(null)

watch(
  () => props.initialTaskId,
  (val) => {
    logs.value = getSharedPipelineLogs()
    pipelines.value = getSharedPipelines()
    if (val) taskFilter.value = val
  }
)

const filteredLogs = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return logs.value.filter((l) => {
    const matchTask = !taskFilter.value || l.taskId === taskFilter.value
    const matchStatus = !statusFilter.value || l.status === statusFilter.value
    const matchKw = !kw || (l.instanceName || '').toLowerCase().includes(kw)
    const dateStr = (l.startTime || '').slice(0, 10)
    const matchStart = !startDate.value || (dateStr && dateStr >= startDate.value)
    const matchEnd = !endDate.value || (dateStr && dateStr <= endDate.value)
    return matchTask && matchStatus && matchKw && matchStart && matchEnd
  })
})

function resetFilters() {
  keyword.value = ''
  startDate.value = ''
  endDate.value = ''
  taskFilter.value = ''
  statusFilter.value = ''
}

function statusClass(status) {
  if (status === '成功' || status === '提交成功') return 'success'
  if (status === '失败') return 'danger'
  if (status === '正在执行' || status === '串行等待') return 'primary'
  return 'warning'
}

function rerun(row) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  row.status = '成功'
  row.runCount = (row.runCount || 1) + 1
  row.endTime = now
  row.duration = Math.max(8, Math.floor(12 + Math.random() * 35))
  row.detail = `[INFO] ${now} 触发第 ${row.runCount} 次手动重跑\n[INFO] 数据源连接校验通过，增量抽取 1,192 条记录\n[INFO] 任务执行完成，状态：成功`
  saveSharedPipelineLogs(logs.value)
  emit('updated')
  emit('notify', { text: `实例「${row.instanceName}」重跑成功`, type: 'success' })
}

function deleteLog(row) {
  logs.value = logs.value.filter((x) => x.id !== row.id)
  saveSharedPipelineLogs(logs.value)
  emit('updated')
  emit('notify', { text: `已删除执行日志「${row.instanceName}」`, type: 'info' })
}
</script>

<template>
  <!-- 集成日志采用全宽单面板布局（与 8081 一致，无左侧目录树） -->
  <div class="dc-body">
    <div class="dc-main">
      <div class="dc-card-surface">
        <div class="dc-toolbar">
          <div class="dc-toolbar-left">
            <input v-model="keyword" class="dc-input" style="width: 210px" placeholder="实例名称" />
            <div class="dc-date-range">
              <input v-model="startDate" type="date" aria-label="开始时间" />
              <span>-</span>
              <input v-model="endDate" type="date" aria-label="结束时间" />
            </div>
            <select v-model="taskFilter" class="dc-select" style="width: 172px">
              <option value="">全部任务</option>
              <option v-for="p in pipelines" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
            <select v-model="statusFilter" class="dc-select" style="width: 132px">
              <option value="">运行状态</option>
              <option v-for="st in RUN_STATUSES" :key="st" :value="st">{{ st }}</option>
            </select>
            <button type="button" class="dc-btn primary icon-only" title="查询">
              <IconGlyph :path="mdiMagnify" :size="18" />
            </button>
            <button type="button" class="dc-btn icon-only" title="重置" @click="resetFilters">
              <IconGlyph :path="mdiRefresh" :size="18" />
            </button>
          </div>
        </div>

        <div class="dc-table-wrap">
          <table v-if="filteredLogs.length" class="dc-table">
            <thead>
              <tr>
                <th>实例名称</th>
                <th>调度时间</th>
                <th>开始时间</th>
                <th>结束时间</th>
                <th>时长(s)</th>
                <th>次数</th>
                <th>运行类型</th>
                <th>运行状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in filteredLogs" :key="row.id">
                <td>
                  <div class="dc-name-cell" style="max-width: 225px">
                    <span class="dc-entity-badge" style="--badge-accent: #64b8ff">
                      <IconGlyph :path="mdiFileDocumentOutline" :size="15" />
                    </span>
                    <button type="button" class="dc-name-link" :title="row.instanceName" @click="detailLog = row">
                      {{ row.instanceName }}
                    </button>
                  </div>
                </td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ (row.scheduleTime || '').slice(0, 16) || '—' }}</td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ (row.startTime || '').slice(0, 16) }}</td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ (row.endTime || '').slice(0, 16) }}</td>
                <td>{{ row.duration }}</td>
                <td>{{ row.runCount }}</td>
                <td><span class="dc-tag info">{{ row.runType }}</span></td>
                <td><span class="dc-tag" :class="statusClass(row.status)">{{ row.status }}</span></td>
                <td>
                  <div class="dc-action-group">
                    <button type="button" class="dc-row-icon-btn success" title="重跑" @click="rerun(row)">
                      <IconGlyph :path="mdiPlayOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="任务日志" @click="detailLog = row">
                      <IconGlyph :path="mdiFileDocumentOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="任务模型" @click="modelPreviewLog = row">
                      <IconGlyph :path="mdiSitemapOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn danger" title="删除" @click="deleteLog(row)">
                      <IconGlyph :path="mdiDeleteOutline" :size="17" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="dc-empty">
            <IconGlyph :path="mdiFileDocumentOutline" :size="36" />
            <span>暂无匹配的集成运行日志</span>
          </div>
        </div>

        <div class="dc-footer">
          <span>支持查看每次调度实例的执行日志详情、模型快照与一键重跑</span>
          <div class="dc-pager">
            <span>共 {{ filteredLogs.length }} 条</span>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronLeft" :size="16" /></button>
            <button type="button" class="dc-page-btn active">1</button>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronRight" :size="16" /></button>
          </div>
        </div>
      </div>
    </div>

    <!-- 任务日志详情弹窗 -->
    <div v-if="detailLog" class="dc-modal-backdrop" @click.self="detailLog = null">
      <div class="dc-modal wide">
        <div class="dc-modal-head">
          <h3>任务日志 · {{ detailLog.instanceName }}</h3>
          <button type="button" class="dc-row-icon-btn" @click="detailLog = null">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>
        <div class="dc-modal-body">
          <div style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center">
            <span class="dc-tag" :class="statusClass(detailLog.status)">状态：{{ detailLog.status }}</span>
            <span class="dc-tag info">运行类型：{{ detailLog.runType }}</span>
            <span class="dc-tag info">运行时长：{{ detailLog.duration }}s</span>
            <span class="dc-tag info">运行次数：{{ detailLog.runCount }}</span>
          </div>
          <pre class="dc-log-console">[{{ detailLog.startTime }}] [INFO] 初始化任务实例：{{ detailLog.instanceName }}
[{{ detailLog.startTime }}] [INFO] 正在加载源库元数据与算子执行计划...
{{ detailLog.detail }}
[{{ detailLog.endTime }}] [INFO] 任务结束，总耗时 {{ detailLog.duration }}s</pre>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="rerun(detailLog)">重新运行</button>
          <button type="button" class="dc-btn primary" @click="detailLog = null">关闭</button>
        </div>
      </div>
    </div>

    <!-- 任务模型快照弹窗 -->
    <div v-if="modelPreviewLog" class="dc-modal-backdrop" @click.self="modelPreviewLog = null">
      <div class="dc-modal wide">
        <div class="dc-modal-head">
          <h3>任务模型快照 · {{ modelPreviewLog.instanceName }}</h3>
          <button type="button" class="dc-row-icon-btn" @click="modelPreviewLog = null">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>
        <div class="dc-modal-body">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 18px 14px; background: #071322; border: 1px solid #1b314d; border-radius: 6px; flex-wrap: wrap">
            <div class="dc-tag primary">表输入 1 (主源表)</div>
            <span style="color: #64b8ff">──▶</span>
            <div class="dc-tag primary">表关联 / 清洗</div>
            <span style="color: #64b8ff">──▶</span>
            <div class="dc-tag primary">字段过滤校验</div>
            <span style="color: #64b8ff">──▶</span>
            <div class="dc-tag success">表输出 (物化写入)</div>
          </div>
          <div style="color: var(--dc-text-secondary)">
            执行时间窗口：{{ modelPreviewLog.startTime }} ~ {{ modelPreviewLog.endTime }}（耗时 {{ modelPreviewLog.duration }}s）
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn primary" @click="modelPreviewLog = null">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>
