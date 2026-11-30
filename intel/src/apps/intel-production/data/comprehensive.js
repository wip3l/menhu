// ================= 模块7:综合分析 =================
// 定位(与页内说明条一致):综合分析只串联和展示前六项分析已形成的成果,不重新执行专业分析。
//
// 实现约定:本模块的每一个数字都从其它模块的数据函数派生(机场起降、区域活动、航线、
// 电磁、组网),不在这里另写一套硬编码统计 —— 否则同一个事实会在两个页面出现两个数字
// (例如航线使用次数,旧版这里是写死的 96 次,而航线模块实际是 74 次)。
//
// 页面有两条并行的过程:
//   history  一次真实飞行过程(某个融合目标在某个业务日的完整活动链)
//   typical  型号级典型活动链(由该型号多个目标样本统计形成,使用代表性轨迹演示)
// 两者返回同一个数据结构,视图因此不必区分模式。

import {
  airportById, areaById, routeById, targetById, TARGETS, ROUTES,
  RADAR_EMITTERS, COMM_TARGETS, COMM_NETS, curveCoords, orbitCoords,
} from './world'
import { airportOpsData, areaActivityData, routeDetail, routePatternsData } from './analyses'
import { confidenceLevel } from '../utils/confidence.js'

// ---------- 小工具 ----------
const pad2 = (n) => String(n).padStart(2, '0')
const num = (v) => Number(v).toLocaleString('zh-CN')
// 业务时间以架次的起始钟点为第 0 分钟(f1 = 08:12—13:47,与轨迹航线、电磁活动模块一致)
const makeClock = (startClock) => {
  const [h, m] = String(startClock).split(':').map(Number)
  const base = h * 60 + m
  return (min) => {
    const t = base + Math.max(0, Math.round(min))
    return `${pad2(Math.floor(t / 60) % 24)}:${pad2(t % 60)}`
  }
}

// 雷达工作模式的实际演进顺序(与电磁活动模块"搜索 → 边扫描边跟踪 → 跟踪"一致)。
// world.RADAR_MODES 只是字典顺序,直接按它取会让模式倒着演进。
const RADAR_PROGRESSION = ['搜索', '边扫描边跟踪', '跟踪', '地形测绘']
const byProgression = (modes) =>
  [...modes].sort((a, b) => {
    const ia = RADAR_PROGRESSION.indexOf(a.name)
    const ib = RADAR_PROGRESSION.indexOf(b.name)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })

// 模块内的量测口径是"7 800 ~ 9 600 m"这类区间字符串,取出来当数值用
function parseRange(text) {
  const nums = String(text || '').replace(/[\s\u00a0]/g, '').match(/\d+(?:\.\d+)?/g)
  if (!nums || nums.length < 2) return null
  const lo = +nums[0]
  const hi = +nums[1]
  return Number.isFinite(lo) && Number.isFinite(hi) && hi > lo ? [lo, hi] : null
}
const fmtRange = (r, unit, digits = 0) => `${r[0].toFixed(digits)} ~ ${r[1].toFixed(digits)} ${unit}`

// ---------- 阶段骨架(七个阶段,与侧栏六个模块的成果口径对应) ----------
const STAGE_IDS = ['dep', 'route1', 'enter', 'orbit', 'leave', 'route2', 'arr']
const STAGE_LABEL = {
  dep: '起飞与离场',
  route1: '航路飞行',
  enter: '进入区域',
  orbit: '区域内活动',
  leave: '离开区域',
  route2: '返航',
  arr: '进场降落',
}
const STAGE_FULL = { ...STAGE_LABEL, route1: '航路飞行(前往)' }

// ---------- 场景定义 ----------
// 历史过程:只声明"哪个目标、哪个业务日、从哪个机场走哪对航线",其余全部派生。
// 时间窗口取自轨迹航线分析模块的单条轨迹样本(TR-260814-1:08:12—13:47,共 335 分钟),
// 各阶段时长在窗口内按航线距离比例分摊,保证同一架次在本页与其它模块时长相符。
export const HISTORY_FLIGHTS = [
  {
    key: 'f1',
    targetId: 'FT-260814',
    date: '2026-08-12',
    startClock: '08:12',
    depAirportId: 'AP-CMN',
    goRouteId: 'RT-01',
    backRouteId: 'RT-07',
    windowMinutes: 335,
  },
  {
    key: 'f2',
    targetId: 'FT-260812',
    date: '2026-08-27',
    startClock: '08:00',
    depAirportId: 'AP-OUD',
    goRouteId: 'RT-03',
    backRouteId: 'RT-08',
  },
]

