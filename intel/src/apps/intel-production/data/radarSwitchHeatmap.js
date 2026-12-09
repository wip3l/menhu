// 监测区域页面 · 雷达辐射源开关机轨迹提取、空间关系筛选与双通道热力数据引擎
// 业务规则：
//   1. 同一辐射源短时遮挡断续（<= mergeGapSec）自动拼接为同一次连续辐射段，过滤单点毛刺
//   2. 连续辐射段按时间升序取首点作为「雷达开机点(on)」、末点作为「雷达关机点(off)」
//   3. 时间窗口严格按完整辐射段的 onTime / offTime 判定，避免时间切口误判为虚假开关机
//   4. 区域空间筛选基于点在多边形内（Point-in-Polygon），支持区内开机/区内关机/区内完整/跨区开关机
import {
  AREAS,
  COUNTRIES,
  MODELS,
  mulberry32,
  RADAR_EMITTERS,
  RADAR_MODES,
  RADAR_TYPES,
  TARGET_TYPES,
} from './world.js'
import { compileKeywordMatcher, compileRuleMatcher } from '../utils/conditionQuery.js'

export const RADAR_BANDS = ['X 波段', 'S 波段', 'C 波段', 'Ku 波段']

export const RADAR_SPATIAL_MODES = [
  { value: 'any_in', label: '开机或关机落入', desc: '开机点或关机点任一落入所选监测区域' },
  { value: 'on_in', label: '区域内开机', desc: '雷达首点（开机点）落入所选监测区域' },
  { value: 'off_in', label: '区域内关机', desc: '雷达末点（关机点）落入所选监测区域' },
  { value: 'both_in', label: '区内完整开关机', desc: '开机点与关机点均落入所选监测区域' },
  { value: 'cross', label: '跨区开关机（进/出区）', desc: '仅开机或仅关机落入所选区域，体现跨边界开关机' },
]

const ALL_MODELS = [...new Set(TARGET_TYPES.flatMap((tp) => MODELS[tp] || []))]

// 通用搜索组件在「雷达开关机」模式下的字段 Schema
export const RADAR_SWITCH_FIELDS = [
  { key: 'emitterId', label: '辐射源编号', type: 'text', placeholder: '如 RE-261021' },
  { key: 'radarType', label: '雷达类型', type: 'enum', options: RADAR_TYPES },
  { key: 'band', label: '工作频段', type: 'enum', options: RADAR_BANDS },
  { key: 'mode', label: '雷达工作模式', type: 'enum', options: RADAR_MODES },
  { key: 'targetType', label: '载机类型', type: 'enum', options: TARGET_TYPES },
  { key: 'model', label: '载机型号', type: 'enum', options: ALL_MODELS },
  { key: 'targetId', label: '载机编号', type: 'text', placeholder: '如 FT-260801' },
  { key: 'country', label: '国家/地区', type: 'enum', options: COUNTRIES },
  { key: 'durationSec', label: '持续开机时长', type: 'number', unit: 's', placeholder: '如 300' },
  { key: 'rfGhz', label: '载频中心', type: 'number', unit: 'GHz', placeholder: '如 9.5' },
  { key: 'onArea', label: '开机所在区域', type: 'text', placeholder: '如 任务区域A1 / 未纳管空域' },
  { key: 'offArea', label: '关机所在区域', type: 'text', placeholder: '如 任务区域B1 / 未纳管空域' },
  { key: 'corridor', label: '活动走廊', type: 'text', placeholder: '如 乌季达 / 直布罗陀' },
]

