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

    <!-- 分析结果页签 -->
    <el-tabs v-model="tab" class="ip-result-tabs">
      <!-- 1. 区域热力与高频栅格 -->
      <el-tab-pane label="区域热力分析" name="hot">
        <div class="ip-charts cols-2">
          <ChartPanel title="区域空间热力密度分布" :note="`${activeArea.name} · 经纬度栅格航次密度`" is-chart :accent="ACCENT">
            <EChart :option="heatOption" :height="340" />
          </ChartPanel>
          <ChartPanel title="核心高密空域栅格与统计结论" :accent="ACCENT">
            <div class="ip-kv" style="margin-bottom: 12px">
              <div class="kv-item"><span class="kv-label">高频通行区间</span><span class="kv-value is-strong">{{ data.overview.hotRange }}</span></div>
              <div class="kv-item"><span class="kv-label">高频停留区间</span><span class="kv-value">{{ hotStay }}</span></div>
              <div class="kv-item"><span class="kv-label">支撑轨迹样本</span><span class="kv-value mono">{{ data.enterLeave.length * 12 }} 条</span></div>
              <div class="kv-item"><span class="kv-label">高峰活跃时段</span><span class="kv-value mono">{{ data.overview.peakHours }}</span></div>
            </div>
            <el-table :data="hotSectorRows" size="small" height="225">
              <el-table-column prop="sector" label="高密空域栅格" min-width="120" />
              <el-table-column prop="coord" label="核心坐标" min-width="125" class-name="mono" />
              <el-table-column prop="density" label="热力密度" width="96" align="center" class-name="mono" />
              <el-table-column prop="dominant" label="高频机型" min-width="135" show-overflow-tooltip />
            </el-table>
          </ChartPanel>
        </div>
      </el-tab-pane>

      <!-- 2. 空域边界与轨迹分布 -->
      <el-tab-pane label="空域边界与轨迹分布" name="dist">
        <div class="ip-charts cols-2" style="grid-template-columns: 1.55fr 1fr">
          <div class="ip-gis-wrap" style="min-height: 410px">
            <AMapGis :areas="gisAreas" :tracks="sampleTracks" height="100%" />
            <span class="ip-gis-tag">{{ activeArea.name }} · 边界与典型轨迹分布</span>
          </div>
          <div style="display: flex; flex-direction: column; gap: 10px; min-width: 0">
            <ChartPanel title="空域活动概要指标" :accent="ACCENT">
              <div class="ip-kv">
                <div class="kv-item"><span class="kv-label">监测区域</span><span class="kv-value is-strong">{{ activeArea.name }}</span></div>
                <div class="kv-item"><span class="kv-label">区域性质</span><span class="kv-value">{{ activeArea.kind === 'task' ? `任务区域 · ${activeArea.taskKind || '巡逻'}` : '普通区域' }}</span></div>
                <div class="kv-item"><span class="kv-label">涉及目标数</span><span class="kv-value is-strong mono">{{ scaledTargetCount }} 个</span></div>
                <div class="kv-item"><span class="kv-label">主要机型</span><span class="kv-value">{{ mainTypesText }}</span></div>
                <div class="kv-item"><span class="kv-label">进入 / 离开</span><span class="kv-value mono">{{ data.overview.enterCount }} / {{ data.overview.leaveCount }} 次</span></div>
                <div class="kv-item"><span class="kv-label">平均停留</span><span class="kv-value mono">{{ data.overview.avgStay }}</span></div>
              </div>
            </ChartPanel>
            <ChartPanel title="研判结论" :accent="ACCENT">
              <p class="ip-conclusion">{{ data.overview.conclusion }}</p>
            </ChartPanel>
          </div>
        </div>
      </el-tab-pane>

      <!-- 3. 进出趋势与任务轨迹形态 -->
      <el-tab-pane :label="data.isTask ? '进出趋势与轨迹形态' : '进出时段趋势'" name="behavior">
        <div class="ip-charts cols-2">
          <ChartPanel title="区域进出时段分布" :note="compareLabel" is-chart :accent="ACCENT">
            <EChart :option="hourOption" :height="270" />
          </ChartPanel>
          <ChartPanel v-if="data.isTask" title="任务区域典型轨迹形态统计" :accent="ACCENT">
            <el-table :data="data.patterns" size="small" height="270">
              <el-table-column prop="kind" label="轨迹形态" width="102" />
              <el-table-column prop="count" label="出现频次" width="84" align="center" class-name="mono" />
              <el-table-column prop="axis" label="空间尺度" min-width="135" show-overflow-tooltip />
              <el-table-column prop="duration" label="典型时长" width="88" align="center" class-name="mono" />
              <el-table-column label="置信度" width="82" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.confidence === '稳定' ? 'success' : 'warning'" size="small" effect="plain">
                    {{ row.confidence }}
                  </el-tag>
                </template>
              </el-table-column>
            </el-table>
          </ChartPanel>
          <ChartPanel v-else title="月度活动强度变化" is-chart :accent="ACCENT">
            <EChart :option="monthlyOption" :height="270" />
          </ChartPanel>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import AMapGis from '../AMapGis.vue'
