// 监测区域页面 · 目标轨迹热力梯度演示数据生成器（确定性生成）
// 支持通用多属性搜索（关键词 + 嵌套「且 / 或」条件树）与时间范围实时联查
// 数据空间口径与 world.js 的摩洛哥/直布罗陀/阿尔及利亚边境空域完全对齐
import {
  AIRPORTS,
  COMM_SIGNAL_TYPES,
  COUNTRIES,
  MODELS,
  TYPE_COLORS,
  curveCoords,
  mulberry32,
  orbitCoords,
  RADAR_MODES,
  TARGET_TYPES,
} from './world.js'
import { compileKeywordMatcher, compileRuleMatcher } from '../utils/conditionQuery.js'

// 观测来源字典
export const HEATMAP_SOURCES = ['融合轨迹', '雷达截获', 'ADS-B 观测', '电侦定位']

// 被监视空军基地列表（对齐 world.js 中非友方驻场基地）
const MONITORED_BASES = AIRPORTS.filter((a) => a.relation !== '友方').map((a) => a.name)

// 各目标类型的飞行与电磁载荷特征画像（使高度、速度、雷达、通联等条件筛选能产生真实区分度）
const TYPE_PROFILE = {
  战斗机: {
    alt: [6800, 12800],
    spd: [840, 1460],
    radars: ['跟踪', '边扫描边跟踪', '搜索'],
    comms: ['Link16', 'IFF', 'TACAN', 'TTNT'],
    sources: ['融合轨迹', '雷达截获', '电侦定位'],
  },
  电子战飞机: {
    alt: [7200, 10800],
    spd: [720, 910],
    radars: ['边扫描边跟踪', '跟踪', '搜索'],
    comms: ['TTNT', 'Link16', '卫星通信'],
    sources: ['融合轨迹', '电侦定位', '雷达截获'],
  },
  侦察机: {
    alt: [7600, 13200],
    spd: [560, 860],
    radars: ['地形测绘', '搜索', '边扫描边跟踪'],
    comms: ['卫星通信', 'Link16', 'IFF'],
    sources: ['融合轨迹', '电侦定位', 'ADS-B 观测'],
  },
  预警机: {
    alt: [9200, 11800],
    spd: [710, 840],
    radars: ['搜索', '边扫描边跟踪'],
    comms: ['Link16', '卫星通信', 'TTNT'],
    sources: ['融合轨迹', '雷达截获', 'ADS-B 观测'],
  },
  无人机: {
    alt: [2800, 6600],
    spd: [185, 340],
    radars: ['地形测绘', '跟踪', '搜索'],
    comms: ['卫星通信', 'TTNT'],
    sources: ['融合轨迹', '电侦定位', '雷达截获'],
  },
  反潜机: {
    alt: [650, 2900],
    spd: [290, 440],
    radars: ['搜索', '地形测绘'],
    comms: ['IFF', 'TACAN', '卫星通信'],
    sources: ['融合轨迹', 'ADS-B 观测', '雷达截获'],
  },
  加油机: {
    alt: [7400, 9400],
    spd: [540, 660],
    radars: ['搜索'],
    comms: ['TACAN', 'IFF', 'Link16'],
    sources: ['融合轨迹', 'ADS-B 观测'],
  },
  运输机: {
    alt: [5400, 8600],
    spd: [460, 620],
    radars: ['搜索'],
    comms: ['IFF', 'TACAN', '卫星通信'],
    sources: ['ADS-B 观测', '融合轨迹'],
  },
}

