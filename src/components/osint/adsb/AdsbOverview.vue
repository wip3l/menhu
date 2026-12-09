<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { mdiClose } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import AdsbQueryMap from './AdsbQueryMap.vue'
import AdsbZoneStats from './AdsbZoneStats.vue'
import AdsbGroupList from './AdsbGroupList.vue'
import AdsbAircraftModal from './AdsbAircraftModal.vue'
import {
  AIRPORTS_MAP,
  ALT_BAND_OPTIONS,
  DEFAULT_DATE_RANGE,
  SHAPE_META,
  TYPECAT_META,
  TZ_OPTIONS,
  WEEK_ZH,
  buildRouteSummary,
  buildViewGroups,
  findMatchingFlights,
  parseHHMM,
  tzShortLabel,
} from '../../../osint/adsb/queryEngine.js'

const props = defineProps({
  activeView: { type: String, default: 'callroute' }, // 'callroute' | 'icao'
  filter: { type: Object, required: true },
  globalTz: { type: Number, default: 1 },
  savedZones: { type: Array, default: () => [] },
  activeZone: { type: Object, default: null },
})

const emit = defineEmits([
  'openFilter',
  'resetFilters',
  'resetTz',
  'selectZone',
  'saveZone',
  'deleteSavedZone',
  'navigate',
])

const focusedGroupKey = ref('')
const selectedFlight = ref(null)
const mapRef = ref(null)
const mapCardRef = ref(null)

// 航空器快查卡弹窗状态
const modalOpen = ref(false)
const modalIcao = ref('')

const tzText = computed(() => tzShortLabel(props.globalTz))
const dateOrderError = computed(() => props.filter.dateStart > props.filter.dateEnd)
const isMidnightSpan = computed(() => parseHHMM(props.filter.timeStart) > parseHHMM(props.filter.timeEnd))

const matching = computed(() => {
  if (dateOrderError.value) return []
  return findMatchingFlights(props.filter, props.activeZone ? props.activeZone.box : null, props.globalTz)
})

const currentGroups = computed(() => buildViewGroups(matching.value, props.activeView))

const routeSummary = computed(() => {
  if (dateOrderError.value) return []
  const baseRows = findMatchingFlights({ ...props.filter, route: '' }, props.activeZone ? props.activeZone.box : null, props.globalTz)
  return buildRouteSummary(baseRows)
})

// 已生效筛选条件胶囊条（默认 0 条零占位）
const activeTags = computed(() => {
  const f = props.filter
  const tags = []
  if (props.activeZone) {
    tags.push({
      key: 'zone',
      text: `区域：${props.activeZone.name}`,
      clear: () => emit('selectZone', null),
    })
  }
  if (props.globalTz !== 1) {
    const tz = TZ_OPTIONS.find(t => t.value === props.globalTz)
    tags.push({
      key: 'tz',
      text: `时间标准：${tz?.label || tzText.value}`,
      clear: () => emit('resetTz'),
    })
  }
  if (f.dateStart !== DEFAULT_DATE_RANGE.start || f.dateEnd !== DEFAULT_DATE_RANGE.end) {
    tags.push({
      key: 'date',
      text: `日期：${f.dateStart} 至 ${f.dateEnd}`,
      clear: () => { f.dateStart = DEFAULT_DATE_RANGE.start; f.dateEnd = DEFAULT_DATE_RANGE.end },
    })
  }
  if (f.timeStart !== '00:00' || f.timeEnd !== '23:59') {
    tags.push({
      key: 'time',
      text: `时段：${f.timeStart}–${f.timeEnd}${isMidnightSpan.value ? '(次日)' : ''} (${tzText.value})`,
      clear: () => { f.timeStart = '00:00'; f.timeEnd = '23:59' },
    })
  }
  if (f.days.length > 0) {
    tags.push({
      key: 'days',
      text: `星期：${f.days.map(d => WEEK_ZH[d]).join('、')}`,
      clear: () => { f.days = [] },
    })
  }
  if (f.kind) {
    tags.push({
      key: 'kind',
      text: `性质：${f.kind === 'mil' ? '军用 / 政府特种' : '民航商业航班'}`,
      clear: () => { f.kind = '' },
    })
  }
  if (f.route) {
    tags.push({
      key: 'route',
      text: `航线：${f.route}`,
      clear: () => { f.route = '' },
    })
  }
  if (f.origin) {
    const ap = AIRPORTS_MAP[f.origin]
    tags.push({
      key: 'origin',
      text: `起飞：${f.origin}${ap ? ` ${ap.shortName}` : ''}`,
      clear: () => { f.origin = '' },
    })
  }
  if (f.destination) {
    const ap = AIRPORTS_MAP[f.destination]
    tags.push({
      key: 'destination',
      text: `落地：${f.destination}${ap ? ` ${ap.shortName}` : ''}`,
      clear: () => { f.destination = '' },
    })
  }
  if (f.originCountry) {
    tags.push({ key: 'originCountry', text: `起飞国：${f.originCountry}`, clear: () => { f.originCountry = '' } })
  }
  if (f.destinationCountry) {
    tags.push({ key: 'destinationCountry', text: `落地国：${f.destinationCountry}`, clear: () => { f.destinationCountry = '' } })
  }
  if (f.aircraftCountry) {
    tags.push({ key: 'aircraftCountry', text: `机籍：${f.aircraftCountry}`, clear: () => { f.aircraftCountry = '' } })
  }
  if (f.typeCat) {
    tags.push({
      key: 'typeCat',
      text: `机型：${TYPECAT_META[f.typeCat]?.short || f.typeCat}`,
      clear: () => { f.typeCat = '' },
    })
  }
  if (f.shape) {
    tags.push({
      key: 'shape',
      text: `形态：${SHAPE_META[f.shape]?.label || f.shape}`,
      clear: () => { f.shape = '' },
    })
  }
  if (f.altBand) {
    const opt = ALT_BAND_OPTIONS.find(a => a.value === f.altBand)
    tags.push({
      key: 'altBand',
      text: `高度层：${opt?.label || f.altBand}`,
      clear: () => { f.altBand = '' },
    })
  }
  return tags
})

