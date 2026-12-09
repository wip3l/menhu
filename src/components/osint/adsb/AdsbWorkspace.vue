<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  mdiAirplane,
  mdiArrowLeft,
  mdiClose,
  mdiFilterVariant,
  mdiMagnify,
  mdiRestore,
  mdiRoutes,
} from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import AdsbOverview from './AdsbOverview.vue'
import AdsbArchive from './AdsbArchive.vue'
import AdsbFilterDialog from './AdsbFilterDialog.vue'
import {
  DEFAULT_DATE_RANGE,
  loadSavedZones,
  parseHHMM,
  saveSavedZones,
} from '../../../osint/adsb/queryEngine.js'
import {
  adsbHome,
  aircraftList,
  airports,
  archiveUrl,
  flights,
  readAdsbRoute,
} from '../../../osint/adsb/model.js'
import './adsb.css'

function readRoute() {
  const hash = window.location.hash
  return readAdsbRoute(hash.startsWith(adsbHome) ? hash : adsbHome)
}

const globalTz = ref(1)
const activeView = ref('callroute') // 'callroute' | 'icao'

// 统一时空检索条件状态（收纳至顶栏搜索框 + 条件筛选弹窗）
const filter = reactive({
  zoneId: '',
  dateStart: DEFAULT_DATE_RANGE.start,
  dateEnd: DEFAULT_DATE_RANGE.end,
  timeStart: '00:00',
  timeEnd: '23:59',
  kind: '',
  keyword: '',
  route: '',
  origin: '',
  destination: '',
  originCountry: '',
  destinationCountry: '',
  aircraftCountry: '',
  typeCat: '',
  shape: '',
  altBand: '',
  days: [],
})

const filterDialogOpen = ref(false)
const savedZones = ref(loadSavedZones())
const activeZone = ref(null)

const isMidnightSpan = computed(() => parseHHMM(filter.timeStart) > parseHHMM(filter.timeEnd))

const activeConditionCount = computed(() => {
  let n = 0
  if (activeZone.value) n++
  if (globalTz.value !== 1) n++
  if (filter.dateStart !== DEFAULT_DATE_RANGE.start || filter.dateEnd !== DEFAULT_DATE_RANGE.end) n++
  if (filter.timeStart !== '00:00' || filter.timeEnd !== '23:59') n++
  if (filter.days.length > 0) n++
  if (filter.kind) n++
  if (filter.route) n++
  if (filter.origin) n++
  if (filter.destination) n++
  if (filter.originCountry) n++
  if (filter.destinationCountry) n++
  if (filter.aircraftCountry) n++
  if (filter.typeCat) n++
  if (filter.shape) n++
  if (filter.altBand) n++
  return n
})

const hasAnyFilter = computed(() => Boolean(filter.keyword.trim()) || activeConditionCount.value > 0)

function applyFilterPatch(patch) {
  const { zoneObj, tzOffset, ...rest } = patch
  Object.assign(filter, rest)
  activeZone.value = zoneObj || null
  if (tzOffset !== undefined) globalTz.value = Number(tzOffset)
}

function resetAllFilters() {
  globalTz.value = 1
  filter.zoneId = ''
  filter.dateStart = DEFAULT_DATE_RANGE.start
  filter.dateEnd = DEFAULT_DATE_RANGE.end
  filter.timeStart = '00:00'
  filter.timeEnd = '23:59'
  filter.kind = ''
  filter.keyword = ''
  filter.route = ''
  filter.origin = ''
  filter.destination = ''
  filter.originCountry = ''
  filter.destinationCountry = ''
  filter.aircraftCountry = ''
  filter.typeCat = ''
  filter.shape = ''
  filter.altBand = ''
  filter.days = []
  activeZone.value = null
}

function handleSelectZone(zone) {
  activeZone.value = zone || null
  filter.zoneId = zone ? zone.id : ''
}

function handleSaveZone(zone) {
  savedZones.value = [...savedZones.value, zone]
  saveSavedZones(savedZones.value)
  activeZone.value = zone
  filter.zoneId = zone.id
}

