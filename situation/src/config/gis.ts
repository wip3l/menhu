import { arcgisTileUrl, projectMercator, unprojectMercator } from '../../../src/shared/arcgis-basemap.js'

export interface ArcgisImageryTile {
  zoom: number
  x: number
  y: number
  url: string
  bounds: {
    west: number
    south: number
    east: number
    north: number
  }
}

export interface ArcgisImageryBounds {
  west: number
  south: number
  east: number
  north: number
}

export interface ArcgisImagerySelection {
  zoom: number
  imageUrl: string
  width: number
  height: number
  tileCount: number
  bounds: ArcgisImageryBounds
}

export interface ArcgisImagerySelectionProgress {
  stage: '规划瓦片' | '加载瓦片' | '拼接影像' | '输出影像'
  completed: number
  total: number
}

export interface ArcgisImagerySelectionOptions {
  signal?: AbortSignal
  onProgress?: (progress: ArcgisImagerySelectionProgress) => void
}

const tileSize = 256
const maxSelectionTiles = 36
const maxSelectionImageSide = 1024

function tileLatitude(y: number, zoom: number) {
  return unprojectMercator([0, y / 2 ** zoom])[1]
}

function longitudeToWorldPixel(longitude: number, zoom: number) {
  return projectMercator([longitude, 0])[0] * 2 ** zoom * tileSize
}

function latitudeToWorldPixel(latitude: number, zoom: number) {
  return projectMercator([0, latitude])[1] * 2 ** zoom * tileSize
}

function worldPixelToCoordinate(x: number, y: number, zoom: number) {
  const worldSize = 2 ** zoom * tileSize
  return unprojectMercator([x / worldSize, y / worldSize]) as [number, number]
}

function selectionGrid(bounds: ArcgisImageryBounds, zoom: number) {
  const worldTileCount = Math.pow(2, zoom)
  const westPixel = Math.max(0, longitudeToWorldPixel(bounds.west, zoom))
  const eastPixel = Math.min(worldTileCount * tileSize, longitudeToWorldPixel(bounds.east, zoom))
  const northPixel = Math.max(0, latitudeToWorldPixel(bounds.north, zoom))
  const southPixel = Math.min(worldTileCount * tileSize, latitudeToWorldPixel(bounds.south, zoom))
  const startX = Math.max(0, Math.floor(westPixel / tileSize))
  const endX = Math.min(worldTileCount - 1, Math.floor((eastPixel - 0.000001) / tileSize))
  const startY = Math.max(0, Math.floor(northPixel / tileSize))
  const endY = Math.min(worldTileCount - 1, Math.floor((southPixel - 0.000001) / tileSize))
  return {
    westPixel,
    eastPixel,
    northPixel,
    southPixel,
    startX,
    endX,
    startY,
    endY,
    tileCount: Math.max(0, endX - startX + 1) * Math.max(0, endY - startY + 1)
  }
}

function throwIfSelectionAborted(signal?: AbortSignal) {
  if (!signal?.aborted) return
  const error = new Error('目标识别已取消')
  error.name = 'AbortError'
  throw error
}

async function loadTileImage(url: string, signal?: AbortSignal) {
  throwIfSelectionAborted(signal)
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`GIS 瓦片加载失败：${response.status}`)
  const objectUrl = URL.createObjectURL(await response.blob())
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('GIS 瓦片图像解码失败'))
      image.src = objectUrl
    })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function getArcgisImageryTile(longitude: number, latitude: number, zoom: number): ArcgisImageryTile {
  const boundedZoom = Math.max(3, Math.min(18, Math.round(zoom)))
  const tileCount = Math.pow(2, boundedZoom)
  const [worldX, worldY] = projectMercator([longitude, latitude])
  const x = Math.max(0, Math.min(tileCount - 1, Math.floor(worldX * tileCount)))
  const y = Math.max(0, Math.min(tileCount - 1, Math.floor(worldY * tileCount)))
  const west = x / tileCount * 360 - 180
  const east = (x + 1) / tileCount * 360 - 180
  const north = tileLatitude(y, boundedZoom)
  const south = tileLatitude(y + 1, boundedZoom)
  return {
    zoom: boundedZoom,
    x,
    y,
    url: arcgisTileUrl(boundedZoom, x, y),
    bounds: { west, south, east, north }
  }
}

