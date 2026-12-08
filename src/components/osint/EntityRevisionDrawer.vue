<script setup>
// 实体档案「在线编辑 / 修订历史」双页签大抽屉（宽度 840px，完全对齐参考系统 .rev-drawer）
import { computed, reactive, ref, watch } from 'vue'
import {
  mdiCheck, mdiClose, mdiCodeJson, mdiEyeOutline, mdiHistory, mdiMagnify, mdiPencilOutline, mdiRefresh, mdiRestore,
} from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  initialTab: { type: String, default: 'edit' }, // 'edit' | 'history'
  sectionKey: { type: String, default: 'equipment' },
  item: { type: Object, default: null },
  revisions: { type: Array, default: () => [] },
  isEdited: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'save', 'restore'])

const activeTab = ref('edit')
const fieldFilter = ref('')
const onlyDirty = ref(false)
const remark = ref('')
const previewKeys = reactive({})
const selectedRevId = ref('')
const diffOnlyChanged = ref(true)
const refreshTick = ref(0)

// 构建分组字段表单定义
function buildSchemaGroups(item, sectionKey) {
  if (!item) return []
  const core = [
    { key: 'name', label: '中文名称', type: 'TEXT', value: item.name || '' },
    { key: 'nameEn', label: '外文名称 / 别称', type: 'TEXT', value: item.nameEn || '' },
    { key: 'status', label: '服役/运行状态', type: 'TEXT', value: item.status || '现役' },
    { key: 'updated', label: '档案更新日期', type: 'TEXT', value: item.updated || '' },
  ]
  const belong = sectionKey === 'equipment'
    ? [
        { key: 'category', label: '成果类型', type: 'TEXT', value: item.category || '' },
        { key: 'country', label: '服役国家', type: 'TEXT', value: item.country || '' },
        { key: 'origin', label: '原产国', type: 'TEXT', value: item.origin || '' },
        { key: 'techFamily', label: '技术体系', type: 'TEXT', value: item.techFamily || '' },
        { key: 'manufacturer', label: '研制生产单位', type: 'TEXT', value: item.manufacturer || '' },
        { key: 'sub', label: '细分型号/类别', type: 'TEXT', value: item.sub || '' },
      ]
    : sectionKey === 'airbase'
      ? [
          { key: 'country', label: '国家地区', type: 'TEXT', value: item.country || '' },
          { key: 'service', label: '所属军种', type: 'TEXT', value: item.service || '' },
          { key: 'type', label: '基地类型', type: 'TEXT', value: item.type || '' },
          { key: 'icao', label: 'ICAO 代码', type: 'TEXT', value: item.icao || '' },
          { key: 'iata', label: 'IATA 代码', type: 'TEXT', value: item.iata || '' },
        ]
      : [
          { key: 'country', label: '所属国家', type: 'TEXT', value: item.country || '' },
          { key: 'service', label: '军种', type: 'TEXT', value: item.service || '' },
          { key: 'echelon', label: '编制层级', type: 'TEXT', value: item.echelon || '' },
          { key: 'parent', label: '上级隶属单位', type: 'TEXT', value: item.parent || '' },
          { key: 'location', label: '常驻地 / 司令部', type: 'TEXT', value: item.location || '' },
        ]

  const overview = [
    { key: 'summary', label: '概述与正文说明', type: 'TEXT·MARKDOWN', wide: true, value: item.summary || '' },
  ]

  const media = [
    { key: 'source', label: '公开资料来源 URL', type: 'TEXT·MEDIA_URL', value: item.source || '' },
    {
      key: 'mediaList',
      label: '关联影像与附件清单',
      type: 'JSON·MEDIA_LIST',
      wide: true,
      value: JSON.stringify(
        item.mediaList || (item.gallery ? Array.from({ length: Math.min(item.gallery, 3) }, (_, i) => ({
          name: `${item.id}-photo-${i + 1}.webp`,
          kind: 'image',
        })) : []),
        null,
        2,
      ),
    },
  ]

  const groups = [
    { id: 'core', title: '核心标识', fields: core },
    { id: 'belong', title: '归属与分类', fields: belong },
    { id: 'overview', title: '概述与正文', fields: overview },
  ]

  if (sectionKey === 'airbase') {
    groups.push({
      id: 'geo',
      title: '地理与跑道',
      fields: [
        { key: 'lon', label: '经度 (十进制度)', type: 'DECIMAL', value: item.lon != null ? String(item.lon) : '' },
        { key: 'lat', label: '纬度 (十进制度)', type: 'DECIMAL', value: item.lat != null ? String(item.lat) : '' },
        { key: 'elevation', label: '海拔 (m)', type: 'INT', value: item.elevation != null ? String(item.elevation) : '' },
        { key: 'runway', label: '跑道参数', type: 'TEXT', value: item.runway || '' },
      ],
    })
    groups.push({
      id: 'deploy',
      title: '驻训与部署',
      fields: [
        { key: 'background', label: '军事背景', type: 'TEXT·MARKDOWN', wide: true, value: item.background || '' },
        { key: 'unitsJson', label: '驻场编队列表', type: 'JSON', value: JSON.stringify(item.units || [], null, 2) },
        { key: 'equipmentJson', label: '部署装备列表', type: 'JSON', value: JSON.stringify(item.equipment || [], null, 2) },
      ],
    })
  } else if (sectionKey === 'equipment') {
    const attrsEntries = Object.entries(item.attrs || {})
    groups.push({
      id: 'specs',
      title: '战技指标与结构化参数',
      fields: [
        ...attrsEntries.slice(0, 8).map(([k, v]) => ({
          key: `attr:${k}`,
          label: k,
          type: 'TEXT',
          value: String(v ?? ''),
        })),
        { key: 'attrsJson', label: '完整技术参数 JSON', type: 'JSON', wide: true, value: JSON.stringify(item.attrs || {}, null, 2) },
      ],
    })
  } else {
    groups.push({
      id: 'deploy',
      title: '驻训与装备编成',
      fields: [
        { key: 'baseIcao', label: '驻地机场 ICAO', type: 'TEXT', value: item.baseIcao || '' },
        { key: 'equipmentJson', label: '编制装备部署', type: 'JSON', wide: true, value: JSON.stringify(item.equipment || [], null, 2) },
      ],
    })
  }

  groups.push({ id: 'media', title: '媒体与附件', fields: media })
  return groups
}

