// 情报综合与分析系统 · 演示数据世界(纯前端原型,确定性伪随机,刷新不变)
// 业务时间窗口:2026-04-01 ~ 2026-09-30

// ---------- 伪随机 ----------
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20261012)
const rf = (min, max, digits = 1) => +(min + rand() * (max - min)).toFixed(digits)
const ri = (min, max) => min + Math.floor(rand() * (max - min + 1))
const pick = (arr) => arr[Math.floor(rand() * arr.length)]

const pad = (n) => String(n).padStart(2, '0')
export const ds = (m, d) => `2026-${pad(m)}-${pad(d)}`
export const ts = (m, d, h = 0, min = 0) => `2026-${pad(m)}-${pad(d)} ${pad(h)}:${pad(min)}`
export const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))

// ---------- 字典 ----------
export const TARGET_TYPES = ['战斗机', '电子战飞机', '侦察机', '预警机', '无人机', '反潜机', '加油机', '运输机']

export const MODELS = {
  战斗机: ['F-16V Block 70/72', 'F-16CJ Blk 52', 'F-5E 虎II', '幻影 F1CH'],
  电子战飞机: ['20F-ECM 电子干扰机'],
  侦察机: ['超级空中国王 200T', 'CN-235MPA 巡逻机'],
  预警机: ['湾流 G550 预警机'],
  无人机: ['苍鹭 TP 无人机', 'RQ-1 捕食者 XP'],
  反潜机: ['CN-235MPA 巡逻机', 'BN-2T 巡逻机'],
  加油机: ['KC-130H'],
  运输机: ['C-295M 运输机', 'C-130H'],
}

export const COUNTRIES = ['摩洛哥', '突尼斯', '利比亚', '尼日尔', '马里', '毛里塔尼亚', '西撒哈拉', '西班牙', '法国', '意大利']

export const TYPE_COLORS = {
  战斗机: '#ef7777',
  电子战飞机: '#aa87f5',
  侦察机: '#e6b01d',
  预警机: '#17c7bb',
  无人机: '#5298ff',
  反潜机: '#35c3e6',
  加油机: '#9ae65c',
  运输机: '#9ba8b8',
}

export const RADAR_MODES = ['搜索', '跟踪', '边扫描边跟踪', '地形测绘']
export const COMM_SIGNAL_TYPES = ['IFF', 'TACAN', 'Link16', 'TTNT', '卫星通信']

// 电磁活动分析的筛选维度:雷达类型、发射设备、传输方式
// 注:本系统观测对象均为空中目标,雷达类型只保留机载三类;
// 地面/舰载雷达需挂地面设施实体,不属于本原型"融合目标"口径(避免机载目标挂着地面雷达的矛盾)
export const RADAR_TYPES = ['机载火控雷达 (AN/APG-83/68/APQ-159)', '机载预警侦察雷达 (AN/ALR-46)', '机载海面/导航雷达']
export const COMM_DEVICES = ['AN/ARC-210(V)', 'MIDS-JTRS', 'IDM-401', 'AN/ARC-238', 'AN/ARC-164']
export const FIXED_HOP_MODES = ['定频', '跳频']

// ---------- 机场 ----------
// 摩洛哥真实空军基地:按推荐表顺序取前 8 个(拉巴特/萨莱槽位删除),首基地为核心枢纽
// 阿尔及利亚方向基地为友方设施(relation:'友方'),仅作为周边保障/任务区关系对象,
// 不驻场被监视目标(被监视的美/日目标驻摩洛哥基地)
export const AIRPORTS = [
  { id: 'AP-CMN', name: '卡萨布兰卡/穆罕默德五世空军基地', lon: -7.59, lat: 33.37, country: '摩洛哥', dep: '南', arr: '北' },
  { id: 'AP-RAK', name: '马拉喀什/梅纳拉空军基地', lon: -8.03, lat: 31.61, country: '摩洛哥', dep: '南', arr: '北' },
  { id: 'AP-OUD', name: '乌季达空军基地', lon: -1.93, lat: 34.79, country: '摩洛哥', dep: '西', arr: '东' },
  { id: 'AP-EUN', name: '拉约恩空军基地', lon: -13.20, lat: 27.15, country: '摩洛哥', dep: '东', arr: '西' },
  { id: 'AP-NNA', name: '盖尼特拉空军基地', lon: -6.60, lat: 34.30, country: '摩洛哥', dep: '南', arr: '北' },
  { id: 'AP-SII', name: '西迪苏利曼空军基地', lon: -5.93, lat: 34.23, country: '摩洛哥', dep: '南', arr: '北' },
  { id: 'AP-BEM', name: '本格里尔空军基地', lon: -7.91, lat: 32.13, country: '摩洛哥', dep: '南', arr: '北' },
  { id: 'AP-MEK', name: '巴萨延空军基地(梅克内斯)', lon: -5.52, lat: 33.88, country: '摩洛哥', dep: '南', arr: '北' },
  // ---- 阿尔及利亚方向(友方) ----
  { id: 'AP-BFK', name: '布法里克空军基地(阿尔及尔)', lon: 2.81, lat: 36.55, country: '阿尔及利亚', relation: '友方', dep: '南', arr: '北' },
  { id: 'AP-ORN', name: '奥兰/艾斯塞尼亚空军基地', lon: -0.59, lat: 35.62, country: '阿尔及利亚', relation: '友方', dep: '西', arr: '东' },
  { id: 'AP-AAE', name: '安纳巴空军基地', lon: 7.81, lat: 36.82, country: '阿尔及利亚', relation: '友方', dep: '西', arr: '东' },
]
export const airportById = (id) => AIRPORTS.find((a) => a.id === id)

// ---------- 区域 ----------
// taskKind:任务区类型(对齐业务口径:巡逻 / 待战 / 跟踪监视 / 侦察 / 反潜),仅任务区具备
// 说明:taskKind 为字面量字段,不消耗 rand() 流,新增不影响其它模块演示数据
export const TASK_KINDS = ['巡逻', '待战', '跟踪监视', '侦察', '反潜']

export const TASK_KIND_DESC = {
  巡逻: '在固定区域按周期规律往返/盘旋,持续时间长、重复性高',
  待战: '在指定空域保持待战值班,随时可前出,活动半径小、留空时间长',
  跟踪监视: '对特定目标保持持续跟踪监视,轨迹随被跟目标移动、位置连续变化',
  侦察: '对关注区域实施电子/光学侦察,多为往返扫描或环绕式轨迹',
  反潜: '对可疑水下目标搜索与跟踪,常表现为低空低速、多次往返搜索',
}

