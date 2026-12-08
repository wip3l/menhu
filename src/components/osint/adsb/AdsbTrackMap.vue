<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { mdiAirplane, mdiCrosshairsGps, mdiMinus, mdiPause, mdiPlay, mdiPlus, mdiSkipBackward, mdiSkipForward } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import GisAttribution from '../../GisAttribution.vue'
import { projectMercator, visibleArcgisTiles } from '../../../shared/arcgis-basemap.js'
import { archiveUrl, corridorById, formatClock, trackPoint } from '../../../osint/adsb/model.js'

const props = defineProps({
  flights: { type: Array, required: true },
  airports: { type: Array, required: true },
  selected: { type: Object, default: null },
  offset: { type: Number, default: 0 },
  evidence: { type: Array, default: () => [] },
  evidenceLabel: { type: String, default: '' },
  network: { type: Object, default: null },
  allowMulti: Boolean,
  showEndpoints: Boolean,
})
const emit = defineEmits(['select', 'seek'])
const host = ref(null)
const size = ref([880, 416])
const zoom = ref(1)
const centerOffset = ref([0, 0])
const minute = ref(0)
const playing = ref(false)
const speed = ref(1)
const multi = ref(false)
const layers = ref(['tracks', 'airports', 'evidence'])
const timelineRange = ref(null)
let observer
let frame = 0
let drag = null

const projected = computed(() => props.flights.map(flight => ({
  flight,
  points: flight.points.map(point => projectMercator(point.coords)),
})))
const stations = computed(() => props.airports.map(item => ({ ...item, point: projectMercator(item.coords) })))
const bounds = computed(() => {
  const points = [...projected.value.flatMap(item => item.points), ...stations.value.map(item => item.point)]
  if (!points.length) points.push(projectMercator([-18, 18]), projectMercator([42, 52]))
  const x = points.map(point => point[0])
  const y = points.map(point => point[1])
  const [left, right] = [Math.min(...x), Math.max(...x)]
  const [top, bottom] = [Math.min(...y), Math.max(...y)]
  const [width, height] = size.value
  const scale = Math.min(width / Math.max((right - left) * 1.25, 0.022), height / Math.max((bottom - top) * 1.25, 0.022)) * zoom.value
  const center = [(left + right) / 2 + centerOffset.value[0], (top + bottom) / 2 + centerOffset.value[1]]
  return { scale, left: center[0] - width / (2 * scale), top: center[1] - height / (2 * scale),
    right: center[0] + width / (2 * scale), bottom: center[1] + height / (2 * scale) }
})
const tiles = computed(() => {
  const { left, top, right, bottom } = bounds.value
  return visibleArcgisTiles([left, top, right, bottom], ...size.value)
})
function toScreen([x, y]) {
  return [(x - bounds.value.left) * bounds.value.scale, (y - bounds.value.top) * bounds.value.scale]
}
const lines = computed(() => projected.value.map(({ flight, points }) => ({
  flight,
  color: corridorById[flight.corridor]?.color || '#f6c273',
  points: points.map(point => toScreen(point).join(',')).join(' '),
  active: props.selected?.id === flight.id,
})).sort((a, b) => Number(a.active) - Number(b.active)))
const activePoint = computed(() => props.selected ? trackPoint(props.selected, minute.value) : null)
const limits = computed(() => {
  if (!multi.value) return props.selected && [props.selected.start, props.selected.end]
  if (!props.flights.length) return null
  return [Math.min(...props.flights.map(flight => flight.start)), Math.max(...props.flights.map(flight => flight.end))]
})
const range = computed(() => multi.value && timelineRange.value ? timelineRange.value : limits.value)
const timeline = computed(() => {
  if (!multi.value || !range.value) return []
  const [start, end] = range.value
  const width = Math.max(1, end - start)
  return props.flights.filter(flight => flight.end >= start && flight.start <= end).map(flight => ({
    flight,
    left: (Math.max(flight.start, start) - start) / width * 100,
    width: (Math.min(flight.end, end) - Math.max(flight.start, start)) / width * 100,
  }))
})
const playhead = computed(() => range.value ? (minute.value - range.value[0]) / Math.max(1, range.value[1] - range.value[0]) * 100 : 0)
const aircraftMarkers = computed(() => {
  const list = multi.value
    ? props.flights.filter(flight => minute.value >= flight.start && minute.value <= flight.end)
    : props.selected ? [props.selected] : []
  return list.map(flight => ({ flight, point: trackPoint(flight, minute.value) }))
    .map(marker => ({ ...marker, position: toScreen(projectMercator(marker.point.coords)) }))
})
const endpoints = computed(() => props.showEndpoints && props.selected ? [
  { name: '观测起点', point: props.selected.points[0], color: '#52d3bd' },
  { name: '观测终点', point: props.selected.points.at(-1), color: '#f6c273' },
] : [])
const evidencePositions = computed(() => props.evidence.map(point => ({ point, position: toScreen(projectMercator(point.coords)) })))
const evidenceArea = computed(() => {
  if (evidencePositions.value.length < 2) return null
  const x = evidencePositions.value.map(({ position }) => position[0])
  const y = evidencePositions.value.map(({ position }) => position[1])
  const left = Math.min(...x) - 12
  const top = Math.min(...y) - 12
  return { left, top, width: Math.max(...x) - left + 12, height: Math.max(...y) - top + 12 }
})
const networkLines = computed(() => {
  if (!props.network) return []
  const hub = toScreen(projectMercator(props.network.hub.coords))
  return props.network.links.map(({ airport, count }) => ({
    airport, count, from: hub, to: toScreen(projectMercator(airport.coords)),
  }))
})

