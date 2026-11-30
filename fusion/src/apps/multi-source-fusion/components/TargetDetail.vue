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
        <!-- 双通道型号判定与开源情报库推理引擎面板 -->
        <section class="inference-card" :class="record.hasAdsb ? 'is-adsb' : 'is-osint'">
          <div class="inference-head">
            <div class="inference-title-group">
              <el-tag :type="record.hasAdsb ? 'success' : 'warning'" effect="dark" size="small">
                {{ record.hasAdsb ? '通道 A · ADS-B 轨迹融合锁定' : '通道 B · 无ADS-B · 载荷+开源情报库推理' }}
              </el-tag>
              <h3>
                判定型号：<strong>{{ record.model }}</strong>
                <span v-if="!record.hasAdsb" class="inference-prob">概率 {{ record.probability ?? Math.round((record.confidence || 0) * 100) }}%</span>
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
              <span>ADS-B 源</span>
              <b>{{ record.hasAdsb ? `${record.callsign || record.adsbIcao} (${record.adsbModel})` : '未检出' }}</b>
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
              <span>{{ record.hasAdsb ? '轨迹融合直接锁定结果' : '开源情报库装备-载荷匹配 Top-3 候选推荐' }}</span>
              <small v-if="!record.hasAdsb && mode !== 'history'">分析员可结合多源证据一键采纳型号并同步至态势研判</small>
            </div>
            <div
              v-for="(cand, idx) in record.inference.candidates"
              :key="cand.model"
              class="candidate-row"
              :class="{ 'is-picked': record.model === cand.model }"
            >
              <span class="cand-rank">#{{ idx + 1 }}</span>
              <div class="cand-main">
                <div class="cand-name-line">
                  <strong>{{ cand.model }}</strong>
                  <small>{{ cand.role }}</small>
                  <span v-if="record.confirmedModel === cand.model" class="picked-badge">已人工采纳</span>
                </div>
                <div class="cand-features">
                  <span v-for="feat in cand.matchedFeatures" :key="feat">{{ feat }}</span>
                </div>
              </div>
              <div v-if="!record.hasAdsb" class="cand-bar-wrap">
                <div class="cand-bar">
                  <i :style="{ width: `${cand.probability}%` }"></i>
                </div>
                <b>{{ cand.probability }}%</b>
              </div>
              <span v-else class="picked-badge">直接锁定</span>
              <div class="cand-actions">
                <el-button
                  v-if="mode !== 'history' && !record.hasAdsb && record.confirmedModel !== cand.model"
                  size="small"
                  type="primary"
                  plain
                  :loading="confirmingModel === cand.model"
                  @click="adoptModel(cand)"
                >
                  采纳型号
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
})
const emit = defineEmits(['close', 'view-source', 'state-changed'])
const { t } = useI18n()
const record = ref(null)
const activeTab = ref('members')
const loading = ref(false)
const error = ref('')
const stateSaving = ref(false)
const savingState = ref('')
const confirmingModel = ref('')
let requestId = 0

const osintUrl = (id) => buildOsintUrl('equipment', id)
const situationUrl = (targetId) => buildSubsystemUrl('situation', `?targetId=${encodeURIComponent(targetId)}`)

const adoptModel = async (cand) => {
  if (!record.value) return
  confirmingModel.value = cand.model
  try {
    const updated = await fusionService.confirmTargetModel(record.value.id, cand.model, 100)
    record.value = updated
    emit('state-changed', updated)
    ElMessage.success(`已采纳型号 ${cand.model} 并同步至战场态势研判系统`)
  } catch (cause) {
    ElMessage.error(cause.message || '型号采纳失败')
  } finally {
    confirmingModel.value = ''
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

const info = computed(() =>
  record.value
    ? [
        { label: '融合目标编号', value: record.value.id },
        { label: '目标名称', value: targetNameLabel(record.value.name) },
        { label: '所属空域', value: record.value.region || '摩洛哥—阿尔及利亚边境空域' },
        {
          label: '判定型号',
          value: record.value.hasAdsb
            ? `${record.value.model || '—'}（ADS-B锁定）`
            : `${record.value.model || '—'} (${record.value.probability ?? Math.round((record.value.confidence || 0) * 100)}%)`,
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
  { prop: 'type', label: t('multiSourceFusion.objectType'), width: 130 },
  { prop: 'id', label: t('multiSourceFusion.sourceId'), width: 145 },
  { prop: 'name', label: '对象标识与特征', minWidth: 200 },
  { prop: 'device', label: t('multiSourceFusion.sourceDevice'), minWidth: 190, format: deviceLabel },
  { prop: 'position', label: t('multiSourceFusion.latestPositionShort'), minWidth: 240, format: formatPosition },
  { prop: 'operation', label: t('multiSourceFusion.operation'), width: 90, fixed: 'right' },
])

const trajectoryColumns = computed(() => [
  { prop: 'businessTime', label: t('multiSourceFusion.businessTime'), width: 180 },
  { prop: 'position', label: t('multiSourceFusion.fusedPosition'), minWidth: 260, format: formatPosition },
  { prop: 'motion', label: t('multiSourceFusion.motion'), minWidth: 180, format: formatMotion },
  { prop: 'confidence', label: t('multiSourceFusion.confidence'), width: 100, format: (row) => formatConfidence(row.confidence) },
])

const recognitionColumns = computed(() => [
  { prop: 'businessTime', label: t('multiSourceFusion.businessTime'), width: 180 },
  { prop: 'source', label: '判定依据', minWidth: 200, format: (row) => translateValue(row.source) || '—' },
  { prop: 'model', label: '推荐/判定型号', minWidth: 170, format: (row) => translateValue(row.model) },
  { prop: 'category', label: '目标类别', width: 110, format: (row) => optionLabel(targetCategories, row.category) },
  {
    prop: 'confidence',
    label: '概率',
    width: 100,
    format: (row) => (row.source === 'ADS-B 轨迹融合锁定' ? '直接锁定' : formatConfidence(row.confidence)),
  },
])

const editColumns = computed(() => [
  { prop: 'time', label: t('multiSourceFusion.editTime'), width: 180 },
  { prop: 'operator', label: t('multiSourceFusion.editor'), width: 110, format: (row) => translateValue(row.operator) },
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
  &.is-adsb {
    border-color: rgba(30, 187, 108, 0.45);
  }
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
  font-size: 12px;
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
  font-size: 12px;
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
    font-size: 11px;
    color: #869db5;
  }
  b {
    font-size: 12px;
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
  font-size: 12px;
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
  font-size: 12px;
}
.cand-name-line {
  display: flex;
  align-items: center;
  gap: 8px;
  strong {
    color: #eef5fc;
    font-size: 13px;
  }
  small {
    color: #8ba3bc;
    font-size: 11px;
  }
}
.picked-badge {
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 11px;
  background: rgba(30, 187, 108, 0.2);
  color: #4ee396;
}
.cand-features {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 4px;
  span {
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 11px;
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
    font-size: 12px;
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
  font-size: 12px;
  color: #17c7bb;
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
}
.inference-evidence {
  margin: 10px 0 0;
  padding-left: 18px;
  font-size: 12px;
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
    font-size: 12px;
    color: var(--custom-text-color-secondary);
    line-height: 1.5;
  }
}
</style>
