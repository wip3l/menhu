<template>
  <div class="custom-pagination-wrap vertical-center">
    <div class="total-tip text-ellipsis">
      {{ $t('pagination.total', { total: total >= max ? `${max}+` : total }) }}
    </div>
    <el-pagination
      ref="eleRef"
      class="custom-pagination"
      :background="background"
      :layout="layout"
      :page-size="pageSize"
      :total="totalNum"
      v-bind="$attrs"
    />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  layout: { type: String, default: 'prev, pager, next' },
  total: { type: [Number, String], default: 0 },
  max: { type: Number, default: Number.MAX_SAFE_INTEGER },
  background: { type: Boolean, default: false },
  pageSize: { type: Number, default: 20 },
})

const totalNum = computed(() => {
  return props.total > Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : parseInt(props.total)
})

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style lang="scss">
.custom-pagination-wrap {
  .total-tip {
    max-width: 360px;
    margin-right: 16px;
  }
  .custom-pagination.el-pagination {
    .el-select__wrapper {
      .el-select__placeholder {
        line-height: 24px;
      }
    }
  }
}
</style>
