<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  mdiAirplane,
  mdiArrowLeft,
  mdiChartTimelineVariant,
  mdiClose,
  mdiPlay,
  mdiRadar,
  mdiRoutes,
} from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import InlineEChart from '../../InlineEChart.vue'
import AdsbTrackMap from './AdsbTrackMap.vue'
import AdsbThematicDetail from './AdsbThematicDetail.vue'
import AdsbFlightTable from './AdsbFlightTable.vue'
import AdsbDirectory from './AdsbDirectory.vue'
import {
  ALT_BAND_OPTIONS,
  COUNTRY_FILTER_OPTIONS,
  COUNTRY_NAME_MAP,
  HELP_TIPS,
  OBSERVATION_WINDOW,
  OD_STATE_OPTIONS,
  TYPE_CAT_META,
  TZ_OPTIONS,
} from '../../../osint/adsb/data.js'
import {
  airportById,
  airportCodesOf,
  computeGlobalView,
  flightById,
  shortWeekdays,
  weekdays,
} from '../../../osint/adsb/model.js'
import { weeklyRhythmChart } from '../../../osint/adsb/charts.js'

const props = defineProps({
  filter: { type: Object, required: true },
})

const emit = defineEmits(['openFilter', 'resetFilters'])

const allDays = [1, 2, 3, 4, 5, 6, 7]

// 空间态势聚焦与右侧双专题抽屉状态（严格不含「异常情况」）
const drawerTab = ref('corridors') // 'corridors' | 'zones'
const zoneSubType = ref('all') // 'all' | 'tactical' | 'jamming' | 'blind'
const isolated = ref(false)
const focusType = ref('corridor') // 'corridor' | 'zone' | 'ew'
const selectedClusterId = ref('C_DAAG_LFPO')
const selectedEwId = ref('EW_EAST_MED')
const selectedFlightId = ref('')
const viewportKey = ref('theater')

// 底部统一名录双页签
const directoryTab = ref('flights') // 'flights' | 'airports'

const mapRef = ref(null)
const mapSectionRef = ref(null)
const detailSectionRef = ref(null)

const tzShort = computed(() => TZ_OPTIONS.find(t => t.offset === props.filter.tzOffset)?.short || 'UTC+1')
const view = computed(() => computeGlobalView(props.filter))

// 已生效筛选条件胶囊列表（通用搜索标签条交互风格，默认 0 条时不占用空间）
const activeTags = computed(() => {
  const f = props.filter
  const tags = []
  if (f.days.length < 7) {
    const label = f.days.map(d => weekdays[d - 1]).join('、')
    tags.push({ key: 'days', text: `样本星期：${label}`, clear: () => { f.days = [...allDays] } })
  }
  if (f.startHr > 0 || f.endHr < 24) {
    const s = `${String(f.startHr).padStart(2, '0')}:00`
    const e = `${String(f.endHr).padStart(2, '0')}:00`
    tags.push({ key: 'hours', text: `活跃时段：${s}–${e} (${tzShort.value})`, clear: () => { f.startHr = 0; f.endHr = 24 } })
  }
  if (f.tzOffset !== 1) {
    const tz = TZ_OPTIONS.find(t => t.offset === f.tzOffset)
    tags.push({ key: 'tz', text: `时间标准：${tz?.label || tzShort.value}`, clear: () => { f.tzOffset = 1 } })
  }
  if (f.kind) {
    tags.push({
      key: 'kind',
      text: `军民属性：${f.kind === 'mil' ? '军用 / 政府特种' : '民航商业航班'}`,
      clear: () => { f.kind = '' },
    })
  }
  if (f.country) {
    const opt = COUNTRY_FILTER_OPTIONS.find(o => o.value === f.country)
    tags.push({
      key: 'country',
      text: `注册国家：${opt?.label || COUNTRY_NAME_MAP[f.country] || f.country}`,
      clear: () => { f.country = '' },
    })
  }
  if (f.typeCat) {
    tags.push({
      key: 'typeCat',
      text: `机型谱系：${TYPE_CAT_META[f.typeCat]?.short || f.typeCat}`,
      clear: () => { f.typeCat = '' },
    })
  }
  if (f.altBand) {
    const opt = ALT_BAND_OPTIONS.find(o => o.value === f.altBand)
    tags.push({ key: 'altBand', text: `巡航高度：${opt?.label || f.altBand}`, clear: () => { f.altBand = '' } })
  }
  if (f.odState) {
    const opt = OD_STATE_OPTIONS.find(o => o.value === f.odState)
    tags.push({ key: 'odState', text: `起降状态：${opt?.label || f.odState}`, clear: () => { f.odState = '' } })
  }
  return tags
})

// 当前活跃专题实体（供 Tier 3 深度剖析区与隔离地图联动）
const activeCluster = computed(() => {
  if (focusType.value === 'ew') return null
  const pool = focusType.value === 'zone' ? view.value.zoneClusters : view.value.corridorClusters
  return pool.find(c => c.id === selectedClusterId.value)
    || view.value.clusters.find(c => c.id === selectedClusterId.value)
    || pool[0]
    || view.value.clusters[0]
    || null
})

