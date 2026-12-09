<template>
  <main class="situation-map" aria-label="全球态势地图">
    <div id="amap-container" class="amap-container"></div>
    <EnvironmentMapOverlay :map="environmentMap" />
    <canvas ref="targetCanvas" class="global-target-canvas" aria-hidden="true"></canvas>
    <div class="gis-mask"></div>
    <GisAttribution class="situation-gis-attribution" />
    <div v-if="regionHeatVisible" class="region-heat-map-legend" aria-label="区域热力图例" @click.stop>
      <header><strong>{{ heatLabel }}热力</strong><button type="button" aria-label="关闭地图热力" @click="comprehensiveState.regionHeatEnabled = false">×</button></header>
      <div class="region-heat-gradient" /><div class="region-heat-scale"><span>低热度</span><span>高热度</span></div>
      <p>{{ comprehensiveState.regionHeatSize }}千米尺度 · {{ regionHotspots.length }}个热点</p><p>单元峰值 {{ heatMaximum.toFixed(comprehensiveState.regionHeatMetric === 'duration' ? 1 : 0) }}{{ heatUnit }}</p>
      <p v-if="comprehensiveState.regionHotspotName">已限定：{{ comprehensiveState.regionHotspotName }}</p>
      <p v-if="regionHeatStatus === 'loading'" role="status">正在加载热力图层…</p>
      <p v-if="regionHeatStatus === 'failed'" role="alert">热力图层暂不可用，仍可查看热点轮廓。<button type="button" @click="regionHeatRetry++">重试</button></p>
      <p v-if="!regionHeatCells.length">当前条件下暂无有效热力数据。</p>
      <small>点击热点范围查看支撑证据</small>
    </div>
    <div v-if="activityState.active && activityState.selectionMode" class="activity-map-prompt">按住鼠标左键拖拽，框选观察区域</div>
    <div v-else-if="activityState.active && activityState.selectedBounds" class="activity-map-prompt selected">观察区域已选定</div>
    <div
      v-if="mapToolState.activeTool === '目标识别' && targetRecognitionState.status === '识别中' && targetRecognitionState.selectedBounds"
      class="recognition-selection-scan"
      :style="recognitionScanStyle"
      aria-hidden="true"
    ><i></i></div>
    <div class="gis-level-indicator" aria-live="polite" title="当前 GIS 瓦片层级">
      <span class="gis-level-icon" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="gis-level-copy"><small>GIS 层级</small><strong>L{{ String(gisZoomLevel).padStart(2, '0') }}</strong></span>
      <span class="gis-coordinate-copy">
        <span><small>经度</small><strong>{{ gisPointerCoordinate.longitude.toFixed(6) }}</strong></span>
        <span><small>纬度</small><strong>{{ gisPointerCoordinate.latitude.toFixed(6) }}</strong></span>
      </span>
    </div>
    <div
      v-if="mapToolState.activeTool === '目标识别' && ['框选中', '待识别', '识别中'].includes(targetRecognitionState.status)"
      class="recognition-map-action"
      :class="{ drawing: targetRecognitionState.status === '框选中', loading: targetRecognitionState.status === '识别中' }"
      :style="recognitionActionStyle"
      @click.stop
      @mousedown.stop
    >
      <template v-if="targetRecognitionState.status === '框选中'">
        <span class="recognition-map-action-icon"><i></i></span>
        <span><strong>框选识别区域</strong><small>按住鼠标左键拖拽绘制矩形区域</small></span>
      </template>
      <template v-else-if="targetRecognitionState.status === '识别中'">
        <span class="recognition-map-loading"></span>
        <span><strong>{{ localizedRecognitionPhase }} · {{ targetRecognitionState.progress }}%</strong><small :title="localizedRecognitionMessage">{{ localizedRecognitionMessage }} · {{ formatRecognitionElapsed(targetRecognitionState.elapsedSeconds) }}</small></span>
        <span class="recognition-map-buttons"><button type="button" @click="cancelRunningRecognitionFromMap">取消</button></span>
      </template>
      <template v-else>
        <span class="recognition-map-action-icon ready"><i></i></span>
        <span><strong>区域框选完成</strong><small>将完整框选区域的 GIS 影像进行识别</small></span>
        <span class="recognition-map-buttons">
          <button type="button" class="primary" @click="startRecognitionFromMap">开始识别</button>
          <button type="button" @click="cancelRecognitionFromMap">取消</button>
        </span>
      </template>
    </div>
  </main>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { mdiAccessPoint, mdiAirplane, mdiAirplaneTakeoff, mdiAlertCircleOutline, mdiAnchor, mdiFerry, mdiLan, mdiMapMarker, mdiParking, mdiPier, mdiRadar, mdiShieldHomeOutline, mdiWarehouse } from '@mdi/js'
import { entityTargets } from '../mock/entityData'
import { radarModeColors } from '../mock/comprehensiveAnalysisData'
import { observationRegionsInBounds } from '../mock/observationRegionData'
import { militaryBaseTargets } from '../mock/militaryBaseData'
import { portTargets } from '../mock/portData'
import { newsEventTargets } from '../mock/newsEventData'
import { shipTargets } from '../mock/shipData'
import { interpolateTargetRoute, targetRouteHeading } from '../mock/globalTargetData'
import { getAircraftImage, getTargetShipImage } from '../mock/targetImageData'
import { annotationState, cancelMarkerDrawing, cancelRegionDrawing, cancelRouteDrawing, completeMarkerDrawing, completeRegionDrawing, completeRouteDrawing } from '../stores/annotationStore'
import { clearEntitySelection, entityState, selectEntity, selectMilitaryBase, selectPort, selectShip, selectedEntity, timelineEntities, timelineShips } from '../stores/entityStore'
import { mapToolState, type DrawToolName, type MeasureToolName } from '../stores/mapToolStore'
import { createArcgisImagerySelection } from '../config/gis'
import GisAttribution from '../../../src/components/GisAttribution.vue'
import { createArcgisTileLayer } from '../../../src/shared/arcgis-basemap.js'
import { createChineseMapReferenceLayers } from '../map/chineseMapReferenceLayers'
import { updateAircraftDynamic, updateShipDynamic } from '../stores/targetDynamicStore'
import { isMovingEntityCategory } from '../types/entity'
import { cancelRunningTargetRecognition, cancelTargetRecognitionSelection, completeTargetRecognitionSelection, runTargetRecognition, targetRecognitionState } from '../stores/targetRecognitionStore'
import { smartAssistantState } from '../stores/smartAssistantStore'
import { alertState, findAlert, selectedAlert } from '../stores/alertStore'
import { activeBottomTab, visibleBottomPanelHeight } from '../stores/bottomPanelStore'
import type { SituationAlert } from '../mock/alertData'
import type { AssistantMapCommand } from '../types/smartAssistant'
import { newsEventState, selectNewsEvent } from '../stores/newsEventStore'
import { isLayerVisible, layerVisibilityState } from '../stores/layerVisibilityStore'
import { layerFilters, matchesLayerFilter } from '../stores/layerFilterStore'
import { translateText } from '../stores/languageStore'
import { registerSnapshotMapAdapter } from '../stores/snapshotStore'
import type { MapMarkerType } from '../types/annotation'
import type { SnapshotDrawing, SnapshotMapState } from '../types/snapshot'
import type { EntityTarget } from '../types/entity'
import type { TargetCoordinate } from '../types/entity'
import type { RecognitionDetection, RecognitionImageCard } from '../types/targetRecognition'
import EnvironmentMapOverlay from './EnvironmentMapOverlay.vue'
import { activityState, cancelActivityRegionSelection, completeActivityRegionSelection, selectedActivityHour, formatActivityTime, activityHours, selectActivityHour } from '../stores/activityAnalysisStore'
import { analysisBounds, analysisMapTargetIds, analysisTargets, comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { selectedTimeSessions } from '../stores/timeAnalysisStore'
import { selectedRegionSessions } from '../stores/regionAnalysisStore'
import { regionHeatCells,regionHotspots,selectedRegionHotspot,heatLabel,heatUnit,heatMaximum,regionHeatStatus,regionHeatRetry,selectRegionHotspot } from '../stores/regionHeatStore'
import { currentTrackPoint, currentTrajectory, selectedRoute, selectTrackPoint, trajectoryMapRecords } from '../stores/trajectoryAnalysisStore'
import { activityDateText } from '../mock/timeAnalysisData'
import { airportMapTracks, scopedAirports, selectedAirportRoute, currentAirportRecord, selectAirportRecord, chooseAirport } from '../stores/airportAnalysisStore'
import { networkMapMembers, networkCurrentRecord } from '../stores/networkAnalysisStore'
import { networkCatalog } from '../mock/networkAnalysisData'
import { communicationMapRuns, communicationMapTransitions, selectCommunicationRecords } from '../stores/communicationAnalysisStore'
import { communicationSignalColors } from '../mock/communicationAnalysisData'
import { radarMapPoints, selectRadarMoment } from '../stores/radarAnalysisStore'
import { radarObservationTrack } from '../mock/radarAnalysisData'
import { regionDistance } from '../composables/regionAnalysisGeometry'
import { assessedTargets, battleAssessmentState, selectBattleTarget } from '../stores/battleAssessmentStore'
import { decisionLoopState } from '../stores/decisionLoopStore'

type Coordinate = [number, number]

const annotationMarkerIcons: Record<MapMarkerType, string> = {
  通用: mdiMapMarker,
  泊位: mdiParking,
  锚地: mdiAnchor,
  港口: mdiWarehouse,
  码头: mdiPier
}

const annotationMarkerKeys: Record<MapMarkerType, string> = {
  通用: 'general',
  泊位: 'berth',
  锚地: 'anchor',
  港口: 'port',
  码头: 'pier'
}

function aircraftRotation(heading: number) {
  return `${heading - 45}deg`
}

function pathHeading(start: Coordinate, end: Coordinate) {
  return Math.atan2(end[0] - start[0], end[1] - start[1]) * 180 / Math.PI
}

function updateAircraftDirection(id: string, path: Coordinate[]) {
  if (path.length < 2) return
  const element = markers.get(id)?.element
  if (!element || !isMovingEntityCategory(element.dataset.entityCategory ?? '')) return
  const heading = pathHeading(path[path.length - 2], path[path.length - 1])
  element.style.setProperty('--aircraft-heading', aircraftRotation(heading))
}

const securityCode = '12a4d375733b8548a7c7b78c7d03751e'
const defaultMapCenter: Coordinate = [-1.55, 33.78]
const defaultMapZoom = 7
const targetIconZoomLevel = 6
const aircraftSymbolColor = '#ffc11f'
const militaryAircraftSymbolColor = '#4da8ff'
const shipSymbolColor = '#72dd72'
const warshipSymbolColor = '#4da8ff'
const militaryBaseSymbolColor = '#ff7c96'
const portSymbolColor = '#d785ff'
const airportSymbolColor = '#4da8ff'
const gisZoomLevel = ref(defaultMapZoom)
const gisPointerCoordinate = ref({ longitude: defaultMapCenter[0], latitude: defaultMapCenter[1] })
const recognitionActionStyle = ref<Record<string, string>>({ left: '50%', top: '70px', transform: 'translateX(-50%)' })
const recognitionScanStyle = ref<Record<string, string>>({})
const localizedRecognitionPhase = computed(() => translateText(targetRecognitionState.phase))
const localizedRecognitionMessage = computed(() => translateText(targetRecognitionState.lastMessage))
const targetCanvas = ref<HTMLCanvasElement | null>(null)
const environmentMap = shallowRef<any | null>(null)
let map: any = null
let chineseMapReferenceLayers: ReturnType<typeof createChineseMapReferenceLayers> | null = null
let targetCanvasFrame = 0
let aircraftCanvasIcon: Path2D | null = null
let shipCanvasIcon: Path2D | null = null
let mouseTool: any = null
let drawingMouseTool: any = null
let measurementMouseTool: any = null
let recognitionMouseTool: any = null
let activityMouseTool: any = null
let activityDrawHandler: ((event: any) => void) | null = null
let activityRegionRectangle: any = null
let draftPolygon: any = null
let regionDrawHandler: ((event: any) => void) | null = null
let handledDrawingToken = 0
let draftRouteLine: any = null
let routeDrawHandler: ((event: any) => void) | null = null
let handledRouteDrawingToken = 0
let draftAnnotationMarker: any = null
let markerMapClickHandler: ((event: any) => void) | null = null
let handledMarkerDrawingToken = 0
let genericDrawHandler: ((event: any) => void) | null = null
let lassoDrawing = false
let lassoPath: Coordinate[] = []
let lassoMouseDownHandler: ((event: any) => void) | null = null
let lassoMouseMoveHandler: ((event: any) => void) | null = null
let lassoMouseUpHandler: ((event: any) => void) | null = null
let lassoPreviewLine: any = null
let measurementDrawHandler: ((event: any) => void) | null = null
let recognitionDrawHandler: ((event: any) => void) | null = null
let draftRecognitionRectangle: any = null
let handledRecognitionDrawToken = 0
let triangleClickHandler: ((event: any) => void) | null = null
let trianglePoints: Coordinate[] = []
let trianglePreviewLine: any = null
let triangleWorkingOverlays: any[] = []
let liveTimer: number | null = null
let lastAircraftMovementAt = 0
let movementTick = 0
let shipMovementTick = 0
const markers = new Map<string, { marker: any; element: HTMLButtonElement }>()
const shipMarkers = new Map<string, { marker: any; element: HTMLButtonElement }>()
const militaryBaseMarkers = new Map<string, { marker: any; element: HTMLButtonElement }>()
const portMarkers = new Map<string, { marker: any; element: HTMLButtonElement }>()
const newsEventMarkers = new Map<string, { marker: any; element: HTMLButtonElement }>()
type TargetBubbleOverlay = {
  marker: any
  connector: any
  offset: { x: number; y: number }
  dragging: boolean
}

const aircraftBubbleOverlays = new Map<string, TargetBubbleOverlay>()
const shipBubbleOverlays = new Map<string, TargetBubbleOverlay>()
const shipRuntimePositions = new Map<string, Coordinate>()
const trackLines = new Map<string, any>()
const targetTrails = new Map<string, Coordinate[]>()
const shipTrackLines = new Map<string, any>()
const shipTargetTrails = new Map<string, Coordinate[]>()
const runtimePositions = new Map<string, Coordinate>()
const regionPolygons = new Map<string, any>()
const observationRegionOverlays: any[] = []
const regionHotspotOverlays: any[] = []
let regionHeatLayer: any = null
let heatPluginLoading = false
let heatPluginTimer: number | null = null
let heatPluginGeneration = 0
const regionHeatVisible = computed(() => activeBottomTab.value?.kind === 'activity' && comprehensiveState.dimension === 'region' && comprehensiveState.mapLinked && comprehensiveState.regionHeatEnabled)
const routePolylines = new Map<string, any>()
const annotationMarkers = new Map<string, { marker: any; element: HTMLDivElement }>()
const genericDrawOverlays: any[] = []
const genericDrawingRecords: SnapshotDrawing[] = []
const measurementOverlays: any[] = []
let unregisterSnapshotMap: (() => void) | null = null
type RecognitionMapOverlay = { rectangle: any; labelMarker: any }
const recognitionMapOverlays = new Map<string, RecognitionMapOverlay[]>()
const assistantMapOverlays: any[] = []
const alertMapOverlays: any[] = []
const networkMapOverlays: any[] = []
const communicationTrackOverlays: any[] = []
const radarTrackOverlays: any[] = []
const timeTrackOverlays: any[] = []
const timeMapSessions = computed(() => activeBottomTab.value?.kind === 'activity' && ['activity', 'region', 'track', 'airport'].includes(comprehensiveState.dimension) && comprehensiveState.mapLinked ? comprehensiveState.dimension === 'airport' ? airportMapTracks.value : comprehensiveState.dimension === 'region' ? selectedRegionSessions.value : comprehensiveState.dimension === 'track' ? trajectoryMapRecords.value : selectedTimeSessions.value : [])
const radarMapTrack = computed(() => {
  if (activeBottomTab.value?.kind !== 'activity' || comprehensiveState.dimension !== 'radar' || !comprehensiveState.mapLinked) return []
  return radarMapPoints.value
})
const networkMapSelection = computed(() => activeBottomTab.value?.kind === 'activity' && comprehensiveState.dimension === 'network' && comprehensiveState.mapLinked && networkCurrentRecord.value ? { record: networkCurrentRecord.value, members: networkMapMembers.value, connections: comprehensiveState.networkConnections } : null)
const communicationMapTracks = computed(() => activeBottomTab.value?.kind === 'activity' && comprehensiveState.dimension === 'communication' && comprehensiveState.mapLinked ? communicationMapRuns.value : [])
const communicationMapChanges = computed(() => communicationMapTracks.value.length ? communicationMapTransitions.value : [])
let alertReplayTargetId = ''
let alertReplayPosition: Coordinate | null = null
const mapAlert = computed(() => {
  if (mapToolState.activeTool === '事件告警' && selectedAlert.value) return selectedAlert.value
  const tab = activeBottomTab.value
  if (!tab?.alertId) return null
  if (tab.kind === 'alert') return findAlert(tab.alertId) ?? null
  if (tab.kind !== 'activity' || !comprehensiveState.mapLinked || ['activity', 'region', 'track', 'airport'].includes(comprehensiveState.dimension) || comprehensiveState.scope === 'selection') return null
  const alert = findAlert(tab.alertId)
  return alert && analysisTargets.value.some((target) => target.id === alert.primaryTargetId) ? alert : null
})
const mapAlertHour = computed(() => {
  const tab = activeBottomTab.value
  if (tab && tab.alertId === mapAlert.value?.id) return tab.kind === 'activity' ? activityState.selectedHour : tab.selectedHour ?? alertState.selectedHour
  if (mapToolState.activeTool === '事件告警' && selectedAlert.value) return alertState.selectedHour
  return tab?.kind === 'activity' ? activityState.selectedHour : tab?.selectedHour ?? alertState.selectedHour
})
const assistantNewsEventBubbles = new Map<string, { marker: any; connector: any }>()
const routeDistanceCache = new WeakMap<TargetCoordinate[], number>()

onMounted(() => {
  window._AMapSecurityConfig = { securityJsCode: securityCode }
  const existedScript = document.querySelector<HTMLScriptElement>('script[data-amap-sdk="true"]')
  if (existedScript && window.AMap) {
    initMap()
    return
  }
  const script = existedScript || document.createElement('script')
  script.dataset.amapSdk = 'true'
  script.src = 'https://webapi.amap.com/maps?v=2.0&key=3afe588854b762ae3a0cb39bb9137b26'
  script.async = true
  script.onload = initMap
  if (!existedScript) document.head.appendChild(script)
})

function initMap() {
  const AMap = window.AMap
  if (!AMap) return
    map = new AMap.Map('amap-container', {
    zoom: defaultMapZoom,
    zooms: [3, 18],
    center: defaultMapCenter,
    viewMode: '2D',
      pitch: 0,
      rotation: 0,
      lang: 'zh_cn',
      showLabel: false,
      layers: [createArcgisTileLayer(AMap)]
    })
    environmentMap.value = map
    chineseMapReferenceLayers = createChineseMapReferenceLayers(AMap, map)
  updateGisZoomLevel()
  map.on('zoomchange', updateGisZoomLevel)
  map.on('zoomend', renderRegionHeatMap)
  map.on('mousemove', updateGisPointerCoordinate)
  map.on('mapmove', scheduleGlobalTargetRender)
  map.on('zoomchange', scheduleGlobalTargetRender)
  map.on('mapmove', updateRecognitionActionPosition)
  map.on('zoomchange', updateRecognitionActionPosition)
  map.on('click', selectGlobalTargetAtMapPoint)
  window.addEventListener('resize', scheduleGlobalTargetRender)
  createEntityMarkers()
  createShipMarkers()
  createMilitaryBaseMarkers()
  createPortMarkers()
  createNewsEventMarkers()
  if (smartAssistantState.mapCommand) applyAssistantMapCommand()
  if (mapAlert.value) applyAlertMapCommand()
  syncLayerVisibility()
  syncActivityMapHighlights()
  renderNetworkMap()
  renderCommunicationTrackMap()
  renderRadarTrackMap()
  renderTimeTrackMap()
  if (networkMapSelection.value?.members.length || communicationMapTracks.value.length || radarMapTrack.value.length || timeMapSessions.value.length || (comprehensiveState.dimension === 'airport' && comprehensiveState.mapLinked)) focusComprehensiveMap()
  scheduleGlobalTargetRender()
  setupAnnotationDrawing()
  syncActivitySelectedBounds()
  syncRegionPolygons()
  syncObservationRegionMap()
  renderRegionHeatMap()
  syncRoutePolylines()
  syncAnnotationMarkers()
  syncRecognitionMapOverlays()
  syncTimelineTracks()
  syncShipTimelineTracks()
  renderBattlefieldOverlays()
  updateSelection(false)
  updateShipSelection(false)
  updateMilitaryBaseSelection(false)
  updatePortSelection(false)
  updateNewsEventSelection(false)
  lastAircraftMovementAt = performance.now()
  liveTimer = window.setInterval(updateLiveTargets, 900)
  unregisterSnapshotMap = registerSnapshotMapAdapter({ capture: captureSnapshotMap, apply: applySnapshotMap })
  window.dispatchEvent(new CustomEvent('sit-map-ready'))
}

function plainCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function mapPoint(value: any): Coordinate | null {
  if (!value) return null
  if (Array.isArray(value)) return [Number(value[0]), Number(value[1])]
  if (typeof value.getLng === 'function') return [Number(value.getLng()), Number(value.getLat())]
  if (Number.isFinite(value.lng) && Number.isFinite(value.lat)) return [Number(value.lng), Number(value.lat)]
  return null
}

function mapPath(value: any): Coordinate[] {
  if (!Array.isArray(value)) return []
  const path = Array.isArray(value[0]) && Array.isArray(value[0][0]) ? value[0] : value
  return path.map(mapPoint).filter((point): point is Coordinate => point !== null)
}

function recordGenericDrawing(overlay: any, kind: SnapshotDrawing['kind']) {
  const record: SnapshotDrawing = { kind }
  if (kind === 'circle') {
    const center = mapPoint(overlay.getCenter?.())
    const radius = Number(overlay.getRadius?.())
    if (!center || !Number.isFinite(radius)) return
    record.center = center
    record.radius = radius
  } else if (kind === 'marker') {
    const center = mapPoint(overlay.getPosition?.())
    if (!center) return
    record.center = center
  } else {
    const path = mapPath(overlay.getPath?.())
    if (path.length < (kind === 'polygon' ? 3 : 2)) return
    record.path = path
  }
  genericDrawingRecords.push(record)
}

function snapshotMapState(): SnapshotMapState {
  const bounds = map.getBounds()
  const southWest = bounds.getSouthWest()
  const northEast = bounds.getNorthEast()
  return {
    center: mapPoint(map.getCenter()) ?? defaultMapCenter,
    zoom: Number(map.getZoom()),
    bounds: { west: southWest.getLng(), south: southWest.getLat(), east: northEast.getLng(), north: northEast.getLat() },
    layerVisibility: plainCopy(layerVisibilityState),
    layerFilters: plainCopy(layerFilters),
    regions: plainCopy(annotationState.regions),
    routes: plainCopy(annotationState.routes),
    markers: plainCopy(annotationState.markers),
    drawings: plainCopy(genericDrawingRecords),
    timelineEntityIds: plainCopy(entityState.timelineEntityIds),
    timelineShipIds: plainCopy(entityState.timelineShipIds),
    timelineProgress: entityState.timelineProgress,
    mapType: mapToolState.mapType,
    mapDimension: mapToolState.mapDimension,
    heatmapEnabled: mapToolState.heatmapEnabled
  }
}

function drawSnapshotPath(context: CanvasRenderingContext2D, path: Coordinate[], fill: string | null, stroke: string, close: boolean) {
  if (path.length < 2) return
  context.beginPath()
  path.forEach((coordinate, index) => {
    const pixel = map.lngLatToContainer(coordinate)
    if (index === 0) context.moveTo(pixel.getX(), pixel.getY())
    else context.lineTo(pixel.getX(), pixel.getY())
  })
  if (close) context.closePath()
  if (fill) { context.fillStyle = fill; context.fill() }
  context.strokeStyle = stroke
  context.lineWidth = close ? 2 : 3
  context.stroke()
}

function drawSnapshotAnnotations(context: CanvasRenderingContext2D) {
  annotationState.regions.filter((item) => item.visible).forEach((item) => drawSnapshotPath(context, item.path, 'rgba(219, 38, 63, 0.16)', '#ff4f63', true))
  annotationState.routes.filter((item) => item.visible).forEach((item) => drawSnapshotPath(context, item.path, null, '#43adff', false))
  genericDrawingRecords.forEach((item) => {
    if (item.path) drawSnapshotPath(context, item.path, item.kind === 'polygon' ? 'rgba(32, 151, 230, 0.18)' : null, '#53b5ff', item.kind === 'polygon')
    else if (item.center) {
      const pixel = map.lngLatToContainer(item.center)
      context.beginPath()
      if (item.kind === 'circle' && item.radius) {
        const edge = map.lngLatToContainer([item.center[0] + item.radius / (111320 * Math.cos(item.center[1] * Math.PI / 180)), item.center[1]])
        context.arc(pixel.getX(), pixel.getY(), Math.abs(edge.getX() - pixel.getX()), 0, Math.PI * 2)
        context.fillStyle = 'rgba(32, 151, 230, 0.18)'
        context.fill()
      } else context.arc(pixel.getX(), pixel.getY(), 5, 0, Math.PI * 2)
      context.strokeStyle = '#53b5ff'
      context.lineWidth = 2
      context.stroke()
    }
  })
}

function drawSnapshotMarkers(context: CanvasRenderingContext2D, width: number, height: number) {
  const mapBounds = document.getElementById('amap-container')?.getBoundingClientRect()
  if (!mapBounds) return
  const selector = '.aircraft-map-marker, .ship-map-marker, .military-base-map-marker, .airport-map-marker, .port-map-marker, .news-event-map-marker, .environment-map-marker, .annotation-map-point'
  document.getElementById('amap-container')?.querySelectorAll<HTMLElement>(selector).forEach((element) => {
    if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return
    const rect = element.getBoundingClientRect()
    const x = rect.left + rect.width / 2 - mapBounds.left
    const y = rect.top + rect.height / 2 - mapBounds.top
    if (x < 0 || y < 0 || x > width || y > height) return
    const pathData = element.querySelector('svg path')?.getAttribute('d')
    if (!pathData) return
    const style = getComputedStyle(element)
    const color = style.getPropertyValue('--aircraft-color').trim() || style.getPropertyValue('--airport-color').trim() || style.getPropertyValue('--military-base-color').trim() || style.getPropertyValue('--port-color').trim() || style.getPropertyValue('--news-event-color').trim() || style.getPropertyValue('--environment-color').trim() || style.color || '#57baff'
    const dotMode = element.classList.contains('target-dot-mode')
    const size = dotMode ? 7 : 25
    context.save()
    context.translate(x, y)
    if (!dotMode && (element.classList.contains('military-base-map-marker') || element.classList.contains('airport-map-marker'))) {
      context.fillStyle = 'rgba(9, 23, 38, 0.92)'
      context.strokeStyle = color
      context.lineWidth = 1.4
      context.fillRect(-15, -15, 30, 30)
      context.strokeRect(-15, -15, 30, 30)
    } else {
      context.beginPath()
      context.arc(0, 0, dotMode ? 5 : 14, 0, Math.PI * 2)
      context.fillStyle = 'rgba(9, 23, 38, 0.88)'
      context.fill()
    }
    if (element.classList.contains('aircraft-map-marker')) context.rotate((Number.parseFloat(element.style.getPropertyValue('--aircraft-heading')) || 0) * Math.PI / 180)
    if (element.classList.contains('ship-map-marker')) context.rotate((Number.parseFloat(element.style.getPropertyValue('--ship-heading')) || 0) * Math.PI / 180)
    if (element.classList.contains('marine-marker')) context.rotate((Number.parseFloat(element.querySelector<SVGElement>('svg')?.style.transform.replace('rotate(', '') ?? '') || 0) * Math.PI / 180)
    context.scale(size / 24, size / 24)
    context.translate(-12, -12)
    context.fillStyle = color
    context.fill(new Path2D(pathData))
    context.restore()
  })
}

async function captureSnapshotMap() {
  if (!map) throw new Error('地图尚未加载完成')
  const state = snapshotMapState()
  const mapElement = document.getElementById('amap-container')
  if (!mapElement) throw new Error('地图画布不可用')
  const width = Math.max(1, Math.round(mapElement.clientWidth))
  const height = Math.max(1, Math.round(mapElement.clientHeight))
  const overlay = document.createElement('canvas')
  overlay.width = width
  overlay.height = height
  const overlayContext = overlay.getContext('2d')
  if (!overlayContext) throw new Error('无法创建快照画布')
  renderGlobalTargets()
  drawSnapshotAnnotations(overlayContext)
  if (targetCanvas.value) overlayContext.drawImage(targetCanvas.value, 0, 0, width, height)
  drawSnapshotMarkers(overlayContext, width, height)

  const imagery = await createArcgisImagerySelection(state.bounds, state.zoom)
  const image = new Image()
  image.src = imagery.imageUrl
  await image.decode()
  const scale = Math.min(1, 1024 / Math.max(width, height))
  const output = document.createElement('canvas')
  output.width = Math.round(width * scale)
  output.height = Math.round(height * scale)
  const context = output.getContext('2d')
  if (!context) throw new Error('无法输出快照图像')
  context.drawImage(image, 0, 0, output.width, output.height)
  context.drawImage(overlay, 0, 0, output.width, output.height)
  return { imageUrl: output.toDataURL('image/jpeg', 0.82), state }
}

function applySnapshotMap(state: SnapshotMapState) {
  if (!map) throw new Error('地图尚未加载完成')
  for (const key of Object.keys(layerVisibilityState)) if (!(key in state.layerVisibility)) delete layerVisibilityState[key]
  Object.assign(layerVisibilityState, plainCopy(state.layerVisibility))
  for (const key of Object.keys(layerFilters)) delete layerFilters[key]
  Object.assign(layerFilters, plainCopy(state.layerFilters))
  annotationState.regions.splice(0, annotationState.regions.length, ...plainCopy(state.regions))
  annotationState.routes.splice(0, annotationState.routes.length, ...plainCopy(state.routes))
  annotationState.markers.splice(0, annotationState.markers.length, ...plainCopy(state.markers))
  entityState.timelineEntityIds.splice(0, entityState.timelineEntityIds.length, ...plainCopy(state.timelineEntityIds))
  entityState.timelineShipIds.splice(0, entityState.timelineShipIds.length, ...plainCopy(state.timelineShipIds))
  entityState.timelineProgress = state.timelineProgress
  clearGenericDrawings()
  state.drawings.forEach(restoreGenericDrawing)
  mapToolState.mapType = state.mapType
  mapToolState.mapDimension = state.mapDimension
  mapToolState.heatmapEnabled = state.heatmapEnabled
  map.setZoomAndCenter(state.zoom, state.center)
}

function restoreGenericDrawing(record: SnapshotDrawing) {
  const AMap = window.AMap
  if (!AMap || !map) return
  const style = genericDrawingStyle()
  let overlay: any = null
  if (record.kind === 'polygon' && record.path) overlay = new AMap.Polygon({ path: record.path, ...style })
  else if (record.kind === 'polyline' && record.path) overlay = new AMap.Polyline({ path: record.path, ...style })
  else if (record.kind === 'circle' && record.center && record.radius) overlay = new AMap.Circle({ center: record.center, radius: record.radius, ...style })
  else if (record.kind === 'marker' && record.center) overlay = new AMap.Marker({ position: record.center, content: '<span class="generic-draw-point"></span>', anchor: 'center', zIndex: 45 })
  if (!overlay) return
  overlay.setMap(map)
  genericDrawOverlays.push(overlay)
  genericDrawingRecords.push(plainCopy(record))
}

function updateGisZoomLevel() {
  if (!map) return
  const currentZoom = Number(map.getZoom()) || 9
  const boundedZoom = Math.max(3, Math.min(18, currentZoom))
  if (currentZoom !== boundedZoom) map.setZoom(boundedZoom)
  gisZoomLevel.value = Math.round(boundedZoom)
  syncTargetMarkerZoomMode()
}

function updateGisPointerCoordinate(event: any) {
  const lngLat = event?.lnglat
  if (!lngLat) return
  gisPointerCoordinate.value = {
    longitude: Number(lngLat.getLng()),
    latitude: Number(lngLat.getLat())
  }
}

function scheduleGlobalTargetRender() {
  if (targetCanvasFrame) return
  targetCanvasFrame = window.requestAnimationFrame(() => {
    targetCanvasFrame = 0
    renderGlobalTargets()
  })
}

function resizeTargetCanvas(canvas: HTMLCanvasElement) {
  const bounds = canvas.getBoundingClientRect()
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, Math.round(bounds.width * ratio))
  const height = Math.max(1, Math.round(bounds.height * ratio))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const context = canvas.getContext('2d')
  context?.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { context, width: bounds.width, height: bounds.height }
}

