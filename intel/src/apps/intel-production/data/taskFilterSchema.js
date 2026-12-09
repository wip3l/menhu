// 情报综合与分析系统 · 6 类分析任务通用筛选字段 Schema、常用预设及兼容转换
// 统一复用 UniversalSearchBar / ConditionFilterDialog / UniversalSearchTags，
// 并实现任务参数筛选与 GIS 轨迹热力 / 雷达开关机热力的单入口实时联动。
import {
  COMM_NETS,
  COMM_TARGETS,
  COUNTRIES,
  FIXED_HOP_MODES,
  MODELS,
  RADAR_MODES,
  RADAR_TYPES,
  TARGET_TYPES,
} from './world.js'
import { HEATMAP_FILTER_PRESETS, HEATMAP_SEARCH_FIELDS, HEATMAP_SOURCES } from './heatmap.js'
import { RADAR_BANDS } from './radarSwitchHeatmap.js'
import {
  countConditions,
  describeCondition,
  nextNodeId,
  OPERATOR_META,
  operatorNeedsValue,
  summarizeRules,
  toFieldsMap,
} from '../utils/conditionQuery.js'

export const AIRPORT_BASE_LIST = [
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

export const FREQ_BAND_LIST = [
  'VHF 118-137MHz',
  'UHF 225-400MHz',
  'L波段 Link16',
  'Ku/Ka 卫通',
]

export const COMM_SIGNAL_CATEGORY_LIST = ['定频', '跳频', 'Link16', 'IFF', 'TACAN', 'TTNT']
export const ALL_TARGET_MODELS = [...new Set(Object.values(MODELS).flat())]

const AIRPORT_NAMES = AIRPORT_BASE_LIST.map((a) => a.name)
const COMM_NET_IDS = COMM_NETS.map((n) => n.id)
const COMM_TARGET_IDS = COMM_TARGETS.map((c) => c.id)

// 起降分析专用字段集
const AIRPORT_SEARCH_FIELDS = [
  { key: 'airportName', label: '空军基地', type: 'enum', options: AIRPORT_NAMES },
  { key: 'type', label: '起降机型', type: 'enum', options: TARGET_TYPES },
  { key: 'model', label: '目标型号', type: 'enum', options: ALL_TARGET_MODELS },
  { key: 'targetId', label: '目标编号', type: 'text', placeholder: '如 FT-260801' },
  { key: 'country', label: '国家/地区', type: 'enum', options: COUNTRIES },
  { key: 'altitude', label: '飞行高度', type: 'number', unit: 'm', placeholder: '如 6000' },
  { key: 'speed', label: '巡航速度', type: 'number', unit: 'km/h', placeholder: '如 700' },
  { key: 'source', label: '观测来源', type: 'enum', options: HEATMAP_SOURCES },
]

const AIRPORT_FILTER_PRESETS = [
  {
    label: '高频演训主力基地',
    rules: {
      id: 'ap-hot-bases',
      logic: 'and',
      children: [
        { id: 'ap-hb-1', field: 'airportName', operator: 'in', value: ['本格里尔空军基地', '拉巴特-萨莱空军基地', '乌季达前进机场'] },
      ],
    },
  },
  {
    label: '战斗机与预警机起降',
    rules: {
      id: 'ap-fighter-aew',
      logic: 'and',
      children: [
        { id: 'ap-fa-1', field: 'type', operator: 'in', value: ['战斗机', '预警机'] },
      ],
    },
  },
  {
    label: '乌季达前沿无人机',
    rules: {
      id: 'ap-uav-front',
      logic: 'and',
      children: [
        { id: 'ap-uf-1', field: 'airportName', operator: 'eq', value: '乌季达前进机场' },
        { id: 'ap-uf-2', field: 'type', operator: 'eq', value: '无人机' },
      ],
    },
  },
]

// 载荷规律分析专用字段集（融合雷达辐射源 + 通信信号 + 载机目标）
const EM_SEARCH_FIELDS = [
  { key: 'type', label: '目标类型', type: 'enum', options: TARGET_TYPES },
  { key: 'model', label: '目标型号', type: 'enum', options: ALL_TARGET_MODELS },
  { key: 'targetId', label: '目标编号', type: 'text', placeholder: '如 FT-260801' },
  { key: 'emitterId', label: '辐射源编号', type: 'text', placeholder: '如 RE-261021' },
  { key: 'radarType', label: '雷达类型', type: 'enum', options: RADAR_TYPES },
  { key: 'band', label: '雷达频段', type: 'enum', options: RADAR_BANDS },
  { key: 'radarMode', label: '雷达工作模式', type: 'enum', options: RADAR_MODES },
  { key: 'durationSec', label: '持续开机时长', type: 'number', unit: 's', placeholder: '如 300' },
  { key: 'rfGhz', label: '载频中心', type: 'number', unit: 'GHz', placeholder: '如 9.5' },
  { key: 'commSignal', label: '通信信号类型', type: 'enum', options: COMM_SIGNAL_CATEGORY_LIST },
  { key: 'fixHop', label: '传输体制', type: 'enum', options: FIXED_HOP_MODES },
  { key: 'country', label: '国家/地区', type: 'enum', options: COUNTRIES },
  { key: 'onArea', label: '开机所在区域', type: 'text', placeholder: '如 任务区域A1 / 未纳管空域' },
  { key: 'offArea', label: '关机所在区域', type: 'text', placeholder: '如 任务区域B1 / 未纳管空域' },
]

const EM_FILTER_PRESETS = [
  {
    label: '火控雷达长时间开机',
    rules: {
      id: 'em-fc-long',
      logic: 'and',
      children: [
        { id: 'em-fl-1', field: 'radarType', operator: 'eq', value: RADAR_TYPES[0] },
        { id: 'em-fl-2', field: 'durationSec', operator: 'gte', value: 360 },
      ],
    },
  },
  {
    label: '战机/电子战 Link16 跳频',
    rules: {
      id: 'em-link16-hop',
      logic: 'and',
      children: [
        { id: 'em-lh-1', field: 'type', operator: 'in', value: ['战斗机', '电子战飞机'] },
        { id: 'em-lh-2', field: 'commSignal', operator: 'in', value: ['Link16', 'TACAN'] },
        { id: 'em-lh-3', field: 'fixHop', operator: 'eq', value: '跳频' },
      ],
    },
  },
  {
    label: 'S波段预警或跟踪照射',
    rules: {
      id: 'em-s-track',
      logic: 'or',
      children: [
        { id: 'em-st-1', field: 'band', operator: 'eq', value: 'S 波段' },
        { id: 'em-st-2', field: 'radarMode', operator: 'eq', value: '跟踪' },
      ],
    },
  },
  {
    label: '未纳管空域开机热点',
    rules: {
      id: 'em-unmanaged-on',
      logic: 'and',
      children: [
        { id: 'em-uo-1', field: 'onArea', operator: 'eq', value: '未纳管空域' },
      ],
    },
  },
]

// 通信组网分析专用字段集
const COMMNET_SEARCH_FIELDS = [
  { key: 'netId', label: '通信网编号', type: 'enum', options: COMM_NET_IDS },
  { key: 'freqBand', label: '关注频段', type: 'enum', options: FREQ_BAND_LIST },
  { key: 'commTargetId', label: '通信目标', type: 'enum', options: COMM_TARGET_IDS },
  { key: 'type', label: '载机类型', type: 'enum', options: TARGET_TYPES },
  { key: 'model', label: '载机型号', type: 'enum', options: ALL_TARGET_MODELS },
  { key: 'commSignal', label: '通信信号体制', type: 'enum', options: COMM_SIGNAL_CATEGORY_LIST },
  { key: 'fixHop', label: '传输体制', type: 'enum', options: FIXED_HOP_MODES },
  { key: 'country', label: '国家/地区', type: 'enum', options: COUNTRIES },
]

const COMMNET_FILTER_PRESETS = [
  {
    label: '重点空军协同网',
    rules: {
      id: 'cn-core-nets',
      logic: 'and',
      children: [
        { id: 'cn-cn-1', field: 'netId', operator: 'in', value: ['NET-1107', 'NET-2318', 'NET-4502'] },
      ],
    },
  },
  {
    label: 'UHF / Link16 高频通联',
    rules: {
      id: 'cn-uhf-l16',
      logic: 'and',
      children: [
        { id: 'cn-ul-1', field: 'freqBand', operator: 'in', value: ['UHF 225-400MHz', 'L波段 Link16'] },
      ],
    },
  },
  {
    label: '预警与战机协同成员',
    rules: {
      id: 'cn-aew-fighter',
      logic: 'and',
      children: [
        { id: 'cn-af-1', field: 'type', operator: 'in', value: ['预警机', '战斗机', '电子战飞机'] },
      ],
    },
  },
]

// 6 类任务统一通用筛选配置映射
export const TASK_FILTER_SCHEMAS = {
  area: {
    label: '分析对象',
    placeholder: '搜索目标类型、型号、编号、载荷…',
    dialogTitle: '区域活动分析 · 通用条件筛选',
    fields: HEATMAP_SEARCH_FIELDS,
    presets: HEATMAP_FILTER_PRESETS,
    emptyText: '全类型目标',
    emptyTone: 'blue',
  },
  time: {
    label: '分析对象',
    placeholder: '搜索目标类型、型号、编号、基地…',
    dialogTitle: '时间规律分析 · 通用条件筛选',
    fields: HEATMAP_SEARCH_FIELDS,
    presets: HEATMAP_FILTER_PRESETS,
    emptyText: '全类型目标',
    emptyTone: 'blue',
  },
  route: {
    label: '分析对象',
    placeholder: '搜索目标类型、型号、编号、基地…',
    dialogTitle: '主要航线分析 · 通用条件筛选',
    fields: HEATMAP_SEARCH_FIELDS,
    presets: HEATMAP_FILTER_PRESETS,
    emptyText: '全类型目标',
    emptyTone: 'blue',
  },
  airport: {
    label: '基地与对象',
    placeholder: '搜索空军基地、起降机型、型号…',
    dialogTitle: '起降与进近分析 · 通用条件筛选',
    fields: AIRPORT_SEARCH_FIELDS,
    presets: AIRPORT_FILTER_PRESETS,
    emptyText: `全部 ${AIRPORT_BASE_LIST.length} 座基地 · 全机型`,
    emptyTone: 'blue',
  },
  em: {
    label: '载荷与对象',
    placeholder: '搜索辐射源、雷达、通信信号、型号…',
    dialogTitle: '载荷规律分析 · 通用条件筛选',
    fields: EM_SEARCH_FIELDS,
    presets: EM_FILTER_PRESETS,
    emptyText: '全类型目标与载荷',
    emptyTone: 'rose',
  },
  commnet: {
    label: '通联对象',
    placeholder: '搜索通信网、频段、通信目标、型号…',
    dialogTitle: '通信组网分析 · 通用条件筛选',
    fields: COMMNET_SEARCH_FIELDS,
    presets: COMMNET_FILTER_PRESETS,
    emptyText: `全部通信网 (${COMM_NETS.length}网)`,
    emptyTone: 'purple',
  },
}

export function getTaskFilterSchema(type) {
  return TASK_FILTER_SCHEMAS[type] || TASK_FILTER_SCHEMAS.area
}

// ---------- 兼容转换：旧固定下拉参数 -> 通用条件规则树 ----------
function makeLeaf(field, values) {
  if (Array.isArray(values)) {
    const list = values.filter(Boolean)
    if (!list.length) return null
    if (list.length === 1) {
      return { id: nextNodeId('cond'), field, operator: 'eq', value: list[0] }
    }
    return { id: nextNodeId('cond'), field, operator: 'in', value: list }
  }
  const v = String(values ?? '').trim()
  if (!v) return null
  return { id: nextNodeId('cond'), field, operator: 'eq', value: v }
}

export function buildRulesFromLegacyParams(type, params = {}) {
  const children = []
  const push = (node) => {
    if (node) children.push(node)
  }

  if (type === 'commnet') {
    push(makeLeaf('netId', params.netIds))
    push(makeLeaf('freqBand', params.freqBands))
    push(makeLeaf('commTargetId', params.commTargetIds))
    push(makeLeaf('type', params.targetTypes))
    push(makeLeaf('model', params.targetModels))
  } else if (type === 'airport') {
    push(makeLeaf('airportName', params.airportNames))
    push(makeLeaf('type', params.targetTypes))
    push(makeLeaf('model', params.targetModels))
  } else if (type === 'em') {
    push(makeLeaf('type', params.targetTypes))
    push(makeLeaf('model', params.targetModels))
    push(makeLeaf('commSignal', params.commSignals))
    push(makeLeaf('fixHop', params.fixHop))
  } else {
    push(makeLeaf('type', params.targetTypes))
    push(makeLeaf('model', params.targetModels))
  }

  if (!children.length) return null
  return {
    id: nextNodeId('grp'),
    logic: 'and',
    children,
  }
}

// ---------- 反向提取：通用条件规则树 -> 衍生结构化字段（供结果视图无缝消费） ----------
function collectPositiveFieldValues(node, fieldKey, out) {
  if (!node || !Array.isArray(node.children)) return
  for (const item of node.children) {
    if (Array.isArray(item.children)) {
      collectPositiveFieldValues(item, fieldKey, out)
      continue
    }
    if (item.field !== fieldKey) continue
    if (item.operator === 'eq' && item.value) {
      out.add(String(item.value))
    } else if (item.operator === 'in' && Array.isArray(item.value)) {
      item.value.forEach((v) => v && out.add(String(v)))
    }
  }
}

export function extractDerivedFilterFields(type, objectKeyword = '', objectRules = null) {
  const kw = String(objectKeyword || '').trim().toLowerCase()
  const pull = (key) => {
    const set = new Set()
    collectPositiveFieldValues(objectRules, key, set)
    return [...set]
  }

  const targetTypes = pull('type')
  const targetModels = pull('model')
  const airportNames = pull('airportName')
  const commSignals = pull('commSignal')
  const fixHops = pull('fixHop')
  const netIds = pull('netId')
  const freqBands = pull('freqBand')
  const commTargetIds = pull('commTargetId')

  // 若用户在关键词输入框直接键入了某机型/类型/通信网/基地名称，也补充到衍生列表以增强结果响应
  if (kw) {
    for (const tp of TARGET_TYPES) {
      if (kw.includes(tp.toLowerCase()) && !targetTypes.includes(tp)) targetTypes.push(tp)
    }
    for (const m of ALL_TARGET_MODELS) {
      if (m.toLowerCase().includes(kw) && kw.length >= 2 && !targetModels.includes(m)) targetModels.push(m)
    }
    if (type === 'airport') {
      for (const ap of AIRPORT_NAMES) {
        if (ap.toLowerCase().includes(kw) && !airportNames.includes(ap)) airportNames.push(ap)
      }
    }
    if (type === 'commnet') {
      for (const nid of COMM_NET_IDS) {
        if (nid.toLowerCase().includes(kw) && !netIds.includes(nid)) netIds.push(nid)
      }
    }
    if (type === 'em') {
      for (const sig of COMM_SIGNAL_CATEGORY_LIST) {
        if (sig.toLowerCase().includes(kw) && !commSignals.includes(sig)) commSignals.push(sig)
      }
    }
  }

  return {
    targetTypes,
    targetModels,
    airportNames,
    commSignals,
    fixHop: fixHops[0] || '',
    netIds,
    freqBands,
    commTargetIds,
  }
}

// ---------- 任务列表 & 结果页摘要条：统一格式化通用对象筛选标签 ----------
const FIELD_TONES = {
  type: 'blue',
  model: 'teal',
  targetId: 'blue',
  airportName: 'blue',
  netId: 'purple',
  freqBand: 'amber',
  commTargetId: 'blue',
  emitterId: 'rose',
  radarType: 'rose',
  band: 'amber',
  radarMode: 'rose',
  commSignal: 'teal',
  fixHop: 'teal',
  country: 'amber',
}

function compactConditionValue(item, fieldDef) {
  if (!operatorNeedsValue(item.operator)) {
    return OPERATOR_META[item.operator]?.label || ''
  }
  const unit = fieldDef?.unit ? ` ${fieldDef.unit}` : ''
  const opPrefixMap = {
    eq: '',
    in: '',
    ne: '≠ ',
    notIn: '非 ',
    contains: '含 ',
    excludes: '不含 ',
    gt: '> ',
    gte: '≥ ',
    lt: '< ',
    lte: '≤ ',
  }
  const prefix = opPrefixMap[item.operator] ?? ''
  if (Array.isArray(item.value)) {
    const val = item.value.length <= 2
      ? item.value.join('、')
      : `${item.value.slice(0, 2).join('、')} 等${item.value.length}项`
    return `${prefix}${val}`
  }
  return `${prefix}${item.value}${unit}`
}

export function formatUniversalObjectFilters(task) {
  const p = task?.params || {}
  const schema = getTaskFilterSchema(task?.type)
  const fieldsMap = toFieldsMap(schema.fields)
  const chips = []

  const kw = String(p.objectKeyword || '').trim()
  if (kw) {
    chips.push({ label: '关键词', value: kw, tone: 'blue' })
  }

  const rules = p.objectRules
  const condTotal = countConditions(rules)
  if (condTotal > 0) {
    const isFlatAnd = rules.logic === 'and' && Array.isArray(rules.children) && rules.children.every((c) => !Array.isArray(c.children))
    if (isFlatAnd) {
      const visible = rules.children.slice(0, 3)
      for (const item of visible) {
        const def = fieldsMap[item.field]
        chips.push({
          label: def?.label || item.field || '条件',
          value: compactConditionValue(item, def),
          tone: FIELD_TONES[item.field] || 'blue',
          title: describeCondition(item, fieldsMap),
        })
      }
      if (rules.children.length > 3) {
        chips.push({
          label: '更多',
          value: `+${rules.children.length - 3} 项条件`,
          tone: 'purple',
          title: summarizeRules(rules, fieldsMap),
        })
      }
    } else {
      chips.push({
        label: `组合条件(${condTotal})`,
        value: summarizeRules(rules, fieldsMap),
        tone: 'purple',
        title: summarizeRules(rules, fieldsMap),
      })
    }
  }

  if (!chips.length) {
    chips.push({ label: '对象', value: schema.emptyText, tone: schema.emptyTone })
  }
  return chips
}

// 供结果页基于通用筛选条件动态计算样本缩放系数
export function computeObjectFilterScale(task) {
  const p = task?.params || {}
  let s = 1
  if (String(p.objectKeyword || '').trim()) s *= 0.72
  const count = countConditions(p.objectRules)
  if (count > 0) {
    s *= Math.max(0.38, 1 - count * 0.16)
  } else {
    if (p.targetTypes?.length && p.targetTypes.length < 5) s *= 0.45 + p.targetTypes.length * 0.13
    if (p.targetModels?.length) s *= 0.72
  }
  return Math.max(0.32, Math.min(1, s))
}
