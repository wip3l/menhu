<template>
  <div v-if="hotspot" class="hotspot-evidence">
    <div class="hotspot-evidence-heading"><span>高频活动区域</span><h3>{{ hotspot.name }}</h3><p>{{ activityDateText(hotspot.first) }} — {{ activityDateText(hotspot.last) }}</p><p>{{ hotspot.center[0].toFixed(3) }}°经度 / {{ hotspot.center[1].toFixed(3) }}°纬度 · 约{{ hotspot.area.toFixed(1) }}平方千米</p></div>
    <div class="hotspot-evidence-metrics"><span>活动记录<b>{{ hotspot.sessionIds.length }}次</b></span><span>关联目标<b>{{ hotspot.targetIds.length }}个</b></span><span>累计停留<b>{{ (hotspot.minutes/60).toFixed(1) }}小时</b></span><span>平均每次<b>{{ (hotspot.minutes/hotspot.sessionIds.length).toFixed(1) }}分钟</b></span><span>重复活动日<b>{{ observedDays }}天</b></span><span>高频时段<b>{{ selectedHotspotPeak }}</b></span></div>
    <div class="hotspot-evidence-actions"><button type="button" @click="viewTracks">查看支撑轨迹</button><button type="button" @click="focusRegionHotspot">限定该区域分析</button><button v-if="comprehensiveState.regionHotspotName" type="button" @click="resetRegionHotspot">恢复全域分析</button></div>
    <section><h4>目标构成</h4><div class="hotspot-target-list"><button v-for="target in selectedHotspotTargets" :key="target.id" type="button" @click="selectEntity(target.id)"><ActivityTargetGlyph :id="target.id" /><span>{{ target.name }}</span><b>{{ target.count }}次</b></button></div></section>
    <section><h4>轨迹与机动依据</h4><p>{{ shapeText }}</p><p>支撑记录中的转向属于可观测运动特征，尚不足以直接确定任务类型。</p></section>
    <section><h4>关联电磁状态</h4><div v-for="row in selectedHotspotElectromagnetic" :key="`${row.id}:${row.start}`" class="hotspot-signal"><strong>{{ row.kind }} · {{ row.state }}</strong><span>{{ row.name }}</span><small>{{ activityDateText(row.start) }} — {{ activityDateText(row.end) }}</small><small>{{ row.association }}</small></div><p v-if="!selectedHotspotElectromagnetic.length">当前热点内未观测到具有可靠目标及时间对应关系的电磁状态。</p></section>
    <section><h4>支撑活动记录 <small>最近{{ Math.min(6,selectedHotspotRecords.length) }}条 / 共{{ selectedHotspotRecords.length }}条</small></h4><button v-for="record in selectedHotspotRecords.slice(0,6)" :key="record.id" class="hotspot-record" type="button" @click="selectRegionSessions([record.id],`${hotspot.name} · 支撑活动`)"><span>{{ regionTargetName(record.targetId) }}</span><small>{{ activityDateText(record.visibleStart) }} · {{ record.source }}</small></button></section>
    <section class="hotspot-save"><h4>保存高频活动区域</h4><label>区域名称<input v-model="regionName" maxlength="40" aria-label="保存热点区域名称" /></label><button type="button" :disabled="!regionName.trim()" @click="save">{{ regionHotspotSaved ? '更新已保存区域' : '保存区域' }}</button><p v-if="saved" role="status">已保存到“区域标注”，可在区域列表中查看并显示。</p></section>
    <p class="hotspot-explanation">提取条件：{{ comprehensiveState.regionHeatSize }}千米尺度、{{ heatLabel }}峰值{{ Math.round(comprehensiveState.regionHeatThreshold*100) }}%以上，至少两次活动支撑。热点表示统计集中范围，任务区域仍需结合重复轨迹、机动及电磁证据进一步研判。</p>
  </div>
</template>

