<script setup>
import { computed, ref, watch } from 'vue'
import { mdiChevronLeft, mdiChevronRight } from '@mdi/js'
import IconGlyph from '../../IconGlyph.vue'
import { COUNTRY_NAME_MAP } from '../../../osint/adsb/data.js'
import { NATURE_META } from '../../../osint/adsb/analysis.js'
import { archiveUrl } from '../../../osint/adsb/model.js'

const props = defineProps({
  airports: { type: Array, required: true },
  pageSize: { type: Number, default: 8 },
})

const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(props.airports.length / props.pageSize)))
const rows = computed(() => props.airports.slice((page.value - 1) * props.pageSize, page.value * props.pageSize))

watch(() => [props.airports.length, props.pageSize], () => {
  if (page.value > pageCount.value) page.value = 1
})

function natureOf(nature) {
  return NATURE_META[nature] || NATURE_META.CIVIL
}
</script>

<template>
  <div>
    <div v-if="rows.length" class="adsb-table-scroll">
      <table class="adsb-table">
        <thead>
          <tr>
            <th>四字码 / 三字码</th>
            <th>机场 / 基地名称</th>
            <th>国家 / 地区</th>
            <th>军民属性定性</th>
            <th>功能定位</th>
            <th>窗口关联起降</th>
            <th>关联航空器</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ap in rows" :key="ap.id">
            <td class="adsb-mono">
              <a
                class="adsb-ap-chip"
                :class="{ 'is-mil': ap.nature === 'MILITARY' }"
                :href="archiveUrl('airport', ap.id)"
              >
                ↗ {{ ap.id }}
              </a>
              <span style="margin-left:5px;color:var(--o-dim);">{{ ap.iata }}</span>
            </td>
            <td style="font-weight:600;color:#f2f7ff;">{{ ap.name }}</td>
            <td>{{ COUNTRY_NAME_MAP[ap.country] || ap.country }}</td>
            <td>
              <span class="adsb-badge" :class="`adsb-badge--${natureOf(ap.nature).tone}`">
                {{ natureOf(ap.nature).short }}
              </span>
            </td>
            <td class="adsb-wrap" style="color:var(--o-muted);">{{ ap.role }}</td>
            <td class="adsb-mono" style="font-weight:600;color:#f2f7ff;">{{ ap.opsCnt }} 架次</td>
            <td class="adsb-mono" style="color:#5fe3cb;">{{ ap.uniqueAc }} 架</td>
            <td>
              <a class="adsb-button is-primary" :href="archiveUrl('airport', ap.id)">基地档案 →</a>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="adsb-empty">当前筛选条件下暂无关联机场或基地</p>

    <div v-if="pageCount > 1" class="adsb-pagination">
      <span>共 <strong class="adsb-mono" style="color:#f2f7ff;">{{ airports.length }}</strong> 座关联机场与军用基地</span>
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
