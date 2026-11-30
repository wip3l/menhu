import type { TargetCoordinate } from '../types/entity'

export function interpolateTargetRoute(path: TargetCoordinate[], progress: number): TargetCoordinate {
  if (path.length < 2) return path[0] ?? [0, 0]
  const bounded = Math.max(0, Math.min(0.999999, progress))
  const scaled = bounded * (path.length - 1)
  const index = Math.min(path.length - 2, Math.floor(scaled))
  const ratio = scaled - index
  return [
    path[index][0] + (path[index + 1][0] - path[index][0]) * ratio,
    path[index][1] + (path[index + 1][1] - path[index][1]) * ratio
  ]
}

export function targetRouteHeading(path: TargetCoordinate[], progress: number, direction: 1 | -1) {
  const start = interpolateTargetRoute(path, progress)
  const end = interpolateTargetRoute(path, Math.max(0, Math.min(0.999999, progress + direction * 0.0005)))
  return (Math.atan2(end[0] - start[0], end[1] - start[1]) * 180 / Math.PI + 360) % 360
}
