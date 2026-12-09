<script setup>
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  DATABASE_TYPES,
  getSharedDatasources,
  getSharedFiles,
  getSharedPipelineLogs,
  getSharedPipelines,
  getSharedSchedules,
  saveSharedDatasources,
  saveSharedFiles,
  saveSharedPipelineLogs,
  saveSharedPipelines,
  saveSharedSchedules,
} from '../../../src/shared/ew-ontology-store.js'

const props = defineProps({
  section: { type: String, required: true },
  initialTaskId: { type: String, default: '' },
})
const emit = defineEmits(['jump-logs', 'updated'])

// ==================== 1. 数据库（15 种类型 + 测试连接 + 数据查询抽屉） ====================
const datasources = ref(getSharedDatasources())
const dbFolder = ref('全部')
const dbKeyword = ref('')
const dbTypeFilter = ref('全部')
const dbStep = ref(1)
const dbDialog = ref(false)
const dbEditId = ref('')
const dbForm = ref({ name: '', type: 'MySQL', folder: '默认', desc: '', host: '10.13.74.41', port: 3306, user: 'root', password: '', db: 'qbcl', schema: 'public', jdbcParams: '{"useSSL": false}' })
const dbQueryDrawer = ref(false)
const dbQueryTarget = ref(null)

const dbFolders = computed(() => ['全部', ...new Set(datasources.value.map((d) => d.folder))])
const filteredDatasources = computed(() =>
  datasources.value.filter((d) => {
    const matchFolder = dbFolder.value === '全部' || d.folder === dbFolder.value
    const matchType = dbTypeFilter.value === '全部' || d.type === dbTypeFilter.value
    const kw = dbKeyword.value.trim().toLowerCase()
    const matchKw = !kw || d.name.toLowerCase().includes(kw) || d.host.toLowerCase().includes(kw) || d.desc.toLowerCase().includes(kw)
    return matchFolder && matchType && matchKw
  })
)

function openDbCreate() {
  dbEditId.value = ''
  dbStep.value = 1
  dbForm.value = { name: '', type: 'MySQL', folder: '默认', desc: '', host: '10.13.74.41', port: 3306, user: 'root', password: '', db: '', schema: 'public', jdbcParams: '{"useSSL": false}' }
  dbDialog.value = true
}

function openDbEdit(row) {
  dbEditId.value = row.id
  dbStep.value = 2
  dbForm.value = { ...row, password: '********', jdbcParams: '{"useSSL": false}' }
  dbDialog.value = true
}

function selectDbType(type) {
  const defaultPorts = { MySQL: 3306, Oracle: 1521, PostgreSQL: 5432, DB2: 50000, 'SQL Server': 1433, Hive: 10000, 达梦: 5236, Clickhouse: 8123, HANA: 30015, Doris: 9030, Trino: 8080, Redshift: 5439, Oceanbase: 2881, Vertica: 5433, Iceberg: 9083 }
  dbForm.value.type = type
  dbForm.value.port = defaultPorts[type] || 3306
  dbStep.value = 2
}

function testDbConnection() {
  if (!dbForm.value.host || !dbForm.value.db) {
    ElMessage.warning('请先填写 IP 主机名与数据库名称')
    return
  }
  ElMessage.success(`连接测试成功：${dbForm.value.type}://${dbForm.value.host}:${dbForm.value.port}/${dbForm.value.db}（响应 18ms）`)
}

function saveDb() {
  if (!dbForm.value.name.trim() || !dbForm.value.host.trim() || !dbForm.value.db.trim()) {
    ElMessage.warning('请填写必填字段（名称、IP主机名、数据库）')
    return
  }
  if (dbEditId.value) {
    datasources.value = datasources.value.map((d) => (d.id === dbEditId.value ? { ...d, ...dbForm.value } : d))
  } else {
    datasources.value = [
      {
        ...dbForm.value,
        id: `ds-${Date.now()}`,
        creator: 'superadmin',
        createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      },
      ...datasources.value,
    ]
  }
  saveSharedDatasources(datasources.value)
  emit('updated')
  dbDialog.value = false
  ElMessage.success('数据库连接已保存')
}

function copyDb(row) {
  datasources.value = [
    { ...JSON.parse(JSON.stringify(row)), id: `ds-${Date.now()}`, name: `${row.name}_copy`, createdAt: new Date().toISOString().slice(0, 19).replace('T', ' ') },
    ...datasources.value,
  ]
  saveSharedDatasources(datasources.value)
  emit('updated')
  ElMessage.success('已复制数据源连接')
}

