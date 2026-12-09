import { computed, reactive, watch } from 'vue'
import {
  STORAGE_KEYS,
  getSharedFusionTargets,
  getSharedIntelAreas,
  getSharedIntelBaselines,
  getSharedIntelRoutes,
  saveSharedFriendlyDefense,
  saveSharedIntelAreas,
  saveSharedIntelRoutes,
  saveSharedRiskAlerts,
  type FriendlyDefenseAsset,
  type FriendlyDefenseConfig,
  type SharedFusionTarget,
  type SharedIntelArea,
  type SharedIntelBaseline,
  type SharedIntelRoute,
} from '../../../src/shared/ew-knowledge-bridge.js'
import {
  getInitialQbclState,
  resetQbclDefaultConfig,
  syncFriendlyEquipmentFromQbcl,
  type QbclConnectionMeta,
} from '../services/qbclService'
import {
  analyzeTargetSituation,
  generateSituationAlerts,
  projectPoint,
  type AlertCategory,
  type SituationAlertItem,
  type TargetSituationAssessment,
  type ThreatLevel,
} from '../services/situationAnalysisEngine'

export type NavTabKey = 'targets' | 'intel' | 'friendly' | 'alerts'

const initialQbcl = getInitialQbclState()

function nowClock(): string {
  return new Date().toTimeString().slice(0, 8)
}

