<script setup>
// 数据中心 5 类滑出抽屉：
// 1. mapping   —— 本体字段映射（远端本体连接、子类型切换、直映/大模型/忽略配置、关系约束）
// 2. extract   —— 智能抽取配置（1·范围 -> 2·映射 -> 3·结果与复核）
// 3. candidates—— 待确认候选 / 候选复核与对应核对（实体/关系筛选、证据溯源、属性对齐表、拓扑批量入库）
// 4. import    —— 新建导入（零解压目录挂载与数据包入库）
// 5. export    —— 新建导出（全量收敛快照 / 增量变更包、体量预估）
import { computed, reactive, ref, watch } from 'vue'
import {
  mdiAlertCircleOutline, mdiCheck, mdiCheckAll, mdiChevronDown, mdiChevronRight, mdiClose,
  mdiContentCopy, mdiDownloadOutline, mdiFileUploadOutline, mdiLinkVariant, mdiMagnify,
  mdiPencilOutline, mdiRefresh, mdiSync,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import { REMOTE_ONTOLOGY_META } from '../../osint/data'

const props = defineProps({
  drawer: { type: Object, default: null }, // { mode, datasetId }
  datasets: { type: Array, default: () => [] },
  mappings: { type: Object, default: () => ({}) },
  candidates: { type: Array, default: () => [] },
  importHistory: { type: Array, default: () => [] },
  extractTask: { type: Object, default: null },
  totalRecords: { type: Number, default: 0 },
})

const emit = defineEmits([
  'close',
  'save-mapping',
  'start-extract',
  'toggle-reviewed',
  'mark-all-reviewed',
  'ignore-candidate',
  'adopt-source-attr',
  'adopt-all-source',
  'edit-candidate-attr',
  'commit-batch',
  'jump-source',
  'submit-import',
  'submit-export',
])

const dataset = computed(() => props.datasets.find((d) => d.id === props.drawer?.datasetId) || null)

// ---------- 1 & 2. 本体字段映射 + 智能抽取向导 ----------
const step = ref(1)
const extractScope = ref('incremental')
const activeSubtypeKey = ref('')
const ontologySyncTime = ref(REMOTE_ONTOLOGY_META.syncedAt)
const mappingNotice = ref('')
const localSubtypes = ref([])

function loadMappingDraft() {
  const dsId = props.drawer?.datasetId
  if (!dsId || !props.mappings[dsId]) {
    localSubtypes.value = []
    return
  }
  const cloned = JSON.parse(JSON.stringify(props.mappings[dsId].subtypes || []))
  localSubtypes.value = cloned
  activeSubtypeKey.value = cloned[0]?.key || ''
  mappingNotice.value = ''
}

watch(() => [props.drawer?.mode, props.drawer?.datasetId], ([mode]) => {
  if (mode === 'mapping' || mode === 'extract') {
    loadMappingDraft()
    step.value = 1
    extractScope.value = dataset.value?.pipeline?.state === 'none' ? 'full' : 'incremental'
  }
  if (mode === 'candidates') {
    candKind.value = 'all'
    candKeyword.value = ''
    candAttentionOnly.value = false
  }
  if (mode === 'import') {
    importNotice.value = ''
    importFileName.value = ''
  }
  if (mode === 'export') {
    exportMode.value = 'FULL'
    exportScopeMode.value = 'all'
    exportFormat.value = 'portable'
    exportSelectedTabs.value = ['equipment', 'airbase', 'forces']
  }
}, { immediate: true })

const currentSubtype = computed(() => localSubtypes.value.find((s) => s.key === activeSubtypeKey.value) || localSubtypes.value[0] || null)

const mappingStats = computed(() => {
  const attrs = currentSubtype.value?.attributes || []
  let direct = 0
  let llm = 0
  let ignore = 0
  attrs.forEach((a) => {
    if (a.binding === '__IGNORE__') ignore += 1
    else if (a.binding === '__LLM_TEXT__') llm += 1
    else if (a.binding) direct += 1
  })
  return { direct, llm, ignore, bound: direct + llm, total: attrs.length }
})

function refreshRemoteOntology() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  ontologySyncTime.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  mappingNotice.value = '已向远端本体图谱同步最新类定义与属性约束（无漂移告警）'
}

function saveMappingConfig() {
  if (!dataset.value) return
  emit('save-mapping', {
    datasetId: dataset.value.id,
    subtypes: JSON.parse(JSON.stringify(localSubtypes.value)),
  })
  mappingNotice.value = '本体字段映射配置已保存并生效'
}

const extractEstimate = computed(() => {
  if (!dataset.value) return '—'
  const count = extractScope.value === 'incremental'
    ? Math.max(1, dataset.value.pendingSync || Math.round(dataset.value.rows * 0.35))
    : dataset.value.rows
  const mins = Math.max(1, Math.round(count / 25))
  return `预计 ${count} 条源记录 · 约 ${mins} 分钟`
})

const extracting = computed(() => props.extractTask?.status === '进行中' && (props.extractTask?.progress || 0) < 70)

function handleStartExtract() {
  if (!dataset.value) return
  saveMappingConfig()
  step.value = 3
  emit('start-extract', { datasetId: dataset.value.id, scope: extractScope.value })
}

// ---------- 3. 候选复核与对应核对 ----------
const candKind = ref('all') // 'all' | 'entity' | 'relation'
const candKeyword = ref('')
const candAttentionOnly = ref(false)
const expandedCands = reactive({})
const editingCell = ref(null) // { candId, attr, value }

const dsCandidates = computed(() => props.candidates.filter((c) => c.datasetId === props.drawer?.datasetId))
const entityCount = computed(() => dsCandidates.value.filter((c) => c.kind === 'entity').length)
const relCount = computed(() => dsCandidates.value.filter((c) => c.kind === 'relation').length)
const attentionCount = computed(() => dsCandidates.value.filter((c) => c.needsAttention).length)
const reviewedCount = computed(() => dsCandidates.value.filter((c) => c.reviewed).length)

const filteredCandidates = computed(() => {
  const kw = candKeyword.value.trim().toLowerCase()
  return dsCandidates.value.filter((c) => {
    if (candKind.value !== 'all' && c.kind !== candKind.value) return false
    if (candAttentionOnly.value && !c.needsAttention) return false
    if (!kw) return true
    const pool = [
      c.name, c.subject, c.predicate, c.object, c.sourceId, c.ontologyLabel, c.conflict,
      ...(c.comparisons || []).map((x) => `${x.attrLabel} ${x.localValue} ${x.extractedValue}`),
    ].filter(Boolean).join(' ').toLowerCase()
    return pool.includes(kw)
  })
})

function toggleExpandCand(id) {
  expandedCands[id] = !expandedCands[id]
}
function openCellEditor(candId, comp) {
  editingCell.value = { candId, attr: comp.attr, value: comp.extractedValue || comp.localValue || '' }
}
function saveCellEditor() {
  if (!editingCell.value) return
  emit('edit-candidate-attr', { ...editingCell.value })
  editingCell.value = null
}

