<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getActiveOntologyId,
  getSharedDatasources,
  getSharedFiles,
  getSharedGraphProjects,
  getSharedMappings,
  getSharedMcpList,
  getSharedOntologies,
  getSharedPipelineLogs,
  getSharedPipelines,
  getSharedSchedules,
  getSharedSkills,
  getSharedStateModels,
  getSharedUdfScripts,
  getSharedWorkflows,
  ONTOLOGY_COMMON_PROPERTIES,
  ONTOLOGY_OBJECT_TYPES,
  ONTOLOGY_RELATION_TYPES,
  saveSharedOntologies,
  setActiveOntologyId,
} from '../../src/shared/ew-ontology-store.js'
import OntologyInfoPanel from './views/OntologyInfoPanel.vue'
import OntologyAgentPanel from './views/OntologyAgentPanel.vue'
import KnowledgeModelingPanel from './views/KnowledgeModelingPanel.vue'
import DataEngineeringPanel from './views/DataEngineeringPanel.vue'
import GraphOpsCatalogPanel from './views/GraphOpsCatalogPanel.vue'

const ontologies = ref(getSharedOntologies())
const activeOntologyId = ref(getActiveOntologyId())
const activeSection = ref('identity-overview')
const logFilterTaskId = ref('')
const createOntVisible = ref(false)
const newOntForm = ref({ name: '', description: '' })

const activeOntology = computed(
  () => ontologies.value.find((o) => o.id === activeOntologyId.value) || ontologies.value[0]
)

const counts = ref({
  stateModels: getSharedStateModels().length,
  mcp: getSharedMcpList().length,
  workflows: getSharedWorkflows().length,
  skills: getSharedSkills().length,
  datasources: getSharedDatasources().length,
  files: getSharedFiles().length,
  pipelines: getSharedPipelines().length,
  logs: getSharedPipelineLogs().length,
  schedules: getSharedSchedules().length,
  mappings: getSharedMappings().length,
  graphs: getSharedGraphProjects().length,
  udfs: getSharedUdfScripts().length,
})

function refreshCounts() {
  ontologies.value = getSharedOntologies()
  counts.value = {
    stateModels: getSharedStateModels().length,
    mcp: getSharedMcpList().length,
    workflows: getSharedWorkflows().length,
    skills: getSharedSkills().length,
    datasources: getSharedDatasources().length,
    files: getSharedFiles().length,
    pipelines: getSharedPipelines().length,
    logs: getSharedPipelineLogs().length,
    schedules: getSharedSchedules().length,
    mappings: getSharedMappings().length,
    graphs: getSharedGraphProjects().length,
    udfs: getSharedUdfScripts().length,
  }
}

const navGroups = computed(() => [
  {
    title: '本体信息',
    items: [
      { id: 'identity-overview', label: '总览', badge: null },
      { id: 'object-types', label: '对象类型', badge: ONTOLOGY_OBJECT_TYPES.length },
      { id: 'relation-types', label: '关系类型', badge: ONTOLOGY_RELATION_TYPES.length },
      { id: 'properties', label: '属性', badge: activeOntology.value?.stats?.propertyCount ?? 473 },
      { id: 'common-properties', label: '公共属性', badge: ONTOLOGY_COMMON_PROPERTIES.length },
      { id: 'functions', label: '函数', badge: 10 },
      { id: 'action-types', label: '动作类型', badge: 10 },
      { id: 'state-models', label: '状态模型', badge: counts.value.stateModels },
    ],
  },
  {
    title: '本体智能体',
    items: [
      { id: 'mcp-interfaces', label: 'MCP接口', badge: counts.value.mcp },
      { id: 'workflows', label: '工作流', badge: counts.value.workflows },
      { id: 'skills', label: 'Skills技能库', badge: counts.value.skills },
    ],
  },
  {
    title: '知识建模与血缘',
    items: [
      { id: 'identity-management', label: '本体建模', badge: ontologies.value.length },
      { id: 'identity-mapping', label: '本体映射', badge: counts.value.mappings },
      { id: 'identity-lineage', label: '本体血缘', badge: null },
    ],
  },
  {
    title: '数据源管理',
    items: [
      { id: 'database-management', label: '数据库', badge: counts.value.datasources },
      { id: 'file-management', label: '文件管理', badge: counts.value.files },
    ],
  },
  {
    title: '数据集成',
    items: [
      { id: 'task-define', label: '数据管道', badge: counts.value.pipelines },
      { id: 'task-instance', label: '集成日志', badge: counts.value.logs },
      { id: 'tactic-management', label: '调度策略', badge: counts.value.schedules },
    ],
  },
  {
    title: '图谱 · 算子 · 设置',
    items: [
      { id: 'graph-analysis-list', label: '图谱分析', badge: counts.value.graphs },
      { id: 'script-list', label: '代码仓库 (UDF)', badge: counts.value.udfs },
      { id: 'catalog-management', label: '编目管理', badge: 6 },
    ],
  },
])

const infoIds = new Set([
  'identity-overview',
  'object-types',
  'relation-types',
  'properties',
  'common-properties',
  'functions',
  'action-types',
  'state-models',
])
const agentIds = new Set(['mcp-interfaces', 'workflows', 'skills'])
const modelingIds = new Set(['identity-management', 'identity-mapping', 'identity-lineage'])
const dataEngIds = new Set([
  'database-management',
  'file-management',
  'task-define',
  'task-instance',
  'tactic-management',
])

