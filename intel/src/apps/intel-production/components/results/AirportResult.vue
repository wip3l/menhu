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

    <!-- 第一行：GIS 辐射圈态势 + 机场起降频次统计 -->
    <div class="ip-charts cols-2 ip-result-row ap-row--gis">
      <div class="ip-gis-wrap ap-gis-box">
        <AMapGis
          :areas="airportCircles"
          :points="gisPoints"
          :tracks="sortieTracks"
          :links="candidateLinks"
          height="100%"
        />
        <span class="ip-gis-tag">
          辐射半径 {{ radiusKm }} km · 点击下方架次定位航迹与候选机场
        </span>
      </div>
      <ChartPanel
        :title="`机场日均起降频次统计（半径 ${radiusKm} km）`"
        :note="`覆盖 ${scopedAirports.length} 座基地 · 待确认架次暂不计入基地统计`"
        is-chart
        :accent="ACCENT"
      >
        <div class="ap-freq-bar-head">
          <button
            v-if="activeAirport"
            type="button"
            class="ap-selected-pill"
            title="点击恢复查看全部基地"
            @click="selectedAirportName = ''"
          >
            <span>已选：{{ shortBaseName(activeAirport.name) }}</span>
            <span class="ap-pill-close" aria-hidden="true">×</span>
          </button>
          <span v-else class="ap-freq-tip">点击柱条可联动下方查看单基地</span>
          <div class="ap-freq-legend" role="group" aria-label="起降频次图例筛选">
            <button
              type="button"
              class="ap-leg-btn"
              :class="{ 'is-active': freqViewMode === 'all' }"
              @click="freqViewMode = 'all'"
            >
              <i class="ap-leg-swatch is-dual"></i>
              全部
            </button>
            <button
              type="button"
              class="ap-leg-btn"
              :class="{
                'is-active': freqViewMode === 'takeoff',
                'is-lit': freqViewMode === 'all',
                'is-dim': freqViewMode === 'landing',
              }"
              @click="freqViewMode = freqViewMode === 'takeoff' ? 'all' : 'takeoff'"
            >
              <i class="ap-leg-swatch is-takeoff"></i>
              起飞架次
            </button>
            <button
              type="button"
              class="ap-leg-btn"
              :class="{
                'is-active': freqViewMode === 'landing',
                'is-lit': freqViewMode === 'all',
                'is-dim': freqViewMode === 'takeoff',
              }"
              @click="freqViewMode = freqViewMode === 'landing' ? 'all' : 'landing'"
            >
              <i class="ap-leg-swatch is-landing"></i>
              降落架次
            </button>
          </div>
        </div>
        <EChart :option="chartOption" :height="280" @ready="onFreqChartReady" />
      </ChartPanel>
    </div>

    <!-- 第二行：基地起降潮汐分布（按时/按天/按周/按月，支持单基地筛选，全宽） -->
    <div class="ip-result-row">
      <ChartPanel title="基地起降潮汐分布" :note="tideNote" is-chart :accent="ACCENT">
        <template #extra>
          <div class="ap-panel-controls">
            <el-select
              v-model="selectedAirportName"
              size="small"
              clearable
              value-on-clear=""
              placeholder="全部基地"
              style="width: 198px"
            >
              <el-option :label="`全部基地 (${scopedAirports.length}座)`" value="" />
              <el-option
                v-for="ap in scopedAirports"
                :key="ap.icao"
                :label="`${ap.name} (${ap.icao})`"
                :value="ap.name"
              />
            </el-select>
            <div class="ip-gran-switch" role="group" aria-label="起降潮汐时间粒度">
              <button
                v-for="opt in TIDE_GRANULARITIES"
                :key="opt.value"
                type="button"
                :class="{ 'is-active': tideGranularity === opt.value }"
                @click="tideGranularity = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </template>
        <EChart :option="tideOption" :height="265" />
      </ChartPanel>
    </div>

    <!-- 第三行：典型起降架次明细与人工确认（支持单基地筛选，全宽表格） -->
    <div class="ip-result-row">
      <ChartPanel
        :title="`典型起降架次明细 (${filteredSorties.length} / ${scopedSortiesByAirport.length})`"
        :note="sortiePanelNote"
        :accent="airportPendingCount > 0 ? '#e6b01d' : ACCENT"
      >
        <template #extra>
          <div class="ap-table-tools">
            <el-select
              v-model="selectedAirportName"
              size="small"
              clearable
              value-on-clear=""
              placeholder="全部基地"
              style="width: 198px"
            >
              <el-option :label="`全部基地 (${scopedAirports.length}座)`" value="" />
              <el-option
                v-for="ap in scopedAirports"
                :key="ap.icao"
                :label="`${ap.name} (${ap.icao})`"
                :value="ap.name"
              />
            </el-select>
            <div class="ip-gran-switch" role="group" aria-label="架次确认状态筛选">
              <button
                type="button"
                :class="{ 'is-active': confirmFilter === 'all' }"
                @click="confirmFilter = 'all'"
              >
                全部 ({{ scopedSortiesByAirport.length }})
              </button>
              <button
                type="button"
                :class="{ 'is-active': confirmFilter === 'pending', 'is-warn': airportPendingCount > 0 }"
                @click="confirmFilter = 'pending'"
              >
                待确认 ({{ airportPendingCount }})
              </button>
              <button
                type="button"
                :class="{ 'is-active': confirmFilter === 'confirmed' }"
                @click="confirmFilter = 'confirmed'"
              >
                已确认 ({{ scopedSortiesByAirport.length - airportPendingCount }})
              </button>
            </div>
            <el-button
              v-if="airportPendingCount > 0"
              size="small"
              type="warning"
              plain
              @click="batchAdoptNearest"
            >
              按最近机场批量确认
            </el-button>
            <el-button
              v-if="manualConfirmedCount > 0"
              size="small"
              link
              type="info"
              @click="resetConfirmations"
            >
              重置确认
            </el-button>
          </div>
        </template>

        <el-table :data="filteredSorties" size="small" max-height="290" :row-class-name="sortieRowClass">
          <template #empty>
            <span class="ap-empty-text">当前筛选条件下暂无起降架次</span>
          </template>
          <el-table-column prop="name" label="目标编队 / 机型" min-width="180" show-overflow-tooltip />

          <el-table-column label="起飞机场" min-width="200">
            <template #default="{ row }">
              <div v-if="row.takeoffPending" class="ap-conflict-cell" @click="openConfirmDialog(row)">
                <el-tag size="small" type="warning" effect="dark">待确认</el-tag>
                <span class="ap-cand-brief" :title="row.takeoffEval.candidates.map((c) => `${c.name} (${c.distKm} km)`).join(' / ')">
                  {{ row.takeoffEval.candidates.slice(0, 2).map((c) => shortBaseName(c.name)).join(' / ') }}
                </span>
              </div>
              <div v-else class="ap-ap-cell">
                <span>{{ row.resolvedTakeoff }}</span>
                <span v-if="row.manualTakeoff" class="ap-manual-dot">人工</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column label="降落机场" min-width="200">
            <template #default="{ row }">
              <div v-if="row.landingPending" class="ap-conflict-cell" @click="openConfirmDialog(row)">
                <el-tag size="small" type="warning" effect="dark">待确认</el-tag>
                <span class="ap-cand-brief" :title="row.landingEval.candidates.map((c) => `${c.name} (${c.distKm} km)`).join(' / ')">
                  {{ row.landingEval.candidates.slice(0, 2).map((c) => shortBaseName(c.name)).join(' / ') }}
                </span>
              </div>
              <div v-else class="ap-ap-cell">
                <span>{{ row.resolvedLanding }}</span>
                <span v-if="row.manualLanding" class="ap-manual-dot">人工</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column prop="takeoffTime" label="起飞时间" width="156" class-name="mono" />
          <el-table-column prop="landingTime" label="降落时间" width="156" class-name="mono" />

          <el-table-column label="状态" width="108" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.hasPending" size="small" type="warning" effect="plain">
                待人工确认
              </el-tag>
              <el-tag
                v-else-if="row.isManuallyConfirmed"
                size="small"
                type="success"
                effect="plain"
                :title="row.confirmRecord?.note ? `备注：${row.confirmRecord.note}` : `确认时间：${row.confirmRecord?.confirmedAt || ''}`"
              >
                人工已确认
              </el-tag>
              <el-tag v-else size="small" type="info" effect="plain">
                自动匹配
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="166" fixed="right" align="center">
            <template #default="{ row }">
              <div class="ap-row-ops">
                <el-button
                  size="small"
                  :type="row.hasPending ? 'warning' : 'primary'"
                  link
                  @click="openConfirmDialog(row)"
                >
                  {{ row.hasPending ? '手工确认' : '修改' }}
                </el-button>
                <el-button link type="primary" size="small" @click="focusSortie(row)">
                  {{ highlightedSortieId === row.id ? '取消高亮' : '定位航迹' }}
                </el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </ChartPanel>
    </div>

    <!-- 精简务实版：起降机场手工确认弹窗 -->
    <el-dialog
      v-model="confirmDialogVisible"
      title="起降机场手工确认"
      width="460px"
      append-to-body
    >
      <div v-if="editingSortie" class="ap-dlg-body">
        <div class="ap-dlg-head">
          <strong>{{ editingSortie.name }}</strong>
          <span class="mono">{{ editingSortie.takeoffTime }} ~ {{ editingSortie.landingTime.slice(11) }}</span>
        </div>

        <!-- 起飞机场 -->
        <div class="ap-dlg-group">
          <div class="ap-dlg-label">
            <span>起飞机场</span>
            <small v-if="editingSortie.takeoffEval.needsManual" class="is-warn">
              满足 {{ editingSortie.takeoffEval.candidates.length }} 座机场，请确认
            </small>
            <small v-else>已自动匹配，可直接保留或改选</small>
          </div>

          <div v-if="editingSortie.takeoffEval.needsManual" class="ap-radio-list">
            <label
              v-for="cand in editingSortie.takeoffEval.candidates"
              :key="`to-${cand.name}`"
              class="ap-radio-row"
              :class="{ 'is-selected': confirmForm.takeoffAirport === cand.name }"
            >
              <input v-model="confirmForm.takeoffAirport" type="radio" :value="cand.name" />
              <span class="ap-radio-name">{{ cand.name }}</span>
              <span class="ap-radio-dist mono">距首点 {{ cand.distKm }} km</span>
            </label>
            <label
              class="ap-radio-row is-muted"
              :class="{ 'is-selected': confirmForm.takeoffAirport === UNKNOWN_AIRPORT }"
            >
              <input v-model="confirmForm.takeoffAirport" type="radio" :value="UNKNOWN_AIRPORT" />
              <span class="ap-radio-name">{{ UNKNOWN_AIRPORT }}</span>
              <span class="ap-radio-dist">不计入基地统计</span>
            </label>
          </div>

          <el-select v-else v-model="confirmForm.takeoffAirport" size="small" style="width: 100%">
            <el-option
              v-for="cand in editingSortie.takeoffEval.candidates"
              :key="`to-opt-${cand.name}`"
              :label="`${cand.name}（距首点 ${cand.distKm} km）`"
              :value="cand.name"
            />
            <el-option :label="`${UNKNOWN_AIRPORT}（不计入基地统计）`" :value="UNKNOWN_AIRPORT" />
          </el-select>
        </div>

        <!-- 降落机场 -->
        <div class="ap-dlg-group">
          <div class="ap-dlg-label">
            <span>降落机场</span>
            <small v-if="editingSortie.landingEval.needsManual" class="is-warn">
              满足 {{ editingSortie.landingEval.candidates.length }} 座机场，请确认
            </small>
            <small v-else>已自动匹配，可直接保留或改选</small>
          </div>

          <div v-if="editingSortie.landingEval.needsManual" class="ap-radio-list">
            <label
              v-for="cand in editingSortie.landingEval.candidates"
              :key="`ld-${cand.name}`"
              class="ap-radio-row"
              :class="{ 'is-selected': confirmForm.landingAirport === cand.name }"
            >
              <input v-model="confirmForm.landingAirport" type="radio" :value="cand.name" />
              <span class="ap-radio-name">{{ cand.name }}</span>
              <span class="ap-radio-dist mono">距末点 {{ cand.distKm }} km</span>
            </label>
            <label
              class="ap-radio-row is-muted"
              :class="{ 'is-selected': confirmForm.landingAirport === UNKNOWN_AIRPORT }"
            >
              <input v-model="confirmForm.landingAirport" type="radio" :value="UNKNOWN_AIRPORT" />
              <span class="ap-radio-name">{{ UNKNOWN_AIRPORT }}</span>
              <span class="ap-radio-dist">不计入基地统计</span>
            </label>
          </div>

          <el-select v-else v-model="confirmForm.landingAirport" size="small" style="width: 100%">
            <el-option
              v-for="cand in editingSortie.landingEval.candidates"
              :key="`ld-opt-${cand.name}`"
              :label="`${cand.name}（距末点 ${cand.distKm} km）`"
              :value="cand.name"
            />
            <el-option :label="`${UNKNOWN_AIRPORT}（不计入基地统计）`" :value="UNKNOWN_AIRPORT" />
          </el-select>
        </div>

        <!-- 可选备注 -->
        <div class="ap-dlg-group">
          <div class="ap-dlg-label">
            <span>备注（选填）</span>
          </div>
          <el-input v-model="confirmForm.note" size="small" placeholder="可选填写确认说明" />
        </div>
      </div>

      <template #footer>
        <div class="ap-dlg-footer">
          <el-button size="small" link type="primary" @click="locateFromDialog">在地图查看位置</el-button>
          <div class="ap-dlg-footer-right">
            <el-button size="small" @click="confirmDialogVisible = false">取消</el-button>
            <el-button
              size="small"
              type="primary"
              :disabled="!confirmForm.takeoffAirport || !confirmForm.landingAirport"
              @click="submitConfirmation"
            >
              确认
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AMapGis from '../AMapGis.vue'
import EChart from '../EChart.vue'
import ChartPanel from '../ChartPanel.vue'
import { HOURS, mulberry32 } from '../../data/world.js'
import { AIRPORT_BASES, getTaskAreas } from '../../store/tasks.js'
import { TOOLTIP, GRID, legend, catAxis, valAxis, barSeries } from '../../utils/chart.js'

