<template>
  <div class="time-analysis-grid">
    <AnalysisChartCard title="分析概览" :icon="mdiViewDashboardOutline" note="空间条件筛选关联记录；持续时长按时间范围裁剪">
      <div class="overview-content">
        <div class="overview-metrics"><span><small>分析目标</small><strong>{{ stats.targets }}</strong></span><span><small>有效活动目标</small><strong>{{ stats.activeTargets }}</strong></span><span><small>活动总次数</small><strong>{{ stats.count }}</strong></span><span><small>累计活动</small><strong>{{ durationText(stats.duration) }}</strong></span><span><small>平均活动</small><strong>{{ durationText(stats.average) }}</strong></span><span><small>高频时段</small><strong>{{ stats.peakHours.length ? `${String(stats.peakHours[0]).padStart(2, '0')}时` : '—' }}</strong></span></div>
        <p class="overview-conclusion"><b>研判摘要</b>{{ stats.count ? `${timePeakDescription}。主要分布于${stats.regions.slice(0, 2).join('、')}。${timeCandidate ? `${String(timeCandidate.hour).padStart(2, '0')}时段重复出现${timeCandidate.repeats}天，为候选规律。` : '现有覆盖不足以判断稳定周期。'}` : '当前筛选条件下暂无可分析的活动。' }}</p>
        <div class="overview-coverage"><span>覆盖 {{ stats.earliest === undefined ? '—' : activityDateText(stats.earliest) }} — {{ stats.latest === undefined ? '—' : activityDateText(stats.latest) }}</span><span>来源 {{ stats.sources.join('、') || '—' }}</span></div>
      </div>
    </AnalysisChartCard>

    <AnalysisChartCard title="时间分布" :icon="mdiClockOutline" :option="timeDistributionOption" note="按活动开始时间计数；地图最多绘制最近24次对应活动" empty-title="暂无时间分布" :empty-text="emptyText" @select="selectResult">
      <template #controls><select v-model="comprehensiveState.distribution" aria-label="时间分布粒度"><option value="hour">24小时</option><option value="day">每日</option><option value="week">每周</option><option value="month">每月</option><option value="weekday">周内与周末</option></select></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="活动时长与间隔" :icon="mdiTimerOutline" :option="durationDistributionOption" note="仅按已记录的活动区间计算；点击柱形查看对应记录" empty-title="暂无时长记录" :empty-text="emptyText" @select="selectResult">
      <template #controls><select v-model="comprehensiveState.durationView" aria-label="活动时长统计"><option value="duration">持续时长</option><option value="interval">相邻间隔</option></select></template>
      <template #metrics><div class="compact-metrics"><span>最短 {{ durationText(shortest) }}</span><span>平均 {{ durationText(stats.average) }}</span><span>最长 {{ durationText(longest) }}</span></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="周期与趋势" :icon="mdiChartLine" :option="timeTrendOption" :note="trendNote" empty-title="暂无趋势记录" :empty-text="emptyText" @select="selectResult">
      <template #controls><select v-model="comprehensiveState.trendView" aria-label="周期趋势粒度"><option value="day">逐日</option><option value="week">逐周</option><option value="month">逐月</option></select><select v-model="comprehensiveState.metric" aria-label="趋势指标"><option value="count">活动次数</option><option value="duration">累计时长</option></select></template>
      <template #metrics><div class="compact-metrics"><span>覆盖 {{ timeDayCount }} 天</span><span>跨 {{ timeMonthCount }} 个月</span><span>{{ timeCandidate ? `候选重复${timeCandidate.repeats}天` : '周期证据不足' }}</span></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="时空关联" :icon="mdiMapMarkerRadiusOutline" :option="timeSpaceOption" note="区域与活动开始时段交叉统计；点击单元格联动 GIS" empty-title="暂无时空记录" :empty-text="emptyText" @select="selectResult">
      <template #metrics><div class="region-pills"><button v-for="region in regionRows" :key="region.name" type="button" @click="selectTimeSessions(region.sessionIds, region.name)"><span>{{ region.name }}</span><b>{{ region.count }}次</b></button></div></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="目标对比" :icon="mdiChartBar" :option="timeComparisonOption" note="按当前范围内活动记录比较；点击目标组查看空间分布" empty-title="暂无可对比目标" :empty-text="emptyText" @select="selectResult">
      <template #controls><select v-model="comprehensiveState.compareBy" aria-label="目标对比分组"><option value="target">按目标</option><option value="model">按型号</option><option value="category">按类别</option><option value="country">按国别</option></select></template>
    </AnalysisChartCard>

    <AnalysisChartCard title="近期活动记录" :icon="mdiFormatListBulleted" note="选择记录后可在 GIS 查看该次活动的观测轨迹">
      <div class="session-list"><button v-for="session in recentSessions" :key="session.id" type="button" :class="{ selected: comprehensiveState.selectedSessionIds.includes(session.id) }" @click="selectTimeSessions([session.id], `${activityDateText(session.visibleStart)} · ${session.region}`)"><span><strong>{{ targetName(session.targetId) }}</strong><small>{{ session.region }}</small></span><span><b>{{ activityDateText(session.visibleStart) }}</b><small>{{ durationText(session.visibleEnd - session.visibleStart) }}</small></span></button><p v-if="!recentSessions.length">当前条件下暂无活动记录</p></div>
    </AnalysisChartCard>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mdiChartBar, mdiChartLine, mdiClockOutline, mdiFormatListBulleted, mdiMapMarkerRadiusOutline, mdiTimerOutline, mdiViewDashboardOutline } from '@mdi/js'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { activityDateText, filteredActivitySessions, selectTimeSessions, timeAnalysisStats, timeCandidate } from '../stores/timeAnalysisStore'