export const AREAS = [
  {
    id: 'TA-A1', name: '任务区域A1', kind: 'task', taskKind: '巡逻', color: '#ef7777',
    coords: [[-11.1, 26.7], [-9.8, 26.6], [-9.5, 27.6], [-10.8, 27.9]],
    center: [-10.35, 27.2],
    note: '长期重复出现巡逻与盘旋轨迹的任务区域',
  },
  {
    id: 'TA-A2', name: '任务区域A2', kind: 'task', taskKind: '侦察', color: '#ef7777',
    coords: [[-9.1, 25.8], [-8.1, 25.7], [-7.9, 26.6], [-9.0, 26.8]],
    center: [-8.55, 26.2],
    note: '侦察机高频活动任务区域',
  },
  {
    id: 'TA-B1', name: '任务区域B1', kind: 'task', taskKind: '跟踪监视', color: '#ef7777',
    coords: [[-8.7, 30.3], [-7.5, 30.2], [-7.2, 31.3], [-8.6, 31.5]],
    center: [-8.0, 30.8],
    note: '多目标共同活动特征明显',
  },
  {
    id: 'TA-B2', name: '任务区域B2', kind: 'task', taskKind: '待战', color: '#ef7777',
    coords: [[-6.3, 29.1], [-5.1, 29.0], [-4.8, 30.0], [-6.2, 30.2]],
    center: [-5.6, 29.6],
    note: '无人机往返扫描形轨迹集中',
  },
  {
    id: 'NA-S1', name: '直布罗陀海峡监视区', kind: 'normal', color: '#17c7bb',
    coords: [[-13.2, 25.2], [-12.2, 25.0], [-12.0, 26.2], [-13.1, 26.4]],
    center: [-12.65, 25.7],
    note: '普通区域,不承载任务区域行为分析',
  },
  {
    id: 'NA-S2', name: '近海训练区', kind: 'normal', color: '#17c7bb',
    coords: [[-7.0, 32.0], [-5.8, 31.8], [-5.5, 32.9], [-6.9, 33.1]],
    center: [-6.3, 32.5],
    note: '普通区域',
  },
  {
    id: 'TA-C1', name: '反潜任务区域C1', kind: 'task', taskKind: '反潜', color: '#ef7777',
    coords: [[-10.4, 31.5], [-9.2, 31.4], [-8.9, 32.4], [-10.2, 32.6]],
    center: [-9.65, 32.0],
    note: '反潜巡逻机低空往返搜索区域',
  },
  // 地中海西部(阿尔及利亚以北,友方协同方向)任务区:数据背景的东西向延伸
  {
    id: 'TA-D1', name: '地中海西部任务区D1', kind: 'task', taskKind: '巡逻', color: '#ef7777',
    coords: [[-1.9, 36.6], [-0.5, 36.6], [-0.3, 37.4], [-1.7, 37.5]],
    center: [-1.1, 37.0],
    note: '阿尔及利亚以北地中海方向巡逻任务区,与友方空防协同',
  },
]
export const areaById = (id) => AREAS.find((a) => a.id === id)
export const TASK_AREAS = AREAS.filter((a) => a.kind === 'task')
export const taskKindById = (id) => areaById(id)?.taskKind || null

// ---------- 几何工具 ----------
// 二次贝塞尔航线(起点 → 终点,bend 为弯曲系数)
export function curveCoords(p0, p1, { bend = 0.3, steps = 28 } = {}) {
  const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2]
  const dx = p1[0] - p0[0]
  const dy = p1[1] - p0[1]
  const ctrl = [mid[0] - dy * bend, mid[1] + dx * bend]
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const mt = 1 - t
    pts.push([
      +(mt * mt * p0[0] + 2 * mt * t * ctrl[0] + t * t * p1[0]).toFixed(3),
      +(mt * mt * p0[1] + 2 * mt * t * ctrl[1] + t * t * p1[1]).toFixed(3),
    ])
  }
  return pts
}

// 任务区域内轨迹形态:ellipse 椭圆 | eight 8字形 | circle 环形 | racetrack 往返扫描
export function orbitCoords(center, { rx = 0.45, ry = 0.28, turns = 3, steps = 140, kind = 'ellipse', rot = -0.35 } = {}) {
  const pts = []
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const put = (x, y) => {
    pts.push([+(center[0] + x * cos - y * sin).toFixed(3), +(center[1] + x * sin + y * cos).toFixed(3)])
  }
  if (kind === 'racetrack') {
    const a = rx * 1.2
    const r = ry
    const seg = 4
    const total = seg * turns
    for (let i = 0; i <= total; i++) {
      const u = i % seg
      if (u < 1) put(-a + (2 * a * u), -r)
      else if (u < 2) {
        const t = u - 1
        put(a + r * Math.sin(Math.PI * t), -r * Math.cos(Math.PI * t))
      } else if (u < 3) put(a - 2 * a * (u - 2), r)
      else {
        const t = u - 3
        put(-a - r * Math.sin(Math.PI * t), r * Math.cos(Math.PI * t))
      }
    }
    return pts
  }
  const total = steps * turns
  for (let i = 0; i <= total; i++) {
    const t = (i / steps) * Math.PI * 2
    if (kind === 'eight') {
      put(rx * Math.sin(t), ((ry * 1.7) * Math.sin(2 * t)) / 2)
    } else {
      put(rx * Math.cos(t), ry * Math.sin(t))
    }
  }
  return pts
}

// 粗略航迹距离(km,海上原型量级)
export function pathDistance(coords) {
  let d = 0
  for (let i = 1; i < coords.length; i++) {
    const dx = (coords[i][0] - coords[i - 1][0]) * 96
    const dy = (coords[i][1] - coords[i - 1][1]) * 111
    d += Math.sqrt(dx * dx + dy * dy)
  }
  return Math.round(d)
}

// ---------- 典型航线 ----------
// kind:前往任务区域 / 返航 / 转场 / 离场 / 进场
const routeDefs = [
  { id: 'RT-01', name: '卡萨布兰卡—A1 航线', from: 'AP-CMN', to: 'TA-A1', kind: '前往任务区域', bend: 0.32 },
  { id: 'RT-02', name: '卡萨布兰卡—A2 航线', from: 'AP-CMN', to: 'TA-A2', kind: '前往任务区域', bend: -0.28 },
  { id: 'RT-03', name: '乌季达—B1 航线', from: 'AP-OUD', to: 'TA-B1', kind: '前往任务区域', bend: 0.3 },
  { id: 'RT-04', name: '乌季达—B2 航线', from: 'AP-OUD', to: 'TA-B2', kind: '前往任务区域', bend: -0.22 },
  { id: 'RT-05', name: '拉约恩—B1 航线', from: 'AP-EUN', to: 'TA-B1', kind: '前往任务区域', bend: -0.26 },
  { id: 'RT-06', name: '盖尼特拉—B2 航线', from: 'AP-NNA', to: 'TA-B2', kind: '前往任务区域', bend: 0.24 },
  { id: 'RT-07', name: 'A1—卡萨布兰卡 返航航线', from: 'TA-A1', to: 'AP-CMN', kind: '返航', bend: -0.3 },
  { id: 'RT-08', name: 'B1—乌季达 返航航线', from: 'TA-B1', to: 'AP-OUD', kind: '返航', bend: 0.34 },
]
const routeEnd = (ref) => (ref.startsWith('AP') ? [airportById(ref).lon, airportById(ref).lat] : [...areaById(ref).center])

export const ROUTES = routeDefs.map((def, index) => {
  const coords = curveCoords(routeEnd(def.from), routeEnd(def.to), { bend: def.bend, steps: 30 })
  return {
    ...def,
    color: ['#5298ff', '#17c7bb', '#7e5cf3', '#e6b01d', '#ef7777', '#aa87f5', '#35c3e6', '#9ae65c'][index % 8],
    coords,
    distance: pathDistance(coords),
    useCount: ri(36, 148),
    sampleCount: ri(28, 96),
    targetCount: ri(8, 26),
    altTypical: [ri(7, 11), ri(10, 13)],
    spdTypical: [ri(620, 760), ri(780, 920)],
    highHours: [ri(8, 10), ri(13, 16)],
  }
})
export const routeById = (id) => ROUTES.find((r) => r.id === id)

