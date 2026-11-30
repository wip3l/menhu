<template>
  <div class="situation-map">
    <div ref="container" class="amap-host"></div>
    <el-alert
      v-if="mapError"
      class="map-notice"
      :title="$t(mapError)"
      type="warning"
      :closable="false"
      show-icon
    />
    <div class="map-tools">
      <!-- 供父组件插入地图悬浮控件(如"图层设置"),与"复位视口"同列排在右上角 -->
      <slot name="map-tools"></slot>
      <el-button @click="resetView">{{ $t('multiSourceFusion.situation.resetView') }}</el-button>
    </div>
  </div>
</template>

<script setup>
// 实时综合态势地图:采用高德地图 2.0(参考 INTRH 原型)替代 Cesium 渲染
// 目标点 / 历史航迹 / 经纬网格与卫星底图,对外契约(records/select/locate/resetView)不变。
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { targetNameLabel } from '../utils/format.js'
import { getArcgisImageryTileUrl } from '../../../../../src/shared/ew-knowledge-bridge.js'

const props = defineProps({
  records: { type: Array, default: () => [] },
  selectedKey: { type: String, default: '' },
  showTracks: Boolean,
  showGrid: Boolean,
  satellite: { type: Boolean, default: true },
  // 几何叠加:民航航路多边形 [[lng,lat],...] 与辐射源覆盖圈
  // routePolygons: [{ id, name, points: [[lng,lat],...] }]
  // coverageCircles: [{ id, name, lng, lat, radiusKm, sus:boolean }]
  routePolygons: { type: Array, default: () => [] },
  coverageCircles: { type: Array, default: () => [] },
  showGeometry: { type: Boolean, default: true },
})
const emit = defineEmits(['select'])
const { locale } = useI18n()
const container = ref(null)
const mapError = ref('')
let map,
  satelliteLayer,
  gridPolylines = [],
  zoomListener = null,
  labelsVisible = false
const markerMap = new Map()
const trackMap = new Map()
const colors = {
  // 与参考系统一致的类别色:融合目标用主强调黄,雷达航迹用主蓝,ADS-B 用青,
  // 辐射源用柔红,通信目标用浅紫,其余为灰蓝
  fused: '#f0c53a',
  radarTrack: '#64b8ff',
  adsb: '#17c7bb',
  radarEmitter: '#ef7777',
  communication: '#aa87f5',
  other: '#9ba8b8',
}
const LABEL_ZOOM = 11 // 非融合目标的标签仅在高倍缩放下显示(对齐原 Cesium 20km 显示距离)
const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  )
const validPosition = (record) =>
  Number.isFinite(record.lng) &&
  Number.isFinite(record.lat) &&
  Math.abs(record.lat) <= 90 &&
  Math.abs(record.lng) <= 180
const loadAMap = () => {
  window._AMapSecurityConfig = { securityJsCode: '12a4d375733b8548a7c7b78c7d03751e' }
  if (window.AMap) return Promise.resolve(window.AMap)
  if (!loadAMap.promise)
    loadAMap.promise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://webapi.amap.com/maps?v=2.0&key=3afe588854b762ae3a0cb39bb9137b26'
      script.onload = () => resolve(window.AMap)
      script.onerror = () => {
        loadAMap.promise = null
        reject(new Error('AMap script failed'))
      }
      document.head.appendChild(script)
    })
  return loadAMap.promise
}
const resetView = () => {
  if (!map) return
  const records = props.records.filter(validPosition)
  const lngs = records.map((record) => record.lng)
  const lats = records.map((record) => record.lat)
  const bounds = new window.AMap.Bounds(
    [
      records.length ? Math.min(...lngs) - 0.6 : 117,
      records.length ? Math.min(...lats) - 0.5 : 30,
    ],
    [
      records.length ? Math.max(...lngs) + 0.6 : 120,
      records.length ? Math.max(...lats) + 0.5 : 33,
    ]
  )
  map.setBounds(bounds)
}
const locate = (record) => {
  if (!map || !validPosition(record)) return
  map.setZoomAndCenter(9, [record.lng, record.lat], false, 300)
}
defineExpose({ locate, resetView })

