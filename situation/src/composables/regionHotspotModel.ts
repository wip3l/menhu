import type { RegionSession } from './regionAnalysisGeometry'
import type { ActivityBounds } from '../stores/activityAnalysisStore'

export type HeatMetric = 'frequency' | 'duration' | 'targets'
export type HeatVisit = { sessionId: string; targetId: string; start: number; end: number; minutes: number }
export type RegionHeatCell = { key: string; x: number; y: number; center: [number, number]; bounds: ActivityBounds; visits: HeatVisit[]; sessionIds: string[]; targetIds: string[]; minutes: number; value: number }
export type RegionHotspot = { id: string; name: string; cells: RegionHeatCell[]; rings: [number, number][][]; center: [number, number]; area: number; value: number; sessionIds: string[]; targetIds: string[]; minutes: number; first: number; last: number; visits: HeatVisit[] }
const longitudeKm = 111.32 * Math.cos(34 * Math.PI / 180), latitudeKm = 110.57
const project = (p: [number, number], size: number) => [p[0] * longitudeKm / size, p[1] * latitudeKm / size] as [number, number]
const unproject = (p: [number, number], size: number) => [p[0] * size / longitudeKm, p[1] * size / latitudeKm] as [number, number]
export const heatMetricName = (metric: string) => metric === 'duration' ? '累计停留' : metric === 'targets' ? '目标数量' : '活动频次'
export const heatMetricUnit = (metric: string) => metric === 'duration' ? '分钟' : metric === 'targets' ? '个' : '次'

export function buildRegionHeatCells(sessions: RegionSession[], size: number, metric: HeatMetric, bounds?: ActivityBounds | null): RegionHeatCell[] {
  if (!Number.isFinite(size) || size <= 0) return []
  const cells = new Map<string, RegionHeatCell>()
  const add = (session: RegionSession, x: number, y: number, start: number, end: number) => {
    const key = `${x}:${y}`
    let cell = cells.get(key)
    if (!cell) {
      const sw = unproject([x,y],size), ne = unproject([x+1,y+1],size)
      const cellBounds = { west: Math.max(sw[0], bounds?.west ?? -180), south: Math.max(sw[1], bounds?.south ?? -90), east: Math.min(ne[0], bounds?.east ?? 180), north: Math.min(ne[1], bounds?.north ?? 90) }
      if (cellBounds.west >= cellBounds.east || cellBounds.south >= cellBounds.north) return
      cell = { key, x,y, center: [(cellBounds.west+cellBounds.east)/2,(cellBounds.south+cellBounds.north)/2], bounds: cellBounds, visits: [], sessionIds: [], targetIds: [], minutes: 0, value: 0 }; cells.set(key,cell)
    }
    const minutes = Math.max(0,(end-start)*60)
    cell.visits.push({ sessionId: session.id, targetId: session.targetId, start, end, minutes })
    cell.minutes += minutes
    if (!cell.sessionIds.includes(session.id)) cell.sessionIds.push(session.id)
    if (!cell.targetIds.includes(session.targetId)) cell.targetIds.push(session.targetId)
  }
  sessions.forEach(session => session.visibleRuns.forEach(run => {
    if (run.length === 1) { const p = project(run[0].position,size); add(session,Math.floor(p[0]),Math.floor(p[1]),run[0].hour,run[0].hour) }
    run.slice(1).forEach((b,i) => {
      const a = run[i]
      if (b.hour <= a.hour) return
      const pa = project(a.position,size), pb = project(b.position,size), cuts = [0,1]
      // 按航段穿越网格的真实比例拆分时长，采样点加密不改变频次和停留总量。
      for (const axis of [0,1]) if (Math.abs(pb[axis]-pa[axis]) > 1e-10) {
        for (let grid = Math.floor(Math.min(pa[axis],pb[axis]))+1; grid < Math.max(pa[axis],pb[axis]); grid++) {
          const ratio = (grid-pa[axis])/(pb[axis]-pa[axis]); if (ratio > 1e-9 && ratio < 1-1e-9) cuts.push(ratio)
        }
      }
      const sorted = [...new Set(cuts)].sort((a,b)=>a-b)
      sorted.slice(1).forEach((end,i) => { const start=sorted[i], middle=(start+end)/2; add(session,Math.floor(pa[0]+(pb[0]-pa[0])*middle),Math.floor(pa[1]+(pb[1]-pa[1])*middle),a.hour+(b.hour-a.hour)*start,a.hour+(b.hour-a.hour)*end) })
    })
  }))
  return [...cells.values()].map(cell => ({ ...cell, value: metric === 'duration' ? cell.minutes : metric === 'targets' ? cell.targetIds.length : cell.sessionIds.length })).filter(cell => cell.value > 0)
}

