// 开源情报分析系统（本地原型）数据集
// 栏目结构对齐「观衡 · 全球防务情报」，字段结构对齐需求规格说明 3.2.2.4「开源情报数据成果」
// SRS_QBFXYZNFZ_GN_QBSJFW_KYSJCG：敌方空军基本信息 / 敌方空军基地信息 / 敌方空军力量结构 / 敌方空军装备体系
// 背景口径：摩洛哥、突尼斯、利比亚、尼日尔、马里、毛里塔尼亚、西撒哈拉七国（地区）
import { OSINT_DATA, OSINT_REGION } from './dataset'
import {
  mdiAccountGroupOutline, mdiAirplaneTakeoff,
  mdiDatabaseOutline, mdiTank, mdiViewDashboardOutline,
} from '@mdi/js'

export const REGION = OSINT_REGION

export const OSINT_NAV = [
  { key: 'overview', label: '情报总览', title: '开源情报总览', desc: '七国（地区）情报成果汇聚态势', icon: mdiViewDashboardOutline },
  { key: 'equipment', label: '装备图鉴', title: '装备图鉴', desc: '敌方装备体系 · 装备平台与配套载荷档案', icon: mdiTank },
  { key: 'airbase', label: '空军基地', title: '空军基地', desc: '敌方空军基地信息 · 跑道参数与驻扎编成档案', icon: mdiAirplaneTakeoff },
  { key: 'forces', label: '兵力编制', title: '兵力编制', desc: '敌方力量结构 · 建制单位与隶属关系', icon: mdiAccountGroupOutline },
  { key: 'data', label: '数据中心', title: '数据中心', desc: '开源数据集台账 · 导出便携数据包并查看历史交换任务', icon: mdiDatabaseOutline },
]

// 装备图鉴：按「敌空军装备体系」四个成果类型分组
export const EQUIPMENT_TYPES = [
  { key: '飞机平台', label: '飞机平台', en: 'AIRCRAFT PLATFORM', desc: '作战飞机与特种机平台' },
  { key: '雷达', label: '机载雷达', en: 'RADAR', desc: '火控与侦察雷达载荷' },
  { key: '通信设备', label: '通信设备', en: 'COMMS', desc: '机载电台与数据链终端' },
  { key: '导弹', label: '机载导弹', en: 'MISSILE', desc: '空空、空地及反坦克导弹' },
]

// ---------- 需求规格 3.2.2.4 字段清单（表 10 ~ 表 16） ----------
export const FIELD_SCHEMA = {
  飞机平台: [
    { group: '基本概况', fields: ['飞行员数量', '服役年', '退役年', '发动机型号'] },
    { group: '尺寸与重量', fields: ['机长', '机高', '机宽', '翼展', '空重', '有效载荷'] },
    { group: '飞行性能', fields: ['爬升速率', '实用升限', '最大升限', '最大航程', '活动半径', '最大时速', '巡航时速', '续航时间'] },
    { group: '关联与资料', fields: ['基地装配', '相关事件', '图片展示', '相关文档'] },
  ],
  雷达: [
    { group: '基本属性', fields: ['所属平台', '雷达用途'] },
    { group: '信号特征', fields: ['脉宽类型', '射频类型', '工作频率上限', '工作频率下限', '最大发射功率', '最大天线增益'] },
    { group: '探测能力', fields: ['端内压制系数', '噪声系数', '最大作用距离', '最小可检测功率'] },
    { group: '关联与资料', fields: ['相关事件', '图片展示'] },
  ],
  通信设备: [
    { group: '基本属性', fields: ['跳频类型', '用频方式', '工作波段', '调制样式', '天线类型'] },
    { group: '链路参数', fields: ['通信距离', '反射功率', '工作频率上限', '工作频率下限', '接收机带宽', '灵敏度', '跳频速率'] },
    { group: '信道指标', fields: ['信道数量', '传输速率', '信道间隔', '信道信号', '发射增益', '接收增益', '系统损耗', '主瓣宽度'] },
    { group: '关联与资料', fields: ['相关图片', '发展历史'] },
  ],
  导弹: [
    { group: '基本属性', fields: ['平台型号', '类型'] },
    { group: '尺寸与重量', fields: ['导弹最大直径', '导弹长', '导弹重量', '翼展'] },
    { group: '性能与制导', fields: ['巡航时速', '最大速度', '最大射程', '制导方式', '引爆机制', '发射方式', '抗干扰能力', '载具适配度'] },
    { group: '关联与资料', fields: ['相关事件', '图片展示'] },
  ],
  airbase: [
    { group: '基地概况', fields: ['基本信息', '类型'] },
    { group: '地理坐标', fields: ['经度', '纬度', '海拔'] },
    { group: '驻训情况', fields: ['军事背景', '基地编队', '部署装备'] },
    { group: '关联与资料', fields: ['跑道参数', '图片展示', '相关文档'] },
  ],
  forces: [
    { group: '编队概况', fields: ['编队名称', '编队历史', '编队作战任务'] },
    { group: '隶属与部署', fields: ['所属联队', '部署基地', '编队装备部署'] },
    { group: '任务与装备', fields: ['主力机型', '战术任务', '支援系统'] },
    { group: '关联与资料', fields: ['相关事件', '图片展示'] },
  ],
}

