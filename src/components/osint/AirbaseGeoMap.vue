<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { mdiCrosshairsGps, mdiMinus, mdiPlus } from '@mdi/js'
import IconGlyph from '../IconGlyph.vue'
import GisAttribution from '../GisAttribution.vue'
import { projectMercator, visibleArcgisTiles } from '../../shared/arcgis-basemap.js'

const props = defineProps({
  name: { type: String, default: '' },
  icao: { type: String, default: '' },
  lat: { type: [Number, String], default: null },
  lon: { type: [Number, String], default: null },
  elevation: { type: [Number, String], default: '' },
  country: { type: String, default: '' },
  nearbyBases: { type: Array, default: () => [] },
})

const emit = defineEmits(['select-base'])

// 地理投影范围：北非 / 西非 / 地中海（经度 -22° ~ 32°，纬度 8° ~ 44°）
const VIEW_W = 720
const VIEW_H = 320
const LON_MIN = -22
const LON_MAX = 32
const LAT_MIN = 8
const LAT_MAX = 44
const [originX, originY] = projectMercator([LON_MIN, LAT_MAX])
const mapScale = VIEW_W / ((LON_MAX - LON_MIN) / 360)

function project(lon, lat) {
  const [x, y] = projectMercator([lon, lat])
  return [(x - originX) * mapScale, (y - originY) * mapScale]
}

function toPoints(coords) {
  return coords.map(([lon, lat]) => {
    const [x, y] = project(lon, lat)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
}

// 七国（地区）简化边界高亮层（摩洛哥、突尼斯、利比亚、尼日尔、马里、毛里塔尼亚、西撒哈拉）
const FOCUS_COUNTRIES = [
  {
    iso: 'MAR', label: '摩洛哥', center: [-6.8, 32.4],
    coords: [[-9.6, 30.0], [-9.6, 31.6], [-7.6, 33.6], [-5.8, 35.8], [-2.2, 35.1], [-1.8, 32.2], [-3.8, 30.8], [-8.6, 27.7], [-13.2, 27.7]],
  },
  {
    iso: 'ESH', label: '西撒哈拉', center: [-13.2, 24.4],
    coords: [[-13.2, 27.7], [-8.6, 27.7], [-8.6, 26.0], [-12.0, 26.0], [-12.0, 21.3], [-17.0, 20.8], [-15.9, 23.7]],
  },
  {
    iso: 'MRT', label: '毛里塔尼亚', center: [-10.8, 19.6],
    coords: [[-17.0, 20.8], [-12.0, 21.3], [-12.0, 26.0], [-8.6, 26.0], [-4.8, 25.0], [-5.5, 15.5], [-12.2, 14.8], [-16.1, 16.2]],
  },
  {
    iso: 'MLI', label: '马里', center: [-3.5, 17.5],
    coords: [[-4.8, 25.0], [4.2, 19.1], [4.2, 15.0], [-0.2, 14.5], [-5.5, 10.5], [-11.4, 12.4], [-12.2, 14.8], [-5.5, 15.5]],
  },
  {
    iso: 'NER', label: '尼日尔', center: [9.0, 17.4],
    coords: [[4.2, 19.1], [11.9, 23.5], [15.9, 20.4], [14.2, 13.8], [3.6, 11.7], [0.2, 14.9], [4.2, 15.0]],
  },
  {
    iso: 'TUN', label: '突尼斯', center: [9.5, 34.4],
    coords: [[8.5, 37.0], [10.3, 37.3], [11.1, 36.8], [10.6, 34.7], [11.5, 33.2], [9.5, 30.2], [7.8, 33.8]],
  },
  {
    iso: 'LBY', label: '利比亚', center: [17.4, 27.2],
    coords: [[11.5, 33.2], [13.2, 32.9], [15.2, 32.3], [20.1, 32.9], [25.2, 31.6], [25.0, 20.0], [15.9, 20.4], [11.9, 23.5], [9.5, 30.2]],
  },
]

const validCoordinate = value => value !== null && value !== '' && Number.isFinite(Number(value))
const hasCoords = computed(() => validCoordinate(props.lat) && validCoordinate(props.lon))
const parsedLat = computed(() => hasCoords.value ? Number(props.lat) : 33.8)
const parsedLon = computed(() => hasCoords.value ? Number(props.lon) : -6.5)

const mapHost = ref(null)
const viewportScale = ref(1)
const zoom = ref(2.4)
const panX = ref(0)
const panY = ref(0)
const dragging = ref(false)
let dragStart = { x: 0, y: 0, px: 0, py: 0 }

const targetPoint = computed(() => project(parsedLon.value, parsedLat.value))
const tiles = computed(() => {
  const scale = zoom.value * mapScale
  const display = viewportScale.value
  const worldBounds = [
    originX - panX.value / scale,
    originY - panY.value / scale,
    originX + (VIEW_W - panX.value) / scale,
    originY + (VIEW_H - panY.value) / scale,
  ]
  return visibleArcgisTiles(worldBounds, VIEW_W * display, VIEW_H * display).map(tile => ({
    ...tile, x: tile.x / display, y: tile.y / display, width: tile.width / display, height: tile.height / display,
  }))
})

let mapObserver
onMounted(() => {
  mapObserver = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    viewportScale.value = Math.max(width / VIEW_W, height / VIEW_H) || 1
  })
  mapObserver.observe(mapHost.value)
})
onBeforeUnmount(() => mapObserver?.disconnect())