function syncTargetMarkerZoomMode() {
  const useDots = gisZoomLevel.value < targetIconZoomLevel
  markers.forEach(({ element }) => element.classList.toggle('target-dot-mode', useDots))
  shipMarkers.forEach(({ element }) => element.classList.toggle('target-dot-mode', useDots))
  militaryBaseMarkers.forEach(({ element }) => element.classList.toggle('target-dot-mode', useDots))
  portMarkers.forEach(({ element }) => element.classList.toggle('target-dot-mode', useDots))
  newsEventMarkers.forEach(({ element }) => element.classList.toggle('target-dot-mode', useDots))
}

function getCanvasTargetIcon(type: 'aircraft' | 'ship') {
  if (typeof Path2D === 'undefined') return null
  if (type === 'aircraft') {
    aircraftCanvasIcon ??= new Path2D(mdiAirplane)
    return aircraftCanvasIcon
  }
  shipCanvasIcon ??= new Path2D(mdiFerry)
  return shipCanvasIcon
}

function drawCanvasTargetDot(context: CanvasRenderingContext2D, x: number, y: number, color: string, radius: number) {
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.fillStyle = color
  context.fill()
  context.lineWidth = 1
  context.strokeStyle = 'rgba(4, 13, 20, 0.86)'
  context.stroke()
}

function drawCanvasAircraftIcon(context: CanvasRenderingContext2D, icon: Path2D | null, x: number, y: number, rotation: number, color = aircraftSymbolColor) {
  if (!icon) {
    drawCanvasTargetDot(context, x, y, color, 3)
    return
  }
  const scale = 29 / 24
  context.save()
  context.translate(x, y)
  context.rotate(rotation)
  context.scale(scale, scale)
  context.translate(-12, -12)
  context.fillStyle = color
  context.strokeStyle = color === militaryAircraftSymbolColor ? '#08294a' : '#2e2300'
  context.lineWidth = 0.8
  context.lineJoin = 'round'
  context.shadowColor = 'rgba(255, 255, 255, 0.8)'
  context.shadowBlur = 1
  context.shadowOffsetY = 1
  context.fill(icon)
  context.stroke(icon)
  context.restore()
}

function drawCanvasShipIcon(context: CanvasRenderingContext2D, icon: Path2D | null, x: number, y: number, heading: number, color = shipSymbolColor) {
  if (!icon) {
    drawCanvasTargetDot(context, x, y, color, 3)
    return
  }
  context.save()
  context.translate(x, y)
  context.rotate(heading * Math.PI / 180)
  context.beginPath()
  context.moveTo(0, -19)
  context.lineTo(3, -13)
  context.lineTo(-3, -13)
  context.closePath()
  context.fillStyle = color
  context.fill()
  context.restore()

  context.save()
  context.beginPath()
  context.arc(x, y, 13.5, 0, Math.PI * 2)
  context.fillStyle = 'rgba(7, 24, 27, 0.9)'
  context.strokeStyle = color
  context.lineWidth = 1
  context.shadowColor = color
  context.shadowBlur = 10
  context.fill()
  context.stroke()
  context.shadowColor = 'transparent'
  context.translate(x, y)
  context.scale(17 / 24, 17 / 24)
  context.translate(-12, -12)
  context.fillStyle = color
  context.fill(icon)
  context.restore()
}

function renderGlobalTargets() {
  const canvas = targetCanvas.value
  if (!canvas || !map) return
  const { context, width, height } = resizeTargetCanvas(canvas)
  if (!context) return
  context.clearRect(0, 0, width, height)
  const zoom = Number(map.getZoom()) || 3
  const zoomLevel = Math.round(zoom)
  const useTargetIcons = zoomLevel >= targetIconZoomLevel
  const bounds = map.getBounds()
  const southWest = bounds?.getSouthWest?.()
  const northEast = bounds?.getNorthEast?.()
  const minLng = southWest ? southWest.getLng() - 2 : -180
  const maxLng = northEast ? northEast.getLng() + 2 : 180
  const minLat = southWest ? southWest.getLat() - 2 : -90
  const maxLat = northEast ? northEast.getLat() + 2 : 90
  const inView = (position: Coordinate) => position[1] >= minLat && position[1] <= maxLat && (minLng <= maxLng ? position[0] >= minLng && position[0] <= maxLng : position[0] >= minLng || position[0] <= maxLng)
  const aircraftStride = zoom < 4 ? 7 : zoom < 6 ? 3 : zoom < 8 ? 2 : 1
  const shipStride = zoom < 4 ? 5 : zoom < 6 ? 2 : 1

  context.globalAlpha = useTargetIcons ? 1 : zoom < 5 ? 0.58 : 0.82
  entityTargets.forEach((entity, index) => {
    if (entity.id === alertReplayTargetId || !isLayerVisible(entity.category) || !matchesLayerFilter(entity.category, entity) || entity.isFeatured || markers.has(entity.id) || index % aircraftStride !== 0) return
    const position = getPosition(entity)
    if (!inView(position)) return
    const pixel = map.lngLatToContainer(position)
    const x = pixel.getX()
    const y = pixel.getY()
    if (x < -8 || y < -8 || x > width + 8 || y > height + 8) return
    const color = entity.color
    if (useTargetIcons) {
      drawCanvasAircraftIcon(context, getCanvasTargetIcon('aircraft'), x, y, (entity.heading - 45) * Math.PI / 180, color)
    } else {
      drawCanvasTargetDot(context, x, y, color, 3.5)
    }
  })

  context.globalAlpha = useTargetIcons ? 1 : zoom < 5 ? 0.62 : 0.86
  shipTargets.forEach((ship, index) => {
    if (ship.isFeatured || shipMarkers.has(ship.id) || index % shipStride !== 0) return
    const position = shipRuntimePositions.get(ship.id) ?? [ship.longitude, ship.latitude]
    if (!inView(position)) return
    const pixel = map.lngLatToContainer(position)
    const x = pixel.getX()
    const y = pixel.getY()
    if (x < -8 || y < -8 || x > width + 8 || y > height + 8) return
    const isWarship = ship.targetType === '军舰'
    const color = isWarship ? warshipSymbolColor : shipSymbolColor
    if (useTargetIcons) {
      drawCanvasShipIcon(context, getCanvasTargetIcon('ship'), x, y, ship.heading, color)
    } else {
      drawCanvasTargetDot(context, x, y, color, 3.5)
    }
  })
  context.globalAlpha = 1
}

