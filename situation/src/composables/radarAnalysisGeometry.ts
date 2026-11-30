import { radarObservationTrack, type RadarStateRecord } from '../mock/radarAnalysisData'
import { clipRegionSession } from './regionAnalysisGeometry'
import type { ActivityBounds } from '../stores/activityAnalysisStore'

export function radarSpatialRuns(record: RadarStateRecord, bounds: ActivityBounds, start: number, end: number) {
  if (!record.located) return []
  const points = radarObservationTrack.filter(p => p.targetId === record.targetId && p.hour >= record.observedStart && p.hour <= record.observedEnd)
  // 只在同一个连续观测段内裁剪，不通过未观测区间连接位置。
  const segments = [...new Set(points.map(p => p.segment))]
  return segments.flatMap(segment => clipRegionSession({ id: record.id, targetId: record.targetId, region: record.region, source: record.source, start: record.start, end: record.end, points: points.filter(p => p.segment === segment) }, bounds, start, end)?.visibleRuns.filter(run => run.length > 1) ?? [])
}
