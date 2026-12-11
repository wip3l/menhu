<script setup>
import { computed, ref } from 'vue'
import {
  mdiArrowDownBoldCircleOutline,
  mdiArrowLeft,
  mdiArrowUpBoldCircleOutline,
  mdiAutoFix,
  mdiCheck,
  mdiChevronLeft,
  mdiChevronRight,
  mdiClose,
  mdiCogOutline,
  mdiContentCopy,
  mdiDeleteOutline,
  mdiDownloadOutline,
  mdiFileDocumentOutline,
  mdiFilterOutline,
  mdiFolderOutline,
  mdiImport,
  mdiLightbulbOutline,
  mdiLinkVariant,
  mdiMagnify,
  mdiPencilOutline,
  mdiPlayOutline,
  mdiPlus,
  mdiRefresh,
  mdiSitemapOutline,
  mdiTableArrowLeft,
  mdiTableArrowRight,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import {
  getSharedPipelineLogs,
  getSharedPipelines,
  getSharedSchedules,
  saveSharedPipelineLogs,
  saveSharedPipelines,
  saveSharedSchedules,
} from '../../shared/ew-ontology-store.js'

const emit = defineEmits(['notify', 'updated', 'jump-logs'])

const pipelines = ref(getSharedPipelines())
const schedules = ref(getSharedSchedules())
const customFolders = ref(['默认'])
const folderSearch = ref('')
const activeFolder = ref('全部')
const creatingFolder = ref(false)
const newFolderName = ref('')

const keyword = ref('')
const startDate = ref('')
const endDate = ref('')
const statusFilter = ref('')
const importInputRef = ref(null)

// 新建 / 编辑管道弹窗
const pipeModalOpen = ref(false)
const editingPipeId = ref('')
const pipeForm = ref({ name: '', folder: '默认', desc: '' })

// 调度策略弹窗
const policyTarget = ref(null)
const policyForm = ref({
  presetId: '',
  frequency: '周期执行',
  startTime: '2026-08-20 00:00',
  endTime: '2027-08-20 23:59',
  intervalSec: 1800,
  execTime: '02:00:00',
  saveAsName: '',
})

// DAG 画布子视图
const activeCanvasPipe = ref(null)
const dagNodes = ref([])
const selectedNodeId = ref('join-1')
const drawerTab = ref('config') // 'config' | 'preview' | 'stats'

function buildDefaultDag(pipe) {
  return [
    {
      id: 'in-1',
      code: 'NODE_IN_01',
      name: '表输入 1',
      kind: 'input',
      x: 56,
      y: 105,
      mainTable: '10.13.74.41-qbcl · elec_object',
      joinType: '—',
      joinCond: '增量时间戳 > last_sync_time',
      remark: `读取「${pipe.name}」主源表记录`,
      readRows: 1248,
      writeRows: 1248,
      elapsedMs: 312,
    },
    {
      id: 'in-2',
      code: 'NODE_IN_02',
      name: '表输入 2',
      kind: 'input',
      x: 56,
      y: 265,
      mainTable: '10.13.74.41-intelligence · wiki_plane',
      joinType: '—',
      joinCond: 'status = "现役"',
      remark: '读取开源装备特征字典表',
      readRows: 186,
      writeRows: 186,
      elapsedMs: 118,
    },
    {
      id: 'join-1',
      code: 'NODE_JOIN_01',
      name: '连接 1',
      kind: 'join',
      x: 248,
      y: 185,
      mainTable: '表输入 1 (elec_object)',
      joinType: '左连接 (LEFT JOIN)',
      joinCond: 'elec_object.platform_model = wiki_plane.model_code',
      remark: '按平台型号对齐开源装备参数',
      readRows: 1434,
      writeRows: 1248,
      elapsedMs: 425,
    },
    {
      id: 'filter-1',
      code: 'NODE_FILTER_01',
      name: '过滤 1',
      kind: 'filter',
      x: 438,
      y: 185,
      mainTable: '连接 1 输出集',
      joinType: '条件过滤',
      joinCond: 'confidence >= 0.75 AND country IS NOT NULL',
      remark: '剔除低置信度噪点与空坐标记录',
      readRows: 1248,
      writeRows: 1192,
      elapsedMs: 96,
    },
    {
      id: 'out-1',
      code: 'NODE_OUT_01',
      name: '表输出 1',
      kind: 'output',
      x: 626,
      y: 185,
      mainTable: '10.13.74.41-graph_data · obj_elec_clean',
      joinType: 'Upsert 增量写入',
      joinCond: '主键冲突按 entity_id 覆盖更新',
      remark: '输出清洗后的标准实体表供本体映射',
      readRows: 1192,
      writeRows: 1192,
      elapsedMs: 268,
    },
  ]
}

const DAG_EDGES = [
  { from: 'in-1', to: 'join-1' },
  { from: 'in-2', to: 'join-1' },
  { from: 'join-1', to: 'filter-1' },
  { from: 'filter-1', to: 'out-1' },
]

const selectedDagNode = computed(
  () => dagNodes.value.find((n) => n.id === selectedNodeId.value) || dagNodes.value[0] || null
)

const dagPaths = computed(() => {
  const byId = Object.fromEntries(dagNodes.value.map((n) => [n.id, n]))
  return DAG_EDGES.map((e) => {
    const a = byId[e.from]
    const b = byId[e.to]
    if (!a || !b) return ''
    const x1 = a.x + 97
    const y1 = a.y + 36
    const x2 = b.x + 25
    const y2 = b.y + 36
    const mx = (x1 + x2) / 2
    return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
  }).filter(Boolean)
})

const previewRows = [
  { entity_id: 'FUS-2026-001', callsign: 'RMAF-161', platform_model: 'F-16V Block 70', rf_mhz: 9420.5, confidence: 0.94 },
  { entity_id: 'FUS-2026-002', callsign: 'RMAF-550', platform_model: 'G550 预警机', rf_mhz: 2860.0, confidence: 0.91 },
  { entity_id: 'FUS-2026-003', callsign: 'ECM-20F', platform_model: '20F-ECM 电子干扰机', rf_mhz: 6400.2, confidence: 0.88 },
  { entity_id: 'FUS-2026-004', callsign: 'UAV-TP04', platform_model: '苍鹭 TP 无人机', rf_mhz: 13800.0, confidence: 0.86 },
]

const folderList = computed(() => {
  const names = Array.from(new Set([...customFolders.value, ...pipelines.value.map((p) => p.folder || '默认')]))
  const kw = folderSearch.value.trim().toLowerCase()
  const items = [
    { name: '全部', label: '全部目录', count: pipelines.value.length },
    ...names.map((name) => ({
      name,
      label: name,
      count: pipelines.value.filter((p) => (p.folder || '默认') === name).length,
    })),
  ]
  return kw ? items.filter((f) => f.label.toLowerCase().includes(kw)) : items
})

const filteredPipelines = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return pipelines.value.filter((p) => {
    const matchFolder = activeFolder.value === '全部' || (p.folder || '默认') === activeFolder.value
    const matchStatus = !statusFilter.value || p.status === statusFilter.value
    const matchKw =
      !kw ||
      p.name.toLowerCase().includes(kw) ||
      (p.desc || '').toLowerCase().includes(kw) ||
      (p.creator || '').toLowerCase().includes(kw)
    const dateStr = (p.createdAt || '').slice(0, 10)
    const matchStart = !startDate.value || (dateStr && dateStr >= startDate.value)
    const matchEnd = !endDate.value || (dateStr && dateStr <= endDate.value)
    return matchFolder && matchStatus && matchKw && matchStart && matchEnd
  })
})