const ACCENT = '#38bdf8'
const UNKNOWN_AIRPORT = '无法确认'
const CONFIRM_STORAGE_KEY = 'ew_intel_airport_confirmations_v1'
const TIDE_GRANULARITIES = [
  { value: 'hour', label: '按时' },
  { value: 'day', label: '按天' },
  { value: 'week', label: '按周' },
  { value: 'month', label: '按月' },
]

const props = defineProps({
  task: { type: Object, required: true },
})

const highlightedSortieId = ref('')
const selectedAirportName = ref('')
const freqViewMode = ref('all')
const tideGranularity = ref('hour')
const confirmFilter = ref('all')
const confirmDialogVisible = ref(false)
const editingSortieId = ref('')
const confirmForm = reactive({
  takeoffAirport: '',
  landingAirport: '',
  note: '',
})

function loadAllConfirmations() {
  try {
    const raw = localStorage.getItem(CONFIRM_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const confirmationStore = reactive(loadAllConfirmations())
function persistConfirmations() {
  try {
    localStorage.setItem(CONFIRM_STORAGE_KEY, JSON.stringify(confirmationStore))
  } catch {
    /* ignore */
  }
}

watch(() => props.task?.id, () => {
  highlightedSortieId.value = ''
  selectedAirportName.value = ''
  freqViewMode.value = 'all'
  tideGranularity.value = 'hour'
  confirmFilter.value = 'all'
  confirmDialogVisible.value = false
})

function distanceKm(p1, p2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(p2[1] - p1[1])
  const dLon = toRad(p2[0] - p1[0])
  const lat1 = toRad(p1[1])
  const lat2 = toRad(p2[1])
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return +(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1)
}

function shortBaseName(name) {
  return String(name || '').replace(/空军基地|前进机场|前进基地|基地/g, '')
}

// 典型起降架次：含单机场精确匹配与多机场辐射重叠区待确认样本
const SORTIE_ROWS = [
  {
    id: 's-1',
    name: 'F-16V #001 (战隼编队)',
    targetType: '战斗机',
    takeoffTime: '2026-11-30 08:12',
    landingTime: '2026-11-30 09:45',
    path: [[-7.91, 32.13], [-5.2, 33.6], [-2.4, 34.4], [-5.4, 33.5], [-7.91, 32.13]],
  },
  {
    id: 's-2',
    name: '湾流 G550 预警机 #002',
    targetType: '预警机',
    takeoffTime: '2026-11-30 07:40',
    landingTime: '2026-11-30 11:20',
    // 起飞首点同时落入拉巴特-萨莱(15.8km)与盖尼特拉(15.2km)范围
    path: [[-6.68, 34.18], [-5.0, 34.3], [-3.2, 34.2], [-5.1, 33.9], [-6.75, 34.05]],
  },
  {
    id: 's-3',
    name: '20F-ECM 电子干扰机 #003',
    targetType: '电子战飞机',
    takeoffTime: '2026-11-30 08:25',
    landingTime: '2026-11-30 10:18',
    // 降落末点同时落入西迪苏利曼(29.1km)与梅克内斯-巴萨廷(33.4km)范围
    path: [[-6.75, 34.05], [-4.8, 32.9], [-2.8, 32.2], [-5.80, 34.07]],
  },
  {
    id: 's-4',
    name: '苍鹭 TP 侦察无人机 #004',
    targetType: '无人机',
    takeoffTime: '2026-11-30 06:55',
    landingTime: '2026-11-30 12:30',
    path: [[-1.92, 34.78], [-2.2, 33.9], [-2.5, 33.1], [-1.92, 34.78]],
  },
  {
    id: 's-5',
    name: 'F-16CJ 双机 #005',
    targetType: '战斗机',
    takeoffTime: '2026-11-29 14:15',
    landingTime: '2026-11-29 15:52',
    // 起飞首点在本格里尔/马拉喀什重叠区，降落末点在盖尼特拉/西迪苏利曼重叠区
    path: [[-7.96, 31.88], [-6.1, 33.1], [-3.9, 34.2], [-6.33, 34.26]],
  },
  {
    id: 's-6',
    name: 'F-5E 虎II 双机 #006',
    targetType: '战斗机',
    takeoffTime: '2026-11-29 13:10',
    landingTime: '2026-11-29 14:35',
    path: [[-5.52, 33.88], [-3.8, 34.3], [-1.92, 34.78]],
  },
  {
    id: 's-7',
    name: '幻影 F1CH #007',
    targetType: '战斗机',
    takeoffTime: '2026-11-29 10:05',
    landingTime: '2026-11-29 11:40',
    // 降落末点在盖尼特拉(13.4km)与拉巴特-萨莱(17.6km)重叠区
    path: [[-6.05, 34.23], [-4.1, 34.6], [-3.1, 34.1], [-6.66, 34.19]],
  },
  {
    id: 's-8',
    name: 'KC-130H 支援编队 #008',
    targetType: '加油机',
    takeoffTime: '2026-11-28 09:20',
    landingTime: '2026-11-28 12:05',
    // 起飞首点在拉巴特-萨莱(54.1km)与卡萨布兰卡(54.3km)重叠区
    path: [[-7.18, 33.72], [-8.8, 33.8], [-9.2, 32.6], [-7.59, 33.37]],
  },
  {
    id: 's-9',
    name: 'F-16V 巡逻编队 #009',
    targetType: '战斗机',
    takeoffTime: '2026-11-28 11:05',
    landingTime: '2026-11-28 13:18',
    path: [[-7.59, 33.37], [-9.1, 33.6], [-9.5, 32.5], [-7.59, 33.37]],
  },
  {
    id: 's-10',
    name: '苍鹭 TP 侦察无人机 #010',
    targetType: '无人机',
    takeoffTime: '2026-11-28 07:30',
    landingTime: '2026-11-28 11:50',
    path: [[-9.41, 30.32], [-10.2, 29.4], [-9.8, 28.6], [-9.41, 30.32]],
  },
  {
    id: 's-11',
    name: 'F-5E 虎II 转场编队 #011',
    targetType: '战斗机',
    takeoffTime: '2026-11-27 14:40',
    landingTime: '2026-11-27 16:05',
    path: [[-8.04, 31.61], [-6.8, 31.9], [-7.1, 32.4], [-7.91, 32.13]],
  },
]

const radiusKm = computed(() => Number(props.task?.params?.radiusKm || 100))

const scopedAirports = computed(() => {
  const names = props.task?.params?.airportNames || []
  if (!names.length) return AIRPORT_BASES
  const set = new Set(names)
  const matched = AIRPORT_BASES.filter((ap) => set.has(ap.name))
  return matched.length ? matched : AIRPORT_BASES
})

// 判定单端点（起飞首点或降落末点）是否同时满足多座机场辐射半径
function evaluateEndpoint(coord, rKm) {
  const allWithin = AIRPORT_BASES
    .map((ap) => ({
      ...ap,
      distKm: distanceKm(coord, [ap.lon, ap.lat]),
    }))
    .filter((ap) => ap.distKm <= rKm)
    .sort((a, b) => a.distKm - b.distKm)

  if (!allWithin.length) {
    return { candidates: [], needsManual: false, autoAirport: UNKNOWN_AIRPORT }
  }
  if (allWithin.length === 1) {
    return { candidates: allWithin, needsManual: false, autoAirport: allWithin[0].name }
  }
  // 最近机场 <= 6 km 且次近机场 >= 20 km 时自动归属；其余同时满足多座机场条件的交由手工确认
  const clearLock = allWithin[0].distKm <= 6 && allWithin[1].distKm >= 20
  if (clearLock) {
    return { candidates: allWithin.slice(0, 3), needsManual: false, autoAirport: allWithin[0].name }
  }
  const candidates = allWithin.filter((c, i) => i < 2 || c.distKm - allWithin[0].distKm <= 45).slice(0, 4)
  return {
    candidates,
    needsManual: true,
    autoAirport: '',
  }
}

const taskConfirmMap = computed(() => {
  const tid = props.task?.id || 'default'
  return confirmationStore[tid] || {}
})

const evaluatedSorties = computed(() => {
  const scopeSet = new Set(scopedAirports.value.map((a) => a.name))
  const types = props.task?.params?.targetTypes || []
  const rKm = radiusKm.value
  const confMap = taskConfirmMap.value

  const enriched = SORTIE_ROWS.map((s) => {
    const takeoffEval = evaluateEndpoint(s.path[0], rKm)
    const landingEval = evaluateEndpoint(s.path[s.path.length - 1], rKm)
    const rec = confMap[s.id] || null
    const manualTakeoff = Boolean(rec?.takeoffAirport && (takeoffEval.needsManual || rec.takeoffAirport !== takeoffEval.autoAirport))
    const manualLanding = Boolean(rec?.landingAirport && (landingEval.needsManual || rec.landingAirport !== landingEval.autoAirport))
    const resolvedTakeoff = rec?.takeoffAirport || takeoffEval.autoAirport || ''
    const resolvedLanding = rec?.landingAirport || landingEval.autoAirport || ''
    const takeoffPending = takeoffEval.needsManual && !rec?.takeoffAirport
    const landingPending = landingEval.needsManual && !rec?.landingAirport
    const hasPending = takeoffPending || landingPending
    const isManuallyConfirmed = Boolean(rec)

    const hitsScopedAirport =
      takeoffEval.candidates.some((c) => scopeSet.has(c.name)) ||
      landingEval.candidates.some((c) => scopeSet.has(c.name)) ||
      scopeSet.has(resolvedTakeoff) ||
      scopeSet.has(resolvedLanding)

    return {
      ...s,
      takeoffEval,
      landingEval,
      confirmRecord: rec,
      manualTakeoff,
      manualLanding,
      resolvedTakeoff,
      resolvedLanding,
      takeoffPending,
      landingPending,
      hasPending,
      isManuallyConfirmed,
      hitsScopedAirport,
    }
  })

  const byApAndType = enriched.filter((s) => s.hitsScopedAirport && (!types.length || types.includes(s.targetType)))
  return byApAndType.length ? byApAndType : enriched.filter((s) => s.hitsScopedAirport)
})

const pendingCount = computed(() => evaluatedSorties.value.filter((s) => s.hasPending).length)
const manualConfirmedCount = computed(() => evaluatedSorties.value.filter((s) => s.isManuallyConfirmed).length)

const manualAirportDelta = computed(() => {
  const counts = {}
  const ensure = (name) => {
    if (!counts[name]) counts[name] = { takeoff: 0, landing: 0 }
    return counts[name]
  }
  for (const s of evaluatedSorties.value) {
    if (!s.confirmRecord) continue
    if (s.takeoffEval.needsManual && s.confirmRecord.takeoffAirport && s.confirmRecord.takeoffAirport !== UNKNOWN_AIRPORT) {
      ensure(s.confirmRecord.takeoffAirport).takeoff += 1
    }
    if (s.landingEval.needsManual && s.confirmRecord.landingAirport && s.confirmRecord.landingAirport !== UNKNOWN_AIRPORT) {
      ensure(s.confirmRecord.landingAirport).landing += 1
    }
  }
  return counts
})

const airportTableRows = computed(() =>
  scopedAirports.value.map((ap) => {
    const scale = radiusKm.value / 100
    const baseTakeoff = Math.max(1, Math.round((ap.dailyTakeoffs ?? Math.ceil(ap.dailySorties / 2)) * scale))
    const baseLanding = Math.max(1, Math.round((ap.dailyLandings ?? Math.floor(ap.dailySorties / 2)) * scale))
    const delta = manualAirportDelta.value[ap.name] || { takeoff: 0, landing: 0 }
    const effectiveTakeoff = baseTakeoff + delta.takeoff
    const effectiveLanding = baseLanding + delta.landing
    return {
      ...ap,
      baseTakeoff,
      baseLanding,
      baseDaily: baseTakeoff + baseLanding,
      manualTakeoffDelta: delta.takeoff,
      manualLandingDelta: delta.landing,
      manualDelta: delta.takeoff + delta.landing,
      effectiveTakeoff,
      effectiveLanding,
      effectiveDaily: effectiveTakeoff + effectiveLanding,
    }
  })
)

const activeAirport = computed(() =>
  selectedAirportName.value
    ? airportTableRows.value.find((a) => a.name === selectedAirportName.value) || null
    : null
)
const activeAirportName = computed(() => activeAirport.value?.name || '')

function matchesAirport(sortie, apName) {
  if (!apName) return true
  if (sortie.resolvedTakeoff === apName || sortie.resolvedLanding === apName) return true
  if (sortie.takeoffPending && sortie.takeoffEval.candidates.some((c) => c.name === apName)) return true
  if (sortie.landingPending && sortie.landingEval.candidates.some((c) => c.name === apName)) return true
  return false
}

const scopedSortiesByAirport = computed(() => {
  const apName = activeAirportName.value
  return apName ? evaluatedSorties.value.filter((s) => matchesAirport(s, apName)) : evaluatedSorties.value
})

const airportPendingCount = computed(() => scopedSortiesByAirport.value.filter((s) => s.hasPending).length)

const sortiePanelNote = computed(() => {
  const ap = activeAirport.value
  const pending = airportPendingCount.value
  if (ap) {
    return pending > 0
      ? `当前基地：${ap.name} (${ap.icao}) · ${pending} 个架次待手工确认`
      : `当前基地：${ap.name} (${ap.icao}) · 相关起降架次已全部确认`
  }
  return pending > 0 ? `${pending} 个架次的起飞或降落同时落入多个机场范围，需手工确认` : '全部起降架次已确认'
})

const filteredSorties = computed(() => {
  if (confirmFilter.value === 'pending') return scopedSortiesByAirport.value.filter((s) => s.hasPending)
  if (confirmFilter.value === 'confirmed') return scopedSortiesByAirport.value.filter((s) => !s.hasPending)
  return scopedSortiesByAirport.value
})

watch(activeAirportName, () => {
  if (highlightedSortieId.value && !scopedSortiesByAirport.value.some((s) => s.id === highlightedSortieId.value)) {
    highlightedSortieId.value = ''
  }
})

const kpis = computed(() => {
  const takeoffTotal = airportTableRows.value.reduce((s, a) => s + a.effectiveTakeoff, 0)
  const landingTotal = airportTableRows.value.reduce((s, a) => s + a.effectiveLanding, 0)
  const dailyTotal = takeoffTotal + landingTotal
  const highFreqCount = airportTableRows.value.filter((a) => a.effectiveDaily >= 14).length
  const confirmedTotal = evaluatedSorties.value.length - pendingCount.value
  return [
    {
      label: '纳入分析基地',
      value: `${scopedAirports.value.length} 座`,
      note: `高强度基地 ${highFreqCount} 座（日均 ≥ 14 架次）`,
      color: '#38bdf8',
    },
    {
      label: '日均起降架次',
      value: `${dailyTotal} 架次`,
      note: `起飞 ${takeoffTotal} · 降落 ${landingTotal}（半径 ${radiusKm.value} km）`,
      color: '#64b8ff',
    },
    {
      label: '已确认典型航次',
      value: `${confirmedTotal} / ${evaluatedSorties.value.length}`,
      note: `自动匹配 ${confirmedTotal - manualConfirmedCount.value} 次 · 人工确认 ${manualConfirmedCount.value} 次`,
      color: '#17c7bb',
    },
    {
      label: '多机场待人工确认',
      value: `${pendingCount.value} 架次`,
      note: pendingCount.value > 0 ? '起降点同时满足多个机场条件，需手工确认' : '全部多机场候选架次已确认',
      color: pendingCount.value > 0 ? '#e6b01d' : '#5fe3a1',
    },
  ]
})

function buildCirclePolygon(lon, lat, rKm) {
  const pts = []
  const dLat = rKm / 111
  const dLon = rKm / (111 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    pts.push([Number((lon + Math.cos(a) * dLon).toFixed(4)), Number((lat + Math.sin(a) * dLat).toFixed(4))])
  }
  return pts
}

const airportCircles = computed(() => [
  ...airportTableRows.value.map((ap) => ({
    name: `${ap.name} (${radiusKm.value}km)`,
    kind: ap.effectiveDaily >= 14 ? 'task' : 'normal',
    color: ap.effectiveDaily >= 14 ? '#ef7777' : '#38bdf8',
    coords: buildCirclePolygon(ap.lon, ap.lat, radiusKm.value),
  })),
  ...getTaskAreas(props.task),
])

const highlightedSortie = computed(
  () => evaluatedSorties.value.find((s) => s.id === highlightedSortieId.value) || null
)

const gisPoints = computed(() => {
  const seen = new Set(scopedAirports.value.map((ap) => ap.name))
  const selName = activeAirportName.value
  const basePts = scopedAirports.value.map((ap) => {
    const isSel = Boolean(selName) && ap.name === selName
    return {
      name: `${shortBaseName(ap.name)} (${ap.icao})`,
      lon: ap.lon,
      lat: ap.lat,
      kind: 'airport',
      color: isSel ? '#f4ce6a' : '#64b8ff',
      size: isSel ? 12 : 9,
    }
  })
  const hs = highlightedSortie.value
  if (!hs) return basePts
  const extra = []
  const addCandidateBase = (c) => {
    if (seen.has(c.name)) return
    seen.add(c.name)
    extra.push({
      name: `${shortBaseName(c.name)} (${c.icao})`,
      lon: c.lon,
      lat: c.lat,
      kind: 'airport',
      color: '#e6b01d',
      size: 9,
    })
  }
  if (hs.takeoffPending) {
    hs.takeoffEval.candidates.forEach(addCandidateBase)
    extra.push({ name: '起飞首点', lon: hs.path[0][0], lat: hs.path[0][1], kind: 'target', color: '#e6b01d', size: 10 })
  }
  if (hs.landingPending) {
    hs.landingEval.candidates.forEach(addCandidateBase)
    const last = hs.path[hs.path.length - 1]
    extra.push({ name: '降落末点', lon: last[0], lat: last[1], kind: 'target', color: '#ef7777', size: 10 })
  }
  return [...basePts, ...extra]
})

const candidateLinks = computed(() => {
  const hs = highlightedSortie.value
  if (!hs) return []
  const links = []
  if (hs.takeoffPending) {
    for (const c of hs.takeoffEval.candidates) {
      links.push({ coords: [hs.path[0], [c.lon, c.lat]], color: '#e6b01d', dashed: true, curveness: 0.08 })
    }
  }
  if (hs.landingPending) {
    const last = hs.path[hs.path.length - 1]
    for (const c of hs.landingEval.candidates) {
      links.push({ coords: [last, [c.lon, c.lat]], color: '#ff8a4c', dashed: true, curveness: -0.08 })
    }
  }
  return links
})

const sortieTracks = computed(() =>
  scopedSortiesByAirport.value.map((r) => {
    const isHl = highlightedSortieId.value === r.id
    return {
      name: r.name,
      coords: r.path,
      color: isHl ? '#ef7777' : r.hasPending ? '#e6b01d' : '#17c7bb',
      width: isHl ? 3.6 : r.hasPending ? 2.4 : 1.9,
      opacity: !highlightedSortieId.value || isHl ? 0.92 : 0.25,
      dashed: !isHl && !r.hasPending,
    }
  })
)

function onFreqChartReady(chart) {
  chart.on('click', (params) => {
    const reversed = [...airportTableRows.value].reverse()
    const row = reversed[params.dataIndex]
    if (!row) return
    selectedAirportName.value = selectedAirportName.value === row.name ? '' : row.name
  })
}

const chartOption = computed(() => {
  const reversedRows = [...airportTableRows.value].reverse()
  const mode = freqViewMode.value
  const selName = activeAirportName.value
  const series = []
  if (mode === 'all' || mode === 'takeoff') {
    series.push({
      name: '起飞架次',
      type: 'bar',
      stack: 'sorties',
      cursor: 'pointer',
      data: reversedRows.map((a) => ({
        value: a.effectiveTakeoff,
        itemStyle: selName && a.name !== selName ? { opacity: 0.34 } : { opacity: 1 },
      })),
      barMaxWidth: 16,
      itemStyle: {
        color: '#38bdf8',
        borderRadius: mode === 'all' ? [0, 0, 0, 0] : [0, 3, 3, 0],
      },
    })
  }
  if (mode === 'all' || mode === 'landing') {
    series.push({
      name: '降落架次',
      type: 'bar',
      stack: 'sorties',
      cursor: 'pointer',
      data: reversedRows.map((a) => ({
        value: a.effectiveLanding,
        itemStyle: selName && a.name !== selName ? { opacity: 0.34 } : { opacity: 1 },
      })),
      barMaxWidth: 16,
      itemStyle: {
        color: '#17c7bb',
        borderRadius: [0, 3, 3, 0],
      },
    })
  }
  return {
    tooltip: {
      ...TOOLTIP,
      axisPointer: { type: 'shadow' },
      formatter(params) {
        if (!Array.isArray(params) || !params.length) return ''
        const title = params[0].axisValueLabel || params[0].name || ''
        const row = reversedRows[params[0].dataIndex]
        const total = params.reduce((sum, p) => sum + Number(p.value || 0), 0)
        const rows = params
          .map((p) => {
            const delta = p.seriesName === '起飞架次' ? row?.manualTakeoffDelta : row?.manualLandingDelta
            const deltaTag = delta > 0 ? `<span style="color:#5fe3a1;margin-left:6px">(+${delta} 人工)</span>` : ''
            return (
              `<div style="display:flex;align-items:center;justify-content:space-between;gap:18px;line-height:22px">` +
              `<span>${p.marker}${p.seriesName}</span>` +
              `<b style="font-variant-numeric:tabular-nums">${p.value} 架次${deltaTag}</b>` +
              `</div>`
            )
          })
          .join('')
        const totalRow =
          params.length > 1
            ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #1f3652;display:flex;justify-content:space-between;gap:18px;color:#9ec5ea">` +
              `<span>日均合计</span><b style="color:#ebf4fe;font-variant-numeric:tabular-nums">${total} 架次</b>` +
              `</div>`
            : ''
        return (
          `<div style="min-width:168px">` +
          `<div style="margin-bottom:4px;font-weight:600;color:#ebf4fe">${title}</div>` +
          rows +
          totalRow +
          `</div>`
        )
      },
    },
    grid: { left: 12, right: 28, top: 8, bottom: 18, containLabel: true },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: '#8b9cb0', fontSize: 14 },
      splitLine: { lineStyle: { color: '#16273d' } },
    },
    yAxis: {
      type: 'category',
      data: reversedRows.map((a) => a.name.replace(/空军基地/, '基地')),
      axisLabel: { color: '#c5d4e4', fontSize: 14 },
      axisLine: { lineStyle: { color: '#243b57' } },
      axisTick: { show: false },
    },
    series,
  }
})

// 各基地典型作业时段特征，用于生成单基地起降潮汐分布并支持多基地精确汇总
const BASE_TIDE_PROFILE = {
  GMFM: { p1: 8.0, p2: 14.0, retLag: 2.2, seed: 101 },
  GMME: { p1: 7.5, p2: 13.5, retLag: 3.2, seed: 202 },
  GMFM2: { p1: 8.5, p2: 14.5, retLag: 2.0, seed: 303 },
  GMSL: { p1: 9.0, p2: 15.0, retLag: 1.8, seed: 404 },
  GMFO: { p1: 6.8, p2: 13.0, retLag: 4.0, seed: 505 },
  GMMY: { p1: 7.8, p2: 14.2, retLag: 2.8, seed: 606 },
  GMMX: { p1: 9.2, p2: 15.2, retLag: 1.6, seed: 707 },
  GMMN: { p1: 8.8, p2: 14.8, retLag: 2.6, seed: 808 },
  GMAD: { p1: 7.2, p2: 13.8, retLag: 2.4, seed: 909 },
}

function buildAirportTideSeries(ap) {
  const prof = BASE_TIDE_PROFILE[ap.icao] || { p1: 8.0, p2: 14.0, retLag: 2.3, seed: 777 }
  const rand = mulberry32(20261130 + prof.seed)
  const depDaily = Math.max(1, ap.effectiveTakeoff)
  const arrDaily = Math.max(1, ap.effectiveLanding)

  const rawHourDep = HOURS.map((h) => {
    const hr = Number(h)
    const w1 = Math.exp(-((hr - prof.p1) ** 2) / 4.8) * 1.0
    const w2 = Math.exp(-((hr - prof.p2) ** 2) / 6.2) * 0.68
    return w1 + w2 + 0.04 + rand() * 0.08
  })
  const rawHourDepSum = rawHourDep.reduce((s, v) => s + v, 0)
  const hourDepTotal = Math.round(depDaily * 4.2)
  const hourDep = rawHourDep.map((v) => Math.max(0, Math.round((v / rawHourDepSum) * hourDepTotal)))

  const rawHourArr = HOURS.map((h) => {
    const hr = Number(h)
    const a1 = prof.p1 + prof.retLag
    const a2 = Math.min(21.5, prof.p2 + prof.retLag)
    const w1 = Math.exp(-((hr - a1) ** 2) / 5.4) * 0.72
    const w2 = Math.exp(-((hr - a2) ** 2) / 6.0) * 1.0
    return w1 + w2 + 0.04 + rand() * 0.08
  })
  const rawHourArrSum = rawHourArr.reduce((s, v) => s + v, 0)
  const hourArrTotal = Math.round(arrDaily * 4.2)
  const hourArr = rawHourArr.map((v) => Math.max(0, Math.round((v / rawHourArrSum) * hourArrTotal)))

  const dayDep = Array.from({ length: 30 }, (_, i) => {
    const wk = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.68 : 1.08
    return Math.max(1, Math.round(depDaily * wk * (0.82 + rand() * 0.36)))
  })
  const dayArr = Array.from({ length: 30 }, (_, i) => {
    const wk = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.68 : 1.08
    return Math.max(1, Math.round(arrDaily * wk * (0.82 + rand() * 0.36)))
  })

  const weekDep = Array.from({ length: 12 }, (_, i) => {
    const wave = 1 + Math.sin(i * 0.55 + prof.seed * 0.01) * 0.16
    return Math.max(4, Math.round(depDaily * 6.2 * wave * (0.9 + rand() * 0.2)))
  })
  const weekArr = Array.from({ length: 12 }, (_, i) => {
    const wave = 1 + Math.sin(i * 0.55 + prof.seed * 0.01) * 0.16
    return Math.max(4, Math.round(arrDaily * 6.2 * wave * (0.9 + rand() * 0.2)))
  })

  const monthTrend = [0.82, 0.94, 0.89, 1.0, 1.06, 1.13]
  const monthDep = monthTrend.map((f) => Math.max(15, Math.round(depDaily * 20 * f * (0.93 + rand() * 0.14))))
  const monthArr = monthTrend.map((f) => Math.max(15, Math.round(arrDaily * 20 * f * (0.93 + rand() * 0.14))))

  return { hourDep, hourArr, dayDep, dayArr, weekDep, weekArr, monthDep, monthArr }
}

const tideBundle = computed(() => {
  const pad = (n) => String(n).padStart(2, '0')
  const targets = activeAirport.value ? [activeAirport.value] : airportTableRows.value
  const sumSeries = (len, getter) => {
    const out = Array(len).fill(0)
    for (const item of perBase) {
      const arr = getter(item)
      for (let i = 0; i < len; i++) out[i] += arr[i] || 0
    }
    return out
  }
  const perBase = targets.map((ap) => buildAirportTideSeries(ap))

  const dayLabels = Array.from({ length: 30 }, (_, i) => `11-${pad(i + 1)}`)
  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const monthLabels = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']

  return {
    hour: { labels: HOURS, dep: sumSeries(HOURS.length, (x) => x.hourDep), arr: sumSeries(HOURS.length, (x) => x.hourArr) },
    day: { labels: dayLabels, dep: sumSeries(dayLabels.length, (x) => x.dayDep), arr: sumSeries(dayLabels.length, (x) => x.dayArr) },
    week: { labels: weekLabels, dep: sumSeries(weekLabels.length, (x) => x.weekDep), arr: sumSeries(weekLabels.length, (x) => x.weekArr) },
    month: { labels: monthLabels, dep: sumSeries(monthLabels.length, (x) => x.monthDep), arr: sumSeries(monthLabels.length, (x) => x.monthArr) },
  }
})

const tideNote = computed(() => {
  const scopePrefix = activeAirport.value
    ? `${activeAirport.value.name} (${activeAirport.value.icao}) · `
    : `全部 ${scopedAirports.value.length} 座基地 · `
  if (tideGranularity.value === 'day') return `${scopePrefix}按自然日统计近 30 日起飞与降落架次`
  if (tideGranularity.value === 'week') return `${scopePrefix}按自然周统计每周起飞与降落架次`
  if (tideGranularity.value === 'month') return `${scopePrefix}按月统计各月起飞与降落架次`
  return `${scopePrefix}按 00–23 时统计起飞与降落潮汐分布`
})

const tideOption = computed(() => {
  const g = tideGranularity.value
  const src = tideBundle.value[g] || tideBundle.value.hour
  const axisOpt = g === 'day'
    ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }
    : { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 48 },
    xAxis: catAxis(src.labels, axisOpt),
    yAxis: valAxis('架次', { minInterval: 1 }),
    series: [
      barSeries('起飞架次', src.dep, '#38bdf8'),
      barSeries('降落架次', src.arr, '#17c7bb'),
    ],
  }
})

