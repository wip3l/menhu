<template>
  <div class="environment-map-layer" aria-hidden="true"></div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { mdiNavigation, mdiWeatherCloudy, mdiWeatherFog, mdiWeatherLightning, mdiWeatherPartlyCloudy, mdiWeatherRainy, mdiWeatherSnowy, mdiWeatherSunny } from '@mdi/js'
import { clearEntitySelection } from '../stores/entityStore'
import { environmentState, selectEnvironmentEntity, type EnvironmentEntity } from '../stores/environmentStore'
import { layerFilters, matchesLayerFilter } from '../stores/layerFilterStore'
import { layerVisibilityState } from '../stores/layerVisibilityStore'

const props = defineProps<{ map: any | null }>()
const weatherVisible = computed(() => layerVisibilityState.天气 === true)
const marineVisible = computed(() => layerVisibilityState.洋流 === true)

interface MarkerEntry {
  marker: any
  element: HTMLButtonElement
  entity: EnvironmentEntity
}

const weatherMarkers = new Map<string, MarkerEntry>()
const marineMarkers = new Map<string, MarkerEntry>()

function weatherIcon(code: number) {
  if (code === 0) return mdiWeatherSunny
  if (code <= 2) return mdiWeatherPartlyCloudy
  if (code === 3) return mdiWeatherCloudy
  if (code === 45 || code === 48) return mdiWeatherFog
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return mdiWeatherSnowy
  if (code >= 95) return mdiWeatherLightning
  return mdiWeatherRainy
}

function weatherColor(code: number) {
  if (code <= 2) return '#ffd16c'
  if (code === 3 || code === 45 || code === 48) return '#d1deea'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '#bfe8ff'
  if (code >= 95) return '#ffb96f'
  return '#74caff'
}

function makeMarkerElement(entity: EnvironmentEntity): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = `environment-map-marker ${entity.type === '天气' ? 'weather-marker' : 'marine-marker'}`
  if (entity.type === '天气') element.style.setProperty('--environment-color', weatherColor(entity.weatherCode))
  element.title = entity.type === '天气' ? `${entity.name} · ${entity.condition} · ${entity.temperature.toFixed(1)}°C` : `${entity.name} · ${entity.speed.toFixed(2)} m/s`
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', entity.type === '天气' ? weatherIcon(entity.weatherCode) : mdiNavigation)
  svg.append(path)
  if (entity.type === '洋流') svg.style.transform = `rotate(${entity.direction}deg)`
  element.append(svg)
  element.addEventListener('click', (event) => {
    event.stopPropagation()
    clearEntitySelection()
    selectEnvironmentEntity(entity.type, entity.id)
  })
  return element
}

function createMarkers(map: any) {
  if (!window.AMap) return
  const create = (entity: EnvironmentEntity, markers: Map<string, MarkerEntry>) => {
    const element = makeMarkerElement(entity)
    const marker = new window.AMap.Marker({
      position: [entity.longitude, entity.latitude],
      content: element,
      anchor: 'center',
      // 避免天气标记与同位置的机场、港口标记相互遮挡。
      offset: entity.type === '天气' ? new window.AMap.Pixel(17, -17) : new window.AMap.Pixel(0, 0),
      zIndex: entity.type === '天气' ? 33 : 32
    })
    marker.setMap(map)
    markers.set(entity.id, { marker, element, entity })
  }
  environmentState.weather.forEach((entity) => create(entity, weatherMarkers))
  environmentState.marine.forEach((entity) => create(entity, marineMarkers))
  syncMarkers()
}

function syncMarkers() {
  for (const markers of [weatherMarkers, marineMarkers]) {
    markers.forEach(({ marker, entity }) => {
      if (layerVisibilityState[entity.type] && matchesLayerFilter(entity.type, entity)) marker.show()
      else marker.hide()
    })
  }
  syncSelection(false)
}

function syncSelection(shouldLocate: boolean) {
  const selected = environmentState.selected
  weatherMarkers.forEach(({ marker, element }, id) => {
    const active = id === selected?.id
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 89 : 33)
  })
  marineMarkers.forEach(({ marker, element }, id) => {
    const active = id === selected?.id
    element.classList.toggle('selected', active)
    marker.setzIndex(active ? 89 : 32)
  })
  if (selected && shouldLocate && props.map) props.map.panTo([selected.longitude, selected.latitude], 450)
}

function clearMarkers(map: any) {
  for (const markers of [weatherMarkers, marineMarkers]) {
    markers.forEach(({ marker }) => map?.remove(marker))
    markers.clear()
  }
}

watch(() => props.map, (newMap, oldMap) => {
  clearMarkers(oldMap)
  if (newMap) createMarkers(newMap)
}, { immediate: true })
watch([weatherVisible, marineVisible, () => layerFilters], syncMarkers, { deep: true })
watch(() => environmentState.selected, () => syncSelection(false))
watch(() => environmentState.locateToken, () => syncSelection(true))

onBeforeUnmount(() => clearMarkers(props.map))
</script>