export async function createArcgisImagerySelection(bounds: ArcgisImageryBounds, zoom: number, options: ArcgisImagerySelectionOptions = {}): Promise<ArcgisImagerySelection> {
  throwIfSelectionAborted(options.signal)
  let selectedZoom = Math.max(3, Math.min(18, Math.round(zoom)))
  let grid = selectionGrid(bounds, selectedZoom)
  while (grid.tileCount > maxSelectionTiles && selectedZoom > 3) {
    selectedZoom -= 1
    grid = selectionGrid(bounds, selectedZoom)
  }
  if (grid.tileCount < 1 || grid.eastPixel <= grid.westPixel || grid.southPixel <= grid.northPixel) throw new Error('框选区域无有效 GIS 影像')
  options.onProgress?.({ stage: '规划瓦片', completed: 0, total: grid.tileCount })

  const sourceWidth = Math.max(1, Math.ceil(grid.eastPixel - grid.westPixel))
  const sourceHeight = Math.max(1, Math.ceil(grid.southPixel - grid.northPixel))
  const sourceCanvas = document.createElement('canvas')
  sourceCanvas.width = sourceWidth
  sourceCanvas.height = sourceHeight
  const sourceContext = sourceCanvas.getContext('2d')
  if (!sourceContext) throw new Error('无法创建 GIS 影像画布')

  const tileRequests: Array<Promise<{ image: HTMLImageElement; x: number; y: number }>> = []
  let loadedTileCount = 0
  for (let y = grid.startY; y <= grid.endY; y += 1) {
    for (let x = grid.startX; x <= grid.endX; x += 1) {
      tileRequests.push(loadTileImage(arcgisTileUrl(selectedZoom, x, y), options.signal).then((image) => {
        loadedTileCount += 1
        options.onProgress?.({ stage: '加载瓦片', completed: loadedTileCount, total: grid.tileCount })
        return { image, x, y }
      }))
    }
  }
  const tiles = await Promise.all(tileRequests)
  throwIfSelectionAborted(options.signal)
  options.onProgress?.({ stage: '拼接影像', completed: grid.tileCount, total: grid.tileCount })
  tiles.forEach(({ image, x, y }) => {
    sourceContext.drawImage(image, x * tileSize - grid.westPixel, y * tileSize - grid.northPixel, tileSize, tileSize)
  })

  const scale = Math.min(1, maxSelectionImageSide / Math.max(sourceWidth, sourceHeight))
  const width = Math.max(1, Math.round(sourceWidth * scale))
  const height = Math.max(1, Math.round(sourceHeight * scale))
  const outputCanvas = document.createElement('canvas')
  outputCanvas.width = width
  outputCanvas.height = height
  const outputContext = outputCanvas.getContext('2d')
  if (!outputContext) throw new Error('无法输出 GIS 框选影像')
  outputContext.imageSmoothingEnabled = true
  outputContext.imageSmoothingQuality = 'high'
  outputContext.drawImage(sourceCanvas, 0, 0, width, height)
  throwIfSelectionAborted(options.signal)
  options.onProgress?.({ stage: '输出影像', completed: grid.tileCount, total: grid.tileCount })

  return {
    zoom: selectedZoom,
    imageUrl: outputCanvas.toDataURL('image/jpeg', 0.76),
    width,
    height,
    tileCount: grid.tileCount,
    bounds: { ...bounds }
  }
}

export function selectionPointToCoordinate(selection: Pick<ArcgisImagerySelection, 'bounds' | 'zoom'>, x: number, y: number) {
  const westPixel = longitudeToWorldPixel(selection.bounds.west, selection.zoom)
  const eastPixel = longitudeToWorldPixel(selection.bounds.east, selection.zoom)
  const northPixel = latitudeToWorldPixel(selection.bounds.north, selection.zoom)
  const southPixel = latitudeToWorldPixel(selection.bounds.south, selection.zoom)
  const normalizedX = Math.max(0, Math.min(1, x))
  const normalizedY = Math.max(0, Math.min(1, y))
  return worldPixelToCoordinate(
    westPixel + (eastPixel - westPixel) * normalizedX,
    northPixel + (southPixel - northPixel) * normalizedY,
    selection.zoom
  )
}

export function tilePointToCoordinate(tile: ArcgisImageryTile, x: number, y: number) {
  const tileCount = Math.pow(2, tile.zoom)
  const longitude = (tile.x + x) / tileCount * 360 - 180
  const latitude = tileLatitude(tile.y + y, tile.zoom)
  return [longitude, latitude] as [number, number]
}

export function coordinateToTilePoint(tile: ArcgisImageryTile, longitude: number, latitude: number) {
  const tileCount = Math.pow(2, tile.zoom)
  const [worldX, worldY] = projectMercator([longitude, latitude])
  return [worldX * tileCount - tile.x, worldY * tileCount - tile.y] as [number, number]
}