function switchSection(id) {
  activeSection.value = id
  window.location.hash = `#/${id}`
}

function handleOntologyChange(id) {
  activeOntologyId.value = id
  setActiveOntologyId(id)
  const item = ontologies.value.find((o) => o.id === id)
  if (item) ElMessage.success(`已切换当前本体：${item.name}`)
}

function submitNewOntology() {
  const name = newOntForm.value.name.trim()
  if (!name) {
    ElMessage.warning('请输入本体名称')
    return
  }
  const created = {
    id: `ont-custom-${Date.now()}`,
    name,
    status: 'pending',
    statusLabel: '待物化',
    creator: 'superadmin',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    description: newOntForm.value.description.trim() || '自定义电子对抗领域本体建模项目。',
    stats: {
      objectTypesTotal: 44,
      objectTypesActive: 6,
      entityTypes: 40,
      entityCount: 120,
      eventTypes: 2,
      eventCount: 48,
      docTypes: 1,
      docCount: 4,
      mediaTypes: 1,
      mediaCount: 2,
      relationTypesTotal: 49,
      relationTypesActive: 5,
      relationCount: 210,
      propertyCount: 473,
      commonPropertyCount: 13,
    },
  }
  ontologies.value = [created, ...ontologies.value]
  saveSharedOntologies(ontologies.value)
  handleOntologyChange(created.id)
  newOntForm.value = { name: '', description: '' }
  createOntVisible.value = false
}

function jumpToLogs(taskId) {
  logFilterTaskId.value = taskId || ''
  switchSection('task-instance')
}

function selectOntologyAndOpen(ontId) {
  handleOntologyChange(ontId)
  switchSection('identity-overview')
}

function syncFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  const allIds = navGroups.value.flatMap((g) => g.items.map((i) => i.id))
  if (raw && allIds.includes(raw)) {
    activeSection.value = raw
  }
}

onMounted(() => {
  syncFromHash()
  window.addEventListener('hashchange', syncFromHash)
})
</script>

<template>
  <div class="ont-shell">
    <header class="ont-topbar">
      <div class="ont-topbar-left">
        <a class="back-btn" href="../">← 返回门户</a>
        <div class="ont-brand">
          <span>知识体系</span>
          <span class="ont-brand-badge">本体 · 数据工程 · 智能体底座</span>
        </div>
        <div class="ont-selector-wrap">
          <el-select
            :model-value="activeOntologyId"
            size="small"
            style="width: 310px"
            @change="handleOntologyChange"
          >
            <el-option
              v-for="item in ontologies"
              :key="item.id"
              :label="`${item.name} [${item.statusLabel}]`"
              :value="item.id"
            />
          </el-select>
          <el-button size="small" type="primary" plain @click="createOntVisible = true">+ 新建本体</el-button>
        </div>
      </div>

      <div class="ont-topbar-right">
        <a class="quick-nav-link" href="../#/tools/domain-knowledge">情报知识库</a>
        <a class="quick-nav-link" href="../intel/">分析挖掘</a>
        <a class="quick-nav-link" href="../situation/">分析决策</a>
        <a class="quick-nav-link" href="../#/tools/intelligent-qa">智能问答</a>
      </div>
    </header>

    <div class="ont-body">
      <aside class="ont-sidebar">
        <div v-for="group in navGroups" :key="group.title" class="ont-nav-group">
          <div class="ont-nav-group-title">
            <span>{{ group.title }}</span>
          </div>
          <button
            v-for="item in group.items"
            :key="item.id"
            type="button"
            class="ont-nav-item"
            :class="{ active: activeSection === item.id }"
            @click="switchSection(item.id)"
          >
            <span>{{ item.label }}</span>
            <span v-if="item.badge !== null" class="ont-nav-count">{{ item.badge }}</span>
          </button>
        </div>
      </aside>

      <main class="ont-main">
        <OntologyInfoPanel
          v-if="infoIds.has(activeSection)"
          :section="activeSection"
          :ontology="activeOntology"
          @updated="refreshCounts"
        />
        <OntologyAgentPanel
          v-else-if="agentIds.has(activeSection)"
          :section="activeSection"
          @updated="refreshCounts"
        />
        <KnowledgeModelingPanel
          v-else-if="modelingIds.has(activeSection)"
          :section="activeSection"
          :ontologies="ontologies"
          :active-ontology-id="activeOntologyId"
          @updated="refreshCounts"
          @open-ontology="selectOntologyAndOpen"
        />
        <DataEngineeringPanel
          v-else-if="dataEngIds.has(activeSection)"
          :section="activeSection"
          :initial-task-id="logFilterTaskId"
          @jump-logs="jumpToLogs"
          @updated="refreshCounts"
        />
        <GraphOpsCatalogPanel
          v-else
          :section="activeSection"
          @updated="refreshCounts"
        />
      </main>
    </div>

    <el-dialog v-model="createOntVisible" title="新建本体领域" width="460px">
      <el-form label-width="80px">
        <el-form-item label="本体名称" required>
          <el-input v-model="newOntForm.name" placeholder="例如：北非电子对抗专题本体V3.2" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="newOntForm.description" type="textarea" :rows="3" placeholder="说明适用业务范围与建模目标" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createOntVisible = false">取消</el-button>
        <el-button type="primary" @click="submitNewOntology">创建并切换</el-button>
      </template>
    </el-dialog>
  </div>
</template>
