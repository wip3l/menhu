<script setup>
import { computed, ref, watch } from 'vue'
import { mdiChevronLeft, mdiChevronRight, mdiCrosshairsGps } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import { archiveUrl, airportById, formatClock, sampleDate } from '../../../osint/adsb/model.js'

const props = defineProps({
  flights: { type: Array, required: true },
  selected: { type: String, default: '' },
  offset: { type: Number, default: 0 },
  allowFocus: Boolean,
})
const emit = defineEmits(['select'])
const page = ref(1)
const pageSize = 8
const pageCount = computed(() => Math.max(1, Math.ceil(props.flights.length / pageSize)))
const entries = computed(() => props.flights.slice((page.value - 1) * pageSize, page.value * pageSize))
watch(() => props.flights, () => { page.value = 1 })
</script>

<template>
  <div>
    <div v-if="entries.length" class="adsb-table-scroll">
      <table class="adsb-table">
        <thead><tr><th scope="col">呼号 / 架次编号</th><th scope="col">航空器</th><th scope="col">起飞机场</th><th scope="col">目的机场</th><th scope="col">观测时段</th><th scope="col">持续时长</th><th scope="col">峰值高度</th><th scope="col">操作</th></tr></thead>
        <tbody>
          <tr v-for="flight in entries" :key="flight.id" :class="{ 'is-current': flight.id === selected }">
            <td><strong class="adsb-mono">{{ flight.callsign }}</strong><small class="adsb-cell-sub">{{ flight.id }}</small></td>
            <td><a class="adsb-link adsb-mono" :href="archiveUrl('aircraft', flight.aircraft)">{{ flight.aircraft }}</a></td>
            <td><a v-if="airportById[flight.origin]" class="adsb-link adsb-mono" :href="archiveUrl('airport', flight.origin)">{{ flight.origin }}</a><span v-else>—</span></td>
            <td>
              <a v-if="airportById[flight.destination]" class="adsb-link adsb-mono" :href="archiveUrl('airport', flight.destination)">{{ flight.destination }}</a><span v-else>—</span>
              <small v-if="flight.alternate" class="adsb-cell-sub">备降 <a class="adsb-link adsb-mono" :href="archiveUrl('airport', flight.alternate)">{{ flight.alternate }}</a></small>
            </td>
            <td class="adsb-mono">{{ formatClock(flight.start + offset * 60) }}–{{ formatClock(flight.end + offset * 60) }}<small class="adsb-cell-sub">样例日期 {{ sampleDate(flight) }}</small></td>
            <td>{{ flight.end - flight.start }} 分钟</td>
            <td>{{ flight.maxAltitude.toLocaleString('zh-CN') }} 英尺</td>
            <td><div class="adsb-row-actions">
              <button v-if="allowFocus" type="button" class="adsb-link" :aria-pressed="flight.id === selected" @click="emit('select', flight.id)"><IconGlyph :path="mdiCrosshairsGps" :size="15" />定位</button>
              <a class="adsb-link" :href="archiveUrl('flight', flight.id)">架次档案</a>
            </div></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">暂无符合条件的架次</p>
    <div v-if="pageCount > 1" class="adsb-pagination">
      <span>共 {{ flights.length }} 条</span>
      <button type="button" class="adsb-button" aria-label="上一页" :disabled="page <= 1" @click="page--"><IconGlyph :path="mdiChevronLeft" :size="17" /></button>
      <span>{{ page }} / {{ pageCount }} 页</span>
      <button type="button" class="adsb-button" aria-label="下一页" :disabled="page >= pageCount" @click="page++"><IconGlyph :path="mdiChevronRight" :size="17" /></button>
    </div>
  </div>
</template>
