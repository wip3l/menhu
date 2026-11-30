import type { MapAnnotationMarker, MapRegion, MapRoute, RegionPoint } from './annotation'
import type { LayerFilterGroup } from './layerFilter'

export interface SnapshotDrawing {
  kind: 'polygon' | 'polyline' | 'circle' | 'marker'
  path?: RegionPoint[]
  center?: RegionPoint
  radius?: number
}

export interface SnapshotMapState {
  center: RegionPoint
  zoom: number
  bounds: { west: number; south: number; east: number; north: number }
  layerVisibility: Record<string, boolean>
  layerFilters: Record<string, LayerFilterGroup>
  regions: MapRegion[]
  routes: MapRoute[]
  markers: MapAnnotationMarker[]
  drawings: SnapshotDrawing[]
  timelineEntityIds: string[]
  timelineShipIds: string[]
  timelineProgress: number
  mapType: string
  mapDimension: string
  heatmapEnabled: boolean
}

export interface MapSnapshot {
  id: string
  name: string
  description: string
  savedAt: string
  imageUrl: string
  state: SnapshotMapState
}
