<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  mdiClose,
  mdiCrosshairsGps,
  mdiDeleteOutline,
  mdiMinus,
  mdiPause,
  mdiPlay,
  mdiPlus,
  mdiRestore,
  mdiSelectionDrag,
  mdiStarOutline,
  mdiTagOutline,
} from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import GisAttribution from '../../GisAttribution.vue'
import { projectMercator, unprojectMercator, visibleArcgisTiles } from '../../../shared/arcgis-basemap.js'
import {
  AIRPORTS_LIST,
  AIRPORTS_MAP,
  DEFAULT_BOUNDS,
  LAND_POLYS,
  SHAPE_META,
  fmtBoxText,
  getIcaoColor,
  inBox,
  toLocalParts,
  tzShortLabel,
} from '../../../osint/adsb/queryEngine.js'
import { archiveUrl } from '../../../osint/adsb/model.js'

const props = defineProps({
  activeView: { type: String, required: true }, // 'callroute' | 'icao'
  globalTz: { type: Number, default: 1 },
  matching: { type: Array, required: true },
  groups: { type: Array, required: true },
  routeSummary: { type: Array, default: () => [] },
  activeRouteFilter: { type: String, default: '' },
  activeZone: { type: Object, default: null },
  savedZones: { type: Array, default: () => [] },
  focusedGroupKey: { type: String, default: '' },
  selectedFlight: { type: Object, default: null },
})

const emit = defineEmits([
  'focusGroup',
  'clearFocus',
  'applyDraftZone',
  'saveDraftZone',
  'selectSavedZone',
  'deleteSavedZone',
  'clearActiveZone',
  'selectRoute',
])

const stageRef = ref(null)
const trackCanvasRef = ref(null)
const profileCanvasRef = ref(null)
const tooltipRef = ref(null)

const size = ref([860, 520])
const zoom = ref(1)
const centerOffset = ref([0, 0])
const showStaticLabels = ref(false) // 默认关闭全图静态浮标，保持海图清爽；悬停或聚焦自动显标

// 绘制矩形区域状态
const drawing = ref(false)
const draftBox = ref(null) // [minLon, minLat, maxLon, maxLat]
const areaName = ref('')
const drawHelp = ref('')
let dragAnchor = null
let panDrag = null

// 悬停状态
const hoveredGroupKey = ref('')
const coordHud = ref('WGS84：移动鼠标悬停航迹查看详情')
const tooltipState = ref({ visible: false, left: 0, top: 0, group: null })
let hitPolylines = []

// 回放状态
const playing = ref(false)
const playSpeed = ref(2)
const seekVal = ref(0)
let playTimer = null
let resizeObs = null

const baseMercCorners = [
  projectMercator([DEFAULT_BOUNDS.lonMin, DEFAULT_BOUNDS.latMax]),
  projectMercator([DEFAULT_BOUNDS.lonMax, DEFAULT_BOUNDS.latMin]),
]

const bounds = computed(() => {
  const [width, height] = size.value
  const left0 = Math.min(baseMercCorners[0][0], baseMercCorners[1][0])
  const right0 = Math.max(baseMercCorners[0][0], baseMercCorners[1][0])
  const top0 = Math.min(baseMercCorners[0][1], baseMercCorners[1][1])
  const bottom0 = Math.max(baseMercCorners[0][1], baseMercCorners[1][1])
  const scale = Math.min(
    width / Math.max(right0 - left0, 0.01),
    height / Math.max(bottom0 - top0, 0.01),
  ) * zoom.value
  const cx = (left0 + right0) / 2 + centerOffset.value[0]
  const cy = (top0 + bottom0) / 2 + centerOffset.value[1]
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
  return visibleArcgisTiles([left, top, right, bottom], size.value[0], size.value[1])
})

function lonLatToScreen(lon, lat) {
  const [mx, my] = projectMercator([lon, lat])
  return {
    x: (mx - bounds.value.left) * bounds.value.scale,
    y: (my - bounds.value.top) * bounds.value.scale,
  }
}

function screenToLonLat(px, py) {
  const mx = bounds.value.left + px / bounds.value.scale
  const my = bounds.value.top + py / bounds.value.scale
  const [lon, lat] = unprojectMercator([mx, my])
  return { lon, lat }
}

const tzText = computed(() => tzShortLabel(props.globalTz))

const mapNote = computed(() => {
  if (props.selectedFlight) {
    return `回放 ${props.selectedFlight.id} · ${props.selectedFlight.icao}`
  }
  if (props.focusedGroupKey) {
    return `聚焦 ${props.focusedGroupKey}`
  }
  return props.activeZone
    ? `${props.activeZone.name} · ${props.matching.length} 次`
    : `全图 · ${props.matching.length} 次`
})

const idleSummary = computed(() => {
  const total = props.matching.length
  const mil = props.matching.filter(f => f.isMil).length
  const civ = total - mil
  const acCount = new Set(props.matching.map(f => f.icao)).size
  return { total, mil, civ, acCount }
})

const draftCoordInfo = computed(() => (draftBox.value ? fmtBoxText(draftBox.value) : ''))

const isDraftValid = computed(() => Boolean(
  draftBox.value
  && (draftBox.value[2] - draftBox.value[0]) >= 0.06
  && (draftBox.value[3] - draftBox.value[1]) >= 0.05,
))

const canResetOverview = computed(() => Boolean(props.selectedFlight || props.focusedGroupKey))

const playbackState = computed(() => {
  const f = props.selectedFlight
  if (!f || !f.densePts?.length) return null
  const pts = f.densePts
  const frac = seekVal.value / 1000
  const fIdx = frac * (pts.length - 1)
  const i0 = Math.min(pts.length - 2, Math.floor(fIdx))
  const r = fIdx - i0
  const p0 = pts[i0]
  const p1 = pts[i0 + 1]
  const lon = p0.lon + (p1.lon - p0.lon) * r
  const lat = p0.lat + (p1.lat - p0.lat) * r
  const alt = Math.round(p0.alt + (p1.alt - p0.alt) * r)
  const gs = Math.round(p0.gs + (p1.gs - p0.gs) * r)
  const utcMs = p0.utcMs + (p1.utcMs - p0.utcMs) * r
  const lp = toLocalParts(utcMs, props.globalTz)
  const insideZone = props.activeZone ? inBox({ lon, lat }, props.activeZone.box) : null
  const s0 = lonLatToScreen(p0.lon, p0.lat)
  const s1 = lonLatToScreen(p1.lon, p1.lat)
  const angle = Math.atan2(s1.y - s0.y, s1.x - s0.x)
  return {
    lon,
    lat,
    alt,
    gs,
    angle,
    clockText: `${lp.dateStr} ${lp.clock} (${tzText.value})`,
    coordText: `${lat.toFixed(2)}°N, ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`,
    insideZone,
    passedPts: [...pts.slice(0, i0 + 1), { lon, lat }],
  }
})

const profileSummary = computed(() => {
  const f = props.selectedFlight
  if (!f) return ''
  return `${f.zoneMinAlt.toLocaleString()}–${f.zoneMaxAlt.toLocaleString()} ft · ${f.dwellMin}m（线:高度 / 绿:地速）`
})