watch(() => props.activeView, () => {
  focusedGroupKey.value = ''
  selectedFlight.value = null
  mapRef.value?.pausePlay()
})

watch(matching, (rows) => {
  if (selectedFlight.value && !rows.some(r => r.id === selectedFlight.value.id)) {
    selectedFlight.value = null
  }
  if (focusedGroupKey.value && !currentGroups.value.some(g => g.key === focusedGroupKey.value)) {
    focusedGroupKey.value = ''
  }
})

function handleFocusGroup(key) {
  if (selectedFlight.value) selectedFlight.value = null
  focusedGroupKey.value = focusedGroupKey.value === key ? '' : key
}

function handleClearFocus() {
  focusedGroupKey.value = ''
  selectedFlight.value = null
  mapRef.value?.pausePlay()
}

function handlePlayFlight(flight) {
  selectedFlight.value = flight
  mapCardRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

function handleRouteSelect(routeLabel) {
  props.filter.route = routeLabel
  selectedFlight.value = null
  focusedGroupKey.value = ''
}

function handleSelectZone(zone) {
  selectedFlight.value = null
  focusedGroupKey.value = ''
  emit('selectZone', zone)
}

function handleSaveDraftZone(zone) {
  selectedFlight.value = null
  focusedGroupKey.value = ''
  emit('saveZone', zone)
}

function openDossierModal(icao) {
  modalIcao.value = String(icao || '').toUpperCase()
  modalOpen.value = true
}

function filterOnlyAircraft(icao) {
  props.filter.keyword = icao
  selectedFlight.value = null
  focusedGroupKey.value = ''
}

function onKeydown(e) {
  if (e.key === 'Escape' && !modalOpen.value) {
    if (selectedFlight.value || focusedGroupKey.value) handleClearFocus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="adsb-query-page">
    <!-- 已生效筛选条件胶囊条（默认 0 条零占位） -->
    <div v-if="activeTags.length" class="ust-bar" role="region" aria-label="已生效筛选条件">
      <span class="ust-label">筛选条件</span>
      <div class="ust-chips">
        <span v-for="tag in activeTags" :key="tag.key" class="ust-chip">
          <button type="button" class="ust-chip-text" title="点击编辑筛选条件" @click="emit('openFilter')">
            {{ tag.text }}
          </button>
          <button
            type="button"
            class="ust-chip-del"
            :title="`移除：${tag.text}`"
            :aria-label="`移除：${tag.text}`"
            @click="tag.clear()"
          >
            <IconGlyph :path="mdiClose" :size="11" />
          </button>
        </span>
      </div>
      <div class="ust-ops">
        <button type="button" class="ust-link" @click="emit('openFilter')">编辑</button>
        <button type="button" class="ust-link is-muted" @click="emit('resetFilters')">清空</button>
      </div>
    </div>

    <!-- 主体双栏：左（干净卫星海图 + 动态区域统计） / 右（清爽分隔线列表） -->
    <div class="query-layout">
      <div class="left-col">
        <section ref="mapCardRef" class="adsb-panel">
          <AdsbQueryMap
            ref="mapRef"
            :active-view="activeView"
            :global-tz="globalTz"
            :matching="matching"
            :groups="currentGroups"
            :route-summary="routeSummary"
            :active-route-filter="filter.route"
            :active-zone="activeZone"
            :saved-zones="savedZones"
            :focused-group-key="focusedGroupKey"
            :selected-flight="selectedFlight"
            @focus-group="handleFocusGroup"
            @clear-focus="handleClearFocus"
            @apply-draft-zone="handleSelectZone"
            @save-draft-zone="handleSaveDraftZone"
            @select-saved-zone="handleSelectZone"
            @delete-saved-zone="emit('deleteSavedZone', $event)"
            @clear-active-zone="handleSelectZone(null)"
            @select-route="handleRouteSelect"
          />
        </section>

        <!-- 选区/手绘区域后动态呈现的区域统计分析面板 -->
        <AdsbZoneStats
          :active-zone="activeZone"
          :active-view="activeView"
          :global-tz="globalTz"
          :matching="matching"
          :groups="currentGroups"
          :focused-group-key="focusedGroupKey"
          @focus-group="handleFocusGroup"
          @clear-active-zone="handleSelectZone(null)"
        />
      </div>

      <!-- 右侧聚合列表 -->
      <AdsbGroupList
        :active-view="activeView"
        :matching="matching"
        :groups="currentGroups"
        :active-zone="activeZone"
        :focused-group-key="focusedGroupKey"
        :selected-flight="selectedFlight"
        @focus-group="handleFocusGroup"
        @play-flight="handlePlayFlight"
        @open-dossier="openDossierModal"
      />
    </div>

    <!-- 航空器快查卡弹窗 -->
    <AdsbAircraftModal
      v-model="modalOpen"
      :icao="modalIcao"
      :global-tz="globalTz"
      @filter-only="filterOnlyAircraft"
      @open-full-archive="emit('navigate', $event)"
    />
  </div>
</template>

<style scoped>
.adsb-query-page {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 18px;
}

/* ---------- 已生效筛选条件胶囊条 ---------- */
.ust-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  padding: 5px 11px;
  border: 1px solid rgba(73, 139, 222, 0.25);
  border-radius: 4px;
  background: rgba(10, 22, 38, 0.86);
}

.ust-label {
  font-size: 11.5px;
  color: var(--o-dim);
  white-space: nowrap;
}

.ust-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  flex: 1;
  min-width: 0;
}

.ust-chip {
  display: inline-flex;
  align-items: center;
  border: 1px solid rgba(102, 183, 255, 0.36);
  border-radius: 3px;
  background: rgba(56, 152, 245, 0.12);
  overflow: hidden;
}

.ust-chip-text {
  padding: 2px 7px;
  border: 0;
  background: transparent;
  color: #dceeff;
  font-size: 11.5px;
  cursor: pointer;
}

.ust-chip-text:hover {
  background: rgba(102, 183, 255, 0.16);
}

.ust-chip-del {
  display: inline-grid;
  place-items: center;
  width: 19px;
  height: 21px;
  padding: 0;
  border: 0;
  border-left: 1px solid rgba(102, 183, 255, 0.22);
  background: transparent;
  color: #8cc4f8;
  cursor: pointer;
}

.ust-chip-del:hover {
  background: rgba(239, 68, 68, 0.28);
  color: #fff;
}

.ust-ops {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.ust-link {
  border: 0;
  background: none;
  padding: 0;
  color: #66b7ff;
  font-size: 11.5px;
  cursor: pointer;
}

.ust-link:hover {
  text-decoration: underline;
}

.ust-link.is-muted {
  color: var(--o-dim);
}

/* ---------- 主体双栏 ---------- */
.query-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.62fr) minmax(0, 1.02fr);
  gap: 12px;
  align-items: start;
}

.left-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

@media (max-width: 980px) {
  .query-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