// ---------- 融合目标 ----------
const baseAirports = ['AP-CMN', 'AP-CMN', 'AP-CMN', 'AP-RAK', 'AP-OUD', 'AP-SII', 'AP-EUN', 'AP-NNA', 'AP-BEM']
export const TARGETS = Array.from({ length: 36 }, (_, i) => {
  const type = TARGET_TYPES[i % TARGET_TYPES.length]
  const model = MODELS[type][ri(0, MODELS[type].length - 1)]
  const adsb = rand() < 0.42
  return {
    id: `FT-2608${pad(10 + i)}`,
    name: `融合目标 ${pad(10 + i)}`,
    type,
    model,
    country: rand() < 0.88 ? '摩洛哥' : '突尼斯',
    adsb,
    confidence: rf(0.72, 0.99, 2),
    firstSeen: ts(4, ri(1, 28), ri(5, 18), ri(0, 59)),
    lastSeen: ts(9, ri(1, 30), ri(6, 20), ri(0, 59)),
    activityCount: ri(6, 64),
    base: pick(baseAirports),
    status: rand() < 0.78 ? '已确认' : '待确认',
  }
})
export const targetById = (id) => TARGETS.find((t) => t.id === id)

// ---------- 雷达辐射源 ----------
// 稳定字符串散列:不消耗共享 rand 流,仅用于由"辐射源+模式"确定性推导扫描/调制特征
function strHash(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}
// 工作模式的特征推导(ELINT 惯例):扫描方式/周期、波束驻留、PRI 类型、脉内调制
// 同一模式在不同辐射源上有参数散布,散布量由散列派生,不额外消费 rand 流
const MODE_TRAITS = {
  搜索: { scan: '圆周扫描', priType: '参差', intraMod: '常规脉冲' },
  跟踪: { scan: '圆锥扫描(跟踪)', priType: '固定', intraMod: '线性调频(LFM)' },
  边扫描边跟踪: { scan: '扇形扫描', priType: '抖动', intraMod: '线性调频(LFM)' },
  地形测绘: { scan: '扇形扫描', priType: '固定', intraMod: '线性调频(LFM)' },
}
export const RADAR_EMITTERS = Array.from({ length: 14 }, (_, i) => {
  const owner = TARGETS[(i * 3 + 5) % TARGETS.length]
  const modes = RADAR_MODES.filter(() => rand() < 0.72)
  if (!modes.length) modes.push('搜索')
  // 波段按平台类型匹配(预警机 S 波段,其余 X 波段);仍调用 pick() 保持共享 rand 流消费次数不变
  pick(['X 波段', 'X 波段', 'X 波段', 'S 波段'])
  const band = owner.type === '预警机' ? 'S 波段' : 'X 波段'
  return {
    id: `RE-2610${pad(21 + i)}`,
    name: `雷达辐射源 ${pad(21 + i)}`,
    owner: owner.id,
    ownerModel: owner.model,
    band,
    modes: modes.map((m) => {
      const h = strHash(`${i}-${m}`)
      const t = MODE_TRAITS[m] || MODE_TRAITS.搜索
      return {
        name: m,
        count: ri(12, 210),
        avgMin: ri(6, 40),
        rf: [rf(8.4, 9.4, 2), rf(9.6, 10.8, 2)],
        pri: [ri(4, 20), ri(24, 92)],
        pw: [rf(0.4, 0.7, 2), rf(0.9, 1.6, 2)],
        // 特征参数(确定性派生):扫描周期(s)、波束驻留(ms)
        scan: t.scan,
        scanPeriod: m === '搜索' ? `${(8 + (h % 60) / 10).toFixed(1)} s` : m === '边扫描边跟踪' ? `${(4 + (h % 30) / 10).toFixed(1)} s` : m === '地形测绘' ? `${(2 + (h % 20) / 10).toFixed(1)} s` : '—',
        dwellMs: `${(2 + (h % 25) / 10).toFixed(1)} ms`,
        priType: t.priType,
        intraMod: t.intraMod,
      }
    }),
    firstSeen: ts(4, ri(2, 26), ri(4, 10)),
    lastSeen: ts(9, ri(2, 28), ri(12, 19)),
  }
})

// ---------- 通信目标 ----------
export const COMM_TARGETS = Array.from({ length: 20 }, (_, i) => {
  const owner = TARGETS[(i * 5 + 2) % TARGETS.length]
  const signals = COMM_SIGNAL_TYPES.filter(() => rand() < 0.6)
  if (signals.length < 2) signals.push('Link16', 'IFF')
  return {
    id: `CT-2620${pad(31 + i)}`,
    name: `通信目标 ${pad(31 + i)}`,
    owner: owner.id,
    ownerModel: owner.model,
    device: pick(['AN/ARC-210(V)', 'MIDS-JTRS', 'IDM-401', 'AN/ARC-238']),
    signals: [...new Set(signals)].map((s) => ({
      type: s,
      mode: s === 'Link16' || s === 'TTNT' ? '跳频' : '定频',
      freq: s === 'Link16' ? '969–1206 MHz(Link16 频点集)' : s === 'TTNT' ? '辅助频段宽带跳频' : `${rf(1030, 1380, 1)} MHz`,
      hopSet: s === 'Link16' ? ri(16, 48) : s === 'TTNT' ? ri(32, 64) : null,
      count: ri(8, 160),
    })),
    firstSeen: ts(4, ri(3, 26), ri(3, 9)),
    lastSeen: ts(9, ri(2, 28), ri(11, 20)),
  }
})

// ---------- 通信网 ----------
// 成员构成按“每个网自己的成员池”生成:核心成员高频出现,关联成员按较低比例出现,
// 不同网的关联成员池按设计交叉,使成员出现频次、同网共现和网间成员重合具有可区分度。
// 原实现从全局成员池(20 个成员中随机取 0~4 个)补充成员,导致每个网几乎都包含全部 20 个
// 目标:成员出现比例大量并列 100%、共现次数全部相等(14 次)、网间重合矩阵 87%~94%,
// 三个分析页签都无法呈现差异。
//
// 重要约束:本段对共享伪随机流 rand 的抽取次数与顺序必须与原实现完全一致,否则
// patternTrack() 等后续使用同一 rand 流的模块演示数据会整体改变。因此这里保持:
//   · 循环头每轮判断抽取 1 次(原写法把 ri(14, 19) 放在 for 条件里,每轮都会重新求值);
//   · 每轮循环体抽取 16 次(对齐原 pool.filter(() => rand() < 0.22),当时 pool 长度恒为 16);
//   · 每轮再抽取 1 次补充成员数量 + 3 次观测时间。
// 抽取值本身改为驱动“本网成员池”的取用,成员构成的语义随之改变。
const commIds = COMM_TARGETS.map((c) => c.id)
const COMM_NET_IDS = ['NET-1107', 'NET-2318', 'NET-4502', 'NET-5189', 'NET-6634']
// core:核心成员下标(高频出现);affiliates:关联成员下标(低频出现),跨网交叉形成重合
const COMM_NET_MEMBERSHIP = [
  { core: [0, 1, 2, 3], affiliates: [8, 9, 12, 13, 16, 4] },
  { core: [4, 5, 6, 7], affiliates: [12, 13, 0, 1, 16, 17] },
  { core: [8, 9, 10, 11], affiliates: [0, 1, 16, 17, 4, 5] },
  { core: [12, 13, 14, 15], affiliates: [4, 5, 8, 9, 18, 19] },
  { core: [16, 17, 18, 19], affiliates: [2, 3, 6, 7, 14, 15] },
]
const POOL_DRAWS = 16

