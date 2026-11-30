<template>
  <aside v-if="activityState.active && !hasSelectedTarget" class="activity-summary-panel" :class="{ 'narrow-open': activityState.summaryOpen }" aria-label="综合分析摘要">
    <header><span><small>态势研判 · {{ dimensionName }}</small><strong>{{ comprehensiveState.dimension === 'region' && selectedRegionHotspot ? '热点区域证据' : '综合分析摘要' }}</strong></span><button type="button" class="summary-desktop-close" title="结束本轮分析" aria-label="结束本轮分析" @click="resetAssistantConversation"><svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg></button><button type="button" class="summary-narrow-close" title="收起分析摘要" aria-label="收起分析摘要" @click="activityState.summaryOpen = false"><svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg></button></header>
    <div class="activity-summary-content">
      <RegionHotspotEvidence v-if="comprehensiveState.dimension === 'region' && selectedRegionHotspot" />
      <template v-else>
      <section v-if="sourceAlert" class="summary-alert-source"><small>关联告警 · {{ sourceAlert.status }}</small><strong>{{ sourceAlert.title }}</strong><button type="button" @click="openAlertDetail(sourceAlert.id)">查看告警详情 →</button></section>
      <div class="activity-summary-period"><span>观察范围</span><strong>{{ analysisScopeName }} · {{ timeRangeLabel(comprehensiveState.hours) }}</strong></div>
      <section class="activity-summary-stat"><small>{{ summaryLabel }}</small><strong>{{ analysisRecordSummary }}</strong><p>{{ summaryDescription }}</p></section>
      <section class="activity-summary-current"><header><strong>{{ comprehensiveState.dimension === 'network' ? '当前组网观测' : comprehensiveState.dimension === 'airport' ? '当前选择融合目标' : comprehensiveState.dimension === 'track' ? '当前选中轨迹' : ['activity', 'region'].includes(comprehensiveState.dimension) ? '当前选中活动' : '当前选中时刻' }}</strong><time>{{ selectedAnalysisTime }}</time></header><div><span v-for="item in currentStats" :key="item.label">{{ item.label }}<b>{{ item.value }}</b></span></div></section>
      <section v-if="comprehensiveState.dimension === 'airport'" class="activity-summary-targets"><header><strong>选中融合目标</strong><small>{{ selectedAirportRecords.length }}个</small></header><div class="activity-summary-target-list"><button v-for="record in selectedAirportRecords.slice(-12)" :key="record.fusionId" @click="selectAirportRecord(record.fusionId)"><ActivityTargetGlyph :id="record.entityId" /><span>{{ record.fusionId }} · {{ record.model }}</span></button><p v-if="!selectedAirportRecords.length" class="activity-summary-empty">当前选择下暂无融合目标</p></div><p v-if="currentAirportRecord" class="activity-summary-note">{{ airportReference(currentAirportRecord.departure?.airportId ?? '')?.name ?? '起飞机场未知' }} → {{ airportReference(currentAirportRecord.arrival?.airportId ?? '')?.name ?? '降落机场未知' }}</p></section>
      <section v-else class="activity-summary-targets"><header><strong>当前范围目标</strong><small>{{ analysisTargets.length }} 个</small></header><div class="activity-summary-target-list"><button v-for="target in analysisTargets" :key="target.id" type="button" @click="openTarget(target.id)"><ActivityTargetGlyph :id="target.id" /><span>{{ target.name }}</span><svg viewBox="0 0 24 24"><path :d="mdiCrosshairsGps" /></svg></button><p v-if="!analysisTargets.length" class="activity-summary-empty">当前条件下没有关联目标</p></div></section>
      <p class="activity-summary-note">{{ dimensionNote }}</p>
      </template>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mdiClose, mdiCrosshairsGps } from '@mdi/js'
