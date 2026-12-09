<template>
  <el-tabs
    :type="tabType"
    class="custom-tabs"
    :class="{ 'bottom-line': bottomLine, center }"
    v-bind="$attrs"
  >
    <el-tab-pane
      v-for="item in tabOptions"
      :key="item.value"
      :label="$t(item.label)"
      :name="item.value"
      :closable="item.closable"
    >
      <template #label>
        <slot v-if="customLabel" name="label" :data="item" />
        <el-space v-else class="label vertical-center">
          <i v-if="item.icon" class="iconfont" :class="item.icon"></i>
          <span>{{ $t(item.label) }}</span>
          <div v-if="enhanceNum && item.num" class="enhance-num flex-center">{{ item.num > 99 ? '99+' : item.num }}</div>
          <span v-if="!enhanceNum && (item.num || item.num === 0)" class="num-wrap">({{ item.num }})</span>
        </el-space>
      </template>
      <slot :data="item" />
    </el-tab-pane>
  </el-tabs>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  tabOptions: { type: Array, default: () => [] },
  type: { type: String, default: '' },
  bottomLine: { type: Boolean, default: false },
  customLabel: { type: Boolean, default: false },
  center: { type: Boolean, default: false },
  enhanceNum: { type: Boolean, default: false },
})

const tabType = computed(() => (!props.type ? '' : 'border-card'))
</script>

<style lang="scss">
.custom-tabs.el-tabs {
  --el-tabs-header-height: 48px;
  &.el-tabs--border-card {
    background: var(--custom-border-color);
    border: 0;
    .el-tabs__item.is-active {
      background: var(--custom-bg-color);
    }
    .el-tabs__content {
      display: none;
    }
  }
  .el-tabs__header {
    margin-bottom: 0;
  }
  .el-tabs__content {
    height: calc(100% - 48px);
    .el-tab-pane {
      height: 100%;
      padding-top: 16px;
    }
  }
  .el-tabs__nav-wrap {
    .el-tabs__nav-prev,
    .el-tabs__nav-next {
      line-height: 52px;
    }
    &::after {
      display: none;
    }
    .enhance-num {
      height: 18px;
      padding: 4px;
      background: var(--custom-color-danger);
      border: 1px solid #fff;
      border-radius: 9px;
      font-size: 14px;
      color: #fff;
    }
  }
  &.bottom-line .el-tabs__header {
    border-bottom: 1px solid var(--custom-border-color-light);
  }
  &.center {
    .el-tabs__nav-scroll {
      display: flex;
      justify-content: center;
    }
  }
}
</style>