function recenter(targetZoom = 2.4) {
  zoom.value = targetZoom
  const [tx, ty] = targetPoint.value
  panX.value = VIEW_W / 2 - tx * zoom.value
  panY.value = VIEW_H / 2 - ty * zoom.value
}

watch(() => [props.lat, props.lon, props.icao], () => recenter(2.4), { immediate: true })

function zoomBy(delta) {
  const next = Math.min(6.5, Math.max(1.0, Number((zoom.value + delta).toFixed(2))))
  const ratio = next / zoom.value
  panX.value = VIEW_W / 2 - (VIEW_W / 2 - panX.value) * ratio
  panY.value = VIEW_H / 2 - (VIEW_H / 2 - panY.value) * ratio
  zoom.value = next
}

function onWheel(event) {
  event.preventDefault()
  zoomBy(event.deltaY < 0 ? 0.35 : -0.35)
}

function onPointerDown(event) {
  dragging.value = true
  dragStart = { x: event.clientX, y: event.clientY, px: panX.value, py: panY.value }
}
function onPointerMove(event) {
  if (!dragging.value) return
  panX.value = dragStart.px + (event.clientX - dragStart.x)
  panY.value = dragStart.py + (event.clientY - dragStart.y)
}
function onPointerUp() {
  dragging.value = false
}

const graticuleLons = [-20, -10, 0, 10, 20, 30]
const graticuleLats = [10, 15, 20, 25, 30, 35, 40]

const coordLabel = computed(() => {
  if (!hasCoords.value) return '坐标待核实'
  const latStr = `${Math.abs(parsedLat.value).toFixed(4)}° ${parsedLat.value >= 0 ? 'N' : 'S'}`
  const lonStr = `${Math.abs(parsedLon.value).toFixed(4)}° ${parsedLon.value >= 0 ? 'E' : 'W'}`
  const elev = props.elevation !== '' && props.elevation !== null && props.elevation !== undefined ? ` · ELEV ${props.elevation} m` : ''
  return `${latStr}, ${lonStr}${elev}`
})

const validNearby = computed(() => (props.nearbyBases || [])
  .filter((b) => validCoordinate(b.lat) && validCoordinate(b.lon) && b.icao !== props.icao)
  .map((b) => {
    const [x, y] = project(Number(b.lon), Number(b.lat))
    return { ...b, x, y }
  }))
</script>

