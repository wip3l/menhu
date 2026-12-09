<template>
  <div class="sit-map-wrap">
    <div ref="mapContainer" class="sit-map-canvas"></div>
    <GisAttribution v-if="situationState.layers.satellite && !mapError" class="sit-gis-attr" />

    <!-- 顶部紧凑图层与推演控制条 -->
    <div class="sit-map-topbar" @click.stop>
      <div class="sit-layer-bar">
        <label class="layer-check">
          <input v-model="situationState.layers.targets" type="checkbox" />
          <i class="sw sw-target"></i>
          <span>融合目标</span>
        </label>
        <label class="layer-check">
          <input v-model="situationState.layers.taskAreas" type="checkbox" />
          <i class="sw sw-area"></i>
          <span>任务区域</span>
        </label>
        <label class="layer-check">
          <input v-model="situationState.layers.mainRoutes" type="checkbox" />
          <i class="sw sw-route"></i>
          <span>主要航线</span>
        </label>
        <label class="layer-check">
          <input v-model="situationState.layers.friendlyDevices" type="checkbox" />
          <i class="sw sw-friendly"></i>
          <span>我情设备</span>
        </label>
        <label class="layer-check">
          <input v-model="situationState.layers.alertRings" type="checkbox" />
          <span>警戒圈</span>
        </label>
        <label class="layer-check">
          <input v-model="situationState.layers.predictedPaths" type="checkbox" />
          <span>外推预测</span>
        </label>
        <label class="layer-check">
          <input v-model="situationState.layers.satellite" type="checkbox" />
          <span>卫星底图</span>
        </label>
      </div>

      <div class="sit-sim-bar">
        <button
          type="button"
          class="sim-btn"
          :class="{ 'is-running': situationState.simRunning }"
          @click="toggleLiveSimulation"
        >
          <i></i>
          {{ situationState.simRunning ? '暂停推演' : '实时推演' }}
        </button>
        <button
          v-if="situationState.simTick > 0"
          type="button"
          class="sim-btn"
          title="恢复同步时刻初始位置"
          @click="resetLiveSimulation"
        >
          复位
        </button>
        <button type="button" class="sim-btn" title="重置战场全览视角" @click="resetViewport">
          全览
        </button>
      </div>
    </div>

    <!-- 地图不可用兜底提示 -->
    <div v-if="mapError" class="sit-map-error">
      <strong>GIS 底图加载受限</strong>
      <span>{{ mapError }}（左侧列表、威胁告警与态势解读功能仍完整可用）</span>
    </div>

    <!-- 左下角坐标与层级状态 -->
    <div class="sit-coord-hud mono">
      <span>L{{ String(zoomLevel).padStart(2, '0') }}</span>
      <span>经 {{ pointerCoord.lng.toFixed(4) }}°</span>
      <span>纬 {{ pointerCoord.lat.toFixed(4) }}°</span>
    </div>

    <!-- 底部居中：实时态势解读速报条 -->
    <div v-if="topTickerAlerts.length" class="sit-ticker-bar" @click.stop>
      <span class="ticker-label">态势解读</span>
      <div class="ticker-items">
        <button
          v-for="al in topTickerAlerts"
          :key="al.id"
          type="button"
          class="ticker-chip"
          :class="`sev-${al.severity}`"
          @click="selectAlert(al)"
        >
          <i></i>
          <span>{{ al.title }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import GisAttribution from '../../../src/components/GisAttribution.vue'
import { createArcgisTileLayer } from '../../../src/shared/arcgis-basemap.js'
import { createChineseMapReferenceLayers } from '../map/chineseMapReferenceLayers'
import {
  assessedTargets,
  clearTargetSelection,
  focusDevice,
  resetLiveSimulation,
  selectAlert,
  selectTarget,
  situationAlerts,
  situationState,
  toggleLiveSimulation,
} from '../stores/situationStore'

const AMAP_SECURITY_CODE = '12a4d375733b8548a7c7b78c7d03751e'
const AMAP_KEY = '3afe588854b762ae3a0cb39bb9137b26'
const DEFAULT_CENTER: [number, number] = [-1.85, 34.05]
const DEFAULT_ZOOM = 7

const mapContainer = ref<HTMLElement | null>(null)
const mapError = ref('')
const zoomLevel = ref(DEFAULT_ZOOM)
const pointerCoord = ref({ lng: DEFAULT_CENTER[0], lat: DEFAULT_CENTER[1] })

let map: any = null
let satelliteLayer: any = null
let chineseRefLayers: ReturnType<typeof createChineseMapReferenceLayers> | null = null
const activeOverlays: any[] = []

// 底部态势解读速报：精选 3 条最关键的不同维度解读（入区预测 / 主航线匹配 / 我情抵近）
const topTickerAlerts = computed(() => {
  const all = situationAlerts.value
  const picked: typeof all = []
  const usedTargets = new Set<string>()
  const preferCats = ['任务区预警', '我情抵近', '主航线研判']
  for (const cat of preferCats) {
    const found = all.find((a) => a.category === cat && !usedTargets.has(a.targetId))
    if (found) {
      picked.push(found)
      usedTargets.add(found.targetId)
    }
  }
  for (const a of all) {
    if (picked.length >= 3) break
    if (!picked.some((p) => p.id === a.id)) picked.push(a)
  }
  return picked
})

function escapeHtml(val: unknown): string {
  return String(val ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c
  )
}

function loadAMapSdk(): Promise<any> {
  const win = window as unknown as {
    _AMapSecurityConfig?: { securityJsCode: string }
    AMap?: any
    __sitAmapPromise?: Promise<any>
  }
  win._AMapSecurityConfig = { securityJsCode: AMAP_SECURITY_CODE }
  if (win.AMap) return Promise.resolve(win.AMap)
  if (!win.__sitAmapPromise) {
    win.__sitAmapPromise = new Promise((resolve, reject) => {
      const existed = document.querySelector<HTMLScriptElement>('script[data-amap-sdk="true"]')
      if (existed && win.AMap) {
        resolve(win.AMap)
        return
      }
      const script = existed || document.createElement('script')
      script.dataset.amapSdk = 'true'
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${AMAP_KEY}`
      script.async = true
      script.onload = () => resolve(win.AMap)
      script.onerror = () => {
        win.__sitAmapPromise = undefined
        reject(new Error('未能加载高德地图 SDK'))
      }
      if (!existed) document.head.appendChild(script)
    })
  }
  return win.__sitAmapPromise
}

function clearOverlays() {
  if (map && activeOverlays.length) {
    for (const ov of activeOverlays) {
      try {
        map.remove(ov)
      } catch {
        // ignore
      }
    }
  }
  activeOverlays.length = 0
}

function addOverlay(ov: any) {
  if (!map || !ov) return
  map.add(ov)
  activeOverlays.push(ov)
}

function renderOverlays() {
  const AMap = (window as unknown as { AMap?: any }).AMap
  if (!map || !AMap) return
  clearOverlays()

  const { layers, defense, intelAreas, intelRoutes, selectedTargetId, highlightedAreaId, highlightedRouteId, highlightedDeviceId } =
    situationState
  const selectedItem = assessedTargets.value.find((x) => x.target.id === selectedTargetId) || null

  // 1. 系统 3 情报数据：任务区域
  if (layers.taskAreas) {
    for (const area of intelAreas) {
      if (!area.visible || !Array.isArray(area.coords) || area.coords.length < 3) continue
      const isHl =
        highlightedAreaId === area.id ||
        selectedItem?.areaRelation.area?.id === area.id
      const color = area.color || '#ef7777'
      const poly = new AMap.Polygon({
        path: area.coords,
        strokeColor: color,
        strokeWeight: isHl ? 2.6 : 1.6,
        strokeOpacity: isHl ? 0.96 : 0.78,
        strokeStyle: isHl ? 'solid' : 'dashed',
        fillColor: color,
        fillOpacity: isHl ? 0.22 : 0.11,
        zIndex: isHl ? 28 : 22,
        bubble: true,
      })
      addOverlay(poly)

      const labelEl = document.createElement('div')
      labelEl.className = 'sit-map-area-label'
      labelEl.style.setProperty('--a-color', color)
      labelEl.innerHTML = `${escapeHtml(area.name)}${area.taskKind ? ` · ${escapeHtml(area.taskKind)}` : ''}`
      addOverlay(
        new AMap.Marker({
          position: area.center,
          content: labelEl,
          anchor: 'center',
          zIndex: isHl ? 30 : 24,
        })
      )
    }
  }

  // 2. 系统 3 情报数据：主要航线
  if (layers.mainRoutes) {
    for (const route of intelRoutes) {
      if (!route.visible || !Array.isArray(route.coords) || route.coords.length < 2) continue
      const isMatched =
        highlightedRouteId === route.id ||
        (selectedItem?.routeMatch.route?.id === route.id && selectedItem.routeMatch.status !== 'unmatched')
      const color = route.color || '#64b8ff'
      const line = new AMap.Polyline({
        path: route.coords,
        strokeColor: isMatched ? '#5be59e' : color,
        strokeWeight: isMatched ? 3.8 : 2,
        strokeOpacity: isMatched ? 0.96 : 0.62,
        strokeStyle: route.category === '任务航线' && !isMatched ? 'dashed' : 'solid',
        showDir: true,
        zIndex: isMatched ? 34 : 26,
        bubble: true,
      })
      addOverlay(line)

      if (isMatched) {
        const mid = route.coords[Math.floor(route.coords.length / 2)]
        const rTag = document.createElement('div')
        rTag.className = 'sit-map-callout'
        rTag.style.setProperty('--c-color', '#5be59e')
        rTag.textContent = `主航线：${route.id} ${route.name}`
        addOverlay(new AMap.Marker({ position: mid, content: rTag, anchor: 'bottom-center', zIndex: 36 }))
      }
    }
  }

  // 3. qbcl 我情设备与三层警戒圈
  if (layers.friendlyDevices) {
    const rings = defense.rings
    for (const dev of defense.assets) {
      if (!dev.enabled) continue
      const isHl = highlightedDeviceId === dev.id || selectedItem?.nearestFriendly?.device.id === dev.id

      if (layers.alertRings) {
        const specs = [
          { r: rings.warningKm * 1000, stroke: '#64b8ff', fill: '#64b8ff', op: 0.03, style: 'dashed' },
          { r: rings.alertKm * 1000, stroke: '#e6b01d', fill: '#e6b01d', op: 0.05, style: 'dashed' },
          { r: rings.criticalKm * 1000, stroke: '#ef7777', fill: '#ef7777', op: 0.09, style: 'solid' },
        ]
        for (const sp of specs) {
          addOverlay(
            new AMap.Circle({
              center: [dev.lng, dev.lat],
              radius: sp.r,
              strokeColor: sp.stroke,
              strokeWeight: isHl ? 1.5 : 1,
              strokeOpacity: isHl ? 0.8 : 0.45,
              strokeStyle: sp.style,
              fillColor: sp.fill,
              fillOpacity: isHl ? sp.op * 1.4 : sp.op,
              zIndex: 16,
              bubble: true,
            })
          )
        }
      }

      const el = document.createElement('button')
      el.type = 'button'
      el.className = `sit-map-friendly-pill${isHl ? ' is-highlighted' : ''}`
      el.innerHTML = `<i class="sit-map-friendly-dot"></i><strong>${escapeHtml(dev.name)}</strong>`
      el.addEventListener('click', (ev) => {
        ev.stopPropagation()
        situationState.activeTab = 'friendly'
        situationState.panelCollapsed = false
        focusDevice(dev)
      })
      addOverlay(
        new AMap.Marker({
          position: [dev.lng, dev.lat],
          content: el,
          zIndex: isHl ? 54 : 42,
        })
      )
    }
  }

  // 4. 系统 2 融合目标、历史轨迹与外推预测 / 威胁连线
  if (layers.targets) {
    for (const item of assessedTargets.value) {
      const { target, threatLevel, threatScore, areaRelation, nearestFriendly } = item
      const color = threatLevel === '高' ? '#ef7777' : threatLevel === '中' ? '#e6b01d' : '#64b8ff'
      const isSel = selectedTargetId === target.id

      // 历史航迹线
      if (Array.isArray(target.route) && target.route.length >= 2) {
        addOverlay(
          new AMap.Polyline({
            path: target.route,
            strokeColor: color,
            strokeWeight: isSel ? 3 : 1.8,
            strokeOpacity: isSel ? 0.95 : 0.65,
            strokeStyle: 'solid',
            zIndex: isSel ? 46 : 38,
            bubble: true,
          })
        )
      }

      // 未来外推航迹与预计进入任务区标注（对选中目标或所有预计进入任务区的目标绘制）
      if (layers.predictedPaths && (isSel || areaRelation.status === 'entering')) {
        if (areaRelation.predictedTrack.length >= 2) {
          addOverlay(
            new AMap.Polyline({
              path: areaRelation.predictedTrack,
              strokeColor: areaRelation.status === 'entering' ? '#e6b01d' : '#64b8ff',
              strokeWeight: isSel ? 2.4 : 1.7,
              strokeOpacity: isSel ? 0.92 : 0.72,
              strokeStyle: 'dashed',
              zIndex: isSel ? 45 : 37,
              bubble: true,
            })
          )
        }
        if (areaRelation.status === 'entering' && areaRelation.entryPoint && areaRelation.area) {
          const callout = document.createElement('div')
          callout.className = 'sit-map-callout'
          callout.style.setProperty('--c-color', '#e6b01d')
          callout.textContent = `${target.id} 预计 ${areaRelation.etaMinutes} 分入「${areaRelation.area.name}」`
          addOverlay(
            new AMap.Marker({
              position: areaRelation.entryPoint,
              content: callout,
              anchor: 'bottom-center',
              zIndex: isSel ? 58 : 49,
            })
          )
        }
      }

      // 我情设备威胁连线（针对选中目标或高危抵近目标）
      if (
        layers.predictedPaths &&
        layers.friendlyDevices &&
        nearestFriendly &&
        (isSel || (threatLevel === '高' && nearestFriendly.distanceKm <= defense.rings.alertKm))
      ) {
        const dev = nearestFriendly.device
        addOverlay(
          new AMap.Polyline({
            path: [
              [target.lng, target.lat],
              [dev.lng, dev.lat],
            ],
            strokeColor: '#f32f60',
            strokeWeight: isSel ? 2.2 : 1.5,
            strokeOpacity: isSel ? 0.9 : 0.65,
            strokeStyle: 'dashed',
            zIndex: 44,
            bubble: true,
          })
        )
        if (isSel) {
          const midPt: [number, number] = [(target.lng + dev.lng) / 2, (target.lat + dev.lat) / 2]
          const distTag = document.createElement('div')
          distTag.className = 'sit-map-callout'
          distTag.style.setProperty('--c-color', '#f32f60')
          distTag.textContent = `距我方 ${nearestFriendly.distanceKm} km${
            nearestFriendly.etaMinutes ? ` · ETA ${nearestFriendly.etaMinutes}分` : ''
          }`
          addOverlay(new AMap.Marker({ position: midPt, content: distTag, anchor: 'center', zIndex: 59 }))
        }
      }

      // 融合目标标牌
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `sit-map-target-pill${isSel ? ' is-selected' : ''}`
      btn.style.setProperty('--t-color', color)
      btn.innerHTML = `<i class="sit-map-target-dot"></i><strong>${escapeHtml(target.id)}</strong><span>${escapeHtml(
        target.model
      )}</span><em class="sit-map-target-score">${threatScore}分</em>`
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation()
        selectTarget(target.id, false)
      })
      addOverlay(
        new AMap.Marker({
          position: [target.lng, target.lat],
          content: btn,
          zIndex: isSel ? 66 : threatLevel === '高' ? 56 : 48,
        })
      )
    }
  }
}

function resetViewport() {
  if (!map) return
  map.setZoomAndCenter(DEFAULT_ZOOM, DEFAULT_CENTER, false, 320)
}

onMounted(async () => {
  if (!mapContainer.value) return
  try {
    const AMap = await loadAMapSdk()
    satelliteLayer = createArcgisTileLayer(AMap, 0.96)
    map = new AMap.Map(mapContainer.value, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      zooms: [4, 16],
      viewMode: '2D',
      showLabel: false,
      layers: [satelliteLayer],
      resizeEnable: true,
    })
    if (!situationState.layers.satellite) satelliteLayer.hide()
    chineseRefLayers = createChineseMapReferenceLayers(AMap, map)

    map.on('zoomchange', () => {
      zoomLevel.value = Math.round(Number(map.getZoom?.() || DEFAULT_ZOOM))
    })
    map.on('mousemove', (ev: any) => {
      if (ev?.lnglat) {
        pointerCoord.value = { lng: Number(ev.lnglat.getLng()), lat: Number(ev.lnglat.getLat()) }
      }
    })
    map.on('click', () => {
      if (situationState.selectedTargetId) clearTargetSelection()
    })
    renderOverlays()
  } catch (err) {
    mapError.value = err instanceof Error ? err.message : '地图引擎初始化失败'
  }
})

watch(
  [
    assessedTargets,
    () => situationState.intelAreas,
    () => situationState.intelRoutes,
    () => situationState.defense,
    () => situationState.layers,
    () => situationState.selectedTargetId,
    () => situationState.highlightedAreaId,
    () => situationState.highlightedRouteId,
    () => situationState.highlightedDeviceId,
  ],
  () => renderOverlays(),
  { deep: true }
)

watch(
  () => situationState.layers.satellite,
  (visible) => {
    if (!satelliteLayer) return
    if (visible) satelliteLayer.show()
    else satelliteLayer.hide()
  }
)

watch(
  () => situationState.focusToken,
  () => {
    if (!map || !situationState.focusCoord) return
    map.setZoomAndCenter(
      Math.max(situationState.focusZoom, Number(map.getZoom?.() || DEFAULT_ZOOM)),
      situationState.focusCoord,
      false,
      360
    )
  }
)

watch(
  () => situationState.resetViewToken,
  () => resetViewport()
)

onBeforeUnmount(() => {
  clearOverlays()
  chineseRefLayers?.destroy()
  chineseRefLayers = null
  if (map) {
    try {
      map.destroy()
    } catch {
      // ignore
    }
    map = null
  }
})
</script>

<style scoped>
.sit-map-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  background: #071222;
  overflow: hidden;
}

.sit-map-canvas {
  width: 100%;
  height: 100%;
}

.sit-gis-attr {
  left: auto;
  right: 12px;
  bottom: 8px;
  z-index: 6;
}

.sit-map-topbar {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  pointer-events: none;
}

.sit-layer-bar,
.sit-sim-bar {
  pointer-events: auto;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 6px 12px;
  border-radius: 5px;
  background: rgba(8, 19, 34, 0.9);
  border: 1px solid rgba(58, 98, 140, 0.55);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
  backdrop-filter: blur(6px);
}

.layer-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--sit-text-primary);
  cursor: pointer;
  user-select: none;
}

.layer-check input {
  accent-color: var(--sit-primary);
  margin: 0;
}

.sw {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.sw-target {
  background: #ef7777;
}

.sw-area {
  border-radius: 2px;
  background: #e6b01d;
}

.sw-route {
  width: 12px;
  height: 3px;
  border-radius: 2px;
  background: #64b8ff;
}

.sw-friendly {
  border-radius: 2px;
  background: #1ebb6c;
}

.sit-sim-bar {
  gap: 6px;
  padding: 5px 8px;
}

.sim-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border-radius: 4px;
  border: 1px solid var(--sit-border);
  background: #102238;
  color: var(--sit-text-primary);
  font-size: 12px;
  cursor: pointer;
}

.sim-btn:hover {
  border-color: var(--sit-primary);
  color: #ffffff;
}

.sim-btn.is-running {
  border-color: rgba(30, 187, 108, 0.65);
  background: rgba(30, 187, 108, 0.2);
  color: #70f0af;
}

.sim-btn.is-running i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #3ee28f;
  box-shadow: 0 0 6px #3ee28f;
}

.sit-map-error {
  position: absolute;
  top: 64px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 12;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  border-radius: 5px;
  background: rgba(56, 20, 31, 0.92);
  border: 1px solid rgba(239, 119, 119, 0.55);
  color: #ffd9de;
  font-size: 12px;
}

.sit-coord-hud {
  position: absolute;
  left: 14px;
  bottom: 12px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px;
  border-radius: 4px;
  background: rgba(8, 19, 34, 0.86);
  border: 1px solid rgba(58, 98, 140, 0.45);
  color: #9ec0dc;
  font-size: 11px;
  pointer-events: none;
}

.sit-ticker-bar {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  z-index: 11;
  max-width: calc(100% - 340px);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 5px;
  background: rgba(8, 19, 34, 0.92);
  border: 1px solid rgba(58, 98, 140, 0.55);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
}

.ticker-label {
  flex: none;
  padding: 2px 7px;
  border-radius: 3px;
  background: rgba(100, 184, 255, 0.18);
  color: var(--sit-primary);
  font-size: 11px;
  font-weight: 600;
}

.ticker-items {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
}

.ticker-items::-webkit-scrollbar {
  display: none;
}

.ticker-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 3px;
  border: 1px solid transparent;
  background: rgba(16, 33, 56, 0.9);
  color: #dcebf8;
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
}

.ticker-chip i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: none;
}

.ticker-chip.sev-critical {
  border-color: rgba(243, 47, 96, 0.45);
}

.ticker-chip.sev-critical i {
  background: #f32f60;
}

.ticker-chip.sev-warning {
  border-color: rgba(230, 176, 29, 0.45);
}

.ticker-chip.sev-warning i {
  background: #e6b01d;
}

.ticker-chip.sev-info {
  border-color: rgba(23, 199, 187, 0.45);
}

.ticker-chip.sev-info i {
  background: #17c7bb;
}

.ticker-chip:hover {
  background: rgba(28, 56, 92, 0.95);
}
</style>
