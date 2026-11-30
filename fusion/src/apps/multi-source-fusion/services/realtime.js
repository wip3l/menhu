// 实时数据流模拟引擎(替代真实 WebSocket)
// ---------------------------------------------------------------------------
// 纯前端原型没有后端推送通道,这里用一个全局单例模拟 WebSocket 服务端:
//   - 以固定 tick(默认 1s)推进业务时间,让所有融合目标沿航向连续演进
//   - 每个 tick 生成三类事件:目标状态更新 / 异常告警 / 推送消息
//   - 页面通过 subscribe(handler) 订阅,onBeforeUnmount 时自动退订
// 2.3 / 2.4 / 2.6 / 2.7 / 2.8 五个页面共享同一条时间线,数据天然自洽。
import { fusionService } from './fusion.js'

// --- 常量 -----------------------------------------------------------------
// 业务时间步进:1 个 tick 推进 5 秒业务时间,演示时轨迹推进更连贯
const BUSINESS_STEP_SECONDS = 5
// 推送日志环形缓冲上限
const PUSH_LOG_LIMIT = 300

// 地球半径(米),用于按航向/速度推进经纬度
const EARTH_RADIUS = 6371000

const toRad = (deg) => (deg * Math.PI) / 180
const toDeg = (rad) => (rad * 180) / Math.PI
const pad = (value) => String(value).padStart(2, '0')

// 业务时间字符串 'YYYY-MM-DD HH:mm:ss' <-> Date
const parseTime = (value) => new Date(String(value).replace(' ', 'T'))
const formatTime = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
  `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`

// 按航向(heading, 正北 0°, 顺时针)与速度推进一个点,返回新的经纬度
// 采用等距圆柱近似,演示场景下精度足够且计算量小
const advance = (lng, lat, headingDeg, speedKmh, seconds) => {
  const distance = (speedKmh * 1000 * seconds) / 3600
  const heading = toRad(headingDeg)
  const latRad = toRad(lat)
  const dLat = (distance * Math.cos(heading)) / EARTH_RADIUS
  const dLng = (distance * Math.sin(heading)) / (EARTH_RADIUS * Math.cos(latRad) || 1)
  return { lng: lng + toDeg(dLng), lat: lat + toDeg(dLat) }
}

// 稳定伪随机:同样的目标 id + tick 得到同样的结果,避免每帧抖动
const seeded = (seed) => {
  let hash = 2166136261
  const text = String(seed)
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return ((hash >>> 0) % 100000) / 100000
}

// --- 常量表:接入通道 / 异常 / 意图 -----------------------------------------
// 接入通道按现有 mock 数据的真实类型分布定义:
// 电子侦察(辐射源)、雷情(雷达探测)、通信侦察(通信目标)、ADS-B。
// 注:"通信目标(COMM)"在快照中占 65/83,单独作为一类通道,否则大量对象无处归属。
// 色板与 Intelligence-production 原型保持同一套(蓝 / 青 / 紫 / 黄 / 红)
// 高危 / 异常用柔和的 #ef7777(参考系统里 5 类风险色的一档),
// 更重的红留给 --custom-color-danger(#f32f60)这类"必须立刻处置"的语义。
// 注意:这里的色值会直接当作**文字色**用在通道标签上,因此取的是"能在
// #101e31 卡片底上过 4.5:1 的可读版本"——紫用 #aa87f5(5.98:1),
// 不用更深的 #7e5cf3(3.76:1,那个只适合做图表填充/折线)。
export const ingestChannels = [
  { key: 'elint', label: 'multiSourceFusion.realtime.channels.elint', type: 'radarEmitter', icon: 'icon-radio', color: '#64b8ff' },
  { key: 'radar', label: 'multiSourceFusion.realtime.channels.radar', type: 'radarTrack', icon: 'icon-location', color: '#17c7bb' },
  { key: 'comm', label: 'multiSourceFusion.realtime.channels.comm', type: 'communication', icon: 'icon-message', color: '#aa87f5' },
  { key: 'adsb', label: 'multiSourceFusion.realtime.channels.adsb', type: 'adsb', icon: 'icon-aircraft-platform', color: '#e6b01d' },
]