const unique = (list) => [...new Set(list.filter(Boolean))]
const filterOf = (key, label, options) => ({ key, label, options: ['全部', ...unique(options)] })
const schemaFieldCount = (key) => (FIELD_SCHEMA[key] || []).reduce((sum, group) => sum + group.fields.length, 0)

// ---------- 装备原产国校正 ----------
// 数据服务导出的 origin 字段混入了「使用国」：96 条里有 38 条 origin 与研制方矛盾
// （F‑16V / CH‑47F / AN/APG-68 / SA‑330 这批全被标成摩洛哥）。原始导出件不动，
// 在这里按机型研制方回填；原值留在 originRaw，手工校正的条目标 originFilled。
const ORIGIN_FIX = {
  '20F-ECM型“隼”电子干扰机': '美国',
  'Aérospatiale SA‑330C “美洲狮”直升机': '法国',
  'BN-2T型“防御者”巡逻机': '英国',
  'C-390型运输机': '巴西',
  'CASA / Airbus C‑295 战术运输机': '西班牙',
  'CH-47F型“支奴干”运输直升机': '美国',
  'CL - 415 消防飞机': '加拿大',
  'CN-235-220M型运输机': '西班牙',
  'CN‑235MPA “威慑者”巡逻机 (T.19B, VIGMA)': '西班牙',
  'F-5B型“未来战士”攻击机': '美国',
  'F-5E型“虎II”式战斗机': '美国',
  'F-5F 战斗/教练机': '美国',
  'F-5F-II“虎”式战斗机': '美国',
  'F‑16V Block 70/72 “战隼”战斗机': '美国',
  'HC.4型“支奴干”运输直升机 [CH-47D]': '美国',
  'MD-500MD型 “防御者”直升机': '美国',
  'RQ-1型“捕食者” XP 无人机': '美国',
  'T-34C-1涡轮发动攻击机': '美国',
  '“湾流”G550 型预警机': '以色列',
  '“苍鹭”TP 型无人机（Heron TP / Eitan）': '以色列',
  '“赛纳斯”560通用飞机“奖状V”': '美国',
  '塞斯纳421“金鹰”公务机（Cessna 421 Golden Eagle）': '美国',
  '比奇 T‑6C “德克萨斯 II”教练机': '美国',
  '湾流 G‑V‑SP / G550（Gulfstream G550）': '美国',
  '贝尔-205型直升机': '美国',
  '贝尔-212型反潜直升机': '美国',
  'AN/APG-68': '美国',
  'AN/APG-80': '美国',
  'AN/APQ-153': '美国',
  'Ground Master 400 雷达': '法国',
  'IDM-401 改进的数据调制解调器': '美国',
  'AGM-65“小牛”': '美国',
  '宝石路系列激光制导炸弹（LGB）': '美国',
  'C-295M 型运输机[T.21]': '西班牙',
  'EC.135 T2空客直升机': '欧洲',
  'SA.332型“超级美洲狮”运输直升机': '法国',
  'SA.342K型“蹬羊”直升机': '法国',
  'SA.342M1 型“小羚羊”直升机': '法国',
}

