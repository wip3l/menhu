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
      <div class="stage">
        <slot />
      </div>
    </div>
    <assistant-panel />
  </div>
</template>

<script setup>
import SideBar from '@/layout/SideBar.vue'
import AssistantPanel from '@/layout/AssistantPanel.vue'
import { appStore } from '@/store'
const hasSideBar = true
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
      .page-content {
        height: 100%;
        overflow: hidden;
      }
    }
  }
}
</style>
