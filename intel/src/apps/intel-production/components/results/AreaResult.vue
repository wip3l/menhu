<template>
  <div class="ip-result-stage">
    <!-- 核心指标 -->
    <div class="ip-kpi-grid">
      <div v-for="kpi in kpis" :key="kpi.label" class="ip-kpi-card">
        <span>{{ kpi.label }}</span>
        <strong :style="{ color: kpi.color }">{{ kpi.value }}</strong>
        <small>{{ kpi.note }}</small>
      </div>
    </div>

    <!-- 多区域任务快速切换（仅当任务配置了多个区域时出现） -->
    <div v-if="selectedAreas.length > 1" class="area-switch-bar">
      <span>切换查看区域：</span>
      <button
        v-for="a in selectedAreas"
        :key="a.id"
        type="button"
        class="area-switch-btn"
        :class="{ 'is-active': activeAreaId === a.id }"
        @click="activeAreaId = a.id"
      >
        {{ a.name }}
      </button>
    </div>

    <!-- 第一行：空域边界与热力/轨迹分布（GIS） + 空域活动概要与高密栅格 -->
    <div class="ip-charts cols-2 area-row area-row--gis">
      <div class="ip-gis-wrap area-gis-box">
        <AMapGis
          :areas="gisAreas"
          :tracks="showSampleTracks ? sampleTracks : []"
          :heatmap-points="gisHeatmapPoints"
          :heatmap-visible="showGisHeatmap"
          height="100%"
        />
        <span class="ip-gis-tag">{{ activeArea.name }} · 空域热力密度与典型轨迹</span>
        <div class="area-gis-tools">
          <button
            type="button"
            class="area-gis-pill"
            :class="{ 'is-active': showGisHeatmap }"
            @click="showGisHeatmap = !showGisHeatmap"
          >
            热力图层
          </button>
          <button
            type="button"
            class="area-gis-pill"
            :class="{ 'is-active': showSampleTracks }"
            @click="showSampleTracks = !showSampleTracks"
          >
            典型轨迹
          </button>
        </div>
      </div>

      <div class="area-side-stack">
        <ChartPanel title="空域活动概要指标" :accent="ACCENT">
          <div class="ip-kv">
            <div class="kv-item"><span class="kv-label">监测区域</span><span class="kv-value is-strong">{{ activeArea.name }}</span></div>
            <div class="kv-item"><span class="kv-label">区域性质</span><span class="kv-value">{{ activeArea.kind === 'task' ? `任务区域 · ${activeArea.taskKind || '巡逻'}` : '普通区域' }}</span></div>
            <div class="kv-item"><span class="kv-label">高频通行区间</span><span class="kv-value">{{ data.overview.hotRange }}</span></div>
            <div class="kv-item"><span class="kv-label">高频停留区间</span><span class="kv-value">{{ hotStay }}</span></div>
            <div class="kv-item"><span class="kv-label">进入 / 离开</span><span class="kv-value mono">{{ data.overview.enterCount }} / {{ data.overview.leaveCount }} 次</span></div>
            <div class="kv-item"><span class="kv-label">支撑轨迹样本</span><span class="kv-value mono">{{ data.enterLeave.length * 12 }} 条</span></div>
          </div>
        </ChartPanel>

        <ChartPanel title="核心高密空域栅格统计" :accent="ACCENT">
          <el-table :data="hotSectorRows" size="small" height="196">
            <el-table-column prop="sector" label="高密空域栅格" min-width="132" show-overflow-tooltip />
            <el-table-column prop="coord" label="核心坐标" min-width="136" class-name="mono" />
            <el-table-column prop="density" label="热力密度" width="102" align="center" class-name="mono" />
            <el-table-column prop="dominant" label="高频机型" min-width="132" show-overflow-tooltip />
          </el-table>
        </ChartPanel>
      </div>
    </div>

    <!-- 第二行：区域空间热力密度分布 + 区域进出频次分布（支持按时/按天/按周/按月） -->
    <div class="ip-charts cols-2 area-row">
      <ChartPanel title="区域空间热力密度分布" :note="`${activeArea.name} · 经纬度栅格航次密度`" is-chart :accent="ACCENT">
        <EChart :option="heatOption" :height="270" />
      </ChartPanel>
      <ChartPanel title="区域进出频次分布" :note="inOutNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="area-gran-switch" role="group" aria-label="区域进出时间粒度">
            <button
              v-for="opt in IN_OUT_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': inOutGranularity === opt.value }"
              @click="inOutGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="hourOption" :height="270" />
      </ChartPanel>
    </div>

    <!-- 第三行：任务区域典型轨迹形态统计 + 区域活动强度变化（支持按天/按周/按月） -->
    <div v-if="data.isTask" class="ip-charts cols-2 area-row">
      <ChartPanel title="任务区域轨迹几何形态统计" note="按区域内航迹曲率与转弯频次归类统计" :accent="ACCENT">
        <el-table :data="patternStatRows" size="small" height="240">
          <el-table-column prop="kind" label="轨迹形态" width="112" />
          <el-table-column prop="count" label="检出航次" width="96" align="center" class-name="mono" />
          <el-table-column prop="share" label="航次占比" width="96" align="center" class-name="mono" />
          <el-table-column prop="turns" label="平均转弯" width="96" align="center" class-name="mono" />
          <el-table-column prop="radiusKm" label="平均覆盖半径" width="118" align="center" class-name="mono" />
          <el-table-column prop="duration" label="平均留空" width="100" align="center" class-name="mono" />
        </el-table>
      </ChartPanel>
      <ChartPanel title="区域活动强度变化" :note="trendNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="area-gran-switch" role="group" aria-label="活动强度时间粒度">
            <button
              v-for="opt in TREND_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': trendGranularity === opt.value }"
              @click="trendGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="monthlyOption" :height="240" />
      </ChartPanel>
    </div>

    <div v-else class="area-row">
      <ChartPanel title="区域活动强度变化" :note="trendNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="area-gran-switch" role="group" aria-label="活动强度时间粒度">
            <button
              v-for="opt in TREND_GRANULARITIES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': trendGranularity === opt.value }"
              @click="trendGranularity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart :option="monthlyOption" :height="240" />
      </ChartPanel>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import AMapGis from '../AMapGis.vue'
