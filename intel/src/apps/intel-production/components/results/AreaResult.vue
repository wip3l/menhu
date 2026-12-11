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
          <div class="ip-kv area-overview-kv">
            <div class="kv-item"><span class="kv-label">监测区域</span><span class="kv-value is-strong">{{ activeArea.name }}</span></div>
            <div class="kv-item"><span class="kv-label">区域性质</span><span class="kv-value">{{ activeArea.kind === 'task' ? `任务区域 · ${activeArea.taskKind || '巡逻'}` : '普通区域' }}</span></div>
            <div class="kv-item"><span class="kv-label">高频通行区间</span><span class="kv-value">{{ data.overview.hotRange }}</span></div>
            <div class="kv-item"><span class="kv-label">高频停留区间</span><span class="kv-value">{{ hotStay }}</span></div>
            <div class="kv-item"><span class="kv-label">进入 / 离开</span><span class="kv-value mono">{{ data.overview.enterCount }} / {{ data.overview.leaveCount }} 次</span></div>
            <div class="kv-item"><span class="kv-label">支撑轨迹样本</span><span class="kv-value mono">{{ data.enterLeave.length * 12 }} 条</span></div>
            <div class="kv-item"><span class="kv-label">主力机型</span><span class="kv-value">{{ overviewMainModelText }}</span></div>
            <div class="kv-item"><span class="kv-label">涉及国家/地区</span><span class="kv-value">{{ overviewCountryText }}</span></div>
          </div>
        </ChartPanel>

        <ChartPanel title="核心高密空域栅格统计" :accent="ACCENT">
          <el-table :data="hotSectorRows" size="small" height="196">
            <el-table-column prop="sector" label="高密空域栅格" min-width="136" show-overflow-tooltip />
            <el-table-column prop="coord" label="核心坐标" min-width="134" class-name="mono" />
            <el-table-column prop="density" label="热力密度" width="90" align="center" class-name="mono" />
            <el-table-column prop="dominant" label="高频机型" min-width="132" show-overflow-tooltip />
            <el-table-column prop="country" label="国家/地区" width="98" align="center" show-overflow-tooltip />
          </el-table>
        </ChartPanel>
      </div>
    </div>

    <!-- 第二行：区域内机型统计 + 区域内国家/地区分布 -->
    <div class="ip-charts cols-2 area-row">
      <ChartPanel title="区域内机型统计" :note="modelStatNote" :is-chart="modelViewMode !== 'table'" :accent="ACCENT">
        <template #extra>
          <div class="area-gran-switch" role="group" aria-label="区域机型统计视图">
            <button
              v-for="opt in MODEL_VIEW_MODES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': modelViewMode === opt.value }"
              @click="modelViewMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart v-if="modelViewMode === 'model'" :option="modelBarOption" :height="270" />
        <EChart v-else-if="modelViewMode === 'type'" :option="typeBarOption" :height="270" />
        <el-table v-else :data="areaModelStats" size="small" height="270">
          <el-table-column prop="model" label="机型型号" min-width="156" show-overflow-tooltip />
          <el-table-column label="类型" width="108" align="center">
            <template #default="{ row }">
              <span class="area-type-cell">
                <i class="area-dot" :style="{ background: row.color }"></i>
                {{ row.type }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="countryText" label="国家/地区" min-width="112" show-overflow-tooltip />
          <el-table-column prop="targetsText" label="活跃目标" width="90" align="center" class-name="mono" />
          <el-table-column prop="sortiesText" label="活动航次" width="90" align="center" class-name="mono" />
          <el-table-column prop="shareText" label="占比" width="84" align="center" class-name="mono" />
        </el-table>
      </ChartPanel>

      <ChartPanel title="区域内国家/地区分布" :note="countryStatNote" :is-chart="countryViewMode !== 'table'" accent="#64b8ff">
        <template #extra>
          <div class="area-gran-switch" role="group" aria-label="区域国家地区统计视图">
            <button
              v-for="opt in COUNTRY_VIEW_MODES"
              :key="opt.value"
              type="button"
              :class="{ 'is-active': countryViewMode === opt.value }"
              @click="countryViewMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </template>
        <EChart v-if="countryViewMode === 'pie'" :option="countryPieOption" :height="270" />
        <el-table v-else :data="areaCountryStats" size="small" height="270">
          <el-table-column label="国家/地区" min-width="116" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="area-type-cell">
                <i class="area-dot" :style="{ background: row.color }"></i>
                {{ row.country }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="targetsText" label="活跃目标" width="96" align="center" class-name="mono" />
          <el-table-column prop="sortiesText" label="活动航次" width="96" align="center" class-name="mono" />
          <el-table-column prop="shareText" label="航次占比" width="96" align="center" class-name="mono" />
          <el-table-column prop="mainModels" label="主力机型" min-width="180" show-overflow-tooltip />
        </el-table>
      </ChartPanel>
    </div>

    <!-- 第三行：区域空间热力密度分布 + 区域进出频次分布（支持按时/按天/按周/按月） -->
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

    <!-- 第四行：任务区域典型轨迹形态统计 + 区域活动强度变化（支持按天/按周/按月） -->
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
import { AREAS, COUNTRIES, HOURS, MODELS, TARGET_TYPES, TYPE_COLORS, mulberry32 } from '../../data/world.js'
import { getTaskAreas } from '../../store/tasks.js'
import { TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../../utils/chart.js'
import { fmtCoord } from '../../utils/geo.js'

const ACCENT = '#17c7bb'
const COUNTRY_PALETTE = ['#17c7bb', '#64b8ff', '#e6b01d', '#aa87f5', '#ef7777', '#35c3e6', '#9ae65c', '#f39c3d', '#7e5cf3', '#9ba8b8']
const MODEL_VIEW_MODES = [
  { value: 'model', label: '按型号' },
  { value: 'type', label: '按类型' },
  { value: 'table', label: '明细表' },
]
const COUNTRY_VIEW_MODES = [
  { value: 'pie', label: '占比分布' },
  { value: 'table', label: '明细表' },
]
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

// 机型属性元数据（类型、典型留空时长，对齐 world.js 机型字典）
const MODEL_META = {
  'F-16V Block 70/72': { type: '战斗机', avgStay: '1.8 小时' },
  'F-16CJ Blk 52': { type: '战斗机', avgStay: '1.6 小时' },
  'F-5E 虎II': { type: '战斗机', avgStay: '1.4 小时' },
  '幻影 F1CH': { type: '战斗机', avgStay: '1.5 小时' },
  '20F-ECM 电子干扰机': { type: '电子战飞机', avgStay: '2.4 小时' },
  '湾流 G550 预警机': { type: '预警机', avgStay: '3.2 小时' },
  '苍鹭 TP 无人机': { type: '无人机', avgStay: '4.1 小时' },
  'RQ-1 捕食者 XP': { type: '无人机', avgStay: '3.8 小时' },
  'CN-235MPA 巡逻机': { type: '侦察机', avgStay: '2.9 小时' },
  '超级空中国王 200T': { type: '侦察机', avgStay: '2.5 小时' },
  'BN-2T 巡逻机': { type: '反潜机', avgStay: '2.3 小时' },
  'KC-130H': { type: '加油机', avgStay: '2.6 小时' },
  'C-295M 运输机': { type: '运输机', avgStay: '1.7 小时' },
  'C-130H': { type: '运输机', avgStay: '1.9 小时' },
}

// 各预置监测空域的机型 × 国家/地区联合分布权重（兼顾空域任务性质与地理周边国家/地区口径）
const AREA_COMPOSITION_PROFILES = {
  'TA-A1': [
    { model: 'F-16V Block 70/72', country: '摩洛哥', weight: 24 },
    { model: 'F-5E 虎II', country: '摩洛哥', weight: 15 },
    { model: '20F-ECM 电子干扰机', country: '摩洛哥', weight: 12 },
    { model: '苍鹭 TP 无人机', country: '摩洛哥', weight: 10 },
    { model: 'CN-235MPA 巡逻机', country: '西班牙', weight: 12 },
    { model: '湾流 G550 预警机', country: '摩洛哥', weight: 8 },
    { model: '苍鹭 TP 无人机', country: '西撒哈拉', weight: 7 },
    { model: '超级空中国王 200T', country: '毛里塔尼亚', weight: 7 },
    { model: 'C-295M 运输机', country: '法国', weight: 6 },
    { model: '幻影 F1CH', country: '突尼斯', weight: 5 },
  ],
  'TA-A2': [
    { model: '超级空中国王 200T', country: '摩洛哥', weight: 22 },
    { model: 'CN-235MPA 巡逻机', country: '摩洛哥', weight: 16 },
    { model: '苍鹭 TP 无人机', country: '西撒哈拉', weight: 14 },
    { model: '20F-ECM 电子干扰机', country: '摩洛哥', weight: 12 },
    { model: 'F-16V Block 70/72', country: '摩洛哥', weight: 11 },
    { model: 'RQ-1 捕食者 XP', country: '毛里塔尼亚', weight: 9 },
    { model: 'C-295M 运输机', country: '马里', weight: 7 },
    { model: '湾流 G550 预警机', country: '西班牙', weight: 6 },
  ],
  'TA-B1': [
    { model: 'F-16V Block 70/72', country: '摩洛哥', weight: 26 },
    { model: '湾流 G550 预警机', country: '摩洛哥', weight: 18 },
    { model: 'F-16CJ Blk 52', country: '摩洛哥', weight: 14 },
    { model: '20F-ECM 电子干扰机', country: '摩洛哥', weight: 12 },
    { model: 'CN-235MPA 巡逻机', country: '西班牙', weight: 11 },
    { model: '幻影 F1CH', country: '法国', weight: 8 },
    { model: 'KC-130H', country: '突尼斯', weight: 6 },
    { model: 'C-130H', country: '意大利', weight: 5 },
  ],
  'TA-B2': [
    { model: '苍鹭 TP 无人机', country: '摩洛哥', weight: 25 },
    { model: 'RQ-1 捕食者 XP', country: '摩洛哥', weight: 17 },
    { model: 'F-16V Block 70/72', country: '摩洛哥', weight: 14 },
    { model: 'F-5E 虎II', country: '突尼斯', weight: 10 },
    { model: '超级空中国王 200T', country: '马里', weight: 9 },
    { model: 'C-295M 运输机', country: '尼日尔', weight: 8 },
    { model: '20F-ECM 电子干扰机', country: '利比亚', weight: 6 },
  ],
  'NA-S1': [
    { model: 'CN-235MPA 巡逻机', country: '西班牙', weight: 22 },
    { model: 'F-16V Block 70/72', country: '摩洛哥', weight: 19 },
    { model: '超级空中国王 200T', country: '摩洛哥', weight: 14 },
    { model: 'C-295M 运输机', country: '法国', weight: 12 },
    { model: '湾流 G550 预警机', country: '意大利', weight: 10 },
    { model: 'BN-2T 巡逻机', country: '突尼斯', weight: 8 },
    { model: 'KC-130H', country: '西班牙', weight: 6 },
  ],
  'NA-S2': [
    { model: 'F-5E 虎II', country: '摩洛哥', weight: 24 },
    { model: 'F-16CJ Blk 52', country: '摩洛哥', weight: 20 },
    { model: '幻影 F1CH', country: '摩洛哥', weight: 15 },
    { model: 'C-295M 运输机', country: '西班牙', weight: 11 },
    { model: 'C-130H', country: '法国', weight: 9 },
    { model: 'KC-130H', country: '突尼斯', weight: 7 },
    { model: 'CN-235MPA 巡逻机', country: '意大利', weight: 6 },
  ],
  'TA-C1': [
    { model: 'CN-235MPA 巡逻机', country: '摩洛哥', weight: 26 },
    { model: 'BN-2T 巡逻机', country: '摩洛哥', weight: 19 },
    { model: 'CN-235MPA 巡逻机', country: '西班牙', weight: 15 },
    { model: '苍鹭 TP 无人机', country: '摩洛哥', weight: 13 },
    { model: 'C-295M 运输机', country: '法国', weight: 9 },
    { model: '湾流 G550 预警机', country: '意大利', weight: 7 },
  ],
  'TA-D1': [
    { model: 'F-16V Block 70/72', country: '突尼斯', weight: 20 },
    { model: 'CN-235MPA 巡逻机', country: '西班牙', weight: 18 },
    { model: '湾流 G550 预警机', country: '意大利', weight: 16 },
    { model: '幻影 F1CH', country: '法国', weight: 14 },
    { model: '20F-ECM 电子干扰机', country: '利比亚', weight: 11 },
    { model: '苍鹭 TP 无人机', country: '摩洛哥', weight: 10 },
    { model: 'C-130H', country: '突尼斯', weight: 7 },
  ],
}

// 最大余数法按权重分配整数，确保各维度细分之和严格等于总计且无矛盾
function allocateIntegers(total, weights) {
  const n = weights.length
  if (!n) return []
  const safeTotal = Math.max(0, Math.round(total))
  if (safeTotal === 0) return weights.map(() => 0)
  const sumW = weights.reduce((s, w) => s + Math.max(0.01, w), 0) || 1
  const baseMin = safeTotal >= n ? 1 : 0
  const remainTotal = safeTotal - baseMin * n
  const raw = weights.map((w) => (Math.max(0.01, w) / sumW) * remainTotal)
  const floors = raw.map((v) => baseMin + Math.floor(v))
  const diff = safeTotal - floors.reduce((s, v) => s + v, 0)
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v), w: weights[i] }))
    .sort((a, b) => b.frac - a.frac || b.w - a.w)
  for (let k = 0; k < diff; k++) {
    floors[order[k % n].i] += 1
  }
  return floors
}

