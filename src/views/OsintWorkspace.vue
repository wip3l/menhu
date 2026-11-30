<script setup>
// 开源情报分析系统 —— 本地原型
// 功能结构对齐「观衡 · 全球防务情报」，视觉体例对齐目标跟踪与分析系统（多源对象查看）。
// 纯前端静态演示：不发起任何外部请求。
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  mdiAccessPoint, mdiAccountGroupOutline, mdiAirplane, mdiAirport, mdiAlertCircleOutline, mdiArrowLeft,
  mdiCheck, mdiCheckAll, mdiChevronLeft, mdiChevronRight, mdiClose, mdiDatabaseOutline,
  mdiDownloadOutline, mdiFerry, mdiMagnify, mdiPlus, mdiRadar, mdiRefresh, mdiRobotOutline,
  mdiRocketLaunch, mdiTank, mdiViewGridOutline, mdiViewListOutline,
} from '@mdi/js'
import IconGlyph from '../components/IconGlyph.vue'
import OsintAssistant from '../components/OsintAssistant.vue'
import {
  OSINT_CANDIDATES, OSINT_DATASET_MAP, OSINT_DATASETS, OSINT_NAV, OSINT_OVERVIEW, OSINT_SECTIONS, OSINT_TASKS,
  REGION, REGION_STATS, SUMMARY_LABEL, datasetCandidates, fieldValue, schemaOf,
} from '../osint/data'

const emit = defineEmits(['back'])

const nav = OSINT_NAV
const BASE_HASH = '#/systems/osint'

// 栏目与详情状态落在 hash query 上（#/systems/osint?tab=equipment&id=EQ-xxx），刷新与前进/后退都能还原
function readQuery() {
  const hash = window.location.hash
  return new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '')
}
function readTab() {
  const tab = readQuery().get('tab')
  return nav.some((item) => item.key === tab) ? tab : 'overview'
}
const active = ref(readTab())
const detailId = ref(readQuery().get('id') || '')
const keywordInput = ref('')
const keyword = ref('')
const filters = ref({})
const page = ref(1)
// 卡片视图一屏 4 列 × 2 行；列表视图一屏 7 行
const PAGE_SIZE_CARD = 8
const PAGE_SIZE_ROW = 7

// 视图模式（卡片 / 列表），与原系统一致，选择结果记在本地
const VIEW_KEY = 'osint:view-mode'
const viewMode = ref(window.localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid')
function setView(mode) {
  if (viewMode.value === mode) return
  viewMode.value = mode
  window.localStorage.setItem(VIEW_KEY, mode)
  page.value = 1
}

// ---------- 3.1.2 开源数据管理：五类内置模板手动录入 ----------
const MANUAL_KEY = 'ew_osint_manual_entries_v1'
function loadManualEntries() {
  try {
    const raw = window.localStorage.getItem(MANUAL_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (parsed && typeof parsed === 'object') {
      return {
        equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
        airbase: Array.isArray(parsed.airbase) ? parsed.airbase : [],
        forces: Array.isArray(parsed.forces) ? parsed.forces : [],
      }
    }
  } catch { /* ignore */ }
  return { equipment: [], airbase: [], forces: [] }
}
const manualEntries = ref(loadManualEntries())
const saveManualEntries = () => {
  try { window.localStorage.setItem(MANUAL_KEY, JSON.stringify(manualEntries.value)) } catch { /* ignore */ }
}

const MANUAL_TEMPLATES = [
  { key: 'airforce', label: '空军基本信息', targetTab: 'forces', desc: '对手国家空军总体概况、司令部与机队力量' },
  { key: 'airbase', label: '空军基地信息', targetTab: 'airbase', desc: '基地坐标、ICAO、跑道参数与驻训部署' },
  { key: 'squadron', label: '空军编队信息', targetTab: 'forces', desc: '中队/联队建制、隶属关系与主力机型' },
  { key: 'aircraft', label: '飞机平台信息', targetTab: 'equipment', desc: '作战飞机/预警机/无人机性能与载荷配置' },
  { key: 'payload', label: '载荷装备信息', targetTab: 'equipment', desc: '机载雷达、通信设备或机载导弹指纹参数' },
]
const manualModalOpen = ref(false)
const manualTemplate = ref('aircraft')
const manualNotice = ref('')
const manualForm = reactive({
  name: '',
  nameEn: '',
  country: '摩洛哥',
  origin: '美国',
  payloadCategory: '雷达',
  manufacturer: '',
  icao: '',
  baseType: '主作战基地',
  lon: '-5.52',
  lat: '33.88',
  runway: '主跑道 3000m × 45m 沥青道面',
  parent: '摩洛哥皇家空军',
  deployBase: '梅克内斯-巴萨廷空军基地',
  mainModel: 'F-16V Block 70/72',
  combatRadius: '1360 km',
  maxSpeed: '2120 km/h',
  ceiling: '15240 m',
  freqRange: '8.5 ~ 10.5 GHz (X波段)',
  detectRange: '185 km',
  ownerPlatform: 'F-16V Block 70/72',
  summary: '',
})

function openManualModal(defaultTpl = '') {
  if (defaultTpl) manualTemplate.value = defaultTpl
  else if (active.value === 'airbase') manualTemplate.value = 'airbase'
  else if (active.value === 'forces') manualTemplate.value = 'squadron'
  else manualTemplate.value = 'aircraft'
  manualForm.name = ''
  manualForm.nameEn = ''
  manualForm.summary = ''
  manualNotice.value = ''
  manualModalOpen.value = true
}

function submitManualEntry() {
  const name = manualForm.name.trim()
  if (!name) {
    manualNotice.value = '请填写条目名称'
    return
  }
  const tpl = MANUAL_TEMPLATES.find((t) => t.key === manualTemplate.value) || MANUAL_TEMPLATES[0]
  const today = new Date().toISOString().slice(0, 10)
  const suffix = Date.now().toString().slice(-6)

  if (tpl.key === 'airbase') {
    const entry = {
      id: `BASE-MANUAL-${suffix}`,
      name,
      icao: manualForm.icao.trim() || `GM${suffix.slice(0, 2)}`,
      country: manualForm.country,
      service: '空军',
      type: manualForm.baseType || '空军基地',
      runway: manualForm.runway,
      summary: manualForm.summary.trim() || `${manualForm.country}${manualForm.baseType}，手动按模板录入的开源基地档案。`,
      updated: today,
      fields: {
        基本信息: manualForm.summary.trim() || `${name}，隶属${manualForm.country}空军。`,
        类型: manualForm.baseType,
        经度: manualForm.lon,
        纬度: manualForm.lat,
        海拔: '420 m',
        军事背景: '前沿空防与战备驻训基地',
        基地编队: manualForm.parent,
        部署装备: manualForm.mainModel,
        跑道参数: manualForm.runway,
      },
    }
    manualEntries.value.airbase = [entry, ...manualEntries.value.airbase]
  } else if (tpl.key === 'airforce' || tpl.key === 'squadron') {
    const isAirforce = tpl.key === 'airforce'
    const entry = {
      id: `${isAirforce ? 'BRANCH' : 'UNIT'}-MANUAL-${suffix}`,
      name,
      country: manualForm.country,
      service: '空军',
      echelon: isAirforce ? '空军基本建制' : '飞行中队/联队',
      parent: isAirforce ? `${manualForm.country}国防部` : manualForm.parent,
      summary: manualForm.summary.trim() || `${manualForm.country}${name}，主力装备 ${manualForm.mainModel}。`,
      updated: today,
      fields: {
        编队名称: name,
        编队历史: '手动模板录入开源建制档案',
        编队作战任务: isAirforce ? '国土防空、对地突击与边境侦察' : '边境巡逻、截击与电子对抗支援',
        所属联队: isAirforce ? '最高空军司令部' : manualForm.parent,
        部署基地: manualForm.deployBase,
        编队装备部署: manualForm.mainModel,
        主力机型: manualForm.mainModel,
        战术任务: '制空与侦察巡逻',
        支援系统: '地面防空雷达网与战术数据链',
      },
    }
    manualEntries.value.forces = [entry, ...manualEntries.value.forces]
  } else {
    const isPayload = tpl.key === 'payload'
    const category = isPayload ? manualForm.payloadCategory : '飞机平台'
    const entry = {
      id: `EQ-MANUAL-${suffix}`,
      name,
      nameEn: manualForm.nameEn.trim() || name,
      category,
      country: manualForm.country,
      operators: [manualForm.country],
      origin: manualForm.origin,
      techFamily: manualForm.origin === '美国' ? '美系' : manualForm.origin === '法国' ? '法系' : manualForm.origin === '以色列' ? '以系' : '其他',
      manufacturer: manualForm.manufacturer.trim() || '公开资料录入',
      status: '现役',
      summary: manualForm.summary.trim() || `${manualForm.country}现役${category}，按 3.1.2 内置模板录入。`,
      updated: today,
      fields: isPayload
        ? {
            所属平台: manualForm.ownerPlatform,
            平台型号: manualForm.ownerPlatform,
            雷达用途: '目标搜索与火控跟踪',
            工作波段: manualForm.freqRange,
            工作频率上限: manualForm.freqRange,
            最大作用距离: manualForm.detectRange,
            通信距离: manualForm.detectRange,
            最大射程: manualForm.detectRange,
          }
        : {
            飞行员数量: '1~2 人',
            服役年: '2024',
            最大时速: manualForm.maxSpeed,
            实用升限: manualForm.ceiling,
            活动半径: manualForm.combatRadius,
            基地装配: manualForm.deployBase,
          },
    }
    manualEntries.value.equipment = [entry, ...manualEntries.value.equipment]
  }

  saveManualEntries()
  manualModalOpen.value = false
  switchSection(tpl.targetTab)
  openDetail((manualEntries.value[tpl.targetTab] || [])[0])
}

const section = computed(() => OSINT_SECTIONS[active.value] || null)
const sectionItems = computed(() => {
  if (!section.value) return []
  const extras = manualEntries.value[active.value] || []
  return [...extras, ...section.value.items]
})
const filterFields = computed(() => section.value?.filters || [])

const filtered = computed(() => {
  if (!section.value) return []
  const kw = keyword.value.trim()
  return sectionItems.value.filter((item) => {
    for (const field of filterFields.value) {
      const picked = filters.value[field.key]
      if (!picked || picked === '全部') continue
      // 兼容多值字段（如服役国 operators 是一型装备对应多个使用国）
      const raw = item[field.key]
      const values = Array.isArray(raw) ? raw : [raw]
      if (!values.includes(picked)) return false
    }
    if (!kw) return true
    const pool = [
      item.title, item.name, item.nameEn, item.summary, item.spec, item.unit, item.equipment,
      item.source, item.country, item.origin, item.techFamily, item.manufacturer, item.developer, item.iso,
      item.category, item.product, item.publisher,
      ...(item.tags || []),
    ].filter(Boolean).join(' ')
    return pool.includes(kw)
  })
})
const pageSize = computed(() => (viewMode.value === 'grid' ? PAGE_SIZE_CARD : PAGE_SIZE_ROW))
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize.value)))
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

