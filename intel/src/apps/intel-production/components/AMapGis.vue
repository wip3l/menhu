<template>
  <div
    ref="host"
    class="amapgis-host"
    :class="{ 'is-drawing': interactive }"
    :style="{ height: typeof height === 'number' ? `${height}px` : height }"
  >
    <div ref="container" class="amapgis-canvas"></div>
    <GisAttribution v-if="!mapError" class="amapgis-attribution" />
    <div v-if="showLegend && legendItems.length" class="ip-gis-legend">
      <div v-for="item in legendItems" :key="item.label" class="legend-item">
        <span class="legend-swatch" v-if="item.type === 'line'" :style="{ background: item.color }"></span>
        <span class="legend-dot" v-else-if="item.type === 'dot'" :style="{ background: item.color }"></span>
        <span class="legend-block" v-else :style="{ background: item.color, opacity: 0.35 }"></span>
        {{ item.label }}
      </div>
    </div>
    <!-- 右下角全屏按钮:切换 GIS 元素框全屏(见 toggleFullscreen) -->
    <button
      type="button"
      class="amapgis-fs-btn"
      :class="{ 'is-active': isFullscreen }"
      :title="isFullscreen ? $t('intelProduction.views.shared.gis.exitFullscreen') : $t('intelProduction.views.shared.gis.fullscreen')"
      :aria-pressed="isFullscreen"
      @click.stop="toggleFullscreen"
    >
      <i class="iconfont" :class="isFullscreen ? 'icon-compress' : 'icon-expand'"></i>
    </button>
    <el-alert
      v-if="mapError"
      class="amapgis-notice"
      :title="$t('intelProduction.views.shared.gis.unavailable')"
      type="warning"
      :closable="false"
      show-icon
    />
  </div>
</template>

<script setup>
// 基于高德地图 JS API 2.0 的 GIS 组件(卫星暗色底图,原 MiniGis 示意底图的全量替代)
// 对外契约:areas / points / tracks / links / movingPoint / draftCoords / interactive / viewport / height / map-click
import { ref, computed, watch, onMounted, onBeforeUnmount, onDeactivated } from 'vue'
import { useI18n } from 'vue-i18n'
import { loadAMap } from '@/apps/intel-production/utils/amap.js'
import GisAttribution from '../../../../../src/components/GisAttribution.vue'
import { createArcgisTileLayer } from '../../../../../src/shared/arcgis-basemap.js'

const { t } = useI18n()

const props = defineProps({
  // 区域多边形:[{ name, kind: 'task'|'normal'|'temp', coords: [[lon,lat]...], color }]
  areas: { type: Array, default: () => [] },
  // 标注点:[{ name, lon, lat, kind: 'airport'|'target'|'member', color, size }]
  points: { type: Array, default: [] },
  // 轨迹:[{ name, coords: [[lon,lat]...], color, width, dashed }]
  tracks: { type: Array, default: () => [] },
  // 关系连线(无向,如通信网同网成员):[{ coords: [[lon,lat],[lon,lat]], color, dashed, curveness }]
  links: { type: Array, default: () => [] },
  // 播放中的当前目标位置:{ lon, lat, name, color }
  movingPoint: { type: Object, default: null },
  // 圈选草稿顶点:[[lon,lat]...]
  draftCoords: { type: Array, default: () => [] },
  // 交互绘制模式: 'polygon'(逐点点击) | 'freehand'(按住左键自由手绘)
  drawMode: { type: String, default: 'polygon' },
  // 草稿高亮颜色
  draftColor: { type: String, default: '#f0c53a' },
  // 交互模式:true 时允许在地图上绘制
  interactive: { type: Boolean, default: false },
  // 当前高亮选中的区域 id
  selectedAreaId: { type: String, default: '' },
  // 是否显示右上角图例
  showLegend: { type: Boolean, default: true },
  // 是否在区域中心显示区域名称标签
  showAreaLabels: { type: Boolean, default: false },
  // 轨迹热力梯度点: [[lon, lat, weight(0~1)]...]
  heatmapPoints: { type: Array, default: () => [] },
  // 多通道热力图层（可选，非空时覆盖单通道 heatmapPoints）: [{ points: [[lon,lat,weight]...], palette: 'default'|'warm'|'cool' }]
  heatmapLayers: { type: Array, default: () => [] },
  // 是否显示热力图层
  heatmapVisible: { type: Boolean, default: false },
  // 显式视口:{ lonMin, lonMax, latMin, latMax };null 时自动 fit 数据包络
  viewport: { type: Object, default: null },
  height: { type: [Number, String], default: '100%' },
})
const emit = defineEmits(['map-click', 'draft-change', 'draft-complete', 'draft-too-short', 'area-click'])