const baselineValues = ref({})
const draftValues = reactive({})
const schemaGroups = ref([])

function initForm() {
  if (!props.item) return
  const groups = buildSchemaGroups(props.item, props.sectionKey)
  schemaGroups.value = groups
  const base = {}
  Object.keys(draftValues).forEach((k) => delete draftValues[k])
  groups.forEach((g) => {
    g.fields.forEach((f) => {
      base[f.key] = f.value
      draftValues[f.key] = f.value
    })
  })
  baselineValues.value = base
  remark.value = ''
  fieldFilter.value = ''
  onlyDirty.value = false
  activeTab.value = props.initialTab || 'edit'
  if (props.revisions.length) selectedRevId.value = props.revisions[0].id
}

watch(() => [props.open, props.item?.id, props.initialTab], ([open]) => {
  if (open) initForm()
}, { immediate: true })

watch(() => props.revisions, (list) => {
  if (list.length && !list.some((r) => r.id === selectedRevId.value)) {
    selectedRevId.value = list[0].id
  }
}, { deep: true })

const allFields = computed(() => schemaGroups.value.flatMap((g) => g.fields))
const dirtyKeys = computed(() => allFields.value.filter((f) => (draftValues[f.key] ?? '') !== (baselineValues.value[f.key] ?? '')).map((f) => f.key))
const dirtySet = computed(() => new Set(dirtyKeys.value))

const filteredGroups = computed(() => {
  const kw = fieldFilter.value.trim().toLowerCase()
  return schemaGroups.value
    .map((group) => ({
      ...group,
      fields: group.fields.filter((f) => {
        if (onlyDirty.value && !dirtySet.value.has(f.key)) return false
        if (!kw) return true
        return f.label.toLowerCase().includes(kw) || f.key.toLowerCase().includes(kw)
      }),
    }))
    .filter((g) => g.fields.length > 0)
})

function clearField(key) {
  draftValues[key] = ''
}

function formatJsonField(key) {
  try {
    const parsed = JSON.parse(draftValues[key] || '{}')
    draftValues[key] = JSON.stringify(parsed, null, 2)
  } catch {
    // 忽略非法 JSON，保留用户输入
  }
}