const activeEwZone = computed(() => {
  if (focusType.value !== 'ew') return null
  return view.value.ewZones.find(z => z.id === selectedEwId.value) || view.value.ewZones[0] || null
})

const selectedFlight = computed(() => {
  const pool = mapFlights.value
  return pool.find(f => f.id === selectedFlightId.value) || pool[0] || null
})

const mapFlights = computed(() => {
  if (!isolated.value) return view.value.matchedFlights
  if (focusType.value === 'ew' && activeEwZone.value) {
    return activeEwZone.value.affectedFlights.map(af => flightById[af.flightId]).filter(Boolean)
  }
  if (activeCluster.value) return activeCluster.value.flights
  return view.value.matchedFlights
})

const mapAirports = computed(() => {
  const codes = new Set(mapFlights.value.flatMap(airportCodesOf))
  if (isolated.value && activeCluster.value) {
    activeCluster.value.airports.forEach(code => codes.add(code))
  }
  return [...codes].map(code => airportById[code]).filter(Boolean)
})

const mapZones = computed(() => {
  if (!isolated.value) return view.value.zoneClusters
  if (focusType.value === 'zone' && activeCluster.value?.mode === 'ZONE') return [activeCluster.value]
  return []
})

const mapEwZones = computed(() => {
  if (!isolated.value) return view.value.ewZones
  if (focusType.value === 'ew' && activeEwZone.value) return [activeEwZone.value]
  return []
})

const focusedZoneId = computed(() => {
  if (!isolated.value) return ''
  if (focusType.value === 'ew') return activeEwZone.value?.id || ''
  if (focusType.value === 'zone') return activeCluster.value?.id || ''
  return ''
})

// 重点区域子类型统计与过滤
const jamZones = computed(() => view.value.ewZones.filter(z => z.ewType === 'JAMMING'))
const blindZones = computed(() => view.value.ewZones.filter(z => z.ewType === 'BLIND_SPOT'))
const totalZonesCount = computed(() => view.value.zoneClusters.length + view.value.ewZones.length)
const filteredTacticalZones = computed(() => (zoneSubType.value === 'all' || zoneSubType.value === 'tactical') ? view.value.zoneClusters : [])
const filteredEwZones = computed(() => {
  if (zoneSubType.value === 'jamming') return jamZones.value
  if (zoneSubType.value === 'blind') return blindZones.value
  return zoneSubType.value === 'all' ? view.value.ewZones : []
})

// 4 格核心态势指标带
const wavePcts = computed(() => {
  const { morning, afternoon, night } = view.value.waveTotals
  const sum = Math.max(1, morning + afternoon + night)
  const am = Math.round((morning / sum) * 100)
  const pm = Math.round((afternoon / sum) * 100)
  return { am, pm, nt: Math.max(0, 100 - am - pm) }
})

const metrics = computed(() => [
  {
    key: 'sorties',
    label: '监测有效总架次',
    value: `${view.value.totalSorties}`,
    unit: '架次',
    note: `日均 ${(view.value.totalSorties / OBSERVATION_WINDOW.days).toFixed(1)} · 早${wavePcts.value.am}% / 午${wavePcts.value.pm}% / 晚${wavePcts.value.nt}%`,
    icon: mdiChartTimelineVariant,
    tone: 'sky',
    clickable: false,
  },
  {
    key: 'aircraft',
    label: '活跃航空器与呼号',
    value: `${view.value.uniqueHex}`,
    unit: '架',
    note: `关联 ${view.value.uniqueCs} 个呼号 · 军特占比 ${view.value.milPct}% (${view.value.milSorties} 趟)`,
    icon: mdiAirplane,
    tone: 'teal',
    clickable: false,
  },
  {
    key: 'corridors',
    label: '固定航线走廊',
    value: `${view.value.corridorClusters.length}`,
    unit: '条',
    note: `覆盖 ${view.value.airportTargets.length} 座关联机场与基地 · 点击查看走廊`,
    icon: mdiRoutes,
    tone: 'sky',
    clickable: true,
    onClick: () => switchDrawerTab('corridors', true),
  },
  {
    key: 'zones',
    label: '重点关注空域',
    value: `${totalZonesCount.value}`,
    unit: '处',
    note: `战术盘旋 ${view.value.zoneClusters.length} · 导航干扰 ${jamZones.value.length} · 低空盲区 ${blindZones.value.length}`,
    icon: mdiRadar,
    tone: 'amber',
    clickable: true,
    onClick: () => switchDrawerTab('zones', true),
  },
])

// 周内节律统计与 ECharts 配置
const rhythmSummary = computed(() => {
  const list = view.value.weeklyRhythm
  const totals = list.map(r => r.civ + r.mil)
  const baseline = totals.reduce((a, b) => a + b, 0) / 7
  const wkdayMil = Math.round(list.slice(0, 5).reduce((a, r) => a + r.mil, 0) / 5)
  const wkndMil = Math.round(list.slice(5).reduce((a, r) => a + r.mil, 0) / 2)
  const dropPct = wkdayMil > 0 ? Math.round(((wkdayMil - wkndMil) / wkdayMil) * 100) : 0
  return {
    baseline,
    wkdayMil,
    wkndMil,
    dropPct,
    option: weeklyRhythmChart(list, props.filter.days, baseline),
  }
})

