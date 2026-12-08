<script setup>
import { computed, ref } from 'vue'
import { mdiAirplane, mdiAirport, mdiArrowLeft, mdiChartTimelineVariant, mdiChevronRight } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import InlineEChart from '../../InlineEChart.vue'
import AdsbTrackMap from './AdsbTrackMap.vue'
import AdsbFlightTable from './AdsbFlightTable.vue'
import AdsbAircraftAnalysis from './AdsbAircraftAnalysis.vue'
import AdsbAirportAnalysis from './AdsbAirportAnalysis.vue'
import { flightProfile } from '../../../osint/adsb/charts.js'
import { aircraftModels, airportEvents, average, effectiveRoute, flightStats, hourly, hourLabels, lodgingProfiles } from '../../../osint/adsb/analysis.js'
import { adsbHome, archiveUrl, aircraftById, airportById, airportCodes, countBy, flights, formatClock, routeLabel, sampleDate } from '../../../osint/adsb/model.js'

const props = defineProps({
  kind: { type: String, required: true },
  item: { type: Object, required: true },
  previousUrl: { type: String, default: adsbHome },
})
const emit = defineEmits(['back'])
const selectedId = ref('')
const mapPanel = ref(null)
const map = ref(null)
const chartMinute = ref(null)
const isFlight = computed(() => props.kind === 'flight')
const isAircraft = computed(() => props.kind === 'aircraft')
const category = computed(() => isFlight.value ? '单架次航迹档案' : isAircraft.value ? '航空器个体档案' : '机场档案')
const icon = computed(() => isFlight.value ? mdiChartTimelineVariant : isAircraft.value ? mdiAirplane : mdiAirport)
const title = computed(() => isFlight.value ? props.item.callsign : isAircraft.value ? `${props.item.model} · ${props.item.registry === '未收录' ? props.item.id : props.item.registry}` : props.item.name)

const relatedFlights = computed(() => {
  if (isFlight.value) return [props.item]
  return flights.filter(flight => isAircraft.value ? flight.aircraft === props.item.id : airportCodes(flight).includes(props.item.id))
})
const selected = computed(() => isFlight.value ? props.item : relatedFlights.value.find(flight => flight.id === selectedId.value) || null)
const lodging = computed(() => isAircraft.value ? lodgingProfiles[props.item.id] : null)
const typical = computed(() => isAircraft.value ? relatedFlights.value.find(flight => flight.id === lodging.value?.example) || relatedFlights.value[0] : null)
const airportRecords = computed(() => props.kind === 'airport' ? airportEvents(relatedFlights.value, props.item.id) : null)
const operations = computed(() => {
  const records = airportRecords.value
  return records ? [...records.departures, ...records.arrivals, ...records.alternates] : []
})
const links = computed(() => props.kind === 'airport' ? countBy(operations.value.flatMap(flight => {
  const [origin, destination] = effectiveRoute(flight)
  return [origin, destination].filter(code => code !== props.item.id && airportById[code])
}), code => code).map(([code, count]) => ({ airport: airportById[code], count })) : [])
const network = computed(() => props.kind === 'airport' ? { hub: props.item, links: links.value } : null)
const airports = computed(() => {
  const codes = isAircraft.value || isFlight.value ? relatedFlights.value.flatMap(airportCodes) : [props.item.id, ...relatedFlights.value.flatMap(airportCodes)]
  return [...new Set(codes)].map(id => airportById[id])
})

const details = computed(() => {
  const item = props.item
  if (isAircraft.value) {
    const [manufacturer, category] = aircraftModels[item.model] || ['未收录', '民航样例']
    return [['航空器机码', item.id], ['注册号', item.registry], ['机型 / 制造商', `${item.model} · ${manufacturer}`], ['国家 / 地区', item.country], ['运营航司', item.operator], ['航空器类别', category]]
  }
  if (isFlight.value) return [
    ['架次编号', item.id],
    ['执飞呼号', item.callsign],
    ['所属航空器', `${item.aircraft} · ${aircraftById[item.aircraft].model}`, archiveUrl('aircraft', item.aircraft)],
    ['起飞机场', airportById[item.origin]?.name || '未收录', airportById[item.origin] && archiveUrl('airport', item.origin)],
    ['计划目的机场', airportById[item.destination]?.name || '未收录', airportById[item.destination] && archiveUrl('airport', item.destination)],
    ...(item.alternate ? [['备降机场', airportById[item.alternate].name, archiveUrl('airport', item.alternate)]] : []),
    ['样例日期', sampleDate(item)],
    ['观测时段', `${formatClock(item.start)}–${formatClock(item.end)}`],
    ['起讫机场记录', item.origin && item.destination ? (item.alternate ? '起讫已收录 · 含备降' : '起讫已收录') : '部分未收录'],
    ['最高观测高度', `${item.maxAltitude.toLocaleString('zh-CN')} 英尺`],
    ['轨迹点数', `${item.points.length} 个`],
  ]
  return [['机场四字码', item.id], ['三字码', item.iata], ['国家 / 地区', item.country], ['经度', `${item.coords[0]}°`], ['纬度', `${item.coords[1]}°`]]
})