const rawNets = COMM_NET_IDS.map((id, ni) => {
  const { core, affiliates } = COMM_NET_MEMBERSHIP[ni]
  const records = []
  for (let r = 0; r < ri(14, 19); r++) {
    // 16 次抽取:与旧实现的 pool.filter 次数一致,此处用于决定成员是否出现
    const draws = []
    for (let k = 0; k < POOL_DRAWS; k++) draws.push(rand())
    const extraWanted = ri(1, 5) // 1 次抽取:旧实现为 ri(0, 4)
    const members = []
    core.forEach((idx, i) => {
      // 首个核心成员恒出现,避免出现空记录;其余核心成员约 90% 出现(不再全部并列 100%)
      if (i === 0 || draws[i] < 0.9) members.push(commIds[idx])
    })
    let extra = 0
    affiliates.forEach((idx, j) => {
      if (extra >= extraWanted) return
      if (draws[core.length + j] < 0.36) {
        members.push(commIds[idx])
        extra += 1
      }
    })
    records.push({
      time: ts(4 + Math.floor(r / 3), ri(1, 28), ri(6, 21), ri(0, 59)), // 3 次抽取
      members,
    })
  }
  return { id, name: `通信网 ${id.slice(4)}`, records }
})

// 构造少量“同一时间被记录在多个通信网中”的观测(《通信组网情况》第 7 节需要可查)。
// 位置在时间排序之前,索引按记录生成顺序(与观测时间大体同序)取用。
const SAME_TIME_LINKS = [
  { net: 0, at: 3, fromNet: 1, fromAt: 5 },
  { net: 2, at: 7, fromNet: 1, fromAt: 10 },
  { net: 3, at: 2, fromNet: 0, fromAt: 12 },
]
SAME_TIME_LINKS.forEach(({ net, at, fromNet, fromAt }) => {
  const target = rawNets[net].records[at]
  const source = rawNets[fromNet].records[fromAt]
  if (target && source) target.time = source.time
})

export const COMM_NETS = rawNets.map((net) => {
  // 记录流水号在按观测时间排序之后再编号,保证 R01、R02… 与时间顺序一致
  const records = net.records
    .slice()
    .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0))
    .map((rec, i) => ({ rid: `${net.id}-R${pad(i + 1)}`, time: rec.time, members: rec.members }))
  const allMembers = [...new Set(records.flatMap((r) => r.members))]
  return {
    id: net.id,
    name: net.name,
    records,
    obsCount: records.length,
    firstObs: records[0].time,
    lastObs: records[records.length - 1].time,
    allMembers,
    avgMembers: +(records.reduce((s, r) => s + r.members.length, 0) / records.length).toFixed(1),
    maxMembers: Math.max(...records.map((r) => r.members.length)),
  }
})
export const netById = (id) => COMM_NETS.find((n) => n.id === id)
export const commById = (id) => COMM_TARGETS.find((c) => c.id === id)

// ---------- 任务区域轨迹形态库 ----------
export const PATTERN_KINDS = [
  { kind: '8字形', note: '双环往返盘旋,常见于侦察巡逻' },
  { kind: '椭圆形', note: '规则椭圆盘旋' },
  { kind: '环形', note: '近圆形等待盘旋' },
  { kind: '往返扫描形', note: '平行往返覆盖扫描' },
  { kind: '不规则盘旋', note: '受气象或任务影响形态不规则' },
]
export function patternTrack(kind, center, index) {
  const map = { '8字形': 'eight', 椭圆形: 'ellipse', 环形: 'circle', 往返扫描形: 'racetrack', 不规则盘旋: 'ellipse' }
  return orbitCoords(center, {
    kind: map[kind] || 'ellipse',
    rx: rf(0.3, 0.55, 3),
    ry: rf(0.18, 0.34, 3),
    turns: ri(2, 5),
    rot: rf(-0.8, 0.4, 2) + index * 0.2,
  })
}

