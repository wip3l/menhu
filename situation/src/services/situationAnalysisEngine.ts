// 战场态势分析研判引擎
// 融合前三个系统与 qbcl 我情设备数据，实时执行：
//   1. 任务区域空间判定 + 未来航迹外推预计进入时间 (ETA)
//   2. 主要航线走廊相似度匹配与偏离检测
//   3. 基于 qbcl 我情设备位置的距离、航向逼近率与警戒圈威胁评估
//   4. 自动生成自然语言态势解读与分级威胁告警
import {
  bearingDeg,
  haversineKm,
  type FriendlyDefenseAsset,
  type FriendlyDefenseConfig,
  type SharedFusionTarget,
  type SharedIntelArea,
  type SharedIntelBaseline,
  type SharedIntelRoute,
} from '../../../src/shared/ew-knowledge-bridge.js'

export type ThreatLevel = '高' | '中' | '低'
export type AlertCategory = '我情抵近' | '任务区预警' | '主航线研判' | '电磁异常'

export interface AreaRelationResult {
  status: 'inside' | 'entering' | 'nearby' | 'none'
  area: SharedIntelArea | null
  etaMinutes: number | null
  entryPoint: [number, number] | null
  distanceKm: number | null
  probability: number
  predictedTrack: [number, number][]
  summary: string
}

export interface RouteMatchResult {
  status: 'matched' | 'deviated' | 'unmatched'
  route: SharedIntelRoute | null
  matchScore: number
  avgDeviationKm: number
  currentDeviationKm: number
  headingDiffDeg: number
  summary: string
}

export interface FriendlyDeviceThreat {
  device: FriendlyDefenseAsset
  distanceKm: number
  bearingToDevice: number
  headingDiffDeg: number
  isApproaching: boolean
  closingSpeedKmh: number
  etaMinutes: number | null
  ringZone: '高危禁入圈内' | '警戒圈内' | '预警圈内' | '外围监视区'
}

export interface SituationInterpretation {
  tag: '任务区' | '主航线' | '我情威胁' | '电磁载荷' | '历史基线'
  severity: 'high' | 'medium' | 'info'
  text: string
}

export interface ThreatFactor {
  key: string
  label: string
  score: number
  weight: number
  note: string
}

export interface TargetSituationAssessment {
  target: SharedFusionTarget
  threatScore: number
  threatLevel: ThreatLevel
  factors: ThreatFactor[]
  areaRelation: AreaRelationResult
  routeMatch: RouteMatchResult
  nearestFriendly: FriendlyDeviceThreat | null
  threatenedDevices: FriendlyDeviceThreat[]
  baseline: SharedIntelBaseline | null
  baselineDeviations: string[]
  interpretations: SituationInterpretation[]
  headline: string
  disposalAdvice: string
}

export interface SituationAlertItem {
  id: string
  category: AlertCategory
  level: ThreatLevel
  severity: 'critical' | 'warning' | 'info'
  targetId: string
  targetModel: string
  areaId?: string
  areaName?: string
  routeId?: string
  routeName?: string
  deviceId?: string
  deviceName?: string
  title: string
  detail: string
  score: number
  time: string
}

const EARTH_RADIUS_KM = 6371

export function pointInPolygon(pt: [number, number], poly: [number, number][]): boolean {
  if (!Array.isArray(poly) || poly.length < 3) return false
  const [x, y] = pt
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function projectPoint(lng: number, lat: number, headingDeg: number, distanceKm: number): [number, number] {
  const brng = (headingDeg * Math.PI) / 180
  const lat1 = (lat * Math.PI) / 180
  const lon1 = (lng * Math.PI) / 180
  const angDist = distanceKm / EARTH_RADIUS_KM

  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angDist) + Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng))
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1),
      Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
    )
  return [+((lon2 * 180) / Math.PI).toFixed(4), +((lat2 * 180) / Math.PI).toFixed(4)]
}

export function extrapolateTrack(
  lng: number,
  lat: number,
  headingDeg: number,
  speedKmh: number,
  horizonMinutes = 25,
  stepMinutes = 1
): [number, number][] {
  const pts: [number, number][] = [[lng, lat]]
  const safeSpeed = Math.max(80, Number(speedKmh) || 0)
  for (let m = stepMinutes; m <= horizonMinutes; m += stepMinutes) {
    pts.push(projectPoint(lng, lat, headingDeg, (safeSpeed * m) / 60))
  }
  return pts
}

