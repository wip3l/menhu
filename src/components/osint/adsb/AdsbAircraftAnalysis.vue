<script setup>
import { computed } from 'vue'
import InlineEChart from '../../InlineEChart.vue'
import { aircraftSchedule, average, flightStats, hourly, hourLabels, waveLabels } from '../../../osint/adsb/analysis.js'
import { countChart, rankingChart } from '../../../osint/adsb/charts.js'
import { archiveUrl, airportCodes, countBy, formatClock, routeLabel, weekdays, weeklyCounts } from '../../../osint/adsb/model.js'

const props = defineProps({
  flights: { type: Array, required: true },
  lodging: { type: Object, default: null },
})
const stats = computed(() => props.flights.map(flightStats))
const charts = computed(() => {
  const list = props.flights
  const durations = stats.value.map(item => item.duration)
  const peaks = list.map(flight => flight.maxAltitude)
  function bins(values, limits) {
    return [...limits, Infinity].map((limit, index) => values.filter(value => value >= (limits[index - 1] ?? 0) && value < limit).length)
  }
  return [
    { title: '日内活动时段', subtitle: '按首个观测点分组', option: countChart(hourLabels, hourly(list.map(flight => flight.start))) },
    { title: '架次时长分布', subtitle: `平均 ${Math.round(average(durations))} 分钟`, option: countChart(['不足 1 小时', '1–2 小时', '2–3 小时', '3 小时以上'], bins(durations, [60, 120, 180])) },
    { title: '观测高度层分布', subtitle: '按各架次峰值分组 · 英尺', option: countChart(['不足 1 万', '1–2 万', '2–3 万', '3–4 万', '4 万以上'], bins(peaks, [10000, 20000, 30000, 40000])) },
    { title: '周内活动节律', subtitle: '同一样本可关联多个星期', option: countChart(weekdays, weeklyCounts(list)) },
  ]
})
const shape = computed(() => {
  const valid = stats.value.map(item => item.straightness).filter(value => value !== null)
  return {
    ratio: valid.length ? `${(average(valid) * 100).toFixed(1)}%` : '—',
    turns: stats.value.reduce((total, item) => total + item.turns, 0),
    climb: Math.max(0, ...stats.value.map(item => item.maxClimb)),
    phases: countChart(['爬升', '平飞', '下降'], ['爬升', '平飞', '下降'].map(key => stats.value.reduce((total, item) => total + item.phases[key], 0)), '采样航段'),
  }
})
const routes = computed(() => rankingChart(countBy(props.flights, routeLabel)))
const airports = computed(() => rankingChart(countBy(props.flights.flatMap(airportCodes), code => code)))
const schedule = computed(() => aircraftSchedule(props.flights))
</script>

<template>
  <section class="adsb-panel">
    <div class="adsb-panel-head"><h2>跨日驻地画像</h2><span>{{ lodging ? '原型过夜演示数据' : '现有航迹样本' }}</span></div>
    <dl class="adsb-stat-row">
      <div><dt>过夜主驻机场</dt><dd><a v-if="lodging" class="adsb-link" :href="archiveUrl('airport', lodging.airport)">{{ lodging.airport }}</a><template v-else>暂无过夜记录</template></dd></div>
      <div><dt>过夜占比</dt><dd>{{ lodging?.share || '—' }}</dd></div>
      <div><dt>驻地变化</dt><dd>{{ lodging?.change || '待连续观测' }}</dd></div>
    </dl>
    <p class="adsb-note">{{ lodging?.basis || '当前只有分散的空中航迹样本，缺少连续跨日停场记录。' }}</p>
  </section>

  <div class="adsb-two-col">
    <section class="adsb-panel"><div class="adsb-panel-head"><h2>有向航线排行</h2><span>按样本架次</span></div><InlineEChart :option="routes" :height="175" /></section>
    <section class="adsb-panel"><div class="adsb-panel-head"><h2>关联机场排行</h2><span>含计划和备降机场</span></div><InlineEChart :option="airports" :height="175" /></section>
    <section v-for="chart in charts" :key="chart.title" class="adsb-panel">
      <div class="adsb-panel-head"><h2>{{ chart.title }}</h2><span>{{ chart.subtitle }}</span></div><InlineEChart :option="chart.option" :height="175" />
    </section>
  </div>

  <section class="adsb-panel">
    <div class="adsb-panel-head"><h2>航迹形态与机动特征</h2><span>按航迹点计算</span></div>
    <dl class="adsb-stat-row">
      <div><dt>首末点直线距离 / 观测航程</dt><dd>{{ shape.ratio }}</dd></div>
      <div><dt>航向变化 ≥ 30° 的航段</dt><dd>{{ shape.turns }} 段</dd></div>
      <div><dt>最大观测爬升率</dt><dd>{{ shape.climb.toLocaleString('zh-CN') }} 英尺 / 分钟</dd></div>
    </dl>
    <InlineEChart :option="shape.phases" :height="158" />
  </section>

  <section class="adsb-panel">
    <div class="adsb-panel-head"><h2>航段与执飞规律矩阵</h2><span>有向航段 × 呼号 × 波次 · 协调世界时</span></div>
    <div v-if="schedule.length" class="adsb-table-scroll">
      <table class="adsb-table">
        <thead><tr><th scope="col">有向航段</th><th scope="col">呼号</th><th scope="col">波次</th><th scope="col">观测起点时刻</th><th scope="col">样本星期</th><th scope="col">去重样本</th><th scope="col">平均观测时长</th><th scope="col">代表架次</th></tr></thead>
        <tbody><tr v-for="row in schedule" :key="row.key">
          <td><span class="adsb-mono">{{ row.route }}</span><small class="adsb-cell-sub">{{ row.reverse ? '样本含反向航段' : '样本仅含此方向' }}</small></td>
          <td class="adsb-mono">{{ row.callsign }}</td><td>{{ waveLabels[row.period] }}</td>
          <td class="adsb-mono">{{ formatClock(row.start) }}{{ row.start === row.end ? '' : `–${formatClock(row.end)}` }}<small class="adsb-cell-sub">{{ row.count > 1 ? `时间跨度 ${row.end - row.start} 分钟` : '单条样本' }}</small></td>
          <td>{{ row.days.map(day => weekdays[day - 1]).join('、') }}</td><td>{{ row.count }}</td><td>{{ row.duration }} 分钟</td>
          <td><a class="adsb-link" :href="archiveUrl('flight', row.example.id)">{{ row.example.id }}</a></td>
        </tr></tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">暂无执飞样本</p>
  </section>
</template>
