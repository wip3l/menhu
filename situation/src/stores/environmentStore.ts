import { computed, reactive } from 'vue'
import { mockMarineEntities, mockWeatherEntities } from '../mock/environmentData'
import type { EnvironmentEntity, MarineEntity, WeatherEntity } from '../types/environment'

export type { EnvironmentEntity, MarineEntity, WeatherEntity } from '../types/environment'

export const environmentState = reactive({
  weather: mockWeatherEntities as WeatherEntity[],
  marine: mockMarineEntities as MarineEntity[],
  selected: null as EnvironmentEntity | null,
  locateToken: 0
})

export const selectedEnvironment = computed(() => environmentState.selected)

export function selectEnvironmentEntity(type: '天气' | '洋流', id: string) {
  environmentState.selected = (type === '天气' ? environmentState.weather : environmentState.marine).find((item) => item.id === id) ?? null
  environmentState.locateToken += 1
}

export function clearEnvironmentSelection() {
  environmentState.selected = null
}

export function locateSelectedEnvironment() {
  environmentState.locateToken += 1
}
