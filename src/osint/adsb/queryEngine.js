// 开源航迹（ADS-B）区域历史飞行检索与双维度聚合引擎
// 统一融合：实测多点 UTC 时序航迹、跨午夜连续时段匹配、多时区对齐、
// 预设/手绘/收藏矩形空域裁剪、呼号+航线视图 与 物理机体 (ICAO) 聚合视图

export const WEEK_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const WEEK_SHORT = ['一', '二', '三', '四', '五', '六', '日']

export const DEFAULT_BOUNDS = { lonMin: -7.6, lonMax: 16.4, latMin: 33.4, latMax: 44.8 }

export const TZ_OPTIONS = [
  { value: 1, label: '战区当地时 (UTC+1)', short: 'UTC+1 战区时', compact: 'UTC+1' },
  { value: 0, label: '协调世界时 (UTC)', short: 'UTC', compact: 'UTC' },
  { value: 8, label: '北京时间 (UTC+8)', short: 'UTC+8 北京时', compact: 'UTC+8' },
]

export const SHAPE_META = {
  DIRECT: { key: 'DIRECT', label: '点对点直飞', tone: 'sky' },
  DETOUR_OR_ORBIT: { key: 'DETOUR_OR_ORBIT', label: '跑马道 / 区域盘旋', tone: 'amber' },
  SCRAPE: { key: 'SCRAPE', label: '抵近擦边折返', tone: 'danger' },
}

export const TYPECAT_META = {
  AIRLINER: { key: 'AIRLINER', label: '商业客机', short: '商业客机', color: '#38bdf8' },
  ISR_PATROL: { key: 'ISR_PATROL', label: '反潜/侦察/特种巡逻', short: '反潜/侦察/特种', color: '#fb7185' },
  TRAINER_TAC: { key: 'TRAINER_TAC', label: '战术教练/近海巡逻', short: '战术教练/巡逻', color: '#fb923c' },
  TANKER_TRANS: { key: 'TANKER_TRANS', label: '军用运输/空中加油', short: '军用运输/加油', color: '#c084fc' },
}

export const ALT_BAND_OPTIONS = [
  { value: '', label: '全部高度层' },
  { value: 'LOW_MID', label: '中低空 (<20,000 ft)' },
  { value: 'HIGH', label: '中高空 (20k–30k ft)' },
  { value: 'VHIGH', label: '高空巡航 (>30,000 ft)' },
]

export const DEFAULT_DATE_RANGE = { start: '2026-11-01', end: '2026-11-30' }

// 离线/底图加载前战术陆地轮廓（西地中海—北非空域）
export const LAND_POLYS = [
  [[-7.2, 44.6], [3.2, 44.6], [3.2, 42.4], [2.2, 41.4], [0.7, 40.7], [-0.3, 39.5], [0.1, 38.8], [-0.7, 37.8], [-1.6, 37.5], [-2.3, 36.8], [-4.4, 36.7], [-5.4, 36.0], [-6.3, 36.5], [-7.2, 37.1], [-7.2, 44.6]],
  [[3.2, 44.6], [16.0, 44.6], [16.0, 38.0], [15.1, 39.0], [13.8, 40.9], [12.3, 41.8], [10.3, 43.7], [9.0, 44.4], [7.5, 43.8], [5.4, 43.3], [3.2, 42.4], [3.2, 44.6]],
  [[-7.2, 35.6], [-5.3, 35.9], [-4.0, 35.2], [-2.2, 35.1], [-0.6, 35.8], [0.5, 36.3], [1.8, 36.6], [3.2, 36.8], [5.1, 36.8], [7.2, 37.0], [8.6, 36.9], [10.2, 37.2], [11.1, 37.0], [10.6, 35.8], [11.1, 34.7], [10.8, 33.6], [-7.2, 33.6], [-7.2, 35.6]],
  [[12.4, 37.9], [14.2, 38.1], [15.6, 38.2], [15.2, 36.7], [13.5, 37.1], [12.4, 37.9]],
  [[8.2, 41.0], [9.7, 41.2], [9.8, 39.1], [8.4, 39.0], [8.2, 41.0]],
  [[8.6, 42.6], [9.5, 43.0], [9.4, 41.4], [8.7, 41.6], [8.6, 42.6]],
  [[2.4, 39.8], [3.4, 39.9], [3.3, 39.3], [2.4, 39.3], [2.4, 39.8]],
  [[1.2, 39.1], [1.6, 39.1], [1.5, 38.8], [1.2, 38.9], [1.2, 39.1]],
]

// 预设重点查询空域（并集支持下拉选择与地图快捷切换，同时允许自由手绘与本地收藏）
export const PRESET_ZONES = [
  {
    id: 'preset-algiers-sea',
    name: '阿尔及尔外海侦巡区',
    preset: true,
    box: [1.55, 36.75, 5.85, 38.75],
    desc: '覆盖阿尔及尔以北海上跑马道、空中加油锚点及北非—欧洲航路交汇段',
  },
  {
    id: 'preset-spain-se',
    name: '西班牙东南驻训区',
    preset: true,
    box: [-1.65, 36.90, 1.35, 38.45],
    desc: '覆盖圣哈维尔空军基地外海本场闭环训练与抵近折返通道',
  },
  {
    id: 'preset-west-med',
    name: '西地中海主航路带',
    preset: true,
    box: [0.50, 36.45, 7.20, 42.10],
    desc: '覆盖阿尔及利亚往返法南、巴塞罗那商业干线与海上巡逻叠加空域',
  },
]