import { activityState, focusActivityTarget } from '../stores/activityAnalysisStore'
import { resetAssistantConversation } from '../stores/smartAssistantStore'
import { findAlert, openAlertDetail } from '../stores/alertStore'
import { activeBottomTab } from '../stores/bottomPanelStore'
import { entityState, locateSelectedTarget, selectEntity } from '../stores/entityStore'
import { newsEventState } from '../stores/newsEventStore'
import { environmentState } from '../stores/environmentStore'
import { analysisScopeName, analysisTargets, comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { analysisRecordSummary, selectedAnalysisTime } from '../composables/comprehensiveCharts'
import { selectedTimeSessions, timeAnalysisStats, timeRangeLabel } from '../stores/timeAnalysisStore'
import { regionStats, selectedRegionSessions, formatRegionDuration } from '../stores/regionAnalysisStore'
import { currentTrajectory, trajectoryStats } from '../stores/trajectoryAnalysisStore'
import ActivityTargetGlyph from './ActivityTargetGlyph.vue'
import RegionHotspotEvidence from './RegionHotspotEvidence.vue'
import { selectedRegionHotspot } from '../stores/regionHeatStore'
import { airportStats, currentAirportRecord, selectedAirportRecords, airportScopeName, airportMapTracks, selectAirportRecord } from '../stores/airportAnalysisStore'
import { networkStats, networkCurrentRecord, networkCurrentMembers, networkMapMembers } from '../stores/networkAnalysisStore'
import { communicationStats, communicationSelectedRecords } from '../stores/communicationAnalysisStore'
import { radarStats, radarSelectedRecords } from '../stores/radarAnalysisStore'
import { airportReference } from '../mock/airportFlightData'

const hasSelectedTarget = computed(() => Boolean(entityState.selectedEntityId || entityState.selectedShipId || entityState.selectedMilitaryBaseId || entityState.selectedPortId || newsEventState.selectedEventId || environmentState.selected))
const sourceAlert = computed(() => findAlert(activeBottomTab.value?.alertId ?? ''))
const dimensionName = computed(() => comprehensiveState.dimension === 'network' ? '组网分析' : comprehensiveState.dimension === 'activity' ? '时间规律' : comprehensiveState.dimension === 'region' ? '区域分析' : comprehensiveState.dimension === 'airport' ? '起降机场' : comprehensiveState.dimension === 'track' ? '轨迹分析' : comprehensiveState.dimension === 'radar' ? '雷达规律' : '通信规律')
const summaryLabel = computed(() => comprehensiveState.dimension === 'network' ? '组网观测记录' : comprehensiveState.dimension === 'activity' ? '区域内活动' : comprehensiveState.dimension === 'region' ? '区域活动记录' : comprehensiveState.dimension === 'airport' ? '机场关联融合目标' : comprehensiveState.dimension === 'track' ? '连续轨迹记录' : comprehensiveState.dimension === 'radar' ? '雷达连续观测' : '通信观测记录')
const summaryDescription = computed(() => comprehensiveState.dimension === 'network' ? `涉及${networkStats.value.networks}个通信网、${networkStats.value.members}个观测成员，平均每条记录${networkStats.value.average.toFixed(1)}个成员。统计保留每条源记录的完整成员列表。` : comprehensiveState.dimension === 'activity' ? `有效活动目标${timeAnalysisStats.value.activeTargets}个，累计${timeAnalysisStats.value.duration.toFixed(1)}小时。周期结论需结合覆盖时间判断。` : comprehensiveState.dimension === 'region' ? `区域内观测到${regionStats.value.sessions}条活动记录，平均停留${formatRegionDuration(regionStats.value.averageStay)}。边界穿越使用插值估计，首末观测与边界进出分别标记。` : comprehensiveState.dimension === 'airport' ? `${airportScopeName.value}，可靠起飞时间${airportStats.value.reliableDeparture}个、可靠降落时间${airportStats.value.reliableArrival}个；完整轨迹支撑${airportStats.value.complete}个。` : comprehensiveState.dimension === 'track' ? '从连续观测分析运动状态和航线候选；观测中断不拼接，缺少起降依据不认定起降机场。' : comprehensiveState.dimension === 'radar' ? `关联${radarStats.value.fusion}个融合目标、${radarStats.value.sources}个辐射源；累计${(radarStats.value.minutes / 60).toFixed(1)}辐射源观测小时，未覆盖时段状态未知。` : `关联${communicationStats.value.fusion}个融合目标、${communicationStats.value.targets}个通信目标，覆盖${communicationStats.value.types}类信号；累计${(communicationStats.value.minutes / 60).toFixed(1)}通信目标观测小时。`)
const currentStats = computed(() => {
  if (comprehensiveState.dimension === 'network') return [{ label: '通信网编号', value: networkCurrentRecord.value?.networkNo ?? '暂无' }, { label: '本次成员', value: String(networkCurrentMembers.value.length) }, { label: '可靠定位', value: String(networkMapMembers.value.length) }]
    if (comprehensiveState.dimension === 'airport') return [{ label: '选中目标', value: String(selectedAirportRecords.value.length) }, { label: '显示轨迹', value: String(airportMapTracks.value.length) }, { label: '关联机场', value: String(new Set(selectedAirportRecords.value.flatMap(r => [r.departure?.airportId, r.arrival?.airportId].filter(Boolean))).size) }]
  if (comprehensiveState.dimension === 'track') return [{ label: '显示轨迹', value: String(trajectoryStats.value.records) }, { label: '目标数量', value: String(trajectoryStats.value.targets) }, { label: '观测覆盖', value: currentTrajectory.value ? `${currentTrajectory.value.completeness.toFixed(1)}%` : '—' }]
  if (comprehensiveState.dimension === 'activity') {
    const records = selectedTimeSessions.value
    return [{ label: '活动记录', value: String(records.length) }, { label: '关联目标', value: String(new Set(records.map((record) => record.targetId)).size) }, { label: '观测点', value: String(records.reduce((sum, record) => sum + record.visiblePoints.length, 0)) }]
  }
  if (comprehensiveState.dimension === 'region') {
    const records = selectedRegionSessions.value
    return [{ label: '显示轨迹', value: String(records.length) }, { label: '关联目标', value: String(new Set(records.map((record) => record.targetId)).size) }, { label: '平均停留', value: records.length ? formatRegionDuration(records.reduce((sum, record) => sum + record.observedHours, 0) / records.length) : '—' }]
  }
  if (comprehensiveState.dimension === 'radar') {
    const records = radarSelectedRecords.value.filter((record) => !comprehensiveState.radarSelectionActive || comprehensiveState.radarSelectedHour < 72 - comprehensiveState.hours || (comprehensiveState.radarSelectedHour >= record.start && comprehensiveState.radarSelectedHour < record.end))
    return [{ label: '活动雷达', value: String(new Set(records.map((record) => record.targetId)).size) }, { label: '工作模式', value: records[0]?.mode.replace('模式', '') ?? '未观测' }, { label: '频率', value: records[0] ? `${records[0].frequencyGHz.toFixed(2)}吉赫兹` : '—' }]
  }
  const records = communicationSelectedRecords.value
  return [{ label: '通信目标', value: String(new Set(records.map((record) => record.targetId)).size) }, { label: '信号类型', value: String(new Set(records.map((record) => record.signal)).size) }, { label: '使用方式', value: [...new Set(records.map((record) => record.tuning))].join('、') || '未观测' }]
})
const dimensionNote = computed(() => comprehensiveState.dimension === 'network' ? comprehensiveState.mapLinked ? 'GIS只显示当前单条组网观测的可靠成员位置；无向虚线表示同网观测关系。成员差异不解释为加入或退出。' : '地图自动联动已关闭。组网统计及源记录仍可查看。' : comprehensiveState.mapLinked ? comprehensiveState.dimension === 'activity' ? '点击图表或记录可查看对应轨迹；为保持地图清晰，最多显示最近24次活动。' : comprehensiveState.dimension === 'region' ? '点击区域图表或进出记录可查看对应轨迹；高频范围属于空间统计结果。' : comprehensiveState.dimension === 'airport' ? '地图展示关联机场、观察圈与实际观测轨迹。机场历史关联不作为驻场或隶属依据。' : comprehensiveState.dimension === 'track' ? '选择轨迹查看单次过程，选择航线候选查看整组样本。点击地图轨迹点可回显业务时间和运动参数。' : comprehensiveState.dimension === 'radar' ? '地图显示当前辐射源最近3段可定位航迹；模式转换不直接等同于任务或作战意图变化。' : '信号变化按同一通信目标独立展示。地图最多显示当前目标最近3段可关联轨迹；跳频集合不表示频点发生顺序。' : '地图自动联动已关闭。点击目标仍可手动查看位置。')
function openTarget(id: string) { focusActivityTarget(id); selectEntity(id); locateSelectedTarget() }
</script>

<style scoped>
.summary-alert-source { display: grid; gap: 7px; margin-bottom: 14px; padding: 10px 11px; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.summary-alert-source small { font-size: 12px; color: #ff91a0; }.summary-alert-source strong { font-size: 12px; line-height: 1.5; color: #d5e2ec; }.summary-alert-source button { text-align: left; color: #8bd4f6; border: 0; background: transparent; padding: 0; font-size: 12px; cursor: pointer; }.summary-alert-source button:hover { color: #d4f0ff; }
.activity-summary-panel { position: absolute; top: 12px; right: 12px; bottom: calc(var(--bottom-panel-visible-height, 258px) + 12px); z-index: 8; width: 350px; overflow: hidden; color: #dceaf2; background: rgba(8, 17, 26, .97); border: 1px solid rgba(62, 143, 204, .55); box-shadow: 0 18px 36px rgba(0,0,0,.4); }
.activity-summary-panel > header { height: 55px; display: flex; justify-content: space-between; align-items: center; padding: 0 13px; background: #0e1e2b; border-bottom: 1px solid rgba(71, 140, 190, .2); }.activity-summary-panel > header span { display: grid; gap: 2px; }.activity-summary-panel > header small { color: #79a8bc; font-size: 12px; }.activity-summary-panel > header strong { font-size: 15px; }.activity-summary-panel > header button { width: 25px; height: 25px; padding: 4px; color: #b5cbd6; border: 0; background: transparent; cursor: pointer; }.activity-summary-panel > header svg { width: 17px; height: 17px; fill: currentColor; }
.activity-summary-content { height: calc(100% - 55px); overflow-y: auto; padding: 14px; }.activity-summary-period { display: grid; gap: 5px; }.activity-summary-period span, .activity-summary-stat small { color: #82a1b3; font-size: 12px; }.activity-summary-period strong { font-size: 13px; }
.activity-summary-stat { margin-top: 18px; padding: 13px 0; border-top: 1px solid #2a526a; border-bottom: 1px solid #2a526a; }.activity-summary-stat strong { display: block; margin: 4px 0; color: #80d2fa; font-size: 28px; font-weight: 700; }.activity-summary-stat p, .activity-summary-note { margin: 0; color: #94b4c7; font-size: 12px; line-height: 1.55; }
.activity-summary-current { margin-top: 18px; }.activity-summary-current header, .activity-summary-targets header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 11px; }.activity-summary-current strong, .activity-summary-targets strong { font-size: 13px; }.activity-summary-current time, .activity-summary-targets small { color: #8aabbc; font-size: 12px; }.activity-summary-current > div { display: grid; grid-template-columns: repeat(3,1fr); gap: 1px; overflow: hidden; background: rgba(76, 126, 163, .16); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.activity-summary-current > div span { padding: 8px 6px; color: #aebfcd; background: #0e1e2b; font-size: 12px; text-align: center; }.activity-summary-current b { display: block; margin-top: 4px; color: #e8f3fa; font-size: 17px; }
.activity-summary-targets { margin-top: 20px; }.activity-summary-target-list { overflow: hidden; background: rgba(5, 15, 23, .48); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.activity-summary-targets button { width: 100%; min-height: 42px; display: flex; align-items: center; gap: 8px; padding: 5px 8px; color: #c8d7e2; background: transparent; border: 0; border-bottom: 1px solid rgba(83, 130, 164, .13); text-align: left; font-size: 12px; cursor: pointer; }.activity-summary-targets button:last-child { border-bottom: 0; }.activity-summary-targets button:hover { background: rgba(43, 122, 179, .2); color: #eff9ff; }.activity-summary-targets button > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.activity-summary-targets button > svg { width: 15px; height: 15px; fill: #86c8e9; }
.activity-summary-note { margin-top: 17px; }
.activity-summary-empty { margin: 0; padding: 12px; color: #8faec1; font-size: 12px; }
.activity-summary-current b { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.summary-narrow-close { display: none; }
@media (max-width: 900px) { .activity-summary-panel { display: none; top: 8px; right: 8px; bottom: calc(var(--bottom-panel-visible-height, 258px) + 8px); z-index: 11; width: min(350px, calc(100vw - 68px)); }.activity-summary-panel.narrow-open { display: block; }.summary-desktop-close { display: none; }.summary-narrow-close { display: block; } }
@media (max-width: 760px) { .activity-summary-panel { bottom: calc(var(--bottom-panel-visible-height, 278px) + 12px); } }
</style>