function selectGlobalTargetAtMapPoint(event: any) {
  if (!map || !event?.pixel || annotationState.draftName || annotationState.draftRouteName || annotationState.draftMarkerName) return
  if (mapToolState.activeTool === '绘制' || mapToolState.activeTool === '测量' || mapToolState.activeTool === '目标识别') return
  const sourceElement = event.originEvent?.target
  if (sourceElement instanceof Element && sourceElement.closest('.aircraft-map-marker, .ship-map-marker, .military-base-map-marker, .port-map-marker, .news-event-map-marker, .environment-map-marker, .news-event-map-bubble, .target-map-bubble')) return
  const clickX = event.pixel.getX()
  const clickY = event.pixel.getY()
  const selectionRadius = gisZoomLevel.value >= targetIconZoomLevel ? 17 : 9
  let nearest: { type: 'aircraft' | 'ship'; id: string; distance: number } | null = null
  const inspect = (type: 'aircraft' | 'ship', id: string, position: Coordinate) => {
    const pixel = map.lngLatToContainer(position)
    const distance = Math.hypot(pixel.getX() - clickX, pixel.getY() - clickY)
    if (distance <= selectionRadius && (!nearest || distance < nearest.distance)) nearest = { type, id, distance }
  }
  entityTargets.forEach((entity) => {
    if (entity.id !== alertReplayTargetId && isLayerVisible(entity.category) && matchesLayerFilter(entity.category, entity) && !entity.isFeatured && !markers.has(entity.id)) inspect('aircraft', entity.id, getPosition(entity))
  })
  shipTargets.forEach((ship) => {
    if (!ship.isFeatured && !shipMarkers.has(ship.id)) inspect('ship', ship.id, shipRuntimePositions.get(ship.id) ?? [ship.longitude, ship.latitude])
  })
  const selectedTarget = nearest as { type: 'aircraft' | 'ship'; id: string; distance: number } | null
  if (!selectedTarget) return
  if (selectedTarget.type === 'aircraft') selectEntity(selectedTarget.id)
  else selectShip(selectedTarget.id)
}

function setupAnnotationDrawing() {
  const AMap = window.AMap
  if (!AMap || !map) return
  AMap.plugin(['AMap.MouseTool'], () => {
    mouseTool = new AMap.MouseTool(map)
    drawingMouseTool = new AMap.MouseTool(map)
    measurementMouseTool = new AMap.MouseTool(map)
    recognitionMouseTool = new AMap.MouseTool(map)
    activityMouseTool = new AMap.MouseTool(map)
    if (annotationState.draftName && annotationState.drawingToken !== handledDrawingToken) startRegionDrawing()
    if (annotationState.draftRouteName && annotationState.routeDrawingToken !== handledRouteDrawingToken) startRouteDrawing()
    if (annotationState.draftMarkerName && annotationState.markerDrawingToken !== handledMarkerDrawingToken) startMarkerDrawing()
    if (mapToolState.activeTool === '绘制' && mapToolState.selectedDrawTool) startGenericDrawing()
    if (mapToolState.activeTool === '测量' && mapToolState.selectedMeasureTool) startMeasurement()
    if (targetRecognitionState.status === '框选中' && targetRecognitionState.drawToken !== handledRecognitionDrawToken) startTargetRecognitionDrawing()
    if (activityState.selectionMode) startActivityRegionDrawing()
  })
}

function syncActivityMapHighlights() {
  if (!map) return
  entityTargets.filter((target) => ['电子目标', '雷达目标', '通信目标', '军用飞机'].includes(target.category)).forEach(({ id }) => {
    const element = markers.get(id)?.element
    element?.classList.remove('activity-highlight', 'activity-focused')
  })
  if (!activityState.active || ['airport', 'network'].includes(comprehensiveState.dimension)) return
  const ids = ['activity', 'region', 'track'].includes(comprehensiveState.dimension) ? [...new Set(timeMapSessions.value.map((session) => session.targetId))] : analysisMapTargetIds.value
  ids.forEach((id) => {
    if (id === alertReplayTargetId) return
    const entity = entityTargets.find((item) => item.id === id)
    if (!entity) return
    ensureEntityMarker(entity)
    const element = markers.get(id)?.element
    element?.classList.add('activity-highlight')
    element?.classList.toggle('activity-focused', id === activityState.focusedTargetId)
  })
}

function stopActivityRegionDrawing(clearRectangle = false) {
  if (activityMouseTool && activityDrawHandler) activityMouseTool.off('draw', activityDrawHandler)
  activityDrawHandler = null
  activityMouseTool?.close(clearRectangle)
  if (clearRectangle && activityRegionRectangle && map) map.remove(activityRegionRectangle)
  if (clearRectangle) activityRegionRectangle = null
}

function startActivityRegionDrawing() {
  if (!map || !activityMouseTool || !activityState.selectionMode) return
  stopGenericDrawing()
  stopMeasurement()
  stopActivityRegionDrawing(true)
  activityDrawHandler = (event: any) => {
    activityRegionRectangle = event.obj
    const bounds = activityRegionRectangle.getBounds()
    const southWest = bounds.getSouthWest()
    const northEast = bounds.getNorthEast()
    completeActivityRegionSelection({ west: Number(southWest.getLng()), south: Number(southWest.getLat()), east: Number(northEast.getLng()), north: Number(northEast.getLat()) })
    stopActivityRegionDrawing(false)
  }
  activityMouseTool.on('draw', activityDrawHandler)
  activityMouseTool.rectangle({ strokeColor: '#5dd0bd', strokeWeight: 2, strokeOpacity: 1, strokeStyle: 'dashed', fillColor: '#5dd0bd', fillOpacity: 0.12, cursor: 'crosshair', zIndex: 58 })
}

function syncActivitySelectedBounds() {
  const AMap = window.AMap
  if (!AMap || !map) return
  if (activityRegionRectangle) map.remove(activityRegionRectangle)
  activityRegionRectangle = null
  const bounds = activityState.selectedBounds
  if (!activityState.active || !bounds || activityState.selectionMode) return
  activityRegionRectangle = new AMap.Rectangle({
    bounds: new AMap.Bounds([bounds.west, bounds.south], [bounds.east, bounds.north]),
    strokeColor: '#5dd0bd', strokeWeight: 2, strokeStyle: 'dashed', fillColor: '#5dd0bd', fillOpacity: .12, zIndex: 58
  })
  activityRegionRectangle.setMap(map)
}

function updateRecognitionActionPosition() {
  if (!map || !targetRecognitionState.selectedBounds || targetRecognitionState.status === '框选中') return
  const mapContainer = document.getElementById('amap-container')
  const northWestPixel = map.lngLatToContainer([targetRecognitionState.selectedBounds.west, targetRecognitionState.selectedBounds.north])
  const southEastPixel = map.lngLatToContainer([targetRecognitionState.selectedBounds.east, targetRecognitionState.selectedBounds.south])
  const pixel = map.lngLatToContainer([targetRecognitionState.selectedBounds.east, targetRecognitionState.selectedBounds.north])
  const width = mapContainer?.clientWidth ?? 900
  const height = mapContainer?.clientHeight ?? 600
  const actionWidth = targetRecognitionState.status === '识别中' ? Math.min(420, width - 88) : 330
  const minimumLeft = width <= 760 ? 66 : 76
  const maximumLeft = Math.max(minimumLeft, width - actionWidth - 12)
  const scanLeft = Math.min(northWestPixel.getX(), southEastPixel.getX())
  const scanTop = Math.min(northWestPixel.getY(), southEastPixel.getY())
  recognitionScanStyle.value = {
    left: `${scanLeft}px`,
    top: `${scanTop}px`,
    width: `${Math.max(12, Math.abs(southEastPixel.getX() - northWestPixel.getX()))}px`,
    height: `${Math.max(12, Math.abs(southEastPixel.getY() - northWestPixel.getY()))}px`
  }
  recognitionActionStyle.value = {
    left: `${Math.max(minimumLeft, Math.min(maximumLeft, pixel.getX() + 12))}px`,
    top: `${Math.max(58, Math.min(height - 128, pixel.getY() - 8))}px`
  }
}

function clearRecognitionDraft() {
  if (recognitionMouseTool && recognitionDrawHandler) recognitionMouseTool.off('draw', recognitionDrawHandler)
  recognitionDrawHandler = null
  recognitionMouseTool?.close(true)
  if (draftRecognitionRectangle && map) map.remove(draftRecognitionRectangle)
  draftRecognitionRectangle = null
  recognitionActionStyle.value = { left: '50%', top: '70px', transform: 'translateX(-50%)' }
}

function startTargetRecognitionDrawing() {
  const AMap = window.AMap
  if (!AMap || !map || !recognitionMouseTool || targetRecognitionState.status !== '框选中') return
  handledRecognitionDrawToken = targetRecognitionState.drawToken
  stopGenericDrawing()
  stopMeasurement()
  clearRecognitionDraft()
  recognitionMapOverlays.forEach((overlays) => overlays.forEach(({ rectangle, labelMarker }) => {
    rectangle.hide()
    labelMarker.hide()
  }))
  recognitionDrawHandler = (event: any) => {
    draftRecognitionRectangle = event.obj
    const bounds = draftRecognitionRectangle.getBounds()
    const southWest = bounds.getSouthWest()
    const northEast = bounds.getNorthEast()
    completeTargetRecognitionSelection({
      west: Number(southWest.getLng()),
      south: Number(southWest.getLat()),
      east: Number(northEast.getLng()),
      north: Number(northEast.getLat())
    }, Number(map.getZoom()) || gisZoomLevel.value)
    recognitionMouseTool.off('draw', recognitionDrawHandler)
    recognitionDrawHandler = null
    recognitionMouseTool.close(false)
    updateRecognitionActionPosition()
  }
  recognitionMouseTool.on('draw', recognitionDrawHandler)
  recognitionMouseTool.rectangle({
    strokeColor: '#45b8ff',
    strokeWeight: 2,
    strokeOpacity: 1,
    strokeStyle: 'dashed',
    fillColor: '#198fd5',
    fillOpacity: 0.16,
    cursor: 'crosshair',
    zIndex: 56
  })
}

function cancelRecognitionFromMap() {
  cancelTargetRecognitionSelection()
}

function cancelRunningRecognitionFromMap() {
  cancelRunningTargetRecognition()
}

function formatRecognitionElapsed(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
}

async function startRecognitionFromMap() {
  await runTargetRecognition()
  clearRecognitionDraft()
  syncRecognizedTargetMarkers()
  syncRecognitionMapOverlays()
}

function recognitionTypeKey(type: RecognitionDetection['type']) {
  if (type === '军舰') return 'warship'
  return 'military'
}

function recognitionTypeColor(type: RecognitionDetection['type']) {
  if (type === '军舰') return warshipSymbolColor
  return militaryAircraftSymbolColor
}

function createRecognitionLabel(detection: RecognitionDetection) {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = `recognition-map-label type-${recognitionTypeKey(detection.type)}`
  const type = document.createElement('span')
  const name = document.createElement('strong')
  const confidence = document.createElement('small')
  type.textContent = detection.type
  name.textContent = detection.model
  confidence.textContent = `${Math.round(detection.confidence * 100)}%`
  element.title = `${detection.name} · ${detection.model}`
  element.append(type, name, confidence)
  element.addEventListener('click', (event) => {
    event.stopPropagation()
    if (detection.type === '军舰') selectShip(detection.targetId)
    else selectEntity(detection.targetId)
  })
  return element
}

function createRecognitionMapOverlays(card: RecognitionImageCard) {
  const AMap = window.AMap
  if (!AMap || !map) return []
  return card.detections.map((detection) => {
    const color = recognitionTypeColor(detection.type)
    const rectangle = new AMap.Rectangle({
      bounds: new AMap.Bounds(
        [detection.bounds.west, detection.bounds.south],
        [detection.bounds.east, detection.bounds.north]
      ),
      strokeColor: color,
      strokeWeight: 2,
      strokeOpacity: 0.96,
      fillColor: color,
      fillOpacity: 0.09,
      zIndex: 58
    })
    const labelMarker = new AMap.Marker({
      position: [detection.bounds.west, detection.bounds.north],
      content: createRecognitionLabel(detection),
      anchor: 'bottom-left',
      offset: new AMap.Pixel(0, -4),
      zIndex: 59
    })
    rectangle.setMap(map)
    labelMarker.setMap(map)
    return { rectangle, labelMarker }
  })
}

function removeRecognitionMapOverlaySet(overlays: RecognitionMapOverlay[]) {
  overlays.forEach(({ rectangle, labelMarker }) => {
    map?.remove(rectangle)
    map?.remove(labelMarker)
  })
}

function syncRecognitionMapOverlays() {
  if (!map) return
  const currentCardIds = new Set(targetRecognitionState.cards.map((card) => card.id))
  recognitionMapOverlays.forEach((overlays, cardId) => {
    if (currentCardIds.has(cardId)) return
    removeRecognitionMapOverlaySet(overlays)
    recognitionMapOverlays.delete(cardId)
  })
  const visibleCardId = mapToolState.activeTool === '目标识别' ? targetRecognitionState.activeCardId : ''
  const activeCard = targetRecognitionState.cards.find((card) => card.id === visibleCardId)
  if (activeCard && !recognitionMapOverlays.has(activeCard.id)) {
    recognitionMapOverlays.set(activeCard.id, createRecognitionMapOverlays(activeCard))
  }
  recognitionMapOverlays.forEach((overlays, cardId) => {
    overlays.forEach(({ rectangle, labelMarker }) => {
      if (cardId === visibleCardId) {
        rectangle.show()
        labelMarker.show()
      } else {
        rectangle.hide()
        labelMarker.hide()
      }
    })
  })
}

function focusActiveRecognitionCard() {
  if (!map) return
  const card = targetRecognitionState.cards.find((item) => item.id === targetRecognitionState.activeCardId)
  if (!card) return
  const longitude = (card.bounds.west + card.bounds.east) / 2
  const latitude = (card.bounds.south + card.bounds.north) / 2
  const zoom = Math.max(3, Math.min(18, card.zoom))
  map.setZoomAndCenter(zoom, [longitude, latitude])
  gisZoomLevel.value = Math.round(zoom)
  scheduleGlobalTargetRender()
}

function clearAssistantMapResults() {
  assistantMapOverlays.splice(0).forEach((overlay) => map?.remove(overlay))
  assistantNewsEventBubbles.clear()
  markers.forEach(({ element }) => element.classList.remove('assistant-highlight'))
  shipMarkers.forEach(({ element }) => element.classList.remove('assistant-highlight'))
  militaryBaseMarkers.forEach(({ element }) => element.classList.remove('assistant-highlight'))
  portMarkers.forEach(({ element }) => element.classList.remove('assistant-highlight'))
  newsEventMarkers.forEach(({ element }) => element.classList.remove('assistant-highlight'))
}

function assistantEventColor(level: '提示' | '关注' | '异常') {
  if (level === '异常') return '#ff7183'
  if (level === '关注') return '#f4c44f'
  return '#4da8ff'
}

function createAssistantEventMarker(point: { longitude: number; latitude: number; label: string; level: '提示' | '关注' | '异常' }) {
  const AMap = window.AMap
  if (!AMap || !map) return null
  const color = assistantEventColor(point.level)
  const element = document.createElement('div')
  element.className = 'assistant-event-map-marker'
  element.style.setProperty('--event-color', color)
  element.innerHTML = `<i></i><span>${point.label}</span>`
  const marker = new AMap.Marker({ position: [point.longitude, point.latitude], content: element, anchor: 'center', zIndex: 82 })
  marker.setMap(map)
  return marker
}

function createAssistantNewsEventBubble(eventId: string, index: number) {
  const AMap = window.AMap
  const event = newsEventTargets.find((item) => item.id === eventId)
  if (!AMap || !map || !event) return
  const targetPosition: Coordinate = [event.longitude, event.latitude]
  const targetPixel = map.lngLatToContainer(targetPosition)
  const columnOffset = index % 2 === 0 ? -112 : 112
  const rowOffset = -92 - Math.floor(index / 2) * 26
  const bubblePosition = map.containerToLngLat(new AMap.Pixel(targetPixel.getX() + columnOffset, targetPixel.getY() + rowOffset))
  const bubble = document.createElement('article')
  bubble.className = 'news-event-map-bubble'
  bubble.innerHTML = `<img src="${event.thumbnail}" alt="${event.name}"><span><time>${event.occurredAt}</time><strong>${event.name}</strong><small>${event.region}</small></span><button type="button" aria-label="关闭事件气泡">×</button>`
  const bubbleMarker = new AMap.Marker({ position: bubblePosition, content: bubble, anchor: 'bottom-center', draggable: true, zIndex: 96 })
  const connector = createBubbleConnector([targetPosition, bubblePosition])
  bubbleMarker.setMap(map)
  bubble.addEventListener('click', () => {
    clearEntitySelection()
    selectNewsEvent(event.id)
  })
  bubble.querySelector('button')?.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation()
    map?.remove(bubbleMarker)
    if (connector) map?.remove(connector)
    assistantNewsEventBubbles.delete(event.id)
  })
  bubbleMarker.on('dragging', () => connector?.setPath([targetPosition, bubbleMarker.getPosition()]))
  bubbleMarker.on('dragend', () => connector?.setPath([targetPosition, bubbleMarker.getPosition()]))
  assistantNewsEventBubbles.set(event.id, { marker: bubbleMarker, connector })
  assistantMapOverlays.push(bubbleMarker)
  if (connector) assistantMapOverlays.push(connector)
}

function applyAssistantMapCommand() {
  const alert = smartAssistantState.activePlanId === 'activity-discovery' ? findAlert(smartAssistantState.sourceAlertId) : null
  if (alert) {
    renderAlertMap(alert, activityState.selectedHour, true)
    return
  }
  const command = smartAssistantState.mapCommand
  if (command) renderAnalysisMapCommand(command)
}

function applyAlertMapCommand() {
  const alert = mapAlert.value
  if (!alert) return
  renderAlertMap(alert, mapAlertHour.value, true)
}

function focusComprehensiveMap() {
  if (!map || activeBottomTab.value?.kind !== 'activity' || !comprehensiveState.mapLinked) return
  if(comprehensiveState.dimension==='region' && selectedRegionHotspot.value) {
    const hotspot=selectedRegionHotspot.value
    const polygon=regionHotspotOverlays.find(overlay=>overlay.getExtData?.()?.hotspotId===hotspot.id)
    if(polygon) {
      const container=map.getContainer(),horizontal=Math.min(420,Math.round(container.clientWidth*.24)),bottom=Math.min(visibleBottomPanelHeight.value+60,Math.round(container.clientHeight*.65))
      map.setFitView([polygon],false,[70,horizontal,bottom,horizontal],12)
    } else {
      const cells=hotspot.cells,span=Math.max(Math.max(...cells.map(c=>c.bounds.east))-Math.min(...cells.map(c=>c.bounds.west)),Math.max(...cells.map(c=>c.bounds.north))-Math.min(...cells.map(c=>c.bounds.south)))
      map.setZoomAndCenter(span<.15?12:span<.4?10:9,hotspot.center)
    }
    return
  }
  if ((timeMapSessions.value.length || comprehensiveState.dimension === 'airport') && timeTrackOverlays.length) {
    const container = map.getContainer()
    const horizontal = Math.min(420, Math.round(container.clientWidth * .24))
    const bottom = Math.min(visibleBottomPanelHeight.value + 60, Math.round(container.clientHeight * .65))
    map.setFitView(timeTrackOverlays, false, [70, horizontal, bottom, horizontal], 10)
    return
  }
  if (comprehensiveState.dimension === 'network') {
    if (!networkMapSelection.value?.members.length || !networkMapOverlays.length) return
    const container = map.getContainer()
    const horizontal = Math.min(420, Math.round(container.clientWidth * .24))
    const bottom = Math.min(visibleBottomPanelHeight.value + 60, Math.round(container.clientHeight * .65))
    map.setFitView(networkMapOverlays, false, [70, horizontal, bottom, horizontal], 10)
    return
  }
  if (communicationMapTracks.value.length && communicationTrackOverlays.length) {
    const container = map.getContainer()
    const horizontal = Math.min(420, Math.round(container.clientWidth * .24))
    const bottom = Math.min(visibleBottomPanelHeight.value + 60, Math.round(container.clientHeight * .65))
    map.setFitView(communicationTrackOverlays, false, [70, horizontal, bottom, horizontal], 10)
    return
  }
  if (radarMapTrack.value.length) {
    const container = map.getContainer()
    const horizontal = Math.min(420, Math.round(container.clientWidth * .24))
    const bottom = Math.min(visibleBottomPanelHeight.value + 60, Math.round(container.clientHeight * .65))
    map.setFitView(radarTrackOverlays, false, [70, horizontal, bottom, horizontal], 10)
    return
  }
  const selected = analysisTargets.value.find((target) => target.id === comprehensiveState.targetId)
  if (selected) {
    map.setZoomAndCenter(10, [selected.longitude, selected.latitude])
    return
  }
  const bounds = analysisBounds.value
  if (!bounds) return
  const span = Math.max(bounds.east - bounds.west, bounds.north - bounds.south)
  const zoom = span <= .25 ? 11 : span <= .7 ? 10 : span <= 1.5 ? 9 : 7
  map.setZoomAndCenter(zoom, [(bounds.west + bounds.east) / 2, (bounds.south + bounds.north) / 2])
}