const legMinutes = (route) => {
  const avg = (route.spdTypical[0] + route.spdTypical[1]) / 2
  return Math.max(20, Math.round((route.distance / avg) * 60))
}

// 目标 → 关联的辐射源 / 通信目标 / 通信网。
// 优先取"归属该目标"的对象;该目标没有归属对象时退回模块的参考对象,
// 并把关系标为"时段关联",页面据此说明这是关联展示而不是归属关系。
function resolveEm(targetId) {
  const emitter = RADAR_EMITTERS.find((e) => e.owner === targetId) || RADAR_EMITTERS[0]
  const comm = COMM_TARGETS.find((c) => c.owner === targetId) || COMM_TARGETS[0]
  const nets = COMM_NETS.filter((n) => n.allMembers.includes(comm.id)).map((n) => {
    // 出现频次:该成员在多少条观测记录里出现过,按频次排出"高频同网成员"
    const freq = {}
    n.records.forEach((rec) => rec.members.forEach((mm) => (freq[mm] = (freq[mm] || 0) + 1)))
    return {
      ...n,
      membersByFrequency: Object.entries(freq)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([id]) => id),
    }
  })
  return {
    emitter,
    comm,
    emitterOwned: emitter.owner === targetId,
    commOwned: comm.owner === targetId,
    // 通信网成员关系取自该通信目标自身的数据,与它属于谁无关
    nets,
  }
}

// 阶段时长:按航线距离算原始值,再缩放到该架次的业务窗口
function stageMinutes(goRoute, backRoute, windowMinutes) {
  const raw = {
    dep: 14,
    route1: legMinutes(goRoute),
    enter: 8,
    orbit: 110,
    leave: 8,
    route2: legMinutes(backRoute),
    arr: 45,
  }
  if (!windowMinutes) return raw
  const sum = STAGE_IDS.reduce((s, id) => s + raw[id], 0)
  const k = windowMinutes / sum
  const scaled = {}
  STAGE_IDS.forEach((id) => (scaled[id] = Math.max(4, Math.round(raw[id] * k))))
  // 四舍五入的余额补进最长的一段,保证总和精确等于业务窗口
  const biggest = STAGE_IDS.reduce((a, b) => (scaled[a] >= scaled[b] ? a : b))
  scaled[biggest] += windowMinutes - STAGE_IDS.reduce((s, id) => s + scaled[id], 0)
  return scaled
}

// 阶段区间(start 为含,含累计分钟;总时长 = 最后一段的 end)
function stageWindows(dur) {
  const win = {}
  let acc = 0
  STAGE_IDS.forEach((id) => {
    win[id] = { start: acc, end: acc + dur[id], dur: dur[id] }
    acc += dur[id]
  })
  return win
}
const at = (w, frac) => w.start + Math.max(0, Math.min(1, frac)) * w.dur

// ---------- 轨迹几何 ----------
// 相邻阶段的轨迹必须首尾相接:离场段终点 = 航路段起点,离开段终点 = 返航段起点。
// 旧版离场段终点是手写坐标、航路段却从机场重新出发,导致目标在阶段切换时跳回
// 起点,地图上叠出一束平行线。
function buildTrack(dep, area, goRoute, backRoute, win) {
  const g = goRoute.coords
  const b = backRoute.coords
  // 区域内盘旋形态按区域实际尺度推导(区域外包矩形的 1/4 与 1/5)
  const xs = area.coords.map((c) => c[0])
  const ys = area.coords.map((c) => c[1])
  const spanX = Math.max(...xs) - Math.min(...xs)
  const spanY = Math.max(...ys) - Math.min(...ys)
  // 离场到航线 15% 处交接;返航最后 12% 作为进近下降段
  const handoverIdx = Math.max(1, Math.round((g.length - 1) * 0.15))
  const approachIdx = Math.max(1, Math.round((b.length - 1) * 0.88))
  // 离开区域后先沿返航航线走一小段(返航航线起点就是区域中心,不能再用它当终点)
  const exitIdx = Math.max(1, Math.round((b.length - 1) * 0.1))
  return {
    dep: curveCoords([dep.lon, dep.lat], g[handoverIdx], { bend: 0.3, steps: 14 }),
    route1: g.slice(handoverIdx),
    enter: curveCoords(g[g.length - 1], area.center, { bend: 0.2, steps: 8 }),
    orbit: orbitCoords(area.center, {
      kind: 'eight',
      rx: +(spanX / 4).toFixed(3),
      ry: +(spanY / 5).toFixed(3),
      turns: 5,
      rot: -0.3,
      steps: 22,
    }),
    leave: curveCoords(area.center, b[exitIdx], { bend: 0.2, steps: 8 }),
    route2: b.slice(exitIdx, approachIdx + 1),
    arr: curveCoords(b[approachIdx], [dep.lon, dep.lat], { bend: -0.22, steps: 20 }),
  }
}

