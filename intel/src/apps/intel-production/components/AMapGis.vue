<template>
  <div ref="host" class="amapgis-host" :style="{ height: typeof height === 'number' ? `${height}px` : height }">
    <div ref="container" class="amapgis-canvas"></div>
    <div v-if="legendItems.length" class="ip-gis-legend">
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
import { getArcgisImageryTileUrl } from '../../../../../src/shared/ew-knowledge-bridge.js'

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
  // 交互模式:true 时点击地图 emit('map-click', { lon, lat })
  interactive: { type: Boolean, default: false },
  // 显式视口:{ lonMin, lonMax, latMin, latMax };null 时自动 fit 数据包络
  viewport: { type: Object, default: null },
  height: { type: [Number, String], default: '100%' },
})
const emit = defineEmits(['map-click'])

const container = ref(null)
const host = ref(null)
const mapError = ref(false)
let AMap = null
let map = null
let satelliteLayer = null
let areaOverlays = []
let pointMarkers = []
let trackOverlays = []
let linkOverlays = []
let movingMarker = null
let draftOverlays = []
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
      [Math.min(...lons) - 0.5, Math.min(...lats) - 0.5],
      [Math.max(...lons) + 0.5, Math.max(...lats) + 0.5]
    )
  )
}

// ================= areas =================
const renderAreas = () => {
  if (!map) return
  areaOverlays.forEach((overlay) => overlay.setMap(null))
  areaOverlays = []
  props.areas.forEach((area) => {
    if (!area.coords || area.coords.length < 3) return
    const color = area.color || AREA_COLORS[area.kind] || '#5298ff'
    const polygon = new AMap.Polygon({
      path: area.coords,
      strokeColor: color,
      strokeWeight: 1.5,
      strokeOpacity: 0.9,
      fillColor: color,
      fillOpacity: 0.15,
      zIndex: 30,
    })
    polygon.setMap(map)
    areaOverlays.push(polygon)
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
const renderDraft = () => {
  if (!map) return
  draftOverlays.forEach((overlay) => overlay.setMap(null))
  draftOverlays = []
  const coords = props.draftCoords || []
  if (coords.length >= 2) {
    const polygon = new AMap.Polygon({
      path: coords,
      strokeColor: '#f0c53a',
      strokeWeight: 1.5,
      strokeStyle: 'dashed',
      fillColor: '#f0c53a',
      fillOpacity: 0.12,
      zIndex: 50,
    })
    polygon.setMap(map)
    draftOverlays.push(polygon)
  }
  coords.forEach(([lon, lat], index) => {
    const circle = new AMap.CircleMarker({
      center: [lon, lat],
      radius: index === 0 ? 4 : 3,
      strokeColor: '#f0c53a',
      fillColor: '#f0c53a',
      fillOpacity: 1,
      zIndex: 51,
    })
    circle.setMap(map)
    draftOverlays.push(circle)
  })
}

// ================= 交互(圈选取点) =================
const onClick = (e) => {
  emit('map-click', { lon: e.lnglat.lng, lat: e.lnglat.lat })
}

const applyInteractive = () => {
  if (!map) return
  map.setStatus({ dragEnable: !props.interactive })
  if (props.interactive) map.on('click', onClick)
  else map.off('click', onClick)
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

watch(() => props.areas, renderAreas, { deep: true })
watch(() => props.points, renderPoints, { deep: true })
watch(() => props.tracks, renderTracks, { deep: true })
watch(() => props.links, renderLinks, { deep: true })
watch(() => props.movingPoint, renderMovingPoint, { deep: true })
watch(() => props.draftCoords, renderDraft, { deep: true })
watch(
  () => [props.viewport && props.viewport.lonMin, props.viewport && props.viewport.lonMax, props.viewport && props.viewport.latMin, props.viewport && props.viewport.latMax],
  applyViewport
)
watch(() => props.interactive, applyInteractive)

onMounted(async () => {
  try {
    AMap = await loadAMap()
    map = new AMap.Map(container.value, {
      center: [-5, 32],
      zoom: 6,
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
    renderAreas()
    renderPoints()
    renderTracks()
    renderLinks()
    renderMovingPoint()
    renderDraft()
    applyInteractive()
    applyViewport()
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
  areaOverlays.forEach((overlay) => overlay.setMap(null))
  pointMarkers.forEach((marker) => marker.setMap(null))
  trackOverlays.forEach((overlay) => overlay.setMap(null))
  linkOverlays.forEach((overlay) => overlay.setMap(null))
  if (movingMarker) movingMarker.setMap(null)
  draftOverlays.forEach((overlay) => overlay.setMap(null))
  map.off('click', onClick)
  map.destroy()
  map = null
  satelliteLayer = null
  AMap = null
})
</script>

<style scoped lang="scss">
.amapgis-host {
  position: relative;
  width: 100%;
  min-height: 300px;
  background: #151e2b;
}
.amapgis-canvas {
  width: 100%;
  height: 100%;
  min-height: 300px;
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
    font-size: 12px;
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