const labelHtml = (record, selected) => {
  const name =
    selected && record.kind === 'fused' && record.name
      ? `<br/>${escapeHtml(targetNameLabel(record.name))}`
      : ''
  return `<span class="msf-label">${escapeHtml(record.id)}${name}</span>`
}
const renderMarkers = () => {
  if (!map) return
  const nextKeys = new Set()
  const labelsVisible = (map.getZoom() || 0) >= LABEL_ZOOM
  // 标签疏解:目标密集时多个标签会糊成一团(实测 FT-0000325/25T/000033 互相遮挡)。
  // 这里按屏幕投影距离做贪心避让 —— 优先级高的先占位,后来者若与已占位标签过近
  // 则隐藏文字(圆点仍保留)。selected / 异常目标优先级最高,保证关键信息不被盖住。
  //
  // 注意:lngLatToContainer 在瓦片未加载完 / 地图尺寸为 0 时会抛异常。
  // 它原先写在 .map() 里,一次抛错就会中断整个渲染(表现为"地图初始化失败")。
  // 因此逐条 try/catch,取不到屏幕坐标时回退到 (0,0),仅影响避让精度。
  const placed = []
  const rendered = props.records
    .filter(validPosition)
    .map((record) => {
      let x = 0
      let y = 0
      try {
        const point = map.lngLatToContainer(new window.AMap.LngLat(record.lng, record.lat))
        if (Number.isFinite(point?.getX?.())) x = point.getX()
        if (Number.isFinite(point?.getY?.())) y = point.getY()
      } catch {
        // 地图尚未就绪:跳过避让计算,不影响标记本身渲染
      }
      const selected = record.key === props.selectedKey
      const flagged = Boolean(record.flagged)
      const priority = selected ? 0 : flagged ? 1 : record.kind === 'fused' ? 2 : 3
      return { record, selected, flagged, priority, x, y }
    })
    .sort((a, b) => a.priority - b.priority)

  for (const item of rendered) {
    const { record, selected, flagged } = item
    const key = record.key
    nextKeys.add(key)
    const color = colors[record.kind] || colors.radarTrack
    const size = selected ? 13 : flagged ? 12 : record.kind === 'fused' ? 10 : 7
    let entry = markerMap.get(key)
    if (!entry) {
      const mark = document.createElement('div')
      mark.className = 'msf-mark'
      const marker = new window.AMap.Marker({
        position: [record.lng, record.lat],
        content: mark,
        offset: new window.AMap.Pixel(-size / 2, -size / 2),
        zIndex: selected ? 160 : flagged ? 140 : record.kind === 'fused' ? 120 : 100,
        title: record.id,
      })
      marker.on('click', () => emit('select', record))
      marker.setMap(map)
      entry = { marker, mark }
      markerMap.set(key, entry)
    } else {
      entry.marker.setPosition([record.lng, record.lat])
    }

    // 判断是否需要显示文字:与已占位标签的屏幕距离需大于阈值
    const wantsLabel =
      record.kind === 'fused' || selected || flagged || labelsVisible
    const LABEL_MIN_GAP = 46 // 一个标签宽度量级(px)
    const collides = placed.some(
      (p) => Math.abs(p.x - item.x) < LABEL_MIN_GAP && Math.abs(p.y - item.y) < 16
    )
    const showLabel = wantsLabel && (!collides || selected)
    if (showLabel) placed.push({ x: item.x, y: item.y })

    const label = showLabel ? labelHtml(record, selected) : ''
    entry.mark.innerHTML = `<i class="msf-dot"></i>${label}`
    entry.mark.classList.toggle('selected', selected)
    entry.mark.classList.toggle('flagged', flagged)
    entry.mark.style.setProperty('--dot-size', `${size}px`)
    entry.mark.style.setProperty('--kind-color', flagged ? '#ef7777' : color)
    entry.marker.setOffset(new window.AMap.Pixel(-size / 2, -size / 2))
    entry.marker.setzIndex?.(selected ? 160 : flagged ? 140 : record.kind === 'fused' ? 120 : 100)
  }
  for (const [key, entry] of markerMap) {
    if (!nextKeys.has(key)) {
      entry.marker.setMap(null)
      markerMap.delete(key)
    }
  }
}
const renderTracks = () => {
  if (!map) return
  const nextKeys = new Set()
  if (props.showTracks) {
    for (const record of props.records.filter(validPosition)) {
      const track = (record.trajectory || []).filter(validPosition)
      if (track.length < 2) continue
      const key = record.key
      nextKeys.add(key)
      const color = colors[record.kind] || colors.radarTrack
      const selected = record.key === props.selectedKey
      const path = track.map((point) => [point.lng, point.lat])
      let entry = trackMap.get(key)
      if (!entry) {
        const polyline = new window.AMap.Polyline({
          path,
          strokeColor: color,
          strokeWeight: selected ? 3.5 : 2.5,
          strokeOpacity: 0.65,
          zIndex: 40,
        })
        polyline.setMap(map)
        trackMap.set(key, { polyline })
      } else {
        entry.polyline.setPath(path)
        entry.polyline.setOptions({ strokeWeight: selected ? 3.5 : 2.5 })
      }
    }
  }
  for (const [key, entry] of trackMap) {
    if (!nextKeys.has(key)) {
      entry.polyline.setMap(null)
      trackMap.delete(key)
    }
  }
}
const renderGrid = () => {
  if (!map) return
  gridPolylines.forEach((polyline) => polyline.setMap(null))
  gridPolylines = []
  if (!props.showGrid) return
  const material = { strokeColor: '#91a6bb', strokeWeight: 1, strokeOpacity: 0.25, zIndex: 20 }
  const addLine = (path) => {
    const polyline = new window.AMap.Polyline({ path, ...material })
    polyline.setMap(map)
    gridPolylines.push(polyline)
  }
  const records = props.records.filter(validPosition)
  if (records.length) {
    const west = Math.max(-180, Math.floor(Math.min(...records.map((record) => record.lng))) - 1)
    const east = Math.min(180, Math.ceil(Math.max(...records.map((record) => record.lng))) + 1)
    const south = Math.max(-90, Math.floor(Math.min(...records.map((record) => record.lat))) - 1)
    const north = Math.min(90, Math.ceil(Math.max(...records.map((record) => record.lat))) + 1)
    if (east - west < 10 && north - south < 10) {
      for (let lng = west; lng <= east; lng += 0.5) addLine([[lng, south], [lng, north]])
      for (let lat = south; lat <= north; lat += 0.5) addLine([[west, lat], [east, lat]])
    }
  }
  for (let lng = -180; lng <= 180; lng += 10) addLine([[lng, -80], [lng, 80]])
  for (let lat = -80; lat <= 80; lat += 10) addLine([[-180, lat], [180, lat]])
}
const renderAll = () => {
  renderMarkers()
  renderTracks()
}

