export interface OsintRadarPayload {
  model: string
  osintId: string
  band: string
  rfRangeMHz: [number, number]
  priUs: [number, number]
  role: string
}

export interface OsintCommPayload {
  model: string
  osintId: string
  band: string
  standard: string
}

export interface OsintEquipmentProfile {
  code: string
  model: string
  fullName: string
  osintId: string
  role: string
  category: string
  country: string
  operator: string
  homeBase: string
  homeBaseId: string
  unit: string
  unitId: string
  threatCapabilityScore: number
  combatRadiusKm: number
  maxRangeKm: number
  maxSpeedKmh: number
  cruiseSpeedKmh: number
  ceilingM: number
  radars: OsintRadarPayload[]
  comms: OsintCommPayload[]
  weapons: string[]
  speedEnvelope: [number, number]
  altEnvelope: [number, number]
  summary: string
}

export interface ModelCandidate {
  model: string
  code: string
  role: string
  probability: number
  osintId: string
  matchedFeatures: string[]
}

export interface ModelInferenceResult {
  method: 'adsb' | 'osint_inference'
  methodLabel: string
  topModel: string
  topProbability: number
  osintId: string
  evidence: string[]
  candidates: ModelCandidate[]
}

export interface FusionMemberSource {
  id: string
  type: 'radarTrack' | 'radarEmitter' | 'communication' | 'adsb'
  label: string
  detail: string
}

export interface SharedFusionTarget {
  id: string
  name: string
  category: string
  country: string
  region: string
  lng: number
  lat: number
  altitude: number
  speed: number
  heading: number
  businessTime: string
  hasAdsb: boolean
  adsbModel: string
  adsbIcao?: string
  callsign?: string
  adsbAirline?: string
  radarModel: string
  radarBand: string
  radarRfMHz: number | null
  radarPriUs?: number | null
  radarMode: string
  commModel: string
  commBand: string
  fusionState: 'confirmed' | 'unconfirmed' | 'invalid'
  status: string
  newlyFused?: boolean
  adsbDropped?: boolean
  adsbSpoofSuspected?: boolean
  unmaskedInference?: ModelInferenceResult | null
  statusTags?: string[]
  anomalyTags: string[]
  memberSources: FusionMemberSource[]
  route: [number, number][]
  confirmedModel?: string
  modelConfirmMode?: string
  model: string
  probability: number
  confidence: number
  inference: ModelInferenceResult
  osintId: string
  osintProfile: OsintEquipmentProfile | null
}

export interface SharedIntelBaseline {
  id: string
  title: string
  model: string
  sourceModule: string
  publishedAt: string
  sampleCount: number
  confidence: string
  typicalHours: string
  typicalBase: string
  typicalRoute: string
  typicalArea: string
  normalMinDistanceToFriendlyKm: number
  typicalRadarMode: string
  typicalAdsb: string
  typicalComm: string
  summary: string
}

export interface SharedIntelArea {
  id: string
  name: string
  kind: 'task' | 'normal' | string
  taskKind?: string
  color: string
  coords: [number, number][]
  center: [number, number]
  sourceTaskId?: string
  sourceTaskName?: string
  peakHours?: string
  dominantModels?: string[]
  note?: string
  fromIntelTask?: boolean
  visible: boolean
}

export interface SharedIntelRoute {
  id: string
  name: string
  category: '入航线' | '任务航线' | '出航线' | string
  color: string
  coords: [number, number][]
  useCount: number
  typicalModels?: string[]
  targetAreaId?: string
  relatedAreaName?: string
  sourceTaskId?: string
  sourceTaskName?: string
  note?: string
  publishedToKb?: boolean
  kbId?: string
  publishedAt?: string
  visible: boolean
}

export interface PublishedKnowledgeRoute {
  id: string
  routeCode: string
  name: string
  category: '入航线' | '任务航线' | '出航线' | string
  color: string
  relatedAreaId: string
  relatedAreaName: string
  from: string
  to: string
  originName: string
  destinationName: string
  coords: [number, number][]
  useCount: number
  sampleCount: number
  targetCount: number
  distance: number
  typicalModels: string[]
  sourceTaskId: string
  sourceTaskName: string
  sourceTimeRange: string[]
  note: string
  source: string
  publishedAt: string
  savedAt: number
}

export interface FriendlyDefenseAsset {
  id: string
  equipCode?: string
  qbclTable?: 'recon_radar_interceptequip' | 'recon_comm_signal' | 'uav_measurement_control' | string
  name: string
  type: '雷达侦收' | '通信侦收' | '无人机测控' | string
  lng: number
  lat: number
  height?: number | null
  addressNo?: number | null
  priority: '高' | '中' | '低'
  weight: number
  enabled: boolean
  updatedAt?: string
  note: string
}