function cellContours(cells: RegionHeatCell[], size: number, bounds?: ActivityBounds | null): [number, number][][] {
  const edges = new Map<string, { a: [number,number]; b: [number,number] }>()
  cells.forEach(cell => {
    const points: [number,number][] = [[cell.x,cell.y],[cell.x+1,cell.y],[cell.x+1,cell.y+1],[cell.x,cell.y+1]]
    points.forEach((a,i) => { const b=points[(i+1)%4], key=`${a.join(',')}>${b.join(',')}`, reverse=`${b.join(',')}>${a.join(',')}`; if (edges.has(reverse)) edges.delete(reverse); else edges.set(key,{a,b}) })
  })
  const outgoing = new Map<string, string[]>()
  edges.forEach((edge,key) => outgoing.set(edge.a.join(','),[...(outgoing.get(edge.a.join(',')) ?? []),key]))
  const rings: [number,number][][] = []
  while (edges.size) {
    const first = edges.values().next().value!, ring: [number,number][] = [first.a]
    let current=first.a, limit=edges.size+1
    while(limit--) {
      const candidates=(outgoing.get(current.join(',')) ?? []).filter(key=>edges.has(key))
      const previous=ring.length>1?ring[ring.length-2]:null
      // 边界在角点相接时优先左转，保留孔洞，不把外环和内环拼接成自交轮廓。
      const turn=(key:string)=>{const edge=edges.get(key)!;if(!previous)return 0;const dx=current[0]-previous[0],dy=current[1]-previous[1],nx=edge.b[0]-current[0],ny=edge.b[1]-current[1];return Math.atan2(dx*ny-dy*nx,dx*nx+dy*ny)}
      const next=candidates.sort((a,b)=>turn(b)-turn(a))[0]
      if (!next) break
      const edge=edges.get(next)!; edges.delete(next); current=edge.b
      if (current[0]===ring[0][0] && current[1]===ring[0][1]) break
      ring.push(current)
    }
    if (ring.length>=3) rings.push(ring.map(p => {
      const result=unproject(p,size)
      return [Math.max(bounds?.west ?? -180,Math.min(bounds?.east ?? 180,result[0])),Math.max(bounds?.south ?? -90,Math.min(bounds?.north ?? 90,result[1]))]
    }))
  }
  const area=(ring:[number,number][])=>ring.reduce((sum,p,i)=>sum+p[0]*ring[(i+1)%ring.length][1]-ring[(i+1)%ring.length][0]*p[1],0)/2
  return rings.sort((a,b)=>Math.abs(area(b))-Math.abs(area(a)))
}

export function buildRegionHotspots(cells: RegionHeatCell[], size: number, threshold: number, bounds?: ActivityBounds | null): RegionHotspot[] {
  const maximum=Math.max(0,...cells.map(cell=>cell.value)), remaining=new Map(cells.filter(cell=>cell.value>=maximum*threshold && cell.sessionIds.length>=2).map(cell=>[cell.key,cell]))
  const groups: RegionHeatCell[][]=[]
  while(remaining.size) {
    const seed=remaining.values().next().value!, group=[seed]; remaining.delete(seed.key)
    for(let i=0;i<group.length;i++) for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) { const key=`${group[i].x+dx}:${group[i].y+dy}`, next=remaining.get(key); if(next) {remaining.delete(key);group.push(next)} }
    groups.push(group)
  }
  return groups.map(group => {
    const visits=group.flatMap(cell=>cell.visits), sessionIds=[...new Set(visits.map(v=>v.sessionId))], targetIds=[...new Set(visits.map(v=>v.targetId))]
    const area=group.reduce((sum,c)=>sum+(c.bounds.east-c.bounds.west)*longitudeKm*(c.bounds.north-c.bounds.south)*latitudeKm,0)
    return { id: `${size}:${group.map(c=>c.key).sort().join('|')}`, name:'', cells:group, rings:cellContours(group,size,bounds), center:group.reduce<[number,number]>((p,c)=>[p[0]+c.center[0]/group.length,p[1]+c.center[1]/group.length],[0,0]), area, value:Math.max(...group.map(c=>c.value)), sessionIds,targetIds,minutes:visits.reduce((sum,v)=>sum+v.minutes,0),first:Math.min(...visits.map(v=>v.start)),last:Math.max(...visits.map(v=>v.end)),visits }
  }).sort((a,b)=>b.value-a.value || b.sessionIds.length-a.sessionIds.length).map((hotspot,i)=>({...hotspot,name:`热点${String(i+1).padStart(2,'0')}`}))
}

export function hotspotDaily(visits: HeatVisit[], dateKey: (hour: number)=>string) {
  const days=new Map<string,{ name:string; ids:Set<string>; targets:Set<string>; minutes:number; first:number }>()
  visits.forEach(visit=>{
    if(visit.end===visit.start) { const key=dateKey(visit.start), day=days.get(key) ?? {name:key,ids:new Set<string>(),targets:new Set<string>(),minutes:0,first:visit.start};day.ids.add(visit.sessionId);day.targets.add(visit.targetId);days.set(key,day) }
    for(let start=visit.start;start<visit.end-1e-9;) {
      const end=Math.min(visit.end,Math.floor(start+1e-9)+1), key=dateKey(start), day=days.get(key) ?? {name:key,ids:new Set<string>(),targets:new Set<string>(),minutes:0,first:start}
      day.ids.add(visit.sessionId);day.targets.add(visit.targetId);day.minutes+=(end-start)*60;days.set(key,day);start=end
    }
  })
  return [...days.values()].sort((a,b)=>a.first-b.first).map(day=>({name:day.name,count:day.ids.size,targets:day.targets.size,minutes:day.minutes}))
}

export function heatVisitIntervals(visits: HeatVisit[], targetId: string, start: number, end: number) {
  const intervals=visits.filter(v=>v.targetId===targetId && v.start<end && v.end>start).map(v=>({start:Math.max(start,v.start),end:Math.min(end,v.end)})).sort((a,b)=>a.start-b.start)
  const merged: {start:number;end:number}[]=[]
  intervals.forEach(interval=>{const previous=merged[merged.length-1];if(previous && interval.start<=previous.end+1e-8)previous.end=Math.max(previous.end,interval.end);else merged.push({...interval})})
  return merged
}