const container = ref(null)
const host = ref(null)
const mapError = ref(false)
let AMap = null
let map = null
let areaOverlays = []
let areaLabelMarkers = []
let pointMarkers = []
let trackOverlays = []
let linkOverlays = []
let movingMarker = null
let draftOverlays = []
let previewLine = null
// 轨迹热力梯度图层（Canvas 核密度渲染，支持单通道与暖/冷双通道叠加，置于底图之上、区域与手绘层之下）
let heatmapLayer = null
let heatmapCanvas = null
let heatWorkCanvas = null
let heatLayerCanvas = null
const heatPalettes = new Map()
const brushCache = new Map()
// 自由手绘状态
let isSketching = false
let sketchPoints = []
let lastSketchPixel = null
let sketchOverlay = null
let hoverCoord = null
// 容器不可见时是否还有一次未完成的视口适配
let viewportPending = false
let sizeObserver = null

const AREA_COLORS = { task: '#ef7777', normal: '#17c7bb', temp: '#f0c53a' }
const DEFAULT_BOUNDS = [-14, 21, 6, 38]

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
  )

// ================= 数据包络视口 =================
const collectCoords = () => {
  const coords = []
  props.areas.forEach((a) => a.coords && a.coords.forEach(([lon, lat]) => coords.push([lon, lat])))
  props.points.forEach((p) => Number.isFinite(p.lon) && Number.isFinite(p.lat) && coords.push([p.lon, p.lat]))
  props.tracks.forEach((t) => t.coords && t.coords.forEach(([lon, lat]) => coords.push([lon, lat])))
  props.links.forEach((l) => l.coords && l.coords.forEach(([lon, lat]) => coords.push([lon, lat])))
  if (props.movingPoint && Number.isFinite(props.movingPoint.lon) && Number.isFinite(props.movingPoint.lat)) {
    coords.push([props.movingPoint.lon, props.movingPoint.lat])
  }
  return coords
}

const applyViewport = () => {
  if (!map || !AMap) return
  // 容器尺寸为 0 时(所在页签尚未激活,Element Plus 用 display:none 隐藏)
  // setBounds 无法换算缩放级别,会被夹到最小级别 z3,表现为"地图缩到整个半球"。
  // 此时只记下待适配标记,等容器真正可见后再适配一次。
  const el = container.value
  if (!el || el.clientWidth < 2 || el.clientHeight < 2) {
    viewportPending = true
    return
  }
  viewportPending = false
  if (props.viewport) {
    const { lonMin, lonMax, latMin, latMax } = props.viewport
    map.setBounds(new AMap.Bounds([lonMin, latMin], [lonMax, latMax]))
    return
  }
  const coords = collectCoords()
  if (!coords.length) {
    map.setBounds(new AMap.Bounds([DEFAULT_BOUNDS[0], DEFAULT_BOUNDS[1]], [DEFAULT_BOUNDS[2], DEFAULT_BOUNDS[3]]))
    return
  }
  const lons = coords.map((c) => c[0])
  const lats = coords.map((c) => c[1])
  map.setBounds(
    new AMap.Bounds(
      [Math.min(...lons) - 1.1, Math.min(...lats) - 0.8],
      [Math.max(...lons) + 1.1, Math.max(...lats) + 0.8]
    )
  )
}

// ================= 轨迹热力梯度层(Canvas 核密度渲染,支持单通道与雷达开关机暖/冷双色带叠加) =================
const ensureHeatPalette = (name = 'default') => {
  const key = name === 'warm' || name === 'cool' ? name : 'default'
  if (heatPalettes.has(key)) return heatPalettes.get(key)
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 1
  const ctx = c.getContext('2d')
  const grad = ctx.createLinearGradient(0, 0, 256, 0)
  if (key === 'warm') {
    // 雷达开机暖色带：浅金 -> 琥珀橙 -> 亮红 -> 炽热核心
    grad.addColorStop(0.0, 'rgba(255, 196, 61, 0)')
    grad.addColorStop(0.2, 'rgba(255, 196, 61, 0.56)')
    grad.addColorStop(0.48, 'rgba(255, 128, 36, 0.82)')
    grad.addColorStop(0.76, 'rgba(255, 52, 72, 0.94)')
    grad.addColorStop(0.92, 'rgba(255, 32, 68, 0.98)')
    grad.addColorStop(1.0, 'rgba(255, 178, 146, 1)')
  } else if (key === 'cool') {
    // 雷达关机冷色带：深海蓝 -> 蔚蓝 -> 亮青 -> 冰蓝核心
    grad.addColorStop(0.0, 'rgba(30, 108, 255, 0)')
    grad.addColorStop(0.2, 'rgba(36, 118, 255, 0.54)')
    grad.addColorStop(0.48, 'rgba(32, 180, 245, 0.8)')
    grad.addColorStop(0.76, 'rgba(26, 224, 218, 0.92)')
    grad.addColorStop(0.92, 'rgba(104, 242, 255, 0.98)')
    grad.addColorStop(1.0, 'rgba(196, 252, 255, 1)')
  } else {
    // 战术热力色带：深蓝 -> 青 -> 翠绿 -> 金黄 -> 橙 -> 猩红核心
    grad.addColorStop(0.0, 'rgba(30, 108, 255, 0)')
    grad.addColorStop(0.18, 'rgba(37, 130, 255, 0.55)')
    grad.addColorStop(0.38, 'rgba(23, 199, 187, 0.72)')
    grad.addColorStop(0.58, 'rgba(75, 226, 125, 0.82)')
    grad.addColorStop(0.76, 'rgba(245, 208, 39, 0.9)')
    grad.addColorStop(0.9, 'rgba(255, 120, 40, 0.94)')
    grad.addColorStop(1.0, 'rgba(255, 42, 75, 0.98)')
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 1)
  const lut = ctx.getImageData(0, 0, 256, 1).data
  heatPalettes.set(key, lut)
  return lut
}