function seek(value, notify = true) {
  stop()
  if (!range.value) return
  const [start, end] = range.value
  minute.value = Math.min(end, Math.max(start, value))
  if (notify) emit('seek', minute.value)
}

function focusEvidence(value) {
  multi.value = false
  seek(value)
}

function updateRange(event, index) {
  const value = Number(event.target.value)
  timelineRange.value = range.value.map((bound, i) => i === index ? value : bound)
  seek(minute.value)
}

defineExpose({ seek: focusEvidence })

function resetViewport() {
  zoom.value = 1
  centerOffset.value = [0, 0]
}

function changeZoom(delta) {
  zoom.value = Math.max(0.65, Math.min(7, zoom.value * delta))
}

function dragStart(event) {
  if (event.button !== 0 || event.target.closest('a, button, [data-track]')) return
  event.currentTarget.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function dragMove(event) {
  if (drag?.id !== event.pointerId) return
  const { scale } = bounds.value
  const dx = (event.clientX - drag.x) / scale
  const dy = (event.clientY - drag.y) / scale
  centerOffset.value = [Math.max(-0.5, Math.min(0.5, centerOffset.value[0] - dx)),
    Math.max(-0.45, Math.min(0.45, centerOffset.value[1] - dy))]
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}
function dragEnd(event) {
  if (drag?.id === event.pointerId) drag = null
}

function stop() {
  cancelAnimationFrame(frame)
  playing.value = false
}
function togglePlay() {
  if (playing.value) return stop()
  if (!range.value) return
  const [start, end] = range.value
  if (minute.value >= end) minute.value = start
  let last = performance.now()
  let notified = last
  playing.value = true
  function tick(now) {
    minute.value = Math.min(end, minute.value + (now - last) * Math.max(1, end - start) / 14000 * speed.value)
    last = now
    if (props.showEndpoints && now - notified >= 180) {
      emit('seek', minute.value)
      notified = now
    }
    if (minute.value >= end) {
      stop()
      emit('seek', minute.value)
    }
    else frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}
watch(() => props.selected?.id, () => {
  if (!multi.value) seek(props.selected?.start ?? 0, false)
}, { immediate: true })
watch(multi, () => {
  timelineRange.value = null
  if (range.value) seek(range.value[0], false)
}, { flush: 'sync' })
watch(() => props.flights, () => {
  resetViewport()
  timelineRange.value = null
  if (range.value) seek(minute.value, false)
  else stop()
})
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (width && height) size.value = [width, height]
    else stop()
  })
  observer.observe(host.value)
})
onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
})
</script>

