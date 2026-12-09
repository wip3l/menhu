// 各分析模块的派生演示数据(确定性生成,视图直接消费)
import {
  mulberry32, ts, ds, TARGET_TYPES, MODELS, TYPE_COLORS, AIRPORTS, airportById,
  AREAS, areaById, ROUTES, routeById, TARGETS, targetById, RADAR_EMITTERS, COMM_TARGETS,
  COMM_NETS, netById, commById, RADAR_MODES, COMM_SIGNAL_TYPES, patternTrack, curveCoords,
  pathDistance, orbitCoords, RADAR_TYPES, COMM_DEVICES,
  // 航空与港口设施 / 目标体系(2026-10-14 交流口径扩充)
  TASK_AREAS, TASK_KINDS, TASK_KIND_DESC, AIRPORT_FACILITIES, facilityById, PORTS, portById,
  AIRCRAFT_PROFILES, profileById, TARGET_SYSTEM, ALL_ROUTE_CATEGORIES, ROUTE_CATEGORIES,
  ROUTES_ALL, AREA_TASK_ROUTES,
} from './world'
import { fmtCoord } from '../utils/geo.js'

const rng = (seed) => mulberry32(seed)
const HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}`)
const MONTHS = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09']
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const fmtInt = (n) => n.toLocaleString('zh-CN')

// 带双峰的小时分布(默认 09-11 / 14-16 高峰;各模块可用 peaks 覆盖出差异化形态)
function hourDistWithPeaks(seed, scale = 1, peaks = [[10, 100, 5.5], [15, 78, 7]], night = true) {
  const r = rng(seed)
  return HOURS.map((h) => {
    const hour = +h
    let v = 0
    for (const [mu, amp, sigma2] of peaks) v += Math.exp(-((hour - mu) ** 2) / sigma2) * amp
    const n = night && (hour >= 18 || hour <= 5) ? Math.exp(-((hour - 22) ** 2) / 40) * 22 : 0
    return Math.max(1, Math.round((v + n) * scale * (0.55 + r() * 0.5)))
  })
}

// ================= 模块1:时间规律分析 =================
export function timePatternsData() {
  const r = rng(0x71)
  const hourMain = hourDistWithPeaks(0x71a, 1)
  const hourCompare = hourDistWithPeaks(0x71b, 0.82)
  const dayCount = 30
  const days = Array.from({ length: dayCount }, (_, i) => ds(9, Math.min(30, i + 1)))
  const daily = Array.from({ length: dayCount }, () => Math.round(6 + r() * 12))
  const monthly = [186, 203, 241, 268, 229, 259]
  const weekday = WEEKDAYS.map(() => Math.round(150 + r() * 70))
  const durationBuckets = ['<30 分钟', '30-60 分钟', '1-2 小时', '2-4 小时', '>4 小时']
  const durations = [96, 188, 342, 401, 259]
  const intervalBuckets = ['<1 小时', '1-6 小时', '6-24 小时', '1-3 天', '>3 天']
  const intervals = [122, 214, 318, 356, 276]
  const heatData = []
  WEEKDAYS.forEach((_, di) => {
    HOURS.forEach((_, hi) => {
      const v = hourMain[hi] * (di >= 5 ? 0.55 : 1) * (0.7 + r() * 0.45)
      heatData.push([hi, di, Math.round(v)])
    })
  })
  const activities = Array.from({ length: 22 }, (_, i) => {
    const t = TARGETS[(i * 7 + 3) % TARGETS.length]
    const m = 4 + ((i * 5) % 6)
    const d = 1 + ((i * 3) % 28)
    const h = 6 + ((i * 5) % 14)
    const durH = [0.6, 1.2, 2.1, 3.4, 4.8][i % 5]
    return {
      id: `ACT-${1200 + i}`,
      targetId: t.id,
      type: t.type,
      model: t.model,
      country: t.country,
      start: ts(m, d, h, (i * 13) % 60),
      duration: `${durH.toFixed(1)} 小时`,
      end: ts(m, d, h + Math.floor(durH), (i * 13 + 30) % 60),
      area: pickArea(i),
      source: t.adsb ? 'ADS-B 观测' : '融合轨迹',
    }
  })
  const typeCounts = TARGET_TYPES.map((tp) => {
    const t = TARGETS.filter((x) => x.type === tp)
    return { type: tp, count: t.reduce((s, x) => s + x.activityCount, 0), targets: t.length }
  }).sort((a, b) => b.count - a.count)
  return {
    overview: {
      targetTotal: 36,
      activeTargets: 31,
      activityTotal: fmtInt(1486),
      totalHours: '2 418 小时',
      avgHours: '1.6 小时/次',
      earliest: '2026-04-01 05:12',
      latest: '2026-09-30 21:47',
      peakHours: '09:00-11:00 · 14:00-16:00',
      mainAreas: '任务区域A1 · 任务区域B1',
      repeat: '存在明显日周期与周周期特征',
      coverage: '2026-04-01 ~ 2026-09-30 · 数据覆盖率 96.4%(按日统计:有有效观测的日期 ÷ 窗口内应观测日期 183 天)',
      sources: ['融合轨迹状态', 'ADS-B 来源观测', '雷达辐射源模式状态', '人工标注信息'],
      conclusion:
        '所选目标范围内共 36 个融合目标,其中 31 个在分析时段内存在有效活动,累计活动 1 486 次。\n' +
        '活动呈现明显双峰时段:09:00-11:00 与 14:00-16:00,两时段合计占全天活动的 41.2%;工作日活动量约为非工作日的 1.8 倍。\n' +
        '月度趋势 7 月达到峰值(268 次)后略有回落;候选日周期已重复 150 次以上,满足沉淀为领域知识的重复性条件;\n' +
        '高频活动区域集中在任务区域A1 与任务区域B1,与航线分析结论一致。少量数据形成的周日周期仅标记为候选规律。',
    },
    hourMain,
    hourCompare,
    heat: { days: WEEKDAYS, hours: HOURS, data: heatData },
    daily: { labels: days, values: daily },
    monthly: { labels: MONTHS, values: monthly },
    weekday,
    duration: { labels: durationBuckets, values: durations, avg: '1.9 小时', max: '6 小时 42 分', min: '12 分钟' },
    interval: { labels: intervalBuckets, values: intervals, common: '18-30 小时' },
    cycles: [
      { name: '日周期', period: '约 24 小时', repeats: 152, cover: '2026-04-01 ~ 2026-09-30', evidence: '高峰时段 09:00-11:00 连续重复出现', confidence: '稳定' },
      { name: '周周期', period: '约 7 天', repeats: 24, cover: '2026-04-01 ~ 2026-09-30', evidence: '周三/周四活动量高于周均 22%', confidence: '候选' },
      { name: '月周期', period: '约 30 天', repeats: 6, cover: '2026-04 ~ 2026-09', evidence: '每月上旬活动略增,样本尚不充分', confidence: '候选' },
    ],
    typeCompare: {
      types: typeCounts.map((x) => x.type),
      counts: typeCounts.map((x) => x.count),
      avgDurations: typeCounts.map((_, i) => +(0.9 + i * 0.17).toFixed(1)),
    },
    activities,
    spatio: {
      periods: ['09:00-11:00', '14:00-16:00', '20:00-22:00'],
      periodAreas: ['任务区域A1', '任务区域B1', '任务区域A2', '不限(航路)'],
      periodMatrix: [
        [142, 96, 61, 48],
        [118, 74, 83, 39],
        [36, 22, 41, 58],
      ],
      monthSeries: [
        { name: '任务区域A1', values: [42, 45, 53, 61, 58, 63] },
        { name: '任务区域B1', values: [28, 31, 36, 40, 44, 47] },
        { name: '任务区域A2', values: [18, 22, 27, 25, 31, 36] },
        { name: '不限(航路)', values: [30, 28, 26, 33, 29, 31] },
      ],
    },
  }
}
function pickArea(i) {
  const list = ['任务区域A1', '任务区域A2', '任务区域B1', '任务区域B2', '不限(航路)']
  return list[i % list.length]
}

// ================= 模块2:区域活动分析 =================
export function areaActivityData(areaId = 'TA-A1') {
  const area = areaById(areaId) || AREAS[0]
  const r = rng(0xa1 + areaId.charCodeAt(5))
  const hourMain = hourDistWithPeaks(0xa2 + areaId.length, 0.7, [[11, 100, 6], [16, 74, 8]])
  const hourCompare = hourDistWithPeaks(0xa3, 0.55, [[10, 88, 6], [15, 70, 8]])
  const isTask = area.kind === 'task'
  const lon0 = area.center[0]
  const lat0 = area.center[1]
  const enterLeave = Array.from({ length: 14 }, (_, i) => {
    const t = TARGETS[(i * 5 + 1) % TARGETS.length]
    const m = 5 + (i % 5)
    const d = 2 + i * 2 > 28 ? 28 : 2 + i * 2
    const h = 7 + (i % 11)
    const stay = [0.8, 1.4, 2.2, 3.1, 4.5][i % 5]
    return {
      id: `AR-${310 + i}`,
      targetId: t.id,
      type: t.type,
      model: t.model,
      country: t.country,
      enterTime: ts(m, d, h, (i * 17) % 60),
      enterPoint: fmtCoord(lon0 - 0.5 + (i % 3) * 0.4, lat0 - 0.4 + (i % 2) * 0.5, 1),
      enterDir: ['西南', '西', '西北'][i % 3],
      leaveTime: ts(m, d, h + Math.ceil(stay), (i * 23) % 60),
      leavePoint: fmtCoord(lon0 + 0.4 - (i % 2) * 0.3, lat0 + 0.3, 1),
      leaveDir: ['东北', '东'][i % 2],
      stay: `${stay.toFixed(1)} 小时`,
      dist: `${300 + ((i * 57) % 420)} km`,
      source: t.adsb ? 'ADS-B 观测' : '融合轨迹',
    }
  })
  // 高频活动区热力网格
  const lonBins = Array.from({ length: 10 }, (_, i) => +(area.coords[0][0] + (i * (area.coords[2][0] - area.coords[0][0])) / 9).toFixed(2))
  const latBins = Array.from({ length: 8 }, (_, i) => +(area.coords[0][1] + (i * (area.coords[2][1] - area.coords[0][1])) / 7).toFixed(2))
  const heat = []
  lonBins.forEach((_, xi) => {
    latBins.forEach((_, yi) => {
      const dx = (xi - 4.5) / 5
      const dy = (yi - 3.5) / 4
      const v = Math.exp(-(dx * dx + dy * dy) * 1.4) * (14 + r() * 10)
      heat.push([xi, yi, Math.round(v)])
    })
  })
  const patternList = isTask
    ? [
        { kind: '8字形', count: 46, center: fmtCoord(lon0, lat0, 1), axis: '长短轴 96×54 km', turns: 4, duration: '2.1 小时', targets: 'FT-260811 等 11 个', confidence: '稳定' },
        { kind: '椭圆形', count: 38, center: fmtCoord(lon0 + 0.3, lat0 - 0.2, 1), axis: '长短轴 72×41 km', turns: 5, duration: '1.8 小时', targets: 'FT-260806 等 8 个', confidence: '稳定' },
        { kind: '环形', count: 21, center: fmtCoord(lon0 - 0.3, lat0 + 0.3, 1), axis: '直径 58 km', turns: 6, duration: '2.6 小时', targets: 'FT-260819 等 5 个', confidence: '候选' },
        { kind: '往返扫描形', count: 17, center: fmtCoord(lon0 + 0.1, lat0 + 0.4, 1), axis: '长 120 km × 间距 18 km', turns: 9, duration: '3.4 小时', targets: '无人机 FT-260822 等', confidence: '候选' },
        { kind: '不规则盘旋', count: 9, center: fmtCoord(lon0 - 0.2, lat0 - 0.4, 1), axis: '覆盖 140 km²', turns: 3, duration: '1.2 小时', targets: 'FT-260833 等 3 个', confidence: '候选' },
      ]
    : []
  return {
    area,
    isTask,
    overview: {
      targetCount: 28,
      records: 214,
      enterCount: 214,
      leaveCount: 201,
      lostCount: 13,
      totalHours: '398 小时',
      avgStay: '1.9 小时',
      mainTypes: '战斗机 / 无人机 / 侦察机',
      peakHours: '09:00-11:00',
      hotRange: `${fmtCoord(lon0, lat0, 1)} 周边 40 km`,
      coverage: '2026-04-01 ~ 2026-09-30 · 覆盖率 94.8%',
      sources: ['融合轨迹状态', 'ADS-B 来源观测', '雷达辐射源模式', '通信目标信号'],
      conclusion: isTask
        ? `分析时段内共 ${28} 个目标进入${area.name},形成区域活动记录 214 条,平均停留 1.9 小时。\n` +
          '主要进出方式为西南方向进入、东北方向离开;高频活动区集中在区域中部偏西。\n' +
          '任务区域行为分析识别出 8 字形、椭圆形等典型轨迹形态 5 类,合计 131 次出现;\n' +
          '结合区域内电磁状态变化与多目标共同活动,形成巡逻、侦察等行为模式候选 5 项,均需人工复核后确认。'
        : `${area.name} 为普通区域:时段内共 19 个目标进入,形成活动记录 96 条,平均停留 1.4 小时。\n基础区域活动统计已完成;普通区域不生成任务区域轨迹形态与行为候选结果。`,
    },
    hourMain,
    hourCompare,
    monthly: { labels: MONTHS, values: [28, 33, 39, 44, 36, 34] },
    periodCompare: { labels: ['二季度 4-6 月', '三季度 7-9 月'], values: [100, 114] },
    enterLeave,
    hotPoints: {
      enters: [{ name: '西南入口', count: 62 }, { name: '西侧入口', count: 48 }, { name: '西北入口', count: 39 }, { name: '南入口', count: 31 }],
      leaves: [{ name: '东北出口', count: 58 }, { name: '东侧出口', count: 51 }, { name: '北出口', count: 34 }],
    },
    heat: { lonBins, latBins, data: heat },
    patterns: patternList,
    patternTrack,
    maneuvers: isTask
      ? [
          { item: '进入高度', value: '8 200 ~ 10 400 m' },
          { item: '区域内典型高度', value: '7 800 ~ 9 600 m' },
          { item: '区域内典型速度', value: '480 ~ 620 km/h' },
          { item: '转向', value: '平均 2.6 次/10 分钟,大角度(>90°)占 18%' },
          { item: '盘旋', value: '连续盘旋 21 次,最长 46 分钟' },
          { item: '爬升 / 下降', value: '区域内爬升 14 次 / 下降 19 次,典型梯度 8.4 m/s' },
          { item: '转弯半径(数据支持)', value: '3.2 ~ 6.8 km(雷达+ADS-B 融合段)' },
        ]
      : [],
    emInArea: isTask
      ? [
          { kind: '雷达', object: 'RE-261021', detail: '搜索 → 边扫描边跟踪', time: '2026-08-12 09:47', stage: '进入区域后 8 分钟', pos: '可关联轨迹位置' },
          { kind: '雷达', object: 'RE-261026', detail: 'RF 9.62→9.94 GHz,PRI 42→28 μs', time: '2026-08-27 14:22', stage: '区域内盘旋段', pos: '仅时间关联' },
          { kind: '通信', object: 'CT-262031', detail: 'Link16 跳频出现,驻留 12 ms', time: '2026-08-12 09:52', stage: '进入区域后 13 分钟', pos: '可关联轨迹位置' },
          { kind: '通信', object: 'CT-262037', detail: 'TACAN 定频 1 062 MHz 持续', time: '2026-09-05 10:18', stage: '区域内活动段', pos: '仅时间关联' },
        ]
      : [],
    multiTarget: isTask
      ? [
          { combo: 'FT-260811 + FT-260815', types: '战斗机 × 2', time: '2026-08-12 09:40 ~ 11:35', dur: '1 小时 55 分', dist: '12 ~ 38 km', pattern: '轨迹伴随', net: 'NET-1107 同网观测 ×2' },
          { combo: 'FT-260806 + FT-260822 + FT-260829', types: '预警机 + 无人机 + 战斗机', time: '2026-08-27 13:50 ~ 16:02', dur: '2 小时 12 分', dist: '26 ~ 74 km', pattern: '高低空协同出现', net: 'NET-2318 同网观测 ×1' },
          { combo: 'FT-260819 + FT-260833', types: '侦察机 × 2', time: '2026-09-05 09:12 ~ 10:30', dur: '1 小时 18 分', dist: '40 ~ 65 km', pattern: '同区域交叉活动', net: '—' },
        ]
      : [],
    behaviors: isTask
      ? [
          { name: '巡逻', targets: 'FT-260811 等', time: '2026-08-12 09:40-11:35', evidence: '椭圆形轨迹 ×5 圈 + 雷达搜索模式持续 96 分钟', confidence: 0.86, source: '融合轨迹 + 雷达状态' },
          { name: '侦察', targets: 'FT-260819 等', time: '2026-09-05 09:12-10:30', evidence: '8 字形轨迹 + Link16 出现 + 慢速盘旋', confidence: 0.74, source: '融合轨迹 + 通信状态' },
          { name: '往返扫描', targets: 'FT-260822', time: '2026-08-27 14:05-17:26', evidence: '往返扫描形轨迹 9 趟 + 高度稳定', confidence: 0.69, source: '融合轨迹' },
          { name: '多目标共同活动', targets: 'FT-260806 等 3 个', time: '2026-08-27 13:50-16:02', evidence: '同时进入 + 轨迹伴随 + 同网观测', confidence: 0.78, source: '融合轨迹 + 组网观测' },
          { name: '等待', targets: 'FT-260833', time: '2026-09-14 15:20-16:05', evidence: '环形轨迹 + 低速 430 km/h', confidence: 0.58, source: '融合轨迹' },
        ]
      : [],
  }
}

// 区域内示意轨迹(供 GIS 展示)
export function areaSampleTracks(area, count = 3) {
  const r = rng(0x5a + area.center[0] * 10)
  const list = []
  const kinds = ['eight', 'ellipse', 'racetrack', 'circle']
  for (let i = 0; i < count; i++) {
    const off = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.4]
    list.push({
      name: `区域内轨迹 ${i + 1}`,
      coords: orbitCoords([area.center[0] + off[0], area.center[1] + off[1]], {
        kind: kinds[i % kinds.length],
        rx: 0.28 + r() * 0.22,
        ry: 0.16 + r() * 0.14,
        turns: 3 + Math.floor(r() * 3),
        rot: r() * 1.2 - 0.6,
      }),
      color: ['#5298ff', '#17c7bb', '#e6b01d', '#aa87f5'][i % 4],
      width: 1.8,
    })
  }
  return list
}

// ================= 模块3:轨迹航线分析 =================
export function routePatternsData() {
  const r = rng(0x33)
  const tracks = Array.from({ length: 12 }, (_, i) => {
    const t = TARGETS[(i * 3 + 2) % TARGETS.length]
    const route = ROUTES[(i * 3) % ROUTES.length]
    const m = 5 + (i % 5)
    const d = 3 + i * 2 > 28 ? 3 + (i * 2) % 25 : 3 + i * 2
    return {
      id: `TR-${2600 + i}`,
      targetId: t.id,
      type: t.type,
      model: t.model,
      country: t.country,
      start: ts(m, d, 7 + (i % 6), (i * 11) % 60),
      end: ts(m, d, 11 + (i % 8), (i * 19) % 60),
      dist: route.distance + ((i * 37) % 180) - 60,
      altRange: `${(6.4 + (i % 4) * 1.2).toFixed(1)} ~ ${(10.2 + (i % 3) * 1.4).toFixed(1)} km`,
      spdRange: `${600 + (i % 5) * 60} ~ ${840 + (i % 4) * 50} km/h`,
      routeId: route.id,
      routeName: route.name,
      match: +(0.78 + r() * 0.2).toFixed(2),
      source: t.adsb ? 'ADS-B' : '雷达探测 + 融合',
    }
  })
  const profileLabels = Array.from({ length: 24 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
  const altProfile = [0, 1800, 4200, 6600, 8400, 9600, 10400, 10800, 11000, 10900, 11000, 8600, 8200, 8400, 8200, 8000, 8200, 8400, 10200, 10800, 9600, 6200, 3000, 0]
  const spdProfile = [320, 480, 620, 720, 780, 820, 850, 860, 870, 840, 860, 640, 560, 540, 560, 540, 560, 620, 800, 850, 700, 480, 360, 280]
  return {
    overview: {
      trackCount: 42,
      routeCount: 3,
      targetCount: 19,
      adsbFlights: 14,
      manualTracks: 5,
      totalDist: '18 420 km',
      integrity: '完整轨迹 71% · 首尾缺失 29%(不推断起降)',
      conclusion:
        '共解析连续轨迹 42 条,涉及 19 个融合目标;本任务样本聚类形成典型航线 3 条(RT-01/RT-02/RT-07),全局航线(含区内作业航路)另见"典型航线"页签。\n' +
        'RT-01 使用 96 次为最高,高频使用时段 08:00-10:00;三条航线均由多型号目标共同形成。\n' +
        '航段机动特征显示:爬升集中在离场后 12 分钟内,最大观测爬升率 14.2 m/s(仅为观测值,非型号性能上限)。\n' +
        '起降相关航段均具备 ADS-B 或人工标注依据;5 条轨迹首尾缺失,未推断起降事件。',
    },
    tracks,
    singleTrack: {
      id: 'TR-260814-1',
      target: targetById('FT-260814') || TARGETS[14],
      route: routeById('RT-01'),
      profile: { labels: profileLabels, alt: altProfile, spd: spdProfile },
      segments: [
        { name: '爬升段', start: '08:12', end: '08:26', dur: '14 分钟', dist: '96 km', altRange: '0 ~ 9 800 m', spdRange: '320 ~ 780 km/h', basis: '高度持续上升,速度先增后稳' },
        { name: '稳定飞行段', start: '08:26', end: '09:48', dur: '1 小时 22 分', dist: '712 km', altRange: '10 200 ~ 11 000 m', spdRange: '830 ~ 870 km/h', basis: '高度速度波动小于 ±5%' },
        { name: '下降段', start: '09:48', end: '10:02', dur: '14 分钟', dist: '88 km', altRange: '11 000 ~ 8 200 m', spdRange: '850 ~ 640 km/h', basis: '进入任务区域前高度阶梯下降' },
        { name: '盘旋段', start: '10:02', end: '12:36', dur: '2 小时 34 分', dist: '1 046 km', altRange: '7 800 ~ 8 600 m', spdRange: '520 ~ 620 km/h', basis: '航向周期性变化 ±180°' },
        { name: '加速段', start: '12:36', end: '12:44', dur: '8 分钟', dist: '82 km', altRange: '8 400 ~ 10 400 m', spdRange: '620 ~ 840 km/h', basis: '离开区域后加速爬升' },
        { name: '下降段', start: '13:18', end: '13:47', dur: '29 分钟', dist: '142 km', altRange: '10 200 ~ 0 m', spdRange: '760 ~ 280 km/h', basis: '连续下降,末端减速' },
      ],
      maneuvers: [
        { name: '起飞', time: '08:12', pos: '10.2°W,25.4°N', before: '地面静止', after: '离地爬升', note: 'ADS-B 起飞事件' },
        { name: '开始稳定巡航', time: '08:26', pos: '10.4°W,25.9°N', before: '爬升 9.4 m/s', after: '平飞 10 800 m', note: '—' },
        { name: '大角度转向', time: '09:41', pos: '10.1°W,26.6°N', before: '航向 042°', after: '航向 285°', note: '转向角 117°(取小角)' },
        { name: '进入任务区域', time: '10:02', pos: '10.5°W,26.9°N', before: '巡航 850 km/h', after: '减速盘旋 560 km/h', note: '进入 A1' },
        { name: '连续转向', time: '11:20', pos: '10.3°W,27.3°N', before: '航向 190°', after: '航向连续变化 6 次', note: '8 字形第 4 圈' },
        { name: '离开任务区域', time: '12:36', pos: '10.2°W,27.0°N', before: '盘旋 560 km/h', after: '加速 840 km/h', note: '离场' },
        { name: '降落', time: '13:47', pos: '10.2°W,25.4°N', before: '进近 280 km/h', after: '接地', note: 'ADS-B 降落事件' },
      ],
    },
    routeUsage: {
      hourMain: hourDistWithPeaks(0x3f, 0.6, [[8.5, 100, 6], [13, 52, 12]]),
      typeStack: {
        types: TARGET_TYPES.slice(0, 5),
        routes: ROUTES.slice(0, 4).map((x) => x.name),
        data: ROUTES.slice(0, 4).map((rt, ri2) => TARGET_TYPES.slice(0, 5).map((_, ti) => Math.round(rt.useCount * (0.06 + ((ri2 + ti) % 4) * 0.05)))),
      },
    },
    maneuverEvents: [
      { event: '爬升', count: 118, ratio: '28.1%', note: '离场段集中' },
      { event: '下降', count: 126, ratio: '30.0%', note: '进场与进入区域前' },
      { event: '加速', count: 64, ratio: '15.2%', note: '离区域后' },
      { event: '减速', count: 58, ratio: '13.8%', note: '进入区域前' },
      { event: '大角度转向', count: 37, ratio: '8.8%', note: '航路点附近' },
      { event: '连续转向/盘旋', count: 17, ratio: '4.1%', note: '任务区域内' },
    ],
    climbStats: ROUTES.slice(0, 5).map((rt) => ({
      route: rt.name.replace('航线', '').replace('返航航线', '返航'),
      maxClimb: +(9 + r() * 6).toFixed(1),
      maxDescend: +(10 + r() * 6).toFixed(1),
      maxTurn: 18 + Math.floor(r() * 15),
    })),
  }
}

// 航线关键点与航段(模块3/4共用)
// 航段配色:取图表主色板前 4 色,既互相区分,也避开任务区域的红框与机场黄点
const SEGMENT_COLORS = ['#64b8ff', '#17c7bb', '#7e5cf3', '#e6b01d']

export function routeDetail(route) {
  const c = route.coords
  const n = c.length
  // 关键点在航线上的下标:关键点与航段必须用同一组下标切分,
  // 否则地图上的彩色分段会和表格里的关键点对不上
  const marks = [0, Math.floor(n * 0.15), Math.floor(n * 0.42), Math.floor(n * 0.68), n - 1]
  const keyPoints = [
    { name: `${airportById(route.from)?.name || route.from} 起飞/出发点`, pos: c[marks[0]], order: 1, time: 'T+0', alt: '0 m', spd: '320 km/h', samples: route.sampleCount },
    { name: '离场转向点 KP1', pos: c[marks[1]], order: 2, time: 'T+12 分', alt: '9 600 m', spd: '780 km/h', samples: Math.round(route.sampleCount * 0.92) },
    { name: '航路转向点 KP2', pos: c[marks[2]], order: 3, time: 'T+44 分', alt: '10 800 m', spd: '850 km/h', samples: Math.round(route.sampleCount * 0.87) },
    { name: '高度调整点 KP3', pos: c[marks[3]], order: 4, time: 'T+76 分', alt: '9 200 m', spd: '810 km/h', samples: Math.round(route.sampleCount * 0.81) },
    { name: `${areaById(route.to)?.name || route.to} 进入点`, pos: c[marks[4]], order: 5, time: 'T+108 分', alt: '8 200 m', spd: '640 km/h', samples: route.sampleCount },
  ]
  const segments = keyPoints.slice(0, -1).map((kp, i) => ({
    // 显式下标:视图侧用它做行高亮/地图联动,避免依赖对象引用比较
    index: i,
    name: `航段 ${i + 1}`,
    from: kp.name,
    to: keyPoints[i + 1].name,
    // 该航段在地图上的实际折线(与相邻航段共用端点,保证首尾相接不断开)
    coords: c.slice(marks[i], marks[i + 1] + 1),
    color: SEGMENT_COLORS[i % SEGMENT_COLORS.length],
    dist: Math.round(route.distance / 4) + i * 6,
    dir: ['东北', '东偏北', '东南', '东'][i % 4],
    altRange: [`${8.4}~${9.8} km`, '10.4~11.0 km', '10.0~10.8 km', '8.8~9.6 km'][i],
    spdRange: ['760~820 km/h', '830~870 km/h', '800~850 km/h', '700~780 km/h'][i],
    samples: Math.round(route.sampleCount * (1 - i * 0.08)),
    freq: `${Math.round(route.useCount / 4)} 次/月`,
  }))
  return { keyPoints, segments }
}

// ================= 模块4:起降与进离场 =================
export function airportOpsData(airportId = 'AP-CMN') {
  const ap = airportById(airportId) || AIRPORTS[0]
  const r = rng(0x44 + ap.lon * 10)
  const depHour = hourDistWithPeaks(0x45, 0.6, [[8, 100, 5], [13, 46, 9]])
  const arrHour = hourDistWithPeaks(0x46, 0.55, [[15, 100, 6], [11, 60, 8]]).map((v, i) => (i >= 14 ? Math.round(v * 1.15) : v))
  const days = Array.from({ length: 21 }, (_, i) => ds(9, i + 1))
  const depDaily = days.map(() => Math.round(1 + r() * 6))
  const arrDaily = days.map(() => Math.round(1 + r() * 5))
  const records = Array.from({ length: 16 }, (_, i) => {
    const t = TARGETS[(i * 5 + 4) % TARGETS.length]
    const other = AIRPORTS[(i * 3 + 1) % AIRPORTS.length]
    const m = 6 + (i % 4)
    const d = 2 + i > 30 ? 30 : 2 + i
    return {
      id: `OP-${4400 + i}`,
      targetId: t.id,
      type: t.type,
      model: t.model,
      country: t.country,
      depAirport: ap.name,
      arrAirport: i % 4 === 0 ? other.name : ap.name,
      depTime: i % 5 === 4 ? '—' : ts(m, d, 7 + (i % 12), (i * 7) % 60),
      arrTime: i % 3 === 0 ? '—' : ts(m, d, 12 + (i % 9), (i * 11) % 60),
      source: i % 3 === 0 ? '人工标注(闭源)' : 'ADS-B',
      adsb: i % 3 !== 0,
      fullTrack: i % 4 !== 1,
      note: i % 3 === 0 ? '标注人:情报值班 · 已确认' : '—',
    }
  })
  const depRoute = ROUTES.find((x) => x.from === ap.id) || ROUTES[0]
  const arrRoute = ROUTES.find((x) => x.to === ap.id) || ROUTES[6]
  // 方向向量与侧向偏移:进离场航线终点/起点按机场离场、进场方向生成
  const DIR_VEC = { 东: [1, 0], 南: [0, -1], 西: [-1, 0], 北: [0, 1], 东南: [0.7, -0.7], 西南: [-0.7, -0.7], 东北: [0.7, 0.7], 西北: [-0.7, 0.7] }
  const SIDE_DIR = { 南: '西南', 北: '西北', 东: '东南', 西: '东北', 东北: '东', 西南: '西', 东南: '南', 西北: '北' }
  const depV = DIR_VEC[ap.dep] || [0, 1]
  const arrV = DIR_VEC[ap.arr] || [0, -1]
  const depSide = SIDE_DIR[ap.dep] || '西南'
  const arrSide = SIDE_DIR[ap.arr] || '西北'
  const depSideV = DIR_VEC[depSide] || depV
  const arrSideV = DIR_VEC[arrSide] || arrV
  return {
    airport: ap,
    overview: {
      depTargets: 18,
      arrTargets: 16,
      both: 9,
      depWithTime: 15,
      arrWithTime: 13,
      adsbTracks: 14,
      manualMarks: 6,
      mainModels: 'F-16V / F-5E / 湾流G550 / C-295M',
      depPeak: '09:00-11:00',
      arrPeak: '15:00-17:00',
      depDir: `${ap.dep}向`,
      arrDir: `${ap.arr}向`,
      conclusion:
        `${ap.name} 时段内关联起飞目标 18 个、降落目标 16 个,其中 9 个目标同时具有起降关系。\n` +
        '具有可靠起飞时间的目标 15 个、可靠降落时间 13 个;其余仅有机场标注,不参与精确时间分布。\n' +
        '起飞高峰 09:00-11:00,降落高峰 15:00-17:00;常用离场方向为' + ap.dep + '向,进场方向为' + ap.arr + '向。\n' +
        '历史起降关联不代表长期驻场或隶属关系;进离场航线均由实际轨迹样本形成。',
    },
    depHour,
    arrHour,
    daily: { labels: days, dep: depDaily, arr: arrDaily },
    monthly: { labels: MONTHS, dep: [58, 66, 72, 81, 70, 76], arr: [52, 61, 69, 77, 66, 71] },
    byType: TARGET_TYPES.slice(0, 6).map((tp, i) => ({
      type: tp,
      dep: 8 + ((i * 5) % 11),
      arr: 7 + ((i * 4) % 10),
      peak: `${8 + (i % 6)}:00-${10 + (i % 6)}:00`,
      dir: i % 2 ? ap.dep : ap.arr,
    })),
    byModel: {
      labels: ['F-16V Block 70/72', 'F-16CJ Blk 52', 'F-5E 虎II', '幻影 F1CH', '湾流 G550', '20F-ECM', '苍鹭 TP', 'C-295M'],
      values: [96, 74, 62, 52, 41, 36, 47, 29],
    },
    records,
    depRoutes: [
      { name: `${ap.name} ${ap.dep}向离场航线`, dir: ap.dep, ...depRoute, coords: curveCoords([ap.lon, ap.lat], [ap.lon + depV[0] * 1.8, ap.lat + depV[1] * 1.5], { bend: -0.3, steps: 20 }), useCount: 96, samples: 74, models: 'F-16V / F-5E / CN-235MPA', highHours: '08:00-11:00', alt: '0 ~ 9 600 m', spd: '320 ~ 780 km/h' },
      { name: `${ap.name} ${depSide}向离场航线`, dir: depSide, coords: curveCoords([ap.lon, ap.lat], [ap.lon + depSideV[0] * 2.1, ap.lat + depSideV[1] * 1.6], { bend: 0.24, steps: 20 }), useCount: 54, samples: 41, models: 'KC-130H / C-295M', highHours: '13:00-16:00', alt: '0 ~ 8 800 m', spd: '300 ~ 720 km/h' },
    ],
    arrRoutes: [
      { name: `${ap.name} ${ap.arr}向进场航线`, dir: ap.arr, coords: curveCoords([ap.lon + arrV[0] * 1.9, ap.lat + arrV[1] * 1.6], [ap.lon, ap.lat], { bend: -0.26, steps: 20 }), useCount: 88, samples: 66, models: 'F-16V / F-16CJ / 湾流G550', highHours: '14:00-17:00', alt: '9 200 ~ 0 m', spd: '760 ~ 280 km/h' },
      { name: `${ap.name} ${arrSide}向进场航线`, dir: arrSide, coords: curveCoords([ap.lon + arrSideV[0] * 2.2, ap.lat + arrSideV[1] * 1.7], [ap.lon, ap.lat], { bend: 0.2, steps: 20 }), useCount: 49, samples: 37, models: 'C-295M / 苍鹭TP / 20F-ECM', highHours: '15:00-18:00', alt: '8 600 ~ 0 m', spd: '700 ~ 260 km/h' },
    ],
  }
}

// ================= 模块5:雷达与通信电磁活动规律分析 =================
// 轨迹阶段(文档 2.6.2):电磁状态按业务时间关联到融合轨迹的各个阶段
export const EM_STAGES = ['地面/停机', '起飞离场', '航路飞行', '进入任务区域前', '任务区域内', '离开任务区域后', '返航进场']

// 电磁状态的位置关联等级(文档 2.6.3 / 2.10):
// located 可映射到轨迹位置 | segment 仅关联到轨迹时间段或航线段 | object 对象关系不明确,只在来源对象档案中展示
export const EM_POS_LEVELS = { located: '可关联轨迹位置', segment: '仅关联轨迹时间段', object: '仅来源对象档案' }

export function emActivityData(options = {}) {
  const areaId = options.areaId || 'none'
  const routeId = options.routeId || ''
  const r = rng(0x55 + areaId.length * 7 + routeId.length * 13)
  // rng() 返回 [0,1) 浮点,计数类数值需要整数区间,统一用 ri 取值
  const ri = (min, max) => min + Math.floor(r() * (max - min + 1))
  const area = areaId !== 'none' ? areaById(areaId) : null
  const route = routeId ? routeById(routeId) : null

  // ---------- 雷达参数分布 ----------
  const rfBuckets = ['8.2-8.6', '8.6-9.0', '9.0-9.4', '9.4-9.8', '9.8-10.2', '10.2-10.6', '10.6-11.0']
  const mkParam = (base) => rfBuckets.map((_, i) => Math.round(base * Math.exp(-((i - 2.4) ** 2) / 6) * (0.7 + r() * 0.5)))
  const priBuckets = ['4-12', '12-24', '24-40', '40-60', '60-80', '80-100']
  const mkPri = (base) => priBuckets.map((_, i) => Math.round(base * Math.exp(-((i - 1.8) ** 2) / 4) * (0.7 + r() * 0.5)))
  const pwBuckets = ['0.3-0.6', '0.6-0.9', '0.9-1.2', '1.2-1.5', '1.5-1.8']
  const mkPw = (base) => pwBuckets.map((_, i) => Math.round(base * Math.exp(-((i - 1.5) ** 2) / 3) * (0.7 + r() * 0.5)))

  // ---------- 概览 ----------
  const overview = {
    targets: 22,
    emitters: 11,
    modes: RADAR_MODES.length,
    commTargets: 13,
    signals: COMM_SIGNAL_TYPES.length,
    devices: 4,
    tracks: 37,
    obsRecords: fmtInt(1287),
    locatedRecords: fmtInt(417),
    segmentRecords: fmtInt(804),
    objectRecords: 66,
    firstSeen: '2026-04-01 06:20',
    lastSeen: '2026-09-30 20:05',
    mainRadarTypes: '机载火控雷达 / 机载预警雷达',
    mainModes: '搜索 / 边扫描边跟踪',
    mainParamRange: 'RF 9.0 ~ 9.8 GHz · PRI 18 ~ 46 μs · PW 0.6 ~ 1.0 μs',
    mainSignals: 'Link16 跳频 / IFF 定频 / TACAN 定频',
    mainFreqRange: '969 ~ 1 206 MHz(跳频集合) · 1 030 / 1 062 MHz(定频)',
    scope: area ? `${area.name}(${area.kind === 'task' ? '任务区域' : '普通区域'})` : route ? `${route.name}(${route.kind})` : '不限空间范围',
    sourceNote: '状态观测记录按业务时间统计,不含平台接收时间',
    sources: ['融合目标与融合轨迹状态', '雷达辐射源及工作模式状态', '通信目标与通信信号状态', '融合目标来源关系', '人工标注信息'],
    conclusion:
      '所选条件内共关联 22 个融合目标的电磁状态,涉及雷达辐射源 11 个、通信目标 13 个,形成状态观测记录 1 287 条。\n' +
      '雷达方面:识别工作模式 4 类,搜索模式占活动次数 46%;RF 集中在 9.0 ~ 9.8 GHz,模式转换 218 次,其中 62% 发生在进入任务区域前 10 分钟内。\n' +
      '通信方面:Link16 跳频出现 158 次为最活跃信号,定频与跳频使用比例接近;同一通信目标内的信号变化均可与轨迹阶段对应。\n' +
      '位置关联方面:412 条状态可映射到轨迹位置,806 条仅有时间可对应、只关联到轨迹时间段,66 条对象关系不明确、仅在来源对象档案中展示。\n' +
      '结论边界:未截获到雷达或通信信号不能判定为目标保持电磁静默;雷达模式变化不直接等同于任务或作战意图变化;' +
      '区域频率活动仅统计已观测频率,不代表频段全貌。',
    // 三级结论分级(事实/规律/候选研判 + 边界),与综合分析页同一套口径
    conclusionGrades: [
      { tag: '事实', text: '识别工作模式 4 类,搜索模式占活动次数 46%;RF 观测集中于 9.0 ~ 9.8 GHz;Link16 跳频出现 158 次为最活跃通信信号;417 条状态可关联轨迹位置、804 条仅时间关联、66 条仅来源对象档案。' },
      { tag: '规律', text: '雷达与通信活动均呈昼间双峰(09:00-11:00、14:00-16:00);62% 的模式转换发生在进入任务区域前 10 分钟内;PRI 中位值逐月缓降、RF 缓慢上移。' },
      { tag: '候选研判', text: '任务区域内跟踪模式占比明显升高,可能对应监视/攻击剖面,置信度中等,需结合目标批次人工复核后确认。' },
      { tag: '边界', text: '未截获不能判定为电磁静默;雷达模式变化不直接等同于任务或作战意图变化;区域频率仅统计已观测频率,不代表频段占用全貌。' },
    ],
  }

  // ---------- 2.4 雷达活动规律 ----------
  const modeDist = {
    labels: RADAR_MODES,
    values: [46, 22, 24, 8],
    durations: ['中位 17 分 48 秒', '中位 41 分 36 秒', '中位 26 分 12 秒', '中位 9 分 24 秒'],
  }
  const radarHour = hourDistWithPeaks(0x56, 0.5, [[10, 90, 9], [15, 70, 12]])
  const radar = {
    modeDist,
    hourMain: radarHour,
    // 2.4.1 按小时/日/周/月统计的活动次数与模式持续时间
    daily: { labels: Array.from({ length: 30 }, (_, i) => ds(9, i + 1)), values: Array.from({ length: 30 }, () => ri(18, 52)) },
    monthly: {
      labels: MONTHS,
      counts: [169, 186, 214, 232, 208, 278],
      hours: [42.6, 47.2, 55.8, 61.4, 53.2, 68.9],
    },
    weekday: WEEKDAYS.map(() => ri(120, 240)),
    modeDuration: RADAR_MODES.map((m, i) => ({
      mode: m,
      count: [268, 128, 141, 47][i],
      totalHours: ['86.4 小时', '92.6 小时', '61.2 小时', '7.1 小时'][i],
      median: modeDist.durations[i],
      share: `${modeDist.values[i]}%`,
    })),
    // 2.4.2 RF / PRI / PW 分布(分模式)
    rf: { labels: rfBuckets, series: RADAR_MODES.map((m, i) => ({ name: m, data: mkParam(60 - i * 9) })) },
    pri: { labels: priBuckets, series: RADAR_MODES.map((m, i) => ({ name: m, data: mkPri(70 - i * 10) })) },
    pw: { labels: pwBuckets, series: RADAR_MODES.map((m, i) => ({ name: m, data: mkPw(56 - i * 8) })) },
    paramRange: [
      { mode: '搜索', rf: '8.42 ~ 9.86 GHz', pri: '22 ~ 68 μs', pw: '0.52 ~ 0.86 μs', spread: '窄', scan: '圆周扫描', scanPeriod: '8.0 ~ 14.0 s', dwell: '2.0 ~ 4.5 ms', priType: '参差', intraMod: '常规脉冲' },
      { mode: '跟踪', rf: '9.34 ~ 9.94 GHz', pri: '8 ~ 26 μs', pw: '0.74 ~ 1.12 μs', spread: '窄', scan: '圆锥扫描(跟踪)', scanPeriod: '—', dwell: '1.8 ~ 4.2 ms', priType: '固定', intraMod: '线性调频(LFM)' },
      { mode: '边扫描边跟踪', rf: '9.02 ~ 9.88 GHz', pri: '14 ~ 44 μs', pw: '0.68 ~ 1.04 μs', spread: '中', scan: '扇形扫描', scanPeriod: '4.0 ~ 7.0 s', dwell: '2.2 ~ 4.0 ms', priType: '抖动', intraMod: '线性调频(LFM)' },
      { mode: '地形测绘', rf: '9.60 ~ 10.42 GHz', pri: '46 ~ 92 μs', pw: '1.18 ~ 1.62 μs', spread: '宽', scan: '扇形扫描', scanPeriod: '2.0 ~ 4.0 s', dwell: '2.6 ~ 4.6 ms', priType: '固定', intraMod: '线性调频(LFM)' },
    ],
    // 2.4.2 不同目标类型 / 型号的参数差异
    byType: TARGET_TYPES.slice(0, 6).map((tp, i) => ({
      type: tp,
      rf: `${(8.6 + i * 0.18).toFixed(2)} ~ ${(9.5 + i * 0.2).toFixed(2)} GHz`,
      pri: `${12 + i * 6} ~ ${48 + i * 8} μs`,
      pw: `${(0.5 + i * 0.09).toFixed(2)} ~ ${(0.9 + i * 0.11).toFixed(2)} μs`,
      domMode: RADAR_MODES[i % RADAR_MODES.length],
      emitters: 1 + ((i * 3) % 3),
    })),
    // 2.4.2 参数随时间变化(月度中位值)
    paramTrend: {
      labels: MONTHS,
      rf: [9.12, 9.18, 9.26, 9.34, 9.28, 9.41],
      pri: [42, 40, 37, 33, 35, 31],
      pw: [0.72, 0.74, 0.78, 0.81, 0.79, 0.84],
    },
    // 2.4.3 工作模式变化 / 转换顺序
    transitions: [
      { from: '搜索', to: '跟踪', count: 86, dur: '中位 41 分 36 秒', gap: '4 分 12 秒', stage: EM_STAGES[3], pos: EM_POS_LEVELS.located, located: 12 },
      { from: '搜索', to: '边扫描边跟踪', count: 62, dur: '中位 26 分 12 秒', gap: '8 分 40 秒', stage: EM_STAGES[4], pos: EM_POS_LEVELS.segment, located: 0 },
      { from: '边扫描边跟踪', to: '跟踪', count: 41, dur: '中位 37 分 42 秒', gap: '6 分 05 秒', stage: EM_STAGES[4], pos: EM_POS_LEVELS.located, located: 9 },
      { from: '跟踪', to: '搜索', count: 29, dur: '中位 20 分 54 秒', gap: '22 分 16 秒', stage: EM_STAGES[5], pos: EM_POS_LEVELS.segment, located: 0 },
      { from: '地形测绘', to: '搜索', count: 12, dur: '中位 9 分 24 秒', gap: '15 分 30 秒', stage: EM_STAGES[6], pos: EM_POS_LEVELS.segment, located: 0 },
      { from: '搜索', to: '地形测绘', count: 8, dur: '中位 7 分 12 秒', gap: '11 分 48 秒', stage: EM_STAGES[2], pos: EM_POS_LEVELS.object, located: 0 },
    ],
  }

  // ---------- 2.5 通信活动规律 ----------
  const comm = {
    signalDist: { labels: COMM_SIGNAL_TYPES, values: [128, 96, 158, 84, 42] },
    fixedVsHop: { labels: ['定频信号', '跳频信号'], values: [266, 242] },
    signalDuration: COMM_SIGNAL_TYPES.map((s, i) => ({
      signal: s,
      count: [128, 96, 158, 84, 42][i],
      mode: s === 'Link16' || s === 'TTNT' ? '跳频' : '定频',
      totalHours: ['214.6 小时', '168.2 小时', '96.4 小时', '38.6 小时', '52.1 小时'][i],
      median: ['37 分 42 秒', '26 分 18 秒', '41 分 36 秒', '18 分 24 秒', '12 分 6 秒'][i],
      devices: ['AN/ARC-210 / MIDS-LVT', 'AN/ARC-231', 'MIDS-LVT', 'MIDS-LVT', 'AN/ARC-210'][i],
    })),
    // 2.5.2 定频参数
    fixedRows: [
      { signal: 'IFF', freq: '1 030 MHz(询问) / 1 090 MHz(应答)', count: 128, dwell: '持续', range: '1 028 ~ 1 092 MHz', stage: EM_STAGES[1] },
      { signal: 'TACAN', freq: '1 062 MHz', count: 96, dwell: '持续', range: '1 058 ~ 1 068 MHz', stage: EM_STAGES[2] },
      { signal: '卫星通信', freq: '上行 7.9 GHz(估)', count: 42, dwell: '中位 21 分 48 秒', range: '7.8 ~ 8.0 GHz(宽带,估)', stage: EM_STAGES[4] },
      { signal: 'IFF', freq: '1 062 MHz(备用)', count: 34, dwell: '持续', range: '—', stage: EM_STAGES[6] },
    ],
    // 2.5.2 跳频参数(仅有已观测参数,不还原完整跳频序列)
    hopRows: [
      { signal: 'Link16', freqSet: '969 ~ 1 206 MHz(Link16 频点集)', hopSet: 32, hopRate: '参数未观测', dwell: '12 ms(估)', count: 158 },
      { signal: 'TTNT', freqSet: '辅助频段宽带跳频(集合未观测)', hopSet: 48, hopRate: '参数未观测', dwell: '—', count: 84 },
      { signal: 'Link16', freqSet: '1 045 ~ 1 155 MHz(子集)', hopSet: 16, hopRate: '参数未观测', dwell: '8 ms(估)', count: 46 },
    ],
    // 2.5.3 通信信号变化(同一通信目标内的信号顺序)
    changes: [
      { target: 'CT-262031', signal: 'IFF 定频', change: '出现', time: '2026-08-12 08:36', stage: EM_STAGES[1], pos: EM_POS_LEVELS.located, prev: '—' },
      { target: 'CT-262031', signal: 'Link16 跳频', change: 'IFF → Link16', time: '2026-08-12 09:52', stage: EM_STAGES[4], pos: EM_POS_LEVELS.located, prev: 'IFF 定频' },
      { target: 'CT-262035', signal: 'Link16 跳频', change: '消失(停止截获)', time: '2026-08-12 12:38', stage: EM_STAGES[5], pos: EM_POS_LEVELS.located, prev: 'Link16 跳频' },
      { target: 'CT-262042', signal: 'TACAN 定频', change: '持续 74 分钟', time: '2026-08-27 13:55', stage: EM_STAGES[4], pos: EM_POS_LEVELS.segment, prev: 'IFF 定频' },
      { target: 'CT-262046', signal: 'TTNT 跳频', change: '出现,持续 36 分钟', time: '2026-09-05 10:02', stage: EM_STAGES[4], pos: EM_POS_LEVELS.segment, prev: 'Link16 跳频' },
      { target: 'CT-262039', signal: '卫星通信 定频', change: '传输体制变化:定频 → 跳频', time: '2026-09-12 15:24', stage: EM_STAGES[2], pos: EM_POS_LEVELS.object, prev: '定频(243.0 MHz)' },
    ],
    // 2.5.1 不同目标分类的用频情况
    byType: TARGET_TYPES.slice(0, 6).map((tp, i) => ({
      type: tp,
      mainSignals: COMM_SIGNAL_TYPES.slice(i % 2, (i % 2) + 2).join(' / '),
      fixedRatio: `${68 - i * 6}%`,
      hopRatio: `${32 + i * 6}%`,
      mainFreq: i % 2 ? '969 ~ 1 206 MHz(跳频)' : '1 030 / 1 062 MHz(定频)',
      targets: 1 + ((i * 2) % 4),
    })),
  }

  // ---------- 2.6 轨迹与电磁活动关联 ----------
  const trackLink = {
    // 2.6.1 单条轨迹电磁过程(一条融合轨迹上的电磁状态事件)
    track: {
      trackId: 'TR-260814-1',
      targetId: 'FT-260814',
      model: 'F-16V Block 70/72',
      start: '2026-08-12 08:12',
      end: '2026-08-12 13:47',
      duration: '5 小时 35 分',
      radarEmitter: 'RE-261021',
      commTarget: 'CT-262031',
      profile: {
        labels: Array.from({ length: 24 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`),
        alt: [0, 1800, 4200, 6600, 8400, 9600, 10400, 10800, 11000, 10900, 11000, 8600, 8200, 8400, 8200, 8000, 8200, 8400, 10200, 10800, 9600, 6200, 3000, 0],
      },
      events: [
        { time: '08:36', kind: '通信', object: 'CT-262031', detail: 'IFF 定频 1 030 MHz 出现', stage: EM_STAGES[1], pos: EM_POS_LEVELS.located },
        { time: '08:52', kind: '雷达', object: 'RE-261021', detail: '首次截获:搜索模式 · RF 9.42 GHz · PRI 46 μs · PW 0.78 μs', stage: EM_STAGES[2], pos: EM_POS_LEVELS.located },
        { time: '09:34', kind: '雷达', object: 'RE-261021', detail: '模式转换:搜索 → 边扫描边跟踪 · PRI 46→30 μs', stage: EM_STAGES[3], pos: EM_POS_LEVELS.located },
        { time: '09:52', kind: '通信', object: 'CT-262031', detail: '信号变化:IFF → Link16 跳频(969~1 206 MHz · 32 频点)', stage: EM_STAGES[4], pos: EM_POS_LEVELS.located },
        { time: '10:26', kind: '雷达', object: 'RE-261021', detail: '模式转换:边扫描边跟踪 → 跟踪 · RF 9.86→9.94 GHz', stage: EM_STAGES[4], pos: EM_POS_LEVELS.segment },
        { time: '11:40', kind: '通信', object: 'CT-262042', detail: 'TACAN 定频 1 062 MHz 持续中(仅时间可对应)', stage: EM_STAGES[4], pos: EM_POS_LEVELS.segment },
        { time: '12:38', kind: '通信', object: 'CT-262035', detail: 'Link16 消失(停止截获,不判定为通信中断)', stage: EM_STAGES[5], pos: EM_POS_LEVELS.located },
        { time: '12:42', kind: '雷达', object: 'RE-261021', detail: '模式转换:跟踪 → 搜索 · PRI 18→52 μs', stage: EM_STAGES[5], pos: EM_POS_LEVELS.segment },
        { time: '13:14', kind: '雷达', object: 'RE-261026', detail: '最后截获后无后续状态记录', stage: EM_STAGES[6], pos: EM_POS_LEVELS.object },
      ],
    },
    // 2.6.2 航线阶段电磁活动
    stages: EM_STAGES,
    stageRadar: [4, 62, 148, 187, 342, 121, 88],
    stageComm: [0, 38, 92, 134, 236, 76, 58],
    stageRows: EM_STAGES.map((s, i) => ({
      stage: s,
      radar: ['无状态记录', '搜索(首次截获)', '搜索', '搜索 → 边扫描边跟踪', '跟踪 / 边扫描边跟踪', '边扫描边跟踪 → 搜索', '搜索'][i],
      comm: ['无状态记录', 'IFF 定频', 'TACAN 定频', 'Link16 出现', 'Link16 + TTNT', 'Link16 消失', 'IFF / TACAN 定频'][i],
      rf: ['—', '9.42 ~ 9.58 GHz', '9.12 ~ 9.46 GHz', '9.30 ~ 9.74 GHz', '9.62 ~ 9.94 GHz', '9.44 ~ 9.82 GHz', '9.28 ~ 9.66 GHz'][i],
      freq: ['—', '1 030 MHz', '1 062 MHz', '969 ~ 1 206 MHz', '969 ~ 1 206 MHz · TTNT', '—', '1 030 / 1 062 MHz'][i],
      evidence: ['—', '66 条', '240 条', '321 条', '578 条', '197 条', '146 条'][i],
    })),
    // 2.6.2 航线关键点附近的模式与信号变化
    keyPointRows: [
      { point: 'KP1 离场转向点', stage: EM_STAGES[1], radar: '搜索 · RF 9.42 GHz', comm: 'IFF 定频出现', change: '雷达首次截获', pos: EM_POS_LEVELS.located },
      { point: 'KP2 航路转向点', stage: EM_STAGES[2], radar: '搜索 · PRI 46→38 μs', comm: 'TACAN 定频持续', change: 'PRI 参数调整', pos: EM_POS_LEVELS.located },
      { point: 'KP3 高度调整点', stage: EM_STAGES[3], radar: '搜索 → 边扫描边跟踪', comm: 'Link16 跳频出现', change: '模式与信号同时变化', pos: EM_POS_LEVELS.located },
      { point: '区域进入点', stage: EM_STAGES[4], radar: '跟踪 · RF 9.86→9.94 GHz', comm: 'Link16 持续', change: '进入跟踪模式', pos: EM_POS_LEVELS.segment },
      { point: '区域离开点', stage: EM_STAGES[5], radar: '跟踪 → 搜索', comm: 'Link16 消失', change: '模式回落与信号消失', pos: EM_POS_LEVELS.segment },
    ],
    // 2.6.3 位置关联边界统计
    posStats: [
      { level: EM_POS_LEVELS.located, count: 417, desc: '具有可靠业务时间且能关联到同一融合目标轨迹,已映射到轨迹位置' },
      { level: EM_POS_LEVELS.segment, count: 804, desc: '只有时间范围可对应,仅关联到轨迹时间段或航线段,不生成精确变化位置' },
      { level: EM_POS_LEVELS.object, count: 66, desc: '对象关系不明确,仅在来源对象档案中展示,不进入轨迹关联' },
    ],
  }

  // ---------- 2.7 区域频率活动 ----------
  const areaFreqRows = [
    { freq: '8.5 ~ 9.6 GHz', kind: '雷达 RF (AN/APG-83/68)', type: 'radar', obs: 214, emitters: 'RE-261021 / RE-261026', comms: '—', targets: 'F-16V / F-16CJ', first: '2026-04-06', last: '2026-09-28', trend: '上升' },
    { freq: '9.3 ~ 9.9 GHz', kind: '雷达 RF (AN/APQ-159/APG-66)', type: 'radar', obs: 186, emitters: 'RE-261023 / RE-261029', comms: '—', targets: 'F-5E 虎II / 幻影 F1CH', first: '2026-04-11', last: '2026-09-30', trend: '平稳' },
    { freq: '2.8 ~ 6.4 GHz', kind: '预警/干扰 RF (AN/ALR-46)', type: 'radar', obs: 142, emitters: 'RE-261022 / RE-261027', comms: '—', targets: '湾流 G550 / 20F-ECM', first: '2026-04-18', last: '2026-09-26', trend: '上升' },
    { freq: '1 030 MHz', kind: 'IFF 应答(定频)', type: 'comm', obs: 96, emitters: '—', comms: 'CT-262031 / CT-262035', targets: '战斗机 / 预警机', first: '2026-04-02', last: '2026-09-27', trend: '平稳' },
    { freq: '1 062 MHz', kind: 'TACAN 导航(定频)', type: 'comm', obs: 71, emitters: '—', comms: 'CT-262037', targets: '加油机 / 运输机', first: '2026-05-04', last: '2026-09-25', trend: '下降' },
    { freq: '969 ~ 1 206 MHz', kind: '通信跳频(Link16)', type: 'comm', obs: 158, emitters: '—', comms: 'CT-262031 / CT-262042 / CT-262046', targets: '战斗机 / 预警机 / 无人机', first: '2026-04-08', last: '2026-09-29', trend: '上升' },
    { freq: '243.0 MHz', kind: '通信定频(应急)', type: 'comm', obs: 34, emitters: '—', comms: 'CT-262039', targets: '运输机', first: '2026-06-13', last: '2026-09-12', trend: '平稳' },
    { freq: '7.8 ~ 8.0 GHz', kind: '卫星通信(宽带,估)', type: 'comm', obs: 42, emitters: '—', comms: 'CT-262046', targets: '侦察机', first: '2026-04-22', last: '2026-09-20', trend: '上升' },
  ]
  const periods = ['4 月', '5 月', '6 月', '7 月', '8 月', '9 月']
  const areaFreq = {
    scope: area ? `${area.name} 范围内实际观测到的雷达与通信频率` : '当前空间条件范围内实际观测到的雷达与通信频率',
    rows: areaFreqRows,
    totals: { radarFreq: 542, commFreq: 401, total: 943, bands: 8 },
    matrix: {
      periods,
      freqs: areaFreqRows.map((x) => x.freq),
      data: areaFreqRows.map((row, fi) =>
        periods.map((_, pi) => Math.round((row.obs / 6) * (0.7 + r() * 0.5) * (fi >= 5 && pi >= 3 ? 1.35 : 1)))
      ),
    },    // 不同时间段的频率变化(季度对比)
    periodCompare: {
      labels: ['二季度(4-6 月)', '三季度(7-9 月)'],
      radar: [512, 570],
      comm: [348, 448],
      newFreqs: '三季度新观测到 7.8 ~ 8.0 GHz(卫星通信)与 243.0 MHz(应急定频)',
    },
  }

  // ---------- 2.8 来源对象与状态明细 ----------
  const sourceDetail = [
    ...RADAR_EMITTERS.slice(0, 8).map((e, i) => ({
      kind: '雷达辐射源',
      objectType: 'radar',
      id: e.id,
      name: e.name,
      owner: e.owner,
      ownerModel: e.ownerModel,
      radarType: RADAR_TYPES[i % RADAR_TYPES.length],
      detail: `模式 ${e.modes.map((m) => m.name).join(' / ')}`,
      param: `RF ${e.modes[0].rf[0]} ~ ${e.modes[0].rf[1]} GHz · PRI ${e.modes[0].pri[0]} ~ ${e.modes[0].pri[1]} μs · PW ${e.modes[0].pw[0]} ~ ${e.modes[0].pw[1]} μs`,
      time: e.firstSeen.slice(0, 16),
      last: e.lastSeen.slice(0, 16),
      states: 42 + ((i * 17) % 120),
      pos: i % 3 === 0 ? EM_POS_LEVELS.located : EM_POS_LEVELS.segment,
      source: '电子侦察截获',
    })),
    ...COMM_TARGETS.slice(0, 8).map((c, i) => ({
      kind: '通信目标',
      objectType: 'comm',
      id: c.id,
      name: c.name,
      owner: c.owner,
      ownerModel: c.ownerModel,
      radarType: c.device,
      detail: c.signals.map((s) => `${s.type}(${s.mode})`).join(' / '),
      param: c.signals[0].freq,
      time: c.firstSeen.slice(0, 16),
      last: c.lastSeen.slice(0, 16),
      states: 26 + ((i * 13) % 90),
      pos: i % 2 === 0 ? EM_POS_LEVELS.segment : EM_POS_LEVELS.located,
      source: '通信侦察截获',
    })),
    ...RADAR_EMITTERS.slice(8, 11).map((e, i) => ({
      kind: '融合轨迹',
      objectType: 'target',
      id: `TR-2608${20 + i}`,
      name: `连续融合轨迹 ${20 + i}`,
      owner: e.owner,
      ownerModel: e.ownerModel,
      radarType: '—',
      detail: `关联雷达 ${e.id} · 关联通信 ${COMM_TARGETS[i].id}`,
      param: `轨迹点 168 个 · 业务时间 ${e.firstSeen.slice(5, 10)}`,
      time: e.firstSeen.slice(0, 16),
      last: e.lastSeen.slice(0, 16),
      states: 18 + i * 7,
      pos: EM_POS_LEVELS.segment,
      source: '融合轨迹状态',
    })),
  ]

  return { overview, radar, comm, trackLink, areaFreq, sourceDetail }
}

