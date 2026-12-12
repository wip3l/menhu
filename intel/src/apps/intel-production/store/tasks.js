// 情报综合与分析系统 · 统一分析任务状态仓库
// 监测区域已并入分析任务参数（task.params.areas），不再单独维护全局区域库；
// 内置常用空域（PRESET_AREAS）仅作为任务配置页快速载入模板使用。
import { reactive } from 'vue'
import {
  AREAS,
  TARGET_TYPES,
  RADAR_MODES,
  COMM_SIGNAL_TYPES,
  ROUTE_CATEGORIES,
} from '../data/world.js'
import {
  AIRPORT_BASE_LIST,
  ALL_TARGET_MODELS,
  COMM_SIGNAL_CATEGORY_LIST,
  FREQ_BAND_LIST,
  buildRulesFromLegacyParams,
  extractDerivedFilterFields,
  formatUniversalObjectFilters,
  stripFieldFromRules,
} from '../data/taskFilterSchema.js'

const TASK_STORAGE_KEY = 'ew_intel_unified_tasks_v2'
const LEGACY_AREA_STORAGE_KEY = 'ew_intel_managed_areas_v1'

export function cloneArea(area) {
  if (!area) return null
  return {
    id: area.id,
    name: area.name || '',
    kind: area.kind || 'task',
    taskKind: area.kind === 'task' ? (area.taskKind || '巡逻') : undefined,
    color: area.color || (area.kind === 'task' ? '#ef7777' : '#17c7bb'),
    coords: Array.isArray(area.coords) ? area.coords.map((c) => [Number(c[0]), Number(c[1])]) : [],
    center: Array.isArray(area.center) && area.center.length === 2
      ? [Number(area.center[0]), Number(area.center[1])]
      : calcAreaCentroid(area.coords),
    note: area.note || '',
  }
}

function calcAreaCentroid(coords) {
  if (!Array.isArray(coords) || !coords.length) return [-5.0, 32.0]
  const lon = coords.reduce((s, c) => s + Number(c[0] || 0), 0) / coords.length
  const lat = coords.reduce((s, c) => s + Number(c[1] || 0), 0) / coords.length
  return [+lon.toFixed(3), +lat.toFixed(3)]
}

// 内置常用战术空域模板（只读参考，供任务内按需快速载入后独立编辑）
export const PRESET_AREAS = AREAS.map((a) => cloneArea(a))

// 6 类分析任务元数据
export const TASK_TYPES = [
  {
    key: 'area',
    label: '区域活动分析',
    shortLabel: '区域活动',
    desc: '空域热力密度、目标进出停留、任务区域行为与轨迹形态',
    icon: 'icon-spatio-temporal',
    color: '#17c7bb',
    tagType: 'success',
    prefix: 'AR',
  },
  {
    key: 'time',
    label: '时间规律分析',
    shortLabel: '时间规律',
    desc: '小时/周-时热力分布、出动强度变化与分时段频次统计',
    icon: 'icon-time',
    color: '#64b8ff',
    tagType: 'primary',
    prefix: 'TM',
  },
  {
    key: 'route',
    label: '主要航线分析',
    shortLabel: '主要航线',
    desc: '入航线/任务航线/出航线聚类提取、GIS分布与使用规律',
    icon: 'icon-trajectory',
    color: '#7e5cf3',
    tagType: 'primary',
    prefix: 'RT',
  },
  {
    key: 'airport',
    label: '起降与进近分析',
    shortLabel: '起降分析',
    desc: '空军基地辐射圈起降架次、潮汐频次与进近空域扇区研判',
    icon: 'icon-landing',
    color: '#38bdf8',
    tagType: 'info',
    prefix: 'AP',
  },
  {
    key: 'em',
    label: '载荷规律分析',
    shortLabel: '载荷规律',
    desc: '雷达开关机分布、扫描/射频特征及定频通信调制/带宽规律',
    icon: 'icon-radio',
    color: '#ef7777',
    tagType: 'danger',
    prefix: 'EM',
  },
  {
    key: 'commnet',
    label: '通信组网分析',
    shortLabel: '通信组网',
    desc: '物理组网拓扑、频段活跃度、组网规模与出入网规律',
    icon: 'icon-connection',
    color: '#aa87f5',
    tagType: 'warning',
    prefix: 'CN',
  },
]