// 技术体系：把「研制国」收敛成作战分析用得上的后勤 / 弹药 / 数据链体系，
// 而不是逐个国家筛。美制 / 法制 / 中制混装意味着三套互不兼容的保障链。
const TECH_FAMILY = {
  美国: '美系',
  法国: '法系',
  英国: '欧系',
  西班牙: '欧系',
  欧洲: '欧系',
  以色列: '以系',
  中国: '中系',
}
// 选项按固定顺序给，不随数据出现顺序漂移；「其他」兜底巴/加等零星来源
export const TECH_FAMILIES = ['美系', '法系', '欧系', '以系', '中系', '其他']

function normalizeEquipment(item) {
  const origin = ORIGIN_FIX[item.name] || item.origin
  return {
    ...item,
    origin,
    originRaw: item.origin,
    originFilled: Boolean(ORIGIN_FIX[item.name]),
    techFamily: TECH_FAMILY[origin] || '其他',
    // 源数据 operators 全空，用所属国兜底，保证「使用国」维度恒有值
    operators: item.operators && item.operators.length ? item.operators : [item.country].filter(Boolean),
  }
}

const EQUIPMENT = OSINT_DATA.equipment.map(normalizeEquipment)
const AIRBASES = OSINT_DATA.airbase
const FORCES = OSINT_DATA.forces

export const OSINT_SECTIONS = {
  equipment: {
    kind: 'entity',
    card: {
      title: 'name', sub: 'nameEn',
      meta: ['category', 'techFamily'], tag: 'status',
      desc: 'summary', foot: 'country', footPrefix: '服役国', time: 'updated',
    },
    searchPlaceholder: '请输入装备名称、原产国或研制单位关键词检索',
    columns: [
      { key: 'name', label: '装备名称', width: '240px' },
      { key: 'category', label: '成果类型', width: '110px' },
      { key: 'origin', label: '原产国', width: '90px' },
      { key: 'techFamily', label: '技术体系', width: '96px' },
      { key: 'manufacturer', label: '研制生产单位', width: '160px' },
      { key: 'status', label: '状态', width: '90px' },
      { key: 'summary', label: '简介', width: 'auto' },
    ],
    filters: [
      filterOf('category', '成果类型', EQUIPMENT_TYPES.map((t) => t.key)),
      filterOf('operators', '服役国', EQUIPMENT.flatMap((e) => e.operators)),
      filterOf('techFamily', '技术体系', TECH_FAMILIES.filter((family) => EQUIPMENT.some((e) => e.techFamily === family))),
      filterOf('status', '状态', EQUIPMENT.map((e) => e.status)),
    ],
    items: EQUIPMENT,
  },

  airbase: {
    kind: 'entity',
    card: {
      title: 'name', sub: 'icao',
      meta: ['country', 'service', 'type'], tag: 'type',
      desc: 'summary', foot: 'runway', time: 'updated',
    },
    searchPlaceholder: '请输入基地名称、ICAO 代码或关键词检索',
    columns: [
      { key: 'name', label: '基地名称', width: '210px' },
      { key: 'icao', label: 'ICAO', width: '96px' },
      { key: 'country', label: '所属国家', width: '96px' },
      { key: 'service', label: '军种', width: '90px' },
      { key: 'type', label: '基地类型', width: '100px' },
      { key: 'runway', label: '跑道参数', width: 'auto' },
    ],
    filters: [
      filterOf('country', '所属国家', AIRBASES.map((a) => a.country)),
      filterOf('service', '军种', AIRBASES.map((a) => a.service)),
      filterOf('type', '基地类型', AIRBASES.map((a) => a.type)),
    ],
    items: AIRBASES,
  },

  forces: {
    kind: 'entity',
    card: {
      title: 'name', sub: 'echelon',
      meta: ['country', 'service'], tag: 'status',
      desc: 'summary', foot: 'parent', time: 'updated',
    },
    searchPlaceholder: '请输入国家、编制单位或番号检索',
    columns: [
      { key: 'name', label: '编制单位', width: '240px' },
      { key: 'country', label: '所属国家', width: '100px' },
      { key: 'service', label: '军种', width: '110px' },
      { key: 'echelon', label: '编制层级', width: '110px' },
      { key: 'parent', label: '上级隶属', width: 'auto' },
    ],
    filters: [
      filterOf('country', '所属国家', FORCES.map((f) => f.country)),
      filterOf('service', '军种', FORCES.map((f) => f.service)),
      filterOf('echelon', '编制层级', FORCES.map((f) => f.echelon)),
    ],
    items: FORCES,
  },
}