const stats = computed(() => isFlight.value ? flightStats(props.item) : null)
const profile = computed(() => isFlight.value ? flightProfile(props.item, chartMinute.value ?? props.item.start) : null)
const routeCounts = computed(() => countBy(relatedFlights.value, routeLabel))
const airportCounts = computed(() => countBy(relatedFlights.value.flatMap(airportCodes), code => code))
const aircraftCounts = computed(() => countBy(relatedFlights.value, flight => flight.aircraft))
const metrics = computed(() => {
  if (isFlight.value) return [
    ['观测时长', `${stats.value.duration} 分钟`],
    ['观测航程', `${stats.value.distance.toLocaleString('zh-CN')} 公里`, '沿样本航迹累计'],
    ['平均地速', `${stats.value.speed} 节`, '按相邻观测时间间隔加权'],
    ['峰值地速', `${stats.value.peakSpeed} 节`],
  ]
  if (isAircraft.value) {
    const altitudes = relatedFlights.value.flatMap(flight => flight.points.filter(point => point.altitude >= 25000).map(point => point.altitude))
    return [
      ['累计执飞样本', `${relatedFlights.value.length} 架次`],
      ['主驻机场', lodging.value?.airport || '待观测', lodging.value && `跨夜占比 ${lodging.value.share}`, lodging.value && archiveUrl('airport', lodging.value.airport)],
      ['核心航线', routeCounts.value[0]?.[0] || '—', routeCounts.value.length ? `${routeCounts.value[0][1]} 条样本，同频时取首条` : ''],
      ['典型高空观测', altitudes.length ? `${Math.round(average(altitudes)).toLocaleString('zh-CN')} 英尺` : '—', '统计 25,000 英尺及以上的采样点'],
    ]
  }
  const { departures, arrivals, alternates } = airportRecords.value
  const counts = hourly([...departures.map(flight => flight.start), ...arrivals.map(flight => flight.end), ...alternates.map(flight => flight.end)])
  const peak = Math.max(...counts)
  return [
    ['关联起降', `${operations.value.length} 条`, `离港 ${departures.length} · 到达 ${arrivals.length} · 备降 ${alternates.length}`],
    ['独立航空器', `${new Set(operations.value.map(flight => flight.aircraft)).size} 架`],
    ['主要通航方向', links.value[0]?.airport.id || '—', links.value[0]?.airport.name, links.value[0] && archiveUrl('airport', links.value[0].airport.id)],
    ['峰值波次', peak ? counts.map((count, index) => count === peak ? hourLabels[index] : '').filter(Boolean).join('、') : '—', peak ? `每小时 ${peak} 条 · 协调世界时` : ''],
  ]
})

