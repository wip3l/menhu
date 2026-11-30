<template>
  <div class="region-analysis-grid">
    <AnalysisChartCard title="区域活动概览" :icon="mdiViewDashboardOutline" note="区域活动按当前范围、目标与时间条件统计">
      <div class="region-overview">
        <div class="region-metrics"><span><small>区域目标</small><strong>{{ stats.targets }}</strong></span><span><small>活动记录</small><strong>{{ stats.sessions }}</strong></span><span><small>边界进入</small><strong>{{ stats.entries }}</strong></span><span><small>边界离开</small><strong>{{ stats.exits }}</strong></span><span><small>累计停留</small><strong>{{ formatRegionDuration(stats.totalStay) }}</strong></span><span><small>平均停留</small><strong>{{ formatRegionDuration(stats.averageStay) }}</strong></span></div>
        <div class="region-overview-line"><span>高频时段 <b>{{ stats.peakHours.length ? stats.peakHours.map((hour) => `${String(hour).padStart(2, '0')}时`).join('、') : '—' }}</b></span><span>主要区域 <b>{{ stats.regions.slice(0, 2).join('、') || '—' }}</b></span></div>
        <p class="region-conclusion"><b>区域研判</b>{{ summaryText }}</p>
        <p class="region-coverage">{{ coverageText }} · 累计活动距离约 {{ stats.totalDistance.toFixed(1) }} 千米</p><p class="region-coverage">数据来源：{{ stats.sources.join('、') || '—' }}</p>
      </div>
    </AnalysisChartCard>

    <RegionHeatViews />

    <AnalysisChartCard title="目标与轨迹分布" :icon="mdiMapMarkerPath" :option="regionEntryExitOption" note="蓝色首点、红色末点；边界穿越使用相邻点插值估计" empty-title="暂无区域轨迹" :empty-text="emptyText" @select="selectResult">
      <template #metrics><div class="region-legend"><span><i class="entry" />首点</span><span><i class="exit" />末点</span><span>轨迹 {{ stats.sessions }} 条</span></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="进入、离开与停留" :icon="mdiSwapVertical" :option="regionStayOption" note="仅累计范围内连续轨迹时长；观测空窗不计入停留" empty-title="暂无进出记录" :empty-text="emptyText" @select="selectResult">
      <template #metrics><div class="region-legend"><span>最长 {{ formatRegionDuration(longestStay) }}</span><span>平均 {{ formatRegionDuration(stats.averageStay) }}</span><span>最短 {{ formatRegionDuration(shortestStay) }}</span></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="区域活动时间变化" :icon="mdiChartTimelineVariant" :option="regionTimeChangeOption" note="可在小时、每日、每周、每月之间切换；点击统计结果筛选对应活动" empty-title="暂无时间变化记录" :empty-text="emptyText" @select="selectResult">
      <template #controls><select v-model="comprehensiveState.regionTimeView" aria-label="区域活动时间粒度"><option value="hour">24小时</option><option value="day">每日</option><option value="week">每周</option><option value="month">每月</option></select></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="任务区域进出过程" :icon="mdiTransitConnection" note="航线无法可靠衔接时，仅展示已观测到的区域内轨迹与进出点">
      <div class="transition-list"><button v-for="item in transitions" :key="item.session.id" type="button" @click="selectRegionSessions([item.session.id], `${item.targetName} · 进出过程`)" :class="{ selected: selectedIds.includes(item.session.id) }"><span class="transition-title"><strong><ActivityTargetGlyph :id="item.session.targetId" />{{ item.targetName }}</strong><small>{{ item.session.region }} · {{ formatRegionDuration(item.stayHours) }} · {{ item.distanceKm.toFixed(1) }}千米</small><small>{{ activityDateText(item.enter.time) }} → {{ activityDateText(item.leave.time) }}</small><small>{{ coordinateText(item.enter.position) }} → {{ coordinateText(item.leave.position) }}</small></span><span class="transition-route"><b>{{ item.session.entryObserved ? `${item.enter.direction}进入（插值）` : '首次观测' }}</b><i>→</i><b>{{ item.session.exitObserved ? `${item.leave.direction}离开（插值）` : '末次观测' }}</b><em :class="{ uncertain: !item.reliableRoute }">{{ item.reliableRoute ? '已关联接续航线' : '接续航线未观测' }}</em></span></button><p v-if="!transitions.length">当前条件下暂无可查看过程</p></div>
    </AnalysisChartCard>

    <AnalysisChartCard title="任务区域轨迹形态" :icon="mdiShapeOutline" :option="regionShapeOption" note="仅形成轨迹形态候选，不直接等同于任务类型" empty-title="暂无轨迹形态" :empty-text="emptyText" @select="selectResult">
      <template #metrics><div class="region-legend"><span v-for="item in shapeCounts" :key="item.name">{{ item.name }} {{ item.value }}</span></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="区域内机动特征" :icon="mdiVectorPolyline" :option="regionManeuverOption" note="统计相邻航段超过35°的转向；缺少连续高度、速度数据时不判断爬升下降" empty-title="暂无机动记录" :empty-text="emptyText" @select="selectResult">
      <template #metrics><div class="region-legend"><span>平均距离 {{ averageDistance.toFixed(1) }} 千米</span><span>平均轨迹点 {{ averagePoints.toFixed(1) }}</span></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="区域内电磁活动" :icon="mdiAccessPoint" note="按登记区域及观测时间关联；不生成精确状态变化位置">
      <div class="electromagnetic-list"><button v-for="item in electromagnetic" :key="`${item.targetId}:${item.start}`" type="button" @click="selectRegionSessions(item.sessionIds, `${item.name} · 同时段区域活动`)"><span class="signal-title"><ActivityTargetGlyph :id="item.targetId" /><strong>{{ item.name }}</strong><em>{{ item.kind }}</em></span><span class="signal-state">{{ item.state }}</span><small>{{ activityDateText(item.start) }} — {{ activityDateText(item.end) }}</small><small>{{ item.parameter }}</small><small class="signal-association">{{ item.association }}</small></button><p v-if="!electromagnetic.length">当前范围和时间未观测到可对应的雷达或通信状态。</p></div>
    </AnalysisChartCard>

    <AnalysisChartCard title="多目标共同活动" :icon="mdiAccountMultipleOutline" note="相同时段、邻近范围内共同出现，不直接认定编队、协同或通信关系">
      <template #metrics><div class="region-legend"><span>共同出现 {{ regionCoActivities.length }} 段</span><span>以50千米邻近范围筛选</span></div></template>
      <div class="common-list"><button v-for="item in commonActivities" :key="item.id" type="button" @click="selectRegionSessions(item.sessionIds, `${item.region} · 共同活动`)"><strong>{{ item.names.join(' / ') }}</strong><span>{{ item.region }} · {{ formatRegionDuration(item.duration) }}</span><small>{{ activityDateText(item.start) }} — {{ activityDateText(item.end) }}</small></button><p v-if="!commonActivities.length">当前目标范围内未发现多目标共同活动，可切换边境观察区查看。</p></div>
    </AnalysisChartCard>

    <AnalysisChartCard title="行为模式候选" :icon="mdiTextBoxSearchOutline" note="轨迹形态不能直接等同于巡逻、侦察、训练等任务类型">
      <div class="candidate-list"><button v-for="item in regionBehaviorCandidates" :key="item.id" type="button" @click="selectRegionSessions(item.sessionIds, item.behavior)"><span><strong>{{ item.behavior }}</strong><em :class="{ low: item.confidence === '低' }">置信度：{{ item.confidence }}</em></span><small>{{ item.targetName }} · {{ item.time }}</small><small>{{ item.basis }}</small><small class="candidate-basis">{{ item.missing }}</small></button><p v-if="!regionBehaviorCandidates.length">当前轨迹点不足以形成行为候选。</p></div>
    </AnalysisChartCard>

    <AnalysisChartCard title="目标组对比" :icon="mdiChartBar" :option="regionComparisonOption" note="比较目标数量、活动次数、平均停留；点击目标组联动地图" empty-title="暂无可对比目标组" :empty-text="emptyText" @select="selectResult">
      <template #controls><select v-model="comprehensiveState.regionGroupBy" aria-label="区域目标组维度"><option value="category">按类别</option><option value="model">按型号</option><option value="country">按国别</option><option value="target">按目标</option></select></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="轨迹形态档案" :icon="mdiFormatListBulleted" note="展示中心位置、覆盖范围、转向与支撑点；尚未形成可靠的典型任务形态">
      <div class="candidate-list"><button v-for="item in shapeArchives" :key="item.id" type="button" @click="selectRegionSessions(item.sessionIds, `${item.targetName} · ${item.shape}`)"><span><strong>{{ item.shape }}</strong><em>{{ item.points }}个支撑点</em></span><small>{{ item.targetName }} · {{ item.time }}</small><small>中心 {{ coordinateText(item.center) }}</small><small>覆盖 {{ item.widthKm.toFixed(1) }} × {{ item.heightKm.toFixed(1) }} 千米 · {{ item.turnCount }}次明显转向</small></button><p v-if="!shapeArchives.length">当前条件下暂无轨迹形态档案</p></div>
    </AnalysisChartCard>

  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mdiAccessPoint, mdiChartBar, mdiFormatListBulleted, mdiTextBoxSearchOutline, mdiAccountMultipleOutline, mdiChartTimelineVariant, mdiFire, mdiMapMarkerPath, mdiShapeOutline, mdiSwapVertical, mdiTransitConnection, mdiVectorPolyline, mdiViewDashboardOutline } from '@mdi/js'