import { areaActivityData, areaSampleTracks } from '../../data/analyses.js'
import { AREAS, HOURS } from '../../data/world.js'
import { COMPARE_MODES, getAreaById } from '../../store/tasks.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../../utils/chart.js'
import { fmtCoord } from '../../utils/geo.js'

const ACCENT = '#17c7bb'
const props = defineProps({
  task: { type: Object, required: true },
})

const tab = ref('hot')

const selectedAreas = computed(() => {
  const ids = props.task?.params?.areaIds || []
  const list = ids.map((id) => getAreaById(id)).filter(Boolean)
  return list.length ? list : [AREAS[0]]
})

const activeAreaId = ref(selectedAreas.value[0].id)
watch(
  () => props.task?.id,
  () => {
    activeAreaId.value = selectedAreas.value[0].id
    tab.value = 'hot'
  }
)
watch(selectedAreas, (list) => {
  if (!list.some((a) => a.id === activeAreaId.value)) {
    activeAreaId.value = list[0].id
  }
})

const activeArea = computed(() => getAreaById(activeAreaId.value) || selectedAreas.value[0] || AREAS[0])
const data = computed(() => {
  const baseId = AREAS.some((a) => a.id === activeArea.value.id) ? activeArea.value.id : 'TA-A1'
  return { ...areaActivityData(baseId), area: activeArea.value, isTask: activeArea.value.kind === 'task' }
})

const filterScale = computed(() => {
  const p = props.task?.params || {}
  let s = 1
  if (p.targetTypes?.length && p.targetTypes.length < 5) s *= 0.45 + p.targetTypes.length * 0.13
  if (p.targetModels?.length) s *= 0.72
  return Math.max(0.35, Math.min(1, s))
})

const scaledTargetCount = computed(() => Math.max(3, Math.round(data.value.overview.targetCount * filterScale.value)))
const scaledRecords = computed(() => Math.max(18, Math.round(data.value.overview.records * filterScale.value)))

const mainTypesText = computed(() => {
  const types = props.task?.params?.targetTypes
  return types?.length ? types.join(' / ') : data.value.overview.mainTypes
})

const compareLabel = computed(() => {
  const found = COMPARE_MODES.find((c) => c.value === props.task?.params?.compareMode)
  return found && found.value !== 'none' ? `对比口径：${found.label}` : '单周期统计'
})

const kpis = computed(() => [
  { label: '区域活跃目标', value: `${scaledTargetCount.value} 个`, note: mainTypesText.value, color: '#17c7bb' },
  { label: '区域活动记录', value: `${scaledRecords.value} 条`, note: `进出 ${data.value.overview.enterCount} / ${data.value.overview.leaveCount} 次`, color: '#64b8ff' },
  { label: '累计留空时长', value: data.value.overview.totalHours, note: `单次平均停留 ${data.value.overview.avgStay}`, color: '#e6b01d' },
  { label: '高峰活动时段', value: data.value.overview.peakHours, note: data.value.overview.hotRange, color: '#aa87f5' },
])

const gisAreas = computed(() => selectedAreas.value)
const sampleTracks = computed(() => areaSampleTracks(activeArea.value, 4))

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
    grid: { left: 54, right: 20, top: 18, bottom: 56 },
    xAxis: catAxis(d.lonBins.map((x) => x.toFixed(2)), { axisLabel: { color: '#8b9cb0', fontSize: 11, rotate: 32 } }),
    yAxis: catAxis(d.latBins.map((y) => y.toFixed(2))),
    visualMap: heatVisualMap(24, { orient: 'vertical', left: 4, top: 'center', itemHeight: 90 }),
    series: [{ type: 'heatmap', data: d.data, itemStyle: { borderColor: '#0b1726', borderWidth: 1 } }],
  }
})

const hourOption = computed(() => {
  const showCompare = props.task?.params?.compareMode && props.task.params.compareMode !== 'none'
  const series = [barSeries('当前时段', data.value.hourMain.map((v) => Math.max(1, Math.round(v * filterScale.value))), ACCENT)]
  if (showCompare) {
    series.push(barSeries('对比时段', data.value.hourCompare.map((v) => Math.max(1, Math.round(v * filterScale.value))), '#e6b01d'))
  }
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 46 },
    xAxis: catAxis(HOURS, { axisLabel: { color: '#8b9cb0', fontSize: 11, interval: 1 } }),
    yAxis: valAxis('活动次数'),
    series,
  }
})

const monthlyOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.value.monthly.labels),
  yAxis: valAxis('记录数'),
  series: [lineSeries('月度活动量', data.value.monthly.values, ACCENT, { areaStyle: { color: 'rgba(23,199,187,0.14)' } })],
}))
</script>

<style scoped>
.area-switch-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #8b9cb0;
  flex-shrink: 0;
}
.area-switch-btn {
  padding: 4px 10px;
  border: 1px solid #1c3551;
  border-radius: 4px;
  background: #0d1b2c;
  color: #9fb4ca;
  font-size: 12px;
  cursor: pointer;
}
.area-switch-btn.is-active {
  border-color: #17c7bb;
  background: rgba(23, 199, 187, 0.14);
  color: #7cebe3;
}
</style>