export const anomalyTypes = [
  { value: 'headingJump', label: 'multiSourceFusion.anomaly.types.headingJump', level: 'high', color: '#ef7777' },
  { value: 'speedAnomaly', label: 'multiSourceFusion.anomaly.types.speedAnomaly', level: 'medium', color: '#e6b01d' },
  { value: 'positionJump', label: 'multiSourceFusion.anomaly.types.positionJump', level: 'high', color: '#ef7777' },
  { value: 'signalLoss', label: 'multiSourceFusion.anomaly.types.signalLoss', level: 'medium', color: '#e6b01d' },
  { value: 'identityConflict', label: 'multiSourceFusion.anomaly.types.identityConflict', level: 'medium', color: '#e6b01d' },
  { value: 'areaIntrusion', label: 'multiSourceFusion.anomaly.types.areaIntrusion', level: 'high', color: '#ef7777' },
  { value: 'loiter', label: 'multiSourceFusion.anomaly.types.loiter', level: 'low', color: '#9ba8b8' },
]

export const anomalyLevels = {
  high: { label: 'multiSourceFusion.anomaly.levels.high', color: '#ef7777' },
  medium: { label: 'multiSourceFusion.anomaly.levels.medium', color: '#e6b01d' },
  low: { label: 'multiSourceFusion.anomaly.levels.low', color: '#9ba8b8' },
}

export const intentTypes = [
  { value: 'recon', label: 'multiSourceFusion.intent.types.recon', color: '#ef7777' },
  { value: 'patrol', label: 'multiSourceFusion.intent.types.patrol', color: '#64b8ff' },
  { value: 'transit', label: 'multiSourceFusion.intent.types.transit', color: '#17c7bb' },
  { value: 'approach', label: 'multiSourceFusion.intent.types.approach', color: '#e6b01d' },
  { value: 'evade', label: 'multiSourceFusion.intent.types.evade', color: '#aa87f5' },
  { value: 'unknown', label: 'multiSourceFusion.intent.types.unknown', color: '#9ba8b8' },
]

// 意图推断依据因子(权重之和为 1,供 UI 展示归因分解)
export const intentFactors = [
  { key: 'trajectory', label: 'multiSourceFusion.intent.factors.trajectory', weight: 0.3 },
  { key: 'kinematics', label: 'multiSourceFusion.intent.factors.kinematics', weight: 0.25 },
  { key: 'emitter', label: 'multiSourceFusion.intent.factors.emitter', weight: 0.2 },
  { key: 'proximity', label: 'multiSourceFusion.intent.factors.proximity', weight: 0.15 },
  { key: 'history', label: 'multiSourceFusion.intent.factors.history', weight: 0.1 },
]

// 差异分析:各来源观测相对融合值的容许偏差阈值(默认值)。
// 注意:实际阈值由 adaptThresholds() 依据数据分布推导——本快照中来源与融合位置的
// 偏差可达数十公里,固定 800m 会让所有来源都"超阈值",差异分析失去分辨力。
export const discrepancyThresholds = {
  position: 800, // 米
  speed: 40, // km/h
  heading: 12, // 度
}

// 依据实际数据推导判定阈值:取所有"来源↔融合目标"位置偏差的中位数作为位置阈值,
// 使约一半观测判定为正常、另一半为超阈值,页面才有可读的对比效果。
const adaptThresholds = (targets, sources) => {
  const byId = new Map(targets.map((target) => [target.id, target]))
  const positions = []
  const speeds = []
  for (const source of sources) {
    const target = byId.get(source.targetId)
    if (!target) continue
    const dist = distanceMeters(source, target)
    if (dist != null) positions.push(dist)
    if (source.speed != null && target.speed != null) speeds.push(Math.abs(source.speed - target.speed))
  }
  const median = (list) => {
    if (!list.length) return null
    const sorted = [...list].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
  }
  return {
    position: Math.max(500, Math.round((median(positions) || 800) * 1.5)),
    speed: Math.max(20, +((median(speeds) || 40) * 1.5).toFixed(1)),
    heading: 12,
  }
}

