import { computed, reactive } from 'vue'

export type ActivityKind = '电子' | '雷达' | '通信'
export type ActivityBounds = { west: number; south: number; east: number; north: number }

export const activityTargets = [
  { id: 'electronic-oujda-01', name: '电子目标 E-01', kind: '电子' as const },
  { id: 'electronic-figuig-01', name: '电子目标 E-02', kind: '电子' as const },
  { id: 'radar-oujda-01', name: '雷达目标 R-01', kind: '雷达' as const },
  { id: 'comm-oujda-01', name: '通信目标 C-01', kind: '通信' as const }
]

const endTime = new Date()
endTime.setMinutes(0, 0, 0)

export const activityHours = Array.from({ length: 72 }, (_, index) => {
  const time = new Date(endTime.getTime() - (71 - index) * 3600000)
  const firstPeak = index >= 53 && index <= 57
  const secondPeak = index >= 64 && index <= 68
  const values = {
    电子: 5 + Math.round(1.5 * Math.sin(index * 0.62) + 1.2 * Math.cos(index * 0.19)) + (firstPeak ? 7 : 0) + (secondPeak ? 5 : 0),
    雷达: 4 + Math.round(1.1 * Math.sin(index * 0.47 + 1)) + (firstPeak ? 3 : 0) + (secondPeak ? 5 : 0),
    通信: 6 + Math.round(1.4 * Math.cos(index * 0.39)) + (firstPeak ? 4 : 0) + (secondPeak ? 6 : 0)
  }
  const targetIds = [activityTargets[0].id, activityTargets[2].id, activityTargets[3].id]
  if (firstPeak || secondPeak) targetIds.push(activityTargets[1].id)
  return { index, time, values, total: values.电子 + values.雷达 + values.通信, targetIds, anomalous: firstPeak || secondPeak }
})

const baselineTotal = activityHours.slice(0, 48).reduce((sum, hour) => sum + hour.values.电子, 0) / 48
const recentTotal = activityHours.slice(48).reduce((sum, hour) => sum + hour.values.电子, 0) / 24
export const activityBaselines: Record<ActivityKind, number> = {
  电子: activityHours.slice(0, 48).reduce((sum, hour) => sum + hour.values.电子, 0) / 48,
  雷达: activityHours.slice(0, 48).reduce((sum, hour) => sum + hour.values.雷达, 0) / 48,
  通信: activityHours.slice(0, 48).reduce((sum, hour) => sum + hour.values.通信, 0) / 48
}

export const activitySummary = {
  changePercent: Math.round((recentTotal / baselineTotal - 1) * 100),
  baselineHourly: baselineTotal.toFixed(1),
  recentHourly: recentTotal.toFixed(1),
  anomalousPeriods: 2,
  relatedTargets: activityTargets.filter((target) => target.kind === '电子').length
}

export const activityState = reactive({
  active: false,
  selectedHour: 66,
  focusedTargetId: '',
  comparison: false,
  summaryOpen: false,
  selectionMode: false,
  selectionToken: 0,
  selectionCompletedToken: 0,
  selectedBounds: null as ActivityBounds | null
})

export const selectedActivityHour = computed(() => activityHours[activityState.selectedHour])
export const selectedActivityTargets = computed(() => activityTargets.filter((target) => selectedActivityHour.value.targetIds.includes(target.id)))

export function formatActivityTime(time: Date, withDate = false) {
  const month = String(time.getMonth() + 1).padStart(2, '0')
  const day = String(time.getDate()).padStart(2, '0')
  const hour = String(time.getHours()).padStart(2, '0')
  return withDate ? `${month}月${day}日 ${hour}:00` : `${hour}:00`
}

export function startActivityAnalysis() {
  activityState.active = true
  activityState.selectedHour = 66
  activityState.focusedTargetId = ''
  activityState.comparison = false
  activityState.summaryOpen = false
  activityState.selectionMode = false
  activityState.selectedBounds = null
}

export function resetActivityAnalysis() {
  activityState.active = false
  activityState.selectionMode = false
  activityState.selectedBounds = null
  activityState.focusedTargetId = ''
  activityState.summaryOpen = false
}

export function selectActivityHour(index: number) {
  activityState.selectedHour = Math.max(0, Math.min(activityHours.length - 1, Math.round(index)))
}

export function focusActivityTarget(id: string) {
  activityState.focusedTargetId = id
}

export function focusFirstActivityPeak() {
  selectActivityHour(55)
}

export function toggleActivityComparison() {
  activityState.comparison = !activityState.comparison
}

export function requestActivityRegionSelection() {
  activityState.selectionMode = true
  activityState.selectionToken += 1
}

export function completeActivityRegionSelection(bounds: ActivityBounds) {
  activityState.selectedBounds = bounds
  activityState.selectionMode = false
  activityState.selectionCompletedToken += 1
}

export function cancelActivityRegionSelection() {
  activityState.selectionMode = false
}
