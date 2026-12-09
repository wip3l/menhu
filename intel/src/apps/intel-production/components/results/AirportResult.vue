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
        <EChart :option="chartOption" :height="310" />
      </ChartPanel>
    </div>

    <!-- 第二行：基地起降潮汐分布（按时/按天/按周/按月） + 进近空域统计 -->
    <div class="ip-charts cols-2 ip-result-row">
      <ChartPanel title="基地起降潮汐分布" :note="tideNote" is-chart :accent="ACCENT">
        <template #extra>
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
        </template>
        <EChart :option="tideOption" :height="265" />
      </ChartPanel>

      <ChartPanel
        :title="`各空军基地进近空域统计 (${scopedAirports.length})`"
        note="日均 ≥ 14 架次标为高强度，人工确认后实时更新"
        :accent="ACCENT"
      >
        <el-table :data="airportTableRows" size="small" height="265">
          <el-table-column prop="name" label="基地名称" min-width="148" show-overflow-tooltip />
          <el-table-column prop="icao" label="ICAO" width="80" class-name="mono" />
          <el-table-column prop="sector" label="主进近空域扇区" min-width="148" show-overflow-tooltip />
          <el-table-column label="日均架次" width="118" align="center" class-name="mono">
            <template #default="{ row }">
              <span>{{ row.effectiveDaily }}</span>
              <span v-if="row.manualDelta > 0" class="ap-delta-tag" :title="`含 ${row.manualDelta} 次人工确认`">
                +{{ row.manualDelta }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="运行强度" width="104" align="center">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" :type="row.effectiveDaily >= 14 ? 'danger' : 'success'">
                {{ row.effectiveDaily >= 14 ? '高强度' : '常态' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </ChartPanel>
    </div>

    <!-- 第三行：典型起降架次明细与人工确认（全宽表格） -->
    <div class="ip-result-row">
      <ChartPanel
        :title="`典型起降架次明细 (${filteredSorties.length} / ${evaluatedSorties.length})`"
        :note="pendingCount > 0 ? `${pendingCount} 个架次的起飞或降落同时落入多个机场范围，需手工确认` : '全部起降架次已确认'"
        :accent="pendingCount > 0 ? '#e6b01d' : ACCENT"
      >
        <template #extra>
          <div class="ap-table-tools">
            <div class="ip-gran-switch" role="group" aria-label="架次确认状态筛选">
              <button
                type="button"
                :class="{ 'is-active': confirmFilter === 'all' }"
                @click="confirmFilter = 'all'"
              >
                全部 ({{ evaluatedSorties.length }})
              </button>
              <button
                type="button"
                :class="{ 'is-active': confirmFilter === 'pending', 'is-warn': pendingCount > 0 }"
                @click="confirmFilter = 'pending'"
              >
                待确认 ({{ pendingCount }})
              </button>
              <button
                type="button"
                :class="{ 'is-active': confirmFilter === 'confirmed' }"
                @click="confirmFilter = 'confirmed'"
              >
                已确认 ({{ evaluatedSorties.length - pendingCount }})
              </button>
            </div>
            <el-button
              v-if="pendingCount > 0"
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

const filteredSorties = computed(() => {
  if (confirmFilter.value === 'pending') return evaluatedSorties.value.filter((s) => s.hasPending)
  if (confirmFilter.value === 'confirmed') return evaluatedSorties.value.filter((s) => !s.hasPending)
  return evaluatedSorties.value
})

const manualAirportDelta = computed(() => {
  const counts = {}
  for (const s of evaluatedSorties.value) {
    if (!s.confirmRecord) continue
    if (s.takeoffEval.needsManual && s.confirmRecord.takeoffAirport && s.confirmRecord.takeoffAirport !== UNKNOWN_AIRPORT) {
      counts[s.confirmRecord.takeoffAirport] = (counts[s.confirmRecord.takeoffAirport] || 0) + 1
    }
    if (s.landingEval.needsManual && s.confirmRecord.landingAirport && s.confirmRecord.landingAirport !== UNKNOWN_AIRPORT) {
      counts[s.confirmRecord.landingAirport] = (counts[s.confirmRecord.landingAirport] || 0) + 1
    }
  }
  return counts
})

const airportTableRows = computed(() =>
  scopedAirports.value.map((ap) => {
    const baseDaily = Math.round(ap.dailySorties * (radiusKm.value / 100))
    const manualDelta = manualAirportDelta.value[ap.name] || 0
    return {
      ...ap,
      baseDaily,
      manualDelta,
      effectiveDaily: baseDaily + manualDelta,
    }
  })
)

const kpis = computed(() => {
  const dailyTotal = airportTableRows.value.reduce((s, a) => s + a.effectiveDaily, 0)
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
      note: `辐射半径 ${radiusKm.value} km 统计口径`,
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
  const basePts = scopedAirports.value.map((ap) => ({
    name: `${shortBaseName(ap.name)} (${ap.icao})`,
    lon: ap.lon,
    lat: ap.lat,
    kind: 'airport',
    color: '#64b8ff',
    size: 9,
  }))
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
  evaluatedSorties.value.map((r) => {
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

const chartOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { left: 118, right: 20, top: 12, bottom: 26 },
  xAxis: { type: 'value', axisLabel: { color: '#8b9cb0', fontSize: 14 }, splitLine: { lineStyle: { color: '#16273d' } } },
  yAxis: {
    type: 'category',
    data: airportTableRows.value.map((a) => a.name.replace(/空军基地/, '基地')).reverse(),
    axisLabel: { color: '#c5d4e4', fontSize: 14 },
    axisLine: { lineStyle: { color: '#243b57' } },
    axisTick: { show: false },
  },
  series: [
    {
      name: '日均起降架次',
      type: 'bar',
      data: airportTableRows.value.map((a) => a.effectiveDaily).reverse(),
      barMaxWidth: 16,
      itemStyle: { color: '#64b8ff', borderRadius: [0, 3, 3, 0] },
    },
  ],
}))

const tideBundle = computed(() => {
  const rand = mulberry32(20261130)
  const pad = (n) => String(n).padStart(2, '0')
  const baseScale = Math.max(0.35, (scopedAirports.value.length / AIRPORT_BASES.length) * (radiusKm.value / 100))

  const hourDep = HOURS.map((h) => {
    const hr = Number(h)
    const p1 = Math.exp(-((hr - 8) ** 2) / 5) * 32
    const p2 = Math.exp(-((hr - 14) ** 2) / 7) * 20
    return Math.max(1, Math.round((p1 + p2 + rand() * 4) * baseScale))
  })
  const hourArr = HOURS.map((h) => {
    const hr = Number(h)
    const p1 = Math.exp(-((hr - 10.5) ** 2) / 6) * 22
    const p2 = Math.exp(-((hr - 16) ** 2) / 6.5) * 30
    return Math.max(1, Math.round((p1 + p2 + rand() * 4) * baseScale))
  })

  const dayLabels = Array.from({ length: 30 }, (_, i) => `11-${pad(i + 1)}`)
  const dayDep = dayLabels.map((_, i) => {
    const wk = (i + 1) % 7 === 5 || (i + 1) % 7 === 6 ? 0.65 : 1.05
    return Math.max(4, Math.round((46 + rand() * 26) * wk * baseScale))
  })
  const dayArr = dayDep.map((v) => Math.max(3, Math.round(v * (0.9 + rand() * 0.16))))

  const weekLabels = Array.from({ length: 12 }, (_, i) => `第${i + 1}周`)
  const weekDep = weekLabels.map((_, i) => Math.max(24, Math.round((290 + rand() * 88) * (1 + Math.sin(i * 0.5) * 0.16) * baseScale)))
  const weekArr = weekDep.map((v) => Math.max(22, Math.round(v * (0.92 + rand() * 0.1))))

  const monthLabels = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']
  const monthDep = [980, 1120, 1060, 1190, 1260, 1340].map((v) => Math.max(80, Math.round(v * baseScale)))
  const monthArr = monthDep.map((v) => Math.max(75, Math.round(v * (0.94 + rand() * 0.08))))

  return {
    hour: { labels: HOURS, dep: hourDep, arr: hourArr },
    day: { labels: dayLabels, dep: dayDep, arr: dayArr },
    week: { labels: weekLabels, dep: weekDep, arr: weekArr },
    month: { labels: monthLabels, dep: monthDep, arr: monthArr },
  }
})

const tideNote = computed(() => {
  if (tideGranularity.value === 'day') return '按自然日统计近 30 日基地起飞与降落架次'
  if (tideGranularity.value === 'week') return '按自然周统计每周基地起飞与降落架次'
  if (tideGranularity.value === 'month') return '按月统计各月基地起飞与降落架次'
  return '按 00–23 时统计基地起飞与降落潮汐分布'
})

const tideOption = computed(() => {
  const g = tideGranularity.value
  const src = tideBundle.value[g] || tideBundle.value.hour
  const axisOpt = g === 'hour'
    ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 1 } }
    : g === 'day'
      ? { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 3 } }
      : { axisLabel: { color: '#8b9cb0', fontSize: 14, interval: 0 } }
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 48 },
    xAxis: catAxis(src.labels, axisOpt),
    yAxis: valAxis('架次'),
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
  const pendingList = evaluatedSorties.value.filter((s) => s.hasPending)
  if (!pendingList.length) return
  try {
    await ElMessageBox.confirm(
      `确认将当前 ${pendingList.length} 个待确认架次按最近候选机场批量确认吗？`,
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
.ap-delta-tag {
  margin-left: 5px;
  padding: 0 5px;
  border-radius: 3px;
  background: rgba(95, 227, 161, 0.16);
  color: #5fe3a1;
  font-size: 14px;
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