const editingSortie = computed(
  () => evaluatedSorties.value.find((s) => s.id === editingSortieId.value) || null
)

function sortieRowClass({ row }) {
  return row.hasPending ? 'ap-pending-row' : ''
}

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function openConfirmDialog(row) {
  editingSortieId.value = row.id
  confirmForm.takeoffAirport =
    row.confirmRecord?.takeoffAirport ||
    row.takeoffEval.autoAirport ||
    row.takeoffEval.candidates[0]?.name ||
    UNKNOWN_AIRPORT
  confirmForm.landingAirport =
    row.confirmRecord?.landingAirport ||
    row.landingEval.autoAirport ||
    row.landingEval.candidates[0]?.name ||
    UNKNOWN_AIRPORT
  confirmForm.note = row.confirmRecord?.note || ''
  confirmDialogVisible.value = true
}

function locateFromDialog() {
  if (!editingSortie.value) return
  highlightedSortieId.value = editingSortie.value.id
  confirmDialogVisible.value = false
  ElMessage.info(`已在地图高亮「${editingSortie.value.name}」航迹及候选机场连线`)
}

function submitConfirmation() {
  if (!editingSortie.value) return
  const tid = props.task?.id || 'default'
  if (!confirmationStore[tid]) confirmationStore[tid] = {}
  confirmationStore[tid][editingSortie.value.id] = {
    takeoffAirport: confirmForm.takeoffAirport,
    landingAirport: confirmForm.landingAirport,
    note: confirmForm.note.trim(),
    confirmedAt: nowStamp(),
  }
  persistConfirmations()
  confirmDialogVisible.value = false
  ElMessage.success(`已确认「${editingSortie.value.name}」起降机场`)
}