<template>
  <div
    ref="mapHost"
    class="geo-map-wrap"
    :class="{ 'is-dragging': dragging }"
    @wheel="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointerleave="onPointerUp"
  >
    <svg class="geo-svg" :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="`${name} 地理定位图`">
      <defs>
        <filter id="beaconGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g class="geo-imagery" aria-hidden="true">
        <image v-for="tile in tiles" :key="tile.key" :href="tile.url" :x="tile.x" :y="tile.y" :width="tile.width" :height="tile.height" preserveAspectRatio="none" />
      </g>

      <g :transform="`translate(${panX.toFixed(1)}, ${panY.toFixed(1)}) scale(${zoom})`">
        <!-- 经纬网 -->
        <g class="graticule" :stroke-width="0.6 / zoom">
          <line
            v-for="lon in graticuleLons"
            :key="'lon-' + lon"
            :x1="project(lon, LAT_MAX)[0]"
            :y1="project(lon, LAT_MAX)[1]"
            :x2="project(lon, LAT_MIN)[0]"
            :y2="project(lon, LAT_MIN)[1]"
          />
          <line
            v-for="lat in graticuleLats"
            :key="'lat-' + lat"
            :x1="project(LON_MIN, lat)[0]"
            :y1="project(LON_MIN, lat)[1]"
            :x2="project(LON_MAX, lat)[0]"
            :y2="project(LON_MAX, lat)[1]"
          />
        </g>

        <!-- 七国（地区）边界高亮层 -->
        <g v-for="c in FOCUS_COUNTRIES" :key="c.iso">
          <polygon
            :points="toPoints(c.coords)"
            class="country-poly"
            :class="{ 'is-active': c.label === country }"
            :stroke-width="0.8 / zoom"
          />
          <text
            :x="project(c.center[0], c.center[1])[0]"
            :y="project(c.center[0], c.center[1])[1]"
            class="country-label"
            :font-size="12 / (zoom * viewportScale)"
          >{{ c.label }}</text>
        </g>

        <!-- 周边已收录基地点位 -->
        <g
          v-for="base in validNearby"
          :key="base.id"
          class="nearby-pin"
          @pointerdown.stop
          @click.stop="emit('select-base', base)"
        >
          <circle :cx="base.x" :cy="base.y" :r="2.4 / zoom" />
          <title>{{ base.name }} ({{ base.icao || base.country }})</title>
        </g>

        <!-- 当前基地脉冲定位点 + ICAO 标签 -->
        <g v-if="hasCoords" class="target-beacon">
          <circle class="beacon-ring ring-1" :cx="targetPoint[0]" :cy="targetPoint[1]" :r="10 / zoom" :stroke-width="1.2 / zoom" />
          <circle class="beacon-ring ring-2" :cx="targetPoint[0]" :cy="targetPoint[1]" :r="17 / zoom" :stroke-width="0.8 / zoom" />
          <line
            :x1="targetPoint[0] - 12 / zoom" :y1="targetPoint[1]"
            :x2="targetPoint[0] + 12 / zoom" :y2="targetPoint[1]"
            class="beacon-cross" :stroke-width="0.7 / zoom"
          />
          <line
            :x1="targetPoint[0]" :y1="targetPoint[1] - 12 / zoom"
            :x2="targetPoint[0]" :y2="targetPoint[1] + 12 / zoom"
            class="beacon-cross" :stroke-width="0.7 / zoom"
          />
          <circle class="beacon-core" :cx="targetPoint[0]" :cy="targetPoint[1]" :r="3.8 / zoom" filter="url(#beaconGlow)" />
          <g :transform="`translate(${targetPoint[0] + 9 / zoom}, ${targetPoint[1] - 8 / zoom})`">
            <rect
              x="0" :y="-10 / zoom"
              :width="Math.max(46, (icao || 'BASE').length * 7.5 + 14) / (zoom * viewportScale)"
              :height="16 / zoom"
              :rx="2 / zoom"
              class="icao-tag-bg"
              :stroke-width="0.8 / zoom"
            />
            <text :x="6 / zoom" :y="1 / zoom" class="icao-tag-text" :font-size="12 / (zoom * viewportScale)">{{ icao || 'BASE' }}</text>
          </g>
        </g>
      </g>
    </svg>

    <!-- 左上角 GEO // ICAO 徽标 -->
    <div class="geo-badge">
      <span class="geo-dot"></span>
      <b>GEO // {{ icao || 'LOC' }}</b>
      <em>卫星底图</em>
    </div>

    <!-- 右上角缩放与定位控件 -->
    <div class="geo-controls" @pointerdown.stop>
      <button type="button" title="放大" @click="zoomBy(0.5)"><IconGlyph :path="mdiPlus" :size="14" /></button>
      <button type="button" title="缩小" @click="zoomBy(-0.5)"><IconGlyph :path="mdiMinus" :size="14" /></button>
      <button type="button" class="geo-locate" title="重新定位到当前基地" @click="recenter(2.4)">
        <IconGlyph :path="mdiCrosshairsGps" :size="13" />
        <span>定位</span>
      </button>
    </div>

    <!-- 左下角十进制度坐标浮标 -->
    <div class="geo-coords">
      <span>{{ coordLabel }}</span>
      <em>{{ zoom.toFixed(1) }}×</em>
    </div>
    <GisAttribution />
  </div>