// 8 座西地中海—北非核心机场与军用基地
export const AIRPORTS_MAP = {
  DAAG: {
    id: 'DAAG', code: 'DAAG', iata: 'ALG', name: '阿尔及尔胡阿里机场', shortName: '阿尔及尔', country: '阿尔及利亚',
    lon: 3.215, lat: 36.691, coords: [3.215, 36.691], nature: 'CIVIL',
    role: '阿尔及利亚首都国际航空枢纽，连接法南与伊比利亚半岛的核心干线门户',
  },
  LFML: {
    id: 'LFML', code: 'LFML', iata: 'MRS', name: '马赛普罗旺斯机场', shortName: '马赛', country: '法国',
    lon: 5.214, lat: 43.439, coords: [5.214, 43.439], nature: 'CIVIL',
    role: '法南地中海沿岸核心国际枢纽，亦承接外包特种公务机过站保障',
  },
  LEBL: {
    id: 'LEBL', code: 'LEBL', iata: 'BCN', name: '巴塞罗那机场', shortName: '巴塞罗那', country: '西班牙',
    lon: 2.078, lat: 41.297, coords: [2.078, 41.297], nature: 'CIVIL',
    role: '西班牙地中海西岸主力国际客运枢纽',
  },
  DTTA: {
    id: 'DTTA', code: 'DTTA', iata: 'TUN', name: '突尼斯迦太基机场', shortName: '突尼斯', country: '突尼斯',
    lon: 10.227, lat: 36.851, coords: [10.227, 36.851], nature: 'CIVIL',
    role: '突尼斯首都国际门户与马格里布东西向航线枢纽',
  },
  GMMN: {
    id: 'GMMN', code: 'GMMN', iata: 'CMN', name: '卡萨布兰卡机场', shortName: '卡萨布兰卡', country: '摩洛哥',
    lon: -6.30, lat: 34.45, coords: [-6.30, 34.45], nature: 'CIVIL',
    role: '摩洛哥最大国际干线航空枢纽',
  },
  LELC: {
    id: 'LELC', code: 'LELC', iata: 'MJV', name: '圣哈维尔空军基地', shortName: '圣哈维尔', country: '西班牙',
    lon: -0.803, lat: 37.775, coords: [-0.803, 37.775], nature: 'MILITARY',
    role: '西班牙空军飞行学院主基地，常态化组织 PC-21 近海闭环战术训练',
  },
  LERT: {
    id: 'LERT', code: 'LERT', iata: 'ROZ', name: '罗塔海军航空站', shortName: '罗塔', country: '西班牙',
    lon: -6.349, lat: 36.645, coords: [-6.349, 36.645], nature: 'MILITARY',
    role: '直布罗陀西口联合海空战略支点，保障加油机与侦察机跨地中海投送',
  },
  LICZ: {
    id: 'LICZ', code: 'LICZ', iata: 'NSY', name: '西戈内拉海军航空站', shortName: '西戈内拉', country: '意大利',
    lon: 14.922, lat: 37.402, coords: [14.922, 37.402], nature: 'MILITARY',
    role: '北约中地中海核心侦察、反潜巡逻与多国加油机保障枢纽',
  },
}

export const AIRPORTS_LIST = Object.values(AIRPORTS_MAP)

// 10 架物理航空器档案（军用/政府特种 + 民航商业）
export const AIRCRAFT_DB = {
  AE1D42: {
    icao: 'AE1D42', reg: '169328', type: 'P8', typeDesc: 'P-8A 海神反潜巡逻机',
    typeCat: 'ISR_PATROL', country: '美国', op: '美国海军 VP-46 巡逻中队', isMil: true,
    note: '高频赴阿尔及尔以北公海实施长航时跑马道反潜与海面侦察，单机多任务动态换号且存在静默呼号架次。',
  },
  '359643': {
    icao: '359643', reg: 'E.27-19', type: 'PC21', typeDesc: 'PC-21 战术教练/巡逻机',
    typeCat: 'TRAINER_TAC', country: '西班牙', op: '西班牙空军飞行学院', isMil: true,
    note: '常驻圣哈维尔空军基地 (LELC)，工作日早间执行原场起降海上闭环科目，轮换使用 MRL11/MRL19 呼号。',
  },
  '359648': {
    icao: '359648', reg: 'E.27-24', type: 'PC21', typeDesc: 'PC-21 战术教练/巡逻机',
    typeCat: 'TRAINER_TAC', country: '西班牙', op: '西班牙空军飞行学院', isMil: true,
    note: '与 359643 同属西班牙空军飞行学院编队，共同套飞 MRL11 训练任务呼号。',
  },
  '480C43': {
    icao: '480C43', reg: 'T-057', type: 'A332', typeDesc: 'A330-200 MRTT 加油机',
    typeCat: 'TANKER_TRANS', country: '荷兰', op: '北约多国 MRTT 机队', isMil: true,
    note: '执飞罗塔至西戈内拉跨海加油走廊，在西地中海中部 FL240 实施阶段性跑马道盘旋。',
  },
  '480C45': {
    icao: '480C45', reg: 'T-059', type: 'A332', typeDesc: 'A330-200 MRTT 加油机',
    typeCat: 'TANKER_TRANS', country: '荷兰', op: '北约多国 MRTT 机队', isMil: true,
    note: '与 480C43 轮换执飞北约固定任务呼号 MMF67，航迹与加油锚点高度重合。',
  },
  '4D22A9': {
    icao: '4D22A9', reg: '9H-ISR', type: 'CL60', typeDesc: '挑战者 650 特种电侦型',
    typeCat: 'ISR_PATROL', country: '马耳他', op: '外包防务侦察承包商', isMil: true,
    note: '外籍民用注册号改装特种电侦平台，专于周末跨午夜时段自马赛南下阿尔及尔外海抵近擦边后转飞罗塔。',
  },
  '0A0044': {
    icao: '0A0044', reg: '7T-VJV', type: 'A332', typeDesc: 'Airbus A330-200 客机',
    typeCat: 'AIRLINER', country: '阿尔及利亚', op: '阿尔及利亚航空', isMil: false,
    note: '阿尔及利亚航空主力宽体客机，跨线执飞 DAAG → LFML 与 DAAG → LEBL 两条商业干线。',
  },
  '0A0048': {
    icao: '0A0048', reg: '7T-VKO', type: 'B738', typeDesc: 'Boeing 737-800 客机',
    typeCat: 'AIRLINER', country: '阿尔及利亚', op: '阿尔及利亚航空', isMil: false,
    note: '与 0A0044 轮换执飞 DAH1004 定期早班，航路走廊高度稳定。',
  },
  '0A0051': {
    icao: '0A0051', reg: '7T-VKR', type: 'B738', typeDesc: 'Boeing 737-800 客机',
    typeCat: 'AIRLINER', country: '阿尔及利亚', op: '阿尔及利亚航空', isMil: false,
    note: '执飞阿尔及尔至巴塞罗那定期商业客运航班 DAH1022。',
  },
  '020118': {
    icao: '020118', reg: 'CN-RGH', type: 'B738', typeDesc: 'Boeing 737-800 客机',
    typeCat: 'AIRLINER', country: '摩洛哥', op: '摩洛哥皇家航空', isMil: false,
    note: '单机固定执飞卡萨布兰卡至突尼斯迦太基干线航班 RAM960。',
  },
}

