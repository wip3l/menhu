<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { mdiAirplane, mdiAirport, mdiChartTimelineVariant, mdiMagnify, mdiRadar, mdiRefresh, mdiRoutes } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import InlineEChart from '../../InlineEChart.vue'
import AdsbTrackMap from './AdsbTrackMap.vue'
import AdsbFlightTable from './AdsbFlightTable.vue'
import AdsbDirectory from './AdsbDirectory.vue'
import AdsbCorridorAnalysis from './AdsbCorridorAnalysis.vue'
import { aircraft } from '../../../osint/adsb/data.js'
import { altitudeBands, archiveUrl, aircraftById, airportById, airportCodes, corridorById, countBy, filterFlights, formatClock, weekdays, weeklyCounts } from '../../../osint/adsb/model.js'
import { average, issueLabels, observations } from '../../../osint/adsb/analysis.js'
import { rankingChart, seriesChart } from '../../../osint/adsb/charts.js'

const allDays = weekdays.map((_, index) => index + 1)
const defaults = { keyword: '', days: allDays, country: '', model: '', band: '', operation: '', start: 0, end: 24, offset: 0 }
const filter = reactive({ ...defaults })
const countries = [...new Set(aircraft.map(item => item.country))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
const models = [...new Set(aircraft.map(item => item.model))].sort()
const hours = Array.from({ length: 25 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`)
const activeCorridor = ref('')
const selectedId = ref('')
const mapPanel = ref(null)
const map = ref(null)
const isolate = ref(false)
const activeIssue = ref('')
const issueId = ref('')

const results = computed(() => filterFlights(filter))
const corridorRows = computed(() => countBy(results.value.filter(flight => flight.corridor), flight => flight.corridor))
const mapFlights = computed(() => activeCorridor.value ? results.value.filter(flight => flight.corridor === activeCorridor.value) : results.value)
const selectedFlight = computed(() => mapFlights.value.find(flight => flight.id === selectedId.value) || mapFlights.value[0] || null)
const aircraftRows = computed(() => countBy(mapFlights.value, flight => flight.aircraft))
const airportRows = computed(() => countBy(mapFlights.value.flatMap(airportCodes), code => code))
const relatedAirports = computed(() => airportRows.value.map(([id]) => airportById[id]))
const deviations = computed(() => mapFlights.value.filter(flight => flight.alternate))
const corridorFlights = computed(() => mapFlights.value.filter(flight => flight.corridor))
const issues = computed(() => observations(mapFlights.value))
const issueCounts = computed(() => Object.fromEntries(countBy(issues.value, issue => issue.type)))
const filteredIssues = computed(() => issues.value.filter(issue => !activeIssue.value || issue.type === activeIssue.value))
const selectedIssue = computed(() => filteredIssues.value.find(issue => issue.id === issueId.value) || null)
const visibleTracks = computed(() => isolate.value && selectedIssue.value ? [selectedIssue.value.flight] : mapFlights.value)
const visibleAirports = computed(() => isolate.value && selectedIssue.value ? airportCodes(selectedIssue.value.flight).map(code => airportById[code]) : relatedAirports.value)
const daily = computed(() => weeklyCounts(mapFlights.value, filter.offset, filter.start, filter.end))
const baseline = computed(() => average(filter.days.map(day => daily.value[day - 1])))
const dayComparison = computed(() => {
  const included = filter.days.map(day => [day, daily.value[day - 1]])
  const working = included.filter(([day]) => day <= 5).map(([, count]) => count)
  const weekend = included.filter(([day]) => day > 5).map(([, count]) => count)
  return [working, weekend].map(counts => counts.length ? average(counts).toFixed(1) : '—')
})
const rhythm = computed(() => seriesChart(weekdays, [
  { name: '工作日', data: daily.value.map((value, index) => index < 5 && filter.days.includes(index + 1) ? value : null) },
  { name: '周末', data: daily.value.map((value, index) => index >= 5 && filter.days.includes(index + 1) ? value : null) },
], { baseline: baseline.value }))
const modelMix = computed(() => countBy(mapFlights.value, flight => aircraftById[flight.aircraft].model).slice(0, 6))
const countryMix = computed(() => countBy(aircraftRows.value.map(([id]) => aircraftById[id]), item => item.country).slice(0, 5))
const mix = computed(() => rankingChart(modelMix.value))
const countryRanking = computed(() => rankingChart(countryMix.value, '独立航空器'))
const metrics = computed(() => [
  { label: '航迹样本', value: mapFlights.value.length, icon: mdiChartTimelineVariant, note: `周内日均 ${baseline.value.toFixed(1)}` },
  { label: '航空器', value: aircraftRows.value.length, icon: mdiAirplane, note: `${new Set(mapFlights.value.map(flight => flight.callsign)).size} 个呼号` },
  { label: '关联机场', value: airportRows.value.length, icon: mdiAirport },
  { label: '航线走廊', value: activeCorridor.value ? 1 : corridorRows.value.length, icon: mdiRoutes },
  { label: '专题记录', value: issues.value.length, icon: mdiRadar, note: `${Object.keys(issueCounts.value).length} 类观测` },
])

watch(results, () => {
  if (!corridorRows.value.some(([id]) => id === activeCorridor.value)) activeCorridor.value = ''
  if (!mapFlights.value.some(flight => flight.id === selectedId.value)) selectedId.value = ''
})
watch(filteredIssues, list => {
  if (!list.some(issue => issue.id === issueId.value)) issueId.value = ''
})
watch(selectedIssue, issue => { if (!issue) isolate.value = false })

function selectFlight(id, revealMap = false) {
  if (selectedIssue.value?.flight.id !== id) issueId.value = ''
  selectedId.value = id
  if (revealMap) mapPanel.value?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

function chooseCorridor(id) {
  activeCorridor.value = id
  if (!mapFlights.value.some(flight => flight.id === selectedId.value)) selectedId.value = ''
}

function resetFilters() {
  Object.assign(filter, defaults, { days: [...allDays] })
  chooseCorridor('')
  selectedId.value = ''
  activeIssue.value = ''
  issueId.value = ''
}

function toggleDay(day) {
  if (filter.days.includes(day)) {
    if (filter.days.length > 1) filter.days = filter.days.filter(value => value !== day)
  } else filter.days = [...filter.days, day].sort()
}

async function focusIssue(issue, point = issue.points[0], revealMap = true) {
  issueId.value = issue.id
  selectFlight(issue.flight.id, revealMap)
  await nextTick()
  map.value?.seek(point.minute)
}
</script>

<template>
  <div class="adsb-overview">
    <div class="adsb-metrics overview-metrics">
      <div v-for="metric in metrics" :key="metric.label" class="adsb-metric">
        <span class="adsb-emblem"><IconGlyph :path="metric.icon" :size="20" /></span>
        <span>{{ metric.label }}<strong>{{ metric.value }}</strong><small v-if="metric.note" class="adsb-cell-sub">{{ metric.note }}</small></span>
      </div>
    </div>

    <div class="adsb-map-layout">
      <aside class="adsb-panel map-sidebar" aria-label="筛选与航线走廊">
        <div class="adsb-panel-head"><h2>筛选条件</h2><button type="button" class="adsb-button" title="重置筛选" aria-label="重置筛选" @click="resetFilters"><IconGlyph :path="mdiRefresh" :size="17" /></button></div>
        <div class="adsb-filters">
          <label class="filter-wide"><span>检索航迹</span><span class="adsb-search"><IconGlyph :path="mdiMagnify" :size="17" /><input v-model="filter.keyword" type="search" placeholder="呼号、机码、注册号或机场" /></span></label>
          <div class="filter-wide filter-group"><span>样本星期 · 支持多选</span><div class="adsb-controls">
            <button v-for="(day, index) in weekdays" :key="day" type="button" class="adsb-button" :aria-pressed="filter.days.includes(index + 1)" @click="toggleDay(index + 1)">{{ day }}</button>
          </div></div>
          <label>国家 / 地区<select v-model="filter.country"><option value="">全部</option><option v-for="value in countries" :key="value">{{ value }}</option></select></label>
          <label>机型<select v-model="filter.model"><option value="">全部</option><option v-for="value in models" :key="value">{{ value }}</option></select></label>
          <label>时间标准<select v-model.number="filter.offset"><option :value="0">协调世界时</option><option :value="8">北京时间</option><option :value="1">协调世界时 +1</option></select></label>
          <label>起始时刻<select v-model.number="filter.start"><option v-for="(hour, index) in hours.slice(0, -1)" :key="hour" :value="index" :disabled="index >= filter.end">{{ hour }}</option></select></label>
          <label>结束时刻<select v-model.number="filter.end"><option v-for="(hour, index) in hours.slice(1)" :key="hour" :value="index + 1" :disabled="index + 1 <= filter.start">{{ hour }}</option></select></label>
          <label>最高观测高度<select v-model="filter.band"><option value="">全部</option><option v-for="(label, value) in altitudeBands" :key="value" :value="value">{{ label }}</option></select></label>
          <label class="filter-wide">起降机场状态<select v-model="filter.operation"><option value="">全部</option><option value="complete">常规起讫记录</option><option value="alternate">含备降记录</option></select></label>
        </div>
        <div class="adsb-panel-head corridor-head"><h2>航线走廊</h2><button v-if="activeCorridor" class="adsb-link" type="button" @click="chooseCorridor('')">显示全部</button></div>
        <div v-if="corridorRows.length" class="corridor-list">
          <button v-for="[id, count] in corridorRows" :key="id" type="button" :aria-pressed="activeCorridor === id" @click="chooseCorridor(activeCorridor === id ? '' : id)">
            <i :style="{ background: corridorById[id].color }" /><span>{{ corridorById[id].name }}</span><strong>{{ count }}</strong>
          </button>
        </div>
        <p v-else class="adsb-empty">暂无匹配走廊</p>
      </aside>

      <section ref="mapPanel" class="adsb-panel map-panel">
        <div class="adsb-panel-head"><h2>历史航迹分布与回放</h2>
          <button v-if="selectedIssue" class="adsb-button" type="button" :aria-pressed="isolate" @click="isolate = !isolate">{{ isolate ? '恢复全图' : '聚焦专题航迹' }}</button>
          <span v-else>{{ activeCorridor ? corridorById[activeCorridor].name : '全部可见航迹' }}</span>
        </div>
        <AdsbTrackMap ref="map" class="overview-track-map" :flights="visibleTracks" :airports="visibleAirports" :selected="selectedFlight" :offset="filter.offset"
          :evidence="selectedIssue?.points" :evidence-label="selectedIssue ? issueLabels[selectedIssue.type] : ''" allow-multi @select="selectFlight" />
      </section>
    </div>

    <div class="adsb-two-col">
      <section class="adsb-panel"><div class="adsb-panel-head"><h2>周内活动节律</h2><span>同一样本可关联多个星期</span></div>
        <dl class="adsb-stat-row"><div><dt>日均基线</dt><dd>{{ baseline.toFixed(1) }}</dd></div><div><dt>工作日日均</dt><dd>{{ dayComparison[0] }}</dd></div><div><dt>周末日均</dt><dd>{{ dayComparison[1] }}</dd></div></dl>
        <InlineEChart :option="rhythm" :height="180" />
      </section>
      <section class="adsb-panel"><div class="adsb-panel-head"><h2>机型与注册国家分布</h2></div>
        <div v-if="modelMix.length" class="adsb-chart-pair">
          <div><h3>机型前六 · 样本架次</h3><InlineEChart :option="mix" :height="195" /></div>
          <div><h3>注册国家前五 · 独立航空器</h3><InlineEChart :option="countryRanking" :height="195" /></div>
        </div>
        <p v-else class="adsb-empty">暂无机型与注册国家数据</p>
      </section>
    </div>

    <AdsbCorridorAnalysis :flights="corridorFlights" :id="activeCorridor" :offset="filter.offset" />

    <section class="adsb-panel">
      <div class="adsb-panel-head"><h2>空域专题与异常复盘</h2><span>民航样例 · 按观测点复核</span></div>
      <div class="adsb-section-controls adsb-controls">
        <button type="button" class="adsb-button" :aria-pressed="!activeIssue" @click="activeIssue = ''">全部 {{ issues.length }}</button>
        <button v-for="(label, type) in issueLabels" :key="type" type="button" class="adsb-button" :aria-pressed="activeIssue === type" @click="activeIssue = type">{{ label }} {{ issueCounts[type] || 0 }}</button>
      </div>
      <div v-if="filteredIssues.length" class="adsb-table-scroll adsb-table-limited">
        <table class="adsb-table">
          <thead><tr><th scope="col">专题 / 航段</th><th scope="col">关联架次</th><th scope="col">观测时间</th><th scope="col">观测说明</th><th scope="col">证据</th></tr></thead>
          <tbody><tr v-for="issue in filteredIssues" :key="issue.id" :class="{ 'is-current': issue.id === issueId }">
            <td>{{ issueLabels[issue.type] }}<small class="adsb-cell-sub">{{ issue.region }}</small></td>
            <td><a class="adsb-link" :href="archiveUrl('flight', issue.flight.id)">{{ issue.flight.callsign }}</a><small class="adsb-cell-sub"><a class="adsb-link" :href="archiveUrl('aircraft', issue.flight.aircraft)">{{ issue.flight.aircraft }}</a> · {{ aircraftById[issue.flight.aircraft].model }}</small></td>
            <td class="adsb-mono">{{ formatClock(issue.points[0].minute + filter.offset * 60) }}–{{ formatClock(issue.points.at(-1).minute + filter.offset * 60) }}</td>
            <td class="adsb-wrap">{{ issue.note }}</td><td><button class="adsb-link" type="button" @click="focusIssue(issue, issue.points[0], false)">查看证据</button></td>
          </tr></tbody>
        </table>
      </div>
      <p v-else class="adsb-empty">当前筛选范围内暂无专题记录</p>
      <template v-if="selectedIssue">
        <div class="adsb-panel-head archive-secondary"><h2>{{ selectedIssue.flight.callsign }} · 证据航迹点</h2><button class="adsb-link" type="button" @click="focusIssue(selectedIssue)">显示在地图上</button></div>
        <dl class="adsb-stat-row">
          <div><dt>专题类型</dt><dd>{{ issueLabels[selectedIssue.type] }}</dd></div>
          <div><dt>观测跨度</dt><dd>{{ selectedIssue.points.at(-1).minute - selectedIssue.points[0].minute }} 分钟</dd></div>
          <div><dt>证据记录</dt><dd>{{ selectedIssue.points.length }} 点</dd></div>
        </dl>
        <div class="adsb-table-scroll">
          <table class="adsb-table">
            <thead><tr><th scope="col">时间</th><th scope="col">经度 / 纬度</th><th scope="col">高度（英尺）</th><th scope="col">地速（节）</th><th scope="col">航向（度）</th><th scope="col">操作</th></tr></thead>
            <tbody><tr v-for="(point, index) in selectedIssue.points" :key="index">
              <td class="adsb-mono">{{ formatClock(point.minute + filter.offset * 60) }}</td><td class="adsb-mono">{{ point.coords.map(value => value.toFixed(4)).join(' / ') }}</td>
              <td>{{ point.altitude.toLocaleString('zh-CN') }}</td><td>{{ point.speed }}</td><td>{{ point.heading }}</td>
              <td><button type="button" class="adsb-link" @click="focusIssue(selectedIssue, point)">定位观测点</button></td>
            </tr></tbody>
          </table>
        </div>
      </template>
    </section>

    <section class="adsb-panel">
      <div class="adsb-panel-head"><h2>航班架次</h2><span>{{ mapFlights.length }} 条记录</span></div>
      <AdsbFlightTable :flights="mapFlights" :selected="selectedFlight?.id" :offset="filter.offset" allow-focus @select="selectFlight($event, true)" />
    </section>

    <section v-if="deviations.length" class="adsb-panel">
      <div class="adsb-panel-head"><h2>航线偏离记录</h2><span>{{ deviations.length }} 条备降样本</span></div>
      <AdsbFlightTable :flights="deviations" :selected="selectedFlight?.id" :offset="filter.offset" allow-focus @select="selectFlight($event, true)" />
    </section>

    <AdsbDirectory :flights="mapFlights" />
  </div>
</template>

<style scoped>
.adsb-overview { display: grid; align-content: start; gap: 12px; }
.adsb-map-layout { display: grid; grid-template-columns: minmax(212px, 255px) minmax(0, 1fr); align-items: stretch; gap: 12px; }
.map-sidebar { align-self: stretch; }
.adsb-filters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; padding: 0 12px 12px; }
.adsb-filters label { display: grid; gap: 4px; color: var(--o-muted); }
.filter-group { display: grid; gap: 5px; color: var(--o-muted); }
.overview-metrics { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.adsb-filters :is(select, input) { width: 100%; min-width: 0; }
.filter-wide { grid-column: 1 / -1; }
.adsb-search { position: relative; display: block; }
.adsb-search svg { position: absolute; top: 7px; left: 8px; pointer-events: none; }
.adsb-search input[type='search'] { padding-left: 29px; }
.corridor-head { border-top: 1px solid var(--o-line); }
.corridor-list { display: grid; gap: 4px; padding: 0 10px 10px; }
.corridor-list button { display: flex; align-items: center; gap: 7px; min-height: 31px; padding: 5px 7px; border: 1px solid transparent; border-radius: 3px; background: #102138; text-align: left; cursor: pointer; }
.corridor-list button:is(:hover, [aria-pressed='true']) { border-color: var(--o-line-strong); background: #183353; }
.corridor-list i { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; }
.corridor-list span { flex: 1; }
.corridor-list strong { color: var(--o-accent); font: 600 13px Consolas, monospace; }
.map-panel { display: flex; flex-direction: column; scroll-margin-top: 2px; }
.overview-track-map { display: flex; flex: 1; flex-direction: column; --adsb-map-height: clamp(440px, 72vh, 800px); }
@media (max-width: 840px) {
  .adsb-map-layout { grid-template-columns: minmax(0, 1fr); }
  .overview-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .overview-track-map { --adsb-map-height: clamp(360px, 62vh, 620px); }
  .corridor-list { grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr)); }
}
</style>