export interface FriendlyDefenseConfig {
  rings: {
    warningKm: number
    alertKm: number
    criticalKm: number
  }
  weights: {
    proximity: number
    electromagnetic: number
    baselineDeviation: number
    platformCapability: number
  }
  showRingsOnMap: boolean
  assets: FriendlyDefenseAsset[]
}

export interface TargetThreatAssessment {
  targetId: string
  threatScore: number
  threatLevel: '高' | '中' | '低'
  nearestAsset: FriendlyDefenseAsset
  minDistanceKm: number
  bearingToAsset: number
  isApproaching: boolean
  closingSpeedKmh: number
  etaMinutes: number | null
  ringZone: string
  factors: Array<{ key: string; label: string; score: number; weight: number; note: string }>
  baseline: SharedIntelBaseline | null
  baselineComparisons: Array<{
    dimension: string
    baselineValue: string
    currentValue: string
    deviated: boolean
    severity: 'high' | 'medium' | 'normal'
  }>
  primaryIntent: string
  primaryIntentProb: number
  intents: Array<{ label: string; probability: number }>
  intentReasons: string[]
}

export declare const STORAGE_KEYS: {
  FUSION_TARGETS: string
  FUSION_EVENTS: string
  INTEL_BASELINES: string
  INTEL_AREAS: string
  INTEL_ROUTES: string
  KB_PUBLISHED_ROUTES: string
  INTEL_UNIFIED_TASKS: string
  FRIENDLY_DEFENSE: string
}
export declare const OSINT_EQUIPMENT_PROFILES: OsintEquipmentProfile[]
export declare const DEFAULT_SHARED_FUSION_TARGETS: SharedFusionTarget[]
export declare const DYNAMIC_FUSION_SCENARIOS: SharedFusionTarget[]
export declare const DEFAULT_INTEL_BASELINES: SharedIntelBaseline[]
export declare const DEFAULT_SHARED_INTEL_AREAS: SharedIntelArea[]
export declare const DEFAULT_SHARED_INTEL_ROUTES: SharedIntelRoute[]
export declare const DEFAULT_FRIENDLY_DEFENSE: FriendlyDefenseConfig

export declare function buildOsintUrl(tab?: string, id?: string): string
export declare function buildSubsystemUrl(subsystem: string, hash?: string): string
export declare function findOsintProfile(modelOrCode?: string): OsintEquipmentProfile | null
export declare function inferModelsFromPayloads(input?: Record<string, unknown>): ModelInferenceResult
export declare function enrichFusionTarget(rawTarget: Partial<SharedFusionTarget>): SharedFusionTarget
export declare function getSharedFusionTargets(): SharedFusionTarget[]
export declare function saveSharedFusionTargets(targets: SharedFusionTarget[]): void
export declare function resetSharedFusionTargets(): SharedFusionTarget[]
export declare function getSharedIntelBaselines(): SharedIntelBaseline[]
export declare function publishIntelBaseline(baseline: Partial<SharedIntelBaseline>): SharedIntelBaseline
export declare function removeIntelBaseline(id: string): SharedIntelBaseline[]
export declare function getSharedIntelAreas(): SharedIntelArea[]
export declare function saveSharedIntelAreas(areas: SharedIntelArea[]): void
export declare function getSharedIntelRoutes(): SharedIntelRoute[]
export declare function saveSharedIntelRoutes(routes: SharedIntelRoute[]): void
export declare function getPublishedKnowledgeRoutes(): PublishedKnowledgeRoute[]
export declare function publishRouteToKnowledgeBase(routePayload: Partial<PublishedKnowledgeRoute> & { kbId?: string }): PublishedKnowledgeRoute
export declare function getSharedFriendlyDefense(): FriendlyDefenseConfig
export declare function saveSharedFriendlyDefense(config: FriendlyDefenseConfig): void
export declare function getSharedDatasources(): Array<{
  id: string
  name: string
  type: string
  host: string
  port: number
  db: string
  schema: string
  user: string
  desc: string
}>
export declare function saveSharedRiskAlerts(alerts: Array<{
  id: string
  level: string
  severity: 'critical' | 'warning' | 'info' | string
  targetId: string
  targetName: string
  fenceId: string
  fenceName: string
  riskScore: number
  time: string
  summary: string
  read: boolean
}>): void
export declare function haversineKm(lon1: number, lat1: number, lon2: number, lat2: number): number
export declare function bearingDeg(lon1: number, lat1: number, lon2: number, lat2: number): number
export declare function evaluateTargetThreatAndIntent(
  target: Partial<SharedFusionTarget>,
  defenseConfig?: FriendlyDefenseConfig,
  baselines?: SharedIntelBaseline[]
): TargetThreatAssessment