function resolveModelType(model) {
  if (MODEL_META[model]?.type) return MODEL_META[model].type
  for (const tp of TARGET_TYPES) {
    if ((MODELS[tp] || []).includes(model)) return tp
  }
  return '战斗机'
}

// 为任务内自绘自定义多边形按坐标与名称确定性生成区域机型×国家/地区画像
function buildCustomAreaProfile(area) {
  const key = `${area?.id || 'custom'}-${area?.name || ''}`
  let seed = 20261111
  for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) >>> 0
  const rand = mulberry32(seed)
  const lon = Array.isArray(area?.center) ? area.center[0] : -7.5
  const lat = Array.isArray(area?.center) ? area.center[1] : 31.0

  // 按经纬度象限选择符合地理态势的周边国家/地区池
  let countryPool
  if (lat >= 34.0) {
    countryPool = ['摩洛哥', '西班牙', '法国', '意大利', '突尼斯', '利比亚']
  } else if (lon >= -3.5) {
    countryPool = ['突尼斯', '摩洛哥', '利比亚', '法国', '尼日尔', '马里']
  } else if (lat <= 28.5) {
    countryPool = ['摩洛哥', '西撒哈拉', '毛里塔尼亚', '西班牙', '马里', '法国']
  } else {
    countryPool = ['摩洛哥', '西班牙', '突尼斯', '法国', '毛里塔尼亚', '西撒哈拉']
  }

  const allModels = Object.keys(MODEL_META)
  const pickedModels = []
  const poolCopy = [...allModels]
  for (let i = 0; i < 7 && poolCopy.length; i++) {
    const idx = Math.floor(rand() * poolCopy.length)
    pickedModels.push(poolCopy.splice(idx, 1)[0])
  }

  return pickedModels.map((model, idx) => ({
    model,
    country: idx < 3 ? countryPool[0] : countryPool[1 + ((idx - 3) % (countryPool.length - 1))],
    weight: Math.max(5, Math.round((24 - idx * 2.5) * (0.8 + rand() * 0.4))),
  }))
}