// 国别覆盖：总览用「七国 × 三类成果」的覆盖矩阵
export const REGION_STATS = REGION.countries.map((country) => ({
  ...country,
  equipment: EQUIPMENT.filter((item) => item.iso === country.iso).length,
  airbase: AIRBASES.filter((item) => item.iso === country.iso).length,
  forces: FORCES.filter((item) => item.iso === country.iso).length,
}))

// 详情页：按当前栏目 / 装备子类取字段清单
export function schemaOf(sectionKey, category) {
  if (sectionKey === 'equipment') return FIELD_SCHEMA[category] || FIELD_SCHEMA['飞机平台']
  return FIELD_SCHEMA[sectionKey] || []
}

// 概述区标题：对应需求文档里承载「简介/介绍」的字段
export const SUMMARY_LABEL = {
  飞机平台: '基本介绍',
  雷达: '基本信息',
  通信设备: '基本信息',
  导弹: '基本信息',
  airbase: '基地介绍',
  forces: '部队简介',
}

// 字段取值：优先结构化属性，其次由条目派生（关联关系、媒体、来源等）
const RELATED_BASES = (item) => AIRBASES
  .filter((base) => (base.equipment || []).some((name) => name && item.name && item.name.includes(name)))
  .map((base) => base.name)

export function fieldValue(item, field, sectionKey) {
  const attrs = item.attrs || {}
  if (attrs[field]) return attrs[field]

  switch (field) {
    case '基本介绍':
    case '基地介绍':
      return item.summary
    case '基本信息':
      return sectionKey === 'airbase'
        ? [item.icao && `ICAO ${item.icao}`, item.iata && `IATA ${item.iata}`, item.service, item.type].filter(Boolean).join(' · ')
        : item.summary
    case '状态': return item.status
    case '类型': return item.type || item.category
    case '基地装配': return RELATED_BASES(item).join('、')
    case '图片展示':
    case '相关图片':
      return item.gallery ? `${item.gallery} 张影像资料` : ''
    case '跑道参数': return item.runway
    case '经度': return item.lonDms || (item.lon != null ? `${item.lon.toFixed(4)}°` : '')
    case '纬度': return item.latDms || (item.lat != null ? `${item.lat.toFixed(4)}°` : '')
    case '海拔': return item.elevation != null && item.elevation !== '' ? `${item.elevation} m` : ''
    case '军事背景': return item.background
    case '基地编队': return (item.units || []).join('、')
    case '部署装备': return (item.equipment || []).join('、')
    case '编队名称': return item.name
    case '所属联队': return item.parent
    case '部署基地': return [item.location, item.baseIcao && `ICAO ${item.baseIcao}`].filter(Boolean).join(' · ')
    case '编队作战任务': return item.summary
    case '编队装备部署': return (item.equipment || []).join('、')
    default:
      return attrs[field] || ''
  }
}