// ================= 模块5:对象档案中的电磁活动(文档 2.1) =================
// 单个雷达辐射源档案:后台自动统计,不要求创建分析任务,结果直接进入对象档案
export function radarArchiveData(emitterId = 'RE-261021') {
  const e = RADAR_EMITTERS.find((x) => x.id === emitterId) || RADAR_EMITTERS[0]
  const r = rng(0x5a + emitterId.length * 11 + emitterId.charCodeAt(7))
  const ri = (min, max) => min + Math.floor(r() * (max - min + 1))
  const hour = hourDistWithPeaks(0x5b, 0.45, [[10, 100, 8]], false)
  const owner = targetById(e.owner) || TARGETS[0]
  const modes = e.modes.map((m, i) => ({
    mode: m.name,
    count: m.count,
    totalHours: `${(m.count * m.avgMin / 60).toFixed(1)} 小时`,
    median: `${m.avgMin} 分钟`,
    rf: `${m.rf[0]} ~ ${m.rf[1]} GHz`,
    pri: `${m.pri[0]} ~ ${m.pri[1]} μs`,
    pw: `${m.pw[0]} ~ ${m.pw[1]} μs`,
    // 特征参数(ELINT):扫描方式/周期、波束驻留、PRI 类型、脉内调制
    scan: m.scan,
    scanPeriod: m.scanPeriod,
    dwell: m.dwellMs,
    priType: m.priType,
    intraMod: m.intraMod,
    share: `${Math.round((m.count / e.modes.reduce((s, x) => s + x.count, 0)) * 100)}%`,
    stage: EM_STAGES[2 + (i % 4)],
  }))
  return {
    emitter: e,
    owner,
    radarType: RADAR_TYPES[emitterId.charCodeAt(7) % RADAR_TYPES.length],
    band: e.band,
    firstSeen: e.firstSeen,
    lastSeen: e.lastSeen,
    stateCount: 268 + ri(0, 200),
    activityDays: 42 + ri(0, 60),
    hour,
    modes,
    // 工作模式变化过程和转换顺序
    transitions: [
      { seq: 1, from: '搜索', to: '边扫描边跟踪', count: 28, gap: '6 分 12 秒', stage: EM_STAGES[3] },
      { seq: 2, from: '边扫描边跟踪', to: '跟踪', count: 19, gap: '5 分 04 秒', stage: EM_STAGES[4] },
      { seq: 3, from: '跟踪', to: '搜索', count: 16, gap: '18 分 26 秒', stage: EM_STAGES[5] },
    ],
    // RF / PRI / PW 参数及变化范围
    paramSummary: [
      { param: 'RF', range: `${modes[0].rf}`, spread: '0.62 GHz', trend: '缓慢上移' },
      { param: 'PRI', range: `${modes[0].pri}`, spread: '52 μs', trend: '跟踪段明显下降' },
      { param: 'PW', range: `${modes[0].pw}`, spread: '0.44 μs', trend: '平稳' },
      { param: 'PRI 类型', range: modes.map((m) => m.priType).filter((v, i, a) => a.indexOf(v) === i).join(' / '), spread: '—', trend: '搜索段参差、跟踪段固定' },
      { param: '脉内调制', range: modes.map((m) => m.intraMod).filter((v, i, a) => a.indexOf(v) === i).join(' / '), spread: '—', trend: '—' },
    ],
    // 模式与参数变化对应的轨迹阶段 / 可靠定位位置
    stageLink: [
      { stage: EM_STAGES[1], mode: '搜索', change: '首次截获', time: '2026-04-06 08:52', pos: EM_POS_LEVELS.located },
      { stage: EM_STAGES[3], mode: '搜索 → 边扫描边跟踪', change: 'PRI 46→30 μs', time: '2026-08-12 09:34', pos: EM_POS_LEVELS.located },
      { stage: EM_STAGES[4], mode: '跟踪', change: 'RF 9.86→9.94 GHz', time: '2026-08-12 10:26', pos: EM_POS_LEVELS.segment },
      { stage: EM_STAGES[5], mode: '跟踪 → 搜索', change: '模式回落', time: '2026-08-12 12:42', pos: EM_POS_LEVELS.segment },
    ],
    areas: ['任务区域A1', '任务区域A2', '不限(航路)'],
    routes: ['RT-01 卡萨布兰卡—A1 航线', 'RT-07 A1—卡萨布兰卡 返航航线'],
    tracks: 37,
    note: '本页展示系统实际截获到的雷达活动。没有截获到雷达信号,不能直接判断雷达没有工作,也不形成“开关机状态”。',
  }
}