// ---------- 分析任务清单(模块1/2/3/5) ----------
export const TASKS = {
  time: [
    { id: 'T-TM-01', name: 'F-16V Block 70/72 型号目标活动时间规律', note: '近半年 F-16V 在东部边境责任区内活动时间特征', scope: '型号 F-16V · 36 个目标', range: '2026-04-01 ~ 2026-09-30', area: '不限区域', creator: '分析师A', created: '2026-09-28 09:12', lastRun: '2026-10-09 15:40', status: '已完成', hasResult: true },
    { id: 'T-TM-02', name: '无人机昼夜活动差异分析', note: '苍鹭 TP / RQ-1 昼间与夜间边境监视对比', scope: '类型 无人机 · 11 个目标', range: '2026-05-01 ~ 2026-09-30', area: '任务区域B2', creator: '分析师B', created: '2026-09-26 14:03', lastRun: '2026-10-08 11:26', status: '已完成', hasResult: true },
    { id: 'T-TM-03', name: 'A1 区域周边侦察/干扰机月度变化', note: '20F-ECM / 超级空中国王 200T 4-9 月活动时段变化', scope: '类型 侦察/电子战 · 8 个目标', range: '2026-04-01 ~ 2026-09-30', area: '任务区域A1', creator: '分析师A', created: '2026-09-21 10:47', lastRun: '2026-10-07 16:02', status: '已完成', hasResult: true },
    { id: 'T-TM-04', name: 'ADS-B 稳定身份目标历次飞行规律', note: 'ICAO24 地址 0200E8（湾流 G550）历次飞行时间统计', scope: 'ADS-B 目标 0200E8(ICAO24 地址)', range: '2026-06-01 ~ 2026-09-30', area: '不限区域', creator: '分析师C', created: '2026-10-08 09:31', lastRun: '—', status: '未分析', hasResult: false },
    { id: 'T-TM-05', name: '两时段活动强度对比(二季度/三季度)', note: '全部摩洛哥空军目标两个季度对比', scope: '全部类型 · 36 个目标', range: '2026-04-01 ~ 2026-09-30', area: '不限区域', creator: '分析师B', created: '2026-10-09 13:55', lastRun: '2026-10-10 09:18', status: '分析中', hasResult: false },
  ],
  area: [
    { id: 'T-AR-01', name: '任务区域A1 半年活动统计与行为分析', note: 'A1 区域目标进出、停留与典型轨迹形态', scope: '全部类型 · 28 个目标', range: '2026-04-01 ~ 2026-09-30', area: '任务区域A1', areaKind: '任务区域', creator: '分析师A', created: '2026-09-27 11:20', lastRun: '2026-10-09 17:33', status: '已完成', hasResult: true, archived: true },
    { id: 'T-AR-02', name: '任务区域B1 多目标共同活动分析', note: 'F-16V 与湾流 G550 预警机协同活动组合', scope: '战斗机/预警机 · 14 个目标', range: '2026-05-01 ~ 2026-09-30', area: '任务区域B1', areaKind: '任务区域', creator: '分析师C', created: '2026-09-30 09:05', lastRun: '2026-10-08 14:47', status: '已完成', hasResult: true, archived: false },
    { id: 'T-AR-03', name: '直布罗陀海峡监视区活动强度变化', note: '普通区域基础活动统计', scope: '全部类型 · 19 个目标', range: '2026-04-01 ~ 2026-09-30', area: '直布罗陀海峡监视区', areaKind: '普通区域', creator: '分析师B', created: '2026-10-02 15:41', lastRun: '2026-10-09 10:22', status: '已完成', hasResult: true, archived: false },
    { id: 'T-AR-04', name: '任务区域B2 无人机轨迹形态分析', note: '苍鹭 TP 往返扫描形轨迹形态与机动特征', scope: '无人机 · 6 个目标', range: '2026-06-01 ~ 2026-09-30', area: '任务区域B2', areaKind: '任务区域', creator: '分析师A', created: '2026-10-06 10:18', lastRun: '—', status: '未分析', hasResult: false, archived: false },
  ],
  route: [
    { id: 'T-RT-01', name: '卡萨布兰卡方向典型航线与机动特征', note: '卡萨布兰卡进出港航线聚类与分航段机动', scope: '型号 F-16V/F-5E · 42 条轨迹', range: '2026-04-01 ~ 2026-09-30', area: '卡萨布兰卡机场周边', creator: '分析师A', created: '2026-09-25 09:44', lastRun: '2026-10-09 11:36', status: '已完成', hasResult: true, saved: true, samples: 42, routes: 3 },
    { id: 'T-RT-02', name: 'B1 任务区域往返航线规律', note: '前往/离开任务区域航线使用规律', scope: '全部类型 · 65 条轨迹', range: '2026-05-01 ~ 2026-09-30', area: '任务区域B1', creator: '分析师B', created: '2026-09-29 16:12', lastRun: '2026-10-07 15:08', status: '已完成', hasResult: true, saved: true, samples: 65, routes: 4 },
    { id: 'T-RT-03', name: '单目标连续轨迹机动分析', note: 'FT-260814 单条轨迹运动状态分段', scope: '融合目标 FT-260814 · 1 条轨迹', range: '2026-08-12 08:00 ~ 13:50', area: '不限区域', creator: '分析师C', created: '2026-10-05 13:27', lastRun: '2026-10-05 14:02', status: '已完成', hasResult: true, saved: false, samples: 1, routes: 0 },
    { id: 'T-RT-04', name: '不同型号同航线机动差异', note: 'F-16V 与幻影 F1CH 在 RT-03 上的机动对比', scope: '型号 F-16V/幻影 F1CH · 38 条轨迹', range: '2026-04-01 ~ 2026-09-30', area: '不限区域', creator: '分析师A', created: '2026-10-07 10:09', lastRun: '—', status: '未分析', hasResult: false, saved: false, samples: 0, routes: 0 },
  ],
  em: [
    { id: 'T-EM-01', name: 'F-16V (AN/APG-83) 机载雷达工作模式规律', note: '近半年雷达模式、参数与轨迹阶段关系', scope: '型号 F-16V · 9 个辐射源', range: '2026-04-01 ~ 2026-09-30', area: '不限区域', areaId: 'none', creator: '分析师B', created: '2026-09-24 10:31', lastRun: '2026-10-09 16:44', status: '已完成', hasResult: true, targets: 9, emitters: 6, comms: 5 },
    { id: 'T-EM-02', name: '任务区域进出前后模式变化', note: '进入/离开任务区域前后模式转换', scope: '全部类型 · 22 个目标', range: '2026-05-01 ~ 2026-09-30', area: '任务区域A1/A2', areaId: 'TA-A1', creator: '分析师A', created: '2026-09-28 14:52', lastRun: '2026-10-08 09:37', status: '已完成', hasResult: true, targets: 22, emitters: 11, comms: 13 },
    { id: 'T-EM-03', name: 'A1 区域频率活动统计', note: '区域内已观测雷达与通信频率汇总', scope: '区域频率 · 不限目标', range: '2026-06-01 ~ 2026-09-30', area: '任务区域A1', areaId: 'TA-A1', creator: '分析师C', created: '2026-10-04 11:16', lastRun: '—', status: '分析中', hasResult: false, targets: 17, emitters: 8, comms: 9 },
    { id: 'T-EM-04', name: 'RT-01 航线阶段电磁活动', note: '离场、航路、进入任务区域前后的雷达与通信状态', scope: '型号 F-16V/F-5E · 3 条航线', range: '2026-04-01 ~ 2026-09-30', area: '航线 RT-01', areaId: 'none', creator: '分析师A', created: '2026-10-05 15:08', lastRun: '2026-10-10 10:12', status: '已完成', hasResult: true, targets: 14, emitters: 7, comms: 8 },
    { id: 'T-EM-05', name: 'Link16 (MIDS-JTRS) 跳频使用规律统计', note: '定频与跳频使用比例、跳频集合与目标分类差异', scope: '通信信号 Link16 · 13 个目标', range: '2026-06-01 ~ 2026-09-30', area: '不限区域', areaId: 'none', creator: '分析师B', created: '2026-10-08 09:26', lastRun: '—', status: '未分析', hasResult: false, targets: 13, emitters: 0, comms: 13 },
  ],
}

// 电磁活动分析任务:对比时间段与状态取值
export const EM_COMPARE_OPTIONS = [
  { value: 'none', zh: '不设置对比', en: 'No comparison' },
  { value: 'prev-month', zh: '上一月份', en: 'Previous month' },
  { value: 'prev-quarter', zh: '上一季度', en: 'Previous quarter' },
  { value: 'prev-year', zh: '上一年度', en: 'Previous year' },
  { value: 'custom', zh: '自定义时间区间', en: 'Custom range' },
]

// 通用:任务状态 → 标签颜色
export const STATUS_TAG = { 已完成: 'success', 未分析: 'info', 分析中: 'warning', 分析失败: 'danger' }

// =====================================================================
//  以下为「航空与港口设施 / 目标体系」扩充数据(对齐 2026-10-14 交流口径)
//
//  ⚠ 重要约束:本段必须放在文件末尾,且**不得调用共享 rand / ri / rf / pick**。
//  原因:共享伪随机流一旦被提前多消费,其后所有模块的演示数据会整体漂移。
//  因此本段一律使用「确定性派生」——由已有字段做整除/取模/字符串散列得到伪随机观感的值,
//  既不消耗 rand 流,又保证刷新不变、与其它模块口径一致。
// =====================================================================

// 独立散列:与共享 rand 流无关,仅用于本段的稳定派生
function hash32(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}
// 稳定派生随机整数:同 key 恒同值
const sri = (key, min, max) => min + (hash32(key) % (max - min + 1))
const srf = (key, min, max, digits = 1) => +(min + ((hash32(key) % 10000) / 10000) * (max - min)).toFixed(digits)
const spick = (key, arr) => arr[hash32(key) % arr.length]

// ---------- 补充航线:反潜任务区域C1 ----------
// 原 routeDefs 未覆盖 TA-C1(反潜),导致该任务区在目标体系里是个没有任何目标/航线/机场的空壳。
// 这里以纯字面量+派生方式补两条航线,不消耗共享 rand 流,因此原 8 条航线的数据完全不变。
const SUPPLEMENT_ROUTES = [
  { id: 'RT-09', name: '卡萨布兰卡—C1 航线', from: 'AP-CMN', to: 'TA-C1', kind: '前往任务区域', bend: 0.26 },
  { id: 'RT-10', name: 'C1—卡萨布兰卡 返航航线', from: 'TA-C1', to: 'AP-CMN', kind: '返航', bend: -0.32 },
  // 阿尔及利亚方向(友方)基地—地中海西部任务区航线对
  { id: 'RT-11', name: '布法里克—D1 航线', from: 'AP-BFK', to: 'TA-D1', kind: '前往任务区域', bend: 0.3 },
  { id: 'RT-12', name: 'D1—布法里克 返航航线', from: 'TA-D1', to: 'AP-BFK', kind: '返航', bend: -0.28 },
]
export const ROUTES_ALL = [
  ...ROUTES,
  ...SUPPLEMENT_ROUTES.map((def, i) => {
    const coords = curveCoords(routeEnd(def.from), routeEnd(def.to), { bend: def.bend, steps: 30 })
    const k = `supp-${def.id}`
    return {
      ...def,
      supplement: true,
      color: ['#5298ff', '#17c7bb'][i % 2],
      coords,
      distance: pathDistance(coords),
      useCount: sri(`${k}-use`, 24, 96),
      sampleCount: sri(`${k}-sample`, 18, 64),
      targetCount: sri(`${k}-target`, 5, 16),
      altTypical: [sri(`${k}-a1`, 1, 4), sri(`${k}-a2`, 3, 7)],
      spdTypical: [sri(`${k}-s1`, 320, 460), sri(`${k}-s2`, 460, 620)],
      highHours: [sri(`${k}-h1`, 6, 9), sri(`${k}-h2`, 10, 15)],
    }
  }),
]
export const routeAllById = (id) => ROUTES_ALL.find((r) => r.id === id)