const legendIcaoItems = computed(() => props.groups.slice(0, 6))

// ---------- Canvas 高清航迹与图层绘制 ----------
function drawPolylinePx(ctx, pxPts, color, width, dash = [], alpha = 1) {
  if (pxPts.length < 2) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.setLineDash(dash)
  pxPts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y)
    else ctx.lineTo(p.x, p.y)
  })
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
}

function drawZoneRect(ctx, box, label, strokeColor, fillAlpha = '1c') {
  const tl = lonLatToScreen(box[0], box[3])
  const br = lonLatToScreen(box[2], box[1])
  const x1 = Math.min(tl.x, br.x)
  const y1 = Math.min(tl.y, br.y)
  const rw = Math.abs(br.x - tl.x)
  const rh = Math.abs(br.y - tl.y)

  ctx.save()
  ctx.setLineDash([6, 4])
  ctx.fillStyle = strokeColor + fillAlpha
  ctx.fillRect(x1, y1, rw, rh)
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 1.8
  ctx.strokeRect(x1, y1, rw, rh)
  ctx.setLineDash([])

  const cLen = Math.min(10, rw / 4, rh / 4)
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(x1, y1 + cLen); ctx.lineTo(x1, y1); ctx.lineTo(x1 + cLen, y1)
  ctx.moveTo(x1 + rw - cLen, y1); ctx.lineTo(x1 + rw, y1); ctx.lineTo(x1 + rw, y1 + cLen)
  ctx.moveTo(x1, y1 + rh - cLen); ctx.lineTo(x1, y1 + rh); ctx.lineTo(x1 + cLen, y1 + rh)
  ctx.moveTo(x1 + rw - cLen, y1 + rh); ctx.lineTo(x1 + rw, y1 + rh); ctx.lineTo(x1 + rw, y1 + rh - cLen)
  ctx.stroke()

  ctx.font = '600 14px "Microsoft YaHei", system-ui, sans-serif'
  const tw = ctx.measureText(label).width + 12
  const ly = Math.max(4, y1 - 26)
  ctx.fillStyle = 'rgba(7, 17, 30, 0.92)'
  ctx.fillRect(x1, ly, tw, 22)
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 1
  ctx.strokeRect(x1, ly, tw, 22)
  ctx.fillStyle = '#f0f9ff'
  ctx.fillText(label, x1 + 6, ly + 16)
  ctx.restore()
}

function drawOrbitFootprint(ctx, recs, color) {
  const orbitPts = []
  for (const f of recs) {
    if (f.shape === 'DIRECT') continue
    const start = Math.floor(f.densePts.length * 0.2)
    const end = Math.ceil(f.densePts.length * 0.8)
    for (let i = start; i < end; i++) orbitPts.push(f.densePts[i])
  }
  if (orbitPts.length < 4) return
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of orbitPts) {
    const sp = lonLatToScreen(p.lon, p.lat)
    if (sp.x < minX) minX = sp.x
    if (sp.x > maxX) maxX = sp.x
    if (sp.y < minY) minY = sp.y
    if (sp.y > maxY) maxY = sp.y
  }
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const rx = Math.max(18, (maxX - minX) / 2 + 10)
  const ry = Math.max(14, (maxY - minY) / 2 + 8)
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = `${color}16`
  ctx.fill()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = `${color}77`
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