// 各目标类型的典型活动热点与走廊（含驻场基地与国家/地区归属，兼顾已有任务区与未纳管前沿高密区）
const TYPE_CLUSTERS = {
  战斗机: [
    { name: '任务区域A1 巡逻核心', lon: -10.32, lat: 27.24, rx: 0.52, ry: 0.42, count: 85, peakMonth: [4, 9], weight: 0.95, base: '拉约恩空军基地', countries: ['摩洛哥'] },
    { name: '任务区域B1 监视走廊', lon: -8.02, lat: 30.82, rx: 0.55, ry: 0.45, count: 92, peakMonth: [5, 9], weight: 1.0, base: '本格里尔空军基地', countries: ['摩洛哥'] },
    { name: '乌季达-边境东向演训区', lon: -2.42, lat: 34.08, rx: 0.58, ry: 0.44, count: 96, peakMonth: [7, 9], weight: 1.0, base: '乌季达空军基地', countries: ['摩洛哥', '突尼斯'] },
    { name: '本格里尔—B1 进出通道', lon: -7.95, lat: 31.55, rx: 0.46, ry: 0.52, count: 64, peakMonth: [4, 9], weight: 0.78, base: '本格里尔空军基地', countries: ['摩洛哥'] },
    { name: '西迪苏利曼北侧空战区', lon: -5.55, lat: 34.42, rx: 0.48, ry: 0.36, count: 58, peakMonth: [6, 9], weight: 0.82, base: '西迪苏利曼空军基地', countries: ['摩洛哥'] },
  ],
  电子战飞机: [
    { name: '梅克内斯以东电子压制空域', lon: -3.85, lat: 33.75, rx: 0.54, ry: 0.38, count: 72, peakMonth: [6, 9], weight: 0.96, base: '巴萨延空军基地(梅克内斯)', countries: ['摩洛哥', '突尼斯'] },
    { name: 'B1-B2 夹角伴随干扰区', lon: -6.82, lat: 30.18, rx: 0.52, ry: 0.44, count: 66, peakMonth: [5, 9], weight: 0.9, base: '马拉喀什/梅纳拉空军基地', countries: ['摩洛哥'] },
    { name: '任务区域A1 电磁支援扇区', lon: -10.12, lat: 27.45, rx: 0.44, ry: 0.36, count: 48, peakMonth: [4, 8], weight: 0.78, base: '拉约恩空军基地', countries: ['摩洛哥'] },
  ],
  侦察机: [
    { name: '任务区域A2 抵近侦察带', lon: -8.56, lat: 26.22, rx: 0.52, ry: 0.4, count: 82, peakMonth: [4, 9], weight: 0.98, base: '拉约恩空军基地', countries: ['摩洛哥'] },
    { name: '直布罗陀海峡侦察走廊', lon: -5.68, lat: 35.82, rx: 0.65, ry: 0.32, count: 76, peakMonth: [5, 9], weight: 0.92, base: '盖尼特拉空军基地', countries: ['摩洛哥', '突尼斯'] },
    { name: '大西洋近岸纵深扫描带', lon: -11.45, lat: 28.65, rx: 0.42, ry: 0.68, count: 62, peakMonth: [4, 7], weight: 0.82, base: '卡萨布兰卡/穆罕默德五世空军基地', countries: ['摩洛哥'] },
    { name: '地中海西部D1 边界侦察', lon: -1.15, lat: 36.98, rx: 0.58, ry: 0.34, count: 58, peakMonth: [7, 9], weight: 0.88, base: '乌季达空军基地', countries: ['突尼斯', '摩洛哥'] },
  ],
  预警机: [
    { name: '拉巴特-梅克内斯中空预警环', lon: -5.75, lat: 33.48, rx: 0.64, ry: 0.42, count: 74, peakMonth: [4, 9], weight: 0.94, base: '巴萨延空军基地(梅克内斯)', countries: ['摩洛哥'] },
    { name: '马拉喀什-B1 预警指挥扇区', lon: -7.75, lat: 31.18, rx: 0.56, ry: 0.42, count: 68, peakMonth: [6, 9], weight: 0.9, base: '马拉喀什/梅纳拉空军基地', countries: ['摩洛哥'] },
    { name: '东部纵深中继盘旋区', lon: -3.62, lat: 32.65, rx: 0.48, ry: 0.38, count: 52, peakMonth: [7, 9], weight: 0.84, base: '乌季达空军基地', countries: ['突尼斯'] },
  ],
  无人机: [
    { name: '任务区域B2 往返扫描热点', lon: -5.58, lat: 29.62, rx: 0.52, ry: 0.44, count: 94, peakMonth: [4, 9], weight: 1.0, base: '本格里尔空军基地', countries: ['摩洛哥'] },
    { name: '贝沙尔西侧前沿长航时监视区', lon: -3.45, lat: 31.48, rx: 0.56, ry: 0.46, count: 86, peakMonth: [6, 9], weight: 0.96, base: '乌季达空军基地', countries: ['摩洛哥', '突尼斯'] },
    { name: '乌季达南向边境低慢小热点', lon: -2.28, lat: 33.15, rx: 0.44, ry: 0.48, count: 78, peakMonth: [7, 9], weight: 0.92, base: '乌季达空军基地', countries: ['突尼斯', '摩洛哥'] },
  ],
  反潜机: [
    { name: '反潜任务区域C1 搜潜网格', lon: -9.65, lat: 32.02, rx: 0.58, ry: 0.46, count: 88, peakMonth: [4, 9], weight: 0.98, base: '卡萨布兰卡/穆罕默德五世空军基地', countries: ['摩洛哥'] },
    { name: '卡萨布兰卡外海大西洋巡逻区', lon: -10.85, lat: 33.35, rx: 0.66, ry: 0.52, count: 74, peakMonth: [5, 9], weight: 0.88, base: '卡萨布兰卡/穆罕默德五世空军基地', countries: ['摩洛哥'] },
    { name: '直布罗陀西口反潜封锁区', lon: -7.05, lat: 35.58, rx: 0.54, ry: 0.36, count: 64, peakMonth: [6, 9], weight: 0.85, base: '盖尼特拉空军基地', countries: ['摩洛哥', '突尼斯'] },
  ],
  加油机: [
    { name: '中部空中加油跑道空域', lon: -6.58, lat: 32.38, rx: 0.62, ry: 0.34, count: 62, peakMonth: [4, 9], weight: 0.88, base: '盖尼特拉空军基地', countries: ['摩洛哥'] },
    { name: '南向转场加油中继区', lon: -9.25, lat: 29.35, rx: 0.54, ry: 0.38, count: 52, peakMonth: [5, 8], weight: 0.8, base: '马拉喀什/梅纳拉空军基地', countries: ['摩洛哥'] },
  ],
  运输机: [
    { name: '卡萨布兰卡—拉约恩补给线中段', lon: -10.15, lat: 30.15, rx: 0.72, ry: 0.58, count: 56, peakMonth: [4, 9], weight: 0.76, base: '卡萨布兰卡/穆罕默德五世空军基地', countries: ['摩洛哥'] },
    { name: '梅克内斯—乌季达前沿投送走廊', lon: -3.72, lat: 34.32, rx: 0.78, ry: 0.34, count: 64, peakMonth: [6, 9], weight: 0.84, base: '巴萨延空军基地(梅克内斯)', countries: ['摩洛哥', '突尼斯'] },
    { name: '近海训练区保障空域', lon: -6.32, lat: 32.48, rx: 0.46, ry: 0.4, count: 48, peakMonth: [4, 9], weight: 0.74, base: '西迪苏利曼空军基地', countries: ['摩洛哥'] },
  ],
}