// ---------- 4. 新建导入 ----------
const HOT_LOAD_PATH = '/data/bigdata/osint/data/bundles'
const importScope = ref('all') // 'all' | 'selected'
const importSelectedTabs = ref(['equipment', 'airbase', 'forces'])
const forceOverwriteEdited = ref(false)
const importFileName = ref('')
const importNotice = ref('')

function copyHotLoadPath() {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(HOT_LOAD_PATH).catch(() => {})
  }
  importNotice.value = `已复制挂载路径：${HOT_LOAD_PATH}`
}
function onPickImportFile(event) {
  const file = event.target?.files?.[0]
  if (file) importFileName.value = file.name
}
function triggerImport() {
  const file = importFileName.value || `osint-bundle-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.zip`
  emit('submit-import', {
    file,
    scope: importScope.value,
    categories: importSelectedTabs.value,
    forceOverwriteEdited: forceOverwriteEdited.value,
  })
}

// ---------- 5. 新建导出 ----------
const exportMode = ref('FULL') // 'FULL' | 'INCREMENTAL'
const exportScopeMode = ref('all') // 'all' | 'custom'
const exportSelectedTabs = ref(['equipment', 'airbase', 'forces'])
const exportFormat = ref('portable') // 'portable' | 'markdown'

const exportStats = computed(() => {
  const mapRows = {
    equipment: props.datasets.find((d) => d.id === 'DS-01')?.rows || 0,
    airbase: props.datasets.find((d) => d.id === 'DS-02')?.rows || 0,
    forces: props.datasets.find((d) => d.id === 'DS-03')?.rows || 0,
  }
  const tabs = exportScopeMode.value === 'all' ? ['equipment', 'airbase', 'forces'] : exportSelectedTabs.value
  let count = tabs.reduce((sum, key) => sum + (mapRows[key] || 0), 0)
  if (exportMode.value === 'INCREMENTAL') count = Math.max(1, Math.round(count * 0.25))
  const sizeMb = exportFormat.value === 'portable' ? Math.max(12, Math.round(count * 1.45)) : Math.max(2, Math.round(count * 0.18))
  const scopeText = exportScopeMode.value === 'all'
    ? '全库'
    : tabs.map((k) => ({ equipment: '装备图鉴', airbase: '空军基地', forces: '兵力编制' }[k])).join(' / ') || '未选择'
  return { count, sizeMb, scopeText, tabs }
})

function triggerExport() {
  if (!exportStats.value.tabs.length) return
  emit('submit-export', {
    mode: exportMode.value,
    scopeMode: exportScopeMode.value,
    tabs: exportStats.value.tabs,
    format: exportFormat.value,
    count: exportStats.value.count,
    sizeMb: exportStats.value.sizeMb,
  })
}

const isWideDrawer = computed(() => ['mapping', 'candidates', 'extract'].includes(props.drawer?.mode))
</script>

