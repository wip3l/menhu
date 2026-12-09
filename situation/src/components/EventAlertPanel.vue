<template>
  <div class="alert-panel-content">
    <template v-if="!selectedAlert">
      <div class="alert-overview">
        <button type="button" class="level-all" :class="{ active: alertState.filter === '全部' }" :aria-pressed="alertState.filter === '全部'" :aria-label="`全部告警${alertState.alerts.length}条，点击查看全部`" @click="alertState.filter = '全部'">
          <span class="overview-label"><i></i>全部告警</span><strong>{{ alertState.alerts.length }}<em>条</em></strong>
        </button>
        <button v-for="level in levels" :key="level" type="button" :class="[levelClass(level), { active: alertState.filter === level }]" :aria-pressed="alertState.filter === level" :aria-label="`${level}等级告警${countLevel(level)}条，点击筛选`" @click="toggleLevel(level)">
          <span class="overview-label"><i></i>{{ level }}级告警</span><strong>{{ countLevel(level) }}<em>条</em></strong>
        </button>
      </div>
      <div class="alert-list">
        <div class="alert-list-heading"><strong>{{ alertState.filter === '全部' ? '全部告警' : `${alertState.filter}等级告警` }}</strong><span>近72小时 · {{ filteredAlerts.length }}条</span></div>
        <button v-for="alert in filteredAlerts" :key="alert.id" type="button" class="alert-card" :class="levelClass(alert.level)" @click="openAlertDetail(alert.id)">
          <span class="alert-card-visual" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="mdiBellOutline" /></svg></span>
          <span class="alert-card-body">
            <span class="alert-card-head"><strong>{{ alert.title }}</strong><span class="alert-level" :class="levelClass(alert.level)" :aria-label="`${alert.level}等级告警`"><i></i>{{ alert.level }}</span></span>
            <span class="alert-card-facts">
              <span :title="alert.region"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMapMarkerOutline" /></svg><b>{{ alert.region }}</b></span>
              <span><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClockOutline" /></svg><time>{{ alertTime(alert.triggerHour) }}</time></span>
              <span><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiTarget" /></svg><b>{{ alert.targetIds.length }} 个目标</b></span>
            </span>
          </span>
        </button>
        <div v-if="!filteredAlerts.length" class="alert-empty">{{ alertState.filter === '全部' ? '当前没有告警' : `当前没有${alertState.filter}等级告警` }}</div>
      </div>
    </template>
    <template v-else>
      <div class="alert-detail-nav"><button type="button" @click="alertState.selectedId = ''"><svg viewBox="0 0 24 24"><path :d="mdiArrowLeft" /></svg>返回告警列表</button></div>
      <div class="alert-detail-scroll" v-if="primaryTarget">
        <div class="zone-alert-hero">
          <div class="zone-alert-heading"><span class="zone-alert-symbol"><svg viewBox="0 0 24 24"><path :d="mdiShieldAlertOutline" /></svg></span><span><span class="alert-level" :class="levelClass(selectedAlert.level)"><i></i>{{ selectedAlert.level }}等级告警</span><h2>{{ selectedAlert.title }}</h2></span></div>
          <p>{{ selectedAlert.summary }}</p>
          <div class="zone-alert-meta"><span><svg viewBox="0 0 24 24"><path :d="mdiMapMarkerOutline" /></svg>{{ selectedAlert.zoneName }}</span><span><svg viewBox="0 0 24 24"><path :d="mdiClockOutline" /></svg>{{ alertTime(selectedAlert.triggerHour) }}</span></div>
        </div>
        <div class="zone-alert-metrics">
          <div><small>告警涉及目标</small><strong>{{ selectedAlert.targetIds.length }}<em>个</em></strong></div>
          <div><small>首段连续检出</small><strong>{{ consecutiveCount }}<em>次</em></strong></div>
          <div><small>首次至末次检出</small><strong>{{ selectedAlert.updatedHour - selectedAlert.triggerHour }}<em>小时</em></strong></div>
        </div>
        <section class="zone-detail-section">
          <header><strong><svg viewBox="0 0 24 24"><path :d="mdiMapMarkerOutline" /></svg>禁区与目标</strong><button type="button" @click="focusAlertOnMap">定位禁区</button></header>
          <div class="zone-region-card"><span class="zone-region-icon"><svg viewBox="0 0 24 24"><path :d="mdiVectorPolygon" /></svg></span><div><strong>{{ selectedAlert.zoneName }}</strong><small>{{ selectedAlert.region }}</small><span>预置禁区 · 矩形边界</span></div></div>
          <button type="button" class="zone-target-card" @click="locateTarget(primaryTarget.id)"><ActivityTargetGlyph :id="primaryTarget.id" /><span><strong>{{ primaryTarget.name }}</strong><small>{{ primaryTarget.model }} · {{ primaryTarget.band }}</small></span><svg viewBox="0 0 24 24"><path :d="mdiChevronRight" /></svg></button>
          <dl class="zone-target-facts"><div><dt>首次发现位置</dt><dd>{{ selectedAlert.firstPoint[0].toFixed(4) }}，{{ selectedAlert.firstPoint[1].toFixed(4) }}</dd></div><div><dt>最近检出时间</dt><dd>{{ alertTime(selectedAlert.updatedHour) }}</dd></div><div><dt>最近观测位置</dt><dd>{{ lastObservation?.position[0].toFixed(4) }}，{{ lastObservation?.position[1].toFixed(4) }}</dd></div><div><dt>最近一小时</dt><dd class="zone-observation-status">未检出 · {{ alertTime(71) }}</dd></div></dl>
          <p class="zone-context-note">坐标顺序为经度、纬度。首次观测位于禁区内，尚无禁区外连续轨迹。</p>
        </section>
        <section class="zone-detail-section">
          <header><strong><svg viewBox="0 0 24 24"><path :d="mdiTimelineClockOutline" /></svg>发现过程</strong><span>点击节点联动地图</span></header>
          <div class="zone-event-chain"><button v-for="event in discoveryEvents" :key="event.hour" type="button" :class="{ active: displayedHour === event.hour, detected: event.detected }" :aria-pressed="displayedHour === event.hour" @click="inspectAlertHour(event.hour)"><i></i><span><time>{{ alertTime(event.hour) }}</time><strong>{{ event.title }}</strong><small>{{ event.description }}</small></span><svg viewBox="0 0 24 24"><path :d="mdiCrosshairsGps" /></svg></button></div>
        </section>
        <section class="zone-detail-section">
          <header><strong><svg viewBox="0 0 24 24"><path :d="mdiShieldCheckOutline" /></svg>触发依据</strong><span>规则命中</span></header>
          <div class="zone-rule-list"><div v-for="rule in triggerRules" :key="rule.title"><svg viewBox="0 0 24 24"><path :d="mdiCheckCircleOutline" /></svg><span><strong>{{ rule.title }}</strong><small>{{ rule.description }}</small></span><b>符合</b></div></div>
          <details class="zone-model-details"><summary>查看模型参数<svg viewBox="0 0 24 24"><path :d="mdiChevronDown" /></svg></summary><dl><div><dt>告警模型</dt><dd>{{ selectedAlert.model }}</dd></div><div><dt>确认条件</dt><dd>连续两个观测时段检出同一目标</dd></div><div><dt>观测粒度</dt><dd>每小时汇总</dd></div></dl><p>首次发现生成告警，后续重复检出确认持续活动；活动数量增强仅作为参考。</p></details>
        </section>
        <section class="zone-detail-section">
          <header><strong><svg viewBox="0 0 24 24"><path :d="mdiChartTimelineVariant" /></svg>目标检出与活动参考</strong><span>近72小时</span></header>
          <div class="zone-chart-legend"><span><i></i>目标检出</span><span><i class="zone-chart-trigger"></i>首次发现</span><span><i class="zone-chart-activity"></i>边境活动参考</span></div>
          <AlertTrendChart :alert="selectedAlert" />
          <p class="zone-context-note">两段检出时段共 {{ selectedAlert.detectionHours.length }} 次；空白时段表示未检出，不能据此确认目标已离开禁区。下层曲线为边境观察区参考记录。</p>
        </section>
      </div>
      <footer class="alert-detail-footer"><button type="button" :disabled="smartAssistantState.running && smartAssistantState.sourceAlertId !== selectedAlert.id" @click="startAlertInvestigation(selectedAlert.id)"><svg viewBox="0 0 24 24"><path :d="mdiRobotOutline" /></svg>{{ investigationLabel }}<svg class="footer-arrow" viewBox="0 0 24 24"><path :d="mdiChevronRight" /></svg></button><small v-if="smartAssistantState.running && smartAssistantState.sourceAlertId !== selectedAlert.id">请先完成或停止当前分析任务</small></footer>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mdiArrowLeft, mdiBellOutline, mdiChevronDown, mdiChevronRight, mdiClockOutline, mdiCrosshairsGps, mdiMapMarkerOutline, mdiRobotOutline, mdiTarget, mdiShieldAlertOutline, mdiVectorPolygon, mdiTimelineClockOutline, mdiShieldCheckOutline, mdiCheckCircleOutline, mdiChartTimelineVariant } from '@mdi/js'