// ---- 几何叠加:民航航路框 + 辐射源覆盖圈 -----------------------------------
// 民航航路用半透明填充多边形表示"申报航路走廊",辐射源覆盖圈用圆形表示探测范围;
// 不符合民航特征的辐射源用红色圈区分,便于一眼看出"哪一圈不对劲"。
let geometryShapes = []
const renderGeometry = () => {
  if (!map) return
  geometryShapes.forEach((shape) => shape.setMap(null))
  geometryShapes = []
  if (!props.showGeometry) return

  // 航路多边形
  for (const route of props.routePolygons || []) {
    if (!route?.points?.length) continue
    const polygon = new window.AMap.Polygon({
      path: route.points,
      strokeColor: '#17c7bb',
      strokeWeight: 1.5,
      strokeOpacity: 0.85,
      strokeStyle: 'dashed',
      fillColor: '#17c7bb',
      fillOpacity: 0.06,
      zIndex: 30,
      bubble: true,
    })
    polygon.setMap(map)
    geometryShapes.push(polygon)
  }

  // 辐射源覆盖圈
  for (const circle of props.coverageCircles || []) {
    if (!Number.isFinite(circle?.lng) || !Number.isFinite(circle?.lat)) continue
    const suspicious = Boolean(circle.sus)
    const shape = new window.AMap.Circle({
      center: [circle.lng, circle.lat],
      radius: (circle.radiusKm || 100) * 1000,
      strokeColor: suspicious ? '#ef7777' : '#64b8ff',
      strokeWeight: suspicious ? 2 : 1,
      strokeOpacity: suspicious ? 0.9 : 0.55,
      strokeStyle: suspicious ? 'solid' : 'dashed',
      fillColor: suspicious ? '#ef7777' : '#64b8ff',
      fillOpacity: suspicious ? 0.1 : 0.04,
      zIndex: 25,
      bubble: true,
    })
    shape.setMap(map)
    geometryShapes.push(shape)
  }
}
onMounted(async () => {
  try {
    const AMap = await loadAMap()
    map = new AMap.Map(container.value, {
      // 演示区中心:摩洛哥东北部 ~ 阿尔及利亚西北部边境
      center: [-1.55, 33.8],
      zoom: 7,
      zooms: [3, 18],
      mapStyle: 'amap://styles/dark',
      viewMode: '2D',
      animateEnable: false,
      resizeEnable: true,
    })
    satelliteLayer = new AMap.TileLayer({
      tileUrl: getArcgisImageryTileUrl(),
      zooms: [3, 18],
      zIndex: 1,
      opacity: 0.92,
    })
    satelliteLayer.setMap(map)
    if (!props.satellite) satelliteLayer.hide()
    // 跨过高倍缩放阈值时整体重渲染,切换非融合目标标签的显隐
    zoomListener = () => {
      const visible = (map.getZoom() || 0) >= LABEL_ZOOM
      if (visible !== labelsVisible) {
        labelsVisible = visible
        renderMarkers()
      }
    }
    map.on('zoomend', zoomListener)
    map.on('complete', () => {
      renderAll()
      renderGrid()
      renderGeometry()
      resetView()
    })
  } catch {
    mapError.value = 'multiSourceFusion.situation.mapUnavailable'
  }
})
watch(() => [props.records, props.selectedKey, props.showTracks, locale.value], renderAll)
watch(() => props.showGrid, renderGrid)
watch(() => props.records.map((record) => record.key).join(','), renderGrid)
watch(
  () => [props.routePolygons, props.coverageCircles, props.showGeometry],
  () => renderGeometry(),
  { deep: true }
)
watch(
  () => props.satellite,
  (value) => {
    if (!satelliteLayer) return
    if (value) satelliteLayer.show()
    else satelliteLayer.hide()
  }
)
onBeforeUnmount(() => {
  if (map) {
    map.off?.('zoomend', zoomListener)
    markerMap.forEach((entry) => entry.marker.setMap(null))
    trackMap.forEach((entry) => entry.polyline.setMap(null))
    gridPolylines.forEach((polyline) => polyline.setMap(null))
    geometryShapes.forEach((shape) => shape.setMap(null))
    geometryShapes = []
    map.destroy()
  }
  map = null
})
</script>