export const TASK_TYPE_MAP = Object.fromEntries(TASK_TYPES.map((t) => [t.key, t]))

export const AIRPORT_BASES = AIRPORT_BASE_LIST
const AIRPORT_BASE_NAME_SET = new Set(AIRPORT_BASES.map((a) => a.name))
export const FREQ_BANDS = FREQ_BAND_LIST
export const COMM_SIGNAL_CATEGORIES = COMM_SIGNAL_CATEGORY_LIST
export const ALL_MODELS = ALL_TARGET_MODELS

export const STATUS_TAG_MAP = {
  已完成: 'success',
  分析中: 'warning',
  未分析: 'info',
  分析失败: 'danger',
}

// 不同任务类型的默认参数模板
export function defaultParamsForType(type) {
  const base = {
    timeRange: ['2026-04-01', '2026-09-30'],
    // 统一通用对象筛选参数（关键词 + 嵌套「且/或」条件树）
    objectKeyword: '',
    objectRules: null,
    // 衍生结构化字段（由通用筛选条件自动同步，供结果视图消费）
    targetTypes: [],
    targetModels: [],
    targetCountries: [],
    areaIds: [],
    areas: [],
    // 主要航线专项参数
    routeCategories: [...ROUTE_CATEGORIES],
    minSorties: 15,
    // 起降分析专项参数
    airportNames: [],
    radiusKm: 100,
    // 载荷规律专项参数
    payloadTypes: ['radar', 'comm'],
    commSignals: [],
    fixHop: '',
    // 通信组网衍生字段
    netIds: [],
    commTargetIds: [],
    freqBands: [],
  }
  if (type === 'airport') {
    base.timeRange = ['2026-09-01', '2026-11-30']
    base.radiusKm = 100
  } else if (type === 'commnet') {
    base.netIds = []
  }
  return base
}

function nowText() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