import { alertState, alertTime, filteredAlerts, focusAlertOnMap, inspectAlertHour, openAlertDetail, selectedAlert } from '../stores/alertStore'
import { entityTargets } from '../mock/entityData'
import { activeBottomTab } from '../stores/bottomPanelStore'
import { activityState } from '../stores/activityAnalysisStore'
import { selectEntity, locateSelectedTarget } from '../stores/entityStore'
import { smartAssistantState, startAlertInvestigation, hasAlertInvestigation } from '../stores/smartAssistantStore'
import type { AlertLevel } from '../mock/alertData'
import AlertTrendChart from './AlertTrendChart.vue'
import ActivityTargetGlyph from './ActivityTargetGlyph.vue'

const levels: AlertLevel[] = ['高', '中', '低']
const primaryTarget = computed(() => entityTargets.find((target) => target.id === selectedAlert.value?.primaryTargetId))
const lastObservation = computed(() => { const observations = selectedAlert.value?.observations; return observations?.[observations.length - 1] })
const displayedHour = computed(() => activeBottomTab.value?.alertId === selectedAlert.value?.id
  ? activeBottomTab.value?.kind === 'activity' ? activityState.selectedHour : activeBottomTab.value?.selectedHour ?? alertState.selectedHour
  : alertState.selectedHour)