// 常用复合条件预设（通用条件筛选弹窗内一键载入）
export const RADAR_SWITCH_PRESETS = [
  {
    label: '火控雷达长时间开机',
    rules: {
      id: 'rp-fc-long',
      logic: 'and',
      children: [
        { id: 'rp-fc-1', field: 'radarType', operator: 'eq', value: RADAR_TYPES[0] },
        { id: 'rp-fc-2', field: 'durationSec', operator: 'gte', value: 360 },
      ],
    },
  },
  {
    label: '未纳管空域开机热点',
    rules: {
      id: 'rp-unmanaged-on',
      logic: 'and',
      children: [
        { id: 'rp-um-1', field: 'onArea', operator: 'eq', value: '未纳管空域' },
      ],
    },
  },
  {
    label: 'S波段预警或跟踪照射',
    rules: {
      id: 'rp-s-track',
      logic: 'or',
      children: [
        { id: 'rp-st-1', field: 'band', operator: 'eq', value: 'S 波段' },
        { id: 'rp-st-2', field: 'mode', operator: 'eq', value: '跟踪' },
      ],
    },
  },
  {
    label: '边境/海峡高频辐射源',
    rules: {
      id: 'rp-border-strait',
      logic: 'or',
      children: [
        { id: 'rp-bs-1', field: 'corridor', operator: 'contains', value: '乌季达' },
        { id: 'rp-bs-2', field: 'corridor', operator: 'contains', value: '直布罗陀' },
      ],
    },
  },
]

// ================= 空间几何：点在多边形内（射线法，支持任意手绘凹凸多边形） =================
export function pointInPolygon(point, coords) {
  if (!point || !Array.isArray(coords) || coords.length < 3) return false
  const [x, y] = point
  let inside = false
  for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
    const [xi, yi] = coords[i]
    const [xj, yj] = coords[j]
    const intersects = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-12) + xi
    if (intersects) inside = !inside
  }
  return inside
}

function pointInAnyArea(point, areaList) {
  for (let i = 0; i < areaList.length; i++) {
    if (pointInPolygon(point, areaList[i].coords)) return areaList[i]
  }
  return null
}

function approxDistKm(p1, p2) {
  const avgLatRad = (((p1[1] + p2[1]) / 2) * Math.PI) / 180
  const dx = (p2[0] - p1[0]) * 111.32 * Math.cos(avgLatRad)
  const dy = (p2[1] - p1[1]) * 110.57
  return +Math.hypot(dx, dy).toFixed(1)
}