const props = defineProps({
  task: { type: Object, required: true },
})

const modelViewMode = ref('model')
const countryViewMode = ref('pie')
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
    modelViewMode.value = 'model'
    countryViewMode.value = 'pie'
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

// 区域内机型 × 国家/地区统一事实明细（支持任务参数中的类型、型号、国家/地区联动筛选，并与 KPI 严格对齐）
const areaJointRows = computed(() => {
  const area = activeArea.value
  const baseProfile = AREA_COMPOSITION_PROFILES[area?.id] || buildCustomAreaProfile(area)
  const p = props.task?.params || {}
  const fTypes = Array.isArray(p.targetTypes) ? p.targetTypes.filter(Boolean) : []
  const fModels = Array.isArray(p.targetModels) ? p.targetModels.filter(Boolean) : []
  const fCountries = Array.isArray(p.targetCountries) ? p.targetCountries.filter(Boolean) : []

  let candidates = baseProfile.map((item) => ({
    ...item,
    type: resolveModelType(item.model),
  }))

  if (fTypes.length) {
    const matched = candidates.filter((c) => fTypes.includes(c.type))
    if (matched.length) candidates = matched
    else {
      const fallbackCountries = fCountries.length ? fCountries : ['摩洛哥', '西班牙', '突尼斯']
      candidates = fTypes.flatMap((tp, ti) =>
        (MODELS[tp] || []).slice(0, 2).map((model, mi) => ({
          model,
          type: tp,
          country: fallbackCountries[(ti + mi) % fallbackCountries.length],
          weight: Math.max(6, 20 - ti * 3 - mi * 4),
        }))
      )
    }
  }

  if (fModels.length) {
    const matched = candidates.filter((c) => fModels.includes(c.model))
    if (matched.length) candidates = matched
    else {
      const fallbackCountries = fCountries.length ? fCountries : ['摩洛哥', '西班牙', '突尼斯']
      candidates = fModels.map((model, idx) => ({
        model,
        type: resolveModelType(model),
        country: fallbackCountries[idx % fallbackCountries.length],
        weight: Math.max(6, 22 - idx * 3),
      }))
    }
  }

  if (fCountries.length) {
    const matched = candidates.filter((c) => fCountries.includes(c.country))
    if (matched.length) candidates = matched
    else {
      const baseModels = candidates.length ? candidates.slice(0, Math.max(3, fCountries.length)) : baseProfile.slice(0, 4)
      candidates = fCountries.flatMap((country, ci) =>
        baseModels.slice(0, 2).map((m, mi) => ({
          model: m.model,
          type: resolveModelType(m.model),
          country,
          weight: Math.max(6, 20 - ci * 3 - mi * 4),
        }))
      )
    }
  }

  // 若过滤后条目过多超出活跃目标数，按权重截取 Top N，避免出现「航次 > 0 但目标数 = 0」
  const sorted = [...candidates].sort((a, b) => b.weight - a.weight)
  const capped = sorted.slice(0, Math.max(1, Math.min(sorted.length, scaledTargetCount.value)))
  const weights = capped.map((c) => c.weight)
  const sortieAlloc = allocateIntegers(scaledRecords.value, weights)
  const targetAlloc = allocateIntegers(scaledTargetCount.value, weights)

  return capped.map((c, idx) => ({
    model: c.model,
    type: c.type,
    country: c.country,
    avgStay: MODEL_META[c.model]?.avgStay || '2.0 小时',
    sorties: sortieAlloc[idx],
    targets: targetAlloc[idx],
  }))
})