function resetFilters() {
  keyword.value = ''
  startDate.value = ''
  endDate.value = ''
  statusFilter.value = ''
}

function addFolder() {
  const name = newFolderName.value.trim()
  if (!name) return
  if (!customFolders.value.includes(name)) customFolders.value.push(name)
  activeFolder.value = name
  newFolderName.value = ''
  creatingFolder.value = false
  emit('notify', { text: `已新建管道目录「${name}」`, type: 'success' })
}

function persistPipelines() {
  saveSharedPipelines(pipelines.value)
  emit('updated')
}

function openCreatePipe() {
  editingPipeId.value = ''
  pipeForm.value = { name: '', folder: activeFolder.value === '全部' ? '默认' : activeFolder.value, desc: '' }
  pipeModalOpen.value = true
}

function openEditPipe(row) {
  editingPipeId.value = row.id
  pipeForm.value = { name: row.name, folder: row.folder || '默认', desc: row.desc || '' }
  pipeModalOpen.value = true
}

function savePipe() {
  if (!pipeForm.value.name.trim()) {
    emit('notify', { text: '请填写管道名称', type: 'warning' })
    return
  }
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  if (editingPipeId.value) {
    pipelines.value = pipelines.value.map((p) =>
      p.id === editingPipeId.value
        ? { ...p, name: pipeForm.value.name.trim(), folder: pipeForm.value.folder.trim() || '默认', desc: pipeForm.value.desc.trim() }
        : p
    )
    emit('notify', { text: `已更新数据管道「${pipeForm.value.name.trim()}」`, type: 'success' })
  } else {
    pipelines.value = [
      {
        id: `pipe-${Date.now()}`,
        folder: pipeForm.value.folder.trim() || '默认',
        name: pipeForm.value.name.trim(),
        desc: pipeForm.value.desc.trim(),
        creator: '超级管理员',
        createdAt: now,
        status: '待发布',
        scheduleStatus: '未调度',
        frequency: '执行一次',
        cron: '手动触发',
      },
      ...pipelines.value,
    ]
    emit('notify', { text: `已新建数据管道「${pipeForm.value.name.trim()}」`, type: 'success' })
  }
  persistPipelines()
  pipeModalOpen.value = false
}

