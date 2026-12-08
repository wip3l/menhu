<script setup>
import { computed, ref } from 'vue'
import InlineEChart from '../../InlineEChart.vue'
import { aircraftDirectory, airportEvents, groupBy, hourly, hourLabels } from '../../../osint/adsb/analysis.js'
import { countChart, rankingChart, seriesChart } from '../../../osint/adsb/charts.js'
import { aircraftById, archiveUrl, countBy, weekdays, weeklyCounts } from '../../../osint/adsb/model.js'

const props = defineProps({
  airport: { type: Object, required: true },
  flights: { type: Array, required: true },
  links: { type: Array, required: true },
})
const records = computed(() => airportEvents(props.flights, props.airport.id))
const operations = computed(() => [...records.value.departures, ...records.value.arrivals, ...records.value.alternates])
const daily = computed(() => seriesChart(hourLabels, [
  { name: '离港样本', data: hourly(records.value.departures.map(flight => flight.start)) },
  { name: '到达样本', data: hourly(records.value.arrivals.map(flight => flight.end)) },
  { name: '备降样本', data: hourly(records.value.alternates.map(flight => flight.end)) },
]))
const weekly = computed(() => countChart(weekdays, weeklyCounts(props.flights)))
const operators = computed(() => groupBy(operations.value, flight => aircraftById[flight.aircraft].operator).map(([name, entries]) => ({
  name, count: entries.length,
  models: [...new Set(entries.map(flight => aircraftById[flight.aircraft].model))],
  countries: [...new Set(entries.map(flight => aircraftById[flight.aircraft].country))],
  departures: entries.filter(flight => flight.origin === props.airport.id).length,
  alternate: entries.filter(flight => flight.alternate === props.airport.id).length,
})))
const operatorChart = computed(() => rankingChart(operators.value.map(item => [item.name, item.count]), '关联起降样本'))
const modelChart = computed(() => rankingChart(countBy(operations.value, flight => aircraftById[flight.aircraft].model), '关联起降样本'))
const countryChart = computed(() => {
  const totals = new Map()
  for (const { airport, count } of props.links) totals.set(airport.country, (totals.get(airport.country) ?? 0) + count)
  return rankingChart([...totals].sort((a, b) => b[1] - a[1]), '通航样本')
})
const frequent = ref(true)
const fleet = computed(() => aircraftDirectory(operations.value).filter(item => frequent.value ? item.count >= 2 : item.count === 1))
</script>

<template>
  <div class="adsb-two-col">
    <section class="adsb-panel">
      <div class="adsb-panel-head"><h2>机场运行属性与数据依据</h2><span>民航关联样本</span></div>
      <dl class="adsb-stat-row">
        <div><dt>民航样本</dt><dd>{{ operations.length }} 条</dd></div>
        <div><dt>备降关联</dt><dd>{{ records.alternates.length }} 条</dd></div>
        <div><dt>原计划到达后改降</dt><dd>{{ records.replaced.length }} 条</dd></div>
      </dl>
      <p class="adsb-note">运行属性按样本的运营航司与关联角色展示，机场用途待独立资料核实。</p>
    </section>
    <section class="adsb-panel">
      <div class="adsb-panel-head"><h2>对外通航国别结构</h2><span>按通航样本架次</span></div>
      <InlineEChart v-if="links.length" :option="countryChart" :height="165" /><p v-else class="adsb-empty">暂无关联航线</p>
    </section>
  </div>
  <section class="adsb-panel">
    <div class="adsb-panel-head"><h2>航空公司与机队构成</h2><span>按关联起降样本统计</span></div>
    <div v-if="operators.length" class="adsb-table-scroll">
      <table class="adsb-table">
        <thead><tr><th scope="col">运营航司</th><th scope="col">样本机型</th><th scope="col">航空器注册国</th><th scope="col">关联起降占比</th><th scope="col">运行角色</th></tr></thead>
        <tbody><tr v-for="item in operators" :key="item.name">
          <td>{{ item.name }}</td><td>{{ item.models.join('、') }}</td><td>{{ item.countries.join('、') }}</td>
          <td>{{ item.count }} 条 · {{ Math.round(item.count / operations.length * 100) }}%</td>
          <td>离港 {{ item.departures }} · 到达 {{ item.count - item.departures - item.alternate }} · 备降 {{ item.alternate }}</td>
        </tr></tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">暂无关联起降样本</p>
  </section>
  <div class="adsb-two-col">
    <section class="adsb-panel"><div class="adsb-panel-head"><h2>日内进离港波次</h2><span>按航迹首末点分组 · 协调世界时</span></div><InlineEChart :option="daily" :height="195" /></section>
    <section class="adsb-panel"><div class="adsb-panel-head"><h2>周内活动节律</h2><span>含所有关联样本</span></div><InlineEChart :option="weekly" :height="195" /></section>
    <section class="adsb-panel"><div class="adsb-panel-head"><h2>运营方集中度</h2></div><InlineEChart :option="operatorChart" :height="178" /></section>
    <section class="adsb-panel"><div class="adsb-panel-head"><h2>起降航空器机型分布</h2></div><InlineEChart :option="modelChart" :height="178" /></section>
  </div>
  <div class="adsb-two-col">
    <section class="adsb-panel">
      <div class="adsb-panel-head"><h2>对外通航机场排行</h2><span>备降按记录中的备降机场关联</span></div>
      <div v-if="links.length" class="adsb-roster">
        <a v-for="{ airport: station, count } in links" :key="station.id" :href="archiveUrl('airport', station.id)">
          <strong class="adsb-mono">{{ station.id }}</strong><span>{{ station.name }} · {{ station.country }}</span><small>{{ count }} 条</small>
        </a>
      </div>
      <p v-else class="adsb-empty">暂无通航样本</p>
    </section>
    <section class="adsb-panel">
      <div class="adsb-panel-head"><h2>航空器访客频次</h2>
        <div class="adsb-controls">
          <button type="button" class="adsb-button" :aria-pressed="frequent" @click="frequent = true">高频</button>
          <button type="button" class="adsb-button" :aria-pressed="!frequent" @click="frequent = false">低频</button>
        </div>
      </div>
      <div v-if="fleet.length" class="adsb-table-scroll adsb-table-limited">
        <table class="adsb-table">
          <thead><tr><th scope="col">机码 / 注册号</th><th scope="col">机型 / 航司</th><th scope="col">样本</th><th scope="col">代表架次</th></tr></thead>
          <tbody><tr v-for="item in fleet" :key="item.id">
            <td><a class="adsb-link adsb-mono" :href="archiveUrl('aircraft', item.id)">{{ item.id }}</a><small class="adsb-cell-sub">{{ item.registry }}</small></td>
            <td>{{ item.model }}<small class="adsb-cell-sub">{{ item.operator }}</small></td><td>{{ item.count }} 条</td>
            <td><a class="adsb-link" :href="archiveUrl('flight', item.example.id)">{{ item.example.callsign }}</a></td>
          </tr></tbody>
        </table>
      </div>
      <p v-else class="adsb-empty">{{ frequent ? '暂无关联起降两次及以上的航空器' : '暂无仅关联起降一次的航空器' }}</p>
    </section>
  </div>
</template>
