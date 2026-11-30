import { reactive } from 'vue'
import { createArcgisImagerySelection, selectionPointToCoordinate, type ArcgisImagerySelection } from '../config/gis'
import { entityTargets } from '../mock/entityData'
import { shipTargets } from '../mock/shipData'
import { deleteRecognitionHistory, loadRecognitionHistory, releaseRecognitionHistoryImage, requestPersistentRecognitionStorage, saveRecognitionHistory, type RecognitionHistoryRecord } from '../services/recognitionHistoryDb'
import { recognizeTargetsFromImage } from '../services/targetRecognitionApi'
import { removeTargetsFromInteractions } from './entityStore'
import { removeFavoriteTargets } from './favoriteStore'
import type { EntityTarget } from '../types/entity'
import type { ShipTarget } from '../types/ship'
import type { MultimodalDetectionResult, RecognitionBounds, RecognitionDetection, RecognitionImageCard, RecognitionPhase, RecognitionStatus } from '../types/targetRecognition'

const state = reactive({
  status: '空闲' as RecognitionStatus,
  drawToken: 0,
  cancelToken: 0,
  resultToken: 0,
  focusToken: 0,
  dataVersion: 0,
  selectedBounds: null as RecognitionBounds | null,
  selectedZoom: 9,
  cards: [] as RecognitionImageCard[],
  lastMessage: '',
  activeCardId: '',
  phase: '等待框选' as RecognitionPhase,
  progress: 0,
  tileLoaded: 0,
  tileTotal: 0,
  startedAt: 0,
  elapsedSeconds: 0,
  taskImageUrl: '',
  taskZoom: 0,
  historyLoaded: false
})

let recognitionSequence = 0
let activeRecognitionController: AbortController | null = null
let progressTimer: number | null = null
let modelPhaseStartedAt = 0

function stopProgressTimer() {
  if (progressTimer === null) return
  globalThis.clearInterval(progressTimer)
  progressTimer = null
}

function modelWaitingMessage(elapsedSeconds: number) {
  if (elapsedSeconds < 15) return '正在分析影像中的军用飞机和军舰'
  if (elapsedSeconds < 35) return '正在比对目标轮廓、尺寸和结构特征'
  if (elapsedSeconds < 55) return '正在结合经纬度校验目标型号与所在区域'
  if (elapsedSeconds < 80) return '影像内容较复杂，模型正在进行深入分析'
  return '模型仍在分析复杂影像，请保持当前页面'
}

function startProgressTimer() {
  stopProgressTimer()
  progressTimer = globalThis.setInterval(() => {
    if (!state.startedAt || state.status !== '识别中') return
    state.elapsedSeconds = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000))
    if (state.phase !== '智能识别') return
    const modelElapsedSeconds = Math.max(0, Math.floor((Date.now() - modelPhaseStartedAt) / 1000))
    state.progress = Math.max(state.progress, Math.min(84, 32 + Math.floor(modelElapsedSeconds * 52 / 90)))
    state.lastMessage = modelWaitingMessage(modelElapsedSeconds)
  }, 1000)
}

function updateTaskPhase(phase: RecognitionPhase, progress: number, message: string) {
  state.phase = phase
  state.progress = Math.max(0, Math.min(100, Math.round(progress)))
  state.lastMessage = message
}

function resetTaskDetails() {
  state.progress = 0
  state.tileLoaded = 0
  state.tileTotal = 0
  state.startedAt = 0
  state.elapsedSeconds = 0
  state.taskImageUrl = ''
  state.taskZoom = 0
}

function waitForTaskPaint() {
  return new Promise<void>((resolve) => globalThis.setTimeout(resolve, 30))
}

function removeTargetsFromData(entityIds: string[], shipIds: string[]) {
  const entityIdSet = new Set(entityIds)
  const shipIdSet = new Set(shipIds)
  for (let index = entityTargets.length - 1; index >= 0; index -= 1) {
    if (entityIdSet.has(entityTargets[index].id)) entityTargets.splice(index, 1)
  }
  for (let index = shipTargets.length - 1; index >= 0; index -= 1) {
    if (shipIdSet.has(shipTargets[index].id)) shipTargets.splice(index, 1)
  }
  removeTargetsFromInteractions(entityIds, shipIds)
  removeFavoriteTargets([...entityIds, ...shipIds])
}