async function batchAdoptNearest() {
  const pendingList = scopedSortiesByAirport.value.filter((s) => s.hasPending)
  if (!pendingList.length) return
  const scopeDesc = activeAirport.value ? `「${activeAirport.value.name}」相关的 ` : '当前 '
  try {
    await ElMessageBox.confirm(
      `确认将${scopeDesc}${pendingList.length} 个待确认架次按最近候选机场批量确认吗？`,
      '批量确认',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )
    const tid = props.task?.id || 'default'
    if (!confirmationStore[tid]) confirmationStore[tid] = {}
    const stamp = nowStamp()
    for (const s of pendingList) {
      confirmationStore[tid][s.id] = {
        takeoffAirport: s.resolvedTakeoff || s.takeoffEval.candidates[0]?.name || UNKNOWN_AIRPORT,
        landingAirport: s.resolvedLanding || s.landingEval.candidates[0]?.name || UNKNOWN_AIRPORT,
        note: '按最近机场批量确认',
        confirmedAt: stamp,
      }
    }
    persistConfirmations()
    ElMessage.success(`已完成 ${pendingList.length} 个架次的确认`)
  } catch {
    /* 取消 */
  }
}

function resetConfirmations() {
  const tid = props.task?.id || 'default'
  delete confirmationStore[tid]
  persistConfirmations()
  ElMessage.info('已重置人工确认记录')
}

