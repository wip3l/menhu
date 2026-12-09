<template>
  <div class="ip-result-overlay">
    <div class="ip-result-topbar">
      <el-button link @click="emit('close')">
        <i class="iconfont icon-back"></i>&nbsp;{{ t(`${P}.back`) }}
      </el-button>
      <span class="ip-result-name">{{ task?.name }}</span>
      <el-tag v-if="task" :type="STATUS_TAG[task.status] || 'info'" size="small">{{ task.status }}</el-tag>
      <div class="ip-result-topbar-spacer" />
      <el-dropdown trigger="click" @command="onPublish">
        <el-button type="primary" size="small">
          <i class="iconfont icon-publish" style="margin-right: 4px"></i>{{ t(`${P}.publish`) }}
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="kb">{{ t(`${P}.publishToKb`) }}</el-dropdown-item>
            <el-dropdown-item command="mcp">{{ t(`${P}.publishAsMcp`) }}</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
    <div class="ip-result-body">
      <div class="ip-result-map">
        <AMapGis :areas="mapAreas" :points="mapPoints" :viewport="mapViewport" height="100%" />
      </div>
      <div class="ip-result-panel">
        <el-tabs v-model="activeTab" class="ip-result-tabs">
          <el-tab-pane :label="t(`${P}.tabTarget`)" name="target">
            <div class="ip-result-section-title">{{ t(`${P}.countryTop`) }}</div>
            <div class="ip-result-chart"><EChart :option="countryOption" height="220px" /></div>
            <div class="ip-result-section-title">{{ t(`${P}.modelTop`) }}</div>
            <div class="ip-result-chart"><EChart :option="modelOption" height="220px" /></div>
            <div class="ip-result-section-title">{{ t(`${P}.altTop`) }}</div>
            <div class="ip-result-chart"><EChart :option="altOption" height="220px" /></div>
            <div class="ip-result-section-title">{{ t(`${P}.radarModeTop`) }}</div>
            <div class="ip-result-chart"><EChart :option="radarModeOption" height="220px" /></div>
            <div class="ip-result-section-title">{{ t(`${P}.linkTypeTop`) }}</div>
            <div class="ip-result-chart"><EChart :option="linkTypeOption" height="220px" /></div>
            <div class="ip-result-section-title">{{ t(`${P}.takeoffTop`) }}</div>
            <el-table :data="data.takeoffAirports" size="small" class="ip-result-table">
              <el-table-column :label="t(`${P}.indexCol`)" width="72" align="center">
                <template #default="{ $index }">{{ $index + 1 }}</template>
              </el-table-column>
              <el-table-column prop="name" :label="t(`${P}.airportCol`)" show-overflow-tooltip />
              <el-table-column prop="value" :label="t(`${P}.takeoffCol`)" width="112" align="right">
                <template #default="{ row }"><span class="ip-result-num">{{ row.value }}</span></template>
              </el-table-column>
            </el-table>
            <div class="ip-result-section-title">{{ t(`${P}.landingTop`) }}</div>
            <el-table :data="data.landingAirports" size="small" class="ip-result-table">
              <el-table-column :label="t(`${P}.indexCol`)" width="72" align="center">
                <template #default="{ $index }">{{ $index + 1 }}</template>
              </el-table-column>
              <el-table-column prop="name" :label="t(`${P}.airportCol`)" show-overflow-tooltip />
              <el-table-column prop="value" :label="t(`${P}.landingCol`)" width="112" align="right">
                <template #default="{ row }"><span class="ip-result-num">{{ row.value }}</span></template>
              </el-table-column>
            </el-table>
          </el-tab-pane>
          <el-tab-pane :label="t(`${P}.tabTime`)" name="time">
            <div class="ip-result-caliber">{{ t(`${P}.caliberArea`) }}</div>
            <div class="ip-result-day-head">
              <span class="ip-result-section-title">{{ t(`${P}.dayFeature`) }}</span>
              <span class="ip-result-month">{{ data.calendar.month }}</span>
            </div>
            <div class="ip-cal-grid">
              <div v-for="(h, i) in data.week.map((w) => w.name)" :key="'h' + i" class="ip-cal-cell ip-cal-head">{{ h }}</div>
              <div v-for="(c, i) in calendarCells" :key="'c' + i" class="ip-cal-cell ip-cal-day" :style="calCellStyle(c)">{{ c ? c.day : '' }}</div>
            </div>
            <div class="ip-result-section-title">{{ t(`${P}.weekFeature`) }}</div>
            <div class="ip-result-chart"><EChart :option="weekOption" height="220px" /></div>
            <div class="ip-result-section-title">{{ t(`${P}.monthFeature`) }}</div>
            <div class="ip-result-chart"><EChart :option="monthOption" height="220px" /></div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage, ElMessageBox } from 'element-plus'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import EChart from './EChart.vue'
