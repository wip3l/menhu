<template>
  <section v-if="mapToolState.activeTool === '图层'" class="layer-panel" :class="{ 'entity-list-panel': entityState.entityListOpen }" aria-label="地图图层">
    <template v-if="!entityState.entityListOpen">
      <header class="layer-panel-title">
        <span class="layer-heading"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLayersTripleOutline" /></svg>图层</span>
        <button type="button" class="panel-close" aria-label="关闭图层面板" title="关闭" @click="closeMapTool">×</button>
      </header>
      <div v-for="group in layerData" :key="group.title" class="layer-group">
        <div class="layer-group-title">{{ group.title }}</div>
        <div
          v-for="item in group.items"
          :key="item.name"
          class="layer-row"
          :class="{ hidden: item.visible === false }"
          role="button"
          tabindex="0"
          @click="handleLayerRow(item.name)"
          @keydown.enter="handleLayerRow(item.name)"
        >
          <span class="layer-name"><i :class="`layer-symbol symbol-${item.name}`"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg></i>{{ item.name }}<em v-if="item.count">({{ item.count }})</em></span>
          <span class="layer-actions">
            <button type="button" title="过滤" :aria-label="`过滤${item.name}`" :class="{ active: Boolean(layerFilters[item.name]) }" @click.stop="openLayerFilter(item.name)">
              <svg viewBox="0 0 24 24"><path :d="mdiFilterVariant" /></svg>
            </button>
            <button type="button" :title="item.visible === false ? '显示' : '隐藏'" :aria-label="`${item.visible === false ? '显示' : '隐藏'}${item.name}`" @click.stop="toggleLayerVisibility(item)">
              <svg viewBox="0 0 24 24"><path :d="item.visible === false ? mdiEyeOffOutline : mdiEyeOutline" /></svg>
            </button>
          </span>
        </div>
      </div>
    </template>

    <template v-else>
      <header class="layer-panel-title entity-list-head">
        <button type="button" class="back-button" @click="closeEntityList"><svg viewBox="0 0 24 24"><path :d="mdiChevronLeft" /></svg>返回</button>
        <button type="button" class="panel-close" aria-label="关闭实体列表" title="关闭" @click="closeEntityList">×</button>
      </header>
      <div class="entity-list-summary">
        <strong>{{ entityState.entityListType }}查询结果 ({{ entityListCount }})</strong>
        <button
          type="button"
          :title="`过滤${entityState.entityListType}`"
          :aria-label="`过滤${entityState.entityListType}`"
          :class="{ active: Boolean(layerFilters[entityState.entityListType]) }"
          @click="openLayerFilter(entityState.entityListType)"
        ><svg viewBox="0 0 24 24"><path :d="mdiFilterVariant" /></svg></button>
      </div>
      <div v-if="isEnvironmentList && environmentListStatus" class="environment-list-status">{{ environmentListStatus }}</div>
      <div v-if="isMilitaryBaseList || isPortList" class="entity-country-filter">
        <span><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiEarth" /></svg>国家</span>
        <label>
          <select v-if="isMilitaryBaseList" v-model="militaryBaseCountry" aria-label="按国家筛选军事基地">
            <option value="全部国家">全部国家（{{ militaryBaseTargets.filter((item) => matchesLayerFilter('军事基地', item)).length }}）</option>
            <option v-for="option in militaryBaseCountryOptions" :key="option.name" :value="option.name">{{ option.name }}（{{ option.count }}）</option>
          </select>
          <select v-else v-model="portCountry" aria-label="按国家筛选港口">
            <option value="全部国家">全部国家（{{ portTargets.filter((item) => matchesLayerFilter('港口', item)).length }}）</option>
            <option v-for="option in portCountryOptions" :key="option.name" :value="option.name">{{ option.name }}（{{ option.count }}）</option>
          </select>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronDown" /></svg>
        </label>
      </div>
      <div v-if="isNewsEventList" class="entity-country-filter news-event-filter">
        <label class="event-keyword-input"><input v-model.trim="newsEventState.keyword" type="search" placeholder="搜索事件名称、区域或摘要" aria-label="搜索区域事件" /></label>
        <label>
          <select v-model="newsEventState.filterCountry" aria-label="按国家筛选区域事件"><option v-for="country in newsEventCountries" :key="country" :value="country">{{ country }}</option></select>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronDown" /></svg>
        </label>
      </div>
      <div class="entity-list-scroll" :class="{ 'has-country-filter': isMilitaryBaseList || isPortList || isNewsEventList, 'has-environment-status': isEnvironmentList && Boolean(environmentListStatus) }" @scroll="loadMoreEntities">
        <template v-if="isEnvironmentList">
          <button
            v-for="entity in visibleEnvironmentTargets"
            :key="entity.id"
            type="button"
            class="entity-row environment-entity-row"
            :class="{ selected: selectedEnvironment?.id === entity.id, 'marine-entity-row': entity.type === '洋流' }"
            @click="selectEnvironmentAndLocate(entity.type, entity.id)"
          >
            <span class="entity-row-main environment-row-main">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="entity.type === '天气' ? weatherEntityIcon(entity.weatherCode) : mdiNavigation" /></svg>
              <span><strong :title="entity.name">{{ entity.name }}</strong><small>{{ entity.type === '天气' ? `${entity.condition} · ${entity.temperature.toFixed(1)}°C` : `${entity.speed.toFixed(2)} m/s · ${entity.direction.toFixed(0)}°` }}</small></span>
            </span>
            <span class="entity-row-actions"><i title="定位环境实体" @click.stop="selectEnvironmentAndLocate(entity.type, entity.id)"><svg viewBox="0 0 24 24"><path :d="mdiMapMarker" /></svg></i></span>
          </button>
        </template>
        <template v-else-if="isEntityList">
          <button
            v-for="entity in visibleEntityTargets"
            :key="entity.id"
            type="button"
            class="entity-row target-entity-row"
            :class="{ selected: entityState.selectedEntityId === entity.id, 'military-entity-row': entity.category === '军用飞机' }"
            @click="selectEntity(entity.id)"
          >
            <span class="entity-row-main target-row-main">
              <svg viewBox="0 0 24 24" :style="{ fill: entity.color }" aria-hidden="true"><path :d="entityTypeIcon(entity.category)" /></svg>
              <span><strong :title="entity.name">{{ entity.name }}</strong><small :title="`${entity.region ?? entity.country} · ${entity.status}`">{{ entity.region ?? entity.country }} · {{ entity.status }}</small></span>
            </span>
            <span class="entity-row-actions">
              <i title="定位目标" @click.stop="selectEntity(entity.id)"><svg viewBox="0 0 24 24"><path :d="mdiMapMarker" /></svg></i>
              <i
                v-if="isMovingEntityCategory(entity.category)"
                :class="{ active: isInTimeline(entity.id) }"
                :title="isInTimeline(entity.id) ? '移出时间轴' : '加入时间轴'"
                @click.stop="toggleTimelineEntity(entity.id)"
              ><svg viewBox="0 0 24 24"><path :d="mdiChartTimelineVariant" /></svg></i>
            </span>
          </button>
        </template>
        <template v-else-if="isMilitaryBaseList">
          <button
            v-for="base in visibleMilitaryBaseTargets"
            :key="base.id"
            type="button"
            class="entity-row military-base-entity-row"
            :class="{ selected: entityState.selectedMilitaryBaseId === base.id }"
            @click="selectMilitaryBase(base.id)"
          >
            <span class="entity-row-main military-base-row-main">
              <svg viewBox="0 0 24 24"><path :d="mdiShieldHomeOutline" /></svg>
              <span><strong>{{ base.name }}</strong><small>{{ base.region }} · {{ base.category }}</small></span>
            </span>
            <span class="entity-row-actions">
              <i title="定位军事基地" @click.stop="selectMilitaryBase(base.id)"><svg viewBox="0 0 24 24"><path :d="mdiMapMarker" /></svg></i>
            </span>
          </button>
        </template>
        <template v-else-if="isPortList">
          <button
            v-for="port in visiblePortTargets"
            :key="port.id"
            type="button"
            class="entity-row port-entity-row"
            :class="{ selected: entityState.selectedPortId === port.id }"
            @click="selectPort(port.id)"
          >
            <span class="entity-row-main port-row-main">
              <svg viewBox="0 0 24 24"><path :d="mdiAnchor" /></svg>
              <span><strong>{{ port.name }}</strong><small>{{ port.country }} · {{ port.region }} · {{ port.category }}</small></span>
            </span>
            <span class="entity-row-actions">
              <i title="定位港口" @click.stop="selectPort(port.id)"><svg viewBox="0 0 24 24"><path :d="mdiMapMarker" /></svg></i>
            </span>
          </button>
        </template>
        <template v-else-if="isNewsEventList">
          <button
            v-for="event in visibleNewsEvents"
            :key="event.id"
            type="button"
            class="entity-row news-event-entity-row"
            :class="{ selected: newsEventState.selectedEventId === event.id }"
            @click="selectNewsEventAndLocate(event.id)"
          >
            <span class="entity-row-main news-event-row-main"><svg viewBox="0 0 24 24"><path :d="mdiAlertCircleOutline" /></svg><span><strong>{{ event.name }}</strong><small>{{ event.occurredAt }} · {{ event.region }}</small></span></span>
            <span class="entity-row-actions"><i title="定位事件" @click.stop="selectNewsEventAndLocate(event.id)"><svg viewBox="0 0 24 24"><path :d="mdiMapMarker" /></svg></i></span>
          </button>
        </template>
      </div>
    </template>
  </section>

  <LayerFilterDialog v-model="filterDialogVisible" :entity-type="filterEntityType" @apply="applyLayerFilter" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { mdiAirplane, mdiAirplaneTakeoff, mdiAlertCircleOutline, mdiAnchor, mdiChartTimelineVariant, mdiChevronDown, mdiChevronLeft, mdiEarth, mdiEyeOffOutline, mdiEyeOutline, mdiFilterVariant, mdiLan, mdiLayersTripleOutline, mdiMapMarker, mdiNavigation, mdiShieldHomeOutline, mdiWeatherCloudy, mdiWeatherFog, mdiWeatherLightning, mdiWeatherPartlyCloudy, mdiWeatherRainy, mdiWeatherSnowy, mdiWeatherSunny } from '@mdi/js'
