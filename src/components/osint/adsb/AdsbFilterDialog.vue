<script setup>
import { computed, reactive, watch } from 'vue'
import { ElDialog } from 'element-plus'
import {
  AIRCRAFT_COUNTRIES,
  AIRPORT_COUNTRIES,
  AIRPORTS_LIST,
  ALT_BAND_OPTIONS,
  DEFAULT_DATE_RANGE,
  PRESET_ZONES,
  ROUTE_OPTIONS,
  SHAPE_META,
  TYPECAT_META,
  TZ_OPTIONS,
  WEEK_ZH,
  buildViewGroups,
  findMatchingFlights,
  parseHHMM,
  tzShortLabel,
} from '../../../osint/adsb/queryEngine.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  filter: { type: Object, required: true },
  globalTz: { type: Number, default: 1 },
  savedZones: { type: Array, default: () => [] },
  activeZone: { type: Object, default: null },
})

const emit = defineEmits(['update:modelValue', 'apply'])

const draft = reactive({
  zoneId: '',
  tzOffset: 1,
  dateStart: DEFAULT_DATE_RANGE.start,
  dateEnd: DEFAULT_DATE_RANGE.end,
  timeStart: '00:00',
  timeEnd: '23:59',
  kind: '',
  keyword: '',
  route: '',
  origin: '',
  destination: '',
  originCountry: '',
  destinationCountry: '',
  aircraftCountry: '',
  typeCat: '',
  shape: '',
  altBand: '',
  days: [],
})

function syncFromProps() {
  draft.zoneId = props.filter.zoneId || ''
  draft.tzOffset = props.globalTz ?? 1
  draft.dateStart = props.filter.dateStart || DEFAULT_DATE_RANGE.start
  draft.dateEnd = props.filter.dateEnd || DEFAULT_DATE_RANGE.end
  draft.timeStart = props.filter.timeStart || '00:00'
  draft.timeEnd = props.filter.timeEnd || '23:59'
  draft.kind = props.filter.kind || ''
  draft.keyword = props.filter.keyword || ''
  draft.route = props.filter.route || ''
  draft.origin = props.filter.origin || ''
  draft.destination = props.filter.destination || ''
  draft.originCountry = props.filter.originCountry || ''
  draft.destinationCountry = props.filter.destinationCountry || ''
  draft.aircraftCountry = props.filter.aircraftCountry || ''
  draft.typeCat = props.filter.typeCat || ''
  draft.shape = props.filter.shape || ''
  draft.altBand = props.filter.altBand || ''
  draft.days = [...(props.filter.days || [])]
}

watch(() => props.modelValue, (open) => {
  if (open) syncFromProps()
}, { immediate: true })

const tzText = computed(() => tzShortLabel(draft.tzOffset))
const dateOrderError = computed(() => draft.dateStart > draft.dateEnd)
const isMidnightSpan = computed(() => parseHHMM(draft.timeStart) > parseHHMM(draft.timeEnd))

const allZonePool = computed(() => {
  const list = [...PRESET_ZONES, ...props.savedZones]
  if (props.activeZone && !list.some(z => z.id === props.activeZone.id)) {
    list.push(props.activeZone)
  }
  return list
})

const draftZone = computed(() => (draft.zoneId ? (allZonePool.value.find(z => z.id === draft.zoneId) || null) : null))

const preview = computed(() => {
  if (dateOrderError.value) return { flights: 0, groups: 0, aircraft: 0 }
  const rows = findMatchingFlights(draft, draftZone.value ? draftZone.value.box : null, draft.tzOffset)
  const crGroups = buildViewGroups(rows, 'callroute')
  const acGroups = buildViewGroups(rows, 'icao')
  return { flights: rows.length, groups: crGroups.length, aircraft: acGroups.length }
})

function toggleDay(dayIdx) {
  if (draft.days.includes(dayIdx)) {
    draft.days = draft.days.filter(d => d !== dayIdx)
  } else {
    draft.days = [...draft.days, dayIdx].sort((a, b) => a - b)
  }
}

