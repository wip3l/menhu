<script setup>
import { computed, ref, watch } from 'vue'
import { mdiChevronLeft, mdiChevronRight, mdiCrosshairsGps } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import { airportById, archiveUrl, formatClock, shortWeekdays } from '../../../osint/adsb/model.js'
import { formatDuration } from '../../../osint/adsb/analysis.js'

const props = defineProps({
  flights: { type: Array, required: true },
  selected: { type: String, default: '' },
  offset: { type: Number, default: 1 },
  allowFocus: Boolean,
  pageSize: { type: Number, default: 8 },
})

const emit = defineEmits(['select'])

const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(props.flights.length / props.pageSize)))
const rows = computed(() => props.flights.slice((page.value - 1) * props.pageSize, page.value * props.pageSize))

watch(() => [props.flights.length, props.pageSize], () => {
  if (page.value > pageCount.value) page.value = 1
})

function isMilAp(code) {
  return airportById[code]?.nature === 'MILITARY'
}
</script>

<template>
  <div>
    <div v-if="rows.length" class="adsb-table-scroll">
      <table class="adsb-table">
        <thead>
          <tr>
            <th>呼号 / 架次编号</th>
            <th>航空器与机型</th>
            <th>军民属性 / 运营方</th>
            <th>起降场站</th>
            <th>观测时段与周内规律</th>
            <th>时长 / 峰值高度</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="flight in rows"
            :key="flight.id"
            class="is-clickable"
            :class="{ 'is-current': flight.id === selected }"
            @click="allowFocus ? emit('select', flight.id) : null"
          >
            <td>
              <strong class="adsb-mono" style="color:#f2f7ff;">{{ flight.callsign }}</strong>
              <small class="adsb-cell-sub adsb-mono">#{{ flight.id }}</small>
            </td>
            <td>
              <a class="adsb-link adsb-mono" style="font-weight:700;" :href="archiveUrl('aircraft', flight.hex)" @click.stop>{{ flight.hex }}</a>
              <span class="adsb-mono" style="color:var(--o-muted);margin-left:5px;">{{ flight.acType }}</span>
              <small class="adsb-cell-sub">{{ flight.reg }} · {{ flight.countryName }}</small>
            </td>
            <td>
              <span class="adsb-badge" :class="flight.mil ? 'adsb-badge--amber' : 'adsb-badge--sky'">
                {{ flight.mil ? '军用/特种' : '民航商业' }}
              </span>
              <small class="adsb-cell-sub">{{ flight.operator }}</small>
            </td>
            <td>
              <a
                v-if="flight.origin && airportById[flight.origin]"
                class="adsb-ap-chip"
                :class="{ 'is-mil': isMilAp(flight.origin) }"
                :href="archiveUrl('airport', flight.origin)"
                @click.stop
              >
                {{ flight.origin }}
              </a>
              <span v-else class="adsb-ap-muted">空域</span>
              <span style="margin:0 4px;color:var(--o-dim);">→</span>
              <a
                v-if="flight.destination && airportById[flight.destination]"
                class="adsb-ap-chip"
                :class="{ 'is-mil': isMilAp(flight.destination) }"
                :href="archiveUrl('airport', flight.destination)"
                @click.stop
              >
                {{ flight.destination }}
              </a>
              <span v-else class="adsb-ap-muted">任务空域</span>
            </td>
            <td>
              <div class="time-wk-cell">
                <span class="adsb-mono">{{ formatClock(flight.start, offset) }}–{{ formatClock(flight.end, offset) }}</span>
                <div class="adsb-wk-strip">
                  <span
                    v-for="(ch, idx) in shortWeekdays"
                    :key="ch"
                    class="adsb-wk-dot"
                    :class="{ on: flight.days.includes(idx + 1), wknd: idx >= 5 }"
                  >
                    {{ ch }}
                  </span>
                </div>
              </div>
            </td>
            <td class="adsb-mono">
              <span>{{ formatDuration(flight.duration) }}</span>
              <small class="adsb-cell-sub">{{ flight.maxAltitude.toLocaleString('zh-CN') }} ft</small>
            </td>
            <td>
              <div class="adsb-row-actions">
                <button
                  v-if="allowFocus"
                  type="button"
                  class="adsb-button"
                  :aria-pressed="flight.id === selected"
                  @click.stop="emit('select', flight.id)"
                >
                  <IconGlyph :path="mdiCrosshairsGps" :size="14" />地图定位
                </button>
                <a class="adsb-button is-primary" :href="archiveUrl('flight', flight.id)" @click.stop>
                  架次档案 →
                </a>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">当前筛选条件下暂无符合要求的航迹架次</p>

    <div v-if="pageCount > 1" class="adsb-pagination">
      <span>共 <strong class="adsb-mono" style="color:#f2f7ff;">{{ flights.length }}</strong> 条航迹架次</span>
      <div class="adsb-controls">
        <button type="button" class="adsb-button" :disabled="page <= 1" @click="page--">
          <IconGlyph :path="mdiChevronLeft" :size="16" />上一页
        </button>
        <span class="adsb-mono">{{ page }} / {{ pageCount }} 页</span>
        <button type="button" class="adsb-button" :disabled="page >= pageCount" @click="page++">
          下一页<IconGlyph :path="mdiChevronRight" :size="16" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.time-wk-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
</style>
