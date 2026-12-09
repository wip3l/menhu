<template>
  <section class="activity-discovery-result" aria-label="活动变化结果">
    <div v-if="sourceAlert" class="activity-alert-verification"><strong>告警核验</strong><p>{{ sourceAlert.summary }}可在综合分析中查看对应时段和观测位置。</p><button type="button" @click="selectActivityHour(sourceAlert.triggerHour)">查看告警触发时段 →</button></div>
    <div class="activity-discovery-metrics">
      <span><small>{{ sourceAlert ? '目标检出' : '活动变化' }}</small><strong>{{ sourceAlert ? `${sourceAlert.detectionHours.length}次` : `+${activitySummary.changePercent}%` }}</strong></span>
      <span><small>{{ sourceAlert ? '检出时段' : '异常时段' }}</small><strong>{{ activitySummary.anomalousPeriods }}</strong></span>
      <span><small>{{ sourceAlert ? '涉告目标' : '关联目标' }}</small><strong>{{ sourceAlert ? sourceAlert.targetIds.length : activitySummary.relatedTargets }}</strong></span>
    </div>
    <p v-if="sourceAlert" class="activity-discovery-context">两段观测之间存在未检出间隔，尚不能确认全程持续活动。综合分析默认使用涉告目标记录，地图显示禁区内观测位置。</p>
    <p v-else class="activity-discovery-context">最近24小时每小时检出 {{ activitySummary.recentHourly }} 次，前48小时每小时 {{ activitySummary.baselineHourly }} 次。统计口径为电子目标检出次数。</p>
    <details class="activity-discovery-evidence"><summary>查看分析依据</summary><p v-if="sourceAlert">核验使用目标检出时刻、观测坐标与禁区边界。首次位置位于禁区内；未检出时段没有连续位置依据，地图仅连接相邻检出时刻。各维度单独分析，不根据时间重合直接认定目标关联。</p><p v-else>统计范围为边境观察区内72小时的电子目标检出记录。变化率采用最近24小时均值对比前48小时均值，雷达和通信记录使用各自维度展示。</p></details>
    <ActivityFollowUpActions />
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { activitySummary, selectActivityHour } from '../stores/activityAnalysisStore'
import { smartAssistantState } from '../stores/smartAssistantStore'
import { findAlert } from '../stores/alertStore'
import ActivityFollowUpActions from './ActivityFollowUpActions.vue'
const sourceAlert = computed(() => findAlert(smartAssistantState.sourceAlertId))
</script>

<style scoped>
.activity-alert-verification { margin-bottom: 10px; padding: 9px 10px; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.activity-alert-verification > strong { font-size: 14px; color: #ff91a0; }.activity-alert-verification p { font-size: 14px; line-height: 1.6; color: #b8cbd9; margin: 6px 0; }.activity-alert-verification button { font-size: 14px; color: #83cff5; border: 0; background: transparent; padding: 2px 0; cursor: pointer; }.activity-alert-verification button:hover { color: #d4f0ff; }
.activity-discovery-result { padding: 2px 9px 11px; color: #d9e9f2; }
.activity-discovery-metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 1px; overflow: hidden; background: rgba(76, 126, 163, .16); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.activity-discovery-metrics span { min-height: 58px; display: grid; align-content: center; gap: 3px; padding: 7px; background: #0e1e2b; }.activity-discovery-metrics small { color: #aebfcd; font-size: 14px; }.activity-discovery-metrics strong { color: #86d6fa; font-size: 20px; }
.activity-discovery-context { margin: 10px 2px; color: #b8d0dc; font-size: 14px; line-height: 1.55; }.activity-discovery-evidence { margin: 0 2px 12px; padding: 7px 8px; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; font-size: 14px; }.activity-discovery-evidence summary { color: #8fd4ed; cursor: pointer; }.activity-discovery-evidence p { margin: 7px 0 0; color: #a9c2d0; line-height: 1.5; }
</style>
