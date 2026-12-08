// 开源情报分析系统（本地原型）数据集与模型配置
// 全量对齐「开源情报分析系统 · 观衡防务情报」各页面结构、筛选口径、本体映射与数据交换工作台
// 背景口径：摩洛哥、突尼斯、利比亚、尼日尔、马里、毛里塔尼亚、西撒哈拉七国（地区）
import { OSINT_DATA, OSINT_REGION } from './dataset'
import {
  mdiAccountGroupOutline, mdiAirplaneTakeoff,
  mdiDatabaseOutline, mdiRadar, mdiTank, mdiViewDashboardOutline,
} from '@mdi/js'

export const REGION = OSINT_REGION

export const OSINT_NAV = [
  { key: 'overview', label: '情报总览', title: '开源情报总览', desc: '七国（地区）情报成果汇聚态势', icon: mdiViewDashboardOutline },
  { key: 'equipment', label: '装备图鉴', title: '装备图鉴', desc: '敌方装备体系 · 装备平台与配套载荷档案', icon: mdiTank },
  { key: 'airbase', label: '空军基地', title: '空军基地', desc: '敌方空军基地信息 · 跑道参数与驻扎编成档案', icon: mdiAirplaneTakeoff },
  { key: 'forces', label: '兵力编制', title: '兵力编制', desc: '敌方力量结构 · 建制单位与隶属关系', icon: mdiAccountGroupOutline },
  { key: 'adsb', label: '开源航迹', title: '开源航迹分析', desc: '基于开源 ADS-B 历史航迹样本 · 航线走廊、重点空域、活动节律与场站档案', icon: mdiRadar },
  { key: 'data', label: '数据中心', title: '数据中心', desc: '开源数据集台账 · 本体映射、智能抽取、候选复核与数据交换', icon: mdiDatabaseOutline },
]

// 6 种数据类型（对应参考系统总览「6 种数据类型」口径）
export const OSINT_DATA_TYPE_COUNT = 6

// 装备图鉴：按「敌空军装备体系」四个成果类型分组
export const EQUIPMENT_TYPES = [
  { key: '飞机平台', label: '飞机平台', en: 'AIRCRAFT PLATFORM', ontologyClass: 'Aircraft', ontologyLabel: '飞机装备', desc: '作战飞机与特种机平台' },
  { key: '雷达', label: '机载雷达', en: 'RADAR', ontologyClass: 'RadarDetectedTarget', ontologyLabel: '雷达探测目标', desc: '火控与侦察雷达载荷' },
  { key: '通信设备', label: '通信设备', en: 'COMMS', ontologyClass: 'CommunicationTarget', ontologyLabel: '通信目标', desc: '机载电台与数据链终端' },
  { key: '导弹', label: '机载导弹', en: 'MISSILE', ontologyClass: 'MissileWeapon', ontologyLabel: '导弹武器', desc: '空空、空地及反坦克导弹' },
]