const consecutiveCount = computed(() => {
  const hours = selectedAlert.value?.detectionHours ?? []
  let count = 0
  for (let index = 0; index < hours.length; index += 1) {
    if (index > 0 && hours[index] !== hours[index - 1] + 1) break
    count += 1
  }
  return count
})
const discoveryEvents = computed(() => {
  const alert = selectedAlert.value
  if (!alert) return []
  return [
    { hour: alert.triggerHour - 1, title: '此前未检出', description: '前一观测时段内未检出 E-02', detected: false },
    { hour: alert.triggerHour, title: '禁区内首次发现', description: '首次位置落入预置禁区，生成告警', detected: true },
    { hour: alert.triggerHour + 1, title: '连续检出确认', description: '相邻观测时段再次检出同一目标', detected: true },
    { hour: alert.updatedHour, title: '最近一次检出', description: '第二段检出记录中的末次观测', detected: true }
  ]
})
const triggerRules = [
  { title: '目标类型符合', description: '识别为机动脉冲辐射源，归属电子目标类型' },
  { title: '位置位于禁区内', description: '首次观测坐标与预置禁区执行空间匹配' },
  { title: '连续检出确认', description: '相邻两个观测时段均检出同一目标' }
]
const investigationLabel = computed(() => selectedAlert.value?.status === '研判中' ? '返回当前研判' : selectedAlert.value?.status === '已研判' ? '查看研判记录' : selectedAlert.value && hasAlertInvestigation(selectedAlert.value.id) ? '继续深度研判' : '启动深度研判')
function countLevel(level: AlertLevel) { return alertState.alerts.filter((alert) => alert.level === level).length }
function levelClass(level: AlertLevel) { return `level-${level === '高' ? 'high' : level === '中' ? 'medium' : 'low'}` }
function toggleLevel(level: AlertLevel) { alertState.filter = alertState.filter === level ? '全部' : level }
function locateTarget(id: string) {
  if (selectedAlert.value) inspectAlertHour(selectedAlert.value.updatedHour, selectedAlert.value.id)
  selectEntity(id)
  locateSelectedTarget()
}
</script>