function submitSave() {
  if (!props.item) return
  const patch = {}
  const changedFields = []
  allFields.value.forEach((f) => {
    const before = baselineValues.value[f.key] ?? ''
    const after = draftValues[f.key] ?? ''
    if (before !== after) {
      changedFields.push({ key: f.key, label: f.label, before, after })
    }
  })

  // 把表单值还原回实体结构
  patch.name = draftValues.name ?? props.item.name
  patch.nameEn = draftValues.nameEn ?? props.item.nameEn
  patch.status = draftValues.status ?? props.item.status
  patch.updated = new Date().toISOString().slice(0, 10)
  patch.summary = draftValues.summary ?? props.item.summary
  patch.source = draftValues.source ?? props.item.source

  if (props.sectionKey === 'equipment') {
    patch.category = draftValues.category ?? props.item.category
    patch.country = draftValues.country ?? props.item.country
    patch.origin = draftValues.origin ?? props.item.origin
    patch.techFamily = draftValues.techFamily ?? props.item.techFamily
    patch.manufacturer = draftValues.manufacturer ?? props.item.manufacturer
    patch.sub = draftValues.sub ?? props.item.sub
    let nextAttrs = { ...(props.item.attrs || {}) }
    if (dirtySet.value.has('attrsJson')) {
      try { nextAttrs = JSON.parse(draftValues.attrsJson || '{}') } catch { /* keep */ }
    }
    allFields.value.forEach((f) => {
      if (f.key.startsWith('attr:') && dirtySet.value.has(f.key)) {
        nextAttrs[f.key.slice(5)] = draftValues[f.key]
      }
    })
    patch.attrs = nextAttrs
  } else if (props.sectionKey === 'airbase') {
    patch.country = draftValues.country ?? props.item.country
    patch.service = draftValues.service ?? props.item.service
    patch.type = draftValues.type ?? props.item.type
    patch.icao = draftValues.icao ?? props.item.icao
    patch.iata = draftValues.iata ?? props.item.iata
    patch.lon = draftValues.lon !== '' ? Number(draftValues.lon) : null
    patch.lat = draftValues.lat !== '' ? Number(draftValues.lat) : null
    patch.elevation = draftValues.elevation !== '' ? Number(draftValues.elevation) : ''
    patch.runway = draftValues.runway ?? props.item.runway
    patch.background = draftValues.background ?? props.item.background
    try { patch.units = JSON.parse(draftValues.unitsJson || '[]') } catch { /* keep */ }
    try { patch.equipment = JSON.parse(draftValues.equipmentJson || '[]') } catch { /* keep */ }
  } else {
    patch.country = draftValues.country ?? props.item.country
    patch.service = draftValues.service ?? props.item.service
    patch.echelon = draftValues.echelon ?? props.item.echelon
    patch.parent = draftValues.parent ?? props.item.parent
    patch.location = draftValues.location ?? props.item.location
    patch.baseIcao = draftValues.baseIcao ?? props.item.baseIcao
    try { patch.equipment = JSON.parse(draftValues.equipmentJson || '[]') } catch { /* keep */ }
  }

  emit('save', {
    id: props.item.id,
    patch,
    changedFields,
    remark: remark.value.trim() || `手动修订 ${changedFields.length} 项字段`,
    snapshot: { ...draftValues },
  })
}

const currentVersionNum = computed(() => props.revisions.length ? props.revisions[0].version : 1)
const prevRevision = computed(() => props.revisions.length > 1 ? props.revisions[1] : null)
const selectedRevision = computed(() => props.revisions.find((r) => r.id === selectedRevId.value) || props.revisions[0] || null)

const revisionDiffRows = computed(() => {
  void refreshTick.value
  const rev = selectedRevision.value
  if (!rev) return []
  const snap = rev.snapshot || {}
  const rows = allFields.value.map((f) => {
    const snapVal = snap[f.key] ?? baselineValues.value[f.key] ?? ''
    const currVal = baselineValues.value[f.key] ?? ''
    return {
      key: f.key,
      label: f.label,
      type: f.type,
      snapVal,
      currVal,
      changed: String(snapVal) !== String(currVal),
    }
  })
  if (diffOnlyChanged.value) {
    const changed = rows.filter((r) => r.changed)
    if (changed.length) return changed
    // 若选中的就是当前版本，则展示该版本的变更明细
    if (rev.changes && rev.changes.length) {
      return rev.changes.map((c) => ({
        key: c.key,
        label: c.label,
        type: 'DIFF',
        snapVal: c.before,
        currVal: c.after,
        changed: true,
        isIntraVersion: true,
      }))
    }
  }
  return rows.slice(0, 12)
})
</script>