import { entityTargets } from '../mock/entityData'
import { militaryBaseTargets } from '../mock/militaryBaseData'
import { portTargets } from '../mock/portData'
import { newsEventTargets } from '../mock/newsEventData'
import { layerGroups, type LayerGroup, type LayerItem } from '../mock/layerData'
import { clearEntitySelection, closeEntityList, entityState, isInTimeline, openEntityList, selectEntity, selectMilitaryBase, selectPort, selectedEntity, selectedMilitaryBase, selectedPort, toggleTimelineEntity, type EntityListType } from '../stores/entityStore'
import { closeMapTool, mapToolState } from '../stores/mapToolStore'
import { filteredNewsEvents, newsEventCountries, newsEventState, selectNewsEvent, selectedNewsEvent } from '../stores/newsEventStore'
import { targetRecognitionState } from '../stores/targetRecognitionStore'
import { environmentState, selectEnvironmentEntity, selectedEnvironment } from '../stores/environmentStore'
import { countLayerFilterConditions, layerFilters, matchesLayerFilter, setLayerFilter } from '../stores/layerFilterStore'
import { isLayerVisible, toggleLayerVisibility as toggleSharedLayerVisibility } from '../stores/layerVisibilityStore'
import type { LayerFilterGroup } from '../types/layerFilter'
import { isMovingEntityCategory } from '../types/entity'
import LayerFilterDialog from './LayerFilterDialog.vue'