const getHeatBrush = (radius) => {
  const r = Math.max(10, Math.round(radius))
  if (brushCache.has(r)) return brushCache.get(r)
  const size = r * 2
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  g.addColorStop(0, 'rgba(0, 0, 0, 1)')
  g.addColorStop(0.35, 'rgba(0, 0, 0, 0.58)')
  g.addColorStop(0.7, 'rgba(0, 0, 0, 0.18)')
  g.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  brushCache.set(r, c)
  return c
}

const rasterizeHeatChannel = (pts, paletteName, w, h, radius, brush) => {
  if (!heatWorkCanvas) heatWorkCanvas = document.createElement('canvas')
  if (heatWorkCanvas.width !== w || heatWorkCanvas.height !== h) {
    heatWorkCanvas.width = w
    heatWorkCanvas.height = h
  }
  const wctx = heatWorkCanvas.getContext('2d', { willReadFrequently: true })
  wctx.clearRect(0, 0, w, h)

  // 根据样本规模自适应单点透明度，保证少量单区样本与全战区海量样本均具清晰梯度
  const densityGain = pts.length < 40 ? 0.48 : pts.length < 140 ? 0.32 : pts.length < 420 ? 0.22 : 0.14
  for (let i = 0; i < pts.length; i++) {
    const [lon, lat, weight = 0.7] = pts[i]
    const px = map.lngLatToContainer([lon, lat])
    if (!px) continue
    const x = px.x
    const y = px.y
    if (x < -radius || x > w + radius || y < -radius || y > h + radius) continue
    wctx.globalAlpha = Math.max(0.06, Math.min(0.68, weight * densityGain))
    wctx.drawImage(brush, x - radius, y - radius)
  }

  const img = wctx.getImageData(0, 0, w, h)
  const data = img.data
  const pal = ensureHeatPalette(paletteName)
  for (let i = 3; i < data.length; i += 4) {
    const a = data[i]
    if (a < 8) {
      data[i] = 0
      continue
    }
    const idx = a * 4
    data[i - 3] = pal[idx]
    data[i - 2] = pal[idx + 1]
    data[i - 1] = pal[idx + 2]
    data[i] = Math.min(225, Math.round(pal[idx + 3] * Math.min(1, a / 165 + 0.2)))
  }
  return img
}

const renderHeatmap = () => {
  if (!map || !heatmapCanvas) return
  const el = container.value
  if (!el || el.clientWidth < 2 || el.clientHeight < 2) return
  const w = el.clientWidth
  const h = el.clientHeight
  if (heatmapCanvas.width !== w || heatmapCanvas.height !== h) {
    heatmapCanvas.width = w
    heatmapCanvas.height = h
  }
  heatmapCanvas.style.width = `${w}px`
  heatmapCanvas.style.height = `${h}px`
  const ctx = heatmapCanvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  if (!props.heatmapVisible) return

  const rawLayers = Array.isArray(props.heatmapLayers) && props.heatmapLayers.length
    ? props.heatmapLayers.filter((l) => Array.isArray(l?.points) && l.points.length)
    : (props.heatmapPoints?.length ? [{ points: props.heatmapPoints, palette: 'default' }] : [])

  if (!rawLayers.length) return

  const zoom = map.getZoom ? map.getZoom() : 6
  const radius = Math.round(Math.max(18, Math.min(54, 28 * Math.pow(1.22, zoom - 6))))
  const brush = getHeatBrush(radius)

  if (rawLayers.length === 1) {
    const img = rasterizeHeatChannel(rawLayers[0].points, rawLayers[0].palette, w, h, radius, brush)
    ctx.putImageData(img, 0, 0)
    return
  }

  // 多通道叠加（如开机暖色 + 关机冷色）：使用 screen 混合，重合并存且各自色带鲜明不发灰
  if (!heatLayerCanvas) heatLayerCanvas = document.createElement('canvas')
  if (heatLayerCanvas.width !== w || heatLayerCanvas.height !== h) {
    heatLayerCanvas.width = w
    heatLayerCanvas.height = h
  }
  const lctx = heatLayerCanvas.getContext('2d')
  ctx.save()
  for (let i = 0; i < rawLayers.length; i++) {
    const img = rasterizeHeatChannel(rawLayers[i].points, rawLayers[i].palette, w, h, radius, brush)
    lctx.clearRect(0, 0, w, h)
    lctx.putImageData(img, 0, 0)
    ctx.globalCompositeOperation = i === 0 ? 'source-over' : 'screen'
    ctx.drawImage(heatLayerCanvas, 0, 0)
  }
  ctx.restore()
}