import { areaActivityData, areaSampleTracks } from '../../data/analyses.js'
import { queryTrajectoryHeatmap } from '../../data/heatmap.js'
import { computeObjectFilterScale } from '../../data/taskFilterSchema.js'
import { AREAS, HOURS, mulberry32 } from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../../utils/chart.js'
import { fmtCoord } from '../../utils/geo.js'

const ACCENT = '#17c7bb'
const IN_OUT_GRANULARITIES = [
  { value: 'hour', label: '按时' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]
const TREND_GRANULARITIES = [
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const inOutGranularity = ref('hour')
const trendGranularity = ref('month')
const showGisHeatmap = ref(true)
const showSampleTracks = ref(true)

const selectedAreas = computed(() => {
  const list = getTaskAreas(props.task)
  return list.length ? list : [AREAS[0]]
})

const activeAreaId = ref(selectedAreas.value[0].id)
watch(
  () => props.task?.id,
  () => {
    activeAreaId.value = selectedAreas.value[0].id
  }
)
watch(selectedAreas, (list) => {
  if (!list.some((a) => a.id === activeAreaId.value)) {
    activeAreaId.value = list[0].id
  }
})

const activeArea = computed(
  () => selectedAreas.value.find((a) => a.id === activeAreaId.value) || selectedAreas.value[0] || AREAS[0]
)
const data = computed(() => {
  const area = activeArea.value
  const baseId = AREAS.some((a) => a.id === area.id) ? area.id : 'TA-A1'
  const base = areaActivityData(baseId)
  // 若为任务内手绘自定义多边形，使用其真实边界包络生成空间热力坐标轴与热点中心
  let heat = base.heat
  let overview = base.overview
  if (Array.isArray(area.coords) && area.coords.length >= 3) {
    const lons = area.coords.map((c) => c[0])
    const lats = area.coords.map((c) => c[1])
    const lonMin = Math.min(...lons)
    const lonMax = Math.max(...lons)
    const latMin = Math.min(...lats)
    const latMax = Math.max(...lats)
    const lonSpan = Math.max(0.18, lonMax - lonMin)
    const latSpan = Math.max(0.18, latMax - latMin)
    heat = {
      ...base.heat,
      lonBins: Array.from({ length: 10 }, (_, i) => +(lonMin + (i * lonSpan) / 9).toFixed(2)),
      latBins: Array.from({ length: 8 }, (_, i) => +(latMin + (i * latSpan) / 7).toFixed(2)),
    }
    if (Array.isArray(area.center) && area.center.length === 2) {
      overview = {
        ...base.overview,
        hotRange: `${fmtCoord(area.center[0], area.center[1], 1)} 周边 40 km`,
      }
    }
  }
  return { ...base, overview, heat, area, isTask: area.kind === 'task' }
})

const filterScale = computed(() => computeObjectFilterScale(props.task))

const scaledTargetCount = computed(() => Math.max(3, Math.round(data.value.overview.targetCount * filterScale.value)))
const scaledRecords = computed(() => Math.max(18, Math.round(data.value.overview.records * filterScale.value)))

const mainTypesText = computed(() => {
  const types = props.task?.params?.targetTypes
  return types?.length ? types.join(' / ') : data.value.overview.mainTypes
})

const kpis = computed(() => [
  { label: '区域活跃目标', value: `${scaledTargetCount.value} 个`, note: mainTypesText.value, color: '#17c7bb' },
  { label: '区域活动记录', value: `${scaledRecords.value} 条`, note: `进出 ${data.value.overview.enterCount} / ${data.value.overview.leaveCount} 次`, color: '#64b8ff' },
  { label: '累计留空时长', value: data.value.overview.totalHours, note: `单次平均停留 ${data.value.overview.avgStay}`, color: '#e6b01d' },
  { label: '高峰活动时段', value: data.value.overview.peakHours, note: data.value.overview.hotRange, color: '#aa87f5' },
])

const gisAreas = computed(() => selectedAreas.value)
const sampleTracks = computed(() => areaSampleTracks(activeArea.value, 4))
const gisHeatmapPoints = computed(() => {
  const p = props.task?.params || {}
  const res = queryTrajectoryHeatmap({
    keyword: p.objectKeyword || '',
    rules: p.objectRules || null,
    timeRange: p.timeRange || ['2026-04-01', '2026-09-30'],
  })
  return res.points
})

// 标准化轨迹几何形态统计（全定量字段，移除混合自然语言尺度与主观置信标签）
const PATTERN_RADIUS_KM = { '8字形': '48 km', '椭圆形': '36 km', '环形': '29 km', '往返扫描形': '60 km', '不规则盘旋': '21 km' }
const patternStatRows = computed(() => {
  const s = filterScale.value
  const scaled = (data.value.patterns || []).map((p) => ({
    ...p,
    scaledCount: Math.max(2, Math.round(p.count * s)),
  }))
  const total = scaled.reduce((acc, p) => acc + p.scaledCount, 0) || 1
  return scaled.map((p) => ({
    kind: p.kind,
    count: `${p.scaledCount} 次`,
    share: `${((p.scaledCount / total) * 100).toFixed(1)}%`,
    turns: `${p.turns} 次`,
    radiusKm: PATTERN_RADIUS_KM[p.kind] || '32 km',
    duration: p.duration,
  }))
})

const hotStay = computed(() => `${fmtCoord(activeArea.value.center[0] - 0.1, activeArea.value.center[1] + 0.1, 1)} 周边 22 km`)

const hotSectorRows = computed(() => {
  const d = data.value.heat
  const top = [...d.data].sort((a, b) => b[2] - a[2]).slice(0, 6)
  const models = props.task?.params?.targetModels?.length
    ? props.task.params.targetModels
    : ['F-16V Block 70/72', '20F-ECM 电子干扰机', 'F-5E 虎II', '苍鹭 TP 无人机', '湾流 G550 预警机']
  return top.map((cell, idx) => ({
    sector: `${activeArea.value.id}-G${idx + 1} 核心栅格`,
    coord: fmtCoord(d.lonBins[cell[0]], d.latBins[cell[1]], 2),
    density: `${Math.max(2, Math.round(cell[2] * filterScale.value))} 航次`,
    dominant: models[idx % models.length],
  }))
})

const heatOption = computed(() => {
  const d = data.value.heat
  return {
    tooltip: {
      ...TOOLTIP,
      trigger: 'item',
      formatter: (p) => `${fmtCoord(d.lonBins[p.value[0]], d.latBins[p.value[1]])}<br/>轨迹密度：<b>${p.value[2]} 航次</b>`,
    },
    grid: { left: 48, right: 16, top: 12, bottom: 68 },
    xAxis: catAxis(d.lonBins.map((x) => x.toFixed(2)), { axisLabel: { color: '#8b9cb0', fontSize: 14, rotate: 28 } }),
    yAxis: catAxis(d.latBins.map((y) => y.toFixed(2))),
    visualMap: heatVisualMap(24, { orient: 'horizontal', left: 'center', bottom: 4, itemHeight: 110 }),
    series: [{ type: 'heatmap', data: d.data, itemStyle: { borderColor: '#0b1726', borderWidth: 1 } }],
  }
})

// 确定性生成当前区域按天（近30日）与按周（近12周）进出与活动量序列
const timeSeriesBundle = computed(() => {
  const id = activeArea.value?.id || 'TA-A1'
  let seed = 20260901
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0
  const rand = mulberry32(seed)
  const scale = filterScale.value
  const pad = (n) => String(n).padStart(2, '0')

  const dayLabels = Array.from({ length: 30 }, (_, i) => `09-${pad(i + 1)}`)
  const dayEnter = dayLabels.map((_, i) => {
    const weekdayBoost = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.65 : 1.05
    return Math.max(1, Math.round((4 + rand() * 8) * weekdayBoost * scale))
  })
  const dayLeave = dayEnter.map((v) => Math.max(1, Math.round(v * (0.82 + rand() * 0.28))))
  const dayTotal = dayEnter.map((v, i) => v + Math.round(dayLeave[i] * 0.45))

  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekEnter = weekLabels.map((_, i) => {
    const wave = 1 + Math.sin(i * 0.55) * 0.22
    return Math.max(4, Math.round((16 + rand() * 14) * wave * scale))
  })
  const weekLeave = weekEnter.map((v) => Math.max(3, Math.round(v * (0.88 + rand() * 0.16))))
  const weekTotal = weekEnter.map((v, i) => Math.round((v + weekLeave[i]) * 0.65))

  const monthLabels = data.value.monthly.labels
  const monthTotal = data.value.monthly.values.map((v) => Math.max(6, Math.round(v * scale)))
  const monthEnter = monthTotal.map((v) => Math.max(4, Math.round(v * (0.94 + rand() * 0.12))))
  const monthLeave = monthEnter.map((v) => Math.max(4, Math.round(v * (0.88 + rand() * 0.12))))

  return {
    day: { labels: dayLabels, enter: dayEnter, leave: dayLeave, total: dayTotal },
    week: { labels: weekLabels, enter: weekEnter, leave: weekLeave, total: weekTotal },
    month: { labels: monthLabels, enter: monthEnter, leave: monthLeave, total: monthTotal },
  }
})

const inOutNote = computed(() => {
  if (inOutGranularity.value === 'day') return '按自然日统计近 30 天进入与离开频次'
  if (inOutGranularity.value === 'week') return '按自然周统计每周进入与离开频次'
  if (inOutGranularity.value === 'month') return '按月统计各月进入与离开频次'
  return '按 00–23 时统计目标进入与离开频次'
})

const trendNote = computed(() => {
  if (trendGranularity.value === 'day') return '按日统计区域出动强度变化趋势（近 30 日）'
  if (trendGranularity.value === 'week') return '按自然周统计区域出动强度变化趋势'
  return '按月统计区域出动强度变化趋势'
})

const hourOption = computed(() => {
  const g = inOutGranularity.value
  let xLabels = HOURS
  let enterData = data.value.hourMain.map((v) => Math.max(1, Math.round(v * filterScale.value)))
  let leaveData = data.value.hourCompare.map((v) => Math.max(1, Math.round(v * filterScale.value)))
  let axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }

  if (g === 'day') {
    xLabels = timeSeriesBundle.value.day.labels
    enterData = timeSeriesBundle.value.day.enter
    leaveData = timeSeriesBundle.value.day.leave
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
  } else if (g === 'week') {
    xLabels = timeSeriesBundle.value.week.labels
    enterData = timeSeriesBundle.value.week.enter
    leaveData = timeSeriesBundle.value.week.leave
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  } else if (g === 'month') {
    xLabels = timeSeriesBundle.value.month.labels
    enterData = timeSeriesBundle.value.month.enter
    leaveData = timeSeriesBundle.value.month.leave
    axisOpt = { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  }

  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 46 },
    xAxis: catAxis(xLabels, axisOpt),
    yAxis: valAxis('进出次数'),
    series: [
      barSeries('进入次数', enterData, ACCENT),
      barSeries('离开次数', leaveData, '#64b8ff'),
    ],
  }
})