function resetFilters() {
  filters.value = {}
  keywordInput.value = ''
  keyword.value = ''
  page.value = 1
}
function syncTab() {
  const params = new URLSearchParams()
  if (active.value !== 'overview') params.set('tab', active.value)
  if (detailId.value) params.set('id', detailId.value)
  const query = params.toString()
  const next = query ? `${BASE_HASH}?${query}` : BASE_HASH
  if (window.location.hash !== next) window.history.replaceState(null, '', next)
}
function switchSection(key) {
  if (active.value === key && !detailId.value) return
  active.value = key
  detailId.value = ''
  resetFilters()
  syncTab()
}
function applyKeyword() {
  keyword.value = keywordInput.value
  page.value = 1
}
function goPage(target) {
  page.value = Math.min(totalPages.value, Math.max(1, target))
}
watch([filters, keyword], () => {
  page.value = 1
  detailId.value = ''
}, { deep: true })

// 浏览器前进/后退时按 hash 回填栏目与详情
function onHashSync() {
  const tab = readTab()
  if (tab !== active.value) {
    active.value = tab
    resetFilters()
  }
  detailId.value = readQuery().get('id') || ''
}
onMounted(() => {
  syncTab()
  window.addEventListener('hashchange', onHashSync)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', onHashSync)
  window.clearInterval(extractTimer)
})

// 可信度 / 健康度 / 热度的统一配色与体例
function scoreColor(value) {
  if (value >= 80) return '#1ebb6c'
  if (value >= 60) return '#e6b01d'
  if (value >= 40) return '#f0883e'
  return '#f32f60'
}
function statusClass(text) {
  if (['现役', '已完成'].includes(text)) return 'is-done'
  if (['试飞中', '研制中', '修订中', '进行中', '草案'].includes(text)) return 'is-running'
  return 'is-muted'
}

// 视觉块图标：装备按成果类型区分，其余栏目用栏目图标
const CATEGORY_ICON = {
  飞机平台: mdiAirplane,
  雷达: mdiRadar,
  通信设备: mdiAccessPoint,
  导弹: mdiRocketLaunch,
}
const SECTION_ICON = {
  airbase: mdiAirport,
  forces: mdiAccountGroupOutline,
}
const CATEGORY_TONE = {
  飞机平台: '#64b8ff',
  雷达: '#17c7bb',
  通信设备: '#aa87f5',
  导弹: '#f0883e',
}
const SERVICE_ICON = {
  陆军: mdiTank,
  海军: mdiFerry,
  空军: mdiAirplane,
  防空兵: mdiRadar,
  火箭军: mdiRocketLaunch,
  战略部队: mdiRocketLaunch,
}
const SERVICE_TONE = {
  陆军: '#8fbf6a',
  海军: '#17c7bb',
  空军: '#64b8ff',
  防空兵: '#e6b01d',
  火箭军: '#f0883e',
  战略部队: '#f0883e',
}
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
// 把条目按栏目 card 配置归一化，卡片与列表两种视图共用
function present(item) {
  const cfg = section.value?.card || {}
  const pick = (key) => (key ? item[key] : '')
  const title = pick(cfg.title)
  const sub = pick(cfg.sub)
  const footRaw = pick(cfg.foot) || item.country || ''
  const footText = Array.isArray(footRaw) ? footRaw.join(' · ') : footRaw
  return {
    id: item.id,
    title,
    sub: sub && sub !== title ? sub : '',
    meta: (cfg.meta || []).map(pick).filter(Boolean),
    desc: pick(cfg.desc),
    tag: pick(cfg.tag),
    // footPrefix 给关键字段加标签，避免卡片底部孤零零一个地名被误读成原产国
    foot: footText && cfg.footPrefix ? `${cfg.footPrefix} ${footText}` : footText,
    time: pick(cfg.time),
    icon: iconFor(item),
    tone: toneFor(item),
  }
}
const cards = computed(() => paged.value.map(present))

// ---------- 详情：按 3.2.2.4 字段规范展开 ----------
const detailItem = computed(() => {
  if (!detailId.value || !section.value) return null
  return sectionItems.value.find((item) => item.id === detailId.value) || null
})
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
  // 头部徽标只放「哪国造 / 哪套体系 / 什么状态」；使用国在右侧档案信息里单独标注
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
  if (en && en !== item.name && en !== item.title) return en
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
  '文献标题', '编队名称', '跑道参数', '编队历史', '编队作战任务', '编队装备部署',
])
const detailFactsAll = computed(() => detailRows.value
  .filter((row) => row.value && !LONG_FIELD.has(row.label)))
const detailTone = computed(() => (detailItem.value ? toneFor(detailItem.value) : '#64b8ff'))
const detailIcon = computed(() => (detailItem.value ? iconFor(detailItem.value) : mdiDatabaseOutline))
const detailTag = computed(() => {
  const item = detailItem.value
  if (!item) return ''
  if (active.value === 'equipment') return item.status
  if (active.value === 'airbase') return item.type
  if (active.value === 'forces') return item.status
  return item.status
})
// 右侧档案信息：把条目自身的元信息集中展示，字段表之外不重复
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
  push('更新时间', item.updated)
  return rows
})
// 关键指标不重复展示"档案信息"里已有的项
const detailFacts = computed(() => {
  const used = new Set(detailProfile.value.map((row) => row.label))
  return detailFactsAll.value.filter((row) => !used.has(row.label)).slice(0, 4)
})