function clearNetworkMap() { networkMapOverlays.splice(0).forEach(overlay => map?.remove(overlay)) }
function renderNetworkMap() {
  clearNetworkMap()
  const AMap = window.AMap, selection = networkMapSelection.value
  if (!AMap || !map || !selection) return
  const add = (overlay: any) => { overlay.setMap(map); networkMapOverlays.push(overlay) }
  const color = networkCatalog.find(n => n.networkNo === selection.record.networkNo)?.color ?? '#4da8ff'
  const members = selection.members
  if (selection.connections) members.forEach((a, index) => members.slice(index + 1).forEach(b => {
    if (regionDistance(a.position, b.position) < .01) return
    add(new AMap.Polyline({ path: [a.position, b.position], strokeColor: color, strokeWeight: 1.5, strokeStyle: 'dashed', strokeOpacity: .65, showDir: false, zIndex: 45 }))
  }))
  members.forEach((member, index) => {
    if (member.track.length > 1) add(new AMap.Polyline({ path: member.track.map(p => p.position), strokeColor: color, strokeWeight: 2, strokeOpacity: .35, showDir: false, zIndex: 44 }))
    const content = document.createElement('button')
    content.type = 'button'; content.className = `network-member-map-control ${index % 2 ? 'right' : 'left'}`
    content.style.setProperty('--network-color', color)
    content.setAttribute('aria-label', `${member.no}，${selection.record.networkNo}同网观测，${activityDateText(selection.record.hour)}`)
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    icon.setAttribute('viewBox', '0 0 24 24'); path.setAttribute('d', mdiAccessPoint); icon.append(path)
    const label = document.createElement('span'), title = document.createElement('strong'), clock = document.createElement('small'), fusion = document.createElement('small')
    title.textContent = `${member.no} · ${selection.record.networkNo}`
    clock.textContent = `${activityDateText(selection.record.hour)} · ${member.interpolated ? '轨迹插值关联' : '观测点关联'}`
    fusion.textContent = `关联${entityTargets.find(t => t.id === member.fusionTargetId)?.name ?? '融合目标待确认'}`
    label.append(title, clock, fusion); content.append(icon, label)
    content.addEventListener('click', event => { event.stopPropagation(); selectEntity(member.targetId) })
    add(new AMap.Marker({ position: member.position, content, anchor: 'center', zIndex: 89 }))
  })
}

function clearCommunicationTrackMap() { communicationTrackOverlays.splice(0).forEach(overlay => map?.remove(overlay)) }
function renderCommunicationTrackMap() {
  clearCommunicationTrackMap()
  const AMap = window.AMap
  if (!AMap || !map || !communicationMapTracks.value.length) return
  const add = (overlay: any) => { overlay.setMap(map); communicationTrackOverlays.push(overlay) }
  communicationMapTracks.value.forEach(run => {
    const color = communicationSignalColors[run.record.signal] ?? '#56cabb'
    add(new AMap.Polyline({ path: run.points.map(p => p.position), strokeColor: color, strokeWeight: 7, strokeOpacity: .12, zIndex: 46 }))
    add(new AMap.Polyline({ path: run.points.map(p => p.position), strokeColor: color, strokeWeight: 3, strokeOpacity: .95, showDir: true, zIndex: 47 }))
  })
  communicationMapChanges.value.forEach((change, index) => {
    if (!change.point) return
    const content = document.createElement('button')
    content.type = 'button'; content.className = `radar-mode-map-control ${index % 2 ? 'right' : 'left'}`
    content.style.setProperty('--radar-mode-color', communicationSignalColors[change.after.signal] ?? '#56cabb')
    content.setAttribute('aria-label', `${change.label}，${activityDateText(change.hour)}`)
    const dot = document.createElement('i'), label = document.createElement('span'), title = document.createElement('strong'), time = document.createElement('small')
    label.className = 'radar-mode-map-label'; title.textContent = change.after.signal
    time.textContent = `${change.point.interpolated ? '轨迹插值关联' : '信号切换'} · ${activityDateText(change.hour)}`
    label.append(title, time); content.append(dot, label)
    content.addEventListener('click', event => { event.stopPropagation(); selectCommunicationRecords([change.before.id, change.after.id], change.label, change.hour) })
    add(new AMap.Marker({ position: change.point.position, content, anchor: 'center', zIndex: 89 }))
  })
}

function clearRadarTrackMap() {
  radarTrackOverlays.splice(0).forEach((overlay) => map?.remove(overlay))
}

function clearRegionHeatMap() {
  regionHeatLayer?.hide()
  regionHotspotOverlays.splice(0).forEach(overlay => map?.remove(overlay))
}

function renderRegionHeatMap() {
  clearRegionHeatMap()
  const AMap=window.AMap
  if(!map || !AMap || !regionHeatVisible.value)return
  regionHotspots.value.forEach(hotspot=>{
    const selected=selectedRegionHotspot.value?.id===hotspot.id
    const color=selected ? '#ffd782' : '#e9b96b'
    const polygon=new AMap.Polygon({path:hotspot.rings,strokeColor:color,strokeWeight:selected?2.5:1.5,strokeStyle:'dashed',fillColor:color,fillOpacity:selected?.12:.025,zIndex:48,bubble:false,cursor:'pointer',extData:{hotspotId:hotspot.id}})
    polygon.on('click',()=>selectRegionHotspot(hotspot.id));polygon.setMap(map);regionHotspotOverlays.push(polygon)
    const content=document.createElement('button');content.type='button';content.className=`region-hotspot-map-label${selected?' selected':''}`;content.textContent=hotspot.name;content.addEventListener('click',event=>{event.stopPropagation();selectRegionHotspot(hotspot.id)})
    const label=new AMap.Marker({position:hotspot.center,content,anchor:'bottom-center',offset:new AMap.Pixel(0,-7),zIndex:80});label.setMap(map);regionHotspotOverlays.push(label)
  })
  if(!regionHeatCells.value.length) {regionHeatStatus.value='idle';return}
  if(!AMap.HeatMap) {
    if(heatPluginLoading || regionHeatStatus.value==='failed')return
    heatPluginLoading=true;regionHeatStatus.value='loading'
    const generation=++heatPluginGeneration
    heatPluginTimer=window.setTimeout(()=>{if(generation===heatPluginGeneration){heatPluginLoading=false;regionHeatStatus.value='failed'}},12000)
    try { AMap.plugin(['AMap.HeatMap'],()=>{
      if(generation!==heatPluginGeneration || !map)return
      if(heatPluginTimer!==null)window.clearTimeout(heatPluginTimer);heatPluginTimer=null;heatPluginLoading=false
      if(!AMap.HeatMap){regionHeatStatus.value='failed';return}
      regionHeatStatus.value='ready';renderRegionHeatMap()
    }) } catch {heatPluginLoading=false;regionHeatStatus.value='failed'}
    return
  }
  try {
    if(!regionHeatLayer)regionHeatLayer=new AMap.HeatMap(map,{radius:24,opacity:[0,.65],zIndex:39,gradient:{.15:'#2868b5',.35:'#2bacc2',.55:'#55cf9f',.75:'#e8cf66',1:'#ec647a'}})
    const cell=regionHeatCells.value[0], a=map.lngLatToContainer([cell.bounds.west,cell.center[1]]),b=map.lngLatToContainer([cell.bounds.east,cell.center[1]])
    regionHeatLayer.setOptions({radius:Math.max(10,Math.min(70,Math.abs(b.getX()-a.getX())*1.4))})
    regionHeatLayer.setDataSet({data:regionHeatCells.value.map(cell=>({lng:cell.center[0],lat:cell.center[1],count:cell.value})),max:Math.max(1,heatMaximum.value)})
    regionHeatLayer.show();regionHeatStatus.value='ready'
  }catch {regionHeatLayer?.hide();regionHeatStatus.value='failed'}
}

function clearObservationRegionMap() {
  observationRegionOverlays.splice(0).forEach(overlay => map?.remove(overlay))
}

function syncObservationRegionMap() {
  clearObservationRegionMap()
  const AMap = window.AMap
  if (!AMap || !map) return
  const regionAnalysis = activeBottomTab.value?.kind === 'activity' && comprehensiveState.dimension === 'region' && comprehensiveState.mapLinked
  // 手动框选区域仍显示用户实际画出的范围；查询外包框不作为观察分区。
  const bounds = regionAnalysis ? comprehensiveState.scope === 'selection' ? null : analysisBounds.value : smartAssistantState.mapCommand?.bounds
  if (!bounds) return
  observationRegionsInBounds(bounds).filter(region => !mapAlert.value || region.id !== 'figuig-restricted').forEach(region => {
    const polygon = new AMap.Polygon({ path: region.path, strokeColor: region.color, strokeWeight: 2, strokeOpacity: .9, strokeStyle: 'dashed', fillColor: region.color, fillOpacity: regionHeatVisible.value ? .015 : .07, zIndex: 40, bubble: true })
    const content = document.createElement('div'); content.className = 'observation-region-map-label'; content.style.setProperty('--region-color', region.color)
    const dot = document.createElement('i'), name = document.createElement('span'); name.textContent = region.name; content.append(dot, name)
    const label = new AMap.Marker({ position: region.label, content, anchor: 'bottom-center', offset: new AMap.Pixel(0, -8), zIndex: 43, bubble: true })
    ;[polygon, label].forEach(overlay => { overlay.setMap(map); observationRegionOverlays.push(overlay) })
  })
}

function clearTimeTrackMap() {
  timeTrackOverlays.splice(0).forEach((overlay) => map?.remove(overlay))
}

function renderTimeTrackMap() {
  clearTimeTrackMap()
  const AMap = window.AMap
  if (!AMap || !map) return
  if (comprehensiveState.dimension === 'airport' && activeBottomTab.value?.kind === 'activity' && comprehensiveState.mapLinked) { renderAirportMap(); return }
  if (!timeMapSessions.value.length) return
  if (comprehensiveState.dimension === 'track') { renderTrajectoryMap(); return }
  const colors = ['#62c5f5', '#56cabb', '#bd79d7', '#e8bb64']
  timeMapSessions.value.forEach((session, sessionIndex) => {
    const color = colors[sessionIndex % colors.length]
    const runs: { hour: number; position: TargetCoordinate }[][] = []
    const visiblePoints: { hour: number; position: TargetCoordinate }[] = session.visiblePoints
    if ('visibleRuns' in session && Array.isArray(session.visibleRuns)) runs.push(...session.visibleRuns)
    else session.points.forEach((point, index) => {
      if (!visiblePoints.includes(point)) return
      const previous = session.points[index - 1]
      if (!previous || !visiblePoints.includes(previous) || !runs.length) runs.push([point])
      else runs[runs.length - 1].push(point)
    })
    runs.forEach((run) => {
      if (run.length > 1) {
        const line = new AMap.Polyline({ path: run.map((point) => point.position), strokeColor: color, strokeWeight: 3, strokeOpacity: .9, showDir: true, zIndex: 44 })
        line.setMap(map)
        timeTrackOverlays.push(line)
      }
      const start = new AMap.CircleMarker({ center: run[0].position, radius: 5, strokeColor: '#e5f6ff', strokeWeight: 1, fillColor: comprehensiveState.dimension === 'region' ? '#3f9df3' : color, fillOpacity: 1, zIndex: 45 })
      start.setMap(map)
      timeTrackOverlays.push(start)
      if (run.length > 1) {
        const end = new AMap.CircleMarker({ center: run[run.length - 1].position, radius: 4, strokeColor: '#e5f6ff', strokeWeight: 1, fillColor: comprehensiveState.dimension === 'region' ? '#ee647c' : '#0f2636', fillOpacity: 1, zIndex: 45 })
        end.setMap(map)
        timeTrackOverlays.push(end)
      }
    })
  })
}

function renderAirportMap() {
  const AMap = window.AMap
  if (!AMap || !map) return
  const add = (overlay: any) => { overlay.setMap(map); timeTrackOverlays.push(overlay) }
  scopedAirports.value.filter((a) => !comprehensiveState.airportId || a.id === comprehensiveState.airportId).forEach((airport) => {
    add(new AMap.Circle({ center: [airport.longitude, airport.latitude], radius: 35000, strokeColor: '#5aa9df', strokeWeight: 1, strokeStyle: 'dashed', fillColor: '#267bad', fillOpacity: .035, zIndex: 40 }))
    const content = document.createElement('button'); content.type = 'button'; content.className = 'trajectory-map-control'
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '22'); svg.setAttribute('height', '22'); svg.style.fill = '#7ecbfa'; path.setAttribute('d', mdiAirplaneTakeoff); svg.append(path)
    const label = document.createElement('span'), title = document.createElement('strong'), note = document.createElement('small')
    title.textContent = airport.name; note.textContent = '机场周边观察区 · 35千米'; label.append(title, note); content.append(svg, label)
    content.addEventListener('click', (event) => { event.stopPropagation(); chooseAirport(airport.id) })
    add(new AMap.Marker({ position: [airport.longitude, airport.latitude], content, anchor: 'center', zIndex: 87 }))
  })
  const view = comprehensiveState.airportMapView
  const color = view === 'adsb' ? '#56cabb' : view === 'departure' ? '#69ceff' : view === 'arrival' ? '#bd79d7' : '#4da8ff'
  const route = selectedAirportRoute.value
  airportMapTracks.value.forEach((track) => {
    const representative = route ? route.representative.id === track.id : currentAirportRecord.value?.fusionId === track.fusionId
    track.runs.forEach((run) => {
      if (!run.length) return
      if (run.length > 1) {
        const line = new AMap.Polyline({ path: run.map((p) => p.position), strokeColor: color, strokeWeight: representative ? 3 : 1.5, strokeOpacity: representative ? .95 : .18, showDir: representative, zIndex: representative ? 49 : 44 })
        line.on('click', () => { selectAirportRecord(track.fusionId); comprehensiveState.airportMapView = view }); add(line)
      }
      if (!representative) return
      ;[run[0], run[run.length - 1]].forEach((point, index) => {
        const dot = new AMap.CircleMarker({ center: point.position, radius: 4, strokeColor: '#e5f6ff', strokeWeight: 1, fillColor: index ? '#122637' : color, fillOpacity: 1, zIndex: 50 })
        dot.on('click', () => { selectAirportRecord(track.fusionId); comprehensiveState.airportMapView = view }); add(dot)
      })
    })
    if (representative && (view === 'departure' || view === 'arrival')) {
      const point = view === 'departure' ? track.points[track.points.length - 1] : track.points[0]
      const content = document.createElement('div'); content.className = 'trajectory-map-point-info'
      const title = document.createElement('strong'), values = document.createElement('span')
      title.textContent = `${view === 'departure' ? '离开' : '进入'}机场观察区 · ${point.interpolated ? '插值位置' : '观测位置'}`
      values.textContent = `${activityDateText(point.hour)} · ${point.altitude?.toFixed(0) ?? '未知'}米 · ${point.speed?.toFixed(0) ?? '未知'}千米/时`
      content.append(title, values); add(new AMap.Marker({ position: point.position, content, anchor: 'bottom-left', offset: new AMap.Pixel(10, -12), zIndex: 85 }))
    }
  })
}

function renderTrajectoryMap() {
  const AMap = window.AMap
  if (!AMap || !map) return
  const add = (overlay: any) => { overlay.setMap(map); timeTrackOverlays.push(overlay) }
  const selected = currentTrajectory.value
  trajectoryMapRecords.value.forEach((record) => {
    record.runs.forEach((run) => {
      if (run.length < 2) return
      const active = selected?.id === record.id
      const line = new AMap.Polyline({ path: run.map((p) => p.position), strokeColor: active ? '#69ceff' : '#459efa', strokeWeight: active ? 3 : 1.5, strokeOpacity: active ? .98 : .25, showDir: active, zIndex: active ? 49 : 44 })
      line.on('click', (event: any) => {
        const position: Coordinate = [event.lnglat.getLng(), event.lnglat.getLat()]
        const closest = run.reduce((best, p) => regionDistance(p.position, position) < regionDistance(best.position, position) ? p : best)
        selectTrackPoint(record.id, closest.hour)
      })
      add(line)
    })
  })
  const route = comprehensiveState.trackRouteId ? selectedRoute.value : null
  if (route) route.representative.runs.forEach((run) => add(new AMap.Polyline({ path: run.map((p) => p.position), strokeColor: '#56cabb', strokeWeight: 5, strokeOpacity: .85, showDir: true, zIndex: 48 })))
  if (!selected) return
  const stride = Math.max(1, Math.ceil(selected.points.length / 70))
  selected.points.filter((_, i) => i % stride === 0).forEach((p) => {
    const dot = new AMap.CircleMarker({ center: p.position, radius: 3, strokeColor: '#e5f6ff', strokeWeight: 1, fillColor: '#459efa', fillOpacity: .95, zIndex: 50 })
    dot.on('click', () => selectTrackPoint(selected.id, p.hour)); add(dot)
  })
  const candidates = [
    { name: '观测起点', point: selected.points[0] },
    ...selected.changes.filter((c) => c.name === '中断后恢复' || !c.name.includes('转向') || c.name.includes('爬升') || c.name.includes('下降')).slice(0, 7).map((c) => ({ name: c.name, point: c.point })),
    { name: '观测终点', point: selected.points[selected.points.length - 1] }
  ]
  const controls: typeof candidates = []
  candidates.forEach((control) => {
    const nearby = controls.find((item) => regionDistance(item.point.position, control.point.position) < 3)
    if (!nearby) controls.push(control)
    else if (control.name === '观测终点') nearby.name = nearby.name === '观测起点' ? '观测起止位置' : nearby.name
  })
  controls.forEach((control, i) => {
    const content = document.createElement('button'); content.type = 'button'; content.className = `trajectory-map-control ${i % 2 ? 'lower' : ''}`
    const dot = document.createElement('i'), label = document.createElement('span'), title = document.createElement('strong'), time = document.createElement('small')
    title.textContent = control.name; time.textContent = activityDateText(control.point.hour).split(' ')[1]; label.append(title, time); content.append(dot, label)
    content.addEventListener('click', (event) => { event.stopPropagation(); selectTrackPoint(selected.id, control.point.hour) })
    add(new AMap.Marker({ position: control.point.position, content, anchor: 'center', zIndex: 86 }))
  })
  const point = currentTrackPoint.value
  if (point) {
    add(new AMap.CircleMarker({ center: point.position, radius: 7, strokeColor: '#e8bb64', strokeWeight: 2, fillColor: '#102637', fillOpacity: 1, zIndex: 90 }))
    const content = document.createElement('div'); content.className = 'trajectory-map-point-info'
    const time = document.createElement('strong'), values = document.createElement('span')
    time.textContent = activityDateText(point.hour)
    values.textContent = `高度${point.altitude === null ? '未知' : `${Math.round(point.altitude)}米`} · 速度${point.speed === null ? '未知' : `${Math.round(point.speed)}千米/时`} · 航向${point.heading === null ? '未知' : `${Math.round(point.heading)}°`}`
    content.append(time, values); add(new AMap.Marker({ position: point.position, content, anchor: 'bottom-left', offset: new AMap.Pixel(12, -16), zIndex: 92 }))
  }
}

