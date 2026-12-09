<template>
  <div class="custom-table" :style="tableStyle">
    <el-table
      ref="tableRef"
      class="custom-table-content"
      :class="{ 'is-max-height': hasMaxHeight }"
      row-class-name="custom-table-row"
      :border="border"
      :height="tableHeight"
      :max-height="tableMaxHeight"
      :style="{ '--table-width': `${tableWidth}px` }"
      v-bind="$attrs"
    >
      <slot />
      <template #empty>
        <slot name="empty" />
      </template>
    </el-table>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'

const props = defineProps({
  height: { type: [String, Number], default: '100%' },
  maxHeight: { type: [String, Number], default: undefined },
  border: { type: Boolean, default: false },
  showFilter: { type: Boolean, default: false },
})

const hasMaxHeight = computed(
  () => props.maxHeight !== undefined && props.maxHeight !== null && props.maxHeight !== ''
)
const tableHeight = computed(() => (hasMaxHeight.value ? undefined : props.height))
const tableMaxHeight = computed(() => (hasMaxHeight.value ? props.maxHeight : undefined))
const tableStyle = computed(() => ({
  height: hasMaxHeight.value ? 'auto' : props.height,
}))

const tableRef = ref()
defineExpose({ tableRef, eleRef: tableRef })

const tableWidth = ref(0)
onMounted(() => {
  tableWidth.value = tableRef.value?.$el?.clientWidth || 0
})
</script>

<style lang="scss">
.custom-table {
  position: relative;
  height: 100%;
  width: 100%;
}
.custom-table-content.el-table {
  .el-table__inner-wrapper {
    height: 100% !important;
  }
  th {
    background-color: var(--custom-fill-color-lighter);
  }
  .el-table__cell {
    min-width: 120px;
    padding: 12px 0;
  }
  i.iconfont {
    font-size: 18px;
    line-height: 32px;
  }
  tr.current-row > td.el-table__cell {
    background-color: var(--custom-color-primary-light-7);
  }
  .el-table__empty-block {
    min-height: 180px;
  }
  .el-table__empty-text {
    position: relative;
    margin-top: 100px;
    &::before {
      content: '';
      display: block;
      width: 160px;
      height: 120px;
      background-size: 80px 60px !important;
      background: url('../../assets/svgs/base/empty.svg') no-repeat center;
      position: absolute;
      left: calc(50% - 80px);
      top: -88px;
    }
  }
  .cell {
    line-height: 32px;
    vertical-align: middle;
    span {
      display: inline-flex;
      align-items: center;
    }
    .el-tag__content {
      font-size: 14px;
    }
  }
  .el-table__header-wrapper {
    border-radius: 6px;
    .el-table__header {
      th {
        background-color: var(--custom-bg-color-page);
      }
      th.el-table__cell.is-leaf {
        border: none;
      }
      .cell {
        line-height: 24px;
      }
    }
  }
  .el-table-fixed-column--left,
  .el-table-fixed-column--right {
    background-color: var(--custom-bg-color);
  }
}
.custom-table-content.el-table.is-max-height {
  .el-table__inner-wrapper {
    height: auto !important;
  }
}
</style>