function handleDeleteSavedZone(id) {
  savedZones.value = savedZones.value.filter(z => z.id !== id)
  saveSavedZones(savedZones.value)
  if (activeZone.value?.id === id) {
    activeZone.value = null
    filter.zoneId = ''
  }
}

const route = ref(readRoute())
const overviewRef = ref(null)
const detailRef = ref(null)
const visitedOverview = ref(route.value.kind === 'overview')
const previousUrl = ref(history.state?.adsbPrevious || adsbHome)
let pendingUrl = ''

const selectorLabel = computed(() => {
  if (route.value.kind === 'aircraft') return '切换物理机体 (ICAO)'
  if (route.value.kind === 'flight') return '切换历史架次'
  return '切换机场 / 基地'
})

const selectorOptions = computed(() => {
  if (route.value.kind === 'aircraft') {
    return aircraftList.map(a => ({ id: a.icao, label: `${a.icao} · ${a.typeDesc} (${a.reg})` }))
  }
  if (route.value.kind === 'flight') {
    return flights.map(f => ({ id: f.id, label: `${f.id} · ${f.call || '[无呼号]'} (${f.routeLabel})` }))
  }
  if (route.value.kind === 'airport') {
    return airports.map(a => ({ id: a.id, label: `${a.id} · ${a.name}` }))
  }
  return []
})

const currentEntityId = computed(() => {
  if (route.value.kind === 'aircraft') return route.value.item?.icao || ''
  return route.value.item?.id || ''
})

function navigateTo(targetHash) {
  if (!targetHash || window.location.hash === targetHash) return
  if (targetHash.startsWith(`${adsbHome}/`)) pendingUrl = targetHash
  window.location.hash = targetHash
}

function onEntityChange(id) {
  if (!id || route.value.kind === 'overview') return
  navigateTo(archiveUrl(route.value.kind, id))
}

function trackArchiveLink(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const href = event.target.closest('a')?.getAttribute('href')
  if (href?.startsWith(`${adsbHome}/`) && href !== window.location.hash) pendingUrl = href
}