function handleClear() {
  draft.zoneId = ''
  draft.tzOffset = 1
  draft.dateStart = DEFAULT_DATE_RANGE.start
  draft.dateEnd = DEFAULT_DATE_RANGE.end
  draft.timeStart = '00:00'
  draft.timeEnd = '23:59'
  draft.kind = ''
  draft.route = ''
  draft.origin = ''
  draft.destination = ''
  draft.originCountry = ''
  draft.destinationCountry = ''
  draft.aircraftCountry = ''
  draft.typeCat = ''
  draft.shape = ''
  draft.altBand = ''
  draft.days = []
}

function handleConfirm() {
  if (dateOrderError.value) return
  emit('apply', {
    zoneId: draft.zoneId,
    zoneObj: draftZone.value,
    tzOffset: draft.tzOffset,
    dateStart: draft.dateStart,
    dateEnd: draft.dateEnd,
    timeStart: draft.timeStart,
    timeEnd: draft.timeEnd,
    kind: draft.kind,
    route: draft.route,
    origin: draft.origin,
    destination: draft.destination,
    originCountry: draft.originCountry,
    destinationCountry: draft.destinationCountry,
    aircraftCountry: draft.aircraftCountry,
    typeCat: draft.typeCat,
    shape: draft.shape,
    altBand: draft.altBand,
    days: [...draft.days],
  })
  emit('update:modelValue', false)
}
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    title="区域时空与多维空情条件筛选"
    width="min(820px, calc(100vw - 36px))"
    class="portal-dialog adsb-filter-dialog"
    align-center
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="afd-body">
      <!-- 分组 1：空域与时间范围 -->
      <section class="afd-group">
        <div class="afd-group-head">
          <div class="afd-group-title">空域与时间范围</div>
          <div class="afd-group-tags">
            <span class="afd-tz-pill">{{ tzText }}</span>
            <span v-if="isMidnightSpan" class="afd-midnight-pill">跨午夜连续时段</span>
          </div>
        </div>

        <div class="afd-grid">
          <div class="afd-item afd-span-6">
            <label>查询区域</label>
            <select v-model="draft.zoneId">
              <option value="">全部区域（全图空域）</option>
              <optgroup label="预设重点空域">
                <option v-for="z in PRESET_ZONES" :key="z.id" :value="z.id">{{ z.name }}</option>
              </optgroup>
              <optgroup v-if="savedZones.length" label="我收藏的区域">
                <option v-for="z in savedZones" :key="z.id" :value="z.id">{{ z.name }}</option>
              </optgroup>
              <option
                v-if="activeZone && !PRESET_ZONES.some(z => z.id === activeZone.id) && !savedZones.some(z => z.id === activeZone.id)"
                :value="activeZone.id"
              >{{ activeZone.name }}（当前手绘）</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>时间标准（全页时间、星期与统计统一对齐）</label>
            <select v-model.number="draft.tzOffset">
              <option v-for="tz in TZ_OPTIONS" :key="tz.value" :value="tz.value">{{ tz.label }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-3">
            <label>开始日期</label>
            <input v-model="draft.dateStart" type="date" required class="afd-mono" />
          </div>

          <div class="afd-item afd-span-3">
            <label>结束日期</label>
            <input v-model="draft.dateEnd" type="date" required class="afd-mono" />
          </div>

          <div class="afd-item afd-span-3">
            <label>每日开始时间</label>
            <input v-model="draft.timeStart" type="time" required class="afd-mono" />
          </div>

          <div class="afd-item afd-span-3">
            <label>每日结束时间</label>
            <input v-model="draft.timeEnd" type="time" required class="afd-mono" />
          </div>

          <div class="afd-item afd-span-12">
            <div class="afd-wk-label-row">
              <label>星期筛选（可多选，留空查全部）</label>
              <div class="afd-wk-quick">
                <button type="button" class="afd-mini-btn" @click="draft.days = [0, 1, 2, 3, 4]">工作日</button>
                <button type="button" class="afd-mini-btn" @click="draft.days = [5, 6]">周末</button>
                <button type="button" class="afd-mini-btn" @click="draft.days = []">全不选</button>
              </div>
            </div>
            <div class="afd-day-group">
              <button
                v-for="(w, idx) in WEEK_ZH"
                :key="w"
                type="button"
                class="afd-day-btn"
                :class="{ 'is-on': draft.days.includes(idx), 'is-wknd': idx >= 5 }"
                @click="toggleDay(idx)"
              >{{ w }}</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 分组 2：航线与起降场站 -->
      <section class="afd-group">
        <div class="afd-group-head">
          <div class="afd-group-title">航线与起降场站</div>
          <span class="afd-sub-tip">起飞/落地国家取自机场档案，区域筛选按实测航迹穿越时刻裁剪</span>
        </div>

        <div class="afd-grid">
          <div class="afd-item afd-span-4">
            <label>航线</label>
            <select v-model="draft.route">
              <option value="">全部航线</option>
              <option v-for="rt in ROUTE_OPTIONS" :key="rt" :value="rt">{{ rt }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-4">
            <label>起飞机场</label>
            <select v-model="draft.origin">
              <option value="">全部</option>
              <option v-for="ap in AIRPORTS_LIST" :key="ap.code" :value="ap.code">{{ ap.code }} · {{ ap.name }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-4">
            <label>落地机场</label>
            <select v-model="draft.destination">
              <option value="">全部</option>
              <option v-for="ap in AIRPORTS_LIST" :key="ap.code" :value="ap.code">{{ ap.code }} · {{ ap.name }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>起飞国家</label>
            <select v-model="draft.originCountry">
              <option value="">全部</option>
              <option v-for="c in AIRPORT_COUNTRIES" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>落地国家</label>
            <select v-model="draft.destinationCountry">
              <option value="">全部</option>
              <option v-for="c in AIRPORT_COUNTRIES" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
        </div>
      </section>

      <!-- 分组 3：航空器与轨迹特征 -->
      <section class="afd-group">
        <div class="afd-group-head">
          <div class="afd-group-title">航空器属性与轨迹特征</div>
          <span class="afd-sub-tip">飞机归属国取自航空器登记档案</span>
        </div>

        <div class="afd-grid">
          <div class="afd-item afd-span-4">
            <label>目标性质</label>
            <select v-model="draft.kind">
              <option value="">全部（民航 + 军特）</option>
              <option value="mil">军用 / 政府特种</option>
              <option value="civ">民航商业航班</option>
            </select>
          </div>

          <div class="afd-item afd-span-4">
            <label>飞机归属国</label>
            <select v-model="draft.aircraftCountry">
              <option value="">全部</option>
              <option v-for="c in AIRCRAFT_COUNTRIES" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-4">
            <label>机型</label>
            <select v-model="draft.typeCat">
              <option value="">全部</option>
              <option v-for="t in Object.values(TYPECAT_META)" :key="t.key" :value="t.key">{{ t.label }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>轨迹形态 <em class="afd-opt-tag">(备选)</em></label>
            <select v-model="draft.shape">
              <option value="">全部</option>
              <option v-for="s in Object.values(SHAPE_META)" :key="s.key" :value="s.key">{{ s.label }}</option>
            </select>
          </div>

          <div class="afd-item afd-span-6">
            <label>高度层 <em class="afd-opt-tag">(备选)</em></label>
            <select v-model="draft.altBand">
              <option v-for="a in ALT_BAND_OPTIONS" :key="a.value" :value="a.value">{{ a.label }}</option>
            </select>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="afd-footer">
        <span v-if="dateOrderError" class="afd-err">开始日期不能晚于结束日期，请调整后再确认。</span>
        <span v-else class="afd-preview">
          当前条件预计命中 <strong class="afd-mono">{{ preview.flights }}</strong> 次飞行
          （<strong class="afd-mono">{{ preview.groups }}</strong> 条呼号+航线 ·
          <strong class="afd-mono">{{ preview.aircraft }}</strong> 架独立航空器）
        </span>

        <div class="afd-footer-ops">
          <button type="button" class="afd-btn" @click="handleClear">清空条件</button>
          <button type="button" class="afd-btn" @click="emit('update:modelValue', false)">取消</button>
          <button type="button" class="afd-btn is-primary" :disabled="dateOrderError" @click="handleConfirm">确定查询</button>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.afd-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.afd-group {
  padding: 11px 13px 13px;
  border: 1px solid rgba(73, 139, 222, 0.24);
  border-radius: 4px;
  background: #0a1626;
}

.afd-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.afd-group-title {
  display: flex;
  align-items: center;
  gap: 7px;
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

.afd-group-tags {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.afd-tz-pill {
  padding: 1px 7px;
  border: 1px solid rgba(102, 183, 255, 0.32);
  border-radius: 3px;
  background: rgba(56, 152, 245, 0.12);
  color: #82d3ff;
  font-size: 11px;
  font-family: Consolas, monospace;
}

.afd-midnight-pill {
  padding: 1px 7px;
  border: 1px solid rgba(165, 180, 252, 0.45);
  border-radius: 3px;
  background: rgba(99, 102, 241, 0.22);
  color: #c7d2fe;
  font-size: 11px;
  font-weight: 600;
}

.afd-sub-tip {
  font-size: 11px;
  color: #7c93ad;
}

.afd-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 10px 11px;
  align-items: end;
}

.afd-span-2 { grid-column: span 2 / span 2; }
.afd-span-3 { grid-column: span 3 / span 3; }
.afd-span-4 { grid-column: span 4 / span 4; }
.afd-span-6 { grid-column: span 6 / span 6; }
.afd-span-12 { grid-column: span 12 / span 12; }

.afd-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.afd-item label {
  font-size: 11.5px;
  color: #9bb1ca;
}

.afd-opt-tag {
  font-style: normal;
  font-size: 10.5px;
  color: #7187a0;
}

.afd-item :is(select, input[type='date'], input[type='time']) {
  width: 100%;
  height: 31px;
  padding: 0 8px;
  border: 1px solid #2a4764;
  border-radius: 3px;
  background: #07111e;
  color: #eef6ff;
  font: inherit;
  font-size: 12px;
  outline: none;
  color-scheme: dark;
}

.afd-item :is(select, input[type='date'], input[type='time']):focus {
  border-color: #66b7ff;
}

.afd-item select option,
.afd-item select optgroup {
  background: #0b182a;
  color: #f2f7ff;
}

.afd-item select optgroup {
  color: #82b8ee;
}

.afd-mono {
  font-family: Consolas, 'JetBrains Mono', monospace;
  font-variant-numeric: tabular-nums;
}

.afd-wk-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.afd-wk-quick {
  display: inline-flex;
  gap: 5px;
}

.afd-mini-btn {
  height: 22px;
  padding: 0 8px;
  border: 1px solid rgba(73, 139, 222, 0.32);
  border-radius: 3px;
  background: rgba(16, 33, 56, 0.55);
  color: #b7cde4;
  font-size: 11px;
  cursor: pointer;
}

.afd-mini-btn:hover {
  border-color: #66b7ff;
  color: #fff;
}

.afd-day-group {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
  padding: 3px;
  border: 1px solid #2a4764;
  border-radius: 3px;
  background: #07111e;
}

.afd-day-btn {
  height: 26px;
  border: 1px solid transparent;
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
  border-color: rgba(102, 183, 255, 0.65);
  background: rgba(56, 152, 245, 0.28);
  color: #edf6ff;
  font-weight: 600;
}

.afd-day-btn.is-wknd.is-on {
  border-color: rgba(245, 158, 11, 0.65);
  background: rgba(245, 158, 11, 0.28);
  color: #fde68a;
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
}

.afd-err {
  font-size: 12px;
  font-weight: 600;
  color: #fca5a5;
}

.afd-footer-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.afd-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 13px;
  border: 1px solid #2a4764;
  border-radius: 3px;
  background: #102138;
  color: #cfe0f2;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.afd-btn:hover:not(:disabled) {
  border-color: #66b7ff;
  background: #173050;
  color: #ffffff;
}

.afd-btn.is-primary {
  border-color: #3b82f6;
  background: #1f78eb;
  color: #ffffff;
  font-weight: 600;
}

.afd-btn.is-primary:hover:not(:disabled) {
  border-color: #60a5fa;
  background: #2b85fa;
}

.afd-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .afd-span-2,
  .afd-span-3,
  .afd-span-4,
  .afd-span-6 {
    grid-column: span 12 / span 12;
  }
}
</style>