// ---------- 机场设施:跑道 / 驻场飞机 / 关联任务区 / 转场 ----------
// 跑道方位按真实基地常见构型给定(字面量);驻场飞机由 TARGETS 中 base 命中该机场者派生,
// 与"融合目标"模块同源,保证机场页与目标页不出现两套数字。
const RUNWAY_DEFS = {
  'AP-CMN': [
    { design: '17L/35R', length: 3720, width: 45, surface: '沥青', ils: 'III 类' },
    { design: '17R/35L', length: 3400, width: 45, surface: '沥青', ils: 'I 类' },
  ],
  'AP-RAK': [{ design: '10/28', length: 3100, width: 45, surface: '沥青', ils: 'I 类' }],
  'AP-OUD': [
    { design: '08/26', length: 3000, width: 45, surface: '沥青', ils: 'I 类' },
    { design: '13/31', length: 2600, width: 30, surface: '沥青', ils: '无' },
  ],
  'AP-EUN': [{ design: '04/22', length: 3000, width: 45, surface: '沥青', ils: 'I 类' }],
  'AP-NNA': [{ design: '07/25', length: 2800, width: 45, surface: '沥青', ils: '无' }],
  'AP-SII': [{ design: '14/32', length: 2700, width: 45, surface: '沥青', ils: '无' }],
  'AP-BEM': [{ design: '06/24', length: 2900, width: 45, surface: '沥青', ils: 'I 类' }],
  'AP-MEK': [{ design: '11/29', length: 3100, width: 45, surface: '沥青', ils: 'I 类' }],
  // 阿尔及利亚方向(友方)基地跑道
  'AP-BFK': [{ design: '05/23', length: 3500, width: 45, surface: '沥青', ils: 'II 类' }],
  'AP-ORN': [
    { design: '06R/24L', length: 3600, width: 45, surface: '沥青', ils: 'II 类' },
    { design: '06L/24R', length: 3050, width: 45, surface: '沥青', ils: 'I 类' },
  ],
  'AP-AAE': [{ design: '01/19', length: 3000, width: 45, surface: '沥青', ils: 'I 类' }],
}

// 机场与任务区的关联:只关联"任务区"(业务关注对象),普通区域不进这张关系表,
// 否则会出现 taskKind 为空的行,与"任务区关系"这一业务口径不符
function airportAreaLinks(ap) {
  const dist = (a) => Math.hypot(a.center[0] - ap.lon, a.center[1] - ap.lat)
  const taskAreas = AREAS.filter((a) => a.kind === 'task').sort((a, b) => dist(a) - dist(b))
  const primary = taskAreas[0]
  // 次关联:经度差 6 度内的其余任务区,最多 2 个;都放不进时只保留主关联
  const related = taskAreas.filter((a) => dist(a) < 6 && a.id !== primary.id).slice(0, 2)
  return { primary, related: [primary, ...related] }
}

export const AIRPORT_FACILITIES = AIRPORTS.map((ap) => {
  const runways = RUNWAY_DEFS[ap.id] || [{ design: '09/27', length: 2600, width: 45, surface: '沥青', ils: '无' }]
  const stationed = TARGETS.filter((t) => t.base === ap.id)
  const { primary, related } = airportAreaLinks(ap)
  // 驻场机型构成:按驻场目标的型号去重
  const models = [...new Set(stationed.map((t) => t.model))]
  const types = [...new Set(stationed.map((t) => t.type))]
  // 转场记录:从驻场目标里稳定取若干条(不消耗 rand 流)
  const transferCount = stationed.length ? Math.min(4, stationed.length) : 0
  const transfers = Array.from({ length: transferCount }, (_, i) => {
    const tgt = stationed[(hash32(`${ap.id}-tr-${i}`) + i) % stationed.length]
    const fromAp = AIRPORTS[(hash32(`${ap.id}-from-${i}`) % AIRPORTS.length)]
    const toAp = AIRPORTS[(hash32(`${ap.id}-to-${i}`) % AIRPORTS.length)]
    const external = fromAp.id === toAp.id
    const month = 5 + (hash32(`${ap.id}-m-${i}`) % 5)
    const day = 1 + (hash32(`${ap.id}-d-${i}`) % 27)
    return {
      id: `${ap.id}-TR-${String(i + 1).padStart(2, '0')}`,
      targetId: tgt?.id || '—',
      model: tgt?.model || '—',
      type: tgt?.type || '—',
      from: external ? '外区基地' : fromAp.name,
      to: external ? '外区基地' : toAp.name,
      date: ds(month, day),
      direction: hash32(`${ap.id}-dir-${i}`) % 2 === 0 ? '进驻' : '转出',
      note: tgt?.adsb ? 'ADS-B 航迹完整支持' : '人工标注(闭源)支持',
    }
  })
  return {
    id: ap.id,
    runways: runways.map((r) => ({ ...r, id: `${ap.id}-RWY-${r.design.replace('/', '')}` })),
    mainRunway: runways[0].design,
    runwayCount: runways.length,
    stationedCount: stationed.length,
    stationed: stationed.map((t) => ({ id: t.id, model: t.model, type: t.type, country: t.country })),
    models,
    types,
    primaryArea: primary ? { id: primary.id, name: primary.name, taskKind: primary.taskKind || null } : null,
    relatedAreas: related.map((a) => ({ id: a.id, name: a.name, taskKind: a.taskKind || null })),
    transfers,
    transferCount: transfers.length,
    supportLevel: runways[0].ils === '无' ? '基本保障' : runways[0].ils === 'III 类' ? '全天候保障' : '标准保障',
  }
})
export const facilityById = (id) => AIRPORT_FACILITIES.find((f) => f.id === id)

