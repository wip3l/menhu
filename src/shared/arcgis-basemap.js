const endpoint = 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile'
const token = import.meta.env.VITE_ARCGIS_IMAGERY_TOKEN?.trim()
const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : ''
const tileSize = 256
const maxLatitude = 85.05112878

export const imageryAttribution = '影像 © Esri 及数据提供方'
export const imageryCredits = 'Esri、Vantor、GeoEye、Earthstar Geographics、CNES/Airbus DS、USDA、USGS、AeroGRID、IGN 和 GIS 用户社区'

export function arcgisTileUrl(level, column, row) {
  return `${endpoint}/${level}/${row}/${column}${tokenQuery}`
}

export function createArcgisTileLayer(AMap, opacity = 1) {
  return new AMap.TileLayer({ tileUrl: arcgisTileUrl('[z]', '[x]', '[y]'), zooms: [3, 18], zIndex: 1, opacity })
}

export function projectMercator([longitude, latitude]) {
  const radians = Math.max(-maxLatitude, Math.min(maxLatitude, latitude)) * Math.PI / 180
  return [(longitude + 180) / 360, (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2]
}

export function unprojectMercator([x, y]) {
  return [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI]
}

export function visibleArcgisTiles([left, top, right, bottom], width, height) {
  const scaleX = width / (right - left)
  const scaleY = height / (bottom - top)
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY) || scaleX <= 0 || scaleY <= 0) return []
  const level = Math.max(0, Math.min(18, Math.round(Math.log2(Math.max(scaleX, scaleY) / tileSize))))
  const count = 2 ** level
  const firstRow = Math.max(0, Math.floor(top * count))
  const lastRow = Math.min(count - 1, Math.ceil(bottom * count) - 1)
  const firstColumn = Math.floor(left * count)
  const lastColumn = Math.ceil(right * count) - 1
  const tiles = []
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const wrappedColumn = ((column % count) + count) % count
      tiles.push({
        key: `${level}/${row}/${column}`,
        url: arcgisTileUrl(level, wrappedColumn, row),
        x: (column / count - left) * scaleX,
        y: (row / count - top) * scaleY,
        width: scaleX / count,
        height: scaleY / count,
      })
    }
  }
  return tiles
}