// 从国别覆盖卡直接跳到该国的空军基地
function openCountry(row) {
  active.value = 'airbase'
  detailId.value = ''
  resetFilters()
  filters.value = { country: row.name }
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

// ---------- 总览：数字全部取自各栏目实际条目，不写死 ----------
const OV = OSINT_OVERVIEW
const countOf = (key) => {
  if (key === 'region') return REGION.countries.length
  if (key === 'data') return OSINT_DATASETS.length
  return OSINT_SECTIONS[key]?.items.length || 0
}
const homeStats = OV.stats.map((item) => ({
  ...item,
  value: countOf(item.key),
  icon: item.key === 'region'
    ? mdiAirport
    : OSINT_NAV.find((entry) => entry.key === item.key)?.icon,
}))
// 国别覆盖：总览里直观呈现「七国 × 三类成果」的入库情况
const regionRows = REGION_STATS
const regionTotals = regionRows.reduce((acc, row) => ({
  equipment: acc.equipment + row.equipment,
  airbase: acc.airbase + row.airbase,
  forces: acc.forces + row.forces,
}), { equipment: 0, airbase: 0, forces: 0 })
const totalRecords = homeStats.reduce((sum, item) => sum + (item.key === 'region' ? 0 : item.value), 0)
const homeAssets = OV.assets.map((item) => ({
  ...item,
  value: item.key === 'dataset' ? OSINT_DATASETS.length : OSINT_TASKS.length,
  unit: item.key === 'dataset' ? '个数据集' : '条交换任务',
}))

// ---------- 数据中心：知识化管道（智能抽取 → 质量闸门 → 知识库） ----------
// 演示态：本地副本，可点击推进状态，刷新后回到初始数据
const datasets = ref(OSINT_DATASETS.map((row) => ({ ...row, pipeline: { ...row.pipeline } })))
const taskRows = ref(OSINT_TASKS.map((row) => ({ ...row })))
const candidates = ref(OSINT_CANDIDATES.map((row) => ({ ...row })))
const expandedTask = ref('')

const pipeStats = computed(() => {
  const objects = datasets.value.reduce((sum, row) => sum + row.pipeline.objects, 0)
  const relations = datasets.value.reduce((sum, row) => sum + row.pipeline.relations, 0)
  const pending = datasets.value.reduce((sum, row) => sum + row.pipeline.pending, 0)
  const covered = datasets.value.filter((row) => row.pipeline.state === 'indexed').length
  const errors = datasets.value.filter((row) => row.pipeline.state === 'error').length
  return [
    { key: 'objects', label: '已入库对象', value: objects },
    { key: 'relations', label: '关系', value: relations },
    { key: 'pending', label: '待确认候选', value: pending, tone: pending ? 'warn' : '' },
    { key: 'covered', label: '已覆盖数据集', value: `${covered} / ${datasets.value.length}` },
    { key: 'error', label: '异常待处理', value: errors, tone: errors ? 'alert' : '' },
  ]
})

// ---------- 智能助手：把当前工作台的数据作为问答上下文传入面板 ----------
const assistantOpen = ref(false)
const assistantContext = computed(() => ({
  datasets: datasets.value,
  tasks: taskRows.value,
  candidates: candidates.value,
  pipeStats: pipeStats.value,
  regionRows,
  totalRecords,
}))

const STATE_TEXT = { none: '未抽取', running: '抽取中', pending: '待确认', indexed: '已入库', error: '抽取异常' }
const STATE_TONE = { none: 'is-muted', running: 'is-running', pending: 'is-warn', indexed: 'is-done', error: 'is-failed' }
const stateText = (row) => (row.pipeline.state === 'running'
  ? `抽取中 ${row.pipeline.progress || 0}%`
  : row.pipeline.state === 'pending'
    ? `待确认 ${row.pipeline.pending}`
    : row.pipeline.state === 'indexed' ? `已入库 ${row.pipeline.objects}` : STATE_TEXT[row.pipeline.state])
const stateTone = (row) => STATE_TONE[row.pipeline.state] || 'is-muted'
function stateHint(row) {
  const p = row.pipeline
  if (p.state === 'indexed') return `对象 ${p.objects} · 关系 ${p.relations}`
  if (p.state === 'pending') return `已确认 ${p.objects} · 待确认 ${p.pending}`
  if (p.state === 'running') return p.batch ? `批次 ${p.batch}` : '正在写入候选'
  if (p.state === 'error') return p.error || '上次执行中断'
  return '尚未进入知识库'
}

const mapOf = (row) => OSINT_DATASET_MAP[row.id] || OSINT_DATASET_MAP['DS-01']

// 抽取抽屉：1 范围 → 2 映射 → 3 执行与结果（结果由人工确认入库）
const drawer = ref(null)
const step = ref(1)
const scope = ref('incremental')
const extractTaskId = ref('')
const extractTask = computed(() => taskRows.value.find((task) => task.id === extractTaskId.value) || null)
let extractTimer = null

const drawerDataset = computed(() => datasets.value.find((row) => row.id === drawer.value?.datasetId) || null)
const drawerMap = computed(() => (drawerDataset.value ? mapOf(drawerDataset.value) : null))
const estimate = computed(() => {
  const row = drawerDataset.value
  if (!row) return '—'
  const rows = scope.value === 'incremental' ? Math.max(1, Math.round(row.rows * 0.4)) : row.rows
  return `${rows} 对象 · ${rows * 3} 关系 · 约 ${Math.max(1, Math.round(rows / 30))} 分钟`
})
const extracting = computed(() => extractTask.value?.status === '进行中')

function openExtract(row) {
  drawer.value = { mode: 'extract', datasetId: row.id }
  step.value = 1
  extractTaskId.value = ''
  scope.value = row.pipeline.state === 'none' ? 'full' : 'incremental'
}
function openCandidates(row) {
  drawer.value = { mode: 'candidates', datasetId: row.id }
}
function closeDrawer() {
  drawer.value = null
  step.value = 1
  extractTaskId.value = ''
}
function nextStep() {
  if (step.value === 1) {
    step.value = 2
    return
  }
  startExtract()
}

function startExtract() {
  const row = drawerDataset.value
  if (!row) return
  const target = scope.value === 'incremental' ? Math.max(1, Math.round(row.rows * 0.4)) : row.rows
  const seq = String(taskRows.value.length + 12).padStart(3, '0')
  const task = {
    id: `EX-20261104-${seq}`, type: '抽取', dataset: row.name, trigger: '手动',
    status: '进行中', progress: 0, stage: '抽取', size: `${target} 条`,
    time: '2026-11-04 09:2' + (taskRows.value.length % 10), result: null,
  }
  taskRows.value.unshift(task)
  extractTaskId.value = task.id
  step.value = 3
  row.pipeline = { ...row.pipeline, state: 'running', progress: 0 }
  window.clearInterval(extractTimer)
  extractTimer = window.setInterval(() => {
    const live = taskRows.value.find((item) => item.id === task.id)
    if (!live) return
    live.progress = Math.min(100, live.progress + 7)
    live.stage = live.progress < 70 ? '抽取' : '校验'
    const current = datasets.value.find((item) => item.id === row.id)
    if (current) current.pipeline = { ...current.pipeline, state: 'running', progress: live.progress }
    if (live.progress >= 100) {
      window.clearInterval(extractTimer)
      const batch = `KB-20261104-${seq}`
      const produced = datasetCandidates(row.id, Math.min(target, 6), live.id)
      live.status = '已完成'
      live.stage = '完成'
      live.result = {
        batch, extracted: produced.length, created: 0, updated: 0, skipped: 0, pending: produced.length,
      }
      candidates.value = [...produced, ...candidates.value]
      const current2 = datasets.value.find((item) => item.id === row.id)
      if (current2) {
        current2.pipeline = {
          ...current2.pipeline,
          state: 'pending',
          lastRun: '2026-11-04 09:2' + (taskRows.value.length % 10),
          pending: current2.pipeline.pending + produced.length,
          batch,
        }
      }
    }
  }, 300)
}

function toggleTask(task) {
  expandedTask.value = expandedTask.value === task.id ? '' : task.id
}

// 人工确认：通过即补入对象库并建立关系，忽略则丢弃，处理完转为已入库
const drawerCandidates = computed(() => candidates.value.filter((item) => item.datasetId === drawer.value?.datasetId))
function syncTaskResult(taskId, field) {
  const task = taskRows.value.find((entry) => entry.id === taskId)
  if (!task?.result) return
  if (field === 'created') task.result.created += 1
  if (field === 'skipped') task.result.skipped += 1
  task.result.pending = Math.max(0, task.result.pending - 1)
}
function approveCandidate(item) {
  const row = datasets.value.find((entry) => entry.id === item.datasetId)
  candidates.value = candidates.value.filter((entry) => entry.id !== item.id)
  if (!row) return
  row.pipeline = {
    ...row.pipeline,
    objects: row.pipeline.objects + 1,
    relations: row.pipeline.relations + 2,
    pending: Math.max(0, row.pipeline.pending - 1),
  }
  row.pipeline.state = row.pipeline.pending ? 'pending' : 'indexed'
  syncTaskResult(item.taskId, 'created')
}
function ignoreCandidate(item) {
  const row = datasets.value.find((entry) => entry.id === item.datasetId)
  candidates.value = candidates.value.filter((entry) => entry.id !== item.id)
  if (!row) return
  row.pipeline = { ...row.pipeline, pending: Math.max(0, row.pipeline.pending - 1) }
  row.pipeline.state = row.pipeline.pending ? 'pending' : 'indexed'
  syncTaskResult(item.taskId, 'skipped')
}
function approveAll() {
  drawerCandidates.value.slice().forEach((item) => approveCandidate(item))
}

</script>

<template>
  <div class="osint-shell">
    <aside class="osint-side">
      <div class="osint-brand" title="开源情报分析系统">
        <span class="brand-dot"></span>
      </div>
      <div class="side-rule"></div>
      <nav class="side-nav" aria-label="开源情报分析系统模块">
        <button
          v-for="item in nav"
          :key="item.key"
          type="button"
          class="nav-item"
          :class="{ 'is-active': active === item.key }"
          :title="item.label"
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
      <!-- 顶栏动作区：五类内置模板手动录入 + 智能助手入口 -->
      <div class="osint-topbar">
        <button
          type="button"
          class="manual-entry-btn"
          title="基于五类内置模板手动录入开源情报（空军/基地/编队/飞机/载荷）"
          @click="openManualModal()"
        >
          <IconGlyph :path="mdiPlus" :size="15" />
          <span>模板录入</span>
        </button>
        <button
          type="button"
          class="assistant-entry"
          :class="{ 'is-active': assistantOpen }"
          :aria-pressed="assistantOpen"
          :title="assistantOpen ? '收起智能助手' : '打开智能助手'"
          @click="assistantOpen = !assistantOpen"
        >
          <IconGlyph :path="mdiRobotOutline" :size="16" />
          <span>智能助手</span>
        </button>
      </div>

      <!-- ================= 情报总览 ================= -->
      <section v-if="active === 'overview'" class="overview-page">
        <div class="home-inner">
        <header class="home-hero">
          <div class="hero-text">
            <span class="hero-kicker">{{ OV.hero.kicker }}</span>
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
              <b>{{ nav.length }}</b>
              <span>个功能模块</span>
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
            <span class="feature-tag">STRUCTURED ARCHIVE</span>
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

          <div class="total-card">
            <div><b>{{ nav.length }}</b><span>功能模块</span></div>
            <div><b>{{ totalRecords }}</b><span>情报成果</span></div>
          </div>
        </div>

        <div class="region-panel">
          <div class="region-head">
            <strong>国别覆盖</strong>
            <span>七国（地区）· 装备 / 基地 / 编制 入库条数</span>
            <em>合计 {{ regionTotals.equipment }} · {{ regionTotals.airbase }} · {{ regionTotals.forces }}</em>
          </div>
          <div class="region-grid">
            <button
              v-for="row in regionRows"
              :key="row.iso"
              type="button"
              class="region-card"
              :title="`查看${row.name}的情报成果`"
              @click="openCountry(row)"
            >
              <span class="region-name">
                <b>{{ row.name }}</b>
                <em>{{ row.en }}</em>
              </span>
              <span class="region-cells">
                <span :class="{ 'is-zero': !row.equipment }"><b>{{ row.equipment }}</b>装备</span>
                <span :class="{ 'is-zero': !row.airbase }"><b>{{ row.airbase }}</b>基地</span>
                <span :class="{ 'is-zero': !row.forces }"><b>{{ row.forces }}</b>编制</span>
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

      <!-- ================= 数据中心 ================= -->
      <section v-else-if="active === 'data'" class="data-page">
        <!-- 知识化管道概览 -->
        <div class="pipe-strip">
          <div v-for="item in pipeStats" :key="item.key" class="pipe-stat" :class="item.tone ? 'is-' + item.tone : ''">
            <span>{{ item.label }}</span>
            <b>{{ item.value }}</b>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <strong>数据集台账</strong>
            <em>知识化状态随抽取进度更新</em>
            <button type="button" class="ghost-button"><IconGlyph :path="mdiDownloadOutline" :size="14" />新建导出</button>
          </div>
          <div class="table-wrap">
            <table class="osint-table">
              <thead>
                <tr>
                  <th style="width: 104px">数据集编号</th>
                  <th style="width: 132px">数据集</th>
                  <th style="width: 84px">记录数</th>
                  <th style="width: 76px">字段数</th>
                  <th style="width: 92px">存储占用</th>
                  <th style="width: 196px">知识化状态</th>
                  <th style="width: 148px">最近更新</th>
                  <th style="width: 168px">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in datasets" :key="row.id">
                  <td class="mono">{{ row.id }}</td>
                  <td>{{ row.name }}</td>
                  <td class="mono">{{ row.rows.toLocaleString('en-US') }}</td>
                  <td class="mono">{{ row.fields }}</td>
                  <td class="mono">{{ row.size }}</td>
                  <td>
                    <div class="pipe-cell">
                      <b :class="['status', stateTone(row)]">{{ stateText(row) }}</b>
                      <span class="pipe-hint" :title="stateHint(row)">{{ stateHint(row) }}</span>
                    </div>
                  </td>
                  <td class="mono">{{ row.updated }}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="link-button" :disabled="row.pipeline.state === 'running'" @click="openExtract(row)">智能抽取</button>
                      <button v-if="row.pipeline.pending" type="button" class="link-button is-warn" @click="openCandidates(row)">候选 {{ row.pipeline.pending }}</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><strong>数据交换任务</strong><em>抽取 / 入库为同一条任务的两个阶段（0–70% / 70–100%）</em></div>
          <div class="table-wrap">
            <table class="osint-table">
              <thead>
                <tr>
                  <th style="width: 158px">任务编号</th>
                  <th style="width: 74px">类型</th>
                  <th style="width: 118px">数据集</th>
                  <th style="width: 74px">触发</th>
                  <th style="width: 92px">状态</th>
                  <th style="width: 176px">进度</th>
                  <th style="width: 84px">数据量</th>
                  <th style="width: 148px">创建时间</th>
                  <th style="width: 82px">操作</th>
                </tr>
              </thead>
              <tbody>
                <template v-for="task in taskRows" :key="task.id">
                  <tr>
                    <td class="mono">{{ task.id }}</td>
                    <td>{{ task.type }}</td>
                    <td>{{ task.dataset }}</td>
                    <td>
                      <span class="trigger-tag" :class="task.trigger === '自动' ? 'is-auto' : 'is-manual'">{{ task.trigger }}</span>
                    </td>
                    <td>
                      <b :class="['status', task.status === '已完成' ? 'is-done' : task.status === '进行中' ? 'is-running' : 'is-failed']">{{ task.status }}</b>
                    </td>
                    <td>
                      <div class="progress-cell">
                        <div class="thin-bar stage-bar">
                          <i class="stage-extract" :style="{ width: Math.min(task.progress, 70) / 70 * 70 + '%' }"></i>
                          <i class="stage-index" :style="{ width: Math.max(task.progress - 70, 0) / 30 * 30 + '%' }"></i>
                        </div>
                        <span>{{ task.progress }}%<em v-if="task.stage">{{ task.stage }}</em></span>
                      </div>
                    </td>
                    <td class="mono">{{ task.size }}</td>
                    <td class="mono">{{ task.time }}</td>
                    <td>
                      <button v-if="task.result" type="button" class="link-button" @click="toggleTask(task)">
                        {{ expandedTask === task.id ? '收起' : '结果' }}
                      </button>
                      <span v-else class="link-disabled">{{ task.status === '进行中' ? '运行中' : '—' }}</span>
                    </td>
                  </tr>
                  <tr v-if="expandedTask === task.id && task.result" class="result-row">
                    <td colspan="9">
                      <div class="result-strip">
                        <template v-if="task.result.error">
                          <span class="result-item is-bad">批次已中止</span>
                          <span class="result-item">{{ task.result.error }}</span>
                        </template>
                        <template v-else>
                          <span class="result-item"><em>抽取对象</em>{{ task.result.extracted }}</span>
                          <span class="result-item"><em>已入库</em>{{ task.result.created }}</span>
                          <span class="result-item"><em>忽略</em>{{ task.result.skipped }}</span>
                          <span class="result-item" :class="{ 'is-warn': task.result.pending }"><em>待确认</em>{{ task.result.pending }}</span>
                          <span class="result-item is-batch">批次 {{ task.result.batch }}</span>
                          <button type="button" class="ghost-button mini">整批回滚</button>
                        </template>
                      </div>
                    </td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ================= 列表类栏目（资讯 / 装备 / 基地 / 编制 / 条令 / 产业 / 技术 / 舆情） ================= -->
      <section v-else class="list-page">
        <!-- ================= 成果详情 ================= -->
        <div v-if="detailItem" class="detail-page" :style="{ '--tone': detailTone }">
          <div class="detail-bar">
            <button type="button" class="detail-back" @click="closeDetail">
              <IconGlyph :path="mdiArrowLeft" :size="15" />返回{{ section.title }}
            </button>
            <span class="detail-crumb">{{ section.title }} / {{ detailTypeLabel }}</span>
            <span class="detail-code">{{ detailItem.id }}</span>
          </div>

          <div class="detail-scroll">
            <header class="detail-hero">
              <div class="detail-visual">
                <span class="visual-mesh"></span>
                <IconGlyph :path="detailIcon" :size="54" class="visual-icon" />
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
                <p v-if="detailFill.pct < 60" class="collect-hint">
                  <IconGlyph :path="mdiAlertCircleOutline" :size="14" />
                  <span>该成果仅完成基础信息入库，尚有 {{ detailFill.total - detailFill.filled }} / {{ detailFill.total }} 项成果字段待采集补全。</span>
                </p>
                <section class="detail-block">
                  <h4>{{ summaryLabel }}</h4>
                  <p v-if="detailItem.summary" class="detail-summary">{{ detailItem.summary }}</p>
                  <p v-else class="detail-summary is-empty">该成果尚未收录概述文本。</p>
                </section>

                <section v-for="group in detailGroups" :key="group.name" class="detail-block">
                  <h4>{{ group.name }}</h4>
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
                    <span>{{ row.label }}</span><b :class="{ mono: row.label === '记录编号' }" :title="row.value">{{ row.value }}</b>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>

        <template v-else>
        <p v-if="section.note" class="scope-note">
          <IconGlyph :path="mdiAlertCircleOutline" :size="13" /><span>{{ section.note }}</span>
        </p>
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
          <div class="toolbar-actions">
            <button type="submit" class="primary-button"><IconGlyph :path="mdiMagnify" :size="15" />查询</button>
            <button type="button" class="ghost-button" @click="resetFilters"><IconGlyph :path="mdiRefresh" :size="15" />重置</button>
          </div>
          <div class="toolbar-right">
          <div class="toolbar-meta">
            <span>{{ section.kind === 'feed' ? '情报条目' : '实体记录' }}共</span>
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

        <!-- 卡片视图 -->
        <div v-if="viewMode === 'grid'" class="card-grid">
          <article
            v-for="item in cards"
            :key="item.id"
            class="data-card"
            :style="{ '--tone': item.tone }"
            role="button"
            tabindex="0"
            :aria-label="`查看 ${item.title} 详情`"
            @click="openDetail(item)"
            @keydown.enter.prevent="openDetail(item)"
            @keydown.space.prevent="openDetail(item)"
          >
            <div class="card-visual">
              <span class="visual-mesh"></span>
              <IconGlyph :path="item.icon" :size="44" class="visual-icon" />
              <b v-if="item.tag" :class="['visual-tag', statusClass(item.tag)]">{{ item.tag }}</b>
              <span class="visual-code">{{ item.id }}</span>
            </div>
            <div class="card-content">
              <h3>{{ item.title }}</h3>
              <p v-if="item.sub" class="card-sub">{{ item.sub }}</p>
              <div v-if="item.meta.length" class="card-meta">
                <span v-for="m in item.meta" :key="m">{{ m }}</span>
              </div>
              <p class="card-desc">{{ item.desc }}</p>
              <div class="card-foot">
                <span :title="item.foot">{{ item.foot }}</span>
                <time>{{ item.time }}</time>
              </div>
            </div>
          </article>
          <p v-if="!cards.length" class="empty-hint">没有符合条件的记录，请调整筛选条件。</p>
        </div>

        <!-- 列表视图 -->
        <div v-else class="row-list">
          <article
            v-for="item in cards"
            :key="item.id"
            class="data-row"
            :style="{ '--tone': item.tone }"
            role="button"
            tabindex="0"
            :aria-label="`查看 ${item.title} 详情`"
            @click="openDetail(item)"
            @keydown.enter.prevent="openDetail(item)"
            @keydown.space.prevent="openDetail(item)"
          >
            <div class="row-visual">
              <IconGlyph :path="item.icon" :size="26" />
            </div>
            <div class="row-main">
              <div class="row-title">
                <h3>{{ item.title }}</h3>
                <b v-if="item.tag" :class="['status', statusClass(item.tag)]">{{ item.tag }}</b>
              </div>
              <p class="row-meta">
                <span v-if="item.sub && item.sub !== item.id">{{ item.sub }}</span>
                <span v-for="m in item.meta" :key="m">{{ m }}</span>
              </p>
              <p class="row-desc">{{ item.desc }}</p>
            </div>
            <div class="row-side">
              <span class="row-code">{{ item.id }}</span>
              <span class="row-foot" :title="item.foot">{{ item.foot }}</span>
              <time>{{ item.time }}</time>
            </div>
          </article>
          <p v-if="!cards.length" class="empty-hint">没有符合条件的记录，请调整筛选条件。</p>
        </div>

        <div class="pager">
          <span>共 <b>{{ filtered.length }}</b> 条 · 每页 {{ pageSize }} 条</span>
          <div class="pager-buttons">
            <button type="button" :disabled="page <= 1" @click="goPage(page - 1)"><IconGlyph :path="mdiChevronLeft" :size="15" /></button>
            <button
              v-for="n in totalPages"
              :key="n"
              type="button"
              :class="{ 'is-current': n === page }"
              @click="goPage(n)"
            >{{ n }}</button>
            <button type="button" :disabled="page >= totalPages" @click="goPage(page + 1)"><IconGlyph :path="mdiChevronRight" :size="15" /></button>
          </div>
        </div>
        </template>
      </section>

      <!-- ================= 3.1.2 五类内置模板手动录入弹窗 ================= -->
      <div v-if="manualModalOpen" class="drawer-mask" @click.self="manualModalOpen = false">
        <aside class="drawer manual-drawer" aria-label="开源情报模板录入">
          <header class="drawer-head">
            <div>
              <strong>开源数据管理 · 内置模板手动录入</strong>
              <span class="drawer-sub">支持五类开源数据标准模板录入并实时图文入库展示</span>
            </div>
            <button type="button" class="drawer-close" title="关闭" @click="manualModalOpen = false">
              <IconGlyph :path="mdiClose" :size="16" />
            </button>
          </header>
          <div class="drawer-body manual-body">
            <div class="tpl-tabs">
              <button
                v-for="tpl in MANUAL_TEMPLATES"
                :key="tpl.key"
                type="button"
                class="tpl-tab"
                :class="{ 'is-on': manualTemplate === tpl.key }"
                @click="manualTemplate = tpl.key"
              >{{ tpl.label }}</button>
            </div>
            <p class="drawer-note">
              {{ MANUAL_TEMPLATES.find((t) => t.key === manualTemplate)?.desc }}
            </p>
            <div class="manual-grid">
              <label class="m-field m-span2">
                <span>条目名称 *</span>
                <input v-model="manualForm.name" type="text" placeholder="请输入空军/基地/编队/飞机或载荷名称" />
              </label>
              <label class="m-field">
                <span>所属国家</span>
                <select v-model="manualForm.country">
                  <option v-for="c in ['摩洛哥', '突尼斯', '利比亚', '尼日尔', '马里', '毛里塔尼亚', '西撒哈拉']" :key="c" :value="c">{{ c }}</option>
                </select>
              </label>
              <label v-if="manualTemplate === 'aircraft' || manualTemplate === 'payload'" class="m-field">
                <span>原产国</span>
                <select v-model="manualForm.origin">
                  <option v-for="c in ['美国', '法国', '以色列', '西班牙', '英国', '中国', '其他']" :key="c" :value="c">{{ c }}</option>
                </select>
              </label>
              <label v-if="manualTemplate === 'payload'" class="m-field">
                <span>载荷装备分类</span>
                <select v-model="manualForm.payloadCategory">
                  <option value="雷达">机载雷达</option>
                  <option value="通信设备">通信设备</option>
                  <option value="导弹">机载导弹</option>
                </select>
              </label>
              <label v-if="manualTemplate === 'payload'" class="m-field">
                <span>所属搭载平台</span>
                <input v-model="manualForm.ownerPlatform" type="text" placeholder="如：F-16V Block 70/72" />
              </label>
              <label v-if="manualTemplate === 'payload'" class="m-field">
                <span>工作频段 / 射频</span>
                <input v-model="manualForm.freqRange" type="text" />
              </label>
              <label v-if="manualTemplate === 'payload'" class="m-field">
                <span>作用距离 / 射程</span>
                <input v-model="manualForm.detectRange" type="text" />
              </label>
              <label v-if="manualTemplate === 'aircraft'" class="m-field">
                <span>最大时速</span>
                <input v-model="manualForm.maxSpeed" type="text" />
              </label>
              <label v-if="manualTemplate === 'aircraft'" class="m-field">
                <span>作战半径</span>
                <input v-model="manualForm.combatRadius" type="text" />
              </label>
              <label v-if="manualTemplate === 'aircraft'" class="m-field">
                <span>实用升限</span>
                <input v-model="manualForm.ceiling" type="text" />
              </label>
              <label v-if="manualTemplate === 'airbase'" class="m-field">
                <span>ICAO 代码</span>
                <input v-model="manualForm.icao" type="text" placeholder="如：GMFO" />
              </label>
              <label v-if="manualTemplate === 'airbase'" class="m-field">
                <span>基地类型</span>
                <input v-model="manualForm.baseType" type="text" />
              </label>
              <label v-if="manualTemplate === 'airbase'" class="m-field">
                <span>经度 / 纬度</span>
                <input v-model="manualForm.lon" type="text" placeholder="-1.93" />
              </label>
              <label v-if="manualTemplate === 'airbase'" class="m-field m-span2">
                <span>跑道参数</span>
                <input v-model="manualForm.runway" type="text" />
              </label>
              <label v-if="manualTemplate === 'airforce' || manualTemplate === 'squadron'" class="m-field">
                <span>上级建制/联队</span>
                <input v-model="manualForm.parent" type="text" />
              </label>
              <label v-if="manualTemplate === 'airforce' || manualTemplate === 'squadron'" class="m-field">
                <span>部署基地</span>
                <input v-model="manualForm.deployBase" type="text" />
              </label>
              <label v-if="manualTemplate === 'airforce' || manualTemplate === 'squadron'" class="m-field m-span2">
                <span>主力机型 / 装备部署</span>
                <input v-model="manualForm.mainModel" type="text" />
              </label>
              <label class="m-field m-span2">
                <span>图文简介与情报说明</span>
                <textarea v-model="manualForm.summary" rows="3" placeholder="填写装备性能、基地驻训情况或编队任务说明..."></textarea>
              </label>
            </div>
            <p v-if="manualNotice" class="drawer-alert">{{ manualNotice }}</p>
            <div class="manual-foot">
              <button type="button" class="ghost-button" @click="manualModalOpen = false">取消</button>
              <button type="button" class="primary-button" @click="submitManualEntry">确认录入并查看档案</button>
            </div>
          </div>
        </aside>
      </div>

      <!-- ================= 抽取抽屉（范围 → 映射 → 结果）/ 待确认候选 ================= -->
      <div v-if="drawer" class="drawer-mask" @click.self="closeDrawer">
        <aside class="drawer" :aria-label="drawer.mode === 'extract' ? '智能抽取配置' : '待确认候选'">
          <header class="drawer-head">
            <div>
              <strong>{{ drawerDataset?.name }} · {{ drawer.mode === 'extract' ? '智能抽取' : '待确认候选' }}</strong>
              <span class="drawer-sub">
                <template v-if="drawer.mode === 'extract'">目标对象 {{ drawerMap?.object }}（{{ drawerMap?.objectLabel }}）· 命中字段 {{ drawerMap?.mapped }}/{{ drawerMap?.total }}</template>
                <template v-else>{{ drawerCandidates.length }} 条低置信度或存在冲突，需人工确认后入库</template>
              </span>
            </div>
            <button type="button" class="drawer-close" title="关闭" @click="closeDrawer"><IconGlyph :path="mdiClose" :size="16" /></button>
          </header>

          <template v-if="drawer.mode === 'extract'">
            <ol class="steps">
              <li v-for="(name, index) in ['范围', '映射', '结果']" :key="name" :class="{ 'is-on': step === index + 1, 'is-done': step > index + 1 }">
                <i>{{ index + 1 }}</i>{{ name }}
              </li>
            </ol>

            <div class="drawer-body">
              <template v-if="step === 1">
                <p class="drawer-note">只处理进入知识库的部分。增量按源表最近更新时间取行，适合日常自动跑；全量用于首次入库或映射规则调整后重建。</p>
                <p v-if="drawerDataset?.pipeline.pending" class="drawer-alert">
                  <IconGlyph :path="mdiAlertCircleOutline" :size="14" />
                  <span>该数据集还有 {{ drawerDataset.pipeline.pending }} 条候选未确认，本次抽取会追加新候选，不影响未确认的部分。</span>
                </p>
                <label class="opt-row" :class="{ 'is-picked': scope === 'incremental' }">
                  <input v-model="scope" type="radio" value="incremental" />
                  <div>
                    <b>增量抽取</b>
                    <span>仅处理 {{ drawerDataset?.updated }} 之后变更的行，约 {{ Math.max(1, Math.round((drawerDataset?.rows || 0) * 0.4)) }} 条</span>
                  </div>
                </label>
                <label class="opt-row" :class="{ 'is-picked': scope === 'full' }">
                  <input v-model="scope" type="radio" value="full" />
                  <div>
                    <b>全量抽取</b>
                    <span>重建该表全部 {{ drawerDataset?.rows }} 条记录的对象与关系</span>
                  </div>
                </label>
                <p v-if="drawerDataset?.pipeline.state === 'error'" class="drawer-alert">
                  <IconGlyph :path="mdiAlertCircleOutline" :size="14" />
                  <span>{{ drawerDataset.pipeline.error }}，建议先修正映射再执行。</span>
                </p>
              </template>

              <template v-else-if="step === 2">
                <p class="drawer-note">源字段到知识库属性的映射由 ontology schema 自动推荐，可复核后再执行；未映射字段不会入库。</p>
                <table v-if="drawerMap" class="map-table">
                  <thead><tr><th>源字段</th><th>知识库属性</th></tr></thead>
                  <tbody>
                    <tr v-for="pair in drawerMap.fields" :key="pair[0]">
                      <td>{{ pair[0] }}</td>
                      <td class="mono">{{ pair[1] }}</td>
                    </tr>
                  </tbody>
                </table>
                <template v-if="drawerMap">
                  <div class="map-rel">
                    <span>关系映射</span>
                    <em v-for="rel in drawerMap.relations" :key="rel">{{ rel }}</em>
                  </div>
                  <p class="map-unmapped">未映射 {{ drawerMap.total - drawerMap.mapped }} 项：{{ drawerMap.unmapped.join('、') }}</p>
                  <p v-if="drawerMap.conflict" class="drawer-alert">
                    <IconGlyph :path="mdiAlertCircleOutline" :size="14" /><span>{{ drawerMap.conflict }}</span>
                  </p>
                </template>
              </template>

              <template v-else>
                <template v-if="extracting">
                  <p class="drawer-note">正在按映射规则生成对象与关系，完成后在此列出候选，逐条确认后才写入知识库。</p>
                  <div class="run-box">
                    <div class="run-head">
                      <b>{{ (extractTask?.progress || 0) < 70 ? '抽取中' : '校验中' }}</b>
                      <span class="mono">{{ extractTask?.progress || 0 }}%</span>
                    </div>
                    <div class="thin-bar run-bar"><i :style="{ width: (extractTask?.progress || 0) + '%' }"></i></div>
                    <p class="run-step">{{ (extractTask?.progress || 0) < 70 ? '字段映射 · 生成对象与关系' : '取值合法性 · 同名冲突检查' }}</p>
                  </div>
                </template>
                <template v-else>
                  <p v-if="drawerCandidates.length" class="drawer-note">
                    抽取完成，共 <b>{{ drawerCandidates.length }}</b> 条候选。逐条确认后写入知识库，通过后自动建立关系；忽略的候选不入库。
                  </p>
                  <div v-for="item in drawerCandidates" :key="item.id" class="cand-row">
                    <div class="cand-main">
                      <b>{{ item.name }}</b>
                      <span class="cand-type">{{ item.typeLabel }} · <em class="mono">{{ item.type }}</em></span>
                      <span v-if="item.conflict !== '无'" class="cand-conflict"><IconGlyph :path="mdiAlertCircleOutline" :size="12" /><em>{{ item.conflict }}</em></span>
                      <span v-else class="cand-ok">无冲突</span>
                    </div>
                    <div class="cand-side">
                      <div class="cand-score" :class="{ 'is-low': item.confidence < 0.7 }">
                        <b>{{ item.confidence.toFixed(2) }}</b>
                        <div class="thin-bar"><i :style="{ width: item.confidence * 100 + '%' }"></i></div>
                      </div>
                      <button type="button" class="mini-button is-ok" @click="approveCandidate(item)">通过</button>
                      <button type="button" class="mini-button" @click="ignoreCandidate(item)">忽略</button>
                    </div>
                  </div>
                  <p v-if="!drawerCandidates.length" class="empty-hint">本批候选已全部处理，未通过的不会进入知识库。</p>
                </template>
              </template>
            </div>

            <footer class="drawer-foot">
              <span class="drawer-estimate">
                {{ extracting ? '可关闭抽屉后台执行' : step < 3 ? '预计 ' + estimate : '待确认 ' + drawerCandidates.length + ' 条' }}
              </span>
              <button v-if="step === 2 && !extracting" type="button" class="ghost-button" @click="step -= 1">上一步</button>
              <button v-if="step < 3" type="button" class="primary-button" @click="nextStep">
                <IconGlyph :path="mdiCheck" :size="15" />下一步
              </button>
              <button v-else-if="extracting" type="button" class="ghost-button" @click="closeDrawer">后台运行</button>
              <button v-else type="button" class="primary-button" :disabled="!drawerCandidates.length" @click="approveAll">
                <IconGlyph :path="mdiCheckAll" :size="15" />全部入库（{{ drawerCandidates.length }}）
              </button>
            </footer>
          </template>

          <template v-else>
            <div class="drawer-body">
              <p class="drawer-note">候选需人工确认后才写入知识库。通过后补入对象库并建立关系，忽略则丢弃本次候选。</p>
              <div v-for="item in drawerCandidates" :key="item.id" class="cand-row">
                <div class="cand-main">
                  <b>{{ item.name }}</b>
                  <span class="cand-type">{{ item.typeLabel }} · <em class="mono">{{ item.type }}</em></span>
                  <span v-if="item.conflict !== '无'" class="cand-conflict"><IconGlyph :path="mdiAlertCircleOutline" :size="12" /><em>{{ item.conflict }}</em></span>
                  <span v-else class="cand-ok">无冲突</span>
                </div>
                <div class="cand-side">
                  <div class="cand-score" :class="{ 'is-low': item.confidence < 0.7 }">
                    <b>{{ item.confidence.toFixed(2) }}</b>
                    <div class="thin-bar"><i :style="{ width: item.confidence * 100 + '%' }"></i></div>
                  </div>
                  <button type="button" class="mini-button is-ok" @click="approveCandidate(item)">通过</button>
                  <button type="button" class="mini-button" @click="ignoreCandidate(item)">忽略</button>
                </div>
              </div>
              <p v-if="!drawerCandidates.length" class="empty-hint">候选已处理完毕，该数据集已全部入库。</p>
            </div>
            <footer class="drawer-foot">
              <span class="drawer-estimate">剩余 {{ drawerCandidates.length }} 条</span>
              <button type="button" class="ghost-button" :disabled="!drawerCandidates.length" @click="approveAll">
                <IconGlyph :path="mdiCheckAll" :size="15" />全部入库（{{ drawerCandidates.length }}）
              </button>
            </footer>
          </template>
        </aside>
      </div>
    </div>

    <OsintAssistant :open="assistantOpen" :context="assistantContext" @close="assistantOpen = false" />
  </div>
</template>

<style scoped>
.osint-shell {
  --o-bg: #0a1424;
  --o-page: #030912;
  --o-card: #101f33;
  --o-fill: #101e31;
  --o-line: #1a2c44;
  --o-line-strong: #243b57;
  --o-text: #e2ecf5;
  --o-text-sub: #c5d4e4;
  --o-muted: #8b9cb0;
  --o-dim: #5a6b80;
  --o-accent: #64b8ff;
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
  border-right: 1px solid rgba(240, 247, 254, 0.08);
  background: #03070d;
  box-shadow: 12px 0 35px rgba(0, 0, 0, 0.18);
}
.osint-brand {
  display: grid;
  width: 48px;
  height: 44px;
  place-items: center;
  border-radius: 8px;
  background: rgba(100, 184, 255, 0.08);
  border: 1px solid rgba(100, 184, 255, 0.24);
}
.brand-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--o-accent);
  box-shadow: 0 0 14px rgba(100, 184, 255, 0.7);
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
  border-radius: 7px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}