// ---------- 港口 ----------
// 摩洛哥沿海主要港口:海军/可疑活动关注对象(开源口径)
const PORT_DEFS = [
  { id: 'PT-CAS', name: '卡萨布兰卡港', lon: -7.61, lat: 33.60, kind: '综合商港/海军基地', berths: 24, maxDraft: 12.5, naval: true },
  { id: 'PT-TNG', name: '丹吉尔地中海港', lon: -5.50, lat: 35.89, kind: '集装箱枢纽港', berths: 16, maxDraft: 16.0, naval: false },
  { id: 'PT-AGA', name: '阿加迪尔港', lon: -9.63, lat: 30.42, kind: '渔商两用港', berths: 10, maxDraft: 9.5, naval: true },
  { id: 'PT-DAK', name: '达赫拉港', lon: -15.93, lat: 23.72, kind: '区域性军港', berths: 6, maxDraft: 8.0, naval: true },
  { id: 'PT-JDI', name: '杰迪代港', lon: -8.50, lat: 33.25, kind: '商港/海军驻泊点', berths: 12, maxDraft: 11.0, naval: true },
  { id: 'PT-NAD', name: '纳多尔港', lon: -2.93, lat: 35.27, kind: '商港', berths: 8, maxDraft: 14.0, naval: false },
  // ---- 阿尔及利亚方向(友方)港口 ----
  { id: 'PT-ALG', name: '阿尔及尔港', lon: 3.06, lat: 36.82, kind: '综合商港/海军基地', berths: 20, maxDraft: 12.0, naval: true, relation: '友方' },
  { id: 'PT-ORN', name: '奥兰港', lon: -0.66, lat: 35.71, kind: '商港/海军驻泊点', berths: 14, maxDraft: 11.0, naval: true, relation: '友方' },
  { id: 'PT-ANN', name: '安纳巴港', lon: 7.79, lat: 36.91, kind: '商港', berths: 9, maxDraft: 12.0, naval: false, relation: '友方' },
]
const VESSEL_KINDS = ['护卫舰', '导弹艇', '巡逻艇', '补给舰', '两栖舰', '情报搜集船', '大型渔船', '集装箱船']
const VESSEL_FLAGS = ['摩洛哥', '阿尔及利亚', '西班牙', '法国', '美国', '不明']

export const PORTS = PORT_DEFS.map((p) => {
  const vesselCount = sri(`${p.id}-vc`, 3, 14)
  const vessels = Array.from({ length: vesselCount }, (_, i) => {
    const key = `${p.id}-v-${i}`
    const kind = spick(`${key}-kind`, VESSEL_KINDS)
    const flag = kind === '情报搜集船' ? spick(`${key}-f2`, ['美国', '不明']) : spick(`${key}-flag`, VESSEL_FLAGS)
    return {
      id: `${p.id}-V-${String(i + 1).padStart(2, '0')}`,
      name: `${flag}${kind} ${String.fromCharCode(65 + (hash32(`${key}-n`) % 26))}${sri(`${key}-num`, 100, 999)}`,
      kind,
      flag,
      length: sri(`${key}-len`, 30, 210),
      tonnage: sri(`${key}-ton`, 250, 42000),
      berth: `#${sri(`${key}-b`, 1, p.berths)}`,
      arrived: ts(4 + (hash32(`${key}-am`) % 6), 1 + (hash32(`${key}-ad`) % 28), sri(`${key}-ah`, 0, 23), sri(`${key}-ami`, 0, 59)),
      stayDays: sri(`${key}-stay`, 1, 21),
      confidence: srf(`${key}-conf`, 0.55, 0.98, 2),
      source: hash32(`${key}-src`) % 3 === 0 ? '开源' : hash32(`${key}-src2`) % 2 === 0 ? '闭源' : '开源+闭源',
      note: kind === '情报搜集船' ? '长期驻泊,活动规律待核实' : '常规驻泊',
    }
  })
  // 活动统计:按"船型分布 + 月度到港量"稳定派生
  const byKind = VESSEL_KINDS.map((k) => ({ kind: k, count: vessels.filter((v) => v.kind === k).length })).filter((x) => x.count > 0)
  const monthly = Array.from({ length: 6 }, (_, i) => ({ month: `${i + 4}月`, count: sri(`${p.id}-m-${i}`, 2, 12) }))
  // 来源口径三者互斥且合计等于船舶总数,避免"开源+闭源"既算开源又算闭源导致合计超过总数
  const onlyOpen = vessels.filter((v) => v.source === '开源').length
  const onlyClosed = vessels.filter((v) => v.source === '闭源').length
  const bothSource = vessels.filter((v) => v.source === '开源+闭源').length
  return {
    ...p,
    vesselCount,
    vessels,
    byKind,
    monthly,
    navalVessels: vessels.filter((v) => ['护卫舰', '导弹艇', '巡逻艇', '补给舰', '两栖舰', '情报搜集船'].includes(v.kind)).length,
    openSource: onlyOpen,
    closedSource: onlyClosed,
    bothSource,
    firstSeen: ts(4, 1 + (hash32(`${p.id}-fs`) % 20), 8, 0),
    lastSeen: ts(9, 20 + (hash32(`${p.id}-ls`) % 10), 18, 30),
  }
})
export const portById = (id) => PORTS.find((p) => p.id === id)

// ---------- 飞机档案:主要任务 / 主要活动区 / 驻扎区 / 加油区 ----------
// 派生规则(全部由既有字段稳定推导,与轨迹航线/区域模块同源):
//   驻扎区   = 目标 base 机场(及备用基地)
//   主要活动区 = 该型号在 ROUTES 上目的地任务区的出现频次统计
//   加油区   = 加油机(PORTER)常用空域,或由活动区外推的中转基地
//   主要任务 = 按目标类型映射的任务样式
const TYPE_MISSION = {
  战斗机: '制空作战 / 护航',
  电子战飞机: '电子压制 / 支援干扰',
  侦察机: '电子侦察 / 信号情报搜集',
  预警机: '空中预警 / 空域管制',
  无人机: '持续监视 / 目标指示',
  反潜机: '反潜巡逻 / 海上搜索',
  加油机: '空中加油 / 航程支援',
  运输机: '兵力投送 / 物资运输',
}