// 预置 12 条涵盖 6 大分析类型的示范任务（参数完整结构化）
function createSeedTasks() {
  return [
    {
      id: 'T-AR-04',
      type: 'area',
      name: '10月任务区域A1 演训密度与轨迹形态复核',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-10-27 14:10',
      lastRunAt: '2026-10-29 10:15',
      params: {
        ...defaultParamsForType('area'),
        timeRange: ['2026-10-01', '2026-10-29'],
        areaIds: ['TA-A1'],
        targetTypes: ['战斗机', '预警机'],
        targetModels: ['F-16V Block 70/72'],
      },
    },
    {
      id: 'T-AR-01',
      type: 'area',
      name: '任务区域A1 半年空域热力与行为规律分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-09-27 11:20',
      lastRunAt: '2026-10-09 17:33',
      params: {
        ...defaultParamsForType('area'),
        timeRange: ['2026-04-01', '2026-09-30'],
        areaIds: ['TA-A1'],
        targetTypes: ['战斗机', '侦察机', '无人机'],
      },
    },
    {
      id: 'T-AR-02',
      type: 'area',
      name: '任务区域B1 战斗机与预警机协同活动分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师C',
      createdAt: '2026-09-30 09:05',
      lastRunAt: '2026-10-08 14:47',
      params: {
        ...defaultParamsForType('area'),
        timeRange: ['2026-05-01', '2026-09-30'],
        areaIds: ['TA-B1'],
        targetTypes: ['战斗机', '预警机'],
        targetModels: ['F-16V Block 70/72', '湾流 G550 预警机'],
      },
    },
    {
      id: 'T-TM-03',
      type: 'time',
      name: '任务区域A1 编队昼夜出动与周期时段规律',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-10-26 11:05',
      lastRunAt: '2026-10-28 16:10',
      params: {
        ...defaultParamsForType('time'),
        timeRange: ['2026-06-01', '2026-10-29'],
        targetTypes: ['战斗机', '电子战飞机'],
        targetModels: ['F-16V Block 70/72', '20F-ECM 电子干扰机'],
        areaIds: ['TA-A1'],
      },
    },
    {
      id: 'T-TM-01',
      type: 'time',
      name: 'F-16V Block 70/72 东部边境活动时间规律',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-09-28 09:12',
      lastRunAt: '2026-10-09 15:40',
      params: {
        ...defaultParamsForType('time'),
        timeRange: ['2026-04-01', '2026-09-30'],
        targetTypes: ['战斗机'],
        targetModels: ['F-16V Block 70/72'],
        areaIds: [],
      },
    },
    {
      id: 'T-TM-02',
      type: 'time',
      name: '无人机昼夜边境监视时段差异分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师B',
      createdAt: '2026-09-26 14:03',
      lastRunAt: '2026-10-08 11:26',
      params: {
        ...defaultParamsForType('time'),
        timeRange: ['2026-05-01', '2026-09-30'],
        targetTypes: ['无人机'],
        targetModels: ['苍鹭 TP 无人机', 'RQ-1 捕食者 XP'],
        areaIds: ['TA-B2'],
      },
    },
    {
      id: 'T-RT-03',
      type: 'route',
      name: '10月高频演训走廊复核聚类分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-10-28 16:40',
      lastRunAt: '2026-10-29 14:20',
      params: {
        ...defaultParamsForType('route'),
        timeRange: ['2026-10-01', '2026-10-29'],
        targetTypes: ['战斗机'],
        targetModels: ['F-16V Block 70/72'],
        areaIds: ['TA-A1', 'TA-B1'],
        routeCategories: ['入航线', '任务航线', '出航线'],
        minSorties: 12,
      },
    },
    {
      id: 'T-RT-01',
      type: 'route',
      name: '卡萨布兰卡—任务区A1/B1 主要航线聚类分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-09-25 09:44',
      lastRunAt: '2026-10-09 11:36',
      params: {
        ...defaultParamsForType('route'),
        timeRange: ['2026-04-01', '2026-09-30'],
        targetTypes: ['战斗机', '电子战飞机'],
        targetModels: ['F-16V Block 70/72', 'F-5E 虎II'],
        areaIds: ['TA-A1', 'TA-B1'],
        routeCategories: ['入航线', '任务航线', '出航线'],
        minSorties: 20,
      },
    },
    {
      id: 'T-RT-02',
      type: 'route',
      name: '任务区B1 往返进出航线使用频次规律',
      status: '已完成',
      hasResult: true,
      creator: '分析师B',
      createdAt: '2026-09-29 16:12',
      lastRunAt: '2026-10-07 15:08',
      params: {
        ...defaultParamsForType('route'),
        timeRange: ['2026-05-01', '2026-09-30'],
        targetTypes: [],
        areaIds: ['TA-B1'],
        routeCategories: ['入航线', '出航线'],
        minSorties: 15,
      },
    },
    {
      id: 'T-AP-01',
      type: 'airport',
      name: '摩洛哥9座空军基地起降潮汐与100km进近空域研判',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-10-01 08:50',
      lastRunAt: '2026-10-10 09:20',
      params: {
        ...defaultParamsForType('airport'),
        timeRange: ['2026-09-01', '2026-11-30'],
        airportNames: [],
        radiusKm: 100,
        targetTypes: ['战斗机', '预警机', '电子战飞机', '无人机'],
      },
    },
    {
      id: 'T-AP-02',
      type: 'airport',
      name: '本格里尔与拉巴特基地高频演训起降专题',
      status: '已完成',
      hasResult: true,
      creator: '分析师C',
      createdAt: '2026-10-04 14:15',
      lastRunAt: '2026-10-09 18:05',
      params: {
        ...defaultParamsForType('airport'),
        timeRange: ['2026-09-15', '2026-11-30'],
        airportNames: ['本格里尔空军基地', '拉巴特-萨莱空军基地', '乌季达前进机场'],
        radiusKm: 120,
        targetTypes: ['战斗机', '预警机'],
      },
    },
    {
      id: 'T-EM-01',
      type: 'em',
      name: '任务区A1/B1 机载雷达开关机与Link16载荷规律',
      status: '已完成',
      hasResult: true,
      creator: '分析师B',
      createdAt: '2026-09-24 10:31',
      lastRunAt: '2026-10-09 16:44',
      params: {
        ...defaultParamsForType('em'),
        timeRange: ['2026-04-01', '2026-09-30'],
        targetTypes: ['战斗机', '电子战飞机'],
        targetModels: ['F-16V Block 70/72', '20F-ECM 电子干扰机'],
        areaIds: ['TA-A1', 'TA-B1'],
        payloadTypes: ['radar', 'comm'],
        commSignals: ['Link16', 'TACAN'],
        fixHop: '跳频',
      },
    },
    {
      id: 'T-EM-02',
      type: 'em',
      name: '任务区A1 机载雷达开关机与扫描特征分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师A',
      createdAt: '2026-10-05 15:08',
      lastRunAt: '2026-10-10 10:12',
      params: {
        ...defaultParamsForType('em'),
        timeRange: ['2026-05-01', '2026-09-30'],
        targetTypes: ['战斗机'],
        areaIds: ['TA-A1'],
        payloadTypes: ['radar'],
      },
    },
    {
      id: 'T-CN-01',
      type: 'commnet',
      name: '重点空军作战协同网拓扑与用频规律分析',
      status: '已完成',
      hasResult: true,
      creator: '分析师B',
      createdAt: '2026-10-02 10:00',
      lastRunAt: '2026-10-09 19:15',
      params: {
        ...defaultParamsForType('commnet'),
        timeRange: ['2026-04-01', '2026-09-30'],
        netIds: ['NET-1107', 'NET-2318', 'NET-4502'],
        freqBands: ['UHF 225-400MHz', 'L波段 Link16', 'Ku/Ka 卫通'],
        areaIds: [],
      },
    },
    {
      id: 'T-AR-03',
      type: 'area',
      name: '直布罗陀海峡监视区常规活动强度监测',
      status: '未分析',
      hasResult: false,
      creator: '分析师B',
      createdAt: '2026-10-11 09:30',
      lastRunAt: '—',
      params: {
        ...defaultParamsForType('area'),
        timeRange: ['2026-06-01', '2026-09-30'],
        areaIds: ['NA-S1'],
        targetTypes: ['侦察机', '反潜机'],
      },
    },
  ]
}

