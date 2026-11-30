import { computed, reactive } from 'vue'
import {
  DEFAULT_FRIENDLY_DEFENSE,
  evaluateTargetThreatAndIntent,
  getSharedFriendlyDefense,
  getSharedFusionTargets,
  getSharedIntelBaselines,
  saveSharedFriendlyDefense,
  type FriendlyDefenseAsset,
  type FriendlyDefenseConfig,
  type SharedFusionTarget,
  type SharedIntelBaseline,
  type TargetThreatAssessment,
} from '../../../src/shared/ew-knowledge-bridge.js'

export interface AssessedBattleTarget {
  target: SharedFusionTarget
  assessment: TargetThreatAssessment
}

export const battleAssessmentState = reactive({
  fusionTargets: getSharedFusionTargets() as SharedFusionTarget[],
  baselines: getSharedIntelBaselines() as SharedIntelBaseline[],
  defense: getSharedFriendlyDefense() as FriendlyDefenseConfig,
  selectedTargetId: '',
  detailTab: 'threat' as 'threat' | 'fusion' | 'baseline' | 'osint',
  threatFilter: '全部' as '全部' | '高' | '中' | '低',
  focusToken: 0,
  focusCoord: null as [number, number] | null,
  lastSyncedAt: new Date().toTimeString().slice(0, 8),
})

export const assessedTargets = computed<AssessedBattleTarget[]>(() =>
  battleAssessmentState.fusionTargets
    .filter((t) => t.fusionState !== 'invalid')
    .map((target) => ({
      target,
      assessment: evaluateTargetThreatAndIntent(
        target,
        battleAssessmentState.defense,
        battleAssessmentState.baselines
      ),
    }))
    .sort((a, b) => b.assessment.threatScore - a.assessment.threatScore)
)

export const filteredAssessedTargets = computed(() =>
  assessedTargets.value.filter(
    (item) =>
      battleAssessmentState.threatFilter === '全部' ||
      item.assessment.threatLevel === battleAssessmentState.threatFilter
  )
)

export const selectedBattleTarget = computed<AssessedBattleTarget | null>(
  () =>
    assessedTargets.value.find((item) => item.target.id === battleAssessmentState.selectedTargetId) ??
    null
)

export const highThreatCount = computed(
  () => assessedTargets.value.filter((x) => x.assessment.threatLevel === '高').length
)
export const mediumThreatCount = computed(
  () => assessedTargets.value.filter((x) => x.assessment.threatLevel === '中').length
)
export const inAlertRingCount = computed(
  () =>
    assessedTargets.value.filter(
      (x) => x.assessment.minDistanceKm <= battleAssessmentState.defense.rings.alertKm
    ).length
)

export function refreshBattlefieldSharedData() {
  battleAssessmentState.fusionTargets = getSharedFusionTargets()
  battleAssessmentState.baselines = getSharedIntelBaselines()
  battleAssessmentState.defense = getSharedFriendlyDefense()
  battleAssessmentState.lastSyncedAt = new Date().toTimeString().slice(0, 8)
}

export function selectBattleTarget(targetId: string, locate = true) {
  battleAssessmentState.selectedTargetId = targetId
  const found = assessedTargets.value.find((x) => x.target.id === targetId)
  if (found && locate) {
    battleAssessmentState.focusCoord = [found.target.lng, found.target.lat]
    battleAssessmentState.focusToken += 1
  }
}

export function clearBattleTargetSelection() {
  battleAssessmentState.selectedTargetId = ''
}

export function focusCoordinateOnMap(lng: number, lat: number) {
  battleAssessmentState.focusCoord = [lng, lat]
  battleAssessmentState.focusToken += 1
}

export function persistDefenseConfig() {
  saveSharedFriendlyDefense(JSON.parse(JSON.stringify(battleAssessmentState.defense)))
}

export function resetDefenseConfig() {
  battleAssessmentState.defense = structuredClone(DEFAULT_FRIENDLY_DEFENSE)
  persistDefenseConfig()
}

export function addFriendlyAsset(asset: Omit<FriendlyDefenseAsset, 'id' | 'enabled'>) {
  const created: FriendlyDefenseAsset = {
    ...asset,
    id: `ALG-CUSTOM-${Date.now().toString().slice(-4)}`,
    enabled: true,
  }
  battleAssessmentState.defense.assets.unshift(created)
  persistDefenseConfig()
  focusCoordinateOnMap(created.lng, created.lat)
}

export function removeFriendlyAsset(id: string) {
  if (battleAssessmentState.defense.assets.length <= 1) return
  battleAssessmentState.defense.assets = battleAssessmentState.defense.assets.filter((a) => a.id !== id)
  persistDefenseConfig()
}

// 接收 URL 参数 ?targetId=FT-260901（支持从子系统 2 一键送入战场态势研判）
export function initBattleAssessmentFromUrl() {
  try {
    const hash = window.location.hash || ''
    const queryStr = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : window.location.search.slice(1)
    const params = new URLSearchParams(queryStr)
    const tid = params.get('targetId')
    if (tid && assessedTargets.value.some((x) => x.target.id === tid)) {
      selectBattleTarget(tid, true)
    }
  } catch {
    // ignore
  }
}

// 跨标签页与页面内全自动实时同步（子系统 2 自动触发新融合或子系统 3 自动产出新规律基线时自动更新，无需手动刷新）
if (typeof window !== 'undefined') {
  let lastSnapshotSig = ''
  const calcSig = () => {
    try {
      return [
        window.localStorage.getItem('ew_portal_shared_fusion_targets_v2') || '',
        window.localStorage.getItem('ew_portal_shared_intel_baselines_v2') || '',
      ].join('|#|')
    } catch {
      return ''
    }
  }
  const syncIfChanged = () => {
    const nextSig = calcSig()
    if (nextSig !== lastSnapshotSig) {
      lastSnapshotSig = nextSig
      refreshBattlefieldSharedData()
    }
  }
  lastSnapshotSig = calcSig()
  window.addEventListener('storage', syncIfChanged)
  window.addEventListener('focus', syncIfChanged)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncIfChanged()
  })
  window.setInterval(syncIfChanged, 2500)
}