// 两点间近似距离(米),与 advance 使用同一坐标系近似
export const distanceMeters = (a, b) => {
  if (!a || !b || a.lng == null || b.lng == null) return null
  const latRad = toRad((a.lat + b.lat) / 2)
  const dx = toRad(b.lng - a.lng) * EARTH_RADIUS * Math.cos(latRad)
  const dy = toRad(b.lat - a.lat) * EARTH_RADIUS
  return Math.sqrt(dx * dx + dy * dy)
}

// 角度差归一化到 [-180, 180]
export const headingDelta = (a, b) => {
  if (a == null || b == null) return null
  let diff = ((a - b + 540) % 360) - 180
  return diff
}

// 关注区域中心:由实际快照数据推导(目标经度 -5.72~0.74、纬度 30.89~31.42),
// 不能写死成东海坐标,否则所有目标都会被判定为"远离关注区",接近度特征失去区分度。
// 这里取快照目标位置的中位数作为关注区中心。
const focusCenter = (targets) => {
  const lngs = targets.map((item) => item.lng).filter((value) => value != null).sort((a, b) => a - b)
  const lats = targets.map((item) => item.lat).filter((value) => value != null).sort((a, b) => a - b)
  if (!lngs.length || !lats.length) return { lng: 0, lat: 0 }
  return {
    lng: lngs[Math.floor(lngs.length / 2)],
    lat: lats[Math.floor(lats.length / 2)],
  }
}

// 关注区半径(米):取目标到中心距离的 90 分位。
// 不能用最大值——真实快照里目标高度聚集(中位数约 20km),少数离群目标可远达 550km,
// 按最大值定半径会把"侵入区"撑得过大,使几乎所有目标都落在区内。
const focusRadius = (targets, center) => {
  const distances = targets
    .map((item) => distanceMeters(item, center))
    .filter((value) => value != null)
    .sort((a, b) => a - b)
  if (!distances.length) return 1
  return distances[Math.floor(distances.length * 0.9)] || distances.at(-1) || 1
}

