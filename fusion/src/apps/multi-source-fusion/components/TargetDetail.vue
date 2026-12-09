<template>
  <custom-dialog
    :title="$t('multiSourceFusion.targetDetail')"
    width="min(1140px, calc(100vw - 40px))"
    height="min(720px, 82vh)"
    no-footer
    append-to-body
    @on-close="$emit('close')"
  >
    <template #title>
      <span class="fs16">{{ $t('multiSourceFusion.targetDetail') }}</span>
      <el-tag size="small" type="info" effect="plain" style="margin-left: 12px">
        {{ mode === 'history' ? $t('multiSourceFusion.snapshotHistory') : $t('multiSourceFusion.snapshotCurrent') }}
      </el-tag>
    </template>

    <div v-loading="loading" class="fusion-detail" style="min-height: 180px">
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
      <template v-if="record">
        <!-- 多源载荷与开源情报库推理引擎面板 -->
        <section class="inference-card is-osint">
          <div class="inference-head">
            <div class="inference-title-group">
              <el-tag type="warning" effect="dark" size="small">
                多源融合 · 载荷+开源情报库推理
              </el-tag>
              <h3>
                判定型号：<strong>{{ record.model }}</strong>
                <span class="inference-prob">概率 {{ record.probability ?? Math.round((record.confidence || 0) * 100) }}%</span>
                <span v-if="record.confirmedModel" class="picked-badge head-picked-badge">
                  {{ isCustomConfirmedModel ? '人工输入 · 已确认' : '已人工确认' }}
                </span>
              </h3>
            </div>
            <div class="inference-links">
              <a
                v-if="record.osintId"
                class="osint-jump-btn"
                :href="osintUrl(record.osintId)"
                target="_blank"
                rel="noopener noreferrer"
              >
                查看开源情报装备档案 ↗
              </a>
              <a
                class="situation-jump-btn"
                :href="situationUrl(record.id)"
                target="_blank"
                rel="noopener noreferrer"
              >
                送入战场态势研判 ↗
              </a>
            </div>
          </div>

          <div class="payload-strip">
            <div class="payload-chip">
              <span>雷情航迹 (RADAR)</span>
              <b>{{ radarTrackSummary }}</b>
            </div>
            <div class="payload-chip">
              <span>雷达辐射源 (ELINT)</span>
              <b>{{ record.radarModel ? `${record.radarModel} · ${record.radarBand} (${record.radarMode || '辐射中'})` : '未检出' }}</b>
            </div>
            <div class="payload-chip">
              <span>通信侦察 (COMINT)</span>
              <b>{{ record.commModel ? `${record.commModel} · ${record.commBand}` : '未检出' }}</b>
            </div>
          </div>

          <div v-if="record.inference?.candidates?.length" class="candidate-list">
            <div class="candidate-header">
              <span>开源情报库装备-载荷匹配 Top-3 候选推荐</span>
              <small v-if="mode !== 'history'">分析员可一键确认候选型号或自行输入目标型号并同步至态势研判</small>
            </div>
            <div
              v-for="(cand, idx) in record.inference.candidates"
              :key="cand.model"
              class="candidate-row"
              :class="{ 'is-picked': record.confirmedModel ? record.confirmedModel === cand.model : record.model === cand.model }"
            >
              <span class="cand-rank">#{{ idx + 1 }}</span>
              <div class="cand-main">
                <div class="cand-name-line">
                  <strong>{{ cand.model }}</strong>
                  <small>{{ cand.role }}</small>
                  <span v-if="record.confirmedModel === cand.model" class="picked-badge">已人工确认</span>
                </div>
                <div class="cand-features">
                  <span v-for="feat in cand.matchedFeatures" :key="feat">{{ feat }}</span>
                </div>
              </div>
              <div class="cand-bar-wrap">
                <div class="cand-bar">
                  <i :style="{ width: `${cand.probability}%` }"></i>
                </div>
                <b>{{ cand.probability }}%</b>
              </div>
              <div class="cand-actions">
                <el-button
                  v-if="mode !== 'history' && record.confirmedModel !== cand.model"
                  size="small"
                  type="primary"
                  plain
                  :disabled="confirmingCustom || Boolean(confirmingModel)"
                  :loading="confirmingModel === cand.model"
                  @click="adoptModel(cand)"
                >
                  人工确认
                </el-button>
                <a
                  v-if="cand.osintId"
                  class="cand-osint-link"
                  :href="osintUrl(cand.osintId)"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  开源档案
                </a>
              </div>
            </div>
          </div>

          <div v-if="mode !== 'history'" class="custom-model-bar">
            <span class="custom-model-label">自行输入型号</span>
            <el-input
              v-model="customModelInput"
              size="small"
              clearable
              :maxlength="80"
              placeholder="若候选列表中无匹配型号，可在此手动输入后确认"
              aria-label="自行输入目标型号"
              class="custom-model-input"
              @keyup.enter="submitCustomModel"
            />
            <el-button
              size="small"
              type="primary"
              :disabled="!customModelInput.trim() || confirmingCustom || Boolean(confirmingModel)"
              :loading="confirmingCustom"
              @click="submitCustomModel"
            >
              人工确认
            </el-button>
          </div>

          <ul v-if="record.inference?.evidence?.length" class="inference-evidence">
            <li v-for="(ev, idx) in record.inference.evidence" :key="idx">{{ ev }}</li>
          </ul>
        </section>

        <div class="detail-info">
          <div v-for="item in info" :key="item.label" class="info-item">
            <label>{{ item.label }}</label>
            <div class="info-value">{{ item.value }}</div>
          </div>
        </div>

        <section class="state-flow">
          <div class="state-flow-heading">
            <h3>{{ $t('multiSourceFusion.stateFlow.title') }}</h3>
            <el-tag
              :type="fusionStates.find((state) => state.value === record.fusionState)?.color || 'info'"
              size="small"
            >
              {{ optionLabel(fusionStates, record.fusionState) }}
            </el-tag>
          </div>
          <div class="state-flow-actions">
            <el-button
              v-for="state in fusionStates"
              :key="state.value"
              :type="state.color"
              :disabled="
                mode === 'history' ||
                stateSaving ||
                record.fusionState === state.value ||
                !fusionService.canUpdateState()
              "
              :loading="stateSaving && savingState === state.value"
              @click="changeState(state.value)"
            >
              {{ $t(`multiSourceFusion.stateFlow.mark${state.value}`) }}
            </el-button>
          </div>
          <p>
            {{
              mode === 'history'
                ? $t('multiSourceFusion.historyReadonlyNote')
                : '确认或标记失效后将实时同步至「实时融合态势」及「战场态势分析研判系统」。'
            }}
          </p>
        </section>

        <custom-tabs v-model="activeTab" :tab-options="tabs" bottom-line class="detail-tabs" />
        <template v-if="activeTab === 'members'">
          <h3 class="detail-section-title">{{ $t('multiSourceFusion.relation') }}</h3>
          <p class="detail-subtitle">
            参与该目标轨迹融合的多源对象 · 共 {{ record.members.length }} 个源
          </p>
          <record-table :rows="record.members" :columns="memberColumns" height="260px">
            <template #type="{ row }">{{ optionLabel(sourceTypes, row.type) }}</template>
            <template #operation="{ row }">
              <el-button link type="primary" @click="$emit('view-source', row)">
                {{ $t('multiSourceFusion.sourceDetail') }}
              </el-button>
            </template>
          </record-table>
        </template>
        <template v-else-if="activeTab === 'trajectory'">
          <h3 class="detail-section-title">{{ $t('multiSourceFusion.trajectoryModel') }}</h3>
          <p class="detail-subtitle">{{ $t('multiSourceFusion.trajectoryDescription') }}</p>
          <div class="model-card"><trajectory-chart :records="record.trajectory || []" /></div>
          <record-table :rows="record.trajectory || []" :columns="trajectoryColumns" height="260px" />
        </template>
        <template v-else-if="activeTab === 'recognition'">
          <h3 class="detail-section-title">{{ $t('multiSourceFusion.recognitionModel') }}</h3>
          <p class="detail-subtitle">历史型号推理与人工采纳记录</p>
          <record-table :rows="record.recognition || []" :columns="recognitionColumns" height="260px" />
        </template>
        <template v-else>
          <h3 class="detail-section-title">{{ $t('multiSourceFusion.editHistory') }}</h3>
          <p class="detail-subtitle">{{ $t('multiSourceFusion.editHistoryDescription') }}</p>
          <record-table :rows="record.edits || []" :columns="editColumns" height="260px" />
        </template>
      </template>
    </div>
  </custom-dialog>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import CustomDialog from '@/components/CustomUI/CustomDialog.vue'
