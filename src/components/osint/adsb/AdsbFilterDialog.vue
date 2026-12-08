<script setup>
import { computed, reactive, watch } from 'vue'
import { ElButton, ElDialog } from 'element-plus'
import {
  ALT_BAND_OPTIONS,
  COUNTRY_FILTER_OPTIONS,
  OD_STATE_OPTIONS,
  TYPE_CAT_META,
  TZ_OPTIONS,
} from '../../../osint/adsb/data.js'
import { computeGlobalView, shortWeekdays } from '../../../osint/adsb/model.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  filter: { type: Object, required: true },
})

const emit = defineEmits(['update:modelValue', 'apply'])

const allDays = [1, 2, 3, 4, 5, 6, 7]
const hours = Array.from({ length: 25 }, (_, h) => `${String(h).padStart(2, '0')}:00`)

const draft = reactive({
  keyword: '',
  days: [...allDays],
  startHr: 0,
  endHr: 24,
  tzOffset: 1,
  country: '',
  kind: '',
  typeCat: '',
  altBand: '',
  odState: '',
})

function syncFromProps() {
  draft.keyword = props.filter.keyword || ''
  draft.days = [...(props.filter.days || allDays)]
  draft.startHr = props.filter.startHr ?? 0
  draft.endHr = props.filter.endHr ?? 24
  draft.tzOffset = props.filter.tzOffset ?? 1
  draft.country = props.filter.country || ''
  draft.kind = props.filter.kind || ''
  draft.typeCat = props.filter.typeCat || ''
  draft.altBand = props.filter.altBand || ''
  draft.odState = props.filter.odState || ''
}

watch(() => props.modelValue, open => {
  if (open) syncFromProps()
}, { immediate: true })

watch(() => draft.startHr, val => {
  if (draft.endHr <= val) draft.endHr = Math.min(24, val + 1)
})
watch(() => draft.endHr, val => {
  if (draft.startHr >= val) draft.startHr = Math.max(0, val - 1)
})

const tzShort = computed(() => TZ_OPTIONS.find(t => t.offset === draft.tzOffset)?.short || 'UTC+1')

const preview = computed(() => {
  const res = computeGlobalView(draft)
  return { sorties: res.totalSorties, tracks: res.matchedFlights.length }
})

function toggleDay(day) {
  if (day === 0) {
    draft.days = [...allDays]
    return
  }
  if (draft.days.length === 7) {
    draft.days = [day]
    return
  }
  if (draft.days.includes(day)) {
    draft.days = draft.days.length === 1 ? [...allDays] : draft.days.filter(d => d !== day)
  } else {
    draft.days = [...draft.days, day].sort((a, b) => a - b)
  }
}

function handleClear() {
  draft.days = [...allDays]
  draft.startHr = 0
  draft.endHr = 24
  draft.tzOffset = 1
  draft.country = ''
  draft.kind = ''
  draft.typeCat = ''
  draft.altBand = ''
  draft.odState = ''
}