function drawMap() {
  const canvas = trackCanvasRef.value
  if (!canvas) return
  const [w, h] = size.value
  if (!w || !h) return
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, w, h)

  // 1. 细腻经纬网格（极淡，不喧宾夺主）
  ctx.save()
  ctx.strokeStyle = 'rgba(102, 183, 255, 0.08)'
  ctx.lineWidth = 1
  ctx.font = '14px Consolas, ui-monospace, monospace'
  ctx.fillStyle = 'rgba(180, 214, 245, 0.36)'
  for (let lon = -9; lon <= 18; lon += 3) {
    const sp = lonLatToScreen(lon, 40)
    if (sp.x >= 0 && sp.x <= w) {
      ctx.beginPath(); ctx.moveTo(sp.x, 0); ctx.lineTo(sp.x, h); ctx.stroke()
      ctx.fillText(`${Math.abs(lon)}°${lon >= 0 ? 'E' : 'W'}`, sp.x + 4, 16)
    }
  }
  for (let lat = 34; lat <= 46; lat += 2) {
    const sp = lonLatToScreen(0, lat)
    if (sp.y >= 0 && sp.y <= h) {
      ctx.beginPath(); ctx.moveTo(0, sp.y); ctx.lineTo(w, sp.y); ctx.stroke()
      ctx.fillText(`${lat}°N`, 5, sp.y - 4)
    }
  }
  ctx.restore()

  // 2. 激活区域 / 手绘草稿区域
  if (props.activeZone) {
    drawZoneRect(ctx, props.activeZone.box, props.activeZone.name, '#66b7ff', '1a')
  }
  if (draftBox.value) {
    drawZoneRect(ctx, draftBox.value, '手绘查询区域', '#fde047', '22')
  }

  // 3. 航迹绘制与悬停命中表
  hitPolylines = []
  const activeKey = hoveredGroupKey.value || props.focusedGroupKey

  if (props.selectedFlight) {
    const f = props.selectedFlight
    const fullPx = f.densePts.map(p => lonLatToScreen(p.lon, p.lat))
    drawPolylinePx(ctx, fullPx, 'rgba(203, 213, 225, 0.42)', 1.8, [5, 4])
    const hiColor = props.activeView === 'icao' ? getIcaoColor(f.icao) : (f.isMil ? '#fb923c' : '#38bdf8')
    for (const seg of f.hitSegments) {
      const segPx = seg.map(p => lonLatToScreen(p.lon, p.lat))
      drawPolylinePx(ctx, segPx, hiColor, 3.6, [], 0.96)
    }
    if (playbackState.value?.passedPts?.length > 1) {
      const passedPx = playbackState.value.passedPts.map(p => lonLatToScreen(p.lon, p.lat))
      drawPolylinePx(ctx, passedPx, '#fde047', 2.6, [], 0.95)
    }
  } else if (props.activeView === 'callroute') {
    const placedBoxes = []
    const overlaps = (x1, y1, x2, y2) => placedBoxes.some(([ax1, ay1, ax2, ay2]) => !(x2 < ax1 || x1 > ax2 || y2 < ay1 || y1 > ay2))

    for (const g of props.groups) {
      const isHi = activeKey === g.key
      const isDim = Boolean(activeKey) && !isHi
      const baseColor = g.isMil ? '#fb923c' : '#38bdf8'
      const baseWidth = Math.min(4.2, 1.8 + g.count * 0.44)

      const listToDraw = isHi ? g.recs : [g.first]
      if (!isHi && g.recs.length > 1) {
        for (const f of g.recs) {
          const pxAll = f.densePts.map(p => lonLatToScreen(p.lon, p.lat))
          drawPolylinePx(ctx, pxAll, baseColor, 1, [], isDim ? 0.06 : 0.22)
        }
      }

      for (const f of listToDraw) {
        const pxFull = f.densePts.map(p => lonLatToScreen(p.lon, p.lat))
        if (props.activeZone) {
          drawPolylinePx(ctx, pxFull, '#94a3b8', isHi ? 1.5 : 1, [4, 4], isDim ? 0.1 : 0.36)
          for (const seg of f.hitSegments) {
            const segPx = seg.map(p => lonLatToScreen(p.lon, p.lat))
            drawPolylinePx(ctx, segPx, isHi ? '#fde047' : baseColor, isHi ? baseWidth + 1.1 : baseWidth, [], isDim ? 0.18 : 0.94)
            hitPolylines.push({ key: g.key, ptsPx: segPx })
          }
        } else {
          drawPolylinePx(
            ctx,
            pxFull,
            isHi ? '#fde047' : baseColor,
            isHi ? baseWidth + 1 : baseWidth,
            g.isMil && !isHi ? [6, 3] : [],
            isDim ? 0.14 : 0.88,
          )
          hitPolylines.push({ key: g.key, ptsPx: pxFull })
        }
      }

      // 仅在聚焦/悬停 或 开启静态标注开关时绘制浮标，彻底消除满屏标签遮挡
      if (isHi || (showStaticLabels.value && !isDim)) {
        const refSeg = props.activeZone && g.first.hitSegments.length ? g.first.hitSegments[0] : g.first.densePts
        const lbl = `${g.first.call || '无呼号'} · ${g.count}次`
        ctx.save()
        ctx.font = '600 14px "Microsoft YaHei", system-ui, sans-serif'
        const lw = ctx.measureText(lbl).width + 12
        const lh = 22
        const sampleFracs = [0.5, 0.35, 0.65, 0.22, 0.78]
        const dyTries = [0, -26, 26, -52, 52]
        let chosen = null

        for (const sf of sampleFracs) {
          const pt = refSeg[Math.min(refSeg.length - 1, Math.floor(refSeg.length * sf))]
          if (!pt) continue
          const mp = lonLatToScreen(pt.lon, pt.lat)
          for (const dy of dyTries) {
            const bx = Math.max(8, Math.min(w - lw - 8, mp.x - lw / 2))
            const by = Math.max(24, Math.min(h - lh - 26, mp.y - 10 + dy))
            if (isHi || !overlaps(bx - 4, by - 4, bx + lw + 4, by + lh + 4)) {
              chosen = { bx, by }
              break
            }
          }
          if (chosen) break
        }

        if (chosen) {
          placedBoxes.push([chosen.bx, chosen.by, chosen.bx + lw, chosen.by + lh])
          ctx.fillStyle = isHi ? 'rgba(253, 224, 71, 0.96)' : (g.isMil ? 'rgba(98, 28, 10, 0.88)' : 'rgba(8, 24, 42, 0.88)')
          ctx.fillRect(chosen.bx, chosen.by, lw, lh)
          ctx.strokeStyle = isHi ? '#fef08a' : (g.isMil ? 'rgba(251, 146, 60, 0.6)' : 'rgba(56, 189, 248, 0.5)')
          ctx.lineWidth = 1
          ctx.strokeRect(chosen.bx, chosen.by, lw, lh)
          ctx.fillStyle = isHi ? '#081322' : (g.isMil ? '#ffedd5' : '#e0f2fe')
          ctx.fillText(lbl, chosen.bx + 6, chosen.by + 16)
        }
        ctx.restore()
      }
    }
  } else {
    props.groups.forEach((g, rankIdx) => {
      const isHi = activeKey === g.key
      const isDim = Boolean(activeKey) && !isHi
      const col = (rankIdx < 6 || isHi) ? g.color : '#94a3b8'

      if (!isDim && g.recs.some(r => r.shape !== 'DIRECT')) {
        drawOrbitFootprint(ctx, g.recs, col)
      }

      if (!isDim && g.topBase && AIRPORTS_MAP[g.topBase]) {
        const ap = AIRPORTS_MAP[g.topBase]
        const sp = lonLatToScreen(ap.lon, ap.lat)
        ctx.save()
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, isHi ? 12 : 9, 0, Math.PI * 2)
        ctx.strokeStyle = col
        ctx.lineWidth = isHi ? 2.2 : 1.5
        ctx.globalAlpha = isHi ? 0.95 : 0.58
        ctx.stroke()
        ctx.restore()
      }

      g.recs.forEach((f, fi) => {
        const pxFull = f.densePts.map(p => lonLatToScreen(p.lon, p.lat))
        if (props.activeZone) {
          drawPolylinePx(ctx, pxFull, col, 1.05, [4, 4], isDim ? 0.07 : (isHi ? 0.42 : 0.22))
          for (const seg of f.hitSegments) {
            const segPx = seg.map(p => lonLatToScreen(p.lon, p.lat))
            drawPolylinePx(ctx, segPx, col, isHi ? 3.2 : 2.1, [], isDim ? 0.14 : 0.92)
            hitPolylines.push({ key: g.key, ptsPx: segPx })
          }
        } else {
          drawPolylinePx(ctx, pxFull, col, isHi ? 3.0 : 1.9, [], isDim ? 0.12 : (isHi ? 0.95 : 0.78))
          hitPolylines.push({ key: g.key, ptsPx: pxFull })
        }

        if (props.focusedGroupKey === g.key) {
          const refSeg = props.activeZone && f.hitSegments.length ? f.hitSegments[0] : f.densePts
          const idxPt = refSeg[Math.min(refSeg.length - 1, Math.floor(refSeg.length * (0.24 + (fi % 4) * 0.17)))]
          if (idxPt) {
            const tp = lonLatToScreen(idxPt.lon, idxPt.lat)
            const tag = `#${fi + 1} ${f.call || '无呼号'}`
            ctx.save()
            ctx.font = '600 14px Consolas, ui-monospace, monospace'
            const tw = ctx.measureText(tag).width + 10
            ctx.fillStyle = 'rgba(7, 17, 30, 0.94)'
            ctx.fillRect(tp.x - tw / 2, tp.y - 11, tw, 22)
            ctx.strokeStyle = col
            ctx.lineWidth = 1.1
            ctx.strokeRect(tp.x - tw / 2, tp.y - 11, tw, 22)
            ctx.fillStyle = '#f8fafc'
            ctx.fillText(tag, tp.x - tw / 2 + 5, tp.y + 4.5)
            ctx.restore()
          }
        }
      })
    })
  }

  // 4. 单趟回放航空器方向矢量图标
  if (props.selectedFlight && playbackState.value) {
    const st = playbackState.value
    const sp = lonLatToScreen(st.lon, st.lat)
    ctx.save()
    ctx.translate(sp.x, sp.y)
    ctx.beginPath()
    ctx.arc(0, 0, 14, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(253, 224, 71, 0.2)'
    ctx.fill()
    ctx.strokeStyle = '#fde047'
    ctx.lineWidth = 1.2
    ctx.stroke()

    ctx.rotate(st.angle)
    ctx.beginPath()
    ctx.moveTo(11, 0)
    ctx.lineTo(-7, -6)
    ctx.lineTo(-4, 0)
    ctx.lineTo(-7, 6)
    ctx.closePath()
    ctx.fillStyle = '#fde047'
    ctx.strokeStyle = '#07111e'
    ctx.lineWidth = 1.3
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}

// ---------- 高度 & 地速联动剖面绘制 ----------
function drawProfile() {
  const canvas = profileCanvasRef.value
  const f = props.selectedFlight
  if (!canvas || !f) return
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  if (!w || !h) return
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  ctx.fillStyle = '#06101e'
  ctx.fillRect(0, 0, w, h)

  const pts = f.densePts
  const maxAlt = 40000
  const maxGs = 520
  const hitSet = new Set(f.hitIndices)

  if (props.activeZone) {
    for (let i = 0; i < pts.length; i++) {
      if (hitSet.has(i)) {
        const x = (i / (pts.length - 1)) * w
        ctx.fillStyle = 'rgba(102, 183, 255, 0.18)'
        ctx.fillRect(x, 0, Math.max(2, w / pts.length + 1), h)
      }
    }
  }

  const y20k = h - (20000 / maxAlt) * (h - 14) - 7
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'
  ctx.setLineDash([4, 4])
  ctx.beginPath(); ctx.moveTo(0, y20k); ctx.lineTo(w, y20k); ctx.stroke()
  ctx.setLineDash([])
  ctx.font = '14px Consolas, monospace'
  const tw20 = ctx.measureText('20k ft').width + 8
  ctx.fillStyle = 'rgba(6, 16, 30, 0.9)'
  ctx.fillRect(w - tw20 - 4, y20k - 18, tw20, 17)
  ctx.fillStyle = 'rgba(186, 210, 236, 0.8)'
  ctx.fillText('20k ft', w - tw20, y20k - 4)

  ctx.beginPath()
  pts.forEach((p, i) => {
    const x = (i / (pts.length - 1)) * w
    const y = h - (p.gs / maxGs) * (h - 16) - 7
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.strokeStyle = '#34d399'
  ctx.lineWidth = 1.4
  ctx.stroke()

  const altColor = f.isMil ? '#fb923c' : '#38bdf8'
  ctx.beginPath()
  pts.forEach((p, i) => {
    const x = (i / (pts.length - 1)) * w
    const y = h - (p.alt / maxAlt) * (h - 14) - 7
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.strokeStyle = altColor
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  ctx.fillStyle = f.isMil ? 'rgba(251, 146, 60, 0.12)' : 'rgba(56, 189, 248, 0.12)'
  ctx.fill()

  const cx = (seekVal.value / 1000) * w
  ctx.strokeStyle = '#fde047'
  ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke()
}

function drawAll() {
  drawMap()
  drawProfile()
}

// 简洁机场锚点（默认仅显示 4 字码保持海图干净，悬停 tooltip 查看完整中文名称）
const airportMarkers = computed(() => {
  const [w] = size.value
  return AIRPORTS_LIST.map(ap => {
    const sp = lonLatToScreen(ap.lon, ap.lat)
    const alignLeft = sp.x + 62 > w
    return {
      ...ap,
      x: sp.x,
      y: sp.y,
      label: ap.code,
      alignLeft,
      href: archiveUrl('airport', ap.code),
    }
  })
})

const fallbackLandPaths = computed(() => LAND_POLYS.map(poly =>
  poly.map(([lon, lat]) => {
    const sp = lonLatToScreen(lon, lat)
    return `${sp.x.toFixed(1)},${sp.y.toFixed(1)}`
  }).join(' '),
))

function pointToSegDistSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  if (dx === 0 && dy === 0) return (px - x1) ** 2 + (py - y1) ** 2
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
  const nx = x1 + t * dx
  const ny = y1 + t * dy
  return (px - nx) ** 2 + (py - ny) ** 2
}

function detectHoveredGroup(mx, my) {
  if (drawing.value || props.selectedFlight) return ''
  let bestKey = ''
  let bestD2 = 100
  for (const item of hitPolylines) {
    const pts = item.ptsPx
    for (let i = 0; i < pts.length - 1; i++) {
      const d2 = pointToSegDistSq(mx, my, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y)
      if (d2 < bestD2) {
        bestD2 = d2
        bestKey = item.key
      }
    }
  }
  return bestKey
}

function positionTooltip(mx, my, group) {
  const [w, h] = size.value
  const tw = tooltipRef.value?.offsetWidth || 308
  const th = tooltipRef.value?.offsetHeight || 190
  let left = mx + 14
  let top = my + 14
  if (left + tw > w - 10) left = Math.max(10, mx - tw - 14)
  if (top + th > h - 10) top = Math.max(10, my - th - 14)
  tooltipState.value = { visible: true, left, top, group }
}

function hideTooltip() {
  tooltipState.value = { visible: false, left: 0, top: 0, group: null }
}

function pointerCoords(e) {
  const rect = stageRef.value.getBoundingClientRect()
  const mx = Math.min(rect.width, Math.max(0, e.clientX - rect.left))
  const my = Math.min(rect.height, Math.max(0, e.clientY - rect.top))
  const { lon, lat } = screenToLonLat(mx, my)
  return { mx, my, lon, lat }
}

function onPointerDown(e) {
  if (e.button !== 0 || e.target.closest('button, .map-tools')) return
  if (!drawing.value && e.target.closest('a')) return
  const p = pointerCoords(e)
  if (drawing.value) {
    dragAnchor = { lon: p.lon, lat: p.lat, mx: p.mx, my: p.my, moved: false }
    stageRef.value?.setPointerCapture(e.pointerId)
    return
  }
  if (hoveredGroupKey.value) {
    emit('focusGroup', hoveredGroupKey.value)
    return
  }
  panDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  stageRef.value?.setPointerCapture(e.pointerId)
}

function onPointerMove(e) {
  if (!stageRef.value) return
  const p = pointerCoords(e)
  coordHud.value = `WGS84：${p.lat.toFixed(2)}°N, ${Math.abs(p.lon).toFixed(2)}°${p.lon >= 0 ? 'E' : 'W'}`

  if (dragAnchor) {
    if (!dragAnchor.moved) {
      const dist = Math.hypot(p.mx - dragAnchor.mx, p.my - dragAnchor.my)
      if (dist < 5) return
      dragAnchor.moved = true
    }
    draftBox.value = [
      +Math.min(p.lon, dragAnchor.lon).toFixed(3),
      +Math.min(p.lat, dragAnchor.lat).toFixed(3),
      +Math.max(p.lon, dragAnchor.lon).toFixed(3),
      +Math.max(p.lat, dragAnchor.lat).toFixed(3),
    ]
    drawMap()
    return
  }

  if (panDrag && panDrag.id === e.pointerId) {
    const dx = (e.clientX - panDrag.x) / bounds.value.scale
    const dy = (e.clientY - panDrag.y) / bounds.value.scale
    centerOffset.value = [
      Math.max(-0.22, Math.min(0.22, centerOffset.value[0] - dx)),
      Math.max(-0.18, Math.min(0.18, centerOffset.value[1] - dy)),
    ]
    panDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    return
  }

  const hitKey = detectHoveredGroup(p.mx, p.my)
  if (hitKey !== hoveredGroupKey.value) {
    hoveredGroupKey.value = hitKey
    drawMap()
  }
  if (hitKey) {
    const g = props.groups.find(x => x.key === hitKey)
    if (g) positionTooltip(p.mx, p.my, g)
  } else if (tooltipState.value.visible) {
    hideTooltip()
  }
}

function onPointerUp(e) {
  if (dragAnchor) {
    const wasMoved = dragAnchor.moved
    dragAnchor = null
    if (wasMoved && isDraftValid.value) {
      drawHelp.value = `已框选区域（${fmtBoxText(draftBox.value)}），点击「查询此区域」或「收藏并查询」立即统计，也可重新拖拽调整。`
    }
  }
  if (panDrag && panDrag.id === e.pointerId) panDrag = null
}

function onPointerLeave() {
  if (hoveredGroupKey.value) {
    hoveredGroupKey.value = ''
    drawMap()
  }
  hideTooltip()
}

function onWheel(e) {
  if (drawing.value) return
  e.preventDefault()
  const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18
  zoom.value = Math.max(0.75, Math.min(6, zoom.value * factor))
}

function changeZoom(factor) {
  zoom.value = Math.max(0.75, Math.min(6, zoom.value * factor))
}

function resetViewport() {
  zoom.value = 1
  centerOffset.value = [0, 0]
}

// ---------- 绘制区域流程 ----------
function startDrawing() {
  pausePlay()
  drawing.value = true
  draftBox.value = null
  areaName.value = ''
  hoveredGroupKey.value = ''
  hideTooltip()
  drawHelp.value = '按住鼠标左键在地图上拖拽拉出矩形区域，完成后点击「查询此区域」或「收藏并查询」。'
  drawMap()
}

function stopDrawing() {
  drawing.value = false
  draftBox.value = null
  dragAnchor = null
  drawHelp.value = ''
  drawMap()
}

function confirmDraftQuery() {
  if (!isDraftValid.value) {
    drawHelp.value = '请先在地图上按住左键拖拽拉出一个有效大小的矩形区域。'
    return
  }
  const name = areaName.value.trim() || '临时手绘区域'
  const box = [...draftBox.value]
  stopDrawing()
  emit('applyDraftZone', { id: `tmp-${Date.now()}`, name, box })
}

function confirmDraftSave() {
  if (!isDraftValid.value) {
    drawHelp.value = '请先在地图上按住左键拖拽拉出一个有效大小的矩形区域。'
    return
  }
  const name = areaName.value.trim() || `关注区 ${props.savedZones.length + 1}`
  const box = [...draftBox.value]
  stopDrawing()
  emit('saveDraftZone', { id: `saved-${Date.now()}`, name, box })
}

// ---------- 回放控制 ----------
function pausePlay() {
  if (playTimer) {
    window.clearInterval(playTimer)
    playTimer = null
  }
  playing.value = false
}

function togglePlay() {
  if (!props.selectedFlight) return
  if (playing.value) {
    pausePlay()
    return
  }
  if (seekVal.value >= 1000) seekVal.value = 0
  playing.value = true
  playTimer = window.setInterval(() => {
    const next = Math.min(1000, seekVal.value + 6 * playSpeed.value)
    seekVal.value = next
    drawAll()
    if (next >= 1000) pausePlay()
  }, 45)
}

function onProfilePointer(e) {
  if (!profileCanvasRef.value || !props.selectedFlight) return
  const rect = profileCanvasRef.value.getBoundingClientRect()
  const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)))
  pausePlay()
  seekVal.value = Math.round(frac * 1000)
  drawAll()
}

watch(() => props.selectedFlight, async (f) => {
  pausePlay()
  hoveredGroupKey.value = ''
  hideTooltip()
  if (f && f.hitIndices?.length) {
    const startFrac = Math.max(0, (f.hitIndices[0] - 2) / Math.max(1, f.densePts.length - 1))
    seekVal.value = Math.round(startFrac * 1000)
  } else {
    seekVal.value = 0
  }
  await nextTick()
  drawAll()
})

watch(
  () => [
    props.activeView,
    props.globalTz,
    props.groups,
    props.activeZone,
    props.focusedGroupKey,
    bounds.value,
    draftBox.value,
    drawing.value,
    showStaticLabels.value,
  ],
  async () => {
    await nextTick()
    drawAll()
  },
  { deep: false },
)

onMounted(() => {
  if (stageRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 10 && height > 10) {
        size.value = [Math.round(width), Math.round(height)]
        drawAll()
      }
    })
    resizeObs.observe(stageRef.value)
  }
  nextTick(drawAll)
})

