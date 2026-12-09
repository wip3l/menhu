<template>
  <el-dialog
    :model-value="modelValue"
    :title="$t(`${W}.filterTitle`)"
    width="720px"
    class="filter-dialog"
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="fd-logic-row">
      <el-radio-group v-model="logic">
        <el-radio-button value="and">{{ $t(`${W}.logicAnd`) }}</el-radio-button>
        <el-radio-button value="or">{{ $t(`${W}.logicOr`) }}</el-radio-button>
      </el-radio-group>
    </div>

    <div v-for="(row, index) in conditions" :key="index" class="fd-row">
      <el-select
        v-model="row.field"
        class="fd-col-field"
        :placeholder="$t(`${W}.pleaseSelectField`)"
        @change="onFieldChange(row)"
      >
        <el-option v-for="opt in fieldOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </el-select>
      <el-select
        v-model="row.method"
        class="fd-col-method"
        :placeholder="$t(`${W}.pleaseSelectMethod`)"
        :disabled="!row.field"
      >
        <el-option v-for="opt in methodOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
      </el-select>
      <el-select
        v-if="!isTextField(row)"
        v-model="row.values"
        class="fd-col-value"
        multiple
        collapse-tags
        :placeholder="$t(`${W}.pleaseSelectValue`)"
        :disabled="!row.field"
      >
        <el-option v-for="opt in valueOptionsFor(row)" :key="opt.value" :label="opt.label" :value="opt.value" />
      </el-select>
      <el-input
        v-else
        class="fd-col-value"
        :model-value="row.values[0] || ''"
        :disabled="!row.field"
        @update:model-value="onTextInput(row, $event)"
      />
      <i
        class="iconfont icon-delete fd-del"
        :class="{ 'fd-del-disabled': conditions.length === 1 }"
        @click="removeCondition(index)"
      ></i>
    </div>

    <div v-if="relations.length" style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #1e3550">
      <div style="font-size: 14px; color: #9ec5ea; margin-bottom: 8px">跨实体本体关系过滤条件</div>
      <div v-for="(rel, rIdx) in relations" :key="rIdx" class="fd-row">
        <el-select v-model="rel.relation" class="fd-col-field" placeholder="选择本体关系">
          <el-option v-for="opt in RELATION_OPTIONS" :key="opt" :label="opt" :value="opt" />
        </el-select>
        <el-input v-model="rel.targetKeyword" class="fd-col-value" placeholder="关联对象关键词（如：本格里尔 / 联合演练区域1）" />
        <i class="iconfont icon-delete fd-del" @click="relations.splice(rIdx, 1)"></i>
      </div>
    </div>

    <template #footer>
      <div class="fd-footer">
        <div style="display: flex; gap: 12px">
          <el-button link type="primary" @click="addCondition">{{ $t(`${W}.addCondition`) }}</el-button>
          <el-button link type="success" @click="addRelation">+ 添加关系</el-button>
        </div>
        <div class="fd-footer-right">
          <el-button @click="onCancel">{{ $t('oper.cancel') }}</el-button>
          <el-button type="primary" @click="onConfirm">{{ $t('oper.confirm') }}</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  typeKey: { type: String, default: 'electronic' },
  initial: { type: Object, default: null },
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const { t } = useI18n()
const W = 'intelProduction.views.shared.workbench'

// ================= 字段与取值定义 =================
const FIELD_DEFS = {
  electronic: [
    { key: 'objectId' },
    { key: 'objectType', values: 'cat' },
    { key: 'platformModel', values: 'platformModel' },
    { key: 'platformType' },
    { key: 'fof', values: 'fof' },
    { key: 'country', values: 'country' },
    { key: 'equipType' },
    { key: 'threatLevel', values: 'threat' },
  ],
  comm: [
    { key: 'objectId' },
    { key: 'objectType', values: 'cat' },
    { key: 'platformModel', values: 'platformModel' },
    { key: 'fof', values: 'fof' },
    { key: 'country', values: 'country' },
    { key: 'threatLevel', values: 'threat' },
  ],
  radar: [
    { key: 'objectId' },
    { key: 'objectType', values: 'cat' },
    { key: 'platformModel', values: 'platformModel' },
    { key: 'fof', values: 'fof' },
    { key: 'country', values: 'country' },
    { key: 'threatLevel', values: 'threat' },
    { key: 'radarSystem', values: 'radarSystem' },
  ],
  airport: [
    { key: 'airportId' },
    { key: 'airportName' },
    { key: 'airportType', values: 'airportType' },
    { key: 'country', values: 'country' },
    { key: 'fof', values: 'fof' },
  ],
  net: [
    { key: 'netId' },
    { key: 'netType', values: 'netType' },
    { key: 'freqBand', values: 'freqBand' },
    { key: 'fof', values: 'fof' },
    { key: 'country', values: 'country' },
  ],
}

const VALUE_GROUPS = {
  platformModel: ['f15', 'f16', 'su30', 'mirage', 'c130'],
  country: ['countryUs', 'countryJp', 'countryIt', 'countryKr', 'countryUk', 'countryDe', 'countryFr', 'countryCa', 'countryAu', 'countryEs'],
  fof: ['foe', 'friend', 'unknown'],
  threat: ['threat1', 'threat2', 'threat3'],
  cat: ['catFighter', 'catAwacs', 'catRecon', 'catUav', 'catTransport', 'catHeli'],
  airportType: ['apMil', 'apCiv', 'apMixed'],
  radarSystem: ['radarPd', 'radarPesa', 'radarMech'],
  netType: ['netHf', 'netVhf', 'netSat'],
  freqBand: ['bandHf', 'bandVhf', 'bandUhf', 'bandSat'],
}