// ================= 典型雷达辐射源活动走廊定义（兼顾已有任务区与未纳管前沿高密开机/关机带） =================
const EMITTER_CORRIDORS = [
  {
    name: '任务区域A1 巡逻照射带',
    onCenter: [-10.05, 27.45],
    offCenter: [-11.08, 26.82],
    rx: 0.42,
    ry: 0.34,
    count: 64,
    inAreaRatio: 0.45, // 部分完整在A1内，部分跨A1边界开关机
    peakMonth: [4, 9],
    targetType: '战斗机',
    radarType: RADAR_TYPES[0],
    band: 'X 波段',
    rfRange: [8.8, 10.4],
    modes: ['搜索', '跟踪', '边扫描边跟踪'],
    durRange: [220, 780],
    countries: ['摩洛哥'],
    weight: 0.96,
  },
  {
    name: '任务区域A2 抵近电侦带',
    onCenter: [-8.62, 26.48],
    offCenter: [-8.38, 25.65],
    rx: 0.36,
    ry: 0.3,
    count: 46,
    inAreaRatio: 0.5,
    peakMonth: [4, 9],
    targetType: '侦察机',
    radarType: RADAR_TYPES[1],
    band: 'X 波段',
    rfRange: [9.1, 10.6],
    modes: ['地形测绘', '搜索', '边扫描边跟踪'],
    durRange: [300, 960],
    countries: ['摩洛哥'],
    weight: 0.9,
  },
  {
    name: '任务区域B1 监视跟踪走廊',
    onCenter: [-7.62, 31.12],
    offCenter: [-8.55, 30.35],
    rx: 0.44,
    ry: 0.36,
    count: 68,
    inAreaRatio: 0.42,
    peakMonth: [5, 9],
    targetType: '战斗机',
    radarType: RADAR_TYPES[0],
    band: 'X 波段',
    rfRange: [8.6, 10.2],
    modes: ['边扫描边跟踪', '跟踪', '搜索'],
    durRange: [180, 660],
    countries: ['摩洛哥'],
    weight: 1.0,
  },
  {
    name: '任务区域B2 无人机测绘区',
    onCenter: [-5.58, 29.72],
    offCenter: [-5.18, 29.32],
    rx: 0.36,
    ry: 0.32,
    count: 54,
    inAreaRatio: 0.68,
    peakMonth: [4, 9],
    targetType: '无人机',
    radarType: RADAR_TYPES[1],
    band: 'Ku 波段',
    rfRange: [13.2, 16.4],
    modes: ['地形测绘', '搜索'],
    durRange: [420, 1280],
    countries: ['摩洛哥'],
    weight: 0.94,
  },
  {
    name: '乌季达东向边境前沿演训带',
    onCenter: [-2.72, 34.18],
    offCenter: [-1.88, 33.68],
    rx: 0.42,
    ry: 0.34,
    count: 72,
    inAreaRatio: 0.35,
    peakMonth: [7, 9],
    targetType: '战斗机',
    radarType: RADAR_TYPES[0],
    band: 'X 波段',
    rfRange: [9.0, 10.8],
    modes: ['跟踪', '边扫描边跟踪', '搜索'],
    durRange: [240, 820],
    countries: ['摩洛哥', '突尼斯'],
    weight: 1.0,
  },
  {
    name: '梅克内斯以东预警压制空域',
    onCenter: [-4.22, 33.86],
    offCenter: [-3.28, 33.24],
    rx: 0.46,
    ry: 0.34,
    count: 56,
    inAreaRatio: 0.38,
    peakMonth: [6, 9],
    targetType: '预警机',
    radarType: RADAR_TYPES[1],
    band: 'S 波段',
    rfRange: [2.8, 3.6],
    modes: ['搜索', '边扫描边跟踪'],
    durRange: [540, 1620],
    countries: ['摩洛哥', '突尼斯'],
    weight: 0.95,
  },
  {
    name: '反潜任务区域C1 海面搜潜区',
    onCenter: [-9.92, 32.22],
    offCenter: [-9.08, 31.68],
    rx: 0.42,
    ry: 0.34,
    count: 58,
    inAreaRatio: 0.56,
    peakMonth: [4, 9],
    targetType: '反潜机',
    radarType: RADAR_TYPES[2],
    band: 'X 波段',
    rfRange: [9.2, 9.8],
    modes: ['搜索', '地形测绘'],
    durRange: [380, 1140],
    countries: ['摩洛哥'],
    weight: 0.94,
  },
  {
    name: '直布罗陀海峡监控走廊',
    onCenter: [-6.32, 35.72],
    offCenter: [-4.95, 35.92],
    rx: 0.44,
    ry: 0.24,
    count: 52,
    inAreaRatio: 0.28,
    peakMonth: [5, 9],
    targetType: '电子战飞机',
    radarType: RADAR_TYPES[1],
    band: 'C 波段',
    rfRange: [5.2, 6.4],
    modes: ['边扫描边跟踪', '跟踪'],
    durRange: [260, 880],
    countries: ['摩洛哥', '突尼斯'],
    weight: 0.92,
  },
  {
    name: '地中海西部D1 边界巡航带',
    onCenter: [-1.58, 36.82],
    offCenter: [-0.68, 37.14],
    rx: 0.44,
    ry: 0.26,
    count: 42,
    inAreaRatio: 0.55,
    peakMonth: [7, 9],
    targetType: '侦察机',
    radarType: RADAR_TYPES[1],
    band: 'S 波段',
    rfRange: [2.9, 3.5],
    modes: ['搜索', '地形测绘'],
    durRange: [320, 980],
    countries: ['突尼斯', '摩洛哥'],
    weight: 0.88,
  },
]

// ================= 首尾点提取器（含短时断续拼接与单点毛刺过滤） =================
/**
 * 将原始雷达辐射源轨迹段抽取为开关机事件（首点=开机、末点=关机）
 * @param {Array} rawTracks 原始辐射源轨迹段
 * @param {{ mergeGapSec?: number, minPoints?: number }} options
 */
