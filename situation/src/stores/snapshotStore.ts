import { reactive } from 'vue'
import type { MapSnapshot, SnapshotMapState } from '../types/snapshot'

const databaseName = 'dk-sit-snapshots'
const storeName = 'snapshots'
let databasePromise: Promise<IDBDatabase> | null = null
let captureMap: (() => Promise<{ imageUrl: string; state: SnapshotMapState }>) | null = null
let applyMap: ((state: SnapshotMapState) => void) | null = null

export const snapshotState = reactive({
  items: [] as MapSnapshot[],
  loaded: false,
  busy: false
})

function openDatabase(): Promise<IDBDatabase> {
  if (!databasePromise) {
    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(storeName)) request.result.createObjectStore(storeName, { keyPath: 'id' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('无法打开快照存储'))
    })
    databasePromise = opening.catch((error) => {
      databasePromise = null
      throw error
    })
  }
  return databasePromise
}

async function runRequest<T>(mode: IDBTransactionMode, operate: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode)
    const request = operate(transaction.objectStore(storeName))
    let result: T
    request.onsuccess = () => { result = request.result }
    request.onerror = () => reject(request.error ?? new Error('快照存储失败'))
    transaction.onerror = () => reject(transaction.error ?? new Error('快照存储失败'))
    transaction.oncomplete = () => resolve(result)
  })
}

export function registerSnapshotMapAdapter(adapter: {
  capture: () => Promise<{ imageUrl: string; state: SnapshotMapState }>
  apply: (state: SnapshotMapState) => void
}) {
  captureMap = adapter.capture
  applyMap = adapter.apply
  return () => {
    if (captureMap === adapter.capture) captureMap = null
    if (applyMap === adapter.apply) applyMap = null
  }
}

export async function loadSnapshots() {
  const items = await runRequest<MapSnapshot[]>('readonly', (store) => store.getAll())
  snapshotState.items = items.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  snapshotState.loaded = true
}

export async function saveSnapshot(name: string, description: string) {
  if (!captureMap) throw new Error('地图尚未加载完成，请稍后重试')
  if (!name.trim()) throw new Error('请输入快照名称')
  snapshotState.busy = true
  try {
    const captured = await captureMap()
    const item: MapSnapshot = {
      id: crypto.randomUUID(),
      name: name.trim(),
      description: description.trim(),
      savedAt: new Date().toISOString(),
      imageUrl: captured.imageUrl,
      state: captured.state
    }
    await runRequest('readwrite', (store) => store.put(item))
    snapshotState.items.unshift(item)
    return item
  } finally {
    snapshotState.busy = false
  }
}

export async function deleteSnapshot(id: string) {
  await runRequest('readwrite', (store) => store.delete(id))
  snapshotState.items = snapshotState.items.filter((item) => item.id !== id)
}

export function applySnapshot(item: MapSnapshot) {
  if (!applyMap) throw new Error('地图尚未加载完成，请稍后重试')
  applyMap(item.state)
}