import CustomTabs from '@/components/CustomUI/CustomTabs.vue'
import RecordTable from './RecordTable.vue'
import TrajectoryChart from './TrajectoryChart.vue'
import { fusionService } from '../services/fusion.js'
import { sourceTypes, targetCategories, fusionStatuses, fusionStates } from '../data/demo.js'
import {
  formatPosition,
  formatMotion,
  optionLabel,
  deviceLabel,
  targetNameLabel,
  translateValue,
  formatConfidence,
} from '../utils/format.js'
import { buildOsintUrl, buildSubsystemUrl } from '../../../../../src/shared/ew-knowledge-bridge.js'

const props = defineProps({
  targetId: { type: String, required: true },
  mode: { type: String, default: 'current' },
  businessTime: { type: String, default: '' },
  initialTab: { type: String, default: 'members' },
})
const emit = defineEmits(['close', 'view-source', 'state-changed'])
const { t } = useI18n()
const record = ref(null)
const activeTab = ref(props.initialTab || 'members')
watch(() => props.initialTab, (val) => {
  if (val) activeTab.value = val
})
const loading = ref(false)
const error = ref('')
const stateSaving = ref(false)
const savingState = ref('')
const confirmingModel = ref('')
const confirmingCustom = ref(false)
const customModelInput = ref('')
let requestId = 0