// 单个通信目标及信号档案(文档 2.1.2)
export function commArchiveData(commId = 'CT-262031') {
  const c = COMM_TARGETS.find((x) => x.id === commId) || COMM_TARGETS[0]
  const owner = targetById(c.owner) || TARGETS[0]
  const total = c.signals.reduce((s, x) => s + x.count, 0)
  return {
    comm: c,
    owner,
    device: c.device,
    firstSeen: c.firstSeen,
    lastSeen: c.lastSeen,
    stateCount: total,
    signals: c.signals.map((s, i) => ({
      signal: s.type,
      mode: s.mode,
      freq: s.freq,
      hopSet: s.hopSet ?? '—',
      count: s.count,
      share: `${Math.round((s.count / total) * 100)}%`,
      totalHours: `${(s.count * (0.4 + i * 0.12)).toFixed(1)} 小时`,
      dwell: s.hopSet ? '12 ms(估)' : '持续',
      hopRate: s.hopSet ? '参数未观测' : '—',
      stage: EM_STAGES[(1 + i) % EM_STAGES.length],
    })),
    // 信号出现、消失和变化顺序
    changes: c.signals.map((s, i) => ({
      seq: i + 1,
      signal: s.type,
      change: i === 0 ? '出现' : `${c.signals[i - 1].type} → ${s.type}`,
      time: ts(4 + i, 6 + i * 3, 8 + i, 12 * i),
      stage: EM_STAGES[(1 + i) % EM_STAGES.length],
      pos: i % 3 === 0 ? EM_POS_LEVELS.located : EM_POS_LEVELS.segment,
    })),
    // 传输体制变化与持续时间
    regime: [
      { regime: '定频传输', signals: 'IFF / TACAN', duration: '中位 37 分 42 秒', count: 224, stage: EM_STAGES[1] },
      { regime: '跳频传输', signals: 'Link16 / TTNT', duration: '中位 41 分 36 秒', count: 242, stage: EM_STAGES[4] },
    ],
    areas: ['任务区域A1', '任务区域B1', '不限(航路)'],
    routes: ['RT-01 卡萨布兰卡—A1 航线', 'RT-03 乌季达—B1 航线'],
    freqRange: '243.0 MHz ~ 1 206 MHz',
    note: '通信网成员构成、成员共现和网络变化由“通信组网分析”负责,本档案不重复分析。',
  }
}