onBeforeUnmount(() => {
  pausePlay()
  resizeObs?.disconnect()
})

defineExpose({ pausePlay })
</script>

<template>
  <div class="qmap-wrap">
    <!-- 极简单行地图顶栏 -->
    <div class="adsb-panel-head qmap-head">
      <div class="qmap-head-left">
        <h2>区域实际航迹图</h2>
        <span class="qmap-count-badge adsb-mono">{{ mapNote }}</span>
      </div>

      <div class="qmap-head-ops">
        <!-- 紧凑航线快选下拉（替代占屏的两排航线胶囊墙） -->
        <select
          class="qmap-route-sel"
          :value="activeRouteFilter"
          aria-label="按航线快速筛选"
          title="按历史航线快速筛选"
          @change="emit('selectRoute', $event.target.value)"
        >
          <option value="">全部航线 ({{ routeSummary.reduce((s, r) => s + r.count, 0) }}次)</option>
          <option v-for="rt in routeSummary" :key="rt.route" :value="rt.route">
            {{ rt.route }} · {{ rt.count }}次
          </option>
        </select>

        <button
          v-if="activeView === 'callroute'"
          type="button"
          class="adsb-button qm-btn"
          :class="{ 'is-active': showStaticLabels }"
          title="切换是否常显全部航线浮标（悬停任意航迹随时可查详情）"
          @click="showStaticLabels = !showStaticLabels"
        >
          <IconGlyph :path="mdiTagOutline" :size="13" />
          <span>标注</span>
        </button>

        <button
          type="button"
          class="adsb-button qm-btn"
          :class="{ 'is-active': drawing }"
          @click="drawing ? stopDrawing() : startDrawing()"
        >
          <IconGlyph :path="mdiSelectionDrag" :size="14" />
          <span>{{ drawing ? '退出绘制' : '绘制区域' }}</span>
        </button>

        <button
          v-if="activeZone"
          type="button"
          class="adsb-button qm-btn is-danger-btn"
          @click="emit('clearActiveZone')"
        >
          <IconGlyph :path="mdiDeleteOutline" :size="13" />
          <span>清除</span>
        </button>

        <button
          v-if="canResetOverview"
          type="button"
          class="adsb-button qm-btn"
          @click="emit('clearFocus')"
        >
          <IconGlyph :path="mdiRestore" :size="13" />
          <span>总览</span>
        </button>
      </div>
    </div>

    <!-- 绘制态内联操作条（仅点击「绘制区域」后展开；含已收藏区域快捷管理） -->
    <div v-if="drawing" class="area-editor-bar">
      <div class="area-editor-row">
        <button type="button" class="adsb-button is-primary" @click="confirmDraftQuery">查询此区域</button>
        <input
          v-model="areaName"
          type="text"
          maxlength="32"
          class="area-name-input"
          placeholder="可选：输入名称收藏该区域"
        />
        <button type="button" class="adsb-button" @click="confirmDraftSave">
          <IconGlyph :path="mdiStarOutline" :size="14" />收藏并查询
        </button>
        <button type="button" class="adsb-button" @click="stopDrawing">取消</button>
        <span v-if="draftCoordInfo" class="adsb-mono area-coord-hint">{{ draftCoordInfo }}</span>
      </div>
      <div v-if="savedZones.length" class="saved-inline-row">
        <span class="saved-inline-lbl">已收藏区域：</span>
        <span
          v-for="z in savedZones"
          :key="z.id"
          class="saved-inline-pill"
          :class="{ 'is-active': activeZone?.id === z.id }"
        >
          <button type="button" class="sip-txt" @click="stopDrawing(); emit('selectSavedZone', z)">{{ z.name }}</button>
          <button type="button" class="sip-del" title="删除收藏区域" @click.stop="emit('deleteSavedZone', z.id)">×</button>
        </span>
      </div>
      <p v-if="drawHelp" class="draw-help" role="status">{{ drawHelp }}</p>
    </div>

    <!-- 全出血卫星态势主画布 -->
    <div
      ref="stageRef"
      class="map-stage"
      :class="{ 'is-drawing': drawing, 'is-hover-hit': Boolean(hoveredGroupKey) && !drawing }"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerleave="onPointerLeave"
      @wheel="onWheel"
    >
      <svg class="map-base-svg" :viewBox="`0 0 ${size[0]} ${size[1]}`" aria-hidden="true">
        <rect width="100%" height="100%" fill="#071322" />
        <g class="fallback-land">
          <polygon
            v-for="(pts, idx) in fallbackLandPaths"
            :key="idx"
            :points="pts"
            fill="#10253c"
            stroke="#25486b"
            stroke-width="1"
          />
        </g>
        <g class="map-tiles">
          <image
            v-for="tile in tiles"
            :key="tile.key"
            :href="tile.url"
            :x="tile.x"
            :y="tile.y"
            :width="tile.width + 0.5"
            :height="tile.height + 0.5"
          />
        </g>
      </svg>

      <canvas ref="trackCanvasRef" class="map-track-canvas" />

      <!-- 简洁机场锚点（4 字码 + 悬停全名，绘制态下禁点避免干扰框选） -->
      <svg class="map-stations-svg" :class="{ 'is-drawing': drawing }" :viewBox="`0 0 ${size[0]} ${size[1]}`">
        <a
          v-for="ap in airportMarkers"
          :key="ap.code"
          :href="ap.href"
          class="map-ap-node"
          :class="{ 'is-mil': ap.nature === 'MILITARY' }"
          :transform="`translate(${ap.x.toFixed(1)} ${ap.y.toFixed(1)})`"
        >
          <polygon v-if="ap.nature === 'MILITARY'" points="0,-5 5,0 0,5 -5,0" class="ap-glyph" />
          <circle v-else r="3.8" class="ap-glyph" />
          <text
            :x="ap.alignLeft ? -8 : 8"
            y="3.5"
            :text-anchor="ap.alignLeft ? 'end' : 'start'"
            class="ap-lbl"
          >{{ ap.label }}</text>
          <title>{{ ap.code }} · {{ ap.name }}（{{ ap.country }}）· 点击进入机场与基地档案</title>
        </a>
      </svg>

      <!-- 左上角极简水平/紧凑图例 -->
      <div class="map-legend-overlay" :class="{ 'is-icao': activeView === 'icao' }">
        <template v-if="activeView === 'callroute'">
          <span class="leg-item"><i class="leg-line" style="background:#38bdf8;" />民航航线</span>
          <span class="leg-item"><i class="leg-line is-dashed" style="border-color:#fb923c;" />军/特航迹</span>
          <span v-if="activeZone" class="leg-item"><i class="leg-line is-dashed" style="border-color:#94a3b8;" />区外参考</span>
        </template>
        <template v-else>
          <div v-for="g in legendIcaoItems" :key="g.key" class="leg-row">
            <span class="leg-dot" :style="{ background: g.color }" />
            <span class="adsb-mono">{{ g.first.icao }}</span>
            <span class="leg-dim">{{ g.first.ac.type }} ({{ g.count }})</span>
          </div>
          <div v-if="groups.length > 6" class="leg-row leg-dim">
            +{{ groups.length - 6 }} 架（灰线）
          </div>
        </template>
      </div>

      <!-- 右上角缩放与复位工具 -->
      <div class="map-tools" aria-label="地图缩放控制">
        <button type="button" title="放大" aria-label="放大" @click="changeZoom(1.3)">
          <IconGlyph :path="mdiPlus" :size="15" />
        </button>
        <button type="button" title="缩小" aria-label="缩小" @click="changeZoom(1 / 1.3)">
          <IconGlyph :path="mdiMinus" :size="15" />
        </button>
        <button type="button" title="重置地图视野" aria-label="重置视野" @click="resetViewport">
          <IconGlyph :path="mdiCrosshairsGps" :size="15" />
        </button>
      </div>

      <!-- 左下角 WGS84 实时坐标 HUD -->
      <div class="map-hud-coord adsb-mono">{{ coordHud }}</div>

      <GisAttribution />

      <!-- 悬停富信息卡片 -->
      <div
        v-if="tooltipState.visible && tooltipState.group"
        ref="tooltipRef"
        class="map-tooltip"
        :style="{ left: `${tooltipState.left}px`, top: `${tooltipState.top}px` }"
      >
        <template v-if="activeView === 'callroute'">
          <div class="tt-head">
            <div class="tt-title">
              {{ tooltipState.group.first.call || '[无呼号]' }} · {{ tooltipState.group.first.routeLabel }}
            </div>
            <span class="adsb-badge" :class="tooltipState.group.isMil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
              {{ tooltipState.group.isMil ? '军/特' : '民航' }}
            </span>
          </div>
          <div class="tt-grid">
            <span class="tt-k">命中飞行</span>
            <span class="tt-v"><strong class="adsb-mono">{{ tooltipState.group.count }} 次</strong>（{{ tooltipState.group.obsDays }} 个观测日）</span>
            <span class="tt-k">执飞机队</span>
            <span class="tt-v">
              共 {{ tooltipState.group.uniqueIcaoCount }} 架 · 主力
              <strong class="adsb-mono">{{ tooltipState.group.topIcaos.join('、') }}</strong>
              ({{ tooltipState.group.topIcaoCnt }}/{{ tooltipState.group.count }}次)
            </span>
            <span class="tt-k">活跃规律</span>
            <span class="tt-v">{{ tooltipState.group.daysStr }} · <span class="adsb-mono">{{ tooltipState.group.timeWindowStr }}</span> ({{ tzText }})</span>
            <span class="tt-k">高度形态</span>
            <span class="tt-v">均高 <span class="adsb-mono">{{ tooltipState.group.avgAlt.toLocaleString() }} ft</span> · {{ SHAPE_META[tooltipState.group.first.shape]?.label }}</span>
          </div>
          <div class="tt-foot">点击锁定该航线全部轨迹束并定位右侧明细</div>
        </template>

        <template v-else>
          <div class="tt-head">
            <div class="tt-title">
              <span class="tt-dot" :style="{ background: tooltipState.group.color }" />
              <span class="adsb-mono">{{ tooltipState.group.first.icao }}</span> · {{ tooltipState.group.first.ac.type }}
            </div>
            <span class="adsb-badge" :class="tooltipState.group.isMil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
              {{ tooltipState.group.isMil ? '军/特' : '民航' }}
            </span>
          </div>
          <div class="tt-grid">
            <span class="tt-k">机型归属</span>
            <span class="tt-v">{{ tooltipState.group.first.ac.typeDesc }} · {{ tooltipState.group.first.ac.country }}</span>
            <span class="tt-k">飞行频次</span>
            <span class="tt-v"><strong class="adsb-mono">{{ tooltipState.group.count }} 次</strong>（活跃 {{ tooltipState.group.obsDays }} 天 · 均留 {{ tooltipState.group.avgDwell }}m）</span>
            <span class="tt-k">呼号使用</span>
            <span class="tt-v">
              <strong class="adsb-mono">{{ tooltipState.group.callList.length }} 个</strong>：{{ tooltipState.group.callList.map(([c, n]) => `${c}(${n})`).join(' · ') }}
            </span>
            <span class="tt-k">航线分布</span>
            <span class="tt-v">{{ tooltipState.group.routeList.map(([r, n]) => `${r} (${n}次)`).join('；') }}</span>
          </div>
          <div class="tt-foot">点击锁定该机全部航迹与呼号标号，右侧同步展开</div>
        </template>
      </div>
    </div>

    <!-- 底部状态条 / 回放控制区（未回放时保持极简一行，回放时自动展开完整时序控制台与剖面） -->
    <div v-if="!selectedFlight" class="map-idle-foot">
      <div class="idle-stats adsb-mono">
        <span>命中 <strong>{{ idleSummary.total }}</strong> 次</span>
        <i class="idle-sep" />
        <span>民航 <strong class="is-sky">{{ idleSummary.civ }}</strong></span>
        <span>军/特 <strong class="is-amber">{{ idleSummary.mil }}</strong></span>
        <i class="idle-sep" />
        <span><strong>{{ idleSummary.acCount }}</strong> 架航空器</span>
      </div>
      <span class="idle-tip">悬停查详情 · 点击右侧「回放」推演</span>
    </div>

    <div v-else class="playback-dock">
      <div class="pb-top">
        <div class="adsb-controls">
          <button type="button" class="adsb-button is-primary" @click="togglePlay">
            <IconGlyph :path="playing ? mdiPause : mdiPlay" :size="14" />
            <span>{{ playing ? '暂停' : '播放' }}</span>
          </button>
          <select v-model.number="playSpeed" class="pb-speed" aria-label="回放倍率">
            <option :value="1">1x</option>
            <option :value="2">2x</option>
            <option :value="4">4x</option>
          </select>
          <output class="adsb-mono pb-clock">{{ playbackState?.clockText }}</output>
        </div>

        <div v-if="playbackState" class="pb-tele">
          <span class="adsb-mono pb-tele-txt">
            {{ playbackState.coordText }} · {{ playbackState.alt.toLocaleString() }} ft · {{ playbackState.gs }} kt
          </span>
          <span
            v-if="playbackState.insideZone !== null"
            class="pb-zone-flag"
            :class="playbackState.insideZone ? 'is-in' : 'is-out'"
          >
            {{ playbackState.insideZone ? '● 区域内' : '○ 区域外' }}
          </span>
          <a class="adsb-link pb-archive-link" :href="archiveUrl('flight', selectedFlight.id)">
            架次档案 →
          </a>
          <button type="button" class="pb-exit" title="退出单趟回放" @click="emit('clearFocus')">
            <IconGlyph :path="mdiClose" :size="13" />
          </button>
        </div>
      </div>

      <input
        v-model.number="seekVal"
        type="range"
        min="0"
        max="1000"
        class="pb-seek"
        aria-label="单次飞行回放时间轴"
        @input="drawAll"
      />

      <div class="profile-box">
        <div class="profile-head">
          <span class="profile-title">高度 (ft) 与地速 (kt) 联动剖面</span>
          <span class="adsb-mono profile-sub">{{ profileSummary }}</span>
        </div>
        <canvas
          ref="profileCanvasRef"
          class="profile-canvas"
          title="点击剖面任意位置快速跳转回放时刻"
          @pointerdown="onProfilePointer"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.qmap-wrap {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 4px;
}