export function extractRadarSwitchSessions(rawTracks, { mergeGapSec = 30, minPoints = 2 } = {}) {
  if (!Array.isArray(rawTracks) || !rawTracks.length) return []

  // 按辐射源分组并按首点时间排序，拼接因短时遮挡断裂的连续辐射段
  const byEmitter = new Map()
  for (const tr of rawTracks) {
    if (!tr || !Array.isArray(tr.points) || !tr.points.length) continue
    const sortedPts = [...tr.points].sort((a, b) => a.ts - b.ts)
    const key = tr.emitterId || tr.trackId
    if (!byEmitter.has(key)) byEmitter.set(key, [])
    byEmitter.get(key).push({ ...tr, points: sortedPts })
  }

  const sessions = []
  for (const list of byEmitter.values()) {
    list.sort((a, b) => a.points[0].ts - b.points[0].ts)
    const merged = []
    for (const seg of list) {
      const prev = merged[merged.length - 1]
      const prevLast = prev ? prev.points[prev.points.length - 1] : null
      const gapSec = prevLast ? (seg.points[0].ts - prevLast.ts) / 1000 : Infinity
      if (prev && gapSec >= 0 && gapSec <= mergeGapSec && prev.corridor === seg.corridor) {
        prev.points = prev.points.concat(seg.points)
      } else {
        merged.push({ ...seg, points: [...seg.points] })
      }
    }

    for (const m of merged) {
      if (m.points.length < minPoints) continue
      const first = m.points[0]
      const last = m.points[m.points.length - 1]
      const durationSec = Math.max(10, Math.round((last.ts - first.ts) / 1000))
      const onPoint = [first.lon, first.lat]
      const offPoint = [last.lon, last.lat]

      sessions.push({
        sessionId: m.trackId,
        emitterId: m.emitterId,
        emitterName: m.emitterName,
        radarType: m.radarType,
        band: m.band,
        rfGhz: m.rfGhz,
        mode: m.mode,
        targetId: m.targetId,
        targetType: m.targetType,
        model: m.model,
        country: m.country,
        corridor: m.corridor,
        weight: m.weight,
        pointCount: m.points.length,
        durationSec,
        moveDistKm: approxDistKm(onPoint, offPoint),
        onPoint,
        offPoint,
        onDate: first.date,
        offDate: last.date,
        onTime: first.timeStr,
        offTime: last.timeStr,
      })
    }
  }
  return sessions
}