export const AIRCRAFT_PROFILES = TARGETS.map((t) => {
  const key = t.id
  const baseFacility = facilityById(t.base)
  // 主要活动区:该型号的所有航线目的地里,按散列权重排序取前 2
  // 注意:多条航线可能指向同一任务区,必须先按区域去重再排序,否则会出现"同一区域占两个位次"
  const goRoutes = ROUTES_ALL.filter((r) => r.kind === '前往任务区域')
  const areaIds = [...new Set(goRoutes.map((r) => r.to))]
  const areaScores = areaIds.map((aid) => ({
    id: aid,
    name: areaById(aid)?.name || aid,
    taskKind: areaById(aid)?.taskKind || null,
    weight: (hash32(`${key}-${aid}`) % 100) + (aid === goRoutes[0]?.to ? 20 : 0),
  })).sort((a, b) => b.weight - a.weight)
  // 机型与其主要活动区的类型必须自洽:反潜机→反潜区,侦察机/电子战机→侦察区,
  // 否则会出现"侦察机的主要活动区是反潜区"这类一眼可见的矛盾。
  // 首选类型必须排在第一位,因此先按"是否命中首选类型"分组,组内再按权重排序(而不是仅做稳定排序)。
  const PREFER = { 反潜机: '反潜', 侦察机: '侦察', 电子战飞机: '侦察', 预警机: '巡逻', 无人机: '侦察' }
  const preferKind = PREFER[t.type] || null
  const hit = preferKind ? areaScores.filter((a) => a.taskKind === preferKind) : []
  const rest = preferKind ? areaScores.filter((a) => a.taskKind !== preferKind) : areaScores
  const ordered = [...hit, ...rest]
  const mainAreas = ordered.slice(0, 2)
  // 驻扎区:主基地 + 一个备用基地(同型目标的次高频基地)
  const sameModel = TARGETS.filter((x) => x.model === t.model)
  const altBase = sameModel.length > 1 ? sameModel[(hash32(key + 'alt') % (sameModel.length - 1)) + (sameModel[0].id === t.id ? 1 : 0)]?.base : null
  const altFacility = altBase && altBase !== t.base ? facilityById(altBase) : null
  // 加油区:加油机类型给专用空域,其它类型给"航路中转加油空域"
  const tankerRoute = goRoutes[hash32(`${key}-tk`) % goRoutes.length]
  return {
    id: t.id,
    name: t.name,
    type: t.type,
    model: t.model,
    country: t.country,
    adsb: t.adsb,
    confidence: t.confidence,
    activityCount: t.activityCount,
    mainMission: TYPE_MISSION[t.type] || '多用途任务',
    // 主要活动区(带活动次数):位次决定占比,第 1 位约占 60%、第 2 位约占 40%,
    // 保证"排在前面的活动次数更大";次位显式取 min(自身, 首位-1),避免四舍五入后两位并列
    mainAreas: (() => {
      const shares = [0.6, 0.4]
      const raw = mainAreas.map((a, i) => Math.max(2, Math.round(t.activityCount * shares[i] * (0.8 + (a.weight % 40) / 100))))
      return mainAreas.map((a, i) => ({
        ...a,
        rank: i + 1,
        share: shares[i],
        count: i === 0 ? raw[0] : Math.max(2, Math.min(raw[i], raw[0] - 1)),
      }))
    })(),
    // 驻扎区
    station: {
      primary: baseFacility ? { id: t.base, name: baseFacility ? airportById(t.base).name : t.base, stationedCount: baseFacility?.stationedCount ?? 0 } : null,
      alternate: altFacility ? { id: altBase, name: airportById(altBase).name, stationedCount: altFacility.stationedCount } : null,
      note: altFacility ? '主基地 + 1 个备用基地(同型号次高频出现基地)' : '仅观测到单一驻扎基地',
    },
    // 加油区
    refuel: {
      kind: t.type === '加油机' ? '专用加油空域(本机为加油机)' : '航路中转加油空域',
      area: t.type === '加油机' ? '任务区域B1 以北 60km 空域' : `${tankerRoute ? areaById(tankerRoute.to)?.name : '航路'} 附近空域`,
      alt: baseFacility ? `${airportById(t.base).name} 备用` : null,
      note: t.type === '加油机' ? '本机为加油机,按任务样式提供空中加油' : '按航程需求在中转空域接受加油',
    },
    source: t.adsb ? '开源(ADS-B)+闭源' : '闭源',
  }
})
export const profileById = (id) => AIRCRAFT_PROFILES.find((p) => p.id === id)

// 航线三类归口:入航线 / 任务航线 / 出航线(对齐交流口径)
// 入航线 = 从基地前往任务区;出航线 = 从任务区返航/离场,以及基地间转场;
// 任务航线 = 任务区内的作业航路(区域内盘旋/往返扫描),由任务区自身派生,不是转场航线。
// 未知类型按语义兜底(含"返/离"归出航线),不再一律归入入航线,避免系统性高估。
export const ROUTE_CATEGORIES = ['入航线', '任务航线', '出航线']
export function routeCategory(rawKind) {
  if (rawKind === '前往任务区域' || rawKind === '进场') return '入航线'
  if (rawKind === '返航' || rawKind === '离场' || rawKind === '转场') return '出航线'
  if (rawKind === '任务航线') return '任务航线'
  return /返|离|转/.test(rawKind) ? '出航线' : '入航线'
}

// 任务区内的作业航路:每个任务区按自身类型与形态生成一条(区域内轨道),归入"任务航线"
const TASK_AREA_PATTERN = {
  巡逻: '椭圆形',
  待战: '环形',
  跟踪监视: '不规则盘旋',
  侦察: '往返扫描形',
  反潜: '往返扫描形',
}
export const AREA_TASK_ROUTES = TASK_AREAS.map((a) => {
  const k = `taskroute-${a.id}`
  const kind = TASK_AREA_PATTERN[a.taskKind] || '椭圆形'
  return {
    id: `TR-${a.id.replace('TA-', '')}`,
    name: `${a.name} 区内作业航路`,
    from: a.id,
    to: a.id,
    kind: '任务航线',
    areaId: a.id,
    taskKind: a.taskKind,
    pattern: kind,
    supplement: true,
    color: '#aa87f5',
    coords: orbitCoords(a.center, {
      kind: kind === '往返扫描形' ? 'racetrack' : kind === '环形' ? 'circle' : kind === '8字形' ? 'eight' : 'ellipse',
      rx: 0.42,
      ry: 0.26,
      turns: 3,
      rot: -0.35,
    }),
    useCount: sri(`${k}-use`, 40, 180),
    sampleCount: sri(`${k}-sample`, 30, 120),
    targetCount: sri(`${k}-target`, 6, 22),
    altTypical: [sri(`${k}-a1`, 1, 4), sri(`${k}-a2`, 3, 8)],
    spdTypical: [sri(`${k}-s1`, 320, 520), sri(`${k}-s2`, 520, 700)],
    highHours: [sri(`${k}-h1`, 7, 10), sri(`${k}-h2`, 12, 16)],
    distance: pathDistance(a.coords),
  }
})

// 统一航线集合:转场航线(入/出) + 区内作业航路(任务航线)
export const ALL_ROUTE_CATEGORIES = [...ROUTES_ALL, ...AREA_TASK_ROUTES]
export const routeCategoryById = (id) => ALL_ROUTE_CATEGORIES.find((r) => r.id === id)

// ---------- 目标体系 ----------
// 按交流口径组织:任务区类型 → 任务区 → 任务目标 → 活动时间 → 航线 → 机场
export const TARGET_SYSTEM = TASK_KINDS.map((tk) => {
  const areas = TASK_AREAS.filter((a) => a.taskKind === tk)
  return {
    taskKind: tk,
    desc: TASK_KIND_DESC[tk],
    areas: areas.map((a) => {
      const transitRoutes = ROUTES_ALL.filter((r) => r.to === a.id || r.from === a.id)
      const inAreaRoutes = AREA_TASK_ROUTES.filter((r) => r.areaId === a.id)
      const routes = [...transitRoutes, ...inAreaRoutes]
      // 任务目标:按散列稳定取若干目标(与目标活动区口径同源)
      const targets = TARGETS.filter((t) => AIRCRAFT_PROFILES.find((p) => p.id === t.id)?.mainAreas.some((m) => m.id === a.id))
      const airports = [...new Set(routes.map((r) => (r.from.startsWith('AP') ? r.from : r.to)).filter((x) => x.startsWith('AP')))]
      return {
        id: a.id,
        name: a.name,
        taskKind: tk,
        note: a.note,
        targetCount: targets.length,
        targets: targets.slice(0, 12).map((t) => ({ id: t.id, name: t.name, model: t.model, type: t.type, country: t.country, activityCount: t.activityCount })),
        routes: routes.map((r) => ({ id: r.id, name: r.name, kind: routeCategory(r.kind), rawKind: r.kind, useCount: r.useCount })),
        airports: airports.map((id) => ({ id, name: airportById(id)?.name || id })),
        activeHours: a.id === 'TA-A1' ? '09:00-11:00 / 14:00-16:00' : `${String(sri(`${a.id}-h1`, 6, 12)).padStart(2, '0')}:00-${String(sri(`${a.id}-h2`, 13, 18)).padStart(2, '0')}:00`,
        activityCount: (hash32(`${a.id}-ac`) % 80) + 20,
      }
    }),
  }
})

export { rand, ri, rf, pick }