function selectFlight(id, revealMap = false) {
  selectedId.value = id
  if (revealMap) mapPanel.value?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

function focusPoint(point) {
  map.value?.seek(point.minute)
  mapPanel.value?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}
</script>

<template>
  <article class="adsb-archive">
    <nav class="archive-crumb" aria-label="档案导航">
      <a class="adsb-button" :href="previousUrl" @click="emit('back', $event)"><IconGlyph :path="mdiArrowLeft" :size="17" />返回上一视图</a>
      <span>开源航迹</span><IconGlyph :path="mdiChevronRight" :size="15" /><span aria-current="page">{{ category }}</span>
    </nav>
    <header class="adsb-hero">
      <div class="adsb-heading">
        <span class="adsb-emblem"><IconGlyph :path="icon" :size="27" /></span>
        <div><h1>{{ title }}</h1><p>{{ category }} · <span class="adsb-mono">{{ item.id }}</span></p></div>
      </div>
      <div class="adsb-controls">
        <a class="adsb-button" :href="adsbHome" title="保留全局筛选和航迹焦点">返回全局分析</a>
        <a v-if="lodging" class="adsb-button" :href="archiveUrl('airport', lodging.airport)"><IconGlyph :path="mdiAirport" :size="16" />主驻机场 {{ lodging.airport }}</a>
        <a v-if="typical" class="adsb-button" :href="archiveUrl('flight', typical.id)"><IconGlyph :path="mdiChartTimelineVariant" :size="16" />典型架次 {{ typical.id }}</a>
      </div>
    </header>

    <dl class="adsb-metrics archive-metrics">
      <div v-for="[label, value, note, href] in metrics" :key="label" class="adsb-metric">
        <dt>{{ label }}</dt>
        <dd><a v-if="href" class="adsb-link" :href="href">{{ value }}</a><template v-else>{{ value }}</template></dd>
        <small v-if="note" class="adsb-cell-sub">{{ note }}</small>
      </div>
    </dl>

    <div class="archive-map-layout">
      <section class="adsb-panel">
        <div class="adsb-panel-head"><h2>基本信息</h2><span>本地演示样本</span></div>
        <dl class="archive-facts">
          <div v-for="[label, value, href] in details" :key="label"><dt>{{ label }}</dt><dd><a v-if="href" class="adsb-link" :href="href">{{ value }}</a><template v-else>{{ value }}</template></dd></div>
        </dl>
        <template v-if="!isFlight">
          <div class="adsb-panel-head archive-secondary"><h2>{{ isAircraft ? '关联机场' : '关联航空器' }}</h2></div>
          <div class="adsb-roster">
            <a v-for="[id, count] in isAircraft ? airportCounts : aircraftCounts" :key="id" :href="archiveUrl(isAircraft ? 'airport' : 'aircraft', id)">
              <strong class="adsb-mono">{{ id }}</strong><span>{{ isAircraft ? airportById[id].name : aircraftById[id].model }}</span><small>{{ count }} 架次</small>
            </a>
          </div>
        </template>
      </section>
      <section ref="mapPanel" class="adsb-panel">
        <div class="adsb-panel-head"><h2>{{ isFlight ? '历史航迹回放' : isAircraft ? '空间航迹与关联机场' : '机场对外通航网络' }}</h2><span>{{ network ? '虚线表示样本机场关联' : '协调世界时' }}</span></div>
        <AdsbTrackMap ref="map" :flights="relatedFlights" :airports="airports" :selected="selected" :network="network" :show-endpoints="isFlight" @select="selectFlight" @seek="chartMinute = $event" />
      </section>
    </div>

    <template v-if="isFlight">
      <section class="adsb-panel"><div class="adsb-panel-head"><h2>高度与地速变化</h2><span>协调世界时</span></div><InlineEChart :option="profile" :height="250" /></section>
      <section class="adsb-panel">
        <div class="adsb-panel-head"><h2>航程关键阶段节点</h2><span>按观测点和高度变化划分</span></div>
        <div class="adsb-table-scroll">
          <table class="adsb-table">
            <thead><tr><th scope="col">节点类别</th><th scope="col">观测时间</th><th scope="col">经度 / 纬度</th><th scope="col">高度 / 地速</th><th scope="col">阶段说明</th><th scope="col">操作</th></tr></thead>
            <tbody><tr v-for="{ point, type, label } in stats.nodes" :key="`${point.minute}-${type}`">
              <td>{{ type }}</td><td class="adsb-mono">{{ formatClock(point.minute) }}</td><td class="adsb-mono">{{ point.coords.map(value => value.toFixed(4)).join(' / ') }}</td>
              <td>{{ point.altitude.toLocaleString('zh-CN') }} 英尺 / {{ point.speed }} 节</td><td>{{ label }}</td>
              <td><button type="button" class="adsb-link" @click="focusPoint(point)">定位节点</button></td>
            </tr></tbody>
          </table>
        </div>
      </section>
      <section class="adsb-panel">
        <div class="adsb-panel-head"><h2>轨迹记录</h2><span>{{ item.points.length }} 个观测点</span></div>
        <div class="adsb-table-scroll">
          <table class="adsb-table">
            <thead><tr><th scope="col">观测时间</th><th scope="col">经度</th><th scope="col">纬度</th><th scope="col">高度（英尺）</th><th scope="col">地速（节）</th><th scope="col">航向（度）</th></tr></thead>
            <tbody><tr v-for="(point, index) in item.points" :key="index" class="adsb-mono"><td>{{ formatClock(point.minute) }}</td><td>{{ point.coords[0].toFixed(4) }}</td><td>{{ point.coords[1].toFixed(4) }}</td><td>{{ point.altitude }}</td><td>{{ point.speed }}</td><td>{{ point.heading }}</td></tr></tbody>
          </table>
        </div>
      </section>
    </template>

    <template v-else>
      <AdsbAircraftAnalysis v-if="isAircraft" :flights="relatedFlights" :lodging="lodging" />
      <AdsbAirportAnalysis v-else :airport="item" :flights="relatedFlights" :links="links" />
      <section class="adsb-panel">
        <div class="adsb-panel-head"><h2>{{ isAircraft ? '历史执飞架次' : '关联架次' }}</h2><span>{{ relatedFlights.length }} 条记录</span></div>
        <AdsbFlightTable :flights="relatedFlights" :selected="selected?.id" allow-focus @select="selectFlight($event, true)" />
      </section>
    </template>
  </article>
</template>

<style scoped>
.adsb-archive { display: grid; align-content: start; gap: 12px; }
.archive-crumb { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; color: var(--o-muted); }
.archive-crumb .adsb-button { margin-right: 4px; }
.archive-map-layout { display: grid; grid-template-columns: minmax(215px, 290px) minmax(0, 1fr); gap: 12px; }
.archive-facts { display: grid; gap: 0; margin: 0; padding: 0 12px 8px; }
.archive-facts > div { display: grid; grid-template-columns: minmax(75px, .85fr) minmax(0, 1fr); gap: 8px; padding: 9px 0; border-top: 1px solid var(--o-line); }
.archive-facts dt { color: var(--o-muted); }
.archive-facts dd { margin: 0; overflow-wrap: anywhere; }
.archive-metrics { margin: 0; }
.archive-metrics .adsb-metric { display: grid; align-content: start; gap: 4px; }
.archive-metrics dd { margin: 0; color: var(--o-text); font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
@media (max-width: 800px) { .archive-map-layout { grid-template-columns: minmax(0, 1fr); } }
</style>