function focusSortie(row) {
  if (highlightedSortieId.value === row.id) {
    highlightedSortieId.value = ''
    return
  }
  highlightedSortieId.value = row.id
  ElMessage.success(`已在地图高亮「${row.name}」起降航迹`)
}
</script>

<style scoped>
.ap-row--gis {
  grid-template-columns: 1.45fr 1fr;
}
.ap-gis-box {
  min-height: 350px;
}
.ap-freq-bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 8px 4px;
}
.ap-freq-tip {
  font-size: 14px;
  color: #6e859e;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ap-selected-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid rgba(244, 206, 106, 0.55);
  border-radius: 4px;
  background: rgba(244, 206, 106, 0.14);
  color: #f4ce6a;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.ap-selected-pill:hover {
  background: rgba(244, 206, 106, 0.24);
  border-color: rgba(244, 206, 106, 0.8);
}
.ap-pill-close {
  font-size: 15px;
  line-height: 1;
}
.ap-freq-legend {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-shrink: 0;
}
.ap-panel-controls {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.ap-empty-text {
  color: #7d96ae;
  font-size: 14px;
}
.ap-leg-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #9cb2c9;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s, background 0.15s, border-color 0.15s, opacity 0.15s;
}
.ap-leg-btn:hover {
  color: #e6f2ff;
  background: rgba(100, 184, 255, 0.08);
}
.ap-leg-btn.is-lit {
  color: #cfe0f2;
}
.ap-leg-btn.is-active {
  color: #ebf4fe;
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(56, 189, 248, 0.52);
  font-weight: 500;
}
.ap-leg-btn.is-dim {
  opacity: 0.42;
}
.ap-leg-swatch {
  display: inline-block;
  width: 14px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}