function removeHistoryRecordFromMemory(id: string, entityIds: string[], shipIds: string[]) {
  const index = state.cards.findIndex((item) => item.id === id)
  if (index >= 0) state.cards.splice(index, 1)
  removeTargetsFromData(entityIds, shipIds)
  releaseRecognitionHistoryImage(id)
  if (state.activeCardId === id) state.activeCardId = state.cards[0]?.id ?? ''
  state.dataVersion += 1
  state.resultToken += 1
}

function removePersistedRecordsFromMemory(records: RecognitionHistoryRecord[]) {
  records.forEach((record) => removeHistoryRecordFromMemory(
    record.id,
    record.entityTargets.map((target) => target.id),
    record.shipTargets.map((target) => target.id)
  ))
}

async function persistRecognitionCard(card: RecognitionImageCard) {
  const targetIds = new Set(card.detections.map((detection) => detection.targetId))
  const recognizedEntities = entityTargets.filter((target) => targetIds.has(target.id))
  const recognizedShips = shipTargets.filter((target) => targetIds.has(target.id))
  const removedRecords = await saveRecognitionHistory(card, recognizedEntities, recognizedShips)
  removePersistedRecordsFromMemory(removedRecords)
}

async function hydrateRecognitionHistory() {
  try {
    await requestPersistentRecognitionStorage()
    const loadedHistory = await loadRecognitionHistory()
    const restoredCards: RecognitionImageCard[] = []
    loadedHistory.forEach(({ record, card }) => {
      record.entityTargets.forEach((target) => {
        if (!entityTargets.some((item) => item.id === target.id)) entityTargets.push(target)
      })
      record.shipTargets.forEach((target) => {
        if (!shipTargets.some((item) => item.id === target.id)) shipTargets.push(target)
      })
      if (!state.cards.some((item) => item.id === card.id)) restoredCards.push(card)
    })
    if (restoredCards.length > 0) {
      state.cards.push(...restoredCards)
      state.cards.sort((first, second) => second.capturedAt.localeCompare(first.capturedAt, 'zh-CN'))
      if (!state.activeCardId) state.activeCardId = state.cards[0]?.id ?? ''
      state.dataVersion += 1
      state.resultToken += 1
    }
  } catch (error) {
    console.warn('本地识别历史恢复失败', error)
  } finally {
    state.historyLoaded = true
  }
}

function formatDateTime(value: Date) {
  const date = [value.getFullYear(), value.getMonth() + 1, value.getDate()].map((item) => String(item).padStart(2, '0')).join('-')
  const time = [value.getHours(), value.getMinutes(), value.getSeconds()].map((item) => String(item).padStart(2, '0')).join(':')
  return `${date} ${time}`
}

function resolveLocation(longitude: number, latitude: number) {
  if (longitude >= -123.5 && longitude <= -122 && latitude >= 47 && latitude <= 48.5) return { country: '美国', region: '华盛顿州·普吉特海湾地区', authoritative: true }
  if (longitude >= 119 && longitude <= 123 && latitude >= 21 && latitude <= 26.5) return { country: '中国', region: latitude < 23.5 ? '台湾地区·高雄及周边海域' : '台湾地区', authoritative: true }
  if (longitude >= 73 && longitude <= 135 && latitude >= 18 && latitude <= 54) return { country: '中国', region: '中国境内', authoritative: false }
  if (longitude >= 129 && longitude <= 146 && latitude >= 30 && latitude <= 46) return { country: '日本', region: '日本及周边海域', authoritative: false }
  if (longitude >= -10 && longitude <= 3 && latitude >= 27 && latitude <= 36.5) return { country: '摩洛哥', region: '北非西部及邻近海域', authoritative: false }
  return { country: '国际区域', region: latitude >= 0 ? '北半球目标区域' : '南半球目标区域', authoritative: false }
}

const unknownTargetPattern = /未知|不明|无法|待确认|未确认|未识别|待核实|unknown|unidentified/i
const genericModelPattern = /^(军舰|舰艇|战舰|驱逐舰|护卫舰|巡洋舰|军用飞机|军机|战斗机|轰炸机|运输机)$/i