// ICAO 专属辨识色板（地图、图例、悬停卡、列表、区域排行全局 100% 统一）
export const ICAO_COLORS = {
  AE1D42: '#fb7185', // 绯红
  '359643': '#fb923c', // 琥珀橙
  '359648': '#facc15', // 金黄
  '480C43': '#c084fc', // 亮紫
  '480C45': '#f472b6', // 粉玫
  '4D22A9': '#e879f9', // 洋红
  '0A0044': '#38bdf8', // 天蓝
  '0A0048': '#34d399', // 翠绿
  '0A0051': '#2dd4bf', // 青碧
  '020118': '#60a5fa', // 蔚蓝
}

const FALLBACK_PALETTE = ['#38bdf8', '#fb923c', '#34d399', '#fb7185', '#facc15', '#c084fc', '#2dd4bf', '#60a5fa']

export function getIcaoColor(icao) {
  const key = String(icao || '').toUpperCase()
  if (ICAO_COLORS[key]) return ICAO_COLORS[key]
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return FALLBACK_PALETTE[h % FALLBACK_PALETTE.length]
}

// ---------- 多点真实航迹生成器 ----------
function buildDirectTrack(oCode, dCode, cruiseAlt, cruiseGs, durMin, bend = 0.25) {
  const o = AIRPORTS_MAP[oCode]
  const d = AIRPORTS_MAP[dCode]
  const steps = 24
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const lon = o.lon + (d.lon - o.lon) * t + Math.sin(t * Math.PI) * bend
    const lat = o.lat + (d.lat - o.lat) * t + Math.sin(t * Math.PI) * (bend * 0.42)
    let alt = cruiseAlt
    let gs = cruiseGs
    if (t < 0.16) {
      alt = Math.round(600 + (cruiseAlt - 600) * (t / 0.16))
      gs = Math.round(165 + (cruiseGs - 165) * (t / 0.16))
    } else if (t > 0.84) {
      alt = Math.round(600 + (cruiseAlt - 600) * ((1 - t) / 0.16))
      gs = Math.round(160 + (cruiseGs - 160) * ((1 - t) / 0.16))
    }
    pts.push([+lon.toFixed(4), +lat.toFixed(4), alt, gs, +(t * durMin).toFixed(1)])
  }
  return pts
}

function buildMaritimeRacetrack(durMin, shiftLon = 0, shiftLat = 0) {
  const cx = 3.55 + shiftLon
  const cy = 37.65 + shiftLat
  const rx = 1.05
  const ry = 0.34
  const raw = [
    [8.4, 38.25, 23500, 395], [6.8, 38.05, 21000, 370], [5.2, 37.88, 17800, 325],
    [cx + rx, cy + ry * 0.4, 16200, 275], [cx + rx * 0.5, cy + ry, 15800, 265],
    [cx - rx * 0.5, cy + ry, 15600, 262], [cx - rx, cy + ry * 0.3, 15500, 258],
    [cx - rx, cy - ry * 0.35, 15500, 260], [cx - rx * 0.5, cy - ry, 15600, 264],
    [cx + rx * 0.5, cy - ry, 15800, 268], [cx + rx, cy - ry * 0.35, 16000, 272],
    [cx + rx, cy + ry * 0.35, 15900, 268], [cx + rx * 0.45, cy + ry, 15700, 262],
    [cx - rx * 0.55, cy + ry, 15400, 255], [cx - rx, cy + ry * 0.25, 15200, 252],
    [cx - rx, cy - ry * 0.35, 15300, 256], [cx - rx * 0.45, cy - ry, 15500, 260],
    [cx + rx * 0.55, cy - ry, 15800, 268], [cx + rx, cy - ry * 0.2, 16800, 295],
    [5.6, 38.15, 20500, 360], [7.6, 38.42, 24200, 405],
  ]
  return raw.map((p, i) => [+(p[0]).toFixed(4), +(p[1]).toFixed(4), p[2], p[3], +((i / (raw.length - 1)) * durMin).toFixed(1)])
}