// ---------- 数据中心 · 知识化管道 ----------
// state: none 未抽取 / running 抽取中 / pending 抽取完成待确认 / indexed 已入库 / error 异常
const DATASET_DEFS = [
  {
    id: 'DS-01', name: '飞机平台', key: '飞机平台', size: '1.4 GB', updated: '2026-11-04 08:10',
    pipeline: { state: 'indexed', lastRun: '2026-11-04 08:12', objects: 65, relations: 214, pending: 0, batch: 'KB-20261104-02' },
  },
  {
    id: 'DS-02', name: '机载雷达', key: '雷达', size: '96 MB', updated: '2026-11-04 08:10',
    pipeline: { state: 'pending', lastRun: '2026-11-04 07:56', objects: 3, relations: 7, pending: 6, batch: 'KB-20261104-01' },
  },
  {
    id: 'DS-03', name: '通信设备', key: '通信设备', size: '72 MB', updated: '2026-11-04 08:10',
    pipeline: { state: 'none', lastRun: '', objects: 0, relations: 0, pending: 0, batch: '' },
  },
  {
    id: 'DS-04', name: '机载导弹', key: '导弹', size: '128 MB', updated: '2026-11-04 08:10',
    pipeline: { state: 'indexed', lastRun: '2026-11-04 08:14', objects: 15, relations: 62, pending: 0, batch: 'KB-20261104-03' },
  },
  {
    id: 'DS-05', name: '空军基地', key: 'airbase', size: '310 MB', updated: '2026-11-03 22:40',
    pipeline: { state: 'indexed', lastRun: '2026-11-03 22:52', objects: 14, relations: 31, pending: 0, batch: 'KB-20261103-01' },
  },
  {
    id: 'DS-06', name: '兵力编制', key: 'forces', size: '120 MB', updated: '2026-11-03 19:05',
    pipeline: {
      state: 'error', lastRun: '2026-11-03 19:20', objects: 0, relations: 0, pending: 0, batch: '',
      error: '编制层级映射冲突：上级单位 / 隶属关系指向同一字段',
    },
  },
]

export const OSINT_DATASETS = DATASET_DEFS.map((def) => {
  const rows = def.key === 'airbase'
    ? AIRBASES.length
    : def.key === 'forces'
      ? FORCES.length
      : EQUIPMENT.filter((item) => item.category === def.key).length
  return {
    id: def.id,
    name: def.name,
    rows,
    fields: def.key === 'airbase' ? 12 : def.key === 'forces' ? 9 : schemaFieldCount(def.key),
    size: def.size,
    updated: def.updated,
    scope: REGION.countries.map((c) => c.name).join('、'),
    pipeline: def.pipeline,
  }
})

// 每张源表到 INSIGHT 对象/关系的映射预案（抽取抽屉第 2 步展示，供人工复核）
export const OSINT_DATASET_MAP = {
  'DS-01': {
    object: 'aircraft_object', objectLabel: '飞机平台对象', mapped: 14, total: 16,
    relations: ['belongs_to_unit（隶属单位）', 'based_at（驻训基地）', 'operated_by（服役国）'],
    fields: [
      ['机型名称 / 英文名', 'name / alias'],
      ['原产国 / 制造厂商', 'manufacturer'],
      ['服役年 / 退役年', 'service_period'],
      ['机长 / 翼展 / 机高', 'dimension'],
      ['实用升限 / 最大航程', 'performance'],
      ['基地装配', 'based_at → unit'],
    ],
    unmapped: ['图片展示', '相关文档'],
  },
  'DS-02': {
    object: 'radar_object', objectLabel: '机载雷达对象', mapped: 13, total: 14,
    relations: ['equipped_on（挂载平台）', 'produced_by（研制单位）'],
    fields: [
      ['雷达型号', 'name'],
      ['所属平台', 'equipped_on → aircraft_object'],
      ['雷达用途 / 体制', 'radar_type'],
      ['工作频率上下限', 'frequency_range'],
      ['最大作用距离', 'max_range'],
      ['最大发射功率 / 天线增益', 'power / gain'],
    ],
    unmapped: ['图片展示'],
  },
  'DS-03': {
    object: 'comm_object', objectLabel: '通信设备对象', mapped: 9, total: 22,
    relations: ['equipped_on（挂载平台）', 'uses_band（工作频段）'],
    fields: [
      ['设备型号', 'name'],
      ['跳频类型 / 用频方式', 'hop_mode'],
      ['工作波段 / 调制样式', 'band / modulation'],
      ['通信距离', 'comm_range'],
      ['传输速率 / 信道数量', 'data_rate / channels'],
    ],
    unmapped: ['天线类型', '反射功率', '灵敏度', '系统损耗', '主瓣宽度', '…另 8 项'],
  },
  'DS-04': {
    object: 'missile_object', objectLabel: '机载导弹对象', mapped: 16, total: 17,
    relations: ['carried_by（载机平台）', 'has_seeker（制导体制）'],
    fields: [
      ['导弹型号', 'name'],
      ['平台型号', 'carried_by → aircraft_object'],
      ['导弹长 / 直径 / 重量', 'dimension / weight'],
      ['最大射程 / 最大速度', 'range / speed'],
      ['制导方式 / 引爆机制', 'guidance / fuze'],
      ['抗干扰能力', 'ecm_resistance'],
    ],
    unmapped: ['图片展示'],
  },
  'DS-05': {
    object: 'airbase_object', objectLabel: '空军基地对象', mapped: 11, total: 12,
    relations: ['hosts_unit（驻训单位）', 'located_in（所在国）'],
    fields: [
      ['基地名称 / 代号', 'name / code'],
      ['经纬度 / 海拔', 'geo'],
      ['基地类型', 'base_type'],
      ['跑道参数', 'runway'],
      ['基地编队 / 部署装备', 'hosts_unit / equipped_with'],
    ],
    unmapped: ['图片展示'],
  },
  'DS-06': {
    object: 'unit_object', objectLabel: '建制单位对象', mapped: 7, total: 9,
    relations: ['subordinate_to（上级单位）', 'equipped_with（配属装备）'],
    fields: [
      ['单位名称 / 番号', 'name / designation'],
      ['军种 / 兵种', 'service'],
      ['驻地', 'stationed_at → airbase_object'],
      ['上级单位', 'subordinate_to → unit_object'],
      ['编制装备', 'equipped_with → aircraft_object'],
    ],
    unmapped: ['编队历史', '作战任务'],
    conflict: '上级单位与隶属关系同时命中同一源字段，需人工指定方向',
  },
}