import { regionResultData } from '../data/analyses.js'
import { AIRPORTS, AREAS, STATUS_TAG } from '../data/world.js'
import { TOOLTIP, TOOLTIP_ITEM, PALETTE } from '../utils/chart.js'

const { t } = useI18n()
const P = 'intelProduction.views.shared.result'

const props = defineProps({
  task: { type: Object, default: null },
})
const emit = defineEmits(['close'])

const activeTab = ref('target')

// ================= 发布:知识库 / MCP =================
const onPublish = async (command) => {
  const isKb = command === 'kb'
  const target = t(`${P}.${isKb ? 'publishToKb' : 'publishAsMcp'}`)
  try {
    await ElMessageBox.confirm(t(`${P}.publishConfirm`, { name: props.task?.name || '', target }), target, {
      confirmButtonText: t('oper.confirm'),
      cancelButtonText: t('oper.cancel'),
    })
    ElMessage.success(t(`${P}.${isKb ? 'publishKbSuccess' : 'publishMcpSuccess'}`))
  } catch {
    /* 用户取消 */
  }
}

const data = computed(() => regionResultData(props.task?.id || 'default'))

// ================= 左侧地图 =================
const mapArea = computed(() => {
  const byName = AREAS.find((a) => a.name === props.task?.area)
  return byName || AREAS.find((a) => a.kind === 'task') || AREAS[0]
})

const mapAreas = computed(() => {
  const a = mapArea.value
  return [{ name: a.name, kind: a.kind, coords: a.coords, color: a.color }]
})

const mapEnvelope = computed(() => {
  const coords = mapArea.value.coords
  let lonMin = 180, lonMax = -180, latMin = 90, latMax = -90
  coords.forEach(([lon, lat]) => {
    lonMin = Math.min(lonMin, lon); lonMax = Math.max(lonMax, lon)
    latMin = Math.min(latMin, lat); latMax = Math.max(latMax, lat)
  })
  return { lonMin, lonMax, latMin, latMax }
})

const mapViewport = computed(() => {
  const e = mapEnvelope.value
  return { lonMin: e.lonMin - 1, lonMax: e.lonMax + 1, latMin: e.latMin - 1, latMax: e.latMax + 1 }
})

const mapPoints = computed(() => {
  const e = mapEnvelope.value
  const cx = (e.lonMin + e.lonMax) / 2
  const cy = (e.latMin + e.latMax) / 2
  return [...AIRPORTS]
    .sort((a, b) => Math.hypot(a.lon - cx, a.lat - cy) - Math.hypot(b.lon - cx, b.lat - cy))
    .slice(0, 5)
    .map((ap) => ({
      name: ap.name.replace(/空军基地.*$/, ''),
      lon: ap.lon,
      lat: ap.lat,
      kind: 'airport',
      color: ap.relation === '友方' ? '#4ad6a8' : '#e6b01d',
    }))
})

// ================= 图表公共样式 =================
const PRIMARY = '#64b8ff'
const AXIS_LABEL = { color: '#8b9cb0', fontSize: 14 }
const SPLIT_LINE = { lineStyle: { color: 'rgba(187,210,232,.14)' } }

const vBarOption = (names, values, extra = {}) => ({
  tooltip: TOOLTIP,
  grid: { left: 44, right: 16, top: 14, bottom: 26 },
  xAxis: {
    type: 'category',
    data: names,
    axisLine: { lineStyle: { color: 'rgba(187,210,232,.14)' } },
    axisTick: { show: false },
    axisLabel: { ...AXIS_LABEL, interval: 0 },
  },
  yAxis: {
    type: 'value',
    axisLabel: AXIS_LABEL,
    splitLine: SPLIT_LINE,
  },
  series: [{
    type: 'bar',
    data: values,
    barMaxWidth: 22,
    itemStyle: { color: PRIMARY, borderRadius: [2, 2, 0, 0] },
  }],
  ...extra,
})

const hBarOption = (rows) => ({
  tooltip: TOOLTIP,
  grid: { left: 10, right: 30, top: 10, bottom: 24, containLabel: true },
  xAxis: {
    type: 'value',
    axisLabel: AXIS_LABEL,
    splitLine: SPLIT_LINE,
  },
  yAxis: {
    type: 'category',
    inverse: true,
    data: rows.map((r) => r.name),
    axisLine: { lineStyle: { color: 'rgba(187,210,232,.14)' } },
    axisTick: { show: false },
    axisLabel: {
      ...AXIS_LABEL,
      width: 120,
      overflow: 'truncate',
      formatter: (name) => (name.length > 10 ? `${name.slice(0, 10)}…` : name),
    },
  },
  series: [{
    type: 'bar',
    data: rows.map((r) => r.value),
    barMaxWidth: 12,
    itemStyle: { color: PRIMARY, borderRadius: [0, 2, 2, 0] },
  }],
})

