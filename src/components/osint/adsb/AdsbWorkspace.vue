<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  mdiAirport,
  mdiArrowLeft,
  mdiChartTimelineVariant,
  mdiClose,
  mdiFilterVariant,
  mdiMagnify,
  mdiRadar,
  mdiRestore,
} from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import AdsbOverview from './AdsbOverview.vue'
import AdsbArchive from './AdsbArchive.vue'
import AdsbFilterDialog from './AdsbFilterDialog.vue'
import { airports } from '../../../osint/adsb/data.js'
import { adsbHome, archiveUrl, flights, readAdsbRoute } from '../../../osint/adsb/model.js'
import './adsb.css'

function readRoute() {
  const hash = window.location.hash
  return readAdsbRoute(hash.startsWith(adsbHome) ? hash : adsbHome)
}

const allDays = [1, 2, 3, 4, 5, 6, 7]
const filter = reactive({
  keyword: '',
  days: [...allDays],
  startHr: 0,
  endHr: 24,
  tzOffset: 1,
  country: '',
  kind: '',
  typeCat: '',
  altBand: '',
  odState: '',
})
const filterDialogOpen = ref(false)

const activeConditionCount = computed(() => {
  let n = 0
  if (filter.days.length < 7) n++
  if (filter.startHr > 0 || filter.endHr < 24) n++
  if (filter.tzOffset !== 1) n++
  if (filter.kind) n++
  if (filter.country) n++
  if (filter.typeCat) n++
  if (filter.altBand) n++
  if (filter.odState) n++
  return n
})

const hasAnyFilter = computed(() => Boolean(filter.keyword.trim()) || activeConditionCount.value > 0)

function applyFilterPatch(patch) {
  Object.assign(filter, patch)
}

function resetFilters() {
  filter.keyword = ''
  filter.days = [...allDays]
  filter.startHr = 0
  filter.endHr = 24
  filter.tzOffset = 1
  filter.country = ''
  filter.kind = ''
  filter.typeCat = ''
  filter.altBand = ''
  filter.odState = ''
}

const route = ref(readRoute())
const overviewRef = ref(null)
const detailRef = ref(null)
const visitedOverview = ref(route.value.kind === 'overview')
const previousUrl = ref(history.state?.adsbPrevious || adsbHome)
const lastIds = ref({
  flight: route.value.kind === 'flight' && route.value.item ? route.value.item.id : (flights[1]?.id || flights[0]?.id || '11205'),
  airport: route.value.kind === 'airport' && route.value.item ? route.value.item.id : 'DAAG',
})
let pendingUrl = ''

const selectorOptions = computed(() => {
  if (route.value.kind === 'flight') {
    return flights.map(f => ({ id: f.id, label: `#${f.id} · ${f.callsign} (${f.route})` }))
  }
  if (route.value.kind === 'airport') {
    return airports.map(a => ({ id: a.id, label: `${a.id} · ${a.name}` }))
  }
  return []
})

function navigateTo(targetHash) {
  if (window.location.hash === targetHash) return
  if (targetHash.startsWith(`${adsbHome}/`)) pendingUrl = targetHash
  window.location.hash = targetHash
}

function switchTopView(kind) {
  if (kind === 'overview') {
    navigateTo(adsbHome)
  } else if (kind === 'flight') {
    navigateTo(archiveUrl('flight', lastIds.value.flight))
  } else if (kind === 'airport') {
    navigateTo(archiveUrl('airport', lastIds.value.airport))
  }
}

function onEntityChange(id) {
  if (!id || route.value.kind === 'overview') return
  lastIds.value[route.value.kind] = id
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
  if (previous.kind === next.kind && previous.item?.id === next.item?.id) return
  if (pendingUrl === window.location.hash && next.item) {
    const from = previous.item ? archiveUrl(previous.kind, previous.item.id) : adsbHome
    history.replaceState({ ...history.state, adsbPrevious: from }, '')
  }
  pendingUrl = ''
  previousUrl.value = history.state?.adsbPrevious || adsbHome
  route.value = next
  if (next.kind === 'overview') visitedOverview.value = true
  if (next.kind === 'flight' && next.item) lastIds.value.flight = next.item.id
  if (next.kind === 'airport' && next.item) lastIds.value.airport = next.item.id
  await nextTick()
  const container = next.kind === 'overview' ? overviewRef.value : detailRef.value
  container?.focus({ preventScroll: true })
}