function togglePublish(row) {
  row.status = row.status === '已发布' ? '待发布' : '已发布'
  if (row.status === '待发布') row.scheduleStatus = '未调度'
  persistPipelines()
  emit('notify', {
    text: `管道「${row.name}」已${row.status === '已发布' ? '发布上线' : '下架至待发布'}`,
    type: 'success',
  })
}

function runNow(row) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  const stamp = now.replace(/[-: ]/g, '')
  const newLog = {
    id: `log-${Date.now()}`,
    taskId: row.id,
    instanceName: `${row.name}-1-${stamp}`,
    scheduleTime: now,
    startTime: now,
    endTime: now,
    duration: Math.floor(14 + Math.random() * 48),
    runCount: 1,
    runType: '执行一次',
    status: '成功',
    detail: `[INFO] 启动数据管道「${row.name}」\n[INFO] 表输入读取 1,248 条记录\n[INFO] 过滤清洗保留 1,192 条有效实体\n[INFO] 增量写入目标库完成，耗时 1.2s，状态：成功`,
  }
  const logs = [newLog, ...getSharedPipelineLogs()]
  saveSharedPipelineLogs(logs)
  emit('updated')
  emit('notify', { text: `管道「${row.name}」已立即执行并写入集成日志`, type: 'success' })
}

function openPolicyModal(row) {
  schedules.value = getSharedSchedules()
  policyTarget.value = row
  policyForm.value = {
    presetId: '',
    frequency: row.frequency || '周期执行',
    startTime: '2026-08-20 00:00',
    endTime: '2027-08-20 23:59',
    intervalSec: 1800,
    execTime: row.cron || '02:00:00',
    saveAsName: '',
  }
}

function applyPreset(id) {
  const found = schedules.value.find((s) => s.id === id)
  if (!found) return
  policyForm.value.frequency = found.type
  policyForm.value.execTime = found.cron
}

function confirmPolicy() {
  if (!policyTarget.value) return
  const descRule =
    policyForm.value.frequency === '周期执行'
      ? `每隔 ${policyForm.value.intervalSec} 秒`
      : policyForm.value.execTime
  policyTarget.value.frequency = policyForm.value.frequency
  policyTarget.value.cron = descRule
  policyTarget.value.scheduleStatus = '调度中'
  persistPipelines()

  if (policyForm.value.saveAsName.trim()) {
    const nextSch = [
      {
        id: `sch-${Date.now()}`,
        folder: '默认',
        name: policyForm.value.saveAsName.trim(),
        type: policyForm.value.frequency,
        cron: descRule,
        desc: `由管道「${policyTarget.value.name}」另存生成`,
        creator: '超级管理员',
        createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      },
      ...getSharedSchedules(),
    ]
    saveSharedSchedules(nextSch)
    schedules.value = nextSch
    emit('updated')
  }
  emit('notify', { text: `已为「${policyTarget.value.name}」配置调度策略（${policyForm.value.frequency}）`, type: 'success' })
  policyTarget.value = null
}