<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import ActivityTargetGlyph from './ActivityTargetGlyph.vue'
import { selectedRegionHotspot as hotspot,selectedHotspotDays,selectedHotspotPeak,selectedHotspotTargets,selectedHotspotRecords,selectedHotspotElectromagnetic,regionHotspotSaved,heatLabel,focusRegionHotspot,resetRegionHotspot,saveRegionHotspot } from '../stores/regionHeatStore'
import {comprehensiveState} from '../stores/comprehensiveAnalysisStore'
import {selectRegionSessions,regionTargetName,regionShapesFor} from '../stores/regionAnalysisStore'
import {selectEntity} from '../stores/entityStore'
import {activityDateText} from '../mock/timeAnalysisData'
const regionName=ref(''),saved=ref(false)
watch(()=>hotspot.value?.id,()=>{regionName.value=hotspot.value?`${hotspot.value.name}高频活动区`:'';saved.value=false},{immediate:true})
const observedDays=computed(()=>selectedHotspotDays.value.filter(day=>day.count>0).length)
const shapeText=computed(()=>{
  const shapes=regionShapesFor(selectedHotspotRecords.value), names=[...new Set(shapes.map(s=>s.shape))]
  return names.length?`支撑轨迹整体形态：${names.map(name=>`${name}${shapes.filter(s=>s.shape===name).length}条`).join('、')}。形态统计覆盖支撑记录整体，非热点内局部机动。`:'当前轨迹点不足以形成可靠形态统计。'
})
function viewTracks(){if(hotspot.value){comprehensiveState.mapLinked=true;selectRegionSessions(hotspot.value.sessionIds,`${hotspot.value.name} · 支撑轨迹`)}}
function save(){saved.value=saveRegionHotspot(regionName.value)}
</script>

<style scoped>
.hotspot-evidence {color:#b7d1e1;font-size:14px;}.hotspot-evidence-heading>span {color:#f0bd6c;font-size:14px;}.hotspot-evidence h3 {margin:7px 0 10px;color:#c6e8fc;font-size:16px;}.hotspot-evidence p {margin:7px 0;line-height:1.8;color:#88aabd;font-size:14px;overflow-wrap:anywhere;}.hotspot-evidence-metrics {display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:16px 0;}.hotspot-evidence-metrics span {padding:9px;background:#102a3b;border:1px solid #2e526b;color:#86a9c1;}.hotspot-evidence-metrics b {display:block;margin-top:6px;color:#8ad5f7;font-size:14px;font-weight:500;}.hotspot-evidence-actions {display:flex;flex-wrap:wrap;gap:7px;}.hotspot-evidence button {cursor:pointer;font-size:14px;}.hotspot-evidence-actions button,.hotspot-save>button {color:#b2dff8;border:1px solid #3c7092;padding:7px 9px;background:#14334a;}.hotspot-evidence section {margin-top:18px;border-top:1px solid #2b4c62;padding-top:12px;}.hotspot-evidence h4 {margin:0 0 9px;color:#b4daee;font-size:14px;}.hotspot-evidence h4 small {font-size:14px;font-weight:400;color:#86a9be;}.hotspot-target-list button {display:flex;align-items:center;gap:7px;width:100%;padding:8px 2px;background:transparent;border:0;border-bottom:1px solid #234255;color:#b4d2e4;text-align:left;}.hotspot-target-list span {flex:1;min-width:0;overflow-wrap:anywhere;}.hotspot-target-list b {font-weight:400;color:#77bde5;}.hotspot-signal {display:grid;gap:5px;padding:9px;background:#102535;margin:7px 0;}.hotspot-signal strong {font-weight:500;color:#89cff0;}.hotspot-signal small {font-size:14px;line-height:1.6;color:#7fa3b9;}.hotspot-record {display:grid;gap:5px;padding:8px 1px;color:#b8d4e6;border:0;border-bottom:1px solid #284b60;background:transparent;width:100%;text-align:left;}.hotspot-record small {color:#83a7bd;font-size:14px;line-height:1.6;}.hotspot-save label {display:grid;gap:8px;margin-bottom:9px;color:#89aabd;}.hotspot-save input {width:100%;min-width:0;height:30px;font-size:14px;color:#c4e2f3;background:#0e2433;border:1px solid #355c76;padding:0 7px;}.hotspot-save button:disabled {opacity:.5;cursor:default;}.hotspot-explanation {border-left:2px solid #538caf;padding-left:10px;}
</style>
