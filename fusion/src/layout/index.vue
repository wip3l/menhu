<template>
  <div class="layout space-between">
    <side-bar v-if="hasSideBar" />
    <div
      class="app-main transition"
      :class="{
        'has-side-bar': hasSideBar,
        'has-assistant': appStore.assistantOpen,
      }"
    >
      <div v-if="hasHistoryTab" class="page-header space-between vertical-center">
        <history-tab />
        <app-actions />
      </div>
      <div class="stage" :class="{ 'has-history-tab': hasHistoryTab }">
        <slot />
      </div>
    </div>
    <!-- 右侧智能助手:展开时挤压主内容区宽度,与左侧菜单行为对称。
         入口在顶栏的 app-actions 里,不再使用右下角悬浮球(会遮挡表格与分页)。 -->
    <assistant-panel />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import SideBar from '@/layout/SideBar.vue'
import HistoryTab from '@/layout/HistoryTab.vue'
import AppActions from '@/layout/AppActions.vue'
import AssistantPanel from '@/layout/AssistantPanel.vue'
import { appStore } from '@/store'

const route = useRoute()
const layout = computed(() => route.meta.layout || 'base')
const isSimple = computed(() => layout.value === 'simple')
const isBase = computed(() => layout.value === 'base')

const hasSideBar = computed(() => isSimple.value || isBase.value)
const hasHistoryTab = computed(() => isBase.value)
</script>

<style scoped lang="scss">
.layout {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  .app-main {
    min-width: 0;
    width: 100%;
    &.has-side-bar {
      width: calc(100% - 78px);
    }
    // 助手面板展开时同步扣减其宽度(280px),实现"挤压"而非"覆盖"
    &.has-assistant {
      width: calc(100% - 280px);
    }
    &.has-side-bar.has-assistant {
      width: calc(100% - 78px - 280px);
    }
    .page-header {
      padding-right: 24px;
      background-color: var(--custom-fill-color);
      box-shadow: 0 -1px 0 var(--custom-border-color) inset;
    }
    .stage {
      height: 100%;
      background-color: var(--custom-bg-color);
      overflow-y: hidden;
      &.has-history-tab {
        height: calc(100% - 48px);
      }
      .page-content {
        height: 100%;
        overflow: hidden;
      }
    }
  }
}
</style>
