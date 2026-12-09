<template>
  <div class="usb-bar" role="group" :aria-label="ariaLabel">
    <div v-if="showKeyword" class="usb-search-box" :style="{ width: inputWidth, flex: `0 0 ${inputWidth}` }">
      <el-input
        :model-value="keyword"
        size="small"
        clearable
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="emit('update:keyword', $event)"
      >
        <template #prefix>
          <svg class="usb-ico" viewBox="0 0 24 24" aria-hidden="true">
            <path :d="mdiMagnify" />
          </svg>
        </template>
      </el-input>
    </div>

    <button
      type="button"
      class="usb-filter-btn"
      :class="{ 'is-active': ruleCount > 0 }"
      :disabled="disabled"
      aria-haspopup="dialog"
      @click="openDialog"
    >
      <svg class="usb-ico" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="mdiFilterVariant" />
      </svg>
      <span>{{ buttonLabel }}</span>
      <span v-if="ruleCount > 0" class="usb-badge">{{ ruleCount }}</span>
    </button>

    <button
      v-if="hasAnyFilter"
      type="button"
      class="usb-reset-btn"
      :disabled="disabled"
      title="重置搜索与条件"
      @click="handleReset"
    >
      <svg class="usb-ico" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="mdiRestore" />
      </svg>
      <span>重置</span>
    </button>

    <ConditionFilterDialog
      v-model="dialogVisible"
      :title="dialogTitle"
      :fields="fields"
      :initial="rules"
      :presets="presets"
      :match-counter="matchCounter"
      :unit-label="unitLabel"
      @apply="onApplyRules"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { mdiFilterVariant, mdiMagnify, mdiRestore } from '@mdi/js'
import ConditionFilterDialog from './ConditionFilterDialog.vue'
import { countConditions } from '../utils/conditionQuery.js'

const props = defineProps({
  keyword: { type: String, default: '' },
  showKeyword: { type: Boolean, default: true },
  buttonLabel: { type: String, default: '条件筛选' },
  rules: { type: Object, default: null },
  fields: { type: Array, required: true },
  presets: { type: Array, default: () => [] },
  disabled: { type: Boolean, default: false },
  placeholder: { type: String, default: '搜索目标类型、型号、编号、基地、信号…' },
  dialogTitle: { type: String, default: '通用条件筛选' },
  ariaLabel: { type: String, default: '通用对象搜索' },
  inputWidth: { type: String, default: '248px' },
  matchCounter: { type: Function, default: null },
  unitLabel: { type: String, default: '点' },
})

const emit = defineEmits(['update:keyword', 'update:rules', 'reset'])

const dialogVisible = ref(false)
const ruleCount = computed(() => countConditions(props.rules))
const hasAnyFilter = computed(() => Boolean(props.showKeyword && props.keyword?.trim()) || ruleCount.value > 0)

const openDialog = () => {
  if (props.disabled) return
  dialogVisible.value = true
}

const onApplyRules = (nextRules) => {
  emit('update:rules', nextRules)
}

const handleReset = () => {
  emit('update:keyword', '')
  emit('update:rules', null)
  emit('reset')
}

defineExpose({ openDialog })
</script>

<style scoped>
.usb-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-shrink: 0;
}

.usb-search-box {
  min-width: 0;
}

.usb-ico {
  width: 14px;
  height: 14px;
  fill: currentColor;
  flex-shrink: 0;
}

.usb-filter-btn,
.usb-reset-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #091727;
  color: #c5d4e4;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.usb-filter-btn:hover:not(:disabled),
.usb-reset-btn:hover:not(:disabled) {
  border-color: #64b8ff;
  color: #e6f2ff;
  background: rgba(100, 184, 255, 0.1);
}
.usb-filter-btn.is-active {
  border-color: rgba(100, 184, 255, 0.78);
  background: rgba(100, 184, 255, 0.18);
  color: #e2f2ff;
}
.usb-filter-btn:disabled,
.usb-reset-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.usb-reset-btn {
  color: #8b9cb0;
  padding: 0 7px;
}

.usb-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: #64b8ff;
  color: #081525;
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
