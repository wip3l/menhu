<template>
  <AnalysisChartCard title="区域热力分析" :icon="mdiFire" :option="regionHeatPreviewOption" note="频次按活动去重；时长按连续航段分配，观测空窗不累计" empty-title="暂无热力数据" empty-text="当前范围未观测到有效活动轨迹。" @select="selectCell">
    <template #controls><select v-model="comprehensiveState.regionHeatMetric" aria-label="热力统计口径" @change="resetRegionHotspot"><option value="frequency">活动频次</option><option value="duration">累计停留</option><option value="targets">目标数量</option></select></template>
    <template #metrics>
      <div class="heat-controls"><label>尺度<select v-model.number="comprehensiveState.regionHeatSize" aria-label="热力空间尺度" @change="resetRegionHotspot"><option :value="2">2千米</option><option :value="5">5千米</option><option :value="10">10千米</option></select></label><label>热点阈值<select v-model.number="comprehensiveState.regionHeatThreshold" aria-label="热点相对峰值阈值" @change="resetRegionHotspot"><option :value=".4">峰值40%</option><option :value=".6">峰值60%</option><option :value=".8">峰值80%</option></select></label><label class="heat-switch"><input v-model="comprehensiveState.regionHeatEnabled" type="checkbox" />地图热力</label></div>
      <div class="heat-stats"><span>热点 <b>{{ regionHotspots.length }}</b></span><span>峰值 <b>{{ heatMaximum.toFixed(comprehensiveState.regionHeatMetric === 'duration' ? 1 : 0) }}{{ heatUnit }}</b></span><span>支撑活动 <b>{{ regionHeatBaseSessions.length }}条</b></span></div>
    </template>
  </AnalysisChartCard>
  <AnalysisChartCard title="热点区域排行" :icon="mdiMapMarkerRadiusOutline" note="相邻高热度单元合并；每个单元至少有两次活动支撑">
    <template #controls><button v-if="comprehensiveState.regionHotspotName" class="heat-restore" type="button" @click="resetRegionHotspot">恢复全域</button></template>
    <div class="hotspot-list"><p v-if="!regionHotspots.length" class="heat-empty">尚未提取到重复活动热点。可降低阈值，或扩大时间范围后查看。</p><button v-for="(hotspot,index) in regionHotspots" :key="hotspot.id" type="button" :class="{selected:selectedRegionHotspot?.id===hotspot.id}" @click="selectRegionHotspot(hotspot.id)"><i>{{ String(index+1).padStart(2,'0') }}</i><span><strong>{{ hotspot.name }}</strong><small>{{ hotspot.sessionIds.length }}次活动 · {{ hotspot.targetIds.length }}个目标 · {{ (hotspot.minutes/60).toFixed(1) }}小时</small><small>约{{ hotspot.area.toFixed(1) }}平方千米 · {{ hotspotDays(hotspot.visits) }}个活动日</small></span><b>{{ hotspot.value.toFixed(comprehensiveState.regionHeatMetric==='duration'?1:0) }}<small>{{ heatUnit }}</small></b></button></div>
  </AnalysisChartCard>
  <AnalysisChartCard title="热点活动变化" :icon="mdiChartTimelineVariant" :option="hotspotTrendOption" note="日统计仅对应选中热点；没有观测记录的日期记为0" empty-title="选择热点查看变化" empty-text="点击热点排行或地图热点范围，查看重复活动与时间变化。">
    <template v-if="selectedRegionHotspot" #metrics><div class="heat-stats"><span>{{ selectedRegionHotspot.name }}</span><span>高频时段 <b>{{ selectedHotspotPeak }}</b></span></div></template>
  </AnalysisChartCard>
</template>

<script setup lang="ts">
import { mdiFire,mdiMapMarkerRadiusOutline,mdiChartTimelineVariant } from '@mdi/js'
import AnalysisChartCard from './AnalysisChartCard.vue'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { regionHeatPreviewOption,hotspotTrendOption } from '../composables/regionHeatCharts'
import { regionHotspots,regionHeatBaseSessions,selectedRegionHotspot,selectedHotspotPeak,heatMaximum,heatUnit,selectRegionHotspot,resetRegionHotspot } from '../stores/regionHeatStore'
import { selectRegionSessions } from '../stores/regionAnalysisStore'
import { hotspotDaily,type HeatVisit } from '../composables/regionHotspotModel'
import { activityDate } from '../mock/timeAnalysisData'
import type { AnalysisSelection } from '../composables/comprehensiveCharts'
const hotspotDays=(visits:HeatVisit[])=>hotspotDaily(visits,hour=>activityDate(hour).toLocaleDateString('zh-CN')).length
function selectCell(selection:AnalysisSelection) {if(selection.sessionIds)selectRegionSessions(selection.sessionIds,'所选热力单元')}
</script>

<style scoped>
.heat-controls { display:flex; flex-wrap:wrap; align-items:center;gap:7px 10px;padding:7px 9px 0;color:#91b3c8;font-size:12px; }
.heat-controls label { display:flex;align-items:center;gap:5px; }.heat-controls select { max-width:105px;background:#102332;border:1px solid #35556d;color:#b7d8ec;font-size:12px;height:24px; }.heat-switch input { accent-color:#4ca5e5; }
.heat-stats { display:flex;flex-wrap:wrap;gap:6px 13px;padding:6px 10px;color:#91b3c8;font-size:12px; }.heat-stats b { color:#a2dffa;font-weight:500; }
.hotspot-list { height:100%;overflow-y:auto;overflow-x:hidden;padding:5px 9px; }.hotspot-list button { display:flex;align-items:center;gap:9px;min-width:0;width:100%;border:0;border-bottom:1px solid #29475d;padding:10px 4px;background:transparent;text-align:left;color:#bdd9e9;cursor:pointer;font-size:12px; }.hotspot-list button:hover,.hotspot-list button.selected { background:#1b3b5166; }.hotspot-list button > i { font-style:normal;color:#63c2ef;background:#22486066;padding:5px;font-size:12px; }.hotspot-list button > span { display:grid;gap:4px;min-width:0;flex:1; }.hotspot-list strong { font-size:12px;overflow-wrap:anywhere; }.hotspot-list small { color:#87a9be;font-size:12px;line-height:1.5; }.hotspot-list button > b { color:#75ccf4;font-size:17px;flex:none;text-align:right; }.hotspot-list b small { display:block; font-weight:400; }.heat-empty { padding:12px 3px;color:#85a8bd;font-size:12px;line-height:1.8; }
.heat-restore { font-size:12px;color:#98d4f4;border:1px solid #35556d;background:#102332;padding:3px 6px;cursor:pointer; }
</style>