// 全部可选目标型号（去重保序）
const ALL_MODELS = [...new Set(TARGET_TYPES.flatMap((tp) => MODELS[tp] || []))]

// 通用搜索组件字段定义（供 UniversalSearchBar / ConditionFilterDialog 消费）
export const HEATMAP_SEARCH_FIELDS = [
  { key: 'type', label: '目标类型', type: 'enum', options: TARGET_TYPES },
  { key: 'model', label: '目标型号', type: 'enum', options: ALL_MODELS },
  { key: 'targetId', label: '目标编号', type: 'text', placeholder: '如 FT-260801' },
  { key: 'country', label: '国家/地区', type: 'enum', options: COUNTRIES },
  { key: 'base', label: '常驻/起降基地', type: 'enum', options: MONITORED_BASES },
  { key: 'radarMode', label: '雷达工作模式', type: 'enum', options: RADAR_MODES },
  { key: 'commSignal', label: '通信信号体制', type: 'enum', options: COMM_SIGNAL_TYPES },
  { key: 'altitude', label: '飞行高度', type: 'number', unit: 'm', placeholder: '如 8000' },
  { key: 'speed', label: '巡航速度', type: 'number', unit: 'km/h', placeholder: '如 700' },
  { key: 'source', label: '观测来源', type: 'enum', options: HEATMAP_SOURCES },
  { key: 'cluster', label: '活动空域', type: 'text', placeholder: '如 乌季达 / 直布罗陀' },
]

