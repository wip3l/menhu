import { reactive } from 'vue'
import { entityTargets } from '../mock/entityData'
import { shipTargets } from '../mock/shipData'
import { isMovingEntityCategory } from '../types/entity'

export interface AircraftDynamicState {
  longitude: number
  latitude: number
  heading: number
  speed: number
  altitude: number
  verticalSpeed: number
  phase: string
  squawk: string
}

export interface ShipDynamicState {
  longitude: number
  latitude: number
  heading: number
  course: number
  speed: number
  rateOfTurn: number
  navigationStatus: string
}

const state = reactive({
  aircraft: Object.fromEntries(entityTargets.filter((item) => item.isFeatured && isMovingEntityCategory(item.category)).map((item, index) => [item.id, {
    longitude: item.longitude,
    latitude: item.latitude,
    heading: item.heading,
    speed: item.speed,
    altitude: item.altitude,
    verticalSpeed: 0,
    phase: '巡航',
    squawk: String(5200 + index * 17).padStart(4, '0')
  }])) as Record<string, AircraftDynamicState>,
  ships: Object.fromEntries(shipTargets.filter((item) => item.isFeatured).map((item) => [item.id, {
    longitude: item.longitude,
    latitude: item.latitude,
    heading: item.heading,
    course: item.heading,
    speed: item.speed,
    rateOfTurn: 0,
    navigationStatus: item.status
  }])) as Record<string, ShipDynamicState>
})

export function updateAircraftDynamic(id: string, values: Partial<AircraftDynamicState>) {
  const target = state.aircraft[id]
  if (target) Object.assign(target, values)
  else {
    const entity = entityTargets.find((item) => item.id === id)
    if (!entity) return
    state.aircraft[id] = {
      longitude: entity.longitude,
      latitude: entity.latitude,
      heading: entity.heading,
      speed: entity.speed,
      altitude: entity.altitude,
      verticalSpeed: 0,
      phase: '巡航',
      squawk: String(5200 + Object.keys(state.aircraft).length * 17).slice(-4).padStart(4, '0'),
      ...values
    }
  }
}

export function updateShipDynamic(id: string, values: Partial<ShipDynamicState>) {
  const target = state.ships[id]
  if (target) Object.assign(target, values)
  else {
    const ship = shipTargets.find((item) => item.id === id)
    if (!ship) return
    state.ships[id] = {
      longitude: ship.longitude,
      latitude: ship.latitude,
      heading: ship.heading,
      course: ship.heading,
      speed: ship.speed,
      rateOfTurn: 0,
      navigationStatus: ship.status,
      ...values
    }
  }
}

export { state as targetDynamicState }
