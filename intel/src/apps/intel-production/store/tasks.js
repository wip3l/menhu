// 情报综合与分析系统 · 统一分析任务与监测区域状态仓库
// 统一管理 6 类分析任务（区域活动 / 时间规律 / 主要航线 / 起降分析 / 载荷规律 / 通信组网），
// 所有任务共享结构化参数模型，列表与结果视图直接消费同一份任务参数。
import { reactive } from 'vue'
import {
  AREAS,
  COMM_NETS,
  MODELS,
  ROUTES,
  TARGET_TYPES,
  RADAR_MODES,
  COMM_SIGNAL_TYPES,
  ROUTE_CATEGORIES,
} from '../data/world.js'

const TASK_STORAGE_KEY = 'ew_intel_unified_tasks_v2'
const AREA_STORAGE_KEY = 'ew_intel_managed_areas_v1'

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
    desc: '小时/周-时热力分布、日/月活动趋势与周期性规律识别',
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
    desc: '雷达开关机区域热力、工作模式及通信调制/频率/带宽规律',
    icon: 'icon-radio',
    color: '#ef7777',
    tagType: 'danger',
    prefix: 'EM',
  },
  {
    key: 'commnet',
    label: '通信组网分析',
    shortLabel: '通信组网',
    desc: '物理/逻辑组网拓扑、频段活跃度、组网规模与出入网规律',
    icon: 'icon-connection',
    color: '#aa87f5',
    tagType: 'warning',
    prefix: 'CN',
  },
]

export const TASK_TYPE_MAP = Object.fromEntries(TASK_TYPES.map((t) => [t.key, t]))

export const AIRPORT_BASES = [
  { name: '本格里尔空军基地', icao: 'GMFM', lon: -7.91, lat: 32.13, sector: '040°~115° 东北向进离场', dailySorties: 24, fleet: 'F-16V Block 70/72、F-16CJ Blk 52', status: '高频演训' },
  { name: '拉巴特-萨莱空军基地', icao: 'GMME', lon: -6.75, lat: 34.05, sector: '270°~035° 西北近海扇区', dailySorties: 19, fleet: '湾流 G550 预警机、20F-ECM 电子干扰机', status: '高频演训' },
  { name: '梅克内斯-巴萨廷基地', icao: 'GMFM2', lon: -5.52, lat: 33.88, sector: '060°~140° 东向边境通道', dailySorties: 16, fleet: 'F-5E 虎II、C-130H 运输机', status: '常态运行' },
  { name: '西迪苏利曼基地', icao: 'GMSL', lon: -6.05, lat: 34.23, sector: '030°~110° 东北向', dailySorties: 12, fleet: '幻影 F1CH 战斗机', status: '常态运行' },
  { name: '乌季达前进机场', icao: 'GMFO', lon: -1.92, lat: 34.78, sector: '120°~210° 东南部边境扇区', dailySorties: 14, fleet: '苍鹭 TP 侦察无人机、前沿轮驻战机', status: '高频演训' },
  { name: '盖尼特拉空军基地', icao: 'GMMY', lon: -6.60, lat: 34.30, sector: '290°~020° 滨海巡逻扇区', dailySorties: 11, fleet: '侦察无人机、海上巡逻机', status: '常态运行' },
  { name: '马拉喀什基地', icao: 'GMMX', lon: -8.04, lat: 31.61, sector: '080°~150° 东向转场', dailySorties: 9, fleet: '教练机、后勤支援运输机', status: '常态运行' },
  { name: '卡萨布兰卡基地', icao: 'GMMN', lon: -7.59, lat: 33.37, sector: '240°~330° 大西洋扇区', dailySorties: 8, fleet: '战略运输与加油支援', status: '常态运行' },
  { name: '阿加迪尔前进基地', icao: 'GMAD', lon: -9.41, lat: 30.32, sector: '130°~220° 南向扇区', dailySorties: 7, fleet: '轻型巡逻机、直升机', status: '常态运行' },
]

export const FREQ_BANDS = [
  'VHF 118-137MHz',
  'UHF 225-400MHz',
  'L波段 Link16',
  'Ku/Ka 卫通',
]

export const COMPARE_MODES = [
  { value: 'none', label: '不设对比' },
  { value: 'prev_period', label: '上一周期对比' },
  { value: 'q2_q3', label: '二季度 vs 三季度' },
  { value: 'work_rest', label: '工作日 vs 周末' },
]