// 常用复合检索预设（在通用条件弹窗内可一键载入，也可自由增删改）
export const HEATMAP_FILTER_PRESETS = [
  {
    label: '高空高速战斗机',
    rules: {
      id: 'preset-high-fighter',
      logic: 'and',
      children: [
        { id: 'pf-1', field: 'type', operator: 'eq', value: '战斗机' },
        { id: 'pf-2', field: 'altitude', operator: 'gte', value: 9000 },
      ],
    },
  },
  {
    label: '无人机或低空反潜',
    rules: {
      id: 'preset-uav-asw',
      logic: 'or',
      children: [
        { id: 'pu-1', field: 'type', operator: 'eq', value: '无人机' },
        {
          id: 'pu-g',
          logic: 'and',
          children: [
            { id: 'pu-2', field: 'type', operator: 'eq', value: '反潜机' },
            { id: 'pu-3', field: 'altitude', operator: 'lte', value: 2200 },
          ],
        },
      ],
    },
  },
  {
    label: 'Link16 / 电子压制编队',
    rules: {
      id: 'preset-ew-link16',
      logic: 'and',
      children: [
        { id: 'pe-1', field: 'type', operator: 'in', value: ['战斗机', '电子战飞机', '预警机'] },
        { id: 'pe-2', field: 'commSignal', operator: 'eq', value: 'Link16' },
      ],
    },
  },
  {
    label: '东部边境（突尼斯/乌季达）',
    rules: {
      id: 'preset-east',
      logic: 'or',
      children: [
        { id: 'pt-1', field: 'country', operator: 'eq', value: '突尼斯' },
        { id: 'pt-2', field: 'base', operator: 'contains', value: '乌季达' },
      ],
    },
  },
]

// 预生成全部轨迹热力样本点（约 1 800+ 点，每个点具备完整多维属性，支持任意字段组合检索）
function buildAllHeatSamples() {
  const rand = mulberry32(20261208)
  const samples = []
  const pad = (n, len = 2) => String(n).padStart(len, '0')
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]

  // Box-Muller 近似高斯分布，产生自然聚集的高密核心与柔和过渡梯度
  const gauss = () => {
    const u = Math.max(1e-6, rand())
    const v = rand()
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  }

  let targetSerial = 1
  for (const type of TARGET_TYPES) {
    const clusters = TYPE_CLUSTERS[type] || []
    const profile = TYPE_PROFILE[type]
    const typeModels = MODELS[type] || ['未知型号']

    for (const c of clusters) {
      const [mStart, mEnd] = c.peakMonth
      // 为每个热点分配 3~4 架代表性目标机号，使按目标编号检索也能看到清晰的个体活动热区
      const clusterTargets = Array.from({ length: 4 }, (_, idx) => {
        const id = `FT-2608${pad(targetSerial++, 2)}`
        const model = typeModels[idx % typeModels.length]
        const country = c.countries[idx % c.countries.length]
        return { targetId: id, model, country }
      })

      for (let i = 0; i < c.count; i++) {
        // 75% 落在核心高斯核内，25% 落在外围过渡扩散环，形成清晰热力梯度
        const spread = i < c.count * 0.75 ? 0.45 : 0.92
        const dx = gauss() * c.rx * spread
        const dy = gauss() * c.ry * spread
        const lon = +(c.lon + Math.max(-c.rx * 1.6, Math.min(c.rx * 1.6, dx))).toFixed(4)
        const lat = +(c.lat + Math.max(-c.ry * 1.6, Math.min(c.ry * 1.6, dy))).toFixed(4)

        // 距离中心越近权重越高
        const distNorm = Math.hypot(dx / c.rx, dy / c.ry)
        const intensity = +Math.max(0.18, Math.min(1, c.weight * Math.exp(-distNorm * distNorm * 0.65) * (0.78 + rand() * 0.35))).toFixed(3)

        // 80% 落在峰值月份区间内，20% 分散在 4~9 月全窗口
        const inPeak = rand() < 0.8
        const month = inPeak
          ? mStart + Math.floor(rand() * (mEnd - mStart + 1))
          : 4 + Math.floor(rand() * 6)
        const day = 1 + Math.floor(rand() * 28)
        const date = `2026-${pad(month)}-${pad(day)}`

        const craft = clusterTargets[i % clusterTargets.length]
        const altitude = Math.round(profile.alt[0] + rand() * (profile.alt[1] - profile.alt[0]))
        const speed = Math.round(profile.spd[0] + rand() * (profile.spd[1] - profile.spd[0]))
        const radarMode = pick(profile.radars)
        const commSignal = pick(profile.comms)
        const source = pick(profile.sources)

        samples.push({
          targetId: craft.targetId,
          type,
          model: craft.model,
          country: craft.country,
          base: c.base,
          altitude,
          speed,
          radarMode,
          commSignal,
          source,
          lon,
          lat,
          weight: intensity,
          date,
          cluster: c.name,
        })
      }
    }
  }
  return samples
}

