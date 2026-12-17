<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  mdiArrowLeft,
  mdiBookOpenVariantOutline,
  mdiCodeTags,
  mdiCogOutline,
  mdiConnection,
  mdiCubeOutline,
  mdiFileDocumentCheckOutline,
  mdiFormatListBulletedType,
  mdiFunctionVariant,
  mdiGraphOutline,
  mdiLanConnect,
  mdiLightningBoltOutline,
  mdiPlus,
  mdiShapeOutline,
  mdiSitemapOutline,
  mdiSourceBranch,
  mdiStateMachine,
  mdiViewGridOutline,
} from '@mdi/js'
import systemLogo from '../../src/static/image/system-logo.png'
import IconGlyph from '../../src/components/IconGlyph.vue'
import {
  getActiveOntologyId,
  getSharedMappings,
  getSharedMcpList,
  getSharedOntologies,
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
import IntelKnowledgePanel from './views/IntelKnowledgePanel.vue'
import CodeRepoPanel from './views/CodeRepoPanel.vue'

const ontologies = ref(getSharedOntologies())
const activeOntologyId = ref(getActiveOntologyId())
const activeSection = ref('identity-overview')
const kbInitialType = ref('')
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
  mappings: getSharedMappings().length,
  udfs: getSharedUdfScripts().length,
})

function refreshCounts() {
  ontologies.value = getSharedOntologies()
  counts.value = {
    stateModels: getSharedStateModels().length,
    mcp: getSharedMcpList().length,
    workflows: getSharedWorkflows().length,
    skills: getSharedSkills().length,
    mappings: getSharedMappings().length,
    udfs: getSharedUdfScripts().length,
  }
}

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
const kbIds = new Set(['intel-knowledge'])
const codeRepoIds = new Set(['script-list'])

const railItems = [
  { key: 'knowledge', label: '知识体系', lines: ['知识体系'], icon: mdiGraphOutline, defaultSection: 'identity-overview' },
  { key: 'modeling', label: '本体建模', lines: ['本体建模'], icon: mdiShapeOutline, defaultSection: 'identity-management' },
  { key: 'intelKnowledge', label: '情报知识库', lines: ['情报', '知识库'], icon: mdiBookOpenVariantOutline, defaultSection: 'intel-knowledge' },
  { key: 'codeRepo', label: '代码仓库', lines: ['代码仓库'], icon: mdiCodeTags, defaultSection: 'script-list' },
]

const activeRail = computed(() => {
  if (modelingIds.has(activeSection.value)) return 'modeling'
  if (kbIds.has(activeSection.value)) return 'intelKnowledge'
  if (codeRepoIds.has(activeSection.value)) return 'codeRepo'
  return 'knowledge'
})

// 8081 知识体系核心二级菜单：本体信息 + 本体智能体
const knowledgeNavGroups = computed(() => [
  {
    title: '本体信息',
    items: [
      { id: 'identity-overview', label: '总览', badge: null, icon: mdiViewGridOutline, accent: '#27c2b0' },
      { id: 'object-types', label: '对象类型', badge: ONTOLOGY_OBJECT_TYPES.length, icon: mdiCubeOutline, accent: '#5aa9ff' },
      { id: 'relation-types', label: '关系类型', badge: ONTOLOGY_RELATION_TYPES.length, icon: mdiSourceBranch, accent: '#e8b339' },
      { id: 'properties', label: '属性', badge: activeOntology.value?.stats?.propertyCount ?? 473, icon: mdiFormatListBulletedType, accent: '#8b7cf6' },
      { id: 'common-properties', label: '公共属性', badge: ONTOLOGY_COMMON_PROPERTIES.length, icon: mdiFileDocumentCheckOutline, accent: '#2ec97d' },
      { id: 'functions', label: '函数', badge: 10, icon: mdiFunctionVariant, accent: '#36c5e8' },
      { id: 'action-types', label: '动作类型', badge: 10, icon: mdiLightningBoltOutline, accent: '#f25774' },
      { id: 'state-models', label: '状态模型', badge: counts.value.stateModels, icon: mdiStateMachine, accent: '#b36cf7' },
    ],
  },
  {
    title: '本体智能体',
    items: [
      { id: 'mcp-interfaces', label: 'MCP接口', badge: counts.value.mcp, icon: mdiConnection, accent: '#f28b3c' },
      { id: 'workflows', label: '工作流', badge: counts.value.workflows, icon: mdiSitemapOutline, accent: '#34c77b' },
      { id: 'skills', label: 'Skills', badge: counts.value.skills, icon: mdiCogOutline, accent: '#e8b339' },
    ],
  },
])