function buildLocalBaseLoop(baseCode, durMin, drift = 0) {
  const b = AIRPORTS_MAP[baseCode]
  const cx = 0.24 + drift
  const cy = 37.55 + drift * 0.5
  const raw = [
    [b.lon + 0.02, b.lat - 0.01, 950, 135], [-0.35, 37.72, 7200, 215], [0.05, 37.85, 14500, 255],
    [cx + 0.58, cy + 0.28, 17800, 265], [cx + 0.65, cy - 0.18, 18200, 260], [cx + 0.10, cy - 0.36, 18000, 258],
    [cx - 0.42, cy - 0.12, 17600, 254], [cx - 0.30, cy + 0.30, 18400, 262], [cx + 0.48, cy + 0.26, 18500, 265],
    [cx + 0.56, cy - 0.22, 17900, 258], [cx - 0.05, cy - 0.34, 16200, 248], [-0.45, 37.65, 8400, 210],
    [b.lon + 0.01, b.lat - 0.01, 800, 128],
  ]
  return raw.map((p, i) => [+(p[0]).toFixed(4), +(p[1]).toFixed(4), p[2], p[3], +((i / (raw.length - 1)) * durMin).toFixed(1)])
}

function buildTankerCorridor(durMin, shift = 0) {
  const o = AIRPORTS_MAP.LERT
  const d = AIRPORTS_MAP.LICZ
  const raw = [
    [o.lon + 0.03, o.lat, 1100, 170], [-4.9, 36.25, 18500, 355], [-3.1, 36.45, 25000, 415],
    [-0.9, 37.15, 26000, 420], [1.6, 37.95 + shift, 24500, 380], [3.1, 38.30 + shift, 24000, 355],
    [4.4, 38.32 + shift, 24000, 350], [4.5, 37.92 + shift, 24000, 350], [3.0, 37.90 + shift, 24000, 352],
    [4.8, 38.15 + shift, 25500, 405], [7.8, 38.10, 29000, 435], [11.4, 37.80, 27000, 425],
    [13.8, 37.55, 11500, 290], [d.lon - 0.03, d.lat + 0.01, 1050, 165],
  ]
  return raw.map((p, i) => [+(p[0]).toFixed(4), +(p[1]).toFixed(4), p[2], p[3], +((i / (raw.length - 1)) * durMin).toFixed(1)])
}

function buildNightScrapeTrack(durMin, shift = 0) {
  const o = AIRPORTS_MAP.LFML
  const d = AIRPORTS_MAP.LERT
  const raw = [
    [o.lon, o.lat - 0.02, 1200, 165], [4.8, 41.6, 28000, 415], [4.5, 39.6, 26500, 395],
    [4.35 + shift, 37.95, 21500, 340], [3.60 + shift, 37.30, 18500, 310], [2.35 + shift, 37.18, 18200, 305],
    [1.65 + shift, 37.45, 19800, 325], [-0.6, 36.85, 25500, 390], [-2.8, 36.35, 27500, 410],
    [-4.8, 36.25, 19000, 345], [d.lon + 0.02, d.lat - 0.01, 950, 155],
  ]
  return raw.map((p, i) => [+(p[0]).toFixed(4), +(p[1]).toFixed(4), p[2], p[3], +((i / (raw.length - 1)) * durMin).toFixed(1)])
}

function computeBearing(lon1, lat1, lon2, lat2) {
  const rad = Math.PI / 180
  const dLon = (lon2 - lon1) * rad
  const y = Math.sin(dLon) * Math.cos(lat2 * rad)
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos(dLon)
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360)
}

function densifyPoints(pts, startMs) {
  const dense = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const dt = b[4] - a[4]
    const subs = Math.max(1, Math.ceil(dt / 2))
    const heading = computeBearing(a[0], a[1], b[0], b[1])
    for (let k = 0; k < subs; k++) {
      const r = k / subs
      const off = a[4] + dt * r
      dense.push({
        lon: a[0] + (b[0] - a[0]) * r,
        lat: a[1] + (b[1] - a[1]) * r,
        alt: Math.round(a[2] + (b[2] - a[2]) * r),
        gs: Math.round(a[3] + (b[3] - a[3]) * r),
        heading,
        offMin: off,
        utcMs: startMs + off * 60000,
      })
    }
  }
  const prev = pts[pts.length - 2]
  const last = pts[pts.length - 1]
  dense.push({
    lon: last[0],
    lat: last[1],
    alt: last[2],
    gs: last[3],
    heading: prev ? computeBearing(prev[0], prev[1], last[0], last[1]) : 0,
    offMin: last[4],
    utcMs: startMs + last[4] * 60000,
  })
  return dense
}

const utcMs = iso => Date.parse(`${iso}Z`)