const osintUrl = (id) => buildOsintUrl('equipment', id)
const situationUrl = (targetId) => buildSubsystemUrl('situation', `?targetId=${encodeURIComponent(targetId)}`)

const isCustomConfirmedModel = computed(() => {
  const r = record.value
  if (!r?.confirmedModel) return false
  const candidates = r.inference?.candidates || []
  return !candidates.some((cand) => cand.model === r.confirmedModel)
})

const adoptModel = async (cand) => {
  if (!record.value) return
  confirmingModel.value = cand.model
  try {
    const updated = await fusionService.confirmTargetModel(record.value.id, cand.model, 100, {
      source: 'candidate',
    })
    record.value = updated
    emit('state-changed', updated)
    ElMessage.success(`已人工确认型号 ${cand.model} 并同步至战场态势研判系统`)
  } catch (cause) {
    ElMessage.error(cause.message || '型号确认失败')
  } finally {
    confirmingModel.value = ''
  }
}

const submitCustomModel = async () => {
  if (!record.value || props.mode === 'history') return
  const cleanModel = customModelInput.value.trim()
  if (!cleanModel) {
    ElMessage.warning('请输入目标型号')
    return
  }
  confirmingCustom.value = true
  try {
    const updated = await fusionService.confirmTargetModel(record.value.id, cleanModel, 100, {
      source: 'custom',
    })
    record.value = updated
    customModelInput.value = ''
    emit('state-changed', updated)
    ElMessage.success(`已手动确认型号 ${cleanModel} 并同步至战场态势研判系统`)
  } catch (cause) {
    ElMessage.error(cause.message || '型号确认失败')
  } finally {
    confirmingCustom.value = false
  }
}

const changeState = async (state) => {
  if (props.mode === 'history' || stateSaving.value || !record.value) return
  const request = requestId
  stateSaving.value = true
  savingState.value = state
  error.value = ''
  try {
    const result = await fusionService.setTargetState(props.targetId, state)
    if (request !== requestId) return
    record.value = result
    emit('state-changed', result)
    ElMessage.success(
      t('multiSourceFusion.stateFlow.changed', { state: optionLabel(fusionStates, state) })
    )
  } catch (cause) {
    if (request === requestId)
      error.value = t(cause.message || 'multiSourceFusion.stateFlow.failed')
  } finally {
    stateSaving.value = false
    savingState.value = ''
  }
}