// 待确认候选（低置信度或存在冲突，不自动入库）
export const OSINT_CANDIDATES = [
  { id: 'CD-0201', datasetId: 'DS-02', taskId: '', name: 'AN/APG-68(V)9', type: 'radar_object', typeLabel: '机载雷达', confidence: 0.74, conflict: '同名对象已存在（关联 F-16C Block 50）', source: '雷达型号 · 所属平台' },
  { id: 'CD-0202', datasetId: 'DS-02', taskId: '', name: 'RBE2-AA', type: 'radar_object', typeLabel: '机载雷达', confidence: 0.81, conflict: '与库中 RBE2 疑似同一型，需确认是否新建版本', source: '雷达型号 · 工作频率' },
  { id: 'CD-0203', datasetId: 'DS-02', taskId: '', name: 'RDY-3', type: 'radar_object', typeLabel: '机载雷达', confidence: 0.68, conflict: '无', source: '雷达型号 · 雷达用途' },
  { id: 'CD-0204', datasetId: 'DS-02', taskId: '', name: 'Grifo-M', type: 'radar_object', typeLabel: '机载雷达', confidence: 0.77, conflict: '无', source: '雷达型号 · 最大作用距离' },
  { id: 'CD-0205', datasetId: 'DS-02', taskId: '', name: 'AN/APG-83 SABR', type: 'radar_object', typeLabel: '机载雷达', confidence: 0.71, conflict: '所属平台字段为空，关系无法建立', source: '雷达型号 · 最大发射功率' },
  { id: 'CD-0206', datasetId: 'DS-02', taskId: '', name: 'Zhuk-ME', type: 'radar_object', typeLabel: '机载雷达', confidence: 0.64, conflict: '名称含多语种别名，主名待定', source: '雷达型号 · 天线增益' },
]