function deleteDb(row) {
  datasources.value = datasources.value.filter((d) => d.id !== row.id)
  saveSharedDatasources(datasources.value)
  emit('updated')
  ElMessage.success('已删除数据源')
}

function openDbQuery(row) {
  dbQueryTarget.value = row
  dbQueryDrawer.value = true
}

const sampleQueryRows = [
  { elec_object_id: 'FUS-2026-001', platform_model: 'F-16V Block 70/72', radar_model: 'AN/APG-83', country: '摩洛哥', rf_mhz: 9420, updated_at: '2026-11-30 09:18:10' },
  { elec_object_id: 'FUS-2026-002', platform_model: '湾流 G550 预警机', radar_model: 'AN/ALR-46(V)3', country: '摩洛哥', rf_mhz: 2860, updated_at: '2026-11-30 09:16:04' },
  { elec_object_id: 'FUS-2026-003', platform_model: '20F-ECM 电子干扰机', radar_model: 'AN/ALR-46(V)3', country: '摩洛哥', rf_mhz: 6400, updated_at: '2026-11-30 09:05:19' },
  { elec_object_id: 'FUS-2026-004', platform_model: '苍鹭 TP 无人机', radar_model: 'SAR 侦察雷达', country: '摩洛哥', rf_mhz: 13800, updated_at: '2026-11-30 08:42:07' },
]

// ==================== 2. 文件管理（卡片网格 + 传输任务抽屉） ====================
const files = ref(getSharedFiles())
const fileKeyword = ref('')
const fileCategory = ref('全部')
const transferDrawer = ref(false)
const transferTab = ref('done')
const transferRecords = ref([
  { id: 'tr-1', name: '电子对抗本体V3.1.ttl', size: '482 KB', folder: '默认', status: '已完成', progress: 100, type: 'done' },
  { id: 'tr-2', name: '本格里尔空军基地高清卫片.webp', size: '2.1 MB', folder: '默认', status: '已完成', progress: 100, type: 'done' },
])
const fileInputRef = ref(null)

const filteredFiles = computed(() =>
  files.value.filter((f) => {
    const matchCat = fileCategory.value === '全部' || f.category === fileCategory.value
    const kw = fileKeyword.value.trim().toLowerCase()
    return matchCat && (!kw || f.name.toLowerCase().includes(kw))
  })
)

function triggerUpload() {
  fileInputRef.value?.click()
}