function handleConfirm() {
  emit('apply', {
    days: [...draft.days],
    startHr: draft.startHr,
    endHr: draft.endHr,
    tzOffset: draft.tzOffset,
    country: draft.country,
    kind: draft.kind,
    typeCat: draft.typeCat,
    altBand: draft.altBand,
    odState: draft.odState,
  })
  emit('update:modelValue', false)
}
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    title="多维空情条件筛选"
    width="min(760px, calc(100vw - 48px))"
    class="portal-dialog adsb-filter-dialog"
    align-center
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="afd-body">
      <!-- 分组 1：时空条件 -->
      <section class="afd-group">
        <div class="afd-group-title">时空范围</div>
        <div class="afd-grid">
          <div class="afd-item afd-span-12">
            <label>样本星期（支持多选组合核查周内规律）</label>
            <div class="afd-day-group">
              <button type="button" class="afd-day-btn" :class="{ 'is-on': draft.days.length === 7 }" @click="toggleDay(0)">全周</button>
              <button
                v-for="(ch, idx) in shortWeekdays"
                :key="ch"
                type="button"
                class="afd-day-btn"
                :class="{ 'is-on': draft.days.length < 7 && draft.days.includes(idx + 1), 'is-wknd': idx >= 5 }"
                @click="toggleDay(idx + 1)"
              >
                周{{ ch }}
              </button>
            </div>
          </div>

          <div class="afd-item afd-span-7">
            <label>每日活跃时段 ({{ tzShort }})</label>
            <div class="afd-hour-pair">
              <select v-model.number="draft.startHr">
                <option v-for="(h, idx) in hours.slice(0, -1)" :key="h" :value="idx" :disabled="idx >= draft.endHr">{{ h }}</option>
              </select>
              <span>至</span>
              <select v-model.number="draft.endHr">
                <option v-for="(h, idx) in hours.slice(1)" :key="h" :value="idx + 1" :disabled="idx + 1 <= draft.startHr">{{ h }}</option>
              </select>
            </div>
          </div>

          <div class="afd-item afd-span-5">
            <label>时间标准</label>
            <select v-model.number="draft.tzOffset">
              <option v-for="tz in TZ_OPTIONS" :key="tz.offset" :value="tz.offset">{{ tz.label }}</option>
            </select>
          </div>
        </div>
      </section>

      <!-- 分组 2：目标与航迹属性 -->
      <section class="afd-group">
        <div class="afd-group-title">目标与航迹属性</div>
        <div class="afd-grid">
          <div class="afd-item afd-span-4">
            <label>军民属性</label>
            <select v-model="draft.kind">
              <option value="">全部属性</option>
              <option value="mil">军用 / 政府特种</option>
              <option value="civ">民航商业航班</option>
            </select>
          </div>

          <div class="afd-item afd-span-4">
            <label>注册国家 / 地区</label>
            <select v-model="draft.country">
              <option v-for="opt in COUNTRY_FILTER_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-4">
            <label>巡航高度层</label>
            <select v-model="draft.altBand">
              <option v-for="opt in ALT_BAND_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>执飞机型谱系</label>
            <select v-model="draft.typeCat">
              <option value="">全部机型谱系</option>
              <option v-for="item in Object.values(TYPE_CAT_META)" :key="item.key" :value="item.key">{{ item.label }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>起降机场状态</label>
            <select v-model="draft.odState">
              <option v-for="opt in OD_STATE_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="afd-footer">
        <span class="afd-preview">
          当前条件预计命中 <strong class="afd-mono">{{ preview.sorties }}</strong> 架次（<strong class="afd-mono">{{ preview.tracks }}</strong> 组航迹样本）
        </span>
        <div class="afd-footer-ops">
          <ElButton size="small" @click="handleClear">清空条件</ElButton>
          <ElButton size="small" @click="emit('update:modelValue', false)">取消</ElButton>
          <ElButton size="small" type="primary" @click="handleConfirm">确定</ElButton>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.afd-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.afd-group {
  padding: 12px 14px 14px;
  border: 1px solid rgba(73, 139, 222, 0.24);
  border-radius: 4px;
  background: #0a1626;
}

.afd-group-title {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 10px;
  font-size: 12.5px;
  font-weight: 600;
  color: #cfe4fa;
}

.afd-group-title::before {
  content: '';
  width: 3px;
  height: 12px;
  border-radius: 1px;
  background: #66b7ff;
}

.afd-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 11px 12px;
  align-items: end;
}

.afd-span-4 { grid-column: span 4 / span 4; }
.afd-span-5 { grid-column: span 5 / span 5; }
.afd-span-6 { grid-column: span 6 / span 6; }
.afd-span-7 { grid-column: span 7 / span 7; }
.afd-span-12 { grid-column: span 12 / span 12; }

.afd-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.afd-item label {
  font-size: 12px;
  color: #9bb1ca;
}

.afd-item select {
  width: 100%;
  height: 32px;
  padding: 0 9px;
  border: 1px solid #2a4764;
  border-radius: 3px;
  background: #07111e;
  color: #eef6ff;
  font: inherit;
  font-size: 12.5px;
  outline: none;
}

.afd-item select:focus {
  border-color: #66b7ff;
}

.afd-day-group {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 4px;
  height: 32px;
  padding: 2px;
  border: 1px solid #2a4764;
  border-radius: 3px;
  background: #07111e;
}

.afd-day-btn {
  border: 0;
  border-radius: 2px;
  background: transparent;
  color: #9bb1ca;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.afd-day-btn:hover {
  color: #f2f7ff;
  background: rgba(102, 183, 255, 0.1);
}

.afd-day-btn.is-on {
  background: rgba(56, 152, 245, 0.28);
  color: #edf6ff;
  font-weight: 600;
}

.afd-day-btn.is-wknd.is-on {
  background: rgba(245, 158, 11, 0.28);
  color: #fde68a;
}

.afd-hour-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}

.afd-hour-pair span {
  font-size: 12px;
  color: #7f95ad;
}

.afd-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.afd-preview {
  font-size: 12px;
  color: #9bb1ca;
}

.afd-preview strong {
  color: #66b7ff;
  font-family: Consolas, monospace;
}

.afd-footer-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

@media (max-width: 640px) {
  .afd-span-4,
  .afd-span-5,
  .afd-span-6,
  .afd-span-7 {
    grid-column: span 12 / span 12;
  }
}
</style>
