<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  mdiAirplane,
  mdiCrosshairsGps,
  mdiMinus,
  mdiPause,
  mdiPlay,
  mdiPlus,
  mdiSkipBackward,
} from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import GisAttribution from '../../GisAttribution.vue'
import { projectMercator, visibleArcgisTiles } from '../../../shared/arcgis-basemap.js'
import { GIS_VIEWPORTS, TZ_OPTIONS } from '../../../osint/adsb/data.js'
import {
  archiveUrl,
  clusterById,
  formatClock,
  interpolateFlight,
} from '../../../osint/adsb/model.js'

const props = defineProps({
  flights: { type: Array, required: true },
  airports: { type: Array, default: () => [] },
  zones: { type: Array, default: () => [] },
  ewZones: { type: Array, default: () => [] },
  selected: { type: Object, default: null },
  focusedZoneId: { type: String, default: '' },
  viewportKey: { type: String, default: 'theater' },
  isolated: Boolean,
  offset: { type: Number, default: 1 },
  startHr: { type: Number, default: 0 },
  endHr: { type: Number, default: 24 },
  network: { type: Object, default: null },
  allowMulti: Boolean,
  defaultMulti: Boolean,
  showEndpoints: Boolean,
})

const emit = defineEmits(['select', 'selectZone', 'selectEwZone', 'seek'])

const host = ref(null)
const rulerSvg = ref(null)
const size = ref([860, 420])
const zoom = ref(1)
const centerOffset = ref([0, 0])
const playing = ref(false)
const speed = ref(1)
const multi = ref(Boolean(props.allowMulti && props.defaultMulti))
const layers = ref(['tracks', 'airports', 'zones'])
const scrubFrac = ref(0.36)

let observer = null
let rafId = 0
let drag = null
let draggingRuler = false

const tzShort = computed(() => TZ_OPTIONS.find(t => t.offset === props.offset)?.short || `UTC+${props.offset}`)

const projectedFlights = computed(() => props.flights.map(flight => ({
  flight,
  points: flight.points.map(p => projectMercator(p.coords)),
})))

const projectedAirports = computed(() => props.airports.map(ap => ({
  ...ap,
  point: projectMercator(ap.coords),
})))

const projectedZones = computed(() => props.zones
  .filter(z => z.zonePoly?.length)
  .map(z => ({
    ...z,
    mercPoly: z.zonePoly.map(c => projectMercator(c)),
  })))

const projectedEwZones = computed(() => props.ewZones
  .filter(z => z.poly?.length)
  .map(z => ({
    ...z,
    mercPoly: z.poly.map(c => projectMercator(c)),
  })))

// 根据视野预设或隔离对象自动计算 Mercator 投影边界
const bounds = computed(() => {
  const [width, height] = size.value
  let mercPts = []

  const preset = GIS_VIEWPORTS[props.viewportKey]
  if (preset && props.viewportKey !== 'auto') {
    const [cLon, cLat] = preset.center
    const [sLon, sLat] = preset.span
    mercPts = [
      projectMercator([cLon - sLon / 2, cLat + sLat / 2]),
      projectMercator([cLon + sLon / 2, cLat - sLat / 2]),
    ]
  } else if (props.isolated && projectedEwZones.value.length === 1 && !projectedZones.value.length) {
    // 独立聚焦电磁干扰区/低空盲区时以该区域为中心构图，确保红框居中不裁切
    const ez = projectedEwZones.value[0]
    const padX = (Math.max(...ez.mercPoly.map(p => p[0])) - Math.min(...ez.mercPoly.map(p => p[0]))) * 0.45
    const padY = (Math.max(...ez.mercPoly.map(p => p[1])) - Math.min(...ez.mercPoly.map(p => p[1]))) * 0.45
    mercPts = [
      ...ez.mercPoly,
      [Math.min(...ez.mercPoly.map(p => p[0])) - padX, Math.min(...ez.mercPoly.map(p => p[1])) - padY],
      [Math.max(...ez.mercPoly.map(p => p[0])) + padX, Math.max(...ez.mercPoly.map(p => p[1])) + padY],
    ]
  } else {
    mercPts = [
      ...projectedFlights.value.flatMap(item => item.points),
      ...projectedZones.value.flatMap(z => z.mercPoly),
      ...projectedEwZones.value.flatMap(z => z.mercPoly),
      ...(props.network ? [projectMercator(props.network.hub.coords), ...props.network.links.map(l => projectMercator(l.coords))] : []),
    ]
    if (!mercPts.length) {
      mercPts = projectedAirports.value.map(a => a.point)
    }
    if (!mercPts.length) {
      mercPts = [projectMercator([-14, 52]), projectMercator([31, 27])]
    }
  }

  const xs = mercPts.map(p => p[0])
  const ys = mercPts.map(p => p[1])
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  const padFactor = props.viewportKey === 'auto' || props.isolated || props.showEndpoints || props.network ? 1.32 : 1.04
  const scale = Math.min(
    width / Math.max((right - left) * padFactor, 0.018),
    height / Math.max((bottom - top) * padFactor, 0.018),
  ) * zoom.value
  const cx = (left + right) / 2 + centerOffset.value[0]
  const cy = (top + bottom) / 2 + centerOffset.value[1]
  return {
    scale,
    left: cx - width / (2 * scale),
    top: cy - height / (2 * scale),
    right: cx + width / (2 * scale),
    bottom: cy + height / (2 * scale),
  }
})

