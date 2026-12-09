<template>
  <section class="activity-analysis-panel alert-process-panel" :class="{ collapsed: !bottomPanelState.expanded }" aria-label="禁区目标检出过程">
    <BottomPanelTabs />
    <template v-if="alert && bottomPanelState.expanded">
      <header><span><strong>禁区目标检出过程</strong><small>{{ alert.zoneName }} · 电子目标 E-02</small></span><button type="button" @click="openAlertDetail(alert.id)">查看告警详情</button></header>
      <div class="alert-process-body"><AlertTrendChart :alert="alert" compact /><div class="alert-process-caption"><span><i></i>目标检出</span><span><i class="trigger"></i>首次发现</span><strong>{{ alertTime(selectedHour) }} · {{ alert.detectionHours.includes(selectedHour) ? '检出目标' : '未检出目标' }}</strong><small>点击图表切换时刻，地图同步观测位置</small></div></div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { activeBottomTab, bottomPanelState } from '../stores/bottomPanelStore'
import { alertState, alertTime, findAlert, openAlertDetail } from '../stores/alertStore'
import BottomPanelTabs from './BottomPanelTabs.vue'
import AlertTrendChart from './AlertTrendChart.vue'
const alert = computed(() => findAlert(activeBottomTab.value?.alertId ?? ''))
const selectedHour = computed(() => activeBottomTab.value?.selectedHour ?? alertState.selectedHour)
</script>

<style scoped>
.alert-process-panel { position: absolute; left: 48px; right: 0; bottom: 0; z-index: 9; height: var(--bottom-panel-height, 258px); color: #dce9f2; background: linear-gradient(to bottom, transparent 0 34px, rgba(9,18,26,.97) 34px); }.alert-process-panel.collapsed { height: 34px; }
.alert-process-panel > header { height: 43px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 18px; border-bottom: 1px solid rgba(130,167,192,.2); }.alert-process-panel > header > span { display: flex; align-items: center; gap: 14px; }.alert-process-panel strong { font-size: 14px; }.alert-process-panel small { font-size: 14px; color: #8ba8bc; }.alert-process-panel > header button { padding: 5px 9px; color: #a5d9f4; background: #132d40; border: 1px solid #385e77; border-radius: 3px; font-size: 14px; cursor: pointer; }
.alert-process-body { height: calc(100% - 77px); display: grid; grid-template-rows: minmax(0,1fr) 27px; padding: 0 18px; }.alert-process-body :deep(.alert-trend-chart) { height: 100%; min-height: 0; }.alert-process-caption { display: flex; align-items: center; gap: 14px; font-size: 14px; color: #8caec4; }.alert-process-caption > span { display: flex; align-items: center; gap: 5px; }.alert-process-caption i { width: 10px; height: 7px; background: #73bce8; }.alert-process-caption .trigger { width: 2px; height: 10px; background: #ed7183; }.alert-process-caption strong { color: #d4e9f7; font-size: 14px; }.alert-process-caption small { margin-left: auto; }
@media (max-width: 760px) { .alert-process-panel { left: 44px; height: var(--bottom-panel-height, 278px); }.alert-process-panel > header { padding: 0 10px; }.alert-process-panel > header > span { display: grid; gap: 3px; }.alert-process-caption small { display: none; }.alert-process-body { padding: 0 10px; }.alert-process-caption { gap: 8px; flex-wrap: wrap; } }
</style>