// 1. 区域内机型统计（按型号聚合）
const areaModelStats = computed(() => {
  const map = new Map()
  for (const row of areaJointRows.value) {
    if (!map.has(row.model)) {
      map.set(row.model, {
        model: row.model,
        type: row.type,
        color: TYPE_COLORS[row.type] || ACCENT,
        avgStay: row.avgStay,
        targets: 0,
        sorties: 0,
        countryWeights: new Map(),
      })
    }
    const item = map.get(row.model)
    item.targets += row.targets
    item.sorties += row.sorties
    item.countryWeights.set(row.country, (item.countryWeights.get(row.country) || 0) + row.sorties)
  }
  const total = scaledRecords.value || 1
  return [...map.values()]
    .sort((a, b) => b.sorties - a.sorties || b.targets - a.targets)
    .map((item) => {
      const sortedCountries = [...item.countryWeights.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([c]) => c)
      const sharePct = (item.sorties / total) * 100
      return {
        model: item.model,
        type: item.type,
        color: item.color,
        avgStay: item.avgStay,
        targets: item.targets,
        sorties: item.sorties,
        share: +sharePct.toFixed(1),
        shareText: `${sharePct.toFixed(1)}%`,
        targetsText: `${item.targets} 架`,
        sortiesText: `${item.sorties} 次`,
        primaryCountry: sortedCountries[0] || COUNTRIES[0],
        countryText: sortedCountries.join(' / '),
      }
    })
})