const tiles = computed(() => {
  const { left, top, right, bottom } = bounds.value
  return visibleArcgisTiles([left, top, right, bottom], ...size.value)
})

function toScreen([x, y]) {
  return [(x - bounds.value.left) * bounds.value.scale, (y - bounds.value.top) * bounds.value.scale]
}

const trackLines = computed(() => {
  const palette = ['#55abf8', '#34d399', '#fbbf24', '#a78bfa', '#38bdf8']
  return projectedFlights.value.map(({ flight, points }, idx) => {
    const cl = clusterById[flight.clusterId]
    const baseColor = props.isolated
      ? (flight.mil ? (idx % 2 === 0 ? '#f59e0b' : '#fb923c') : palette[idx % palette.length])
      : (cl?.color || (flight.mil ? '#f59e0b' : '#55abf8'))
    return {
      flight,
      color: baseColor,
      points: points.map(p => toScreen(p).map(v => v.toFixed(1)).join(',')).join(' '),
      active: !multi.value && props.selected?.id === flight.id,
      dashed: flight.mil,
    }
  }).sort((a, b) => Number(a.active) - Number(b.active))
})

const screenZones = computed(() => projectedZones.value.map(z => {
  const pts = z.mercPoly.map(toScreen)
  return {
    ...z,
    pointsStr: pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '),
    labelPos: pts[0],
    isFocused: props.focusedZoneId === z.id,
  }
}))

const screenEwZones = computed(() => projectedEwZones.value.map(z => {
  const pts = z.mercPoly.map(toScreen)
  return {
    ...z,
    pointsStr: pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '),
    labelPos: pts[0],
    isFocused: props.focusedZoneId === z.id,
    isJamming: z.ewType === 'JAMMING',
  }
}))

const networkLines = computed(() => {
  if (!props.network) return []
  const from = toScreen(projectMercator(props.network.hub.coords))
  return props.network.links.map(link => ({
    ...link,
    from,
    to: toScreen(projectMercator(link.coords)),
  }))
})

// ---------- 时间轴范围计算（多架次窗口 vs 单架次起止） ----------
const multiWindowLoc = computed(() => {
  if (props.isolated && props.flights.length) {
    const starts = props.flights.map(f => ((f.start + props.offset * 60) % 1440 + 1440) % 1440)
    const ends = props.flights.map((f, idx) => starts[idx] + Math.max(20, f.duration))
    const minLoc = Math.max(0, Math.floor((Math.min(...starts) - 30) / 30) * 30)
    const maxLoc = Math.min(1440, Math.ceil((Math.max(...ends) + 30) / 30) * 30)
    if (maxLoc > minLoc) return [minLoc, maxLoc]
  }
  return [props.startHr * 60, props.endHr * 60]
})

const activeFlight = computed(() => props.selected || props.flights[0] || null)

const isSingleMode = computed(() => !props.allowMulti || !multi.value)

const currentUtcMinute = computed(() => {
  if (isSingleMode.value) {
    if (!activeFlight.value) return 0
    return activeFlight.value.start + activeFlight.value.duration * scrubFrac.value
  }
  const [wStart, wEnd] = multiWindowLoc.value
  const curLoc = wStart + (wEnd - wStart) * scrubFrac.value
  return ((curLoc - props.offset * 60) % 1440 + 1440) % 1440
})

const activeSnapshots = computed(() => {
  if (isSingleMode.value) {
    if (!activeFlight.value) return []
    const snap = interpolateFlight(activeFlight.value, currentUtcMinute.value)
    if (!snap) return []
    return [{
      flight: activeFlight.value,
      snap,
      screenPos: toScreen(projectMercator(snap.coords)),
      passedLine: snap.passedCoords.map(c => toScreen(projectMercator(c)).map(v => v.toFixed(1)).join(',')).join(' '),
      color: activeFlight.value.mil ? '#f59e0b' : '#55abf8',
    }]
  }
  const curUtc = currentUtcMinute.value
  const res = []
  for (const flight of props.flights) {
    const snap = interpolateFlight(flight, curUtc) || interpolateFlight(flight, curUtc + 1440)
    if (!snap) continue
    const cl = clusterById[flight.clusterId]
    res.push({
      flight,
      snap,
      screenPos: toScreen(projectMercator(snap.coords)),
      passedLine: snap.passedCoords.map(c => toScreen(projectMercator(c)).map(v => v.toFixed(1)).join(',')).join(' '),
      color: cl?.color || (flight.mil ? '#f59e0b' : '#55abf8'),
    })
  }
  return res
})

const endpoints = computed(() => {
  if (!props.showEndpoints || !activeFlight.value) return []
  return [
    { name: '观测起点', coords: activeFlight.value.points[0].coords, color: '#17c7bb' },
    { name: '观测终点', coords: activeFlight.value.points.at(-1).coords, color: '#f59e0b' },
  ].map(ep => ({ ...ep, pos: toScreen(projectMercator(ep.coords)) }))
})

// ---------- SVG 刻度时间尺计算（多架次密度柱 / 单架次高度剖面） ----------
const RULER_W = 820
const RULER_H = 88
const PAD_L = 40
const USABLE_W = 752
const AXIS_Y = 64

