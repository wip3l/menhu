import { chineseMapLabels, chineseMapRoads, type ChineseMapLabel, type ChineseMapLabelLevel } from '../mock/chineseMapReferenceData'

type BoundaryGeometry = {
  type: 'LineString' | 'MultiLineString'
  coordinates: number[][] | number[][][]
}

type BoundaryFeature = {
  geometry: BoundaryGeometry
  properties: { FEATURECLA?: string }
}

type BoundaryCollection = { features: BoundaryFeature[] }

const labelStyles: Record<ChineseMapLabelLevel, { fontSize: number; fillColor: string; strokeColor: string; strokeWidth: number; fontWeight: string }> = {
  国家: { fontSize: 14, fillColor: '#f0f5fa', strokeColor: '#102130', strokeWidth: 3, fontWeight: '700' },
  地区: { fontSize: 13, fillColor: '#d8e8f5', strokeColor: '#102130', strokeWidth: 3, fontWeight: '600' },
  城市: { fontSize: 12, fillColor: '#e8f2fa', strokeColor: '#102130', strokeWidth: 3, fontWeight: '600' },
  道路: { fontSize: 12, fillColor: '#8fd0ff', strokeColor: '#0b1a26', strokeWidth: 3, fontWeight: '600' }
}

function createLabelMarker(AMap: any, item: ChineseMapLabel) {
  const style = labelStyles[item.level]
  return new AMap.LabelMarker({
    name: item.name,
    position: item.position,
    zooms: item.zooms,
    opacity: 1,
    text: {
      content: item.name,
      direction: 'center',
      offset: [0, 0],
      style: {
        fontSize: style.fontSize,
        fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif',
        fontWeight: style.fontWeight,
        fillColor: style.fillColor,
        strokeColor: style.strokeColor,
        strokeWidth: style.strokeWidth,
        padding: [2, 3]
      }
    }
  })
}

function createTextMarker(AMap: any, item: ChineseMapLabel) {
  const style = labelStyles[item.level]
  return new AMap.Text({
    text: item.name,
    position: item.position,
    anchor: 'center',
    zooms: item.zooms,
    zIndex: 12,
    style: {
      color: style.fillColor,
      'font-size': `${style.fontSize}px`,
      'font-family': 'Microsoft YaHei, PingFang SC, sans-serif',
      'font-weight': style.fontWeight,
      'text-shadow': `-${style.strokeWidth}px 0 ${style.strokeColor}, 0 ${style.strokeWidth}px ${style.strokeColor}, ${style.strokeWidth}px 0 ${style.strokeColor}, 0 -${style.strokeWidth}px ${style.strokeColor}`,
      'white-space': 'nowrap',
      padding: '0',
      border: '0',
      background: 'transparent'
    }
  })
}

export function createChineseMapReferenceLayers(AMap: any, map: any) {
  let disposed = false
  let worldBoundaryLayer: any = null
  let labelsLayer: any = null
  const fallbackLabels: any[] = []
  const roadLines: any[] = []
  const roadLabels: any[] = []
  const countryBorders: any[] = []
  const boundaryRequest = new AbortController()

  const attachWorldBoundary = () => {
    if (disposed || worldBoundaryLayer || !AMap.DistrictLayer?.World) return
    worldBoundaryLayer = new AMap.DistrictLayer.World({
      zIndex: 4,
      styles: {
        'nation-stroke': '#60aee8',
        'coastline-stroke': 'rgba(122, 193, 242, 0.72)',
        'province-stroke': 'rgba(86, 156, 207, 0.42)',
        fill: 'rgba(0, 0, 0, 0)'
      }
    })
    worldBoundaryLayer.setMap(map)
  }

  attachWorldBoundary()
  if (!worldBoundaryLayer && AMap.plugin) AMap.plugin(['AMap.DistrictLayer'], attachWorldBoundary)

  const mapDataBase = import.meta.env.BASE_URL === './' ? '../' : import.meta.env.BASE_URL
  void fetch(`${mapDataBase}map-data/ne_50m_admin_0_boundary_lines_land.geojson`, { signal: boundaryRequest.signal })
    .then((response) => {
      if (!response.ok) throw new Error(`Country boundaries: ${response.status}`)
      return response.json() as Promise<BoundaryCollection>
    })
    .then(({ features }) => {
      if (disposed) return
      features.forEach(({ geometry, properties }) => {
        const paths = geometry.type === 'LineString'
          ? [geometry.coordinates as number[][]]
          : geometry.type === 'MultiLineString' ? geometry.coordinates as number[][][] : []
        const verified = properties.FEATURECLA === 'International boundary (verify)'
        paths.forEach((path) => {
          if (path.length < 2) return
          const line = new AMap.Polyline({
            path,
            strokeColor: verified ? '#d7ecf8' : '#f2c477',
            strokeWeight: verified ? 2 : 1.5,
            strokeOpacity: verified ? 0.88 : 0.82,
            strokeStyle: verified ? 'solid' : 'dashed',
            isOutline: true,
            outlineColor: 'rgba(5, 18, 29, 0.8)',
            borderWeight: 1,
            lineJoin: 'round',
            lineCap: 'round',
            zIndex: 8
          })
          line.setMap(map)
          countryBorders.push(line)
        })
      })
    })
    .catch((error) => {
      if (!boundaryRequest.signal.aborted) console.warn('Country boundaries could not be loaded', error)
    })

  if (AMap.LabelsLayer && AMap.LabelMarker) {
    labelsLayer = new AMap.LabelsLayer({ zIndex: 12, collision: true, allowCollision: false })
    labelsLayer.add(chineseMapLabels.map((item) => createLabelMarker(AMap, item)))
    labelsLayer.setMap(map)
  } else if (AMap.Text) {
    chineseMapLabels.forEach((item) => {
      const marker = createTextMarker(AMap, item)
      marker.setMap(map)
      fallbackLabels.push(marker)
    })
  }

  chineseMapRoads.forEach((road) => {
    const line = new AMap.Polyline({
      path: road.path,
      strokeColor: '#4da8e8',
      strokeWeight: road.zooms[0] >= 10 ? 2 : 2.5,
      strokeOpacity: 0.72,
      isOutline: true,
      outlineColor: 'rgba(7, 19, 29, 0.82)',
      borderWeight: 1,
      lineJoin: 'round',
      lineCap: 'round',
      zIndex: 7
    })
    line.setMap(map)
    roadLines.push(line)
    const label = createTextMarker(AMap, { id: `${road.id}-label`, name: road.name, position: road.labelPosition, level: '道路', zooms: road.zooms })
    label.setMap(map)
    roadLabels.push(label)
  })

  const syncRoadVisibility = () => {
    const zoom = Math.round(Number(map.getZoom()) || 3)
    chineseMapRoads.forEach((road, index) => {
      const visible = zoom >= road.zooms[0] && zoom <= road.zooms[1]
      if (visible) {
        roadLines[index]?.show()
        roadLabels[index]?.show()
      } else {
        roadLines[index]?.hide()
        roadLabels[index]?.hide()
      }
    })
  }

  syncRoadVisibility()
  map.on('zoomchange', syncRoadVisibility)

  return {
    destroy() {
      disposed = true
      boundaryRequest.abort()
      map.off('zoomchange', syncRoadVisibility)
      if (worldBoundaryLayer) map.remove(worldBoundaryLayer)
      countryBorders.forEach((line) => map.remove(line))
      if (labelsLayer) map.remove(labelsLayer)
      fallbackLabels.forEach((marker) => map.remove(marker))
      roadLines.forEach((line) => map.remove(line))
      roadLabels.forEach((label) => map.remove(label))
    }
  }
}
