<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  mdiArrowLeft,
  mdiDatabaseOutline,
  mdiFileDocumentOutline,
  mdiFolderMultipleOutline,
  mdiLanConnect,
  mdiLightbulbOutline,
  mdiSitemapOutline,
  mdiSync,
} from '@mdi/js'
import systemLogo from '../static/image/system-logo.png'
import IconGlyph from '../components/IconGlyph.vue'
import DatabasePanel from '../components/datacenter/DatabasePanel.vue'
import FileManagementPanel from '../components/datacenter/FileManagementPanel.vue'
import PipelinePanel from '../components/datacenter/PipelinePanel.vue'
import IntegrationLogPanel from '../components/datacenter/IntegrationLogPanel.vue'
import SchedulePolicyPanel from '../components/datacenter/SchedulePolicyPanel.vue'
import {
  getSharedDatasources,
  getSharedFiles,
  getSharedPipelineLogs,
  getSharedPipelines,
  getSharedSchedules,
} from '../shared/ew-ontology-store.js'
import '../components/datacenter/dc-styles.css'

const emit = defineEmits(['back'])

const VALID_SECTIONS = new Set([
  'database-management',
  'file-management',
  'task-define',
  'task-instance',
  'tactic-management',
])

const activeSection = ref('database-management')
const logFilterTaskId = ref('')
const toast = ref({ show: false, text: '', type: 'info' })
let toastTimer = null

const counts = ref({
  datasources: getSharedDatasources().length,
  files: getSharedFiles().length,
  pipelines: getSharedPipelines().length,
  logs: getSharedPipelineLogs().length,
  schedules: getSharedSchedules().length,
})

function refreshCounts() {
  counts.value = {
    datasources: getSharedDatasources().length,
    files: getSharedFiles().length,
    pipelines: getSharedPipelines().length,
    logs: getSharedPipelineLogs().length,
    schedules: getSharedSchedules().length,
  }
}

// 侧边栏仅保留原系统 1（数据源管理）与 2（数据集成）
const railItems = [
  {
    key: 'datasource',
    label: '数据源管理',
    lines: ['数据源', '管理'],
    icon: mdiLanConnect,
    defaultSection: 'database-management',
  },
  {
    key: 'integration',
    label: '数据集成',
    lines: ['数据集成'],
    icon: mdiSync,
    defaultSection: 'task-define',
  },
]

const activeRail = computed(() =>
  activeSection.value === 'database-management' || activeSection.value === 'file-management'
    ? 'datasource'
    : 'integration'
)

const subbarConfig = computed(() => {
  if (activeRail.value === 'datasource') {
    return {
      title: '数据源管理',
      icon: mdiLanConnect,
      tabs: [
        { id: 'database-management', label: '数据库', icon: mdiDatabaseOutline, badge: counts.value.datasources },
        { id: 'file-management', label: '文件管理', icon: mdiFolderMultipleOutline, badge: counts.value.files },
      ],
    }
  }
  return {
    title: '数据集成',
    icon: mdiSync,
    tabs: [
      { id: 'task-define', label: '数据管道', icon: mdiSitemapOutline, badge: counts.value.pipelines },
      { id: 'task-instance', label: '集成日志', icon: mdiFileDocumentOutline, badge: counts.value.logs },
      { id: 'tactic-management', label: '调度策略', icon: mdiLightbulbOutline, badge: counts.value.schedules },
    ],
  }
})

function switchSection(sectionId) {
  if (!VALID_SECTIONS.has(sectionId)) return
  activeSection.value = sectionId
  const targetHash = `#/tools/data-center/${sectionId}`
  if (window.location.hash !== targetHash) {
    window.history.replaceState(null, '', targetHash)
  }
}

function handleRailClick(item) {
  if (activeRail.value === item.key) return
  logFilterTaskId.value = ''
  switchSection(item.defaultSection)
}

function handleJumpLogs(taskId) {
  logFilterTaskId.value = taskId || ''
  refreshCounts()
  switchSection('task-instance')
}

function showNotify(payload) {
  const text = typeof payload === 'string' ? payload : payload?.text || ''
  const type = typeof payload === 'object' && payload?.type ? payload.type : 'info'
  if (!text) return
  toast.value = { show: true, text, type }
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value.show = false
  }, 3000)
}

function syncFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  const match = raw.match(/^tools\/data-center\/(.+)$/)
  if (match && VALID_SECTIONS.has(match[1])) {
    activeSection.value = match[1]
  } else if (raw === 'tools/data-center') {
    activeSection.value = 'database-management'
  }
}

onMounted(() => {
  syncFromHash()
  window.addEventListener('hashchange', syncFromHash)
})

onBeforeUnmount(() => {
  window.clearTimeout(toastTimer)
  window.removeEventListener('hashchange', syncFromHash)
})
</script>

<template>
  <div class="dc-shell">
    <!-- 最左侧 78px 主导轨（仅保留 1 数据源管理 + 2 数据集成，与项目其他子系统风格完全一致） -->
    <aside class="dc-rail" aria-label="数据中心主导航">
      <button
        type="button"
        class="dc-rail-brand"
        title="返回门户首页"
        aria-label="返回门户首页"
        @click="emit('back')"
      >
        <img :src="systemLogo" alt="情报分析与智能辅助系统标志" />
      </button>
      <div class="dc-rail-rule" aria-hidden="true"></div>

      <nav class="dc-rail-nav" aria-label="数据中心模块">
        <button
          v-for="item in railItems"
          :key="item.key"
          type="button"
          class="dc-rail-item"
          :class="{ 'is-active': activeRail === item.key }"
          :aria-current="activeRail === item.key ? 'page' : undefined"
          :title="item.label"
          :aria-label="item.label"
          @click="handleRailClick(item)"
        >
          <IconGlyph :path="item.icon" :size="20" />
          <span>
            <template v-for="(line, idx) in item.lines" :key="line">
              <br v-if="idx > 0" />{{ line }}
            </template>
          </span>
        </button>
      </nav>

      <div class="dc-rail-foot">
        <button
          type="button"
          class="dc-rail-back"
          title="返回门户首页"
          aria-label="返回门户首页"
          @click="emit('back')"
        >
          <IconGlyph :path="mdiArrowLeft" :size="18" />
        </button>
      </div>
    </aside>

    <!-- 右侧主工作舞台 -->
    <div class="dc-workspace">
      <header class="dc-subbar">
        <div class="dc-subbar-left">
          <span class="dc-subbar-title">
            <IconGlyph :path="subbarConfig.icon" :size="19" />
            <span>{{ subbarConfig.title }}</span>
          </span>
          <div class="dc-subbar-tabs" role="tablist">
            <button
              v-for="tab in subbarConfig.tabs"
              :key="tab.id"
              type="button"
              role="tab"
              class="dc-subbar-tab"
              :class="{ active: activeSection === tab.id }"
              :aria-selected="activeSection === tab.id"
              @click="switchSection(tab.id)"
            >
              <IconGlyph :path="tab.icon" :size="16" />
              <span>{{ tab.label }}</span>
              <span class="dc-subbar-badge">{{ tab.badge }}</span>
            </button>
          </div>
        </div>

        <div class="dc-subbar-right">
          <span class="dc-status-pill">
            <span class="dc-dot" aria-hidden="true"></span>
            <span>数据中心 · 本地互联</span>
          </span>
        </div>
      </header>

      <DatabasePanel
        v-if="activeSection === 'database-management'"
        @notify="showNotify"
        @updated="refreshCounts"
      />
      <FileManagementPanel
        v-else-if="activeSection === 'file-management'"
        @notify="showNotify"
        @updated="refreshCounts"
      />
      <PipelinePanel
        v-else-if="activeSection === 'task-define'"
        @notify="showNotify"
        @updated="refreshCounts"
        @jump-logs="handleJumpLogs"
      />
      <IntegrationLogPanel
        v-else-if="activeSection === 'task-instance'"
        :initial-task-id="logFilterTaskId"
        @notify="showNotify"
        @updated="refreshCounts"
      />
      <SchedulePolicyPanel
        v-else
        @notify="showNotify"
        @updated="refreshCounts"
      />
    </div>

    <div v-if="toast.show" class="dc-toast" :class="toast.type" role="status">
      {{ toast.text }}
    </div>
  </div>
</template>