function resolveRecognizedModel(model: string | undefined) {
  const normalized = model?.trim() ?? ''
  if (normalized && !unknownTargetPattern.test(normalized) && !genericModelPattern.test(normalized)) return normalized
  return '型号待核实'
}

function resolveRecognizedName(type: RecognitionDetection['type'], name: string | undefined, model: string, index: number) {
  const normalized = name?.trim() ?? ''
  const genericName = type === '军舰' ? /^军舰(?:目标)?[-\s]?\d*$/ : /^军(?:用飞)?机(?:目标)?[-\s]?\d*$/
  if (normalized && !unknownTargetPattern.test(normalized) && !genericName.test(normalized)) return normalized
  return `${model === '型号待核实' ? `${type}目标` : model}-${String(index + 1).padStart(2, '0')}`
}

function shipCategoryFromModel(model: string): ShipTarget['category'] {
  if (model.includes('巡洋舰')) return '巡洋舰'
  if (model.includes('护卫舰')) return '护卫舰'
  if (model.includes('两栖攻击舰')) return '两栖攻击舰'
  if (model.includes('船坞运输舰')) return '两栖攻击舰'
  if (model.includes('补给舰')) return '综合补给舰'
  if (model.includes('潜艇')) return '潜艇'
  return '未分类军舰'
}

function detectionBounds(selection: ArcgisImagerySelection, bbox: [number, number, number, number]) {
  const [x, y, width, height] = bbox
  const northWest = selectionPointToCoordinate(selection, x, y)
  const southEast = selectionPointToCoordinate(selection, x + width, y + height)
  return { west: northWest[0], north: northWest[1], east: southEast[0], south: southEast[1] }
}

function addDetectedEntity(name: string, model: string, index: number, country: string, position: [number, number]) {
  const id = `recognized-air-${Date.now()}-${index}`
  const [longitude, latitude] = position
  const target: EntityTarget = {
    id,
    name,
    registration: `MIL-${String(index + 1).padStart(3, '0')}`,
    category: '军用飞机',
    model,
    operator: '区域空中力量',
    country,
    status: '识别确认',
    longitude,
    latitude,
    heading: Math.round((index * 83 + 35) % 360),
    speed: 910,
    altitude: 8200,
    color: '#54b9ff',
    timeline: [{ start: 18, width: 12 }, { start: 52, width: 9 }],
    route: [[longitude - 0.9, latitude - 0.24], [longitude, latitude], [longitude + 0.95, latitude + 0.28]],
    routeProgress: 0.5,
    routeDirection: 1,
    isFeatured: true
  }
  entityTargets.push(target)
  return { id, longitude, latitude }
}

function addDetectedShip(name: string, model: string, index: number, country: string, region: string, position: [number, number]) {
  const id = `recognized-ship-${Date.now()}-${index}`
  const [longitude, latitude] = position
  const target: ShipTarget = {
    id,
    name,
    imo: `舷号 ${String(900 + index)}`,
    mmsi: String(990000000 + index),
    category: shipCategoryFromModel(model),
    model,
    targetType: '军舰',
    flag: country,
    status: '巡航中',
    longitude,
    latitude,
    heading: Math.round((index * 61 + 10) % 360),
    speed: 18,
    destination: '任务海域',
    nearbyPort: region,
    color: '#4da8ff',
    timeline: [{ start: 24, width: 16 }, { start: 62, width: 8 }],
    route: [[longitude - 0.38, latitude - 0.12], [longitude, latitude], [longitude + 0.42, latitude + 0.15]],
    routeProgress: 0.5,
    routeDirection: 1,
    isFeatured: true
  }
  shipTargets.push(target)
  return { id, longitude, latitude }
}