import AnalysisChartCard from './AnalysisChartCard.vue'
import ActivityTargetGlyph from './ActivityTargetGlyph.vue'
import RegionHeatViews from './RegionHeatViews.vue'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { activityDateText } from '../mock/timeAnalysisData'
import { formatRegionDuration, regionSessions, regionShapeCandidates, regionStats, regionTransitions, regionElectromagnetic, regionCoActivities, regionBehaviorCandidates, selectRegionSessions } from '../stores/regionAnalysisStore'
import { regionEntryExitOption, regionShapeOption, regionStayOption, regionTimeChangeOption, regionManeuverOption, regionComparisonOption, regionSummaryText, regionCoverageText } from '../composables/regionAnalysisCharts'
import type { AnalysisSelection } from '../composables/comprehensiveCharts'

const stats = regionStats
const summaryText = regionSummaryText
const coverageText = regionCoverageText
const emptyText = '当前范围和筛选条件下暂无区域活动，请调整时间、目标或区域。'
const transitions = computed(() => regionTransitions.value.slice().sort((a, b) => b.session.visibleStart - a.session.visibleStart).slice(0, 10))
const selectedIds = computed(() => comprehensiveState.selectedSessionIds)
const durations = computed(() => regionTransitions.value.map((item) => item.stayHours))
const longestStay = computed(() => durations.value.length ? Math.max(...durations.value) : 0)
const shortestStay = computed(() => durations.value.length ? Math.min(...durations.value) : 0)
const totalPoints = computed(() => regionSessions.value.reduce((sum, item) => sum + item.visiblePoints.length, 0))
const averageDistance = computed(() => regionTransitions.value.length ? regionTransitions.value.reduce((sum, item) => sum + item.distanceKm, 0) / regionTransitions.value.length : 0)
const averagePoints = computed(() => regionSessions.value.length ? totalPoints.value / regionSessions.value.length : 0)
const shapeCounts = computed(() => [...new Set(regionShapeCandidates.value.map((item) => item.shape))].map((name) => ({ name, value: regionShapeCandidates.value.filter((item) => item.shape === name).length })))
const electromagnetic = computed(() => regionElectromagnetic.value.slice(0, 12))
const commonActivities = computed(() => regionCoActivities.value.slice(0, 10))
const shapeArchives = computed(() => regionShapeCandidates.value.slice(0, 10))
function coordinateText(point: [number, number]) { return `${Math.abs(point[0]).toFixed(3)}°${point[0] < 0 ? '西' : '东'} / ${Math.abs(point[1]).toFixed(3)}°${point[1] < 0 ? '南' : '北'}` }
function selectResult(selection: AnalysisSelection) { if (selection.sessionIds) selectRegionSessions(selection.sessionIds, selection.label ?? '所选区域活动') }
</script>