function angularDiff(a: number, b: number): number {
  return Math.abs((((a - b) % 360) + 540) % 360 - 180)
}

function pointToSegmentDistanceKm(pt: [number, number], a: [number, number], b: [number, number]): number {
  const meanLatRad = (((a[1] + b[1]) / 2) * Math.PI) / 180
  const kx = 111.32 * Math.cos(meanLatRad)
  const ky = 111.32
  const px = (pt[0] - a[0]) * kx
  const py = (pt[1] - a[1]) * ky
  const bx = (b[0] - a[0]) * kx
  const by = (b[1] - a[1]) * ky
  const lenSq = bx * bx + by * by
  if (lenSq < 1e-8) return Math.hypot(px, py)
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / lenSq))
  return Math.hypot(px - t * bx, py - t * by)
}

function pointToPolygonEdgeDistanceKm(pt: [number, number], poly: [number, number][]): number {
  if (!poly.length) return Infinity
  let minD = Infinity
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const d = pointToSegmentDistanceKm(pt, a, b)
    if (d < minD) minD = d
  }
  return +minD.toFixed(1)
}

function nearestSegmentOnPolyline(
  pt: [number, number],
  coords: [number, number][]
): { distKm: number; segBearing: number } {
  let bestDist = Infinity
  let bestBearing = 0
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i]
    const b = coords[i + 1]
    const d = pointToSegmentDistanceKm(pt, a, b)
    if (d < bestDist) {
      bestDist = d
      bestBearing = bearingDeg(a[0], a[1], b[0], b[1])
    }
  }
  return { distKm: bestDist, segBearing: bestBearing }
}

function isCivilTarget(target: SharedFusionTarget): boolean {
  if (target.adsbSpoofSuspected) return false
  if (target.osintProfile?.category === '民航') return true
  return (
    /民航气象|二次应答/.test(String(target.radarModel || '')) &&
    /VHF-AM|空管/.test(String(target.commModel || ''))
  )
}

export function analyzeTaskAreaRelations(
  target: SharedFusionTarget,
  areas: SharedIntelArea[]
): AreaRelationResult {
  const activeAreas = areas.filter((a) => a.visible !== false && Array.isArray(a.coords) && a.coords.length >= 3)
  const pt: [number, number] = [target.lng, target.lat]
  const heading = Number.isFinite(target.heading) ? target.heading : 90
  const speed = Number.isFinite(target.speed) ? target.speed : 400
  const fullTrack = extrapolateTrack(target.lng, target.lat, heading, speed, 22, 1)

  if (!activeAreas.length) {
    return {
      status: 'none',
      area: null,
      etaMinutes: null,
      entryPoint: null,
      distanceKm: null,
      probability: 0,
      predictedTrack: fullTrack.slice(0, 12),
      summary: '当前未加载启用中的任务区域',
    }
  }

  // 1. 先判断是否已经位于某个任务区域内部
  for (const area of activeAreas) {
    if (pointInPolygon(pt, area.coords)) {
      return {
        status: 'inside',
        area,
        etaMinutes: 0,
        entryPoint: pt,
        distanceKm: 0,
        probability: 98,
        predictedTrack: fullTrack.slice(0, 10),
        summary: `${target.id}（${target.model}）当前已进入「${area.name}」`,
      }
    }
  }

  // 2. 按 1 分钟步长外推未来 25 分钟航迹，寻找最早切入的任务区域
  let earliest: { area: SharedIntelArea; eta: number; entryPoint: [number, number] } | null = null
  for (let m = 1; m < fullTrack.length; m++) {
    const sample = fullTrack[m]
    for (const area of activeAreas) {
      if (pointInPolygon(sample, area.coords)) {
        earliest = { area, eta: m, entryPoint: sample }
        break
      }
    }
    if (earliest) break
  }

  if (earliest) {
    const distKm = pointToPolygonEdgeDistanceKm(pt, earliest.area.coords)
    const prob = Math.max(68, Math.min(96, Math.round(97 - earliest.eta * 1.1)))
    return {
      status: 'entering',
      area: earliest.area,
      etaMinutes: earliest.eta,
      entryPoint: earliest.entryPoint,
      distanceKm: distKm,
      probability: prob,
      predictedTrack: fullTrack.slice(0, Math.min(fullTrack.length, earliest.eta + 3)),
      summary: `${target.id}（${target.model}）预计 ${earliest.eta} 分钟后进入「${earliest.area.name}」`,
    }
  }

  // 3. 未在 22 分钟内进入，寻找最近任务区作为周边态势参考
  let nearestArea: SharedIntelArea | null = null
  let minEdgeKm = Infinity
  for (const area of activeAreas) {
    const d = pointToPolygonEdgeDistanceKm(pt, area.coords)
    if (d < minEdgeKm) {
      minEdgeKm = d
      nearestArea = area
    }
  }

  if (nearestArea && minEdgeKm <= 75) {
    return {
      status: 'nearby',
      area: nearestArea,
      etaMinutes: null,
      entryPoint: null,
      distanceKm: minEdgeKm,
      probability: 35,
      predictedTrack: fullTrack.slice(0, 10),
      summary: `${target.id} 位于「${nearestArea.name}」外侧 ${minEdgeKm} km 处巡航`,
    }
  }

  return {
    status: 'none',
    area: nearestArea,
    etaMinutes: null,
    entryPoint: null,
    distanceKm: Number.isFinite(minEdgeKm) ? minEdgeKm : null,
    probability: 0,
    predictedTrack: fullTrack.slice(0, 10),
    summary: '当前航向未指向已接入任务区域',
  }
}