const layerData = ref<LayerGroup[]>(layerGroups.map((group) => ({
  ...group,
  items: group.items.map((item) => ({ ...item, visible: isLayerVisible(item.name) }))
})))
const filterDialogVisible = ref(false)
const filterEntityType = ref('')
const entityRenderLimit = ref(240)
const militaryBaseCountry = ref('全部国家')
const portCountry = ref('全部国家')
const isMilitaryBaseList = computed(() => entityState.entityListType === '军事基地')
const isPortList = computed(() => entityState.entityListType === '港口')
const isNewsEventList = computed(() => entityState.entityListType === '区域事件')
const isEnvironmentList = computed(() => entityState.entityListType === '天气' || entityState.entityListType === '洋流')
const isEntityList = computed(() => !isMilitaryBaseList.value && !isPortList.value && !isNewsEventList.value && !isEnvironmentList.value)
const environmentListStatus = computed(() => {
  if (!isLayerVisible(entityState.entityListType)) return '图标已隐藏；列表仍可查看，点击眼睛图标显示'
  if (entityListCount.value === 0) return '当前过滤条件下没有匹配结果'
  return ''
})
const filteredEnvironmentTargets = computed(() => (entityState.entityListType === '天气' ? environmentState.weather : environmentState.marine)
  .filter((item) => matchesLayerFilter(entityState.entityListType, item)))