.qmap-head {
  flex-wrap: nowrap;
  gap: 8px;
  height: 38px;
  min-height: 38px;
  padding: 0 12px;
  box-sizing: border-box;
}

.qmap-head-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.qmap-head-left h2 {
  margin: 0;
  white-space: nowrap;
}

.qmap-count-badge {
  font-size: 14px;
  color: var(--o-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qmap-head-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.qmap-route-sel {
  height: 26px !important;
  max-width: 176px;
  font-size: 14px !important;
  padding: 0 7px !important;
  border-color: var(--o-line) !important;
  background: #081322 !important;
}

.qm-btn {
  height: 26px;
  padding: 0 8px;
  font-size: 14px;
}

.is-danger-btn {
  border-color: rgba(248, 113, 113, 0.42) !important;
  background: rgba(239, 68, 68, 0.14) !important;
  color: #fca5a5 !important;
}

.is-danger-btn:hover:not(:disabled) {
  border-color: #f87171 !important;
  background: rgba(239, 68, 68, 0.24) !important;
  color: #fff !important;
}

/* 绘制态操作条 */
.area-editor-bar {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 12px;
  border-bottom: 1px solid rgba(253, 224, 71, 0.28);
  background: rgba(253, 224, 71, 0.06);
}

.area-editor-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}

.area-name-input {
  width: 186px;
  height: 28px !important;
}

.area-coord-hint {
  margin-left: auto;
  font-size: 14px;
  color: #fde68a;
}

.draw-help {
  margin: 0;
  font-size: 14px;
  color: #93c5fd;
}

.saved-inline-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}