<template>
  <div v-if="drawer" class="dc-mask" @click.self="emit('close')">
    <aside class="dc-drawer" :class="{ 'is-wide': isWideDrawer }" aria-label="数据中心操作抽屉">
      <!-- ===================== 1. 本体字段映射 ===================== -->
      <template v-if="drawer.mode === 'mapping'">
        <header class="dc-head">
          <div>
            <strong>{{ dataset?.name }} · 本体字段映射</strong>
            <span class="dc-sub">配置本地源表字段到远端本体属性的直映回填与大模型抽取策略</span>
          </div>
          <button type="button" class="dc-close" title="关闭" @click="emit('close')"><IconGlyph :path="mdiClose" :size="16" /></button>
        </header>

        <div class="dc-body">
          <div class="ont-conn-bar">
            <span class="conn-pill"><i></i>远端本体已连接</span>
            <span class="conn-meta mono">图谱 {{ REMOTE_ONTOLOGY_META.graphId }}</span>
            <span class="conn-meta">同步于 {{ ontologySyncTime }}</span>
            <button type="button" class="btn-ghost mini push-right" @click="refreshRemoteOntology">
              <IconGlyph :path="mdiRefresh" :size="13" />刷新远端本体
            </button>
          </div>
          <p v-if="mappingNotice" class="dc-toast">{{ mappingNotice }}</p>

          <div v-if="localSubtypes.length > 1" class="subtype-tabs">
            <button
              v-for="sub in localSubtypes"
              :key="sub.key"
              type="button"
              :class="{ 'is-active': activeSubtypeKey === sub.key }"
              @click="activeSubtypeKey = sub.key"
            >
              <b>{{ sub.label }}</b>
              <span class="mono">{{ sub.targetClass }}</span>
            </button>
          </div>

          <template v-if="currentSubtype">
            <div class="ont-target-bar">
              <label class="target-select">
                <span>目标本体类</span>
                <select v-model="currentSubtype.targetClass">
                  <option v-for="cls in REMOTE_ONTOLOGY_META.classes" :key="cls.key" :value="cls.key">{{ cls.label }}</option>
                </select>
              </label>
              <div class="ont-counters">
                <span class="c-teal">直映 <b>{{ mappingStats.direct }}</b></span>
                <span class="c-blue">大模型 <b>{{ mappingStats.llm }}</b></span>
                <span class="c-muted">忽略 <b>{{ mappingStats.ignore }}</b></span>
              </div>
            </div>

            <div class="map-table-wrap">
              <table class="ont-table">
                <thead>
                  <tr>
                    <th style="width: 48%">远端图谱本体属性</th>
                    <th style="width: 52%">本地源表字段 / 抽取策略</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="attr in currentSubtype.attributes" :key="attr.key">
                    <td>
                      <div class="attr-cell">
                        <div class="attr-top">
                          <b>{{ attr.label }}</b>
                          <code class="mono">{{ attr.key }}</code>
                          <span v-if="attr.isPrimary" class="badge-pk">主键</span>
                          <span v-if="attr.isDisplay" class="badge-disp">展示键</span>
                          <span class="badge-type">{{ attr.type }}</span>
                        </div>
                        <span class="attr-sample">样例：{{ attr.sample }}</span>
                      </div>
                    </td>
                    <td>
                      <div class="bind-cell">
                        <select v-model="attr.binding">
                          <optgroup label="固定列">
                            <option v-for="col in currentSubtype.fixedColumns" :key="col.value" :value="col.value">{{ col.label }}</option>
                          </optgroup>
                          <optgroup label="技术参数 JSON">
                            <option v-for="jf in currentSubtype.jsonFields" :key="jf.value" :value="jf.value">{{ jf.label }}</option>
                          </optgroup>
                          <optgroup label="智能抽取">
                            <option value="__LLM_TEXT__">大模型正文抽取 (__LLM_TEXT__)</option>
                          </optgroup>
                          <optgroup label="控制">
                            <option value="__IGNORE__">忽略该属性 (__IGNORE__)</option>
                          </optgroup>
                        </select>
                        <span v-if="attr.binding === '__LLM_TEXT__'" class="strat-pill is-llm">大模型抽取</span>
                        <span v-else-if="attr.binding === '__IGNORE__'" class="strat-pill is-ign">已忽略</span>
                        <span v-else class="strat-pill is-direct">直映回填</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="rel-box">
              <span class="rel-label"><IconGlyph :path="mdiLinkVariant" :size="13" />图谱关系约束</span>
              <div class="rel-chips">
                <em v-for="rel in currentSubtype.relations" :key="rel">{{ rel }}</em>
              </div>
            </div>
          </template>
        </div>

        <footer class="dc-foot">
          <span class="foot-meta">已绑定 <b>{{ mappingStats.bound }} / {{ mappingStats.total }}</b> 项</span>
          <button type="button" class="btn-ghost" @click="emit('close')">关闭</button>
          <button type="button" class="btn-primary" @click="saveMappingConfig">
            <IconGlyph :path="mdiCheck" :size="14" />保存映射配置
          </button>
        </footer>
      </template>

      <!-- ===================== 2. 智能抽取配置 3 步向导 ===================== -->
      <template v-else-if="drawer.mode === 'extract'">
        <header class="dc-head">
          <div>
            <strong>{{ dataset?.name }} · 智能抽取配置</strong>
            <span class="dc-sub">{{ dataset?.ontologySummary }} · {{ dataset?.boundSummary }}</span>
          </div>
          <button type="button" class="dc-close" title="关闭" @click="emit('close')"><IconGlyph :path="mdiClose" :size="16" /></button>
        </header>

        <ol class="wizard-steps">
          <li :class="{ 'is-on': step === 1, 'is-done': step > 1 }"><i>1</i><span>范围</span></li>
          <li :class="{ 'is-on': step === 2, 'is-done': step > 2 }"><i>2</i><span>映射</span></li>
          <li :class="{ 'is-on': step === 3 }"><i>3</i><span>结果与复核</span></li>
        </ol>

        <div class="dc-body">
          <template v-if="step === 1">
            <p class="dc-note">抽取阶段 0–100% 映射为全流程总进度 0–70%；生成候选后需经人工复核再按拓扑顺序批量入库（70–100%）。</p>
            <label class="radio-card" :class="{ 'is-picked': extractScope === 'incremental' }">
              <input v-model="extractScope" type="radio" value="incremental" />
              <div>
                <b>增量抽取 <em class="rec-tag">推荐</em></b>
                <span>基于最近水位仅抽取新增或变更档案（当前 {{ dataset?.pendingSync || Math.round((dataset?.rows || 0) * 0.35) }} 条），不影响已确认图谱对象。</span>
              </div>
            </label>
            <label class="radio-card" :class="{ 'is-picked': extractScope === 'full' }">
              <input v-model="extractScope" type="radio" value="full" />
              <div>
                <b>全量抽取</b>
                <span>重扫该数据集全部 {{ dataset?.rows }} 条源记录并重新生成实体与关系候选，适用于本体映射调整后的全量校准。</span>
              </div>
            </label>
            <p v-if="dataset?.pipeline?.pending" class="dc-alert">
              <IconGlyph :path="mdiAlertCircleOutline" :size="14" />
              <span>当前尚有 {{ dataset.pipeline.pending }} 项候选待确认，本次启动将追加新候选至待复核队列。</span>
            </p>
          </template>

          <template v-else-if="step === 2">
            <div class="ont-conn-bar">
              <span class="conn-pill"><i></i>远端本体已连接</span>
              <span class="conn-meta mono">图谱 {{ REMOTE_ONTOLOGY_META.graphId }}</span>
              <button type="button" class="btn-ghost mini push-right" @click="saveMappingConfig">保存映射配置</button>
            </div>
            <div v-if="localSubtypes.length > 1" class="subtype-tabs">
              <button
                v-for="sub in localSubtypes"
                :key="sub.key"
                type="button"
                :class="{ 'is-active': activeSubtypeKey === sub.key }"
                @click="activeSubtypeKey = sub.key"
              >
                <b>{{ sub.label }}</b><span class="mono">{{ sub.targetClass }}</span>
              </button>
            </div>
            <div v-if="currentSubtype" class="map-table-wrap">
              <table class="ont-table">
                <thead>
                  <tr><th>远端图谱本体属性</th><th>本地源表字段 / 抽取策略</th></tr>
                </thead>
                <tbody>
                  <tr v-for="attr in currentSubtype.attributes" :key="attr.key">
                    <td>
                      <div class="attr-top">
                        <b>{{ attr.label }}</b><code class="mono">{{ attr.key }}</code><span class="badge-type">{{ attr.type }}</span>
                      </div>
                    </td>
                    <td>
                      <div class="bind-cell">
                        <select v-model="attr.binding">
                          <optgroup label="固定列">
                            <option v-for="col in currentSubtype.fixedColumns" :key="col.value" :value="col.value">{{ col.label }}</option>
                          </optgroup>
                          <optgroup label="技术参数 JSON">
                            <option v-for="jf in currentSubtype.jsonFields" :key="jf.value" :value="jf.value">{{ jf.label }}</option>
                          </optgroup>
                          <optgroup label="智能抽取"><option value="__LLM_TEXT__">大模型正文抽取 (__LLM_TEXT__)</option></optgroup>
                          <optgroup label="控制"><option value="__IGNORE__">忽略 (__IGNORE__)</option></optgroup>
                        </select>
                        <span v-if="attr.binding === '__LLM_TEXT__'" class="strat-pill is-llm">大模型</span>
                        <span v-else-if="attr.binding === '__IGNORE__'" class="strat-pill is-ign">忽略</span>
                        <span v-else class="strat-pill is-direct">直映</span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>

          <template v-else>
            <div v-if="extracting" class="run-panel">
              <div class="run-top">
                <b>正在执行切片与大模型抽取…</b>
                <span class="mono">{{ Math.round(((extractTask?.progress || 0) / 70) * 100) }}%（全流程 {{ extractTask?.progress || 0 }}%）</span>
              </div>
              <div class="thin-bar"><i :style="{ width: (extractTask?.progress || 0) + '%' }"></i></div>
              <p class="run-hint">完成后自动停在 70%「待确认」阶段，可在此直接进入候选复核与拓扑入库。</p>
            </div>
            <template v-else>
              <p class="dc-note">抽取阶段已完成（100% → 全流程总进度 70%），共产出 <b>{{ dsCandidates.length }}</b> 项待确认候选，可直接核对并批量入库。</p>
              <div v-for="c in dsCandidates.slice(0, 6)" :key="c.id" class="mini-cand">
                <span class="kind-pill" :class="c.kind === 'relation' ? 'is-rel' : 'is-ent'">{{ c.kind === 'relation' ? '关系' : '实体' }}</span>
                <b class="mini-cand-name">{{ c.kind === 'relation' ? `${c.subject} —[${c.predicate}]→ ${c.object}` : c.name }}</b>
                <span class="mono">{{ c.confidence.toFixed(2) }}</span>
              </div>
            </template>
          </template>
        </div>

        <footer class="dc-foot">
          <span class="foot-meta">{{ step < 3 ? extractEstimate : extracting ? '可关闭抽屉在任务流水中查看实时进度' : `待复核 ${dsCandidates.length} 项` }}</span>
          <button v-if="step === 2" type="button" class="btn-ghost" @click="step = 1">上一步</button>
          <button v-if="step === 1" type="button" class="btn-primary" @click="step = 2">下一步：核对映射</button>
          <button v-else-if="step === 2" type="button" class="btn-primary" @click="handleStartExtract">
            <IconGlyph :path="mdiSync" :size="14" />启动智能抽取
          </button>
          <button v-else-if="extracting" type="button" class="btn-ghost" @click="emit('close')">后台运行</button>
          <button v-else type="button" class="btn-primary" :disabled="!dsCandidates.length" @click="emit('commit-batch', dataset.id)">
            <IconGlyph :path="mdiCheckAll" :size="14" />确认批量入库 ({{ dsCandidates.length }})
          </button>
        </footer>
      </template>

      <!-- ===================== 3. 待确认候选 / 候选复核与对应核对 ===================== -->
      <template v-else-if="drawer.mode === 'candidates'">
        <header class="dc-head">
          <div>
            <strong>{{ dataset?.name }} · 候选复核与对应核对</strong>
            <span class="dc-sub">核验实体属性对齐度、原文证据溯源与关系三元组，确认后按拓扑顺序入库</span>
          </div>
          <button type="button" class="dc-close" title="关闭" @click="emit('close')"><IconGlyph :path="mdiClose" :size="16" /></button>
        </header>

        <div class="cand-toolbar">
          <div class="seg-tabs">
            <button type="button" :class="{ 'is-active': candKind === 'all' }" @click="candKind = 'all'">全部 {{ dsCandidates.length }}</button>
            <button type="button" :class="{ 'is-active': candKind === 'entity' }" @click="candKind = 'entity'">实体对象 {{ entityCount }}</button>
            <button type="button" :class="{ 'is-active': candKind === 'relation' }" @click="candKind = 'relation'">关系三元组 {{ relCount }}</button>
          </div>
          <div class="cand-search">
            <IconGlyph :path="mdiMagnify" :size="14" />
            <input v-model="candKeyword" type="search" placeholder="筛选名称、档案号或属性…" />
          </div>
          <button type="button" class="toggle-chip" :class="{ 'is-on': candAttentionOnly }" @click="candAttentionOnly = !candAttentionOnly">
            需关注 {{ attentionCount }}
          </button>
          <button type="button" class="btn-ghost mini" :disabled="!dsCandidates.length" @click="emit('mark-all-reviewed', dataset.id)">
            全部标已核
          </button>
        </div>

        <div class="dc-body">
          <article v-for="item in filteredCandidates" :key="item.id" class="cand-card" :class="{ 'is-reviewed': item.reviewed }">
            <!-- 实体候选 -->
            <template v-if="item.kind === 'entity'">
              <div class="cc-head" @click="toggleExpandCand(item.id)">
                <div class="cc-main-line">
                  <IconGlyph :path="expandedCands[item.id] ? mdiChevronDown : mdiChevronRight" :size="16" class="cc-caret" />
                  <span class="kind-pill is-ent">实体</span>
                  <b class="cc-name" :title="item.name">{{ item.name }}</b>
                  <span class="cc-cls">{{ item.ontologyLabel }} <code class="mono">{{ item.ontologyClass }}</code></span>
                  <button
                    type="button"
                    class="src-link"
                    @click.stop="emit('jump-source', { tab: item.sourceTab, id: item.sourceId })"
                  >源档案</button>
                </div>
                <div class="cc-right" @click.stop>
                  <div class="conf-box" :class="{ 'is-low': item.confidence < 0.82 }">
                    <b class="mono">{{ item.confidence.toFixed(2) }}</b>
                    <div class="thin-bar"><i :style="{ width: (item.confidence * 100) + '%' }"></i></div>
                  </div>
                  <button
                    type="button"
                    class="mini-op"
                    :class="{ 'is-ok': item.reviewed }"
                    @click="emit('toggle-reviewed', item.id)"
                  >{{ item.reviewed ? '已核' : '标记已核' }}</button>
                  <button type="button" class="mini-op" @click="emit('ignore-candidate', item.id)">忽略</button>
                </div>
              </div>
              <div v-if="item.conflict && item.conflict !== '无'" class="cc-conflict-bar" @click="toggleExpandCand(item.id)">
                <IconGlyph :path="mdiAlertCircleOutline" :size="12" />
                <span>{{ item.conflict }}</span>
              </div>

              <div v-if="expandedCands[item.id]" class="cc-expand">
                <div class="evidence-box">
                  <span class="ev-label">原文证据溯源</span>
                  <p>{{ item.evidence }}</p>
                </div>
                <div class="dedup-bar">
                  <span class="dedup-tag">查重推荐</span>
                  <em>{{ item.dedupSuggestion }}</em>
                  <button type="button" class="btn-ghost mini push-right" @click="emit('adopt-all-source', item.id)">采纳本地源值</button>
                </div>
                <table class="comp-table">
                  <thead>
                    <tr>
                      <th style="width: 18%">远端本体属性</th>
                      <th style="width: 28%">本地源表值</th>
                      <th style="width: 28%">实际抽取值</th>
                      <th style="width: 26%">对齐状态 / 操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="comp in item.comparisons" :key="comp.attr">
                      <td>
                        <b>{{ comp.attrLabel }}</b>
                        <div class="mono muted-xs">{{ comp.attr }}</div>
                      </td>
                      <td>{{ comp.localValue || '—' }}</td>
                      <td>
                        <div v-if="editingCell && editingCell.candId === item.id && editingCell.attr === comp.attr" class="inline-edit">
                          <input v-model="editingCell.value" type="text" @keydown.enter="saveCellEditor" />
                          <button type="button" class="mini-op is-ok" @click="saveCellEditor">保存</button>
                        </div>
                        <span v-else :class="{ 'is-missing-txt': !comp.extractedValue }">{{ comp.extractedValue || '未抽取命中' }}</span>
                      </td>
                      <td>
                        <div class="align-ops">
                          <span
                            class="align-pill"
                            :class="comp.status === 'MATCH' ? 'is-match' : comp.status === 'MISSING' ? 'is-miss' : 'is-diff'"
                          >{{ comp.status === 'MATCH' ? '一致 MATCH' : comp.status === 'MISSING' ? '缺失 MISSING' : '差异 DIFF' }}</span>
                          <button
                            v-if="comp.status !== 'MATCH' && comp.localValue"
                            type="button"
                            class="link-op"
                            @click="emit('adopt-source-attr', { candId: item.id, attr: comp.attr })"
                          >用源值</button>
                          <button type="button" class="link-op" @click="openCellEditor(item.id, comp)">
                            <IconGlyph :path="mdiPencilOutline" :size="11" />编辑
                          </button>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </template>

            <!-- 关系三元组候选 -->
            <template v-else>
              <div class="cc-head is-rel-head">
                <span class="kind-pill is-rel">关系</span>
                <div class="triple-expr">
                  <b>{{ item.subject }}</b>
                  <span class="triple-pred">—[ {{ item.predicate }} ]→</span>
                  <b>{{ item.object }}</b>
                </div>
                <div class="cc-right">
                  <div class="conf-box">
                    <b class="mono">{{ item.confidence.toFixed(2) }}</b>
                    <div class="thin-bar"><i :style="{ width: (item.confidence * 100) + '%' }"></i></div>
                  </div>
                  <button
                    type="button"
                    class="mini-op"
                    :class="{ 'is-ok': item.reviewed }"
                    @click="emit('toggle-reviewed', item.id)"
                  >{{ item.reviewed ? '已核' : '标记已核' }}</button>
                  <button type="button" class="mini-op" @click="emit('ignore-candidate', item.id)">忽略</button>
                </div>
              </div>
              <p class="rel-ev">{{ item.evidence }}</p>
            </template>
          </article>
          <p v-if="!filteredCandidates.length" class="dc-empty">当前筛选条件下无待确认候选。</p>
        </div>

        <footer class="dc-foot is-stack">
          <div class="foot-left-col">
            <span class="foot-meta">
              待入库 <b>{{ dsCandidates.length }}</b> 项（实体 {{ entityCount }} · 关系 {{ relCount }}）· 已复核 <b>{{ reviewedCount }}/{{ dsCandidates.length }}</b>
            </span>
            <em class="topo-note">按“先实体拿 VID、再关系连边”拓扑顺序统一入库</em>
          </div>
          <button type="button" class="btn-primary" :disabled="!dsCandidates.length" @click="emit('commit-batch', dataset.id)">
            <IconGlyph :path="mdiCheckAll" :size="14" />确认批量入库 ({{ dsCandidates.length }})
          </button>
        </footer>
      </template>

      <!-- ===================== 4. 新建导入 ===================== -->
      <template v-else-if="drawer.mode === 'import'">
        <header class="dc-head">
          <div>
            <strong>新建导入 · 零解压目录挂载与数据包入库</strong>
            <span class="dc-sub">支持宿主机目录热加载与离线便携包（.zip）手工上传导入</span>
          </div>
          <button type="button" class="dc-close" title="关闭" @click="emit('close')"><IconGlyph :path="mdiClose" :size="16" /></button>
        </header>

        <div class="dc-body">
          <section class="io-card">
            <div class="io-head">
              <b>宿主机热加载挂载目录</b>
              <span class="conn-pill"><i></i>目录监听就绪</span>
            </div>
            <div class="path-row">
              <code class="mono">{{ HOT_LOAD_PATH }}</code>
              <button type="button" class="btn-ghost mini" @click="copyHotLoadPath">
                <IconGlyph :path="mdiContentCopy" :size="12" />复制路径
              </button>
            </div>
            <p class="io-desc">将便携数据包放入该目录后，后台按水位顺序零解压挂载媒体文件并自动增量合并。</p>
          </section>

          <p v-if="importNotice" class="dc-toast">{{ importNotice }}</p>

          <section class="io-card">
            <div class="io-head">
              <b>手动上传便携数据包 (.zip)</b>
              <span class="mono muted-xs">当前水位 #5</span>
            </div>
            <div class="radio-stack">
              <label class="radio-card compact" :class="{ 'is-picked': importScope === 'all' }">
                <input v-model="importScope" type="radio" value="all" />
                <div>
                  <b>导入包内全部业务表（推荐 · 最高 18 张表）</b>
                  <span>同步全部装备、基地、兵力主表及关联附件元数据</span>
                </div>
              </label>
              <label class="radio-card compact" :class="{ 'is-picked': importScope === 'selected' }">
                <input v-model="importScope" type="radio" value="selected" />
                <div>
                  <b>仅导入勾选分类</b>
                  <div v-if="importScope === 'selected'" class="chk-row" @click.stop>
                    <label><input v-model="importSelectedTabs" type="checkbox" value="equipment" />装备图鉴</label>
                    <label><input v-model="importSelectedTabs" type="checkbox" value="airbase" />空军基地</label>
                    <label><input v-model="importSelectedTabs" type="checkbox" value="forces" />兵力编制</label>
                  </div>
                </div>
              </label>
            </div>

            <label class="drop-zone">
              <input type="file" accept=".zip" @change="onPickImportFile" />
              <IconGlyph :path="mdiFileUploadOutline" :size="26" />
              <b>{{ importFileName || '拖拽 .zip 便携数据包到此处，或点击选择文件' }}</b>
              <span>支持 STORED 免解压媒体包与全量/增量快照包</span>
            </label>

            <label class="force-chk">
              <input v-model="forceOverwriteEdited" type="checkbox" />
              <span>强制覆盖本机已人工修订记录（<code>forceOverwriteEdited</code>）</span>
            </label>
          </section>

          <section class="io-card">
            <div class="io-head">
              <b>最近导入与目录热加载流水</b>
              <span class="muted-xs">共 {{ importHistory.length }} 条</span>
            </div>
            <div class="imp-list">
              <div v-for="row in importHistory" :key="row.id" class="imp-row">
                <div class="imp-top">
                  <span class="mono">{{ row.watermark }}</span>
                  <b>{{ row.file }}</b>
                  <span class="imp-mode">{{ row.mode }}</span>
                  <span class="imp-ok">{{ row.status }}</span>
                </div>
                <div class="imp-sub">
                  <span>{{ row.tables }} · {{ row.rows }}</span>
                  <time class="mono">{{ row.time }}</time>
                </div>
              </div>
            </div>
          </section>
        </div>

        <footer class="dc-foot">
          <span class="foot-meta">当前水位 #5 · {{ forceOverwriteEdited ? '覆盖人工修订' : '保护人工修订' }}</span>
          <button type="button" class="btn-ghost" @click="emit('close')">取消</button>
          <button type="button" class="btn-primary" @click="triggerImport">
            <IconGlyph :path="mdiFileUploadOutline" :size="14" />上传并导入
          </button>
        </footer>
      </template>

      <!-- ===================== 5. 新建导出 ===================== -->
      <template v-else-if="drawer.mode === 'export'">
        <header class="dc-head">
          <div>
            <strong>新建导出 · 便携数据包（全量收敛快照 / 增量变更包）</strong>
            <span class="dc-sub">打包结构化成果与媒体资源，支持跨网异地导入或离线阅览</span>
          </div>
          <button type="button" class="dc-close" title="关闭" @click="emit('close')"><IconGlyph :path="mdiClose" :size="16" /></button>
        </header>

        <div class="dc-body">
          <section class="io-card">
            <div class="io-head"><b>1. 选择导出模式</b></div>
            <div class="mode-grid">
              <label class="radio-card compact" :class="{ 'is-picked': exportMode === 'FULL' }">
                <input v-model="exportMode" type="radio" value="FULL" />
                <div>
                  <b>全量收敛快照 <code class="mono">FULL</code></b>
                  <span>导出当前全库收敛态基线与完整附件索引</span>
                </div>
              </label>
              <label class="radio-card compact" :class="{ 'is-picked': exportMode === 'INCREMENTAL' }">
                <input v-model="exportMode" type="radio" value="INCREMENTAL" />
                <div>
                  <b>增量变更包 <code class="mono">INCREMENTAL</code></b>
                  <span>仅导出自上次导出水位以来的新增与修订条目</span>
                </div>
              </label>
            </div>
          </section>

          <section class="io-card">
            <div class="io-head"><b>2. 数据表覆盖范围</b></div>
            <div class="radio-stack">
              <label class="radio-card compact" :class="{ 'is-picked': exportScopeMode === 'all' }">
                <input v-model="exportScopeMode" type="radio" value="all" />
                <div>
                  <b>全库</b>
                  <span>包含装备图鉴、空军基地、兵力编制全部业务表及本体映射配置</span>
                </div>
              </label>
              <label class="radio-card compact" :class="{ 'is-picked': exportScopeMode === 'custom' }">
                <input v-model="exportScopeMode" type="radio" value="custom" />
                <div>
                  <b>按工作台分类勾选</b>
                  <div v-if="exportScopeMode === 'custom'" class="chk-row" @click.stop>
                    <label><input v-model="exportSelectedTabs" type="checkbox" value="equipment" />装备图鉴</label>
                    <label><input v-model="exportSelectedTabs" type="checkbox" value="airbase" />空军基地</label>
                    <label><input v-model="exportSelectedTabs" type="checkbox" value="forces" />兵力编制</label>
                  </div>
                </div>
              </label>
            </div>
          </section>

          <section class="io-card">
            <div class="io-head"><b>3. 目标包形态</b></div>
            <div class="radio-stack">
              <label class="radio-card compact" :class="{ 'is-picked': exportFormat === 'portable' }">
                <input v-model="exportFormat" type="radio" value="portable" />
                <div>
                  <b>便携数据包（.zip · STORED 免解压媒体 · 可异地导入）</b>
                  <span>内置清单水印与校验摘要，适用于离线环境零解压挂载导入</span>
                </div>
              </label>
              <label class="radio-card compact" :class="{ 'is-picked': exportFormat === 'markdown' }">
                <input v-model="exportFormat" type="radio" value="markdown" />
                <div>
                  <b>离线阅读包（.zip · Markdown 档案）</b>
                  <span>按国家与装备/基地/编制目录生成图文可读文档</span>
                </div>
              </label>
            </div>
          </section>

          <section class="est-card">
            <div class="est-head">
              <b>导出前体量实时预估</b>
              <span class="mono">{{ exportMode }} · {{ exportFormat === 'portable' ? 'STORED ZIP' : 'MARKDOWN ZIP' }}</span>
            </div>
            <div class="est-metrics">
              <div><span>覆盖范围</span><b>{{ exportStats.scopeText }}</b></div>
              <div><span>预计导出成果</span><b class="mono">{{ exportStats.count }} 条</b></div>
              <div><span>预估包体积</span><b class="mono">~ {{ exportStats.sizeMb }} MB</b></div>
            </div>
          </section>
        </div>

        <footer class="dc-foot">
          <span class="foot-meta">已选 {{ exportStats.scopeText }} · 约 <b>{{ exportStats.count }}</b> 条成果</span>
          <button type="button" class="btn-ghost" @click="emit('close')">取消</button>
          <button type="button" class="btn-primary" :disabled="!exportStats.tabs.length" @click="triggerExport">
            <IconGlyph :path="mdiDownloadOutline" :size="14" />导出数据包
          </button>
        </footer>
      </template>
    </aside>
  </div>