</template>

<style scoped>
.geo-map-wrap {
  position: relative;
  height: 246px;
  margin-bottom: 10px;
  overflow: hidden;
  border: 1px solid #1e3552;
  border-radius: 4px;
  background: #061222;
  cursor: grab;
  user-select: none;
}
.geo-map-wrap.is-dragging { cursor: grabbing; }
.geo-svg { display: block; width: 100%; height: 100%; }

.geo-imagery { opacity: .86; pointer-events: none; }
.graticule line { stroke: rgba(100, 184, 255, 0.22); stroke-dasharray: 2 3; }
.country-poly { fill: rgba(24, 52, 82, 0.1); stroke: rgba(100, 184, 255, 0.55); transition: fill 0.2s ease; }
.country-poly.is-active { fill: rgba(36, 124, 255, 0.22); stroke: rgba(100, 184, 255, 0.65); }
.country-label {
  fill: #d9e9fa;
  stroke: #071422;
  stroke-width: 2px;
  paint-order: stroke;
  vector-effect: non-scaling-stroke;
  font-family: 'Microsoft YaHei', sans-serif;
  text-anchor: middle;
  pointer-events: none;
}

.nearby-pin { cursor: pointer; }
.nearby-pin circle { fill: rgba(100, 184, 255, 0.45); stroke: rgba(226, 236, 245, 0.6); stroke-width: 0.4; }
.nearby-pin:hover circle { fill: #17c7bb; }

.beacon-core { fill: #64b8ff; stroke: #ffffff; stroke-width: 0.6; }
.beacon-cross { stroke: rgba(100, 184, 255, 0.48); }
.beacon-ring { fill: none; stroke: #64b8ff; opacity: 0.7; animation: geo-pulse 2.4s infinite ease-out; }
.beacon-ring.ring-2 { animation-delay: 1.1s; opacity: 0.36; }
@keyframes geo-pulse {
  0% { opacity: 0.85; }
  100% { opacity: 0.1; }
}
.icao-tag-bg { fill: rgba(6, 16, 28, 0.9); stroke: rgba(100, 184, 255, 0.72); }
.icao-tag-text { fill: #dcecff; font-family: Consolas, monospace; font-weight: 600; }

.geo-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 9px;
  border: 1px solid rgba(100, 184, 255, 0.35);
  border-radius: 3px;
  background: rgba(6, 16, 28, 0.84);
  backdrop-filter: blur(4px);
}
.geo-dot { width: 6px; height: 6px; border-radius: 50%; background: #64b8ff; box-shadow: 0 0 8px #64b8ff; }
.geo-badge b { font-family: Consolas, monospace; font-size: 12px; letter-spacing: 0.6px; color: #dcecff; }
.geo-badge em { font-style: normal; font-size: 12px; color: #7c93ad; }

.geo-controls {
  position: absolute;
  top: 10px;
  right: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.geo-controls button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 28px;
  height: 26px;
  padding: 0 7px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: rgba(8, 20, 36, 0.88);
  color: #c5d4e4;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.18s ease, color 0.18s ease;
}
.geo-controls button:hover { border-color: #64b8ff; color: #64b8ff; }

.geo-coords {
  position: absolute;
  bottom: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 3px 9px;
  border: 1px solid #1a2c44;
  border-radius: 3px;
  background: rgba(6, 16, 28, 0.86);
  font-family: Consolas, monospace;
  font-size: 12px;
  color: #9fc9ee;
}
.geo-coords em { font-style: normal; color: #5a6b80; }
</style>