// 导出变更范围基线（列表页「变更范围」下拉选项）
export const EXPORT_SCOPES = [
  '全部数据',
  '全量导出 #4 (seq=0)',
  '全量导出 #3 (seq=0)',
  '全量导出 #2 (seq=0)',
  '增量导出 #1 (seq=0)',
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

// ---------- 装备原产国校正 ----------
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

const TECH_FAMILY = {
  美国: '美系',
  法国: '法系',
  英国: '欧系',
  西班牙: '欧系',
  欧洲: '欧系',
  俄罗斯: '俄系',
  苏联: '俄系',
  土耳其: '土系',
  以色列: '以系',
  中国: '中系',
}
export const TECH_FAMILIES = ['美系', '法系', '欧系', '俄系', '土系', '以系', '中系', '其他']

function assignExportScopes(index) {
  const scopes = ['全量导出 #4 (seq=0)', '全量导出 #3 (seq=0)']
  if (index % 2 === 0) scopes.push('全量导出 #2 (seq=0)')
  if (index % 5 === 0) scopes.push('增量导出 #1 (seq=0)')
  return scopes
}

function parseMaxRunwayMeters(runwayText) {
  if (!runwayText) return ''
  const matches = [...String(runwayText).matchAll(/(\d{3,4})\s*m/gi)]
  if (!matches.length) return ''
  const maxLen = Math.max(...matches.map((m) => Number(m[1])))
  return Number.isFinite(maxLen) ? `${maxLen} m` : ''
}

function normalizeEquipment(item, index) {
  const origin = ORIGIN_FIX[item.name] || item.origin
  const operators = item.operators && item.operators.length ? item.operators : [item.country].filter(Boolean)
  return {
    ...item,
    origin,
    originRaw: item.origin,
    originFilled: Boolean(ORIGIN_FIX[item.name]),
    techFamily: TECH_FAMILY[origin] || '其他',
    operators,
    exportScopes: assignExportScopes(index),
  }
}

function normalizeAirbase(item, index) {
  const runwayStatus = item.runway && String(item.runway).trim() ? '可用' : '未知'
  const maxRunway = parseMaxRunwayMeters(item.runway)
  const runwayBrief = item.runwayCount || maxRunway
    ? `${item.runwayCount || 1} 条跑道${maxRunway ? ` · ${maxRunway}` : ''}`
    : (item.runway || '跑道信息待核实')
  return {
    ...item,
    runwayStatus,
    runwayBrief,
    exportScopes: assignExportScopes(index),
  }
}

const EQUIPMENT = OSINT_DATA.equipment.map(normalizeEquipment)
const AIRBASES = OSINT_DATA.airbase.map(normalizeAirbase)

const FORCES = OSINT_DATA.forces.map((item, index) => {
  const subUnits = OSINT_DATA.forces.filter((f) => f.parent === item.name || (item.type === 'branch' && f.iso === item.iso && f.id !== item.id && f.service === item.service)).length
  const eqCount = (item.equipment && item.equipment.length)
    ? item.equipment.length
    : EQUIPMENT.filter((e) => e.iso === item.iso && (item.type === 'branch' || (item.summary && item.summary.includes(e.name.slice(0, 4))))).length
  return {
    ...item,
    subUnitCount: subUnits,
    linkedEquipmentCount: eqCount,
    forceBrief: subUnits || eqCount
      ? `下属编队 ${subUnits} 个 · 关联装备 ${eqCount} 项`
      : (item.parent || item.location || '建制档案'),
    exportScopes: assignExportScopes(index),
  }
})

// 默认人工修订样例（保证「已修订」标记、「仅看人工修订」筛选、以及「修订历史」差异对照立即可演示）
export const DEFAULT_EDITED_IDS = [
  EQUIPMENT[0]?.id,
  EQUIPMENT.find((e) => /幻影|F‑16|F-16/.test(e.name))?.id,
  AIRBASES[0]?.id,
  FORCES[0]?.id,
].filter(Boolean)

export const OSINT_SECTIONS = {
  equipment: {
    kind: 'entity',
    title: '装备图鉴',
    card: {
      title: 'name', sub: 'sub', subFallback: 'nameEn',
      meta: ['category', 'techFamily', 'origin'], tag: 'status',
      desc: 'summary', foot: 'operators', footPrefix: '服役国：', time: 'updated',
    },
    searchPlaceholder: '请输入装备名称、原产国或研制单位关键词检索',
    filters: [
      filterOf('category', '成果类型', EQUIPMENT_TYPES.map((t) => t.key)),
      filterOf('operators', '服役国', REGION.countries.map((c) => c.name)),
      filterOf('techFamily', '技术体系', TECH_FAMILIES),
      filterOf('status', '状态', ['现役', ...EQUIPMENT.map((e) => e.status)]),
      { key: 'exportScope', label: '变更范围', options: EXPORT_SCOPES },
    ],
    items: EQUIPMENT,
  },

  airbase: {
    kind: 'entity',
    title: '空军基地',
    card: {
      title: 'name', sub: 'icao', subPrefix: 'ICAO ',
      meta: ['country', 'service', 'type'], tag: 'type',
      desc: 'summary', foot: 'runwayBrief', time: 'updated',
    },
    searchPlaceholder: '请输入基地名称、ICAO/IATA代码或机场名称检索',
    filters: [
      filterOf('country', '国家地区', REGION.countries.map((c) => c.name)),
      filterOf('type', '基地类型', ['军用机场', '军民共用', '民用', '待核实', ...AIRBASES.map((a) => a.type)]),
      filterOf('runwayStatus', '跑道状态', ['可用', '未知']),
      { key: 'exportScope', label: '变更范围', options: EXPORT_SCOPES },
    ],
    items: AIRBASES,
  },

  forces: {
    kind: 'entity',
    title: '兵力编制',
    card: {
      title: 'name', sub: 'nameEn', subFallback: 'echelon',
      meta: ['country', 'service', 'echelon'], tag: 'status',
      desc: 'summary', foot: 'forceBrief', time: 'updated',
    },
    searchPlaceholder: '请输入国家、编制单位或番号检索',
    filters: [
      filterOf('country', '所属国家', REGION.countries.map((c) => c.name)),
      filterOf('service', '军种', ['陆军', '防空兵', '空军', '海军', ...FORCES.map((f) => f.service)]),
      filterOf('echelon', '编制层级', ['军种', '军区 / 师', '团', '营', '联队', '旅', '中队', '司令部', '舰队', ...FORCES.map((f) => f.echelon)]),
      { key: 'exportScope', label: '变更范围', options: EXPORT_SCOPES },
    ],
    items: FORCES,
  },
}

// 国别覆盖：总览用「七国 × 三类成果」的覆盖矩阵
export const REGION_STATS = REGION.countries.map((country) => ({
  ...country,
  equipment: EQUIPMENT.filter((item) => item.iso === country.iso || (item.operators || []).includes(country.name)).length,
  airbase: AIRBASES.filter((item) => item.iso === country.iso).length,
  forces: FORCES.filter((item) => item.iso === country.iso).length,
}))

export function schemaOf(sectionKey, category) {
  if (sectionKey === 'equipment') return FIELD_SCHEMA[category] || FIELD_SCHEMA['飞机平台']
  return FIELD_SCHEMA[sectionKey] || []
}

export const SUMMARY_LABEL = {
  飞机平台: '基本介绍',
  雷达: '基本信息',
  通信设备: '基本信息',
  导弹: '基本信息',
  airbase: '基地介绍',
  forces: '部队简介',
}

const RELATED_BASES = (item) => AIRBASES
  .filter((base) => (base.equipment || []).some((name) => name && item.name && item.name.includes(name)))
  .map((base) => base.name)

export function fieldValue(item, field, sectionKey) {
  const attrs = item.attrs || {}
  if (attrs[field] !== undefined && attrs[field] !== null && String(attrs[field]).trim() !== '') {
    return String(attrs[field])
  }

  switch (field) {
    case '基本介绍':
    case '基地介绍':
      return item.summary || ''
    case '基本信息':
      return sectionKey === 'airbase'
        ? [item.icao && `ICAO ${item.icao}`, item.iata && `IATA ${item.iata}`, item.service, item.type].filter(Boolean).join(' · ')
        : (item.summary || '')
    case '状态': return item.status || ''
    case '类型': return item.type || item.category || ''
    case '基地装配': return RELATED_BASES(item).join('、')
    case '图片展示':
    case '相关图片':
      return item.gallery ? `${item.gallery} 张影像资料` : ''
    case '跑道参数': return item.runway || ''
    case '经度': return item.lonDms || (item.lon != null ? `${Number(item.lon).toFixed(4)}°` : '')
    case '纬度': return item.latDms || (item.lat != null ? `${Number(item.lat).toFixed(4)}°` : '')
    case '海拔': return item.elevation != null && item.elevation !== '' ? `${item.elevation} m` : ''
    case '军事背景': return item.background || ''
    case '基地编队': return (item.units || []).join('、')
    case '部署装备': return (item.equipment || []).join('、')
    case '编队名称': return item.name || ''
    case '所属联队': return item.parent || ''
    case '部署基地': return [item.location, item.baseIcao && `ICAO ${item.baseIcao}`].filter(Boolean).join(' · ')
    case '编队作战任务': return item.summary || ''
    case '编队装备部署': return (item.equipment || []).join('、')
    default:
      return attrs[field] || ''
  }
}

// ---------- 远端本体图谱元数据（对齐参考系统「本体字段映射」抽屉） ----------
export const REMOTE_ONTOLOGY_META = {
  connected: true,
  graphId: '425107898566299649',
  syncedAt: '2026-12-01 06:18:42',
  classes: [
    { key: 'Aircraft', label: '飞机装备 (Aircraft)' },
    { key: 'RadarDetectedTarget', label: '雷达探测目标 (RadarDetectedTarget)' },
    { key: 'CommunicationTarget', label: '通信目标 (CommunicationTarget)' },
    { key: 'MissileWeapon', label: '导弹武器 (MissileWeapon)' },
    { key: 'AirBase', label: '飞行基地 (AirBase)' },
    { key: 'AirForceUnit', label: '空军单位 (AirForceUnit)' },
    { key: 'AirDefenseSystem', label: '防空系统 (AirDefenseSystem)' },
    { key: 'ElectronicWarfarePod', label: '电子战吊舱 (ElectronicWarfarePod)' },
    { key: 'UAVSystem', label: '无人机系统 (UAVSystem)' },
    { key: 'RunwayFacility', label: '跑道设施 (RunwayFacility)' },
    { key: 'CommandCenter', label: '指挥控制中心 (CommandCenter)' },
    { key: 'NavalBase', label: '海军基地 (NavalBase)' },
    { key: 'NavalVessel', label: '水面舰艇 (NavalVessel)' },
    { key: 'GroundUnit', label: '陆军建制单位 (GroundUnit)' },
    { key: 'Munition', label: '制导弹药 (Munition)' },
    { key: 'SensorPlatform', label: '侦察感知平台 (SensorPlatform)' },
    { key: 'SatelliteAsset', label: '航天侦察资产 (SatelliteAsset)' },
    { key: 'LogisticsHub', label: '后勤保障节点 (LogisticsHub)' },
    { key: 'CountryEntity', label: '国家/地区实体 (CountryEntity)' },
    { key: 'OperationalEvent', label: '军事行动事件 (OperationalEvent)' },
  ],
}

// 数据集本体字段映射配置（3 大工作台数据集：DS-01 装备图鉴 / DS-02 空军基地 / DS-03 兵力编制）
export const OSINT_ONTOLOGY_MAPPINGS = {
  'DS-01': {
    subtypes: [
      {
        key: '飞机平台',
        label: '飞机平台',
        targetClass: 'Aircraft',
        targetLabel: '飞机装备',
        fixedColumns: [
          { value: 'name', label: '装备名称 (name)' },
          { value: 'nameEn', label: '英文名称 (name_en)' },
          { value: 'country', label: '服役国家 (country)' },
          { value: 'origin', label: '原产国 (origin)' },
          { value: 'techFamily', label: '技术体系 (tech_family)' },
          { value: 'manufacturer', label: '研制厂商 (manufacturer)' },
          { value: 'status', label: '服役状态 (status)' },
        ],
        jsonFields: [
          { value: 'attrs.最大时速', label: 'attrs.最大时速' },
          { value: 'attrs.实用升限', label: 'attrs.实用升限' },
          { value: 'attrs.最大航程', label: 'attrs.最大航程' },
          { value: 'attrs.活动半径', label: 'attrs.活动半径' },
          { value: 'attrs.翼展', label: 'attrs.翼展' },
          { value: 'attrs.发动机型号', label: 'attrs.发动机型号' },
        ],
        relations: [
          '飞机装备 —[挂载]→ 雷达探测目标',
          '飞机装备 —[配备]→ 通信目标',
          '飞机装备 —[挂载]→ 导弹武器',
          '飞机装备 —[部署于]→ 飞行基地',
          '飞机装备 —[隶属]→ 空军单位',
        ],
        attributes: [
          { key: 'name', label: '装备名称', type: 'STRING', isPrimary: true, isDisplay: true, binding: 'name', sample: 'F-16V Block 70/72 “战隼”战斗机' },
          { key: 'alias', label: '外文/别称', type: 'STRING', binding: 'nameEn', sample: 'F-16V Viper' },
          { key: 'operator_country', label: '服役国', type: 'STRING', binding: 'country', sample: '摩洛哥' },
          { key: 'origin_country', label: '原产国', type: 'STRING', binding: 'origin', sample: '美国' },
          { key: 'tech_family', label: '技术体系', type: 'STRING', binding: 'techFamily', sample: '美系' },
          { key: 'max_speed', label: '最大飞行速度', type: 'STRING', binding: 'attrs.最大时速', sample: '2120 km/h' },
          { key: 'combat_radius', label: '作战半径', type: 'STRING', binding: 'attrs.活动半径', sample: '1360 km' },
          { key: 'service_ceiling', label: '实用升限', type: 'STRING', binding: 'attrs.实用升限', sample: '15240 m' },
          { key: 'engine_model', label: '动力装置', type: 'STRING', binding: '__LLM_TEXT__', sample: 'F110-GE-129 涡扇发动机' },
          { key: 'mission_profile', label: '典型作战任务', type: 'TEXT', binding: '__LLM_TEXT__', sample: '制空截击、精确对地打击' },
        ],
      },
      {
        key: '雷达',
        label: '机载雷达',
        targetClass: 'RadarDetectedTarget',
        targetLabel: '雷达探测目标',
        fixedColumns: [
          { value: 'name', label: '雷达型号 (name)' },
          { value: 'country', label: '服役国家 (country)' },
          { value: 'origin', label: '原产国 (origin)' },
          { value: 'manufacturer', label: '研制厂商 (manufacturer)' },
        ],
        jsonFields: [
          { value: 'attrs.所属平台', label: 'attrs.所属平台' },
          { value: 'attrs.雷达用途', label: 'attrs.雷达用途' },
          { value: 'attrs.工作频率上限', label: 'attrs.工作频率上限' },
          { value: 'attrs.工作频率下限', label: 'attrs.工作频率下限' },
          { value: 'attrs.最大作用距离', label: 'attrs.最大作用距离' },
        ],
        relations: ['雷达探测目标 —[搭载于]→ 飞机装备', '雷达探测目标 —[工作频段]→ 频谱特征'],
        attributes: [
          { key: 'name', label: '雷达型号', type: 'STRING', isPrimary: true, isDisplay: true, binding: 'name', sample: 'AN/APG-83 SABR' },
          { key: 'host_platform', label: '搭载平台', type: 'STRING', binding: 'attrs.所属平台', sample: 'F-16V Block 70/72' },
          { key: 'radar_role', label: '雷达体制/用途', type: 'STRING', binding: 'attrs.雷达用途', sample: '有源相控阵火控雷达' },
          { key: 'freq_upper', label: '工作频率上限', type: 'STRING', binding: 'attrs.工作频率上限', sample: '10.5 GHz' },
          { key: 'max_range', label: '最大探测距离', type: 'STRING', binding: 'attrs.最大作用距离', sample: '185 km' },
        ],
      },
      {
        key: '通信设备',
        label: '通信设备',
        targetClass: 'CommunicationTarget',
        targetLabel: '通信目标',
        fixedColumns: [
          { value: 'name', label: '设备型号 (name)' },
          { value: 'country', label: '服役国家 (country)' },
          { value: 'origin', label: '原产国 (origin)' },
        ],
        jsonFields: [
          { value: 'attrs.工作波段', label: 'attrs.工作波段' },
          { value: 'attrs.跳频类型', label: 'attrs.跳频类型' },
          { value: 'attrs.调制样式', label: 'attrs.调制样式' },
          { value: 'attrs.通信距离', label: 'attrs.通信距离' },
        ],
        relations: ['通信目标 —[装配于]→ 飞机装备'],
        attributes: [
          { key: 'name', label: '设备型号', type: 'STRING', isPrimary: true, isDisplay: true, binding: 'name', sample: 'IDM-401 数据调制解调器' },
          { key: 'work_band', label: '工作波段', type: 'STRING', binding: 'attrs.工作波段', sample: 'UHF / VHF' },
          { key: 'hop_type', label: '跳频体制', type: 'STRING', binding: 'attrs.跳频类型', sample: 'HAVE QUICK II' },
          { key: 'comm_range', label: '通信距离', type: 'STRING', binding: 'attrs.通信距离', sample: '320 km' },
        ],
      },
      {
        key: '导弹',
        label: '机载导弹',
        targetClass: 'MissileWeapon',
        targetLabel: '导弹武器',
        fixedColumns: [
          { value: 'name', label: '导弹型号 (name)' },
          { value: 'country', label: '服役国家 (country)' },
          { value: 'origin', label: '原产国 (origin)' },
        ],
        jsonFields: [
          { value: 'attrs.平台型号', label: 'attrs.平台型号' },
          { value: 'attrs.最大射程', label: 'attrs.最大射程' },
          { value: 'attrs.最大速度', label: 'attrs.最大速度' },
          { value: 'attrs.制导方式', label: 'attrs.制导方式' },
        ],
        relations: ['导弹武器 —[挂载于]→ 飞机装备'],
        attributes: [
          { key: 'name', label: '武器型号', type: 'STRING', isPrimary: true, isDisplay: true, binding: 'name', sample: 'AGM-65“小牛”' },
          { key: 'carrier_model', label: '适配平台', type: 'STRING', binding: 'attrs.平台型号', sample: 'F-16C/D、F-5E' },
          { key: 'max_range', label: '最大射程', type: 'STRING', binding: 'attrs.最大射程', sample: '22 km' },
          { key: 'guidance', label: '制导方式', type: 'STRING', binding: 'attrs.制导方式', sample: '红外成像 / 激光半主动' },
        ],
      },
    ],
  },
  'DS-02': {
    subtypes: [
      {
        key: 'airbase',
        label: '飞行基地',
        targetClass: 'AirBase',
        targetLabel: '飞行基地',
        fixedColumns: [
          { value: 'name', label: '基地名称 (name)' },
          { value: 'icao', label: 'ICAO 代码 (icao)' },
          { value: 'iata', label: 'IATA 代码 (iata)' },
          { value: 'country', label: '所属国家 (country)' },
          { value: 'type', label: '基地类型 (type)' },
          { value: 'lon', label: '经度 (lon)' },
          { value: 'lat', label: '纬度 (lat)' },
          { value: 'elevation', label: '海拔 (elevation)' },
          { value: 'runway', label: '跑道参数 (runway)' },
        ],
        jsonFields: [
          { value: 'units', label: 'units (驻场编队 JSON)' },
          { value: 'equipment', label: 'equipment (部署装备 JSON)' },
          { value: 'background', label: 'background (军事背景)' },
        ],
        relations: [
          '飞行基地 —[驻扎]→ 空军单位',
          '飞行基地 —[部署]→ 飞机装备',
          '飞行基地 —[位于]→ 国家/地区实体',
        ],
        attributes: [
          { key: 'name', label: '基地名称', type: 'STRING', isPrimary: true, isDisplay: true, binding: 'name', sample: '拉巴特-萨莱空军基地（第1空军基地/BAFRA Nº7）' },
          { key: 'icao_code', label: 'ICAO 代码', type: 'STRING', binding: 'icao', sample: 'GMME' },
          { key: 'country', label: '所属国家', type: 'STRING', binding: 'country', sample: '摩洛哥' },
          { key: 'base_type', label: '基地性质', type: 'STRING', binding: 'type', sample: '军民共用' },
          { key: 'longitude', label: '经度', type: 'DECIMAL', binding: 'lon', sample: '-6.7515' },
          { key: 'latitude', label: '纬度', type: 'DECIMAL', binding: 'lat', sample: '34.0515' },
          { key: 'runway_spec', label: '跑道参数', type: 'STRING', binding: 'runway', sample: '03/21 3500m×45m' },
          { key: 'deployed_units', label: '驻场编队', type: 'JSON', binding: 'units', sample: '["GASH直升机大队", "VIP专机与运输机联队"]' },
          { key: 'air_defense_posture', label: '防空配系态势', type: 'TEXT', binding: '__LLM_TEXT__', sample: '部署近程防空与警巡雷达网' },
        ],
      },
    ],
  },
  'DS-03': {
    subtypes: [
      {
        key: 'forces',
        label: '空军单位',
        targetClass: 'AirForceUnit',
        targetLabel: '空军单位',
        fixedColumns: [
          { value: 'name', label: '单位名称 (name)' },
          { value: 'nameEn', label: '英文名称 (name_en)' },
          { value: 'country', label: '所属国家 (country)' },
          { value: 'service', label: '军种 (service)' },
          { value: 'echelon', label: '编制层级 (echelon)' },
          { value: 'parent', label: '上级单位 (parent)' },
          { value: 'location', label: '驻地 (location)' },
          { value: 'baseIcao', label: '驻地 ICAO (base_icao)' },
        ],
        jsonFields: [
          { value: 'equipment', label: 'equipment (编制装备 JSON)' },
          { value: 'summary', label: 'summary (作战任务描述)' },
        ],
        relations: [
          '空军单位 —[隶属于]→ 空军单位',
          '空军单位 —[驻扎于]→ 飞行基地',
          '空军单位 —[列装]→ 飞机装备',
        ],
        attributes: [
          { key: 'name', label: '单位名称', type: 'STRING', isPrimary: true, isDisplay: true, binding: 'name', sample: '摩洛哥皇家空军' },
          { key: 'name_en', label: '外文名称', type: 'STRING', binding: 'nameEn', sample: 'Royal Moroccan Air Force' },
          { key: 'country', label: '所属国家', type: 'STRING', binding: 'country', sample: '摩洛哥' },
          { key: 'service_branch', label: '军种', type: 'STRING', binding: 'service', sample: '空军' },
          { key: 'echelon', label: '编制层级', type: 'STRING', binding: 'echelon', sample: '军种' },
          { key: 'parent_unit', label: '上级隶属', type: 'STRING', binding: 'parent', sample: '摩洛哥王国' },
          { key: 'station_location', label: '驻防基地', type: 'STRING', binding: 'location', sample: 'Rabat (GMME)' },
          { key: 'status', label: '战备状态', type: 'STRING', binding: 'status', sample: '现役' },
        ],
      },
    ],
  },
}

// ---------- 数据中心 · 3 大工作台数据集台账（对齐参考系统 DS-01 / DS-02 / DS-03） ----------
export const OSINT_DATASETS = [
  {
    id: 'DS-01',
    name: '装备图鉴',
    sectionKey: 'equipment',
    rows: EQUIPMENT.length,
    pendingSync: Math.max(12, Math.round(EQUIPMENT.length * 0.35)),
    baselineText: '基线 上次抽取 2026-11-11 18:04',
    ontologySummary: '飞机平台→飞机装备 · 机载雷达→雷达探测目标 · 通信设备→通信目标 · 机载导弹→导弹武器',
    boundSummary: '已绑 7/17 项',
    updated: '2026-12-01 06:00',
    scope: REGION.countries.map((c) => c.name).join('、'),
    pipeline: {
      state: 'pending',
      lastRun: '2026-11-11 18:04',
      objects: 77,
      relations: 36,
      pending: 12,
      batch: 'KB-20261111-01',
    },
  },
  {
    id: 'DS-02',
    name: '空军基地',
    sectionKey: 'airbase',
    rows: AIRBASES.length,
    pendingSync: 0,
    baselineText: '基线 上次抽取 2026-11-12 01:45',
    ontologySummary: '飞行基地 (AirBase)',
    boundSummary: '已绑 7/16 项',
    updated: '2026-11-06 12:50',
    scope: REGION.countries.map((c) => c.name).join('、'),
    pipeline: {
      state: 'pending',
      lastRun: '2026-11-12 01:45',
      objects: 17,
      relations: 19,
      pending: 7,
      batch: 'KB-20261112-02',
    },
  },
  {
    id: 'DS-03',
    name: '兵力编制',
    sectionKey: 'forces',
    rows: FORCES.length,
    pendingSync: 5,
    baselineText: '基线 初始基线 2026-11-06 12:51',
    ontologySummary: '空军单位 (AirForceUnit)',
    boundSummary: '已绑 8/14 项',
    updated: '2026-12-01 06:28',
    scope: REGION.countries.map((c) => c.name).join('、'),
    pipeline: {
      state: 'none',
      lastRun: '',
      objects: 0,
      relations: 0,
      pending: 0,
      batch: '',
    },
  },
]

// 保留兼容导出，供辅助逻辑查询
export const OSINT_DATASET_MAP = {
  'DS-01': { object: 'Aircraft', objectLabel: '飞机装备等 4 类本体', mapped: 7, total: 17, relations: ['挂载', '配备', '部署于'] },
  'DS-02': { object: 'AirBase', objectLabel: '飞行基地', mapped: 7, total: 16, relations: ['驻扎', '部署', '位于'] },
  'DS-03': { object: 'AirForceUnit', objectLabel: '空军单位', mapped: 8, total: 14, relations: ['隶属于', '驻扎于', '列装'] },
}

// ---------- 待确认候选（实体对象 + 关系三元组，支持展开字段比对、原文溯源、采纳源值与批量入库） ----------
const eqSample = (idx) => EQUIPMENT[idx % EQUIPMENT.length] || { id: 'EQ-001', name: 'F-16V 战斗机', country: '摩洛哥', origin: '美国', techFamily: '美系' }
const baseSample = (idx) => AIRBASES[idx % AIRBASES.length] || { id: 'BASE-001', name: '拉巴特-萨莱空军基地', icao: 'GMME', country: '摩洛哥', type: '军民共用', runway: '03/21 3500m×45m' }

export const OSINT_CANDIDATES = [
  // DS-01 装备图鉴：8 实体 + 4 关系 = 12
  {
    id: 'CD-EQ-01', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: eqSample(0).name, ontologyClass: 'Aircraft', ontologyLabel: '飞机装备',
    sourceId: eqSample(0).id, sourceTab: 'equipment',
    confidence: 0.94, conflict: '无', needsAttention: false, reviewed: false,
    evidence: `公开档案记载：${eqSample(0).name} 列装于${eqSample(0).country}空军，原产体系归属${eqSample(0).techFamily}，承担电子战与战术支援任务。`,
    dedupSuggestion: '图谱中未发现同名主节点，建议新建实体节点并挂载关联载荷。',
    comparisons: [
      { attr: 'name', attrLabel: '装备名称', localValue: eqSample(0).name, extractedValue: eqSample(0).name, status: 'MATCH' },
      { attr: 'operator_country', attrLabel: '服役国', localValue: eqSample(0).country, extractedValue: eqSample(0).country, status: 'MATCH' },
      { attr: 'origin_country', attrLabel: '原产国', localValue: eqSample(0).origin, extractedValue: eqSample(0).origin, status: 'MATCH' },
      { attr: 'max_speed', attrLabel: '最大飞行速度', localValue: eqSample(0).attrs?.最大时速 || '1.6 Mach', extractedValue: '', status: 'MISSING' },
    ],
  },
  {
    id: 'CD-EQ-02', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: 'F-16V Block 70/72 “战隼”战斗机', ontologyClass: 'Aircraft', ontologyLabel: '飞机装备',
    sourceId: EQUIPMENT.find((e) => /F‑16|F-16/.test(e.name))?.id || eqSample(1).id, sourceTab: 'equipment',
    confidence: 0.86, conflict: '图谱中已存在相似节点 F-16C/D Block 52+，建议核验是否合并或独立建档', needsAttention: true, reviewed: false,
    evidence: '摩洛哥皇家空军采购 25 架全新 F-16V Block 72 并将现役 23 架 F-16C/D 升级至 V 标准，换装 AN/APG-83 SABR 有源相控阵雷达。',
    dedupSuggestion: '检测到高相似已有节点 VID#42510789-0118 (F-16C/D)，推荐作为新代次独立实体保留。',
    comparisons: [
      { attr: 'name', attrLabel: '装备名称', localValue: 'F-16V Block 70/72 “战隼”战斗机', extractedValue: 'F-16V Block 72 战斗机', status: 'DIFF' },
      { attr: 'operator_country', attrLabel: '服役国', localValue: '摩洛哥', extractedValue: '摩洛哥', status: 'MATCH' },
      { attr: 'origin_country', attrLabel: '原产国', localValue: '美国', extractedValue: '美国', status: 'MATCH' },
      { attr: 'combat_radius', attrLabel: '作战半径', localValue: '1360 km', extractedValue: '', status: 'MISSING' },
    ],
  },
  {
    id: 'CD-EQ-03', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: 'AN/APG-83 SABR 火控雷达', ontologyClass: 'RadarDetectedTarget', ontologyLabel: '雷达探测目标',
    sourceId: EQUIPMENT.find((e) => e.category === '雷达')?.id || eqSample(2).id, sourceTab: 'equipment',
    confidence: 0.89, conflict: '工作频率下限未在正文抽取命中，可采纳本地源表值', needsAttention: true, reviewed: false,
    evidence: '诺斯罗普·格鲁曼 AN/APG-83 可扩展敏捷波束雷达（SABR）工作于 X 波段，具备空对空多目标跟踪与合成孔径对地测绘能力。',
    dedupSuggestion: '图谱中无重复节点，可直接建点并与 F-16V 建立挂载边。',
    comparisons: [
      { attr: 'name', attrLabel: '雷达型号', localValue: 'AN/APG-83 SABR', extractedValue: 'AN/APG-83 SABR', status: 'MATCH' },
      { attr: 'host_platform', attrLabel: '搭载平台', localValue: 'F-16V Block 70/72', extractedValue: 'F-16V', status: 'DIFF' },
      { attr: 'freq_upper', attrLabel: '工作频率上限', localValue: '10.5 GHz', extractedValue: '', status: 'MISSING' },
      { attr: 'max_range', attrLabel: '最大探测距离', localValue: '185 km', extractedValue: '185 km', status: 'MATCH' },
    ],
  },
  {
    id: 'CD-EQ-04', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: 'Ground Master 400 远程预警雷达', ontologyClass: 'RadarDetectedTarget', ontologyLabel: '雷达探测目标',
    sourceId: EQUIPMENT.find((e) => /Ground Master/.test(e.name))?.id || eqSample(3).id, sourceTab: 'equipment',
    confidence: 0.92, conflict: '无', needsAttention: false, reviewed: false,
    evidence: '法国泰雷兹集团研制的 S 波段三维远程防空警戒雷达，探测距离可达 470 公里，已部署于北非重点空防节点。',
    dedupSuggestion: '置信度高，属性对齐完整，可直接确认入库。',
    comparisons: [
      { attr: 'name', attrLabel: '雷达型号', localValue: 'Ground Master 400 雷达', extractedValue: 'Ground Master 400', status: 'MATCH' },
      { attr: 'origin_country', attrLabel: '原产国', localValue: '法国', extractedValue: '法国', status: 'MATCH' },
      { attr: 'max_range', attrLabel: '最大探测距离', localValue: '470 km', extractedValue: '470 km', status: 'MATCH' },
    ],
  },
  {
    id: 'CD-EQ-05', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: 'IDM-401 改进型数据调制解调器', ontologyClass: 'CommunicationTarget', ontologyLabel: '通信目标',
    sourceId: EQUIPMENT.find((e) => e.category === '通信设备')?.id || eqSample(4).id, sourceTab: 'equipment',
    confidence: 0.78, conflict: '调制样式与信道间隔缺失，建议补录后入库', needsAttention: true, reviewed: false,
    evidence: 'IDM-401 机载战术数据调制解调器支持多通道 UHF/VHF 战术数据交换与近距空中支援目标坐标回传。',
    dedupSuggestion: '无冲突节点。',
    comparisons: [
      { attr: 'name', attrLabel: '设备型号', localValue: 'IDM-401 改进的数据调制解调器', extractedValue: 'IDM-401', status: 'DIFF' },
      { attr: 'work_band', attrLabel: '工作波段', localValue: 'UHF / VHF', extractedValue: 'UHF / VHF', status: 'MATCH' },
      { attr: 'comm_range', attrLabel: '通信距离', localValue: '320 km', extractedValue: '', status: 'MISSING' },
    ],
  },
  {
    id: 'CD-EQ-06', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: 'AGM-65“小牛”空地导弹', ontologyClass: 'MissileWeapon', ontologyLabel: '导弹武器',
    sourceId: EQUIPMENT.find((e) => e.category === '导弹')?.id || eqSample(5).id, sourceTab: 'equipment',
    confidence: 0.91, conflict: '无', needsAttention: false, reviewed: false,
    evidence: 'AGM-65“小牛”系列战术空对地导弹采用电视、红外成像或激光半主动制导，主要用于打击装甲目标与防空阵地。',
    dedupSuggestion: '图谱已有主型号节点，可增量补齐红外制导属性。',
    comparisons: [
      { attr: 'name', attrLabel: '武器型号', localValue: 'AGM-65“小牛”', extractedValue: 'AGM-65“小牛”', status: 'MATCH' },
      { attr: 'origin_country', attrLabel: '原产国', localValue: '美国', extractedValue: '美国', status: 'MATCH' },
      { attr: 'guidance', attrLabel: '制导方式', localValue: '红外成像 / 激光', extractedValue: '红外成像 / 激光半主动', status: 'MATCH' },
    ],
  },
  {
    id: 'CD-EQ-07', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: '“湾流”G550 预警侦察机', ontologyClass: 'Aircraft', ontologyLabel: '飞机装备',
    sourceId: EQUIPMENT.find((e) => /G550/.test(e.name))?.id || eqSample(6).id, sourceTab: 'equipment',
    confidence: 0.83, conflict: '原产国存在「美国机身 / 以色列任务系统」双来源说明', needsAttention: true, reviewed: false,
    evidence: '基于湾流 G550 公务机平台改装的电子侦察与预警特种机，集成以色列电子侦察与保形相控阵天线系统。',
    dedupSuggestion: '建议保留「以色列」为任务体系研制方，并在备注中保留平台来源。',
    comparisons: [
      { attr: 'name', attrLabel: '装备名称', localValue: '“湾流”G550 型预警机', extractedValue: '湾流 G550 预警机', status: 'MATCH' },
      { attr: 'origin_country', attrLabel: '原产国', localValue: '以色列', extractedValue: '美国 / 以色列', status: 'DIFF' },
      { attr: 'operator_country', attrLabel: '服役国', localValue: '摩洛哥', extractedValue: '摩洛哥', status: 'MATCH' },
    ],
  },
  {
    id: 'CD-EQ-08', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'entity',
    name: '“苍鹭”TP 中空长航时无人机', ontologyClass: 'Aircraft', ontologyLabel: '飞机装备',
    sourceId: EQUIPMENT.find((e) => /苍鹭/.test(e.name))?.id || eqSample(7).id, sourceTab: 'equipment',
    confidence: 0.90, conflict: '无', needsAttention: false, reviewed: false,
    evidence: '以色列航空工业公司研制的中高空长航时察打一体无人机，最大续航超过 30 小时，广泛执行边境广域监视任务。',
    dedupSuggestion: '无冲突节点。',
    comparisons: [
      { attr: 'name', attrLabel: '装备名称', localValue: '“苍鹭”TP 型无人机', extractedValue: '“苍鹭”TP 无人机', status: 'MATCH' },
      { attr: 'origin_country', attrLabel: '原产国', localValue: '以色列', extractedValue: '以色列', status: 'MATCH' },
      { attr: 'tech_family', attrLabel: '技术体系', localValue: '以系', extractedValue: '以系', status: 'MATCH' },
    ],
  },
  // DS-01 关系三元组 (4 条)
  {
    id: 'CD-EQ-R1', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'relation',
    subject: 'F-16V Block 70/72 “战隼”战斗机', predicate: '挂载', object: 'AN/APG-83 SABR 火控雷达',
    sourceId: EQUIPMENT.find((e) => /F‑16|F-16/.test(e.name))?.id || eqSample(1).id, sourceTab: 'equipment',
    confidence: 0.96, needsAttention: false, reviewed: false,
    evidence: '机载火控配置表明 F-16V Block 70/72 标配 AN/APG-83 SABR 有源相控阵火控雷达。',
  },
  {
    id: 'CD-EQ-R2', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'relation',
    subject: 'F-16V Block 70/72 “战隼”战斗机', predicate: '挂载', object: 'AGM-65“小牛”空地导弹',
    sourceId: EQUIPMENT.find((e) => e.category === '导弹')?.id || eqSample(5).id, sourceTab: 'equipment',
    confidence: 0.91, needsAttention: false, reviewed: false,
    evidence: '武器挂载清单显示 AGM-65“小牛”适配 F-16 系列及 F-5E 对地打击任务。',
  },
  {
    id: 'CD-EQ-R3', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'relation',
    subject: 'F-16V Block 70/72 “战隼”战斗机', predicate: '配备', object: 'IDM-401 改进型数据调制解调器',
    sourceId: EQUIPMENT.find((e) => e.category === '通信设备')?.id || eqSample(4).id, sourceTab: 'equipment',
    confidence: 0.82, needsAttention: true, reviewed: false,
    evidence: '航电改装记录中提及 IDM-401 用于 F-16 机队战术目标数据链回传。',
  },
  {
    id: 'CD-EQ-R4', datasetId: 'DS-01', taskId: 'EX-20261111-001', kind: 'relation',
    subject: '“湾流”G550 预警侦察机', predicate: '部署于', object: '拉巴特-萨莱空军基地',
    sourceId: baseSample(0).id, sourceTab: 'airbase',
    confidence: 0.88, needsAttention: false, reviewed: false,
    evidence: '拉巴特-萨莱空军基地（GMME）部署机种清单包含 G550 特种任务平台。',
  },

  // DS-02 空军基地：4 实体 + 3 关系 = 7
  {
    id: 'CD-AB-01', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'entity',
    name: baseSample(0).name, ontologyClass: 'AirBase', ontologyLabel: '飞行基地',
    sourceId: baseSample(0).id, sourceTab: 'airbase',
    confidence: 0.97, conflict: '无', needsAttention: false, reviewed: false,
    evidence: `拉巴特-萨莱机场（ICAO：${baseSample(0).icao}）为军民共用机场，是摩洛哥皇家空军第一空军基地（BAFRA Nº7）驻地，主跑道 3500 米。`,
    dedupSuggestion: '经纬度与 ICAO 完全匹配，可直接确认更新图谱节点。',
    comparisons: [
      { attr: 'name', attrLabel: '基地名称', localValue: baseSample(0).name, extractedValue: baseSample(0).name, status: 'MATCH' },
      { attr: 'icao_code', attrLabel: 'ICAO 代码', localValue: baseSample(0).icao, extractedValue: baseSample(0).icao, status: 'MATCH' },
      { attr: 'base_type', attrLabel: '基地性质', localValue: baseSample(0).type, extractedValue: baseSample(0).type, status: 'MATCH' },
      { attr: 'runway_spec', attrLabel: '跑道参数', localValue: baseSample(0).runway, extractedValue: baseSample(0).runway, status: 'MATCH' },
    ],
  },
  {
    id: 'CD-AB-02', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'entity',
    name: baseSample(1).name, ontologyClass: 'AirBase', ontologyLabel: '飞行基地',
    sourceId: baseSample(1).id, sourceTab: 'airbase',
    confidence: 0.84, conflict: '驻场编队列表与旧版图谱存在 1 项差异', needsAttention: true, reviewed: false,
    evidence: `${baseSample(1).name}（ICAO ${baseSample(1).icao || '待核实'}）承担主力战机日常战备值班与快速起降保障任务。`,
    dedupSuggestion: '推荐以最新开源档案跑道参数为准并合并驻场联队边。',
    comparisons: [
      { attr: 'name', attrLabel: '基地名称', localValue: baseSample(1).name, extractedValue: baseSample(1).name, status: 'MATCH' },
      { attr: 'country', attrLabel: '所属国家', localValue: baseSample(1).country, extractedValue: baseSample(1).country, status: 'MATCH' },
      { attr: 'runway_spec', attrLabel: '跑道参数', localValue: baseSample(1).runway || '3000m×45m', extractedValue: '', status: 'MISSING' },
    ],
  },
  {
    id: 'CD-AB-03', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'entity',
    name: baseSample(2).name, ontologyClass: 'AirBase', ontologyLabel: '飞行基地',
    sourceId: baseSample(2).id, sourceTab: 'airbase',
    confidence: 0.90, conflict: '无', needsAttention: false, reviewed: false,
    evidence: `${baseSample(2).name} 隶属${baseSample(2).country}${baseSample(2).service}，具备全天候起降与防空警戒条件。`,
    dedupSuggestion: '无冲突节点。',
    comparisons: [
      { attr: 'name', attrLabel: '基地名称', localValue: baseSample(2).name, extractedValue: baseSample(2).name, status: 'MATCH' },
      { attr: 'icao_code', attrLabel: 'ICAO 代码', localValue: baseSample(2).icao || '—', extractedValue: baseSample(2).icao || '—', status: 'MATCH' },
      { attr: 'base_type', attrLabel: '基地性质', localValue: baseSample(2).type, extractedValue: baseSample(2).type, status: 'MATCH' },
    ],
  },
  {
    id: 'CD-AB-04', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'entity',
    name: baseSample(3).name, ontologyClass: 'AirBase', ontologyLabel: '飞行基地',
    sourceId: baseSample(3).id, sourceTab: 'airbase',
    confidence: 0.79, conflict: '海拔字段抽取结果为空，建议采纳本地源值', needsAttention: true, reviewed: false,
    evidence: `基地档案收录于${baseSample(3).country}空防态势库，支持战术运输与直升机前出部署。`,
    dedupSuggestion: '建议采纳本地源表经纬度与海拔值。',
    comparisons: [
      { attr: 'name', attrLabel: '基地名称', localValue: baseSample(3).name, extractedValue: baseSample(3).name, status: 'MATCH' },
      { attr: 'longitude', attrLabel: '经度', localValue: baseSample(3).lon != null ? String(baseSample(3).lon) : '—', extractedValue: baseSample(3).lon != null ? String(baseSample(3).lon) : '', status: 'MATCH' },
      { attr: 'elevation', attrLabel: '海拔', localValue: baseSample(3).elevation != null ? `${baseSample(3).elevation} m` : '120 m', extractedValue: '', status: 'MISSING' },
    ],
  },
  // DS-02 关系三元组 (3 条)
  {
    id: 'CD-AB-R1', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'relation',
    subject: '摩洛哥皇家空军第一空军基地 (BAFRA Nº7)', predicate: '驻扎于', object: baseSample(0).name,
    sourceId: baseSample(0).id, sourceTab: 'airbase',
    confidence: 0.95, needsAttention: false, reviewed: false,
    evidence: '拉巴特-萨莱机场同时作为摩洛哥皇家空军第一空军基地驻地运行。',
  },
  {
    id: 'CD-AB-R2', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'relation',
    subject: 'GASH 直升机大队', predicate: '部署于', object: baseSample(0).name,
    sourceId: baseSample(0).id, sourceTab: 'airbase',
    confidence: 0.91, needsAttention: false, reviewed: false,
    evidence: '基地驻训编队清单载明 GASH 直升机大队常驻 GMME 基地。',
  },
  {
    id: 'CD-AB-R3', datasetId: 'DS-02', taskId: 'EX-20261112-002', kind: 'relation',
    subject: 'C-130H 战术运输机', predicate: '部署于', object: baseSample(0).name,
    sourceId: baseSample(0).id, sourceTab: 'airbase',
    confidence: 0.87, needsAttention: false, reviewed: false,
    evidence: 'VIP 专机与运输机联队下辖 C-130H 与 CN-235 机队部署于该基地。',
  },
]

// 抽取产出：按数据集动态生成实体+关系候选
export function datasetCandidates(datasetId, limit = 6, taskId = '') {
  const isAirbase = datasetId === 'DS-02'
  const isForces = datasetId === 'DS-03'
  const pool = isAirbase ? AIRBASES : isForces ? FORCES : EQUIPMENT
  const cls = isAirbase ? 'AirBase' : isForces ? 'AirForceUnit' : 'Aircraft'
  const clsLabel = isAirbase ? '飞行基地' : isForces ? '空军单位' : '飞机装备'
  const tab = isAirbase ? 'airbase' : isForces ? 'forces' : 'equipment'
  const entities = pool.slice(0, limit).map((item, idx) => ({
    id: `CD-${datasetId}-${String(idx + 1).padStart(3, '0')}-${taskId.slice(-3)}`,
    datasetId,
    taskId,
    kind: 'entity',
    name: item.name,
    ontologyClass: cls,
    ontologyLabel: clsLabel,
    sourceId: item.id,
    sourceTab: tab,
    confidence: Number((0.8 + ((idx * 7) % 16) / 100).toFixed(2)),
    conflict: idx % 3 === 1 ? '部分属性缺失，建议采纳本地源值补齐' : '无',
    needsAttention: idx % 3 === 1,
    reviewed: false,
    evidence: item.summary ? item.summary.slice(0, 120) : `${item.country || ''} ${item.name} 开源情报结构化档案。`,
    dedupSuggestion: '图谱查重通过，可确认入库。',
    comparisons: [
      { attr: 'name', attrLabel: '名称', localValue: item.name, extractedValue: item.name, status: 'MATCH' },
      { attr: 'country', attrLabel: '所属国家', localValue: item.country || '—', extractedValue: item.country || '—', status: 'MATCH' },
      { attr: 'spec', attrLabel: '关键参数', localValue: item.runway || item.echelon || item.techFamily || '已收录', extractedValue: idx % 3 === 1 ? '' : (item.runway || item.echelon || item.techFamily || '已收录'), status: idx % 3 === 1 ? 'MISSING' : 'MATCH' },
    ],
  }))
  const rels = pool.slice(0, Math.min(3, limit)).map((item, idx) => ({
    id: `CD-${datasetId}-R${idx + 1}-${taskId.slice(-3)}`,
    datasetId,
    taskId,
    kind: 'relation',
    subject: item.name,
    predicate: isAirbase ? '位于' : isForces ? '隶属于' : '服役于',
    object: isForces ? (item.parent || item.country || '空军司令部') : (item.country || '摩洛哥'),
    sourceId: item.id,
    sourceTab: tab,
    confidence: 0.91,
    needsAttention: false,
    reviewed: false,
    evidence: `由源档案 ${item.id} 归属关系自动抽取生成。`,
  }))
  return [...entities, ...rels]
}

// ---------- 数据交换任务（对齐参考系统：9 列 + 实时进度 4 阶段子面板 + 单文档异常重试） ----------
export const OSINT_TASKS = [
  {
    id: 'EX-20261112-002',
    type: '抽取',
    datasetId: 'DS-02',
    dataset: '空军基地',
    trigger: '手动',
    status: '进行中',
    progress: 70,
    stage: '待确认',
    size: `${AIRBASES.length} 篇`,
    time: '2026-11-12 01:45',
    liveDetail: {
      extractPct: 100,
      overallPct: 70,
      entities: 17 + 4,
      relations: 19 + 3,
      runningDocs: 0,
      errorDocs: 1,
      stages: [
        { key: 'sync', index: '①', title: '文档同步与解析', status: 'done', desc: `${AIRBASES.length}/${AIRBASES.length} 篇解析完成` },
        { key: 'llm', index: '②', title: '切片与大模型抽取', status: 'done', desc: '抽取阶段 100% 完成' },
        { key: 'review', index: '③', title: '候选质量复核', status: 'active', desc: '7 项待人工确认' },
        { key: 'commit', index: '④', title: '图谱与向量入库', status: 'pending', desc: '等待复核触发入库' },
      ],
      docs: [
        { key: baseSample(0).id, title: baseSample(0).name, status: '已完成', chunks: '4 / 4', entities: 3, relations: 3, note: '抽取正常，已生成待复核候选' },
        { key: baseSample(1).id, title: baseSample(1).name, status: '已完成', chunks: '3 / 3', entities: 2, relations: 2, note: '抽取正常' },
        { key: baseSample(2).id, title: baseSample(2).name, status: '已完成', chunks: '3 / 3', entities: 2, relations: 1, note: '抽取正常' },
        { key: baseSample(3).id, title: baseSample(3).name, status: '异常', chunks: '1 / 3', entities: 0, relations: 0, note: '远端模型响应超时（504），支持单篇或批量重试' },
      ],
    },
  },
  {
    id: 'EX-20261111-001',
    type: '抽取',
    datasetId: 'DS-01',
    dataset: '装备图鉴',
    trigger: '手动',
    status: '进行中',
    progress: 70,
    stage: '待确认',
    size: `${EQUIPMENT.length} 篇`,
    time: '2026-11-11 18:04',
    liveDetail: {
      extractPct: 100,
      overallPct: 70,
      entities: 77 + 8,
      relations: 36 + 4,
      runningDocs: 0,
      errorDocs: 2,
      stages: [
        { key: 'sync', index: '①', title: '文档同步与解析', status: 'done', desc: `${EQUIPMENT.length}/${EQUIPMENT.length} 篇解析完成` },
        { key: 'llm', index: '②', title: '切片与大模型抽取', status: 'done', desc: '抽取阶段 100% 完成' },
        { key: 'review', index: '③', title: '候选质量复核', status: 'active', desc: '12 项待人工确认' },
        { key: 'commit', index: '④', title: '图谱与向量入库', status: 'pending', desc: '等待复核触发入库' },
      ],
      docs: [
        { key: eqSample(0).id, title: eqSample(0).name, status: '已完成', chunks: '6 / 6', entities: 4, relations: 3, note: '命中直映字段 7 项' },
        { key: eqSample(1).id, title: eqSample(1).name, status: '已完成', chunks: '5 / 5', entities: 3, relations: 2, note: '发现同名相似节点，已标记需关注' },
        { key: eqSample(4).id, title: eqSample(4).name, status: '异常', chunks: '2 / 4', entities: 1, relations: 0, note: 'JSON 结构化属性格式解析失败，建议重试' },
        { key: eqSample(7).id, title: eqSample(7).name, status: '异常', chunks: '0 / 3', entities: 0, relations: 0, note: '附件文本切片超出上下文窗口，建议降块重试' },
      ],
    },
  },
]

// 最近导入与目录热加载流水（供「新建导入」抽屉展示）
export const OSINT_IMPORT_HISTORY = [
  { id: 'IMP-20261201-05', watermark: '#5', mode: '目录热加载', file: 'osint-bundle-full-20261201.zip', tables: '18 张表', rows: '582 条', status: '已完成', time: '2026-12-01 05:40' },
  { id: 'IMP-20261112-04', watermark: '#4', mode: '手动上传', file: 'osint-airbase-inc-20261112.zip', tables: '3 张表', rows: '42 条', status: '已完成', time: '2026-11-12 01:12' },
  { id: 'IMP-20261106-03', watermark: '#3', mode: '目录热加载', file: 'osint-baseline-20261106.zip', tables: '18 张表', rows: '540 条', status: '已完成', time: '2026-11-06 12:51' },
]

// ---------- 情报总览 ----------
export const OSINT_OVERVIEW = {
  hero: {
    title: '开源情报数据成果',
    subtitle: '汇聚装备平台、基地设施、部队编制与载荷系统四类结构化成果，支撑目标识别、体系解构与能力评估',
    tags: ['区域覆盖', '装备体系', '基地设施', '部队编制'],
    updated: '2026-12-01',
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
      desc: '导入与导出任务流水，记录执行进度、目标格式与最终状态。',
    },
  ],
}