const rulerData = computed(() => {
  const ticks = []
  if (isSingleMode.value && activeFlight.value) {
    const f = activeFlight.value
    const maxAlt = Math.max(...f.points.map(p => p.altitude), 10000) * 1.08
    const coords = f.points.map(p => {
      const x = PAD_L + ((p.minute - f.start) / Math.max(1, f.duration)) * USABLE_W
      const y = 60 - (Math.max(0, p.altitude) / maxAlt) * 40
      return [x, y]
    })
    const lineStr = coords.map(c => `${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(' ')
    const areaStr = `${PAD_L},62 ${lineStr} ${(PAD_L + USABLE_W).toFixed(1)},62`
    const count = 6
    for (let i = 0; i <= count; i++) {
      const r = i / count
      ticks.push({
        x: PAD_L + r * USABLE_W,
        label: formatClock(f.start + r * f.duration, props.offset),
        major: true,
      })
    }
    const snap = activeSnapshots.value[0]?.snap
    const dotY = snap ? 60 - Math.min(1, Math.max(0, snap.altitude / maxAlt)) * 40 : AXIS_Y
    return {
      mode: 'single',
      hint: `单趟高度剖面 (${f.callsign} · ${f.hex} · ${f.acType})`,
      lineStr,
      areaStr,
      bars: [],
      ticks,
      dotY,
      tag: snap ? `${formatClock(currentUtcMinute.value, props.offset)} · ${(snap.altitude / 1000).toFixed(1)}k ft` : '--:--',
      rangeLabel: `单趟起止 ${formatClock(f.start, props.offset)}–${formatClock(f.end, props.offset)} ${tzShort.value}`,
      spanMins: f.duration,
    }
  }

  const [wStart, wEnd] = multiWindowLoc.value
  const span = Math.max(10, wEnd - wStart)
  const bins = 40
  const raw = []
  let maxSum = 1
  for (let i = 0; i < bins; i++) {
    const midLoc = wStart + ((i + 0.5) / bins) * span
    const midUtc = ((midLoc - props.offset * 60) % 1440 + 1440) % 1440
    let civ = 0
    let mil = 0
    for (const f of props.flights) {
      const hit = (midUtc >= f.start && midUtc <= f.end) || (midUtc + 1440 >= f.start && midUtc + 1440 <= f.end)
      if (hit) {
        if (f.mil) mil++
        else civ++
      }
    }
    raw.push({ civ, mil, sum: civ + mil })
    if (civ + mil > maxSum) maxSum = civ + mil
  }
  const bw = USABLE_W / bins
  const bars = raw.map((b, i) => {
    const civH = (b.civ / maxSum) * 38
    const milH = (b.mil / maxSum) * 38
    return {
      x: PAD_L + i * bw + 1,
      w: Math.max(2, bw - 2.2),
      civH,
      civY: AXIS_Y - 2 - civH,
      milH,
      milY: AXIS_Y - 2 - civH - milH,
    }
  })

  const majorStep = span > 720 ? 120 : span > 240 ? 60 : span > 90 ? 30 : 15
  for (let m = Math.ceil(wStart / majorStep) * majorStep; m <= wEnd; m += majorStep) {
    const hh = String(Math.floor(m / 60)).padStart(2, '0')
    const mm = String(m % 60).padStart(2, '0')
    ticks.push({ x: PAD_L + ((m - wStart) / span) * USABLE_W, label: `${hh}:${mm}`, major: true })
  }
  const fmtBound = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return {
    mode: 'multi',
    hint: props.isolated ? '当前聚焦实体分时波次密度（蓝:民航 · 橙:军特）' : '全空域分时在空架次密度（蓝:民航 · 橙:军特）',
    lineStr: '',
    areaStr: '',
    bars,
    ticks,
    dotY: AXIS_Y,
    tag: `${formatClock(currentUtcMinute.value, props.offset)} · ${activeSnapshots.value.length}架在空`,
    rangeLabel: `${props.isolated ? '实体活跃窗' : '标尺窗口'} ${fmtBound(wStart)}–${fmtBound(wEnd)} ${tzShort.value}`,
    spanMins: span,
  }
})

const playheadX = computed(() => PAD_L + scrubFrac.value * USABLE_W)
const playheadBoxX = computed(() => Math.max(4, Math.min(RULER_W - 126, playheadX.value - 61)))

function stationLabelOffset(ap) {
  if (ap.id === 'LFPG') return { x: 9, y: -4 }
  if (ap.id === 'LFPO') return { x: 9, y: 11 }
  if (ap.id === 'LCRA') return { x: 9, y: 12 }
  return { x: 9, y: 4 }
}

const showLegend = computed(() => props.allowMulti || props.zones.length > 0 || props.ewZones.length > 0)

function fmtCoord(lon, lat) {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`
}

const telemetryText = computed(() => {
  const clock = `${formatClock(currentUtcMinute.value, props.offset)} ${tzShort.value}`
  if (isSingleMode.value && activeSnapshots.value[0]) {
    const { flight, snap } = activeSnapshots.value[0]
    const altM = Math.round(snap.altitude * 0.3048)
    return {
      clock,
      actor: `${flight.callsign} (${flight.hex} · ${flight.acType})`,
      region: snap.region,
      meta: `${fmtCoord(snap.coords[0], snap.coords[1])} · ${snap.altitude.toLocaleString('zh-CN')} ft (${altM.toLocaleString('zh-CN')} m) · ${snap.speed} kt · ${snap.heading}°`,
      flightId: flight.id,
    }
  }
  const count = activeSnapshots.value.length
  const milCount = activeSnapshots.value.filter(s => s.flight.mil).length
  const lead = activeSnapshots.value[0]
  return {
    clock,
    actor: `${props.isolated ? '聚焦实体' : '当前空域'}在空 ${count} 架`,
    region: lead ? `${lead.flight.callsign} 飞经 ${lead.snap.region}${count > 1 ? ` 等 ${count} 架同步推进` : ''}` : '该时刻无在空目标（可点击时间尺波峰处或播放）',
    meta: count ? `民航 ${count - milCount} 架 · 军特 ${milCount} 架 · 最高 ${Math.max(...activeSnapshots.value.map(s => s.snap.altitude)).toLocaleString('zh-CN')} ft` : '点击任一航迹可切换单架次高度剖面回放',
    flightId: lead?.flight.id || '',
  }
})

// ---------- 交互与播放控制 ----------
function resetViewport() {
  zoom.value = 1
  centerOffset.value = [0, 0]
}

function changeZoom(factor) {
  zoom.value = Math.max(0.65, Math.min(8, zoom.value * factor))
}

function dragStart(event) {
  if (event.button !== 0 || event.target.closest('a, button, [data-interactive]')) return
  event.currentTarget.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}

function dragMove(event) {
  if (drag?.id !== event.pointerId) return
  const dx = (event.clientX - drag.x) / bounds.value.scale
  const dy = (event.clientY - drag.y) / bounds.value.scale
  centerOffset.value = [
    Math.max(-0.5, Math.min(0.5, centerOffset.value[0] - dx)),
    Math.max(-0.45, Math.min(0.45, centerOffset.value[1] - dy)),
  ]
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
}

function dragEnd(event) {
  if (drag?.id === event.pointerId) drag = null
}

function stop() {
  cancelAnimationFrame(rafId)
  playing.value = false
}

function setScrubFrac(nextFrac, notify = true) {
  scrubFrac.value = Math.max(0, Math.min(1, nextFrac))
  if (notify) emit('seek', currentUtcMinute.value)
}

function stepMinutes(delta) {
  stop()
  const span = Math.max(10, rulerData.value.spanMins)
  setScrubFrac(scrubFrac.value + delta / span)
}

function togglePlay() {
  if (playing.value) return stop()
  if (scrubFrac.value >= 0.995) scrubFrac.value = 0
  let last = performance.now()
  let notified = last
  playing.value = true
  function tick(now) {
    const dt = (now - last) / 1000
    last = now
    const durationSec = isSingleMode.value ? 14 : 20
    scrubFrac.value = Math.min(1, scrubFrac.value + (dt / durationSec) * speed.value)
    if (now - notified >= 160) {
      emit('seek', currentUtcMinute.value)
      notified = now
    }
    if (scrubFrac.value >= 1) {
      stop()
      emit('seek', currentUtcMinute.value)
    } else {
      rafId = requestAnimationFrame(tick)
    }
  }
  rafId = requestAnimationFrame(tick)
}

function seekUtcMinute(utcMinute) {
  stop()
  if (isSingleMode.value && activeFlight.value) {
    const frac = (utcMinute - activeFlight.value.start) / Math.max(1, activeFlight.value.duration)
    setScrubFrac(frac)
  } else {
    const [wStart, wEnd] = multiWindowLoc.value
    const locMin = ((utcMinute + props.offset * 60) % 1440 + 1440) % 1440
    setScrubFrac((locMin - wStart) / Math.max(10, wEnd - wStart))
  }
}

function setMultiMode(val) {
  stop()
  multi.value = Boolean(val)
  if (multi.value && props.flights.length) {
    const f0 = props.flights[0]
    const midUtc = (f0.start + f0.end) / 2
    const [wStart, wEnd] = multiWindowLoc.value
    const midLoc = ((midUtc + props.offset * 60) % 1440 + 1440) % 1440
    scrubFrac.value = Math.max(0.08, Math.min(0.92, (midLoc - wStart) / Math.max(10, wEnd - wStart)))
  } else {
    scrubFrac.value = 0.35
  }
  emit('seek', currentUtcMinute.value)
}

function scrubFromPointer(event) {
  const svg = rulerSvg.value
  if (!svg) return
  const rect = svg.getBoundingClientRect()
  if (!rect.width) return
  const viewX = ((event.clientX - rect.left) / rect.width) * RULER_W
  setScrubFrac((viewX - PAD_L) / USABLE_W)
}

function onRulerDown(event) {
  stop()
  draggingRuler = true
  event.currentTarget.setPointerCapture?.(event.pointerId)
  scrubFromPointer(event)
}

function onRulerMove(event) {
  if (draggingRuler) scrubFromPointer(event)
}

function onRulerUp() {
  draggingRuler = false
}

defineExpose({
  seek: seekUtcMinute,
  play: () => { if (!playing.value) togglePlay() },
  stop,
  setMulti: setMultiMode,
  resetViewport,
})

watch(() => props.viewportKey, () => resetViewport())
watch(() => props.flights, () => {
  if (props.isolated && props.flights.length && multi.value) {
    const f0 = props.flights[0]
    const midUtc = (f0.start + f0.end) / 2
    const [wStart, wEnd] = multiWindowLoc.value
    const midLoc = ((midUtc + props.offset * 60) % 1440 + 1440) % 1440
    scrubFrac.value = Math.max(0.08, Math.min(0.92, (midLoc - wStart) / Math.max(10, wEnd - wStart)))
  }
})
watch(() => props.selected?.id, () => {
  if (isSingleMode.value) {
    stop()
    scrubFrac.value = props.showEndpoints ? 0 : 0.36
    emit('seek', currentUtcMinute.value)
  }
})

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (width && height) size.value = [width, height]
    else stop()
  })
  if (host.value) observer.observe(host.value)
})

