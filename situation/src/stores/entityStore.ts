import { computed, reactive } from 'vue'
import { entityTargets } from '../mock/entityData'
import { militaryBaseTargets } from '../mock/militaryBaseData'
import { portTargets } from '../mock/portData'
import { shipTargets } from '../mock/shipData'
import { clearNewsEventSelection, selectedNewsEvent } from './newsEventStore'
import { clearEnvironmentSelection } from './environmentStore'
import { isMovingEntityCategory, type EntityTarget } from '../types/entity'

export type EntityListType = '军用飞机' | '电子目标' | '雷达目标' | '通信目标' | '机场' | '通信网' | '港口' | '军事基地' | '区域事件' | '天气' | '洋流'

const state = reactive({
  entityListOpen: false,
  entityListType: '军用飞机' as EntityListType,
  selectedEntityId: '',
  selectedShipId: '',
  selectedMilitaryBaseId: '',
  selectedPortId: '',
  locateToken: 0,
  timelineEntityIds: [entityTargets[1].id, entityTargets[0].id, entityTargets[2].id],
  timelineShipIds: [] as string[],
  timelineProgress: 100
})

export const selectedEntity = computed(() => entityTargets.find((item) => item.id === state.selectedEntityId) ?? null)
export const selectedShip = computed(() => shipTargets.find((item) => item.id === state.selectedShipId) ?? null)
export const selectedMilitaryBase = computed(() => militaryBaseTargets.find((item) => item.id === state.selectedMilitaryBaseId) ?? null)
export const selectedPort = computed(() => portTargets.find((item) => item.id === state.selectedPortId) ?? null)
export { selectedNewsEvent }
export const timelineEntities = computed(() => state.timelineEntityIds
  .map((id) => entityTargets.find((item) => item.id === id))
  .filter((item): item is EntityTarget => item !== undefined && isMovingEntityCategory(item.category)))
export const timelineShips = computed(() => state.timelineShipIds.map((id) => shipTargets.find((item) => item.id === id)).filter((item): item is typeof shipTargets[number] => Boolean(item)))
export const timelineTargets = computed(() => [...timelineEntities.value, ...timelineShips.value])

export function openEntityList(type: EntityListType = '军用飞机') {
  state.entityListType = type
  state.entityListOpen = true
}

export function closeEntityList() {
  state.entityListOpen = false
}

export function selectEntity(id: string) {
  clearEnvironmentSelection()
  clearNewsEventSelection()
  state.selectedShipId = ''
  state.selectedMilitaryBaseId = ''
  state.selectedPortId = ''
  state.selectedEntityId = id
}

export function selectShip(id: string) {
  clearEnvironmentSelection()
  clearNewsEventSelection()
  state.selectedEntityId = ''
  state.selectedMilitaryBaseId = ''
  state.selectedPortId = ''
  state.selectedShipId = id
}

export function selectMilitaryBase(id: string) {
  clearEnvironmentSelection()
  clearNewsEventSelection()
  state.selectedEntityId = ''
  state.selectedShipId = ''
  state.selectedPortId = ''
  state.selectedMilitaryBaseId = id
}

export function selectPort(id: string) {
  clearEnvironmentSelection()
  clearNewsEventSelection()
  state.selectedEntityId = ''
  state.selectedShipId = ''
  state.selectedMilitaryBaseId = ''
  state.selectedPortId = id
}

export function clearEntitySelection() {
  clearEnvironmentSelection()
  state.selectedEntityId = ''
  state.selectedShipId = ''
  state.selectedMilitaryBaseId = ''
  state.selectedPortId = ''
  clearNewsEventSelection()
}

export function locateSelectedTarget() {
  state.locateToken += 1
}

export function toggleTimelineEntity(id: string) {
  const entity = entityTargets.find((item) => item.id === id)
  if (!entity || !isMovingEntityCategory(entity.category)) return
  const index = state.timelineEntityIds.indexOf(id)
  if (index >= 0) state.timelineEntityIds.splice(index, 1)
  else state.timelineEntityIds.push(id)
}

export function addTimelineEntity(id: string) {
  const entity = entityTargets.find((item) => item.id === id)
  if (!entity || !isMovingEntityCategory(entity.category)) return
  if (!state.timelineEntityIds.includes(id)) state.timelineEntityIds.push(id)
}

export function isInTimeline(id: string) {
  return state.timelineEntityIds.includes(id)
}

export function toggleTimelineShip(id: string) {
  const index = state.timelineShipIds.indexOf(id)
  if (index >= 0) state.timelineShipIds.splice(index, 1)
  else state.timelineShipIds.push(id)
}

export function addTimelineShip(id: string) {
  if (!state.timelineShipIds.includes(id)) state.timelineShipIds.push(id)
}

export function isShipInTimeline(id: string) {
  return state.timelineShipIds.includes(id)
}

export function toggleTimelineTarget(id: string) {
  if (shipTargets.some((item) => item.id === id)) toggleTimelineShip(id)
  else toggleTimelineEntity(id)
}

export function removeTargetsFromInteractions(entityIds: string[], shipIds: string[]) {
  const entityIdSet = new Set(entityIds)
  const shipIdSet = new Set(shipIds)
  state.timelineEntityIds.splice(0, state.timelineEntityIds.length, ...state.timelineEntityIds.filter((id) => !entityIdSet.has(id)))
  state.timelineShipIds.splice(0, state.timelineShipIds.length, ...state.timelineShipIds.filter((id) => !shipIdSet.has(id)))
  if (entityIdSet.has(state.selectedEntityId)) state.selectedEntityId = ''
  if (shipIdSet.has(state.selectedShipId)) state.selectedShipId = ''
}

export { state as entityState }