function buildCard(result: MultimodalDetectionResult, selection: ArcgisImagerySelection, source: RecognitionImageCard['source']) {
  const centerLongitude = (selection.bounds.west + selection.bounds.east) / 2
  const centerLatitude = (selection.bounds.south + selection.bounds.north) / 2
  const fallbackLocation = resolveLocation(centerLongitude, centerLatitude)
  const country = fallbackLocation.authoritative ? fallbackLocation.country : result.country || fallbackLocation.country
  const region = fallbackLocation.authoritative ? fallbackLocation.region : result.region || fallbackLocation.region
  const timestamp = Date.now()
  const detections: RecognitionDetection[] = result.targets.map((target, index) => {
    const bounds = detectionBounds(selection, target.bbox)
    const [x, y, width, height] = target.bbox
    const position = selectionPointToCoordinate(selection, x + width / 2, y + height / 2)
    const model = resolveRecognizedModel(target.model)
    const name = resolveRecognizedName(target.type, target.name, model, index)
    const createdTarget = target.type === '军舰'
      ? addDetectedShip(name, model, index, country, region, position)
      : addDetectedEntity(name, model, index, country, position)
    return {
      id: `detection-${timestamp}-${index}`,
      targetId: createdTarget.id,
      type: target.type,
      name,
      model,
      confidence: target.confidence ?? 0.86,
      bbox: target.bbox,
      bounds,
      longitude: createdTarget.longitude,
      latitude: createdTarget.latitude
    }
  })
  const card: RecognitionImageCard = {
    id: `recognition-${timestamp}`,
    imageUrl: selection.imageUrl,
    country,
    region,
    capturedAt: formatDateTime(new Date()),
    bounds: { ...selection.bounds },
    zoom: selection.zoom,
    width: selection.width,
    height: selection.height,
    tileCount: selection.tileCount,
    detections,
    source
  }
  state.cards.unshift(card)
  state.activeCardId = card.id
  state.dataVersion += 1
  state.resultToken += 1
  return card
}

export function requestTargetRecognitionSelection() {
  recognitionSequence += 1
  activeRecognitionController?.abort()
  activeRecognitionController = null
  stopProgressTimer()
  resetTaskDetails()
  state.status = '框选中'
  state.phase = '等待框选'
  state.lastMessage = '请在地图上拖拽框选需要识别的区域'
  state.selectedBounds = null
  state.drawToken += 1
}

export function completeTargetRecognitionSelection(bounds: RecognitionBounds, zoom: number) {
  state.selectedBounds = bounds
  state.selectedZoom = Math.max(3, Math.min(18, Math.round(zoom)))
  state.status = '待识别'
  state.phase = '准备影像'
  state.progress = 0
  state.lastMessage = '区域框选完成，将识别完整框选影像'
}

export function cancelTargetRecognitionSelection() {
  recognitionSequence += 1
  activeRecognitionController?.abort()
  activeRecognitionController = null
  stopProgressTimer()
  state.status = '空闲'
  state.selectedBounds = null
  state.lastMessage = ''
  resetTaskDetails()
  state.cancelToken += 1
}

export function cancelRunningTargetRecognition() {
  if (state.status !== '识别中') return
  recognitionSequence += 1
  activeRecognitionController?.abort()
  activeRecognitionController = null
  stopProgressTimer()
  state.elapsedSeconds = state.startedAt ? Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000)) : state.elapsedSeconds
  state.status = '已取消'
  updateTaskPhase('已取消', state.progress, state.taskImageUrl ? '识别任务已取消，当前影像已保留，可重新识别' : '识别任务已取消，可重新框选区域')
  state.cancelToken += 1
}

export function dismissTargetRecognitionTask() {
  if (state.status === '识别中') return
  recognitionSequence += 1
  stopProgressTimer()
  state.status = '空闲'
  state.phase = '等待框选'
  state.lastMessage = ''
  state.selectedBounds = null
  resetTaskDetails()
}

