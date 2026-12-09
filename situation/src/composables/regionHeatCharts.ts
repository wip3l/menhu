import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts/core'
import { heatLabel, heatUnit, regionHeatCells, selectedHotspotDays, selectedRegionHotspot } from '../stores/regionHeatStore'
import { comprehensiveState } from '../stores/comprehensiveAnalysisStore'

export const heatColors=['#2868b5','#2bacc2','#55cf9f','#e8cf66','#ec647a']
const text={color:'#8eafc5',fontSize:14}
const axis={axisLabel:{...text,hideOverlap:true},axisTick:{show:false},axisLine:{lineStyle:{color:'#31546d'}},splitLine:{lineStyle:{color:'rgba(85,135,169,.13)'}}}
const base={animation:false,textStyle:{fontSize:14,fontFamily:'Microsoft YaHei, sans-serif'},tooltip:{confine:true,backgroundColor:'#102637',borderColor:'#3b6985',textStyle:{color:'#dcebf5',fontSize:14}}}
export const regionHeatPreviewOption=computed<EChartsCoreOption|null>(()=>{
  const cells=regionHeatCells.value
  if(!cells.length)return null
  return {...base,grid:{left:49,right:18,top:14,bottom:29},xAxis:{...axis,type:'value',scale:true},yAxis:{...axis,type:'value',scale:true},visualMap:{show:false,min:0,max:Math.max(...cells.map(c=>c.value)),dimension:2,inRange:{color:heatColors}},tooltip:{...base.tooltip,formatter:(p:{data:{value:number[];sessionIds:string[];targets:number;minutes:number}})=>`观测空间单元<br/>${heatLabel.value}：${p.data.value[2].toFixed(comprehensiveState.regionHeatMetric==='duration'?1:0)}${heatUnit.value}<br/>${p.data.sessionIds.length}条活动 · ${p.data.targets}个目标<br/>累计停留${p.data.minutes.toFixed(1)}分钟`},series:[{type:'scatter',symbolSize:14,itemStyle:{opacity:.8},data:cells.map(c=>({value:[...c.center,c.value],sessionIds:c.sessionIds,targets:c.targetIds.length,minutes:c.minutes,selectionLabel:'所选热力单元'}))}]}
})
export const hotspotTrendOption=computed<EChartsCoreOption|null>(()=>{
  if(!selectedRegionHotspot.value)return null
  const rows=selectedHotspotDays.value, duration=comprehensiveState.regionHeatMetric==='duration', targets=comprehensiveState.regionHeatMetric==='targets'
  const labels=rows.map(row=>{const match=row.name.match(/(\d+)月(\d+)日/);return match?`${match[1]}月${match[2]}日`:row.name})
  return {...base,grid:{left:45,right:17,top:24,bottom:35},xAxis:{...axis,type:'category',data:labels},yAxis:{...axis,type:'value',minInterval:duration?undefined:1,name:duration?'分钟':targets?'目标数量':'活动次数',nameTextStyle:text},tooltip:{...base.tooltip,trigger:'axis'},series:[{type:'bar',name:heatLabel.value,barMaxWidth:20,itemStyle:{color:'#58b9df'},data:rows.map(row=>+(duration?row.minutes:targets?row.targets:row.count).toFixed(1))}]}
})