function radarPointTime(hour: number) {
  return activityDateText(hour)
}

function renderRadarTrackMap() {
  clearRadarTrackMap()
  const AMap = window.AMap
  if (!AMap || !map || !radarMapTrack.value.length) return
  const points = radarMapTrack.value
  const add = (overlay: any) => { overlay.setMap(map); radarTrackOverlays.push(overlay) }
  const segments: typeof points[] = []
  points.forEach((point) => {
    if (point.breakBefore || !segments.length) segments.push([point])
    else segments[segments.length - 1].push(point)
  })
  const modeColor = (mode: string) => radarModeColors[mode] ?? '#f4c44f'
  segments.forEach((segment) => {
    if (segment.length > 1) {
      const path = segment.map((point) => point.position)
      add(new AMap.Polyline({ path, strokeColor: '#f4c44f', strokeWeight: 9, strokeOpacity: .12, lineJoin: 'round', zIndex: 46 }))
      add(new AMap.Polyline({ path, strokeColor: '#f4c44f', strokeWeight: 3, strokeOpacity: .92, showDir: true, lineJoin: 'round', zIndex: 47 }))
      segment.slice(0, -1).forEach((point, index) => {
        if (point.mode === '搜索模式') return
        add(new AMap.Polyline({ path: [point.position, segment[index + 1].position], strokeColor: modeColor(point.mode), strokeWeight: 3, strokeOpacity: 1, zIndex: 48 }))
      })
    }
    segment.forEach((point) => add(new AMap.CircleMarker({ center: point.position, radius: 2.5, strokeColor: '#e5f5ff', strokeWeight: 1, fillColor: modeColor(point.mode), fillOpacity: 1, zIndex: 49 })))
  })
  let labelIndex = 0
  points.forEach((point, index) => {
    const previous = points[index - 1]
    const sourcePrevious = [...radarObservationTrack].reverse().find((record) => record.targetId === point.targetId && record.hour < point.hour)
    const isStart = point.breakBefore || !previous
    const isSwitch = !isStart && previous.mode !== point.mode
    if (!isStart && !isSwitch) return
    const continued = isStart && sourcePrevious?.segment === point.segment
    const context = point.interpolated ? '观测边界 · 插值位置' : isSwitch ? '模式切换' : continued ? '观测起点' : sourcePrevious ? '恢复观测' : '首次观测'
    const side = labelIndex++ % 2 === 0 ? 'left' : 'right'
    const content = document.createElement('button')
    content.type = 'button'
    content.className = `radar-mode-map-control ${side}`
    content.style.setProperty('--radar-mode-color', modeColor(point.mode))
    content.setAttribute('aria-label', `${point.mode}，${context}，${radarPointTime(point.hour)}`)
    const dot = document.createElement('i')
    const label = document.createElement('span')
    label.className = 'radar-mode-map-label'
    const title = document.createElement('strong')
    title.textContent = point.mode
    const time = document.createElement('small')
    time.textContent = `${context} · ${radarPointTime(point.hour)}`
    label.append(title, time)
    content.append(dot, label)
    content.addEventListener('click', async (event) => {
      event.stopPropagation()
      selectRadarMoment(point.targetId, point.hour)
      await nextTick()
      map?.panTo(point.position, 300)
    })
    add(new AMap.Marker({ position: point.position, content, anchor: 'center', zIndex: 89 }))
  })
  const last = points[points.length - 1]
  const target = entityTargets.find((item) => item.id === last.targetId)
  const end = document.createElement('div')
  end.className = 'radar-track-map-target'
  end.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mdiRadar}"></path></svg>`
  const name = document.createElement('span')
  name.textContent = `${target?.name ?? '雷达目标'} · 航迹终点`
  end.append(name)
  add(new AMap.Marker({ position: last.position, content: end, anchor: 'center', zIndex: 88 }))
}

function clearAlertMapResults() {
  alertMapOverlays.splice(0).forEach((overlay) => map?.remove(overlay))
  const previousId = alertReplayTargetId
  alertReplayTargetId = ''
  alertReplayPosition = null
  const entity = entityTargets.find((item) => item.id === previousId)
  if (entity) {
    const position = runtimePositions.get(entity.id) ?? [entity.longitude, entity.latitude]
    updateAircraftDynamic(entity.id, { longitude: position[0], latitude: position[1] })
  }
  if (previousId && map) syncLayerVisibility()
}

function renderAlertMap(alert: SituationAlert, hour: number, focus = false) {
  const AMap = window.AMap
  if (!AMap || !map) return
  clearAssistantMapResults()
  clearAlertMapResults()
  alertReplayTargetId = alert.primaryTargetId
  const target = entityTargets.find((item) => item.id === alert.primaryTargetId)
  const observation = alert.observations.find((item) => item.hour === hour)
  alertReplayPosition = observation?.position ?? null
  if (focus) map.setZoomAndCenter(10, alert.center)
  const add = (overlay: any) => { overlay.setMap(map); alertMapOverlays.push(overlay) }
  add(new AMap.Polygon({
    path: alert.path,
    strokeColor: '#ed7183', strokeWeight: 2, strokeOpacity: .95, fillColor: '#d94460', fillOpacity: .08, zIndex: 42
  }))
  const zoneLabel = document.createElement('div')
  zoneLabel.className = 'alert-zone-map-label'
  const title = document.createElement('strong')
  title.textContent = alert.zoneName
  const status = document.createElement('span')
  status.textContent = `${formatActivityTime(activityHours[hour].time, true)} · ${observation ? '目标检出' : '未检出目标'}`
  zoneLabel.append(title, status)
  add(new AMap.Marker({ position: alert.path[1], content: zoneLabel, anchor: 'bottom-left', offset: new AMap.Pixel(0, -8), zIndex: 88 }))
  const segments: SituationAlert['observations'][] = []
  alert.observations.filter((item) => item.hour <= hour).forEach((item) => {
    const segment = segments[segments.length - 1]
    if (!segment || item.hour !== segment[segment.length - 1].hour + 1) segments.push([item])
    else segment.push(item)
  })
  segments.forEach((segment) => {
    if (segment.length > 1) add(new AMap.Polyline({ path: segment.map((item) => item.position), strokeColor: target?.color ?? '#73bce8', strokeWeight: 2.5, strokeOpacity: .85, showDir: true, zIndex: 44 }))
    segment.forEach((item) => add(new AMap.CircleMarker({ center: item.position, radius: 3, strokeColor: '#d5e8f4', strokeWeight: 1, fillColor: target?.color ?? '#73bce8', fillOpacity: .9, zIndex: 45 })))
  })
  if (hour >= alert.triggerHour) {
    const firstPoint = document.createElement('div')
    firstPoint.className = 'alert-first-map-point'
    firstPoint.innerHTML = '<i></i><span>首次发现</span>'
    add(new AMap.Marker({ position: alert.firstPoint, content: firstPoint, anchor: 'center', zIndex: 82 }))
  }
  if (observation && target) {
    const previous = alert.observations.find((item) => item.hour === hour - 1)
    const heading = previous ? pathHeading(previous.position, observation.position) : target.heading
    const element = document.createElement('button')
    element.type = 'button'
    element.className = 'aircraft-map-marker alert-observation-marker'
    element.style.setProperty('--aircraft-color', target.color)
    element.style.setProperty('--aircraft-heading', aircraftRotation(heading))
    element.setAttribute('aria-label', `${target.name}，${formatActivityTime(activityHours[hour].time, true)}观测位置`)
    element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mdiAirplane}"></path></svg><span>E-02 · ${formatActivityTime(activityHours[hour].time)}</span>`
    element.addEventListener('click', () => selectEntity(target.id))
    add(new AMap.Marker({ position: observation.position, content: element, anchor: 'center', zIndex: 90 }))
    updateAircraftDynamic(target.id, { longitude: observation.position[0], latitude: observation.position[1] })
  }
  syncLayerVisibility()
}

function renderAnalysisMapCommand(command: AssistantMapCommand) {
  const AMap = window.AMap
  if (!AMap || !map || !command) return
  clearAssistantMapResults()
  clearAlertMapResults()
  map.setZoomAndCenter(Math.max(3, Math.min(18, command.zoom)), command.center)

  syncObservationRegionMap()
  if (command.circle) {
    const circle = new AMap.Circle({ center: command.circle.center, radius: command.circle.radiusKm * 1000, strokeColor: '#4db6ff', strokeWeight: 2, strokeOpacity: 0.9, strokeStyle: 'dashed', fillColor: '#238bd4', fillOpacity: 0.07, zIndex: 42 })
    circle.setMap(map)
    assistantMapOverlays.push(circle)
  }
  command.regionPolygons?.forEach((region, index) => {
    const color = ['#65b9f3', '#5dd2b1', '#ba96ed', '#e5c478'][index % 4]
    const polygon = new AMap.Polygon({ path: region.path, strokeColor: color, strokeWeight: 1.5, fillColor: color, fillOpacity: .10, zIndex: 41 })
    polygon.setMap(map)
    assistantMapOverlays.push(polygon)
  })

  command.targetIds?.forEach((id) => {
    const entity = entityTargets.find((item) => item.id === id)
    if (entity) {
      ensureEntityMarker(entity)
      markers.get(id)?.element.classList.add('assistant-highlight')
      return
    }
    const ship = shipTargets.find((item) => item.id === id)
    if (!ship) return
    ensureShipMarker(ship)
    shipMarkers.get(id)?.element.classList.add('assistant-highlight')
  })
  command.militaryBaseIds?.forEach((id) => militaryBaseMarkers.get(id)?.element.classList.add('assistant-highlight'))
  command.portIds?.forEach((id) => portMarkers.get(id)?.element.classList.add('assistant-highlight'))
  command.eventIds?.forEach((id) => newsEventMarkers.get(id)?.element.classList.add('assistant-highlight'))

  command.trajectoryIds?.forEach((id) => {
    const target = entityTargets.find((item) => item.id === id) ?? shipTargets.find((item) => item.id === id)
    if (!target?.route || target.route.length < 2) return
    const color = 'targetType' in target ? target.targetType === '军舰' ? warshipSymbolColor : shipSymbolColor : target.color
    const line = new AMap.Polyline({ path: target.route, strokeColor: color, strokeWeight: 2.5, strokeOpacity: 0.82, strokeStyle: 'solid', showDir: true, zIndex: 44 })
    line.setMap(map)
    assistantMapOverlays.push(line)
  })
  command.eventPoints?.forEach((point) => {
    const marker = createAssistantEventMarker(point)
    if (marker) assistantMapOverlays.push(marker)
  })
  command.eventIds?.forEach((id, index) => createAssistantNewsEventBubble(id, index))
  syncActivityMapHighlights()
  scheduleGlobalTargetRender()
}

function syncRecognizedTargetMarkers() {
  const activeTargetIds = new Set(targetRecognitionState.cards.flatMap((card) => card.detections.map((detection) => detection.targetId)))
  markers.forEach(({ marker }, id) => {
    if (!id.startsWith('recognized-air-') || activeTargetIds.has(id)) return
    map?.remove(marker)
    markers.delete(id)
    runtimePositions.delete(id)
    targetTrails.delete(id)
    const trackLine = trackLines.get(id)
    if (trackLine) map?.remove(trackLine)
    trackLines.delete(id)
    const bubble = aircraftBubbleOverlays.get(id)
    if (bubble) {
      map?.remove(bubble.marker)
      if (bubble.connector) map?.remove(bubble.connector)
    }
    aircraftBubbleOverlays.delete(id)
  })
  shipMarkers.forEach(({ marker }, id) => {
    if (!id.startsWith('recognized-ship-') || activeTargetIds.has(id)) return
    map?.remove(marker)
    shipMarkers.delete(id)
    shipRuntimePositions.delete(id)
    shipTargetTrails.delete(id)
    const trackLine = shipTrackLines.get(id)
    if (trackLine) map?.remove(trackLine)
    shipTrackLines.delete(id)
    const bubble = shipBubbleOverlays.get(id)
    if (bubble) {
      map?.remove(bubble.marker)
      if (bubble.connector) map?.remove(bubble.connector)
    }
    shipBubbleOverlays.delete(id)
  })
  targetRecognitionState.cards.forEach((card) => {
    card.detections.forEach((detection) => {
      if (detection.type === '军舰') {
        const ship = shipTargets.find((item) => item.id === detection.targetId)
        if (!ship) return
        if (!shipRuntimePositions.has(ship.id)) shipRuntimePositions.set(ship.id, [ship.longitude, ship.latitude])
        ensureShipMarker(ship)
        return
      }
      const entity = entityTargets.find((item) => item.id === detection.targetId)
      if (!entity) return
      if (!runtimePositions.has(entity.id)) runtimePositions.set(entity.id, [entity.longitude, entity.latitude])
      ensureEntityMarker(entity)
    })
  })
  scheduleGlobalTargetRender()
}

function clearDraftRoute() {
  if (mouseTool && routeDrawHandler) mouseTool.off('draw', routeDrawHandler)
  routeDrawHandler = null
  mouseTool?.close(true)
  if (draftRouteLine && map) map.remove(draftRouteLine)
  draftRouteLine = null
}

function clearDraftMarker() {
  if (map && markerMapClickHandler) map.off('click', markerMapClickHandler)
  markerMapClickHandler = null
  if (draftAnnotationMarker && map) map.remove(draftAnnotationMarker)
  draftAnnotationMarker = null
}

function clearDraftPolygon() {
  if (mouseTool && regionDrawHandler) mouseTool.off('draw', regionDrawHandler)
  regionDrawHandler = null
  mouseTool?.close(true)
  if (draftPolygon && map) map.remove(draftPolygon)
  draftPolygon = null
}

function startRegionDrawing() {
  const AMap = window.AMap
  if (!AMap || !map || !mouseTool || !annotationState.draftName) return
  handledDrawingToken = annotationState.drawingToken
  stopGenericDrawing()
  stopMeasurement()
  clearDraftMarker()
  clearDraftRoute()
  clearDraftPolygon()
  completeRegionDrawing([])
  regionDrawHandler = (event: any) => {
    draftPolygon = event.obj
    const path = draftPolygon.getPath().map((point: any) => [point.lng, point.lat] as Coordinate)
    completeRegionDrawing(path)
    mouseTool.off('draw', regionDrawHandler)
    regionDrawHandler = null
    mouseTool.close(false)
  }
  mouseTool.on('draw', regionDrawHandler)
  mouseTool.polygon({
    strokeColor: '#ff596d',
    strokeWeight: 2,
    strokeOpacity: 0.96,
    fillColor: '#ef334f',
    fillOpacity: 0.2,
    cursor: 'crosshair',
    zIndex: 42
  })
}

function startRouteDrawing() {
  const AMap = window.AMap
  if (!AMap || !map || !mouseTool || !annotationState.draftRouteName) return
  handledRouteDrawingToken = annotationState.routeDrawingToken
  stopGenericDrawing()
  stopMeasurement()
  clearDraftMarker()
  clearDraftPolygon()
  clearDraftRoute()
  completeRouteDrawing([])
  routeDrawHandler = (event: any) => {
    draftRouteLine = event.obj
    const path = draftRouteLine.getPath().map((point: any) => [point.lng, point.lat] as Coordinate)
    completeRouteDrawing(path)
    mouseTool.off('draw', routeDrawHandler)
    routeDrawHandler = null
    mouseTool.close(false)
  }
  mouseTool.on('draw', routeDrawHandler)
  mouseTool.polyline({
    strokeColor: '#43adff',
    strokeWeight: 4,
    strokeOpacity: 0.96,
    isOutline: true,
    outlineColor: 'rgba(8, 26, 42, 0.86)',
    borderWeight: 2,
    lineJoin: 'round',
    lineCap: 'round',
    cursor: 'crosshair',
    zIndex: 43
  })
}

function createAnnotationMarkerElement(type: MapMarkerType, title: string) {
  const element = document.createElement('div')
  element.className = `annotation-map-point marker-type-${annotationMarkerKeys[type]}`
  element.title = title
  element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${annotationMarkerIcons[type]}"></path></svg>`
  return element
}

function startMarkerDrawing() {
  const AMap = window.AMap
  if (!AMap || !map || !annotationState.draftMarkerName) return
  handledMarkerDrawingToken = annotationState.markerDrawingToken
  stopGenericDrawing()
  stopMeasurement()
  clearDraftPolygon()
  clearDraftRoute()
  clearDraftMarker()
  markerMapClickHandler = (event: any) => {
    const position: Coordinate = [event.lnglat.lng, event.lnglat.lat]
    const element = createAnnotationMarkerElement(annotationState.draftMarkerType, annotationState.draftMarkerName)
    draftAnnotationMarker = new AMap.Marker({
      position,
      content: element,
      anchor: 'bottom-center',
      zIndex: 46
    })
    draftAnnotationMarker.setMap(map)
    completeMarkerDrawing(position)
    map.off('click', markerMapClickHandler)
    markerMapClickHandler = null
  }
  map.on('click', markerMapClickHandler)
}

function genericDrawingStyle() {
  return {
    strokeColor: '#42a9ff',
    strokeWeight: 3,
    strokeOpacity: 0.96,
    fillColor: '#208de0',
    fillOpacity: 0.18,
    isOutline: true,
    outlineColor: 'rgba(7, 20, 31, 0.84)',
    borderWeight: 1,
    lineJoin: 'round',
    lineCap: 'round',
    cursor: 'crosshair',
    zIndex: 44
  }
}

function stopLassoDrawing() {
  if (!map) return
  if (lassoMouseDownHandler) map.off('mousedown', lassoMouseDownHandler)
  if (lassoMouseMoveHandler) map.off('mousemove', lassoMouseMoveHandler)
  if (lassoMouseUpHandler) map.off('mouseup', lassoMouseUpHandler)
  lassoMouseDownHandler = null
  lassoMouseMoveHandler = null
  lassoMouseUpHandler = null
  lassoDrawing = false
  lassoPath = []
  if (lassoPreviewLine) map.remove(lassoPreviewLine)
  lassoPreviewLine = null
  map.setStatus({ dragEnable: true })
}

function stopGenericDrawing() {
  if (drawingMouseTool && genericDrawHandler) drawingMouseTool.off('draw', genericDrawHandler)
  genericDrawHandler = null
  drawingMouseTool?.close(false)
  stopLassoDrawing()
  map?.setDefaultCursor('default')
}

function setupLassoDrawing() {
  const AMap = window.AMap
  if (!AMap || !map) return
  map.setStatus({ dragEnable: false })
  lassoMouseDownHandler = (event: any) => {
    lassoDrawing = true
    lassoPath = [[event.lnglat.lng, event.lnglat.lat]]
    lassoPreviewLine = new AMap.Polyline({ path: lassoPath, ...genericDrawingStyle() })
    lassoPreviewLine.setMap(map)
  }
  lassoMouseMoveHandler = (event: any) => {
    if (!lassoDrawing) return
    const point: Coordinate = [event.lnglat.lng, event.lnglat.lat]
    const previous = lassoPath[lassoPath.length - 1]
    if (!previous || Math.abs(point[0] - previous[0]) + Math.abs(point[1] - previous[1]) > 0.002) {
      lassoPath.push(point)
      lassoPreviewLine?.setPath(lassoPath)
    }
  }
  lassoMouseUpHandler = (event: any) => {
    if (!lassoDrawing) return
    lassoDrawing = false
    lassoPath.push([event.lnglat.lng, event.lnglat.lat])
    if (lassoPreviewLine) map.remove(lassoPreviewLine)
    lassoPreviewLine = null
    if (lassoPath.length >= 3) {
      const polygon = new AMap.Polygon({ path: [...lassoPath], ...genericDrawingStyle() })
      polygon.setMap(map)
      genericDrawOverlays.push(polygon)
      recordGenericDrawing(polygon, 'polygon')
    }
    lassoPath = []
  }
  map.on('mousedown', lassoMouseDownHandler)
  map.on('mousemove', lassoMouseMoveHandler)
  map.on('mouseup', lassoMouseUpHandler)
}

