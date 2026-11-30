import { computed, reactive } from 'vue'
import { initialSituationAlerts, type AlertLevel, type AlertStatus } from '../mock/alertData'
import { clearEntitySelection } from './entityStore'
import { clearNewsEventSelection } from './newsEventStore'
import { clearEnvironmentSelection } from './environmentStore'
import { mapToolState } from './mapToolStore'
import { activityHours, activityState, formatActivityTime } from './activityAnalysisStore'
import { selectActivityHour, focusActivityTarget } from './activityAnalysisStore'
import { bottomPanelState, openAlertProcessTab } from './bottomPanelStore'

export const alertState = reactive({
  alerts: initialSituationAlerts.map((alert) => ({ ...alert })),
  selectedId: '',
  filter: '全部' as '全部' | AlertLevel,
  focusToken: 0,
  selectedHour: 53,
  notificationVisible: false
})

export const unreadAlertCount = computed(() => alertState.alerts.filter((alert) => alert.unread).length)
export const selectedAlert = computed(() => alertState.alerts.find((alert) => alert.id === alertState.selectedId) ?? null)
export const filteredAlerts = computed(() => alertState.alerts.filter((alert) => alertState.filter === '全部' || alert.level === alertState.filter))

export function findAlert(id: string) {
  return alertState.alerts.find((alert) => alert.id === id)
}

export function alertTime(hour: number) {
  return formatActivityTime(activityHours[hour].time, true)
}

export function focusAlertOnMap() {
  activityState.summaryOpen = false
  clearEntitySelection()
  clearNewsEventSelection()
  clearEnvironmentSelection()
  alertState.focusToken += 1
}

export function openAlertDetail(id: string) {
  const alert = findAlert(id)
  if (!alert) return
  alertState.selectedId = id
  alertState.selectedHour = bottomPanelState.tabs.find((tab) => tab.kind === 'alert' && tab.alertId === id)?.selectedHour ?? alert.updatedHour
  openAlertProcessTab(alert.id, alertState.selectedHour)
  alert.unread = false
  alertState.notificationVisible = false
  mapToolState.activeTool = '事件告警'
  focusAlertOnMap()
}

export function inspectAlertHour(hour: number, id = alertState.selectedId) {
  const alert = findAlert(id)
  if (!alert) return
  alertState.selectedId = alert.id
  alertState.selectedHour = Math.max(0, Math.min(71, Math.round(hour)))
  openAlertProcessTab(alert.id, alertState.selectedHour)
  selectActivityHour(alertState.selectedHour)
  focusActivityTarget(alert.primaryTargetId)
  focusAlertOnMap()
}

export function setAlertStatus(id: string, status: AlertStatus) {
  const alert = findAlert(id)
  if (alert) alert.status = status
}