.nav-item span {
  max-width: 52px;
  font-size: 11px;
  line-height: 1.2;
  text-align: center;
  letter-spacing: 0.02em;
}
.nav-item:hover { color: #e6eef7; background: rgba(100, 184, 255, 0.07); }
.nav-item.is-active {
  color: #dcecff;
  border-color: rgba(100, 184, 255, 0.34);
  background: rgba(100, 184, 255, 0.12);
  box-shadow: inset 3px 0 0 var(--o-accent);
}

/* ---------- 主区 ---------- */
.osint-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  padding: 0 22px 14px;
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
  border-radius: 6px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition: border-color 0.2s ease, color 0.2s ease, background 0.2s ease;
}
.side-back:hover { border-color: var(--o-accent); color: var(--o-accent); background: rgba(100, 184, 255, 0.1); }

/* 通用面板 */
.panel {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 12px 14px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: var(--o-fill);
}
.panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 13px;
}
.panel-head strong { font-weight: 500; color: var(--o-text); }
.panel-head em { margin-left: auto; font-style: normal; font-size: 11px; color: var(--o-dim); }
.link-button {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--o-accent);
  font-size: 11px;
  cursor: pointer;
}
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
}
.ghost-button { border: 1px solid var(--o-line-strong); background: transparent; color: var(--o-text-sub); }
.ghost-button:hover { border-color: var(--o-accent); color: var(--o-accent); }
.primary-button { border: 1px solid var(--o-accent); background: var(--o-accent); color: #081525; font-weight: 500; }
.primary-button:hover { filter: brightness(1.08); }
.panel-head .ghost-button { margin-left: auto; }

/* ---------- 总览：首页 ---------- */
.overview-page { display: flex; flex: 1; min-height: 0; flex-direction: column; overflow-y: auto; }
.home-inner { display: flex; flex-direction: column; gap: 12px; margin: auto 0; }

/* 主视觉 */
.home-hero {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  overflow: hidden;
  min-height: 182px;
  padding: 30px 34px;
  border: 1px solid var(--o-line);
  border-radius: 6px;
  background:
    radial-gradient(120% 170% at 8% 0%, rgba(30, 82, 138, 0.55) 0%, rgba(10, 20, 36, 0) 62%),
    linear-gradient(112deg, #0a1a2e 0%, #0c2036 52%, #08182a 100%);
}
.home-hero::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(100, 184, 255, 0.07) 1px, transparent 1px),
    linear-gradient(90deg, rgba(100, 184, 255, 0.07) 1px, transparent 1px);
  background-size: 34px 34px;
  -webkit-mask-image: linear-gradient(100deg, #000 0%, rgba(0, 0, 0, 0.35) 60%, transparent 100%);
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
.hero-kicker {
  font-family: Consolas, monospace;
  font-size: 10px;
  letter-spacing: 2.4px;
  color: rgba(100, 184, 255, 0.72);
}
.hero-text h1 {
  margin: 8px 0 7px;
  font-size: 25px;
  line-height: 1.2;
  font-weight: 600;
  letter-spacing: 1px;
  color: #eaf4ff;
}
.hero-text p { margin: 0; font-size: 13px; line-height: 1.6; color: #9db4cc; }
.hero-figures { position: relative; z-index: 1; display: flex; flex-shrink: 0; align-items: center; gap: 26px; }
.hero-figures div { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.hero-figures b { font-family: Consolas, monospace; font-size: 28px; font-weight: 500; line-height: 1; color: #7fc4ff; }
.hero-figures span { font-size: 11px; color: var(--o-dim); }
.hero-figures i { width: 1px; height: 32px; background: var(--o-line-strong); }

/* 主网格：左大卡 + 右侧 2x2 + 蓝色宽卡 */
.home-grid {
  display: grid;
  height: 424px;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 1.56fr);
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 10px;
}
.feature-card {
  position: relative;
  display: flex;
  grid-row: 1 / span 2;
  overflow: hidden;
  flex-direction: column;
  justify-content: flex-end;
  padding: 22px 24px;
  border: 1px solid var(--o-line);
  border-radius: 6px;
  background: linear-gradient(158deg, #0f2539 0%, #0a1a2b 58%, #071522 100%);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.25s ease;
}
.feature-card:hover { border-color: rgba(100, 184, 255, 0.45); }
.feature-graphic { position: absolute; top: -40px; right: -74px; width: 264px; height: 264px; opacity: 0.9; }
.feature-tag {
  position: absolute;
  top: 26px;
  left: 26px;
  padding-left: 10px;
  font-family: Consolas, monospace;
  font-size: 10px;
  letter-spacing: 2.2px;
  color: rgba(100, 184, 255, 0.62);
}
.feature-tag::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  width: 4px;
  height: 4px;
  transform: translateY(-50%) rotate(45deg);
  background: rgba(100, 184, 255, 0.7);
}
.feature-body { position: relative; display: flex; flex-direction: column; gap: 8px; }
.feature-title { font-size: 17px; font-weight: 500; letter-spacing: 0.5px; color: #eaf4ff; }
.feature-desc { max-width: 348px; font-size: 12.5px; line-height: 1.9; color: #93a9c1; }
.feature-action { display: inline-flex; align-items: center; gap: 4px; margin-top: 6px; font-size: 12px; color: var(--o-accent); }

.stat-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 10px; }
.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  padding: 18px 12px;
  border: 1px solid var(--o-line);
  border-radius: 6px;
  background: var(--o-fill);
  cursor: pointer;
  transition: border-color 0.25s ease, background 0.25s ease;
}
.stat-card:hover { border-color: rgba(100, 184, 255, 0.45); background: #12233a; }
.stat-icon {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 5px;
  background: rgba(100, 184, 255, 0.1);
  color: var(--o-accent);
}
.stat-value { font-family: Consolas, monospace; font-size: 26px; font-weight: 500; line-height: 1.15; color: #dcebff; }
.stat-value small { margin-left: 3px; font-size: 11px; color: var(--o-dim); }
.stat-label { font-size: 12px; color: var(--o-text-sub); }
.stat-note { margin-top: 1px; font-size: 11.5px; color: var(--o-muted); text-align: center; }

.total-card {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border-radius: 6px;
  background: linear-gradient(100deg, #2563eb 0%, #3b82f6 52%, #2c66d8 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.total-card div {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 14px 10px;
}
.total-card div + div { border-left: 1px solid rgba(255, 255, 255, 0.2); }
.total-card b { font-family: Consolas, monospace; font-size: 25px; font-weight: 600; line-height: 1; color: #fff; }
.total-card span { font-size: 11.5px; color: rgba(234, 244, 255, 0.85); }

/* 数据资产入口 */
.asset-row { display: grid; flex-shrink: 0; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.asset-card {
  display: flex;
  flex-direction: column;
  min-height: 86px;
  justify-content: center;
  gap: 8px;
  padding: 16px 20px;
  border: 1px solid var(--o-line);
  border-radius: 6px;
  background: var(--o-fill);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.25s ease;
}
.asset-card:hover { border-color: rgba(100, 184, 255, 0.45); }
.asset-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.asset-head strong { font-size: 13px; font-weight: 500; color: var(--o-text); }
.asset-head b { font-family: Consolas, monospace; font-size: 16px; font-weight: 500; color: var(--o-accent); }
.asset-head small { margin-left: 3px; font-size: 10px; color: var(--o-dim); }
.asset-desc { font-size: 11px; line-height: 1.7; color: var(--o-muted); }

/* 国别覆盖矩阵 */
.region-panel { display: flex; flex-shrink: 0; flex-direction: column; gap: 8px; }
.region-head { display: flex; align-items: baseline; gap: 10px; }
.region-head strong { font-size: 13px; font-weight: 500; color: var(--o-text); }
.region-head span { font-size: 11px; color: var(--o-dim); }
.region-head em {
  margin-left: auto;
  font-family: Consolas, monospace;
  font-size: 11px;
  font-style: normal;
  color: var(--o-muted);
}
.region-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
.region-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
  padding: 10px 12px;
  border: 1px solid var(--o-line);
  border-radius: 5px;
  background: var(--o-fill);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}
.region-card:hover { border-color: rgba(100, 184, 255, 0.45); background: #12233a; }
.region-name { display: flex; min-width: 0; align-items: baseline; gap: 6px; }
.region-name b { font-size: 12.5px; font-weight: 500; color: var(--o-text); white-space: nowrap; }
.region-name em {
  overflow: hidden;
  font-size: 9.5px;
  font-style: normal;
  color: var(--o-dim);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.region-cells { display: flex; gap: 10px; }
.region-cells span { font-size: 10.5px; color: var(--o-muted); white-space: nowrap; }
.region-cells span b {
  margin-right: 2px;
  font-family: Consolas, monospace;
  font-size: 12px;
  font-weight: 600;
  color: var(--o-accent);
}
.region-cells span.is-zero b { color: #3d4f63; }

/* 栏目口径说明 */
.scope-note {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  margin: 14px 0 -4px;
  font-size: 11px;
  color: #c79a2a;
}

/* ---------- 列表页 ---------- */
.list-page { display: flex; flex: 1; min-height: 0; flex-direction: column; }
.toolbar {
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  margin: 14px 0 12px;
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
  transition: border-color 0.2s ease;
}
.keyword-box:focus-within { border-color: var(--o-accent); }
.keyword-box input { width: 100%; border: 0; background: transparent; color: var(--o-text); font-size: 12px; outline: none; }
.keyword-box input::placeholder { color: var(--o-dim); }
.toolbar-divider { width: 1px; height: 18px; background: var(--o-line-strong); }
.toolbar-field { display: flex; align-items: center; gap: 7px; }
.toolbar-field > span { font-size: 12px; color: var(--o-muted); white-space: nowrap; }
.toolbar-field select {
  height: 30px;
  min-width: 96px;
  padding: 0 24px 0 9px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: rgba(6, 16, 28, 0.6) url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='%238b9cb0'><path d='M7 10l5 5 5-5z'/></svg>") no-repeat right 7px center;
  color: var(--o-text-sub);
  font-size: 12px;
  appearance: none;
  cursor: pointer;
  outline: none;
}
.toolbar-field select:focus { border-color: var(--o-accent); }
.toolbar-field select option { background: #0d1a2c; color: var(--o-text); }
.toolbar-actions { display: flex; gap: 8px; }
.toolbar-right { display: flex; align-items: center; gap: 12px; margin-left: auto; }
.toolbar-meta { display: flex; align-items: baseline; gap: 6px; font-size: 12px; color: var(--o-muted); white-space: nowrap; }
.toolbar-meta b { font-family: Consolas, monospace; font-size: 13px; color: var(--o-text); }

/* 视图切换 */
.view-switch {
  display: flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: rgba(6, 16, 28, 0.6);
}
.view-switch button {
  display: grid;
  width: 26px;
  height: 24px;
  place-items: center;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: var(--o-dim);
  cursor: pointer;
  transition: color 0.18s ease, background 0.18s ease;
}
.view-switch button:hover { color: var(--o-text-sub); }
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
  overflow: hidden;
  flex-direction: column;
  border: 1px solid var(--o-line);
  border-radius: 5px;
  background: var(--o-fill);
  cursor: pointer;
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.data-card:focus-visible, .data-row:focus-visible { outline: 1px solid var(--o-accent); outline-offset: 1px; }
.data-card:hover { border-color: rgba(100, 184, 255, 0.42); transform: translateY(-2px); }
.card-visual {
  position: relative;
  display: grid;
  height: 146px;
  place-items: center;
  overflow: hidden;
  border-bottom: 1px solid var(--o-line);
  background:
    radial-gradient(96% 120% at 50% 4%, color-mix(in srgb, var(--tone) 22%, transparent) 0%, transparent 68%),
    linear-gradient(165deg, #10253a 0%, #0a1a2b 62%, #081524 100%);
}
.visual-mesh {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(color-mix(in srgb, var(--tone) 9%, transparent) 1px, transparent 1px),
    linear-gradient(90deg, color-mix(in srgb, var(--tone) 9%, transparent) 1px, transparent 1px);
  background-size: 22px 22px;
  -webkit-mask-image: radial-gradient(78% 78% at 50% 40%, #000 20%, transparent 100%);
  mask-image: radial-gradient(78% 78% at 50% 40%, #000 20%, transparent 100%);
}
.visual-icon { position: relative; color: var(--tone); opacity: 0.92; }
.visual-tag {
  position: absolute;
  top: 10px;
  right: 10px;
  padding: 1px 7px;
  border: 1px solid currentColor;
  border-radius: 2px;
  background: rgba(6, 15, 26, 0.82);
  font-size: 10.5px;
  font-weight: 400;
}
.visual-tag.is-done { color: #5fe3a1; }
.visual-tag.is-running { color: #8dcbff; }
.visual-tag.is-muted { color: #9fb0c4; }
.visual-code {
  position: absolute;
  bottom: 9px;
  left: 11px;
  font-family: Consolas, monospace;
  font-size: 10px;
  letter-spacing: 0.4px;
  color: rgba(226, 236, 245, 0.42);
}
.card-content { display: flex; flex: 1; flex-direction: column; gap: 6px; padding: 12px 14px 11px; }
.card-content h3 {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--o-text);
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.card-sub { margin: 0; font-family: Consolas, monospace; font-size: 10.5px; color: var(--o-dim); }
.card-meta { display: flex; flex-wrap: wrap; gap: 5px; }
.card-meta span {
  padding: 1px 6px;
  border-radius: 2px;
  background: rgba(100, 184, 255, 0.09);
  color: #9fc9ee;
  font-size: 10.5px;
  line-height: 1.6;
}
.card-desc {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  font-size: 11.5px;
  line-height: 1.65;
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
  padding-top: 8px;
  border-top: 1px dashed var(--o-line);
  font-size: 10.5px;
  color: var(--o-dim);
}
.card-foot span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.card-foot time { flex-shrink: 0; font-family: Consolas, monospace; }

/* 列表视图 */
.row-list { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 8px; overflow-y: auto; padding-right: 2px; }
.data-row {
  display: grid;
  flex-shrink: 0;
  grid-template-columns: 108px minmax(0, 1fr) 196px;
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
.data-row:hover { border-left-color: var(--tone); background: #12233a; }
.row-visual {
  display: grid;
  height: 74px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--tone) 22%, transparent);
  border-radius: 4px;
  background:
    radial-gradient(120% 120% at 50% 0%, color-mix(in srgb, var(--tone) 20%, transparent) 0%, transparent 72%),
    #0b1a2b;
  color: var(--tone);
}
.row-main { display: flex; min-width: 0; flex-direction: column; gap: 4px; }
.row-title { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.row-title h3 { margin: 0; overflow: hidden; font-size: 14px; font-weight: 500; color: var(--o-text); white-space: nowrap; text-overflow: ellipsis; }
.row-code { font-family: Consolas, monospace; font-size: 10.5px; letter-spacing: 0.3px; color: var(--o-dim); }
.row-meta { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; font-size: 11px; color: var(--o-muted); }
.row-meta span + span::before { content: '·'; margin-right: 8px; color: var(--o-dim); }
.row-desc { margin: 0; overflow: hidden; font-size: 12px; color: var(--o-muted); white-space: nowrap; text-overflow: ellipsis; }
.row-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  padding-left: 14px;
  border-left: 1px dashed var(--o-line);
  font-size: 11px;
  color: var(--o-muted);
}
.row-foot { max-width: 100%; overflow: hidden; color: var(--o-text-sub); white-space: nowrap; text-overflow: ellipsis; }
.row-side time { font-family: Consolas, monospace; color: var(--o-dim); }

/* ---------- 成果详情 ---------- */
.detail-page { display: flex; flex: 1; min-height: 0; flex-direction: column; }
.detail-bar { display: flex; flex-shrink: 0; align-items: center; gap: 12px; padding: 13px 2px 11px; }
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
  transition: border-color 0.18s ease, color 0.18s ease;
}
.detail-back:hover { border-color: var(--o-accent); color: var(--o-accent); }
.detail-crumb { font-size: 12px; color: var(--o-muted); }
.detail-code { margin-left: auto; font-family: Consolas, monospace; font-size: 11px; letter-spacing: 0.3px; color: var(--o-dim); }
.detail-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 0 4px 12px 2px; }

.detail-hero {
  position: relative;
  display: grid;
  overflow: hidden;
  grid-template-columns: 132px minmax(0, 1fr) 196px;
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
  height: 104px;
  place-items: center;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--tone) 28%, transparent);
  border-radius: 5px;
  background:
    radial-gradient(120% 120% at 50% 0%, color-mix(in srgb, var(--tone) 20%, transparent) 0%, transparent 70%),
    #0a1828;
  color: var(--tone);
}
.detail-heading { position: relative; min-width: 0; }
.detail-type {
  display: inline-block;
  padding: 1px 7px;
  border: 1px solid color-mix(in srgb, var(--tone) 42%, transparent);
  border-radius: 2px;
  color: color-mix(in srgb, var(--tone) 86%, #ffffff);
  font-size: 10.5px;
}
.detail-heading h2 { margin: 8px 0 4px; font-size: 19px; font-weight: 500; line-height: 1.35; color: #eaf4ff; }
.detail-heading p { margin: 0; overflow: hidden; font-size: 11.5px; color: var(--o-dim); white-space: nowrap; text-overflow: ellipsis; }
.detail-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.detail-meta span {
  padding: 1px 7px;
  border-radius: 2px;
  background: rgba(100, 184, 255, 0.1);
  color: #9fc9ee;
  font-size: 10.5px;
  line-height: 1.7;
}
.detail-score { display: flex; flex-direction: column; gap: 5px; padding-left: 18px; border-left: 1px dashed var(--o-line-strong); }
.detail-score b { font-family: Consolas, monospace; font-size: 26px; font-weight: 500; line-height: 1; color: #7fc4ff; }
.detail-score b small { margin-left: 2px; font-size: 12px; color: var(--o-dim); }
.detail-score span { font-size: 11px; color: var(--o-muted); }
.score-bar { height: 3px; margin: 3px 0 2px; border-radius: 2px; background: rgba(100, 184, 255, 0.16); }
.score-bar i { display: block; height: 100%; border-radius: 2px; background: linear-gradient(90deg, #2f7fd0, #64b8ff); }
.detail-score em { font-style: normal; font-family: Consolas, monospace; font-size: 10.5px; color: var(--o-dim); }

.detail-grid { display: grid; grid-template-columns: minmax(0, 1fr) 268px; gap: 12px; margin-top: 12px; align-items: start; }
.detail-body { min-width: 0; }
.collect-hint {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 12px;
  padding: 9px 12px;
  border: 1px solid rgba(230, 176, 29, 0.26);
  border-radius: 4px;
  background: rgba(230, 176, 29, 0.07);
  color: #dcc07a;
  font-size: 11.5px;
  line-height: 1.7;
}
.collect-hint svg { flex-shrink: 0; margin-top: 2px; }
.detail-block {
  margin-bottom: 12px;
  padding: 12px 14px 10px;
  border: 1px solid var(--o-line);
  border-radius: 5px;
  background: var(--o-fill);
}
.detail-block h4, .side-card h4 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0 0 9px;
  font-size: 12.5px;
  font-weight: 500;
  color: #cfe2f5;
}
.detail-block h4::before, .side-card h4::before {
  content: '';
  width: 3px;
  height: 12px;
  border-radius: 1px;
  background: var(--o-accent);
}
.detail-summary { margin: 0; font-size: 12.5px; line-height: 1.95; color: #a7bdd4; }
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
.field-row dt { font-size: 11.5px; line-height: 1.6; color: var(--o-muted); }
.field-row dd { margin: 0; font-size: 12px; line-height: 1.6; color: var(--o-text); word-break: break-word; }
.field-row.is-empty dd { color: #46586d; }
.field-row.is-wide { grid-column: 1 / -1; }

.detail-side { display: flex; min-width: 0; flex-direction: column; gap: 12px; }
.side-card { padding: 12px 14px; border: 1px solid var(--o-line); border-radius: 5px; background: var(--o-fill); }
.fact-line { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 5px 0; border-bottom: 1px dashed rgba(26, 44, 68, 0.9); font-size: 11.5px; }
.fact-line:last-child { border-bottom: 0; }
.fact-line span { flex-shrink: 0; color: var(--o-muted); }
.fact-line b { max-width: 62%; overflow: hidden; color: var(--o-text); font-weight: 400; text-align: right; white-space: nowrap; text-overflow: ellipsis; }
.fact-line b.mono { font-family: Consolas, monospace; font-size: 10.5px; color: var(--o-text-sub); }

/* 实体表 */
.table-wrap { flex: 1; min-height: 0; overflow: auto; border: 1px solid var(--o-line); border-radius: 4px; background: var(--o-fill); }
.osint-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.osint-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  height: 38px;
  padding: 0 12px;
  border-bottom: 1px solid var(--o-line-strong);
  background: #0d1b2e;
  color: var(--o-muted);
  font-weight: 400;
  text-align: left;
  white-space: nowrap;
}
.osint-table tbody td { height: 40px; padding: 0 12px; border-bottom: 1px solid rgba(26, 44, 68, 0.75); color: var(--o-text-sub); }
.osint-table tbody tr:hover td { background: rgba(100, 184, 255, 0.06); }
.osint-table tbody tr:last-child td { border-bottom: 0; }
.cell-strong { color: var(--o-text) !important; }
.mono { font-family: Consolas, monospace; }
.muted { color: var(--o-dim) !important; }
.status { display: inline-block; padding: 1px 7px; border-radius: 2px; font-size: 11px; font-weight: 400; }
.status.is-done { color: #1ebb6c; background: rgba(30, 187, 108, 0.12); }
.status.is-running { color: #64b8ff; background: rgba(100, 184, 255, 0.12); }
.status.is-failed { color: #f32f60; background: rgba(243, 47, 96, 0.12); }
.status.is-muted { color: var(--o-muted); background: rgba(139, 156, 176, 0.12); }
.progress-cell { display: flex; align-items: center; gap: 8px; }
.progress-cell .thin-bar { width: 110px; flex-shrink: 0; }
.progress-cell span { font-family: Consolas, monospace; font-size: 11px; color: var(--o-muted); }
.empty-hint { margin: 0; padding: 40px 0; text-align: center; font-size: 12px; color: var(--o-dim); }

/* 分页 */
.pager { display: flex; flex-shrink: 0; align-items: center; gap: 16px; padding: 10px 2px 2px; font-size: 11px; color: var(--o-muted); }
.pager b { font-family: Consolas, monospace; color: var(--o-text); }
.pager-buttons { display: flex; gap: 4px; }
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
  transition: all 0.18s ease;
}
.pager-buttons button:hover:not(:disabled) { border-color: var(--o-accent); color: var(--o-accent); }
.pager-buttons button.is-current { border-color: var(--o-accent); background: rgba(100, 184, 255, 0.16); color: #dcecff; }
.pager-buttons button:disabled { opacity: 0.35; cursor: not-allowed; }
.pager-note { display: inline-flex; align-items: center; gap: 5px; margin-left: auto; color: var(--o-dim); }

/* 数据中心 */
.data-page { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 12px; overflow-y: auto; padding-top: 14px; }
.data-page .table-wrap { flex: none; max-height: none; }

/* ---------- 知识化管道 ---------- */
.pipe-strip {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: linear-gradient(90deg, rgba(100, 184, 255, 0.08), rgba(16, 30, 49, 0.4) 42%);
}
.pipe-stat { display: flex; align-items: baseline; gap: 8px; padding-right: 12px; border-right: 1px solid var(--o-line); }
.pipe-stat:last-of-type { border-right: 0; }
.pipe-stat span { font-size: 11.5px; color: var(--o-muted); }
.pipe-stat b { font-family: Consolas, monospace; font-size: 17px; font-weight: 500; color: var(--o-text); }
.pipe-stat.is-warn b { color: #f0a13a; }
.pipe-stat.is-alert b { color: #f32f60; }

.pipe-cell { display: flex; flex-direction: column; gap: 3px; }
.pipe-cell .status { align-self: flex-start; flex-shrink: 0; }
.pipe-hint { overflow: hidden; font-size: 11px; color: var(--o-dim); text-overflow: ellipsis; white-space: nowrap; }
.status.is-warn { color: #f0a13a; background: rgba(240, 161, 58, 0.12); }

.row-actions { display: flex; align-items: center; gap: 12px; }
.link-button:disabled { opacity: 0.4; cursor: not-allowed; color: var(--o-dim); }
.link-button.is-warn { color: #f0a13a; }
.link-button.is-warn:hover { color: #ffc06b; }
.link-disabled { font-size: 12px; color: var(--o-dim); }

.trigger-tag { display: inline-block; padding: 1px 6px; border-radius: 2px; font-size: 11px; }
.trigger-tag.is-auto { color: var(--o-teal); background: rgba(23, 199, 187, 0.12); }
.trigger-tag.is-manual { color: var(--o-muted); background: rgba(139, 156, 176, 0.12); }

.thin-bar { position: relative; height: 4px; overflow: hidden; border-radius: 2px; background: rgba(139, 156, 176, 0.22); }
.thin-bar i { display: block; height: 100%; background: var(--o-accent); transition: width 0.3s ease; }
.stage-bar i { position: absolute; top: 0; }
.thin-bar i.stage-extract { left: 0; background: var(--o-accent); }
.thin-bar i.stage-index { left: 70%; background: var(--o-teal); }
.progress-cell span { display: inline-flex; align-items: baseline; gap: 5px; }
.progress-cell em { font-style: normal; font-size: 10px; color: var(--o-dim); }

.result-row td { height: auto; padding: 0 12px 8px; background: rgba(100, 184, 255, 0.04); }
.result-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; padding: 8px 12px; border-left: 2px solid var(--o-accent); background: rgba(16, 30, 49, 0.7); font-size: 12px; color: var(--o-text-sub); }
.result-item { display: inline-flex; align-items: baseline; gap: 6px; }
.result-item em { font-style: normal; font-size: 11px; color: var(--o-muted); }
.result-item.is-warn { color: #f0a13a; }
.result-item.is-bad { color: #f32f60; }
.result-item.is-batch { margin-left: auto; font-family: Consolas, monospace; font-size: 11px; color: var(--o-dim); }
.ghost-button.mini { height: 24px; padding: 0 9px; font-size: 11.5px; }

/* ---------- 抽屉 ---------- */
.drawer-mask { position: fixed; inset: 0; z-index: 40; display: flex; justify-content: flex-end; background: rgba(3, 9, 18, 0.66); }
.drawer {
  display: flex;
  width: 480px;
  max-width: 92vw;
  flex-direction: column;
  border-left: 1px solid var(--o-line-strong);
  background: #0c1828;
  box-shadow: -18px 0 40px rgba(0, 0, 0, 0.45);
}
.drawer-head { display: flex; align-items: flex-start; gap: 12px; padding: 16px 18px 14px; border-bottom: 1px solid var(--o-line); }
.drawer-head strong { display: block; font-size: 14px; font-weight: 500; color: var(--o-text); }
.drawer-sub { display: block; margin-top: 4px; font-size: 11.5px; color: var(--o-muted); }
.drawer-close { display: grid; width: 28px; height: 28px; margin-left: auto; flex-shrink: 0; place-items: center; border: 1px solid var(--o-line-strong); border-radius: 4px; background: transparent; color: var(--o-muted); cursor: pointer; }
.drawer-close:hover { border-color: var(--o-accent); color: var(--o-accent); }

.steps { display: flex; gap: 6px; margin: 0; padding: 12px 18px; list-style: none; border-bottom: 1px solid var(--o-line); }
.steps li { display: flex; flex: 1; align-items: center; gap: 6px; font-size: 11.5px; color: var(--o-muted); }
.steps li i { display: grid; width: 18px; height: 18px; place-items: center; border: 1px solid var(--o-line-strong); border-radius: 50%; font-style: normal; font-size: 10px; }
.steps li.is-on { color: var(--o-accent); }
.steps li.is-on i { border-color: var(--o-accent); background: rgba(100, 184, 255, 0.16); color: #dcecff; }
.steps li.is-done { color: var(--o-teal); }
.steps li.is-done i { border-color: var(--o-teal); color: var(--o-teal); }

.drawer-body { display: flex; flex: 1; min-height: 0; flex-direction: column; gap: 10px; overflow-y: auto; padding: 14px 18px; }
.drawer-note { margin: 0; font-size: 12px; line-height: 1.65; color: var(--o-muted); }
.drawer-alert { display: flex; align-items: flex-start; gap: 7px; margin: 0; padding: 8px 10px; border: 1px solid rgba(240, 161, 58, 0.32); border-radius: 4px; background: rgba(240, 161, 58, 0.08); font-size: 11.5px; line-height: 1.6; color: #f0a13a; }
.drawer-alert svg { margin-top: 2px; flex-shrink: 0; }

.opt-row { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border: 1px solid var(--o-line); border-radius: 4px; background: rgba(16, 30, 49, 0.6); cursor: pointer; }
.opt-row.is-picked { border-color: rgba(100, 184, 255, 0.5); background: rgba(100, 184, 255, 0.07); }
.opt-row input { margin: 2px 0 0; accent-color: #64b8ff; }
.opt-row b { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 500; color: var(--o-text); }
.opt-row span { display: block; margin-top: 3px; font-size: 11.5px; line-height: 1.55; color: var(--o-muted); }
.opt-row .rec { padding: 0 5px; border-radius: 2px; background: rgba(23, 199, 187, 0.14); color: var(--o-teal); font-style: normal; font-size: 10px; }

.map-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
.map-table th { padding: 6px 8px; border-bottom: 1px solid var(--o-line-strong); color: var(--o-muted); font-weight: 400; text-align: left; }
.map-table td { padding: 7px 8px; border-bottom: 1px solid rgba(26, 44, 68, 0.75); color: var(--o-text-sub); }
.map-table td.mono { color: var(--o-accent); }
.map-rel { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.map-rel span { font-size: 11px; color: var(--o-muted); }
.map-rel em { padding: 2px 7px; border: 1px solid var(--o-line-strong); border-radius: 2px; font-style: normal; font-size: 11px; color: var(--o-text-sub); }
.map-unmapped { margin: 0; font-size: 11px; line-height: 1.6; color: var(--o-dim); }

.run-box { padding: 12px; border: 1px solid var(--o-line); border-radius: 4px; background: rgba(16, 30, 49, 0.6); }
.run-head { display: flex; align-items: baseline; justify-content: space-between; font-size: 12px; color: var(--o-text); }
.run-head b { font-weight: 500; color: var(--o-accent); }
.run-bar { height: 4px; margin-top: 10px; }
.run-step { margin: 8px 0 0; font-size: 11.5px; color: var(--o-muted); }
.primary-button:disabled { opacity: 0.45; cursor: not-allowed; }

.drawer-foot { display: flex; align-items: center; gap: 10px; padding: 12px 18px; border-top: 1px solid var(--o-line); }
.drawer-estimate { margin-right: auto; font-size: 11.5px; color: var(--o-muted); }

.cand-row { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--o-line); border-radius: 4px; background: rgba(16, 30, 49, 0.6); }
.cand-main { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 3px; }
.cand-main b { font-size: 12.5px; font-weight: 500; color: var(--o-text); }
.cand-type { font-size: 11px; color: var(--o-muted); }
.cand-type em { font-size: 10px; color: var(--o-dim); }
.cand-conflict { display: flex; min-width: 0; align-items: center; gap: 4px; font-size: 11px; color: #f0a13a; }
.cand-conflict em { overflow: hidden; font-style: normal; text-overflow: ellipsis; white-space: nowrap; }
.cand-ok { font-size: 11px; color: var(--o-dim); }
.cand-side { display: flex; flex-shrink: 0; align-items: center; gap: 8px; }
.cand-score { display: flex; width: 62px; flex-direction: column; gap: 4px; }
.cand-score b { font-family: Consolas, monospace; font-size: 12px; font-weight: 500; color: var(--o-text); }
.cand-score.is-low b { color: #f0a13a; }
.mini-button { height: 24px; padding: 0 9px; border: 1px solid var(--o-line-strong); border-radius: 3px; background: transparent; color: var(--o-text-sub); font: inherit; font-size: 11.5px; cursor: pointer; }
.mini-button:hover { border-color: var(--o-accent); color: var(--o-accent); }
.mini-button.is-ok { border-color: rgba(30, 187, 108, 0.5); color: #1ebb6c; }
.mini-button.is-ok:hover { background: rgba(30, 187, 108, 0.12); }

@media (max-width: 1400px) {
  .home-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1.36fr); }
  .keyword-box { width: 196px; }
}
@media (max-width: 1330px) {
  .toolbar { gap: 8px; padding: 10px 12px; }
  .keyword-box { width: 168px; }
  .toolbar-field select { min-width: 84px; }
  .toolbar-field > span { font-size: 11.5px; }
}
@media (max-width: 1180px) {
  .home-grid { height: auto; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto; }
  .feature-card { grid-row: auto; min-height: 200px; }
  .asset-row { grid-template-columns: minmax(0, 1fr); }
  .detail-hero { grid-template-columns: 108px minmax(0, 1fr); }
  .detail-score { grid-column: 1 / -1; padding-left: 0; border-left: 0; border-top: 1px dashed var(--o-line-strong); padding-top: 10px; }
  .detail-grid { grid-template-columns: minmax(0, 1fr); }
  .field-list { grid-template-columns: minmax(0, 1fr); }
}
@media (max-height: 820px) {
  .nav-item { min-height: 52px; }
  .home-grid { height: 386px; }
  .asset-card { min-height: 76px; }
  .region-card { gap: 5px; padding: 8px 11px; }
}

/* ---------- 顶栏智能助手入口 ---------- */
.osint-topbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  height: 46px;
}
.manual-entry-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid rgba(23, 199, 187, 0.55);
  border-radius: 4px;
  background: rgba(23, 199, 187, 0.14);
  color: #62e6dc;
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}
.manual-entry-btn:hover {
  background: rgba(23, 199, 187, 0.24);
  border-color: #17c7bb;
}
.manual-drawer { width: min(560px, 94vw); }
.manual-body { display: flex; flex-direction: column; gap: 12px; }
.tpl-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.tpl-tab {
  padding: 5px 10px;
  border-radius: 4px;
  border: 1px solid var(--o-line-strong);
  background: transparent;
  color: var(--o-text-sub);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.tpl-tab.is-on {
  border-color: var(--o-accent);
  background: rgba(100, 184, 255, 0.16);
  color: #eaf4ff;
}
.manual-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.m-field { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--o-text-sub); }
.m-field.m-span2 { grid-column: 1 / -1; }
.m-field input,
.m-field select,
.m-field textarea {
  padding: 7px 9px;
  border-radius: 4px;
  border: 1px solid var(--o-line-strong);
  background: rgba(7, 17, 30, 0.85);
  color: var(--o-text);
  font: inherit;
  font-size: 12.5px;
}
.manual-foot { display: flex; justify-content: flex-end; gap: 10px; padding-top: 8px; border-top: 1px solid var(--o-line); }
.primary-button {
  height: 32px;
  padding: 0 14px;
  border-radius: 4px;
  border: 1px solid rgba(100, 184, 255, 0.65);
  background: rgba(54, 134, 224, 0.3);
  color: #eef6ff;
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.assistant-entry {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--o-line-strong);
  border-radius: 4px;
  background: transparent;
  color: var(--o-text-sub);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
}
.assistant-entry :deep(.icon-glyph) { color: var(--o-accent); }
.assistant-entry:hover { border-color: var(--o-accent); color: var(--o-accent); }
.assistant-entry.is-active {
  border-color: var(--o-accent);
  background: rgba(100, 184, 255, 0.12);
  color: var(--o-accent);
}
</style>