<style scoped>
.region-analysis-grid { width: 100%; min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 350px), 1fr)); align-items: start; gap: 12px; }
.region-analysis-grid :deep(.analysis-chart-card) { height: 296px; }
.region-analysis-grid :deep(.analysis-card-content) { min-height: 0; overflow: hidden; }
.region-overview { height: 100%; padding: 10px; overflow-y: auto; }
.region-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }.region-metrics span { min-width: 0; padding: 7px; background: rgba(25,56,76,.62); border: 1px solid rgba(65,126,165,.26); }.region-metrics small { display: block; color: #8eacbf; font-size: 12px; white-space: nowrap; }.region-metrics strong { display: block; margin-top: 3px; color: #86d5fb; font-size: 16px; }
.region-overview-line,.region-heat-note,.region-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 4px 4px; color: #8eacbf; font-size: 12px; }.region-overview-line b { color: #b9dff2; font-weight: 500; }.region-conclusion { margin: 8px 4px 0; color: #b9d3e3; font-size: 12px; line-height: 1.55; }.region-conclusion b { margin-right: 7px; color: #69c7f8; }.region-coverage { margin: 8px 4px 0; color: #83a8bf; font-size: 12px; }
.region-legend { justify-content: center; padding: 6px 8px 0; }.region-legend i { display: inline-block; width: 8px; height: 8px; margin-right: 4px; border-radius: 50%; background: #3f9df3; }.region-legend i.exit { background: #ee647c; }
.transition-list { height: 100%; overflow-y: auto; overflow-x: hidden; padding: 4px 8px; }.transition-list button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 4px; color: #c3d8e4; text-align: left; background: transparent; border: 0; border-bottom: 1px solid rgba(65,126,165,.2); cursor: pointer; }.transition-list button:hover,.transition-list button.selected { background: rgba(39,107,151,.25); }.transition-title,.transition-route { display: grid; gap: 3px; min-width: 0; }.transition-title strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 500; }.transition-title small { color: #81a8bf; font-size: 12px; overflow-wrap: anywhere; }.transition-route { flex: none; text-align: right; }.transition-route b { color: #a9d7ed; font-size: 12px; font-weight: 500; }.transition-route i { padding: 0 3px; color: #5e9fc4; font-style: normal; }.transition-route em { color: #6dccae; font-size: 12px; font-style: normal; }.transition-route em.uncertain { color: #d3ae6d; }.transition-list p { color: #81a8bf; font-size: 12px; }
 .transition-title strong { display: flex; align-items: center; gap: 5px; }
.electromagnetic-list,.common-list,.candidate-list { height: 100%; overflow-y: auto; overflow-x: hidden; padding: 4px 8px; font-size: 12px; }
.electromagnetic-list button,.common-list button,.candidate-list button { display: grid; width: 100%; min-width: 0; gap: 4px; padding: 9px 5px; color: #c4deed; background: transparent; text-align: left; border: 0; border-bottom: 1px solid rgba(65,126,165,.2); cursor: pointer; font-size: 12px; }
.electromagnetic-list button:hover,.common-list button:hover,.candidate-list button:hover { background: rgba(39,107,151,.25); }
.signal-title,.candidate-list button > span { display: flex; gap: 6px; align-items: center; min-width: 0; }.signal-title strong,.common-list strong,.candidate-list strong { min-width: 0; font-size: 12px; font-weight: 500; overflow-wrap: anywhere; }
.signal-title em,.candidate-list em { margin-left: auto; flex: none; font-style: normal; color: #70cbea; padding: 2px 5px; background: rgba(40,116,160,.18); border: 1px solid rgba(72,150,194,.3); font-size: 12px; }.candidate-list em.low { color: #c8b16c; }
.signal-state { color: #81d2f5; }.electromagnetic-list small,.common-list small,.candidate-list small { color: #8cacc0; font-size: 12px; overflow-wrap: anywhere; }.electromagnetic-list .signal-association,.candidate-list .candidate-basis { color: #6fa1be; }
.electromagnetic-list p,.common-list p,.candidate-list p { color: #81a8bf; padding: 12px 5px; line-height: 1.6; font-size: 12px; }
@media (max-width: 760px) { .region-analysis-grid { gap: 8px; }.region-metrics { gap: 5px; }.region-metrics span { padding: 6px 4px; } }
</style>