// ---------- 图表反向联动筛选 ----------
function onRhythmBarClick(params) {
  const day = (params?.dataIndex ?? -1) + 1
  if (day < 1 || day > 7) return
  props.filter.days = (props.filter.days.length === 1 && props.filter.days[0] === day) ? [...allDays] : [day]
}

function toggleTypeFilter(typeKey) {
  props.filter.typeCat = props.filter.typeCat === typeKey ? '' : typeKey
}

function toggleCountryFilter(code) {
  props.filter.country = props.filter.country === code ? '' : code
}

// ---------- 地图隔离聚焦与专题联动 ----------
function switchDrawerTab(tab, scrollToMap = false) {
  drawerTab.value = tab
  if (tab === 'corridors') {
    focusType.value = 'corridor'
    if (view.value.corridorClusters.length && !view.value.corridorClusters.some(c => c.id === selectedClusterId.value)) {
      selectedClusterId.value = view.value.corridorClusters[0].id
    }
  } else {
    if (zoneSubType.value === 'jamming' && jamZones.value[0]) {
      focusType.value = 'ew'
      selectedEwId.value = jamZones.value[0].id
    } else if (zoneSubType.value === 'blind' && blindZones.value[0]) {
      focusType.value = 'ew'
      selectedEwId.value = blindZones.value[0].id
    } else if (view.value.zoneClusters.length) {
      focusType.value = 'zone'
      if (!view.value.zoneClusters.some(c => c.id === selectedClusterId.value)) {
        selectedClusterId.value = view.value.zoneClusters[0].id
      }
    }
  }
  if (scrollToMap) mapSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function setZoneSub(sub) {
  drawerTab.value = 'zones'
  zoneSubType.value = sub
  if (sub === 'jamming' && jamZones.value[0]) {
    focusEwZone(jamZones.value[0].id, false)
  } else if (sub === 'blind' && blindZones.value[0]) {
    focusEwZone(blindZones.value[0].id, false)
  } else if (sub === 'tactical' && view.value.zoneClusters[0]) {
    focusCluster(view.value.zoneClusters[0].id, false)
  }
}

async function focusCluster(clusterId, autoPlay = false) {
  const cl = view.value.clusters.find(c => c.id === clusterId)
  if (!cl) return
  selectedClusterId.value = cl.id
  focusType.value = cl.mode === 'ZONE' ? 'zone' : 'corridor'
  drawerTab.value = cl.mode === 'ZONE' ? 'zones' : 'corridors'
  if (cl.mode === 'ZONE' && zoneSubType.value !== 'all' && zoneSubType.value !== 'tactical') {
    zoneSubType.value = 'all'
  }
  isolated.value = true
  viewportKey.value = 'auto'
  selectedFlightId.value = cl.flights[0]?.id || ''
  await nextTick()
  mapRef.value?.setMulti(true)
  if (autoPlay) mapRef.value?.play()
}

async function focusEwZone(ewId, autoPlay = false) {
  const ez = view.value.ewZones.find(z => z.id === ewId)
  if (!ez) return
  selectedEwId.value = ez.id
  focusType.value = 'ew'
  drawerTab.value = 'zones'
  const needSub = ez.ewType === 'JAMMING' ? 'jamming' : 'blind'
  if (zoneSubType.value !== 'all' && zoneSubType.value !== needSub) zoneSubType.value = 'all'
  isolated.value = true
  viewportKey.value = 'auto'
  selectedFlightId.value = ez.affectedFlights[0]?.flightId || ''
  await nextTick()
  mapRef.value?.setMulti(false)
  if (autoPlay) mapRef.value?.play()
}

async function playClusterFlight(clusterId, flightId) {
  const cl = view.value.clusters.find(c => c.id === clusterId)
  if (cl) {
    selectedClusterId.value = cl.id
    focusType.value = cl.mode === 'ZONE' ? 'zone' : 'corridor'
    drawerTab.value = cl.mode === 'ZONE' ? 'zones' : 'corridors'
  }
  isolated.value = true
  viewportKey.value = 'auto'
  selectedFlightId.value = flightId
  await nextTick()
  mapRef.value?.setMulti(false)
  mapRef.value?.play()
  mapSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function playEwFlight(ewId, flightId) {
  selectedEwId.value = ewId
  focusType.value = 'ew'
  drawerTab.value = 'zones'
  isolated.value = true
  viewportKey.value = 'auto'
  selectedFlightId.value = flightId
  await nextTick()
  mapRef.value?.setMulti(false)
  mapRef.value?.play()
  mapSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function locateFlightOnMap(flightId, scrollToMap = true) {
  const f = flightById[flightId]
  if (!f) return
  selectedFlightId.value = flightId
  if (f.clusterId) {
    selectedClusterId.value = f.clusterId
    const cl = view.value.clusters.find(c => c.id === f.clusterId)
    if (cl) {
      focusType.value = cl.mode === 'ZONE' ? 'zone' : 'corridor'
      drawerTab.value = cl.mode === 'ZONE' ? 'zones' : 'corridors'
    }
  }
  await nextTick()
  mapRef.value?.setMulti(false)
  if (scrollToMap) mapSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function exitIsolation() {
  mapRef.value?.stop()
  isolated.value = false
  viewportKey.value = 'theater'
  if (focusType.value === 'ew') focusType.value = 'corridor'
  mapRef.value?.setMulti(true)
}

function onKeydown(event) {
  if (event.key === 'Escape' && isolated.value) {
    exitIsolation()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="adsb-overview">
    <!-- ==================== 第 1 层：宏观核心指标（筛选条件已收起至顶栏按钮，生效时展示标签条） ==================== -->
    <section class="tier-block">
      <div class="adsb-metrics">
        <div
          v-for="m in metrics"
          :key="m.key"
          class="adsb-metric"
          :class="{ 'is-clickable': m.clickable }"
          @click="m.onClick?.()"
        >
          <span class="adsb-emblem" :class="m.tone === 'teal' ? 'adsb-emblem--teal' : m.tone === 'amber' ? 'adsb-emblem--amber' : ''">
            <IconGlyph :path="m.icon" :size="19" />
          </span>
          <div class="adsb-metric-body">
            <span class="adsb-metric-lbl">{{ m.label }}</span>
            <strong :class="`is-${m.tone}`">{{ m.value }} <small class="metric-unit">{{ m.unit }}</small></strong>
            <span class="adsb-metric-sub">{{ m.note }}</span>
          </div>
        </div>
      </div>

      <!-- 已生效条件胶囊条（仅当存在筛选条件时展示，对齐通用搜索组件交互） -->
      <div v-if="activeTags.length" class="ust-bar" role="region" aria-label="已生效筛选条件">
        <span class="ust-label">筛选条件：</span>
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
              <IconGlyph :path="mdiClose" :size="12" />
            </button>
          </span>
        </div>
        <div class="ust-ops">
          <button type="button" class="ust-link" @click="emit('openFilter')">编辑条件</button>
          <button type="button" class="ust-link is-muted" @click="emit('resetFilters')">清空</button>
        </div>
      </div>
    </section>

    <!-- ==================== 第 2 层：空间态势海图与双专题导览 ==================== -->
    <section ref="mapSectionRef" class="tier-block">
      <div class="adsb-tier-head">
        <span class="adsb-tier-label">空间态势与专题导览</span>
        <span class="adsb-tier-hint">点击右侧航线走廊或重点区域，地图清空背景进入聚焦模式，下方同步展开该专题深度剖析</span>
      </div>

      <div class="theater-grid">
        <!-- 左侧：卫星 GIS 态势海图 + 刻度时间轴 -->
        <section class="adsb-panel map-card">
          <div class="adsb-panel-head">
            <div class="adsb-panel-head-title">
              <h2>空域态势海图与时序回放</h2>
            </div>
            <span class="adsb-panel-sub">
              {{ isolated ? '专题隔离聚焦中 · 按 Esc 返回全空域总览' : `全空域总览 · ${mapFlights.length} 组航迹` }}
            </span>
          </div>

          <!-- 隔离聚焦提示横幅 -->
          <div v-if="isolated" class="focus-banner" :class="focusType === 'ew' ? 'is-ew' : focusType === 'zone' ? 'is-zone' : 'is-corridor'">
            <div class="focus-banner-info">
              <span class="adsb-badge" :class="focusType === 'ew' ? `adsb-badge--${activeEwZone?.tone || 'danger'}` : focusType === 'zone' ? 'adsb-badge--amber' : 'adsb-badge--sky'">
                {{ focusType === 'ew' ? activeEwZone?.badge : focusType === 'zone' ? '重点区域 · 战术盘旋聚焦' : '航线走廊独立聚焦' }}
              </span>
              <strong>{{ focusType === 'ew' ? activeEwZone?.title : activeCluster?.title }}</strong>
            </div>
            <div class="adsb-controls">
              <button type="button" class="adsb-button is-primary" @click="mapRef?.play()">
                <IconGlyph :path="mdiPlay" :size="14" />播放历史航迹
              </button>
              <button type="button" class="adsb-button" @click="exitIsolation">
                <IconGlyph :path="mdiArrowLeft" :size="14" />返回全空域总览 (Esc)
              </button>
            </div>
          </div>

          <AdsbTrackMap
            ref="mapRef"
            class="overview-map"
            :flights="mapFlights"
            :airports="mapAirports"
            :zones="mapZones"
            :ew-zones="mapEwZones"
            :selected="selectedFlight"
            :focused-zone-id="focusedZoneId"
            :viewport-key="viewportKey"
            :isolated="isolated"
            :offset="filter.tzOffset"
            :start-hr="filter.startHr"
            :end-hr="filter.endHr"
            allow-multi
            default-multi
            @select="locateFlightOnMap($event, false)"
            @select-zone="focusCluster($event, false)"
            @select-ew-zone="focusEwZone($event, false)"
          />
        </section>

        <!-- 右侧：双专题导览抽屉（航线走廊 / 重点区域） -->
        <aside class="adsb-panel drawer-card" aria-label="航线走廊与重点区域专题">
          <div class="drawer-tabs">
            <button type="button" class="drawer-tab" :class="{ 'is-active': drawerTab === 'corridors' }" @click="switchDrawerTab('corridors')">
              <span>航线走廊 ({{ view.corridorClusters.length }})</span>
              <span class="adsb-help-wrap" @click.stop>
                <span class="adsb-help-q" tabindex="0">?</span>
                <span class="adsb-help-pop">
                  <strong class="pop-title">{{ HELP_TIPS.corridors.title }}</strong>
                  {{ HELP_TIPS.corridors.summary }}
                  <ul>
                    <li v-for="r in HELP_TIPS.corridors.rules" :key="r.label"><strong>{{ r.label }}：</strong>{{ r.text }}</li>
                  </ul>
                </span>
              </span>
            </button>

            <button type="button" class="drawer-tab" :class="{ 'is-active': drawerTab === 'zones' }" @click="switchDrawerTab('zones')">
              <span>重点区域 ({{ totalZonesCount }})</span>
              <span class="adsb-help-wrap is-right" @click.stop>
                <span class="adsb-help-q" tabindex="0">?</span>
                <span class="adsb-help-pop">
                  <strong class="pop-title">{{ HELP_TIPS.zones.title }}</strong>
                  {{ HELP_TIPS.zones.summary }}
                  <ul>
                    <li v-for="r in HELP_TIPS.zones.rules" :key="r.label"><strong>{{ r.label }}：</strong>{{ r.text }}</li>
                  </ul>
                </span>
              </span>
            </button>
          </div>

          <!-- 重点区域子类型过滤器 -->
          <div v-if="drawerTab === 'zones'" class="zone-sub-bar">
            <button type="button" class="zone-chip" :class="{ 'is-active': zoneSubType === 'all' }" @click="setZoneSub('all')">
              全部 ({{ totalZonesCount }})
            </button>
            <button type="button" class="zone-chip" :class="{ 'is-active': zoneSubType === 'tactical' }" @click="setZoneSub('tactical')">
              <i class="z-dot" style="background:#f59e0b;" />战术盘旋 ({{ view.zoneClusters.length }})
            </button>
            <button type="button" class="zone-chip" :class="{ 'is-active': zoneSubType === 'jamming' }" @click="setZoneSub('jamming')">
              <i class="z-dot" style="background:#ef4444;" />导航干扰 ({{ jamZones.length }})
            </button>
            <button type="button" class="zone-chip" :class="{ 'is-active': zoneSubType === 'blind' }" @click="setZoneSub('blind')">
              <i class="z-dot" style="background:#64748b;" />低空盲区 ({{ blindZones.length }})
            </button>
          </div>

          <!-- 航线走廊列表 -->
          <div v-if="drawerTab === 'corridors'" class="drawer-list">
            <p v-if="!view.corridorClusters.length" class="adsb-empty">当前筛选条件下暂无匹配航线走廊</p>
            <div
              v-for="c in view.corridorClusters"
              :key="c.id"
              class="drawer-item"
              :class="{ 'is-selected': isolated && focusType === 'corridor' && activeCluster?.id === c.id }"
              @click="focusCluster(c.id, false)"
            >
              <div class="di-top">
                <div class="di-title-wrap">
                  <i class="di-dot" :style="{ background: c.color }" />
                  <strong class="adsb-truncate">{{ c.title }}</strong>
                </div>
                <span class="adsb-mono di-cnt" :class="c.mil ? 'is-amber' : 'is-sky'">{{ c.totalCnt }} 趟 · 日均 {{ c.dailyAvg }}</span>
              </div>
              <div class="di-mid">
                <span class="adsb-badge" :class="`adsb-badge--${c.scheduleMode.tone}`">{{ c.scheduleMode.tag }}</span>
                <span class="adsb-mono di-sub">{{ c.hexCount }} 机 : {{ c.csCount }} 呼号</span>
              </div>
              <div class="di-foot">
                <div class="adsb-wk-strip">
                  <span
                    v-for="(on, di) in c.activeWeekdays"
                    :key="di"
                    class="adsb-wk-dot"
                    :class="{ on, wknd: di >= 5 }"
                  >
                    {{ shortWeekdays[di] }}
                  </span>
                </div>
                <span class="adsb-mono di-waves">早{{ c.waveCounts.morning }} · 午{{ c.waveCounts.afternoon }} · 晚{{ c.waveCounts.night }}</span>
              </div>
            </div>
          </div>

          <!-- 重点区域列表（战术盘旋区 + 导航干扰区 + 低空盲区） -->
          <div v-else class="drawer-list">
            <p v-if="!filteredTacticalZones.length && !filteredEwZones.length" class="adsb-empty">当前筛选条件下暂无匹配重点区域</p>

            <div
              v-for="z in filteredTacticalZones"
              :key="z.id"
              class="drawer-item"
              :class="{ 'is-selected': isolated && focusType === 'zone' && activeCluster?.id === z.id }"
              @click="focusCluster(z.id, false)"
            >
              <div class="di-top">
                <span class="adsb-badge adsb-badge--amber">战术盘旋 · {{ z.inferredTag }}</span>
                <span class="adsb-mono di-cnt is-amber">{{ z.totalCnt }} 架次</span>
              </div>
              <div class="di-name">{{ z.title }}</div>
              <div class="di-mid">
                <span class="di-sub">日内接力覆盖 <strong class="adsb-mono" style="color:#5fe3cb;">{{ z.relayProfile.coveredHours }}h</strong> · {{ z.hexCount }} 机</span>
                <span class="adsb-mono di-sub" style="color:#7ac4ff;">{{ z.altBand }}</span>
              </div>
              <div class="di-gap-bar">
                <span class="adsb-truncate">主空窗({{ tzShort }}): <strong class="adsb-mono" style="color:#fca5a5;">{{ z.relayProfile.mainGapText }}</strong></span>
                <span class="di-arrow">{{ isolated && activeCluster?.id === z.id ? '● 已聚焦' : '接力与空窗 →' }}</span>
              </div>
            </div>

            <div
              v-for="ez in filteredEwZones"
              :key="ez.id"
              class="drawer-item"
              :class="{ 'is-selected': isolated && focusType === 'ew' && activeEwZone?.id === ez.id }"
              @click="focusEwZone(ez.id, false)"
            >
              <div class="di-top">
                <span class="adsb-badge" :class="`adsb-badge--${ez.tone}`">
                  {{ ez.ewType === 'JAMMING' ? `导航干扰 · ${ez.badge}` : '低空盲区 · 视距覆盖边界' }}
                </span>
                <span class="adsb-mono di-cnt" :class="ez.ewType === 'JAMMING' ? 'is-danger' : 'is-muted'">
                  {{ ez.affectedCount }}/{{ ez.passCount }} 架 ({{ ez.affectedPct }}%)
                </span>
              </div>
              <div class="di-name">{{ ez.title }}</div>
              <p class="di-desc">{{ ez.plainSummary }}</p>
              <div class="di-foot">
                <span class="adsb-mono di-sub">{{ ez.ewType === 'JAMMING' ? `高度差峰值 ${ez.maxAltDiffFt}` : '<18,000 ft 自然视距衰减' }}</span>
                <span class="di-arrow">{{ isolated && activeEwZone?.id === ez.id ? '● 已聚焦' : '诊断与证据 →' }}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>

    <!-- ==================== 第 3 层：当前选中专题深度剖析 ==================== -->
    <section v-if="activeCluster || activeEwZone" ref="detailSectionRef" class="tier-block">
      <div class="adsb-tier-head">
        <span class="adsb-tier-label">专题深度剖析 · 上下文联动</span>
        <span class="adsb-tier-hint">
          当前展示：{{ focusType === 'ew' ? activeEwZone?.title : activeCluster?.title }}（点选上方地图或右侧专题卡片实时切换）
        </span>
      </div>
      <AdsbThematicDetail
        :focus-type="focusType"
        :cluster="activeCluster"
        :ew-zone="activeEwZone"
        :selected-flight-id="selectedFlightId"
        :offset="filter.tzOffset"
        @play-cluster="focusCluster($event, true)"
        @play-flight="playClusterFlight"
        @play-ew-flight="playEwFlight"
      />
    </section>

    <!-- ==================== 第 4 层：宏观活动规律统计 ==================== -->
    <section class="tier-block">
      <div class="adsb-tier-head">
        <span class="adsb-tier-label">宏观活动规律与结构分布</span>
        <span class="adsb-tier-hint">所有图表项均支持点击反向联动顶部筛选条件</span>
      </div>

      <div class="adsb-grid-12">
        <section class="adsb-col-7 adsb-panel">
          <div class="adsb-panel-head">
            <div class="adsb-panel-head-title">
              <h2>周内空情活动节律与日均基线</h2>
              <span class="adsb-badge adsb-badge--sky">{{ OBSERVATION_WINDOW.label }}</span>
            </div>
            <span class="adsb-panel-sub">点击任意星期柱单选/恢复该日</span>
          </div>
          <div class="adsb-panel-body rhythm-body">
            <dl class="adsb-stat-row">
              <div><dt>周日均基线</dt><dd class="adsb-mono">{{ rhythmSummary.baseline.toFixed(1) }} 架次</dd></div>
              <div><dt>工作日军特日均</dt><dd class="adsb-mono" style="color:#fcd34d;">{{ rhythmSummary.wkdayMil }} 架次</dd></div>
              <div><dt>周末军特日均</dt><dd class="adsb-mono" style="color:#fcd34d;">{{ rhythmSummary.wkndMil }} 架次</dd></div>
            </dl>
            <InlineEChart :option="rhythmSummary.option" :height="176" @chart-click="onRhythmBarClick" />
            <p class="rhythm-note">
              节律特征：工作日军用及特种日均 <strong class="adsb-mono">{{ rhythmSummary.wkdayMil }}</strong> 架次，周末休整期降至
              <strong class="adsb-mono">{{ rhythmSummary.wkndMil }}</strong> 架次（降幅约 {{ rhythmSummary.dropPct }}%），民航商业架次保持全周平稳。
            </p>
          </div>
        </section>

        <section class="adsb-col-5 adsb-panel">
          <div class="adsb-panel-head">
            <h2>执飞机型谱系构成 & 注册国家 TOP 6</h2>
            <span class="adsb-panel-sub">点击条目过滤</span>
          </div>
          <div class="adsb-panel-body mix-body">
            <div class="type-list">
              <div
                v-for="ts in view.typeStats"
                :key="ts.key"
                class="type-row"
                :class="{ 'is-picked': filter.typeCat === ts.key }"
                @click="toggleTypeFilter(ts.key)"
              >
                <div class="type-row-top">
                  <span>{{ ts.label }}</span>
                  <strong class="adsb-mono" :style="{ color: ts.color }">{{ ts.cnt }} 趟 ({{ ts.pct }}%)</strong>
                </div>
                <div class="adsb-bar-track">
                  <div class="adsb-bar-fill" :style="{ width: `${ts.pct}%`, background: ts.color }" />
                </div>
              </div>
            </div>

            <div class="country-block">
              <div class="country-title">注册国家 / 地区架次排行（点击徽章筛选）</div>
              <div v-if="view.countryStats.length" class="country-chips">
                <button
                  v-for="cs in view.countryStats"
                  :key="cs.code"
                  type="button"
                  class="adsb-button"
                  :aria-pressed="filter.country === cs.code"
                  @click="toggleCountryFilter(cs.code)"
                >
                  <span>{{ cs.name }}</span>
                  <strong class="adsb-mono" style="color:#7ac4ff;">{{ cs.cnt }}</strong>
                  <small style="color:var(--o-dim);">({{ cs.pct }}%)</small>
                </button>
              </div>
              <p v-else class="adsb-empty" style="padding:10px 0;">暂无匹配国家统计</p>
            </div>
          </div>
        </section>
      </div>
    </section>

    <!-- ==================== 第 5 层：全局数据明细与实体索引 ==================== -->
    <section class="tier-block">
      <div class="adsb-tier-head">
        <span class="adsb-tier-label">航迹架次与机场基地名录</span>
        <span class="adsb-tier-hint">支持地图定位回放，或进入「单架次航迹档案」「机场与基地档案」</span>
      </div>

      <section class="adsb-panel">
        <div class="adsb-panel-head">
          <div class="adsb-panel-head-title">
            <h2>数据明细索引</h2>
            <div class="adsb-controls">
              <button type="button" class="adsb-button" :aria-pressed="directoryTab === 'flights'" @click="directoryTab = 'flights'">
                历史航迹架次 ({{ view.matchedFlights.length }})
              </button>
              <button type="button" class="adsb-button" :aria-pressed="directoryTab === 'airports'" @click="directoryTab = 'airports'">
                机场与军用基地 ({{ view.airportTargets.length }})
              </button>
            </div>
          </div>
          <span class="adsb-panel-sub">随顶部筛选条件实时同步</span>
        </div>

        <AdsbFlightTable
          v-if="directoryTab === 'flights'"
          :flights="view.matchedFlights"
          :selected="selectedFlightId"
          :offset="filter.tzOffset"
          allow-focus
          @select="locateFlightOnMap($event, true)"
        />
        <AdsbDirectory v-else :airports="view.airportTargets" />
      </section>
    </section>
  </div>
</template>

<style scoped>
.adsb-overview {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding-bottom: 18px;
}

.tier-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.metric-unit {
  font-size: 12px;
  font-weight: 400;
  color: var(--o-muted);
}

/* ---------- 通用搜索已生效标签条（对齐 UniversalSearchTags） ---------- */
.ust-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  padding: 6px 12px;
  border: 1px solid #1c3551;
  border-radius: 4px;
  background: rgba(11, 23, 38, 0.94);
}

.ust-label {
  font-size: 11.5px;
  color: #8b9cb0;
  white-space: nowrap;
}

.ust-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.ust-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 4px 2px 8px;
  border: 1px solid rgba(100, 184, 255, 0.42);
  border-radius: 3px;
  background: rgba(100, 184, 255, 0.14);
  color: #b8dcff;
  font-size: 11.5px;
  line-height: 1.4;
}

.ust-chip-text {
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ust-chip-text:hover {
  color: #ffffff;
  text-decoration: underline;
}

.ust-chip-del {
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #8abef0;
  cursor: pointer;
}

.ust-chip-del:hover {
  background: rgba(100, 184, 255, 0.24);
  color: #ffffff;
}

.ust-ops {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.ust-link {
  border: 0;
  padding: 0;
  background: transparent;
  color: #64b8ff;
  font-size: 11.5px;
  cursor: pointer;
}

.ust-link:hover {
  text-decoration: underline;
}

.ust-link.is-muted {
  color: #8b9cb0;
}

.ust-link.is-muted:hover {
  color: #e2ecf5;
}

/* ---------- 第 2 层主舞台（左地图 + 右抽屉） ---------- */
.theater-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(340px, 1fr);
  gap: 12px;
  align-items: stretch;
}

.map-card,
.drawer-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.overview-map {
  --adsb-map-height: 446px;
}

.focus-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 8px 13px;
  border-bottom: 1px solid rgba(102, 183, 255, 0.34);
  background: rgba(56, 152, 245, 0.12);
}

.focus-banner.is-zone {
  border-bottom-color: rgba(245, 158, 11, 0.38);
  background: rgba(245, 158, 11, 0.11);
}

.focus-banner.is-ew {
  border-bottom-color: rgba(239, 68, 68, 0.42);
  background: rgba(239, 68, 68, 0.13);
}

.focus-banner-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.focus-banner-info strong {
  font-size: 13px;
  color: #f2f7ff;
}

/* ---------- 右侧双专题抽屉 ---------- */
.drawer-tabs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  border-bottom: 1px solid var(--o-line);
  background: rgba(8, 19, 34, 0.72);
}

.drawer-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 41px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--o-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.drawer-tab:hover {
  color: #f2f7ff;
  background: rgba(102, 183, 255, 0.05);
}

.drawer-tab.is-active {
  color: var(--o-accent);
  font-weight: 600;
  border-bottom-color: var(--o-accent);
  background: rgba(56, 152, 245, 0.08);
}

.zone-sub-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding: 8px 11px;
  border-bottom: 1px solid var(--o-line);
  background: rgba(8, 19, 34, 0.48);
}

.zone-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 8px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: #081322;
  color: var(--o-muted);
  font-size: 11.5px;
  cursor: pointer;
}

.zone-chip:hover {
  border-color: var(--o-line-strong);
  color: #f2f7ff;
}

.zone-chip.is-active {
  border-color: rgba(102, 183, 255, 0.62);
  background: rgba(56, 152, 245, 0.18);
  color: #f2f7ff;
  font-weight: 600;
}

.z-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.drawer-list {
  display: flex;
  flex-direction: column;
  flex: 1;
  max-height: 586px;
  overflow-y: auto;
  scrollbar-width: thin;
}

.drawer-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 11px 13px;
  border-bottom: 1px solid var(--o-line);
  cursor: pointer;
  transition: background 0.14s ease;
}

