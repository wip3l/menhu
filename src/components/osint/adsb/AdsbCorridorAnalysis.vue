<script setup>
import { computed } from 'vue'
import InlineEChart from '../../InlineEChart.vue'
import { aircraftDirectory, hourly, hourLabels, waveCounts, waveLabels } from '../../../osint/adsb/analysis.js'
import { countChart } from '../../../osint/adsb/charts.js'
import { archiveUrl, corridorById } from '../../../osint/adsb/model.js'

const props = defineProps({
  flights: { type: Array, required: true },
  id: { type: String, default: '' },
  offset: { type: Number, default: 0 },
})
const departureHour = computed(() => countChart(hourLabels, hourly(props.flights.map(flight => flight.start + props.offset * 60))))
const waves = computed(() => waveCounts(props.flights, props.offset))
const roster = computed(() => aircraftDirectory(props.flights).map(item => ({
  ...item, waves: waveCounts(props.flights.filter(flight => flight.aircraft === item.id), props.offset),
})))
</script>

<template>
  <section class="adsb-panel">
    <div class="adsb-panel-head"><h2>走廊排班与轮飞航空器</h2><span>{{ id ? corridorById[id].name : '全部走廊' }}</span></div>
    <template v-if="flights.length">
      <dl class="adsb-stat-row"><div v-for="(label, index) in waveLabels" :key="label"><dt>{{ label }}</dt><dd>{{ waves[index] }} 架次</dd></div></dl>
      <InlineEChart :option="departureHour" :height="165" />
      <div class="adsb-table-scroll adsb-table-limited">
        <table class="adsb-table">
          <thead><tr><th scope="col">机码 / 注册号</th><th scope="col">机型 / 航司</th><th scope="col">执飞呼号</th><th scope="col">早 / 午 / 晚</th><th scope="col">样本架次及占比</th><th scope="col">代表架次</th></tr></thead>
          <tbody><tr v-for="item in roster" :key="item.id">
            <td><a class="adsb-link adsb-mono" :href="archiveUrl('aircraft', item.id)">{{ item.id }}</a><small class="adsb-cell-sub">{{ item.registry }}</small></td>
            <td>{{ item.model }} · {{ item.operator }}</td><td>{{ item.callsigns.join('、') }}</td><td>{{ item.waves.join(' / ') }}</td>
            <td>{{ item.count }} 条 · {{ Math.round(item.count / flights.length * 100) }}%</td>
            <td><a class="adsb-link" :href="archiveUrl('flight', item.example.id)">{{ item.example.callsign }}</a></td>
          </tr></tbody>
        </table>
      </div>
    </template>
    <p v-else class="adsb-empty">暂无符合筛选条件的走廊架次</p>
  </section>
</template>