// 逐分钟点位:阶段时长 × 该阶段的高度/速度区间线性插值
function buildPoints(track, win, band, dur) {
  const points = []
  STAGE_IDS.forEach((id) => {
    const w = win[id]
    const coords = track[id]
    const alt = band[id].alt
    const spd = band[id].spd
    for (let i = 0; i < dur[id]; i++) {
      const p = dur[id] ? i / dur[id] : 0
      const idx = Math.min(coords.length - 1, Math.round(p * (coords.length - 1)))
      points.push({
        min: w.start + i,
        lon: coords[idx][0],
        lat: coords[idx][1],
        alt: Math.round(alt[0] + (alt[1] - alt[0]) * p),
        spd: Math.round(spd[0] + (spd[1] - spd[0]) * p),
        hdg: Math.round((p * 1440 + w.start * 12) % 360),
        stage: id,
      })
    }
  })
  return points
}

// 每个阶段的高度/速度取值:航路段用航线自身的典型值,区域段用区域活动的量测值
function buildBands(goRoute, backRoute, ar) {
  const maneuver = (item) => parseRange(ar.maneuvers.find((m) => m.item.includes(item))?.value)
  const inAlt = maneuver('区域内典型高度') || maneuver('进入高度') || [7800, 9000]
  const inSpd = maneuver('区域内典型速度') || [480, 620]
  const cruiseAlt = [goRoute.altTypical[0] * 1000, goRoute.altTypical[1] * 1000]
  const cruiseSpd = [goRoute.spdTypical[0], goRoute.spdTypical[1]]
  const backAlt = [backRoute.altTypical[0] * 1000, backRoute.altTypical[1] * 1000]
  const backSpd = [backRoute.spdTypical[0], backRoute.spdTypical[1]]
  return {
    dep: { alt: [0, cruiseAlt[0] + 1200], spd: [Math.round(cruiseSpd[0] * 0.38), cruiseSpd[0]] },
    route1: { alt: cruiseAlt, spd: cruiseSpd },
    enter: { alt: [cruiseAlt[1], inAlt[0]], spd: [Math.round(cruiseSpd[1] * 0.9), inSpd[1]] },
    orbit: { alt: inAlt, spd: inSpd },
    leave: { alt: [inAlt[1], backAlt[1]], spd: [inSpd[1], backSpd[1]] },
    route2: { alt: backAlt, spd: backSpd },
    arr: { alt: [backAlt[0], 0], spd: [backSpd[0], Math.round(backSpd[1] * 0.33)] },
  }
}