// 融合目标档案中的电磁活动(文档 2.1.3):按业务时间组织轨迹与电磁状态
export function targetEmArchiveData(targetId = 'FT-260814') {
  const target = targetById(targetId) || TARGETS[14]
  const emitter = RADAR_EMITTERS.find((e) => e.owner === target.id) || RADAR_EMITTERS[0]
  const comm = COMM_TARGETS.find((c) => c.owner === target.id) || COMM_TARGETS[0]
  const rows = [
    { seq: 1, time: '2026-08-12 08:12', stage: EM_STAGES[1], kind: '轨迹', object: `轨迹 TR-260814-1`, detail: '起飞离场,ADS-B 起飞事件支持', pos: EM_POS_LEVELS.located },
    { seq: 2, time: '2026-08-12 08:36', stage: EM_STAGES[1], kind: '通信', object: comm.id, detail: `${comm.signals[0]?.type || 'IFF'} 定频出现`, pos: EM_POS_LEVELS.located },
    { seq: 3, time: '2026-08-12 08:52', stage: EM_STAGES[2], kind: '雷达', object: emitter.id, detail: `${emitter.modes[0].name}模式 · RF ${emitter.modes[0].rf[0]} GHz`, pos: EM_POS_LEVELS.located },
    { seq: 4, time: '2026-08-12 09:34', stage: EM_STAGES[3], kind: '雷达', object: emitter.id, detail: '模式转换:搜索 → 边扫描边跟踪', pos: EM_POS_LEVELS.located },
    { seq: 5, time: '2026-08-12 09:52', stage: EM_STAGES[4], kind: '通信', object: comm.id, detail: 'Link16 跳频出现(969 ~ 1 206 MHz)', pos: EM_POS_LEVELS.located },
    { seq: 6, time: '2026-08-12 10:26', stage: EM_STAGES[4], kind: '雷达', object: emitter.id, detail: '模式转换:边扫描边跟踪 → 跟踪', pos: EM_POS_LEVELS.segment },
    { seq: 7, time: '2026-08-12 12:38', stage: EM_STAGES[5], kind: '通信', object: comm.id, detail: 'Link16 消失(停止截获)', pos: EM_POS_LEVELS.located },
    { seq: 8, time: '2026-08-12 13:47', stage: EM_STAGES[6], kind: '轨迹', object: '轨迹 TR-260814-1', detail: '进场降落,ADS-B 降落事件支持', pos: EM_POS_LEVELS.located },
  ]
  return {
    target,
    emitterId: emitter.id,
    commId: comm.id,
    rows,
    summary: [
      { item: '关联融合轨迹', value: '3 条(其中 1 条完整)' },
      { item: '关联雷达辐射源', value: `${emitter.id}(${emitter.modes.length} 种模式)` },
      { item: '关联通信目标', value: `${comm.id}(${comm.signals.length} 类信号)` },
      { item: '可定位变化位置', value: `5 处(共 ${rows.length} 条状态)` },
      { item: '关联区域', value: '任务区域A1' },
      { item: '关联航线', value: 'RT-01 / RT-07' },
    ],
    note: '电磁状态只有时间、没有可靠位置时,只关联到轨迹时间段,不在 GIS 中生成虚假的精确变化位置。',
  }
}