const initHeatmapLayer = () => {
  if (!map || !AMap || heatmapLayer) return
  heatmapCanvas = document.createElement('canvas')
  heatmapCanvas.style.pointerEvents = 'none'
  if (typeof AMap.CustomLayer === 'function') {
    heatmapLayer = new AMap.CustomLayer(heatmapCanvas, {
      zooms: [3, 18],
      zIndex: 22,
      alwaysRender: true,
    })
    heatmapLayer.render = renderHeatmap
    heatmapLayer.setMap(map)
  }
}

// ================= areas =================
const renderAreas = () => {
  if (!map) return
  areaOverlays.forEach((overlay) => overlay.setMap(null))
  areaOverlays = []
  areaLabelMarkers.forEach((m) => m.setMap(null))
  areaLabelMarkers = []
  props.areas.forEach((area) => {
    if (!area.coords || area.coords.length < 3) return
    const color = area.color || AREA_COLORS[area.kind] || '#5298ff'
    const isSelected = Boolean(props.selectedAreaId && area.id === props.selectedAreaId)
    const polygon = new AMap.Polygon({
      path: area.coords,
      strokeColor: color,
      strokeWeight: isSelected ? 2.6 : 1.5,
      strokeOpacity: isSelected ? 1 : 0.88,
      fillColor: color,
      fillOpacity: isSelected ? 0.28 : 0.15,
      zIndex: isSelected ? 38 : 30,
      bubble: true,
    })
    polygon.on('click', () => {
      if (!props.interactive) emit('area-click', area)
    })
    polygon.setMap(map)
    areaOverlays.push(polygon)

    if (props.showAreaLabels && area.name) {
      const center = area.center || [
        area.coords.reduce((s, c) => s + c[0], 0) / area.coords.length,
        area.coords.reduce((s, c) => s + c[1], 0) / area.coords.length,
      ]
      const el = document.createElement('div')
      el.className = `amapgis-area-tag${isSelected ? ' is-selected' : ''}`
      el.style.setProperty('--area-color', color)
      el.textContent = area.name
      const labelMarker = new AMap.Marker({
        position: center,
        content: el,
        anchor: 'center',
        zIndex: isSelected ? 45 : 34,
        bubble: true,
      })
      labelMarker.on('click', () => {
        if (!props.interactive) emit('area-click', area)
      })
      labelMarker.setMap(map)
      areaLabelMarkers.push(labelMarker)
    }
  })
}

// ================= points(div Marker,参照 msf-mark 写法) =================
const renderPoints = () => {
  if (!map) return
  pointMarkers.forEach((marker) => marker.setMap(null))
  pointMarkers = []
  props.points.forEach((point) => {
    if (!Number.isFinite(point.lon) || !Number.isFinite(point.lat)) return
    const size = point.size || 8
    const color = point.color || (point.kind === 'airport' ? '#e6b01d' : '#5298ff')
    const mark = document.createElement('div')
    mark.className = `amapgis-mark${point.kind === 'airport' ? ' amapgis-mark--airport' : ''}`
    mark.style.setProperty('--dot-size', `${size}px`)
    mark.style.setProperty('--kind-color', color)
    mark.innerHTML = `<i class="amapgis-dot"></i><span class="amapgis-label">${escapeHtml(point.name)}</span>`
    const marker = new AMap.Marker({
      position: [point.lon, point.lat],
      content: mark,
      offset: new AMap.Pixel(-size / 2, -size / 2),
      zIndex: 100,
    })
    marker.setMap(map)
    pointMarkers.push(marker)
  })
}

// ================= tracks =================
const renderTracks = () => {
  if (!map) return
  trackOverlays.forEach((overlay) => overlay.setMap(null))
  trackOverlays = []
  props.tracks.forEach((track) => {
    if (!track.coords || track.coords.length < 2) return
    const polyline = new AMap.Polyline({
      path: track.coords,
      strokeColor: track.color || '#5298ff',
      strokeWeight: track.width || 2.5,
      // 允许按轨迹设置不透明度(航段联动高亮:选中段 0.95、其余 0.35)
      strokeOpacity: Number.isFinite(track.opacity) ? track.opacity : 0.65,
      strokeStyle: track.dashed ? 'dashed' : 'solid',
      zIndex: track.zIndex || 40,
    })
    polyline.setMap(map)
    trackOverlays.push(polyline)
  })
}