// ---------- 电磁 / 组网事件 ----------
// 事件内容全部取自辐射源与通信目标自身的属性(工作模式、RF/PRI/PW、频点集合),
// 时间落在对应的阶段区间内,因此左侧时间线与右侧随动卡片必然一致。
function buildEmEvents(em, win, ar) {
  // 按实际演进顺序排列工作模式:字典序会让"跟踪 → 搜索"这种倒退出现在时间线上
  const modes = byProgression(em.emitter.modes)
  const m = (i) => modes[Math.min(i, modes.length - 1)]
  const sig = em.comm.signals
  const fixed = sig.find((s) => s.mode === '定频') || sig[0]
  const hop = sig.find((s) => s.mode === '跳频')

  const radarEvents = [
    {
      min: Math.round(at(win.route1, 0.2)),
      mode: m(0).name,
      rf: fmtRange(m(0).rf, 'GHz', 2),
      pri: fmtRange(m(0).pri, 'μs'),
      pw: fmtRange(m(0).pw, 'μs', 2),
      dur: `${m(0).avgMin} 分钟(中位)`,
      stage: STAGE_FULL.route1,
    },
  ]
  if (modes.length > 1) {
    radarEvents.push({
      min: Math.round(at(win.enter, 0.4)),
      mode: `${m(0).name} → ${m(1).name}`,
      rf: `${m(1).rf[1].toFixed(2)} GHz`,
      pri: `${m(0).pri[1]}→${m(1).pri[0]} μs`,
      pw: `${m(1).pw[0].toFixed(2)} μs`,
      dur: `${m(1).avgMin} 分钟(中位)`,
      stage: STAGE_FULL.enter,
    })
  }
  if (modes.length > 2) {
    radarEvents.push({
      min: Math.round(at(win.orbit, 0.3)),
      mode: `${m(1).name} → ${m(2).name}`,
      rf: fmtRange(m(2).rf, 'GHz', 2),
      pri: fmtRange(m(2).pri, 'μs'),
      pw: fmtRange(m(2).pw, 'μs', 2),
      dur: `${m(2).avgMin} 分钟(中位)`,
      stage: STAGE_FULL.orbit,
    })
  }
  radarEvents.push({
    min: Math.round(at(win.leave, 0.4)),
    mode: '停止截获',
    rf: '—',
    pri: '—',
    pw: '—',
    dur: '—',
    stage: '离开区域后(未截获不判定为电磁静默)',
  })

  const commEvents = [
    {
      min: Math.round(at(win.dep, 0.35)),
      signal: `${fixed.type} ${fixed.mode} ${fixed.freq}`,
      detail: '离场后出现',
      dur: '至降落',
    },
  ]
  if (hop) {
    commEvents.push({
      min: Math.round(at(win.route1, 0.75)),
      signal: `${hop.type} ${hop.mode}`,
      detail: `${hop.freq}${hop.hopSet ? ` · ${hop.hopSet} 频点` : ''}`,
      dur: `${Math.round(win.orbit.dur * 0.6)} 分钟`,
    })
  }
  const other = sig.find((s) => s.type !== fixed.type && s.type !== hop?.type)
  if (other) {
    commEvents.push({
      min: Math.round(at(win.orbit, 0.55)),
      signal: `${other.type} ${other.mode}`,
      detail: other.freq,
      dur: '—',
    })
  }

  // 组网观测:落在区域活动阶段内,成员数取该网在时段内的观测记录
  const netEvents = em.nets.slice(0, 2).map((n, i) => {
    const rec = n.records[Math.min(n.records.length - 1, i)]
    return {
      min: Math.round(at(win.orbit, 0.2 + i * 0.45)),
      net: n.id,
      members: rec.members.length,
      isMember: true,
      co: rec.members.filter((x) => x !== em.comm.id).join(' / '),
    }
  })

  // 区域内行为:取区域活动模块识别出的典型轨迹形态
  const topPattern = ar.patterns[0]
  const behaviorEvents = topPattern
    ? [{ min: Math.round(at(win.orbit, 0.5)), label: `${topPattern.kind}盘旋(历史 ${topPattern.count} 次)`, kind: 'behavior' }]
    : []

  return { radarEvents, commEvents, netEvents, behaviorEvents }
}

// ---------- 时间线(阶段边界 + 电磁 / 组网 / 行为事件) ----------
function buildTimeline(dep, area, goRoute, backRoute, win, total, ev, clockAt) {
  const items = [
    { min: win.dep.start, label: `起飞 · ${dep.name}`, kind: 'stage' },
    { min: win.route1.start, label: `进入 ${goRoute.kind}航线 ${goRoute.id}`, kind: 'stage' },
    { min: Math.round(at(win.route1, 0.25)), label: '通过关键点 KP1', kind: 'stage' },
    { min: win.enter.start, label: `进入 ${area.name}`, kind: 'stage' },
    { min: win.orbit.start, label: '开始区域内活动', kind: 'stage' },
    { min: win.leave.start, label: `离开 ${area.name}`, kind: 'stage' },
    { min: win.route2.start, label: `进入返航航线 ${backRoute.id}`, kind: 'stage' },
    { min: win.arr.start, label: '开始进场', kind: 'stage' },
    { min: total, label: `降落 · ${dep.name}`, kind: 'stage' },
  ]
  ev.radarEvents
    .filter((e) => e.mode !== '停止截获')
    .forEach((e) => items.push({ min: e.min, label: `雷达模式:${e.mode}`, kind: 'em' }))
  items.push({ min: ev.radarEvents[ev.radarEvents.length - 1].min, label: '雷达停止截获', kind: 'em' })
  ev.commEvents.forEach((e) => items.push({ min: e.min, label: `通信:${e.signal}`, kind: 'em' }))
  ev.netEvents.forEach((e) => items.push({ min: e.min, label: `组网观测:${e.net}(${e.members} 成员)`, kind: 'net' }))
  ev.behaviorEvents.forEach((e) => items.push({ min: e.min, label: e.label, kind: 'behavior' }))
  return items
    .filter((e, i, arr) => arr.findIndex((x) => x.min === e.min && x.label === e.label) === i)
    .sort((a, b) => a.min - b.min || (a.kind === 'stage' ? -1 : 1))
    .map((e) => ({ ...e, time: clockAt(e.min) }))
}

