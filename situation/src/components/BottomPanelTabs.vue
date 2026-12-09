<template>
  <div class="bottom-panel-tabs">
    <BottomPanelResizeHandle v-if="activeBottomTab && bottomPanelState.expanded" />
    <button v-if="activeBottomTab" type="button" class="bottom-panel-toggle" :title="bottomPanelState.expanded ? '收起底部面板' : '展开底部面板'" :aria-label="bottomPanelState.expanded ? '收起底部面板' : '展开底部面板'" :aria-expanded="bottomPanelState.expanded" @click="bottomPanelState.expanded = !bottomPanelState.expanded"><svg viewBox="0 0 24 24"><path :d="bottomPanelState.expanded ? mdiChevronDown : mdiChevronUp" /></svg></button>
    <div class="bottom-panel-tab-list" role="tablist" aria-label="底部面板页签">
      <div v-for="tab in bottomPanelState.tabs" :key="tab.id" class="bottom-panel-tab" :class="{ active: bottomPanelState.activeId === tab.id }">
        <button type="button" role="tab" :aria-selected="bottomPanelState.activeId === tab.id" :title="tab.title" @click="selectBottomTab(tab.id)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.kind === 'timeline' ? mdiTimelineClockOutline : mdiChartLine" /></svg><span>{{ tab.title }}</span>
        </button>
        <button type="button" class="bottom-panel-tab-close" :title="`关闭${tab.title}`" :aria-label="`关闭${tab.title}`" @click="closeBottomTab(tab.id)"><svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg></button>
      </div>
    </div>
    <button v-if="!bottomPanelState.tabs.some((tab) => tab.kind === 'timeline')" type="button" class="bottom-panel-add" title="打开时间轴" aria-label="打开时间轴" @click="openTimelineTab"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg><span>时间轴</span></button>
  </div>
</template>

<script setup lang="ts">
import BottomPanelResizeHandle from './BottomPanelResizeHandle.vue'
import { mdiChartLine, mdiChevronDown, mdiChevronUp, mdiClose, mdiPlus, mdiTimelineClockOutline } from '@mdi/js'
import { activeBottomTab, bottomPanelState, closeBottomTab, openTimelineTab, selectBottomTab } from '../stores/bottomPanelStore'
</script>

<style scoped>
.bottom-panel-tabs { position: relative; height: 34px; display: flex; align-items: stretch; gap: 0; min-width: 0; padding: 0; background: transparent; }
.bottom-panel-toggle { width: 31px; flex: none; display: grid; place-items: center; padding: 0; color: #aebbc8; background: rgba(11,17,24,.96); border: 1px solid #385e77; border-right: 0; font-size: 14px; cursor: pointer; }.bottom-panel-toggle:hover { color: #e8f5ff; background: #182d3e; }.bottom-panel-toggle svg { width: 16px; height: 16px; fill: currentColor; }
.bottom-panel-tab-list { display: flex; align-items: stretch; gap: 0; min-width: 0; max-width: 100%; overflow-x: auto; scrollbar-width: thin; scrollbar-color: #3c6985 transparent; }
.bottom-panel-tab { display: flex; align-items: stretch; flex: none; min-width: 0; max-width: 220px; color: #aebbc8; background: rgba(11,17,24,.96); border: 1px solid #385e77; }
.bottom-panel-tab + .bottom-panel-tab { border-left: 0; }
.bottom-panel-tab.active { color: #eaf5fc; background: #152736; box-shadow: inset 0 -2px #4ca8ff; }
.bottom-panel-tab > button { display: inline-flex; align-items: center; gap: 6px; min-width: 0; padding: 0 9px; color: inherit; background: transparent; border: 0; font-size: 14px; cursor: pointer; }
.bottom-panel-tab > button:first-child { flex: 1; }
.bottom-panel-tab > button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bottom-panel-tab svg { width: 15px; height: 15px; flex: none; fill: currentColor; }
.bottom-panel-tab > .bottom-panel-tab-close { padding: 0 6px; color: #819eb2; }
.bottom-panel-tab > .bottom-panel-tab-close:hover { color: #ff8291; background: rgba(209,74,94,.14); }
.bottom-panel-tab-close svg { width: 13px; height: 13px; }
.bottom-panel-add { display: inline-flex; align-items: center; gap: 4px; flex: none; padding: 0 9px; color: #9bc4d9; background: transparent; border: 1px dashed #3b6985; font-size: 14px; cursor: pointer; }.bottom-panel-add svg { width: 14px; height: 14px; fill: currentColor; }
</style>