const filteredEntityTargets = computed(() => {
  targetRecognitionState.dataVersion
  return entityTargets.filter((item) => item.category === entityState.entityListType && matchesLayerFilter(item.category, item))
})
const militaryBaseCountryOptions = computed(() => {
  const countByCountry = militaryBaseTargets.filter((item) => matchesLayerFilter('军事基地', item)).reduce<Record<string, number>>((result, item) => {
    result[item.country] = (result[item.country] ?? 0) + 1
    return result
  }, {})
  return Object.entries(countByCountry)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
})
const filteredMilitaryBaseTargets = computed(() => militaryBaseCountry.value === '全部国家'
  ? militaryBaseTargets.filter((item) => matchesLayerFilter('军事基地', item))
  : militaryBaseTargets.filter((item) => item.country === militaryBaseCountry.value && matchesLayerFilter('军事基地', item)))
const portCountryOptions = computed(() => {
  const countByCountry = portTargets.filter((item) => matchesLayerFilter('港口', item)).reduce<Record<string, number>>((result, item) => {
    result[item.country] = (result[item.country] ?? 0) + 1
    return result
  }, {})
  return Object.entries(countByCountry)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
})
const filteredPortTargets = computed(() => portCountry.value === '全部国家'
  ? portTargets.filter((item) => matchesLayerFilter('港口', item))
  : portTargets.filter((item) => item.country === portCountry.value && matchesLayerFilter('港口', item)))
const layerFilteredNewsEvents = computed(() => filteredNewsEvents.value.filter((item) => matchesLayerFilter('区域事件', item)))
const visibleNewsEvents = computed(() => layerFilteredNewsEvents.value.slice(0, entityRenderLimit.value))
const entityListCount = computed(() => {
  if (isEnvironmentList.value) return filteredEnvironmentTargets.value.length
  if (isMilitaryBaseList.value) return filteredMilitaryBaseTargets.value.length
  if (isPortList.value) return filteredPortTargets.value.length
  if (isNewsEventList.value) return layerFilteredNewsEvents.value.length
  return filteredEntityTargets.value.length
})
const visibleEntityTargets = computed(() => filteredEntityTargets.value.slice(0, entityRenderLimit.value))
const visibleEnvironmentTargets = computed(() => filteredEnvironmentTargets.value.slice(0, entityRenderLimit.value))
const visibleMilitaryBaseTargets = computed(() => filteredMilitaryBaseTargets.value.slice(0, entityRenderLimit.value))
const visiblePortTargets = computed(() => filteredPortTargets.value.slice(0, entityRenderLimit.value))

