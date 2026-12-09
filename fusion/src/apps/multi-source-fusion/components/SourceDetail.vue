<template>
  <custom-dialog
    :title="$t('multiSourceFusion.sourceObjectDetail')"
    width="min(980px, calc(100vw - 40px))"
    height="min(620px, 72vh)"
    no-footer
    append-to-body
    @on-close="$emit('close')"
  >
    <template #title
      ><span class="fs16">{{ $t('multiSourceFusion.sourceObjectDetail') }}</span
      ><el-tag size="small" type="info" effect="plain" style="margin-left: 12px">{{
        mode === 'history'
          ? $t('multiSourceFusion.snapshotHistory')
          : $t('multiSourceFusion.snapshotCurrent')
      }}</el-tag></template
    >
    <div v-loading="loading" class="fusion-detail" style="min-height: 180px">
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
      <template v-if="record">
        <div class="detail-info">
          <div v-for="item in info" :key="item.label" class="info-item">
            <label>{{ item.label }}</label>
            <div class="info-value">{{ item.value }}</div>
          </div>
          <div class="info-item">
            <label>{{ $t('multiSourceFusion.linkTarget') }}</label
            ><el-button
              v-if="record.targetId"
              link
              type="primary"
              class="fusion-link"
              :disabled="demoLinkUnavailable"
              :title="
                demoLinkUnavailable
                  ? $t('multiSourceFusion.integration.demoLinkUnavailable')
                  : undefined
              "
              @click="$emit('view-target', record)"
              >{{ record.targetId }} · {{ targetNameLabel(record.targetName) }}</el-button
            >
            <div v-else class="info-value">{{ $t('multiSourceFusion.independent') }}</div>
          </div>
        </div>
        <h3 class="detail-section-title">{{ $t('multiSourceFusion.objectAttributes') }}</h3>
        <div class="detail-info">
          <div v-for="(value, key) in record.properties" :key="key" class="info-item">
            <label>{{ attributeLabel(key) }}</label>
            <div class="info-value">{{ translateValue(value ?? '—') }}</div>
          </div>
        </div>
        <h3 class="detail-section-title">{{ $t('multiSourceFusion.trajectoryRecords') }}</h3>
        <p class="detail-subtitle">{{ $t('multiSourceFusion.sourceTrajectoryDescription') }}</p>
        <record-table :rows="record.trajectory || []" :columns="trajectoryColumns" height="310px" />
        <div class="detail-footnote">
          {{
            $t(
              record.dataOrigin === 'backend'
                ? 'multiSourceFusion.integration.memberSnapshotNote'
                : 'multiSourceFusion.detailDemoNote'
            )
          }}
        </div>
      </template>
    </div>
  </custom-dialog>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import CustomDialog from '@/components/CustomUI/CustomDialog.vue'
import RecordTable from './RecordTable.vue'
import { fusionService } from '../services/fusion.js'
import { sourceTypes } from '../data/demo.js'
import {
  formatPosition,
  formatMotion,
  optionLabel,
  translateValue,
  deviceLabel,
  targetNameLabel,
} from '../utils/format.js'

const props = defineProps({
  sourceId: { type: String, required: true },
  mode: { type: String, default: 'current' },
  businessTime: { type: String, default: '' },
  sourceRecord: { type: Object, default: null },
})
const { t, te } = useI18n()
const attributeLabel = (key) =>
  te(`multiSourceFusion.attrs.${key}`) ? t(`multiSourceFusion.attrs.${key}`) : key
defineEmits(['close', 'view-target'])
const record = ref(null)
const demoLinkUnavailable = computed(
  () =>
    props.mode === 'current' && fusionService.isBackend && record.value?.dataOrigin !== 'backend'
)
const loading = ref(false)
const error = ref('')
let requestId = 0
watch(
  () => [props.sourceId, props.mode, props.businessTime, props.sourceRecord],
  async () => {
    const request = ++requestId
    record.value = null
    loading.value = true
    error.value = ''
    try {
      const result =
        props.sourceRecord?.dataOrigin === 'backend'
          ? props.sourceRecord
          : await fusionService.getSource(props.sourceId, {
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
        { label: t('multiSourceFusion.sourceId'), value: record.value.id },
        {
          label: t('multiSourceFusion.objectType'),
          value: optionLabel(sourceTypes, record.value.type),
        },
        { label: t('multiSourceFusion.sourceDevice'), value: deviceLabel(record.value) },
        { label: t('multiSourceFusion.businessTime'), value: record.value.businessTime },
        { label: t('multiSourceFusion.latestPositionShort'), value: formatPosition(record.value) },
        { label: t('multiSourceFusion.motion'), value: formatMotion(record.value) },
        {
          label: t('multiSourceFusion.activityStatus'),
          value: optionLabel(
            [
              { value: 'active', label: 'multiSourceFusion.active' },
              { value: 'inactive', label: 'multiSourceFusion.inactive' },
            ],
            record.value.activity
          ),
        },
        {
          label: t('multiSourceFusion.dataStatus'),
          value: optionLabel(
            [
              { value: 'normal', label: 'multiSourceFusion.normal' },
              { value: 'delayed', label: 'multiSourceFusion.delayed' },
            ],
            record.value.dataStatus
          ),
        },
      ]
    : []
)
const trajectoryColumns = computed(() => [
  { prop: 'businessTime', label: t('multiSourceFusion.businessTime'), width: 190 },
  {
    prop: 'position',
    label: t('multiSourceFusion.positionColumn'),
    minWidth: 290,
    format: formatPosition,
  },
  { prop: 'motion', label: t('multiSourceFusion.motion'), minWidth: 180, format: formatMotion },
])
</script>