// ================= 关系连线(无向;curveness 存在且非 0 时走贝塞尔曲线) =================
const renderLinks = () => {
  if (!map) return
  linkOverlays.forEach((overlay) => overlay.setMap(null))
  linkOverlays = []
  props.links.forEach((link) => {
    if (!link.coords || link.coords.length < 2) return
    const [p1, p2] = link.coords
    const common = {
      strokeColor: link.color || '#aa87f5',
      strokeWeight: 1.5,
      strokeOpacity: 0.75,
      strokeStyle: link.dashed === false ? 'solid' : 'dashed',
      zIndex: 35,
      bubble: true,
    }
    const dx = p2[0] - p1[0]
    const dy = p2[1] - p1[1]
    if (link.curveness && Math.hypot(dx, dy) > 0) {
      // 控制点:中点沿垂直方向偏移 curveness * 线段长度
      const ctrl = [(p1[0] + p2[0]) / 2 - dy * link.curveness, (p1[1] + p2[1]) / 2 + dx * link.curveness]
      const curve = new AMap.BezierCurve({ path: [p1, ctrl, p2], ...common })
      curve.setMap(map)
      linkOverlays.push(curve)
      return
    }
    const polyline = new AMap.Polyline({ path: link.coords, ...common })
    polyline.setMap(map)
    linkOverlays.push(polyline)
  })
}

// ================= 播放中的当前目标(脉冲扩散环 + 白色名称标注) =================
const renderMovingPoint = () => {
  if (!map) return
  if (movingMarker) {
    movingMarker.setMap(null)
    movingMarker = null
  }
  const mp = props.movingPoint
  if (!mp || !Number.isFinite(mp.lon) || !Number.isFinite(mp.lat)) return
  const size = 12
  const mark = document.createElement('div')
  mark.className = 'amapgis-mark amapgis-mark--moving'
  mark.style.setProperty('--dot-size', `${size}px`)
  mark.style.setProperty('--kind-color', mp.color || '#5298ff')
  mark.innerHTML = `<i class="amapgis-dot"></i><span class="amapgis-label amapgis-label--moving">${escapeHtml(
    mp.name || t('intelProduction.views.shared.gis.currentTarget')
  )}</span>`
  movingMarker = new AMap.Marker({
    position: [mp.lon, mp.lat],
    content: mark,
    offset: new AMap.Pixel(-size / 2, -size / 2),
    zIndex: 120,
  })
  movingMarker.setMap(map)
}

// ================= 圈选草稿 =================
const clearPreviewLine = () => {
  if (previewLine) {
    previewLine.setMap(null)
    previewLine = null
  }
}

const renderPreviewLine = () => {
  clearPreviewLine()
  if (!map || !AMap || !props.interactive || props.drawMode !== 'polygon') return
  const coords = props.draftCoords || []
  if (!coords.length || !hoverCoord) return
  const path = coords.length >= 2
    ? [coords[coords.length - 1], hoverCoord, coords[0]]
    : [coords[0], hoverCoord]
  previewLine = new AMap.Polyline({
    path,
    strokeColor: props.draftColor || '#f0c53a',
    strokeWeight: 1.5,
    strokeStyle: 'dashed',
    strokeOpacity: 0.78,
    zIndex: 52,
    bubble: true,
  })
  previewLine.setMap(map)
}

const renderDraft = () => {
  if (!map) return
  draftOverlays.forEach((overlay) => overlay.setMap(null))
  draftOverlays = []
  const coords = props.draftCoords || []
  const stroke = props.draftColor || '#f0c53a'
  if (coords.length >= 3) {
    const polygon = new AMap.Polygon({
      path: coords,
      strokeColor: stroke,
      strokeWeight: 2,
      strokeStyle: props.interactive && props.drawMode === 'polygon' ? 'dashed' : 'solid',
      fillColor: stroke,
      fillOpacity: 0.2,
      zIndex: 50,
      bubble: true,
    })
    polygon.setMap(map)
    draftOverlays.push(polygon)
  } else if (coords.length === 2) {
    const line = new AMap.Polyline({
      path: coords,
      strokeColor: stroke,
      strokeWeight: 2,
      strokeStyle: 'dashed',
      zIndex: 50,
      bubble: true,
    })
    line.setMap(map)
    draftOverlays.push(line)
  }
  // 自由手绘顶点较多时仅显示起止标记，多边形点选模式显示每个顶点
  const showAllVertices = props.drawMode !== 'freehand' || coords.length <= 12
  if (showAllVertices) {
    coords.forEach(([lon, lat], index) => {
      const circle = new AMap.CircleMarker({
        center: [lon, lat],
        radius: index === 0 ? 5 : 3.5,
        strokeColor: '#ffffff',
        strokeWeight: 1,
        fillColor: stroke,
        fillOpacity: 1,
        zIndex: 55,
        bubble: true,
      })
      circle.setMap(map)
      draftOverlays.push(circle)
    })
  }
  renderPreviewLine()
}

