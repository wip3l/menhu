<template>
  <div ref="shellElement" class="command-shell" :class="{ 'bottom-panel-resizing': bottomPanelState.resizing }" :style="panelLayout">
    <SideNavigation />
    <SituationMap />
    <MapToolbar />
    <DirectorModeOverlay />
    <LayerPanel />
    <MapToolPanels />
    <AlertNotification />
    <ActivitySummaryPanel />
    <BattleTargetDetailPanel />
    <EntityDetailPanel v-if="!selectedBattleTarget" />
    <ActivityAnalysisPanel v-if="activeBottomTab?.kind === 'activity'" />
    <AlertProcessPanel v-else-if="activeBottomTab?.kind === 'alert'" />
    <TimelineBar v-else-if="activeBottomTab?.kind === 'timeline'" />
    <div v-else class="bottom-panel-empty"><BottomPanelTabs /><span>底部面板暂无打开的内容</span></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import EntityDetailPanel from '../components/EntityDetailPanel.vue'
import BattleTargetDetailPanel from '../components/BattleTargetDetailPanel.vue'
import ActivityAnalysisPanel from '../components/ActivityAnalysisPanel.vue'
import AlertProcessPanel from '../components/AlertProcessPanel.vue'
import ActivitySummaryPanel from '../components/ActivitySummaryPanel.vue'
import LayerPanel from '../components/LayerPanel.vue'
import MapToolbar from '../components/MapToolbar.vue'
import DirectorModeOverlay from '../components/DirectorModeOverlay.vue'
import MapToolPanels from '../components/MapToolPanels.vue'
import SideNavigation from '../components/SideNavigation.vue'
import SituationMap from '../components/SituationMap.vue'
import TimelineBar from '../components/TimelineBar.vue'
import BottomPanelTabs from '../components/BottomPanelTabs.vue'
import { activeBottomTab, bottomPanelHeight, bottomPanelState, visibleBottomPanelHeight } from '../stores/bottomPanelStore'
import { initBattleAssessmentFromUrl, selectedBattleTarget } from '../stores/battleAssessmentStore'
import AlertNotification from '../components/AlertNotification.vue'

const shellElement = ref<HTMLElement | null>(null)
const panelLayout = computed(() => ({
  '--bottom-panel-height': `${bottomPanelHeight.value}px`,
  '--bottom-panel-visible-height': `${visibleBottomPanelHeight.value}px`,
  '--workspace-height': `${bottomPanelState.containerHeight}px`
}))
let layoutObserver: ResizeObserver | undefined
onMounted(() => {
  initBattleAssessmentFromUrl()
  if (!shellElement.value) return
  const updateSize = () => {
    const bounds = shellElement.value?.getBoundingClientRect()
    if (!bounds) return
    bottomPanelState.containerHeight = bounds.height
    bottomPanelState.containerWidth = bounds.width
  }
  updateSize()
  layoutObserver = new ResizeObserver(updateSize)
  layoutObserver.observe(shellElement.value)
})
onBeforeUnmount(() => layoutObserver?.disconnect())
</script>

<style scoped>
.bottom-panel-empty { position: absolute; left: 48px; right: 0; bottom: 0; z-index: 9; height: 72px; color: #96b4c6; background: linear-gradient(to bottom, transparent 0 34px, #0f202e 34px); font-size: 12px; }
.bottom-panel-empty > span { display: block; padding: 10px 18px; }
@media (max-width: 760px) { .bottom-panel-empty { left: 44px; } }
</style>