export const ALL_MODELS = [...new Set(Object.values(MODELS).flat())]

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
    targetTypes: [],
    targetModels: [],
    country: '',
    areaIds: [],
    compareMode: 'prev_period',
    // 主要航线参数
    routeCategories: [...ROUTE_CATEGORIES],
    minSorties: 15,
    // 起降分析参数
    airportNames: [],
    radiusKm: 100,
    // 载荷规律参数
    payloadTypes: ['radar', 'comm'],
    radarModes: [],
    radarType: '',
    commSignals: [],
    fixHop: '',
    routeId: '',
    // 通信组网参数
    netIds: [],
    commTargetIds: [],
    freqBands: [],
  }
  if (type === 'area') {
    base.areaIds = ['TA-A1']
  } else if (type === 'airport') {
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
        country: '摩洛哥',
        compareMode: 'q2_q3',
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
        country: '摩洛哥',
        compareMode: 'prev_period',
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
        country: '摩洛哥',
        areaIds: [],
        compareMode: 'prev_period',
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
        compareMode: 'work_rest',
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
        radarModes: ['搜索', '跟踪', '边扫描边跟踪'],
        commSignals: ['Link16', 'TACAN'],
        fixHop: '跳频',
      },
    },
    {
      id: 'T-EM-02',
      type: 'em',
      name: 'RT-01 航线阶段雷达模式转换特征挖掘',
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
        routeId: 'RT-01',
        payloadTypes: ['radar'],
        radarModes: ['搜索', '跟踪'],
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
        compareMode: 'none',
      },
    },
  ]
}