function loadLegacyAreaPool() {
  const map = new Map()
  for (const a of PRESET_AREAS) map.set(a.id, a)
  try {
    const raw = localStorage.getItem(LEGACY_AREA_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.id && Array.isArray(item.coords) && item.coords.length >= 3) {
            map.set(item.id, cloneArea(item))
          }
        }
      }
    }
  } catch {
    /* ignore */
  }
  return map
}

const legacyAreaPool = loadLegacyAreaPool()

function normalizeTaskParams(rawParams, type) {
  const p = { ...defaultParamsForType(type), ...(rawParams || {}) }
  delete p.country
  delete p.compareMode
  delete p.radarModes
  delete p.radarType
  delete p.routeId
  if (Array.isArray(p.commSignals)) {
    p.commSignals = p.commSignals.filter((s) => s !== '卫星通信')
  }
  const rawAreas = Array.isArray(rawParams?.areas)
    ? rawParams.areas.filter((a) => a && Array.isArray(a.coords) && a.coords.length >= 3).map((a) => cloneArea(a))
    : []
  if (rawAreas.length) {
    p.areas = rawAreas
  } else if (Array.isArray(p.areaIds) && p.areaIds.length) {
    p.areas = p.areaIds
      .map((id) => legacyAreaPool.get(id))
      .filter(Boolean)
      .map((a) => cloneArea(a))
  } else {
    p.areas = []
  }
  p.areaIds = p.areas.map((a) => a.id)

  // 兼容旧版固定下拉参数 -> 迁移为通用条件筛选规则树；新任务及清空后的任务保持用户设置
  const hasUniversalFlag = Boolean(rawParams?._universalFilterReady)
  const hasUniversalData = Boolean(rawParams?.objectRules) || Boolean(String(rawParams?.objectKeyword || '').trim())
  if (!hasUniversalFlag && !hasUniversalData) {
    p.objectKeyword = ''
    p.objectRules = buildRulesFromLegacyParams(type, p)
  } else {
    p.objectKeyword = String(p.objectKeyword || '')
    p.objectRules = p.objectRules || null
  }
  // 起降分析：空军基地已独立为下拉多选参数，若旧缓存规则树中残留 airportName 条件则迁移并清理
  let migratedAirports = []
  if (type === 'airport' && p.objectRules) {
    migratedAirports = extractDerivedFilterFields('airport', '', p.objectRules).airportNames
    p.objectRules = stripFieldFromRules(p.objectRules, 'airportName')
  }

  const derived = extractDerivedFilterFields(type, p.objectKeyword, p.objectRules)
  p.targetTypes = derived.targetTypes
  p.targetModels = derived.targetModels
  p.targetCountries = derived.targetCountries
  if (type === 'airport') {
    const rawAirports = Array.isArray(rawParams?.airportNames)
      ? [...new Set(rawParams.airportNames.filter((n) => AIRPORT_BASE_NAME_SET.has(n)))]
      : []
    p.airportNames = rawAirports.length
      ? rawAirports
      : migratedAirports.filter((n) => AIRPORT_BASE_NAME_SET.has(n))
  } else {
    p.airportNames = derived.airportNames
  }
  p.commSignals = derived.commSignals
  p.fixHop = derived.fixHop
  p.netIds = derived.netIds
  p.freqBands = derived.freqBands
  p.commTargetIds = derived.commTargetIds
  p._universalFilterReady = true
  return p
}