watch(
  () => [props.targetId, props.mode, props.businessTime],
  async () => {
    const request = ++requestId
    record.value = null
    customModelInput.value = ''
    activeTab.value = 'members'
    loading.value = true
    error.value = ''
    try {
      const result = await fusionService.getTarget(props.targetId, {
        mode: props.mode,
        businessTime: props.mode === 'history' ? props.businessTime : undefined,
      })
      if (request === requestId) record.value = result
    } catch (cause) {
      if (request === requestId) error.value = t(cause.message)
    } finally {
      if (request === requestId) loading.value = false
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  requestId++
})

const radarTrackSummary = computed(() => {
  const r = record.value
  if (!r) return '未检出'
  const trackMember = (r.members || []).find((m) => m.type === 'radarTrack')
  const alt = Number.isFinite(Number(r.altitude)) ? `${Math.round(Number(r.altitude))} m` : '—'
  const spd = Number.isFinite(Number(r.speed)) ? `${Math.round(Number(r.speed))} km/h` : '—'
  return trackMember ? `${trackMember.id} · ${alt} / ${spd}` : `${alt} / ${spd}`
})

const info = computed(() =>
  record.value
    ? [
        { label: '融合目标编号', value: record.value.id },
        { label: '目标名称', value: targetNameLabel(record.value.name) },
        { label: '所属空域', value: record.value.region || '摩洛哥—阿尔及利亚边境空域' },
        {
          label: '判定型号',
          value: `${record.value.model || '—'} (${record.value.probability ?? Math.round((record.value.confidence || 0) * 100)}%)`,
        },
        { label: '业务时间', value: record.value.businessTime },
        { label: '最新位置', value: formatPosition(record.value) },
        { label: '运动参数', value: formatMotion(record.value) },
        { label: '生成方式', value: optionLabel(fusionStatuses, record.value.status) },
        { label: '确认状态', value: optionLabel(fusionStates, record.value.fusionState) },
      ]
    : []
)

const tabs = computed(() => [
  { label: t('multiSourceFusion.membersTab'), value: 'members' },
  { label: t('multiSourceFusion.trajectoryTab'), value: 'trajectory' },
  { label: t('multiSourceFusion.recognitionTab'), value: 'recognition' },
  { label: t('multiSourceFusion.editsTab'), value: 'edits' },
])

const memberColumns = computed(() => [
  { prop: 'type', label: t('multiSourceFusion.objectType'), width: 146 },
  { prop: 'id', label: t('multiSourceFusion.sourceId'), width: 152 },
  { prop: 'name', label: '对象标识与特征', minWidth: 200 },
  { prop: 'device', label: t('multiSourceFusion.sourceDevice'), minWidth: 190, format: deviceLabel },
  { prop: 'position', label: t('multiSourceFusion.latestPositionShort'), minWidth: 240, format: formatPosition },
  { prop: 'operation', label: t('multiSourceFusion.operation'), width: 112, fixed: 'right' },
])

const trajectoryColumns = computed(() => [
  { prop: 'businessTime', label: t('multiSourceFusion.businessTime'), width: 190 },
  { prop: 'position', label: t('multiSourceFusion.fusedPosition'), minWidth: 260, format: formatPosition },
  { prop: 'motion', label: t('multiSourceFusion.motion'), minWidth: 180, format: formatMotion },
  { prop: 'confidence', label: t('multiSourceFusion.confidence'), width: 112, format: (row) => formatConfidence(row.confidence) },
])

const recognitionColumns = computed(() => [
  { prop: 'businessTime', label: t('multiSourceFusion.businessTime'), width: 190 },
  { prop: 'source', label: '判定依据', minWidth: 200, format: (row) => translateValue(row.source) || '—' },
  { prop: 'model', label: '推荐/判定型号', minWidth: 170, format: (row) => translateValue(row.model) },
  { prop: 'category', label: '目标类别', width: 118, format: (row) => optionLabel(targetCategories, row.category) },
  {
    prop: 'confidence',
    label: '概率',
    width: 100,
    format: (row) => formatConfidence(row.confidence),
  },
])

const editColumns = computed(() => [
  { prop: 'time', label: t('multiSourceFusion.editTime'), width: 190 },
  { prop: 'operator', label: t('multiSourceFusion.editor'), width: 118, format: (row) => translateValue(row.operator) },
  { prop: 'summary', label: t('multiSourceFusion.operation'), minWidth: 160, format: (row) => t(row.summary) },
  { prop: 'previous', label: t('multiSourceFusion.before'), minWidth: 220, format: (row) => formatEditState(row.previous) },
  { prop: 'changes', label: t('multiSourceFusion.after'), minWidth: 220, format: (row) => formatEditState(row.changes) },
])

const formatEditState = (values = {}) =>
  [
    targetNameLabel(values.name) || '—',
    translateValue(values.model || '—'),
    ...(values.fusionState ? [optionLabel(fusionStates, values.fusionState)] : []),
  ].join(' / ')
</script>

<style scoped lang="scss">
.detail-tabs :deep(.el-tabs__content) {
  display: none;
}
.inference-card {
  margin-bottom: 16px;
  padding: 14px 16px;
  border-radius: 6px;
  border: 1px solid rgba(100, 184, 255, 0.35);
  background: linear-gradient(135deg, rgba(16, 35, 58, 0.92), rgba(10, 22, 38, 0.96));
  &.is-osint {
    border-color: rgba(230, 176, 29, 0.45);
  }
}
.inference-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.inference-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  :deep(.el-tag) {
    flex-shrink: 0;
    max-width: none;
    height: auto;
    padding: 3px 9px;
    white-space: nowrap;
    .el-tag__content {
      max-width: none;
      font-size: 14px;
      overflow: visible;
    }
  }
  h3 {
    margin: 0;
    font-size: 14px;
    font-weight: 400;
    color: #c9d8e8;
    strong {
      color: #ffffff;
      font-size: 15px;
    }
  }
}
.inference-prob {
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(230, 176, 29, 0.18);
  color: #f6ce63;
  font-size: 14px;
  font-weight: 600;
}
.inference-links {
  display: flex;
  align-items: center;
  gap: 8px;
}
.osint-jump-btn,
.situation-jump-btn {
  display: inline-flex;
  align-items: center;
  height: 28px;
  padding: 0 11px;
  border-radius: 4px;
  font-size: 14px;
  text-decoration: none;
  transition: opacity 0.15s;
  &:hover {
    opacity: 0.88;
  }
}
.osint-jump-btn {
  background: rgba(23, 199, 187, 0.16);
  border: 1px solid rgba(23, 199, 187, 0.5);
  color: #5ee6dc;
}
.situation-jump-btn {
  background: rgba(100, 184, 255, 0.16);
  border: 1px solid rgba(100, 184, 255, 0.5);
  color: #8cc9ff;
}
.payload-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 12px;
}
.payload-chip {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.08);
  span {
    font-size: 14px;
    color: #869db5;
  }
  b {
    font-size: 14px;
    color: #dce9f5;
    font-weight: 500;
  }
}
.candidate-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.candidate-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  color: #9cb4cc;
  small {
    color: #7992ab;
  }
}
.candidate-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) 150px auto;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(8, 18, 30, 0.72);
  border: 1px solid rgba(100, 184, 255, 0.14);
  &.is-picked {
    border-color: rgba(23, 199, 187, 0.55);
    background: rgba(23, 199, 187, 0.08);
  }
}
.cand-rank {
  font-weight: 700;
  color: #64b8ff;
  font-size: 14px;
}
.cand-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
  strong {
    color: #eef5fc;
    font-size: 14px;
  }
  small {
    color: #8ba3bc;
    font-size: 14px;
  }
}
.picked-badge {
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 14px;
  background: rgba(30, 187, 108, 0.2);
  color: #4ee396;
}
.head-picked-badge {
  margin-left: 8px;
  vertical-align: middle;
}
.custom-model-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(8, 18, 30, 0.72);
  border: 1px dashed rgba(100, 184, 255, 0.32);
}
.custom-model-label {
  flex-shrink: 0;
  font-size: 14px;
  color: #9cb4cc;
  white-space: nowrap;
}
.custom-model-input {
  flex: 1;
  min-width: 0;
  :deep(.el-input__wrapper) {
    background: #091727;
    box-shadow: 0 0 0 1px #29435f inset;
    border-radius: 4px;
    &:hover,
    &.is-focus {
      box-shadow: 0 0 0 1px #4b91c8 inset;
    }
  }
}
.cand-features {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 4px;
  span {
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 14px;
    color: #a9c4dc;
    background: rgba(100, 184, 255, 0.12);
  }
}
.cand-bar-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  b {
    width: 38px;
    text-align: right;
    font-size: 14px;
    color: #f4cc62;
  }
}
.cand-bar {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
  i {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #3c98ff, #17c7bb);
    border-radius: 3px;
  }
}
.cand-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.cand-osint-link {
  font-size: 14px;
  color: #17c7bb;
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
}
.inference-evidence {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 14px;
  color: #98b1c9;
  line-height: 1.65;
}
.state-flow {
  margin: 16px 0;
  padding: 14px 16px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: var(--custom-fill-color-light);
  .state-flow-heading {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 10px;
  }
  h3 {
    margin: 0;
    font-size: 14px;
    font-weight: 500;
  }
  .state-flow-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    .el-button {
      margin: 0;
    }
  }
  p {
    margin: 10px 0 0;
    font-size: 14px;
    color: var(--custom-text-color-secondary);
    line-height: 1.5;
  }
}
</style>
