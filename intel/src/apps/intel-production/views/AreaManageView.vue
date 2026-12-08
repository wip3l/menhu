<template>
  <section class="ip-shell area-mgr-page">
    <header class="ip-card ip-head-bar">
      <div class="ip-head-left">
        <span class="ip-section-title" style="--ip-accent: #17c7bb">GIS 监测区域管理</span>
        <span class="ip-count-pill">
          已纳管 <b>{{ taskStore.areas.length }}</b> 个空域 ·
          {{ heatMode === 'radar' ? '首点开机(暖色) / 末点关机(冷色) 双色热力辅助划区与落区筛选' : '可参考轨迹热力梯度手绘划定任务区域' }}
        </span>
      </div>
      <div class="ip-head-right">
        <el-button size="small" @click="handleReset">恢复默认区域</el-button>
        <el-button size="small" type="primary" @click="startNewDraw">
          <i class="iconfont icon-brush"></i>手绘新增区域
        </el-button>
      </div>
    </header>

    <!-- 热力梯度控制条（支持 目标轨迹 | 雷达开关机 切换，共用通用搜索与时间范围） -->
    <div class="ip-card am-heat-bar">
      <div class="am-heat-toggle">
        <el-switch v-model="heatFilter.enabled" size="small" />
        <div class="am-heat-mode-switch" role="tablist" aria-label="热力图层类型">
          <button
            type="button"
            role="tab"
            :aria-selected="heatMode === 'trajectory'"
            :class="{ 'is-active': heatMode === 'trajectory' }"
            :disabled="!heatFilter.enabled"
            @click="switchHeatMode('trajectory')"
          >
            目标轨迹
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="heatMode === 'radar'"
            :class="{ 'is-active': heatMode === 'radar' }"
            :disabled="!heatFilter.enabled"
            @click="switchHeatMode('radar')"
          >
            雷达开关机
          </button>
        </div>
      </div>
      <i class="am-heat-sep" aria-hidden="true"></i>
      <UniversalSearchBar
        ref="searchBarRef"
        v-model:keyword="activeKeyword"
        v-model:rules="activeRules"
        :fields="activeSearchFields"
        :presets="activeSearchPresets"
        :disabled="!heatFilter.enabled"
        :match-counter="previewActiveCount"
        input-width="218px"
        :placeholder="heatMode === 'radar' ? '搜索辐射源、雷达、型号…' : '搜索目标、型号、编号…'"
        :dialog-title="heatMode === 'radar' ? '雷达开关机 · 通用条件筛选' : '目标轨迹热力 · 通用条件筛选'"
        :unit-label="heatMode === 'radar' ? '次辐射段' : '点'"
      />
      <i class="am-heat-sep" aria-hidden="true"></i>
      <div class="am-heat-field">
        <label>时间范围</label>
        <el-date-picker
          v-model="heatFilter.timeRange"
          type="daterange"
          size="small"
          value-format="YYYY-MM-DD"
          range-separator="~"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          :disabled="!heatFilter.enabled"
          style="width: 200px; flex: 0 0 200px"
        />
      </div>
      <div class="am-heat-presets">
        <button
          type="button"
          :class="{ 'is-active': activePreset === '30d' }"
          :disabled="!heatFilter.enabled"
          @click="applyHeatPreset('30d')"
        >
          近30天
        </button>
        <button
          type="button"
          :class="{ 'is-active': activePreset === '90d' }"
          :disabled="!heatFilter.enabled"
          @click="applyHeatPreset('90d')"
        >
          近90天
        </button>
        <button
          type="button"
          :class="{ 'is-active': activePreset === '180d' }"
          :disabled="!heatFilter.enabled"
          @click="applyHeatPreset('180d')"
        >
          近半年
        </button>
      </div>
      <div class="am-heat-spacer"></div>
      <div v-if="heatFilter.enabled && heatMode === 'trajectory'" class="am-heat-meta">
        <span class="am-heat-stat">轨迹样本 <b class="mono">{{ heatResult.totalPoints.toLocaleString('zh-CN') }}</b> 点</span>
        <div class="am-heat-scale" title="轨迹核密度梯度（低密度 → 高密度热点）">
          <span>低</span>
          <i class="am-heat-ramp"></i>
          <span>高</span>
        </div>
      </div>
      <div v-else-if="heatFilter.enabled && heatMode === 'radar'" class="am-heat-meta am-heat-meta--radar">
        <div
          v-if="radarFilter.eventMode !== 'off'"
          class="am-heat-dual-item"
          title="雷达首点（开机点）暖色核密度梯度"
        >
          <span class="am-heat-stat">开机 <b class="mono is-warm">{{ radarResult.onCount }}</b></span>
          <i class="am-heat-ramp is-warm"></i>
        </div>
        <div
          v-if="radarFilter.eventMode !== 'on'"
          class="am-heat-dual-item"
          title="雷达末点（关机点）冷色核密度梯度"
        >
          <span class="am-heat-stat">关机 <b class="mono is-cool">{{ radarResult.offCount }}</b></span>
          <i class="am-heat-ramp is-cool"></i>
        </div>
      </div>
      <span v-else class="am-heat-off">热力图层已关闭</span>
    </div>

    <!-- 雷达开关机专项控制与监测区域空间筛选条（仅雷达开关机模式显示） -->
    <div v-if="heatFilter.enabled && heatMode === 'radar'" class="ip-card am-radar-bar">
      <div class="am-radar-seg" role="group" aria-label="开关机事件展示">
        <button
          type="button"
          :class="{ 'is-active': radarFilter.eventMode === 'both' }"
          @click="radarFilter.eventMode = 'both'"
        >
          全部开关机
        </button>
        <button
          type="button"
          :class="{ 'is-active is-warm': radarFilter.eventMode === 'on' }"
          @click="radarFilter.eventMode = 'on'"
        >
          仅开机点
        </button>
        <button
          type="button"
          :class="{ 'is-active is-cool': radarFilter.eventMode === 'off' }"
          @click="radarFilter.eventMode = 'off'"
        >
          仅关机点
        </button>
      </div>

      <i class="am-heat-sep" aria-hidden="true"></i>

      <div class="am-heat-field">
        <label>区域筛选</label>
        <el-select
          v-model="radarFilter.scopeAreaIds"
          size="small"
          multiple
          collapse-tags
          collapse-tags-tooltip
          clearable
          placeholder="全部空域（不限区域）"
          style="width: 196px; flex: 0 0 196px"
        >
          <el-option v-for="a in taskStore.areas" :key="a.id" :label="a.name" :value="a.id" />
        </el-select>
      </div>

      <div class="am-heat-field">
        <label>空间关系</label>
        <el-select
          v-model="radarFilter.spatialMode"
          size="small"
          :disabled="!radarFilter.scopeAreaIds.length"
          placeholder="选区后启用"
          style="width: 168px; flex: 0 0 168px"
        >
          <el-option
            v-for="m in RADAR_SPATIAL_MODES"
            :key="m.value"
            :label="m.label"
            :value="m.value"
          />
        </el-select>
      </div>

      <button
        v-if="!form.isNew && form.id"
        type="button"
        class="am-radar-pill"
        :class="{ 'is-active': isFocusedOnCurrentArea }"
        :title="isFocusedOnCurrentArea ? '取消限定当前区域，恢复全部空域' : `将开关机热力限定在「${form.name}」内`"
        @click="toggleFocusCurrentArea"
      >
        {{ isFocusedOnCurrentArea ? `已聚焦：${form.id}` : `聚焦当前区 (${form.id})` }}
      </button>

      <button
        v-if="radarFilter.scopeAreaIds.length > 0"
        type="button"
        class="am-radar-pill"
        :class="{ 'is-active': radarFilter.showFlowLinks }"
        title="叠加所选区域命中的开机点 → 关机点虚线流向"
        @click="radarFilter.showFlowLinks = !radarFilter.showFlowLinks"
      >
        开关机流向
      </button>

      <div class="am-heat-spacer"></div>
      <span class="am-radar-summary">
        命中辐射段 <b class="mono">{{ radarResult.sessionCount }}</b> 次
        <template v-if="radarFilter.scopeAreaIds.length">
          · {{ activeSpatialLabel }}
        </template>
      </span>
    </div>

    <!-- 已生效的高级条件标签条（无条件时自动隐藏，不占高度） -->
    <UniversalSearchTags
      v-if="heatFilter.enabled"
      v-model:rules="activeRules"
      :fields="activeSearchFields"
      @edit="openConditionDialog"
    />

    <div class="am-grid">
      <!-- 左侧：GIS 地图（底图叠加单/双色带热力梯度 + 自由手绘 & 多边形点选） -->
      <div class="ip-gis-wrap am-map">
        <AMapGis
          :areas="taskStore.areas"
          :links="activeRadarLinks"
          :heatmap-points="heatMode === 'trajectory' ? heatResult.points : []"
          :heatmap-layers="activeHeatmapLayers"
          :heatmap-visible="heatFilter.enabled"
          :interactive="drawing"
          :draw-mode="drawMode"
          :draft-coords="draftCoords"
          :draft-color="activeColor"
          :selected-area-id="form.isNew ? '' : form.id"
          :show-legend="false"
          :show-area-labels="true"
          height="100%"
          @draft-change="onDraftChange"
          @draft-complete="onDraftComplete"
          @draft-too-short="onDraftTooShort"
          @area-click="selectArea"
        />

        <!-- 手绘模式悬浮控制条 -->
        <div v-if="drawing" class="am-draw-bar">
          <div class="am-mode-switch">
            <button
              type="button"
              :class="{ 'is-active': drawMode === 'freehand' }"
              @click="switchDrawMode('freehand')"
            >
              <i class="iconfont icon-brush"></i>自由手绘
            </button>
            <button
              type="button"
              :class="{ 'is-active': drawMode === 'polygon' }"
              @click="switchDrawMode('polygon')"
            >
              <i class="iconfont icon-area"></i>多边形点选
            </button>
          </div>
          <span class="am-draw-hint">
            <template v-if="drawMode === 'freehand'">
              按住鼠标左键在地图拖动勾勒轮廓，松开自动闭合
            </template>
            <template v-else>
              点击地图依次加点，双击或点「完成闭合」结束（已选 {{ draftCoords.length }} 点）
            </template>
          </span>
          <div class="am-draw-ops">
            <el-button
              v-if="drawMode === 'polygon' && draftCoords.length > 0"
              size="small"
              @click="undoPoint"
            >
              撤销一点
            </el-button>
            <el-button
              v-if="drawMode === 'polygon' && draftCoords.length >= 3"
              size="small"
              type="primary"
              @click="finishPolygon"
            >
              完成闭合
            </el-button>
            <el-button v-if="draftCoords.length > 0" size="small" @click="clearDraft">清空</el-button>
            <el-button size="small" @click="exitDrawing">退出手绘</el-button>
          </div>
        </div>

        <!-- 非手绘态提示条 -->
        <span v-else class="ip-gis-tag">
          <template v-if="heatFilter.enabled && heatMode === 'radar'">
            暖色(红橙)：雷达开机点 · 冷色(青蓝)：雷达关机点{{ radarResult.topOnHotspot ? ` · 高频开机：${radarResult.topOnHotspot.name}` : '' }}
          </template>
          <template v-else>
            红色：任务区域 · 青色：普通监测区域{{ heatFilter.enabled && heatResult.topHotspots.length ? ` · 热力峰值：${heatResult.topHotspots[0].name}` : '' }}
          </template>
        </span>
      </div>

      <!-- 右侧：区域列表 + 手绘属性表单 -->
      <div class="am-side">
        <div class="ip-card am-list-card">
          <header class="am-card-head">
            <span class="ip-section-title" style="--ip-accent: #17c7bb">监测区域清单</span>
          </header>
          <div class="am-table-wrap">
            <el-table
              :data="taskStore.areas"
              size="small"
              height="100%"
              highlight-current-row
              @row-click="selectArea"
            >
              <el-table-column prop="id" label="编码" width="68" class-name="mono" />
              <el-table-column prop="name" label="区域名称" min-width="115" show-overflow-tooltip />
              <el-table-column label="类型" width="84" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.kind === 'task' ? 'danger' : 'info'" size="small" effect="plain">
                    {{ row.kind === 'task' ? (row.taskKind || '任务区') : '普通区' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="132" fixed="right">
                <template #default="{ row }">
                  <div class="am-row-ops">
                    <el-button link type="primary" size="small" @click.stop="redrawArea(row)">重绘</el-button>
                    <el-button link type="primary" size="small" @click.stop="createTaskForArea(row)">分析</el-button>
                    <el-button v-if="row.custom" link type="danger" size="small" @click.stop="handleDelete(row.id)">删除</el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>

        <div class="ip-card am-form-card">
          <header class="am-card-head am-form-head">
            <span class="ip-section-title" :style="{ '--ip-accent': activeColor }">
              {{ form.isNew ? '手绘划定新监测区域' : `编辑区域 · ${form.id}` }}
            </span>
            <el-tag v-if="drawing" size="small" type="warning" effect="plain">手绘中</el-tag>
          </header>

          <div class="am-form-body">
            <!-- 手绘边界状态面板 -->
            <div class="am-sketch-box" :class="{ 'is-active': drawing, 'is-ready': effectiveCoords.length >= 3 }">
              <div class="am-sketch-top">
                <span class="am-sketch-label">
                  <i class="iconfont icon-brush"></i>
                  手绘区域轮廓
                </span>
                <div class="am-sketch-btns">
                  <el-button
                    size="small"
                    :type="drawing ? 'warning' : 'primary'"
                    plain
                    @click="toggleDrawFromForm"
                  >
                    {{ drawing ? '退出手绘' : (effectiveCoords.length >= 3 ? '重新手绘' : '开始手绘') }}
                  </el-button>
                  <el-button
                    v-if="draftCoords.length > 0"
                    size="small"
                    link
                    type="danger"
                    @click="clearDraft"
                  >
                    清除草稿
                  </el-button>
                </div>
              </div>

              <div v-if="effectiveCoords.length >= 3" class="am-geo-metrics">
                <div><span>轮廓顶点</span><b class="mono">{{ effectiveCoords.length }} 个</b></div>
                <div><span>几何中心</span><b class="mono">{{ geoStats.centerText }}</b></div>
                <div><span>估算面积</span><b class="mono">{{ geoStats.areaText }}</b></div>
              </div>
              <div
                v-if="heatMode === 'radar' && effectiveCoords.length >= 3"
                class="am-radar-zone-stats"
              >
                <div class="am-rz-grid">
                  <div><span>区内开机</span><b class="mono is-warm">{{ polygonRadarStats.onInCount }} 次</b></div>
                  <div><span>区内关机</span><b class="mono is-cool">{{ polygonRadarStats.offInCount }} 次</b></div>
                  <div><span>完整开关</span><b class="mono">{{ polygonRadarStats.bothInCount }} 次</b></div>
                  <div><span>跨区进出</span><b class="mono">{{ polygonRadarStats.crossCount }} 次</b></div>
                </div>
                <div class="am-rz-foot">
                  <span class="am-rz-tendency">
                    {{ polygonRadarStats.tendency }} · {{ polygonRadarStats.topEmitter }}
                  </span>
                  <button
                    v-if="!form.isNew && form.id"
                    type="button"
                    class="am-rz-link"
                    @click="toggleFocusCurrentArea"
                  >
                    {{ isFocusedOnCurrentArea ? '取消区域筛选' : '按此区筛热力' }}
                  </button>
                </div>
              </div>
              <p v-else class="am-sketch-empty">
                {{
                  drawing
                    ? (drawMode === 'freehand'
                      ? '请在左侧地图按住鼠标左键自由勾勒区域边界，松开自动闭合。'
                      : `已点选 ${draftCoords.length} 个顶点，至少需要 3 个顶点闭合区域。`)
                    : '尚未绘制边界，点击「开始手绘」在左侧地图直接勾勒空域范围。'
                }}
              </p>
            </div>

            <!-- 区域属性表单 -->
            <div class="am-form-grid">
              <div class="am-field span-2">
                <label>区域名称 <i class="req">*</i></label>
                <el-input v-model="form.name" size="small" placeholder="例如：贝沙尔前沿电子警戒区" />
              </div>
              <div class="am-field">
                <label>区域性质</label>
                <el-select v-model="form.kind" size="small" style="width: 100%">
                  <el-option label="任务区域" value="task" />
                  <el-option label="普通区域" value="normal" />
                </el-select>
              </div>
              <div class="am-field">
                <label>任务类型</label>
                <el-select v-model="form.taskKind" size="small" :disabled="form.kind !== 'task'" style="width: 100%">
                  <el-option v-for="tk in TASK_KINDS" :key="tk" :label="tk" :value="tk" />
                </el-select>
              </div>
              <div class="am-field span-2">
                <label>区域说明</label>
                <el-input v-model="form.note" size="small" placeholder="空域用途与监测重点" />
              </div>
            </div>
          </div>

          <footer class="am-form-foot">
            <el-button v-if="form.isNew" size="small" @click="cancelNew">取消</el-button>
            <el-button
              size="small"
              type="primary"
              :disabled="form.isNew && draftCoords.length < 3"
              @click="handleSave"
            >
              {{ form.isNew ? '确认划定区域' : '保存区域修改' }}
            </el-button>
          </footer>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import AMapGis from '../components/AMapGis.vue'
import UniversalSearchBar from '../components/UniversalSearchBar.vue'
import UniversalSearchTags from '../components/UniversalSearchTags.vue'
import { TASK_KINDS } from '../data/world.js'
import { HEATMAP_FILTER_PRESETS, HEATMAP_SEARCH_FIELDS, queryTrajectoryHeatmap } from '../data/heatmap.js'
import {
  queryRadarSwitchHeatmap,
  RADAR_SPATIAL_MODES,
  RADAR_SWITCH_FIELDS,
  RADAR_SWITCH_PRESETS,
  summarizePolygonRadarSwitch,
} from '../data/radarSwitchHeatmap.js'
import { summarizeRules } from '../utils/conditionQuery.js'
import { fmtCoord } from '../utils/geo.js'
import { removeArea, resetDefaultAreas, saveArea, taskStore } from '../store/tasks.js'
import '../styles.css'

const router = useRouter()
const searchBarRef = ref(null)

// 热力图层模式：'trajectory'（融合目标轨迹） | 'radar'（雷达开关机首尾点）
const heatMode = ref('trajectory')

// 目标轨迹热力梯度筛选状态（默认开启，直接展示全量轨迹热力供手绘参考）
const heatFilter = reactive({
  enabled: true,
  keyword: '',
  rules: null,
  timeRange: ['2026-04-01', '2026-09-30'],
})

// 雷达开关机热力独立筛选状态（与目标轨迹互不干扰，切回时保留各自条件）
const radarFilter = reactive({
  keyword: '',
  rules: null,
  eventMode: 'both', // 'both' | 'on' | 'off'
  scopeAreaIds: [],
  spatialMode: 'any_in', // 'any_in' | 'on_in' | 'off_in' | 'both_in' | 'cross'
  showFlowLinks: false,
})

const switchHeatMode = (mode) => {
  if (heatMode.value === mode) return
  heatMode.value = mode
}

const activeKeyword = computed({
  get: () => (heatMode.value === 'radar' ? radarFilter.keyword : heatFilter.keyword),
  set: (v) => {
    if (heatMode.value === 'radar') radarFilter.keyword = v
    else heatFilter.keyword = v
  },
})

const activeRules = computed({
  get: () => (heatMode.value === 'radar' ? radarFilter.rules : heatFilter.rules),
  set: (v) => {
    if (heatMode.value === 'radar') radarFilter.rules = v
    else heatFilter.rules = v
  },
})

const activeSearchFields = computed(() =>
  heatMode.value === 'radar' ? RADAR_SWITCH_FIELDS : HEATMAP_SEARCH_FIELDS
)

const activeSearchPresets = computed(() =>
  heatMode.value === 'radar' ? RADAR_SWITCH_PRESETS : HEATMAP_FILTER_PRESETS
)

const heatResult = computed(() =>
  queryTrajectoryHeatmap({
    keyword: heatFilter.keyword,
    rules: heatFilter.rules,
    timeRange: heatFilter.timeRange,
  })
)

const radarResult = computed(() =>
  queryRadarSwitchHeatmap({
    keyword: radarFilter.keyword,
    rules: radarFilter.rules,
    timeRange: heatFilter.timeRange,
    eventMode: radarFilter.eventMode,
    areas: taskStore.areas,
    scopeAreaIds: radarFilter.scopeAreaIds,
    spatialMode: radarFilter.spatialMode,
  })
)

// 全战区基础雷达辐射段（不受 scopeAreaIds 限定，仅受当前时间与通用搜索条件约束），用于实时评估任意手绘或选中多边形的落区统计
const radarBaseResult = computed(() =>
  queryRadarSwitchHeatmap({
    keyword: radarFilter.keyword,
    rules: radarFilter.rules,
    timeRange: heatFilter.timeRange,
    eventMode: 'both',
    areas: taskStore.areas,
    scopeAreaIds: [],
    spatialMode: 'any_in',
  })
)

const activeHeatmapLayers = computed(() => {
  if (heatMode.value !== 'radar') return []
  const layers = []
  if (radarResult.value.onPoints.length) {
    layers.push({ points: radarResult.value.onPoints, palette: 'warm' })
  }
  if (radarResult.value.offPoints.length) {
    layers.push({ points: radarResult.value.offPoints, palette: 'cool' })
  }
  return layers
})

const activeRadarLinks = computed(() => {
  if (!heatFilter.enabled || heatMode.value !== 'radar') return []
  if (!radarFilter.scopeAreaIds.length || !radarFilter.showFlowLinks) return []
  return radarResult.value.flowLinks
})

const activeSpatialLabel = computed(
  () => RADAR_SPATIAL_MODES.find((m) => m.value === radarFilter.spatialMode)?.label || ''
)

const previewActiveCount = (draftRules) => {
  if (heatMode.value === 'radar') {
    return queryRadarSwitchHeatmap({
      keyword: radarFilter.keyword,
      rules: draftRules,
      timeRange: heatFilter.timeRange,
      eventMode: radarFilter.eventMode,
      areas: taskStore.areas,
      scopeAreaIds: radarFilter.scopeAreaIds,
      spatialMode: radarFilter.spatialMode,
    }).sessionCount
  }
  return queryTrajectoryHeatmap({
    keyword: heatFilter.keyword,
    rules: draftRules,
    timeRange: heatFilter.timeRange,
  }).totalPoints
}

const openConditionDialog = () => {
  searchBarRef.value?.openDialog?.()
}

const activePreset = computed(() => {
  const [s, e] = heatFilter.timeRange || []
  if (s === '2026-09-01' && e === '2026-09-30') return '30d'
  if (s === '2026-07-01' && e === '2026-09-30') return '90d'
  if (s === '2026-04-01' && e === '2026-09-30') return '180d'
  return ''
})

const applyHeatPreset = (key) => {
  if (key === '30d') heatFilter.timeRange = ['2026-09-01', '2026-09-30']
  else if (key === '90d') heatFilter.timeRange = ['2026-07-01', '2026-09-30']
  else heatFilter.timeRange = ['2026-04-01', '2026-09-30']
}

const drawing = ref(false)
const drawMode = ref('freehand') // 'freehand' | 'polygon'
const draftCoords = ref([])

const form = reactive({
  isNew: false,
  id: '',
  name: '',
  kind: 'task',
  taskKind: '巡逻',
  note: '',
  coords: [],
})

const activeColor = computed(() => (form.kind === 'task' ? '#ef7777' : '#17c7bb'))

const effectiveCoords = computed(() => (draftCoords.value.length >= 3 ? draftCoords.value : form.coords))

function calcCentroid(coords) {
  if (!coords?.length) return [-5.0, 32.0]
  const lon = coords.reduce((s, c) => s + c[0], 0) / coords.length
  const lat = coords.reduce((s, c) => s + c[1], 0) / coords.length
  return [+lon.toFixed(3), +lat.toFixed(3)]
}

function calcAreaKm2(coords) {
  if (!coords || coords.length < 3) return 0
  const avgLatRad = ((coords.reduce((s, c) => s + c[1], 0) / coords.length) * Math.PI) / 180
  const kx = 111.32 * Math.cos(avgLatRad)
  const ky = 110.57
  let sum = 0
  for (let i = 0; i < coords.length; i++) {
    const [x1, y1] = coords[i]
    const [x2, y2] = coords[(i + 1) % coords.length]
    sum += (x1 * kx) * (y2 * ky) - (x2 * kx) * (y1 * ky)
  }
  return Math.round(Math.abs(sum) / 2)
}

const geoStats = computed(() => {
  const coords = effectiveCoords.value
  if (coords.length < 3) return { centerText: '—', areaText: '—' }
  const c = calcCentroid(coords)
  const area = calcAreaKm2(coords)
  return {
    centerText: fmtCoord(c[0], c[1], 2),
    areaText: `${area.toLocaleString('zh-CN')} km²`,
  }
})

// 当前选中区域或刚手绘完成的草稿轮廓的实时雷达开关机落区统计
const polygonRadarStats = computed(() =>
  summarizePolygonRadarSwitch(effectiveCoords.value, radarBaseResult.value.matchedSessions)
)

const isFocusedOnCurrentArea = computed(
  () => !form.isNew && Boolean(form.id) && radarFilter.scopeAreaIds.length === 1 && radarFilter.scopeAreaIds[0] === form.id
)

const toggleFocusCurrentArea = () => {
  if (form.isNew || !form.id) return
  if (isFocusedOnCurrentArea.value) {
    radarFilter.scopeAreaIds = []
  } else {
    radarFilter.scopeAreaIds = [form.id]
  }
}

function fillForm(area) {
  if (!area) return
  drawing.value = false
  draftCoords.value = []
  form.isNew = false
  form.id = area.id
  form.name = area.name
  form.kind = area.kind
  form.taskKind = area.taskKind || '巡逻'
  form.note = area.note || ''
  form.coords = (area.coords || []).map((c) => [...c])
}

fillForm(taskStore.areas[0])

const selectArea = (row) => fillForm(row)

const startNewDraw = () => {
  const isRadar = heatMode.value === 'radar'
  const dominantType = (isRadar ? radarResult.value.matchedTypes[0] : heatResult.value.matchedTypes[0]) || ''
  const suggestedKind = dominantType === '反潜机'
    ? '反潜'
    : dominantType === '侦察机' || dominantType === '无人机'
      ? '侦察'
      : '巡逻'
  const [s, e] = heatFilter.timeRange || []
  const ruleText = summarizeRules(activeRules.value, activeSearchFields.value)
  const filterParts = [activeKeyword.value.trim(), ruleText].filter(Boolean)
  const filterDesc = filterParts.length ? filterParts.join(' · ') : (isRadar ? '雷达开关机热力' : '全量目标')
  form.isNew = true
  form.id = `TA-M${taskStore.areas.length + 1}`
  form.name = ''
  form.kind = 'task'
  form.taskKind = suggestedKind
  form.note = s && e
    ? `参考「${filterDesc}」${s.slice(5)}~${e.slice(5)} ${isRadar ? '开关机热力划定' : '热力划定'}`
    : (isRadar ? '参考雷达开关机双色热力手绘划定' : '参考轨迹热力梯度手绘划定')
  form.coords = []
  draftCoords.value = []
  drawMode.value = 'freehand'
  drawing.value = true
  ElMessage.info(
    isRadar
      ? '已进入地图手绘模式：可参照暖色开机 / 冷色关机热点拖动勾勒轮廓'
      : '已进入地图手绘模式：可参照热力高密区按住左键拖动勾勒轮廓'
  )
}

const redrawArea = (row) => {
  fillForm(row)
  draftCoords.value = []
  drawMode.value = 'freehand'
  drawing.value = true
  ElMessage.info(`正在为「${row.name}」重绘边界：按住左键在地图拖动勾勒`)
}

const switchDrawMode = (mode) => {
  drawMode.value = mode
  draftCoords.value = []
}

const toggleDrawFromForm = () => {
  if (drawing.value) {
    drawing.value = false
  } else {
    draftCoords.value = []
    drawing.value = true
  }
}

const exitDrawing = () => {
  drawing.value = false
}

const cancelNew = () => {
  drawing.value = false
  draftCoords.value = []
  fillForm(taskStore.areas[0])
}

const onDraftChange = (coords) => {
  draftCoords.value = coords
}

const onDraftComplete = (coords) => {
  draftCoords.value = coords
  drawing.value = false
  if (heatMode.value === 'radar' && form.isNew) {
    const st = summarizePolygonRadarSwitch(coords, radarBaseResult.value.matchedSessions)
    const [s, e] = heatFilter.timeRange || []
    if (st.onInCount + st.offInCount > 0) {
      form.note = `${st.tendency} · 落区开机 ${st.onInCount} / 关机 ${st.offInCount} 次${s && e ? `（${s.slice(5)}~${e.slice(5)}）` : ''}`
    }
    ElMessage.success(
      `已完成手绘轮廓（约 ${calcAreaKm2(coords).toLocaleString('zh-CN')} km²，落区开机 ${st.onInCount} 次 / 关机 ${st.offInCount} 次）`
    )
    return
  }
  ElMessage.success(`已完成手绘轮廓（${coords.length} 个顶点，约 ${calcAreaKm2(coords).toLocaleString('zh-CN')} km²）`)
}

const onDraftTooShort = () => {
  ElMessage.warning('请按住鼠标左键在地图上拖动勾勒区域轮廓，或切换为「多边形点选」')
}

const undoPoint = () => {
  if (draftCoords.value.length) {
    draftCoords.value = draftCoords.value.slice(0, -1)
  }
}

const finishPolygon = () => {
  if (draftCoords.value.length < 3) {
    ElMessage.warning('多边形至少需要 3 个顶点')
    return
  }
  onDraftComplete(draftCoords.value)
}

const clearDraft = () => {
  draftCoords.value = []
  if (form.isNew) drawing.value = true
}

const handleSave = () => {
  const coordsToSave = draftCoords.value.length >= 3 ? draftCoords.value : form.coords
  if (coordsToSave.length < 3) {
    drawing.value = true
    ElMessage.warning('请先在左侧地图手绘区域轮廓')
    return
  }
  if (!form.name.trim()) {
    ElMessage.warning('请输入区域名称')
    return
  }
  const center = calcCentroid(coordsToSave)
  const isCustom = form.isNew || Boolean(taskStore.areas.find((a) => a.id === form.id)?.custom)
  saveArea({
    id: form.id,
    name: form.name.trim(),
    kind: form.kind,
    taskKind: form.kind === 'task' ? form.taskKind : undefined,
    color: activeColor.value,
    coords: coordsToSave.map((c) => [...c]),
    center,
    note: form.note,
    custom: isCustom,
  })
  ElMessage.success(form.isNew ? `已手绘划定新监测区域「${form.name.trim()}」` : `已保存「${form.name.trim()}」区域修改`)
  form.isNew = false
  form.coords = coordsToSave.map((c) => [...c])
  draftCoords.value = []
  drawing.value = false
}

const handleDelete = (id) => {
  removeArea(id)
  radarFilter.scopeAreaIds = radarFilter.scopeAreaIds.filter((aid) => aid !== id)
  if (form.id === id) fillForm(taskStore.areas[0])
  ElMessage.success('已移除自定义区域')
}

const handleReset = () => {
  resetDefaultAreas()
  const validIds = new Set(taskStore.areas.map((a) => a.id))
  radarFilter.scopeAreaIds = radarFilter.scopeAreaIds.filter((aid) => validIds.has(aid))
  fillForm(taskStore.areas[0])
  ElMessage.success('已恢复系统默认区域')
}

const createTaskForArea = (row) => {
  router.push({ name: 'taskCenter', query: { create: 'area', areaId: row.id } })
}
</script>

<style scoped>
/* 目标轨迹热力梯度控制条 */
.am-heat-bar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px 10px;
  padding: 8px 14px;
  flex-shrink: 0;
  overflow-x: auto;
}
.am-heat-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
.am-heat-title {
  font-size: 12.5px;
  font-weight: 500;
  color: #e2ecf5;
  white-space: nowrap;
}
.am-heat-mode-switch {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  gap: 2px;
  flex-shrink: 0;
}
.am-heat-mode-switch button {
  height: 20px;
  padding: 0 9px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 11.5px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.am-heat-mode-switch button:hover:not(:disabled):not(.is-active) {
  color: #e2ecf5;
}
.am-heat-mode-switch button.is-active {
  background: #64b8ff;
  color: #081525;
  font-weight: 600;
}
.am-heat-mode-switch button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.am-heat-sep {
  width: 1px;
  height: 16px;
  background: #1f3652;
  flex-shrink: 0;
}
.am-heat-field {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
.am-heat-field > label {
  font-size: 12px;
  color: #8b9cb0;
  white-space: nowrap;
}
.am-heat-presets {
  display: inline-flex;
  gap: 4px;
  flex-shrink: 0;
}
.am-heat-presets button {
  height: 24px;
  padding: 0 8px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: #0b1726;
  color: #8b9cb0;
  font-size: 11.5px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.am-heat-presets button:hover:not(:disabled) {
  border-color: #64b8ff;
  color: #e2ecf5;
}
.am-heat-presets button.is-active {
  border-color: rgba(100, 184, 255, 0.72);
  background: rgba(100, 184, 255, 0.16);
  color: #dcecff;
}
.am-heat-presets button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.am-heat-spacer {
  flex: 1;
}
.am-heat-meta {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}
.am-heat-stat {
  font-size: 12px;
  color: #8b9cb0;
  white-space: nowrap;
}
.am-heat-stat b {
  color: #64b8ff;
  font-weight: 600;
}
.am-heat-stat b.is-warm {
  color: #ff7e42;
}
.am-heat-stat b.is-cool {
  color: #36d6e6;
}
.am-heat-meta--radar {
  gap: 10px;
}
.am-heat-dual-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.am-heat-scale {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #8b9cb0;
}
.am-heat-ramp {
  display: inline-block;
  width: 76px;
  height: 8px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: linear-gradient(90deg, #1e6cff 0%, #17c7bb 28%, #4be27d 50%, #f5d027 72%, #ff7828 88%, #ff2a4b 100%);
}
.am-heat-ramp.is-warm {
  width: 48px;
  background: linear-gradient(90deg, rgba(255, 196, 61, 0.35) 0%, #ffc43d 28%, #ff8024 62%, #ff2a4b 100%);
}
.am-heat-ramp.is-cool {
  width: 48px;
  background: linear-gradient(90deg, rgba(36, 118, 255, 0.35) 0%, #2476ff 30%, #1ae0da 68%, #9ff4ff 100%);
}
.am-heat-off {
  font-size: 12px;
  color: #6f86a0;
}

/* 雷达开关机事件 & 监测区域空间筛选子控制条 */
.am-radar-bar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px 10px;
  padding: 6px 14px;
  flex-shrink: 0;
  overflow-x: auto;
  border-color: rgba(100, 184, 255, 0.28);
  background: linear-gradient(160deg, #0d1d31 0%, #091524 100%);
}
.am-radar-seg {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  gap: 2px;
  flex-shrink: 0;
}
.am-radar-seg button {
  height: 20px;
  padding: 0 9px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 11.5px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.am-radar-seg button:hover:not(.is-active) {
  color: #e2ecf5;
}
.am-radar-seg button.is-active {
  background: rgba(100, 184, 255, 0.24);
  color: #e6f3ff;
  font-weight: 500;
}
.am-radar-seg button.is-active.is-warm {
  background: rgba(255, 112, 54, 0.26);
  color: #ffb894;
}
.am-radar-seg button.is-active.is-cool {
  background: rgba(26, 224, 218, 0.22);
  color: #9bf6ff;
}
.am-radar-pill {
  height: 24px;
  padding: 0 9px;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #091727;
  color: #9fb4ca;
  font-size: 11.5px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.am-radar-pill:hover {
  border-color: #64b8ff;
  color: #e6f2ff;
}
.am-radar-pill.is-active {
  border-color: rgba(100, 184, 255, 0.78);
  background: rgba(100, 184, 255, 0.18);
  color: #e6f3ff;
}
.am-radar-summary {
  font-size: 12px;
  color: #8b9cb0;
  white-space: nowrap;
  flex-shrink: 0;
}
.am-radar-summary b {
  color: #64b8ff;
  font-weight: 600;
}

/* 右侧表单内：雷达开关机落区统计块 */
.am-radar-zone-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 7px;
  border-top: 1px dashed #213a56;
}
.am-rz-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.am-rz-grid > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.am-rz-grid span {
  font-size: 10.5px;
  color: #7d93ab;
  white-space: nowrap;
}
.am-rz-grid b {
  font-size: 12px;
  font-weight: 600;
  color: #dcebff;
}
.am-rz-grid b.is-warm {
  color: #ff8048;
}
.am-rz-grid b.is-cool {
  color: #36d6e6;
}
.am-rz-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.am-rz-tendency {
  font-size: 11px;
  color: #9fb4ca;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.am-rz-link {
  border: 0;
  padding: 0;
  background: transparent;
  color: #64b8ff;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}
.am-rz-link:hover {
  text-decoration: underline;
}

.am-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.38fr) minmax(365px, 435px);
  gap: 10px;
}

.am-map {
  height: 100%;
  min-height: 360px;
}

/* 地图顶部手绘悬浮工具栏 */
.am-draw-bar {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  z-index: 15;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  border: 1px solid rgba(100, 184, 255, 0.55);
  border-radius: 5px;
  background: rgba(7, 17, 31, 0.92);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.am-mode-switch {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #0a1626;
  gap: 2px;
}
.am-mode-switch button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.am-mode-switch button i {
  font-size: 13px;
}
.am-mode-switch button.is-active {
  background: #64b8ff;
  color: #081525;
  font-weight: 500;
}

.am-draw-hint {
  font-size: 12px;
  color: #f4ce6a;
  flex: 1;
  min-width: 180px;
}

.am-draw-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
.am-draw-ops .el-button + .el-button {
  margin-left: 0;
}

.am-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}

.am-list-card {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.am-card-head {
  padding: 10px 14px;
  border-bottom: 1px solid #1c3551;
  flex-shrink: 0;
}
.am-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.am-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.am-table-wrap :deep(.el-table) {
  --el-table-bg-color: #0b1726;
  --el-table-tr-bg-color: #0b1726;
  --el-table-header-bg-color: #102139;
  --el-table-row-hover-bg-color: #142438;
  --el-table-border-color: #16273d;
  --el-table-text-color: #c5d4e4;
  --el-table-header-text-color: #d9e8f7;
}

.am-row-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
.am-row-ops .el-button {
  margin-left: 0;
  padding: 2px 2px;
}

.am-form-card {
  flex-shrink: 0;
}
.am-form-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
}

/* 手绘边界状态面板 */
.am-sketch-box {
  padding: 10px 12px;
  border: 1px dashed #29435f;
  border-radius: 5px;
  background: rgba(9, 23, 39, 0.72);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.am-sketch-box.is-active {
  border-color: #64b8ff;
  border-style: solid;
  background: rgba(100, 184, 255, 0.08);
}
.am-sketch-box.is-ready:not(.is-active) {
  border-style: solid;
  border-color: rgba(23, 199, 187, 0.36);
}
.am-sketch-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.am-sketch-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;
  color: #e2ecf5;
}
.am-sketch-label i {
  color: #64b8ff;
  font-size: 14px;
}
.am-sketch-btns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.am-geo-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid #172b42;
}
.am-geo-metrics > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.am-geo-metrics span {
  font-size: 11px;
  color: #7d93ab;
}
.am-geo-metrics b {
  font-size: 12px;
  font-weight: 500;
  color: #dcebff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.am-sketch-empty {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #8b9cb0;
}

.am-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
}
.am-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.am-field.span-2 {
  grid-column: 1 / -1;
}
.am-field > label {
  font-size: 11.5px;
  color: #8b9cb0;
}
.am-field > label .req {
  font-style: normal;
  color: #f32f60;
}
.am-form-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 14px 12px;
}

@media (max-width: 1024px) {
  .am-grid {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }
  .am-map {
    height: 360px;
  }
}
</style>