function startGenericDrawing() {
  const tool = mapToolState.selectedDrawTool as DrawToolName | null
  if (!map || !drawingMouseTool || !tool || tool === '清除') return
  if (annotationState.draftName) cancelRegionDrawing()
  if (annotationState.draftRouteName) cancelRouteDrawing()
  if (annotationState.draftMarkerName) cancelMarkerDrawing()
  stopMeasurement()
  stopGenericDrawing()
  map.setDefaultCursor('crosshair')
  if (tool === '套索') {
    setupLassoDrawing()
    return
  }
  genericDrawHandler = (event: any) => {
    if (event.obj) {
      genericDrawOverlays.push(event.obj)
      recordGenericDrawing(event.obj, tool === '点' ? 'marker' : tool === '圆' ? 'circle' : tool === '直线' ? 'polyline' : 'polygon')
    }
  }
  drawingMouseTool.on('draw', genericDrawHandler)
  const style = genericDrawingStyle()
  if (tool === '多边形') drawingMouseTool.polygon(style)
  else if (tool === '矩形') drawingMouseTool.rectangle(style)
  else if (tool === '圆') drawingMouseTool.circle(style)
  else if (tool === '直线') drawingMouseTool.polyline(style)
  else if (tool === '点') {
    drawingMouseTool.marker({
      content: '<span class="generic-draw-point"></span>',
      anchor: 'center',
      zIndex: 45
    })
  }
}

function clearTriangleWorkingOverlays() {
  if (map && triangleWorkingOverlays.length > 0) map.remove([...triangleWorkingOverlays])
  triangleWorkingOverlays = []
  trianglePreviewLine = null
  trianglePoints = []
}

function stopMeasurement() {
  if (measurementMouseTool && measurementDrawHandler) measurementMouseTool.off('draw', measurementDrawHandler)
  measurementDrawHandler = null
  measurementMouseTool?.close(false)
  if (map && triangleClickHandler) map.off('click', triangleClickHandler)
  triangleClickHandler = null
  clearTriangleWorkingOverlays()
  map?.setDefaultCursor('default')
}

function coordinateDistance(start: Coordinate, end: Coordinate) {
  const radius = 6371000
  const toRadians = (value: number) => value * Math.PI / 180
  const lat1 = toRadians(start[1])
  const lat2 = toRadians(end[1])
  const deltaLat = lat2 - lat1
  const deltaLng = toRadians(end[0] - start[0])
  const value = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2
  return radius * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value))
}

function formatMeasureDistance(value: number) {
  return value >= 1000 ? `${(value / 1000).toFixed(2)} 千米` : `${value.toFixed(0)} 米`
}

function formatMeasureArea(value: number) {
  return value >= 1000000 ? `${(value / 1000000).toFixed(2)} 平方千米` : `${value.toFixed(0)} 平方米`
}

function setupTriangleMeasurement() {
  const AMap = window.AMap
  if (!AMap || !map) return
  triangleClickHandler = (event: any) => {
    const point: Coordinate = [event.lnglat.lng, event.lnglat.lat]
    trianglePoints.push(point)
    const pointMarker = new AMap.Marker({
      position: point,
      content: '<span class="measure-triangle-point"></span>',
      anchor: 'center',
      zIndex: 54
    })
    pointMarker.setMap(map)
    triangleWorkingOverlays.push(pointMarker)
    if (!trianglePreviewLine) {
      trianglePreviewLine = new AMap.Polyline({
        path: trianglePoints,
        strokeColor: '#53b5ff',
        strokeWeight: 3,
        strokeOpacity: 0.96,
        isOutline: true,
        outlineColor: 'rgba(7, 20, 31, 0.84)',
        borderWeight: 1,
        lineJoin: 'round',
        zIndex: 50
      })
      trianglePreviewLine.setMap(map)
      triangleWorkingOverlays.push(trianglePreviewLine)
    } else trianglePreviewLine.setPath(trianglePoints)
    if (trianglePoints.length < 3) return

    trianglePreviewLine.setPath([...trianglePoints, trianglePoints[0]])
    const polygon = new AMap.Polygon({
      path: trianglePoints,
      strokeColor: '#53b5ff',
      strokeWeight: 2,
      strokeOpacity: 0.94,
      fillColor: '#268fd8',
      fillOpacity: 0.16,
      zIndex: 49
    })
    polygon.setMap(map)
    triangleWorkingOverlays.push(polygon)
    const sideA = coordinateDistance(trianglePoints[0], trianglePoints[1])
    const sideB = coordinateDistance(trianglePoints[1], trianglePoints[2])
    const sideC = coordinateDistance(trianglePoints[2], trianglePoints[0])
    const half = (sideA + sideB + sideC) / 2
    const area = Math.sqrt(Math.max(0, half * (half - sideA) * (half - sideB) * (half - sideC)))
    const center: Coordinate = [
      trianglePoints.reduce((total, item) => total + item[0], 0) / 3,
      trianglePoints.reduce((total, item) => total + item[1], 0) / 3
    ]
    const label = new AMap.Marker({
      position: center,
      content: `<div class="triangle-measure-label"><strong>周长 ${formatMeasureDistance(sideA + sideB + sideC)}</strong><span>面积 ${formatMeasureArea(area)}</span></div>`,
      anchor: 'center',
      zIndex: 56
    })
    label.setMap(map)
    triangleWorkingOverlays.push(label)
    measurementOverlays.push(...triangleWorkingOverlays)
    triangleWorkingOverlays = []
    trianglePreviewLine = null
    trianglePoints = []
  }
  map.on('click', triangleClickHandler)
}

function startMeasurement() {
  const tool = mapToolState.selectedMeasureTool as MeasureToolName | null
  if (!map || !measurementMouseTool || !tool || tool === '清除') return
  if (annotationState.draftName) cancelRegionDrawing()
  if (annotationState.draftRouteName) cancelRouteDrawing()
  if (annotationState.draftMarkerName) cancelMarkerDrawing()
  stopGenericDrawing()
  stopMeasurement()
  map.setDefaultCursor('crosshair')
  if (tool === '三角测量') {
    setupTriangleMeasurement()
    return
  }
  measurementDrawHandler = (event: any) => {
    if (event.obj) measurementOverlays.push(event.obj)
  }
  measurementMouseTool.on('draw', measurementDrawHandler)
  if (tool === '空间距离') {
    measurementMouseTool.rule({
      startMarkerOptions: { content: '<span class="measure-end-point"></span>', anchor: 'center' },
      endMarkerOptions: { content: '<span class="measure-end-point"></span>', anchor: 'center' },
      lineOptions: { strokeColor: '#53b5ff', strokeWeight: 3, strokeOpacity: 0.96 }
    })
  } else {
    measurementMouseTool.measureArea({
      strokeColor: '#53b5ff',
      strokeWeight: 3,
      strokeOpacity: 0.96,
      fillColor: '#268fd8',
      fillOpacity: 0.18
    })
  }
}

function clearMeasurements() {
  stopMeasurement()
  measurementMouseTool?.close(true)
  if (map && measurementOverlays.length > 0) map.remove([...measurementOverlays])
  measurementOverlays.splice(0, measurementOverlays.length)
}

function clearGenericDrawings() {
  stopGenericDrawing()
  drawingMouseTool?.close(true)
  if (map && genericDrawOverlays.length > 0) map.remove([...genericDrawOverlays])
  genericDrawOverlays.splice(0, genericDrawOverlays.length)
  genericDrawingRecords.splice(0, genericDrawingRecords.length)
}

function syncRegionPolygons() {
  const AMap = window.AMap
  if (!AMap || !map) return
  const activeIds = new Set(annotationState.regions.map((region) => region.id))
  regionPolygons.forEach((polygon, id) => {
    if (activeIds.has(id)) return
    map.remove(polygon)
    regionPolygons.delete(id)
  })
  annotationState.regions.forEach((region) => {
    let polygon = regionPolygons.get(region.id)
    if (!polygon) {
      polygon = new AMap.Polygon({
        path: region.holes?.length ? [region.path, ...region.holes] : region.path,
        strokeColor: '#ff4f63',
        strokeWeight: 2,
        strokeOpacity: 0.9,
        fillColor: '#db263f',
        fillOpacity: 0.16,
        zIndex: 20
      })
      polygon.setMap(map)
      regionPolygons.set(region.id, polygon)
    } else polygon.setPath(region.holes?.length ? [region.path, ...region.holes] : region.path)
    if (region.visible) polygon.show()
    else polygon.hide()
  })
}

function focusSelectedRegion() {
  if (!map) return
  const region = annotationState.regions.find((item) => item.id === annotationState.focusRegionId)
  if (!region || region.path.length === 0) return
  const center: Coordinate = [
    region.path.reduce((total, point) => total + point[0], 0) / region.path.length,
    region.path.reduce((total, point) => total + point[1], 0) / region.path.length
  ]
  map.panTo(center, 450)
}

function syncRoutePolylines() {
  const AMap = window.AMap
  if (!AMap || !map) return
  const activeIds = new Set(annotationState.routes.map((route) => route.id))
  routePolylines.forEach((polyline, id) => {
    if (activeIds.has(id)) return
    map.remove(polyline)
    routePolylines.delete(id)
  })
  annotationState.routes.forEach((route) => {
    let polyline = routePolylines.get(route.id)
    if (!polyline) {
      polyline = new AMap.Polyline({
        path: route.path,
        strokeColor: '#43adff',
        strokeWeight: 4,
        strokeOpacity: 0.9,
        isOutline: true,
        outlineColor: 'rgba(8, 26, 42, 0.82)',
        borderWeight: 2,
        lineJoin: 'round',
        lineCap: 'round',
        showDir: true,
        zIndex: 22
      })
      polyline.setMap(map)
      routePolylines.set(route.id, polyline)
    } else polyline.setPath(route.path)
    if (route.visible) polyline.show()
    else polyline.hide()
  })
}

function focusSelectedRoute() {
  if (!map) return
  const route = annotationState.routes.find((item) => item.id === annotationState.focusRouteId)
  if (!route || route.path.length === 0) return
  const center: Coordinate = [
    route.path.reduce((total, point) => total + point[0], 0) / route.path.length,
    route.path.reduce((total, point) => total + point[1], 0) / route.path.length
  ]
  map.panTo(center, 450)
}

function syncAnnotationMarkers() {
  const AMap = window.AMap
  if (!AMap || !map) return
  const activeIds = new Set(annotationState.markers.map((item) => item.id))
  annotationMarkers.forEach(({ marker }, id) => {
    if (activeIds.has(id)) return
    map.remove(marker)
    annotationMarkers.delete(id)
  })
  annotationState.markers.forEach((item) => {
    let overlay = annotationMarkers.get(item.id)
    if (!overlay) {
      const element = createAnnotationMarkerElement(item.type, `${item.name}（${item.type}）`)
      const marker = new AMap.Marker({
        position: item.position,
        content: element,
        anchor: 'bottom-center',
        zIndex: 28
      })
      marker.setMap(map)
      overlay = { marker, element }
      annotationMarkers.set(item.id, overlay)
    } else {
      overlay.marker.setPosition(item.position)
      overlay.element.title = `${item.name}（${item.type}）`
    }
    if (item.visible) overlay.marker.show()
    else overlay.marker.hide()
  })
}

function focusSelectedMarker() {
  if (!map) return
  const selected = annotationState.markers.find((item) => item.id === annotationState.focusMarkerId)
  annotationMarkers.forEach(({ marker, element }, id) => {
    const active = id === annotationState.focusMarkerId
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 72 : 28)
  })
  if (selected) map.panTo(selected.position, 450)
}

function createEntityMarkers() {
  const AMap = window.AMap
  if (!AMap || !map) return
  entityTargets.forEach((entity) => {
    runtimePositions.set(entity.id, [entity.longitude, entity.latitude])
    if (entity.isFeatured) ensureEntityMarker(entity)
  })
}

function syncLayerVisibility() {
  markers.forEach(({ marker }, id) => {
    const entity = entityTargets.find((item) => item.id === id)
    if (!entity) return
    if (id !== alertReplayTargetId && isLayerVisible(entity.category) && matchesLayerFilter(entity.category, entity)) marker.show()
    else marker.hide()
  })
  trackLines.forEach((line, id) => {
    const entity = entityTargets.find((item) => item.id === id)
    if (id !== alertReplayTargetId && entity && isLayerVisible(entity.category) && matchesLayerFilter(entity.category, entity)) line.show()
    else line.hide()
  })
  aircraftBubbleOverlays.forEach((overlay, id) => {
    const entity = entityTargets.find((item) => item.id === id)
    const visible = id !== alertReplayTargetId && (entity ? isLayerVisible(entity.category) && matchesLayerFilter(entity.category, entity) : true)
    if (visible) {
      overlay.marker.show()
      overlay.connector?.show()
    } else {
      overlay.marker.hide()
      overlay.connector?.hide()
    }
  })
  militaryBaseMarkers.forEach(({ marker }, id) => {
    const base = militaryBaseTargets.find((item) => item.id === id)
    if (base && isLayerVisible('军事基地') && matchesLayerFilter('军事基地', base)) marker.show()
    else marker.hide()
  })
  portMarkers.forEach(({ marker }, id) => {
    const port = portTargets.find((item) => item.id === id)
    if (port && isLayerVisible('港口') && matchesLayerFilter('港口', port)) marker.show()
    else marker.hide()
  })
  newsEventMarkers.forEach(({ marker }, id) => {
    const event = newsEventTargets.find((item) => item.id === id)
    if (event && isLayerVisible('区域事件') && matchesLayerFilter('区域事件', event)) marker.show()
    else marker.hide()
  })
  scheduleGlobalTargetRender()
}

function ensureEntityMarker(entity: EntityTarget) {
  const existing = markers.get(entity.id)
  if (existing) return existing
  const AMap = window.AMap
  if (!AMap || !map) return null
  const element = document.createElement('button')
  const isAirport = entity.category === '机场'
  element.type = 'button'
  element.className = isAirport ? 'airport-map-marker' : `aircraft-map-marker entity-marker-${entity.category}`
  element.dataset.entityCategory = entity.category
  element.title = entity.name
  element.style.setProperty('--aircraft-color', entity.color)
  if (isAirport) element.style.setProperty('--airport-color', entity.color || airportSymbolColor)
  element.style.setProperty('--aircraft-heading', isMovingEntityCategory(entity.category) ? aircraftRotation(entity.heading) : '0deg')
  element.classList.toggle('target-dot-mode', gisZoomLevel.value < targetIconZoomLevel)
  const icon = entity.category === '机场' ? mdiAirplaneTakeoff : entity.category === '通信网' ? mdiLan : mdiAirplane
  element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"></path></svg>`
  element.addEventListener('click', () => selectEntity(entity.id))
  const marker = new AMap.Marker({ position: getPosition(entity), content: element, anchor: 'center', zIndex: 30 })
  marker.setMap(map)
  if (entity.id === alertReplayTargetId || !isLayerVisible(entity.category) || !matchesLayerFilter(entity.category, entity)) marker.hide()
  const target = { marker, element }
  markers.set(entity.id, target)
  scheduleGlobalTargetRender()
  return target
}

function createShipMarkers() {
  const AMap = window.AMap
  if (!AMap || !map) return
  shipTargets.forEach((ship) => {
    shipRuntimePositions.set(ship.id, [ship.longitude, ship.latitude])
    if (ship.isFeatured) ensureShipMarker(ship)
  })
}

function createMilitaryBaseMarkers() {
  const AMap = window.AMap
  if (!AMap || !map) return
  militaryBaseTargets.forEach((base) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.className = 'military-base-map-marker'
    element.title = `${base.name} · ${base.country} · ${base.category}`
    element.style.setProperty('--military-base-color', militaryBaseSymbolColor)
    element.classList.toggle('target-dot-mode', gisZoomLevel.value < targetIconZoomLevel)
    element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mdiShieldHomeOutline}"></path></svg>`
    element.addEventListener('click', () => selectMilitaryBase(base.id))
    const marker = new AMap.Marker({ position: [base.longitude, base.latitude], content: element, anchor: 'center', zIndex: 27 })
    marker.setMap(map)
    militaryBaseMarkers.set(base.id, { marker, element })
  })
}

function createPortMarkers() {
  const AMap = window.AMap
  if (!AMap || !map) return
  portTargets.forEach((port) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.className = 'port-map-marker'
    element.title = `${port.name} · ${port.country} · ${port.category}`
    element.style.setProperty('--port-color', portSymbolColor)
    element.classList.toggle('target-dot-mode', gisZoomLevel.value < targetIconZoomLevel)
    element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mdiAnchor}"></path></svg>`
    element.addEventListener('click', () => selectPort(port.id))
    const marker = new AMap.Marker({ position: [port.longitude, port.latitude], content: element, anchor: 'center', zIndex: 26 })
    marker.setMap(map)
    portMarkers.set(port.id, { marker, element })
  })
}

function createNewsEventMarkers() {
  const AMap = window.AMap
  if (!AMap || !map) return
  newsEventTargets.forEach((event) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.className = 'news-event-map-marker'
    element.title = `${event.name} · ${event.occurredAt}`
    element.style.setProperty('--news-event-color', event.color)
    element.classList.toggle('target-dot-mode', gisZoomLevel.value < targetIconZoomLevel)
    element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mdiAlertCircleOutline}"></path></svg>`
    element.addEventListener('click', () => {
      clearEntitySelection()
      selectNewsEvent(event.id)
      newsEventState.locateToken += 1
    })
    const marker = new AMap.Marker({ position: [event.longitude, event.latitude], content: element, anchor: 'center', zIndex: 28 })
    marker.setMap(map)
    newsEventMarkers.set(event.id, { marker, element })
  })
}

function ensureShipMarker(ship: typeof shipTargets[number]) {
  const existing = shipMarkers.get(ship.id)
  if (existing) return existing
  const AMap = window.AMap
  if (!AMap || !map) return null
  const element = document.createElement('button')
  element.type = 'button'
  element.className = 'ship-map-marker'
  element.title = `${ship.name} · ${ship.category} · ${ship.status}`
  element.style.setProperty('--ship-color', ship.targetType === '军舰' ? warshipSymbolColor : shipSymbolColor)
  element.style.setProperty('--ship-heading', `${ship.heading}deg`)
  element.classList.toggle('target-dot-mode', gisZoomLevel.value < targetIconZoomLevel)
  element.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${mdiFerry}"></path></svg>`
  element.addEventListener('click', () => selectShip(ship.id))
  const position = shipRuntimePositions.get(ship.id) ?? [ship.longitude, ship.latitude]
  const marker = new AMap.Marker({ position, content: element, anchor: 'center', zIndex: 29 })
  marker.setMap(map)
  const target = { marker, element }
  shipMarkers.set(ship.id, target)
  scheduleGlobalTargetRender()
  return target
}

function getPosition(entity: EntityTarget): Coordinate {
  if (entity.id === alertReplayTargetId && alertReplayPosition) return alertReplayPosition
  return runtimePositions.get(entity.id) ?? [entity.longitude, entity.latitude]
}

function routeDistanceKm(path: TargetCoordinate[]) {
  const cached = routeDistanceCache.get(path)
  if (cached) return cached
  let total = 0
  for (let index = 1; index < path.length; index += 1) total += coordinateDistance(path[index - 1], path[index]) / 1000
  routeDistanceCache.set(path, total)
  return total
}

function advanceRouteTarget(target: { route?: TargetCoordinate[]; routeProgress?: number; routeDirection?: 1 | -1 }, distanceKm: number) {
  if (!target.route || target.route.length < 2) return null
  let direction: 1 | -1 = target.routeDirection ?? 1
  let progress = (target.routeProgress ?? 0) + direction * distanceKm / Math.max(1, routeDistanceKm(target.route))
  if (progress >= 1) {
    progress = 2 - progress
    direction = -1
  } else if (progress <= 0) {
    progress = -progress
    direction = 1
  }
  progress = Math.max(0.0001, Math.min(0.9999, progress))
  target.routeProgress = progress
  target.routeDirection = direction
  return {
    position: interpolateTargetRoute(target.route, progress) as Coordinate,
    heading: targetRouteHeading(target.route, progress, direction)
  }
}