function syncEntityLayerCounts() {
  const entityGroup = layerData.value.find((group) => group.title === '实体')
  if (!entityGroup) return
  const countByName: Record<string, number> = {
    军用飞机: entityTargets.filter((item) => item.category === '军用飞机' && matchesLayerFilter(item.category, item)).length,
    电子目标: entityTargets.filter((item) => item.category === '电子目标' && matchesLayerFilter(item.category, item)).length,
    雷达目标: entityTargets.filter((item) => item.category === '雷达目标' && matchesLayerFilter(item.category, item)).length,
    通信目标: entityTargets.filter((item) => item.category === '通信目标' && matchesLayerFilter(item.category, item)).length,
    机场: entityTargets.filter((item) => item.category === '机场' && matchesLayerFilter(item.category, item)).length,
    通信网: entityTargets.filter((item) => item.category === '通信网' && matchesLayerFilter(item.category, item)).length,
    港口: portTargets.filter((item) => matchesLayerFilter('港口', item)).length,
    军事基地: militaryBaseTargets.filter((item) => matchesLayerFilter('军事基地', item)).length,
    区域事件: newsEventTargets.filter((item) => matchesLayerFilter('区域事件', item)).length
  }
  entityGroup.items.forEach((item) => {
    if (countByName[item.name] !== undefined) item.count = String(countByName[item.name])
  })
  const environmentGroup = layerData.value.find((group) => group.title === '环境')
  environmentGroup?.items.forEach((item) => {
    item.count = String(item.name === '天气'
      ? environmentState.weather.filter((entity) => matchesLayerFilter('天气', entity)).length
      : environmentState.marine.filter((entity) => matchesLayerFilter('洋流', entity)).length)
  })
}

function loadMoreEntities(event: Event) {
  const element = event.currentTarget as HTMLElement
  if (element.scrollTop + element.clientHeight < element.scrollHeight - 160) return
  const total = entityListCount.value
  entityRenderLimit.value = Math.min(total, entityRenderLimit.value + 240)
}

watch(() => entityState.entityListType, () => {
  entityRenderLimit.value = 240
})
watch(militaryBaseCountry, () => {
  entityRenderLimit.value = 240
})
watch(portCountry, () => {
  entityRenderLimit.value = 240
})
watch([() => targetRecognitionState.dataVersion, () => environmentState.weather, () => environmentState.marine, () => layerFilters], syncEntityLayerCounts, { immediate: true, deep: true })

function handleLayerRow(name: string) {
  const entityTypes: EntityListType[] = ['军用飞机', '电子目标', '雷达目标', '通信目标', '机场', '通信网', '港口', '军事基地', '区域事件', '天气', '洋流']
  if (entityTypes.includes(name as EntityListType)) openEntityList(name as EntityListType)
}

function entityTypeIcon(category: string) {
  if (category === '机场') return mdiAirplaneTakeoff
  if (category === '通信网') return mdiLan
  return mdiAirplane
}

function selectNewsEventAndLocate(id: string) {
  clearEntitySelection()
  selectNewsEvent(id)
  newsEventState.locateToken += 1
}

function selectEnvironmentAndLocate(type: '天气' | '洋流', id: string) {
  clearEntitySelection()
  selectEnvironmentEntity(type, id)
}

function weatherEntityIcon(code: number) {
  if (code === 0) return mdiWeatherSunny
  if (code <= 2) return mdiWeatherPartlyCloudy
  if (code === 3) return mdiWeatherCloudy
  if (code === 45 || code === 48) return mdiWeatherFog
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return mdiWeatherSnowy
  if (code >= 95) return mdiWeatherLightning
  return mdiWeatherRainy
}

function openLayerFilter(name: string) {
  filterEntityType.value = name
  filterDialogVisible.value = true
}

function toggleLayerVisibility(item: LayerItem) {
  toggleSharedLayerVisibility(item.name)
  item.visible = isLayerVisible(item.name)
}

function applyLayerFilter(group: LayerFilterGroup) {
  const count = countLayerFilterConditions(group)
  const type = filterEntityType.value
  setLayerFilter(type, group)
  const selected = selectedEnvironment.value?.type === type ? selectedEnvironment.value
    : selectedEntity.value?.category === type ? selectedEntity.value
    : type === '军事基地' ? selectedMilitaryBase.value
    : type === '港口' ? selectedPort.value
    : type === '区域事件' ? selectedNewsEvent.value
    : null
  if (selected && !matchesLayerFilter(type, selected)) clearEntitySelection()
  ElMessage.success(count > 0 ? `已为${filterEntityType.value}应用 ${count} 条过滤条件` : `已清除${filterEntityType.value}的过滤条件`)
}
</script>
