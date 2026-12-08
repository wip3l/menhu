<script setup>
// 开源情报分析系统本地演示
// 覆盖：情报总览、装备图鉴/空军基地/兵力编制（卡片/列表、仅看人工修订、变更范围、跳页分页）、
// 成果详情（含空军基地 GIS 卫星地图、在线编辑与修订历史 840px 抽屉）、
// 数据中心（数据集、本体映射、智能抽取、候选复核、导入导出及任务进度）。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  mdiAccessPoint, mdiAccountGroupOutline, mdiAirplane, mdiAirport, mdiAlertCircleOutline, mdiArrowLeft,
  mdiChevronLeft, mdiChevronRight, mdiDatabaseOutline, mdiDownloadOutline, mdiFerry, mdiFileUploadOutline,
  mdiHistory, mdiMagnify, mdiPencilOutline, mdiRadar, mdiRefresh,
  mdiRocketLaunch, mdiTank, mdiViewGridOutline, mdiViewListOutline,
} from '@mdi/js'
import IconGlyph from '../components/IconGlyph.vue'
import systemLogo from '../static/image/system-logo.png'
import AirbaseGeoMap from '../components/osint/AirbaseGeoMap.vue'
import EntityRevisionDrawer from '../components/osint/EntityRevisionDrawer.vue'
import DataCenterDrawers from '../components/osint/DataCenterDrawers.vue'
import AdsbWorkspace from '../components/osint/adsb/AdsbWorkspace.vue'
import { getOsintImage } from '../osint/images'
import { adsbHome } from '../osint/adsb/model.js'
import {
  DEFAULT_EDITED_IDS, OSINT_CANDIDATES, OSINT_DATA_TYPE_COUNT, OSINT_DATASETS, OSINT_IMPORT_HISTORY,
  OSINT_NAV, OSINT_ONTOLOGY_MAPPINGS, OSINT_OVERVIEW, OSINT_SECTIONS, OSINT_TASKS, REGION, REGION_STATS,
  SUMMARY_LABEL, datasetCandidates, fieldValue, schemaOf,
} from '../osint/data'

const emit = defineEmits(['back'])

const nav = OSINT_NAV
const BASE_HASH = '#/systems/osint'

function readQuery() {
  const hash = window.location.hash
  return new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '')
}
function readTab() {
  const path = window.location.hash.split('?')[0]
  if (path === adsbHome || path.startsWith(`${adsbHome}/`)) return 'adsb'
  const tab = readQuery().get('tab')
  return nav.some((item) => item.key === tab) ? tab : 'overview'
}
const active = ref(readTab())
const detailId = ref(readQuery().get('id') || '')
const keywordInput = ref('')
const keyword = ref('')
const filters = ref({})
const onlyEdited = ref(false)
const page = ref(1)
const pageSizeChoice = ref(12)
const jumpPageInput = ref('')

const VIEW_KEY = 'osint:view-mode'
const viewMode = ref(window.localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid')
function setView(mode) {
  if (viewMode.value === mode) return
  viewMode.value = mode
  window.localStorage.setItem(VIEW_KEY, mode)
  page.value = 1
}

// ---------- 本地人工修订与版本历史存储 ----------
const REV_STORAGE_KEY = 'ew_osint_revisions_v2'

function loadRevisionState() {
  try {
    const raw = window.localStorage.getItem(REV_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') {
        return {
          overrides: parsed.overrides || {},
          history: parsed.history || {},
          editedIds: Array.isArray(parsed.editedIds) ? parsed.editedIds : [...DEFAULT_EDITED_IDS],
        }
      }
    }
  } catch { /* ignore */ }
  return { overrides: {}, history: {}, editedIds: [...DEFAULT_EDITED_IDS] }
}

const revState = ref(loadRevisionState())
function saveRevisionState() {
  try {
    window.localStorage.setItem(REV_STORAGE_KEY, JSON.stringify(revState.value))
  } catch { /* ignore */ }
}

const editedIdSet = computed(() => new Set(revState.value.editedIds || []))

function mergeEntity(item) {
  const patch = revState.value.overrides[item.id]
  if (!patch) return item
  return {
    ...item,
    ...patch,
    attrs: patch.attrs ? { ...(item.attrs || {}), ...patch.attrs } : item.attrs,
  }
}

function defaultHistoryFor(item) {
  const isEdited = editedIdSet.value.has(item.id)
  const baseV1 = {
    id: `${item.id}-v1`,
    version: 1,
    time: item.updated || '2026-11-05',
    operator: '数据汇聚管道',
    remark: '初始开源档案入库快照',
    changes: [],
    snapshot: { name: item.name, status: item.status || '现役', summary: item.summary || '' },
  }
  if (!isEdited) return [baseV1]
  return [
    {
      id: `${item.id}-v2`,
      version: 2,
      time: '2026-12-01 06:00',
      operator: '情报分析员',
      remark: '人工核校核心参数并开启同步保护',
      changes: [
        { key: 'updated', label: '档案更新日期', before: item.updated || '2026-11-05', after: '2026-12-01' },
        { key: 'status', label: '服役/运行状态', before: '待核实', after: item.status || '现役' },
      ],
      snapshot: { name: item.name, status: item.status || '现役', summary: item.summary || '' },
    },
    baseV1,
  ]
}

const revisionDrawer = ref({ open: false, tab: 'edit', sectionKey: 'equipment', itemId: '' })

function findItemById(sectionKey, id) {
  const list = OSINT_SECTIONS[sectionKey]?.items || []
  const raw = list.find((entry) => entry.id === id)
  return raw ? mergeEntity(raw) : null
}

const revisionTargetItem = computed(() => {
  if (!revisionDrawer.value.open) return null
  return findItemById(revisionDrawer.value.sectionKey, revisionDrawer.value.itemId)
})

const revisionTargetHistory = computed(() => {
  const item = revisionTargetItem.value
  if (!item) return []
  return revState.value.history[item.id] || defaultHistoryFor(item)
})

function openRevision(item, tab = 'edit', secKey = active.value) {
  if (!item?.id) return
  revisionDrawer.value = { open: true, tab, sectionKey: secKey, itemId: item.id }
}

function handleSaveRevision({ id, patch, changedFields, remark, snapshot }) {
  const item = revisionTargetItem.value
  if (!item) return
  const existingHist = revState.value.history[id] || defaultHistoryFor(item)
  const nextVersion = (existingHist[0]?.version || 1) + 1
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
  const newRev = {
    id: `${id}-v${nextVersion}-${Date.now().toString(36)}`,
    version: nextVersion,
    time: timeStr,
    operator: '当前分析员',
    remark,
    changes: changedFields,
    snapshot,
  }
  const nextEdited = editedIdSet.value.has(id) ? revState.value.editedIds : [id, ...revState.value.editedIds]
  revState.value = {
    overrides: { ...revState.value.overrides, [id]: { ...(revState.value.overrides[id] || {}), ...patch } },
    history: { ...revState.value.history, [id]: [newRev, ...existingHist] },
    editedIds: nextEdited,
  }
  saveRevisionState()
  revisionDrawer.value.open = false
}

function handleRestoreRevision({ id, revision }) {
  const item = revisionTargetItem.value
  if (!item || !revision) return
  const existingHist = revState.value.history[id] || defaultHistoryFor(item)
  const nextVersion = (existingHist[0]?.version || 1) + 1
  const snap = revision.snapshot || {}
  const restorePatch = {}
  if (snap.name) restorePatch.name = snap.name
  if (snap.summary !== undefined) restorePatch.summary = snap.summary
  if (snap.status) restorePatch.status = snap.status
  const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const newRev = {
    id: `${id}-v${nextVersion}-restore`,
    version: nextVersion,
    time: now,
    operator: '当前分析员',
    remark: `从版本 #${revision.version} 恢复`,
    changes: [{ key: 'restore', label: '版本回滚', before: `版本 #${existingHist[0]?.version || 1}`, after: `版本 #${revision.version}` }],
    snapshot: { ...snap },
  }
  revState.value = {
    ...revState.value,
    overrides: { ...revState.value.overrides, [id]: { ...(revState.value.overrides[id] || {}), ...restorePatch } },
    history: { ...revState.value.history, [id]: [newRev, ...existingHist] },
  }
  saveRevisionState()
}

// ---------- 栏目列表与筛选 ----------
const section = computed(() => OSINT_SECTIONS[active.value] || null)
const sectionItems = computed(() => {
  if (!section.value) return []
  return section.value.items.map(mergeEntity)
})
const filterFields = computed(() => section.value?.filters || [])

const filtered = computed(() => {
  if (!section.value) return []
  const kw = keyword.value.trim().toLowerCase()
  return sectionItems.value.filter((item) => {
    if (onlyEdited.value && !editedIdSet.value.has(item.id)) return false
    for (const field of filterFields.value) {
      const picked = filters.value[field.key]
      if (!picked || picked === '全部' || picked === '全部数据') continue
      if (field.key === 'exportScope') {
        if (!(item.exportScopes || []).includes(picked)) return false
        continue
      }
      const raw = item[field.key]
      const values = Array.isArray(raw) ? raw : [raw]
      if (!values.includes(picked)) return false
    }
    if (!kw) return true
    const pool = [
      item.id, item.name, item.nameEn, item.sub, item.icao, item.iata, item.summary,
      item.country, item.origin, item.techFamily, item.manufacturer, item.developer,
      item.category, item.type, item.echelon, item.parent, item.location,
    ].filter(Boolean).join(' ').toLowerCase()
    return pool.includes(kw)
  })
})

const pageSize = computed(() => Number(pageSizeChoice.value))
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

// 智能省略分页页码列表：1 2 3 4 5 ... Last
const pageNumbers = computed(() => {
  const total = totalPages.value
  const cur = page.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const list = [1]
  let start = Math.max(2, cur - 1)
  let end = Math.min(total - 1, cur + 1)
  if (cur <= 4) { start = 2; end = 5 }
  else if (cur >= total - 3) { start = total - 4; end = total - 1 }
  if (start > 2) list.push('…')
  for (let i = start; i <= end; i += 1) list.push(i)
  if (end < total - 1) list.push('…')
  list.push(total)
  return list
})

function resetFilters() {
  const next = {}
  ;(OSINT_SECTIONS[active.value]?.filters || []).forEach((f) => {
    next[f.key] = f.options[0]
  })
  filters.value = next
  keywordInput.value = ''
  keyword.value = ''
  onlyEdited.value = false
  page.value = 1
}

function syncTab() {
  if (active.value === 'adsb') {
    if (!window.location.hash.startsWith(adsbHome)) window.history.replaceState(null, '', adsbHome)
    return
  }
  const params = new URLSearchParams()
  if (active.value !== 'overview') params.set('tab', active.value)
  if (detailId.value) params.set('id', detailId.value)
  const query = params.toString()
  const next = query ? `${BASE_HASH}?${query}` : BASE_HASH
  if (window.location.hash !== next) window.history.replaceState(null, '', next)
}

function switchSection(key) {
  const target = key === 'region' ? 'airbase' : key
  if (target === 'adsb') {
    window.location.hash = adsbHome
    return
  }
  if (active.value === 'adsb') {
    window.location.hash = target === 'overview' ? BASE_HASH : `${BASE_HASH}?tab=${target}`
    return
  }
  if (active.value === target && !detailId.value) return
  active.value = target
  detailId.value = ''
  resetFilters()
  syncTab()
}

function applyKeyword() {
  keyword.value = keywordInput.value
  page.value = 1
}

function goPage(target) {
  const n = Number(target)
  if (!Number.isFinite(n)) return
  page.value = Math.min(totalPages.value, Math.max(1, Math.floor(n)))
}

function handleJumpPage() {
  if (!jumpPageInput.value) return
  goPage(jumpPageInput.value)
  jumpPageInput.value = ''
}

watch([filters, keyword, onlyEdited, pageSizeChoice], () => {
  page.value = 1
}, { deep: true })

function onHashSync() {
  const tab = readTab()
  if (tab !== active.value) {
    active.value = tab
    resetFilters()
  }
  detailId.value = readQuery().get('id') || ''
  if (tab === 'adsb') syncTab()
}

onMounted(() => {
  resetFilters()
  syncTab()
  window.addEventListener('hashchange', onHashSync)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHashSync)
  window.clearInterval(extractTimer)
})

function statusClass(text) {
  if (['现役', '在役', '已完成', '军用机场', '军民共用'].includes(text)) return 'is-done'
  if (['试飞中', '研制中', '修订中', '进行中', '民用'].includes(text)) return 'is-running'
  return 'is-muted'
}