function nowFull(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export const situationState = reactive({
  activeTab: 'targets' as NavTabKey,
  panelCollapsed: false,

  // 1. 来自目标跟踪与分析系统（子系统 2）的实时融合目标
  fusionTargets: getSharedFusionTargets() as SharedFusionTarget[],

  // 2. 来自情报综合与分析系统（子系统 3）的情报产出（任务区域、主要航线、历史基线）
  intelAreas: getSharedIntelAreas() as SharedIntelArea[],
  intelRoutes: getSharedIntelRoutes() as SharedIntelRoute[],
  intelBaselines: getSharedIntelBaselines() as SharedIntelBaseline[],

  // 3. 来自 qbcl 数据库的我情设备位置与警戒圈配置
  defense: initialQbcl.config as FriendlyDefenseConfig,
  qbclMeta: initialQbcl.meta as QbclConnectionMeta,
  qbclSyncing: false,

  // 筛选与选中状态
  targetKeyword: '',
  threatFilter: '全部' as '全部' | ThreatLevel,
  alertCategoryFilter: '全部' as '全部' | AlertCategory,
  selectedTargetId: '',
  highlightedAreaId: '',
  highlightedRouteId: '',
  highlightedDeviceId: '',

  // 地图图层显隐
  layers: {
    targets: true,
    taskAreas: true,
    mainRoutes: true,
    friendlyDevices: true,
    alertRings: true,
    predictedPaths: true,
    satellite: true,
  },

  // 地图视角定位令牌
  focusToken: 0,
  focusCoord: null as [number, number] | null,
  focusZoom: 7,
  resetViewToken: 0,

  // 实时动态推演开关（平滑模拟目标沿航向推进以演示进入任务区与告警联动）
  simRunning: false,
  simTick: 0,
  lastSyncedAt: nowClock(),
})

let simTimer: number | null = null
let lastRiskAlertSig = ''

export const assessedTargets = computed<TargetSituationAssessment[]>(() =>
  situationState.fusionTargets
    .filter((t) => t.fusionState !== 'invalid')
    .map((target) =>
      analyzeTargetSituation(
        target,
        situationState.intelAreas,
        situationState.intelRoutes,
        situationState.defense,
        situationState.intelBaselines
      )
    )
    .sort((a, b) => b.threatScore - a.threatScore)
)

export const filteredTargets = computed(() => {
  const kw = situationState.targetKeyword.trim().toLowerCase()
  return assessedTargets.value.filter((item) => {
    if (situationState.threatFilter !== '全部' && item.threatLevel !== situationState.threatFilter) {
      return false
    }
    if (!kw) return true
    const t = item.target
    const hay = `${t.id} ${t.name} ${t.model} ${t.region} ${item.headline}`.toLowerCase()
    return hay.includes(kw)
  })
})

export const situationAlerts = computed<SituationAlertItem[]>(() =>
  generateSituationAlerts(assessedTargets.value)
)

// 将高/中危威胁告警自动同步到共享底座，供值班日报工作台实时汇聚
if (typeof window !== 'undefined') {
  watch(
    situationAlerts,
    (list) => {
      const sig = list
        .slice(0, 6)
        .map((a) => `${a.id}:${a.score}`)
        .join('|')
      if (!sig || sig === lastRiskAlertSig) return
      lastRiskAlertSig = sig
      const today = new Date().toISOString().slice(0, 10)
      saveSharedRiskAlerts(
        list
          .filter((a) => a.severity === 'critical' || a.severity === 'warning')
          .slice(0, 12)
          .map((a) => ({
            id: a.id,
            level: a.level === '高' ? '高风险告警' : '风险告警',
            severity: a.severity,
            targetId: a.targetId,
            targetName: `${a.targetId} · ${a.targetModel}`,
            fenceId: a.areaId || a.routeId || a.deviceId || 'situation',
            fenceName: a.areaName || a.routeName || a.deviceName || '边境态势区',
            riskScore: a.score,
            time: `${today} ${a.time}`,
            summary: `${a.title}。${a.detail}`,
            read: false,
          }))
      )
    },
    { immediate: true }
  )
}

export const filteredAlerts = computed(() =>
  situationState.alertCategoryFilter === '全部'
    ? situationAlerts.value
    : situationAlerts.value.filter((a) => a.category === situationState.alertCategoryFilter)
)

export const selectedAssessment = computed<TargetSituationAssessment | null>(
  () => assessedTargets.value.find((item) => item.target.id === situationState.selectedTargetId) ?? null
)

export const highThreatCount = computed(() => assessedTargets.value.filter((x) => x.threatLevel === '高').length)
export const mediumThreatCount = computed(() => assessedTargets.value.filter((x) => x.threatLevel === '中').length)
export const criticalAlertCount = computed(
  () => situationAlerts.value.filter((a) => a.severity === 'critical').length
)
export const enteringOrInsideAreaCount = computed(
  () =>
    assessedTargets.value.filter(
      (x) => x.areaRelation.status === 'entering' || x.areaRelation.status === 'inside'
    ).length
)
export const matchedRouteCount = computed(
  () => assessedTargets.value.filter((x) => x.routeMatch.status === 'matched').length
)

// 为每个任务区域汇总当前区内/预计进入目标，方便在情报面板直接展示
export const areaTargetStats = computed(() => {
  const map: Record<string, { inside: string[]; entering: Array<{ id: string; eta: number }> }> = {}
  for (const area of situationState.intelAreas) {
    map[area.id] = { inside: [], entering: [] }
  }
  for (const item of assessedTargets.value) {
    const rel = item.areaRelation
    if (!rel.area || !map[rel.area.id]) continue
    if (rel.status === 'inside') map[rel.area.id].inside.push(item.target.id)
    else if (rel.status === 'entering' && rel.etaMinutes != null) {
      map[rel.area.id].entering.push({ id: item.target.id, eta: rel.etaMinutes })
    }
  }
  return map
})

// 为每条主要航线汇总当前匹配/偏离目标
export const routeTargetStats = computed(() => {
  const map: Record<string, { matched: Array<{ id: string; score: number }>; deviated: string[] }> = {}
  for (const route of situationState.intelRoutes) {
    map[route.id] = { matched: [], deviated: [] }
  }
  for (const item of assessedTargets.value) {
    const rm = item.routeMatch
    if (!rm.route || !map[rm.route.id]) continue
    if (rm.status === 'matched') map[rm.route.id].matched.push({ id: item.target.id, score: rm.matchScore })
    else if (rm.status === 'deviated') map[rm.route.id].deviated.push(item.target.id)
  }
  return map
})

// 为每台 qbcl 我情设备汇总最近敌方目标与受威胁状态
export const deviceThreatMap = computed(() => {
  const map: Record<
    string,
    {
      nearestTargetId: string
      nearestTargetModel: string
      minDistanceKm: number | null
      ringZone: string
      approachingCount: number
    }
  > = {}
  for (const dev of situationState.defense.assets) {
    let minD = Infinity
    let nearestId = ''
    let nearestModel = ''
    let zone = '安全'
    let approachingCount = 0

    for (const item of assessedTargets.value) {
      if (item.target.osintProfile?.category === '民航' && !item.target.adsbSpoofSuspected) continue
      const match = item.threatenedDevices.find((td) => td.device.id === dev.id)
      const candidate =
        match || (item.nearestFriendly?.device.id === dev.id ? item.nearestFriendly : null)
      if (!candidate) continue
      if (candidate.isApproaching && candidate.distanceKm <= situationState.defense.rings.alertKm) {
        approachingCount += 1
      }
      if (candidate.distanceKm < minD) {
        minD = candidate.distanceKm
        nearestId = item.target.id
        nearestModel = item.target.model
        zone = candidate.ringZone
      }
    }

    map[dev.id] = {
      nearestTargetId: nearestId,
      nearestTargetModel: nearestModel,
      minDistanceKm: Number.isFinite(minD) ? minD : null,
      ringZone: zone,
      approachingCount,
    }
  }
  return map
})

export function setActiveTab(tab: NavTabKey) {
  if (situationState.activeTab === tab && !situationState.panelCollapsed) {
    situationState.panelCollapsed = true
    return
  }
  situationState.activeTab = tab
  situationState.panelCollapsed = false
}

export function selectTarget(targetId: string, locate = true) {
  situationState.selectedTargetId = targetId
  const found = assessedTargets.value.find((item) => item.target.id === targetId)
  if (!found) return
  situationState.highlightedAreaId = found.areaRelation.area?.id || ''
  situationState.highlightedRouteId = found.routeMatch.route?.id || ''
  situationState.highlightedDeviceId = found.nearestFriendly?.device.id || ''
  if (locate) {
    focusMap(found.target.lng, found.target.lat, 8)
  }
}

export function clearTargetSelection() {
  situationState.selectedTargetId = ''
  situationState.highlightedAreaId = ''
  situationState.highlightedRouteId = ''
  situationState.highlightedDeviceId = ''
}

export function selectAlert(alert: SituationAlertItem) {
  situationState.selectedTargetId = alert.targetId
  situationState.highlightedAreaId = alert.areaId || ''
  situationState.highlightedRouteId = alert.routeId || ''
  situationState.highlightedDeviceId = alert.deviceId || ''
  const found = assessedTargets.value.find((x) => x.target.id === alert.targetId)
  if (found) {
    focusMap(found.target.lng, found.target.lat, 8)
  }
}

export function focusMap(lng: number, lat: number, zoom = 8) {
  situationState.focusCoord = [lng, lat]
  situationState.focusZoom = zoom
  situationState.focusToken += 1
}

export function requestResetMapView() {
  situationState.resetViewToken += 1
}

export function focusArea(area: SharedIntelArea) {
  situationState.highlightedAreaId = area.id
  if (!area.visible) {
    area.visible = true
    persistIntelAreas()
  }
  situationState.layers.taskAreas = true
  focusMap(area.center[0], area.center[1], 8)
}

export function focusRoute(route: SharedIntelRoute) {
  situationState.highlightedRouteId = route.id
  if (!route.visible) {
    route.visible = true
    persistIntelRoutes()
  }
  situationState.layers.mainRoutes = true
  const mid = route.coords[Math.floor(route.coords.length / 2)]
  if (mid) focusMap(mid[0], mid[1], 7)
}

export function focusDevice(device: FriendlyDefenseAsset) {
  situationState.highlightedDeviceId = device.id
  situationState.layers.friendlyDevices = true
  focusMap(device.lng, device.lat, 8)
}

export function toggleAreaVisibility(areaId: string) {
  const found = situationState.intelAreas.find((a) => a.id === areaId)
  if (!found) return
  found.visible = !found.visible
  persistIntelAreas()
}

export function toggleRouteVisibility(routeId: string) {
  const found = situationState.intelRoutes.find((r) => r.id === routeId)
  if (!found) return
  found.visible = !found.visible
  persistIntelRoutes()
}

export function persistIntelAreas() {
  saveSharedIntelAreas(JSON.parse(JSON.stringify(situationState.intelAreas)))
}

export function persistIntelRoutes() {
  saveSharedIntelRoutes(JSON.parse(JSON.stringify(situationState.intelRoutes)))
}

export function persistDefenseConfig() {
  saveSharedFriendlyDefense(JSON.parse(JSON.stringify(situationState.defense)))
  situationState.qbclMeta.recordCount = situationState.defense.assets.length
}

export function updateAlertRings(criticalKm: number, alertKm: number, warningKm: number) {
  const c = Math.max(20, Math.min(80, criticalKm))
  const a = Math.max(c + 15, Math.min(160, alertKm))
  const w = Math.max(a + 20, Math.min(280, warningKm))
  situationState.defense.rings.criticalKm = c
  situationState.defense.rings.alertKm = a
  situationState.defense.rings.warningKm = w
  persistDefenseConfig()
}

export function addQbclDevice(input: {
  name: string
  equipCode?: string
  type: '雷达侦收' | '通信侦收' | '无人机测控'
  lng: number
  lat: number
  height?: number | null
}) {
  const tableMap: Record<'雷达侦收' | '通信侦收' | '无人机测控', string> = {
    雷达侦收: 'recon_radar_interceptequip',
    通信侦收: 'recon_comm_signal',
    无人机测控: 'uav_measurement_control',
  }
  const codePrefix = input.type === '雷达侦收' ? 101 : input.type === '通信侦收' ? 201 : 301
  const codeSeq = String(situationState.defense.assets.length + 1).padStart(2, '0')
  const equipCode = (input.equipCode || '').trim() || `${codePrefix}${codeSeq}`
  const parsedHeight =
    input.type === '雷达侦收' &&
    typeof input.height === 'number' &&
    Number.isFinite(input.height)
      ? input.height
      : null

  const created: FriendlyDefenseAsset = {
    id: `ALG-DEV-${Date.now().toString().slice(-4)}`,
    equipCode,
    qbclTable: tableMap[input.type],
    name: input.name,
    type: input.type,
    lng: Number(input.lng),
    lat: Number(input.lat),
    height: parsedHeight,
    addressNo: null,
    priority: '高',
    weight: 1.05,
    enabled: true,
    updatedAt: nowFull(),
    note: `${input.type}节点（设备代码 ${equipCode}）`,
  }
  situationState.defense.assets.unshift(created)
  persistDefenseConfig()
  focusDevice(created)
}

export function removeQbclDevice(id: string) {
  if (situationState.defense.assets.length <= 1) return
  situationState.defense.assets = situationState.defense.assets.filter((a) => a.id !== id)
  persistDefenseConfig()
}

export async function refreshQbclDevices() {
  situationState.qbclSyncing = true
  try {
    const result = await syncFriendlyEquipmentFromQbcl()
    situationState.defense = result.config
    situationState.qbclMeta = result.meta
  } finally {
    situationState.qbclSyncing = false
  }
}

export function resetQbclConfig() {
  situationState.defense = resetQbclDefaultConfig()
  situationState.qbclMeta.recordCount = situationState.defense.assets.length
  situationState.qbclMeta.lastSyncedAt = nowFull()
}

export function refreshAllSharedData() {
  if (!situationState.simRunning) {
    situationState.fusionTargets = getSharedFusionTargets()
  }
  situationState.intelAreas = getSharedIntelAreas()
  situationState.intelRoutes = getSharedIntelRoutes()
  situationState.intelBaselines = getSharedIntelBaselines()
  situationState.defense = getInitialQbclState().config
  situationState.qbclMeta.recordCount = situationState.defense.assets.length
  situationState.lastSyncedAt = nowClock()
}

// 实时态势动态推演：每次步进模拟 30 秒真实飞行位移，便于动态观察入区 ETA 倒计时与告警变化
function stepLiveSimulation() {
  situationState.simTick += 1
  const nowStr = nowFull()
  for (const target of situationState.fusionTargets) {
    if (target.fusionState === 'invalid') continue
    const speedKmh = Math.max(180, Number(target.speed) || 400)
    const stepKm = (speedKmh * 30) / 3600
    const [nextLng, nextLat] = projectPoint(target.lng, target.lat, target.heading || 90, stepKm)

    // 防止漂出北非战区范围：边界附近平滑折返
    if (nextLng > 0.6 || nextLng < -6.8 || nextLat > 37.2 || nextLat < 30.8) {
      target.heading = Math.round(((target.heading || 90) + 160) % 360)
    } else {
      target.lng = nextLng
      target.lat = nextLat
      if (Array.isArray(target.route)) {
        target.route = [...target.route.slice(-14), [nextLng, nextLat]]
      }
    }
    target.businessTime = nowStr
  }
}

export function toggleLiveSimulation() {
  situationState.simRunning = !situationState.simRunning
  if (simTimer !== null) {
    window.clearInterval(simTimer)
    simTimer = null
  }
  if (situationState.simRunning) {
    stepLiveSimulation()
    simTimer = window.setInterval(stepLiveSimulation, 1400)
  }
}

export function resetLiveSimulation() {
  if (simTimer !== null) {
    window.clearInterval(simTimer)
    simTimer = null
  }
  situationState.simRunning = false
  situationState.simTick = 0
  situationState.fusionTargets = getSharedFusionTargets()
  situationState.lastSyncedAt = nowClock()
}

// 接收从「目标跟踪与分析系统」跳转携带的 ?targetId=FT-260901 参数
export function initSituationFromUrl() {
  try {
    const hash = window.location.hash || ''
    const queryStr = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : window.location.search.slice(1)
    const params = new URLSearchParams(queryStr)
    const tid = params.get('targetId')
    if (tid && assessedTargets.value.some((x) => x.target.id === tid)) {
      selectTarget(tid, true)
    }
  } catch {
    // ignore
  }
}

// 跨标签页与页面内全自动同步（监听系统 2 融合目标 v3、系统 3 情报任务区域与航线、qbcl 配置变化）
if (typeof window !== 'undefined') {
  let lastSig = ''
  const calcSig = () => {
    try {
      return [
        window.localStorage.getItem(STORAGE_KEYS.FUSION_TARGETS) || '',
        window.localStorage.getItem(STORAGE_KEYS.INTEL_UNIFIED_TASKS) || '',
        window.localStorage.getItem(STORAGE_KEYS.INTEL_AREAS) || '',
        window.localStorage.getItem(STORAGE_KEYS.INTEL_ROUTES) || '',
        window.localStorage.getItem(STORAGE_KEYS.INTEL_BASELINES) || '',
      ].join('|#|')
    } catch {
      return ''
    }
  }
  const syncIfChanged = () => {
    const nextSig = calcSig()
    if (nextSig !== lastSig) {
      lastSig = nextSig
      refreshAllSharedData()
    }
  }
  lastSig = calcSig()
  window.addEventListener('storage', syncIfChanged)
  window.addEventListener('focus', syncIfChanged)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncIfChanged()
  })
  window.setInterval(syncIfChanged, 2500)
}