<template>
  <div class="track-map">
    <div ref="host" class="map-stage" @pointerdown="dragStart" @pointermove="dragMove" @pointerup="dragEnd" @lostpointercapture="dragEnd">
      <svg class="map-canvas" :viewBox="`0 0 ${size.join(' ')}`" aria-label="开源历史航迹和机场地图">
        <g class="map-tiles" pointer-events="none">
          <image v-for="tile in tiles" :key="tile.key" :href="tile.url" :x="tile.x" :y="tile.y" :width="tile.width + 0.3" :height="tile.height + 0.3" />
        </g>
        <g v-for="line in layers.includes('tracks') ? lines : []" :key="line.flight.id" class="map-track" :class="{ 'is-selected': line.active }">
          <polyline :points="line.points" :stroke="line.color" class="track-line" />
          <polyline :points="line.points" class="track-hit" data-track="true" @click="emit('select', line.flight.id)">
            <title>{{ line.flight.callsign }}</title>
          </polyline>
        </g>
        <g v-for="line in networkLines" :key="line.airport.id" pointer-events="none">
          <line :x1="line.from[0]" :y1="line.from[1]" :x2="line.to[0]" :y2="line.to[1]" stroke="#52d3bd" stroke-dasharray="5 4" :stroke-width="Math.min(5, line.count + 1)" />
        </g>
        <a v-for="station in layers.includes('airports') ? stations : []" :key="station.id" :href="archiveUrl('airport', station.id)"
          :class="{ 'map-hub': station.id === network?.hub.id }"
          :aria-label="`${station.name}档案`" :transform="`translate(${toScreen(station.point).join(' ')})`" class="map-station">
          <circle r="4.5"/><text x="9" y="4">{{ station.id }}</text>
          <title>{{ station.name }}</title>
        </a>
        <g v-for="entry in endpoints" :key="entry.name" pointer-events="none" class="map-endpoint" :transform="`translate(${toScreen(projectMercator(entry.point.coords)).join(' ')})`">
          <circle r="6" :fill="entry.color" /><text x="16" y="4">{{ entry.name }}</text>
        </g>
        <g v-if="layers.includes('evidence') && evidenceArea" class="map-evidence-area" pointer-events="none">
          <rect :x="evidenceArea.left" :y="evidenceArea.top" :width="evidenceArea.width" :height="evidenceArea.height" rx="4" />
          <text :x="evidenceArea.left" :y="evidenceArea.top - 7">{{ evidenceLabel }}</text>
          <polyline class="map-evidence-line" :points="evidencePositions.map(({ position }) => position.join(',')).join(' ')" />
        </g>
        <g v-for="{ point, position } in layers.includes('evidence') ? evidencePositions : []" :key="point.minute" data-track="true"
          class="map-evidence" :transform="`translate(${position.join(' ')})`" @click="focusEvidence(point.minute)">
          <circle r="7" /><title>证据观测点 {{ formatClock(point.minute + offset * 60) }}</title>
        </g>
        <g v-for="{ flight, point, position } in aircraftMarkers" :key="flight.id" pointer-events="none" :transform="`translate(${position.join(' ')})`">
          <circle r="12" fill="#173f64" :stroke="flight.id === selected?.id ? '#8ed6ff' : '#52d3bd'" />
          <g :transform="`rotate(${point.heading}) translate(-10 -10) scale(.8333)`">
            <path :d="mdiAirplane" fill="#f2f7ff" />
          </g>
          <text v-if="multi" class="map-aircraft-label" x="15" y="4">{{ flight.callsign }}</text>
        </g>
      </svg>
      <div class="map-tools" aria-label="地图视图">
        <button type="button" title="放大" aria-label="放大" @click="changeZoom(1.3)"><IconGlyph :path="mdiPlus" :size="17" /></button>
        <button type="button" title="缩小" aria-label="缩小" @click="changeZoom(1 / 1.3)"><IconGlyph :path="mdiMinus" :size="17" /></button>
        <button type="button" title="回到初始视图" aria-label="回到初始视图" @click="resetViewport"><IconGlyph :path="mdiCrosshairsGps" :size="17" /></button>
      </div>
      <div v-if="multi && limits" class="map-telemetry">
        <strong>{{ formatClock(minute + offset * 60) }} · {{ aircraftMarkers.length }} 架次在回放区间内</strong>
        <span>按样例时钟叠加展示</span>
      </div>
      <div v-else-if="activePoint" class="map-telemetry">
        <strong>{{ selected.callsign }}</strong>
        <span>{{ formatClock(minute + offset * 60) }} · {{ Math.round(activePoint.altitude).toLocaleString('zh-CN') }} 英尺 · {{ Math.round(activePoint.speed) }} 节</span>
        <a v-if="!showEndpoints" class="adsb-link" :href="archiveUrl('flight', selected.id)">架次档案</a>
      </div>
      <div v-else-if="!flights.length && !airports.length" class="map-empty">筛选范围内暂无航迹</div>
      <GisAttribution />
    </div>
    <div v-if="allowMulti" class="map-player map-layer-bar">
      <label>回放范围 <select v-model="multi" aria-label="回放范围"><option :value="false">单架次</option><option :value="true">多架次</option></select></label>
      <label><input v-model="layers" type="checkbox" value="tracks">航迹</label>
      <label><input v-model="layers" type="checkbox" value="airports">机场</label>
      <label><input v-model="layers" type="checkbox" value="evidence">专题标记</label>
      <span v-if="multi && limits">时序范围</span>
      <template v-if="multi && limits">
        <select aria-label="回放起点" :value="range[0]" @change="updateRange($event, 0)">
          <option v-for="value in [...new Set([limits[0], ...flights.map(flight => flight.start)])].sort((a, b) => a - b)" :key="value" :value="value" :disabled="value >= range[1]">{{ formatClock(value + offset * 60) }}</option>
        </select>
        <select aria-label="回放终点" :value="range[1]" @change="updateRange($event, 1)">
          <option v-for="value in [...new Set([limits[1], ...flights.map(flight => flight.end)])].sort((a, b) => a - b)" :key="value" :value="value" :disabled="value <= range[0]">{{ formatClock(value + offset * 60) }}</option>
        </select>
      </template>
    </div>
    <div v-if="range" class="map-player" aria-label="航迹回放">
      <button class="adsb-button" type="button" title="回到起点" aria-label="回到起点" @click="seek(range[0])"><IconGlyph :path="mdiSkipBackward" :size="17" /></button>
      <button class="adsb-button" type="button" aria-label="后退十分钟" @click="seek(minute - 10)">−10 分</button>
      <button class="adsb-button" type="button" :aria-label="playing ? '暂停回放' : '播放航迹'" @click="togglePlay">
        <IconGlyph :path="playing ? mdiPause : mdiPlay" :size="17" />{{ playing ? '暂停' : '播放' }}
      </button>
      <button class="adsb-button" type="button" aria-label="前进十分钟" @click="seek(minute + 10)">+10 分</button>
      <button class="adsb-button" type="button" title="跳到终点" aria-label="跳到终点" @click="seek(range[1])"><IconGlyph :path="mdiSkipForward" :size="17" /></button>
      <span class="adsb-mono">{{ formatClock(range[0] + offset * 60) }}</span>
      <input :value="minute" type="range" :min="range[0]" :max="range[1]" step="any" aria-label="航迹回放进度"
        :aria-valuetext="formatClock(minute + offset * 60)" @input="seek(Number($event.target.value))">
      <span class="adsb-mono">{{ formatClock(range[1] + offset * 60) }}</span>
      <select v-model.number="speed" aria-label="回放倍率"><option :value="1">1 倍</option><option :value="2">2 倍</option><option :value="4">4 倍</option></select>
    </div>
    <div v-if="timeline.length" class="map-timeline" aria-label="多架次回放时间轴">
      <div v-for="{ flight, left, width } in timeline" :key="flight.id" class="map-timeline-row">
        <span class="adsb-mono">{{ flight.callsign }}</span>
        <div>
          <button type="button" :style="{ left: left + '%', width: width + '%', background: corridorById[flight.corridor]?.color }"
            :title="`${flight.callsign} ${formatClock(flight.start + offset * 60)}–${formatClock(flight.end + offset * 60)}`"
            @click="seek(flight.start)" />
          <i :style="{ left: playhead + '%' }" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.map-stage { position: relative; flex: 1 0 auto; height: var(--adsb-map-height, clamp(330px, 48vh, 540px)); overflow: hidden; touch-action: none; cursor: grab; background: #101d2d; }
.map-stage:active { cursor: grabbing; }
.map-canvas { display: block; width: 100%; height: 100%; }
.map-tiles { opacity: .54; }
.track-line { fill: none; stroke-width: 2; stroke-opacity: .64; pointer-events: none; }
.is-selected .track-line { stroke: #99d7ff; stroke-width: 3; stroke-opacity: 1; filter: drop-shadow(0 0 3px #187ccc); }
.track-hit { fill: none; stroke: transparent; stroke-width: 12; cursor: pointer; }
.map-track:hover .track-line { stroke-opacity: 1; stroke-width: 3; }
.map-station { cursor: pointer; }
.map-station circle { fill: #b4e0ff; stroke: #173552; stroke-width: 2; }
.map-station.map-hub circle { fill: #52d3bd; stroke: #d5fff8; }
.map-station text, .map-endpoint text, .map-aircraft-label, .map-evidence-area text { fill: #eaf4ff; stroke: #091624; stroke-width: 3px; paint-order: stroke; font-size: 12px; font-weight: 600; }
.map-evidence { cursor: pointer; }
.map-evidence circle { fill: #e5a447; stroke: #fff1ca; stroke-width: 2px; }
.map-evidence-area rect { fill: #ffc76f18; stroke: #ffc76fa8; stroke-dasharray: 4 4; }
.map-evidence-line { fill: none; stroke: #ffc76f; stroke-width: 4; stroke-dasharray: 6 4; pointer-events: none; }
.map-station:hover circle, .map-station:focus-visible circle { fill: #fff; stroke: #399ff4; stroke-width: 3; }
.map-tools { position: absolute; top: 12px; right: 12px; display: grid; gap: 3px; }
.map-tools button { display: grid; place-items: center; width: 30px; height: 30px; border: 1px solid var(--o-line-strong); border-radius: 3px; background: #0a1829ed; cursor: pointer; }
.map-tools button:hover { color: var(--o-accent); border-color: var(--o-accent); }
.map-telemetry { position: absolute; left: 12px; bottom: 12px; display: grid; gap: 4px; padding: 9px 12px; border: 1px solid var(--o-line-strong); border-radius: 4px; background: #091727ee; color: var(--o-text-sub); }
.map-telemetry strong { color: var(--o-accent); }
.map-empty { position: absolute; inset: 0; display: grid; place-items: center; color: var(--o-text-sub); pointer-events: none; }
.map-player { display: flex; flex-wrap: wrap; align-items: center; gap: 9px; padding: 9px 12px; border-top: 1px solid var(--o-line); color: var(--o-muted); }
.map-player input[type='range'] { flex: 1 1 90px; min-width: 0; accent-color: var(--o-accent); }
.map-layer-bar label { display: inline-flex; gap: 5px; align-items: center; }
.map-layer-bar input { accent-color: var(--o-accent); }
.map-timeline { display: grid; align-content: start; max-height: 155px; overflow: auto; gap: 5px; padding: 8px 12px; border-top: 1px solid var(--o-line); scrollbar-width: thin; }
.map-timeline-row { display: grid; grid-template-columns: 76px minmax(0, 1fr); align-items: center; gap: 8px; color: var(--o-muted); font-size: 12px; }
.map-timeline-row > div { position: relative; height: 11px; background: #112237; }
.map-timeline-row button { position: absolute; inset-block: 1px; min-width: 5px; padding: 0; border: 0; border-radius: 2px; background: #f6c273; cursor: pointer; }
.map-timeline-row i { position: absolute; inset-block: -2px; width: 1px; background: #fff; pointer-events: none; }
</style>