.saved-inline-lbl {
  font-size: 14px;
  color: var(--o-dim);
}

.saved-inline-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 4px 0 7px;
  border: 1px solid rgba(23, 199, 187, 0.36);
  border-radius: 3px;
  background: rgba(23, 199, 187, 0.1);
  color: #6be7dd;
  font-size: 14px;
}

.saved-inline-pill.is-active {
  border-color: #17c7bb;
  background: rgba(23, 199, 187, 0.24);
  color: #fff;
}

.sip-txt,
.sip-del {
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  padding: 0;
  cursor: pointer;
}

.sip-del {
  margin-left: 4px;
  padding: 0 3px;
  opacity: 0.75;
}

.sip-del:hover {
  opacity: 1;
  color: #fca5a5;
}

/* 全出血卫星地图画布 */
.map-stage {
  position: relative;
  height: clamp(500px, 70vh, 690px);
  background: #071322;
  overflow: hidden;
  touch-action: none;
  cursor: grab;
  user-select: none;
}

.map-stage:active:not(.is-drawing) {
  cursor: grabbing;
}

.map-stage.is-drawing {
  cursor: crosshair;
}

.map-stage.is-hover-hit {
  cursor: pointer;
}

.map-base-svg,
.map-track-canvas,
.map-stations-svg {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.map-base-svg,
.map-track-canvas,
.map-stations-svg {
  pointer-events: none;
}

.map-tiles {
  opacity: 0.58;
  filter: saturate(0.84) contrast(1.06);
}

.map-ap-node {
  pointer-events: auto;
  cursor: pointer;
}

.map-stations-svg.is-drawing .map-ap-node {
  pointer-events: none;
}

.ap-glyph {
  fill: #38bdf8;
  stroke: #071322;
  stroke-width: 1.5;
  transition: fill 0.14s ease;
}

.map-ap-node.is-mil .ap-glyph {
  fill: #f97316;
  stroke: #fff7ed;
  stroke-width: 1.3;
}

.map-ap-node:hover .ap-glyph {
  fill: #fde047;
  stroke: #071322;
}

.ap-lbl {
  fill: #dbeafe;
  stroke: #06101d;
  stroke-width: 3px;
  paint-order: stroke;
  font-size: 14px;
  font-weight: 600;
  font-family: Consolas, 'JetBrains Mono', monospace;
}

.map-ap-node.is-mil .ap-lbl {
  fill: #fed7aa;
}

/* 左上角精简图例 */
.map-legend-overlay {
  position: absolute;
  left: 10px;
  top: 10px;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 5px 10px;
  border: 1px solid rgba(102, 183, 255, 0.24);
  border-radius: 3px;
  background: rgba(7, 17, 30, 0.84);
  backdrop-filter: blur(4px);
  font-size: 14px;
  color: #dbeafe;
  pointer-events: none;
}

.map-legend-overlay.is-icao {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 6px 9px;
}

.leg-item,
.leg-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.leg-line {
  width: 14px;
  height: 2.5px;
  border-radius: 2px;
  flex-shrink: 0;
}

.leg-line.is-dashed {
  height: 0;
  border-top: 2px dashed;
  background: none !important;
}

.leg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.leg-dim {
  color: #94a3b8;
}

/* 右上角缩放按钮 */
.map-tools {
  position: absolute;
  right: 10px;
  top: 10px;
  z-index: 5;
  display: grid;
  gap: 4px;
}

.map-tools button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--o-line-strong);
  border-radius: 3px;
  background: rgba(7, 17, 30, 0.88);
  color: var(--o-text-sub);
  cursor: pointer;
}

