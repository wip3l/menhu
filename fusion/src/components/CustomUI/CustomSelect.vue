<template>
  <el-select
    ref="eleRef"
    class="custom-select"
    :filterable="filterable"
    :placeholder="placeholder"
    :clear-icon="renderIcon('icon-close')"
    :suffix-icon="renderIcon('icon-caret')"
    v-bind="$attrs"
  >
    <slot />
    <template #label="{ label, value }">
      <slot name="label" :label="label" :value="value"></slot>
    </template>
  </el-select>
</template>

<script setup>
import { ref } from 'vue'
import { renderIcon } from '@/utils'

defineProps({
  filterable: { type: Boolean, default: true },
  placeholder: { type: String, default: '' },
})

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style lang="scss">
.custom-select.el-select {
  min-width: 120px;
  .el-select__placeholder {
    line-height: 24px;
  }
  .el-tag {
    padding: 0 6px;
    color: var(--custom-text-color-regular);
    background-color: var(--custom-fill-color-dark);
    border-radius: 2px;
    .el-tag__close {
      transition: all 200ms ease-in-out;
      &:hover {
        background-color: transparent;
        color: var(--custom-text-color-strong);
      }
    }
  }
}
.el-popper .el-select__selection {
  .el-tag {
    padding: 0 6px;
    color: var(--custom-text-color-regular);
    background-color: var(--custom-fill-color-dark);
    border-radius: 2px;
    .el-tag__close {
      transition: all 200ms ease-in-out;
      &:hover {
        background-color: transparent;
        color: var(--custom-text-color-strong);
      }
    }
  }
}
</style>