<template>
  <div v-if="open && item" class="rev-mask" @click.self="emit('close')">
    <aside class="rev-drawer" aria-label="档案在线编辑与修订历史">
      <header class="rev-head">
        <div class="rev-head-main">
          <div class="rev-title-line">
            <strong>{{ item.name }}</strong>
            <span class="rev-id">{{ item.id }}</span>
            <span v-if="isEdited" class="rev-pill is-edited">已修订</span>
            <span class="rev-pill is-ver">版本 #{{ currentVersionNum }}</span>
          </div>
          <p class="rev-sub">
            ETag <code>W/"{{ item.id.slice(-6) }}-v{{ currentVersionNum }}"</code> · 本地人工修订已开启增量同步保护（仅强制覆盖导入可重置）
          </p>
        </div>
        <button type="button" class="rev-close" title="关闭" @click="emit('close')">
          <IconGlyph :path="mdiClose" :size="16" />
        </button>
      </header>

      <div class="rev-tabs" role="tablist">
        <button type="button" role="tab" :class="{ 'is-active': activeTab === 'edit' }" @click="activeTab = 'edit'">
          <IconGlyph :path="mdiPencilOutline" :size="14" />
          <span>在线编辑</span>
          <em v-if="dirtyKeys.length" class="tab-badge is-teal">{{ dirtyKeys.length }}</em>
        </button>
        <button type="button" role="tab" :class="{ 'is-active': activeTab === 'history' }" @click="activeTab = 'history'">
          <IconGlyph :path="mdiHistory" :size="14" />
          <span>修订历史</span>
          <em class="tab-badge">{{ revisions.length }}</em>
        </button>
      </div>

      <!-- TAB 1: 在线编辑 -->
      <template v-if="activeTab === 'edit'">
        <div class="rev-toolbar">
          <div class="rev-search">
            <IconGlyph :path="mdiMagnify" :size="14" />
            <input v-model="fieldFilter" type="search" placeholder="筛选字段中文名或键名…" />
          </div>
          <button type="button" class="rev-toggle" :class="{ 'is-on': onlyDirty }" @click="onlyDirty = !onlyDirty">
            仅看已改 ({{ dirtyKeys.length }})
          </button>
          <span class="rev-count">共 {{ allFields.length }} 项可编辑字段</span>
        </div>

        <div class="rev-body">
          <section v-for="group in filteredGroups" :key="group.id" class="field-group">
            <h4>{{ group.title }}</h4>
            <div class="field-grid">
              <div
                v-for="f in group.fields"
                :key="f.key"
                class="field-card"
                :class="{ 'is-wide': f.wide, 'is-dirty': dirtySet.has(f.key) }"
              >
                <div class="fc-head">
                  <span class="fc-label">{{ f.label }}</span>
                  <code class="fc-key">{{ f.key }}</code>
                  <span class="fc-type">{{ f.type }}</span>
                  <div class="fc-ops">
                    <button v-if="f.type.includes('JSON')" type="button" title="格式化 JSON" @click="formatJsonField(f.key)">
                      <IconGlyph :path="mdiCodeJson" :size="12" />格式化
                    </button>
                    <button v-if="f.type.includes('MARKDOWN')" type="button" @click="previewKeys[f.key] = !previewKeys[f.key]">
                      <IconGlyph :path="mdiEyeOutline" :size="12" />{{ previewKeys[f.key] ? '编辑' : '预览' }}
                    </button>
                    <button type="button" @click="clearField(f.key)">置空</button>
                  </div>
                </div>
                <div v-if="f.type.includes('MARKDOWN') && previewKeys[f.key]" class="md-preview">
                  {{ draftValues[f.key] || '（空内容）' }}
                </div>
                <textarea
                  v-else-if="f.wide || f.type.includes('JSON') || f.type.includes('MARKDOWN')"
                  v-model="draftValues[f.key]"
                  :rows="f.type.includes('JSON') ? 4 : 3"
                  :class="{ mono: f.type.includes('JSON') }"
                  :placeholder="`输入 ${f.label}…`"
                ></textarea>
                <input
                  v-else
                  v-model="draftValues[f.key]"
                  type="text"
                  :class="{ mono: f.type === 'DECIMAL' || f.type === 'INT' || f.type.includes('URL') }"
                  :placeholder="`输入 ${f.label}…`"
                />
              </div>
            </div>
          </section>
          <p v-if="!filteredGroups.length" class="rev-empty">没有匹配的字段，请清空筛选关键词或关闭“仅看已改”。</p>
        </div>

        <footer class="rev-foot">
          <input v-model="remark" class="remark-input" type="text" placeholder="修订备注（选填，例如：校对跑道长度与最新编队驻训信息）" />
          <span class="dirty-info">已修改 <b>{{ dirtyKeys.length }}</b> 项</span>
          <button type="button" class="btn-ghost" @click="emit('close')">取消</button>
          <button type="button" class="btn-primary" :disabled="!dirtyKeys.length" @click="submitSave">
            <IconGlyph :path="mdiCheck" :size="14" />保存修订
          </button>
        </footer>
      </template>

      <!-- TAB 2: 修订历史 -->
      <template v-else>
        <div class="rev-toolbar">
          <button
            type="button"
            class="btn-ghost mini"
            :disabled="!prevRevision"
            @click="prevRevision && emit('restore', { id: item.id, revision: prevRevision })"
          >
            <IconGlyph :path="mdiRestore" :size="14" />
            恢复上一版本{{ prevRevision ? ` (#${prevRevision.version})` : '' }}
          </button>
          <button type="button" class="rev-toggle" :class="{ 'is-on': diffOnlyChanged }" @click="diffOnlyChanged = !diffOnlyChanged">
            仅看与当前差异字段
          </button>
          <button type="button" class="btn-ghost mini push-right" @click="refreshTick += 1">
            <IconGlyph :path="mdiRefresh" :size="13" />刷新历史
          </button>
        </div>

        <div class="hist-split">
          <aside class="hist-list" role="listbox" aria-label="修订版本列表">
            <button
              v-for="rev in revisions"
              :key="rev.id"
              type="button"
              class="hist-item"
              :class="{ 'is-selected': selectedRevision?.id === rev.id }"
              @click="selectedRevId = rev.id"
            >
              <div class="hi-top">
                <b>版本 #{{ rev.version }}</b>
                <span v-if="rev.version === currentVersionNum" class="hi-cur">当前</span>
                <time>{{ rev.time }}</time>
              </div>
              <p class="hi-remark">{{ rev.remark }}</p>
              <div class="hi-meta">
                <span>{{ rev.operator }}</span>
                <em>{{ rev.changes?.length || 0 }} 项变更</em>
              </div>
            </button>
          </aside>

          <div class="hist-diff">
            <div v-if="selectedRevision" class="diff-head">
              <strong>版本 #{{ selectedRevision.version }} 字段对照</strong>
              <span>{{ selectedRevision.version === currentVersionNum ? '展示本版本相对上一版本的修订明细' : '对比所选历史快照与当前生效值' }}</span>
            </div>
            <div v-for="row in revisionDiffRows" :key="row.key" class="diff-card" :class="{ 'is-changed': row.changed }">
              <div class="dc-head">
                <b>{{ row.label }}</b>
                <code>{{ row.key }}</code>
                <span v-if="row.changed" class="dc-tag">有差异</span>
                <span v-else class="dc-tag is-same">一致</span>
              </div>
              <div class="dc-cols">
                <div class="dc-col is-old">
                  <label>{{ row.isIntraVersion ? '修订前' : `版本 #${selectedRevision?.version} 快照` }}</label>
                  <p>{{ row.snapVal || '（空）' }}</p>
                </div>
                <div class="dc-col is-new">
                  <label>{{ row.isIntraVersion ? '修订后' : '当前生效值' }}</label>
                  <p>{{ row.currVal || '（空）' }}</p>
                </div>
              </div>
            </div>
            <p v-if="!revisionDiffRows.length" class="rev-empty">该版本与当前档案字段完全一致，无差异项。</p>
          </div>
        </div>
      </template>
    </aside>
  </div>