// 抽取产出：按源表实际条目生成候选，置信度用「映射强度 × 完整度」简化口径演示（真实算法见评分分项）
const DATASET_CATEGORY = { 'DS-01': '飞机平台', 'DS-02': '雷达', 'DS-03': '通信设备', 'DS-04': '导弹' }
export function datasetCandidates(datasetId, limit = 6, taskId = '') {
  const map = OSINT_DATASET_MAP[datasetId]
  if (!map) return []
  const items = datasetId === 'DS-05'
    ? AIRBASES
    : datasetId === 'DS-06'
      ? FORCES
      : EQUIPMENT.filter((item) => item.category === DATASET_CATEGORY[datasetId])
  const base = 0.52 + 0.34 * (map.mapped / map.total)
  return items.slice(0, limit).map((item, index) => {
    const low = index % 4 === 3
    return {
      id: `CD-${datasetId}-${String(index + 1).padStart(3, '0')}-${taskId.slice(-3)}`,
      datasetId,
      taskId,
      name: item.name || item.title,
      type: map.object,
      typeLabel: map.objectLabel.replace('对象', ''),
      confidence: Math.round((base + (index % 3) * 0.02 - (low ? 0.09 : 0)) * 100) / 100,
      conflict: low
        ? '同名对象已存在，可能为既有对象的补充记录'
        : index === 5 ? '来源字段缺失，关系无法建立' : '无',
      source: map.fields[index % map.fields.length][0],
    }
  })
}

// 数据交换任务：抽取与入库同属一条任务的两个阶段（0-70% 抽取 / 70-100% 入库）
export const OSINT_TASKS = [
  {
    id: 'EX-20261104-011', type: '抽取', dataset: '飞机平台', trigger: '手动', status: '进行中', progress: 62,
    stage: '抽取', size: '65 条', time: '2026-11-04 09:10', result: null,
  },
  {
    id: 'EX-20261104-007', type: '抽取', dataset: '机载雷达', trigger: '手动', status: '已完成', progress: 100,
    stage: '完成', size: '9 条', time: '2026-11-04 07:56',
    result: { batch: 'KB-20261104-01', extracted: 9, created: 3, updated: 0, skipped: 0, pending: 6 },
  },
  {
    id: 'EX-20261103-021', type: '抽取', dataset: '兵力编制', trigger: '手动', status: '失败', progress: 40,
    stage: '抽取', size: '21 条', time: '2026-11-03 19:20',
    result: { batch: '', extracted: 0, created: 0, updated: 0, skipped: 0, pending: 0, error: '编制层级映射冲突，批次已中止' },
  },
  {
    id: 'EX-20261104-004', type: '导入', dataset: '空军基地', trigger: '手动', status: '已完成', progress: 100,
    stage: '', size: '310 MB', time: '2026-11-04 07:35', result: null,
  },
  {
    id: 'EX-20261102-009', type: '导出', dataset: '兵力编制', trigger: '手动', status: '已完成', progress: 100,
    stage: '', size: '120 MB', time: '2026-11-02 14:08', result: null,
  },
]

// ---------- 情报总览 ----------
export const OSINT_OVERVIEW = {
  hero: {
    kicker: 'OPEN SOURCE INTELLIGENCE',
    title: '开源情报数据成果',
    subtitle: '汇聚装备平台、基地设施、部队编制与载荷系统四类结构化成果，支撑目标识别、体系解构与能力评估',
    tags: ['区域覆盖', '装备体系', '基地设施', '部队编制'],
    updated: '2026-11-04',
  },

  feature: {
    title: '装备体系总览',
    desc: '以装备平台为主线，串联雷达、通信设备与武器载荷三类配套成果，逐型记录战技指标与装配关系，支撑装备识别与作战能力研判。',
    action: '查看装备图鉴',
    target: 'equipment',
  },

  stats: [
    { key: 'equipment', label: '装备图鉴', unit: '型', note: '在役装备档案' },
    { key: 'airbase', label: '基地设施', unit: '处', note: '机场与前线基地' },
    { key: 'forces', label: '力量编制', unit: '支', note: '建制单位与隶属关系' },
    { key: 'region', label: '覆盖国家', unit: '国', note: '情报覆盖范围' },
  ],

  assets: [
    {
      key: 'dataset', title: '数据中心', target: 'data',
      desc: '全量成果数据集台账，字段规范统一对齐，支持按成果类目导出便携数据包。',
    },
    {
      key: 'task', title: '数据交换', target: 'data',
      desc: '抽取、导入与导出任务流水，记录执行进度、目标格式与最终状态。',
    },
  ],
}