function buildHistoricalTrail(entity: EntityTarget, progress: number): Coordinate[] {
  if (entity.route && entity.routeProgress !== undefined) {
    const pointCount = Math.max(8, Math.round(12 + progress * 0.18))
    const direction = entity.routeDirection ?? 1
    const historyRange = Math.min(0.18, 240 / Math.max(500, routeDistanceKm(entity.route)))
    return Array.from({ length: pointCount }, (_, index) => {
      const ratio = index / Math.max(1, pointCount - 1)
      const routeProgress = entity.routeProgress! - direction * historyRange * (1 - ratio)
      return interpolateTargetRoute(entity.route!, Math.max(0.0001, Math.min(0.9999, routeProgress))) as Coordinate
    })
  }
  const heading = entity.heading * Math.PI / 180
  const forwardX = Math.sin(heading)
  const forwardY = Math.cos(heading)
  const sideX = Math.cos(heading)
  const sideY = -Math.sin(heading)
  const historyOffset = (1 - progress / 100) * 0.32
  const endX = entity.longitude - forwardX * historyOffset
  const endY = entity.latitude - forwardY * historyOffset
  const pointCount = Math.max(8, Math.round(12 + progress * 0.18))

  return Array.from({ length: pointCount }, (_, index) => {
    const age = pointCount - 1 - index
    const distance = age * 0.012
    const curve = Math.sin((index + entity.heading) * 0.34) * 0.008 + Math.sin(index * 0.17) * 0.004
    return [
      endX - forwardX * distance + sideX * curve,
      endY - forwardY * distance + sideY * curve
    ] as Coordinate
  })
}

function createTrackLine(entity: EntityTarget, path: Coordinate[]) {
  const AMap = window.AMap
  if (!AMap || !map) return null
  const line = new AMap.Polyline({
    path,
    strokeColor: entity.color,
    strokeWeight: 3,
    strokeOpacity: 0.86,
    isOutline: true,
    outlineColor: 'rgba(10, 18, 25, 0.78)',
    borderWeight: 1,
    lineJoin: 'round',
    lineCap: 'round',
    showDir: true,
    zIndex: 24
  })
  line.setMap(map)
  if (!isLayerVisible(entity.category) || !matchesLayerFilter(entity.category, entity)) line.hide()
  return line
}

function buildShipHistoricalTrail(ship: typeof shipTargets[number], progress: number): Coordinate[] {
  if (ship.route && ship.routeProgress !== undefined) {
    const pointCount = Math.max(10, Math.round(12 + progress * 0.16))
    const direction = ship.routeDirection ?? 1
    const historyRange = Math.min(0.11, 36 / Math.max(120, routeDistanceKm(ship.route)))
    return Array.from({ length: pointCount }, (_, index) => {
      const ratio = index / Math.max(1, pointCount - 1)
      const routeProgress = ship.routeProgress! - direction * historyRange * (1 - ratio)
      return interpolateTargetRoute(ship.route!, Math.max(0.0001, Math.min(0.9999, routeProgress))) as Coordinate
    })
  }
  const heading = ship.heading * Math.PI / 180
  const forwardX = Math.sin(heading)
  const forwardY = Math.cos(heading)
  const sideX = Math.cos(heading)
  const sideY = -Math.sin(heading)
  const historyOffset = (1 - progress / 100) * 0.1
  const endX = ship.longitude - forwardX * historyOffset
  const endY = ship.latitude - forwardY * historyOffset
  const pointCount = Math.max(10, Math.round(12 + progress * 0.16))
  return Array.from({ length: pointCount }, (_, index) => {
    const age = pointCount - 1 - index
    const distance = age * 0.0042
    const curve = Math.sin((index + ship.heading) * 0.23) * 0.0028 + Math.sin(index * 0.11) * 0.0015
    return [
      endX - forwardX * distance + sideX * curve,
      endY - forwardY * distance + sideY * curve
    ] as Coordinate
  })
}

function createShipTrackLine(ship: typeof shipTargets[number], path: Coordinate[]) {
  const AMap = window.AMap
  if (!AMap || !map) return null
  const line = new AMap.Polyline({
    path,
    strokeColor: ship.color,
    strokeWeight: 3,
    strokeOpacity: 0.88,
    isOutline: true,
    outlineColor: 'rgba(6, 25, 25, 0.82)',
    borderWeight: 1,
    lineJoin: 'round',
    lineCap: 'round',
    showDir: true,
    zIndex: 23
  })
  line.setMap(map)
  return line
}

function syncShipTimelineTracks() {
  if (!map) return
  const activeIds = new Set(entityState.timelineShipIds)
  shipTrackLines.forEach((line, id) => {
    if (activeIds.has(id)) return
    map.remove(line)
    shipTrackLines.delete(id)
    shipTargetTrails.delete(id)
    const ship = shipTargets.find((item) => item.id === id)
    if (ship) {
      const base: Coordinate = [ship.longitude, ship.latitude]
      shipRuntimePositions.set(id, base)
      shipMarkers.get(id)?.marker.setPosition(base)
      shipMarkers.get(id)?.element.style.setProperty('--ship-heading', `${ship.heading}deg`)
      updateShipDynamic(id, { longitude: base[0], latitude: base[1], heading: ship.heading, course: ship.heading, speed: ship.speed, rateOfTurn: 0, navigationStatus: ship.status })
    }
  })
  timelineShips.value.forEach((ship) => {
    ensureShipMarker(ship)
    const path = buildShipHistoricalTrail(ship, entityState.timelineProgress)
    shipTargetTrails.set(ship.id, path)
    const current = path[path.length - 1]
    shipRuntimePositions.set(ship.id, current)
    shipMarkers.get(ship.id)?.marker.setPosition(current)
    const heading = path.length >= 2 ? pathHeading(path[path.length - 2], current) : ship.heading
    shipMarkers.get(ship.id)?.element.style.setProperty('--ship-heading', `${heading}deg`)
    updateShipDynamic(ship.id, { longitude: current[0], latitude: current[1], heading, course: heading, speed: ship.speed, rateOfTurn: 0, navigationStatus: ship.status })
    const line = shipTrackLines.get(ship.id)
    if (line) line.setPath(path)
    else {
      const createdLine = createShipTrackLine(ship, path)
      if (createdLine) shipTrackLines.set(ship.id, createdLine)
    }
  })
  updateShipConnector()
}

function syncAllTimelineTracks() {
  syncTimelineTracks()
  syncShipTimelineTracks()
}

function syncTimelineTracks() {
  if (!map) return
  const activeIds = new Set(entityState.timelineEntityIds)
  trackLines.forEach((line, id) => {
    if (activeIds.has(id)) return
    map.remove(line)
    trackLines.delete(id)
    targetTrails.delete(id)
    const entity = entityTargets.find((item) => item.id === id)
    if (entity) {
      const base: Coordinate = [entity.longitude, entity.latitude]
      runtimePositions.set(id, base)
      markers.get(id)?.marker.setPosition(base)
      markers.get(id)?.element.style.setProperty('--aircraft-heading', aircraftRotation(entity.heading))
      updateAircraftDynamic(id, { longitude: base[0], latitude: base[1], heading: entity.heading, speed: entity.speed, altitude: entity.altitude, verticalSpeed: 0, phase: '巡航' })
    }
  })

  timelineEntities.value.forEach((entity) => {
    if (entity.id === alertReplayTargetId) return
    ensureEntityMarker(entity)
    const path = buildHistoricalTrail(entity, entityState.timelineProgress)
    targetTrails.set(entity.id, path)
    const current = path[path.length - 1]
    runtimePositions.set(entity.id, current)
    markers.get(entity.id)?.marker.setPosition(current)
    updateAircraftDirection(entity.id, path)
    const heading = path.length >= 2 ? pathHeading(path[path.length - 2], current) : entity.heading
    updateAircraftDynamic(entity.id, { longitude: current[0], latitude: current[1], heading, speed: entity.speed, altitude: entity.altitude, verticalSpeed: 0, phase: '历史回放' })
    const line = trackLines.get(entity.id)
    if (line) line.setPath(path)
    else {
      const createdLine = createTrackLine(entity, path)
      if (createdLine) trackLines.set(entity.id, createdLine)
    }
  })
  updateConnector()
}

function updateLiveTargets() {
  if (!map) return
  const movementTime = performance.now()
  const elapsedSeconds = lastAircraftMovementAt > 0 ? Math.max(0, (movementTime - lastAircraftMovementAt) / 1000) : 0.9
  lastAircraftMovementAt = movementTime
  updateLiveShips()
  movementTick += 1
  entityTargets.forEach((entity, index) => {
    if (!isMovingEntityCategory(entity.category)) return
    if (entity.id === alertReplayTargetId) return
    const inTimeline = entityState.timelineEntityIds.includes(entity.id)
    if (inTimeline && entityState.timelineProgress < 99.5) return
    const current = getPosition(entity)
    const speedVariance = entity.category === '军用飞机' ? 8 : 1.4
    const liveSpeed = Math.max(0, entity.speed + Math.sin(movementTick * 0.09 + index * 0.7) * speedVariance)
    const liveAltitude = entity.category === '军用飞机' ? entity.altitude + Math.sin(movementTick * 0.055 + index) * 85 : entity.altitude
    const verticalSpeed = entity.category === '军用飞机' ? Math.cos(movementTick * 0.055 + index) * 4.7 : 0
    const travelDistanceKm = liveSpeed * elapsedSeconds / 3600
    const routeMovement = advanceRouteTarget(entity, travelDistanceKm)
    const headingDegrees = routeMovement?.heading ?? entity.heading + Math.sin(movementTick * 0.14 + index) * 7
    const heading = headingDegrees * Math.PI / 180
    const latitudeStep = travelDistanceKm / 111.32
    const longitudeStep = travelDistanceKm / (111.32 * Math.cos(current[1] * Math.PI / 180))
    const next: Coordinate = routeMovement?.position ?? [current[0] + Math.sin(heading) * longitudeStep, current[1] + Math.cos(heading) * latitudeStep]
    runtimePositions.set(entity.id, next)
    entity.heading = headingDegrees
    if (entity.isFeatured || entityState.selectedEntityId === entity.id || inTimeline) {
      const phase = entity.category === '军用飞机'
        ? liveAltitude > 8000 ? '巡航' : liveAltitude > 3000 ? '爬升/下降' : '进近'
        : '机动'
      updateAircraftDynamic(entity.id, { longitude: next[0], latitude: next[1], heading: (headingDegrees + 360) % 360, speed: liveSpeed, altitude: liveAltitude, verticalSpeed, phase })
    }
    const mapTarget = markers.get(entity.id)
    mapTarget?.marker.setPosition(next)
    updateAircraftDirection(entity.id, [current, next])
    if (inTimeline) {
      const trail = targetTrails.get(entity.id) ?? [current]
      trail.push(next)
      if (trail.length > 30) trail.splice(0, trail.length - 30)
      targetTrails.set(entity.id, trail)
      trackLines.get(entity.id)?.setPath(trail)
    }
  })
  updateConnector()
  scheduleGlobalTargetRender()
}

function updateLiveShips() {
  shipMovementTick += 1
  shipTargets.forEach((ship, index) => {
    const inTimeline = entityState.timelineShipIds.includes(ship.id)
    if (inTimeline && entityState.timelineProgress < 99.5) return
    const current = shipRuntimePositions.get(ship.id) ?? [ship.longitude, ship.latitude]
    if (ship.status === '锚泊' || ship.status === '靠泊' || ship.speed < 1) {
      if (ship.isFeatured || entityState.selectedShipId === ship.id || inTimeline) {
        updateShipDynamic(ship.id, { longitude: current[0], latitude: current[1], heading: ship.heading, course: ship.heading, speed: ship.speed, rateOfTurn: 0, navigationStatus: ship.status })
      }
      return
    }
    const liveSpeed = Math.max(0, ship.speed + Math.sin(shipMovementTick * 0.1 + index) * 0.35)
    const routeMovement = advanceRouteTarget(ship, liveSpeed * 1.852 * 0.9 / 3600)
    const heading = routeMovement?.heading ?? ship.heading + Math.sin(shipMovementTick * 0.08 + index) * 2.4
    const radians = heading * Math.PI / 180
    const step = 0.000045 + liveSpeed * 0.000003
    const next: Coordinate = routeMovement?.position ?? [current[0] + Math.sin(radians) * step, current[1] + Math.cos(radians) * step]
    const target = shipMarkers.get(ship.id)
    const distanceFromStart = Math.hypot(next[0] - ship.longitude, next[1] - ship.latitude)
    if (!routeMovement && distanceFromStart > 0.035) {
      shipRuntimePositions.set(ship.id, [ship.longitude, ship.latitude])
      target?.marker.setPosition([ship.longitude, ship.latitude])
      if (ship.isFeatured || entityState.selectedShipId === ship.id || inTimeline) {
        updateShipDynamic(ship.id, { longitude: ship.longitude, latitude: ship.latitude, heading: ship.heading, course: ship.heading, speed: liveSpeed, rateOfTurn: 0, navigationStatus: ship.status })
      }
      if (inTimeline) {
        const resetTrail: Coordinate[] = [[ship.longitude, ship.latitude]]
        shipTargetTrails.set(ship.id, resetTrail)
        shipTrackLines.get(ship.id)?.setPath(resetTrail)
      }
      return
    }
    shipRuntimePositions.set(ship.id, next)
    ship.heading = heading
    if (ship.isFeatured || entityState.selectedShipId === ship.id || inTimeline) {
      updateShipDynamic(ship.id, { longitude: next[0], latitude: next[1], heading: (heading + 360) % 360, course: (heading + 360) % 360, speed: liveSpeed, rateOfTurn: Math.cos(shipMovementTick * 0.08 + index) * 0.32, navigationStatus: ship.status })
    }
    target?.marker.setPosition(next)
    target?.element.style.setProperty('--ship-heading', `${heading}deg`)
    if (inTimeline) {
      const trail = shipTargetTrails.get(ship.id) ?? [current]
      trail.push(next)
      if (trail.length > 36) trail.splice(0, trail.length - 36)
      shipTargetTrails.set(ship.id, trail)
      shipTrackLines.get(ship.id)?.setPath(trail)
    }
  })
  updateShipConnector()
  scheduleGlobalTargetRender()
}

function updateShipSelection(shouldLocate = true) {
  const AMap = window.AMap
  if (!map) return
  const selected = shipTargets.find((item) => item.id === entityState.selectedShipId)
  if (selected) ensureShipMarker(selected)
  shipMarkers.forEach(({ marker, element }, id) => {
    const active = id === entityState.selectedShipId
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 76 : 29)
  })
  if (!selected) return
  const position = shipRuntimePositions.get(selected.id) ?? [selected.longitude, selected.latitude]
  updateShipDynamic(selected.id, { longitude: position[0], latitude: position[1], heading: selected.heading, course: selected.heading, speed: selected.speed, navigationStatus: selected.status })
  if (shouldLocate) map.panTo(position, 450)
  if (!AMap) return
  const existing = shipBubbleOverlays.get(selected.id)
  if (existing) {
    existing.marker.setzIndex(92)
    updateShipConnector()
    return
  }
  const targetPixel = map.lngLatToContainer(position)
  const bubblePosition = map.containerToLngLat(new AMap.Pixel(targetPixel.getX(), targetPixel.getY() - 78))
  const bubble = document.createElement('div')
  bubble.className = 'target-map-bubble ship-map-bubble'
  bubble.innerHTML = `<div class="target-bubble-visual ship-bubble-visual"><img src="${getTargetShipImage(selected)}" alt="${selected.name}" /></div><div><strong>${selected.name}</strong><small>${selected.category} · MMSI ${selected.mmsi}</small></div><button type="button" aria-label="关闭">×</button>`
  bubble.querySelector('button')?.addEventListener('click', (event) => {
    event.stopPropagation()
    removeShipBubble(selected.id)
    if (entityState.selectedShipId === selected.id) clearEntitySelection()
  })
  const bubbleMarker = new AMap.Marker({ position: bubblePosition, content: bubble, anchor: 'bottom-center', draggable: true, zIndex: 92 })
  const connector = createBubbleConnector([position, bubblePosition])
  bubbleMarker.setMap(map)
  const overlay: TargetBubbleOverlay = {
    marker: bubbleMarker,
    connector,
    offset: { x: 0, y: -78 },
    dragging: false
  }
  shipBubbleOverlays.set(selected.id, overlay)
  bubbleMarker.on('dragstart', () => {
    overlay.dragging = true
  })
  bubbleMarker.on('dragging', () => {
    updateBubbleOffset(overlay, shipRuntimePositions.get(selected.id) ?? [selected.longitude, selected.latitude])
    updateShipConnector()
  })
  bubbleMarker.on('dragend', () => {
    updateBubbleOffset(overlay, shipRuntimePositions.get(selected.id) ?? [selected.longitude, selected.latitude])
    overlay.dragging = false
    updateShipConnector()
  })
}

function updateMilitaryBaseSelection(shouldLocate = true) {
  if (!map) return
  const selected = militaryBaseTargets.find((item) => item.id === entityState.selectedMilitaryBaseId)
  militaryBaseMarkers.forEach(({ marker, element }, id) => {
    const active = id === entityState.selectedMilitaryBaseId
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 78 : 27)
  })
  if (selected && shouldLocate) map.panTo([selected.longitude, selected.latitude], 450)
}

function updatePortSelection(shouldLocate = true) {
  if (!map) return
  const selected = portTargets.find((item) => item.id === entityState.selectedPortId)
  portMarkers.forEach(({ marker, element }, id) => {
    const active = id === entityState.selectedPortId
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 77 : 26)
  })
  if (selected && shouldLocate) map.panTo([selected.longitude, selected.latitude], 450)
}

function updateNewsEventSelection(shouldLocate = true) {
  if (!map) return
  const selected = newsEventTargets.find((item) => item.id === newsEventState.selectedEventId)
  newsEventMarkers.forEach(({ marker, element }, id) => {
    const active = id === newsEventState.selectedEventId
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 88 : 28)
  })
  if (selected && shouldLocate) map.panTo([selected.longitude, selected.latitude], 450)
}

function createBubbleConnector(path: any[]) {
  const AMap = window.AMap
  if (!AMap || !map) return null
  const connector = new AMap.Polyline({
    path,
    strokeColor: '#dbe7f1',
    strokeWeight: 1,
    strokeOpacity: 0.95,
    lineJoin: 'round',
    zIndex: 70
  })
  connector.setMap(map)
  return connector
}

function removeShipBubble(id: string) {
  const overlay = shipBubbleOverlays.get(id)
  if (!overlay || !map) return
  map.remove(overlay.marker)
  if (overlay.connector) map.remove(overlay.connector)
  shipBubbleOverlays.delete(id)
}

function updateBubbleOffset(overlay: TargetBubbleOverlay, targetPosition: Coordinate) {
  if (!map) return
  const targetPixel = map.lngLatToContainer(targetPosition)
  const bubblePixel = map.lngLatToContainer(overlay.marker.getPosition())
  overlay.offset = {
    x: bubblePixel.getX() - targetPixel.getX(),
    y: bubblePixel.getY() - targetPixel.getY()
  }
}

function syncBubblePosition(overlay: TargetBubbleOverlay, targetPosition: Coordinate) {
  const AMap = window.AMap
  if (!AMap || !map) return
  if (!overlay.dragging) {
    const targetPixel = map.lngLatToContainer(targetPosition)
    const bubblePosition = map.containerToLngLat(new AMap.Pixel(
      targetPixel.getX() + overlay.offset.x,
      targetPixel.getY() + overlay.offset.y
    ))
    overlay.marker.setPosition(bubblePosition)
  }
  overlay.connector?.setPath([targetPosition, overlay.marker.getPosition()])
}