const RAW_FLIGHTS = [
  // 美军 P-8A（同机 AE1D42：4 次抵近阿尔及尔外海，4 个不同呼号含 1 次无呼号，起降未知）
  { id: 'F-101', icao: 'AE1D42', call: 'VVPS04', startUtc: '2026-11-06T08:15:00', dur: 168, origin: null, dest: null, shape: 'DETOUR_OR_ORBIT', pts: buildMaritimeRacetrack(168, 0.00, 0.00) },
  { id: 'F-102', icao: 'AE1D42', call: 'NAVY81', startUtc: '2026-11-10T08:25:00', dur: 165, origin: null, dest: null, shape: 'DETOUR_OR_ORBIT', pts: buildMaritimeRacetrack(165, -0.14, 0.06) },
  { id: 'F-103', icao: 'AE1D42', call: '', startUtc: '2026-11-17T08:10:00', dur: 162, origin: null, dest: null, shape: 'DETOUR_OR_ORBIT', pts: buildMaritimeRacetrack(162, 0.10, -0.05) },
  { id: 'F-104', icao: 'AE1D42', call: 'TALON12', startUtc: '2026-11-27T08:30:00', dur: 170, origin: null, dest: null, shape: 'DETOUR_OR_ORBIT', pts: buildMaritimeRacetrack(170, -0.06, 0.03) },

  // 西班牙空军 PC-21（低空反演本场闭环 LELC ↺ LELC，359643 执飞 3 次含 2 个呼号 + 359648 执飞 1 次）
  { id: 'F-201', icao: '359643', call: 'MRL11', startUtc: '2026-11-04T07:40:00', dur: 72, origin: 'LELC', dest: 'LELC', shape: 'DETOUR_OR_ORBIT', pts: buildLocalBaseLoop('LELC', 72, 0.00) },
  { id: 'F-202', icao: '359643', call: 'MRL11', startUtc: '2026-11-11T07:45:00', dur: 70, origin: 'LELC', dest: 'LELC', shape: 'DETOUR_OR_ORBIT', pts: buildLocalBaseLoop('LELC', 70, 0.07) },
  { id: 'F-203', icao: '359648', call: 'MRL11', startUtc: '2026-11-18T07:50:00', dur: 74, origin: 'LELC', dest: 'LELC', shape: 'DETOUR_OR_ORBIT', pts: buildLocalBaseLoop('LELC', 74, -0.06) },
  { id: 'F-204', icao: '359643', call: 'MRL19', startUtc: '2026-11-26T08:05:00', dur: 68, origin: 'LELC', dest: 'LELC', shape: 'DETOUR_OR_ORBIT', pts: buildLocalBaseLoop('LELC', 68, 0.04) },

  // 北约 MRTT 加油机（固定任务呼号 MMF67，480C43 & 480C45 轮飞 LERT → LICZ）
  { id: 'F-301', icao: '480C43', call: 'MMF67', startUtc: '2026-11-05T11:30:00', dur: 195, origin: 'LERT', dest: 'LICZ', shape: 'DETOUR_OR_ORBIT', pts: buildTankerCorridor(195, 0.00) },
  { id: 'F-302', icao: '480C43', call: 'MMF67', startUtc: '2026-11-19T11:40:00', dur: 200, origin: 'LERT', dest: 'LICZ', shape: 'DETOUR_OR_ORBIT', pts: buildTankerCorridor(200, 0.08) },
  { id: 'F-303', icao: '480C45', call: 'MMF67', startUtc: '2026-11-26T11:35:00', dur: 190, origin: 'LERT', dest: 'LICZ', shape: 'DETOUR_OR_ORBIT', pts: buildTankerCorridor(190, -0.06) },

  // 跨午夜外籍特种改装公务机（4D22A9：马耳他机飞 法国LFML → 西班牙LERT，深夜擦边折返，1次有呼号 1次无呼号）
  { id: 'F-401', icao: '4D22A9', call: 'CLX902', startUtc: '2026-11-14T22:10:00', dur: 150, origin: 'LFML', dest: 'LERT', shape: 'SCRAPE', pts: buildNightScrapeTrack(150, 0.00) },
  { id: 'F-402', icao: '4D22A9', call: '', startUtc: '2026-11-28T22:25:00', dur: 148, origin: 'LFML', dest: 'LERT', shape: 'SCRAPE', pts: buildNightScrapeTrack(148, -0.10) },

  // 商业定期民航（0A0044 跨飞两条航线 DAAG→LFML & DAAG→LEBL）
  { id: 'F-501', icao: '0A0044', call: 'DAH1004', startUtc: '2026-11-02T08:10:00', dur: 92, origin: 'DAAG', dest: 'LFML', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LFML', 36000, 455, 92, 0.25) },
  { id: 'F-502', icao: '0A0048', call: 'DAH1004', startUtc: '2026-11-09T08:14:00', dur: 90, origin: 'DAAG', dest: 'LFML', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LFML', 35000, 448, 90, 0.16) },
  { id: 'F-503', icao: '0A0044', call: 'DAH1004', startUtc: '2026-11-16T08:12:00', dur: 94, origin: 'DAAG', dest: 'LFML', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LFML', 37000, 462, 94, 0.34) },
  { id: 'F-504', icao: '0A0048', call: 'DAH1004', startUtc: '2026-11-23T08:18:00', dur: 91, origin: 'DAAG', dest: 'LFML', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LFML', 35500, 452, 91, 0.20) },
  { id: 'F-505', icao: '0A0044', call: 'DAH1004', startUtc: '2026-11-25T08:15:00', dur: 93, origin: 'DAAG', dest: 'LFML', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LFML', 36500, 458, 93, 0.28) },

  { id: 'F-506', icao: '0A0051', call: 'DAH1022', startUtc: '2026-11-04T09:05:00', dur: 78, origin: 'DAAG', dest: 'LEBL', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LEBL', 34000, 445, 78, -0.22) },
  { id: 'F-507', icao: '0A0044', call: 'DAH1022', startUtc: '2026-11-18T09:10:00', dur: 80, origin: 'DAAG', dest: 'LEBL', shape: 'DIRECT', pts: buildDirectTrack('DAAG', 'LEBL', 35000, 450, 80, -0.14) },

  { id: 'F-508', icao: '020118', call: 'RAM960', startUtc: '2026-11-12T10:00:00', dur: 142, origin: 'GMMN', dest: 'DTTA', shape: 'DIRECT', pts: buildDirectTrack('GMMN', 'DTTA', 37000, 460, 142, 0.35) },
  { id: 'F-509', icao: '020118', call: 'RAM960', startUtc: '2026-11-26T10:05:00', dur: 140, origin: 'GMMN', dest: 'DTTA', shape: 'DIRECT', pts: buildDirectTrack('GMMN', 'DTTA', 36500, 456, 140, 0.26) },
]

export const pad2 = n => String(Math.floor(n)).padStart(2, '0')
export const parseHHMM = s => Number(String(s || '00:00').slice(0, 2)) * 60 + Number(String(s || '00:00').slice(3, 5))

export function toLocalParts(ms, tzHours = 1) {
  const d = new Date(ms + tzHours * 3600000)
  const yyyy = d.getUTCFullYear()
  const mm = pad2(d.getUTCMonth() + 1)
  const dd = pad2(d.getUTCDate())
  const hh = d.getUTCHours()
  const mi = d.getUTCMinutes()
  const monDay = (d.getUTCDay() + 6) % 7 // 0=周一 .. 6=周日
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    day: monDay,
    hour: hh,
    minOfDay: hh * 60 + mi,
    clock: `${pad2(hh)}:${pad2(mi)}`,
  }
}

export function tzShortLabel(tzHours = 1) {
  return TZ_OPTIONS.find(t => t.value === Number(tzHours))?.short || `UTC+${tzHours}`
}

export function fmtBoxText(box) {
  if (!box || box.length !== 4) return ''
  const lonStr = v => `${Math.abs(v).toFixed(2)}°${v >= 0 ? 'E' : 'W'}`
  return `${box[1].toFixed(2)}°N–${box[3].toFixed(2)}°N, ${lonStr(box[0])}–${lonStr(box[2])}`
}

export function inBox(pt, box) {
  if (!box) return true
  return pt.lon >= box[0] && pt.lon <= box[2] && pt.lat >= box[1] && pt.lat <= box[3]
}

export function matchTimeOfDay(minOfDay, startMin, endMin) {
  return startMin <= endMin
    ? (minOfDay >= startMin && minOfDay <= endMin)
    : (minOfDay >= startMin || minOfDay <= endMin)
}

export function altBandOf(altFt) {
  return altFt < 20000 ? 'LOW_MID' : (altFt <= 30000 ? 'HIGH' : 'VHIGH')
}

// 标准化历史航迹样本全集（兼容查询引擎与单架次/机场/航空器档案）
export const QUERY_FLIGHTS = RAW_FLIGHTS.map(f => {
  const ac = AIRCRAFT_DB[f.icao]
  const oAp = f.origin ? AIRPORTS_MAP[f.origin] : null
  const dAp = f.dest ? AIRPORTS_MAP[f.dest] : null
  const isLocalLoop = !!(f.origin && f.dest && f.origin === f.dest)
  const routeLabel = !f.origin && !f.dest
    ? '起降未知（海上高空活动）'
    : (isLocalLoop ? `${f.origin} ↺ ${f.dest}（本场闭环）` : `${f.origin} → ${f.dest}`)
  const startMs = utcMs(f.startUtc)
  const densePts = densifyPoints(f.pts, startMs)
  const startUtcMin = Number(f.startUtc.slice(11, 13)) * 60 + Number(f.startUtc.slice(14, 16))
  const points = f.pts.map((p, idx) => {
    const next = f.pts[idx + 1]
    const prev = f.pts[idx - 1]
    const heading = next
      ? computeBearing(p[0], p[1], next[0], next[1])
      : (prev ? computeBearing(prev[0], prev[1], p[0], p[1]) : 0)
    const minute = Math.round(startUtcMin + p[4])
    const hh = pad2(Math.floor((minute % 1440) / 60))
    const mm = pad2(minute % 60)
    return {
      minute,
      clock: `${hh}:${mm}`,
      coords: [p[0], p[1]],
      altitude: p[2],
      speed: p[3],
      heading,
    }
  })
  const maxAltitude = Math.max(...points.map(p => p.altitude))
  const dayUtc = (new Date(startMs).getUTCDay() + 6) % 7 + 1

  return {
    ...f,
    ac,
    isMil: ac.isMil,
    mil: ac.isMil,
    hex: f.icao,
    callsign: f.call || '[无呼号]',
    reg: ac.reg,
    acType: ac.type,
    acTypeDesc: ac.typeDesc,
    typeCat: ac.typeCat,
    typeCatLabel: TYPECAT_META[ac.typeCat]?.short || ac.type,
    countryName: ac.country,
    operator: ac.op,
    isLocalLoop,
    hasOd: Boolean(f.origin || f.dest),
    route: routeLabel,
    routeLabel,
    destination: f.dest,
    originCountry: oAp ? oAp.country : '未知',
    destCountry: dAp ? dAp.country : '未知',
    startMs,
    endMs: startMs + f.dur * 60000,
    start: startUtcMin,
    end: startUtcMin + f.dur,
    duration: f.dur,
    maxAltitude,
    sampleDate: f.startUtc.slice(0, 10),
    days: [dayUtc],
    cnt: 1,
    points,
    densePts,
  }
})

export const QUERY_FLIGHT_BY_ID = Object.fromEntries(QUERY_FLIGHTS.map(f => [f.id, f]))

// 全部可选航线、机场与国家选项（用于顶部查询表单联动）
export const ROUTE_OPTIONS = [...new Set(QUERY_FLIGHTS.map(f => f.routeLabel))]
export const AIRPORT_COUNTRIES = [...new Set(AIRPORTS_LIST.map(a => a.country))].sort()
export const AIRCRAFT_COUNTRIES = [...new Set(Object.values(AIRCRAFT_DB).map(a => a.country))].sort()

// 历史航线总览（HTML 2 航线清单并集，用于地图上方航线快捷图例）
export function buildRouteSummary(rows) {
  const map = new Map()
  for (const f of rows) {
    if (!map.has(f.routeLabel)) {
      map.set(f.routeLabel, { route: f.routeLabel, count: 0, isMil: f.isMil, milCount: 0 })
    }
    const item = map.get(f.routeLabel)
    item.count += 1
    if (f.isMil) item.milCount += 1
  }
  return [...map.values()].sort((a, b) => b.count - a.count)
}

// 核心时空裁剪检索
export function findMatchingFlights(q, activeBox = null, tzHours = 1) {
  const kw = String(q.keyword || '').trim().toLowerCase()
  const daysSet = q.days instanceof Set ? q.days : new Set(q.days || [])
  const startMin = parseHHMM(q.timeStart)
  const endMin = parseHHMM(q.timeEnd)
  const out = []

  for (const f of QUERY_FLIGHTS) {
    if (q.kind === 'mil' && !f.isMil) continue
    if (q.kind === 'civ' && f.isMil) continue
    if (q.route && f.routeLabel !== q.route) continue
    if (q.shape && f.shape !== q.shape) continue
    if (q.origin && f.origin !== q.origin) continue
    if (q.destination && f.dest !== q.destination) continue
    if (q.originCountry && f.originCountry !== q.originCountry) continue
    if (q.destinationCountry && f.destCountry !== q.destinationCountry) continue
    if (q.aircraftCountry && f.ac.country !== q.aircraftCountry) continue
    if (q.typeCat && f.ac.typeCat !== q.typeCat) continue
    if (kw) {
      const hay = `${f.id} ${f.icao} ${f.call} ${f.ac.reg} ${f.ac.type} ${f.ac.typeDesc} ${f.ac.op} ${f.ac.country} ${f.origin || ''} ${f.dest || ''} ${f.routeLabel}`.toLowerCase()
      const terms = kw.split(/\s+/).filter(Boolean)
      if (!terms.every(term => hay.includes(term))) continue
    }

    const hitIndices = []
    const hitSegments = []
    let curSeg = null
    const hitDays = new Set()
    let altSum = 0
    let altMin = Infinity
    let altMax = -Infinity

    for (let i = 0; i < f.densePts.length; i++) {
      const p = f.densePts[i]
      const lp = toLocalParts(p.utcMs, tzHours)
      if (
        inBox(p, activeBox)
        && lp.dateStr >= q.dateStart
        && lp.dateStr <= q.dateEnd
        && (!daysSet.size || daysSet.has(lp.day))
        && matchTimeOfDay(lp.minOfDay, startMin, endMin)
      ) {
        hitIndices.push(i)
        hitDays.add(lp.day)
        altSum += p.alt
        if (p.alt < altMin) altMin = p.alt
        if (p.alt > altMax) altMax = p.alt
        if (!curSeg) {
          curSeg = [p]
          hitSegments.push(curSeg)
        } else {
          curSeg.push(p)
        }
      } else {
        curSeg = null
      }
    }

    if (!hitIndices.length) continue
    const avgAlt = Math.round(altSum / hitIndices.length)
    if (q.altBand && altBandOf(avgAlt) !== q.altBand) continue

    const firstHit = f.densePts[hitIndices[0]]
    const lastHit = f.densePts[hitIndices[hitIndices.length - 1]]
    const firstLp = toLocalParts(firstHit.utcMs, tzHours)
    const lastLp = toLocalParts(lastHit.utcMs, tzHours)
    const dwellMin = Math.max(2, Math.round((lastHit.utcMs - firstHit.utcMs) / 60000))
    const crossesDay = firstLp.dateStr !== lastLp.dateStr

    out.push({
      ...f,
      hitIndices,
      hitSegments,
      hitDays: [...hitDays].sort((a, b) => a - b),
      hitDateStr: firstLp.dateStr,
      hitStartHour: firstLp.hour,
      hitStartClock: firstLp.clock,
      hitEndClock: lastLp.clock + (crossesDay ? '(+1d)' : ''),
      hitStartUtcMs: firstHit.utcMs,
      hitEndUtcMs: lastHit.utcMs,
      dwellMin,
      zoneAvgAlt: avgAlt,
      zoneMinAlt: altMin,
      zoneMaxAlt: altMax,
    })
  }

  return out.sort((a, b) => b.hitStartUtcMs - a.hitStartUtcMs)
}

// 双视图分组构造：'callroute'（呼号+航线） | 'icao'（物理机体 ICAO）
export function buildViewGroups(rows, view = 'callroute') {
  const map = new Map()
  for (const f of rows) {
    const key = view === 'callroute'
      ? `${f.call || '[无呼号]'} | ${f.routeLabel}`
      : f.icao
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(f)
  }

  const groups = [...map.entries()].map(([key, recs]) => {
    recs.sort((a, b) => b.hitStartUtcMs - a.hitStartUtcMs)
    const first = recs[0]
    const daysSet = new Set()
    recs.forEach(r => r.hitDays.forEach(d => daysSet.add(d)))
    const daysArr = [...daysSet].sort((a, b) => a - b)
    const obsDays = new Set(recs.map(r => r.hitDateStr)).size
    const avgDwell = Math.round(recs.reduce((s, r) => s + r.dwellMin, 0) / recs.length)
    const avgAlt = Math.round(recs.reduce((s, r) => s + r.zoneAvgAlt, 0) / recs.length)
    const minStartClock = recs.map(r => r.hitStartClock).sort()[0]
    const maxEndClock = recs.map(r => r.hitEndClock.replace('(+1d)', '')).sort().slice(-1)[0]

    const callCounts = new Map()
    const routeCounts = new Map()
    const icaoCounts = new Map()
    for (const r of recs) {
      const c = r.call || '[无呼号]'
      callCounts.set(c, (callCounts.get(c) || 0) + 1)
      routeCounts.set(r.routeLabel, (routeCounts.get(r.routeLabel) || 0) + 1)
      icaoCounts.set(r.icao, (icaoCounts.get(r.icao) || 0) + 1)
    }
    const callList = [...callCounts.entries()].sort((a, b) => b[1] - a[1])
    const routeList = [...routeCounts.entries()].sort((a, b) => b[1] - a[1])
    const maxIcaoCnt = Math.max(0, ...icaoCounts.values())
    const topIcaos = [...icaoCounts.entries()].filter(([, c]) => c === maxIcaoCnt).map(([k]) => k).sort()

    const apCounts = new Map()
    for (const r of recs) {
      if (r.origin) apCounts.set(r.origin, (apCounts.get(r.origin) || 0) + 1)
      if (r.dest && r.dest !== r.origin) apCounts.set(r.dest, (apCounts.get(r.dest) || 0) + 1)
    }
    const topBase = [...apCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null

    return {
      key,
      recs,
      first,
      isMil: first.isMil,
      count: recs.length,
      newest: first.hitStartUtcMs,
      daysArr,
      daysStr: daysArr.map(d => WEEK_ZH[d]).join('、'),
      obsDays,
      avgDwell,
      avgAlt,
      timeWindowStr: `${minStartClock}–${maxEndClock}`,
      callList,
      routeList,
      uniqueIcaoCount: icaoCounts.size,
      topIcaos,
      topIcaoCnt: maxIcaoCnt,
      topBase,
      color: view === 'icao' ? getIcaoColor(first.icao) : (first.isMil ? '#fb923c' : '#38bdf8'),
    }
  })

  if (view === 'icao') {
    groups.sort((a, b) => (b.count - a.count) || (Number(b.isMil) - Number(a.isMil)) || (b.newest - a.newest))
  } else {
    groups.sort((a, b) => (b.count - a.count) || (b.newest - a.newest))
  }
  return groups
}

// 构建单架物理航空器的完整本体档案画像（供快查卡与完整航空器本体档案页使用）
export function buildAircraftDossier(icao, tzHours = 1) {
  const key = String(icao || '').toUpperCase()
  const ac = AIRCRAFT_DB[key]
  if (!ac) return null

  const allForAc = QUERY_FLIGHTS.filter(f => f.icao === key).sort((a, b) => b.startMs - a.startMs)
  const callMap = new Map()
  const routeMap = new Map()
  const apMap = new Map()
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]
  let altSum = 0
  let durSum = 0
  let maxAlt = 0

  const sorties = allForAc.map(f => {
    const lpS = toLocalParts(f.startMs, tzHours)
    const lpE = toLocalParts(f.endMs, tzHours)
    const cs = f.call || '[无呼号]'
    callMap.set(cs, (callMap.get(cs) || 0) + 1)
    routeMap.set(f.routeLabel, (routeMap.get(f.routeLabel) || 0) + 1)
    if (f.origin) apMap.set(f.origin, (apMap.get(f.origin) || 0) + 1)
    if (f.dest && f.dest !== f.origin) apMap.set(f.dest, (apMap.get(f.dest) || 0) + 1)
    weekdayCounts[lpS.day] += 1
    const fAvgAlt = Math.round(f.densePts.reduce((s, p) => s + p.alt, 0) / f.densePts.length)
    altSum += fAvgAlt
    durSum += f.dur
    if (f.maxAltitude > maxAlt) maxAlt = f.maxAltitude
    return {
      ...f,
      localDate: lpS.dateStr,
      localDay: WEEK_ZH[lpS.day],
      localClock: `${lpS.clock}–${lpE.clock}${lpS.dateStr !== lpE.dateStr ? '(+1d)' : ''}`,
      avgAlt: fAvgAlt,
    }
  })

  const callList = [...callMap.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({
    name,
    count,
    pct: Math.round((count / Math.max(1, sorties.length)) * 100),
  }))
  const routeList = [...routeMap.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({
    name,
    count,
    pct: Math.round((count / Math.max(1, sorties.length)) * 100),
  }))
  const airports = [...apMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([code, count]) => ({ ...AIRPORTS_MAP[code], count }))
    .filter(a => a.code)

  let callMode = { label: '固定呼号', tone: 'emerald' }
  if (callList.length > 1) callMode = { label: `动态换号 (${callList.length}个)`, tone: 'amber' }
  else if (callList[0]?.name === '[无呼号]') callMode = { label: '全程无呼号', tone: 'slate' }

  const activeDays = new Set(sorties.map(s => s.localDate)).size
  return {
    ac,
    color: getIcaoColor(key),
    sorties,
    totalCount: sorties.length,
    activeDays,
    avgDur: sorties.length ? Math.round(durSum / sorties.length) : 0,
    avgAlt: sorties.length ? Math.round(altSum / sorties.length) : 0,
    maxAlt,
    callList,
    callMode,
    routeList,
    airports,
    topBase: airports[0] || null,
    weekdayCounts,
  }
}

// 收藏区域持久化
const SAVED_ZONES_KEY = 'adsb-v3-saved-zones'

export function loadSavedZones() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVED_ZONES_KEY) || '[]')
    if (Array.isArray(raw)) {
      return raw.filter(z => z && typeof z.name === 'string' && Array.isArray(z.box) && z.box.length === 4)
    }
  } catch { /* ignore */ }
  return []
}

export function saveSavedZones(zones) {
  try {
    window.localStorage.setItem(SAVED_ZONES_KEY, JSON.stringify(zones))
    return true
  } catch {
    return false
  }
}
