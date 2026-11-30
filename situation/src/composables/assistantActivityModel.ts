import { activityHours, formatActivityTime } from '../stores/activityAnalysisStore'
import { activityObservations } from '../mock/comprehensiveAnalysisData'
import { initialSituationAlerts } from '../mock/alertData'
import { entityTargets } from '../mock/entityData'
import type { ActivityBounds } from '../stores/activityAnalysisStore'
import type { AssistantActivityAction, AssistantActivityResult } from '../types/smartAssistant'

export const activityThinkingDurations = {
  discovery: [700, 900, 1000, 900, 700],
  peak: [650, 900, 1100, 850],
  targets: [700, 1000, 1200, 900],
  region: [650, 800, 900, 850],
  compare: [650, 900, 900, 850]
}

export function buildAssistantActivityResult(kind: AssistantActivityResult['kind'], sourceAlertId = ''): AssistantActivityResult {
  const source = initialSituationAlerts.find(a => a.id === sourceAlertId)
  const alert = source ?? initialSituationAlerts[0]
  const context = Boolean(source && kind === 'discovery')
  const bounds: ActivityBounds = context ? { ...alert.bounds } : { west: -3.4, south: 31.75, east: .15, north: 35.35 }
  const scope = context ? 'context' : 'border'
  const records = activityObservations.filter(r => r.count > 0 && (!context || alert.targetIds.includes(r.targetId)))
  const hourly = activityHours.map(h => records.filter(r => r.hour === h.index).reduce((n,r) => n+r.count,0))
  const baseline = hourly.slice(0,48).reduce((n,v)=>n+v,0)/48
  const recent = hourly.slice(48).reduce((n,v)=>n+v,0)/24
  const action = (label: string, start: number, end: number, hour: number, targetIds: string[]): AssistantActivityAction => ({label,start,end,hour,targetIds:[...targetIds],scope,bounds:{...bounds},alertId:sourceAlertId})
  const groups: number[][] = []
  activityHours.filter(h=>h.anomalous && hourly[h.index]>0).forEach(h=>{const last=groups[groups.length-1];if(last && last[last.length-1]+1===h.index)last.push(h.index);else groups.push([h.index])})
  const periods = groups.map((hours,i)=>{
    const first=hours[0],last=hours[hours.length-1],peak=hours.reduce((best,h)=>hourly[h]>hourly[best]?h:best,first)
    const ids=[...new Set(records.filter(r=>hours.includes(r.hour)).map(r=>r.targetId))]
    return {label:`异常时段${['一','二','三'][i] ?? i+1}`,time:`${formatActivityTime(activityHours[first].time,true)}—${formatActivityTime(activityHours[last].time,true)}`,detections:hours.reduce((n,h)=>n+hourly[h],0),peak:`${formatActivityTime(activityHours[peak].time,true)} · ${hourly[peak]}次检出`,action:action(`定位异常时段${i+1}`,first,last,peak,ids)}
  })
  const newRecords=records.filter(r=>r.targetId===alert.primaryTargetId)
  const newHours=new Set(newRecords.map(r=>r.hour))
  const targets=[...new Set(records.map(r=>r.targetId))].map(id=>{
    const rows=records.filter(r=>r.targetId===id), target=entityTargets.find(t=>t.id===id)!
    const overlap=rows.filter(r=>newHours.has(r.hour)).length
    const first=rows[0].hour,last=rows[rows.length-1].hour
    const hour=rows.filter(r=>newHours.has(r.hour))[0]?.hour ?? first
    return {id,name:target.name,count:rows.reduce((n,r)=>n+r.count,0),overlap,region:id===alert.primaryTargetId?alert.zoneName:'乌季达观察区',basis:id===alert.primaryTargetId?'首次检出在禁区内；观测空窗分段展示':'与新增目标存在同小时检出；位置分属不同观察区',action:action(`查看${target.name}观测`,kind==='targets'?hour:first,kind==='targets'?hour:last,hour,[id])}
  }).sort((a,b)=>Number(b.id===alert.primaryTargetId)-Number(a.id===alert.primaryTargetId))
  const firstAction=action('查看告警触发时段',alert.triggerHour,alert.triggerHour,alert.triggerHour,[alert.primaryTargetId])
  const metrics = kind==='targets' ? [
    {label:'新增目标',value:String(new Set(newRecords.map(r=>r.targetId)).size),tone:'red' as const},
    {label:'可比既有目标',value:String(targets.filter(t=>t.id!==alert.primaryTargetId).length),tone:'blue' as const},
    {label:'共同检出时段',value:`${targets.filter(t=>t.id!==alert.primaryTargetId).reduce((n,t)=>Math.max(n,t.overlap),0)}小时`,tone:'green' as const}
  ] : [
    {label:context?'涉告目标检出':'近期检出变化',value:context?`${newRecords.length}次`:baseline?`${recent>=baseline?'+':''}${Math.round((recent/baseline-1)*100)}%`:'无历史基线',tone:'red' as const},
    {label:'异常时段',value:`${periods.length}段`,tone:'blue' as const},
    {label:'电子目标',value:`${targets.length}个`,tone:'green' as const}
  ]
  const findings = kind==='targets' ? [
    {title:'时间关系',text:`E-02在${newHours.size}个小时被检出；既有目标的共同检出仅按同一业务小时核对。`},
    {title:'空间关系',text:'E-02位于菲吉格方向，E-01位于乌季达方向。分别展示可关联轨迹，不在目标之间绘制关系连线。'},
    {title:'研判结论',text:'当前支持时间共现，尚不足以认定同一平台、直接通信、编队或协同行动。'}
  ] : [
    {title:'变化特征',text:baseline?`最近24小时平均每小时${recent.toFixed(1)}次检出，前48小时为${baseline.toFixed(1)}次。`:`涉告目标此前未检出；本次形成${periods.length}段检出记录。`},
    {title:'重点位置',text:`E-02首次坐标位于${alert.zoneName}内；缺少禁区外连续观测，暂不能确认进入路线。`},
    {title:'时段边界',text:'两个观测时段之间存在未检出间隔，地图保留断点；未检出不等同于目标已离开。'}
  ]
  return {kind,scope:context?alert.zoneName:'边境观察区',sourceAlertId,metrics,periods,targets,chart:{labels:activityHours.map(h=>formatActivityTime(h.time,true)),values:hourly,baseline,hours:activityHours.map(h=>h.index)},findings,actions:[firstAction,...periods.map(p=>p.action)],note:'统计口径为电子目标检出次数；图中轨迹来自对应目标与时段的观测记录，空窗不连接。'}
}