// ================= 交互(自由手绘 + 多边形点选) =================
const clearSketchOverlay = () => {
  if (sketchOverlay) {
    sketchOverlay.setMap(null)
    sketchOverlay = null
  }
}

const renderLiveSketch = () => {
  if (!map || !AMap || sketchPoints.length < 2) return
  const stroke = props.draftColor || '#f0c53a'
  if (!sketchOverlay) {
    sketchOverlay = new AMap.Polygon({
      path: sketchPoints,
      strokeColor: stroke,
      strokeWeight: 2.2,
      strokeStyle: 'solid',
      fillColor: stroke,
      fillOpacity: 0.22,
      zIndex: 58,
      bubble: true,
    })
    sketchOverlay.setMap(map)
  } else {
    sketchOverlay.setPath(sketchPoints)
  }
}

const finishFreehand = () => {
  if (!isSketching) return
  isSketching = false
  window.removeEventListener('mouseup', finishFreehand)
  const pts = sketchPoints.slice()
  sketchPoints = []
  lastSketchPixel = null
  clearSketchOverlay()
  if (pts.length >= 3) {
    emit('draft-change', pts)
    emit('draft-complete', pts)
  } else {
    emit('draft-too-short')
  }
}

const onMouseDown = (e) => {
  if (!props.interactive || props.drawMode !== 'freehand') return
  if (e.originEvent && e.originEvent.button !== 0) return
  isSketching = true
  const pt = [+e.lnglat.lng.toFixed(4), +e.lnglat.lat.toFixed(4)]
  sketchPoints = [pt]
  lastSketchPixel = e.pixel ? { x: e.pixel.x, y: e.pixel.y } : null
  clearSketchOverlay()
  window.addEventListener('mouseup', finishFreehand)
}

const onMouseMove = (e) => {
  if (!props.interactive) return
  if (props.drawMode === 'freehand') {
    if (!isSketching) return
    const px = e.pixel ? { x: e.pixel.x, y: e.pixel.y } : null
    if (px && lastSketchPixel && Math.hypot(px.x - lastSketchPixel.x, px.y - lastSketchPixel.y) < 7) {
      return
    }
    lastSketchPixel = px
    sketchPoints.push([+e.lnglat.lng.toFixed(4), +e.lnglat.lat.toFixed(4)])
    renderLiveSketch()
    return
  }
  hoverCoord = [+e.lnglat.lng.toFixed(4), +e.lnglat.lat.toFixed(4)]
  renderPreviewLine()
}

const onClick = (e) => {
  if (!props.interactive || props.drawMode !== 'polygon') return
  const pt = [+e.lnglat.lng.toFixed(4), +e.lnglat.lat.toFixed(4)]
  const cur = props.draftCoords || []
  const last = cur[cur.length - 1]
  if (last && Math.hypot(last[0] - pt[0], last[1] - pt[1]) < 0.0005) return
  emit('map-click', { lon: pt[0], lat: pt[1] })
  emit('draft-change', [...cur, pt])
}

const onDblClick = () => {
  if (!props.interactive || props.drawMode !== 'polygon') return
  const cur = props.draftCoords || []
  if (cur.length >= 3) {
    hoverCoord = null
    clearPreviewLine()
    emit('draft-complete', cur)
  }
}

const applyInteractive = () => {
  if (!map) return
  map.off('click', onClick)
  map.off('dblclick', onDblClick)
  map.off('mousedown', onMouseDown)
  map.off('mousemove', onMouseMove)
  map.off('mouseup', finishFreehand)
  window.removeEventListener('mouseup', finishFreehand)
  isSketching = false
  hoverCoord = null
  clearSketchOverlay()
  clearPreviewLine()

  map.setStatus({
    dragEnable: !props.interactive,
    doubleClickZoom: !props.interactive,
  })
  if (props.interactive) {
    map.on('click', onClick)
    map.on('dblclick', onDblClick)
    map.on('mousedown', onMouseDown)
    map.on('mousemove', onMouseMove)
    map.on('mouseup', finishFreehand)
  }
  renderDraft()
}

// ================= 图例(类名与全局 styles.css 的 .ip-gis-legend 规则对齐,父级需包裹 .ip-gis-wrap) =================
const legendItems = computed(() => {
  const items = []
  props.areas.forEach((a) =>
    items.push({ label: a.name, color: a.color || AREA_COLORS[a.kind] || '#5298ff', type: 'block' })
  )
  props.tracks.forEach((track) => {
    if (track.inLegend !== false)
      items.push({ label: track.name || t('intelProduction.views.shared.gis.track'), color: track.color || '#5298ff', type: 'line' })
  })
  if (props.points.some((p) => p.kind === 'airport')) {
    items.push({ label: t('intelProduction.views.shared.gis.airport'), color: '#e6b01d', type: 'dot' })
  }
  return items.slice(0, 8)
})

