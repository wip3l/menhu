<template>
  <el-dialog
    :model-value="modelValue"
    :title="`过滤条件 · ${entityType}`"
    width="min(1060px, calc(100vw - 48px))"
    class="layer-filter-dialog"
    modal-class="layer-filter-overlay"
    :close-on-click-modal="false"
    destroy-on-close
    append-to-body
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="layer-filter-workspace">
      <LayerFilterGroup :group="rootGroup" :fields="fields" />
    </div>
    <template #footer>
      <button type="button" class="filter-dialog-button" @click="emit('update:modelValue', false)">取消</button>
      <button type="button" class="filter-dialog-button primary" @click="applyFilter">确定</button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { layerFilterFields } from '../mock/layerFilterData'
import { getLayerFilter } from '../stores/layerFilterStore'
import type { LayerFilterGroup as LayerFilterGroupData } from '../types/layerFilter'
import LayerFilterGroup from './LayerFilterGroup.vue'

const props = defineProps<{
  modelValue: boolean
  entityType: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  apply: [value: LayerFilterGroupData]
}>()

const rootGroup = ref(createRootGroup())
const fields = computed(() => layerFilterFields[props.entityType] ?? layerFilterFields['军用飞机'])

watch(() => props.modelValue, (visible) => {
  if (visible) rootGroup.value = getLayerFilter(props.entityType) ?? createRootGroup()
})

function createRootGroup(): LayerFilterGroupData {
  return {
    id: `root-${Date.now()}`,
    logic: '且',
    conditions: [{ id: `condition-${Date.now()}`, field: '', operator: '', value: '' }],
    groups: []
  }
}

function applyFilter() {
  emit('apply', rootGroup.value)
  emit('update:modelValue', false)
}
</script>