// ---------- 各阶段知识卡片与结论 ----------
// 航线高频时段结论:先判断该航段与航线高频时段是否真的重叠,再决定措辞。
// world.js 的 highHours 是 [起,止] 的整点区间,航段区间按当日 0 点起算的分钟比较。
function highHourConclusion(route, legWin, clockAt, mode) {
  const [h0, h1] = route.highHours
  const range = `${pad2(h0)}:00-${pad2(h1)}:00`
  const legStartH = Number(clockAt(legWin.start).slice(0, 2))
  const legEndH = Number(clockAt(legWin.end).slice(0, 2))
  const overlaps = legStartH < h1 && legEndH > h0
  if (overlaps) {
    return {
      tag: '规律',
      text: `${route.id} 高频使用时段 ${range},${mode === 'typical' ? '代表性轨迹取自该时段样本' : '本次使用落在该时段内'}`,
    }
  }
  return {
    tag: '规律',
    text: `${route.id} 高频使用时段为 ${range},本次航段(${clockAt(legWin.start)}—${clockAt(legWin.end)})不在该时段内,属对该航线典型使用规律的偏离`,
  }
}

// 卡片数字全部取自机场起降、区域活动、航线与电磁模块的派生结果。
function buildKnowledge(ctx) {
  const { dep, area, goRoute, backRoute, em, ar, ap, goDetail, backDetail, win, ev, target, clockAt } = ctx
  const k = {}

  const airportCard = (title, peakKey, dirKey, routes, countKey) => ({
    key: 'airport',
    title,
    facts: [
      [countKey[0], `${ap.overview[countKey[1]]} 个`],
      ['主要型号', ap.overview.mainModels],
      [peakKey[0], ap.overview[peakKey[1]]],
      [dirKey[0], ap.overview[dirKey[1]]],
      ['航线', `${routes.length} 条(${routes.map((r) => `${r.useCount} 次`).join(' / ')})`],
      ['关系说明', '历史起降关联,不代表长期驻场'],
    ],
  })

  const routeCard = (title, route, detail) => ({
    key: 'route',
    title,
    facts: [
      ['航线类型', route.kind],
      ['距离', `约 ${num(route.distance)} km`],
      // altTypical 本身已是千米量级(world.js 里按 7~13 生成),不要再做单位换算
      ['常用高度', `${route.altTypical[0]} ~ ${route.altTypical[1]} km`],
      ['常用速度', fmtRange(route.spdTypical, 'km/h')],
      ['使用次数', `${route.useCount} 次 · 样本 ${route.sampleCount} 条`],
      // "型号"取自轨迹航线模块落在该航线上的样本轨迹,而不是把全部机型都算进来
      ['涉及目标', `${route.targetCount} 个 · 样本含 ${ctx.typeCountOf(route.id)} 类型号`],
      ['关键点', detail.keyPoints.map((p) => p.name.replace(/\s*(起飞\/出发点|进入点)$/, '')).slice(1, 4).join(' / ')],
    ],
  })

  const areaCard = (title) => ({
    key: 'area',
    title,
    facts: [
      ['区域类型', area.kind === 'task' ? '任务区域本体' : '普通区域'],
      ['历史活动记录', `${ar.overview.records} 条`],
      ['高频进入点', `${ar.hotPoints.enters[0].name}(${ar.hotPoints.enters[0].count} 次)`],
      ['平均停留', ar.overview.avgStay],
      ['典型轨迹形态', ar.patterns.slice(0, 2).map((p) => p.kind).join(' / ') || '—'],
      ['转弯半径(数据支持)', ar.maneuvers.find((m) => m.item.includes('转弯半径'))?.value || '—'],
    ],
  })

  const emRelation = (owned) => (owned ? '目标归属' : '时段关联(非归属关系)')
  const radarCard = (title, idx) => {
    // 与时间线取同一套"演进顺序",避免卡片写的模式和事件里的不一致
    const ordered = byProgression(em.emitter.modes)
    const mode = ordered[Math.min(idx, ordered.length - 1)]
    return {
      key: 'radar',
      title,
      facts: [
        ['辐射源', `${em.emitter.id}(${em.emitter.band})`],
        ['当前模式', mode.name],
        ['RF / PRI / PW', `${fmtRange(mode.rf, 'GHz', 2)} / ${fmtRange(mode.pri, 'μs')} / ${fmtRange(mode.pw, 'μs', 2)}`],
        ['模式记录', `${mode.count} 次 · 中位 ${mode.avgMin} 分钟`],
        ['关联关系', emRelation(em.emitterOwned)],
      ],
    }
  }
  const commCard = (title) => {
    const sig = em.comm.signals
    return {
      key: 'comm',
      title,
      facts: [
        ['通信目标', `${em.comm.id}(${em.comm.device})`],
        ['信号类型', sig.map((s) => `${s.type}(${s.mode})`).join(' / ')],
        ['主要频点', sig[0].freq],
        ['跳频集合', sig.find((s) => s.hopSet)?.hopSet ? `${sig.find((s) => s.hopSet).hopSet} 频点` : '—'],
        ['关联关系', emRelation(em.commOwned)],
      ],
    }
  }
  const netCard = (title) => ({
    key: 'net',
    title,
    facts: em.nets.length
      ? [
          ['同网观测', `${em.nets.slice(0, 2).map((n) => n.id).join(' / ')} ×${ev.netEvents.length} 次`],
          ['本次成员', `${ev.netEvents[0]?.members ?? '—'} 个(含关联通信目标)`],
          // "高频同网成员"取该网出现次数最多的成员,而不是简单地取前两个
          ['高频同网成员', em.nets[0].membersByFrequency.slice(0, 2).join(' / ')],
          ['关系边界', '仅同网成员观测,非直接通信证据'],
        ]
      : [['同网观测', '该通信目标无同网观测记录'], ['关系边界', '不推断通信关系']],
  })

  const mode = ctx.mode
  const factPrefix = mode === 'typical' ? '典型链' : '本次'
  const cat = (tag, text) => ({ tag, text })

  k.dep = {
    cards: [
      airportCard(`机场知识 · ${dep.name}(历史统计)`, ['常见起飞时段', 'depPeak'], ['离场方向', 'depDir'], ap.depRoutes, ['关联起飞目标', 'depTargets']),
      radarCard('雷达活动 · 随动', 0),
    ],
    conclusions: [
      cat('事实', `${clockAt(win.dep.start)} 自 ${dep.name} 起飞${target.adsb ? ',ADS-B 起飞事件支持' : ',融合轨迹支持'}`),
      cat('规律', `该机场起飞高峰 ${ap.overview.depPeak},${mode === 'typical' ? '典型链起飞时间落在该时段内' : '本次起飞时间处于高峰前段'}`),
    ],
  }

  k.route1 = {
    cards: [
      routeCard(`航线知识 · ${goRoute.id} ${goRoute.name}`, goRoute, goDetail),
      radarCard('雷达活动 · 随动', 0),
      commCard('通信活动 · 随动'),
    ],
    conclusions: [
      cat('事实', `${factPrefix}沿 ${goRoute.id} 飞行,该航线时段内使用 ${goRoute.useCount} 次`),
      // 只在该航段确实落在航线高频时段内时才说"一致",否则如实说明偏离,
      // 避免出现"本次与高频时段一致"但时间根本不在区间内的自相矛盾结论
      highHourConclusion(goRoute, win.route1, clockAt, mode),
    ],
  }

  k.enter = {
    cards: [areaCard(`任务区域知识 · ${area.name}`)],
    conclusions: [
      cat('事实', `${clockAt(win.enter.start)} 进入 ${area.name},高度 ${num(ctx.band.enter.alt[1])} m`),
      cat('规律', `${ar.hotPoints.enters[0].name} 为历史高频进入点(占 ${Math.round((ar.hotPoints.enters[0].count / ar.overview.enterCount) * 100)}%)`),
    ],
  }

  k.orbit = {
    cards: [
      areaCard(`任务区域知识 · ${area.name} 区域内活动`),
      radarCard('雷达活动 · 随动', byProgression(em.emitter.modes).length > 2 ? 2 : 1),
      commCard('通信活动 · 随动'),
      netCard('通信组网 · 同网观测'),
    ],
    conclusions: [
      cat('事实', `区域内共 ${ev.netEvents.length} 次组网观测记录,时间均可与轨迹对应`),
      ...(ar.behaviors[0]
        ? [cat('候选研判', `行为模式候选:${ar.behaviors[0].name}(${ar.behaviors[0].evidence}),置信度${confidenceLevel(ar.behaviors[0].confidence)},需人工复核`)]
        : []),
    ],
  }

  k.leave = {
    cards: [areaCard(`任务区域知识 · ${area.name} 离开`)],
    conclusions: [
      cat('事实', `${clockAt(win.leave.start)} 离开 ${area.name},高度 ${num(ctx.band.leave.alt[0])} m`),
      cat('规律', `${ar.hotPoints.leaves[0].name} 为历史高频离开点(占 ${Math.round((ar.hotPoints.leaves[0].count / ar.overview.leaveCount) * 100)}%)`),
    ],
  }

  k.route2 = {
    cards: [
      routeCard(`航线知识 · ${backRoute.id} ${backRoute.name}`, backRoute, backDetail),
      radarCard('雷达活动 · 随动', 0),
    ],
    conclusions: [
      cat('事实', `进入 ${backRoute.id} 返航航线,时段内使用 ${backRoute.useCount} 次`),
      highHourConclusion(backRoute, win.route2, clockAt, mode),
    ],
  }

  k.arr = {
    cards: [
      airportCard(`机场知识 · ${dep.name}(降落)`, ['常见降落时段', 'arrPeak'], ['进场方向', 'arrDir'], ap.arrRoutes, ['关联降落目标', 'arrTargets']),
      commCard('通信活动 · 随动'),
    ],
    conclusions: [
      cat('事实', `${clockAt(ctx.total)} 降落 ${dep.name}${target.adsb ? ',ADS-B 降落事件支持' : ',融合轨迹支持'};全程 ${Math.floor(ctx.total / 60)} 小时 ${ctx.total % 60} 分`),
      cat('规律', `未截获雷达状态不判定为电磁静默;雷达模式变化不等同于任务意图变化`),
    ],
  }

  return k
}