.ap-leg-swatch.is-takeoff {
  background: #38bdf8;
}
.ap-leg-swatch.is-landing {
  background: #17c7bb;
}
.ap-leg-swatch.is-dual {
  background: linear-gradient(90deg, #38bdf8 0 50%, #17c7bb 50% 100%);
}
.ap-table-tools {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ip-gran-switch button.is-warn:not(.is-active) {
  color: #f4ce6a;
}
.ap-conflict-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}
.ap-conflict-cell:hover .ap-cand-brief {
  color: #ffe08a;
  text-decoration: underline;
}
.ap-cand-brief {
  color: #f4ce6a;
  font-size: 14px;
}
.ap-ap-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ap-manual-dot {
  padding: 0 5px;
  border-radius: 3px;
  border: 1px solid rgba(95, 227, 161, 0.45);
  background: rgba(95, 227, 161, 0.14);
  color: #5fe3a1;
  font-size: 14px;
}
.ap-row-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
:deep(.ap-pending-row td) {
  background: rgba(230, 176, 29, 0.05) !important;
}

/* 精简手工确认弹窗 */
.ap-dlg-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ap-dlg-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #1c3551;
}
.ap-dlg-head strong {
  font-size: 15px;
  color: #ebf4fe;
}
.ap-dlg-head span {
  font-size: 14px;
  color: #8b9cb0;
}
.ap-dlg-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ap-dlg-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  color: #d6e4f2;
  font-weight: 500;
}
.ap-dlg-label small {
  font-size: 14px;
  font-weight: 400;
  color: #7d96ae;
}
.ap-dlg-label small.is-warn {
  color: #f4ce6a;
}
.ap-radio-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ap-radio-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: 1px solid #1f3652;
  border-radius: 4px;
  background: #0d1b2c;
  color: #d6e4f2;
  font-size: 14px;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.ap-radio-row:hover {
  border-color: rgba(100, 184, 255, 0.55);
}
.ap-radio-row.is-selected {
  border-color: #64b8ff;
  background: rgba(100, 184, 255, 0.14);
}
.ap-radio-row.is-muted {
  border-style: dashed;
  color: #9fb4ca;
}
.ap-radio-row input {
  accent-color: #64b8ff;
  margin: 0;
}
.ap-radio-name {
  flex: 1;
  min-width: 0;
}
.ap-radio-dist {
  font-size: 14px;
  color: #7d96ae;
  white-space: nowrap;
}
.ap-radio-row.is-selected .ap-radio-dist {
  color: #8cc8ff;
}
.ap-dlg-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.ap-dlg-footer-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