// ================= 模块6:通信组网情况 =================
// 文档第 6 章:本模块只描述数据中实际记录的“同网成员观测”。
// 数据表达:源数据 original_comm_net 的 networkNo / targetNo(分号分隔)/ interceptTime / id;
// 一条记录拆分为多条“通信目标 ──属于──→ 通信网 (observed_at = interceptTime)”关系。
// 查询条件(开始时间、结束时间、通信网编号、通信目标编号)在本函数内一次性生效,
// 所有页签共用同一份筛选结果,避免“筛选后卡片变了、表格没变”的口径不一致。
export function commNetData(filters = {}) {
  const { start = '', end = '', netId = '', targetId = '' } = filters

  // ---------- 1. 条件筛选:从源记录出发,拆分为成员关系 ----------
  // 每条合格记录 → 一条组网观测记录;netId 命中则整条记录保留(查看该网全部观测),
  // targetId 命中则只保留“该目标出现”的记录。
  const records = []
  COMM_NETS.forEach((net) => {
    if (netId && net.id !== netId) return
    net.records.forEach((rec) => {
      if (start && rec.time < start) return
      if (end && rec.time > end) return
      if (targetId && !rec.members.includes(targetId)) return
      records.push({
        rid: rec.rid,
        net: net.id,
        netName: net.name,
        time: rec.time,
        members: rec.members,
        rawTargetNo: rec.members.join(';'),
        memberCount: rec.members.length,
        source: 'original_comm_net',
      })
    })
  })
  records.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0))

  // ---------- 2. 按当前筛选范围重算每个通信网的统计 ----------
  // 概览必须与筛选结果一致:未过滤时等于全域统计,过滤后只统计命中的记录。
  const nets = COMM_NETS.filter((net) => !netId || net.id === netId).map((net) => {
    const own = records.filter((rec) => rec.net === net.id)
    const allMembers = [...new Set(own.flatMap((rec) => rec.members))]
    // 保留全域成员顺序,便于跨网比较时编号稳定
    const ordered = net.allMembers.filter((m) => allMembers.includes(m))
    return {
      id: net.id,
      name: net.name,
      obsCount: own.length,
      firstObs: own.length ? own[0].time : '—',
      lastObs: own.length ? own[own.length - 1].time : '—',
      memberCount: ordered.length,
      allMembers: ordered,
      avgMembers: own.length ? +(own.reduce((s, rec) => s + rec.members.length, 0) / own.length).toFixed(1) : 0,
      maxMembers: own.length ? Math.max(...own.map((rec) => rec.members.length)) : 0,
      records: own,
    }
  }).filter((net) => net.obsCount > 0)

  const allObsMembers = [...new Set(records.flatMap((rec) => rec.members))]
  const overview = {
    netCount: nets.length,
    recordCount: records.length,
    targetCount: allObsMembers.length,
    avgMembers: records.length ? +(records.reduce((s, rec) => s + rec.members.length, 0) / records.length).toFixed(1) : 0,
    maxMembers: records.length ? Math.max(...records.map((rec) => rec.members.length)) : 0,
    firstObs: records.length ? records[0].time : '—',
    lastObs: records.length ? records[records.length - 1].time : '—',
    note: '首次/最后观测时间仅表示数据中的观测范围,不解释为通信网建立和解散时间',
  }

  const netByIdInScope = (id) => nets.find((n) => n.id === id) || nets[0]

  // ---------- 3. 成员构成(3.3):按观测时间对比相邻记录 ----------
  const composition = (targetNetId) => {
    const net = netByIdInScope(targetNetId)
    if (!net) return []
    return net.records.map((rec, i) => {
      const prev = i > 0 ? net.records[i - 1].members : null
      const common = prev ? rec.members.filter((m) => prev.includes(m)) : []
      const added = prev ? rec.members.filter((m) => !prev.includes(m)) : []
      const removed = prev ? prev.filter((m) => !rec.members.includes(m)) : []
      const union = prev ? [...new Set([...prev, ...rec.members])] : []
      return {
        rid: rec.rid,
        time: rec.time,
        count: rec.members.length,
        prevCount: prev ? prev.length : null,
        members: rec.members.join(' ; '),
        // 首条记录没有前一次观测,统一用“—”占位,不使用“加入/退出”表述
        common: prev ? common.join(' ; ') || '无' : '—',
        commonCount: prev ? common.length : null,
        added: prev ? added.join(' ; ') || '无' : '—',
        addedCount: prev ? added.length : null,
        removed: prev ? removed.join(' ; ') || '无' : '—',
        removedCount: prev ? removed.length : null,
        // 集合重合程度(Jaccard):两次观测的成员集合相似度
        similarity: prev && union.length ? `${Math.round((common.length / union.length) * 100)}%` : '—',
      }
    })
  }

  // ---------- 4. 成员出现频次(3.4) ----------
  const memberFreq = (targetNetId) => {
    const net = netByIdInScope(targetNetId)
    if (!net) return []
    return net.allMembers
      .map((m) => {
        const own = net.records.filter((rec) => rec.members.includes(m))
        const co = {}
        own.forEach((rec) => rec.members.filter((x) => x !== m).forEach((x) => (co[x] = (co[x] || 0) + 1)))
        const top = Object.entries(co).sort((a, b) => b[1] - a[1])[0]
        const ratio = net.records.length ? own.length / net.records.length : 0
        return {
          member: m,
          count: own.length,
          ratio: `${Math.round(ratio * 100)}%`,
          ratioValue: ratio,
          first: own.length ? own[0].time : '—',
          last: own.length ? own[own.length - 1].time : '—',
          // “高频成员”只表示出现频繁,不能称为核心成员、固定成员或指挥节点
          high: ratio >= 0.7 ? '高频成员' : '—',
          coWith: top ? `${top[0]} ×${top[1]}` : '—',
        }
      })
      .sort((a, b) => b.count - a.count || (a.member < b.member ? -1 : 1))
  }

  // ---------- 5. 同网成员共现(3.5) ----------
  // 归一化口径:绝对次数之外给 P(B|A)(共现/成员A出现)、lift(相对随机共现的偏离)、
  // 以及成员对 Jaccard(与相邻对比同一口径),避免高频-高频对单纯霸榜
  const coOccur = (targetNetId, limit = 10) => {
    const net = netByIdInScope(targetNetId)
    if (!net) return []
    const freq = {}
    net.records.forEach((rec) => rec.members.forEach((m) => (freq[m] = (freq[m] || 0) + 1)))
    const total = net.records.length
    const pairs = {}
    net.records.forEach((rec) => {
      for (let i = 0; i < rec.members.length; i++) {
        for (let j = i + 1; j < rec.members.length; j++) {
          const key = [rec.members[i], rec.members[j]].sort().join(' + ')
          pairs[key] = pairs[key] || { count: 0, first: rec.time, last: rec.time }
          pairs[key].count += 1
          if (rec.time < pairs[key].first) pairs[key].first = rec.time
          if (rec.time > pairs[key].last) pairs[key].last = rec.time
        }
      }
    })
    return Object.entries(pairs)
      .map(([pair, v]) => {
        const [ma, mb] = pair.split(' + ')
        const condA = v.count / freq[ma]
        const condB = v.count / freq[mb]
        const lift = total ? (v.count * total) / (freq[ma] * freq[mb]) : 0
        const jaccard = v.count / (freq[ma] + freq[mb] - v.count)
        return { pair, ...v, net: net.id, condAB: `${Math.round(Math.min(condA, condB) * 100)}%`, lift: +lift.toFixed(2), jaccard: `${Math.round(jaccard * 100)}%` }
      })
      .sort((a, b) => b.count - a.count || (a.pair < b.pair ? -1 : 1))
      .slice(0, limit)
  }

  // ---------- 6. 通信网成员重合(3.7) ----------
  const overlap = {
    labels: nets.map((n) => n.id),
    data: nets.map((a) =>
      nets.map((b) => (a.id === b.id ? null : a.allMembers.filter((m) => b.allMembers.includes(m)).length))
    ),
    max: 1,
    rows: [],
  }
  const overlapRows = []
  nets.forEach((a, i) => {
    nets.forEach((b, j) => {
      if (i >= j) return
      const common = a.allMembers.filter((m) => b.allMembers.includes(m))
      if (!common.length) return
      // 重合比例 = 共同成员 / 两个网成员集合的并集(对称口径,不偏向成员较少的网)
      const union = [...new Set([...a.allMembers, ...b.allMembers])]
      // 重合时间范围 = 两网观测窗口的交集(共同成员存续的近似区间),不能机械拼接 first~last
      const from = a.firstObs > b.firstObs ? a.firstObs : b.firstObs
      const to = a.lastObs < b.lastObs ? a.lastObs : b.lastObs
      overlapRows.push({
        netA: a.id,
        netB: b.id,
        commonCount: common.length,
        common: common.join(' ; '),
        ratio: `${Math.round((common.length / union.length) * 100)}%`,
        ratioValue: common.length / union.length,
        period: `${from.slice(0, 10)} ~ ${to.slice(0, 10)}`,
        records: a.obsCount + b.obsCount,
      })
    })
  })
  overlapRows.sort((a, b) => b.ratioValue - a.ratioValue)
  overlap.rows = overlapRows
  overlap.max = Math.max(1, ...nets.flatMap((a) => nets.map((b) => (a.id === b.id ? 0 : a.allMembers.filter((m) => b.allMembers.includes(m)).length))))

  // ---------- 7. 通信目标组网情况(3.8 / 第 7 节) ----------
  const targetHistory = (ctId) => {
    const rows = []
    nets.forEach((n) => {
      n.records.forEach((rec) => {
        if (!rec.members.includes(ctId)) return
        rows.push({
          net: n.id,
          rid: rec.rid,
          time: rec.time,
          count: rec.members.length,
          coMembers: rec.members.filter((m) => m !== ctId).join(' ; ') || '—',
        })
      })
    })
    return rows.sort((a, b) => (a.time < b.time ? 1 : -1))
  }

  // 目标在各网的观测次数汇总,以及“同一时间是否被记录在多个通信网中”
  const targetSummary = (ctId) => {
    const rows = targetHistory(ctId)
    const byNet = {}
    rows.forEach((row) => {
      byNet[row.net] = byNet[row.net] || { net: row.net, count: 0, first: row.time, last: row.time }
      byNet[row.net].count += 1
      if (row.time < byNet[row.net].first) byNet[row.net].first = row.time
      if (row.time > byNet[row.net].last) byNet[row.net].last = row.time
    })
    // 同一时间被记录在多个通信网中:按观测时间分组后统计
    const timeMap = {}
    rows.forEach((row) => (timeMap[row.time] = (timeMap[row.time] || []).concat(row.net)))
    const multiNet = Object.entries(timeMap)
      .filter(([, list]) => list.length > 1)
      .map(([time, list]) => ({ time, nets: list }))
    // 高频同网成员:与该目标共同出现次数最多的其他目标
    const co = {}
    rows.forEach((row) => {
      row.coMembers.split(' ; ').filter((m) => m && m !== '—').forEach((m) => (co[m] = (co[m] || 0) + 1))
    })
    const coTop = Object.entries(co)
      .map(([member, count]) => ({ member, count }))
      .sort((a, b) => b.count - a.count || (a.member < b.member ? -1 : 1))
      .slice(0, 6)
    return {
      nets: Object.values(byNet).sort((a, b) => (a.net < b.net ? -1 : 1)),
      rows,
      netCount: Object.keys(byNet).length,
      recordCount: rows.length,
      first: rows.length ? rows[rows.length - 1].time : '—',
      last: rows.length ? rows[0].time : '—',
      multiNet,
      coTop,
    }
  }

  // ---------- 8. GIS 成员位置(3.9) ----------
  // 仅当通信目标在组网观测时间附近具有可靠位置时才可上图。原型用“是否具备可靠位置”
  // 显式标注该口径:不具备的成员只进入列表,不强行映射其他时间的位置。
  const memberPositions = (targetNetId) => {
    const net = netByIdInScope(targetNetId)
    if (!net) return []
    const r = rng(0x66)
    const center = [-10.7 + r() * 2.4, 26.4 + r() * 3.2]
    const total = net.allMembers.length || 1
    return net.allMembers.map((m, i) => {
      // 中心成员相对集中、关联成员在外围,近似真实组网的分布形态
      const freq = net.records.filter((rec) => rec.members.includes(m)).length
      const radius = 0.35 + (1 - freq / (net.records.length || 1)) * 1.25
      const angle = (i / total) * Math.PI * 2
      return {
        name: m,
        lon: +(center[0] + Math.cos(angle) * radius).toFixed(2),
        lat: +(center[1] + Math.sin(angle) * radius * 0.75).toFixed(2),
        kind: 'member',
        color: freq / (net.records.length || 1) >= 0.7 ? '#aa87f5' : '#7e5cf3',
        size: freq / (net.records.length || 1) >= 0.7 ? 10 : 7,
        observedCount: freq,
        // 位置关联口径:可关联本次观测时间段 / 仅来源对象档案
        posLevel: 'segment',
      }
    })
  }

  return {
    filters: { start, end, netId, targetId },
    overview,
    nets,
    records,
    allObsMembers,
    composition,
    memberFreq,
    coOccur,
    overlap,
    targetHistory,
    targetSummary,
    memberPositions,
    netById: netByIdInScope,
  }
}