const METHODS = [
  { value: 'enum', i18nKey: 'methodEnum' },
  { value: 'in', i18nKey: 'methodIn' },
  { value: 'notIn', i18nKey: 'methodNotIn' },
  { value: 'eq', i18nKey: 'methodEq' },
  { value: 'ne', i18nKey: 'methodNe' },
]

// ================= 状态 =================
const logic = ref('and')
const conditions = ref([])
const relations = ref([])
const RELATION_OPTIONS = [
  '电子目标 --(起降于)--> 机场',
  '电子目标 --(触发告警)--> 电子围栏',
  '电子目标 --(关联型号)--> 飞机装备',
  '辐射源 --(产生)--> 雷达信号',
  '辐射源 --(产生)--> 通信信号',
  '通信信号 --(组网通联)--> 通信网',
  '航迹 --(途经)--> 任务区域',
]

const emptyCondition = () => ({ field: '', method: '', values: [] })
const addRelation = () => {
  relations.value.push({ relation: RELATION_OPTIONS[0], targetKeyword: '' })
}

const initState = () => {
  const src = props.initial
  if (src && Array.isArray(src.conditions) && src.conditions.length) {
    logic.value = src.logic === 'or' ? 'or' : 'and'
    conditions.value = src.conditions.map((c) => ({
      field: c.field || '',
      method: c.method || '',
      values: Array.isArray(c.values) ? [...c.values] : [],
    }))
  } else {
    logic.value = 'and'
    conditions.value = [emptyCondition()]
  }
}
watch(() => props.modelValue, (v) => {
  if (v) initState()
}, { immediate: true })

// ================= 选项 =================
const fieldOptions = computed(() =>
  (FIELD_DEFS[props.typeKey] || []).map((f) => ({
    value: f.key,
    label: t(`${W}.fields.${props.typeKey}.${f.key}`),
  }))
)

const methodOptions = computed(() =>
  METHODS.map((m) => ({ value: m.value, label: t(`${W}.${m.i18nKey}`) }))
)

const fieldDef = (row) => (FIELD_DEFS[props.typeKey] || []).find((f) => f.key === row.field)

const isTextField = (row) => {
  const def = fieldDef(row)
  return !!def && !def.values
}

const valueOptionsFor = (row) => {
  const def = fieldDef(row)
  if (!def || !def.values) return []
  return (VALUE_GROUPS[def.values] || []).map((k) => ({
    value: k,
    label: t(`${W}.values.${k}`),
  }))
}

// ================= 行操作 =================
const onFieldChange = (row) => {
  row.method = ''
  row.values = []
}

const onTextInput = (row, val) => {
  row.values = val ? [val] : []
}

const addCondition = () => {
  conditions.value.push(emptyCondition())
}

const removeCondition = (index) => {
  if (conditions.value.length > 1) conditions.value.splice(index, 1)
}

const onConfirm = () => {
  const incomplete = conditions.value.some((c) => !c.field || !c.method || !c.values.length)
  if (incomplete) {
    ElMessage.warning(t(`${W}.filterIncomplete`))
    return
  }
  emit('confirm', {
    typeKey: props.typeKey,
    logic: logic.value,
    conditions: conditions.value.map((c) => ({ ...c, values: [...c.values] })),
    relations: relations.value.filter((r) => r.relation).map((r) => ({ ...r })),
  })
  emit('update:modelValue', false)
}

const onCancel = () => emit('update:modelValue', false)
</script>

<style scoped>
.fd-logic-row {
  margin-bottom: 12px;
}

.fd-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.fd-col-field {
  flex: 1.2;
}

.fd-col-method {
  flex: 1;
}

.fd-col-value {
  flex: 1.6;
}

.fd-del {
  flex: none;
  cursor: pointer;
  color: var(--custom-text-color-regular);
  font-size: 14px;
}

.fd-del:hover {
  color: var(--custom-color-danger, #f56c6c);
}

.fd-del-disabled {
  color: var(--custom-text-color-placeholder);
  cursor: not-allowed;
}

.fd-del-disabled:hover {
  color: var(--custom-text-color-placeholder);
}

.fd-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.fd-footer-right {
  display: flex;
  gap: 8px;
}

/* 深色弹窗 */
.filter-dialog :deep(.el-dialog) {
  background: var(--custom-fill-color-light);
  border: 1px solid var(--custom-border-color-light);
}

.filter-dialog :deep(.el-dialog__header) {
  border-bottom: 1px solid var(--custom-border-color-light);
  margin-right: 0;
}

.filter-dialog :deep(.el-dialog__title) {
  color: var(--custom-text-color-primary);
  font-size: 15px;
}

.filter-dialog :deep(.el-dialog__close) {
  color: var(--custom-text-color-regular);
}

.filter-dialog :deep(.el-dialog__footer) {
  border-top: 1px solid var(--custom-border-color-light);
}

.filter-dialog :deep(.el-dialog__body) {
  color: var(--custom-text-color-regular);
}
</style>