// ---------- 过程组装(历史 / 典型共用) ----------
function buildProcess(ctx) {
  const { mode, target, dep, goRoute, backRoute, meta } = ctx
  const clockAt = makeClock(ctx.startClock || '08:00')
  const area = areaById(goRoute.to)
  const ar = areaActivityData(area.id)
  const ap = airportOpsData(dep.id)
  const goDetail = routeDetail(goRoute)
  const backDetail = routeDetail(backRoute)
  const em = resolveEm(target.id)
  // 航线涉及多少"型号":取自轨迹航线模块的样本轨迹,而不是把全部机型都算进去
  const rp = routePatternsData()
  const typeCountOf = (routeId) => new Set(rp.tracks.filter((x) => x.routeId === routeId).map((x) => x.model)).size || 1

  const dur = stageMinutes(goRoute, backRoute, ctx.windowMinutes)
  const win = stageWindows(dur)
  const total = win[STAGE_IDS[STAGE_IDS.length - 1]].end
  const track = buildTrack(dep, area, goRoute, backRoute, win)
  const band = buildBands(goRoute, backRoute, ar)
  const points = buildPoints(track, win, band, dur)
  const ev = buildEmEvents(em, win, ar)
  const timeline = buildTimeline(dep, area, goRoute, backRoute, win, total, ev, clockAt)

  const knowledge = buildKnowledge({
    mode, target, dep, area, goRoute, backRoute, em, ar, ap, goDetail, backDetail,
    win, ev, band, total, clockAt, typeCountOf,
  })

  return {
    mode,
    target,
    meta,
    dep,
    area,
    routeGo: goRoute,
    routeBack: backRoute,
    totalMinutes: total,
    stageName: STAGE_FULL,
    stages: STAGE_IDS.map((id) => ({ id, name: STAGE_LABEL[id], range: [win[id].start, win[id].end] })),
    points,
    fullTrack: points.map((p) => [p.lon, p.lat]),
    timeline,
    radarEvents: ev.radarEvents.map((e) => ({ ...e, time: clockAt(e.min) })),
    commEvents: ev.commEvents.map((e) => ({ ...e, time: clockAt(e.min) })),
    netEvents: ev.netEvents.map((e) => ({ ...e, time: clockAt(e.min) })),
    knowledge,
  }
}