function loadAreas() {
  try {
    const raw = localStorage.getItem(AREA_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    /* ignore */
  }
  return AREAS.map((a) => ({ ...a, coords: a.coords.map((c) => [...c]), center: [...a.center] }))
}

function loadTasks() {
  try {
    const raw = localStorage.getItem(TASK_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    /* ignore */
  }
  return createSeedTasks()
}

export const taskStore = reactive({
  tasks: loadTasks(),
  areas: loadAreas(),
})

function persistTasks() {
  try {
    localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(taskStore.tasks))
  } catch {
    /* ignore */
  }
}

function persistAreas() {
  try {
    localStorage.setItem(AREA_STORAGE_KEY, JSON.stringify(taskStore.areas))
  } catch {
    /* ignore */
  }
}

export function getAreaById(id) {
  return taskStore.areas.find((a) => a.id === id) || AREAS.find((a) => a.id === id) || null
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
  const p = task?.params || {}
  const chips = []

  if (task?.type === 'commnet') {
    if (p.netIds?.length) {
      chips.push({ label: '通信网', value: p.netIds.length <= 2 ? p.netIds.join('、') : `${p.netIds.slice(0, 2).join('、')} 等${p.netIds.length}网`, tone: 'purple' })
    } else {
      chips.push({ label: '通信网', value: `全部 (${COMM_NETS.length}网)`, tone: 'purple' })
    }
    if (p.commTargetIds?.length) {
      chips.push({ label: '成员', value: `${p.commTargetIds.length}个指定目标`, tone: 'blue' })
    }
    return chips
  }

  if (task?.type === 'airport') {
    if (p.airportNames?.length) {
      chips.push({ label: '基地', value: p.airportNames.length <= 2 ? p.airportNames.join('、') : `${p.airportNames[0]} 等${p.airportNames.length}座`, tone: 'blue' })
    } else {
      chips.push({ label: '基地', value: `全部 (${AIRPORT_BASES.length}座)`, tone: 'blue' })
    }
    if (p.targetTypes?.length) {
      chips.push({ label: '机型', value: p.targetTypes.length <= 2 ? p.targetTypes.join('/') : `${p.targetTypes.slice(0, 2).join('/')}等${p.targetTypes.length}类`, tone: 'teal' })
    } else {
      chips.push({ label: '机型', value: '全部机型', tone: 'teal' })
    }
    return chips
  }

  if (p.targetTypes?.length) {
    chips.push({
      label: '类型',
      value: p.targetTypes.length <= 2 ? p.targetTypes.join('/') : `${p.targetTypes.slice(0, 2).join('/')} 等${p.targetTypes.length}类`,
      tone: 'blue',
    })
  } else {
    chips.push({ label: '类型', value: '全类型目标', tone: 'blue' })
  }

  if (p.targetModels?.length) {
    chips.push({
      label: '型号',
      value: p.targetModels.length === 1 ? p.targetModels[0] : `${p.targetModels[0]} 等${p.targetModels.length}型`,
      tone: 'teal',
    })
  }
  if (p.country) {
    chips.push({ label: '国家', value: p.country, tone: 'amber' })
  }
  return chips
}

export function formatRegionInfo(task) {
  const p = task?.params || {}
  if (task?.type === 'airport') {
    const count = p.airportNames?.length || AIRPORT_BASES.length
    return {
      text: p.airportNames?.length === 1 ? p.airportNames[0] : `${count}座基地 · 半径 ${p.radiusKm || 100} km`,
      kind: '机场辐射圈',
    }
  }
  if (p.routeId) {
    const rt = ROUTES.find((r) => r.id === p.routeId)
    if (rt) return { text: `${rt.id} ${rt.name}`, kind: '航线范围' }
  }
  if (p.areaIds?.length) {
    const areas = p.areaIds.map((id) => getAreaById(id)).filter(Boolean)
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
  }
  return { text: '全战区（不限）', kind: '' }
}

export function formatExtraParams(task) {
  const p = task?.params || {}
  const chips = []
  if (task?.type === 'area' || task?.type === 'time') {
    const cmp = COMPARE_MODES.find((c) => c.value === p.compareMode)
    if (cmp && cmp.value !== 'none') {
      chips.push({ label: '对比', value: cmp.label, tone: 'amber' })
    }
  } else if (task?.type === 'route') {
    const cats = p.routeCategories?.length ? p.routeCategories : ROUTE_CATEGORIES
    chips.push({ label: '归口', value: cats.length === 3 ? '入/任务/出航线' : cats.join('/'), tone: 'purple' })
    if (p.minSorties) chips.push({ label: '阈值', value: `≥${p.minSorties}航次`, tone: 'blue' })
  } else if (task?.type === 'airport') {
    chips.push({ label: '辐射半径', value: `${p.radiusKm || 100} km`, tone: 'teal' })
  } else if (task?.type === 'em') {
    const types = p.payloadTypes?.length ? p.payloadTypes : ['radar', 'comm']
    const labels = types.map((k) => (k === 'radar' ? '雷达' : '通信'))
    chips.push({ label: '载荷', value: labels.join('+'), tone: 'rose' })
    if (p.radarModes?.length) chips.push({ label: '模式', value: p.radarModes.slice(0, 2).join('/'), tone: 'amber' })
    if (p.commSignals?.length) chips.push({ label: '信号', value: p.commSignals.slice(0, 2).join('/'), tone: 'blue' })
    if (p.fixHop) chips.push({ label: '体制', value: p.fixHop, tone: 'teal' })
  } else if (task?.type === 'commnet') {
    if (p.freqBands?.length) {
      chips.push({ label: '频段', value: p.freqBands.length <= 2 ? p.freqBands.join('/') : `${p.freqBands.length}个频段`, tone: 'teal' })
    } else {
      chips.push({ label: '频段', value: '全频段', tone: 'teal' })
    }
  }
  return chips
}

// 任务增删改与执行
export function createTask({ type, name, params, runNow = true }) {
  const meta = TASK_TYPE_MAP[type] || TASK_TYPES[0]
  const seq = String(taskStore.tasks.filter((t) => t.type === type).length + 1).padStart(2, '0')
  const now = nowText()
  const task = {
    id: `T-${meta.prefix}-${seq}-${Date.now().toString(36).slice(-2).toUpperCase()}`,
    type,
    name: name.trim(),
    status: runNow ? '已完成' : '未分析',
    hasResult: Boolean(runNow),
    creator: '当前分析员',
    createdAt: now,
    lastRunAt: runNow ? now : '—',
    params: JSON.parse(JSON.stringify(params)),
  }
  taskStore.tasks.unshift(task)
  persistTasks()
  return task
}

export function updateTask(id, { type, name, params, runNow = true }) {
  const target = taskStore.tasks.find((t) => t.id === id)
  if (!target) return null
  target.type = type
  target.name = name.trim()
  target.params = JSON.parse(JSON.stringify(params))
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

// 区域管理操作
export function saveArea(area) {
  const idx = taskStore.areas.findIndex((a) => a.id === area.id)
  if (idx > -1) {
    taskStore.areas[idx] = { ...taskStore.areas[idx], ...area }
  } else {
    taskStore.areas.push(area)
  }
  persistAreas()
}

export function removeArea(id) {
  const idx = taskStore.areas.findIndex((a) => a.id === id)
  if (idx > -1) {
    taskStore.areas.splice(idx, 1)
    persistAreas()
  }
}

export function resetDefaultAreas() {
  taskStore.areas.splice(
    0,
    taskStore.areas.length,
    ...AREAS.map((a) => ({ ...a, coords: a.coords.map((c) => [...c]), center: [...a.center] }))
  )
  persistAreas()
}

export { TARGET_TYPES, RADAR_MODES, COMM_SIGNAL_TYPES, ROUTE_CATEGORIES }