function onFileSelected(ev) {
  const picked = Array.from(ev.target.files || [])
  if (!picked.length) return
  picked.forEach((f) => {
    const ext = f.name.split('.').pop()?.toLowerCase() || 'bin'
    const cat = /jpg|jpeg|png|webp|svg/.test(ext) ? '图片' : /mp4|mov/.test(ext) ? '视频' : /wav|mp3/.test(ext) ? '音频' : /zip|rar|tar/.test(ext) ? '压缩包' : /doc|pdf|md|ttl|txt/.test(ext) ? '文档' : '其他'
    const sizeText = f.size > 1024 * 1024 ? `${(f.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`
    files.value.unshift({
      id: `file-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      folder: '默认',
      name: f.name,
      ext,
      category: cat,
      size: sizeText,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      uploader: 'superadmin',
    })
    transferRecords.value.unshift({
      id: `tr-${Date.now()}`,
      name: f.name,
      size: sizeText,
      folder: '默认',
      status: '上传完成',
      progress: 100,
      type: 'done',
    })
  })
  saveSharedFiles(files.value)
  emit('updated')
  ev.target.value = ''
  ElMessage.success(`成功上传 ${picked.length} 个文件并记录至传输任务`)
}

// ==================== 3. 数据管道 + 调度配置 + 立即执行 ====================
const pipelines = ref(getSharedPipelines())
const pipeKeyword = ref('')
const pipeStatus = ref('全部')
const pipeDialog = ref(false)
const pipeForm = ref({ name: '', desc: '' })
const policyDialog = ref(false)
const policyTarget = ref(null)
const policyForm = ref({ loadPreset: '', frequency: '周期执行', execTime: '每日 02:00', saveAsName: '' })

const filteredPipelines = computed(() =>
  pipelines.value.filter((p) => {
    const matchSt = pipeStatus.value === '全部' || p.status === pipeStatus.value
    const kw = pipeKeyword.value.trim().toLowerCase()
    return matchSt && (!kw || p.name.toLowerCase().includes(kw) || p.desc.toLowerCase().includes(kw) || p.creator.toLowerCase().includes(kw))
  })
)

function createPipeline() {
  if (!pipeForm.value.name.trim()) {
    ElMessage.warning('请输入管道名称')
    return
  }
  pipelines.value = [
    {
      id: `pipe-${Date.now()}`,
      folder: '默认',
      name: pipeForm.value.name.trim(),
      desc: pipeForm.value.desc.trim() || '数据清洗与本体写入管道',
      creator: 'superadmin',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      status: '待发布',
      scheduleStatus: '未调度',
      frequency: '执行一次',
      cron: '手动触发',
    },
    ...pipelines.value,
  ]
  saveSharedPipelines(pipelines.value)
  emit('updated')
  pipeDialog.value = false
  pipeForm.value = { name: '', desc: '' }
  ElMessage.success('数据管道已新建')
}

function togglePipePublish(row) {
  row.status = row.status === '已发布' ? '待发布' : '已发布'
  saveSharedPipelines(pipelines.value)
  ElMessage.success(`管道「${row.name}」已${row.status === '已发布' ? '发布上线' : '下架'}`)
}

function runPipelineNow(row) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  const newLog = {
    id: `log-${Date.now()}`,
    taskId: row.id,
    instanceName: `${row.name}_${now.replace(/[-: ]/g, '').slice(0, 12)}`,
    scheduleTime: now,
    startTime: now,
    endTime: now,
    duration: Math.floor(18 + Math.random() * 45),
    runCount: 1,
    runType: '手动执行',
    status: '成功',
    detail: `手动立即执行「${row.name}」成功，增量同步本体对象与关系三元组完成。`,
  }
  const allLogs = [newLog, ...getSharedPipelineLogs()]
  saveSharedPipelineLogs(allLogs)
  logs.value = allLogs
  emit('updated')
  ElMessage.success(`管道「${row.name}」立即执行成功，已生成集成日志`)
}

function openPolicyDialog(row) {
  policyTarget.value = row
  policyForm.value = { loadPreset: '', frequency: row.frequency || '周期执行', execTime: row.cron || '每日 02:00', saveAsName: '' }
  policyDialog.value = true
}

function applyPolicy() {
  if (!policyTarget.value) return
  policyTarget.value.frequency = policyForm.value.frequency
  policyTarget.value.cron = policyForm.value.execTime
  policyTarget.value.scheduleStatus = '调度中'
  saveSharedPipelines(pipelines.value)
  if (policyForm.value.saveAsName.trim()) {
    const sch = [
      {
        id: `sch-${Date.now()}`,
        folder: '默认',
        name: policyForm.value.saveAsName.trim(),
        type: policyForm.value.frequency,
        cron: policyForm.value.execTime,
        desc: `由管道「${policyTarget.value.name}」另存生成`,
        creator: 'superadmin',
        createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      },
      ...schedules.value,
    ]
    schedules.value = sch
    saveSharedSchedules(sch)
  }
  emit('updated')
  policyDialog.value = false
  ElMessage.success(`已为「${policyTarget.value.name}」启用调度策略`)
}

// ==================== 4. 集成日志 ====================
const logs = ref(getSharedPipelineLogs())
const logKeyword = ref('')
const logTaskFilter = ref(props.initialTaskId || '全部')
const logStatusFilter = ref('全部')
const activeLogDetail = ref(null)

watch(
  () => props.initialTaskId,
  (val) => {
    if (val) logTaskFilter.value = val
  }
)

const filteredLogs = computed(() =>
  logs.value.filter((l) => {
    const matchTask = logTaskFilter.value === '全部' || !logTaskFilter.value || l.taskId === logTaskFilter.value
    const matchStatus = logStatusFilter.value === '全部' || l.status === logStatusFilter.value
    const kw = logKeyword.value.trim().toLowerCase()
    return matchTask && matchStatus && (!kw || l.instanceName.toLowerCase().includes(kw))
  })
)

function rerunLog(row) {
  row.status = '成功'
  row.runCount = (row.runCount || 1) + 1
  row.detail = `第 ${row.runCount} 次重跑成功：源数据库连接恢复，增量写入完成。`
  saveSharedPipelineLogs(logs.value)
  ElMessage.success(`实例「${row.instanceName}」重跑成功`)
}

// ==================== 5. 调度策略 ====================
const schedules = ref(getSharedSchedules())
const schFolder = ref('全部')
const schTypeFilter = ref('全部')
const schDialog = ref(false)
const schForm = ref({ name: '', folder: '测试', type: '周期执行', cron: '0 0 2 * * ?', desc: '' })

const schFolders = computed(() => ['全部', ...new Set(schedules.value.map((s) => s.folder))])
const filteredSchedules = computed(() =>
  schedules.value.filter(
    (s) =>
      (schFolder.value === '全部' || s.folder === schFolder.value) &&
      (schTypeFilter.value === '全部' || s.type === schTypeFilter.value)
  )
)

function createSchedule() {
  if (!schForm.value.name.trim()) {
    ElMessage.warning('请填写策略名称')
    return
  }
  schedules.value = [
    {
      ...schForm.value,
      id: `sch-${Date.now()}`,
      creator: 'superadmin',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    },
    ...schedules.value,
  ]
  saveSharedSchedules(schedules.value)
  emit('updated')
  schDialog.value = false
  schForm.value = { name: '', folder: '测试', type: '周期执行', cron: '0 0 2 * * ?', desc: '' }
  ElMessage.success('调度策略已创建')
}
</script>

<template>
  <div>
    <!-- 1. 数据库管理 -->
    <template v-if="section === 'database-management'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>数据源管理 · 数据库（{{ datasources.length }}）</h2>
          <p>支持 MySQL、Oracle、PostgreSQL、Clickhouse、达梦、Doris、Iceberg 等 15 种异构数据源接入与测试。</p>
        </div>
        <el-button type="primary" @click="openDbCreate">+ 新建数据库连接</el-button>
      </div>

      <div class="split-layout">
        <div class="tree-pane">
          <div style="font-size: 14px; color: var(--text-muted); margin-bottom: 8px">目录分类</div>
          <div
            v-for="f in dbFolders"
            :key="f"
            class="tree-node"
            :class="{ active: dbFolder === f }"
            @click="dbFolder = f"
          >
            <span>📁 {{ f }}</span>
            <span class="ont-nav-count">
              {{ f === '全部' ? datasources.length : datasources.filter((d) => d.folder === f).length }}
            </span>
          </div>
        </div>

        <div class="content-pane">
          <div class="filter-bar">
            <el-input v-model="dbKeyword" placeholder="名称 / 描述 / IP" clearable style="width: 240px" />
            <el-select v-model="dbTypeFilter" style="width: 160px">
              <el-option label="全部数据库类型" value="全部" />
              <el-option v-for="t in DATABASE_TYPES" :key="t" :label="t" :value="t" />
            </el-select>
            <el-button @click="dbKeyword = ''; dbTypeFilter = '全部'">重置</el-button>
          </div>
          <el-table :data="filteredDatasources" border stripe>
            <el-table-column prop="name" label="名称" width="180" />
            <el-table-column prop="type" label="类型" width="136">
              <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.type }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="host" label="IP主机名" width="156" />
            <el-table-column prop="db" label="数据库" width="140" />
            <el-table-column prop="schema" label="Schema" width="106" />
            <el-table-column prop="creator" label="创建人" width="106" />
            <el-table-column prop="createdAt" label="创建时间" width="186" />
            <el-table-column label="操作" width="250" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDbQuery(row)">数据查询</el-button>
                <el-button link type="primary" size="small" @click="openDbEdit(row)">编辑</el-button>
                <el-button link type="info" size="small" @click="copyDb(row)">复制</el-button>
                <el-button link type="danger" size="small" @click="deleteDb(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <el-dialog v-model="dbDialog" :title="dbEditId ? '编辑数据库连接' : dbStep === 1 ? '选择数据源类型（15种）' : `新建 ${dbForm.type} 连接`" width="640px">
        <div v-if="dbStep === 1" class="db-type-grid">
          <div
            v-for="t in DATABASE_TYPES"
            :key="t"
            class="db-type-card"
            :class="{ selected: dbForm.type === t }"
            @click="selectDbType(t)"
          >
            {{ t }}
          </div>
        </div>
        <el-form v-else label-width="110px">
          <el-form-item label="数据源类型"><el-tag>{{ dbForm.type }}</el-tag></el-form-item>
          <el-form-item label="名称" required><el-input v-model="dbForm.name" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="dbForm.desc" /></el-form-item>
          <el-form-item label="IP主机名" required><el-input v-model="dbForm.host" /></el-form-item>
          <el-form-item label="端口" required><el-input-number v-model="dbForm.port" :min="1" :max="65535" /></el-form-item>
          <el-form-item label="用户名" required><el-input v-model="dbForm.user" /></el-form-item>
          <el-form-item label="密码"><el-input v-model="dbForm.password" type="password" show-password /></el-form-item>
          <el-form-item label="数据库" required><el-input v-model="dbForm.db" /></el-form-item>
          <el-form-item label="JDBC连接参数"><el-input v-model="dbForm.jdbcParams" type="textarea" :rows="2" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button v-if="!dbEditId && dbStep === 2" @click="dbStep = 1">上一步</el-button>
          <el-button v-if="dbStep === 2" type="success" @click="testDbConnection">测试连接</el-button>
          <el-button @click="dbDialog = false">取消</el-button>
          <el-button v-if="dbStep === 2" type="primary" @click="saveDb">确定</el-button>
        </template>
      </el-dialog>

      <el-drawer v-model="dbQueryDrawer" :title="`数据查询预览 · ${dbQueryTarget?.name || ''}`" size="640px">
        <div v-if="dbQueryTarget" style="margin-bottom: 12px; font-size: 14px; color: var(--text-secondary)">
          连接：{{ dbQueryTarget.type }} · {{ dbQueryTarget.host }}:{{ dbQueryTarget.port }}/{{ dbQueryTarget.db }}
        </div>
        <el-table :data="sampleQueryRows" size="small" border>
          <el-table-column prop="elec_object_id" label="elec_object_id" width="156" />
          <el-table-column prop="platform_model" label="platform_model" width="164" />
          <el-table-column prop="radar_model" label="radar_model" width="140" />
          <el-table-column prop="rf_mhz" label="rf_mhz" width="100" />
          <el-table-column prop="updated_at" label="updated_at" min-width="160" />
        </el-table>
      </el-drawer>
    </template>

    <!-- 2. 文件管理 -->
    <template v-else-if="section === 'file-management'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>数据源管理 · 文件管理（{{ files.length }}）</h2>
          <p>统一托管本体 TTL、装备白皮书、高清卫片、频谱录屏与结构化 JSON 样本文件。</p>
        </div>
        <div style="display: flex; gap: 8px">
          <input ref="fileInputRef" type="file" multiple style="display: none" @change="onFileSelected" />
          <el-button @click="transferDrawer = true">传输任务 ({{ transferRecords.length }})</el-button>
          <el-button type="primary" @click="triggerUpload">上传文件</el-button>
        </div>
      </div>

      <div class="filter-bar">
        <el-input v-model="fileKeyword" placeholder="搜索文件名" clearable style="width: 260px" />
        <el-select v-model="fileCategory" style="width: 150px">
          <el-option label="全部文件类型" value="全部" />
          <el-option label="文档" value="文档" />
          <el-option label="图片" value="图片" />
          <el-option label="视频" value="视频" />
          <el-option label="音频" value="音频" />
          <el-option label="压缩包" value="压缩包" />
          <el-option label="其他" value="其他" />
        </el-select>
      </div>

      <div class="card-grid">
        <div v-for="f in filteredFiles" :key="f.id" class="info-card">
          <div class="card-top">
            <div class="card-title" style="word-break: break-all">{{ f.name }}</div>
            <el-tag size="small" effect="plain">{{ f.category }}</el-tag>
          </div>
          <div class="card-meta" style="justify-content: space-between; align-items: center">
            <span>{{ f.size }} · {{ f.uploader }} · {{ f.updatedAt }}</span>
            <el-button link type="primary" size="small" @click="ElMessage.success(`已加入下载任务：${f.name}`)">下载</el-button>
          </div>
        </div>
      </div>

      <el-drawer v-model="transferDrawer" title="文件传输任务" size="560px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
          <el-radio-group v-model="transferTab" size="small">
            <el-radio-button label="downloading">正在下载 (0)</el-radio-button>
            <el-radio-button label="uploading">正在上传 (0)</el-radio-button>
            <el-radio-button label="done">传输记录 ({{ transferRecords.length }})</el-radio-button>
          </el-radio-group>
          <el-button size="small" type="danger" plain @click="transferRecords = []">全部删除</el-button>
        </div>
        <el-table :data="transferTab === 'done' ? transferRecords : []" size="small" border>
          <el-table-column prop="name" label="文件名称" min-width="180" />
          <el-table-column prop="size" label="大小" width="96" />
          <el-table-column prop="folder" label="目录" width="90" />
          <el-table-column prop="status" label="状态" width="100" />
          <el-table-column label="进度" width="92">
            <template #default="{ row }">{{ row.progress }}%</template>
          </el-table-column>
        </el-table>
      </el-drawer>
    </template>

    <!-- 3. 数据管道 -->
    <template v-else-if="section === 'task-define'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>数据集成 · 数据管道（{{ pipelines.length }}）</h2>
          <p>编排开源清洗、航线拆分、装备匹配、雷达脉冲归并与通信网拓扑抽取 ETL 任务。</p>
        </div>
        <el-button type="primary" @click="pipeDialog = true">+ 新建管道</el-button>
      </div>
      <div class="filter-bar">
        <el-input v-model="pipeKeyword" placeholder="名称 / 描述 / 创建人" clearable style="width: 260px" />
        <el-select v-model="pipeStatus" style="width: 140px">
          <el-option label="全部状态" value="全部" />
          <el-option label="已发布" value="已发布" />
          <el-option label="待发布" value="待发布" />
        </el-select>
      </div>
      <el-table :data="filteredPipelines" border stripe>
        <el-table-column prop="name" label="名称" width="180" />
        <el-table-column prop="desc" label="描述" min-width="230" />
        <el-table-column prop="creator" label="创建人" width="105" />
        <el-table-column prop="status" label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === '已发布' ? 'success' : 'warning'">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="scheduleStatus" label="调度状态" width="114">
          <template #default="{ row }">
            <el-tag size="small" :type="row.scheduleStatus === '调度中' ? 'primary' : 'info'">{{ row.scheduleStatus }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="cron" label="触发周期" width="142" />
        <el-table-column label="操作" width="270" fixed="right">
          <template #default="{ row }">
            <el-button link type="success" size="small" @click="runPipelineNow(row)">立即执行</el-button>
            <el-button link type="primary" size="small" @click="openPolicyDialog(row)">调度策略</el-button>
            <el-button link type="primary" size="small" @click="emit('jump-logs', row.id)">日志</el-button>
            <el-button link type="warning" size="small" @click="togglePipePublish(row)">
              {{ row.status === '已发布' ? '下架' : '发布' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-dialog v-model="pipeDialog" title="新建数据管道" width="460px">
        <el-form label-width="80px">
          <el-form-item label="名称" required><el-input v-model="pipeForm.name" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="pipeForm.desc" type="textarea" :rows="3" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="pipeDialog = false">取消</el-button>
          <el-button type="primary" @click="createPipeline">确定</el-button>
        </template>
      </el-dialog>

      <el-dialog v-model="policyDialog" :title="`策略配置 · ${policyTarget?.name || ''}`" width="500px">
        <el-form label-width="95px">
          <el-form-item label="加载已有策略">
            <el-select v-model="policyForm.loadPreset" placeholder="可选：加载策略库模板" clearable style="width: 100%" @change="(id) => { const s = schedules.find(x => x.id === id); if (s) { policyForm.frequency = s.type; policyForm.execTime = s.cron } }">
              <el-option v-for="s in schedules" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="执行频率">
            <el-radio-group v-model="policyForm.frequency">
              <el-radio label="执行一次">执行一次</el-radio>
              <el-radio label="周期执行">周期执行</el-radio>
              <el-radio label="定时执行">定时执行</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="执行时间"><el-input v-model="policyForm.execTime" placeholder="如 每日 02:00 或 Cron" /></el-form-item>
          <el-form-item label="策略另存为"><el-input v-model="policyForm.saveAsName" placeholder="可选：输入名称保存至调度策略库" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="policyDialog = false">取消</el-button>
          <el-button type="primary" @click="applyPolicy">保存并启用调度</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- 4. 集成日志 -->
    <template v-else-if="section === 'task-instance'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>数据集成 · 集成日志（{{ logs.length }}）</h2>
          <p>追踪每次数据管道运行实例耗时、状态与详情，支持失败任务一键重跑。</p>
        </div>
      </div>
      <div class="filter-bar">
        <el-input v-model="logKeyword" placeholder="搜索实例名称" clearable style="width: 240px" />
        <el-select v-model="logTaskFilter" style="width: 200px">
          <el-option label="全部数据管道" value="全部" />
          <el-option v-for="p in pipelines" :key="p.id" :label="p.name" :value="p.id" />
        </el-select>
        <el-select v-model="logStatusFilter" style="width: 140px">
          <el-option label="全部运行状态" value="全部" />
          <el-option label="成功" value="成功" />
          <el-option label="失败" value="失败" />
          <el-option label="正在执行" value="正在执行" />
        </el-select>
        <el-button @click="logKeyword = ''; logTaskFilter = '全部'; logStatusFilter = '全部'">重置</el-button>
      </div>
      <el-table :data="filteredLogs" border stripe>
        <el-table-column prop="instanceName" label="实例名称" min-width="220" />
        <el-table-column prop="scheduleTime" label="调度时间" width="186" />
        <el-table-column prop="duration" label="时长(s)" width="96" />
        <el-table-column prop="runCount" label="次数" width="80" />
        <el-table-column prop="runType" label="运行类型" width="108" />
        <el-table-column prop="status" label="运行状态" width="108">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === '成功' ? 'success' : 'danger'">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="rerunLog(row)">重跑</el-button>
            <el-button link type="primary" size="small" @click="activeLogDetail = row">任务日志</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-dialog :model-value="!!activeLogDetail" title="集成任务执行日志" width="580px" @close="activeLogDetail = null">
        <div v-if="activeLogDetail" style="background: #06101c; border: 1px solid var(--border-light); border-radius: 6px; padding: 14px; font-family: Consolas, monospace; font-size: 14px; line-height: 1.7; color: #b8d6f4">
          <div>[INSTANCE] {{ activeLogDetail.instanceName }}</div>
          <div>[START]    {{ activeLogDetail.startTime }} | [END] {{ activeLogDetail.endTime }} ({{ activeLogDetail.duration }}s)</div>
          <div>[STATUS]   {{ activeLogDetail.status }} (Runs: {{ activeLogDetail.runCount }})</div>
          <div style="margin-top: 8px; color: #7ce6b3">{{ activeLogDetail.detail }}</div>
        </div>
      </el-dialog>
    </template>

    <!-- 5. 调度策略 -->
    <template v-else-if="section === 'tactic-management'">
      <div class="panel-header">
        <div class="panel-title-block">
          <h2>数据集成 · 调度策略（{{ schedules.length }}）</h2>
          <p>统一维护可复用的「执行一次 / 周期执行 / 定时执行」调度策略模板库。</p>
        </div>
        <el-button type="primary" @click="schDialog = true">+ 新建策略</el-button>
      </div>
      <div class="split-layout">
        <div class="tree-pane">
          <div v-for="f in schFolders" :key="f" class="tree-node" :class="{ active: schFolder === f }" @click="schFolder = f">
            <span>📁 {{ f }}</span>
          </div>
        </div>
        <div class="content-pane">
          <div class="filter-bar">
            <el-select v-model="schTypeFilter" style="width: 160px">
              <el-option label="全部频率类型" value="全部" />
              <el-option label="执行一次" value="执行一次" />
              <el-option label="周期执行" value="周期执行" />
              <el-option label="定时执行" value="定时执行" />
            </el-select>
          </div>
          <el-table :data="filteredSchedules" border stripe>
            <el-table-column prop="name" label="策略名称" width="210" />
            <el-table-column prop="type" label="执行频率" width="124">
              <template #default="{ row }"><el-tag size="small">{{ row.type }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="cron" label="执行时间 / Cron" width="192" />
            <el-table-column prop="desc" label="描述" min-width="220" />
            <el-table-column prop="creator" label="创建人" width="100" />
          </el-table>
        </div>
      </div>

      <el-dialog v-model="schDialog" title="新建调度策略" width="460px">
        <el-form label-width="85px">
          <el-form-item label="策略名称" required><el-input v-model="schForm.name" /></el-form-item>
          <el-form-item label="执行频率">
            <el-select v-model="schForm.type" style="width: 100%">
              <el-option label="执行一次" value="执行一次" />
              <el-option label="周期执行" value="周期执行" />
              <el-option label="定时执行" value="定时执行" />
            </el-select>
          </el-form-item>
          <el-form-item label="执行时间"><el-input v-model="schForm.cron" /></el-form-item>
          <el-form-item label="描述"><el-input v-model="schForm.desc" type="textarea" :rows="2" /></el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="schDialog = false">取消</el-button>
          <el-button type="primary" @click="createSchedule">创建</el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>