function goBack(event) {
  if (!history.state?.adsbPrevious || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  history.back()
}

async function syncRoute() {
  if (!window.location.hash.startsWith(adsbHome)) return
  const previous = route.value
  const next = readAdsbRoute(window.location.hash)
  const prevId = previous.kind === 'aircraft' ? previous.item?.icao : previous.item?.id
  const nextId = next.kind === 'aircraft' ? next.item?.icao : next.item?.id
  if (previous.kind === next.kind && prevId === nextId) return
  if (pendingUrl === window.location.hash && next.item) {
    const from = previous.item ? archiveUrl(previous.kind, prevId) : adsbHome
    history.replaceState({ ...history.state, adsbPrevious: from }, '')
  }
  pendingUrl = ''
  previousUrl.value = history.state?.adsbPrevious || adsbHome
  route.value = next
  if (next.kind === 'overview') visitedOverview.value = true
  await nextTick()
  const container = next.kind === 'overview' ? overviewRef.value : detailRef.value
  container?.focus({ preventScroll: true })
}

onMounted(() => window.addEventListener('hashchange', syncRoute))
onBeforeUnmount(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <div class="adsb-workspace" @click="trackArchiveLink">
    <!-- 极简单行顶栏：左（搜索框 + 条件筛选） / 右（双视图切换） -->
    <header class="adsb-topbar">
      <template v-if="route.kind === 'overview'">
        <div class="usb-bar" role="group" aria-label="开源航迹条件检索">
          <div class="usb-search-wrap">
            <IconGlyph :path="mdiMagnify" :size="15" class="usb-search-ico" />
            <input
              v-model="filter.keyword"
              type="text"
              class="usb-input"
              placeholder="搜索呼号、ICAO、机场码、单位…"
            />
            <button
              v-if="filter.keyword"
              type="button"
              class="usb-clear-btn"
              aria-label="清空关键词"
              @click="filter.keyword = ''"
            >
              <IconGlyph :path="mdiClose" :size="13" />
            </button>
          </div>

          <button
            type="button"
            class="usb-filter-btn"
            :class="{ 'is-active': activeConditionCount > 0 }"
            aria-haspopup="dialog"
            @click="filterDialogOpen = true"
          >
            <IconGlyph :path="mdiFilterVariant" :size="15" />
            <span>条件筛选</span>
            <span v-if="activeConditionCount > 0" class="usb-badge">{{ activeConditionCount }}</span>
          </button>

          <button
            v-if="hasAnyFilter"
            type="button"
            class="usb-reset-btn"
            title="重置搜索与全部筛选条件"
            @click="resetAllFilters"
          >
            <IconGlyph :path="mdiRestore" :size="14" />
            <span>重置</span>
          </button>

          <span v-if="isMidnightSpan" class="badge-midnight">跨午夜连续时段</span>
        </div>

        <div class="main-tabs" role="tablist" aria-label="分析维度视图切换">
          <button
            type="button"
            class="main-tab"
            :class="{ 'is-active': activeView === 'callroute' }"
            role="tab"
            :aria-selected="activeView === 'callroute'"
            title="按呼号 + 固定航线通道统计"
            @click="activeView = 'callroute'"
          >
            <IconGlyph :path="mdiRoutes" :size="14" />
            <span>呼号 + 航线</span>
          </button>

          <button
            type="button"
            class="main-tab"
            :class="{ 'is-active': activeView === 'icao' }"
            role="tab"
            :aria-selected="activeView === 'icao'"
            title="按单架物理飞机 ICAO 统计飞行次数、呼号与航线足迹"
            @click="activeView = 'icao'"
          >
            <IconGlyph :path="mdiAirplane" :size="14" />
            <span>物理机体 (ICAO)</span>
          </button>
        </div>
      </template>

      <template v-else>
        <div class="topbar-left-arch">
          <a class="adsb-button" :href="adsbHome">
            <IconGlyph :path="mdiArrowLeft" :size="15" />返回区域时空查询
          </a>
          <div class="arch-kind-tabs">
            <a
              class="adsb-button"
              :class="{ 'is-active': route.kind === 'aircraft' }"
              :href="archiveUrl('aircraft', aircraftList[0]?.icao || 'AE1D42')"
            >
              <IconGlyph :path="mdiAirplane" :size="14" />机体档案
            </a>
            <a
              class="adsb-button"
              :class="{ 'is-active': route.kind === 'flight' }"
              :href="archiveUrl('flight', flights[0]?.id || 'F-101')"
            >
              架次档案
            </a>
            <a
              class="adsb-button"
              :class="{ 'is-active': route.kind === 'airport' }"
              :href="archiveUrl('airport', airports[0]?.id || 'DAAG')"
            >
              机场档案
            </a>
          </div>
        </div>

        <div class="topbar-right">
          <label v-if="selectorOptions.length" class="entity-picker">
            <span>{{ selectorLabel }}</span>
            <select :value="currentEntityId" @change="onEntityChange($event.target.value)">
              <option v-for="opt in selectorOptions" :key="opt.id" :value="opt.id">{{ opt.label }}</option>
            </select>
          </label>
        </div>
      </template>
    </header>

    <!-- 多维时空条件筛选弹窗（含查询区域、时间标准、日期时段、星期、航线、机场与飞机筛选） -->
    <AdsbFilterDialog
      v-model="filterDialogOpen"
      :filter="filter"
      :global-tz="globalTz"
      :saved-zones="savedZones"
      :active-zone="activeZone"
      @apply="applyFilterPatch"
    />

    <!-- 主内容区 -->
    <div v-if="visitedOverview" v-show="route.kind === 'overview'" ref="overviewRef" class="adsb-scroll" tabindex="-1">
      <AdsbOverview
        :active-view="activeView"
        :filter="filter"
        :global-tz="globalTz"
        :saved-zones="savedZones"
        :active-zone="activeZone"
        @open-filter="filterDialogOpen = true"
        @reset-filters="resetAllFilters"
        @reset-tz="globalTz = 1"
        @select-zone="handleSelectZone"
        @save-zone="handleSaveZone"
        @delete-saved-zone="handleDeleteSavedZone"
        @navigate="navigateTo"
      />
    </div>

    <div
      v-if="route.kind !== 'overview'"
      :key="`${route.kind}/${currentEntityId}`"
      ref="detailRef"
      class="adsb-scroll"
      tabindex="-1"
    >
      <AdsbArchive
        v-if="route.item"
        :kind="route.kind"
        :item="route.item"
        :previous-url="previousUrl"
        :global-tz="globalTz"
        @back="goBack"
      />
      <section v-else class="adsb-panel missing-box">
        <h2>未找到对应的航迹、机体或场站档案</h2>
        <p class="adsb-panel-sub">当前支持查看「物理机体 (ICAO) 本体档案」「单架次航迹档案」与「机场与基地档案」，请返回区域时空查询重新选择。</p>
        <a class="adsb-button is-primary" :href="adsbHome">
          <IconGlyph :path="mdiArrowLeft" :size="15" />返回区域时空查询
        </a>
      </section>
    </div>
  </div>
</template>

<style scoped>
.usb-bar {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  min-width: 0;
}

.usb-search-wrap {
  position: relative;
  width: 264px;
  flex: 0 0 264px;
}

.usb-search-ico {
  position: absolute;
  top: 7px;
  left: 9px;
  color: var(--o-dim);
  pointer-events: none;
}

.usb-input {
  width: 100%;
  height: 29px !important;
  padding: 0 26px 0 28px !important;
  border: 1px solid #29435f !important;
  border-radius: 4px !important;
  background: #081322 !important;
  font-size: 12px !important;
}

.usb-input:focus {
  border-color: #64b8ff !important;
}

.usb-clear-btn {
  position: absolute;
  top: 5px;
  right: 5px;
  display: inline-grid;
  place-items: center;
  width: 19px;
  height: 19px;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #8b9cb0;
  cursor: pointer;
}

.usb-clear-btn:hover {
  color: #f2f7ff;
  background: rgba(100, 184, 255, 0.16);
}

.usb-filter-btn,
.usb-reset-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 29px;
  padding: 0 11px;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #091727;
  color: #c5d4e4;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}

.usb-filter-btn:hover,
.usb-reset-btn:hover {
  border-color: #64b8ff;
  color: #e6f2ff;
  background: rgba(100, 184, 255, 0.12);
}

.usb-filter-btn.is-active {
  border-color: rgba(100, 184, 255, 0.78);
  background: rgba(100, 184, 255, 0.18);
  color: #e6f4ff;
  font-weight: 600;
}

.usb-reset-btn {
  color: #8b9cb0;
  padding: 0 9px;
}

.usb-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #64b8ff;
  color: #081525;
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.badge-midnight {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 8px;
  border-radius: 3px;
  border: 1px solid rgba(165, 180, 252, 0.45);
  background: rgba(99, 102, 241, 0.2);
  color: #c7d2fe;
  font-size: 11px;
  font-weight: 600;
}

/* 顶栏右侧双视图切换 */
.main-tabs {
  display: inline-flex;
  gap: 3px;
  padding: 2px;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #081322;
}

.main-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: var(--o-muted);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.main-tab:hover {
  color: #eef6ff;
  background: rgba(102, 183, 255, 0.08);
}

.main-tab.is-active {
  border-color: rgba(102, 183, 255, 0.5);
  background: rgba(36, 124, 255, 0.24);
  color: #f2f7ff;
  font-weight: 600;
}

.topbar-left-arch {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.arch-kind-tabs {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.topbar-right {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
}

.entity-picker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--o-muted);
}

.entity-picker select {
  min-width: 220px;
  max-width: 310px;
}

.missing-box {
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.missing-box h2 {
  margin: 0;
  font-size: 16px;
}

@media (max-width: 780px) {
  .usb-search-wrap {
    width: 196px;
    flex-basis: 196px;
  }
}
</style>