// 本体建模 / 代码仓库顶部子标签栏
const subbarConfig = computed(() => {
  if (activeRail.value === 'modeling') {
    return {
      title: '知识建模与血缘',
      tabs: [
        { id: 'identity-management', label: '本体建模', badge: ontologies.value.length },
        { id: 'identity-mapping', label: '本体映射', badge: counts.value.mappings },
        { id: 'identity-lineage', label: '本体血缘', badge: null },
      ],
    }
  }
  if (activeRail.value === 'codeRepo') {
    return {
      title: '代码仓库',
      tabs: [
        { id: 'script-list', label: 'UDF 算子管理', badge: counts.value.udfs },
      ],
    }
  }
  return null
})

const allValidIds = new Set([...infoIds, ...agentIds, ...modelingIds, ...kbIds, ...codeRepoIds])

function switchSection(id, extra = null) {
  if (!allValidIds.has(id)) return
  if (id === 'intel-knowledge') {
    kbInitialType.value = typeof extra === 'string' ? extra : ''
  }
  activeSection.value = id
  const targetHash = `#/${id}`
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash
  }
}

function handleRailClick(item) {
  if (activeRail.value === item.key) return
  switchSection(item.defaultSection)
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
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  const created = {
    id: `ont-custom-${Date.now()}`,
    name,
    status: 'pending',
    statusLabel: '待物化',
    creator: 'superadmin',
    createdAt: now,
    updatedAt: now,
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

function selectOntologyAndOpen(ontId) {
  handleOntologyChange(ontId)
  switchSection('identity-overview')
}

function goPortalHome() {
  window.location.assign('../')
}

function syncFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  if (raw && allValidIds.has(raw)) {
    activeSection.value = raw
  }
}

onMounted(() => {
  syncFromHash()
  window.addEventListener('hashchange', syncFromHash)
})

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncFromHash)
})
</script>