function updateShipConnector() {
  shipBubbleOverlays.forEach((overlay, id) => {
    const ship = shipTargets.find((item) => item.id === id)
    if (!ship) return
    const position = shipRuntimePositions.get(id) ?? [ship.longitude, ship.latitude]
    syncBubblePosition(overlay, position)
    overlay.marker.setzIndex(id === entityState.selectedShipId ? 92 : 90)
  })
}

function updateSelection(shouldLocate = true) {
  const AMap = window.AMap
  const entity = selectedEntity.value
  if (!AMap || !map) return
  if (!entity) {
    markers.forEach(({ element, marker }) => {
      element.classList.remove('selected')
      marker.setzIndex(30)
    })
    return
  }
  ensureEntityMarker(entity)
  markers.forEach(({ element, marker }, id) => {
    const active = id === entity.id
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 80 : 30)
  })
  const position = getPosition(entity)
  if (isMovingEntityCategory(entity.category)) {
    updateAircraftDynamic(entity.id, { longitude: position[0], latitude: position[1], heading: entity.heading, speed: entity.speed, altitude: entity.altitude, phase: entity.category === '军用飞机' ? '巡航' : '机动' })
  }
  if (shouldLocate) map.panTo(position, 450)

  const existing = aircraftBubbleOverlays.get(entity.id)
  if (existing) {
    existing.marker.setzIndex(94)
    updateConnector()
    return
  }
  const targetPixel = map.lngLatToContainer(position)
  const bubblePosition = map.containerToLngLat(new AMap.Pixel(targetPixel.getX(), targetPixel.getY() - 78))
  const bubble = document.createElement('div')
  bubble.className = 'target-map-bubble'
  bubble.innerHTML = `<div class="target-bubble-visual"><img src="${getAircraftImage(entity)}" alt="${entity.name}" /></div><div><strong>${entity.name}</strong><small>注册号：${entity.registration}</small></div><button type="button" aria-label="关闭">×</button>`
  bubble.querySelector('button')?.addEventListener('click', (event) => {
    event.stopPropagation()
    removeAircraftBubble(entity.id)
    if (entityState.selectedEntityId === entity.id) clearEntitySelection()
  })
  const bubbleMarker = new AMap.Marker({ position: bubblePosition, content: bubble, anchor: 'bottom-center', draggable: true, zIndex: 94 })
  const connector = createBubbleConnector([position, bubblePosition])
  bubbleMarker.setMap(map)
  if (!isLayerVisible(entity.category) || !matchesLayerFilter(entity.category, entity)) {
    bubbleMarker.hide()
    connector?.hide()
  }
  const overlay: TargetBubbleOverlay = {
    marker: bubbleMarker,
    connector,
    offset: { x: 0, y: -78 },
    dragging: false
  }
  aircraftBubbleOverlays.set(entity.id, overlay)
  bubbleMarker.on('dragstart', () => {
    overlay.dragging = true
  })
  bubbleMarker.on('dragging', () => {
    updateBubbleOffset(overlay, getPosition(entity))
    updateConnector()
  })
  bubbleMarker.on('dragend', () => {
    updateBubbleOffset(overlay, getPosition(entity))
    overlay.dragging = false
    updateConnector()
  })
}

function removeAircraftBubble(id: string) {
  const overlay = aircraftBubbleOverlays.get(id)
  if (!overlay || !map) return
  map.remove(overlay.marker)
  if (overlay.connector) map.remove(overlay.connector)
  aircraftBubbleOverlays.delete(id)
}

function updateConnector() {
  aircraftBubbleOverlays.forEach((overlay, id) => {
    const entity = entityTargets.find((item) => item.id === id)
    if (!entity) return
    syncBubblePosition(overlay, getPosition(entity))
    overlay.marker.setzIndex(id === entityState.selectedEntityId ? 94 : 90)
  })
}

watch(() => entityState.selectedEntityId, () => updateSelection(true))
watch(() => layerVisibilityState, syncLayerVisibility, { deep: true })
watch(() => layerFilters, syncLayerVisibility, { deep: true })
watch(() => entityState.selectedShipId, () => updateShipSelection(true))
watch(() => entityState.selectedMilitaryBaseId, () => updateMilitaryBaseSelection(true))
watch(() => entityState.selectedPortId, () => updatePortSelection(true))
watch(() => newsEventState.selectedEventId, () => updateNewsEventSelection(false))
watch(() => newsEventState.locateToken, () => updateNewsEventSelection(true))
watch(() => entityState.locateToken, () => {
  if (entityState.selectedEntityId) updateSelection(true)
  else if (entityState.selectedShipId) updateShipSelection(true)
  else if (entityState.selectedMilitaryBaseId) updateMilitaryBaseSelection(true)
  else if (entityState.selectedPortId) updatePortSelection(true)
  else if (newsEventState.selectedEventId) updateNewsEventSelection(true)
})
watch(() => entityState.timelineProgress, syncAllTimelineTracks)
watch(() => [...entityState.timelineEntityIds], syncTimelineTracks)
watch(() => [...entityState.timelineShipIds], syncShipTimelineTracks)
watch(() => annotationState.drawingToken, startRegionDrawing)
watch(() => annotationState.saveToken, clearDraftPolygon)
watch(() => annotationState.cancelToken, clearDraftPolygon)
watch(() => annotationState.focusToken, focusSelectedRegion)
watch(() => annotationState.regions, syncRegionPolygons, { deep: true })
watch(() => annotationState.routeDrawingToken, startRouteDrawing)
watch(() => annotationState.routeSaveToken, clearDraftRoute)
watch(() => annotationState.routeCancelToken, clearDraftRoute)
watch(() => annotationState.focusRouteToken, focusSelectedRoute)
watch(() => annotationState.routes, syncRoutePolylines, { deep: true })
watch(() => annotationState.markerDrawingToken, startMarkerDrawing)
watch(() => annotationState.markerSaveToken, clearDraftMarker)
watch(() => annotationState.markerCancelToken, clearDraftMarker)
watch(() => annotationState.focusMarkerToken, focusSelectedMarker)
watch(() => annotationState.markers, syncAnnotationMarkers, { deep: true })
watch(() => targetRecognitionState.drawToken, startTargetRecognitionDrawing)
watch(() => targetRecognitionState.cancelToken, () => {
  clearRecognitionDraft()
  syncRecognitionMapOverlays()
})
watch(() => targetRecognitionState.resultToken, syncRecognitionMapOverlays)
watch(() => targetRecognitionState.focusToken, focusActiveRecognitionCard)
watch(() => targetRecognitionState.dataVersion, () => {
  syncRecognizedTargetMarkers()
  syncRecognitionMapOverlays()
})
watch(() => smartAssistantState.mapCommandToken, applyAssistantMapCommand)
watch([regionHeatVisible,regionHeatCells,regionHotspots,selectedRegionHotspot], renderRegionHeatMap)
watch(regionHeatRetry,()=>{heatPluginGeneration++;heatPluginLoading=false;regionHeatStatus.value='idle';if(heatPluginTimer!==null)window.clearTimeout(heatPluginTimer);renderRegionHeatMap()})
watch(regionHeatVisible,syncObservationRegionMap)
watch(() => comprehensiveState.regionHotspotId,()=>{if(regionHeatVisible.value)focusComprehensiveMap()})
watch(() => [smartAssistantState.mapCommand, activeBottomTab.value?.id, comprehensiveState.dimension, comprehensiveState.scope, comprehensiveState.mapLinked, analysisBounds.value, mapAlert.value?.id], syncObservationRegionMap)
watch(() => alertState.focusToken, applyAlertMapCommand)
watch(() => [mapAlert.value?.id, mapAlertHour.value, activeBottomTab.value?.id], () => {
  if (mapAlert.value) renderAlertMap(mapAlert.value, mapAlertHour.value)
  else clearAlertMapResults()
})
watch(() => smartAssistantState.clearMapToken, () => { clearAssistantMapResults(); clearAlertMapResults() })
watch(() => activityState.active, (active) => {
  if (!active) stopActivityRegionDrawing(true)
  syncActivityMapHighlights()
})
watch(() => activityState.selectedHour, syncActivityMapHighlights)
watch(() => activityState.focusedTargetId, syncActivityMapHighlights)
watch(analysisMapTargetIds, () => {
  syncActivityMapHighlights()
  if (comprehensiveState.mapLinked && activeBottomTab.value?.kind === 'activity' && mapAlert.value) renderAlertMap(mapAlert.value, mapAlertHour.value)
})
watch(networkMapSelection, () => { renderNetworkMap(); syncActivityMapHighlights(); if (networkMapSelection.value?.members.length) focusComprehensiveMap() })
watch([communicationMapTracks, communicationMapChanges], () => { renderCommunicationTrackMap(); syncActivityMapHighlights(); if (communicationMapTracks.value.length) focusComprehensiveMap() })
watch(radarMapTrack, () => { renderRadarTrackMap(); syncActivityMapHighlights(); if (radarMapTrack.value.length) focusComprehensiveMap() })
watch([timeMapSessions, () => comprehensiveState.airportId], () => { renderTimeTrackMap(); syncActivityMapHighlights(); if (comprehensiveState.dimension !== 'track' || comprehensiveState.trackPointHour < 0) focusComprehensiveMap() })
watch(currentTrackPoint, (point) => {
  if (activeBottomTab.value?.kind !== 'activity' || comprehensiveState.dimension !== 'track' || !comprehensiveState.mapLinked) return
  renderTimeTrackMap()
  if (point && comprehensiveState.trackPointHour >= 0) map?.panTo(point.position, 250)
})
watch(() => [activeBottomTab.value?.id, comprehensiveState.dimension, comprehensiveState.hours, comprehensiveState.scope, comprehensiveState.mapLinked, comprehensiveState.targetId, comprehensiveState.model, comprehensiveState.country, activityState.selectedBounds], focusComprehensiveMap)
watch(() => activityState.selectionToken, startActivityRegionDrawing)
watch(() => activityState.selectionMode, (drawing) => {
  if (!drawing) {
    stopActivityRegionDrawing(false)
    syncActivitySelectedBounds()
  }
})
watch(() => activityState.selectedBounds, syncActivitySelectedBounds)
watch(() => entityState.selectedEntityId, (id) => {
  if (activityState.active && analysisTargets.value.some((target) => target.id === id)) activityState.focusedTargetId = id
})
watch(() => mapToolState.drawToolToken, startGenericDrawing)
watch(() => mapToolState.clearDrawToken, clearGenericDrawings)
watch(() => mapToolState.activeTool, (tool) => {
  if (tool && tool !== '智能助手' && activityState.selectionMode) {
    cancelActivityRegionSelection()
    stopActivityRegionDrawing(true)
  }
  if (tool !== '绘制') stopGenericDrawing()
  if (tool !== '测量') stopMeasurement()
  if (tool !== '目标识别') {
    if (targetRecognitionState.status === '框选中' || targetRecognitionState.status === '待识别') cancelTargetRecognitionSelection()
    else clearRecognitionDraft()
  }
  syncRecognitionMapOverlays()
})
watch(() => mapToolState.measureToolToken, startMeasurement)
const battlefieldOverlays: any[] = []

function clearBattlefieldOverlays() {
  if (map && battlefieldOverlays.length) {
    battlefieldOverlays.forEach((ov) => {
      try { map.remove(ov) } catch { /* ignore */ }
    })
  }
  battlefieldOverlays.length = 0
}

function renderBattlefieldOverlays() {
  const AMap = window.AMap
  if (!map || !AMap) return
  clearBattlefieldOverlays()

  const defense = battleAssessmentState.defense
  const rings = defense.rings
  // 1. 绘制我方防务要地与三层可调警戒圈（高危红 / 警戒橙 / 远距预警蓝）
  for (const asset of defense.assets) {
    if (!asset.enabled) continue
    if (defense.showRingsOnMap) {
      const ringSpecs = [
        { radius: rings.warningKm * 1000, strokeColor: '#52b4f2', fillColor: '#52b4f2', fillOpacity: 0.04, strokeStyle: 'dashed' },
        { radius: rings.alertKm * 1000, strokeColor: '#f3a63b', fillColor: '#f3a63b', fillOpacity: 0.06, strokeStyle: 'dashed' },
        { radius: rings.criticalKm * 1000, strokeColor: '#ff5f73', fillColor: '#ff5f73', fillOpacity: 0.11, strokeStyle: 'solid' },
      ]
      for (const spec of ringSpecs) {
        const circle = new AMap.Circle({
          center: [asset.lng, asset.lat],
          radius: spec.radius,
          strokeColor: spec.strokeColor,
          strokeWeight: 1.2,
          strokeOpacity: 0.72,
          strokeStyle: spec.strokeStyle,
          fillColor: spec.fillColor,
          fillOpacity: spec.fillOpacity,
          zIndex: 18,
          bubble: true,
        })
        map.add(circle)
        battlefieldOverlays.push(circle)
      }
    }

    const el = document.createElement('div')
    el.className = 'friendly-asset-marker'
    el.innerHTML = `<span class="fa-dot"></span><span class="fa-label">${asset.name}</span>`
    el.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:3px 7px;border-radius:3px;background:rgba(12,38,32,0.92);border:1px solid #39d98a;color:#9cf5c8;font-size:14px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.45);transform:translate(-12px,-50%);'
    const dot = el.querySelector('.fa-dot') as HTMLElement | null
    if (dot) dot.style.cssText = 'width:8px;height:8px;border-radius:50%;background:#39d98a;box-shadow:0 0 8px #39d98a;flex:none;'
    const marker = new AMap.Marker({
      position: [asset.lng, asset.lat],
      content: el,
      zIndex: 42,
    })
    map.add(marker)
    battlefieldOverlays.push(marker)
  }

  // 2.5 绘制分析决策电子围栏多边形与标牌
  for (const gf of decisionLoopState.geofences) {
    if (!gf.visible || !Array.isArray(gf.polygon) || gf.polygon.length < 3) continue
    const poly = new AMap.Polygon({
      path: gf.polygon,
      strokeColor: gf.color || '#ff4f61',
      strokeWeight: 2,
      strokeOpacity: 0.9,
      strokeStyle: 'dashed',
      fillColor: gf.color || '#ff4f61',
      fillOpacity: 0.14,
      zIndex: 32,
      bubble: true,
    })
    map.add(poly)
    battlefieldOverlays.push(poly)

    const cLng = gf.polygon.reduce((s, p) => s + p[0], 0) / gf.polygon.length
    const cLat = gf.polygon.reduce((s, p) => s + p[1], 0) / gf.polygon.length
    const tagEl = document.createElement('div')
    tagEl.style.cssText = `padding:2px 7px;border-radius:3px;background:rgba(28,12,20,0.88);border:1px solid ${gf.color || '#ff4f61'};color:#ffd8de;font-size:14px;white-space:nowrap;pointer-events:none;`
    tagEl.textContent = `🛡 ${gf.name} (${gf.riskLevel})`
    const tagMarker = new AMap.Marker({ position: [cLng, cLat], content: tagEl, zIndex: 34 })
    map.add(tagMarker)
    battlefieldOverlays.push(tagMarker)
  }

  // 2. 绘制来自子系统 2 的实时融合目标与航迹（按威胁等级红/橙/蓝着色）
  for (const { target, assessment } of assessedTargets.value) {
    const color = assessment.threatLevel === '高' ? '#ff6477' : assessment.threatLevel === '中' ? '#f0c53a' : '#58c4f6'
    const isSel = battleAssessmentState.selectedTargetId === target.id
    if (Array.isArray(target.route) && target.route.length >= 2) {
      const polyline = new AMap.Polyline({
        path: target.route,
        strokeColor: color,
        strokeWeight: isSel ? 3 : 1.8,
        strokeOpacity: isSel ? 0.95 : 0.65,
        strokeStyle: 'dashed',
        zIndex: isSel ? 46 : 36,
      })
      map.add(polyline)
      battlefieldOverlays.push(polyline)
    }

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.style.cssText = `display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:4px;background:${isSel ? 'rgba(20,52,78,0.98)' : 'rgba(9,21,34,0.92)'};border:${isSel ? '2px' : '1px'} solid ${color};color:#eef7ff;font-size:14px;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.5);transform:translate(-14px,-50%);`
    btn.innerHTML = `<i style="width:8px;height:8px;border-radius:50%;background:${color};box-shadow:0 0 8px ${color};flex:none;"></i><strong style="font-weight:600;">${target.id}</strong><span style="color:#b8d7ec;">${target.model} (${target.probability}%)</span><em style="font-style:normal;padding:0 4px;border-radius:2px;background:${color}28;color:${color};font-weight:600;">${assessment.threatScore}分</em>`
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation()
      clearEntitySelection()
      selectBattleTarget(target.id, false)
    })
    const marker = new AMap.Marker({
      position: [target.lng, target.lat],
      content: btn,
      zIndex: isSel ? 60 : 48,
    })
    map.add(marker)
    battlefieldOverlays.push(marker)
  }
}

watch(
  [
    () => battleAssessmentState.defense,
    () => battleAssessmentState.fusionTargets,
    () => battleAssessmentState.baselines,
    () => battleAssessmentState.selectedTargetId,
    () => decisionLoopState.geofences,
  ],
  () => renderBattlefieldOverlays(),
  { deep: true }
)

watch(
  () => battleAssessmentState.focusToken,
  () => {
    if (!map || !battleAssessmentState.focusCoord) return
    map.setZoomAndCenter(Math.max(7, map.getZoom?.() || 7), battleAssessmentState.focusCoord, false, 380)
  }
)

watch(() => mapToolState.clearMeasureToken, clearMeasurements)

onBeforeUnmount(() => {
  clearBattlefieldOverlays()
  unregisterSnapshotMap?.()
  environmentMap.value = null
  if (liveTimer !== null) window.clearInterval(liveTimer)
  if (targetCanvasFrame) window.cancelAnimationFrame(targetCanvasFrame)
  window.removeEventListener('resize', scheduleGlobalTargetRender)
  clearDraftPolygon()
  regionPolygons.forEach((polygon) => map?.remove(polygon))
  regionPolygons.clear()
  clearDraftRoute()
  routePolylines.forEach((polyline) => map?.remove(polyline))
  routePolylines.clear()
  clearDraftMarker()
  clearRecognitionDraft()
  cancelActivityRegionSelection()
  stopActivityRegionDrawing(true)
  recognitionMapOverlays.forEach(removeRecognitionMapOverlaySet)
  recognitionMapOverlays.clear()
  clearAssistantMapResults()
  clearAlertMapResults()
  clearNetworkMap()
  clearCommunicationTrackMap()
  clearRadarTrackMap()
  clearTimeTrackMap()
  clearObservationRegionMap()
  clearRegionHeatMap()
  heatPluginGeneration++
  if(heatPluginTimer!==null)window.clearTimeout(heatPluginTimer)
  regionHeatLayer?.setMap(null)
  regionHeatLayer=null
  annotationMarkers.forEach(({ marker }) => map?.remove(marker))
  annotationMarkers.clear()
  shipTrackLines.forEach((line) => map?.remove(line))
  shipTrackLines.clear()
  shipTargetTrails.clear()
  aircraftBubbleOverlays.forEach(({ marker, connector }) => {
    map?.remove(marker)
    if (connector) map?.remove(connector)
  })
  aircraftBubbleOverlays.clear()
  shipBubbleOverlays.forEach(({ marker, connector }) => {
    map?.remove(marker)
    if (connector) map?.remove(connector)
  })
  shipBubbleOverlays.clear()
  militaryBaseMarkers.forEach(({ marker }) => map?.remove(marker))
  militaryBaseMarkers.clear()
  portMarkers.forEach(({ marker }) => map?.remove(marker))
  portMarkers.clear()
    clearGenericDrawings()
    clearMeasurements()
    chineseMapReferenceLayers?.destroy()
    chineseMapReferenceLayers = null
    if (map) map.destroy()
})

declare global {
  interface Window {
    _AMapSecurityConfig: { securityJsCode: string }
    AMap?: any
  }
}
</script>

<style scoped>
.situation-gis-attribution {
  left: 110px;
  right: auto;
  bottom: max(5px, calc(var(--bottom-panel-visible-height, 92px) - 26px));
  z-index: 4;
}
</style>