.map-tools button:hover {
  border-color: var(--o-accent);
  color: #fff;
  background: rgba(22, 48, 78, 0.95);
}

/* 左下角 WGS84 HUD */
.map-hud-coord {
  position: absolute;
  left: 10px;
  bottom: 8px;
  z-index: 5;
  padding: 2px 7px;
  border: 1px solid rgba(102, 183, 255, 0.24);
  border-radius: 3px;
  background: rgba(7, 17, 30, 0.84);
  color: #bfdcf5;
  font-size: 14px;
  pointer-events: none;
}

/* 悬停浮窗卡片 */
.map-tooltip {
  position: absolute;
  z-index: 20;
  width: 308px;
  padding: 10px 12px;
  border: 1px solid rgba(102, 183, 255, 0.52);
  border-radius: 5px;
  background: rgba(7, 17, 30, 0.96);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.65);
  color: #f1f5f9;
  font-size: 14px;
  line-height: 1.5;
  pointer-events: none;
}

.tt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 6px;
  margin-bottom: 6px;
  border-bottom: 1px solid rgba(102, 183, 255, 0.2);
}

.tt-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
}

.tt-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tt-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 3px 10px;
}

.tt-k {
  color: #8ba4be;
  white-space: nowrap;
}

.tt-v {
  color: #e2edf8;
}