// 2. 区域内目标类型统计（按类型聚合，与按型号口径严格一致）
const areaTypeStats = computed(() => {
  const map = new Map()
  for (const row of areaModelStats.value) {
    if (!map.has(row.type)) {
      map.set(row.type, {
        type: row.type,
        color: TYPE_COLORS[row.type] || ACCENT,
        targets: 0,
        sorties: 0,
        models: [],
      })
    }
    const item = map.get(row.type)
    item.targets += row.targets
    item.sorties += row.sorties
    item.models.push(row.model)
  }
  const total = scaledRecords.value || 1
  return [...map.values()]
    .sort((a, b) => b.sorties - a.sorties)
    .map((item) => {
      const sharePct = (item.sorties / total) * 100
      return {
        type: item.type,
        color: item.color,
        targets: item.targets,
        sorties: item.sorties,
        share: +sharePct.toFixed(1),
        shareText: `${sharePct.toFixed(1)}%`,
        modelCount: item.models.length,
        mainModels: item.models.slice(0, 2).join('、'),
      }
    })
})

// 3. 区域内国家/地区分布统计（与机型统计同源）
const areaCountryStats = computed(() => {
  const map = new Map()
  for (const row of areaJointRows.value) {
    if (!map.has(row.country)) {
      map.set(row.country, {
        country: row.country,
        targets: 0,
        sorties: 0,
        modelWeights: new Map(),
      })
    }
    const item = map.get(row.country)
    item.targets += row.targets
    item.sorties += row.sorties
    item.modelWeights.set(row.model, (item.modelWeights.get(row.model) || 0) + row.sorties)
  }
  const total = scaledRecords.value || 1
  return [...map.values()]
    .sort((a, b) => b.sorties - a.sorties || b.targets - a.targets)
    .map((item, idx) => {
      const sortedModels = [...item.modelWeights.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([m]) => m)
      const sharePct = (item.sorties / total) * 100
      return {
        country: item.country,
        color: COUNTRY_PALETTE[idx % COUNTRY_PALETTE.length],
        targets: item.targets,
        sorties: item.sorties,
        share: +sharePct.toFixed(1),
        shareText: `${sharePct.toFixed(1)}%`,
        targetsText: `${item.targets} 架`,
        sortiesText: `${item.sorties} 次`,
        modelCount: sortedModels.length,
        mainModels: sortedModels.slice(0, 2).join('、'),
      }
    })
})