// ================= 全屏显示 =================
// 右下角按钮切换:给 GIS 元素框(优先外层 .ip-gis-wrap / 工作区地图 / 结果地图容器,
// 携带图例、角标与圈选工具条一起全屏)加 .is-gis-fullscreen,样式见 styles.css。
const FULLSCREEN_CLASS = 'is-gis-fullscreen'
const FULLSCREEN_FRAME_SELECTOR = '.ip-gis-wrap, .ip-workbench-map, .ip-result-map'
const isFullscreen = ref(false)
let fullscreenFrame = null

const resolveFullscreenFrame = () => {
  const el = host.value
  if (!el) return null
  return el.closest(FULLSCREEN_FRAME_SELECTOR) || el
}

// 尺寸切换后让高德重算画布,并按数据包络重新适配视口,保证全屏/还原两种尺寸下内容都铺满
const syncMapLayout = () => {
  if (!map) return
  map.resize()
  applyViewport()
}

// 弹窗(如工作区"保存区域"输入框)打开时不抢 Escape 键
const hasBlockingOverlay = () =>
  !!document.querySelector('.el-message-box__wrapper, .el-message-box, .el-overlay:not([style*="display: none"])')

const onFullscreenKeydown = (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || hasBlockingOverlay()) return
  exitFullscreen()
}

const exitFullscreen = () => {
  if (!isFullscreen.value) return
  if (fullscreenFrame) fullscreenFrame.classList.remove(FULLSCREEN_CLASS)
  fullscreenFrame = null
  isFullscreen.value = false
  window.removeEventListener('keydown', onFullscreenKeydown)
  syncMapLayout()
}

const toggleFullscreen = () => {
  if (isFullscreen.value) {
    exitFullscreen()
    return
  }
  fullscreenFrame = resolveFullscreenFrame()
  if (!fullscreenFrame) return
  fullscreenFrame.classList.add(FULLSCREEN_CLASS)
  isFullscreen.value = true
  window.addEventListener('keydown', onFullscreenKeydown)
  syncMapLayout()
}

watch(() => [props.heatmapPoints, props.heatmapLayers, props.heatmapVisible], renderHeatmap, { deep: true })
watch(() => [props.areas, props.selectedAreaId, props.showAreaLabels], renderAreas, { deep: true })
watch(() => props.points, renderPoints, { deep: true })
watch(() => props.tracks, renderTracks, { deep: true })
watch(() => props.links, renderLinks, { deep: true })
watch(() => props.movingPoint, renderMovingPoint, { deep: true })
watch(() => [props.draftCoords, props.draftColor, props.drawMode], renderDraft, { deep: true })
watch(
  () => [props.viewport && props.viewport.lonMin, props.viewport && props.viewport.lonMax, props.viewport && props.viewport.latMin, props.viewport && props.viewport.latMax],
  applyViewport
)
watch(() => [props.interactive, props.drawMode], applyInteractive)

onMounted(async () => {
  try {
    AMap = await loadAMap()
    map = new AMap.Map(container.value, {
      center: [-5, 32],
      zoom: 6,
      zooms: [3, 18],
      layers: [createArcgisTileLayer(AMap, 0.92)],
      showLabel: false,
      viewMode: '2D',
      animateEnable: false,
      resizeEnable: true,
    })
    initHeatmapLayer()
    renderAreas()
    renderPoints()
    renderTracks()
    renderLinks()
    renderMovingPoint()
    renderDraft()
    applyInteractive()
    applyViewport()
    renderHeatmap()
    map.on('mapmove', renderHeatmap)
    map.on('zoomchange', renderHeatmap)
    map.on('resize', renderHeatmap)
    // 页签切换只改变 display,不会触发 window resize;用 ResizeObserver 监听容器尺寸,
    // 一旦从 0 变为可见就补做一次视口适配,否则地图会停留在最小缩放级别。
    // 仅在尺寸真正变化时处理,避免 resize() 自身再次触发观察回调形成循环
    if (typeof ResizeObserver !== 'undefined') {
      let lastW = 0
      let lastH = 0
      sizeObserver = new ResizeObserver((entries) => {
        if (!map) return
        const box = entries[0] && entries[0].contentRect
        const w = box ? Math.round(box.width) : container.value.clientWidth
        const h = box ? Math.round(box.height) : container.value.clientHeight
        if (w === lastW && h === lastH) return
        lastW = w
        lastH = h
        if (w < 2 || h < 2) {
          // 容器被隐藏(页签切换 display:none)时退出全屏,避免回到该页签后仍是全屏态
          if (isFullscreen.value) exitFullscreen()
          return
        }
        map.resize()
        if (viewportPending) applyViewport()
        renderHeatmap()
      })
      sizeObserver.observe(container.value)
    }
  } catch {
    mapError.value = true
  }
})

onDeactivated(() => {
  // keep-alive 缓存视图被切走时同步退出全屏
  if (isFullscreen.value) exitFullscreen()
})