export { HOURS, MONTHS, WEEKDAYS }

// ================= 活动区域下钻结果 Mock(地图圈选/区域下钻) =================
const REGION_COUNTRIES = ['摩洛哥', '突尼斯', '利比亚', '尼日尔', '马里', '毛里塔尼亚', '西撒哈拉', '西班牙', '法国', '意大利']
const REGION_MODELS = ['F-16V Block 70/72', 'F-16CJ Blk 52', 'F-5E 虎II', '幻影 F1CH', '湾流 G550 预警机', '20F-ECM 电子干扰机', '苍鹭 TP 无人机', 'RQ-1 捕食者 XP', 'CN-235MPA 巡逻机', 'C-295M 运输机']
const REGION_ALTITUDES = ['0-999', '1000-1999', '2000-2999', '3000-3999', '4000-4999', '5000-5999', '6000-6999', '7000-7999', '8000-8999', '9000-9999']
const REGION_RADAR_MODES = ['工作模式A', '工作模式B', '工作模式C', '工作模式D', '工作模式E']
const REGION_LINK_TYPES = ['链类型A', '链类型B', '链类型C', '链类型D']
const REGION_AIRPORTS = ['梅克内斯/巴哈里', '马拉喀什/梅纳拉', '萨莱机场/拉巴特', '盖尼特拉空军基地', '拜赖希德基地']