function copyPipe(row) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  pipelines.value = [
    {
      ...JSON.parse(JSON.stringify(row)),
      id: `pipe-${Date.now()}`,
      name: `${row.name}_copy_${now.replace(/[-: ]/g, '')}`,
      status: '待发布',
      scheduleStatus: '未调度',
      createdAt: now,
    },
    ...pipelines.value,
  ]
  persistPipelines()
  emit('notify', { text: `已复制数据管道「${row.name}」`, type: 'success' })
}

function downloadPipe(row) {
  const blob = new Blob([JSON.stringify(row, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${row.name}.pipeline.json`
  a.click()
  URL.revokeObjectURL(url)
  emit('notify', { text: `已导出管道定义：${row.name}.pipeline.json`, type: 'success' })
}

function deletePipe(row) {
  pipelines.value = pipelines.value.filter((p) => p.id !== row.id)
  persistPipelines()
  emit('notify', { text: `已删除管道「${row.name}」`, type: 'info' })
}

function triggerImport() {
  importInputRef.value?.click()
}
function onImportPicked(e) {
  const file = e.target.files?.[0]
  if (!file) return
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  pipelines.value.unshift({
    id: `pipe-imp-${Date.now()}`,
    folder: activeFolder.value === '全部' ? '默认' : activeFolder.value,
    name: file.name.replace(/\.json$/i, ''),
    desc: `从文件 ${file.name} 导入的清洗管道`,
    creator: '超级管理员',
    createdAt: now,
    status: '待发布',
    scheduleStatus: '未调度',
    frequency: '执行一次',
    cron: '手动触发',
  })
  persistPipelines()
  e.target.value = ''
  emit('notify', { text: `已成功导入管道「${file.name}」`, type: 'success' })
}

function openCanvas(row) {
  activeCanvasPipe.value = row
  dagNodes.value = buildDefaultDag(row)
  selectedNodeId.value = 'join-1'
  drawerTab.value = 'config'
}

function autoLayoutDag() {
  const coords = [
    { x: 56, y: 105 },
    { x: 56, y: 265 },
    { x: 248, y: 185 },
    { x: 438, y: 185 },
    { x: 626, y: 185 },
  ]
  dagNodes.value = dagNodes.value.map((n, idx) => ({ ...n, ...(coords[idx] || {}) }))
  emit('notify', { text: '已完成 DAG 算子画布自动布局', type: 'success' })
}

function nodeIcon(kind) {
  if (kind === 'input') return mdiTableArrowRight
  if (kind === 'join') return mdiLinkVariant
  if (kind === 'filter') return mdiFilterOutline
  return mdiTableArrowLeft
}
</script>

<template>
  <!-- 钻取子视图：数据管道 DAG 画布 -->
  <div v-if="activeCanvasPipe" class="dc-body" style="flex-direction: column">
    <div class="dc-subview-header">
      <div class="dc-subview-left">
        <button type="button" class="dc-btn sm" @click="activeCanvasPipe = null">
          <IconGlyph :path="mdiArrowLeft" :size="16" />
          <span>返回数据管道</span>
        </button>
        <span class="dc-subview-title">{{ activeCanvasPipe.name }}</span>
        <span class="dc-tag" :class="activeCanvasPipe.status === '已发布' ? 'success' : 'warning'">
          {{ activeCanvasPipe.status }}
        </span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px">
        <button type="button" class="dc-btn sm" @click="autoLayoutDag">
          <IconGlyph :path="mdiAutoFix" :size="16" />
          <span>自动布局</span>
        </button>
        <button type="button" class="dc-btn sm" @click="runNow(activeCanvasPipe)">
          <IconGlyph :path="mdiPlayOutline" :size="16" />
          <span>试运行</span>
        </button>
        <button
          type="button"
          class="dc-btn primary sm"
          @click="emit('notify', { text: '管道算子拓扑配置已保存', type: 'success' })"
        >
          保存画布
        </button>
      </div>
    </div>

    <div class="dc-dag-wrap">
      <div class="dc-dag-canvas">
        <div class="dc-dag-stage">
          <svg
            style="position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none"
            aria-hidden="true"
          >
            <defs>
              <marker id="dc-dag-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                <path d="M0,0 L8,3 L0,6 Z" fill="#528bc4" />
              </marker>
            </defs>
            <path
              v-for="(d, idx) in dagPaths"
              :key="idx"
              :d="d"
              fill="none"
              stroke="#4d82ba"
              stroke-width="2"
              marker-end="url(#dc-dag-arrow)"
            />
          </svg>

          <div
            v-for="node in dagNodes"
            :key="node.id"
            class="dc-dag-node"
            :class="{ active: selectedNodeId === node.id }"
            :style="{ left: `${node.x}px`, top: `${node.y}px` }"
            @click="selectedNodeId = node.id"
          >
            <div class="dc-dag-node-box">
              <IconGlyph :path="nodeIcon(node.kind)" :size="30" />
              <span class="dc-dag-node-ok" title="已校验通过">
                <IconGlyph :path="mdiCheck" :size="12" />
              </span>
            </div>
            <span class="dc-dag-node-label">{{ node.name }}</span>
          </div>
        </div>
      </div>

      <!-- 右侧节点配置抽屉 -->
      <aside v-if="selectedDagNode" class="dc-dag-drawer" aria-label="节点组件配置">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px">
          <strong style="font-size: 16px; color: #eef6ff">{{ selectedDagNode.name }}</strong>
          <span class="dc-tag primary">{{ selectedDagNode.code }}</span>
        </div>

        <div class="dc-inner-tabs">
          <button type="button" class="dc-inner-tab" :class="{ active: drawerTab === 'config' }" @click="drawerTab = 'config'">
            组件配置
          </button>
          <button type="button" class="dc-inner-tab" :class="{ active: drawerTab === 'preview' }" @click="drawerTab = 'preview'">
            数据预览
          </button>
          <button type="button" class="dc-inner-tab" :class="{ active: drawerTab === 'stats' }" @click="drawerTab = 'stats'">
            执行统计
          </button>
        </div>

        <div v-if="drawerTab === 'config'" style="display: flex; flex-direction: column; gap: 12px">
          <div class="dc-form-field">
            <label>主表 / 输入对象</label>
            <input v-model="selectedDagNode.mainTable" class="dc-input" />
          </div>
          <div class="dc-form-field">
            <label>处理 / 连接方式</label>
            <input v-model="selectedDagNode.joinType" class="dc-input" />
          </div>
          <div class="dc-form-field">
            <label>连接 / 过滤条件</label>
            <textarea v-model="selectedDagNode.joinCond" class="dc-textarea" rows="2" />
          </div>
          <div style="border-top: 1px solid #182d47; padding-top: 12px; font-weight: 600; color: #a8c4e0">
            基本属性
          </div>
          <div class="dc-form-field">
            <label>编号</label>
            <input v-model="selectedDagNode.code" class="dc-input" />
          </div>
          <div class="dc-form-field">
            <label>名称</label>
            <input v-model="selectedDagNode.name" class="dc-input" />
          </div>
          <div class="dc-form-field">
            <label>备注</label>
            <textarea v-model="selectedDagNode.remark" class="dc-textarea" rows="2" />
          </div>
        </div>

        <div v-else-if="drawerTab === 'preview'" class="dc-table-wrap">
          <table class="dc-table">
            <thead>
              <tr>
                <th>实体ID</th>
                <th>呼号</th>
                <th>型号</th>
                <th>置信度</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in previewRows" :key="r.entity_id">
                <td style="font-family: Consolas, monospace">{{ r.entity_id }}</td>
                <td>{{ r.callsign }}</td>
                <td>{{ r.platform_model }}</td>
                <td>{{ r.confidence }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else style="display: flex; flex-direction: column; gap: 10px">
          <div style="background: #0d1c30; border: 1px solid #1b324e; border-radius: 6px; padding: 14px">
            <div style="color: var(--dc-text-secondary); margin-bottom: 6px">读取行数</div>
            <strong style="font-size: 22px; color: #64b8ff">{{ selectedDagNode.readRows.toLocaleString() }}</strong>
          </div>
          <div style="background: #0d1c30; border: 1px solid #1b324e; border-radius: 6px; padding: 14px">
            <div style="color: var(--dc-text-secondary); margin-bottom: 6px">输出行数</div>
            <strong style="font-size: 22px; color: #36d486">{{ selectedDagNode.writeRows.toLocaleString() }}</strong>
          </div>
          <div style="background: #0d1c30; border: 1px solid #1b324e; border-radius: 6px; padding: 14px">
            <div style="color: var(--dc-text-secondary); margin-bottom: 6px">算子耗时</div>
            <strong style="font-size: 22px; color: #eef6ff">{{ selectedDagNode.elapsedMs }} ms</strong>
          </div>
        </div>
      </aside>
    </div>
  </div>

  <!-- 主视图：数据管道列表 -->
  <div v-else class="dc-body">
    <input ref="importInputRef" type="file" accept=".json" style="display: none" @change="onImportPicked" />

    <aside class="dc-tree-aside" aria-label="管道目录">
      <div class="dc-tree-search-row">
        <div class="dc-search-box">
          <input v-model="folderSearch" placeholder="搜索目录" />
          <IconGlyph class="dc-search-icon" :path="mdiMagnify" :size="16" />
        </div>
        <button
          type="button"
          class="dc-btn icon-only"
          title="新建目录"
          @click="creatingFolder = !creatingFolder"
        >
          <IconGlyph :path="mdiPlus" :size="17" />
        </button>
      </div>

      <div v-if="creatingFolder" class="dc-inline-folder-form">
        <input
          v-model="newFolderName"
          class="dc-input"
          style="flex: 1; min-width: 0; height: 32px"
          placeholder="输入目录名"
          @keyup.enter="addFolder"
        />
        <button type="button" class="dc-btn primary sm" @click="addFolder">确定</button>
      </div>

      <div class="dc-tree-list">
        <button
          v-for="f in folderList"
          :key="f.name"
          type="button"
          class="dc-tree-item"
          :class="{ active: activeFolder === f.name }"
          @click="activeFolder = f.name"
        >
          <span class="dc-tree-item-left">
            <IconGlyph :path="mdiFolderOutline" :size="17" />
            <span class="dc-tree-item-name">{{ f.label }}</span>
          </span>
          <span class="dc-tree-item-count">{{ f.count }}</span>
        </button>
      </div>
    </aside>

    <div class="dc-main">
      <div class="dc-card-surface">
        <div class="dc-toolbar">
          <div class="dc-toolbar-left">
            <input v-model="keyword" class="dc-input" style="width: 175px" placeholder="名称/描述/创建人" />
            <div class="dc-date-range">
              <input v-model="startDate" type="date" aria-label="开始时间" />
              <span>-</span>
              <input v-model="endDate" type="date" aria-label="结束时间" />
            </div>
            <select v-model="statusFilter" class="dc-select" style="width: 116px">
              <option value="">全部状态</option>
              <option value="已发布">已发布</option>
              <option value="待发布">待发布</option>
            </select>
            <button type="button" class="dc-btn primary icon-only" title="查询">
              <IconGlyph :path="mdiMagnify" :size="18" />
            </button>
            <button type="button" class="dc-btn icon-only" title="重置" @click="resetFilters">
              <IconGlyph :path="mdiRefresh" :size="18" />
            </button>
          </div>
          <div class="dc-toolbar-right">
            <button type="button" class="dc-btn" @click="triggerImport">
              <IconGlyph :path="mdiImport" :size="17" />
              <span>导入</span>
            </button>
            <button type="button" class="dc-btn primary" @click="openCreatePipe">
              <IconGlyph :path="mdiPlus" :size="17" />
              <span>新建</span>
            </button>
          </div>
        </div>

        <div class="dc-table-wrap">
          <table v-if="filteredPipelines.length" class="dc-table">
            <thead>
              <tr>
                <th>名称</th>
                <th>描述</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>状态</th>
                <th>调度状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in filteredPipelines" :key="row.id">
                <td>
                  <div class="dc-name-cell" style="max-width: 185px">
                    <span class="dc-entity-badge" style="--badge-accent: #64b8ff">
                      <IconGlyph :path="mdiSitemapOutline" :size="15" />
                    </span>
                    <button type="button" class="dc-name-link" :title="`${row.name}（点击打开画布）`" @click="openCanvas(row)">
                      {{ row.name }}
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="编辑基本信息" @click="openEditPipe(row)">
                      <IconGlyph :path="mdiPencilOutline" :size="15" />
                    </button>
                  </div>
                </td>
                <td class="dc-desc-ellipsis" style="max-width: 130px" :title="row.desc || ''">{{ row.desc || '—' }}</td>
                <td style="white-space: nowrap">{{ row.creator }}</td>
                <td style="white-space: nowrap; color: var(--dc-text-secondary)">{{ (row.createdAt || '').slice(0, 16) }}</td>
                <td>
                  <div style="display: inline-flex; align-items: center; gap: 6px">
                    <span class="dc-tag" :class="row.status === '已发布' ? 'success' : 'warning'">
                      {{ row.status }}
                    </span>
                    <button
                      type="button"
                      class="dc-row-icon-btn"
                      :title="row.status === '已发布' ? '下架' : '发布'"
                      @click="togglePublish(row)"
                    >
                      <IconGlyph
                        :path="row.status === '已发布' ? mdiArrowDownBoldCircleOutline : mdiArrowUpBoldCircleOutline"
                        :size="16"
                      />
                    </button>
                  </div>
                </td>
                <td>
                  <span class="dc-tag" :class="row.scheduleStatus === '调度中' ? 'primary' : 'info'">
                    {{ row.scheduleStatus }}
                  </span>
                </td>
                <td>
                  <div class="dc-action-group">
                    <button type="button" class="dc-row-icon-btn success" title="立即执行" @click="runNow(row)">
                      <IconGlyph :path="mdiPlayOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="调度策略" @click="openPolicyModal(row)">
                      <IconGlyph :path="mdiLightbulbOutline" :size="17" />
                    </button>
                    <button
                      type="button"
                      class="dc-row-icon-btn"
                      title="查看日志"
                      @click="emit('jump-logs', row.id)"
                    >
                      <IconGlyph :path="mdiFileDocumentOutline" :size="17" />
                    </button>
                    <button type="button" class="dc-row-icon-btn" title="复制" @click="copyPipe(row)">
                      <IconGlyph :path="mdiContentCopy" :size="17" />
                    </button>
                    <button
                      type="button"
                      class="dc-row-icon-btn"
                      :disabled="row.status === '已发布'"
                      :title="row.status === '已发布' ? '请先下架后再设置' : '管道设置'"
                      @click="openCanvas(row)"
                    >
                      <IconGlyph :path="mdiCogOutline" :size="17" />
                    </button>
                    <button
                      type="button"
                      class="dc-row-icon-btn"
                      :disabled="row.status === '已发布'"
                      :title="row.status === '已发布' ? '请先下架后再导出' : '下载定义'"
                      @click="downloadPipe(row)"
                    >
                      <IconGlyph :path="mdiDownloadOutline" :size="17" />
                    </button>
                    <button
                      type="button"
                      class="dc-row-icon-btn danger"
                      :disabled="row.status === '已发布'"
                      :title="row.status === '已发布' ? '已发布管道需先下架才可删除' : '删除'"
                      @click="deletePipe(row)"
                    >
                      <IconGlyph :path="mdiDeleteOutline" :size="17" />
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-else class="dc-empty">
            <IconGlyph :path="mdiSitemapOutline" :size="36" />
            <span>暂无符合条件的数据管道</span>
          </div>
        </div>

        <div class="dc-footer">
          <span>点击管道名称可进入 DAG 可视化编排画布与节点调试视图</span>
          <div class="dc-pager">
            <span>共 {{ filteredPipelines.length }} 条</span>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronLeft" :size="16" /></button>
            <button type="button" class="dc-page-btn active">1</button>
            <button type="button" class="dc-page-btn" disabled><IconGlyph :path="mdiChevronRight" :size="16" /></button>
          </div>
        </div>
      </div>
    </div>

    <!-- 新建 / 编辑管道弹窗 -->
    <div v-if="pipeModalOpen" class="dc-modal-backdrop" @click.self="pipeModalOpen = false">
      <div class="dc-modal">
        <div class="dc-modal-head">
          <h3>{{ editingPipeId ? '编辑任务' : '新建任务' }}</h3>
          <button type="button" class="dc-row-icon-btn" @click="pipeModalOpen = false">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-form-field">
            <label><span class="req">*</span>名称</label>
            <input v-model="pipeForm.name" class="dc-input" placeholder="例如：雷达辐射源脉冲清洗" />
          </div>
          <div class="dc-form-field">
            <label>目录</label>
            <input v-model="pipeForm.folder" class="dc-input" placeholder="默认" />
          </div>
          <div class="dc-form-field">
            <label>描述</label>
            <textarea v-model="pipeForm.desc" class="dc-textarea" placeholder="说明数据来源、清洗逻辑与目标表" />
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="pipeModalOpen = false">取消</button>
          <button type="button" class="dc-btn primary" @click="savePipe">确定</button>
        </div>
      </div>
    </div>

    <!-- 调度策略配置弹窗 -->
    <div v-if="policyTarget" class="dc-modal-backdrop" @click.self="policyTarget = null">
      <div class="dc-modal">
        <div class="dc-modal-head">
          <h3>调度策略 · {{ policyTarget.name }}</h3>
          <button type="button" class="dc-row-icon-btn" @click="policyTarget = null">
            <IconGlyph :path="mdiClose" :size="18" />
          </button>
        </div>
        <div class="dc-modal-body">
          <div class="dc-form-field">
            <label>引用已有策略模板</label>
            <select
              v-model="policyForm.presetId"
              class="dc-select"
              @change="applyPreset(policyForm.presetId)"
            >
              <option value="">自定义配置</option>
              <option v-for="s in schedules" :key="s.id" :value="s.id">
                {{ s.name }}（{{ s.type }} · {{ s.cron }}）
              </option>
            </select>
          </div>
          <div class="dc-form-field">
            <label>执行频率</label>
            <div style="display: flex; gap: 18px; padding-top: 4px">
              <label v-for="opt in ['执行一次', '周期执行', '定时执行']" :key="opt" style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer">
                <input v-model="policyForm.frequency" type="radio" :value="opt" />
                <span>{{ opt }}</span>
              </label>
            </div>
          </div>
          <div v-if="policyForm.frequency === '执行一次'" class="dc-form-field">
            <label>执行时间</label>
            <input v-model="policyForm.execTime" class="dc-input" placeholder="2026-12-10 02:00:00" />
          </div>
          <template v-else-if="policyForm.frequency === '周期执行'">
            <div class="dc-form-grid">
              <div class="dc-form-field">
                <label>开始时间</label>
                <input v-model="policyForm.startTime" class="dc-input" />
              </div>
              <div class="dc-form-field">
                <label>结束时间</label>
                <input v-model="policyForm.endTime" class="dc-input" />
              </div>
            </div>
            <div class="dc-form-field">
              <label>周期（每隔多少秒）</label>
              <input v-model.number="policyForm.intervalSec" type="number" min="10" class="dc-input" />
            </div>
          </template>
          <template v-else>
            <div class="dc-form-grid">
              <div class="dc-form-field">
                <label>开始时间</label>
                <input v-model="policyForm.startTime" class="dc-input" />
              </div>
              <div class="dc-form-field">
                <label>结束时间</label>
                <input v-model="policyForm.endTime" class="dc-input" />
              </div>
            </div>
            <div class="dc-form-field">
              <label>定时执行时间 / Cron</label>
              <input v-model="policyForm.execTime" class="dc-input" placeholder="例如：每日 02:00 或 0 0 2 * * ?" />
            </div>
          </template>
          <div class="dc-form-field">
            <label>另存为策略（选填）</label>
            <input v-model="policyForm.saveAsName" class="dc-input" placeholder="填写名称可同步沉淀到「调度策略」库" />
          </div>
        </div>
        <div class="dc-modal-foot">
          <button type="button" class="dc-btn" @click="policyTarget = null">取消</button>
          <button type="button" class="dc-btn primary" @click="confirmPolicy">确定并启用调度</button>
        </div>
      </div>
    </div>
  </div>
</template>