<template>
  <div class="ont-shell">
    <!-- 最左侧 78px 主导轨（与开源情报 / 目标跟踪 / 情报综合子系统保持完全一致） -->
    <aside class="ont-rail" aria-label="电子对抗知识体系主导航">
      <a class="ont-rail-brand" href="../" title="返回门户首页" aria-label="返回门户首页">
        <img :src="systemLogo" alt="情报分析与智能辅助系统标志" />
      </a>
      <div class="ont-rail-rule" aria-hidden="true"></div>

      <nav class="ont-rail-nav" aria-label="子系统功能模块">
        <button
          v-for="item in railItems"
          :key="item.key"
          type="button"
          class="ont-rail-item"
          :class="{ 'is-active': activeRail === item.key }"
          :aria-current="activeRail === item.key ? 'page' : undefined"
          :title="item.label"
          :aria-label="item.label"
          @click="handleRailClick(item)"
        >
          <IconGlyph :path="item.icon" :size="20" />
          <span class="ont-rail-label">
            <template v-for="(line, idx) in item.lines" :key="line">
              <br v-if="idx > 0" />{{ line }}
            </template>
          </span>
        </button>
      </nav>

      <div class="ont-rail-foot">
        <a class="ont-rail-back" href="../" title="返回门户首页" aria-label="返回门户首页">
          <IconGlyph :path="mdiArrowLeft" :size="18" />
        </a>
      </div>
    </aside>

    <!-- 知识体系二级侧栏（还原 8081 本体领域选择 + 本体信息 + 本体智能体） -->
    <aside v-if="activeRail === 'knowledge'" class="ont-subside" aria-label="电子对抗知识体系本体导航">
      <div class="ont-domain-box">
        <div class="ont-domain-head">
          <span>本体领域</span>
          <button
            type="button"
            class="ont-icon-btn"
            title="新建本体领域"
            aria-label="新建本体领域"
            @click="createOntVisible = true"
          >
            <IconGlyph :path="mdiPlus" :size="18" />
          </button>
        </div>
        <div class="ont-domain-controls">
          <el-select
            :model-value="activeOntologyId"
            placeholder="选择本体领域"
            @change="handleOntologyChange"
          >
            <el-option
              v-for="item in ontologies"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </el-select>
          <button
            type="button"
            class="ont-icon-btn bordered"
            title="本体建模与管理"
            aria-label="本体建模与管理"
            @click="switchSection('identity-management')"
          >
            <IconGlyph :path="mdiCogOutline" :size="17" />
          </button>
        </div>
      </div>

      <nav class="ont-subnav">
        <div v-for="group in knowledgeNavGroups" :key="group.title" class="ont-nav-group">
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
            <span class="ont-nav-item-left">
              <span class="ont-nav-icon" :style="{ '--item-accent': item.accent }">
                <IconGlyph :path="item.icon" :size="16" />
              </span>
              <span class="ont-nav-item-label">{{ item.label }}</span>
            </span>
            <span v-if="item.badge !== null" class="ont-nav-count">{{ item.badge }}</span>
          </button>
        </div>
      </nav>
    </aside>

    <!-- 右侧主工作舞台 -->
    <div class="ont-workspace">
      <header v-if="subbarConfig" class="ont-subbar">
        <div class="ont-subbar-left">
          <span class="ont-subbar-title">{{ subbarConfig.title }}</span>
          <div class="ont-subbar-tabs">
            <button
              v-for="tab in subbarConfig.tabs"
              :key="tab.id"
              type="button"
              class="ont-subbar-tab"
              :class="{ active: activeSection === tab.id }"
              @click="switchSection(tab.id)"
            >
              <span>{{ tab.label }}</span>
              <span v-if="tab.badge !== null" class="ont-subbar-badge">{{ tab.badge }}</span>
            </button>
          </div>
        </div>
        <div class="ont-subbar-right">
          <span class="ont-active-pill" :title="activeOntology?.name">
            <IconGlyph :path="mdiLanConnect" :size="15" />
            <span>{{ activeOntology?.name }}</span>
          </span>
        </div>
      </header>

      <IntelKnowledgePanel
        v-if="kbIds.has(activeSection)"
        :initial-type="kbInitialType"
        @back="goPortalHome"
      />

      <main v-else class="ont-main">
        <OntologyInfoPanel
          v-if="infoIds.has(activeSection)"
          :section="activeSection"
          :ontology="activeOntology"
          @updated="refreshCounts"
          @navigate="switchSection"
        />
        <OntologyAgentPanel
          v-else-if="agentIds.has(activeSection)"
          :section="activeSection"
          @updated="refreshCounts"
        />
        <CodeRepoPanel
          v-else-if="codeRepoIds.has(activeSection)"
          @updated="refreshCounts"
        />
        <KnowledgeModelingPanel
          v-else
          :section="activeSection"
          :ontologies="ontologies"
          :active-ontology-id="activeOntologyId"
          @updated="refreshCounts"
          @open-ontology="selectOntologyAndOpen"
        />
      </main>
    </div>

    <el-dialog v-model="createOntVisible" title="新建本体领域" width="460px">
      <el-form label-width="84px">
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