export function analyzeMainRouteMatch(
  target: SharedFusionTarget,
  routes: SharedIntelRoute[]
): RouteMatchResult {
  const activeRoutes = routes.filter((r) => r.visible !== false && Array.isArray(r.coords) && r.coords.length >= 2)
  if (!activeRoutes.length) {
    return {
      status: 'unmatched',
      route: null,
      matchScore: 0,
      avgDeviationKm: 999,
      currentDeviationKm: 999,
      headingDiffDeg: 180,
      summary: '当前未加载主要航线数据',
    }
  }

  const heading = Number.isFinite(target.heading) ? target.heading : 90
  const recentPts: [number, number][] = [
    ...(Array.isArray(target.route) ? target.route.slice(-3) : []),
    [target.lng, target.lat],
  ]

  let best: {
    route: SharedIntelRoute
    score: number
    avgDev: number
    curDev: number
    hDiff: number
  } | null = null

  for (const route of activeRoutes) {
    const cur = nearestSegmentOnPolyline([target.lng, target.lat], route.coords)
    const devs = recentPts.map((p) => nearestSegmentOnPolyline(p, route.coords).distKm)
    const avgDev = devs.reduce((s, d) => s + d, 0) / Math.max(1, devs.length)

    const rawHDiff = angularDiff(heading, cur.segBearing)
    // 任务航线（盘旋/往返扫描）双向均视作沿航线飞行
    const hDiff = route.category === '任务航线' ? Math.min(rawHDiff, 180 - rawHDiff) : rawHDiff

    const distScore = Math.max(0, 100 - avgDev * 2.4 - cur.distKm * 1.1)
    const dirScore = Math.max(0, 100 - hDiff * 1.45)
    const modelBonus =
      Array.isArray(route.typicalModels) && route.typicalModels.some((m) => target.model?.includes(m.split(' ')[0]))
        ? 5
        : 0
    const score = Math.max(0, Math.min(99, Math.round(distScore * 0.65 + dirScore * 0.35 + modelBonus)))

    if (!best || score > best.score || (score === best.score && avgDev < best.avgDev)) {
      best = {
        route,
        score,
        avgDev: +avgDev.toFixed(1),
        curDev: +cur.distKm.toFixed(1),
        hDiff: Math.round(hDiff),
      }
    }
  }

  if (!best) {
    return {
      status: 'unmatched',
      route: null,
      matchScore: 0,
      avgDeviationKm: 999,
      currentDeviationKm: 999,
      headingDiffDeg: 180,
      summary: '未匹配已知主航线',
    }
  }

  if (best.score >= 70 && best.curDev <= 22 && best.hDiff <= 38) {
    return {
      status: 'matched',
      route: best.route,
      matchScore: best.score,
      avgDeviationKm: best.avgDev,
      currentDeviationKm: best.curDev,
      headingDiffDeg: best.hDiff,
      summary: `${target.id}（${target.model}）与「${best.route.name}」匹配（匹配度 ${best.score}%，偏离 ${best.avgDev} km）`,
    }
  }

  if (best.curDev <= 55 && !isCivilTarget(target)) {
    return {
      status: 'deviated',
      route: best.route,
      matchScore: best.score,
      avgDeviationKm: best.avgDev,
      currentDeviationKm: best.curDev,
      headingDiffDeg: best.hDiff,
      summary: `${target.id} 偏离最近主航线「${best.route.name}」${best.curDev} km（航向差 ${best.hDiff}°），疑似异常机动`,
    }
  }

  return {
    status: 'unmatched',
    route: best.route,
    matchScore: best.score,
    avgDeviationKm: best.avgDev,
    currentDeviationKm: best.curDev,
    headingDiffDeg: best.hDiff,
    summary: isCivilTarget(target) ? '沿国际民航走廊飞行，不属军用主航线' : `未匹配已知主航线（距「${best.route.name}」${best.curDev} km）`,
  }
}