const ALL_HEAT_SAMPLES = buildAllHeatSamples()

// 预生成与热点簇同源的历史目标轨迹集合（供「轨迹模式」参考圈选分析区域，严格支持相同多维条件筛选）
function buildAllRefTracks() {
  const rand = mulberry32(20261218)
  const pad = (n, len = 2) => String(n).padStart(len, '0')
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const airportByName = new Map(AIRPORTS.map((a) => [a.name, a]))
  const patternByType = {
    战斗机: ['eight', 'ellipse', 'racetrack'],
    电子战飞机: ['ellipse', 'racetrack'],
    侦察机: ['racetrack', 'eight'],
    预警机: ['racetrack', 'ellipse'],
    无人机: ['racetrack', 'circle'],
    反潜机: ['racetrack', 'eight'],
    加油机: ['racetrack', 'ellipse'],
    运输机: ['corridor', 'corridor'],
  }

  const tracks = []
  let serial = 1
  for (const type of TARGET_TYPES) {
    const clusters = TYPE_CLUSTERS[type] || []
    const profile = TYPE_PROFILE[type]
    const typeModels = MODELS[type] || ['未知型号']
    const patterns = patternByType[type] || ['ellipse']

    for (const c of clusters) {
      const [mStart, mEnd] = c.peakMonth
      const ap = airportByName.get(c.base) || AIRPORTS[0]
      const countPerCluster = type === '战斗机' || type === '侦察机' || type === '无人机' ? 3 : 2

      for (let i = 0; i < countPerCluster; i++) {
        const targetId = `FT-2608${pad(((serial * 3) % 88) + 1, 2)}`
        const model = typeModels[i % typeModels.length]
        const country = c.countries[i % c.countries.length]
        const month = mStart + ((i + serial) % (mEnd - mStart + 1))
        const day = 2 + ((serial * 5 + i * 7) % 26)
        const date = `2026-${pad(month)}-${pad(day)}`
        const pat = patterns[i % patterns.length]

        const offLon = (rand() - 0.5) * c.rx * 0.42
        const offLat = (rand() - 0.5) * c.ry * 0.42
        const center = [+(c.lon + offLon).toFixed(4), +(c.lat + offLat).toFixed(4)]

        let coords
        if (pat === 'corridor') {
          const farPt = [
            +(c.lon + (c.lon - ap.lon) * 0.45 + (rand() - 0.5) * 0.5).toFixed(4),
            +(c.lat + (c.lat - ap.lat) * 0.45 + (rand() - 0.5) * 0.4).toFixed(4),
          ]
          coords = [
            ...curveCoords([ap.lon, ap.lat], center, { bend: (i % 2 ? 0.16 : -0.14), steps: 14 }),
            ...curveCoords(center, farPt, { bend: (i % 2 ? -0.12 : 0.14), steps: 14 }).slice(1),
          ]
        } else {
          const loop = orbitCoords(center, {
            kind: pat,
            rx: +(c.rx * (0.48 + rand() * 0.28)).toFixed(3),
            ry: +(c.ry * (0.45 + rand() * 0.28)).toFixed(3),
            turns: 1.5,
            steps: 56,
            rot: (rand() - 0.5) * 0.9,
          })
          // 首个轨迹从常驻基地拉入作业区，体现真实进离场与区内作业关系
          if (i === 0) {
            const legIn = curveCoords([ap.lon, ap.lat], loop[0], { bend: (serial % 2 ? 0.14 : -0.14), steps: 14 })
            coords = [...legIn.slice(0, -1), ...loop]
          } else {
            coords = loop
          }
        }

        tracks.push({
          id: `HT-${pad(serial++, 3)}`,
          name: `${targetId} ${model} (${c.name})`,
          targetId,
          type,
          model,
          country,
          base: c.base,
          altitude: Math.round(profile.alt[0] + rand() * (profile.alt[1] - profile.alt[0])),
          speed: Math.round(profile.spd[0] + rand() * (profile.spd[1] - profile.spd[0])),
          radarMode: pick(profile.radars),
          commSignal: pick(profile.comms),
          source: pick(profile.sources),
          date,
          cluster: c.name,
          coords,
          color: TYPE_COLORS[type] || '#64b8ff',
          width: 1.8,
          opacity: 0.72,
          inLegend: false,
        })
      }
    }
  }
  return tracks
}