const monthlyOption = computed(() => {
  const g = trendGranularity.value
  const src = timeSeriesBundle.value[g] || timeSeriesBundle.value.month
  const axisOpt = g === 'day'
    ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
    : { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  const seriesLabel = g === 'day' ? '日出动频次' : g === 'week' ? '周出动频次' : '月出动频次'
  return {
    tooltip: { ...TOOLTIP },
    grid: { ...GRID },
    xAxis: catAxis(src.labels, axisOpt),
    yAxis: valAxis('出动频次'),
    series: [lineSeries(seriesLabel, src.total, ACCENT, { areaStyle: { color: 'rgba(23,199,187,0.14)' } })],
  }
})
</script>

<style scoped>
.area-switch-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #8b9cb0;
  flex-shrink: 0;
}
.area-switch-btn {
  padding: 4px 10px;
  border: 1px solid #1c3551;
  border-radius: 4px;
  background: #0d1b2c;
  color: #9fb4ca;
  font-size: 14px;
  cursor: pointer;
}
.area-switch-btn.is-active {
  border-color: #17c7bb;
  background: rgba(23, 199, 187, 0.14);
  color: #7cebe3;
}
.area-row {
  flex-shrink: 0;
}
.area-row--gis {
  grid-template-columns: 1.45fr 1fr;
}
.area-gis-box {
  min-height: 365px;
}
.area-gis-tools {
  position: absolute;
  left: 10px;
  top: 40px;
  z-index: 6;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.area-gis-pill {
  height: 26px;
  padding: 0 10px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: rgba(8, 21, 37, 0.88);
  color: #9fb4ca;
  font-size: 14px;
  cursor: pointer;
  transition: border-color 0.16s, background 0.16s, color 0.16s;
}
.area-gis-pill.is-active {
  border-color: rgba(23, 199, 187, 0.7);
  background: rgba(23, 199, 187, 0.2);
  color: #7cebe3;
}
.area-side-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.area-gran-switch {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  gap: 2px;
}
.area-gran-switch button {
  height: 20px;
  padding: 0 8px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.area-gran-switch button:hover:not(.is-active) {
  color: #e2ecf5;
}
.area-gran-switch button.is-active {
  background: rgba(23, 199, 187, 0.22);
  color: #7cebe3;
  font-weight: 500;
}
</style>
