import type { TargetCoordinate } from '../types/entity'
import type { ActivityBounds } from '../stores/activityAnalysisStore'
import { regionDistance, regionHeading, clipRegionSession } from './regionAnalysisGeometry'

export type TrackPoint = { hour: number; position: TargetCoordinate; altitude: number | null; speed: number | null; heading: number | null; breakBefore?: boolean; interpolated?: boolean }
export type RawTrajectory = { id: string; targetId: string; region: string; source: string; points: TrackPoint[] }
export type MotionSegment = { id: string; state: string; start: TrackPoint; end: TrackPoint; points: TrackPoint[]; distance: number; altitude: NumberRange; speed: NumberRange; turn: number; climbRate: number | null; acceleration: number | null; turnRate: NumberRange; turnRadius: NumberRange; basis: string }
export type NumberRange = { min: number | null; max: number | null; average: number | null }
export type MotionChange = { id: string; name: string; point: TrackPoint; before: string; after: string; basis: string; segmentId: string; deltaAltitude: number | null; deltaSpeed: number | null; deltaHeading: number | null }
export type AnalyzedTrajectory = RawTrajectory & { start: number; end: number; runs: TrackPoint[][]; segments: MotionSegment[]; changes: MotionChange[]; distance: number; observedHours: number; completeness: number; altitude: NumberRange; speed: NumberRange; direction: number | null; gaps: { before: TrackPoint; after: TrackPoint }[]; loiters: { start: TrackPoint; end: TrackPoint; circles: number }[] }
export const angularDifference = (a: number, b: number) => ((b - a + 540) % 360) - 180
export const meanRange = (values: (number | null)[]): NumberRange => { const valid = values.filter((v): v is number => v !== null && Number.isFinite(v)); return { min: valid.length ? Math.min(...valid) : null, max: valid.length ? Math.max(...valid) : null, average: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null } }
export function headingRange(values: (number | null)[]) { const result = meanRange(values), valid = values.filter((v): v is number => v !== null); const x = valid.reduce((s, v) => s + Math.cos(v * Math.PI / 180), 0), y = valid.reduce((s, v) => s + Math.sin(v * Math.PI / 180), 0); result.average = valid.length && Math.hypot(x, y) > .01 ? (Math.atan2(y, x) * 180 / Math.PI + 360) % 360 : null; return result }
export function trackRuns(points: TrackPoint[]) { const runs: TrackPoint[][] = []; points.forEach((point) => { if (!runs.length || point.breakBefore) runs.push([point]); else runs[runs.length - 1].push(point) }); return runs }
export function interpolateTrackPoint(a: TrackPoint, b: TrackPoint, hour: number): TrackPoint {
  const t = (hour - a.hour) / (b.hour - a.hour)
  const lerp = (x: number | null, y: number | null) => x === null || y === null ? null : x + (y - x) * t
  return { hour, position: [a.position[0] + (b.position[0] - a.position[0]) * t, a.position[1] + (b.position[1] - a.position[1]) * t], altitude: lerp(a.altitude, b.altitude), speed: lerp(a.speed, b.speed), heading: a.heading === null || b.heading === null ? null : (a.heading + angularDifference(a.heading, b.heading) * t + 360) % 360, interpolated: true }
}
export function clipTrajectoryTime(raw: RawTrajectory, start: number, end: number): RawTrajectory | null {
  const clipped: TrackPoint[] = []
  trackRuns(raw.points).forEach((run) => {
    const part: TrackPoint[] = []
    for (let i = 0; i < run.length; i++) {
      const p = run[i], previous = run[i - 1]
      if (previous && previous.hour < start && p.hour > start) part.push(interpolateTrackPoint(previous, p, start))
      if (p.hour >= start && p.hour <= end) part.push({ ...p })
      if (previous && previous.hour < end && p.hour > end) part.push(interpolateTrackPoint(previous, p, end))
    }
    if (part.length) { part[0].breakBefore = clipped.length > 0; clipped.push(...part) }
  })
  return clipped.length ? { ...raw, points: clipped } : null
}
export function trajectoryIntersects(raw: RawTrajectory, bounds: ActivityBounds, start: number, end: number) {
  return trackRuns(raw.points).some((points) => Boolean(clipRegionSession({ ...raw, points, start: points[0].hour, end: points[points.length - 1].hour }, bounds, start, end)))
}
function motion(a: TrackPoint, b: TrackPoint) {
  const seconds = (b.hour - a.hour) * 3600
  const climbRate = a.altitude !== null && b.altitude !== null ? (b.altitude - a.altitude) / seconds : null
  const acceleration = a.speed !== null && b.speed !== null ? (b.speed - a.speed) / 3.6 / seconds : null
  const turn = a.heading !== null && b.heading !== null ? angularDifference(a.heading, b.heading) : 0
  const states: string[] = []
  if (climbRate !== null && climbRate > .8) states.push('爬升')
  if (climbRate !== null && climbRate < -.8) states.push('下降')
  if (acceleration !== null && acceleration > .04) states.push('加速')
  if (acceleration !== null && acceleration < -.04) states.push('减速')
  if (Math.abs(turn) > 12) states.push('转向')
  if (!states.length) states.push(a.speed === null || b.speed === null || a.heading === null || b.heading === null ? '状态不明确' : a.altitude === null ? '平稳移动' : '稳定飞行')
  const turnRate = seconds <= 120 && a.heading !== null && b.heading !== null ? Math.abs(turn) / seconds : null
  const turnRadius = turnRate !== null && turnRate > .02 && a.speed !== null && b.speed !== null ? (a.speed + b.speed) / 2 / 3.6 / (turnRate * Math.PI / 180) / 1000 : null
  return { state: states.join('·'), turn, climbRate, acceleration, turnRate, turnRadius }
}
export function analyzeTrajectory(raw: RawTrajectory): AnalyzedTrajectory {
  const runs = trackRuns(raw.points), segments: MotionSegment[] = [], changes: MotionChange[] = [], gaps: AnalyzedTrajectory['gaps'] = []
  runs.forEach((run, runIndex) => {
    if (runIndex) gaps.push({ before: runs[runIndex - 1][runs[runIndex - 1].length - 1], after: run[0] })
    let current: MotionSegment | undefined
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1], b = run[i], m = motion(a, b)
      if (!current || current.state !== m.state) {
        const previousState = current?.state ?? '首次观测'
        current = { id: `${raw.id}:段:${segments.length}`, state: m.state, start: a, end: b, points: [a, b], distance: regionDistance(a.position, b.position), altitude: meanRange([a.altitude, b.altitude]), speed: meanRange([a.speed, b.speed]), turn: Math.abs(m.turn), climbRate: m.climbRate, acceleration: m.acceleration, turnRate: meanRange([m.turnRate]), turnRadius: meanRange([m.turnRadius]), basis: `垂直速度${m.climbRate === null ? '未知' : `${m.climbRate.toFixed(1)}米/秒`}，加速度${m.acceleration === null ? '未知' : `${m.acceleration.toFixed(2)}米/秒²`}，航向差${Math.abs(m.turn).toFixed(1)}°` }
        segments.push(current)
        if (i > 1 && !['稳定飞行', '平稳移动', '状态不明确'].includes(m.state)) changes.push({ id: `${raw.id}:变化:${changes.length}`, name: m.state, point: a, before: previousState, after: m.state, basis: current.basis, segmentId: current.id, deltaAltitude: a.altitude !== null && b.altitude !== null ? b.altitude - a.altitude : null, deltaSpeed: a.speed !== null && b.speed !== null ? b.speed - a.speed : null, deltaHeading: a.heading !== null && b.heading !== null ? m.turn : null })
      } else {
        current.end = b; current.points.push(b); current.distance += regionDistance(a.position, b.position); current.turn += Math.abs(m.turn)
        current.altitude = meanRange(current.points.map((p) => p.altitude)); current.speed = meanRange(current.points.map((p) => p.speed))
        current.climbRate = current.start.altitude !== null && b.altitude !== null ? (b.altitude - current.start.altitude) / ((b.hour - current.start.hour) * 3600) : null
        current.acceleration = current.start.speed !== null && b.speed !== null ? (b.speed - current.start.speed) / 3.6 / ((b.hour - current.start.hour) * 3600) : null
        const moves = current.points.slice(1).map((p, i) => motion(current!.points[i], p))
        current.turnRate = meanRange(moves.map((m) => m.turnRate)); current.turnRadius = meanRange(moves.map((m) => m.turnRadius))
      }
    }
  })
  gaps.forEach((gap, index) => { changes.push({ id: `${raw.id}:中断:${index}`, name: '中断后恢复', point: gap.after, before: '观测中断', after: '恢复观测', basis: `空窗${((gap.after.hour - gap.before.hour) * 60).toFixed(1)}分钟，不连接中断轨迹`, segmentId: '', deltaAltitude: null, deltaSpeed: null, deltaHeading: null }) })
  const loiters: AnalyzedTrajectory['loiters'] = []
  runs.forEach((run) => {
    let first = 0, turn = 0
    for (let i = 1; i < run.length; i++) {
      if (run[i - 1].heading === null || run[i].heading === null) { first = i; turn = 0; continue }
      const delta = angularDifference(run[i - 1].heading!, run[i].heading!)
      if (turn * delta < 0) { first = i - 1; turn = 0 }
      turn += delta
      if (Math.abs(turn) >= 320 && regionDistance(run[first].position, run[i].position) < 6 && run[i].hour - run[first].hour > .02) {
        const previous = loiters[loiters.length - 1]
        if (previous && Math.abs(previous.end.hour - run[first].hour) < 1e-7) { previous.end = run[i]; previous.circles++ }
        else loiters.push({ start: run[first], end: run[i], circles: 1 })
        first = i; turn = 0
      }
    }
  })
  loiters.forEach((loiter, i) => {
    const basis = `同向累计转向达到320°，首末位置6千米内；支撑${loiter.circles}圈闭合轨迹`
    changes.push({ id: `${raw.id}:盘旋进入:${i}`, name: '进入盘旋候选', point: loiter.start, before: '区域运动', after: '盘旋候选', basis, segmentId: segments.find((s) => s.start.hour <= loiter.start.hour && s.end.hour >= loiter.start.hour)?.id ?? '', deltaAltitude: null, deltaSpeed: null, deltaHeading: null })
    changes.push({ id: `${raw.id}:盘旋离开:${i}`, name: '结束盘旋观测', point: loiter.end, before: '盘旋候选', after: '后续状态待观测', basis, segmentId: segments.find((s) => s.start.hour <= loiter.end.hour && s.end.hour >= loiter.end.hour)?.id ?? '', deltaAltitude: null, deltaSpeed: null, deltaHeading: null })
    segments.filter((s) => s.start.hour >= loiter.start.hour && s.end.hour <= loiter.end.hour).forEach((s) => { s.state += '·盘旋候选' })
  })
  const start = raw.points[0].hour, end = raw.points[raw.points.length - 1].hour
  const observedHours = runs.reduce((sum, run) => sum + run[run.length - 1].hour - run[0].hour, 0)
  return { ...raw, start, end, runs, segments, changes: changes.sort((a, b) => a.point.hour - b.point.hour), gaps, loiters, distance: segments.reduce((sum, segment) => sum + segment.distance, 0), observedHours, completeness: end > start ? observedHours / (end - start) * 100 : 0, altitude: meanRange(raw.points.map((p) => p.altitude)), speed: meanRange(raw.points.map((p) => p.speed)), direction: raw.points.length > 1 ? regionHeading(raw.points[0].position, raw.points[1].position) : null }
}