</template>

<style scoped>
.rev-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: flex-end;
  background: rgba(3, 9, 18, 0.72);
}
.rev-drawer {
  display: flex;
  width: 840px;
  max-width: 96vw;
  height: 100%;
  flex-direction: column;
  border-left: 1px solid #243b57;
  background: #0a1526;
  box-shadow: -20px 0 48px rgba(0, 0, 0, 0.52);
  color: #e2ecf5;
}
.rev-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 20px 13px;
  border-bottom: 1px solid #1a2c44;
  background: #0c192c;
}
.rev-head-main { min-width: 0; flex: 1; }
.rev-title-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.rev-title-line strong { font-size: 15px; font-weight: 600; color: #eaf4ff; }
.rev-id {
  padding: 1px 6px;
  border: 1px solid #243b57;
  border-radius: 3px;
  font-family: Consolas, monospace;
  font-size: 12px;
  color: #8b9cb0;
}
.rev-pill {
  padding: 1px 7px;
  border-radius: 2px;
  font-size: 12px;
}
.rev-pill.is-edited { background: rgba(23, 199, 187, 0.16); color: #17c7bb; border: 1px solid rgba(23, 199, 187, 0.42); }
.rev-pill.is-ver { background: rgba(100, 184, 255, 0.14); color: #9fc9ee; font-family: Consolas, monospace; }
.rev-sub { margin: 5px 0 0; font-size: 12px; color: #7c90a6; }
.rev-sub code { font-family: Consolas, monospace; color: #9fc9ee; }
.rev-close {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: transparent;
  color: #8b9cb0;
  cursor: pointer;
}
.rev-close:hover { border-color: #64b8ff; color: #64b8ff; }

.rev-tabs {
  display: flex;
  gap: 4px;
  padding: 0 20px;
  border-bottom: 1px solid #1a2c44;
  background: #0c192c;
}
.rev-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #8b9cb0;
  font-size: 12.5px;
  cursor: pointer;
}
.rev-tabs button.is-active { border-bottom-color: #64b8ff; color: #eaf4ff; font-weight: 500; }
.tab-badge {
  padding: 0 6px;
  border-radius: 9px;
  background: rgba(139, 156, 176, 0.18);
  font-style: normal;
  font-family: Consolas, monospace;
  font-size: 12px;
  color: #c5d4e4;
}
.tab-badge.is-teal { background: rgba(23, 199, 187, 0.2); color: #17c7bb; }

.rev-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  border-bottom: 1px solid #1a2c44;
  background: #0d1c30;
}
.rev-search {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 260px;
  height: 29px;
  padding: 0 9px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: rgba(6, 16, 28, 0.7);
  color: #5a6b80;
}
.rev-search input { width: 100%; border: 0; background: transparent; color: #e2ecf5; font-size: 12px; outline: none; }
.rev-toggle {
  height: 28px;
  padding: 0 10px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: transparent;
  color: #8b9cb0;
  font-size: 12px;
  cursor: pointer;
}
.rev-toggle.is-on { border-color: #17c7bb; background: rgba(23, 199, 187, 0.14); color: #6be7dd; }
.rev-count { margin-left: auto; font-size: 12px; color: #5a6b80; }
.push-right { margin-left: auto; }

.rev-body { flex: 1; min-height: 0; overflow-y: auto; padding: 14px 20px 20px; display: flex; flex-direction: column; gap: 16px; }
.field-group h4 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 9px;
  font-size: 12.5px;
  font-weight: 500;
  color: #cfe2f5;
}
.field-group h4::before { content: ''; width: 3px; height: 12px; border-radius: 1px; background: #64b8ff; }
.field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.field-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 11px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: #101e31;
}
.field-card.is-wide { grid-column: 1 / -1; }
.field-card.is-dirty { border-color: rgba(23, 199, 187, 0.65); background: rgba(23, 199, 187, 0.05); }
.fc-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fc-label { font-size: 12px; font-weight: 500; color: #dcecff; }
.fc-key { font-family: Consolas, monospace; font-size: 12px; color: #5a6b80; }
.fc-type {
  padding: 0 5px;
  border-radius: 2px;
  background: rgba(100, 184, 255, 0.12);
  font-family: Consolas, monospace;
  font-size: 12px;
  color: #8cc6f7;
}
.fc-ops { display: inline-flex; gap: 6px; margin-left: auto; }
.fc-ops button {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  border: 0;
  background: none;
  color: #7b93ad;
  font-size: 12px;
  cursor: pointer;
}
.fc-ops button:hover { color: #64b8ff; }
.field-card input,
.field-card textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 9px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: rgba(6, 15, 27, 0.85);
  color: #e2ecf5;
  font: inherit;
  font-size: 12px;
  line-height: 1.55;
  outline: none;
}
.field-card input:focus,
.field-card textarea:focus { border-color: #64b8ff; }
.field-card .mono { font-family: Consolas, monospace; font-size: 12px; }
.md-preview {
  padding: 8px 10px;
  border: 1px dashed #243b57;
  border-radius: 4px;
  background: rgba(8, 19, 34, 0.7);
  font-size: 12px;
  line-height: 1.75;
  color: #c5d4e4;
  white-space: pre-wrap;
}

.rev-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 20px;
  border-top: 1px solid #1a2c44;
  background: #0c192c;
}
.remark-input {
  flex: 1;
  height: 30px;
  padding: 0 10px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: rgba(6, 16, 28, 0.8);
  color: #e2ecf5;
  font-size: 12px;
  outline: none;
}
.remark-input:focus { border-color: #64b8ff; }
.dirty-info { font-size: 12px; color: #8b9cb0; white-space: nowrap; }
.dirty-info b { font-family: Consolas, monospace; color: #17c7bb; }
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
.btn-ghost.mini { height: 28px; padding: 0 10px; font-size: 12px; }
.btn-primary { border: 1px solid #64b8ff; background: #64b8ff; color: #081525; font-weight: 600; }
.btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
.btn-ghost:disabled, .btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

/* 修订历史分栏 */
.hist-split { display: grid; flex: 1; min-height: 0; grid-template-columns: 260px minmax(0, 1fr); }
.hist-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  padding: 12px;
  border-right: 1px solid #1a2c44;
  background: #091322;
}
.hist-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 11px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: #101e31;
  text-align: left;
  cursor: pointer;
}
.hist-item.is-selected { border-color: #64b8ff; background: rgba(100, 184, 255, 0.12); }
.hi-top { display: flex; align-items: center; gap: 6px; }
.hi-top b { font-size: 12.5px; color: #eaf4ff; font-family: Consolas, monospace; }
.hi-cur { padding: 0 5px; border-radius: 2px; background: rgba(23, 199, 187, 0.16); color: #17c7bb; font-size: 12px; }
.hi-top time { margin-left: auto; font-family: Consolas, monospace; font-size: 12px; color: #5a6b80; }
.hi-remark { margin: 0; font-size: 12px; line-height: 1.5; color: #c5d4e4; }
.hi-meta { display: flex; justify-content: space-between; font-size: 12px; color: #7c90a6; }
.hi-meta em { font-style: normal; color: #64b8ff; }

.hist-diff { display: flex; flex-direction: column; gap: 10px; overflow-y: auto; padding: 14px 18px; }
.diff-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.diff-head strong { font-size: 13px; color: #eaf4ff; }
.diff-head span { font-size: 12px; color: #5a6b80; }
.diff-card { padding: 10px 12px; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; }
.diff-card.is-changed { border-color: rgba(240, 161, 58, 0.35); }
.dc-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.dc-head b { font-size: 12px; color: #e2ecf5; }
.dc-head code { font-family: Consolas, monospace; font-size: 12px; color: #5a6b80; }
.dc-tag { margin-left: auto; padding: 1px 6px; border-radius: 2px; background: rgba(240, 161, 58, 0.16); color: #f4b65e; font-size: 12px; }
.dc-tag.is-same { background: rgba(139, 156, 176, 0.14); color: #8b9cb0; }
.dc-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.dc-col { padding: 7px 9px; border-radius: 3px; background: #0a1525; border: 1px solid #1a2c44; }
.dc-col.is-old { border-left: 2px solid #f0a13a; }
.dc-col.is-new { border-left: 2px solid #17c7bb; }
.dc-col label { display: block; margin-bottom: 4px; font-size: 12px; color: #7c90a6; }
.dc-col p { margin: 0; font-size: 12px; line-height: 1.55; color: #dcecff; white-space: pre-wrap; word-break: break-word; }
.rev-empty { margin: 0; padding: 36px 0; text-align: center; font-size: 12px; color: #5a6b80; }
</style>