.tt-foot {
  margin-top: 7px;
  padding-top: 5px;
  border-top: 1px dashed rgba(102, 183, 255, 0.22);
  font-size: 14px;
  color: #7dd3fc;
}

/* 空闲态极简底栏 */
.map-idle-foot {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 36px;
  min-height: 36px;
  padding: 0 12px;
  box-sizing: border-box;
  border-top: 1px solid var(--o-line);
  background: #081322;
  font-size: 14px;
}

.idle-stats {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  white-space: nowrap;
  color: var(--o-muted);
}

.idle-stats strong {
  color: #f2f7ff;
  font-weight: 600;
}

.idle-stats strong.is-sky { color: #7ac4ff; }
.idle-stats strong.is-amber { color: #fcd34d; }

.idle-sep {
  width: 1px;
  height: 11px;
  background: var(--o-line-strong);
}

.idle-tip {
  color: var(--o-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}

/* 回放控制台 */
.playback-dock {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 12px 11px;
  border-top: 1px solid var(--o-line);
  background: #081322;
}

.pb-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pb-speed {
  height: 28px !important;
  padding: 0 6px !important;
  font-size: 14px !important;
}

.pb-clock {
  font-size: 14px;
  font-weight: 600;
  color: #82d3ff;
}

.pb-tele {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.pb-tele-txt {
  color: var(--o-text-sub);
}

.pb-zone-flag {
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 14px;
  font-weight: 600;
}

.pb-zone-flag.is-in {
  background: rgba(23, 199, 187, 0.16);
  color: #5fe3cb;
  border: 1px solid rgba(23, 199, 187, 0.36);
}

.pb-zone-flag.is-out {
  background: rgba(148, 163, 184, 0.12);
  color: #94a3b8;
  border: 1px solid rgba(148, 163, 184, 0.25);
}

.pb-archive-link {
  font-size: 14px;
  font-weight: 600;
}

.pb-exit {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: transparent;
  color: var(--o-muted);
  cursor: pointer;
}

.pb-exit:hover {
  border-color: var(--o-accent);
  color: #fff;
}

.pb-seek {
  width: 100%;
  accent-color: #66b7ff;
  margin: 2px 0;
  cursor: pointer;
}

.profile-box {
  padding: 7px 10px;
  border: 1px solid var(--o-line);
  border-radius: 4px;
  background: #0a1728;
}

.profile-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 5px;
}

.profile-title {
  font-size: 14px;
  font-weight: 600;
  color: #cfe4fa;
}

.profile-sub {
  font-size: 14px;
  color: var(--o-muted);
}

.profile-canvas {
  display: block;
  width: 100%;
  height: 76px;
  border-radius: 3px;
  border: 1px solid rgba(73, 139, 222, 0.2);
  cursor: ew-resize;
}

@media (max-width: 1220px) {
  .qmap-head {
    flex-wrap: wrap;
    height: auto;
    padding: 6px 12px;
  }
}
</style>