// 用相对观测时间对齐样本；空窗内保留空值，不跨中断插值。
export function resampleTrajectory(record: AnalyzedTrajectory, count = 17): (TrackPoint | null)[] {
  return Array.from({ length: count }, (_, i) => trackPointAtHour(record, record.start + (record.end - record.start) * i / (count - 1)))
}
export function trackPointAtHour(record: AnalyzedTrajectory, hour: number): TrackPoint | null {
    for (const run of record.runs) {
      const exact = run.find((p) => Math.abs(p.hour - hour) < 1e-7)
      if (exact) return exact
      for (let j = 1; j < run.length; j++) if (run[j - 1].hour < hour && run[j].hour > hour) return interpolateTrackPoint(run[j - 1], run[j], hour)
    }
    return null
}
export type RouteCandidate = { id: string; name: string; records: AnalyzedTrajectory[]; representative: AnalyzedTrajectory; points: (TrackPoint | null)[]; deviations: { id: string; distance: number }[]; type: string; basis: string }
export function clusterTrajectories(records: AnalyzedTrajectory[]): RouteCandidate[] {
  const clusters: RouteCandidate[] = []
  records.slice().sort((a, b) => a.id.localeCompare(b.id)).forEach((record) => {
    const sampled = resampleTrajectory(record)
    const compatible = clusters.find((cluster) => {
      const reference = cluster.representative
      if (Boolean(record.altitude.average) !== Boolean(reference.altitude.average) || record.gaps.length || reference.gaps.length) return false
      if (record.distance / Math.max(1, reference.distance) < .65 || record.distance / Math.max(1, reference.distance) > 1.55) return false
      if (regionDistance(record.points[0].position, reference.points[0].position) > 20 || regionDistance(record.points[record.points.length - 1].position, reference.points[reference.points.length - 1].position) > 20) return false
      if (record.direction !== null && reference.direction !== null && Math.abs(angularDifference(record.direction, reference.direction)) > 45) return false
      const pairs = sampled.flatMap((p, i) => p && cluster.points[i] ? [regionDistance(p.position, cluster.points[i]!.position)] : [])
      return pairs.length >= 13 && pairs.reduce((a, b) => a + b, 0) / pairs.length < 12
    })
    if (compatible) compatible.records.push(record)
    else {
      const closed = regionDistance(record.points[0].position, record.points[record.points.length - 1].position) < 8
      clusters.push({ id: `航线:${record.id}`, name: `${record.region.replace('观察区', '').replace('任务', '')}·${closed ? '往返' : '经过'}候选`, records: [record], representative: record, points: sampled, deviations: [], type: record.altitude.average ? closed ? '区域往返航线候选' : '未分类航线候选' : '地面机动路径候选', basis: '起止位置20千米内、方向差45°内、对齐路径平均差12千米内；未关联起降证据' })
    }
  })
  clusters.forEach((cluster) => { cluster.deviations = cluster.records.map((record) => { const sample = resampleTrajectory(record); const pairs = sample.flatMap((p, i) => p && cluster.points[i] ? [regionDistance(p.position, cluster.points[i]!.position)] : []); return { id: record.id, distance: pairs.length ? pairs.reduce((a, b) => a + b, 0) / pairs.length : 0 } }) })
  return clusters.sort((a, b) => b.records.length - a.records.length)
}
