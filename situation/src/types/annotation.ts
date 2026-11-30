export type RegionPoint = [number, number]

export interface MapRegion {
  id: string
  name: string
  visible: boolean
  path: RegionPoint[]
  holes?: RegionPoint[][]
  description?: string
}

export interface MapRoute {
  id: string
  name: string
  visible: boolean
  path: RegionPoint[]
}

export type MapMarkerType = '通用' | '泊位' | '锚地' | '港口' | '码头'

export interface MapAnnotationMarker {
  id: string
  name: string
  type: MapMarkerType
  visible: boolean
  position: RegionPoint
}