const CATEGORY_ICON = { 飞机平台: mdiAirplane, 雷达: mdiRadar, 通信设备: mdiAccessPoint, 导弹: mdiRocketLaunch }
const SECTION_ICON = { airbase: mdiAirport, forces: mdiAccountGroupOutline }
const CATEGORY_TONE = { 飞机平台: '#64b8ff', 雷达: '#17c7bb', 通信设备: '#aa87f5', 导弹: '#f0883e' }
const SERVICE_ICON = { 陆军: mdiTank, 海军: mdiFerry, 空军: mdiAirplane, 防空兵: mdiRadar, 火箭军: mdiRocketLaunch, 战略部队: mdiRocketLaunch }
const SERVICE_TONE = { 陆军: '#8fbf6a', 海军: '#17c7bb', 空军: '#64b8ff', 防空兵: '#e6b01d', 火箭军: '#f0883e', 战略部队: '#f0883e' }

function iconFor(item) {
  if (active.value === 'equipment') return CATEGORY_ICON[item.category] || mdiAirplane
  if (active.value === 'forces') return SERVICE_ICON[item.service] || mdiAccountGroupOutline
  return SECTION_ICON[active.value] || mdiDatabaseOutline
}
function toneFor(item) {
  if (active.value === 'equipment') return CATEGORY_TONE[item.category] || '#64b8ff'
  if (active.value === 'forces') return SERVICE_TONE[item.service] || '#64b8ff'
  return '#64b8ff'
}

function present(item) {
  const cfg = section.value?.card || {}
  const pick = (key) => (key ? item[key] : '')
  const title = pick(cfg.title)
  const rawSub = pick(cfg.sub) || pick(cfg.subFallback)
  const sub = rawSub && rawSub !== title ? `${cfg.subPrefix || ''}${rawSub}` : ''
  const footRaw = pick(cfg.foot) || item.country || ''
  const footText = Array.isArray(footRaw) ? footRaw.join(' · ') : footRaw
  const isEdited = editedIdSet.value.has(item.id)
  return {
    raw: item,
    id: item.id,
    title,
    sub,
    meta: (cfg.meta || []).map(pick).filter(Boolean).slice(0, 3),
    desc: pick(cfg.desc),
    tag: pick(cfg.tag),
    foot: footText && cfg.footPrefix ? `${cfg.footPrefix}${footText}` : footText,
    time: isEdited ? '2026-12-01' : pick(cfg.time),
    icon: iconFor(item),
    tone: toneFor(item),
    image: getOsintImage(active.value, item),
    isEdited,
  }
}
const cards = computed(() => paged.value.map(present))

// ---------- 成果详情 ----------
const detailItem = computed(() => {
  if (!detailId.value || !section.value) return null
  return sectionItems.value.find((item) => item.id === detailId.value) || null
})
const detailIsEdited = computed(() => Boolean(detailItem.value && editedIdSet.value.has(detailItem.value.id)))
const detailTypeLabel = computed(() => {
  const item = detailItem.value
  if (!item) return ''
  if (active.value === 'equipment') return item.category
  if (active.value === 'airbase') return item.type || '空军基地'
  if (active.value === 'forces') return item.echelon || '建制单位'
  return ''
})
const detailMeta = computed(() => {
  const item = detailItem.value
  if (!item) return []
  if (active.value === 'equipment') return [item.origin, item.techFamily, item.status].filter(Boolean)
  if (active.value === 'airbase') return [item.country, item.service, item.icao && `ICAO ${item.icao}`].filter(Boolean)
  if (active.value === 'forces') return [item.country, item.service, item.parent].filter(Boolean)
  return []
})
const detailGroups = computed(() => {
  const item = detailItem.value
  if (!item) return []
  const schema = schemaOf(active.value, item.category)
  return schema.map((group) => ({
    name: group.group,
    rows: group.fields.map((field) => {
      const raw = fieldValue(item, field, active.value)
      const display = raw.length > 320 ? `${raw.slice(0, 320)}…` : raw
      return { label: field, value: display, full: raw, wide: Boolean(raw) && raw.length > 56 }
    }),
  }))
})
const detailRows = computed(() => detailGroups.value.flatMap((group) => group.rows))
const detailSubtitle = computed(() => {
  const item = detailItem.value
  if (!item) return ''
  const en = item.nameEn || ''
  if (en && en !== item.name) return en
  if (item.sub) return item.sub
  if (item.manufacturer) return item.manufacturer
  if (item.parent) return [item.parent, item.location].filter(Boolean).join(' · ')
  return [item.country, detailTypeLabel.value].filter(Boolean).join(' · ')
})
const summaryLabel = computed(() => {
  const item = detailItem.value
  if (!item) return '内容概述'
  const key = active.value === 'equipment' ? item.category : active.value
  return SUMMARY_LABEL[key] || '内容概述'
})
const detailFill = computed(() => {
  const total = detailRows.value.length
  const filled = detailRows.value.filter((row) => row.value).length
  return { filled, total, pct: total ? Math.round((filled / total) * 100) : 0 }
})
const LONG_FIELD = new Set([
  '基本介绍', '基本信息', '基地介绍', '内容摘要', '军事背景', '正文', '附件',
  '基地编队', '部署装备', '编队装备部署', '基地装配', '图片展示', '相关图片', '所属分类', '发布来源',
  '文献标题', '编队名称', '跑道参数', '编队历史', '编队作战任务',
])
const detailFactsAll = computed(() => detailRows.value.filter((row) => row.value && !LONG_FIELD.has(row.label)))
const detailTone = computed(() => (detailItem.value ? toneFor(detailItem.value) : '#64b8ff'))
const detailIcon = computed(() => (detailItem.value ? iconFor(detailItem.value) : mdiDatabaseOutline))
const detailImage = computed(() => (detailItem.value ? getOsintImage(active.value, detailItem.value) : null))

