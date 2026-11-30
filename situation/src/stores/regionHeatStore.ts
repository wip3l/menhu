import { computed, ref } from 'vue'
import { analysisBounds, analysisTargets, comprehensiveState } from './comprehensiveAnalysisStore'
import { regionSessionsFor, selectRegionSessions, regionTargetName } from './regionAnalysisStore'
import { buildRegionHeatCells, buildRegionHotspots, hotspotDaily, heatVisitIntervals, heatMetricName, heatMetricUnit, type HeatMetric } from '../composables/regionHotspotModel'
import { activityDate } from '../mock/timeAnalysisData'
import { activityState } from './activityAnalysisStore'
import { clearEntitySelection } from './entityStore'
import { annotationState } from './annotationStore'
import { radarStateRecords } from '../mock/radarAnalysisData'
import { communicationRecords } from '../mock/communicationAnalysisData'

export const regionHeatStatus = ref<'idle'|'loading'|'ready'|'failed'>('idle')
export const regionHeatRetry = ref(0)
export const regionHeatBaseSessions = computed(() => regionSessionsFor(analysisTargets.value,false))
export const regionHeatCells = computed(() => buildRegionHeatCells(regionHeatBaseSessions.value,comprehensiveState.regionHeatSize,comprehensiveState.regionHeatMetric as HeatMetric,analysisBounds.value))
export const regionHotspots = computed(() => buildRegionHotspots(regionHeatCells.value,comprehensiveState.regionHeatSize,comprehensiveState.regionHeatThreshold,analysisBounds.value).map(hotspot => {
  const records=regionHeatBaseSessions.value.filter(r=>hotspot.sessionIds.includes(r.id)), regions=[...new Set(records.map(r=>r.region))]
  return { ...hotspot,name:`${regions[0]?.replace(/观察区|任务观察区|边境禁区/g,'') || '区域'} · ${hotspot.name}` }
}))
export const selectedRegionHotspot = computed(() => regionHotspots.value.find(h=>h.id===comprehensiveState.regionHotspotId) ?? null)
const dayKey = (hour: number) => { const date=activityDate(hour);return `${date.getFullYear()}年${date.getMonth()+1}月${date.getDate()}日` }
export const selectedHotspotDays = computed(() => {
  if(!selectedRegionHotspot.value)return []
  const observed=hotspotDaily(selectedRegionHotspot.value.visits,dayKey),lookup=new Map(observed.map(row=>[row.name,row]))
  const names=[...new Set(Array.from({length:Math.ceil(comprehensiveState.hours)+1},(_,i)=>dayKey(Math.min(72-1e-7,72-comprehensiveState.hours+i))))]
  return names.map(name=>lookup.get(name) ?? {name,count:0,targets:0,minutes:0})
})
export const selectedHotspotPeak = computed(() => {
  const buckets=Array.from({length:24},()=>new Set<string>())
  selectedRegionHotspot.value?.visits.forEach(v=>{ if(v.start===v.end)buckets[activityDate(v.start).getHours()].add(v.sessionId);for(let h=v.start;h<v.end-1e-9;h=Math.min(v.end,Math.floor(h+1e-9)+1))buckets[activityDate(h).getHours()].add(v.sessionId) })
  const maximum=Math.max(...buckets.map(b=>b.size));return maximum ? buckets.flatMap((b,h)=>b.size===maximum?[`${String(h).padStart(2,'0')}时`]:[]).slice(0,4).join('、') : '未形成高频时段'
})
export const selectedHotspotTargets = computed(() => (selectedRegionHotspot.value?.targetIds ?? []).map(id=>({id,name:regionTargetName(id),count:new Set(selectedRegionHotspot.value!.visits.filter(v=>v.targetId===id).map(v=>v.sessionId)).size})))
export const selectedHotspotRecords = computed(() => regionHeatBaseSessions.value.filter(r=>selectedRegionHotspot.value?.sessionIds.includes(r.id)).slice().sort((a,b)=>b.visibleStart-a.visibleStart))
export const heatMaximum = computed(() => Math.max(0,...regionHeatCells.value.map(c=>c.value)))
export const heatLabel = computed(() => heatMetricName(comprehensiveState.regionHeatMetric))
export const heatUnit = computed(() => heatMetricUnit(comprehensiveState.regionHeatMetric))

export const selectedHotspotElectromagnetic = computed(() => {
  const hotspot=selectedRegionHotspot.value
  if (!hotspot) return []
  // 电磁证据必须属于对应融合目标，并落在该目标经过热点的观测时段。
  const rows=[...radarStateRecords.map(r=>({ ...r,kind:'雷达',state:r.mode })),...communicationRecords.map(r=>({ ...r,kind:'通信',state:`${r.signal} · ${r.tuning}` }))]
  return rows.flatMap(r=>{
    return heatVisitIntervals(hotspot.visits,r.fusionTargetId,r.start,r.end).map(interval=>({id:r.id,kind:r.kind,name:regionTargetName(r.targetId),state:r.state,...interval,association:'同一融合目标、热点内观测时段关联；不标注精确变化位置'}))
  }).sort((a,b)=>b.start-a.start).slice(0,12)
})

export function selectRegionHotspot(id: string) {
  const hotspot=regionHotspots.value.find(h=>h.id===id)
  if(comprehensiveState.regionHotspotId!==hotspot?.id){comprehensiveState.regionHotspotBounds=[];comprehensiveState.regionHotspotName=''}
  comprehensiveState.regionHotspotId=hotspot?.id ?? ''
  clearEntitySelection();activityState.summaryOpen=true
  selectRegionSessions(hotspot?.sessionIds ?? [],hotspot?.name ?? '')
}
export function resetRegionHotspot() {
  comprehensiveState.regionHotspotId='';comprehensiveState.regionHotspotBounds=[];comprehensiveState.regionHotspotName='';selectRegionSessions([],'')
}
export function focusRegionHotspot() {
  const hotspot=selectedRegionHotspot.value
  if(!hotspot)return
  comprehensiveState.regionHotspotBounds=hotspot.cells.map(c=>({...c.bounds}));comprehensiveState.regionHotspotName=hotspot.name
  selectRegionSessions(hotspot.sessionIds,`${hotspot.name} · 限定区域`)
}
export function saveRegionHotspot(name: string) {
  const hotspot=selectedRegionHotspot.value
  if(!hotspot || !name.trim())return false
  const id=`hotspot:${hotspot.id}`, existing=annotationState.regions.find(r=>r.id===id)
  const rings=hotspot.rings.slice().sort((a,b)=>Math.abs(polygonArea(b))-Math.abs(polygonArea(a)))
  const value={id,name:name.trim().slice(0,40),visible:false,path:rings[0].map(p=>[...p] as [number,number]),holes:rings.slice(1).map(r=>r.map(p=>[...p] as [number,number])),description:`高频活动区域；${hotspot.sessionIds.length}条活动、${hotspot.targetIds.length}个目标；${heatLabel.value}阈值${Math.round(comprehensiveState.regionHeatThreshold*100)}%；不直接认定为任务区域。`}
  if(existing)Object.assign(existing,value);else annotationState.regions.push(value)
  return true
}
function polygonArea(path: [number,number][]) {return path.reduce((sum,p,i)=>sum+p[0]*path[(i+1)%path.length][1]-path[(i+1)%path.length][0]*p[1],0)/2}
export const regionHotspotSaved = computed(() => Boolean(selectedRegionHotspot.value && annotationState.regions.some(r=>r.id===`hotspot:${selectedRegionHotspot.value!.id}`)))