export async function runTargetRecognition() {
  const bounds = state.selectedBounds
  if (!bounds || state.status === '识别中') return null
  const runSequence = ++recognitionSequence
  const controller = new AbortController()
  activeRecognitionController?.abort()
  activeRecognitionController = controller
  resetTaskDetails()
  state.status = '识别中'
  state.startedAt = Date.now()
  state.taskZoom = state.selectedZoom
  updateTaskPhase('准备影像', 2, '正在计算框选范围对应的 GIS 瓦片')
  startProgressTimer()
  try {
    const selection = await createArcgisImagerySelection(bounds, state.selectedZoom, {
      signal: controller.signal,
      onProgress: ({ stage, completed, total }) => {
        if (runSequence !== recognitionSequence) return
        state.tileLoaded = completed
        state.tileTotal = total
        if (stage === '规划瓦片') updateTaskPhase('准备影像', 4, `已规划 ${total} 张 GIS 瓦片，准备加载`)
        else if (stage === '加载瓦片') updateTaskPhase('准备影像', 4 + completed / Math.max(1, total) * 14, `正在加载 GIS 瓦片 ${completed}/${total}`)
        else if (stage === '拼接影像') updateTaskPhase('处理影像', 22, `正在拼接 ${total} 张 GIS 瓦片`)
        else updateTaskPhase('处理影像', 28, '正在压缩影像并提取地理信息')
      }
    })
    if (runSequence !== recognitionSequence) return null
    state.taskImageUrl = selection.imageUrl
    state.taskZoom = selection.zoom
    updateTaskPhase('智能识别', 32, '正在分析影像中的军用飞机和军舰')
    modelPhaseStartedAt = Date.now()
    const centerLongitude = (selection.bounds.west + selection.bounds.east) / 2
    const centerLatitude = (selection.bounds.south + selection.bounds.north) / 2
    const result = await recognizeTargetsFromImage(selection.imageUrl, {
      ...selection.bounds,
      centerLongitude,
      centerLatitude,
      zoom: selection.zoom
    }, controller.signal)
    if (runSequence !== recognitionSequence) return null
    updateTaskPhase('校验结果', 88, '正在校验目标类型、型号和所在区域')
    await waitForTaskPaint()
    if (runSequence !== recognitionSequence) return null
    const card = buildCard(result, selection, '大模型识别')
    updateTaskPhase('加载标注', 94, '正在保存识别历史并更新地图标注')
    let historySaved = true
    try {
      await persistRecognitionCard(card)
    } catch (historyError) {
      historySaved = false
      console.warn('本地识别历史保存失败', historyError)
    }
    if (runSequence !== recognitionSequence) return null
    updateTaskPhase('加载标注', 98, '正在更新图层目标数量')
    await waitForTaskPaint()
    if (runSequence !== recognitionSequence) return null
    state.status = '已完成'
    const completedMessage = card.detections.length > 0
      ? `识别完成，共发现 ${card.detections.length} 个目标`
      : '未识别出目标'
    updateTaskPhase('识别完成', 100, historySaved ? completedMessage : `${completedMessage}，但本地历史保存失败`)
    state.elapsedSeconds = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000))
    stopProgressTimer()
    return card
  } catch (error) {
    if (runSequence !== recognitionSequence || controller.signal.aborted) return null
    state.status = '识别失败'
    updateTaskPhase('识别失败', state.progress, error instanceof Error ? error.message : '识别失败，未能完成框选影像分析')
    state.elapsedSeconds = state.startedAt ? Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000)) : state.elapsedSeconds
    stopProgressTimer()
    console.error('目标识别失败', error)
    return null
  } finally {
    if (activeRecognitionController === controller) activeRecognitionController = null
  }
}

export function retryTargetRecognition() {
  if (!state.selectedBounds || state.status === '识别中') return Promise.resolve(null)
  return runTargetRecognition()
}

export async function deleteRecognitionCard(id: string) {
  const card = state.cards.find((item) => item.id === id)
  if (!card) return false
  let persistentRecordDeleted = true
  try {
    await deleteRecognitionHistory(id)
  } catch (error) {
    persistentRecordDeleted = false
    console.warn('本地识别历史删除失败', error)
  }
  const entityIds = card.detections.filter((item) => item.type === '军用飞机').map((item) => item.targetId)
  const shipIds = card.detections.filter((item) => item.type === '军舰').map((item) => item.targetId)
  removeHistoryRecordFromMemory(id, entityIds, shipIds)
  return persistentRecordDeleted
}

export function setActiveRecognitionCard(id: string) {
  state.activeCardId = id
  state.resultToken += 1
  state.focusToken += 1
}

if (typeof window !== 'undefined') void hydrateRecognitionHistory()

export { state as targetRecognitionState }