.drawer-item:last-child {
  border-bottom: 0;
}

.drawer-item:hover {
  background: rgba(102, 183, 255, 0.06);
}

.drawer-item.is-selected {
  background: rgba(56, 152, 245, 0.14);
  box-shadow: inset 3px 0 0 var(--o-accent);
}

.di-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.di-title-wrap {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.di-title-wrap strong {
  font-size: 13px;
  color: #f2f7ff;
}

.di-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: 0 0 8px;
}

.di-cnt {
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}

.di-cnt.is-sky { color: #7ac4ff; }
.di-cnt.is-amber { color: #fcd34d; }
.di-cnt.is-danger { color: #fca5a5; }
.di-cnt.is-muted { color: #9db3cc; }

.di-name {
  font-size: 13px;
  font-weight: 600;
  color: #f2f7ff;
}

.di-desc {
  margin: 0;
  font-size: 11.5px;
  color: var(--o-muted);
  line-height: 1.48;
}

.di-mid,
.di-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.di-sub {
  font-size: 11.5px;
  color: var(--o-muted);
}

.di-waves {
  font-size: 11px;
  color: var(--o-dim);
}

.di-gap-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px;
  border: 1px solid var(--o-line);
  border-radius: 3px;
  background: #081322;
  font-size: 11px;
  color: #c5d4e4;
}

.di-arrow {
  color: var(--o-accent);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

/* ---------- 第 4 层统计 ---------- */
.rhythm-body,
.mix-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rhythm-note {
  margin: 0;
  font-size: 12px;
  color: var(--o-muted);
  line-height: 1.55;
}

.type-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.type-row {
  padding: 4px 6px;
  border-radius: 3px;
  cursor: pointer;
  transition: background 0.14s ease;
}

.type-row:hover {
  background: rgba(102, 183, 255, 0.08);
}

.type-row.is-picked {
  background: rgba(56, 152, 245, 0.16);
}

.type-row-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  margin-bottom: 4px;
  color: #dbe7f5;
}

.country-block {
  padding-top: 9px;
  border-top: 1px solid var(--o-line);
}

.country-title {
  font-size: 11.5px;
  color: var(--o-dim);
  margin-bottom: 7px;
}

.country-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

@media (max-width: 1220px) {
  .theater-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .drawer-list {
    max-height: 360px;
  }
}
</style>