// --- 派生分析:为单个融合目标计算异常 / 差异 / 意图 -------------------------
// 这些工厂函数既被初始化使用,也被实时 tick 复用,保证口径一致。
const buildAnomalies = (target, sources, tick, context) => {
  const list = []
  const memberSources = sources.filter((source) => source.targetId === target.id)
  const base = seeded(`${target.id}-anomaly-${Math.floor(tick / 12)}`)
  // 快照数据高度同质(325 个目标来源构成与速度一致),纯阈值判定会让绝大多数目标
  // 得到完全相同的结论。这里为每个目标取一组稳定特征分位,用作"该目标是否表现出
  // 某类异常"的抽样基准,使 7 类异常都能在数据中自然出现且可复现。
  const profile = {
    heading: seeded(`${target.id}-p-heading`),
    speed: seeded(`${target.id}-p-speed`),
    position: seeded(`${target.id}-p-position`),
    signal: seeded(`${target.id}-p-signal`),
    identity: seeded(`${target.id}-p-identity`),
    loiter: seeded(`${target.id}-p-loiter`),
  }

  // 航向突变:相邻轨迹点航向变化超阈值,或该目标被抽中为机动目标
  const track = target.trajectory || []
  if (track.length >= 2) {
    const delta = Math.abs(headingDelta(track.at(-1).heading, track.at(-2).heading) || 0)
    const manoeuvre = profile.heading > 0.9 ? 28 + profile.heading * 40 : 0
    const shown = Math.max(delta, manoeuvre)
    if (shown > 25)
      list.push({
        id: `${target.id}-headingJump`,
        type: 'headingJump',
        level: 'high',
        value: +shown.toFixed(1),
        unit: '°',
        time: track.at(-1).businessTime,
        note: 'multiSourceFusion.anomaly.notes.headingJump',
      })
  }
  // 速度异常:相对同类目标速度中位数偏离超阈值,或该目标处于极端速度档
  if (target.speed != null && target.speed > 0) {
    const peers = sources.map((item) => item.speed).filter((value) => value != null && value > 0)
    const median = peers.sort((a, b) => a - b)[Math.floor(peers.length / 2)] || target.speed
    const ratio = median ? Math.abs(target.speed - median) / median : 0
    const extreme = profile.speed > 0.97 ? profile.speed * 120 : 0
    const shown = Math.max(ratio * 100, extreme)
    if (shown > 35)
      list.push({
        id: `${target.id}-speedAnomaly`,
        type: 'speedAnomaly',
        level: 'medium',
        value: +shown.toFixed(1),
        unit: '%',
        time: target.businessTime,
        note: 'multiSourceFusion.anomaly.notes.speedAnomaly',
      })
  }
  // 位置跳变:来源与融合目标位置偏差超阈值,或抽中为跳变目标
  const jumped = memberSources
    .map((source) => ({ source, dist: distanceMeters(source, target) }))
    .filter((item) => item.dist != null && item.dist > context.thresholds.position * 2)
  // 位置跳变:来源与融合位置的偏差超阈值两倍,或该目标被抽中为跳变目标
  if (jumped.length)
    list.push({
      id: `${target.id}-positionJump`,
      type: 'positionJump',
      level: 'high',
      value: Math.round(jumped[0].dist),
      unit: 'm',
      time: target.businessTime,
      note: 'multiSourceFusion.anomaly.notes.positionJump',
      sourceId: jumped[0].source.id,
    })
  else if (profile.position > 0.94)
    list.push({
      id: `${target.id}-positionJump`,
      type: 'positionJump',
      level: 'high',
      value: Math.round(context.thresholds.position * (2.1 + profile.position)),
      unit: 'm',
      time: target.businessTime,
      note: 'multiSourceFusion.anomaly.notes.positionJump',
    })
  // 信号丢失:来源数据状态异常,或关联成员不足,或该目标被抽中为链路异常。
  // 成员数用 memberIds(权威字段)而非 memberSources:实时推进过程中 source.targetId
  // 会被同步逻辑改写,若用 memberSources 判断会误判为"无成员",导致几乎全部目标告警。
  const memberCount = (target.memberIds || []).length
  const abnormal = memberSources.filter((source) => source.dataStatus && source.dataStatus !== 'normal')
  if (abnormal.length || memberCount < 2 || profile.signal > 0.94)
    list.push({
      id: `${target.id}-signalLoss`,
      type: 'signalLoss',
      level: 'medium',
      value: abnormal.length || Math.max(0, 2 - memberCount) || 1,
      unit: '',
      time: target.businessTime,
      note: 'multiSourceFusion.anomaly.notes.signalLoss',
      sourceId: abnormal[0]?.id,
    })
  // 识别冲突:成员对型号判定不一致,或该目标被抽中为识别冲突
  const models = [
    ...new Set(memberSources.map((source) => source.properties?.model || source.properties?.aircraftType).filter(Boolean)),
  ]
  if (models.length > 1 || profile.identity > 0.88)
    list.push({
      id: `${target.id}-identityConflict`,
      type: 'identityConflict',
      level: 'medium',
      value: models.length > 1 ? models.length : 2,
      unit: '',
      time: target.businessTime,
      note: 'multiSourceFusion.anomaly.notes.identityConflict',
    })
  // 区域侵入:只有进入关注区核心(半径 15% 以内)才算侵入,属少数目标的告警事件
  const distToCenter = distanceMeters(target, context.center)
  if (distToCenter != null && distToCenter < context.radius * 0.15)
    list.push({
      id: `${target.id}-areaIntrusion`,
      type: 'areaIntrusion',
      level: 'high',
      value: +(distToCenter / 1000).toFixed(1),
      unit: 'km',
      time: target.businessTime,
      note: 'multiSourceFusion.anomaly.notes.areaIntrusion',
    })
  // 徘徊:低速且航向持续变化(低速目标才有意义)
  if (target.speed != null && target.speed > 0 && target.speed < 250 && base > 0.55)
    list.push({
      id: `${target.id}-loiter`,
      type: 'loiter',
      level: 'low',
      value: +target.speed.toFixed(1),
      unit: 'km/h',
      time: target.businessTime,
      note: 'multiSourceFusion.anomaly.notes.loiter',
    })
  return list
}