// 字符串种子 → 稳定伪随机序列(字符码求和取模作为 mulberry32 种子)
const seedRng = (seed) => rng(String(seed).split('').reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7) >>> 0)

// 活动区域下钻结果:国家/机型/高度 Top10、时间特征-日/周/月
export function regionResultData(seed = 'default') {
  const r = seedRng(seed)
  const ri = (min, max) => min + Math.floor(r() * (max - min + 1)) // [min,max] 整数
  // 国家Top10(柱状图)
  const countries = REGION_COUNTRIES.map((name) => ({ name, value: ri(8, 60) }))
  // 机型Top10(横向条形)
  const models = REGION_MODELS.map((name) => ({ name, value: ri(30, 980) / 100 }))
  // 高度Top10(米,横向条形)
  const altitudes = REGION_ALTITUDES.slice(2, 10).map((name) => ({ name, value: ri(120, 980) / 100 }))
  // 时间特征-日:月历热力(0-20 整数,部分日期为 0)
  const calendar = {
    month: '2026-10',
    days: Array.from({ length: 31 }, (_, i) => ({ day: i + 1, count: r() < 0.18 ? 0 : ri(1, 20) })),
  }
  // 时间特征-周(雷达图)
  const week = WEEKDAYS.map((name) => ({ name, value: ri(30, 100) }))
  // 时间特征-月(柱状图,近 7 个月)
  const months = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'].map((name) => ({ name, value: ri(120, 420) }))
  // 雷达工作模式Top10(饼图)
  const radarModes = REGION_RADAR_MODES.map((name) => ({ name, value: ri(5, 40) }))
  // 通信链类型Top10(饼图)
  const linkTypes = REGION_LINK_TYPES.map((name) => ({ name, value: ri(3, 25) }))
  // 起飞机场Top10 / 降落机场Top10(表格)
  const takeoffAirports = REGION_AIRPORTS.map((name) => ({ name, value: ri(6, 30) }))
  const landingAirports = [...REGION_AIRPORTS].reverse().map((name) => ({ name, value: ri(6, 30) }))
  return { countries, models, altitudes, calendar, week, months, radarModes, linkTypes, takeoffAirports, landingAirports }
}

