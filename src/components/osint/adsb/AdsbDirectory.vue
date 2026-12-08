<script setup>
import { computed, ref, watch } from 'vue'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import { aircraftDirectory, airportDirectory } from '../../../osint/adsb/analysis.js'
import { archiveUrl } from '../../../osint/adsb/model.js'

const props = defineProps({ flights: { type: Array, required: true } })
const kind = ref('aircraft')
const page = ref(1)
const pageSize = 6
const aircraft = computed(() => aircraftDirectory(props.flights))
const airports = computed(() => airportDirectory(props.flights))
const directory = computed(() => kind.value === 'aircraft' ? aircraft.value : airports.value)
const pageCount = computed(() => Math.max(1, Math.ceil(directory.value.length / pageSize)))
const rows = computed(() => directory.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([kind, () => props.flights], () => { page.value = 1 })
</script>

<template>
  <section class="adsb-panel">
    <div class="adsb-panel-head">
      <h2>航空器与机场名录</h2>
      <div class="adsb-controls" aria-label="名录类型">
        <button type="button" class="adsb-button" :aria-pressed="kind === 'aircraft'" @click="kind = 'aircraft'">航空器 {{ aircraft.length }}</button>
        <button type="button" class="adsb-button" :aria-pressed="kind === 'airport'" @click="kind = 'airport'">机场 {{ airports.length }}</button>
      </div>
    </div>
    <div v-if="rows.length" class="adsb-table-scroll">
      <table v-if="kind === 'aircraft'" class="adsb-table">
        <thead><tr><th scope="col">机码 / 注册号</th><th scope="col">机型 / 类别</th><th scope="col">注册国家 / 地区</th><th scope="col">运营航司</th><th scope="col">呼号</th><th scope="col">关联机场</th><th scope="col">样本架次</th></tr></thead>
        <tbody><tr v-for="item in rows" :key="item.id">
          <td><a class="adsb-link adsb-mono" :href="archiveUrl('aircraft', item.id)">{{ item.id }}</a><small class="adsb-cell-sub">{{ item.registry }}</small></td>
          <td>{{ item.model }}<small class="adsb-cell-sub">民航样例</small></td><td>{{ item.country }}</td><td>{{ item.operator }}</td>
          <td>{{ item.callsigns.join('、') }}</td>
          <td><div class="adsb-controls"><a v-for="code in item.airports" :key="code" class="adsb-link adsb-mono" :href="archiveUrl('airport', code)">{{ code }}</a></div></td>
          <td>{{ item.count }} · <a class="adsb-link" :href="archiveUrl('flight', item.example.id)">代表架次</a></td>
        </tr></tbody>
      </table>
      <table v-else class="adsb-table">
        <thead><tr><th scope="col">四字码 / 三字码</th><th scope="col">机场名称</th><th scope="col">国家 / 地区</th><th scope="col">样本用途</th><th scope="col">离港 / 到达 / 备降</th><th scope="col">改降记录</th><th scope="col">独立航空器</th><th scope="col">样本架次</th></tr></thead>
        <tbody><tr v-for="item in rows" :key="item.id">
          <td class="adsb-mono">{{ item.id }} / {{ item.iata }}</td>
          <td><a class="adsb-link" :href="archiveUrl('airport', item.id)">{{ item.name }}</a></td><td>{{ item.country }}</td><td>民航关联机场</td>
          <td>{{ item.departures }} / {{ item.arrivals }} / {{ item.alternates }}</td><td>{{ item.replaced }}</td><td>{{ item.aircraftCount }}</td>
          <td>{{ item.count }} · <a class="adsb-link" :href="archiveUrl('flight', item.example.id)">代表架次</a></td>
        </tr></tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">暂无符合筛选条件的档案</p>
    <div v-if="pageCount > 1" class="adsb-pagination">
      <span>共 {{ directory.length }} 条</span>
      <button type="button" class="adsb-button" aria-label="名录上一页" :disabled="page <= 1" @click="page--"><IconGlyph :path="mdiChevronLeft" :size="17" /></button>
      <span>{{ page }} / {{ pageCount }} 页</span>
      <button type="button" class="adsb-button" aria-label="名录下一页" :disabled="page >= pageCount" @click="page++"><IconGlyph :path="mdiChevronRight" :size="17" /></button>
    </div>
  </section>
</template>