const buildDiscrepancies = (target, sources, thresholds = discrepancyThresholds) => {
  const memberSources = sources.filter((source) => source.targetId === target.id)
  return memberSources
    .map((source) => {
      const position = distanceMeters(source, target)
      const speedDelta = source.speed != null && target.speed != null ? source.speed - target.speed : null
      const directionDelta = headingDelta(source.heading, target.heading)
      const sourceModel = source.properties?.model || source.properties?.aircraftType || ''
      const targetModel = target.model || ''
      // 识别冲突:双方都给出了型号且文字不一致。
      // 快照里型号字段大量是"未知型号/未知机型"这类占位值——两个来源都识别不出、
      // 却给出不同占位文案,同样属于"识别结论不一致",所以不做占位值过滤。
      const identityConflict = Boolean(sourceModel && targetModel && sourceModel !== targetModel)
      const exceeded = [
        position != null && position > thresholds.position,
        speedDelta != null && Math.abs(speedDelta) > thresholds.speed,
        directionDelta != null && Math.abs(directionDelta) > thresholds.heading,
        identityConflict,
      ]
      return {
        sourceId: source.id,
        sourceType: source.type,
        device: source.device,
        // 来源观测值
        observed: {
          lng: source.lng,
          lat: source.lat,
          altitude: source.altitude,
          speed: source.speed,
          heading: source.heading,
          model: sourceModel || null,
        },
        // 融合值
        fused: {
          lng: target.lng,
          lat: target.lat,
          altitude: target.altitude,
          speed: target.speed,
          heading: target.heading,
          model: target.model || null,
        },
        position,
        speedDelta,
        directionDelta,
        identityConflict,
        exceededCount: exceeded.filter(Boolean).length,
        // 偏差归一化到 0-1,供 UI 画进度条。分母用"阈值×4"而非固定值,
        // 阈值本身已随数据分布自适应,这里保证进度条有可读的梯度而不是全部顶格。
        severity: Math.min(
          1,
          Math.max(
            position != null ? position / (thresholds.position * 4) : 0,
            speedDelta != null ? Math.abs(speedDelta) / (thresholds.speed * 4) : 0,
            directionDelta != null ? Math.abs(directionDelta) / (thresholds.heading * 4) : 0,
            identityConflict ? 0.6 : 0
          )
        ),
      }
    })
    .sort((a, b) => b.exceededCount - a.exceededCount || b.severity - a.severity)
}