<style scoped lang="scss">
.situation-map,
.amap-host {
  width: 100%;
  height: 100%;
  min-height: 0;
}
.situation-map {
  position: relative;
}
.amap-host {
  background: #101e31;
}
.map-tools {
  position: absolute;
  right: 16px;
  top: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  z-index: 5;
  .el-button {
    margin: 0;
    background: var(--custom-bg-color);
    border-color: var(--custom-border-color);
  }
}
.map-notice {
  position: absolute;
  top: 16px;
  left: 16px;
  width: min(420px, calc(100% - 160px));
  z-index: 5;
}
:deep(.msf-mark) {
  position: relative;
  .msf-dot {
    display: block;
    width: var(--dot-size, 7px);
    height: var(--dot-size, 7px);
    border-radius: 50%;
    background: var(--kind-color, #64b8ff);
    box-shadow: 0 0 6px rgba(0, 0, 0, 0.6);
  }
  &.selected .msf-dot {
    box-shadow:
      0 0 0 2px #fff,
      0 0 10px var(--kind-color, #64b8ff);
  }
  /* 异常目标:红色脉冲光环,在密集点群中一眼可辨 */
  &.flagged .msf-dot {
    box-shadow:
      0 0 0 2px rgba(239, 119, 119, 0.9),
      0 0 12px rgba(239, 119, 119, 0.8);
    animation: msf-flag-pulse 1.8s ease-out infinite;
  }
  &.flagged .msf-label {
    color: #ff9a9a;
    font-weight: 500;
  }
  .msf-label {
    position: absolute;
    left: 10px;
    top: -14px;
    display: block;
    white-space: nowrap;
    font-size: 12px;
    line-height: 14px;
    color: var(--kind-color, #64b8ff);
    text-shadow:
      0 0 3px #000,
      0 0 3px #000,
      0 0 5px #000;
    pointer-events: none;
  }
}
@keyframes msf-flag-pulse {
  0% {
    box-shadow:
      0 0 0 2px rgba(239, 119, 119, 0.9),
      0 0 8px rgba(239, 119, 119, 0.7);
  }
  70% {
    box-shadow:
      0 0 0 8px rgba(239, 119, 119, 0),
      0 0 14px rgba(239, 119, 119, 0.2);
  }
  100% {
    box-shadow:
      0 0 0 2px rgba(239, 119, 119, 0.9),
      0 0 8px rgba(239, 119, 119, 0.7);
  }
}
</style>