const overviewMainModelText = computed(() => {
  const list = areaModelStats.value
  if (!list.length) return '—'
  if (list.length === 1) return `${list[0].model} (${list[0].shareText})`
  return `${list[0].model} 等 ${list.length} 型`
})

const overviewCountryText = computed(() => {
  const list = areaCountryStats.value
  if (!list.length) return '—'
  if (list.length <= 2) return list.map((c) => c.country).join('、')
  return `${list[0].country}、${list[1].country} 等 ${list.length} 个`
})

const modelStatNote = computed(() => {
  const list = areaModelStats.value
  if (!list.length) return '暂无机型统计'
  const top = list[0]
  if (modelViewMode.value === 'type') {
    const topType = areaTypeStats.value[0]
    return `共 ${areaTypeStats.value.length} 类 · 主力 ${topType?.type || '—'} (${topType?.shareText || '0%'})`
  }
  return `共 ${list.length} 型 · 主力 ${top.model} (${top.shareText})`
})

const countryStatNote = computed(() => {
  const list = areaCountryStats.value
  if (!list.length) return '暂无国家/地区统计'
  const top = list[0]
  return `共 ${list.length} 个国家/地区 · 首位 ${top.country} (${top.shareText})`
})

const mainTypesText = computed(() => {
  const topTypes = areaTypeStats.value.slice(0, 3).map((x) => x.type)
  return topTypes.length ? topTypes.join(' / ') : data.value.overview.mainTypes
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
  const modelList = areaModelStats.value.length
    ? areaModelStats.value
    : [
        { model: 'F-16V Block 70/72', primaryCountry: '摩洛哥' },
        { model: '20F-ECM 电子干扰机', primaryCountry: '摩洛哥' },
        { model: 'F-5E 虎II', primaryCountry: '摩洛哥' },
        { model: '苍鹭 TP 无人机', primaryCountry: '西撒哈拉' },
        { model: '湾流 G550 预警机', primaryCountry: '西班牙' },
      ]
  return top.map((cell, idx) => {
    const picked = modelList[idx % modelList.length]
    return {
      sector: `${activeArea.value.id}-G${idx + 1} 核心栅格`,
      coord: fmtCoord(d.lonBins[cell[0]], d.latBins[cell[1]], 2),
      density: `${Math.max(2, Math.round(cell[2] * filterScale.value))} 航次`,
      dominant: picked.model,
      country: picked.primaryCountry,
    }
  })
})