export function analyzeFriendlyEquipmentThreat(
  target: SharedFusionTarget,
  defenseConfig: FriendlyDefenseConfig
): { nearest: FriendlyDeviceThreat | null; threatened: FriendlyDeviceThreat[] } {
  const activeDevices = (defenseConfig.assets || []).filter((a) => a.enabled !== false)
  if (!activeDevices.length) return { nearest: null, threatened: [] }

  const rings = defenseConfig.rings || { criticalKm: 45, alertKm: 95, warningKm: 160 }
  const heading = Number.isFinite(target.heading) ? target.heading : 90
  const speed = Number.isFinite(target.speed) ? target.speed : 0

  const evaluated: FriendlyDeviceThreat[] = activeDevices
    .map((device) => {
      const distanceKm = +haversineKm(target.lng, target.lat, device.lng, device.lat).toFixed(1)
      const bearingToDevice = Math.round(bearingDeg(target.lng, target.lat, device.lng, device.lat))
      const headingDiffDeg = Math.round(angularDiff(heading, bearingToDevice))
      const isApproaching = headingDiffDeg <= 50
      const closingCos = Math.cos((headingDiffDeg * Math.PI) / 180)
      const closingSpeedKmh = Math.max(0, Math.round(speed * Math.max(0, closingCos)))
      const etaMinutes = isApproaching && closingSpeedKmh >= 60 ? Math.max(1, Math.round((distanceKm / closingSpeedKmh) * 60)) : null

      let ringZone: FriendlyDeviceThreat['ringZone'] = '外围监视区'
      if (distanceKm <= rings.criticalKm) ringZone = '高危禁入圈内'
      else if (distanceKm <= rings.alertKm) ringZone = '警戒圈内'
      else if (distanceKm <= rings.warningKm) ringZone = '预警圈内'

      return {
        device,
        distanceKm,
        bearingToDevice,
        headingDiffDeg,
        isApproaching,
        closingSpeedKmh,
        etaMinutes,
        ringZone,
      }
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)

  const threatened = evaluated.filter(
    (item) => item.distanceKm <= rings.warningKm || (item.isApproaching && item.distanceKm <= rings.warningKm * 1.25)
  )

  return { nearest: evaluated[0] || null, threatened }
}

export function analyzeTargetSituation(
  target: SharedFusionTarget,
  areas: SharedIntelArea[],
  routes: SharedIntelRoute[],
  defenseConfig: FriendlyDefenseConfig,
  baselines: SharedIntelBaseline[]
): TargetSituationAssessment {
  const rings = defenseConfig.rings || { criticalKm: 45, alertKm: 95, warningKm: 160 }
  const weights = defenseConfig.weights || {
    proximity: 40,
    electromagnetic: 25,
    baselineDeviation: 20,
    platformCapability: 15,
  }
  const totalWeight =
    weights.proximity + weights.electromagnetic + weights.baselineDeviation + weights.platformCapability || 100

  const areaRelation = analyzeTaskAreaRelations(target, areas)
  const routeMatch = analyzeMainRouteMatch(target, routes)
  const { nearest: nearestFriendly, threatened: threatenedDevices } = analyzeFriendlyEquipmentThreat(
    target,
    defenseConfig
  )

  const civil = isCivilTarget(target)

  // 因子 1：我情设备抵近威胁 (0~100)
  let proximityScore = 12
  if (nearestFriendly) {
    const d = nearestFriendly.distanceKm
    if (d <= rings.criticalKm) proximityScore = 92
    else if (d <= rings.alertKm) {
      proximityScore = 68 + ((rings.alertKm - d) / Math.max(1, rings.alertKm - rings.criticalKm)) * 24
    } else if (d <= rings.warningKm) {
      proximityScore = 36 + ((rings.warningKm - d) / Math.max(1, rings.warningKm - rings.alertKm)) * 32
    } else {
      proximityScore = Math.max(8, 34 - (d - rings.warningKm) * 0.12)
    }
    if (nearestFriendly.isApproaching) proximityScore = Math.min(100, proximityScore + 12)
    else if (nearestFriendly.headingDiffDeg > 110) proximityScore = Math.max(6, proximityScore - 16)
    proximityScore = Math.round(Math.min(100, proximityScore * (nearestFriendly.device.weight || 1)))
  }

  // 因子 2：电磁载荷与异常特征 (0~100)
  const radarMode = String(target.radarMode || '')
  let emScore = target.hasAdsb ? 20 : 52
  if (target.adsbSpoofSuspected) emScore += 35
  if (/火控|跟踪|照射/.test(radarMode)) emScore += 36
  else if (/压制|干扰/.test(radarMode)) emScore += 38
  else if (/合成孔径|成像|边扫描|侦察/.test(radarMode)) emScore += 22
  else if (/预警|搜索/.test(radarMode)) emScore += 12
  if (target.altitude > 0 && target.altitude <= 2000 && target.speed >= 750) emScore += 18
  if (civil) emScore = 6
  emScore = Math.min(100, Math.round(emScore))

  // 因子 3：任务区态势、主航线偏离与历史基线 (0~100)
  const baseline =
    baselines.find((b) => target.model && (b.model === target.model || target.model.includes(b.model.split(' ')[0]))) ||
    null

  const baselineDeviations: string[] = []
  let intelScore = 18
  if (areaRelation.status === 'inside') intelScore += 32
  else if (areaRelation.status === 'entering') intelScore += Math.max(20, 34 - (areaRelation.etaMinutes || 10))
  if (routeMatch.status === 'deviated') intelScore += 26
  else if (routeMatch.status === 'matched') intelScore += 8

  if (baseline && nearestFriendly) {
    if (nearestFriendly.distanceKm < baseline.normalMinDistanceToFriendlyKm) {
      baselineDeviations.push(
        `距我情设备 ${nearestFriendly.distanceKm} km，突破历史常规安全间隔（≥ ${baseline.normalMinDistanceToFriendlyKm} km）`
      )
      intelScore += 18
    }
    if (/火控|跟踪|压制|干扰/.test(radarMode) && !/火控|跟踪|压制|干扰/.test(baseline.typicalRadarMode || '')) {
      baselineDeviations.push(`雷达工作于「${radarMode}」，偏离历史常规「${baseline.typicalRadarMode}」`)
      intelScore += 16
    }
    if (target.altitude > 0 && target.altitude < 2200 && /中空|高空/.test(baseline.typicalArea || '')) {
      baselineDeviations.push(`当前低空 ${target.altitude} m 高速飞行，显著低于历史常规巡逻高度`)
      intelScore += 18
    }
  }
  if (civil) intelScore = 5
  intelScore = Math.min(100, Math.round(intelScore))

  // 因子 4：开源情报装备能力 (0~100)
  const capabilityScore = civil ? 10 : target.osintProfile?.threatCapabilityScore ?? 65

  let threatScore = Math.round(
    (proximityScore * weights.proximity +
      emScore * weights.electromagnetic +
      intelScore * weights.baselineDeviation +
      capabilityScore * weights.platformCapability) /
      totalWeight
  )
  if (civil) threatScore = Math.min(16, threatScore)
  const threatLevel: ThreatLevel = threatScore >= 72 ? '高' : threatScore >= 46 ? '中' : '低'

  // 生成结构化「态势解读」条目
  const interpretations: SituationInterpretation[] = []

  if (areaRelation.status === 'inside' && areaRelation.area) {
    interpretations.push({
      tag: '任务区',
      severity: areaRelation.area.taskKind === '电子干扰' || areaRelation.area.taskKind === '演训' ? 'high' : 'medium',
      text: `${target.id}（${target.model}）当前已位于「${areaRelation.area.name}」（${areaRelation.area.taskKind || '任务区'}），持续执行${areaRelation.area.taskKind || '任务'}活动`,
    })
  } else if (areaRelation.status === 'entering' && areaRelation.area) {
    interpretations.push({
      tag: '任务区',
      severity: (areaRelation.etaMinutes ?? 99) <= 8 ? 'high' : 'medium',
      text: `${target.id}（${target.model}）按当前航向 ${target.heading}°、航速 ${target.speed} km/h 飞行，预计 ${areaRelation.etaMinutes} 分钟后进入「${areaRelation.area.name}」（进入概率 ${areaRelation.probability}%）`,
    })
  }

  if (routeMatch.status === 'matched' && routeMatch.route) {
    interpretations.push({
      tag: '主航线',
      severity: 'info',
      text: `${target.id} 与主航线「${routeMatch.route.name}」（${routeMatch.route.category}）高度匹配，匹配度 ${routeMatch.matchScore}%（平均偏离 ${routeMatch.avgDeviationKm} km，航向差 ${routeMatch.headingDiffDeg}°）`,
    })
  } else if (routeMatch.status === 'deviated' && routeMatch.route) {
    interpretations.push({
      tag: '主航线',
      severity: 'high',
      text: `${target.id} 偏离最近主航线「${routeMatch.route.name}」达 ${routeMatch.currentDeviationKm} km（航向差 ${routeMatch.headingDiffDeg}°），疑似规避常规走廊实施异常抵近`,
    })
  }

  if (nearestFriendly && !civil) {
    const dev = nearestFriendly.device
    const etaText =
      nearestFriendly.isApproaching && nearestFriendly.etaMinutes
        ? `，航向直指我方，预计 ${nearestFriendly.etaMinutes} 分钟抵近`
        : nearestFriendly.isApproaching
          ? '，呈接近态势'
          : '，暂未直指该站'
    interpretations.push({
      tag: '我情威胁',
      severity:
        nearestFriendly.ringZone === '高危禁入圈内'
          ? 'high'
          : nearestFriendly.ringZone === '警戒圈内'
            ? 'medium'
            : 'info',
      text: `距我情设备「${dev.name}（代码 ${dev.equipCode || dev.id}）」${nearestFriendly.distanceKm} km（${nearestFriendly.ringZone}）${etaText}`,
    })
  }

  if (target.adsbSpoofSuspected) {
    interpretations.push({
      tag: '电磁载荷',
      severity: 'high',
      text: `检出疑似民航身份伪装：ADS-B 申报民航，但实测载荷为「${target.radarModel} / ${target.commModel}」，高危突防特征显著`,
    })
  } else if (/火控|跟踪|压制|干扰/.test(radarMode)) {
    interpretations.push({
      tag: '电磁载荷',
      severity: 'high',
      text: `机载雷达 ${target.radarModel || '辐射源'} 处于「${radarMode}」高危辐射状态${target.radarRfMHz ? `（${target.radarRfMHz} MHz）` : ''}，需防范针对我方阵地的照射或压制`,
    })
  } else if (target.altitude > 0 && target.altitude <= 2000 && target.speed >= 750) {
    interpretations.push({
      tag: '电磁载荷',
      severity: 'high',
      text: `飞行高度 ${target.altitude} m、航速 ${target.speed} km/h，呈典型低空高速突防剖面`,
    })
  }

  if (baselineDeviations.length && baseline) {
    interpretations.push({
      tag: '历史基线',
      severity: 'medium',
      text: `对照系统 3 基线「${baseline.title}」：${baselineDeviations[0]}`,
    })
  }

  if (!interpretations.length) {
    interpretations.push({
      tag: '主航线',
      severity: 'info',
      text: civil
        ? `${target.id} 沿民航走廊平稳巡航，对周边我情设备无威胁`
        : `${target.id}（${target.model}）当前在 ${target.region} 平稳飞行，保持常态监视`,
    })
  }

  // 一句话卡片摘要
  const headline =
    areaRelation.status === 'entering' && areaRelation.area
      ? `预计 ${areaRelation.etaMinutes} 分钟进入「${areaRelation.area.name}」`
      : areaRelation.status === 'inside' && areaRelation.area
        ? `已进入「${areaRelation.area.name}」`
        : routeMatch.status === 'matched' && routeMatch.route
          ? `与「${routeMatch.route.name}」匹配 ${routeMatch.matchScore}%`
          : routeMatch.status === 'deviated' && routeMatch.route
            ? `偏离「${routeMatch.route.name}」${routeMatch.currentDeviationKm} km`
            : nearestFriendly
              ? `距我方「${nearestFriendly.device.name}」${nearestFriendly.distanceKm} km`
              : `${target.region} 常态跟踪`

  // 针对性处置建议
  let disposalAdvice = '保持常态跟踪监视，持续比对后续航迹演化。'
  if (threatLevel === '高' && nearestFriendly) {
    const dev = nearestFriendly.device
    if (/压制|干扰/.test(radarMode)) {
      disposalAdvice = `建议立即通知「${dev.name}（代码 ${dev.equipCode || dev.id}）」启用抗宽带干扰频点与副瓣对消，并由邻近电侦站保持交叉定位。`
    } else if (target.altitude <= 2000) {
      disposalAdvice = `建议立即通知「${dev.name}」加强低空补盲连续跟踪，通报防空指挥所做好低空拦截与预警转级准备。`
    } else {
      disposalAdvice = `建议通知「${dev.name}（代码 ${dev.equipCode || dev.id}）」转入二级戒备，锁定目标辐射源参数并持续追踪入区动态。`
    }
  } else if (threatLevel === '中' && nearestFriendly) {
    disposalAdvice = `建议「${nearestFriendly.device.name}」保持重点盯防，密切监视其是否进一步逼近警戒圈或改变雷达工作模式。`
  }

  const factors: ThreatFactor[] = [
    {
      key: 'proximity',
      label: '我情设备抵近威胁',
      score: proximityScore,
      weight: weights.proximity,
      note: nearestFriendly
        ? `距${nearestFriendly.device.name} ${nearestFriendly.distanceKm} km · ${nearestFriendly.ringZone}`
        : '暂无启用我情设备',
    },
    {
      key: 'electromagnetic',
      label: '电磁载荷与突防特征',
      score: emScore,
      weight: weights.electromagnetic,
      note: `${target.radarModel || '常规辐射'} · ${radarMode || '常态'} · ${target.altitude}m / ${target.speed}km/h`,
    },
    {
      key: 'baselineDeviation',
      label: '任务区/航线与基线研判',
      score: intelScore,
      weight: weights.baselineDeviation,
      note:
        areaRelation.status === 'entering' && areaRelation.area
          ? `预计 ${areaRelation.etaMinutes} 分进入${areaRelation.area.name}`
          : areaRelation.status === 'inside' && areaRelation.area
            ? `位于${areaRelation.area.name}内`
            : routeMatch.status === 'deviated'
              ? `偏离主航线 ${routeMatch.currentDeviationKm} km`
              : routeMatch.status === 'matched' && routeMatch.route
                ? `匹配${routeMatch.route.id} (${routeMatch.matchScore}%)`
                : '暂无异常偏离',
    },
    {
      key: 'platformCapability',
      label: '开源情报平台能力',
      score: capabilityScore,
      weight: weights.platformCapability,
      note: target.osintProfile
        ? `${target.osintProfile.role} · 作战半径 ${target.osintProfile.combatRadiusKm} km`
        : '商业民航 / 常规平台',
    },
  ]

  return {
    target,
    threatScore,
    threatLevel,
    factors,
    areaRelation,
    routeMatch,
    nearestFriendly,
    threatenedDevices,
    baseline,
    baselineDeviations,
    interpretations,
    headline,
    disposalAdvice,
  }
}

export function generateSituationAlerts(assessments: TargetSituationAssessment[]): SituationAlertItem[] {
  const alerts: SituationAlertItem[] = []
  const nowTime = new Date().toTimeString().slice(0, 8)

  for (const item of assessments) {
    const { target, areaRelation, routeMatch, nearestFriendly, threatScore, threatLevel } = item
    const civil = isCivilTarget(target)
    if (civil) continue
    const tTime = (target.businessTime || '').slice(11, 19) || nowTime

    // 1. 我情设备抵近告警（高危禁入圈 / 警戒圈内接近）
    if (
      nearestFriendly &&
      (nearestFriendly.ringZone === '高危禁入圈内' ||
        (nearestFriendly.ringZone === '警戒圈内' && (nearestFriendly.isApproaching || threatScore >= 65)))
    ) {
      const dev = nearestFriendly.device
      const isCrit = nearestFriendly.ringZone === '高危禁入圈内' || threatScore >= 75
      alerts.push({
        id: `al-fr-${target.id}-${dev.id}`,
        category: '我情抵近',
        level: isCrit ? '高' : '中',
        severity: isCrit ? 'critical' : 'warning',
        targetId: target.id,
        targetModel: target.model,
        deviceId: dev.id,
        deviceName: dev.name,
        title: `${target.id}（${target.model}）逼近我情设备「${dev.name}」`,
        detail: `直线距离 ${nearestFriendly.distanceKm} km（${nearestFriendly.ringZone}）${
          nearestFriendly.isApproaching && nearestFriendly.etaMinutes
            ? `，航向直指阵地，预计 ${nearestFriendly.etaMinutes} 分钟抵近`
            : ''
        } · ${target.radarModel || '辐射源'}（${target.radarMode || '辐射'}）`,
        score: Math.max(threatScore, isCrit ? 82 : 62),
        time: tTime,
      })
    }

    // 2. 任务区域预警（已进入 / 预计进入）
    if (areaRelation.area && (areaRelation.status === 'entering' || areaRelation.status === 'inside')) {
      const isHigh =
        threatLevel === '高' ||
        areaRelation.area.taskKind === '电子干扰' ||
        (areaRelation.status === 'entering' && (areaRelation.etaMinutes ?? 99) <= 6)
      alerts.push({
        id: `al-area-${target.id}-${areaRelation.area.id}`,
        category: '任务区预警',
        level: isHigh ? '高' : '中',
        severity: isHigh ? 'critical' : 'warning',
        targetId: target.id,
        targetModel: target.model,
        areaId: areaRelation.area.id,
        areaName: areaRelation.area.name,
        title:
          areaRelation.status === 'inside'
            ? `${target.id}（${target.model}）已进入「${areaRelation.area.name}」`
            : `${target.id}（${target.model}）预计 ${areaRelation.etaMinutes} 分钟进入「${areaRelation.area.name}」`,
        detail:
          areaRelation.status === 'inside'
            ? `任务区性质：${areaRelation.area.taskKind || '任务区'} · 当前高度 ${target.altitude} m、航速 ${target.speed} km/h，持续监视区内动向`
            : `外推进入概率 ${areaRelation.probability}% · 距边界 ${areaRelation.distanceKm} km · 来源：情报综合分析（${areaRelation.area.sourceTaskId || '系统3'}）`,
        score: Math.max(threatScore, isHigh ? 78 : 58),
        time: tTime,
      })
    }

    // 3. 主航线研判（匹配主航线 / 偏离主航线）
    if (routeMatch.route && (routeMatch.status === 'matched' || routeMatch.status === 'deviated')) {
      const isDev = routeMatch.status === 'deviated'
      alerts.push({
        id: `al-rt-${target.id}-${routeMatch.route.id}`,
        category: '主航线研判',
        level: isDev ? (threatLevel === '高' ? '高' : '中') : '低',
        severity: isDev ? 'warning' : 'info',
        targetId: target.id,
        targetModel: target.model,
        routeId: routeMatch.route.id,
        routeName: routeMatch.route.name,
        title: isDev
          ? `${target.id}（${target.model}）偏离主航线「${routeMatch.route.name}」`
          : `${target.id}（${target.model}）与主航线「${routeMatch.route.name}」匹配`,
        detail: isDev
          ? `当前偏离走廊 ${routeMatch.currentDeviationKm} km（航向差 ${routeMatch.headingDiffDeg}°），疑似异常机动或低空突防`
          : `匹配度 ${routeMatch.matchScore}%（平均偏离 ${routeMatch.avgDeviationKm} km，航线归口：${routeMatch.route.category}，历史频次 ${routeMatch.route.useCount} 次）`,
        score: isDev ? Math.max(66, threatScore) : 42,
        time: tTime,
      })
    }

    // 4. 电磁异常与伪装告警
    if (target.adsbSpoofSuspected || /火控|压制|干扰/.test(String(target.radarMode || ''))) {
      const reason = target.adsbSpoofSuspected
        ? `疑似伪装民航 ADS-B（实测载荷 ${target.radarModel} / ${target.commModel}）`
        : `机载 ${target.radarModel} 进入「${target.radarMode}」高危辐射态`
      alerts.push({
        id: `al-em-${target.id}`,
        category: '电磁异常',
        level: '高',
        severity: 'critical',
        targetId: target.id,
        targetModel: target.model,
        title: `${target.id}（${target.model}）电磁载荷高危异动`,
        detail: `${reason}${nearestFriendly ? ` · 距我方「${nearestFriendly.device.name}」${nearestFriendly.distanceKm} km` : ''}`,
        score: Math.max(80, threatScore),
        time: tTime,
      })
    }
  }

  const sevRank: Record<string, number> = { critical: 3, warning: 2, info: 1 }
  return alerts.sort((a, b) => sevRank[b.severity] - sevRank[a.severity] || b.score - a.score)
}