</template>

<style scoped>
.dc-mask {
  position: fixed;
  inset: 0;
  z-index: 55;
  display: flex;
  justify-content: flex-end;
  background: rgba(3, 9, 18, 0.7);
}
.dc-drawer {
  display: flex;
  width: 560px;
  max-width: 96vw;
  height: 100%;
  flex-direction: column;
  border-left: 1px solid #243b57;
  background: #0b1627;
  box-shadow: -20px 0 46px rgba(0, 0, 0, 0.5);
  color: #e2ecf5;
}
.dc-drawer.is-wide { width: 820px; }
.dc-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 18px 13px;
  border-bottom: 1px solid #1a2c44;
  background: #0d1a2d;
}
.dc-head strong { display: block; font-size: 14.5px; font-weight: 600; color: #eaf4ff; }
.dc-sub { display: block; margin-top: 4px; font-size: 12px; color: #8b9cb0; }
.dc-close {
  display: grid;
  width: 28px;
  height: 28px;
  margin-left: auto;
  flex-shrink: 0;
  place-items: center;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: transparent;
  color: #8b9cb0;
  cursor: pointer;
}
.dc-close:hover { border-color: #64b8ff; color: #64b8ff; }

.dc-body { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 12px; overflow-y: auto; padding: 14px 18px; }
.dc-body > * { flex-shrink: 0; }
.dc-note { margin: 0; font-size: 12px; line-height: 1.65; color: #8b9cb0; }
.dc-toast {
  margin: 0;
  padding: 7px 10px;
  border: 1px solid rgba(23, 199, 187, 0.4);
  border-radius: 4px;
  background: rgba(23, 199, 187, 0.1);
  color: #6be7dd;
  font-size: 12px;
}
.dc-alert {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  padding: 8px 10px;
  border: 1px solid rgba(240, 161, 58, 0.35);
  border-radius: 4px;
  background: rgba(240, 161, 58, 0.08);
  color: #f4b65e;
  font-size: 12px;
}
.dc-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  border-top: 1px solid #1a2c44;
  background: #0d1a2d;
}
.dc-foot.is-stack { justify-content: space-between; }
.foot-left-col { display: flex; flex-direction: column; gap: 3px; }
.foot-meta { margin-right: auto; font-size: 12px; color: #8b9cb0; }
.foot-meta b { font-family: Consolas, monospace; color: #dcecff; }
.topo-note { font-style: normal; font-size: 12px; color: #5a6b80; }
.mono { font-family: Consolas, monospace; }
.muted-xs { font-size: 12px; color: #5a6b80; }
.push-right { margin-left: auto; }

.btn-ghost, .btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
}
.btn-ghost { border: 1px solid #243b57; background: transparent; color: #c5d4e4; }
.btn-ghost:hover:not(:disabled) { border-color: #64b8ff; color: #64b8ff; }
.btn-ghost.mini { height: 26px; padding: 0 9px; font-size: 12px; }
.btn-primary { border: 1px solid #64b8ff; background: #64b8ff; color: #081525; font-weight: 600; }
.btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
.btn-ghost:disabled, .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

/* 本体映射 */
.ont-conn-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: #101e31;
}
.conn-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 2px;
  background: rgba(46, 204, 113, 0.14);
  color: #4cd987;
  font-size: 12px;
}
.conn-pill i { width: 6px; height: 6px; border-radius: 50%; background: #4cd987; }
.conn-meta { font-size: 12px; color: #8b9cb0; }

.subtype-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.subtype-tabs button {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 6px 11px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #101e31;
  color: #8b9cb0;
  font-size: 12px;
  cursor: pointer;
}
.subtype-tabs button.is-active { border-color: #64b8ff; background: rgba(100, 184, 255, 0.14); color: #eaf4ff; }
.subtype-tabs button span { font-size: 12px; color: #64b8ff; }

.ont-target-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.target-select { display: inline-flex; align-items: center; gap: 8px; font-size: 12px; color: #8b9cb0; }
.target-select select {
  height: 30px;
  min-width: 220px;
  padding: 0 10px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #0d1a2c;
  color: #e2ecf5;
  font-size: 12px;
}
.ont-counters { display: flex; gap: 10px; font-size: 12px; }
.ont-counters span { padding: 2px 8px; border-radius: 3px; background: #101e31; border: 1px solid #1a2c44; }
.ont-counters .c-teal b { color: #17c7bb; }
.ont-counters .c-blue b { color: #64b8ff; }
.ont-counters .c-muted b { color: #8b9cb0; }

.map-table-wrap { border: 1px solid #1a2c44; border-radius: 4px; overflow: hidden; background: #101e31; }
.ont-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ont-table th {
  padding: 8px 10px;
  border-bottom: 1px solid #243b57;
  background: #0d1b2e;
  color: #8b9cb0;
  font-weight: 400;
  text-align: left;
}
.ont-table td { padding: 8px 10px; border-bottom: 1px solid rgba(26, 44, 68, 0.8); vertical-align: middle; }
.ont-table tr:last-child td { border-bottom: 0; }
.attr-top { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
.attr-top b { color: #e2ecf5; font-weight: 500; }
.attr-top code { font-size: 12px; color: #64b8ff; }
.badge-pk { padding: 0 5px; border-radius: 2px; background: rgba(240, 161, 58, 0.16); color: #f4b65e; font-size: 12px; }
.badge-disp { padding: 0 5px; border-radius: 2px; background: rgba(23, 199, 187, 0.16); color: #17c7bb; font-size: 12px; }
.badge-type { padding: 0 5px; border-radius: 2px; background: rgba(139, 156, 176, 0.16); color: #9fb0c4; font-family: Consolas, monospace; font-size: 12px; }
.attr-sample { display: block; margin-top: 3px; font-size: 12px; color: #5a6b80; }
.bind-cell { display: flex; align-items: center; gap: 7px; }
.bind-cell select {
  flex: 1;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: #0a1525;
  color: #dcecff;
  font-size: 12px;
}
.strat-pill { flex-shrink: 0; padding: 2px 6px; border-radius: 2px; font-size: 12px; }
.strat-pill.is-direct { background: rgba(23, 199, 187, 0.15); color: #17c7bb; }
.strat-pill.is-llm { background: rgba(100, 184, 255, 0.16); color: #64b8ff; }
.strat-pill.is-ign { background: rgba(139, 156, 176, 0.14); color: #8b9cb0; }

.rel-box { display: flex; flex-direction: column; gap: 7px; padding: 10px 12px; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; }
.rel-label { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: #8b9cb0; }
.rel-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.rel-chips em { padding: 3px 8px; border: 1px solid #243b57; border-radius: 3px; background: #0a1525; font-style: normal; font-size: 12px; color: #c5d4e4; }

/* 抽取向导 */
.wizard-steps { display: flex; gap: 8px; margin: 0; padding: 11px 18px; list-style: none; border-bottom: 1px solid #1a2c44; background: #0c182a; }
.wizard-steps li { display: flex; flex: 1; align-items: center; gap: 7px; font-size: 12px; color: #5a6b80; }
.wizard-steps li i { display: grid; width: 20px; height: 20px; place-items: center; border: 1px solid #243b57; border-radius: 50%; font-style: normal; font-family: Consolas, monospace; font-size: 12px; }
.wizard-steps li.is-on { color: #64b8ff; }
.wizard-steps li.is-on i { border-color: #64b8ff; background: rgba(100, 184, 255, 0.18); color: #eaf4ff; }
.wizard-steps li.is-done { color: #17c7bb; }
.wizard-steps li.is-done i { border-color: #17c7bb; color: #17c7bb; }

.radio-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: #101e31;
  cursor: pointer;
}
.radio-card.compact { padding: 9px 11px; }
.radio-card.is-picked { border-color: rgba(100, 184, 255, 0.58); background: rgba(100, 184, 255, 0.08); }
.radio-card input[type='radio'] { margin-top: 3px; accent-color: #64b8ff; }
.radio-card b { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 500; color: #eaf4ff; }
.radio-card span { display: block; margin-top: 3px; font-size: 12px; line-height: 1.55; color: #8b9cb0; }
.rec-tag { padding: 0 5px; border-radius: 2px; background: rgba(23, 199, 187, 0.16); color: #17c7bb; font-style: normal; font-size: 12px; }

.run-panel { padding: 14px; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; }
.run-top { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 12px; }
.run-hint { margin: 8px 0 0; font-size: 12px; color: #8b9cb0; }
.thin-bar { height: 4px; border-radius: 2px; overflow: hidden; background: rgba(139, 156, 176, 0.22); }
.thin-bar i { display: block; height: 100%; background: #64b8ff; transition: width 0.25s ease; }

.mini-cand { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; font-size: 12px; }
.mini-cand-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; color: #dcecff; }

/* 候选复核 */
.cand-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-bottom: 1px solid #1a2c44;
  background: #0d1c30;
}
.seg-tabs { display: flex; gap: 2px; padding: 2px; border: 1px solid #243b57; border-radius: 4px; background: #081322; }
.seg-tabs button {
  height: 24px;
  padding: 0 9px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 12px;
  cursor: pointer;
}
.seg-tabs button.is-active { background: rgba(100, 184, 255, 0.18); color: #eaf4ff; }
.cand-search {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 180px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  color: #5a6b80;
}
.cand-search input { width: 100%; border: 0; background: transparent; color: #e2ecf5; font-size: 12px; outline: none; }
.toggle-chip {
  height: 28px;
  padding: 0 9px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: transparent;
  color: #f4b65e;
  font-size: 12px;
  cursor: pointer;
}
.toggle-chip.is-on { border-color: #f0a13a; background: rgba(240, 161, 58, 0.16); }

.cand-card { flex-shrink: 0; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; overflow: hidden; }
.cand-card.is-reviewed { border-color: rgba(23, 199, 187, 0.45); }
.cc-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; cursor: pointer; }
.cc-head.is-rel-head { cursor: default; }
.cc-main-line { display: flex; min-width: 0; flex: 1; align-items: center; gap: 7px; flex-wrap: wrap; }
.cc-caret { flex-shrink: 0; color: #5a6b80; }
.kind-pill { flex-shrink: 0; padding: 1px 6px; border-radius: 2px; font-size: 12px; font-weight: 500; white-space: nowrap; }
.kind-pill.is-ent { background: rgba(100, 184, 255, 0.16); color: #7fc4ff; }
.kind-pill.is-rel { background: rgba(23, 199, 187, 0.16); color: #17c7bb; }
.cc-name { font-size: 12.5px; font-weight: 500; color: #eaf4ff; }
.cc-cls { font-size: 12px; color: #8b9cb0; white-space: nowrap; }
.cc-cls code { color: #5a6b80; }
.src-link { flex-shrink: 0; padding: 0; border: 0; background: none; color: #64b8ff; font-size: 12px; text-decoration: underline; cursor: pointer; white-space: nowrap; }
.cc-conflict-bar {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0 12px 9px 35px;
  padding: 4px 8px;
  border-radius: 3px;
  background: rgba(240, 161, 58, 0.12);
  border: 1px solid rgba(240, 161, 58, 0.25);
  color: #f4b65e;
  font-size: 12px;
  line-height: 1.45;
  cursor: pointer;
}
.cc-conflict-bar svg { flex-shrink: 0; }
.cc-right { display: flex; flex-shrink: 0; align-items: center; gap: 7px; }
.conf-box { width: 52px; display: flex; flex-direction: column; gap: 3px; }
.conf-box b { font-size: 12px; color: #dcecff; }
.conf-box.is-low b { color: #f4b65e; }
.mini-op {
  height: 24px;
  padding: 0 8px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: transparent;
  color: #c5d4e4;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.mini-op:hover { border-color: #64b8ff; color: #64b8ff; }
.mini-op.is-ok { border-color: rgba(23, 199, 187, 0.55); background: rgba(23, 199, 187, 0.14); color: #17c7bb; }

.cc-expand { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 9px; border-top: 1px dashed #1a2c44; padding-top: 10px; }
.evidence-box { padding: 8px 10px; border-left: 2px solid #64b8ff; background: #0a1525; border-radius: 3px; }
.ev-label { display: block; margin-bottom: 4px; font-size: 12px; color: #64b8ff; }
.evidence-box p { margin: 0; font-size: 12px; line-height: 1.65; color: #c5d4e4; }
.dedup-bar { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #9fc9ee; }
.dedup-tag { padding: 1px 6px; border-radius: 2px; background: rgba(100, 184, 255, 0.16); color: #64b8ff; font-size: 12px; }
.dedup-bar em { font-style: normal; color: #c5d4e4; }

.comp-table { width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #1a2c44; }
.comp-table th { padding: 6px 8px; border-bottom: 1px solid #243b57; background: #0c192b; color: #8b9cb0; font-weight: 400; text-align: left; }
.comp-table td { padding: 7px 8px; border-bottom: 1px solid rgba(26, 44, 68, 0.7); color: #dcecff; }
.is-missing-txt { color: #ff7a9a; font-style: italic; }
.align-ops { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.align-pill { padding: 1px 6px; border-radius: 2px; font-size: 12px; font-family: Consolas, monospace; }
.align-pill.is-match { background: rgba(30, 187, 108, 0.16); color: #5fe3a1; }
.align-pill.is-miss { background: rgba(243, 47, 96, 0.16); color: #ff7a9a; }
.align-pill.is-diff { background: rgba(240, 161, 58, 0.16); color: #ffd089; }
.link-op { display: inline-flex; align-items: center; gap: 2px; padding: 0; border: 0; background: none; color: #64b8ff; font-size: 12px; cursor: pointer; }
.inline-edit { display: flex; gap: 4px; }
.inline-edit input { flex: 1; min-width: 0; height: 24px; padding: 0 6px; border: 1px solid #64b8ff; border-radius: 3px; background: #071220; color: #eaf4ff; font-size: 12px; }

.triple-expr { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: #eaf4ff; }
.triple-pred { padding: 1px 7px; border-radius: 2px; background: rgba(23, 199, 187, 0.14); color: #17c7bb; font-size: 12px; }
.rel-ev { margin: 0; padding: 0 12px 10px; font-size: 12px; color: #7c90a6; }
.dc-empty { margin: 0; padding: 34px 0; text-align: center; font-size: 12px; color: #5a6b80; }

/* 导入 / 导出卡片 */
.io-card { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; }
.io-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.io-head b { font-size: 12.5px; font-weight: 500; color: #eaf4ff; }
.io-desc { margin: 0; font-size: 12px; color: #8b9cb0; }
.path-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 10px; border: 1px solid #243b57; border-radius: 4px; background: #081322; }
.path-row code { font-size: 12px; color: #7fc4ff; overflow: hidden; text-overflow: ellipsis; }
.radio-stack { display: flex; flex-direction: column; gap: 8px; }
.mode-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.chk-row { display: flex; gap: 14px; margin-top: 7px; font-size: 12px; color: #dcecff; }
.chk-row label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.drop-zone {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 20px 14px;
  border: 1px dashed #2e4b6e;
  border-radius: 4px;
  background: rgba(8, 19, 34, 0.72);
  color: #8b9cb0;
  text-align: center;
  cursor: pointer;
}
.drop-zone:hover { border-color: #64b8ff; color: #dcecff; }
.drop-zone input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.drop-zone b { font-size: 12px; font-weight: 500; color: #dcecff; }
.drop-zone span { font-size: 12px; color: #5a6b80; }
.force-chk { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #f4b65e; cursor: pointer; }
.force-chk code { font-family: Consolas, monospace; color: #ffd089; }

.imp-list { display: flex; flex-direction: column; gap: 7px; }
.imp-row { padding: 8px 10px; border: 1px solid #1a2c44; border-radius: 3px; background: #0a1525; }
.imp-top { display: flex; align-items: center; gap: 7px; font-size: 12px; }
.imp-top b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; color: #dcecff; }
.imp-mode { padding: 1px 5px; border-radius: 2px; background: rgba(100, 184, 255, 0.14); color: #8cc6f7; font-size: 12px; }
.imp-ok { padding: 1px 5px; border-radius: 2px; background: rgba(30, 187, 108, 0.14); color: #5fe3a1; font-size: 12px; }
.imp-sub { display: flex; justify-content: space-between; margin-top: 4px; font-size: 12px; color: #5a6b80; }

.est-card {
  padding: 12px;
  border: 1px solid rgba(100, 184, 255, 0.35);
  border-radius: 4px;
  background: linear-gradient(120deg, rgba(36, 124, 255, 0.12), rgba(16, 30, 49, 0.9));
}
.est-head { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 12px; color: #eaf4ff; }
.est-head span { font-size: 12px; color: #7fc4ff; }
.est-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.est-metrics div { display: flex; flex-direction: column; gap: 3px; }
.est-metrics span { font-size: 12px; color: #8b9cb0; }
.est-metrics b { font-size: 13px; font-weight: 500; color: #eaf4ff; }
</style>