<style scoped>
.alert-panel-content { height: calc(100% - 38px); display: flex; flex-direction: column; min-height: 0; font-size: 14px; }
.alert-overview { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 7px; padding: 12px; border-bottom: 1px solid rgba(71, 140, 190, .2); flex: none; }
.alert-overview > button { --level-color: #ff6879; display: grid; gap: 6px; min-width: 0; padding: 8px 9px; text-align: left; color: #dcecf6; background: #0e1e2b; border: 1px solid rgba(70, 124, 165, .34); border-radius: 3px; cursor: pointer; transition: background-color .16s, border-color .16s; }
.alert-overview > button.level-all { --level-color: #71c5f3; }.alert-overview > button.level-medium { --level-color: #e6c763; }.alert-overview > button.level-low { --level-color: #64b9e8; }
.alert-overview > button:hover, .alert-overview > button.active { background: rgba(37, 103, 148, .34); border-color: var(--level-color); }
.overview-label { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; color: #a6c3d5; font-size: 14px; }.overview-label i { width: 7px; height: 7px; flex: none; background: var(--level-color); border-radius: 50%; }
.alert-overview strong { color: var(--level-color); font-size: 24px; line-height: 1; }.alert-overview em { margin-left: 5px; color: #a8c1d1; font-size: 14px; font-style: normal; font-weight: 400; }
.alert-overview > button:focus-visible, .alert-card:focus-visible { outline: 2px solid #9dd7f5; outline-offset: 2px; }
@media (max-width: 480px) { .alert-overview { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.alert-list, .alert-detail-scroll { min-height: 0; flex: 1; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #355e79 #0c1924; padding: 12px; }
.alert-list-heading { display: flex; justify-content: space-between; align-items: center; margin: 1px 0 11px; color: #dceefa; }.alert-list-heading strong { font-size: 14px; }.alert-list-heading span { color: #8db0c7; font-size: 14px; }
.alert-card { --alert-tone: #ff7888; display: grid; grid-template-columns: 58px minmax(0, 1fr); width: 100%; min-height: 106px; padding: 0; margin-bottom: 10px; overflow: hidden; text-align: left; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; color: #d7e5ef; cursor: pointer; transition: border-color .16s, box-shadow .16s; }
.alert-card.level-medium { --alert-tone: #e8cd77; }.alert-card.level-low { --alert-tone: #79c7ed; }
.alert-card:hover { border-color: rgba(67, 158, 221, .66); box-shadow: 0 8px 18px rgba(0, 0, 0, .24); }
.alert-card-visual { display: grid; place-items: center; color: var(--alert-tone); background: linear-gradient(135deg, rgba(13, 43, 64, .82), rgba(5, 18, 29, .96)); border-right: 1px solid rgba(74, 137, 181, .25); }.alert-card-visual svg { width: 26px; height: 26px; fill: currentColor; }
.alert-card-body { display: grid; align-content: center; gap: 8px; min-width: 0; padding: 9px 11px; }
.alert-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; min-width: 0; }.alert-card-head > strong { min-width: 0; color: #e3f0f8; font-size: 14px; line-height: 1.4; font-weight: 600; }
.alert-level { display: inline-flex; align-items: center; gap: 6px; flex: none; padding: 3px 7px; color: #ff7888; background: #3d2a3c; border: 1px solid #9c4c60; border-radius: 2px; font-size: 14px; white-space: nowrap; }.alert-level i { width: 6px; height: 6px; background: currentColor; border-radius: 50%; }.alert-level.level-medium { color: #e8cd77; background: #303b4b; border-color: #8c8050; }.alert-level.level-low { color: #79c7ed; background: #203d52; border-color: #467fa0; }
.alert-card-facts { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 9px; row-gap: 6px; min-width: 0; }.alert-card-facts > span { display: flex; align-items: center; gap: 5px; min-width: 0; color: #8fa9bc; }.alert-card-facts > span:first-child { grid-column: 1 / -1; }.alert-card-facts > span:last-child { justify-self: end; }.alert-card-facts svg { width: 14px; height: 14px; flex: none; fill: #6f9fbe; }.alert-card-facts b, .alert-card-facts time { min-width: 0; overflow: hidden; color: #b8cbd9; font-size: 14px; font-weight: 500; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
.alert-empty { padding: 30px 10px; text-align: center; color: #8aa6bb; }
.alert-detail-nav { padding: 9px 14px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #31546a; flex: none; }.alert-detail-nav button { display: inline-flex; align-items: center; gap: 5px; border: 0; padding: 3px 0; background: transparent; color: #8ed0f2; cursor: pointer; font-size: 14px; }.alert-detail-nav svg { width: 15px; height: 15px; fill: currentColor; }
 .zone-alert-hero { padding: 13px; background: rgba(13,27,39,.88); border: 1px solid rgba(70,124,165,.34); border-radius: 4px; }
.zone-alert-heading { display: flex; gap: 10px; align-items: center; }.zone-alert-heading > span:last-child { min-width: 0; }.zone-alert-symbol { display: grid; place-items: center; width: 42px; height: 46px; flex: none; color: #ff7888; background: #392839; border: 1px solid #924858; border-radius: 3px; }.zone-alert-symbol svg { width: 27px; height: 27px; fill: currentColor; }.zone-alert-heading h2 { margin: 6px 0 0; color: #eaf5fc; font-size: 16px; line-height: 1.4; }.zone-alert-hero p { margin: 12px 0; color: #b7ccdb; font-size: 14px; line-height: 1.7; }.zone-alert-meta { display: flex; flex-wrap: wrap; gap: 8px 12px; color: #8faec3; font-size: 14px; }.zone-alert-meta span { display: flex; align-items: center; gap: 5px; }.zone-alert-meta svg { width: 14px; height: 14px; fill: #77b8e1; }
.zone-alert-metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 7px; margin-top: 10px; }.zone-alert-metrics > div { padding: 10px 8px; background: #0e1e2b; border: 1px solid rgba(70,124,165,.34); border-radius: 3px; }.zone-alert-metrics small { display: block; color: #91adc1; font-size: 14px; line-height: 1.5; }.zone-alert-metrics strong { display: block; margin-top: 7px; color: #7bcaf5; font-size: 25px; line-height: 1; }.zone-alert-metrics em { margin-left: 4px; color: #b1c6d5; font-size: 14px; font-weight: 400; font-style: normal; }
.zone-detail-section { margin-top: 18px; }.zone-detail-section > header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; }.zone-detail-section > header strong { display: flex; align-items: center; gap: 6px; color: #dceefa; font-size: 14px; }.zone-detail-section > header strong svg { width: 16px; height: 16px; fill: #71bce8; }.zone-detail-section > header span { color: #7c9caf; font-size: 14px; }.zone-detail-section > header button { padding: 4px 7px; color: #8ed1f3; background: #132d40; border: 1px solid #385e77; border-radius: 2px; font-size: 14px; cursor: pointer; }
.zone-region-card { display: flex; align-items: center; gap: 10px; padding: 11px; background: rgba(13,27,39,.88); border: 1px solid rgba(70,124,165,.34); border-radius: 4px; }.zone-region-icon { display: grid; place-items: center; width: 35px; height: 38px; flex: none; color: #ff8593; background: #352839; border: 1px solid #855062; border-radius: 3px; }.zone-region-icon svg { width: 22px; height: 22px; fill: currentColor; }.zone-region-card > div { display: grid; gap: 5px; }.zone-region-card strong { color: #dceaf5; font-size: 14px; }.zone-region-card small, .zone-region-card > div > span { color: #91afc3; font-size: 14px; }
.zone-target-card { display: flex; align-items: center; gap: 9px; width: 100%; margin-top: 8px; padding: 10px; text-align: left; color: #dcebf6; background: rgba(13,27,39,.88); border: 1px solid rgba(70,124,165,.34); border-radius: 4px; cursor: pointer; }.zone-target-card:hover { border-color: #4994c2; background: #152d40; }.zone-target-card > span:nth-child(2) { flex: 1; min-width: 0; display: grid; gap: 5px; }.zone-target-card strong { font-size: 14px; line-height: 1.5; }.zone-target-card small { font-size: 14px; color: #91afc3; }.zone-target-card > svg { width: 17px; height: 17px; flex: none; fill: #7abce3; }
.zone-target-facts { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 11px 9px; margin: 9px 0 0; padding: 11px; background: #0c1b27; border: 1px solid rgba(70,124,165,.3); border-radius: 4px; }.zone-target-facts div { min-width: 0; }.zone-target-facts dt { margin-bottom: 5px; color: #7e9eb4; font-size: 14px; }.zone-target-facts dd { margin: 0; color: #c2d6e5; font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }.zone-target-facts .zone-observation-status { color: #9ab6c8; }.zone-context-note { margin: 8px 0 0; color: #819fb4; font-size: 14px; line-height: 1.65; }
.zone-event-chain { display: grid; gap: 0; }.zone-event-chain > button { position: relative; display: flex; align-items: center; gap: 10px; padding: 9px 10px; text-align: left; color: #b5cede; background: transparent; border: 1px solid transparent; border-radius: 3px; cursor: pointer; }.zone-event-chain > button::before { position: absolute; content: ''; left: 16px; top: 0; bottom: 0; width: 1px; background: #31546b; }.zone-event-chain > button:first-child::before { top: 50%; }.zone-event-chain > button:last-child::before { bottom: 50%; }.zone-event-chain > button > i { position: relative; z-index: 1; width: 11px; height: 11px; flex: none; background: #0c1b27; border: 2px solid #648aa2; border-radius: 50%; }.zone-event-chain > button.detected > i { border-color: #ed7183; }.zone-event-chain > button:hover, .zone-event-chain > button.active { background: #142c3e; border-color: #396b8a; }.zone-event-chain > button.active > i { background: #ed7183; box-shadow: 0 0 8px #ed718344; }.zone-event-chain > button > span { display: grid; gap: 4px; min-width: 0; flex: 1; }.zone-event-chain time { color: #7fb3d3; font-size: 14px; }.zone-event-chain strong { color: #d9eaf6; font-size: 14px; }.zone-event-chain small { color: #8ba9be; font-size: 14px; line-height: 1.5; }.zone-event-chain > button > svg { width: 15px; height: 15px; fill: #6d9ebd; }
.zone-rule-list { overflow: hidden; background: #0e1e2b; border: 1px solid rgba(70,124,165,.34); border-radius: 4px; }.zone-rule-list > div { display: flex; align-items: center; gap: 9px; padding: 10px; }.zone-rule-list > div + div { border-top: 1px solid #294457; }.zone-rule-list svg { width: 19px; height: 19px; flex: none; fill: #73bce8; }.zone-rule-list span { display: grid; gap: 4px; min-width: 0; flex: 1; }.zone-rule-list strong { font-size: 14px; color: #d8e9f5; }.zone-rule-list small { font-size: 14px; line-height: 1.5; color: #86a6bb; }.zone-rule-list b { font-size: 14px; font-weight: 500; color: #80c7ef; white-space: nowrap; }
.zone-model-details { margin-top: 8px; background: #0c1b27; border: 1px solid rgba(70,124,165,.3); border-radius: 3px; }.zone-model-details summary { display: flex; align-items: center; justify-content: space-between; padding: 9px 11px; color: #90bed9; font-size: 14px; cursor: pointer; }.zone-model-details summary svg { width: 16px; height: 16px; fill: currentColor; }.zone-model-details[open] summary svg { transform: rotate(180deg); }.zone-model-details dl { display: grid; gap: 9px; margin: 0; padding: 0 11px; }.zone-model-details dl > div { display: grid; grid-template-columns: 66px 1fr; gap: 8px; font-size: 14px; line-height: 1.5; }.zone-model-details dt { color: #7899af; }.zone-model-details dd { margin: 0; color: #bdd4e4; }.zone-model-details p { margin: 10px 11px; color: #819fb4; font-size: 14px; line-height: 1.6; }
.zone-chart-legend { display: flex; flex-wrap: wrap; gap: 10px; color: #8caec4; font-size: 14px; }.zone-chart-legend span { display: flex; gap: 5px; align-items: center; }.zone-chart-legend i { width: 10px; height: 7px; background: #73bce8; }.zone-chart-legend .zone-chart-trigger { width: 2px; height: 10px; background: #ed7183; }.zone-chart-legend .zone-chart-activity { height: 2px; background: #6d9fb8; }
.zone-target-card:focus-visible, .zone-event-chain > button:focus-visible { outline: 2px solid #9dd7f5; outline-offset: 2px; }
.alert-detail-footer { flex: none; border-top: 1px solid #365f79; padding: 10px 14px 13px; background: #132d40; }.alert-detail-footer > button { display: flex; gap: 8px; align-items: center; justify-content: center; width: 100%; height: 39px; font-size: 14px; color: #fff; background: #1e7fba; border: 1px solid #59b9ed; border-radius: 3px; cursor: pointer; }.alert-detail-footer > button:hover { background: #2795d4; }.alert-detail-footer > button:disabled { cursor: not-allowed; opacity: .5; }.alert-detail-footer svg { width: 17px; height: 17px; fill: currentColor; }.alert-detail-footer .footer-arrow { width: 15px; height: 15px; margin-left: 2px; }.alert-detail-footer small { display: block; margin-top: 7px; color: #ff9aa6; font-size: 14px; }
</style>
