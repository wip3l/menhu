import { analyzeTrajectory, interpolateTrackPoint, trackRuns, type AnalyzedTrajectory } from './trajectoryAnalysisModel'
import { regionDistance } from './regionAnalysisGeometry'
import type { AirportFusionRecord } from '../mock/airportFlightData'

export type AirportSide = 'departure' | 'arrival'
// 复用轨迹分段和机动模型；仅从有机场依据的完整融合航迹提取周边35千米观测段。
export function extractAirportLeg(record: AirportFusionRecord, side: AirportSide, center: [number, number]): AnalyzedTrajectory | null {
  if (!record.complete || !record[side] || !record.fusionTrack || trackRuns(record.fusionTrack.points).length !== 1) return null
  const source = record.fusionTrack.points, reverse = side === 'arrival'
  const ordered = reverse ? [...source].reverse() : source
  if (regionDistance(ordered[0].position, center) > 8) return null
  const points = [ordered[0]]
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i - 1], b = ordered[i]
    if (regionDistance(b.position, center) <= 35) { points.push(b); continue }
    let low = 0, high = 1
    for (let j = 0; j < 30; j++) { const mid = (low + high) / 2, p = interpolateTrackPoint(a, b, a.hour + (b.hour - a.hour) * mid); if (regionDistance(p.position, center) < 35) low = mid; else high = mid }
    points.push(interpolateTrackPoint(a, b, a.hour + (b.hour - a.hour) * (low + high) / 2)); break
  }
  if (points.length < 3 || regionDistance(points[points.length - 1].position, center) < 34.9) return null
  if (reverse) points.reverse()
  return analyzeTrajectory({ ...record.fusionTrack, id: `${record.fusionId}:${side}`, points })
}