function sanitizeTaskParams(task) {
  if (!task || !task.params) return task
  const p = normalizeTaskParams(task.params, task.type)
  const name = task.id === 'T-EM-02' && task.name.includes('RT-01')
    ? '任务区A1 机载雷达开关机与扫描特征分析'
    : task.name
  return { ...task, name, params: p }
}

const LINKED_SEED_FLAG = 'ew_intel_linked_tasks_seeded_v2'
const AREA_REPAIR_FLAG = 'ew_intel_area_ids_repaired_v1'
const LINKED_SEED_IDS = ['T-AR-04', 'T-TM-03', 'T-RT-03']

function loadTasks() {
  try {
    const raw = localStorage.getItem(TASK_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) {
        const list = parsed.map(sanitizeTaskParams)
        const seedMap = new Map(createSeedTasks().map((t) => [t.id, t]))
        let mutated = false
        if (!localStorage.getItem(LINKED_SEED_FLAG)) {
          for (const id of LINKED_SEED_IDS) {
            if (!list.some((t) => t.id === id) && seedMap.has(id)) {
              const seed = sanitizeTaskParams(seedMap.get(id))
              const firstSameType = list.findIndex((t) => t.type === seed.type)
              if (firstSameType >= 0) list.splice(firstSameType, 0, seed)
              else list.unshift(seed)
              mutated = true
            }
          }
        }
        if (!localStorage.getItem(AREA_REPAIR_FLAG)) {
          for (let i = 0; i < list.length; i++) {
            const t = list[i]
            const seed = seedMap.get(t.id)
            if (seed?.params?.areaIds?.length && !t.params?.areas?.length && !t.params?.areaIds?.length) {
              list[i] = sanitizeTaskParams({
                ...t,
                params: { ...t.params, areaIds: [...seed.params.areaIds], areas: [] },
              })
              mutated = true
            }
          }
        }
        try {
          if (mutated) localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(list))
          localStorage.setItem(LINKED_SEED_FLAG, '1')
          localStorage.setItem(AREA_REPAIR_FLAG, '1')
        } catch {
          /* ignore */
        }
        return list
      }
    }
  } catch {
    /* ignore */
  }
  const seeded = createSeedTasks().map(sanitizeTaskParams)
  try {
    localStorage.setItem(LINKED_SEED_FLAG, '1')
    localStorage.setItem(AREA_REPAIR_FLAG, '1')
  } catch {
    /* ignore */
  }
  return seeded
}

export const taskStore = reactive({
  tasks: loadTasks(),
  activeType: '',
  activeTaskId: '',
})

function persistTasks() {
  try {
    localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(taskStore.tasks))
  } catch {
    /* ignore */
  }
}

export function getAreaById(id) {
  return legacyAreaPool.get(id) || PRESET_AREAS.find((a) => a.id === id) || null
}

// 获取指定任务配置的分析区域列表（优先读取任务自有 areas，兼容旧 areaIds）
export function getTaskAreas(task) {
  const custom = task?.params?.areas
  if (Array.isArray(custom)) {
    return custom.filter((a) => a && Array.isArray(a.coords) && a.coords.length >= 3)
  }
  const ids = task?.params?.areaIds || []
  return ids.map((id) => getAreaById(id)).filter(Boolean)
}