onMounted(() => window.addEventListener('hashchange', syncRoute))
onBeforeUnmount(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <div class="adsb-workspace" @click="trackArchiveLink">
    <!-- 统一顶部工作台导航栏（左：三视图切换；右：全局视图为通用搜索+条件筛选按钮，档案视图为对象切换） -->
    <header class="adsb-topbar">
      <div class="adsb-topbar-left">
        <nav class="adsb-view-tabs" aria-label="开源航迹视图切换">
          <button
            type="button"
            class="adsb-view-tab"
            :class="{ 'is-active': route.kind === 'overview' }"
            @click="switchTopView('overview')"
          >
            <IconGlyph :path="mdiRadar" :size="15" />全局态势与航线分析
          </button>
          <button
            type="button"
            class="adsb-view-tab"
            :class="{ 'is-active': route.kind === 'flight' }"
            @click="switchTopView('flight')"
          >
            <IconGlyph :path="mdiChartTimelineVariant" :size="15" />单架次航迹档案
          </button>
          <button
            type="button"
            class="adsb-view-tab"
            :class="{ 'is-active': route.kind === 'airport' }"
            @click="switchTopView('airport')"
          >
            <IconGlyph :path="mdiAirport" :size="15" />机场与基地档案
          </button>
        </nav>
      </div>

      <!-- 全局态势视图：通用搜索框 + 条件筛选弹窗按钮（默认收起） -->
      <div v-if="route.kind === 'overview'" class="adsb-topbar-right usb-bar" role="group" aria-label="开源航迹条件检索">
        <div class="usb-search-wrap">
          <IconGlyph :path="mdiMagnify" :size="15" class="usb-search-ico" />
          <input
            v-model="filter.keyword"
            type="text"
            class="usb-input"
            placeholder="搜索呼号、机码、机场、单位…"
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
          @click="resetFilters"
        >
          <IconGlyph :path="mdiRestore" :size="14" />
          <span>重置</span>
        </button>
      </div>

      <!-- 档案视图：对象切换 + 返回 -->
      <div v-else-if="route.kind === 'flight' || route.kind === 'airport'" class="adsb-topbar-right">
        <label class="entity-picker">
          <span>{{ route.kind === 'flight' ? '切换架次' : '切换机场/基地' }}</span>
          <select :value="route.item?.id || ''" @change="onEntityChange($event.target.value)">
            <option v-for="opt in selectorOptions" :key="opt.id" :value="opt.id">{{ opt.label }}</option>
          </select>
        </label>
        <a class="adsb-button" :href="adsbHome">
          <IconGlyph :path="mdiArrowLeft" :size="15" />返回全局分析
        </a>
      </div>
    </header>

    <!-- 多维空情条件筛选弹窗 -->
    <AdsbFilterDialog
      v-model="filterDialogOpen"
      :filter="filter"
      @apply="applyFilterPatch"
    />

    <!-- 主内容区（v-show 保留全局筛选与地图聚焦状态） -->
    <div v-if="visitedOverview" v-show="route.kind === 'overview'" ref="overviewRef" class="adsb-scroll" tabindex="-1">
      <AdsbOverview
        :filter="filter"
        @open-filter="filterDialogOpen = true"
        @reset-filters="resetFilters"
      />
    </div>

    <div
      v-if="route.kind !== 'overview'"
      :key="`${route.kind}/${route.item?.id || ''}`"
      ref="detailRef"
      class="adsb-scroll"
      tabindex="-1"
    >
      <AdsbArchive
        v-if="route.item"
        :kind="route.kind"
        :item="route.item"
        :previous-url="previousUrl"
        @back="goBack"
      />
      <section v-else class="adsb-panel missing-box">
        <h2>未找到对应的航迹或场站档案</h2>
        <p class="adsb-panel-sub">当前支持查看「单架次航迹档案」与「机场与基地档案」，请返回全局态势页重新选择。</p>
        <a class="adsb-button is-primary" :href="adsbHome">
          <IconGlyph :path="mdiArrowLeft" :size="15" />返回全局态势分析
        </a>
      </section>
    </div>
  </div>
</template>

<style scoped>
.usb-bar {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.usb-search-wrap {
  position: relative;
  width: 248px;
  flex: 0 0 248px;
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

.entity-picker {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--o-muted);
}

.entity-picker select {
  min-width: 220px;
  max-width: 300px;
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
    width: 190px;
    flex-basis: 190px;
  }
}
</style>