onBeforeUnmount(() => {
  stop()
  observer?.disconnect()
})
</script>

<template>
  <div class="track-map">
    <div
      ref="host"
      class="map-stage"
      @pointerdown="dragStart"
      @pointermove="dragMove"
      @pointerup="dragEnd"
      @lostpointercapture="dragEnd"
    >
      <svg class="map-canvas" :viewBox="`0 0 ${size.join(' ')}`" aria-label="开源航迹卫星态势地图">
        <!-- Esri World Imagery 卫星底图 -->
        <g class="map-tiles" pointer-events="none">
          <image
            v-for="tile in tiles"
            :key="tile.key"
            :href="tile.url"
            :x="tile.x"
            :y="tile.y"
            :width="tile.width + 0.4"
            :height="tile.height + 0.4"
          />
        </g>

        <!-- 重点区域：电磁干扰区 & 低空盲区 -->
        <template v-if="layers.includes('zones')">
          <g
            v-for="ez in screenEwZones"
            :key="ez.id"
            class="map-zone"
            data-interactive="true"
            @click="emit('selectEwZone', ez.id)"
          >
            <polygon
              :points="ez.pointsStr"
              :fill="ez.color"
              :fill-opacity="ez.isFocused ? 0.24 : 0.13"
              :stroke="ez.color"
              :stroke-width="ez.isFocused ? 2.4 : 1.5"
              :stroke-dasharray="ez.isJamming ? '6 3' : '4 4'"
            />
            <text
              :x="ez.labelPos[0] > size[0] - 180 ? Math.min(size[0] - 8, ez.labelPos[0] + 100) : ez.labelPos[0] + 4"
              :y="ez.labelPos[1] - 6"
              :text-anchor="ez.labelPos[0] > size[0] - 180 ? 'end' : 'start'"
              class="map-zone-label"
              :fill="ez.isJamming ? '#fecaca' : '#cbd5e1'"
            >
              {{ ez.shortLabel }}
            </text>
            <title>{{ ez.badge }} · {{ ez.title }}（点击聚焦查看诊断）</title>
          </g>

          <!-- 重点区域：战术盘旋作业区 -->
          <g
            v-for="z in screenZones"
            :key="z.id"
            class="map-zone"
            data-interactive="true"
            @click="emit('selectZone', z.id)"
          >
            <polygon
              :points="z.pointsStr"
              fill="#f59e0b"
              :fill-opacity="z.isFocused ? 0.22 : 0.12"
              stroke="#f59e0b"
              :stroke-width="z.isFocused ? 2.4 : 1.5"
              stroke-dasharray="5 3"
            />
            <text :x="z.labelPos[0] + 6" :y="z.labelPos[1] - 5" class="map-zone-label" fill="#fde68a">
              {{ z.zoneLabel }}
            </text>
            <title>{{ z.inferredTag }} · {{ z.title }}（点击聚焦查看接力与空窗）</title>
          </g>
        </template>

        <!-- 机场通航辐射线（机场档案专用） -->
        <g v-for="(line, idx) in networkLines" :key="`${line.label}-${idx}`" pointer-events="none">
          <line
            :x1="line.from[0]"
            :y1="line.from[1]"
            :x2="line.to[0]"
            :y2="line.to[1]"
            :stroke="line.mil ? '#f59e0b' : '#55abf8'"
            :stroke-dasharray="line.mil ? '6 4' : ''"
            :stroke-width="Math.max(1.8, Math.min(4.6, line.cnt / 4))"
            stroke-opacity="0.86"
          />
          <circle :cx="line.to[0]" :cy="line.to[1]" r="4" :fill="line.mil ? '#f59e0b' : '#55abf8'" />
        </g>

        <!-- 历史航迹折线 -->
        <g
          v-for="line in layers.includes('tracks') ? trackLines : []"
          :key="line.flight.id"
          class="map-track"
          :class="{ 'is-selected': line.active, 'is-dimmed': isSingleMode && !line.active && flights.length > 1 }"
        >
          <polyline
            :points="line.points"
            :stroke="line.color"
            :stroke-dasharray="line.dashed ? '6 3' : ''"
            class="track-line"
          />
          <polyline
            :points="line.points"
            class="track-hit"
            data-interactive="true"
            @click="emit('select', line.flight.id)"
          >
            <title>{{ line.flight.callsign }} ({{ line.flight.hex }} · {{ line.flight.acType }}) · {{ line.flight.route }}</title>
          </polyline>
        </g>

        <!-- 机场与军用基地节点（点击直接进入机场与基地档案） -->
        <a
          v-for="ap in layers.includes('airports') ? projectedAirports : []"
          :key="ap.id"
          :href="archiveUrl('airport', ap.id)"
          data-interactive="true"
          class="map-station"
          :class="{ 'is-hub': ap.id === network?.hub.id, 'is-mil': ap.nature === 'MILITARY' }"
          :transform="`translate(${toScreen(ap.point).join(' ')})`"
          :aria-label="`${ap.name}档案`"
        >
          <polygon v-if="ap.nature === 'MILITARY'" points="0,-6 6,0 0,6 -6,0" class="station-shape" />
          <circle v-else r="4.4" class="station-shape" />
          <text :x="stationLabelOffset(ap).x" :y="stationLabelOffset(ap).y">{{ ap.id }}</text>
          <title>{{ ap.id }} · {{ ap.name }}（点击进入机场与基地档案）</title>
        </a>

        <!-- 单架次起终点标记 -->
        <g
          v-for="ep in endpoints"
          :key="ep.name"
          pointer-events="none"
          class="map-endpoint"
          :transform="`translate(${ep.pos.join(' ')})`"
        >
          <circle r="6" :fill="ep.color" stroke="#081322" stroke-width="1.8" />
          <text x="11" y="4">{{ ep.name }}</text>
        </g>

        <!-- 回放高亮尾迹与航空器动态图标 -->
        <g v-for="(item, idx) in activeSnapshots" :key="`dyn-${item.flight.id}`" pointer-events="none">
          <polyline
            v-if="item.passedLine"
            :points="item.passedLine"
            stroke="#ffffff"
            stroke-width="2.8"
            stroke-opacity="0.92"
            fill="none"
          />
          <g :transform="`translate(${item.screenPos.join(' ')})`">
            <circle r="11.5" :fill="item.color" fill-opacity="0.28" :stroke="item.color" stroke-width="1.4" />
            <g :transform="`rotate(${item.snap.heading}) translate(-9 -9) scale(0.75)`">
              <path :d="mdiAirplane" fill="#ffffff" />
            </g>
            <text
              v-if="isSingleMode || isolated || idx < 3"
              class="map-aircraft-label"
              x="14"
              :y="idx % 2 === 0 ? -3 : 10"
            >{{ item.flight.callsign }}</text>
          </g>
        </g>
      </svg>

      <!-- 右上角缩放控制 -->
      <div class="map-tools" aria-label="地图缩放">
        <button type="button" title="放大" aria-label="放大" @click="changeZoom(1.3)">
          <IconGlyph :path="mdiPlus" :size="16" />
        </button>
        <button type="button" title="缩小" aria-label="缩小" @click="changeZoom(1 / 1.3)">
          <IconGlyph :path="mdiMinus" :size="16" />
        </button>
        <button type="button" title="重置视野" aria-label="重置视野" @click="resetViewport">
          <IconGlyph :path="mdiCrosshairsGps" :size="16" />
        </button>
      </div>

      <!-- 左上角图例浮层（仅显示当前画布实际存在的图元） -->
      <div v-if="showLegend" class="map-legend">
        <span><i class="lg-line lg-civ" />民航走廊</span>
        <span><i class="lg-line lg-mil" />军特航迹</span>
        <span v-if="zones.length"><i class="lg-box lg-zone" />战术盘旋区</span>
        <span v-if="ewZones.some(z => z.ewType === 'JAMMING')"><i class="lg-box lg-jam" />导航干扰区</span>
        <span v-if="ewZones.some(z => z.ewType === 'BLIND_SPOT')"><i class="lg-box lg-blind" />低空盲区</span>
      </div>

      <div v-if="!flights.length && !airports.length && !ewZones.length" class="map-empty">
        当前筛选范围内暂无航迹或空域目标
      </div>
      <GisAttribution />
    </div>

    <!-- 一体化刻度时间轴与回放控制台 -->
    <div v-if="flights.length" class="timeline-dock">
      <div class="tl-toolbar">
        <div class="adsb-controls">
          <template v-if="allowMulti">
            <button type="button" class="adsb-button" :aria-pressed="multi" @click="setMultiMode(true)">
              {{ isolated ? `聚焦全波次 (${flights.length}趟)` : '全空域波次推演' }}
            </button>
            <button type="button" class="adsb-button" :aria-pressed="!multi" @click="setMultiMode(false)">
              单架次高度剖面
            </button>
            <span class="tl-divider" />
            <label class="tl-check"><input v-model="layers" type="checkbox" value="tracks" />航迹</label>
            <label class="tl-check"><input v-model="layers" type="checkbox" value="airports" />机场</label>
            <label class="tl-check"><input v-model="layers" type="checkbox" value="zones" />重点区域</label>
            <span class="tl-divider" />
          </template>
          <button type="button" class="adsb-button" title="回到起点" @click="stop(); setScrubFrac(0)">
            <IconGlyph :path="mdiSkipBackward" :size="15" />起点
          </button>
          <button type="button" class="adsb-button" @click="stepMinutes(-10)">−10分</button>
          <button type="button" class="adsb-button is-primary" @click="togglePlay">
            <IconGlyph :path="playing ? mdiPause : mdiPlay" :size="15" />{{ playing ? '暂停' : '播放' }}
          </button>
          <button type="button" class="adsb-button" @click="stepMinutes(10)">+10分</button>
          <select v-model.number="speed" class="tl-speed" aria-label="回放倍率">
            <option :value="1">1x</option>
            <option :value="2">2x</option>
            <option :value="4">4x</option>
          </select>
        </div>

        <div class="tl-clock-group">
          <span class="adsb-mono tl-range-txt">{{ rulerData.rangeLabel }}</span>
          <span class="tl-clock-badge">
            <small>推演时刻</small>
            <strong class="adsb-mono">{{ telemetryText.clock }}</strong>
          </span>
        </div>
      </div>

      <!-- 交互式 SVG 刻度尺（可点击/拖拽） -->
      <div
        class="tl-ruler-wrap"
        @pointerdown="onRulerDown"
        @pointermove="onRulerMove"
        @pointerup="onRulerUp"
        @pointercancel="onRulerUp"
      >
        <svg ref="rulerSvg" :viewBox="`0 0 ${RULER_W} ${RULER_H}`" class="tl-ruler-svg">
          <line :x1="PAD_L" :y1="AXIS_Y" :x2="PAD_L + USABLE_W" :y2="AXIS_Y" stroke="#365170" stroke-width="1.2" />
          <text
            :x="playheadX < RULER_W / 2 ? PAD_L + USABLE_W : PAD_L"
            :text-anchor="playheadX < RULER_W / 2 ? 'end' : 'start'"
            y="13"
            fill="#8ea5c0"
            font-size="10"
          >{{ rulerData.hint }}</text>

          <template v-if="rulerData.mode === 'single'">
            <polygon :points="rulerData.areaStr" fill="rgba(85, 171, 248, 0.16)" />
            <polyline :points="rulerData.lineStr" fill="none" stroke="#55abf8" stroke-width="1.8" />
          </template>
          <template v-else>
            <g v-for="(bar, idx) in rulerData.bars" :key="idx">
              <rect v-if="bar.civH > 0" :x="bar.x" :y="bar.civY" :width="bar.w" :height="bar.civH" fill="rgba(85, 171, 248, 0.56)" rx="1" />
              <rect v-if="bar.milH > 0" :x="bar.x" :y="bar.milY" :width="bar.w" :height="bar.milH" fill="rgba(245, 158, 11, 0.85)" rx="1" />
            </g>
          </template>

          <g v-for="(tick, idx) in rulerData.ticks" :key="idx">
            <line :x1="tick.x" :y1="AXIS_Y" :x2="tick.x" :y2="AXIS_Y + 5" stroke="#64748b" stroke-width="1.1" />
            <text :x="tick.x" :y="AXIS_Y + 17" text-anchor="middle" fill="#b7cae0" font-size="10.5" font-family="Consolas, monospace">
              {{ tick.label }}
            </text>
          </g>

          <!-- 实时游标 -->
          <line :x1="playheadX" y1="19" :x2="playheadX" y2="70" stroke="#66b7ff" stroke-width="1.8" />
          <polygon :points="`${playheadX - 5},19 ${playheadX + 5},19 ${playheadX},25`" fill="#66b7ff" />
          <circle :cx="playheadX" :cy="rulerData.dotY" r="4" fill="#ffffff" stroke="#1f78eb" stroke-width="1.8" />
          <rect :x="playheadBoxX" y="2" width="122" height="16" rx="3" fill="#3898f5" />
          <text :x="playheadBoxX + 61" y="13.5" text-anchor="middle" fill="#04101d" font-size="10" font-weight="700" font-family="Consolas, monospace">
            {{ rulerData.tag }}
          </text>
        </svg>
      </div>

      <!-- 底部一行遥测态势播报条 -->
      <div class="tl-telemetry">
        <div class="tl-tele-main">
          <strong class="adsb-mono tl-tele-clock">{{ telemetryText.clock }}</strong>
          <span class="tl-sep">|</span>
          <span class="tl-tele-actor">{{ telemetryText.actor }}</span>
          <span class="tl-sep">→</span>
          <span class="tl-tele-region">{{ telemetryText.region }}</span>
        </div>
        <div class="tl-tele-right">
          <span class="adsb-mono tl-tele-meta">{{ telemetryText.meta }}</span>
          <a
            v-if="!showEndpoints && telemetryText.flightId"
            class="adsb-link tl-tele-link"
            :href="archiveUrl('flight', telemetryText.flightId)"
          >
            查看架次档案 →
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.track-map {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.map-stage {
  position: relative;
  flex: 1 0 auto;
  height: var(--adsb-map-height, 420px);
  overflow: hidden;
  touch-action: none;
  cursor: grab;
  background: #081320;
}

.map-stage:active {
  cursor: grabbing;
}

.map-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.map-tiles {
  opacity: 0.56;
}

.map-zone {
  cursor: pointer;
}

.map-zone:hover polygon {
  fill-opacity: 0.28;
}

.map-zone-label {
  font-size: 11px;
  font-weight: 600;
  stroke: #07111e;
  stroke-width: 3px;
  paint-order: stroke;
  pointer-events: none;
}

.track-line {
  fill: none;
  stroke-width: 2.1;
  stroke-opacity: 0.72;
  pointer-events: none;
}

.is-dimmed .track-line {
  stroke-width: 1.5;
  stroke-opacity: 0.24;
}

.is-selected .track-line {
  stroke-width: 3.1;
  stroke-opacity: 1;
  filter: drop-shadow(0 0 4px rgba(102, 183, 255, 0.75));
}

.track-hit {
  fill: none;
  stroke: transparent;
  stroke-width: 12;
  cursor: pointer;
}

.map-track:hover .track-line {
  stroke-opacity: 1;
  stroke-width: 3;
}

.map-station {
  cursor: pointer;
}

.station-shape {
  fill: #a5daff;
  stroke: #0b223a;
  stroke-width: 1.8;
}

.map-station.is-mil .station-shape {
  fill: #f6c273;
  stroke: #261604;
}

.map-station.is-hub .station-shape {
  fill: #17c7bb;
  stroke: #e0fffc;
  stroke-width: 2;
}

.map-station:hover .station-shape {
  fill: #ffffff;
  stroke: #3898f5;
  stroke-width: 2.5;
}

.map-station text,
.map-endpoint text,
.map-aircraft-label {
  fill: #edf5ff;
  stroke: #07111e;
  stroke-width: 3px;
  paint-order: stroke;
  font-size: 11px;
  font-weight: 600;
  font-family: Consolas, 'Microsoft YaHei', monospace;
}

.map-tools {
  position: absolute;
  top: 10px;
  right: 10px;
  display: grid;
  gap: 4px;
}

.map-tools button {
  display: grid;
  place-items: center;
  width: 29px;
  height: 29px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: rgba(8, 19, 34, 0.9);
  color: var(--o-text-sub);
  cursor: pointer;
}

.map-tools button:hover {
  border-color: var(--o-accent);
  color: var(--o-accent);
}

.map-legend {
  position: absolute;
  top: 10px;
  left: 10px;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 5px 10px;
  border: 1px solid rgba(102, 183, 255, 0.25);
  border-radius: 3px;
  background: rgba(7, 17, 30, 0.86);
  font-size: 11px;
  color: #cfe0f2;
  pointer-events: none;
}

.map-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.lg-line {
  display: inline-block;
  width: 14px;
  height: 2px;
}

.lg-civ { background: #55abf8; }
.lg-mil { border-top: 2px dashed #f59e0b; height: 0; }

.lg-box {
  display: inline-block;
  width: 11px;
  height: 8px;
  border-radius: 1px;
}

.lg-zone { background: rgba(245, 158, 11, 0.24); border: 1px dashed #f59e0b; }
.lg-jam { background: rgba(239, 68, 68, 0.24); border: 1px dashed #ef4444; }
.lg-blind { background: rgba(100, 116, 139, 0.24); border: 1px dashed #94a3b8; }

.map-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--o-text-sub);
  pointer-events: none;
}

/* ---------- 底部时间轴控制区 ---------- */
.timeline-dock {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 11px;
  border-top: 1px solid var(--o-line);
  background: #081322;
}

.tl-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.tl-toolbar :deep(.adsb-controls) {
  gap: 4px;
}

.tl-toolbar :deep(.adsb-button) {
  padding: 0 7px;
  height: 26px;
  font-size: 11.5px;
}

.tl-divider {
  width: 1px;
  height: 16px;
  background: var(--o-line-strong);
  margin: 0 2px;
}

.tl-check {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--o-text-sub);
  cursor: pointer;
}

.tl-check input {
  accent-color: var(--o-accent);
  margin: 0;
}

.tl-speed {
  height: 28px !important;
  padding: 0 6px !important;
  font-size: 12px !important;
}

.tl-clock-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.tl-range-txt {
  font-size: 11.5px;
  color: var(--o-muted);
}

.tl-clock-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border: 1px solid rgba(102, 183, 255, 0.42);
  border-radius: 3px;
  background: rgba(56, 152, 245, 0.14);
}

.tl-clock-badge small {
  font-size: 11px;
  color: #82d3ff;
}

.tl-clock-badge strong {
  font-size: 12.5px;
  color: #f2f7ff;
}

.tl-ruler-wrap {
  position: relative;
  width: 100%;
  border: 1px solid rgba(73, 139, 222, 0.28);
  border-radius: 4px;
  background: #050c17;
  overflow: hidden;
  user-select: none;
  touch-action: none;
  cursor: ew-resize;
}

.tl-ruler-svg {
  display: block;
  width: 100%;
  height: 86px;
}

.tl-telemetry {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  padding: 7px 10px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: rgba(16, 33, 56, 0.45);
  font-size: 12px;
}

.tl-tele-main {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.tl-tele-clock {
  color: #7ac4ff;
  font-weight: 700;
}

.tl-sep {
  color: #506680;
}

.tl-tele-actor {
  color: #e6f0fc;
  font-weight: 600;
}

.tl-tele-region {
  color: #5fe3cb;
  font-weight: 600;
}

.tl-tele-right {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.tl-tele-meta {
  font-size: 11.5px;
  color: var(--o-muted);
}

.tl-tele-link {
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}
</style>
