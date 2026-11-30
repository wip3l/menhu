import type { CommunicationRecord } from '../mock/communicationAnalysisData'
import { clipRegionSession } from './regionAnalysisGeometry'
import type { ActivityBounds } from '../stores/activityAnalysisStore'

export function communicationSpatialRuns(record: CommunicationRecord, bounds: ActivityBounds, start: number, end: number) {
  if (!record.points.length) return []
  return clipRegionSession({ id: record.id, targetId: record.targetId, region: record.region, source: record.source,
    start: record.start, end: record.end, points: record.points }, bounds, start, end)?.visibleRuns.filter(run => run.length > 1) ?? []
}
