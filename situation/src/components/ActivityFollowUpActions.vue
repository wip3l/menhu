<template>
  <div class="activity-followups"><strong>继续追问</strong><button v-for="item in questions" :key="item.kind" type="button" :disabled="!activityState.active || smartAssistantState.running" @click="runActivityFollowUp(item.kind)"><svg viewBox="0 0 24 24"><path :d="item.icon" /></svg>{{ item.text }}<span>→</span></button></div>
</template>

<script setup lang="ts">
import { mdiChartLine, mdiLinkVariant, mdiVectorSquare } from '@mdi/js'
import { activityState } from '../stores/activityAnalysisStore'
import { runActivityFollowUp, smartAssistantState } from '../stores/smartAssistantStore'
const questions = [
  { kind: 'region' as const, text: '这些变化主要集中在哪些区域？', icon: mdiVectorSquare },
  { kind: 'targets' as const, text: '新增目标与既有目标有什么关联？', icon: mdiLinkVariant },
  { kind: 'peak' as const, text: '异常活动在什么时段最明显？', icon: mdiChartLine }
]
</script>

<style scoped>
.activity-followups { display: grid; gap: 6px; padding: 2px 9px 11px; }.activity-followups > strong { color: #a7c3d1; font-size: 12px; }.activity-followups button { min-height: 33px; display: flex; align-items: center; gap: 7px; padding: 6px 9px; color: #c9e3ee; background: #0e1e2b; border: 1px solid rgba(70, 124, 165, .34); border-radius: 3px; text-align: left; font-size: 12px; cursor: pointer; }.activity-followups button:hover { border-color: rgba(67, 158, 221, .66); background: rgba(37, 103, 148, .34); }.activity-followups button:disabled { opacity: .5; cursor: not-allowed; }.activity-followups svg { width: 15px; height: 15px; fill: currentColor; flex: none; }.activity-followups button span { margin-left: auto; color: #7dbbda; }
</style>