// ---------- 对外:历史活动过程 ----------
export function comprehensiveData(flightKey = 'f1') {
  const flight = HISTORY_FLIGHTS.find((f) => f.key === flightKey) || HISTORY_FLIGHTS[0]
  const target = targetById(flight.targetId) || TARGETS[0]
  const dep = airportById(flight.depAirportId)
  return buildProcess({
    mode: 'history',
    target,
    dep,
    goRoute: routeById(flight.goRouteId),
    backRoute: routeById(flight.backRouteId),
    windowMinutes: flight.windowMinutes,
    startClock: flight.startClock,
    meta: {
      key: flight.key,
      date: flight.date,
      targetId: target.id,
      model: target.model,
      type: target.type,
      adsb: target.adsb,
      confidence: target.confidence,
      startClock: flight.startClock,
      label: `${flight.date} ${dep.name.replace(/\/.*$/, '')}—${routeById(flight.goRouteId).to}—${dep.name.replace(/\/.*$/, '')}`,
    },
  })
}

// ---------- 对外:型号级典型活动链 ----------
// 样本口径:该型号在数据中的全部融合目标;代表基地取"样本最多且同时具备前往/返航
// 航线对"的基地;代表性轨迹沿用该基地前往任务区域的典型航线。
function modelChain(model) {
  const samples = TARGETS.filter((t) => t.model === model)
  if (!samples.length) return null
  const countByBase = {}
  samples.forEach((t) => (countByBase[t.base] = (countByBase[t.base] || 0) + 1))
  const candidates = Object.entries(countByBase)
    .sort((a, b) => b[1] - a[1])
    .map(([baseId, count]) => {
      const go = ROUTES.find((r) => r.from === baseId && r.kind === '前往任务区域')
      const back = go && ROUTES.find((r) => r.from === go.to && r.to === baseId)
      return go && back ? { baseId, count, go, back } : null
    })
    .filter(Boolean)
  if (!candidates.length) return null
  const pick = candidates[0]
  const sameBase = samples.filter((t) => t.base === pick.baseId)
  // 代表目标:优先取有辐射源归属的样本(电磁链最完整),其次取活动次数最多
  const repr =
    sameBase.find((t) => RADAR_EMITTERS.some((e) => e.owner === t.id)) ||
    [...sameBase].sort((a, b) => b.activityCount - a.activityCount)[0]
  const activity = samples.reduce((s, t) => s + t.activityCount, 0)
  return {
    model,
    samples: samples.length,
    activity,
    sampleIds: samples.map((t) => t.id),
    baseId: pick.baseId,
    baseCount: pick.count,
    goRoute: pick.go,
    backRoute: pick.back,
    repr,
  }
}