const ALL_REF_TRACKS = buildAllRefTracks()

// 兼容不同任务类型通用筛选字段到轨迹样本的映射别名（起降基地别名、载荷模式别名等）
const BASE_NAME_ALIASES = {
  '本格里尔空军基地': ['本格里尔空军基地'],
  '巴萨延空军基地(梅克内斯)': ['巴萨延空军基地(梅克内斯)', '梅克内斯-巴萨廷基地'],
  '西迪苏利曼空军基地': ['西迪苏利曼空军基地', '西迪苏利曼基地'],
  '乌季达空军基地': ['乌季达空军基地', '乌季达前进机场'],
  '盖尼特拉空军基地': ['盖尼特拉空军基地', '拉巴特-萨莱空军基地'],
  '马拉喀什/梅纳拉空军基地': ['马拉喀什/梅纳拉空军基地', '马拉喀什基地'],
  '卡萨布兰卡/穆罕默德五世空军基地': ['卡萨布兰卡/穆罕默德五世空军基地', '卡萨布兰卡基地'],
  '拉约恩空军基地': ['拉约恩空军基地', '阿加迪尔前进基地'],
}

const HEATMAP_RULE_FIELDS = [
  ...HEATMAP_SEARCH_FIELDS,
  { key: 'targetType', label: '目标类型', type: 'enum', read: (r) => r.type },
  { key: 'mode', label: '雷达工作模式', type: 'enum', read: (r) => r.radarMode },
  { key: 'corridor', label: '活动空域', type: 'text', read: (r) => r.cluster },
  { key: 'airportName', label: '空军基地', type: 'enum', read: (r) => BASE_NAME_ALIASES[r.base] || [r.base] },
]

/**
 * 通用多条件 + 关键词 + 时间范围查询 GIS 轨迹热力点
 * @param {{ keyword?: string, rules?: object | null, targetTypes?: string[], timeRange?: [string, string] | null }} filter
 */
export function queryTrajectoryHeatmap({ keyword = '', rules = null, targetTypes = [], timeRange = null } = {}) {
  const typeSet = Array.isArray(targetTypes) && targetTypes.length ? new Set(targetTypes) : null
  const start = Array.isArray(timeRange) && timeRange[0] ? timeRange[0] : ''
  const end = Array.isArray(timeRange) && timeRange[1] ? timeRange[1] : ''
  const matchKeyword = compileKeywordMatcher(keyword, HEATMAP_SEARCH_FIELDS)
  const matchRules = compileRuleMatcher(rules, HEATMAP_RULE_FIELDS)

  const matched = ALL_HEAT_SAMPLES.filter((s) => {
    if (start && s.date < start) return false
    if (end && s.date > end) return false
    if (typeSet && !typeSet.has(s.type)) return false
    if (!matchKeyword(s)) return false
    if (!matchRules(s)) return false
    return true
  })

  // 统计命中热点簇 Top 3（供参考提示）
  const clusterCount = new Map()
  const typeCount = new Map()
  for (const s of matched) {
    clusterCount.set(s.cluster, (clusterCount.get(s.cluster) || 0) + 1)
    typeCount.set(s.type, (typeCount.get(s.type) || 0) + 1)
  }
  const topHotspots = [...clusterCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }))

  const matchedTypes = [...typeCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([type]) => type)

  // 同步筛选参考轨迹集合（供「轨迹模式」直接在地图展示目标轨迹以辅助圈选区域）
  const matchedTracks = ALL_REF_TRACKS.filter((tr) => {
    if (start && tr.date < start) return false
    if (end && tr.date > end) return false
    if (typeSet && !typeSet.has(tr.type)) return false
    if (!matchKeyword(tr)) return false
    if (!matchRules(tr)) return false
    return true
  })

  // 返回 [lon, lat, weight] 数组直接供 AMapGis 核密度热力层渲染
  const points = matched.map((s) => [s.lon, s.lat, s.weight])
  return {
    points,
    tracks: matchedTracks,
    trackCount: matchedTracks.length,
    totalPoints: matched.length,
    totalAllPoints: ALL_HEAT_SAMPLES.length,
    topHotspots,
    matchedTypes,
  }
}
