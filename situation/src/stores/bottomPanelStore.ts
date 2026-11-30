import { computed, reactive } from 'vue'
import { activityState, type ActivityBounds } from './activityAnalysisStore'
import { analysisContext, comprehensiveState, defaultAnalysisSettings, type AnalysisSettings } from './comprehensiveAnalysisStore'

export type BottomPanelTab = {
  id: string
  title: string
  kind: 'timeline' | 'activity' | 'alert'
  alertId?: string
  selectedHour?: number
  comparison?: boolean
  selectedBounds?: ActivityBounds | null
  focusedTargetId?: string
  analysisSettings?: AnalysisSettings
}

export const bottomPanelState = reactive({
  tabs: [{ id: 'timeline', title: '时间轴', kind: 'timeline' }] as BottomPanelTab[],
  activeId: 'timeline',
  expanded: false,
  preferredHeight: null as number | null,
  containerHeight: 0,
  containerWidth: 0,
  resizing: false
})

export const activeBottomTab = computed(() => bottomPanelState.tabs.find((tab) => tab.id === bottomPanelState.activeId) ?? null)
export const bottomPanelHeightLimits = computed(() => {
  const maximum = bottomPanelState.containerHeight > 0 ? Math.max(1, Math.floor(bottomPanelState.containerHeight * .65)) : 600
  return { minimum: Math.min(220, maximum), maximum }
})
export const bottomPanelHeight = computed(() => {
  const defaultHeight = activeBottomTab.value?.kind === 'activity' ? 440 : bottomPanelState.containerWidth > 0 && bottomPanelState.containerWidth <= 760 ? 278 : 258
  const { minimum, maximum } = bottomPanelHeightLimits.value
  return Math.round(Math.min(maximum, Math.max(minimum, bottomPanelState.preferredHeight ?? defaultHeight)))
})
export const visibleBottomPanelHeight = computed(() => {
  if (!activeBottomTab.value) return 72
  if (bottomPanelState.expanded) return bottomPanelHeight.value
  return activeBottomTab.value.kind === 'timeline' ? 92 : 34
})
export function setBottomPanelHeight(height: number) {
  if (!Number.isFinite(height)) return
  const { minimum, maximum } = bottomPanelHeightLimits.value
  bottomPanelState.preferredHeight = Math.round(Math.min(maximum, Math.max(minimum, height)))
}
let generalAnalysisCount = 0

function saveCurrentTab() {
  const tab = activeBottomTab.value
  if (!tab || tab.kind !== 'activity') return
  tab.selectedHour = activityState.selectedHour
  tab.comparison = activityState.comparison
  tab.selectedBounds = activityState.selectedBounds ? { ...activityState.selectedBounds } : null
  tab.focusedTargetId = activityState.focusedTargetId
  tab.analysisSettings = { ...comprehensiveState, selectedSessionIds: [...comprehensiveState.selectedSessionIds], regionHotspotBounds: comprehensiveState.regionHotspotBounds.map(bounds => ({ ...bounds })) }
}

function activateTab(tab: BottomPanelTab | null) {
  bottomPanelState.activeId = tab?.id ?? ''
  activityState.active = tab?.kind === 'activity'
  if (tab?.kind === 'activity' || tab?.kind === 'alert') bottomPanelState.expanded = true
  activityState.selectionMode = false
  activityState.summaryOpen = false
  if (tab?.kind !== 'activity') return
  activityState.selectedHour = tab.selectedHour ?? 66
  activityState.comparison = tab.comparison ?? false
  activityState.selectedBounds = tab.selectedBounds ? { ...tab.selectedBounds } : null
  activityState.focusedTargetId = tab.focusedTargetId ?? ''
  analysisContext.alertId = tab.alertId ?? ''
  Object.assign(comprehensiveState, defaultAnalysisSettings(), tab.analysisSettings ?? {})
  comprehensiveState.selectedSessionIds = [...comprehensiveState.selectedSessionIds]
  comprehensiveState.regionHotspotBounds = comprehensiveState.regionHotspotBounds.map(bounds => ({ ...bounds }))
}

export function selectBottomTab(id: string) {
  const tab = bottomPanelState.tabs.find((item) => item.id === id)
  if (!tab || id === bottomPanelState.activeId) return
  saveCurrentTab()
  activateTab(tab)
}

export function openTimelineTab() {
  let tab = bottomPanelState.tabs.find((item) => item.id === 'timeline')
  if (!tab) {
    tab = { id: 'timeline', title: '时间轴', kind: 'timeline' }
    bottomPanelState.tabs.unshift(tab)
  }
  selectBottomTab(tab.id)
}

export function showTimelineOrEmpty() {
  saveCurrentTab()
  activateTab(bottomPanelState.tabs.find((tab) => tab.id === 'timeline') ?? null)
}

export function openActivityTab(alertId = '', title = '综合分析') {
  const id = alertId
    ? `activity:${alertId}`
    : title === '历史规律基线比对'
      ? 'activity:baseline'
      : `activity:general:${++generalAnalysisCount}`
  let tab = bottomPanelState.tabs.find((item) => item.id === id)
  if (!tab) {
    tab = { id, title, kind: 'activity', alertId, selectedHour: 66, comparison: false, selectedBounds: null, focusedTargetId: '' }
    bottomPanelState.tabs.push(tab)
  }
  if (id === bottomPanelState.activeId) {
    activityState.active = true
    bottomPanelState.expanded = true
    return
  }
  saveCurrentTab()
  activateTab(tab)
}

export function openAlertProcessTab(alertId: string, selectedHour: number) {
  const id = `alert-process:${alertId}`
  let tab = bottomPanelState.tabs.find((item) => item.id === id)
  if (!tab) {
    tab = { id, title: '告警过程 · 禁区目标检出', kind: 'alert', alertId, selectedHour }
    bottomPanelState.tabs.push(tab)
  }
  tab.selectedHour = selectedHour
  if (bottomPanelState.activeId !== id) {
    saveCurrentTab()
    activateTab(tab)
  }
  bottomPanelState.expanded = true
}

export function closeBottomTab(id: string) {
  const index = bottomPanelState.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return
  const wasActive = bottomPanelState.activeId === id
  bottomPanelState.tabs.splice(index, 1)
  if (wasActive) activateTab(bottomPanelState.tabs[Math.min(index, bottomPanelState.tabs.length - 1)] ?? null)
}