import { timeComparisonOption, timeDayCount, timeDistributionOption, durationDistributionOption, timeMonthCount, timePeakDescription, timeSpaceOption, timeTrendOption } from '../composables/timeAnalysisCharts'
import { entityTargets } from '../mock/entityData'
import type { AnalysisSelection } from '../composables/comprehensiveCharts'
import AnalysisChartCard from './AnalysisChartCard.vue'

const stats = timeAnalysisStats
const emptyText = '当前范围和筛选条件下没有对应记录，请调整时间、目标或区域。'
const durations = computed(() => filteredActivitySessions.value.map((item) => item.visibleEnd - item.visibleStart))
const shortest = computed(() => durations.value.length ? Math.min(...durations.value) : 0)
const longest = computed(() => durations.value.length ? Math.max(...durations.value) : 0)
const trendNote = computed(() => timeCandidate.value ? '重复出现仅标为候选规律，不能直接认定固定周期' : '当前覆盖不足以判断稳定周期；空白日期计为零次记录')
const recentSessions = computed(() => filteredActivitySessions.value.slice(-7).reverse())
const regionRows = computed(() => [...new Set(filteredActivitySessions.value.map((item) => item.region))].map((name) => { const items = filteredActivitySessions.value.filter((item) => item.region === name); return { name, count: items.length, sessionIds: items.map((item) => item.id) } }).sort((a,b) => b.count - a.count))
function targetName(id: string) { return entityTargets.find((item) => item.id === id)?.name ?? id }
function durationText(hours: number) { return hours ? hours < 1 ? `${Math.round(hours * 60)}分钟` : `${hours.toFixed(1)}小时` : '—' }
function selectResult(selection: AnalysisSelection) { if (selection.sessionIds) selectTimeSessions(selection.sessionIds, selection.label ?? '所选时间与区域') }
</script>

<style scoped>
.time-analysis-grid { width: 100%; min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 350px), 1fr)); align-items: start; gap: 12px; }
.time-analysis-grid :deep(.analysis-chart-card) { height: 296px; }
.time-analysis-grid :deep(.analysis-card-controls select) { max-width: 108px; }
.time-analysis-grid :deep(.analysis-card-content) { min-height: 0; overflow: hidden; }
.overview-content { height: 100%; overflow-y: auto; padding: 12px; }
.overview-metrics { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 8px; }.overview-metrics span { min-width: 0; padding: 8px; background: rgba(25,56,76,.62); border: 1px solid rgba(65,126,165,.26); }.overview-metrics small { display: block; color: #8eacbf; font-size: 12px; white-space: nowrap; }.overview-metrics strong { display: block; margin-top: 3px; color: #86d5fb; font-size: 17px; }
.overview-conclusion { margin: 10px 0 0; color: #b9d3e3; font-size: 12px; line-height: 1.55; }.overview-conclusion b { margin-right: 7px; color: #69c7f8; }.overview-coverage { display: grid; gap: 2px; margin-top: 8px; color: #83a8bf; font-size: 12px; line-height: 1.45; }
.compact-metrics { display: flex; flex-wrap: wrap; justify-content: space-around; gap: 4px; padding: 6px 8px; color: #9dc2d8; font-size: 12px; border-bottom: 1px solid rgba(74,137,181,.16); }
.region-pills { display: flex; flex-wrap: wrap; gap: 5px; padding: 6px 8px; }.region-pills button { display: flex; gap: 6px; align-items: center; padding: 3px 6px; border: 1px solid #315a76; background: #102c40; color: #9fc8de; font-size: 12px; cursor: pointer; }.region-pills b { color: #7fd4fa; }
.session-list { height: 100%; overflow-y: auto; padding: 4px 8px; }.session-list button { width: 100%; display: flex; justify-content: space-between; gap: 8px; padding: 7px; text-align: left; color: #c3d8e4; background: transparent; border: 0; border-bottom: 1px solid rgba(65,126,165,.2); cursor: pointer; }.session-list button:hover,.session-list button.selected { background: rgba(39,107,151,.25); }.session-list button span { display: grid; min-width: 0; gap: 3px; }.session-list strong,.session-list b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 500; }.session-list small { color: #81a8bf; font-size: 12px; }.session-list p { color: #81a8bf; font-size: 12px; }
@media (max-width: 760px) { .time-analysis-grid { gap: 8px; } }
</style>