// 可用于"典型知识过程"的型号(只提供能构成完整活动链的型号)
export function comprehensiveModelOptions() {
  const models = [...new Set(TARGETS.map((t) => t.model))]
  return models
    .map((m) => modelChain(m))
    .filter(Boolean)
    .map((c) => ({
      model: c.model,
      samples: c.samples,
      activity: c.activity,
      baseId: c.baseId,
      baseName: airportById(c.baseId)?.name || c.baseId,
      goRouteId: c.goRoute.id,
      backRouteId: c.backRoute.id,
      areaId: c.goRoute.to,
      reprTargetId: c.repr.id,
      emOwned: RADAR_EMITTERS.some((e) => e.owner === c.repr.id),
    }))
    .sort((a, b) => b.samples - a.samples || a.model.localeCompare(b.model))
}

export function typicalChainData(model) {
  const chain = modelChain(model)
  if (!chain) return null
  const dep = airportById(chain.baseId)
  const { repr } = chain
  return buildProcess({
    mode: 'typical',
    target: repr,
    dep,
    goRoute: chain.goRoute,
    backRoute: chain.backRoute,
    // 典型链不代表某一次真实起飞时间,统一以 08:00 起算的统计时段演示
    startClock: '08:00',
    meta: {
      key: repr.id,
      model: chain.model,
      type: repr.type,
      date: '',
      startClock: '08:00',
      adsb: repr.adsb,
      confidence: repr.confidence,
      samples: chain.samples,
      activity: chain.activity,
      sampleIds: chain.sampleIds,
      label: `${chain.model} · ${chain.samples} 个样本目标 · 累计活动 ${chain.activity} 次`,
    },
  })
}