function sourceHost(url) {
  if (!url) return ''
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

const detailProfile = computed(() => {
  const item = detailItem.value
  if (!item) return []
  const rows = []
  const push = (label, value) => {
    if (value !== undefined && value !== null && String(value).trim()) rows.push({ label, value: String(value) })
  }
  if (active.value === 'equipment') {
    push('成果类型', item.category)
    push('服役国', (item.operators || []).join('、') || item.country)
    push('原产国', item.origin)
    push('技术体系', item.techFamily)
    push('研制单位', item.developer)
    push('生产单位', item.manufacturer)
    push('服役时间', item.service)
    push('状态', item.status)
    push('资料来源', sourceHost(item.source))
  } else if (active.value === 'airbase') {
    push('所属国家', item.country)
    push('军种', item.service)
    push('基地类型', item.type)
    push('ICAO', item.icao)
    push('IATA', item.iata)
    push('驻场编队', item.units?.length ? `${item.units.length} 支` : '')
    push('部署机种', item.equipment?.length ? `${item.equipment.length} 型` : '')
  } else if (active.value === 'forces') {
    push('所属国家', item.country)
    push('军种', item.service)
    push('编制层级', item.echelon)
    push('上级隶属', item.parent)
    push('驻地', item.location)
  }
  push('记录编号', item.id)
  push('更新时间', detailIsEdited.value ? '2026-12-01' : item.updated)
  return rows
})

const detailFacts = computed(() => {
  const used = new Set(detailProfile.value.map((row) => row.label))
  return detailFactsAll.value.filter((row) => !used.has(row.label)).slice(0, 4)
})

const allAirbasesForMap = computed(() => OSINT_SECTIONS.airbase.items.map(mergeEntity))

function openCountry(row) {
  active.value = 'airbase'
  detailId.value = ''
  resetFilters()
  filters.value = { ...filters.value, country: row.name }
  syncTab()
}
function openDetail(item) {
  if (!item?.id) return
  detailId.value = item.id
  syncTab()
}
function closeDetail() {
  detailId.value = ''
  syncTab()
}

// ---------- 情报总览 ----------
const OV = OSINT_OVERVIEW
const countOf = (key) => {
  if (key === 'region') return REGION.countries.length
  if (key === 'data') return datasets.value.length
  return OSINT_SECTIONS[key]?.items.length || 0
}
const homeStats = computed(() => OV.stats.map((item) => ({
  ...item,
  value: countOf(item.key),
  icon: item.key === 'region' ? mdiAirport : OSINT_NAV.find((entry) => entry.key === item.key)?.icon,
})))
// 旗帜素材来自 Flagpedia，按项目中的三字母地区代码存放（https://flagpedia.net/download）。
const regionFlags = import.meta.glob('../static/image/region-flags/*.png', { eager: true, import: 'default' })
const regionRows = REGION_STATS.map((row) => ({
  ...row,
  flag: regionFlags[`../static/image/region-flags/${row.iso}.png`],
}))
const regionTotals = regionRows.reduce((acc, row) => ({
  equipment: acc.equipment + row.equipment,
  airbase: acc.airbase + row.airbase,
  forces: acc.forces + row.forces,
}), { equipment: 0, airbase: 0, forces: 0 })
const totalRecords = computed(() =>
  OSINT_SECTIONS.equipment.items.length + OSINT_SECTIONS.airbase.items.length + OSINT_SECTIONS.forces.items.length,
)
const homeAssets = computed(() => OV.assets.map((item) => ({
  ...item,
  value: item.key === 'dataset' ? datasets.value.length : taskRows.value.length,
  unit: item.key === 'dataset' ? '个数据集' : '条交换任务',
})))

// ---------- 数据中心：3 大数据集台账、本体映射、抽取任务与实时进度 ----------
const datasets = ref(OSINT_DATASETS.map((row) => ({ ...row, pipeline: { ...row.pipeline } })))
const ontologyMappings = ref(JSON.parse(JSON.stringify(OSINT_ONTOLOGY_MAPPINGS)))
const taskRows = ref(JSON.parse(JSON.stringify(OSINT_TASKS)))
const candidates = ref(JSON.parse(JSON.stringify(OSINT_CANDIDATES)))
const importHistory = ref(JSON.parse(JSON.stringify(OSINT_IMPORT_HISTORY)))

const taskTypeFilter = ref('全部')
const expandedTask = ref('')
const docStatusFilter = ref('全部')
const dataCenterNotice = ref('')

const pipeStats = computed(() => {
  const objects = datasets.value.reduce((sum, row) => sum + row.pipeline.objects, 0)
  const relations = datasets.value.reduce((sum, row) => sum + row.pipeline.relations, 0)
  const pendingEntities = candidates.value.filter((c) => c.kind === 'entity').length
  const pendingRelations = candidates.value.filter((c) => c.kind === 'relation').length
  const pendingTotal = candidates.value.length
  const covered = datasets.value.filter((row) => row.pipeline.state === 'indexed').length
  const pendingSync = datasets.value.reduce((sum, row) => sum + (row.pendingSync || 0), 0)
  const alerts = datasets.value.filter((row) => row.pipeline.state === 'error').length
  return [
    { key: 'objects', label: '已入库对象', value: objects, sub: '' },
    { key: 'relations', label: '关系', value: relations, sub: '' },
    { key: 'pending', label: '待确认候选', value: pendingTotal, sub: `实体 ${pendingEntities} · 关系 ${pendingRelations}`, tone: pendingTotal ? 'warn' : '' },
    { key: 'covered', label: '已覆盖数据集', value: `${covered} / ${datasets.value.length}`, sub: pendingSync ? `+${pendingSync} 待同步` : '全量已对齐' },
    { key: 'error', label: '本体/任务告警', value: alerts, sub: alerts ? '存在待处理告警' : '映射与管道正常', tone: alerts ? 'alert' : '' },
  ]
})

const taskCounts = computed(() => ({
  全部: taskRows.value.length,
  导入: taskRows.value.filter((t) => t.type === '导入').length,
  导出: taskRows.value.filter((t) => t.type === '导出').length,
  抽取: taskRows.value.filter((t) => t.type === '抽取').length,
}))

const filteredTasks = computed(() => {
  if (taskTypeFilter.value === '全部') return taskRows.value
  return taskRows.value.filter((t) => t.type === taskTypeFilter.value)
})

function filteredTaskDocs(task) {
  const docs = task.liveDetail?.docs || []
  if (docStatusFilter.value === '全部') return docs
  return docs.filter((d) => d.status === docStatusFilter.value)
}

function toggleTask(task) {
  if (expandedTask.value === task.id) {
    expandedTask.value = ''
  } else {
    expandedTask.value = task.id
    docStatusFilter.value = '全部'
  }
}

function retrySingleDoc(task, doc) {
  doc.status = '已完成'
  doc.chunks = '3 / 3'
  doc.entities = Math.max(1, doc.entities || 2)
  doc.relations = Math.max(1, doc.relations || 1)
  doc.note = '单篇重试成功，候选已追加至复核队列'
  if (task.liveDetail) {
    task.liveDetail.errorDocs = task.liveDetail.docs.filter((d) => d.status === '异常').length
    task.liveDetail.entities += 1
  }
}

function retryAllErrorDocs(task) {
  if (!task.liveDetail?.docs) return
  task.liveDetail.docs.forEach((doc) => {
    if (doc.status === '异常') retrySingleDoc(task, doc)
  })
}

const STATE_TEXT = { none: '未抽取', running: '抽取中', pending: '待确认', indexed: '已入库', error: '抽取异常' }
const STATE_TONE = { none: 'is-muted', running: 'is-running', pending: 'is-warn', indexed: 'is-done', error: 'is-failed' }
const dsPendingCount = (row) => candidates.value.filter((c) => c.datasetId === row.id).length

function stateText(row) {
  const pend = dsPendingCount(row)
  if (row.pipeline.state === 'running') return `抽取中 ${row.pipeline.progress || 0}%`
  if (pend > 0) return `待确认 ${pend}`
  if (row.pipeline.state === 'indexed') return `已入库 ${row.pipeline.objects}`
  return STATE_TEXT[row.pipeline.state] || '未抽取'
}
function stateTone(row) {
  if (row.pipeline.state === 'running') return 'is-running'
  if (dsPendingCount(row) > 0) return 'is-warn'
  return STATE_TONE[row.pipeline.state] || 'is-muted'
}
function stateHint(row) {
  const p = row.pipeline
  const pend = dsPendingCount(row)
  if (p.state === 'running') return '正在切片与大模型抽取'
  if (pend > 0) return `已确认 ${p.objects} · 待确认 ${pend}`
  if (p.state === 'indexed') return `对象 ${p.objects} · 关系 ${p.relations}`
  return '尚未进入知识库'
}

// ---------- 5 类数据中心抽屉事件处理 ----------
const drawer = ref(null) // { mode: 'mapping' | 'extract' | 'candidates' | 'import' | 'export', datasetId }
const extractTaskId = ref('')
const extractTask = computed(() => taskRows.value.find((t) => t.id === extractTaskId.value) || null)
let extractTimer = null

function openDrawer(mode, datasetId = '') {
  drawer.value = { mode, datasetId }
  if (mode !== 'extract') extractTaskId.value = ''
}
function closeDrawer() {
  drawer.value = null
}

function handleSaveMapping({ datasetId, subtypes }) {
  ontologyMappings.value[datasetId] = { subtypes }
  const row = datasets.value.find((d) => d.id === datasetId)
  if (row) {
    const bound = subtypes.reduce((sum, s) => sum + s.attributes.filter((a) => a.binding && a.binding !== '__IGNORE__').length, 0)
    const total = subtypes.reduce((sum, s) => sum + s.attributes.length, 0)
    row.boundSummary = `已绑 ${bound}/${total} 项`
  }
}

function handleStartExtract({ datasetId, scope }) {
  const row = datasets.value.find((d) => d.id === datasetId)
  if (!row) return
  const targetCount = scope === 'incremental' ? Math.max(1, row.pendingSync || Math.round(row.rows * 0.35)) : row.rows
  const seq = String(taskRows.value.length + 1).padStart(3, '0')
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const newTask = {
    id: `EX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${seq}`,
    type: '抽取',
    datasetId: row.id,
    dataset: row.name,
    trigger: '手动',
    status: '进行中',
    progress: 12,
    stage: '抽取中',
    size: `${targetCount} 篇`,
    time: nowStr,
    liveDetail: {
      extractPct: 18,
      overallPct: 12,
      entities: 0,
      relations: 0,
      runningDocs: Math.min(4, targetCount),
      errorDocs: 0,
      stages: [
        { key: 'sync', index: '①', title: '文档同步与解析', status: 'done', desc: `${targetCount}/${targetCount} 篇解析完成` },
        { key: 'llm', index: '②', title: '切片与大模型抽取', status: 'active', desc: '正在抽取实体与关系…' },
        { key: 'review', index: '③', title: '候选质量复核', status: 'pending', desc: '等待抽取完成' },
        { key: 'commit', index: '④', title: '图谱与向量入库', status: 'pending', desc: '等待复核确认' },
      ],
      docs: [],
    },
  }
  taskRows.value.unshift(newTask)
  extractTaskId.value = newTask.id
  row.pipeline = { ...row.pipeline, state: 'running', progress: 12 }

  window.clearInterval(extractTimer)
  extractTimer = window.setInterval(() => {
    const live = taskRows.value.find((t) => t.id === newTask.id)
    if (!live) return
    live.progress = Math.min(70, live.progress + 14)
    if (live.liveDetail) {
      live.liveDetail.overallPct = live.progress
      live.liveDetail.extractPct = Math.min(100, Math.round((live.progress / 70) * 100))
    }
    row.pipeline = { ...row.pipeline, state: 'running', progress: live.progress }
    if (live.progress >= 70) {
      window.clearInterval(extractTimer)
      const generated = datasetCandidates(row.id, 4, live.id)
      candidates.value = [...generated, ...candidates.value]
      live.stage = '待确认'
      live.liveDetail.runningDocs = 0
      live.liveDetail.entities = generated.filter((g) => g.kind === 'entity').length
      live.liveDetail.relations = generated.filter((g) => g.kind === 'relation').length
      live.liveDetail.stages[1].status = 'done'
      live.liveDetail.stages[1].desc = '抽取阶段 100% 完成'
      live.liveDetail.stages[2].status = 'active'
      live.liveDetail.stages[2].desc = `${generated.length} 项待人工确认`
      live.liveDetail.docs = generated.filter((g) => g.kind === 'entity').map((g) => ({
        key: g.sourceId, title: g.name, status: '已完成', chunks: '4 / 4', entities: 1, relations: 1, note: '抽取完成，等待复核',
      }))
      row.pendingSync = 0
      row.baselineText = `基线 上次抽取 ${nowStr}`
      row.pipeline = { ...row.pipeline, state: 'pending', progress: 70, pending: dsPendingCount(row) }
    }
  }, 320)
}

function handleToggleReviewed(candId) {
  const c = candidates.value.find((x) => x.id === candId)
  if (c) c.reviewed = !c.reviewed
}
function handleMarkAllReviewed(datasetId) {
  candidates.value.forEach((c) => {
    if (c.datasetId === datasetId) c.reviewed = true
  })
}
function handleIgnoreCandidate(candId) {
  candidates.value = candidates.value.filter((c) => c.id !== candId)
}
function handleAdoptSourceAttr({ candId, attr }) {
  const c = candidates.value.find((x) => x.id === candId)
  const comp = c?.comparisons?.find((x) => x.attr === attr)
  if (comp) {
    comp.extractedValue = comp.localValue
    comp.status = 'MATCH'
    c.needsAttention = c.comparisons.some((x) => x.status !== 'MATCH')
  }
}
function handleAdoptAllSource(candId) {
  const c = candidates.value.find((x) => x.id === candId)
  if (!c?.comparisons) return
  c.comparisons.forEach((comp) => {
    if (comp.localValue) {
      comp.extractedValue = comp.localValue
      comp.status = 'MATCH'
    }
  })
  c.needsAttention = false
  c.conflict = '无'
}
function handleEditCandidateAttr({ candId, attr, value }) {
  const c = candidates.value.find((x) => x.id === candId)
  const comp = c?.comparisons?.find((x) => x.attr === attr)
  if (comp) {
    comp.extractedValue = value
    comp.status = value === comp.localValue ? 'MATCH' : value ? 'DIFF' : 'MISSING'
  }
}

function handleCommitBatch(datasetId) {
  const batch = candidates.value.filter((c) => c.datasetId === datasetId)
  if (!batch.length) return
  const entAdded = batch.filter((c) => c.kind === 'entity').length
  const relAdded = batch.filter((c) => c.kind === 'relation').length
  candidates.value = candidates.value.filter((c) => c.datasetId !== datasetId)

  const row = datasets.value.find((d) => d.id === datasetId)
  if (row) {
    row.pipeline = {
      ...row.pipeline,
      state: 'indexed',
      objects: row.pipeline.objects + entAdded,
      relations: row.pipeline.relations + relAdded,
      pending: 0,
    }
  }
  taskRows.value.forEach((t) => {
    if (t.datasetId === datasetId && t.type === '抽取' && t.status === '进行中') {
      t.status = '已完成'
      t.progress = 100
      t.stage = '已入库'
      if (t.liveDetail) {
        t.liveDetail.overallPct = 100
        t.liveDetail.stages.forEach((s) => { s.status = 'done' })
        t.liveDetail.stages[2].desc = '全部候选复核完成'
        t.liveDetail.stages[3].desc = `已入库 ${entAdded} 实体 · ${relAdded} 关系`
      }
    }
  })
  dataCenterNotice.value = `已按拓扑顺序完成批量入库：新增 ${entAdded} 个实体对象、${relAdded} 条关系三元组。`
  closeDrawer()
}

function handleJumpSource({ tab, id }) {
  closeDrawer()
  active.value = tab || 'equipment'
  detailId.value = id || ''
  syncTab()
}

function handleSubmitImport({ file, scope, categories, forceOverwriteEdited }) {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const nextWm = `#${importHistory.value.length + 3}`
  const label = scope === 'all' ? '全库（18 张表）' : categories.map((k) => ({ equipment: '装备图鉴', airbase: '空军基地', forces: '兵力编制' }[k])).join(' / ')
  importHistory.value.unshift({
    id: `IMP-${Date.now().toString().slice(-6)}`,
    watermark: nextWm,
    mode: '手动上传',
    file,
    tables: scope === 'all' ? '18 张表' : `${categories.length * 3} 张表`,
    rows: `${totalRecords.value} 条`,
    status: '已完成',
    time: nowStr,
  })
  taskRows.value.unshift({
    id: `EX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-IMP`,
    type: '导入',
    datasetId: 'DS-01',
    dataset: label,
    trigger: '手动',
    status: '已完成',
    progress: 100,
    stage: forceOverwriteEdited ? '覆盖入库' : '完成',
    size: file,
    time: nowStr,
    liveDetail: null,
  })
  dataCenterNotice.value = `便携包 ${file} 已完成零解压校验并入库（水位 ${nextWm}）。`
  closeDrawer()
}

function handleSubmitExport({ mode, tabs, format, count, sizeMb }) {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ')
  const label = tabs.length === 3 ? '全库' : tabs.map((k) => ({ equipment: '装备图鉴', airbase: '空军基地', forces: '兵力编制' }[k])).join(' / ')
  taskRows.value.unshift({
    id: `EX-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-EXP`,
    type: '导出',
    datasetId: 'DS-01',
    dataset: `${label} (${mode})`,
    trigger: '手动',
    status: '已完成',
    progress: 100,
    stage: format === 'portable' ? 'STORED ZIP' : 'MD ZIP',
    size: `${count} 条 / ${sizeMb} MB`,
    time: nowStr,
    liveDetail: null,
  })
  dataCenterNotice.value = `已生成${mode === 'FULL' ? '全量收敛快照' : '增量变更包'}（${label}，约 ${count} 条成果 / ${sizeMb} MB）。`
  closeDrawer()
}
</script>

<template>
  <div class="osint-shell">
    <!-- 左侧竖导航栏 -->
    <aside class="osint-side">
      <button class="osint-brand" type="button" title="返回门户首页" aria-label="返回门户首页" @click="emit('back')">
        <img :src="systemLogo" alt="情报分析与智能辅助系统标志" width="42" height="42" />
      </button>
      <div class="side-rule"></div>
      <nav class="side-nav" aria-label="开源情报分析系统模块">
        <button
          v-for="item in nav"
          :key="item.key"
          type="button"
          class="nav-item"
          :class="{ 'is-active': active === item.key }"
          :aria-current="active === item.key ? 'page' : undefined"
          @click="switchSection(item.key)"
        >
          <IconGlyph :path="item.icon" :size="20" />
          <span>{{ item.label }}</span>
        </button>
      </nav>
      <div class="side-foot">
        <button class="side-back" type="button" title="返回门户首页" @click="emit('back')">
          <IconGlyph :path="mdiArrowLeft" :size="18" />
        </button>
      </div>
    </aside>

    <div class="osint-main">
      <!-- ================= 1. 情报总览 ================= -->
      <section v-if="active === 'overview'" class="overview-page">
        <div class="home-inner">
          <header class="home-hero">
            <div class="hero-text">
              <h1>{{ OV.hero.title }}</h1>
              <p>{{ OV.hero.subtitle }}</p>
            </div>
            <div class="hero-figures">
              <div>
                <b>{{ totalRecords }}</b>
                <span>项情报成果</span>
              </div>
              <i></i>
              <div>
                <b>{{ OSINT_DATA_TYPE_COUNT }}</b>
                <span>种数据类型</span>
              </div>
            </div>
          </header>

          <div class="home-grid">
            <button class="feature-card" type="button" @click="switchSection(OV.feature.target)">
              <svg class="feature-graphic" viewBox="0 0 240 240" aria-hidden="true">
                <g fill="none" stroke="rgba(100,184,255,0.2)">
                  <circle cx="120" cy="120" r="42" />
                  <circle cx="120" cy="120" r="68" />
                  <circle cx="120" cy="120" r="94" />
                  <circle cx="120" cy="120" r="119" />
                  <path d="M120 1v238M1 120h238" stroke-dasharray="2 7" />
                </g>
                <path d="M120 120 L120 52 A68 68 0 0 1 178 88 Z" fill="rgba(100,184,255,0.14)" />
                <circle cx="120" cy="120" r="2.6" fill="#64b8ff" />
              </svg>
              <span class="feature-body">
                <span class="feature-title">{{ OV.feature.title }}</span>
                <span class="feature-desc">{{ OV.feature.desc }}</span>
                <span class="feature-action">
                  {{ OV.feature.action }}
                  <IconGlyph :path="mdiChevronRight" :size="15" />
                </span>
              </span>
            </button>

            <div class="stat-grid">
              <button
                v-for="item in homeStats"
                :key="item.key"
                class="stat-card"
                type="button"
                @click="switchSection(item.key)"
              >
                <span class="stat-icon"><IconGlyph :path="item.icon" :size="18" /></span>
                <span class="stat-value">{{ item.value }}<small>{{ item.unit }}</small></span>
                <span class="stat-label">{{ item.label }}</span>
                <span class="stat-note">{{ item.note }}</span>
              </button>
            </div>
          </div>

          <div class="region-panel">
            <div class="region-head">
              <h2>国别覆盖</h2>
              <span>{{ regionRows.length }} 个国家及地区</span>
              <em>共 {{ regionTotals.equipment }} 型装备、{{ regionTotals.airbase }} 处基地、{{ regionTotals.forces }} 支编制</em>
            </div>
            <div class="region-grid">
              <button
                v-for="row in regionRows"
                :key="row.iso"
                type="button"
                class="region-card"
                :title="`查看${row.name}的空军基地`"
                @click="openCountry(row)"
              >
                <span class="region-card-head">
                  <img
                    v-if="row.flag"
                    class="region-flag"
                    :src="row.flag"
                    alt=""
                    width="36"
                    height="32"
                  />
                  <strong>{{ row.name }}</strong>
                  <IconGlyph class="region-arrow" :path="mdiChevronRight" :size="17" />
                </span>
                <span class="region-metrics">
                  <span class="region-metric" :class="{ 'is-zero': !row.equipment }"><b>{{ row.equipment }}</b>装备</span>
                  <span class="region-metric" :class="{ 'is-zero': !row.airbase }"><b>{{ row.airbase }}</b>基地</span>
                  <span class="region-metric" :class="{ 'is-zero': !row.forces }"><b>{{ row.forces }}</b>编制</span>
                </span>
              </button>
            </div>
          </div>

          <div class="asset-row">
            <button
              v-for="item in homeAssets"
              :key="item.key"
              class="asset-card"
              type="button"
              @click="switchSection(item.target)"
            >
              <span class="asset-head">
                <strong>{{ item.title }}</strong>
                <b>{{ item.value }}<small>{{ item.unit }}</small></b>
              </span>
              <span class="asset-desc">{{ item.desc }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- ================= 5. 数据中心 ================= -->
      <section v-else-if="active === 'data'" class="data-page">
        <!-- 顶部 5 指标摘要条 -->
        <div class="pipe-strip">
          <div v-for="item in pipeStats" :key="item.key" class="pipe-stat" :class="item.tone ? 'is-' + item.tone : ''">
            <div class="pipe-stat-top">
              <span>{{ item.label }}</span>
              <b>{{ item.value }}</b>
            </div>
            <em v-if="item.sub" class="pipe-stat-sub">{{ item.sub }}</em>
          </div>
        </div>

        <p v-if="dataCenterNotice" class="dc-banner">
          <span>{{ dataCenterNotice }}</span>
          <button type="button" @click="dataCenterNotice = ''">知道了</button>
        </p>

        <!-- 数据集台账（7 列，3 大工作台数据集） -->
        <div class="panel">
          <div class="panel-head">
            <strong>数据集台账</strong>
            <em>支持直映配置、远端本体漂移检测与阶段进度下钻</em>
            <div class="panel-head-ops">
              <button type="button" class="ghost-button" @click="openDrawer('import')">
                <IconGlyph :path="mdiFileUploadOutline" :size="14" />新建导入
              </button>
              <button type="button" class="ghost-button" @click="openDrawer('export')">
                <IconGlyph :path="mdiDownloadOutline" :size="14" />新建导出
              </button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="osint-table">
              <thead>
                <tr>
                  <th style="width: 96px">数据集编号</th>
                  <th style="width: 108px">数据集</th>
                  <th style="width: 164px">记录数</th>
                  <th>本体映射</th>
                  <th style="width: 174px">知识化状态</th>
                  <th style="width: 146px">最近更新</th>
                  <th style="width: 210px">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in datasets" :key="row.id">
                  <td class="mono">{{ row.id }}</td>
                  <td class="cell-strong">{{ row.name }}</td>
                  <td>
                    <div class="count-cell">
                      <div class="count-top">
                        <b class="mono">{{ row.rows.toLocaleString('en-US') }}</b>
                        <span v-if="row.pendingSync" class="sync-pill is-pending">+{{ row.pendingSync }} 待同步</span>
                        <span v-else class="sync-pill is-aligned">已对齐</span>
                      </div>
                      <span class="baseline-sub mono">{{ row.baselineText }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="ont-map-box">
                      <span class="ont-summary">{{ row.ontologySummary }}</span>
                      <span class="ont-bound">{{ row.boundSummary }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="pipe-cell">
                      <b :class="['status', stateTone(row)]">{{ stateText(row) }}</b>
                      <span class="pipe-hint" :title="stateHint(row)">{{ stateHint(row) }}</span>
                    </div>
                  </td>
                  <td class="mono">{{ row.updated }}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="link-button" @click="openDrawer('mapping', row.id)">字段映射</button>
                      <button type="button" class="link-button" :disabled="row.pipeline.state === 'running'" @click="openDrawer('extract', row.id)">智能抽取</button>
                      <button v-if="dsPendingCount(row)" type="button" class="link-button is-warn" @click="openDrawer('candidates', row.id)">
                        候选复核 {{ dsPendingCount(row) }}
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 数据交换任务（9 列 + 类型筛选页签 + 实时进度 4 阶段子面板） -->
        <div class="panel">
          <div class="panel-head">
            <strong>数据交换任务</strong>
            <div class="task-tabs">
              <button
                v-for="tabKey in ['全部', '导入', '导出', '抽取']"
                :key="tabKey"
                type="button"
                :class="{ 'is-active': taskTypeFilter === tabKey }"
                @click="taskTypeFilter = tabKey"
              >{{ tabKey }} <span class="mono">{{ taskCounts[tabKey] }}</span></button>
            </div>
            <em>抽取阶段 0–100% 映射为全流程总进度 0–70%，候选复核入库为 70–100%</em>
          </div>
          <div class="table-wrap">
            <table class="osint-table">
              <thead>
                <tr>
                  <th style="width: 158px">任务编号</th>
                  <th style="width: 72px">类型</th>
                  <th style="width: 138px">分类 / 数据集</th>
                  <th style="width: 72px">触发</th>
                  <th style="width: 90px">状态</th>
                  <th style="width: 190px">进度</th>
                  <th style="width: 112px">数据量</th>
                  <th style="width: 150px">创建时间</th>
                  <th style="width: 92px">操作</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="task in filteredTasks" :key="task.id">
                  <tr>
                    <td class="mono">{{ task.id }}</td>
                    <td>{{ task.type }}</td>
                    <td class="cell-strong">{{ task.dataset }}</td>
                    <td>
                      <span class="trigger-tag" :class="task.trigger === '自动' ? 'is-auto' : 'is-manual'">{{ task.trigger }}</span>
                    </td>
                    <td>
                      <b :class="['status', task.status === '已完成' ? 'is-done' : task.status === '进行中' ? 'is-running' : 'is-failed']">{{ task.status }}</b>
                    </td>
                    <td>
                      <div class="progress-cell">
                        <div class="thin-bar stage-bar">
                          <i class="stage-extract" :style="{ width: Math.min(task.progress, 70) + '%' }"></i>
                          <i class="stage-index" :style="{ width: Math.max(task.progress - 70, 0) + '%' }"></i>
                        </div>
                        <span>{{ task.progress }}%<em v-if="task.stage">{{ task.stage }}</em></span>
                      </div>
                    </td>
                    <td class="mono">{{ task.size }}</td>
                    <td class="mono">{{ task.time }}</td>
                    <td>
                      <button v-if="task.liveDetail" type="button" class="link-button is-teal" @click="toggleTask(task)">
                        {{ expandedTask === task.id ? '收起进度' : '实时进度' }}
                      </button>
                      <span v-else class="link-disabled">—</span>
                    </td>
                  </tr>

                  <!-- 内联「实时进度」4 阶段子面板 -->
                  <tr v-if="expandedTask === task.id && task.liveDetail" class="result-row">
                    <td colspan="9">
                      <div class="live-panel">
                        <div class="stage-grid">
                          <div v-for="st in task.liveDetail.stages" :key="st.key" class="stage-card" :class="'is-' + st.status">
                            <div class="st-top">
                              <span class="st-idx">{{ st.index }}</span>
                              <b>{{ st.title }}</b>
                            </div>
                            <p>{{ st.desc }}</p>
                          </div>
                        </div>

                        <div class="telemetry-strip">
                          <div class="tele-item"><span>实时抽出实体</span><b class="mono">{{ task.liveDetail.entities }}</b></div>
                          <div class="tele-item"><span>实时抽出关系</span><b class="mono">{{ task.liveDetail.relations }}</b></div>
                          <div class="tele-item"><span>进行中文档</span><b class="mono">{{ task.liveDetail.runningDocs }}</b></div>
                          <div class="tele-item" :class="{ 'is-bad': task.liveDetail.errorDocs }">
                            <span>异常文档</span><b class="mono">{{ task.liveDetail.errorDocs }}</b>
                          </div>
                          <span class="tele-formula">抽取阶段 {{ task.liveDetail.extractPct }}% → 全流程总进度 {{ task.liveDetail.overallPct }}%</span>
                          <div class="tele-ops">
                            <button type="button" class="primary-button mini" @click="openDrawer('candidates', task.datasetId)">打开候选复核</button>
                            <button
                              type="button"
                              class="ghost-button mini"
                              :disabled="!task.liveDetail.errorDocs"
                              @click="retryAllErrorDocs(task)"
                            >批量重试异常文档</button>
                          </div>
                        </div>

                        <div class="doc-bar">
                          <div class="task-tabs">
                            <button
                              v-for="dk in ['全部', '已完成', '异常']"
                              :key="dk"
                              type="button"
                              :class="{ 'is-active': docStatusFilter === dk }"
                              @click="docStatusFilter = dk"
                            >{{ dk }}</button>
                          </div>
                          <span class="muted-xs">展示任务下钻文档切片与异常重试状态</span>
                        </div>

                        <table class="sub-doc-table">
                          <thead>
                            <tr>
                              <th style="width: 30%">档案键值 / 文档</th>
                              <th style="width: 10%">状态</th>
                              <th style="width: 12%">分块进度</th>
                              <th style="width: 14%">实体 / 关系</th>
                              <th>异常说明 / 操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr v-for="doc in filteredTaskDocs(task)" :key="doc.key">
                              <td>
                                <span class="mono muted-xs">{{ doc.key }}</span>
                                <div class="cell-strong">{{ doc.title }}</div>
                              </td>
                              <td><b :class="['status', doc.status === '已完成' ? 'is-done' : 'is-failed']">{{ doc.status }}</b></td>
                              <td class="mono">{{ doc.chunks }}</td>
                              <td class="mono">{{ doc.entities }} / {{ doc.relations }}</td>
                              <td>
                                <div class="doc-note-cell">
                                  <span :class="{ 'txt-err': doc.status === '异常' }">{{ doc.note }}</span>
                                  <button v-if="doc.status === '异常'" type="button" class="link-button is-warn" @click="retrySingleDoc(task, doc)">重试</button>
                                </div>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ================= 2–4. 实体栏目页（装备图鉴 / 空军基地 / 兵力编制） ================= -->
      <AdsbWorkspace v-else-if="active === 'adsb'" />

      <section v-else class="list-page">
        <!-- 成果详情 -->
        <div v-if="detailItem" class="detail-page" :style="{ '--tone': detailTone }">
          <div class="detail-bar">
            <button type="button" class="detail-back" @click="closeDetail">
              <IconGlyph :path="mdiArrowLeft" :size="15" />返回{{ section.title }}
            </button>
            <span class="detail-crumb">{{ section.title }} / {{ detailTypeLabel }}</span>
            <span v-if="detailIsEdited" class="edited-pill">已修订</span>
            <div class="detail-bar-right">
              <button type="button" class="ghost-button mini" @click="openRevision(detailItem, 'edit')">
                <IconGlyph :path="mdiPencilOutline" :size="13" />在线编辑
              </button>
              <button type="button" class="ghost-button mini" @click="openRevision(detailItem, 'history')">
                <IconGlyph :path="mdiHistory" :size="13" />修订历史
              </button>
            </div>
          </div>

          <div class="detail-scroll">
            <p v-if="detailFill.pct < 60" class="collect-hint">
              <IconGlyph :path="mdiAlertCircleOutline" :size="14" />
              <span>该成果仅完成基础信息入库，尚有 {{ detailFill.total - detailFill.filled }} / {{ detailFill.total }} 项成果字段待采集补全。</span>
            </p>

            <header class="detail-hero">
              <div class="detail-visual">
                <img v-if="detailImage" :src="detailImage.src" :alt="`${detailImage.title}，${detailImage.note}`" />
                <IconGlyph v-else :path="detailIcon" :size="54" class="visual-icon" />
                <span class="image-kind">{{ detailImage?.note || '资料示意' }}</span>
                <a v-if="detailImage" :href="detailImage.source" target="_blank" rel="noreferrer" :title="`${detailImage.author} · ${detailImage.license}`">图片来源与许可</a>
              </div>
              <div class="detail-heading">
                <span class="detail-type">{{ detailTypeLabel }}</span>
                <h2>{{ detailItem.name || detailItem.title }}</h2>
                <p>{{ detailSubtitle || '—' }}</p>
                <div class="detail-meta">
                  <span v-for="m in detailMeta" :key="m">{{ m }}</span>
                </div>
              </div>
              <div class="detail-score">
                <b>{{ detailFill.pct }}<small>%</small></b>
                <span>字段完整度</span>
                <div class="score-bar"><i :style="{ width: detailFill.pct + '%' }"></i></div>
                <em>{{ detailFill.filled }} / {{ detailFill.total }} 项已收录</em>
              </div>
            </header>

            <div class="detail-grid">
              <div class="detail-body">
                <section class="detail-block">
                  <h4>{{ summaryLabel }}</h4>
                  <p v-if="detailItem.summary" class="detail-summary">{{ detailItem.summary }}</p>
                  <p v-else class="detail-summary is-empty">该成果尚未收录概述文本。</p>
                </section>

                <section v-for="group in detailGroups" :key="group.name" class="detail-block">
                  <h4>{{ group.name }}</h4>

                  <AirbaseGeoMap
                    v-if="active === 'airbase' && group.name === '地理坐标'"
                    :name="detailItem.name"
                    :icao="detailItem.icao"
                    :lat="detailItem.lat"
                    :lon="detailItem.lon"
                    :elevation="detailItem.elevation"
                    :country="detailItem.country"
                    :nearby-bases="allAirbasesForMap"
                    @select-base="openDetail"
                  />

                  <dl class="field-list">
                    <div
                      v-for="row in group.rows"
                      :key="row.label"
                      class="field-row"
                      :class="{ 'is-empty': !row.value, 'is-wide': row.wide }"
                    >
                      <dt>{{ row.label }}</dt>
                      <dd :title="row.full">{{ row.value || '未收录' }}</dd>
                    </div>
                  </dl>

                </section>
              </div>

              <aside class="detail-side">
                <div v-if="detailFacts.length" class="side-card">
                  <h4>关键指标</h4>
                  <div v-for="fact in detailFacts" :key="fact.label" class="fact-line">
                    <span>{{ fact.label }}</span>
                    <b>{{ fact.value }}</b>
                  </div>
                </div>
                <div class="side-card">
                  <h4>档案信息</h4>
                  <div v-for="row in detailProfile" :key="row.label" class="fact-line">
                    <span>{{ row.label }}</span>
                    <b :class="{ mono: row.label === '记录编号' }" :title="row.value">{{ row.value }}</b>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>

        <!-- 列表/卡片工作台 -->
        <template v-else>
          <form class="toolbar" @submit.prevent="applyKeyword">
            <div class="keyword-box">
              <IconGlyph :path="mdiMagnify" :size="16" />
              <input v-model="keywordInput" type="search" :placeholder="section.searchPlaceholder" />
            </div>
            <span class="toolbar-divider"></span>
            <label v-for="field in filterFields" :key="field.key" class="toolbar-field">
              <span>{{ field.label }}</span>
              <select v-model="filters[field.key]">
                <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
              </select>
            </label>
            <button
              type="button"
              class="edited-filter-chip"
              :class="{ 'is-active': onlyEdited }"
              @click="onlyEdited = !onlyEdited"
            >仅看人工修订</button>
            <div class="toolbar-actions">
              <button type="submit" class="primary-button"><IconGlyph :path="mdiMagnify" :size="15" />查询</button>
              <button type="button" class="ghost-button" @click="resetFilters"><IconGlyph :path="mdiRefresh" :size="15" />重置</button>
            </div>
            <div class="toolbar-right">
              <div class="toolbar-meta">
                <span>实体记录共</span>
                <b>{{ filtered.length }}</b>
              </div>
              <div class="view-switch" role="group" aria-label="视图切换">
                <button
                  type="button"
                  :class="{ 'is-active': viewMode === 'grid' }"
                  title="卡片视图"
                  aria-label="切换为卡片视图"
                  @click="setView('grid')"
                ><IconGlyph :path="mdiViewGridOutline" :size="15" /></button>
                <button
                  type="button"
                  :class="{ 'is-active': viewMode === 'list' }"
                  title="列表视图"
                  aria-label="切换为列表视图"
                  @click="setView('list')"
                ><IconGlyph :path="mdiViewListOutline" :size="15" /></button>
              </div>
            </div>
          </form>

          <!-- 卡片视图（4 列 × 2 行，height: 310px） -->
          <div v-if="viewMode === 'grid'" class="card-grid">
            <article
              v-for="item in cards"
              :key="item.id"
              class="data-card"
              :class="{ 'is-edited': item.isEdited }"
              :style="{ '--tone': item.tone }"
              role="button"
              tabindex="0"
              :aria-label="`查看 ${item.title} 详情`"
              @click="openDetail(item.raw)"
              @keydown.enter.prevent="openDetail(item.raw)"
            >
              <div class="card-visual">
                <img v-if="item.image" :src="item.image.src" :alt="`${item.image.title}，${item.image.note}`" :title="`${item.image.title} · ${item.image.author} · ${item.image.license}`" loading="lazy" />
                <span v-else class="visual-mesh"></span>
                <IconGlyph v-if="!item.image" :path="item.icon" :size="44" class="visual-icon" />
                <b v-if="item.isEdited" class="visual-edited">已修订</b>
                <b v-if="item.tag" :class="['visual-tag', statusClass(item.tag)]">{{ item.tag }}</b>
                <span class="visual-code">{{ item.id }}</span>
              </div>
              <div class="card-content">
                <h3 :title="item.title">{{ item.title }}</h3>
                <p v-if="item.sub" class="card-sub" :title="item.sub">{{ item.sub }}</p>
                <div v-if="item.meta.length" class="card-meta">
                  <span v-for="m in item.meta" :key="m">{{ m }}</span>
                </div>
                <p class="card-desc">{{ item.desc }}</p>
                <div class="card-foot">
                  <span class="cf-left" :title="item.foot">{{ item.foot }}</span>
                  <div class="cf-right">
                    <time>{{ item.time }}</time>
                    <button type="button" class="card-edit-btn" @click.stop="openRevision(item.raw, 'edit')">编辑</button>
                  </div>
                </div>
              </div>
            </article>
            <p v-if="!cards.length" class="empty-hint">没有符合条件的记录，请调整筛选条件。</p>
          </div>

          <!-- 列表视图（3 列水平行，含已修订左侧青色强调边与编辑入口） -->
          <div v-else class="row-list">
            <article
              v-for="item in cards"
              :key="item.id"
              class="data-row"
              :class="{ 'is-edited': item.isEdited }"
              :style="{ '--tone': item.tone }"
              role="button"
              tabindex="0"
              :aria-label="`查看 ${item.title} 详情`"
              @click="openDetail(item.raw)"
              @keydown.enter.prevent="openDetail(item.raw)"
            >
              <div class="row-visual">
                <img v-if="item.image" :src="item.image.src" :alt="`${item.image.title}，${item.image.note}`" :title="`${item.image.title} · ${item.image.author} · ${item.image.license}`" loading="lazy" />
                <IconGlyph v-else :path="item.icon" :size="26" />
              </div>
              <div class="row-main">
                <div class="row-title">
                  <h3>{{ item.title }}</h3>
                  <span v-if="item.isEdited" class="edited-pill">已修订</span>
                  <b v-if="item.tag" :class="['status', statusClass(item.tag)]">{{ item.tag }}</b>
                </div>
                <p class="row-meta">
                  <span v-if="item.sub && item.sub !== item.id">{{ item.sub }}</span>
                  <span v-for="m in item.meta" :key="m">{{ m }}</span>
                </p>
                <p class="row-desc">{{ item.desc }}</p>
              </div>
              <div class="row-side">
                <div class="row-side-top">
                  <span class="row-code">{{ item.id }}</span>
                  <button type="button" class="card-edit-btn" @click.stop="openRevision(item.raw, 'edit')">编辑</button>
                </div>
                <span class="row-foot" :title="item.foot">{{ item.foot }}</span>
                <time>{{ item.time }}</time>
              </div>
            </article>
            <p v-if="!cards.length" class="empty-hint">没有符合条件的记录，请调整筛选条件。</p>
          </div>

          <!-- 分页底栏（对齐参考系统：页数摘要 + 每页条数 + 省略页码 + 跳页） -->
          <div class="pager">
            <span>共 <b>{{ filtered.length }}</b> 条 · 第 <b>{{ page }}</b> / <b>{{ totalPages }}</b> 页</span>
            <label class="pager-size">
              <span>每页</span>
              <select v-model="pageSizeChoice">
                <option :value="8">8 条</option>
                <option :value="12">12 条（默认）</option>
                <option :value="16">16 条</option>
                <option :value="24">24 条</option>
                <option :value="50">50 条</option>
              </select>
            </label>
            <div class="pager-buttons">
              <button type="button" :disabled="page <= 1" @click="goPage(page - 1)"><IconGlyph :path="mdiChevronLeft" :size="15" /></button>
              <template v-for="(n, idx) in pageNumbers" :key="`${n}-${idx}`">
                <span v-if="n === '…'" class="pager-ellipsis">…</span>
                <button
                  v-else
                  type="button"
                  :class="{ 'is-current': n === page }"
                  @click="goPage(n)"
                >{{ n }}</button>
              </template>
              <button type="button" :disabled="page >= totalPages" @click="goPage(page + 1)"><IconGlyph :path="mdiChevronRight" :size="15" /></button>
            </div>
            <form class="pager-jump" @submit.prevent="handleJumpPage">
              <span>跳至</span>
              <input v-model="jumpPageInput" type="number" min="1" :max="totalPages" :placeholder="String(page)" />
              <button type="submit">跳转</button>
            </form>
          </div>
        </template>
      </section>
    </div>

    <!-- 共享「在线编辑 / 修订历史」840px 大抽屉 -->
    <EntityRevisionDrawer
      :open="revisionDrawer.open"
      :initial-tab="revisionDrawer.tab"
      :section-key="revisionDrawer.sectionKey"
      :item="revisionTargetItem"
      :revisions="revisionTargetHistory"
      :is-edited="Boolean(revisionTargetItem && editedIdSet.has(revisionTargetItem.id))"
      @close="revisionDrawer.open = false"
      @save="handleSaveRevision"
      @restore="handleRestoreRevision"
    />

    <!-- 数据中心 5 类滑出抽屉 -->
    <DataCenterDrawers
      :drawer="drawer"
      :datasets="datasets"
      :mappings="ontologyMappings"
      :candidates="candidates"
      :import-history="importHistory"
      :extract-task="extractTask"
      :total-records="totalRecords"
      @close="closeDrawer"
      @save-mapping="handleSaveMapping"
      @start-extract="handleStartExtract"
      @toggle-reviewed="handleToggleReviewed"
      @mark-all-reviewed="handleMarkAllReviewed"
      @ignore-candidate="handleIgnoreCandidate"
      @adopt-source-attr="handleAdoptSourceAttr"
      @adopt-all-source="handleAdoptAllSource"
      @edit-candidate-attr="handleEditCandidateAttr"
      @commit-batch="handleCommitBatch"
      @jump-source="handleJumpSource"
      @submit-import="handleSubmitImport"
      @submit-export="handleSubmitExport"
    />
  </div>
</template>

<style scoped>
.osint-shell {
  --o-bg: #070f1b;
  --o-page: var(--bg);
  --o-card: #0c1828;
  --o-fill: #0b1727;
  --o-line: var(--line);
  --o-line-strong: #2a4764;
  --o-text: #f2f7ff;
  --o-text-sub: #c5d4e4;
  --o-muted: #a0b2c9;
  --o-dim: #8a9eb6;
  --o-accent: var(--blue-bright);
  --o-teal: #17c7bb;
  display: flex;
  height: 100dvh;
  overflow: hidden;
  background: var(--o-bg);
  color: var(--o-text);
  font-size: 13px;
}

/* ---------- 左侧竖导航 ---------- */
.osint-side {
  display: flex;
  flex: 0 0 78px;
  flex-direction: column;
  align-items: center;
  width: 78px;
  height: 100%;
  padding: 16px 7px 14px;
  border-right: 1px solid var(--o-line);
  background: var(--o-page);
  box-shadow: 12px 0 35px rgba(0, 0, 0, 0.18);
}
.osint-brand {
  display: grid;
  flex: 0 0 44px;
  width: 100%;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}
.osint-brand:focus-visible { outline: 2px solid var(--o-accent); outline-offset: 2px; }
.osint-brand img {
  display: block;
  object-fit: contain;
  filter: drop-shadow(0 0 8px rgba(36, 124, 255, 0.28));
}
.side-rule { width: 42px; height: 1px; margin: 14px 0 10px; background: var(--o-line-strong); }
.side-nav {
  display: flex;
  width: 100%;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  scrollbar-width: none;
}
.side-nav::-webkit-scrollbar { display: none; }
.nav-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 58px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 2px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}
.nav-item span { font-size: 12px; line-height: 1.2; text-align: center; }
.nav-item:hover { color: #e6eef7; background: rgba(100, 184, 255, 0.07); }
.nav-item.is-active {
  color: #dcecff;
  border-color: rgba(100, 184, 255, 0.34);
  background: rgba(100, 184, 255, 0.12);
}
.side-foot {
  display: flex;
  flex-shrink: 0;
  justify-content: center;
  margin-top: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--o-line);
}
.side-back {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition: border-color 0.2s ease, color 0.2s ease, background 0.2s ease;
}
.side-back:hover { border-color: var(--o-accent); color: var(--o-accent); background: rgba(100, 184, 255, 0.1); }

/* ---------- 主工作区 ---------- */
.osint-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  padding: 22px 24px 16px;
}

/* 通用按钮与面板 */
.panel {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 12px 14px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: var(--o-fill);
}
.panel-head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; }
.panel-head strong { font-weight: 500; color: var(--o-text); }
.panel-head em { margin-left: auto; font-style: normal; font-size: 12px; color: var(--o-dim); }
.panel-head-ops { display: flex; align-items: center; gap: 8px; }
.link-button {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--o-accent);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.link-button:hover:not(:disabled) { text-decoration: underline; }
.link-button:disabled { opacity: 0.4; cursor: not-allowed; color: var(--o-dim); }
.link-button.is-warn { color: #f0a13a; }
.link-button.is-teal { color: var(--o-teal); }
.link-disabled { font-size: 12px; color: var(--o-dim); }

.ghost-button, .primary-button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}
.ghost-button { border: 1px solid var(--o-line-strong); background: transparent; color: var(--o-text-sub); }
.ghost-button:hover:not(:disabled) { border-color: var(--o-accent); color: var(--o-accent); }
.primary-button { border: 1px solid var(--o-accent); background: var(--o-accent); color: #081525; font-weight: 600; }
.primary-button:hover:not(:disabled) { filter: brightness(1.08); }
.ghost-button:disabled, .primary-button:disabled { opacity: 0.4; cursor: not-allowed; }
.ghost-button.mini, .primary-button.mini { height: 26px; padding: 0 10px; font-size: 12px; }

.mono { font-family: Consolas, monospace; }
.muted-xs { font-size: 12px; color: var(--o-dim); }

/* ---------- 总览首页 ---------- */
.overview-page { flex: 1; min-height: 0; overflow-y: auto; }
.overview-page button:focus-visible { outline-offset: -2px; }
.home-inner { display: flex; flex-direction: column; gap: 16px; }
.home-hero {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  overflow: hidden;
  min-height: 160px;
  padding: 26px 30px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background:
    radial-gradient(110% 170% at 6% 0%, #153455 0%, transparent 68%),
    linear-gradient(108deg, #0b192b, #081420 75%);
}
.home-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(100, 184, 255, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(100, 184, 255, 0.07) 1px, transparent 1px);
  background-size: 34px 34px;
  mask-image: linear-gradient(100deg, #000 0%, rgba(0, 0, 0, 0.35) 60%, transparent 100%);
  pointer-events: none;
}
.home-hero::after {
  content: '';
  position: absolute;
  top: -90px;
  right: -70px;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(100, 184, 255, 0.15) 0%, transparent 66%);
  pointer-events: none;
}
.hero-text { position: relative; z-index: 1; }
.hero-text h1 { margin: 0 0 10px; font-size: clamp(26px, 2.15vw, 38px); line-height: 1.2; font-weight: 700; }
.hero-text p { margin: 0; font-size: 14px; line-height: 1.65; color: var(--o-muted); }
.hero-figures { position: relative; z-index: 1; display: flex; flex-shrink: 0; align-items: center; gap: 26px; }
.hero-figures div { display: flex; flex-direction: column; gap: 6px; }
.hero-figures b { font-family: Consolas, monospace; font-size: 32px; font-weight: 600; line-height: 1; color: var(--o-accent); }
.hero-figures span { font-size: 12px; color: var(--o-muted); }
.hero-figures i { width: 1px; height: 32px; background: var(--o-line-strong); }

.home-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 1.56fr);
  gap: 12px;
}
.feature-card {
  position: relative;
  display: flex;
  overflow: hidden;
  flex-direction: column;
  justify-content: center;
  padding: 28px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: radial-gradient(ellipse at top right, #112e4c, transparent 72%), var(--o-fill);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.25s ease;
}
.feature-card:hover { border-color: var(--line-bright); }
.feature-graphic { position: absolute; top: -40px; right: -54px; width: 260px; height: 260px; opacity: 0.76; }
.feature-body { position: relative; display: flex; flex-direction: column; gap: 8px; }
.feature-title { font-size: 22px; font-weight: 700; }
.feature-desc { max-width: 390px; font-size: 14px; line-height: 1.75; color: var(--o-muted); }
.feature-action { display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; font-size: 13px; color: var(--o-accent); }

.stat-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 18px 12px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: var(--o-fill);
  cursor: pointer;
  transition: border-color 0.25s ease, background 0.25s ease;
}
.stat-card:hover { border-color: var(--line-bright); background: var(--panel-hover); }
.stat-icon { display: grid; width: 36px; height: 36px; place-items: center; border: 1px solid rgba(173, 159, 238, 0.36); background: rgba(173, 159, 238, 0.12); color: #ad9fee; }
.stat-value { font-family: Consolas, monospace; font-size: 26px; font-weight: 500; line-height: 1.15; color: #dcebff; }
.stat-value small { margin-left: 4px; font-size: 12px; color: var(--o-muted); }
.stat-label { font-size: 14px; font-weight: 600; color: var(--o-text); }
.stat-note { font-size: 12px; color: var(--o-muted); text-align: center; }

.region-panel { display: flex; flex-shrink: 0; flex-direction: column; gap: 12px; }
.region-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; }
.region-head h2 { margin: 0; font-size: 18px; font-weight: 700; }
.region-head span { font-size: 12px; color: var(--o-dim); }
.region-head em { margin-left: auto; font-size: 12px; font-style: normal; color: var(--o-muted); }
.region-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 184px), 1fr)); gap: 12px; }
.region-card {
  display: flex;
  min-width: 0;
  min-height: 136px;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  padding: 15px 16px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: radial-gradient(ellipse at top right, rgba(36, 124, 255, 0.12), transparent 72%), var(--o-fill);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.region-card:hover { border-color: var(--line-bright); background-color: #10223a; }
.region-card-head { display: flex; min-width: 0; align-items: center; gap: 9px; }
.region-flag { display: block; flex: 0 0 auto; object-fit: contain; }
.region-card-head strong { font-size: 16px; line-height: 1.35; font-weight: 700; color: var(--o-text); }
.region-arrow { margin-left: auto; color: var(--o-dim); }
.region-card:hover .region-arrow, .region-card:focus-visible .region-arrow { color: var(--o-accent); }
.region-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding-top: 12px; border-top: 1px solid var(--o-line); }
.region-metric { display: grid; justify-items: center; gap: 4px; font-size: 12px; line-height: 1.25; color: var(--o-muted); }
.region-metric + .region-metric { border-left: 1px solid var(--o-line); }
.region-metric b { font-family: Consolas, monospace; font-size: 20px; line-height: 1; font-weight: 600; color: var(--o-accent); }
.region-metric.is-zero b { color: var(--o-dim); }

.asset-row { display: grid; flex-shrink: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.asset-card {
  display: flex;
  flex-direction: column;
  min-height: 86px;
  justify-content: center;
  gap: 8px;
  padding: 16px 20px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: var(--o-fill);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.25s ease;
}
.asset-card:hover { border-color: rgba(100, 184, 255, 0.45); }
.asset-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.asset-head strong { font-size: 15px; font-weight: 600; color: var(--o-text); }
.asset-head b { font-family: Consolas, monospace; font-size: 16px; font-weight: 500; color: var(--o-accent); }
.asset-head small { margin-left: 3px; font-size: 12px; color: var(--o-dim); }
.asset-desc { font-size: 12px; line-height: 1.7; color: var(--o-muted); }

/* ---------- 列表与卡片页 ---------- */
.list-page { display: flex; flex: 1; min-height: 0; flex-direction: column; }
.toolbar {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  align-items: center;
  gap: 8px 10px;
  margin: 0 0 12px;
  padding: 10px 14px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: var(--o-fill);
}
.keyword-box {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 288px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: rgba(6, 16, 28, 0.6);
  color: var(--o-dim);
}
.keyword-box:focus-within { border-color: var(--o-accent); }
.keyword-box input { width: 100%; border: 0; background: transparent; color: var(--o-text); font-size: 12px; outline: none; }
.keyword-box input::placeholder { color: var(--o-dim); }
.toolbar-divider { width: 1px; height: 18px; background: var(--o-line-strong); }
.toolbar-field { display: flex; align-items: center; gap: 6px; }
.toolbar-field > span { font-size: 12px; color: var(--o-muted); white-space: nowrap; }
.toolbar-field select {
  height: 30px;
  min-width: 96px;
  padding: 0 10px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background-color: #0b182a;
  color: var(--o-text-sub);
  font-size: 12px;
  cursor: pointer;
  outline: none;
}
.toolbar-field select:focus { border-color: var(--o-accent); }
.toolbar-field select option { background: #0d1a2c; color: var(--o-text); }
.edited-filter-chip {
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: rgba(6, 16, 28, 0.45);
  color: var(--o-muted);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.edited-filter-chip:hover { border-color: var(--o-teal); color: #6be7dd; }
.edited-filter-chip.is-active { border-color: var(--o-teal); background: rgba(23, 199, 187, 0.16); color: #6be7dd; }
.toolbar-actions { display: flex; gap: 8px; }
.toolbar-right { display: flex; align-items: center; gap: 12px; margin-left: auto; }
.toolbar-meta { display: flex; align-items: baseline; gap: 6px; font-size: 12px; color: var(--o-muted); white-space: nowrap; }
.toolbar-meta b { font-family: Consolas, monospace; font-size: 13px; color: var(--o-text); }

.view-switch { display: flex; gap: 2px; padding: 2px; border: 1px solid var(--o-line-strong); border-radius: 4px; background: rgba(6, 16, 28, 0.6); }
.view-switch button { display: grid; width: 26px; height: 24px; place-items: center; border: 0; border-radius: 3px; background: transparent; color: var(--o-dim); cursor: pointer; }
.view-switch button.is-active { background: rgba(100, 184, 255, 0.18); color: var(--o-accent); }

/* 卡片视图 */
.card-grid {
  display: grid;
  flex: 1;
  min-height: 0;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: min-content;
  gap: 12px;
  overflow-y: auto;
  padding: 0 2px 2px 0;
}
.data-card {
  display: flex;
  height: 310px;
  overflow: hidden;
  flex-direction: column;
  border: 1px solid var(--o-line);
  border-radius: 5px;
  background: var(--o-fill);
  cursor: pointer;
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.data-card.is-edited { border-color: rgba(23, 199, 187, 0.42); }
.data-card:hover { border-color: rgba(100, 184, 255, 0.48); transform: translateY(-2px); }
.card-visual {
  position: relative;
  display: grid;
  flex-shrink: 0;
  height: 138px;
  place-items: center;
  overflow: hidden;
  border-bottom: 1px solid var(--o-line);
  background:
    radial-gradient(96% 120% at 50% 4%, color-mix(in srgb, var(--tone) 22%, transparent) 0%, transparent 68%),
    linear-gradient(165deg, #10253a 0%, #0a1a2b 62%, #081524 100%);
}
.card-visual > img, .row-visual > img, .detail-visual > img { width: 100%; height: 100%; object-fit: cover; }
.card-visual > img { position: absolute; inset: 0; }
.card-visual::after, .detail-visual::after { position: absolute; z-index: 1; inset: 38% 0 0; background: linear-gradient(transparent, rgba(4, 12, 21, 0.82)); content: ''; pointer-events: none; }
.image-kind { position: absolute; z-index: 2; right: 8px; bottom: 7px; padding: 2px 6px; border: 1px solid rgba(154, 196, 232, 0.35); border-radius: 2px; background: rgba(4, 12, 21, 0.82); color: #d6e8f8; font-size: 12px; line-height: 1.4; }
.visual-edited, .visual-tag, .visual-code { z-index: 2; }
.visual-mesh {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(color-mix(in srgb, var(--tone) 9%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--tone) 9%, transparent) 1px, transparent 1px);
  background-size: 22px 22px;
  mask-image: radial-gradient(78% 78% at 50% 40%, #000 20%, transparent 100%);
}
.visual-icon { position: relative; color: var(--tone); opacity: 0.92; }
.visual-edited {
  position: absolute;
  top: 10px;
  left: 10px;
  padding: 1px 7px;
  border: 1px solid rgba(23, 199, 187, 0.55);
  border-radius: 2px;
  background: rgba(6, 22, 30, 0.86);
  color: #17c7bb;
  font-size: 12px;
  font-weight: 500;
}
.visual-tag {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 1px 7px;
  border: 1px solid currentColor;
  border-radius: 2px;
  background: rgba(6, 15, 26, 0.82);
  font-size: 12px;
  font-weight: 400;
}
.visual-tag.is-done { color: #5fe3a1; }
.visual-tag.is-running { color: #8dcbff; }
.visual-tag.is-muted { color: #9fb0c4; }
.visual-code {
  position: absolute;
  bottom: 8px;
  left: 10px;
  font-family: Consolas, monospace;
  font-size: 12px;
  color: rgba(226, 236, 245, 0.42);
}
.card-content { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 5px; padding: 11px 13px 10px; }
.card-content h3 {
  margin: 0;
  overflow: hidden;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--o-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.card-sub { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: Consolas, monospace; font-size: 12px; color: var(--o-dim); }
.card-meta { display: flex; flex-wrap: wrap; gap: 5px; }
.card-meta span { padding: 1px 6px; border-radius: 2px; background: rgba(100, 184, 255, 0.09); color: #9fc9ee; font-size: 12px; line-height: 1.55; }
.card-desc {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  color: var(--o-muted);
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 7px;
  border-top: 1px dashed var(--o-line);
  font-size: 12px;
  color: var(--o-dim);
}
.cf-left { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.cf-right { display: inline-flex; flex-shrink: 0; align-items: center; gap: 8px; }
.cf-right time { font-family: Consolas, monospace; }
.card-edit-btn {
  flex-shrink: 0;
  padding: 1px 7px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: transparent;
  color: var(--o-accent);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.card-edit-btn:hover { border-color: var(--o-accent); background: rgba(100, 184, 255, 0.14); }

/* 列表视图 */
.row-list { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 8px; overflow-y: auto; padding-right: 2px; }
.data-row {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: 108px minmax(0, 1fr) 232px;
  gap: 16px;
  align-items: center;
  padding: 10px 16px 10px 10px;
  border: 1px solid var(--o-line);
  border-left: 2px solid transparent;
  border-radius: 5px;
  background: var(--o-fill);
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.data-row.is-edited { border-left-color: var(--o-teal); }
.data-row:hover { border-left-color: var(--tone); background: #12233a; }
.row-visual {
  display: grid;
  height: 74px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
  border-radius: 4px;
  background: radial-gradient(120% 120% at 50% 0%, color-mix(in srgb, var(--tone) 20%, transparent) 0%, transparent 72%), #0b1a2b;
  color: var(--tone);
  overflow: hidden;
  position: relative;
}
.row-visual img { display: block; }
.row-main { display: flex; min-width: 0; flex-direction: column; gap: 4px; }
.row-title { display: flex; align-items: center; gap: 8px; min-width: 0; }
.row-title h3 { margin: 0; overflow: hidden; font-size: 14px; font-weight: 500; color: var(--o-text); white-space: nowrap; text-overflow: ellipsis; }
.edited-pill {
  flex-shrink: 0;
  padding: 1px 6px;
  border: 1px solid rgba(23, 199, 187, 0.45);
  border-radius: 2px;
  background: rgba(23, 199, 187, 0.14);
  color: #17c7bb;
  font-size: 12px;
  white-space: nowrap;
}
.row-meta { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; font-size: 12px; color: var(--o-muted); }
.row-meta span + span::before { content: '·'; margin-right: 8px; color: var(--o-dim); }
.row-desc { margin: 0; overflow: hidden; font-size: 12px; color: var(--o-muted); white-space: nowrap; text-overflow: ellipsis; }
.row-side {
  display: flex;
  min-width: 0;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  padding-left: 14px;
  border-left: 1px dashed var(--o-line);
  font-size: 12px;
  color: var(--o-muted);
}
.row-side-top { display: flex; width: 100%; min-width: 0; align-items: center; justify-content: flex-end; gap: 8px; }
.row-code { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: Consolas, monospace; font-size: 12px; color: var(--o-dim); }
.row-foot { max-width: 100%; overflow: hidden; color: var(--o-text-sub); white-space: nowrap; text-overflow: ellipsis; }
.row-side time { font-family: Consolas, monospace; color: var(--o-dim); }

/* 分页 */
.pager { display: flex; flex-wrap: wrap; flex-shrink: 0; align-items: center; gap: 12px; padding: 10px 2px 2px; font-size: 12px; color: var(--o-muted); }
.pager b { font-family: Consolas, monospace; color: var(--o-text); }
.pager-size { display: inline-flex; align-items: center; gap: 6px; }
.pager-size select {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: #0b182a;
  color: var(--o-text-sub);
  font-size: 12px;
}
.pager-buttons { display: flex; align-items: center; gap: 4px; margin-left: auto; }
.pager-buttons button {
  display: grid;
  min-width: 26px;
  height: 26px;
  place-items: center;
  padding: 0 6px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: transparent;
  color: var(--o-text-sub);
  font-size: 12px;
  cursor: pointer;
}
.pager-buttons button:hover:not(:disabled) { border-color: var(--o-accent); color: var(--o-accent); }
.pager-buttons button.is-current { border-color: var(--o-accent); background: rgba(100, 184, 255, 0.16); color: #dcecff; }
.pager-buttons button:disabled { opacity: 0.35; cursor: not-allowed; }
.pager-ellipsis { padding: 0 4px; color: var(--o-dim); }
.pager-jump { display: inline-flex; align-items: center; gap: 6px; }
.pager-jump input {
  width: 44px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: #0b182a;
  color: var(--o-text);
  font-family: Consolas, monospace;
  font-size: 12px;
  text-align: center;
}
.pager-jump button {
  height: 26px;
  padding: 0 9px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: transparent;
  color: var(--o-text-sub);
  font-size: 12px;
  cursor: pointer;
}
.pager-jump button:hover { border-color: var(--o-accent); color: var(--o-accent); }

/* ---------- 成果详情 ---------- */
.detail-page { display: flex; flex: 1; min-height: 0; flex-direction: column; }
.detail-bar { display: flex; flex-shrink: 0; align-items: center; gap: 10px; padding: 2px 2px 11px; }
.detail-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: transparent;
  color: var(--o-text-sub);
  font-size: 12px;
  cursor: pointer;
}
.detail-back:hover { border-color: var(--o-accent); color: var(--o-accent); }
.detail-crumb { font-size: 12px; color: var(--o-muted); }
.detail-bar-right { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.detail-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 0 4px 12px 2px; }

.collect-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 10px;
  padding: 9px 12px;
  border: 1px solid rgba(230, 176, 29, 0.28);
  border-radius: 4px;
  background: rgba(230, 176, 29, 0.08);
  color: #f4b65e;
  font-size: 12px;
  line-height: 1.65;
}
.collect-hint svg { flex-shrink: 0; margin-top: 2px; }

.detail-hero {
  position: relative;
  display: grid;
  overflow: hidden;
  grid-template-columns: 190px minmax(0, 1fr) 196px;
  gap: 22px;
  align-items: center;
  padding: 18px 22px;
  border: 1px solid var(--o-line);
  border-radius: 6px;
  background:
    radial-gradient(90% 160% at 0% 0%, color-mix(in srgb, var(--tone) 16%, transparent) 0%, transparent 62%),
    linear-gradient(118deg, #0c2136 0%, #0a1a2b 62%, #081624 100%);
}
.detail-visual {
  position: relative;
  display: grid;
  height: 138px;
  place-items: center;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--tone) 28%, transparent);
  border-radius: 5px;
  background: radial-gradient(120% 120% at 50% 0%, color-mix(in srgb, var(--tone) 20%, transparent) 0%, transparent 70%), #0a1828;
  color: var(--tone);
}
.detail-visual > img { position: absolute; inset: 0; }
.detail-visual a { position: absolute; z-index: 3; bottom: 7px; left: 8px; color: #e5f2ff; font-size: 12px; text-decoration: underline; text-underline-offset: 2px; }
.detail-heading { position: relative; min-width: 0; }
.detail-type {
  display: inline-block;
  padding: 1px 7px;
  border: 1px solid color-mix(in srgb, var(--tone) 42%, transparent);
  border-radius: 2px;
  color: color-mix(in srgb, var(--tone) 86%, #ffffff);
  font-size: 12px;
}
.detail-heading h2 { margin: 8px 0 4px; font-size: 19px; font-weight: 500; line-height: 1.35; color: #eaf4ff; }
.detail-heading p { margin: 0; overflow: hidden; font-size: 12px; color: var(--o-dim); white-space: nowrap; text-overflow: ellipsis; }
.detail-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.detail-meta span { padding: 1px 7px; border-radius: 2px; background: rgba(100, 184, 255, 0.1); color: #9fc9ee; font-size: 12px; line-height: 1.7; }
.detail-score { display: flex; flex-direction: column; gap: 5px; padding-left: 18px; border-left: 1px dashed var(--o-line-strong); }
.detail-score b { font-family: Consolas, monospace; font-size: 26px; font-weight: 500; line-height: 1; color: #7fc4ff; }
.detail-score b small { margin-left: 2px; font-size: 12px; color: var(--o-dim); }
.detail-score span { font-size: 12px; color: var(--o-muted); }
.score-bar { height: 3px; margin: 3px 0 2px; border-radius: 2px; background: rgba(100, 184, 255, 0.16); }
.score-bar i { display: block; height: 100%; border-radius: 2px; background: linear-gradient(90deg, #2f7fd0, #64b8ff); }
.detail-score em { font-style: normal; font-family: Consolas, monospace; font-size: 12px; color: var(--o-dim); }

.detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) 268px; gap: 12px; margin-top: 12px; align-items: start; }
.detail-body { min-width: 0; }
.detail-block { margin-bottom: 12px; padding: 12px 14px 12px; border: 1px solid var(--o-line); border-radius: 5px; background: var(--o-fill); }
.detail-block h4, .side-card h4 { display: flex; align-items: center; gap: 7px; margin: 0 0 9px; font-size: 12.5px; font-weight: 500; color: #cfe2f5; }
.detail-block h4::before, .side-card h4::before { content: ''; width: 3px; height: 12px; border-radius: 1px; background: var(--o-accent); }
.detail-summary { margin: 0; font-size: 12.5px; line-height: 1.9; color: #a7bdd4; }
.detail-summary.is-empty { color: var(--o-dim); }

.field-list {
  display: grid;
  overflow: hidden;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  margin: 0;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: var(--o-line);
}
.field-row { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 10px; align-items: start; padding: 7px 11px; background: #0d1d2f; }
.field-row dt { font-size: 12px; line-height: 1.6; color: var(--o-muted); }
.field-row dd { margin: 0; font-size: 12px; line-height: 1.6; color: var(--o-text); word-break: break-word; }
.field-row.is-empty dd { color: #46586d; }
.field-row.is-wide { grid-column: 1 / -1; }

.gallery-strip { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; margin-top: 10px; }
.gallery-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 82px;
  padding: 8px;
  border: 1px solid #1e3552;
  border-radius: 4px;
  background: linear-gradient(150deg, #0d2036, #081524);
  color: #7fc4ff;
  font-size: 12px;
}
.gallery-tile code { font-size: 12px; color: #5a6b80; }

.detail-side { display: flex; min-width: 0; flex-direction: column; gap: 12px; }
.side-card { padding: 12px 14px; border: 1px solid var(--o-line); border-radius: 5px; background: var(--o-fill); }
.fact-line { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 5px 0; border-bottom: 1px dashed rgba(26, 44, 68, 0.9); font-size: 12px; }
.fact-line:last-child { border-bottom: 0; }
.fact-line span { flex-shrink: 0; color: var(--o-muted); }
.fact-line b { max-width: 62%; overflow: hidden; color: var(--o-text); font-weight: 400; text-align: right; white-space: nowrap; text-overflow: ellipsis; }
.fact-line b.mono { font-family: Consolas, monospace; font-size: 12px; color: var(--o-text-sub); }

/* ---------- 数据中心 ---------- */
.data-page { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 12px; overflow-y: auto; }
.pipe-strip {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  padding: 12px 14px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(100, 184, 255, 0.08), rgba(16, 30, 49, 0.4) 42%);
}
.pipe-stat { display: flex; flex-direction: column; gap: 3px; padding: 0 14px; border-right: 1px solid var(--o-line); }
.pipe-stat:first-child { padding-left: 2px; }
.pipe-stat:last-child { border-right: 0; }
.pipe-stat-top { display: flex; align-items: baseline; gap: 10px; }
.pipe-stat-top span { font-size: 12px; color: var(--o-muted); }
.pipe-stat-top b { font-family: Consolas, monospace; font-size: 18px; font-weight: 500; color: var(--o-text); }
.pipe-stat.is-warn b { color: #f0a13a; }
.pipe-stat.is-alert b { color: #f32f60; }
.pipe-stat-sub { font-style: normal; font-size: 12px; color: var(--o-dim); }

.dc-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  padding: 8px 12px;
  border: 1px solid rgba(23, 199, 187, 0.42);
  border-radius: 4px;
  background: rgba(23, 199, 187, 0.1);
  color: #6be7dd;
  font-size: 12px;
}
.dc-banner button { border: 0; background: none; color: #dcecff; font-size: 12px; cursor: pointer; text-decoration: underline; }

.table-wrap { overflow-x: auto; border: 1px solid var(--o-line); border-radius: 4px; background: var(--o-fill); }
.osint-table { width: 100%; min-width: 960px; border-collapse: collapse; font-size: 12px; }
.osint-table thead th {
  height: 38px;
  padding: 0 12px;
  border-bottom: 1px solid var(--o-line-strong);
  background: #0d1b2e;
  color: var(--o-muted);
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
}
.osint-table tbody td { padding: 11px 12px; border-bottom: 1px solid rgba(26, 44, 68, 0.75); color: var(--o-text-sub); vertical-align: middle; }
.osint-table tbody tr:hover td { background: rgba(100, 184, 255, 0.04); }
.osint-table tbody tr:last-child td { border-bottom: 0; }
.cell-strong { color: var(--o-text) !important; font-weight: 500; white-space: nowrap; }

.count-cell { display: flex; flex-direction: column; gap: 4px; }
.count-top { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.count-top b { color: var(--o-text); font-size: 13px; }
.sync-pill { padding: 1px 6px; border-radius: 2px; font-size: 12px; white-space: nowrap; }
.sync-pill.is-pending { background: rgba(100, 184, 255, 0.16); color: #7fc4ff; border: 1px solid rgba(100, 184, 255, 0.35); }
.sync-pill.is-aligned { background: rgba(139, 156, 176, 0.14); color: #8b9cb0; }
.baseline-sub { font-size: 12px; color: var(--o-dim); white-space: nowrap; }

.ont-map-box {
  display: flex;
  min-width: 260px;
  flex-direction: column;
  gap: 4px;
  padding: 7px 10px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: rgba(8, 19, 34, 0.55);
}
.ont-summary { font-size: 12px; color: #dcecff; line-height: 1.5; }
.ont-bound { font-size: 12px; color: var(--o-accent); }

.pipe-cell { display: flex; flex-direction: column; gap: 4px; white-space: nowrap; }
.pipe-cell .status { align-self: flex-start; }
.pipe-hint { font-size: 12px; color: var(--o-dim); white-space: nowrap; }

.status { display: inline-block; padding: 1px 7px; border-radius: 2px; font-size: 12px; font-weight: 400; white-space: nowrap; }
.status.is-done { color: #5fe3a1; background: rgba(30, 187, 108, 0.14); }
.status.is-running { color: #64b8ff; background: rgba(100, 184, 255, 0.14); }
.status.is-warn { color: #f0a13a; background: rgba(240, 161, 58, 0.14); }
.status.is-failed { color: #ff6b8b; background: rgba(243, 47, 96, 0.14); }
.status.is-muted { color: var(--o-muted); background: rgba(139, 156, 176, 0.12); }

.row-actions { display: flex; flex-wrap: nowrap; align-items: center; gap: 10px; white-space: nowrap; }
.trigger-tag { display: inline-block; padding: 1px 6px; border-radius: 2px; font-size: 12px; white-space: nowrap; }
.trigger-tag.is-auto { color: var(--o-teal); background: rgba(23, 199, 187, 0.12); }
.trigger-tag.is-manual { color: var(--o-muted); background: rgba(139, 156, 176, 0.12); }

.task-tabs { display: inline-flex; gap: 4px; padding: 2px; border: 1px solid var(--o-line-strong); border-radius: 4px; background: #0a1525; }
.task-tabs button {
  height: 24px;
  padding: 0 9px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--o-muted);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}
.task-tabs button.is-active { background: rgba(100, 184, 255, 0.18); color: #eaf4ff; }
.task-tabs button span { margin-left: 3px; font-size: 12px; color: var(--o-accent); }

.progress-cell { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.progress-cell .thin-bar { width: 96px; flex-shrink: 0; }
.thin-bar { position: relative; height: 4px; overflow: hidden; border-radius: 2px; background: rgba(139, 156, 176, 0.22); }
.stage-bar i { position: absolute; top: 0; height: 100%; }
.thin-bar i.stage-extract { left: 0; background: var(--o-accent); }
.thin-bar i.stage-index { left: 70%; background: var(--o-teal); }
.progress-cell span { display: inline-flex; align-items: baseline; gap: 5px; font-family: Consolas, monospace; font-size: 12px; color: var(--o-muted); white-space: nowrap; }
.progress-cell em { font-style: normal; font-size: 12px; color: var(--o-dim); white-space: nowrap; }

/* 实时进度子面板 */
.result-row td { padding: 0 12px 12px; background: rgba(8, 19, 34, 0.65); }
.live-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid #1e3552;
  border-left: 2px solid var(--o-teal);
  border-radius: 4px;
  background: #0c1829;
}
.stage-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.stage-card { padding: 9px 10px; border: 1px solid #1a2c44; border-radius: 4px; background: #101e31; }
.stage-card.is-done { border-color: rgba(23, 199, 187, 0.35); }
.stage-card.is-active { border-color: rgba(100, 184, 255, 0.55); background: rgba(100, 184, 255, 0.08); }
.st-top { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
.st-idx { color: var(--o-accent); font-size: 12px; }
.stage-card.is-done .st-idx { color: var(--o-teal); }
.st-top b { font-size: 12px; font-weight: 500; color: #eaf4ff; }
.stage-card p { margin: 0; font-size: 12px; color: var(--o-muted); }

.telemetry-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
  padding: 8px 12px;
  border: 1px solid #1a2c44;
  border-radius: 4px;
  background: #0a1525;
}
.tele-item { display: inline-flex; align-items: baseline; gap: 6px; font-size: 12px; color: var(--o-muted); }
.tele-item b { color: #eaf4ff; font-size: 13px; }
.tele-item.is-bad b { color: #ff6b8b; }
.tele-formula { font-size: 12px; color: var(--o-teal); }
.tele-ops { display: flex; align-items: center; gap: 8px; margin-left: auto; }

.doc-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.sub-doc-table { width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #1a2c44; }
.sub-doc-table th { padding: 7px 10px; border-bottom: 1px solid #243b57; background: #0d1b2e; color: #8b9cb0; font-weight: 400; text-align: left; }
.sub-doc-table td { padding: 7px 10px; border-bottom: 1px solid rgba(26, 44, 68, 0.7); }
.doc-note-cell { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.txt-err { color: #ff7a9a; }
.empty-hint { margin: 0; padding: 40px 0; text-align: center; font-size: 12px; color: var(--o-dim); }

@media (max-width: 1400px) {
  .home-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1.36fr); }
  .keyword-box { width: 210px; }
  .detail-grid { grid-template-columns: minmax(0, 1fr) 248px; }
}
@media (max-width: 1024px) {
  .home-grid { grid-template-columns: minmax(0, 1fr); }
  .feature-card { min-height: 180px; }
  .card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pipe-strip { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .stage-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .detail-hero { grid-template-columns: 148px minmax(0, 1fr); }
  .detail-score { grid-column: 1 / -1; padding-left: 0; border-left: 0; border-top: 1px dashed var(--o-line-strong); padding-top: 10px; }
  .detail-grid { grid-template-columns: minmax(0, 1fr); }
  .field-list { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 680px) {
  .osint-side { flex-basis: 64px; width: 64px; padding-inline: 4px; }
  .osint-main { padding: 14px 12px 12px; }
  .home-hero { flex-direction: column; align-items: flex-start; gap: 16px; padding: 20px; }
  .hero-figures { gap: 16px; }
  .hero-figures b { font-size: 26px; }
  .feature-card { padding: 20px; }
  .region-head em { width: 100%; }
  .region-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 134px), 1fr)); gap: 10px; }
  .region-card { min-height: 124px; padding: 12px; }
  .region-card-head { gap: 8px; }
  .region-card-head strong { font-size: 14px; }
  .region-flag { width: 29px; height: 25px; }
  .region-arrow { display: none; }
  .asset-row { grid-template-columns: minmax(0, 1fr); }
}
</style>