onBeforeUnmount(() => {
  if (isFullscreen.value) exitFullscreen()
  window.removeEventListener('keydown', onFullscreenKeydown)
  if (sizeObserver) {
    sizeObserver.disconnect()
    sizeObserver = null
  }
  if (!map) return
  window.removeEventListener('mouseup', finishFreehand)
  map.off('mapmove', renderHeatmap)
  map.off('zoomchange', renderHeatmap)
  map.off('resize', renderHeatmap)
  if (heatmapLayer) {
    heatmapLayer.setMap(null)
    heatmapLayer = null
  }
  heatmapCanvas = null
  heatWorkCanvas = null
  heatLayerCanvas = null
  areaOverlays.forEach((overlay) => overlay.setMap(null))
  areaLabelMarkers.forEach((m) => m.setMap(null))
  pointMarkers.forEach((marker) => marker.setMap(null))
  trackOverlays.forEach((overlay) => overlay.setMap(null))
  linkOverlays.forEach((overlay) => overlay.setMap(null))
  if (movingMarker) movingMarker.setMap(null)
  draftOverlays.forEach((overlay) => overlay.setMap(null))
  clearPreviewLine()
  clearSketchOverlay()
  map.off('click', onClick)
  map.off('dblclick', onDblClick)
  map.off('mousedown', onMouseDown)
  map.off('mousemove', onMouseMove)
  map.off('mouseup', finishFreehand)
  map.destroy()
  map = null
  AMap = null
})
</script>

<style scoped lang="scss">
.amapgis-attribution { right: 46px; }
.amapgis-host {
  position: relative;
  width: 100%;
  min-height: 300px;
  background: #151e2b;
}
.amapgis-host.is-drawing :deep(.amap-container),
.amapgis-host.is-drawing :deep(.amap-maps),
.amapgis-host.is-drawing :deep(.amap-layer) {
  cursor: crosshair !important;
}
:deep(.amapgis-area-tag) {
  padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--area-color, #64b8ff) 55%, transparent);
  border-radius: 3px;
  background: rgba(8, 20, 35, 0.82);
  color: #e6f1fc;
  font-size: 14px;
  line-height: 1.3;
  white-space: nowrap;
  pointer-events: auto;
  user-select: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}
:deep(.amapgis-area-tag.is-selected) {
  border-color: var(--area-color, #64b8ff);
  background: color-mix(in srgb, var(--area-color, #64b8ff) 25%, #081525);
  color: #ffffff;
  font-weight: 600;
}
.amapgis-canvas {
  width: 100%;
  height: 100%;
  min-height: 300px;
  background: #0a1424;
}
:deep(.amap-container) {
  background: #0a1424 !important;
  background-image: none !important;
}
.amapgis-notice {
  position: absolute;
  top: 16px;
  left: 16px;
  width: min(420px, calc(100% - 32px));
  z-index: 5;
}
.amapgis-fs-btn {
  position: absolute;
  right: 10px;
  bottom: 8px;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 3px;
  background: rgba(22, 22, 26, 0.72);
  color: var(--custom-text-color-secondary);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s, background 0.2s;
  .iconfont {
    font-size: 14px;
    line-height: 1;
  }
  &:hover {
    color: #ebf4fe;
    border-color: var(--custom-color-primary);
    background: rgba(31, 89, 154, 0.55);
  }
  &.is-active {
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
    background: rgba(31, 89, 154, 0.38);
  }
}
.legend-block {
  width: 10px;
  height: 10px;
  border-radius: 2px;
}
:deep(.amapgis-mark) {
  position: relative;
  .amapgis-dot {
    display: block;
    width: var(--dot-size, 8px);
    height: var(--dot-size, 8px);
    border-radius: 50%;
    background: var(--kind-color, #5298ff);
    box-shadow: 0 0 6px rgba(0, 0, 0, 0.6);
  }
  &.amapgis-mark--airport .amapgis-dot {
    border-radius: 2px;
  }
  &.amapgis-mark--moving {
    .amapgis-dot {
      position: relative;
      &::after {
        content: '';
        position: absolute;
        inset: -3px;
        border: 2px solid var(--kind-color, #5298ff);
        border-radius: 50%;
        animation: amapgis-pulse 1.8s ease-out infinite;
        pointer-events: none;
      }
    }
    .amapgis-label--moving {
      color: #fff;
    }
  }
  .amapgis-label {
    position: absolute;
    left: 10px;
    top: -14px;
    display: block;
    white-space: nowrap;
    font-size: 14px;
    line-height: 14px;
    color: var(--kind-color, #5298ff);
    text-shadow:
      0 0 3px #000,
      0 0 3px #000,
      0 0 5px #000;
    pointer-events: none;
  }
}
@keyframes amapgis-pulse {
  0% {
    transform: scale(0.5);
    opacity: 0.9;
  }
  100% {
    transform: scale(3);
    opacity: 0;
  }
}
</style>