const modelBarOption = computed(() => {
  const rows = areaModelStats.value.slice(0, 8)
  return {
    tooltip: {
      ...TOOLTIP,
      axisPointer: { type: 'shadow' },
      formatter(params) {
        const p = Array.isArray(params) ? params[0] : params
        const row = rows[p?.dataIndex]
        if (!row) return ''
        return (
          `<div style="min-width:210px">` +
          `<div style="margin-bottom:4px;font-weight:600;color:#ebf4fe">${row.model}</div>` +
          `<div style="line-height:22px">目标类型：<b style="color:${row.color}">${row.type}</b></div>` +
          `<div style="line-height:22px">国家/地区：<b>${row.countryText}</b></div>` +
          `<div style="line-height:22px">活动航次：<b>${row.sorties} 次</b>（占比 ${row.shareText}）</div>` +
          `<div style="line-height:22px">活跃目标：<b>${row.targets} 架</b> · 平均留空 ${row.avgStay}</div>` +
          `</div>`
        )
      },
    },
    grid: { left: 10, right: 112, top: 10, bottom: 24, containLabel: true },
    xAxis: {
      ...valAxis(),
      splitNumber: 4,
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: rows.map((r) => r.model),
      axisLine: { lineStyle: { color: '#243b57' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#d6e4f2',
        fontSize: 14,
        width: 158,
        overflow: 'truncate',
      },
    },
    series: [
      {
        name: '活动航次',
        type: 'bar',
        barMaxWidth: 16,
        data: rows.map((r) => ({
          value: r.sorties,
          itemStyle: { color: r.color, borderRadius: [0, 3, 3, 0] },
        })),
        label: {
          show: true,
          position: 'right',
          distance: 8,
          color: '#cfe0f0',
          fontSize: 14,
          fontFamily: 'Consolas, monospace',
          formatter: (p) => {
            const row = rows[p.dataIndex]
            return row ? `${row.sorties}次 (${row.shareText})` : ''
          },
        },
      },
    ],
  }
})

const typeBarOption = computed(() => {
  const rows = areaTypeStats.value
  return {
    tooltip: {
      ...TOOLTIP,
      axisPointer: { type: 'shadow' },
      formatter(params) {
        const p = Array.isArray(params) ? params[0] : params
        const row = rows[p?.dataIndex]
        if (!row) return ''
        return (
          `<div style="min-width:200px">` +
          `<div style="margin-bottom:4px;font-weight:600;color:${row.color}">${row.type}</div>` +
          `<div style="line-height:22px">活动航次：<b>${row.sorties} 次</b>（占比 ${row.shareText}）</div>` +
          `<div style="line-height:22px">活跃目标：<b>${row.targets} 架</b> · 涉及 ${row.modelCount} 种机型</div>` +
          `<div style="line-height:22px;color:#9ec5ea">主力机型：${row.mainModels}</div>` +
          `</div>`
        )
      },
    },
    grid: { left: 10, right: 112, top: 10, bottom: 24, containLabel: true },
    xAxis: {
      ...valAxis(),
      splitNumber: 4,
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: rows.map((r) => r.type),
      axisLine: { lineStyle: { color: '#243b57' } },
      axisTick: { show: false },
      axisLabel: { color: '#d6e4f2', fontSize: 14 },
    },
    series: [
      {
        name: '活动航次',
        type: 'bar',
        barMaxWidth: 18,
        data: rows.map((r) => ({
          value: r.sorties,
          itemStyle: { color: r.color, borderRadius: [0, 3, 3, 0] },
        })),
        label: {
          show: true,
          position: 'right',
          distance: 8,
          color: '#cfe0f0',
          fontSize: 14,
          fontFamily: 'Consolas, monospace',
          formatter: (p) => {
            const row = rows[p.dataIndex]
            return row ? `${row.sorties}次 (${row.shareText})` : ''
          },
        },
      },
    ],
  }
})

const countryPieOption = computed(() => {
  const rows = areaCountryStats.value
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter(p) {
        const row = rows[p?.dataIndex]
        if (!row) return ''
        return (
          `<div style="min-width:210px">` +
          `<div style="margin-bottom:4px;font-weight:600;color:#ebf4fe">${row.country}</div>` +
          `<div style="line-height:22px">活动航次：<b>${row.sorties} 次</b>（占比 ${row.shareText}）</div>` +
          `<div style="line-height:22px">活跃目标：<b>${row.targets} 架</b> · 涉及 ${row.modelCount} 种机型</div>` +
          `<div style="line-height:22px;color:#9ec5ea">主力机型：${row.mainModels}</div>` +
          `</div>`
        )
      },
    },
    title: {
      text: `${scaledRecords.value} 次`,
      subtext: `${rows.length} 个国家/地区`,
      left: '29.5%',
      top: '42.5%',
      padding: 0,
      textAlign: 'center',
      itemGap: 4,
      textStyle: {
        color: '#ebf4fe',
        fontSize: 20,
        fontWeight: 600,
        fontFamily: 'Consolas, monospace',
      },
      subtextStyle: {
        color: '#8b9cb0',
        fontSize: 14,
      },
    },
    legend: {
      type: 'scroll',
      orient: 'vertical',
      left: '54%',
      top: 'middle',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 12,
      icon: 'roundRect',
      pageTextStyle: { color: '#8b9cb0', fontSize: 14 },
      formatter: (name) => {
        const row = rows.find((r) => r.country === name)
        if (!row) return name
        return `{name|${name}}{val|${row.sorties}次}{pct|${row.shareText}}`
      },
      textStyle: {
        rich: {
          name: { width: 76, color: '#d6e4f2', fontSize: 14, padding: [0, 4, 0, 2] },
          val: { width: 58, align: 'right', color: '#e2ecf5', fontSize: 14, fontFamily: 'Consolas, monospace', fontWeight: 600 },
          pct: { width: 56, align: 'right', color: '#8b9cb0', fontSize: 14, fontFamily: 'Consolas, monospace' },
        },
      },
    },
    series: [
      {
        name: '国家/地区分布',
        type: 'pie',
        radius: ['46%', '72%'],
        center: ['30%', '50%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: {
          borderColor: '#0b1726',
          borderWidth: 2,
          borderRadius: 3,
        },
        emphasis: {
          scale: true,
          scaleSize: 5,
        },
        data: rows.map((r) => ({
          name: r.country,
          value: r.sorties,
          itemStyle: { color: r.color },
        })),
      },
    ],
  }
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
  grid-template-columns: 1.28fr 1fr;
}
.area-overview-kv {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.area-type-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.area-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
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