const countryOption = computed(() =>
  vBarOption(data.value.countries.map((x) => x.name), data.value.countries.map((x) => x.value))
)
const modelOption = computed(() => hBarOption(data.value.models))

const pieOption = (rows, radius) => ({
  tooltip: TOOLTIP_ITEM,
  legend: {
    orient: 'vertical',
    right: 4,
    top: 'middle',
    textStyle: { color: '#8b9cb0', fontSize: 14 },
    itemWidth: 12,
    itemHeight: 8,
  },
  color: PALETTE.slice(0, 5),
  series: [{
    type: 'pie',
    radius,
    center: ['36%', '50%'],
    data: rows,
    label: { formatter: '{b}: {c}', color: '#8b9cb0', fontSize: 14 },
    labelLine: { length: 8, length2: 6 },
    itemStyle: { borderColor: '#0a1626', borderWidth: 1 },
  }],
})

const altOption = computed(() => pieOption(data.value.altitudes, ['42%', '68%']))
const radarModeOption = computed(() => pieOption(data.value.radarModes, ['38%', '65%']))
const linkTypeOption = computed(() => pieOption(data.value.linkTypes, ['38%', '65%']))

const weekOption = computed(() => {
  const list = data.value.week
  const max = Math.max(...list.map((x) => x.value))
  return {
    tooltip: TOOLTIP_ITEM,
    radar: {
      indicator: list.map((x) => ({ name: x.name, max: Math.ceil(max * 1.15) })),
      radius: '66%',
      axisName: AXIS_LABEL,
      axisLine: SPLIT_LINE,
      splitLine: SPLIT_LINE,
      splitArea: { areaStyle: { color: ['rgba(100,184,255,.05)', 'rgba(100,184,255,.12)'] } },
    },
    series: [{
      type: 'radar',
      data: [{
        value: list.map((x) => x.value),
        name: t(`${P}.weekFeature`),
      }],
      lineStyle: { color: PRIMARY, width: 2 },
      itemStyle: { color: PRIMARY },
      areaStyle: { color: 'rgba(100,184,255,.28)' },
    }],
  }
})

const monthOption = computed(() =>
  vBarOption(data.value.months.map((x) => x.name), data.value.months.map((x) => x.value))
)

// ================= 月历热力 =================
const calendarCells = computed(() => {
  const { month, days } = data.value.calendar
  const firstWeekday = new Date(`${month}-01`).getDay() // 0=周日
  const leading = (firstWeekday + 6) % 7 // 周一开头需补的空格
  return [...Array(leading).fill(null), ...days]
})

const calCellStyle = (c) => {
  if (!c || !c.count) return {}
  const alpha = c.count >= 20 ? 0.85 : Math.max(0.12, (0.85 * c.count) / 20)
  return {
    background: `rgba(100,184,255,${alpha.toFixed(2)})`,
    color: c.count > 10 ? '#030912' : 'var(--custom-text-color-regular)',
  }
}
</script>

<style scoped>
.ip-result-topbar {
  height: 48px;
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
  background: var(--custom-fill-color-light);
  border-bottom: 1px solid var(--custom-border-color-lighter);
}
.ip-result-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
}
.ip-result-topbar-spacer {
  flex: 1;
}
.ip-result-caliber {
  margin-bottom: 12px;
  padding: 8px 12px;
  font-size: 14px;
  color: var(--custom-text-color-regular);
  background: rgba(82, 152, 255, 0.08);
  border: 1px solid rgba(82, 152, 255, 0.25);
  border-radius: 4px;
}
.ip-result-map {
  flex: 1;
  min-width: 0;
  padding: 12px;
}
.ip-result-day-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.ip-result-day-head .ip-result-section-title {
  margin-top: 2px;
}
.ip-result-month {
  font-size: 14px;
  color: var(--custom-text-color-placeholder);
}
.ip-cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
  margin-bottom: 14px;
}
.ip-cal-cell {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  font-size: 14px;
}
.ip-cal-head {
  aspect-ratio: auto;
  color: var(--custom-text-color-placeholder);
}
.ip-cal-day {
  background: var(--custom-fill-color-dark);
  color: var(--custom-text-color-regular);
}
.ip-result-table {
  margin-bottom: 14px;
}
.ip-result-table :deep(.el-table__header-wrapper th.el-table__cell) {
  background: var(--custom-fill-color-light);
}
.ip-result-num {
  color: #64b8ff;
}
</style>
