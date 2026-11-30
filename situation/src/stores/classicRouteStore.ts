import { reactive } from 'vue'
import { classicRouteIdsByTargetMock } from '../mock/classicRouteData'

const state = reactive({
  routeIdsByTarget: Object.fromEntries(
    Object.entries(classicRouteIdsByTargetMock).map(([targetId, routeIds]) => [targetId, [...routeIds]])
  ) as Record<string, string[]>
})

export function getClassicRouteIds(targetId: string) {
  return state.routeIdsByTarget[targetId] ?? []
}

export function addClassicRoute(targetId: string, routeId: string) {
  const routeIds = state.routeIdsByTarget[targetId] ?? (state.routeIdsByTarget[targetId] = [])
  if (routeIds.includes(routeId)) return false
  routeIds.push(routeId)
  return true
}

export function removeClassicRoute(targetId: string, routeId: string) {
  const routeIds = state.routeIdsByTarget[targetId]
  if (!routeIds) return
  const index = routeIds.indexOf(routeId)
  if (index >= 0) routeIds.splice(index, 1)
}

export { state as classicRouteState }