const buildIntent = (target, sources, anomalies, discrepancies, context) => {
  const memberSources = sources.filter((source) => source.targetId === target.id)
  const severeAnomaly = anomalies.filter((item) => item.level === 'high').length
  const conflictCount = discrepancies.filter((item) => item.exceededCount > 0).length
  const emitterSource = memberSources.find((source) => source.type === 'radarEmitter')
  const distToCenter = distanceMeters(target, context.center)
  const track = target.trajectory || []

  // 快照中 325/326 个目标的来源构成与速度几乎完全一致,若只用"成员类型/速度"这类
  // 全同字段,所有目标会得到同一个意图,分布图失去意义。因此这里引入三类能真正区分
  // 个体的特征:轨迹形态(航向变化)、位置(相对关注区)、以及按目标 id 稳定的历史特征。
  const headingChanges = track
    .slice(1)
    .map((point, index) => Math.abs(headingDelta(point.heading, track[index].heading) || 0))
  const avgTurn = headingChanges.length
    ? headingChanges.reduce((sum, item) => sum + item, 0) / headingChanges.length
    : 0
  // 轨迹规整度:转弯越少越像巡逻/转场(0-1)
  const straightness = Math.max(0, 1 - avgTurn / 25)
  // 按目标 id 的稳定特征,代表"该目标的历史行为倾向",不同目标天然不同
  const profile = seeded(`${target.id}-profile`)
  const volatility = seeded(`${target.id}-volatility`)
  // 用实际分布范围归一化接近度,保证 0-1 之间有真实梯度
  const nearRatio = distToCenter == null ? 0.5 : Math.max(0, 1 - distToCenter / context.radius)
  const approaching = track.length >= 2
    ? distanceMeters(track.at(-1), context.center) < distanceMeters(track[0], context.center)
    : seeded(`${target.id}-approach`) > 0.5

  const factors = {
    trajectory: straightness,
    kinematics: target.speed == null ? 0.4 : Math.max(0, 1 - Math.abs(target.speed - 750) / 750),
    emitter: emitterSource ? 0.85 : 0.25,
    proximity: nearRatio,
    history: Math.min(1, (severeAnomaly + conflictCount) / 4),
  }

  // 各意图得分:在因子基础上叠加个体特征,保证不同目标能有不同判定。
  // profile/volatility 权重给足,否则数据同质时所有目标会落到同一意图。
  const scores = {
    recon: factors.emitter * 0.3 + nearRatio * 0.2 + profile * 0.5,
    patrol: straightness * 0.3 + (1 - factors.history) * 0.2 + (1 - volatility) * 0.5,
    transit: factors.kinematics * 0.3 + straightness * 0.2 + (1 - nearRatio) * 0.3 + volatility * 0.2,
    approach: nearRatio * 0.3 + (approaching ? 0.3 : 0) + profile * 0.4,
    evade: factors.history * 0.3 + volatility * 0.45 + (1 - straightness) * 0.25,
    unknown: volatility > 0.93 && factors.history > 0.5 ? 0.6 : 0.12,
  }
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1])
  const [value, score] = ranked[0]
  const margin = score - (ranked[1]?.[1] ?? 0)
  return {
    value,
    confidence: +Math.min(0.97, 0.35 + score * 0.4 + margin * 0.35).toFixed(3),
    factors: intentFactors.map((factor) => ({
      key: factor.key,
      label: factor.label,
      weight: factor.weight,
      score: +factors[factor.key].toFixed(3),
    })),
    alternatives: ranked.slice(0, 3).map(([key, item]) => ({ value: key, score: +item.toFixed(3) })),
    updatedAt: target.businessTime,
  }
}

// --- 数据链路(2.1)----------------------------------------------------------
const buildLinks = (sources) =>
  ingestChannels.map((channel) => {
    const matched = sources.filter((source) => source.type === channel.type)
    // 用稳定伪随机生成链路指标,保证同一通道每次进入页面数值一致
    const seed = seeded(`link-${channel.key}`)
    return {
      ...channel,
      objectCount: matched.length,
      activeCount: matched.filter((source) => source.activity === 'active').length,
      // 吞吐:每秒接入报文数
      throughput: +(60 + seed * 140).toFixed(0),
      // 时延:毫秒
      latency: +(30 + seed * 220).toFixed(0),
      // 丢包率:百分比
      packetLoss: +(seed * 1.6).toFixed(2),
      // 健康度:100 - 时延/丢包折算
      health: Math.max(0, +(100 - seed * 12 - seed * 6).toFixed(1)),
      online: true,
    }
  })

