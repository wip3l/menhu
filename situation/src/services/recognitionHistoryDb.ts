import type { RecognitionImageCard } from '../types/targetRecognition'
import type { EntityTarget } from '../types/entity'
import type { ShipTarget } from '../types/ship'

const databaseName = 'sit-recognition-history'
const databaseVersion = 1
const recordStoreName = 'recognitionRecords'
const maximumRecordCount = 100
const maximumImageBytes = 100 * 1024 * 1024

type StoredRecognitionCard = Omit<RecognitionImageCard, 'imageUrl'>

export interface RecognitionHistoryRecord {
  version: 1
  id: string
  savedAt: number
  card: StoredRecognitionCard
  imageBlob: Blob
  thumbnailBlob: Blob
  entityTargets: EntityTarget[]
  shipTargets: ShipTarget[]
}

export interface LoadedRecognitionHistory {
  record: RecognitionHistoryRecord
  card: RecognitionImageCard
}

let databasePromise: Promise<IDBDatabase> | null = null
const historyImageUrls = new Map<string, string>()

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('本地识别历史读取失败'))
  })
}

function transactionCompleted(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error('本地识别历史写入失败'))
    transaction.onabort = () => reject(transaction.error ?? new Error('本地识别历史事务已终止'))
  })
}

function openRecognitionHistoryDatabase() {
  if (databasePromise) return databasePromise
  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持本地识别历史'))
      return
    }
    const request = indexedDB.open(databaseName, databaseVersion)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(recordStoreName)) database.createObjectStore(recordStoreName, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('无法打开本地识别历史数据库'))
    request.onblocked = () => reject(new Error('本地识别历史数据库正在被其他页面占用'))
  }).catch((error) => {
    databasePromise = null
    throw error
  })
  return databasePromise
}

function dataUrlToBlob(dataUrl: string) {
  const [metadata, encodedData] = dataUrl.split(',', 2)
  if (!metadata || encodedData === undefined) throw new Error('识别影像格式无效')
  const mimeType = metadata.match(/^data:([^;,]+)/)?.[1] ?? 'image/jpeg'
  const bytes = metadata.includes(';base64')
    ? Uint8Array.from(atob(encodedData), (character) => character.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(encodedData))
  return new Blob([bytes], { type: mimeType })
}

async function createThumbnailBlob(imageBlob: Blob) {
  try {
    const bitmap = await createImageBitmap(imageBlob)
    const scale = Math.min(1, 360 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('无法创建历史影像缩略图')
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const thumbnail = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.72))
    return thumbnail ?? imageBlob
  } catch {
    return imageBlob
  }
}

function storedCard(card: RecognitionImageCard): StoredRecognitionCard {
  const { imageUrl: _imageUrl, ...cardData } = card
  return cardData
}

async function allRecords(database: IDBDatabase) {
  const transaction = database.transaction(recordStoreName, 'readonly')
  const completed = transactionCompleted(transaction)
  const records = await requestResult(transaction.objectStore(recordStoreName).getAll()) as RecognitionHistoryRecord[]
  await completed
  return records
}

async function pruneRecognitionHistory(database: IDBDatabase) {
  const records = (await allRecords(database)).sort((first, second) => second.savedAt - first.savedAt)
  let retainedCount = 0
  let retainedBytes = 0
  const removedRecords: RecognitionHistoryRecord[] = []
  records.forEach((record, index) => {
    const recordBytes = record.imageBlob.size + record.thumbnailBlob.size
    const shouldRetain = index === 0 || retainedCount < maximumRecordCount && retainedBytes + recordBytes <= maximumImageBytes
    if (shouldRetain) {
      retainedCount += 1
      retainedBytes += recordBytes
    } else {
      removedRecords.push(record)
    }
  })
  if (removedRecords.length === 0) return removedRecords
  const transaction = database.transaction(recordStoreName, 'readwrite')
  const completed = transactionCompleted(transaction)
  const store = transaction.objectStore(recordStoreName)
  removedRecords.forEach((record) => store.delete(record.id))
  await completed
  removedRecords.forEach((record) => releaseRecognitionHistoryImage(record.id))
  return removedRecords
}

export async function requestPersistentRecognitionStorage() {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) await navigator.storage.persist()
  } catch {
    // 浏览器拒绝持久存储时仍可继续使用普通 IndexedDB。
  }
}

export async function saveRecognitionHistory(card: RecognitionImageCard, entityTargets: EntityTarget[], shipTargets: ShipTarget[]) {
  const database = await openRecognitionHistoryDatabase()
  const imageBlob = dataUrlToBlob(card.imageUrl)
  const thumbnailBlob = await createThumbnailBlob(imageBlob)
  const record: RecognitionHistoryRecord = {
    version: 1,
    id: card.id,
    savedAt: Date.now(),
    card: storedCard(card),
    imageBlob,
    thumbnailBlob,
    entityTargets,
    shipTargets
  }
  const transaction = database.transaction(recordStoreName, 'readwrite')
  const completed = transactionCompleted(transaction)
  transaction.objectStore(recordStoreName).put(record)
  await completed
  return pruneRecognitionHistory(database)
}

export async function loadRecognitionHistory() {
  const database = await openRecognitionHistoryDatabase()
  await pruneRecognitionHistory(database)
  const records = (await allRecords(database)).sort((first, second) => second.savedAt - first.savedAt)
  return records.map((record): LoadedRecognitionHistory => {
    releaseRecognitionHistoryImage(record.id)
    const imageUrl = URL.createObjectURL(record.thumbnailBlob || record.imageBlob)
    historyImageUrls.set(record.id, imageUrl)
    return { record, card: { ...record.card, imageUrl } }
  })
}

export async function deleteRecognitionHistory(id: string) {
  const database = await openRecognitionHistoryDatabase()
  const transaction = database.transaction(recordStoreName, 'readwrite')
  const completed = transactionCompleted(transaction)
  transaction.objectStore(recordStoreName).delete(id)
  await completed
  releaseRecognitionHistoryImage(id)
}

export function releaseRecognitionHistoryImage(id: string) {
  const imageUrl = historyImageUrls.get(id)
  if (!imageUrl) return
  URL.revokeObjectURL(imageUrl)
  historyImageUrls.delete(id)
}
