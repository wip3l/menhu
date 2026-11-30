import { reactive } from 'vue'
import type { MapAnnotationMarker, MapMarkerType, MapRegion, MapRoute, RegionPoint } from '../types/annotation'
import { classicRouteMocks } from '../mock/classicRouteData'

const state = reactive({
  regions: [
    {
      id: 'region-india',
      name: '印度',
      visible: false,
      path: [[77.1, 28.8], [79.4, 27.4], [80.5, 24.9], [78.6, 22.9], [75.4, 24.2], [75.2, 27.1]] as RegionPoint[]
    },
    {
      id: 'region-coast',
      name: '中国海岸带戒区',
      visible: false,
      path: [[119.1, 26.8], [121.8, 27.5], [122.2, 24.6], [120.3, 22.8], [118.6, 24.2]] as RegionPoint[]
    }
  ] as MapRegion[],
  routes: [
    {
      id: 'route-border-patrol',
      name: '西部边境巡航线',
      visible: false,
      path: [[119.9, 22.35], [120.05, 22.48], [120.2, 22.62], [120.35, 22.76], [120.48, 22.9]] as RegionPoint[]
    },
    {
      id: 'route-reconnaissance',
      name: '边境侦察航线',
      visible: false,
      path: [[120, 22.85], [120.12, 22.75], [120.25, 22.65], [120.38, 22.56], [120.5, 22.45]] as RegionPoint[]
    },
    ...classicRouteMocks
  ] as MapRoute[],
  markers: [
    { id: 'marker-port-oran', name: '奥兰港', type: '港口', visible: false, position: [-0.64, 35.72] as RegionPoint },
    { id: 'marker-anchorage-west', name: '西部锚地', type: '锚地', visible: false, position: [-1.18, 35.51] as RegionPoint },
    { id: 'marker-border-post', name: '边境观测点', type: '通用', visible: false, position: [-2.48, 34.82] as RegionPoint }
  ] as MapAnnotationMarker[],
  draftName: '',
  draftPath: [] as RegionPoint[],
  drawingToken: 0,
  saveToken: 0,
  cancelToken: 0,
  focusRegionId: '',
  focusToken: 0,
  draftRouteName: '',
  draftRoutePath: [] as RegionPoint[],
  routeDrawingToken: 0,
  routeSaveToken: 0,
  routeCancelToken: 0,
  focusRouteId: '',
  focusRouteToken: 0,
  draftMarkerName: '',
  draftMarkerType: '通用' as MapMarkerType,
  draftMarkerPosition: null as RegionPoint | null,
  markerDrawingToken: 0,
  markerSaveToken: 0,
  markerCancelToken: 0,
  focusMarkerId: '',
  focusMarkerToken: 0
})

export function requestRegionDrawing(name: string) {
  state.draftName = name
  state.draftPath = []
  state.drawingToken += 1
}

export function completeRegionDrawing(path: RegionPoint[]) {
  state.draftPath = path
}

export function saveDraftRegion() {
  if (!state.draftName || state.draftPath.length < 3) return false
  state.regions.push({
    id: `region-${Date.now()}`,
    name: state.draftName,
    visible: true,
    path: [...state.draftPath]
  })
  state.saveToken += 1
  state.draftName = ''
  state.draftPath = []
  return true
}

export function cancelRegionDrawing() {
  state.cancelToken += 1
  state.draftName = ''
  state.draftPath = []
}

export function focusRegion(id: string) {
  state.focusRegionId = id
  state.focusToken += 1
}

export function renameRegion(id: string, name: string) {
  const region = state.regions.find((item) => item.id === id)
  if (region) region.name = name
}

export function toggleRegionVisibility(id: string) {
  const region = state.regions.find((item) => item.id === id)
  if (region) region.visible = !region.visible
}

export function deleteRegion(id: string) {
  const index = state.regions.findIndex((item) => item.id === id)
  if (index >= 0) state.regions.splice(index, 1)
}

export function requestRouteDrawing(name: string) {
  state.draftRouteName = name
  state.draftRoutePath = []
  state.routeDrawingToken += 1
}

export function completeRouteDrawing(path: RegionPoint[]) {
  state.draftRoutePath = path
}

export function saveDraftRoute() {
  if (!state.draftRouteName || state.draftRoutePath.length < 2) return false
  const routeId = `route-${Date.now()}`
  state.routes.push({
    id: routeId,
    name: state.draftRouteName,
    visible: true,
    path: [...state.draftRoutePath]
  })
  state.routeSaveToken += 1
  state.draftRouteName = ''
  state.draftRoutePath = []
  return routeId
}

export function cancelRouteDrawing() {
  state.routeCancelToken += 1
  state.draftRouteName = ''
  state.draftRoutePath = []
}

export function focusRoute(id: string) {
  state.focusRouteId = id
  state.focusRouteToken += 1
}

export function renameRoute(id: string, name: string) {
  const route = state.routes.find((item) => item.id === id)
  if (route) route.name = name
}

export function toggleRouteVisibility(id: string) {
  const route = state.routes.find((item) => item.id === id)
  if (route) route.visible = !route.visible
}

export function deleteRoute(id: string) {
  const index = state.routes.findIndex((item) => item.id === id)
  if (index >= 0) state.routes.splice(index, 1)
}

export function requestMarkerDrawing(name: string, type: MapMarkerType) {
  state.draftMarkerName = name
  state.draftMarkerType = type
  state.draftMarkerPosition = null
  state.markerDrawingToken += 1
}

export function completeMarkerDrawing(position: RegionPoint) {
  state.draftMarkerPosition = position
}

export function saveDraftMarker() {
  if (!state.draftMarkerName || !state.draftMarkerPosition) return false
  state.markers.push({
    id: `marker-${Date.now()}`,
    name: state.draftMarkerName,
    type: state.draftMarkerType,
    visible: true,
    position: [...state.draftMarkerPosition] as RegionPoint
  })
  state.markerSaveToken += 1
  state.draftMarkerName = ''
  state.draftMarkerType = '通用'
  state.draftMarkerPosition = null
  return true
}

export function cancelMarkerDrawing() {
  state.markerCancelToken += 1
  state.draftMarkerName = ''
  state.draftMarkerType = '通用'
  state.draftMarkerPosition = null
}

export function focusMarker(id: string) {
  state.focusMarkerId = id
  state.focusMarkerToken += 1
}

export function renameMarker(id: string, name: string) {
  const marker = state.markers.find((item) => item.id === id)
  if (marker) marker.name = name
}

export function toggleMarkerVisibility(id: string) {
  const marker = state.markers.find((item) => item.id === id)
  if (marker) marker.visible = !marker.visible
}

export function deleteMarker(id: string) {
  const index = state.markers.findIndex((item) => item.id === id)
  if (index >= 0) state.markers.splice(index, 1)
}

export { state as annotationState }
