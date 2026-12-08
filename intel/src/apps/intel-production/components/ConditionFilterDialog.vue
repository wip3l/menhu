<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    width="min(880px, calc(100vw - 48px))"
    top="8vh"
    class="cfd-dialog"
    :close-on-click-modal="false"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="cfd-body">
      <div v-if="presets.length" class="cfd-presets">
        <span class="cfd-presets-label">常用组合：</span>
        <button
          v-for="p in presets"
          :key="p.label"
          type="button"
          class="cfd-preset-chip"
          @click="applyPreset(p)"
        >
          {{ p.label }}
        </button>
      </div>

      <div class="cfd-workspace">
        <ConditionFilterGroup
          :group="draft"
          :fields="fields"
          :depth="0"
          :max-depth="3"
        />
      </div>
    </div>

    <template #footer>
      <div class="cfd-footer">
        <div class="cfd-footer-left">
          <span v-if="errorMsg" class="cfd-error" role="alert">{{ errorMsg }}</span>
          <span v-else-if="previewCount !== null" class="cfd-preview">
            当前条件预计命中 <b class="mono">{{ previewCount.toLocaleString('zh-CN') }}</b> {{ unitLabel }}
          </span>
          <span v-else class="cfd-hint">支持按多维属性组合嵌套「且 / 或」逻辑条件</span>
        </div>
        <div class="cfd-footer-right">
          <el-button size="small" @click="handleClear">清空条件</el-button>
          <el-button size="small" @click="emit('update:modelValue', false)">取消</el-button>
          <el-button size="small" type="primary" @click="handleConfirm">确定</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import ConditionFilterGroup from './ConditionFilterGroup.vue'
import {
  cloneRules,
  createConditionGroup,
  extractValidDraftRules,
  validateAndNormalizeRules,
} from '../utils/conditionQuery.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '通用条件筛选' },
  fields: { type: Array, required: true },
  initial: { type: Object, default: null },
  presets: { type: Array, default: () => [] },
  matchCounter: { type: Function, default: null },
  unitLabel: { type: String, default: '条' },
})

const emit = defineEmits(['update:modelValue', 'apply'])

const draft = ref(createConditionGroup('and', true))
const errorMsg = ref('')

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      errorMsg.value = ''
      draft.value = props.initial ? cloneRules(props.initial) : createConditionGroup('and', true)
      if (!draft.value.children?.length) {
        draft.value = createConditionGroup('and', true)
      }
    }
  },
  { immediate: true }
)

// 实时监测草稿变化，清除过期错误提示
watch(
  draft,
  () => {
    if (errorMsg.value) errorMsg.value = ''
  },
  { deep: true }
)

const previewCount = computed(() => {
  if (typeof props.matchCounter !== 'function') return null
  const partialRules = extractValidDraftRules(draft.value, props.fields)
  return props.matchCounter(partialRules)
})

const applyPreset = (preset) => {
  errorMsg.value = ''
  draft.value = cloneRules(preset.rules)
}

const handleClear = () => {
  errorMsg.value = ''
  draft.value = createConditionGroup('and', true)
}

const handleConfirm = () => {
  try {
    const normalized = validateAndNormalizeRules(draft.value, props.fields)
    errorMsg.value = ''
    emit('apply', normalized)
    emit('update:modelValue', false)
  } catch (err) {
    errorMsg.value = err?.message || '请完善条件设置后再确认。'
  }
}
</script>

<style scoped>
.cfd-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cfd-presets {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 1px solid #1c3551;
  border-radius: 5px;
  background: #0d1a2c;
}
.cfd-presets-label {
  font-size: 12px;
  color: #8b9cb0;
  white-space: nowrap;
}
.cfd-preset-chip {
  height: 24px;
  padding: 0 9px;
  border: 1px solid #29435f;
  border-radius: 3px;
  background: #091727;
  color: #b7cae0;
  font-size: 11.5px;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.cfd-preset-chip:hover {
  border-color: #64b8ff;
  color: #64b8ff;
  background: rgba(100, 184, 255, 0.12);
}

.cfd-workspace {
  min-height: 180px;
  max-height: 52vh;
  overflow: auto;
  padding: 12px 10px;
  border: 1px solid #1a2c44;
  border-radius: 5px;
  background: rgba(8, 19, 34, 0.65);
}

.cfd-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.cfd-footer-left {
  min-width: 0;
  font-size: 12px;
}
.cfd-error {
  color: #ff8d96;
}
.cfd-preview {
  color: #8b9cb0;
}
.cfd-preview b {
  color: #64b8ff;
  font-weight: 600;
}
.cfd-hint {
  color: #6f86a0;
}
.cfd-footer-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.cfd-footer-right .el-button + .el-button {
  margin-left: 0;
}
</style>