// 确定性生成原始辐射源轨迹并抽取为开关机事件池
function buildRadarSwitchPool() {
  const rand = mulberry32(20261209)
  const pad = (n, len = 2) => String(n).padStart(len, '0')
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const gauss = () => {
    const u = Math.max(1e-6, rand())
    const v = rand()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }

  const rawTracks = []
  let seq = 1

  EMITTER_CORRIDORS.forEach((cor, ci) => {
    const models = MODELS[cor.targetType] || ['未知型号']
    const [mStart, mEnd] = cor.peakMonth

    for (let i = 0; i < cor.count; i++) {
      const emBase = RADAR_EMITTERS[(ci * 2 + i) % RADAR_EMITTERS.length]
      const emitterId = emBase?.id || `RE-2610${pad(21 + (ci % 14))}`
      const emitterName = emBase?.name || `雷达辐射源 ${pad(21 + (ci % 14))}`
      const targetId = `FT-2608${pad(((ci * 5 + (i % 5)) % 68) + 1)}`
      const model = models[i % models.length]
      const country = cor.countries[i % cor.countries.length]
      const mode = pick(cor.modes)
      const rfGhz = +(cor.rfRange[0] + rand() * (cor.rfRange[1] - cor.rfRange[0])).toFixed(2)

      // 若落在“区内完整开关机”分支，将起止点适度向走廊中段收拢；否则分离至开机带与关机带
      const compact = rand() < cor.inAreaRatio
      const spread = 0.48
      const ox = gauss() * cor.rx * spread
      const oy = gauss() * cor.ry * spread
      const fx = gauss() * cor.rx * spread
      const fy = gauss() * cor.ry * spread

      let onLon = cor.onCenter[0] + Math.max(-cor.rx * 1.4, Math.min(cor.rx * 1.4, ox))
      let onLat = cor.onCenter[1] + Math.max(-cor.ry * 1.4, Math.min(cor.ry * 1.4, oy))
      let offLon = cor.offCenter[0] + Math.max(-cor.rx * 1.4, Math.min(cor.rx * 1.4, fx))
      let offLat = cor.offCenter[1] + Math.max(-cor.ry * 1.4, Math.min(cor.ry * 1.4, fy))

      if (compact) {
        const midLon = (cor.onCenter[0] + cor.offCenter[0]) * 0.5
        const midLat = (cor.onCenter[1] + cor.offCenter[1]) * 0.5
        onLon = midLon + ox * 0.55 + (cor.onCenter[0] - midLon) * 0.35
        onLat = midLat + oy * 0.55 + (cor.onCenter[1] - midLat) * 0.35
        offLon = midLon + fx * 0.55 + (cor.offCenter[0] - midLon) * 0.35
        offLat = midLat + fy * 0.55 + (cor.offCenter[1] - midLat) * 0.35
      }

      const inPeak = rand() < 0.82
      const month = inPeak ? mStart + Math.floor(rand() * (mEnd - mStart + 1)) : 4 + Math.floor(rand() * 6)
      const day = 1 + Math.floor(rand() * 28)
      const hour = Math.floor(rand() * 22)
      const minute = Math.floor(rand() * 50)
      const durSec = Math.round(cor.durRange[0] + rand() * (cor.durRange[1] - cor.durRange[0]))

      const startMs = Date.UTC(2026, month - 1, day, hour, minute, 0)
      const nPts = 6 + Math.floor(rand() * 5)
      const pts = []
      for (let k = 0; k < nPts; k++) {
        const ratio = k / (nPts - 1)
        const tsMs = startMs + Math.round(durSec * 1000 * ratio)
        const d = new Date(tsMs)
        const dateStr = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
        const timeStr = `${dateStr} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
        const jitterLon = k === 0 || k === nPts - 1 ? 0 : (rand() - 0.5) * 0.08
        const jitterLat = k === 0 || k === nPts - 1 ? 0 : (rand() - 0.5) * 0.08
        pts.push({
          lon: +(onLon + (offLon - onLon) * ratio + jitterLon).toFixed(4),
          lat: +(onLat + (offLat - onLat) * ratio + jitterLat).toFixed(4),
          ts: tsMs,
          date: dateStr,
          timeStr,
        })
      }

      const weight = +Math.max(0.45, Math.min(1, cor.weight * (0.82 + rand() * 0.25))).toFixed(3)
      const trackMeta = {
        trackId: `RS-26${pad(seq++, 4)}`,
        emitterId,
        emitterName,
        radarType: cor.radarType,
        band: cor.band,
        rfGhz,
        mode,
        targetId,
        targetType: cor.targetType,
        model,
        country,
        corridor: cor.name,
        weight,
      }

      // 模拟少量短时遮挡断续航迹（间隔 15s），由 extractRadarSwitchSessions 自动合并回完整段
      if (i % 17 === 0 && pts.length >= 6) {
        const cut = Math.floor(pts.length / 2)
        rawTracks.push({ ...trackMeta, points: pts.slice(0, cut) })
        const tailPts = pts.slice(cut).map((p, idx) =>
          idx === 0 ? { ...p, ts: pts[cut - 1].ts + 15000 } : p
        )
        rawTracks.push({ ...trackMeta, trackId: `${trackMeta.trackId}-B`, points: tailPts })
      } else {
        rawTracks.push({ ...trackMeta, points: pts })
      }
    }
  })

  // 注入少量单点毛刺，验证 minPoints >= 2 过滤机制
  rawTracks.push({
    trackId: 'RS-GLITCH-1',
    emitterId: 'RE-261021',
    emitterName: '雷达辐射源 21',
    radarType: RADAR_TYPES[0],
    band: 'X 波段',
    rfGhz: 9.4,
    mode: '搜索',
    targetId: 'FT-260801',
    targetType: '战斗机',
    model: MODELS.战斗机[0],
    country: '摩洛哥',
    corridor: '干扰毛刺',
    weight: 0.3,
    points: [{ lon: -6.0, lat: 31.0, ts: Date.UTC(2026, 6, 10, 8, 0, 0), date: '2026-07-10', timeStr: '2026-07-10 08:00:00' }],
  })

  return extractRadarSwitchSessions(rawTracks, { mergeGapSec: 30, minPoints: 2 })
}

const ALL_RADAR_SESSIONS = buildRadarSwitchPool()

/**
 * 判断单条雷达辐射段相对于目标区域集合的空间关系
 */
export function evaluateSessionSpatial(session, scopeAreas) {
  const onHit = pointInAnyArea(session.onPoint, scopeAreas)
  const offHit = pointInAnyArea(session.offPoint, scopeAreas)
  const onIn = Boolean(onHit)
  const offIn = Boolean(offHit)
  let relation = '区外活动'
  if (onIn && offIn) relation = '区内完整开关机'
  else if (onIn && !offIn) relation = '区内开机·区外关机'
  else if (!onIn && offIn) relation = '区外开机·区内关机'
  return { onIn, offIn, onHit, offHit, relation }
}

const RADAR_RULE_FIELDS = [
  ...RADAR_SWITCH_FIELDS,
  { key: 'type', label: '载机类型', type: 'enum', read: (r) => r.targetType },
  { key: 'radarMode', label: '雷达工作模式', type: 'enum', read: (r) => r.mode },
  { key: 'cluster', label: '活动走廊', type: 'text', read: (r) => r.corridor },
]

/**
 * 综合查询雷达开关机热力（支持：事件模式 + 区域空间关系 + 通用搜索关键词/嵌套条件树 + 时间范围）
 */
export function queryRadarSwitchHeatmap({
  keyword = '',
  rules = null,
  timeRange = null,
  eventMode = 'both', // 'both' | 'on' | 'off'
  areas = AREAS,
  scopeAreaIds = [],
  spatialMode = 'any_in', // 'any_in' | 'on_in' | 'off_in' | 'both_in' | 'cross'
} = {}) {
  const start = Array.isArray(timeRange) && timeRange[0] ? timeRange[0] : ''
  const end = Array.isArray(timeRange) && timeRange[1] ? timeRange[1] : ''
  const matchKeyword = compileKeywordMatcher(keyword, RADAR_SWITCH_FIELDS)
  const matchRules = compileRuleMatcher(rules, RADAR_RULE_FIELDS)

  const validAreas = Array.isArray(areas) ? areas.filter((a) => a?.coords?.length >= 3) : []
  const scopeSet = Array.isArray(scopeAreaIds) && scopeAreaIds.length ? new Set(scopeAreaIds) : null
  const scopeAreas = scopeSet ? validAreas.filter((a) => scopeSet.has(a.id)) : []

  const inTime = (d) => (!start || d >= start) && (!end || d <= end)

  const onPoints = []
  const offPoints = []
  const matchedSessions = []
  const onHotspotCount = new Map()
  const offHotspotCount = new Map()
  const typeCount = new Map()

  for (const s of ALL_RADAR_SESSIONS) {
    // 1. 先基于完整辐射段的真实 onDate / offDate 做时间窗口判定
    const onTimeOk = inTime(s.onDate)
    const offTimeOk = inTime(s.offDate)
    if (eventMode === 'on' && !onTimeOk) continue
    if (eventMode === 'off' && !offTimeOk) continue
    if (eventMode === 'both' && !onTimeOk && !offTimeOk) continue

    // 2. 标注首尾点所属现存监测区域（支持在通用搜索里检索「未纳管空域」或特定区域名）
    const onAreaObj = pointInAnyArea(s.onPoint, validAreas)
    const offAreaObj = pointInAnyArea(s.offPoint, validAreas)
    const enriched = {
      ...s,
      onArea: onAreaObj ? onAreaObj.name : '未纳管空域',
      offArea: offAreaObj ? offAreaObj.name : '未纳管空域',
    }

    // 3. 若用户限定了监测区域范围，按空间关系谓词过滤
    if (scopeAreas.length) {
      const sp = evaluateSessionSpatial(s, scopeAreas)
      if (spatialMode === 'on_in' && !sp.onIn) continue
      if (spatialMode === 'off_in' && !sp.offIn) continue
      if (spatialMode === 'both_in' && !(sp.onIn && sp.offIn)) continue
      if (spatialMode === 'cross' && sp.onIn === sp.offIn) continue
      if (spatialMode === 'any_in' && !(sp.onIn || sp.offIn)) continue
      enriched.spatialRelation = sp.relation
    }

    // 4. 通用关键词 + 嵌套「且 / 或」条件树过滤
    if (!matchKeyword(enriched)) continue
    if (!matchRules(enriched)) continue

    matchedSessions.push(enriched)
    typeCount.set(s.targetType, (typeCount.get(s.targetType) || 0) + 1)

    if ((eventMode === 'both' || eventMode === 'on') && onTimeOk) {
      onPoints.push([s.onPoint[0], s.onPoint[1], s.weight])
      onHotspotCount.set(s.corridor, (onHotspotCount.get(s.corridor) || 0) + 1)
    }
    if ((eventMode === 'both' || eventMode === 'off') && offTimeOk) {
      offPoints.push([s.offPoint[0], s.offPoint[1], s.weight])
      offHotspotCount.set(s.corridor, (offHotspotCount.get(s.corridor) || 0) + 1)
    }
  }

  const topOn = [...onHotspotCount.entries()].sort((a, b) => b[1] - a[1])[0]
  const topOff = [...offHotspotCount.entries()].sort((a, b) => b[1] - a[1])[0]
  const matchedTypes = [...typeCount.entries()].sort((a, b) => b[1] - a[1]).map(([tp]) => tp)

  // 生成代表性开机 -> 关机流向连线（最多取 45 条，供区域跨区分析或用户开启流向预览时叠加）
  const flowLinks = matchedSessions.slice(0, 45).map((s) => ({
    coords: [s.onPoint, s.offPoint],
    color: s.spatialRelation === '区内开机·区外关机'
      ? '#ff8744'
      : s.spatialRelation === '区外开机·区内关机'
        ? '#39d7ea'
        : '#8ab8f5',
    dashed: true,
  }))

  return {
    onPoints,
    offPoints,
    flowLinks,
    matchedSessions,
    sessionCount: matchedSessions.length,
    onCount: onPoints.length,
    offCount: offPoints.length,
    totalPoints: onPoints.length + offPoints.length,
    topOnHotspot: topOn ? { name: topOn[0], count: topOn[1] } : null,
    topOffHotspot: topOff ? { name: topOff[0], count: topOff[1] } : null,
    matchedTypes,
  }
}

/**
 * 对任意监测区域或手绘草稿多边形做实时雷达开关机空间落区统计
 */
export function summarizePolygonRadarSwitch(coords, sessions = ALL_RADAR_SESSIONS) {
  if (!Array.isArray(coords) || coords.length < 3 || !Array.isArray(sessions)) {
    return {
      onInCount: 0,
      offInCount: 0,
      bothInCount: 0,
      crossCount: 0,
      topEmitter: '—',
      tendency: '待绘制空域',
    }
  }

  let onInCount = 0
  let offInCount = 0
  let bothInCount = 0
  let crossCount = 0
  const emitterCounter = new Map()

  for (const s of sessions) {
    const onIn = pointInPolygon(s.onPoint, coords)
    const offIn = pointInPolygon(s.offPoint, coords)
    if (onIn) onInCount += 1
    if (offIn) offInCount += 1
    if (onIn && offIn) bothInCount += 1
    else if (onIn !== offIn) crossCount += 1
    if (onIn || offIn) {
      emitterCounter.set(s.radarType, (emitterCounter.get(s.radarType) || 0) + 1)
    }
  }

  const topEntry = [...emitterCounter.entries()].sort((a, b) => b[1] - a[1])[0]
  const topEmitter = topEntry ? topEntry[0].split(' ')[0] : '无命中辐射源'

  let tendency = '低密电磁空域'
  if (onInCount + offInCount === 0) {
    tendency = '无开关机命中'
  } else if (bothInCount >= Math.max(onInCount, offInCount) * 0.55) {
    tendency = '完整辐射作业区'
  } else if (onInCount > offInCount * 1.25) {
    tendency = '高频开机警戒区'
  } else if (offInCount > onInCount * 1.25) {
    tendency = '关机静默倾向区'
  } else {
    tendency = '双向开关机活跃区'
  }

  return {
    onInCount,
    offInCount,
    bothInCount,
    crossCount,
    topEmitter,
    tendency,
  }
}
