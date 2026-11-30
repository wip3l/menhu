import type { ActivitySession } from '../mock/timeAnalysisData'
import type { ActivityBounds } from '../stores/activityAnalysisStore'

type Point = ActivitySession['points'][number]
export type RegionSession = ActivitySession & {
  visibleStart: number
  visibleEnd: number
  visiblePoints: Point[]
  visibleRuns: Point[][]
  observedHours: number
  entryObserved: boolean
  exitObserved: boolean
  crossings: { kind: 'entry' | 'exit'; point: Point }[]
}
export function regionDistance(a: [number, number], b: [number, number]) {
  const latitude = (a[1] + b[1]) * Math.PI / 360
  return Math.hypot((b[0] - a[0]) * 111.32 * Math.cos(latitude), (b[1] - a[1]) * 110.57)
}

export function clipRegionToCells(session: RegionSession, cells: ActivityBounds[]): RegionSession | null {
  if (!cells.length) return session
  const parts = session.visibleRuns.flatMap(run => cells.flatMap(bounds => {
    const clipped = clipRegionSession({ ...session, points: run }, bounds, session.visibleStart, session.visibleEnd)
    return clipped?.visibleRuns ?? []
  })).sort((a,b) => a[0].hour-b[0].hour)
  const runs: Point[][] = []
  parts.forEach(part => {
    const prior = runs[runs.length-1], end = prior?.[prior.length-1]
    if (end && Math.abs(end.hour-part[0].hour)<1e-7 && regionDistance(end.position,part[0].position)<.001) prior.push(...part.slice(1))
    else if (!end || part[part.length-1].hour > end.hour+1e-7) runs.push(part)
  })
  if (!runs.length) return null
  const crossings: RegionSession['crossings'] = []
  runs.forEach(run => {
    const first=run[0],last=run[run.length-1]
    if (session.visibleRuns.some(source => first.hour > source[0].hour+1e-7 && first.hour < source[source.length-1].hour-1e-7)) crossings.push({ kind:'entry',point:first })
    if (session.visibleRuns.some(source => last.hour > source[0].hour+1e-7 && last.hour < source[source.length-1].hour-1e-7)) crossings.push({ kind:'exit',point:last })
  })
  session.crossings.forEach(c => { if (runs.some(run => run.some(p => Math.abs(p.hour-c.point.hour)<1e-7)) && !crossings.some(p=>p.kind===c.kind && Math.abs(p.point.hour-c.point.hour)<1e-7)) crossings.push(c) })
  const visiblePoints=runs.flat()
  return { ...session, visibleRuns:runs,visiblePoints,visibleStart:visiblePoints[0].hour,visibleEnd:visiblePoints[visiblePoints.length-1].hour,observedHours:runs.reduce((sum,run)=>sum+run[run.length-1].hour-run[0].hour,0),crossings,entryObserved:crossings.some(c=>c.kind==='entry'),exitObserved:crossings.some(c=>c.kind==='exit') }
}
export function regionHeading(a: [number, number], b: [number, number]) {
  return (Math.atan2((b[0] - a[0]) * Math.cos((a[1] + b[1]) * Math.PI / 360), b[1] - a[1]) * 180 / Math.PI + 360) % 360
}
export function regionDirection(a: [number, number], b: [number, number]) {
  if (regionDistance(a, b) < .001) return '未知'
  return ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][Math.round(regionHeading(a, b) / 45) % 8]
}
const interpolate = (a: Point, b: Point, ratio: number): Point => ({ hour: a.hour + (b.hour - a.hour) * ratio, position: [a.position[0] + (b.position[0] - a.position[0]) * ratio, a.position[1] + (b.position[1] - a.position[1]) * ratio] })
const inside = (p: Point, bounds: ActivityBounds) => p.position[0] >= bounds.west && p.position[0] <= bounds.east && p.position[1] >= bounds.south && p.position[1] <= bounds.north

// 只在同一活动记录的相邻观测点之间插值，不连接不同记录或观测空窗。
export function clipRegionSession(session: ActivitySession, bounds: ActivityBounds, start: number, end: number): RegionSession | null {
  const runs: Point[][] = []
  let entryObserved = false
  let exitObserved = false
  const crossings: RegionSession['crossings'] = []
  for (let i = 1; i < session.points.length; i++) {
    const a = session.points[i - 1], b = session.points[i]
    const duration = b.hour - a.hour
    if (duration <= 0 || b.hour <= start || a.hour >= end) continue
    let low = Math.max(0, (start - a.hour) / duration), high = Math.min(1, (end - a.hour) / duration)
    const dx = b.position[0] - a.position[0], dy = b.position[1] - a.position[1]
    const constraints = [[-dx, a.position[0] - bounds.west], [dx, bounds.east - a.position[0]], [-dy, a.position[1] - bounds.south], [dy, bounds.north - a.position[1]]]
    let valid = true
    for (const [p, q] of constraints) {
      if (p === 0) { if (q < 0) valid = false; continue }
      if (p < 0) low = Math.max(low, q / p)
      else high = Math.min(high, q / p)
    }
    if (!valid || high <= low) continue
    const first = interpolate(a, b, low), last = interpolate(a, b, high)
    if (!inside(a, bounds) && first.hour > start && low > 0) { entryObserved = true; crossings.push({ kind: 'entry', point: first }) }
    if (!inside(b, bounds) && last.hour < end && high < 1) { exitObserved = true; crossings.push({ kind: 'exit', point: last }) }
    const run = runs[runs.length - 1]
    const previous = run?.[run.length - 1]
    if (previous && Math.abs(previous.hour - first.hour) < 1e-7 && regionDistance(previous.position, first.position) < .001) run.push(last)
    else runs.push([first, last])
  }
  if (!runs.length) {
    const single = session.points.find((point) => point.hour >= start && point.hour <= end && inside(point, bounds))
    if (!single) return null
    runs.push([single])
  }
  const visiblePoints = runs.flat()
  return { ...session, visiblePoints, visibleRuns: runs, visibleStart: visiblePoints[0].hour, visibleEnd: visiblePoints[visiblePoints.length - 1].hour, observedHours: runs.reduce((total, run) => total + run[run.length - 1].hour - run[0].hour, 0), entryObserved, exitObserved, crossings }
}