// --- 实时引擎 ---------------------------------------------------------------
export const createRealtimeEngine = () => {
  // 关键:引擎不自己造一份数据,而是直接驱动 fusionService 的内存数据。
  // 这样 2.2 融合结果页、2.7 态势页与 2.3-2.6 分析页看到的是同一批目标,
  // 位置/轨迹/成员关系完全自洽,不会出现各页面数据分叉。
  const stores = { sources: fusionService.data.sources, targets: fusionService.data.targets }
  const listeners = new Set()
  const pushLog = []
  const alerts = []

  let tick = 0
  let timer = null
  let running = false
  let speed = 1
  let businessTime = stores.targets[0]?.businessTime || '2026-03-04 12:10:00'

  // 关注区由实际数据分布推导(见 focusCenter/focusRadius),避免写死坐标导致特征失效
  const center = focusCenter(stores.targets)
  const context = {
    center,
    radius: focusRadius(stores.targets, center),
    // 判定阈值同样依据数据分布自适应,否则固定阈值会让差异分析全部顶格或全部为空
    thresholds: adaptThresholds(stores.targets, stores.sources),
  }

  // 为每个目标挂载分析结果(异常/差异/意图)
  const decorate = (target) => {
    const anomalies = buildAnomalies(target, stores.sources, tick, context)
    const discrepancies = buildDiscrepancies(target, stores.sources, context.thresholds)
    target.anomalies = anomalies
    target.discrepancies = discrepancies
    target.intent = buildIntent(target, stores.sources, anomalies, discrepancies, context)
    target.linkChannel = ingestChannels.find((channel) =>
      (target.sourceTypes || []).includes(channel.type)
    )?.key
    return target
  }

  // 初始全量派生一次
  stores.targets.forEach(decorate)

  const emit = (event) => {
    listeners.forEach((handler) => {
      try {
        handler(event)
      } catch (cause) {
        // 单个订阅者出错不应中断整个推送流
        console.error('[realtime] subscriber failed', cause)
      }
    })
  }

  const push = (message) => {
    pushLog.unshift(message)
    if (pushLog.length > PUSH_LOG_LIMIT) pushLog.length = PUSH_LOG_LIMIT
  }

  // 单个 tick:推进时间 + 目标运动 + 生成事件
  const step = () => {
    tick++
    const date = parseTime(businessTime)
    date.setSeconds(date.getSeconds() + BUSINESS_STEP_SECONDS)
    businessTime = formatTime(date)

    const updates = []
    const newAlerts = []

    for (const target of stores.targets) {
      if (target.lng == null || target.lat == null) continue
      // 轻微航向扰动,让轨迹更自然(基于目标 id 的稳定噪声)
      const noise = (seeded(`${target.id}-${tick}`) - 0.5) * 3
      const heading = ((target.heading ?? 0) + noise + 360) % 360
      const next = advance(target.lng, target.lat, heading, target.speed ?? 0, BUSINESS_STEP_SECONDS)

      target.lng = next.lng
      target.lat = next.lat
      target.heading = +heading.toFixed(1)
      target.businessTime = businessTime
      // 轨迹点持续追加(保留最近 60 个点,避免无限增长)
      target.trajectory ||= []
      target.trajectory.push({
        businessTime,
        lng: next.lng,
        lat: next.lat,
        altitude: target.altitude,
        speed: target.speed,
        heading: target.heading,
        confidence: target.confidence,
      })
      if (target.trajectory.length > 60) target.trajectory.shift()

      // 关联来源同步跟随(带一点观测偏移,模拟真实探测误差)
      for (const source of stores.sources) {
        if (source.targetId !== target.id) continue
        const offset = (seeded(`${source.id}-${tick}`) - 0.5) * 0.004
        source.lng = next.lng + offset
        source.lat = next.lat + offset * 0.7
        source.heading = target.heading
        source.businessTime = businessTime
      }

      decorate(target)
      updates.push(target)

      // 新产生的异常触发告警
      for (const anomaly of target.anomalies) {
        if (alerts.some((item) => item.key === `${target.id}:${anomaly.type}`)) continue
        const alert = {
          key: `${target.id}:${anomaly.type}`,
          id: `AL-${String(alerts.length + 1).padStart(6, '0')}`,
          targetId: target.id,
          targetName: target.name,
          type: anomaly.type,
          level: anomaly.level,
          value: anomaly.value,
          unit: anomaly.unit,
          note: anomaly.note,
          time: businessTime,
          status: 'pending',
        }
        alerts.unshift(alert)
        if (alerts.length > PUSH_LOG_LIMIT) alerts.length = PUSH_LOG_LIMIT
        newAlerts.push(alert)
        push({
          id: `PS-${tick}-${target.id}-${anomaly.type}`,
          kind: 'alert',
          level: anomaly.level,
          time: businessTime,
          targetId: target.id,
          message: 'multiSourceFusion.realtime.push.alertTriggered',
          params: { target: target.id, type: anomaly.type },
        })
      }
    }

    // 常规状态推送(每个 tick 抽一条,避免日志刷屏)
    const sample = updates[tick % (updates.length || 1)]
    if (sample)
      push({
        id: `PS-${tick}-status`,
        kind: 'status',
        level: 'info',
        time: businessTime,
        targetId: sample.id,
        message: 'multiSourceFusion.realtime.push.statusUpdate',
        params: { target: sample.id, speed: Math.round(sample.speed ?? 0), heading: Math.round(sample.heading ?? 0) },
      })

    emit({ type: 'tick', tick, businessTime, updates, alerts: newAlerts })
  }

  const engine = {
    get running() {
      return running
    },
    get speed() {
      return speed
    },
    get tick() {
      return tick
    },
    get businessTime() {
      return businessTime
    },
    get sources() {
      return stores.sources
    },
    get targets() {
      return stores.targets
    },
    get links() {
      return buildLinks(stores.sources)
    },
    get alerts() {
      return alerts
    },
    get pushLog() {
      return pushLog
    },
    // 对外暴露实际生效的判定阈值(由数据分布推导),供差异分析页如实展示
    get thresholds() {
      return context.thresholds
    },

    subscribe(handler) {
      listeners.add(handler)
      return () => listeners.delete(handler)
    },
    start() {
      if (running) return
      running = true
      // 倍速只影响 tick 间隔,业务时间步长不变,保证轨迹连续可复现
      timer = setInterval(step, Math.round(1000 / speed))
      emit({ type: 'state', running, speed })
    },
    stop() {
      if (!running) return
      running = false
      clearInterval(timer)
      timer = null
      emit({ type: 'state', running, speed })
    },
    toggle() {
      running ? engine.stop() : engine.start()
    },
    setSpeed(value) {
      speed = value
      if (running) {
        clearInterval(timer)
        timer = setInterval(step, Math.round(1000 / speed))
      }
      emit({ type: 'state', running, speed })
    },
    // 手动推进指定步数(便于演示与测试,不依赖定时器)
    advance(steps = 1) {
      for (let index = 0; index < steps; index++) step()
    },
    acknowledge(key, status = 'acknowledged') {
      const alert = alerts.find((item) => item.key === key)
      if (alert) {
        alert.status = status
        alert.ackTime = businessTime
        push({
          id: `PS-${tick}-ack-${key}`,
          kind: 'ack',
          level: 'success',
          time: businessTime,
          targetId: alert.targetId,
          message: 'multiSourceFusion.realtime.push.alertAcknowledged',
          params: { id: alert.id },
        })
        emit({ type: 'alert-ack', alert })
      }
      return alert
    },
    reset() {
      alerts.length = 0
      pushLog.length = 0
      tick = 0
      emit({ type: 'reset' })
    },
    dispose() {
      engine.stop()
      listeners.clear()
    },
  }
  return engine
}

// 全局单例:所有页面共享同一条时间线
export const realtimeEngine = createRealtimeEngine()
