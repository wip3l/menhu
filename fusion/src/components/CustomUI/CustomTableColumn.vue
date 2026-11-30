<template>
  <el-table-column
    ref="eleRef"
    class-name="custom-table-column"
    min-width="120px"
    :show-overflow-tooltip="showOverflowTooltip"
    v-bind="$attrs"
  >
    <template #header="{ column, $index }">
      <slot name="header" :column="column" :index="$index" />
    </template>
    <template #default="{ row, column, $index }">
      <slot :row="row" :column="column" :index="$index">
        {{ column.formatter ? column.formatter(row, column, row[column.property], $index) : row[column.property] }}
      </slot>
    </template>
  </el-table-column>
</template>

<script setup>
import { ref } from 'vue'

defineProps({
  showOverflowTooltip: { type: Boolean, default: true },
})
defineEmits(['click'])

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style scoped lang="scss">
.custom-table-column {
  .cell-text {
    display: inline-block;
    max-width: 100%;
  }
}
</style>