// =====================================================================
//  以下为「航空与港口设施 / 目标体系」分析层(对齐 2026-10-14 交流口径)
//  数据一律取自 world.js 的同一事实源(AIRPORT_FACILITIES / PORTS /
//  AIRCRAFT_PROFILES / TARGET_SYSTEM / ALL_ROUTE_CATEGORIES),
//  不写第二套统计,避免与来源页面出现两个数。
// =====================================================================

// ---------- 机场设施与任务区关系 / 转场 ----------
export function facilityData(airportId = 'AP-CMN') {
  const f = facilityById(airportId) || AIRPORT_FACILITIES[0]
  const ap = airportById(f.id) || AIRPORTS[0]
  const ops = airportOpsData(f.id)

  // 任务区关系:主关联在前,标注类型与距机场的概略距离(km)
  const distKm = (a) => Math.round(Math.hypot((a.center[0] - ap.lon) * 96, (a.center[1] - ap.lat) * 111))
  const areaRelations = f.relatedAreas.map((a, i) => {
    const area = areaById(a.id)
    const routes = ALL_ROUTE_CATEGORIES.filter((r) => (r.to === a.id || r.from === a.id) && !r.areaId)
    const inRoute = routes.find((r) => r.from === f.id)
    return {
      id: a.id,
      name: a.name,
      taskKind: a.taskKind,
      isPrimary: i === 0,
      distance: area ? distKm(area) : null,
      inRoutes: routes.length,
      inRouteName: inRoute ? inRoute.name : '—',
      targets: ops ? 0 : 0,
    }
  })
  // 统计各关联任务区的任务目标数(与目标体系同源)
  const sysAreas = TARGET_SYSTEM.flatMap((g) => g.areas)
  for (const rel of areaRelations) {
    const sys = sysAreas.find((x) => x.id === rel.id)
    rel.targets = sys ? sys.targetCount : 0
    rel.activeHours = sys ? sys.activeHours : '—'
  }

  return {
    airport: ap,
    facility: f,
    runways: f.runways,
    mainRunway: f.mainRunway,
    supportLevel: f.supportLevel,
    stationed: f.stationed,
    stationedCount: f.stationedCount,
    models: f.models,
    types: f.types,
    areaRelations,
    transfers: f.transfers,
    transferCount: f.transferCount,
    // 与机场起降模块同源的口径,便于页面并列展示而不产生第二个数
    depTargets: ops?.overview?.depTargets ?? 0,
    arrTargets: ops?.overview?.arrTargets ?? 0,
    depRoutes: ops?.depRoutes ?? [],
    arrRoutes: ops?.arrRoutes ?? [],
    sources: {
      open: ops?.overview?.adsbTracks ?? 0,
      closed: ops?.overview?.manualMarks ?? 0,
    },
  }
}

export function facilityList() {
  return AIRPORT_FACILITIES.map((f) => ({
    id: f.id,
    name: airportById(f.id)?.name || f.id,
    runwayCount: f.runwayCount,
    mainRunway: f.mainRunway,
    stationedCount: f.stationedCount,
    supportLevel: f.supportLevel,
    primaryArea: f.primaryArea,
    transferCount: f.transferCount,
    models: f.models,
  }))
}

// ---------- 港口 ----------
export function portData(portId = 'PT-CAS') {
  const p = portById(portId) || PORTS[0]
  const totalStay = p.vessels.reduce((s, v) => s + v.stayDays, 0)
  return {
    port: p,
    vessels: p.vessels,
    byKind: p.byKind,
    monthly: p.monthly,
    navalVessels: p.navalVessels,
    civilianVessels: p.vesselCount - p.navalVessels,
    avgStay: p.vesselCount ? +(totalStay / p.vesselCount).toFixed(1) : 0,
    sources: { open: p.openSource, closed: p.closedSource, both: p.bothSource },
    conclusions: [
      `本港观测到驻泊/到访船舶 ${p.vesselCount} 艘,其中军用水面舰艇 ${p.navalVessels} 艘,商船/渔船 ${p.vesselCount - p.navalVessels} 艘;`,
      `信息来源:仅开源 ${p.openSource} 艘、仅闭源 ${p.closedSource} 艘、开源与闭源共同支持 ${p.bothSource} 艘(三者互斥,合计等于船舶总数);`,
      `泊位规模 ${p.berths} 个,最大可停靠吃水 ${p.maxDraft} m,属"${p.kind}"。`,
      ...(p.relation === '友方' ? ['该港为友方设施,驻泊动态按友好协同背景解读,不生成关注告警。'] : []),
    ],
    boundary: '港口分析仅统计驻泊与到访船舶及公开泊位信息,不推断舰船具体任务与隶属关系。',
  }
}

export function portList() {
  return PORTS.map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    berths: p.berths,
    maxDraft: p.maxDraft,
    vesselCount: p.vesselCount,
    navalVessels: p.navalVessels,
    openSource: p.openSource,
    closedSource: p.closedSource,
    bothSource: p.bothSource,
    relation: p.relation || null,
    firstSeen: p.firstSeen,
    lastSeen: p.lastSeen,
  }))
}

// ---------- 飞机档案(主要任务 / 主要活动区 / 驻扎区 / 加油区) ----------
export function aircraftProfileData(targetId = 'FT-260810') {
  const p = profileById(targetId) || AIRCRAFT_PROFILES[0]
  const target = targetById(p.id)
  // 该机型的同型目标(用于档案页展示型号序列)
  const sameModel = AIRCRAFT_PROFILES.filter((x) => x.model === p.model).map((x) => ({ id: x.id, country: x.country, activityCount: x.activityCount }))
  // 主要活动区对应的任务区详情
  const mainAreaDetail = p.mainAreas.map((m) => {
    const sys = TARGET_SYSTEM.flatMap((g) => g.areas).find((x) => x.id === m.id)
    return {
      ...m,
      note: sys?.note || '—',
      areaTargets: sys?.targetCount ?? 0,
      activeHours: sys?.activeHours || '—',
      routes: sys?.routes?.filter((r) => r.kind === '任务航线').map((r) => r.name) || [],
    }
  })
  // 驻扎区对应的机场设施
  const stationDetail = {
    primary: p.station.primary
      ? { ...p.station.primary, runways: facilityById(p.station.primary.id)?.mainRunway, supportLevel: facilityById(p.station.primary.id)?.supportLevel }
      : null,
    alternate: p.station.alternate
      ? { ...p.station.alternate, runways: facilityById(p.station.alternate.id)?.mainRunway, supportLevel: facilityById(p.station.alternate.id)?.supportLevel }
      : null,
    note: p.station.note,
  }
  return {
    profile: p,
    target,
    sameModel,
    mainAreaDetail,
    stationDetail,
    refuel: p.refuel,
    mainMission: p.mainMission,
    activityCount: p.activityCount,
    conclusions: [
      `主要任务样式:${p.mainMission};`,
      `主要活动区为 ${p.mainAreas.map((m) => `${m.name}(${m.taskKind})`).join(' 与 ')},其中 ${p.mainAreas[0].name} 活动 ${p.mainAreas[0].count} 次、占比较高;`,
      `驻扎区为 ${p.station.primary?.name || '—'}${p.station.alternate ? `,备用基地 ${p.station.alternate.name}` : ''};`,
      `加油区:${p.refuel.kind}(${p.refuel.area})。`,
    ],
    boundary: '档案中的"主要活动区/驻扎区/加油区"由历史轨迹与起降标注派生,属规律性统计结论,不表示单次任务的确定安排。',
    source: p.source,
  }
}

export function aircraftProfileList() {
  return AIRCRAFT_PROFILES.map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    model: p.model,
    country: p.country,
    mainMission: p.mainMission,
    mainArea: p.mainAreas[0]?.name || '—',
    mainAreaKind: p.mainAreas[0]?.taskKind || null,
    station: p.station.primary?.name || '—',
    refuelArea: p.refuel.area,
    activityCount: p.activityCount,
    source: p.source,
    adsb: p.adsb,
  }))
}

// ---------- 目标体系分析 ----------
// 组织口径:任务区类型 → 任务区 → 任务目标 → 活动时间 → 航线 → 机场/港口
export function targetSystemData(taskKind = '') {
  const groups = taskKind ? TARGET_SYSTEM.filter((g) => g.taskKind === taskKind) : TARGET_SYSTEM
  const kindStats = TARGET_SYSTEM.map((g) => {
    const targets = new Set(g.areas.flatMap((a) => a.targets.map((t) => t.id)))
    const routes = g.areas.flatMap((a) => a.routes)
    const airports = new Set(g.areas.flatMap((a) => a.airports.map((x) => x.id)))
    return {
      taskKind: g.taskKind,
      desc: g.desc,
      areaCount: g.areas.length,
      targetCount: targets.size,
      routeCount: routes.length,
      inRouteCount: routes.filter((r) => r.kind === '入航线').length,
      taskRouteCount: routes.filter((r) => r.kind === '任务航线').length,
      outRouteCount: routes.filter((r) => r.kind === '出航线').length,
      airportCount: airports.size,
      activityCount: g.areas.reduce((s, a) => s + a.activityCount, 0),
    }
  })
  const totals = {
    taskKinds: TARGET_SYSTEM.length,
    areas: TASK_AREAS.length,
    targets: new Set(TARGET_SYSTEM.flatMap((g) => g.areas.flatMap((a) => a.targets.map((t) => t.id)))).size,
    airports: new Set(TARGET_SYSTEM.flatMap((g) => g.areas.flatMap((a) => a.airports.map((x) => x.id)))).size,
    ports: PORTS.length,
    routes: ALL_ROUTE_CATEGORIES.length,
  }
  return { groups, kindStats, totals }
}

// 目标体系下钻:某任务区 → 目标 / 航线 / 机场 / 活动时间
export function targetSystemArea(areaId = 'TA-A1') {
  const area = areaById(areaId)
  const sys = TARGET_SYSTEM.flatMap((g) => g.areas).find((a) => a.id === areaId)
  const profiles = sys ? sys.targets.map((t) => profileById(t.id)).filter(Boolean) : []
  const airports = sys ? sys.airports.map((a) => ({ ...a, facility: facilityById(a.id) })) : []
  const ports = PORTS.map((p) => ({
    id: p.id,
    name: p.name,
    distance: Math.round(Math.hypot((p.lon - (area?.center[0] ?? 0)) * 96, (p.lat - (area?.center[1] ?? 0)) * 111)),
    vesselCount: p.vesselCount,
  })).sort((a, b) => a.distance - b.distance).slice(0, 3)
  return {
    area,
    taskKind: area?.taskKind || null,
    taskKindDesc: area ? TASK_KIND_DESC[area.taskKind] : '',
    system: sys,
    profiles: profiles.map((p) => ({
      id: p.id,
      model: p.model,
      type: p.type,
      country: p.country,
      mainMission: p.mainMission,
      station: p.station.primary?.name,
      activityCount: p.activityCount,
    })),
    airports: airports.map((a) => ({ id: a.id, name: a.name, runway: a.facility?.mainRunway, supportLevel: a.facility?.supportLevel })),
    ports,
    routes: sys?.routes || [],
  }
}