// 格式化任务参数，用于列表列显示与结果页参数条
export function formatTimeRange(params) {
  const r = params?.timeRange
  if (Array.isArray(r) && r.length === 2 && r[0] && r[1]) {
    return `${r[0]} ~ ${r[1]}`
  }
  return '2026-04-01 ~ 2026-09-30'
}

export function formatObjectFilters(task) {
  return formatUniversalObjectFilters(task)
}

export function formatRegionInfo(task) {
  const p = task?.params || {}
  const areas = getTaskAreas(task)
  if (task?.type === 'airport') {
    const selected = Array.isArray(p.airportNames) ? p.airportNames : []
    const count = selected.length || AIRPORT_BASES.length
    const rKm = p.radiusKm || 100
    const baseText = selected.length === 1
      ? `${selected[0]} · 半径 ${rKm} km`
      : `${selected.length ? `${count}座基地` : `全部 ${AIRPORT_BASES.length} 座基地`} · 半径 ${rKm} km`
    const baseTitle = selected.length
      ? `${selected.join('、')} · 半径 ${rKm} km`
      : `全部 ${AIRPORT_BASES.length} 座空军基地 · 半径 ${rKm} km`
    if (areas.length) {
      const areaSuffix = areas.length === 1 ? areas[0].name : `${areas.length}个自定义区`
      return {
        text: `${baseText} + ${areaSuffix}`,
        title: `${baseTitle} + ${areas.map((a) => a.name).join('、')}`,
        kind: '机场辐射圈 + 区域',
      }
    }
    return {
      text: baseText,
      title: baseTitle,
      kind: '机场辐射圈',
    }
  }
  if (areas.length === 1) {
    return {
      text: areas[0].name,
      kind: areas[0].kind === 'task' ? '任务区域' : '普通区域',
    }
  }
  if (areas.length > 1) {
    return {
      text: `${areas[0].name} 等${areas.length}区`,
      kind: '多区域',
    }
  }
  return { text: task?.type === 'area' ? '待划定区域' : '全战区（不限）', kind: '' }
}

// 任务增删改与执行
export function createTask({ type, name, params, runNow = false }) {
  const meta = TASK_TYPE_MAP[type] || TASK_TYPES[0]
  const seq = String(taskStore.tasks.filter((t) => t.type === type).length + 1).padStart(2, '0')
  const now = nowText()
  const normalizedParams = normalizeTaskParams(params ? JSON.parse(JSON.stringify(params)) : defaultParamsForType(type), type)
  const task = {
    id: `T-${meta.prefix}-${seq}-${Date.now().toString(36).slice(-2).toUpperCase()}`,
    type,
    name: name.trim(),
    status: runNow ? '已完成' : '未分析',
    hasResult: Boolean(runNow),
    creator: '当前分析员',
    createdAt: now,
    lastRunAt: runNow ? now : '—',
    params: normalizedParams,
  }
  taskStore.tasks.unshift(task)
  persistTasks()
  return task
}

export function updateTask(id, { type, name, params, runNow = false }) {
  const target = taskStore.tasks.find((t) => t.id === id)
  if (!target) return null
  if (type) target.type = type
  if (typeof name === 'string' && name.trim()) target.name = name.trim()
  if (params) {
    target.params = normalizeTaskParams(JSON.parse(JSON.stringify(params)), target.type)
  }
  if (runNow) {
    target.status = '已完成'
    target.hasResult = true
    target.lastRunAt = nowText()
  }
  persistTasks()
  return target
}

export function markTaskRunning(id) {
  const target = taskStore.tasks.find((t) => t.id === id)
  if (!target) return null
  target.status = '分析中'
  persistTasks()
  return target
}

export function markTaskDone(id) {
  const target = taskStore.tasks.find((t) => t.id === id)
  if (!target) return null
  target.status = '已完成'
  target.hasResult = true
  target.lastRunAt = nowText()
  persistTasks()
  return target
}

export function deleteTask(id) {
  const idx = taskStore.tasks.findIndex((t) => t.id === id)
  if (idx > -1) {
    taskStore.tasks.splice(idx, 1)
    persistTasks()
  }
}

export { TARGET_TYPES, RADAR_MODES, COMM_SIGNAL_TYPES, ROUTE_CATEGORIES }
