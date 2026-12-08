<template>
  <section v-if="mapToolState.activeTool && mapToolState.activeTool !== '图层'" class="map-tool-panel" :class="`panel-${mapToolState.activeTool}`">
    <header v-if="!isMenu" class="tool-panel-head">
      <strong>{{ mapToolState.activeTool === '智能助手' ? '智能辅助决策助手' : mapToolState.activeTool === '威胁研判' ? '目标威胁评估与意图研判' : mapToolState.activeTool === '我方防务' ? '我方防务与警戒圈设置' : mapToolState.activeTool }}</strong>
      <button type="button" title="关闭" aria-label="关闭" @click="closeMapTool">×</button>
    </header>

    <template v-if="mapToolState.activeTool === '威胁研判'">
      <ThreatAssessmentPanel />
    </template>

    <template v-else-if="mapToolState.activeTool === '我方防务'">
      <FriendlyDefensePanel />
    </template>

    <template v-else-if="mapToolState.activeTool === '电子围栏'">
      <GeofencePanel />
    </template>

    <template v-else-if="mapToolState.activeTool === '智能助手'">
      <SmartAssistantPanel />
    </template>

    <template v-else-if="mapToolState.activeTool === '事件告警'">
      <EventAlertPanel />
    </template>

    <template v-else-if="mapToolState.activeTool === '关注'">
      <div class="favorite-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMagnify" /></svg>
        <input v-model.trim="favoriteKeyword" type="text" placeholder="搜索分组或目标" aria-label="搜索关注分组或目标" />
        <button type="button" title="创建分组" aria-label="创建分组" @click="createFavoriteGroup"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg></button>
      </div>
      <div class="favorite-tree">
        <section v-for="group in filteredFavoriteGroups" :key="group.id" class="favorite-group">
          <button type="button" class="favorite-group-head" @click="toggleFavoriteGroup(group.id)">
            <svg class="favorite-chevron" viewBox="0 0 24 24"><path :d="group.expanded || favoriteKeyword ? mdiChevronDown : mdiChevronRight" /></svg>
            <svg class="favorite-folder" viewBox="0 0 24 24"><path :d="group.expanded || favoriteKeyword ? mdiFolderOpen : mdiFolder" /></svg>
            <span>{{ group.title }}</span><em>{{ group.items.length }}</em>
          </button>
          <div v-if="group.expanded || favoriteKeyword" class="favorite-target-list">
            <button v-for="target in group.items" :key="target.id" type="button" class="favorite-target-row" @click="openFavoriteTarget(target)">
              <svg :class="`favorite-type-${favoriteTargetTypeKey(target.type)}`" viewBox="0 0 24 24"><path :d="targetIcon(target.type)" /></svg><span>{{ target.name }}</span>
            </button>
            <div v-if="group.items.length === 0" class="favorite-empty">暂无关注目标</div>
          </div>
        </section>
        <div v-if="filteredFavoriteGroups.length === 0" class="favorite-empty search-empty">未找到匹配的分组或目标</div>
      </div>
    </template>

    <template v-else-if="mapToolState.activeTool === '标绘'">
      <div class="annotation-tabs">
        <button v-for="tab in annotationTabs" :key="tab.name" type="button" :class="{ active: mapToolState.annotationMode === tab.name }" @click="selectAnnotationTab(tab.name)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon" /></svg><span>{{ tab.name }}</span>
        </button>
      </div>
      <div class="annotation-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMagnify" /></svg>
        <input v-model.trim="annotationKeyword" type="text" :placeholder="`搜索${mapToolState.annotationMode}名称`" aria-label="搜索标绘内容" />
        <button type="button" :title="`新增${mapToolState.annotationMode}`" :aria-label="`新增${mapToolState.annotationMode}`" @click="createAnnotation($event)"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg></button>
      </div>
      <div v-if="mapToolState.annotationMode === '区域'" class="annotation-list">
        <div v-for="region in filteredRegions" :key="region.id" class="annotation-row" :class="{ active: selectedRegionId === region.id, muted: !region.visible }" role="button" tabindex="0" @click="selectRegion(region.id)" @keydown.enter="selectRegion(region.id)" @keydown.space.prevent="selectRegion(region.id)">
          <svg class="annotation-type-icon" viewBox="0 0 24 24"><path :d="mdiVectorPolygon" /></svg>
          <span>{{ region.name }}</span>
          <span class="annotation-actions">
            <button type="button" title="编辑名称" aria-label="编辑区域名称" @click.stop="editRegion(region.id, region.name, $event)"><svg viewBox="0 0 24 24"><path :d="mdiPencilOutline" /></svg></button>
            <button type="button" :title="region.visible ? '隐藏' : '显示'" :aria-label="region.visible ? '隐藏区域' : '显示区域'" @click.stop="toggleRegionVisibility(region.id)"><svg viewBox="0 0 24 24"><path :d="region.visible ? mdiEyeOutline : mdiEyeOffOutline" /></svg></button>
            <button type="button" title="删除" aria-label="删除区域" @click.stop="removeRegion(region.id, region.name)"><svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg></button>
          </span>
        </div>
        <div v-if="filteredRegions.length === 0" class="annotation-empty">暂无匹配的区域</div>
      </div>
      <div v-else-if="mapToolState.annotationMode === '航线'" class="annotation-list">
        <div v-for="route in filteredRoutes" :key="route.id" class="annotation-row route-row" :class="{ active: selectedRouteId === route.id, muted: !route.visible }" role="button" tabindex="0" @click="selectRoute(route.id)" @keydown.enter="selectRoute(route.id)" @keydown.space.prevent="selectRoute(route.id)">
          <svg class="annotation-type-icon" viewBox="0 0 24 24"><path :d="mdiRoutes" /></svg>
          <span>{{ route.name }}</span>
          <span class="annotation-actions">
            <button type="button" title="编辑名称" aria-label="编辑航线名称" @click.stop="editRoute(route.id, route.name, $event)"><svg viewBox="0 0 24 24"><path :d="mdiPencilOutline" /></svg></button>
            <button type="button" :title="route.visible ? '隐藏' : '显示'" :aria-label="route.visible ? '隐藏航线' : '显示航线'" @click.stop="toggleRouteVisibility(route.id)"><svg viewBox="0 0 24 24"><path :d="route.visible ? mdiEyeOutline : mdiEyeOffOutline" /></svg></button>
            <button type="button" title="删除" aria-label="删除航线" @click.stop="removeRoute(route.id, route.name)"><svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg></button>
          </span>
        </div>
        <div v-if="filteredRoutes.length === 0" class="annotation-empty">暂无匹配的航线</div>
      </div>
      <div v-else class="annotation-list marker-list">
        <div v-for="marker in filteredMarkers" :key="marker.id" class="annotation-row marker-row" :class="{ active: selectedMarkerId === marker.id, muted: !marker.visible }" role="button" tabindex="0" @click="selectMarker(marker.id)" @keydown.enter="selectMarker(marker.id)" @keydown.space.prevent="selectMarker(marker.id)">
          <span class="marker-list-icon" :class="`marker-type-${markerTypeKey(marker.type)}`"><svg viewBox="0 0 24 24"><path :d="markerTypeIcon(marker.type)" /></svg></span>
          <span>{{ marker.name }}</span>
          <span class="annotation-actions">
            <button type="button" title="编辑名称" aria-label="编辑标记名称" @click.stop="editMarker(marker.id, marker.name, $event)"><svg viewBox="0 0 24 24"><path :d="mdiPencilOutline" /></svg></button>
            <button type="button" :title="marker.visible ? '隐藏' : '显示'" :aria-label="marker.visible ? '隐藏标记' : '显示标记'" @click.stop="toggleMarkerVisibility(marker.id)"><svg viewBox="0 0 24 24"><path :d="marker.visible ? mdiEyeOutline : mdiEyeOffOutline" /></svg></button>
            <button type="button" title="删除" aria-label="删除标记" @click.stop="removeMarker(marker.id, marker.name)"><svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg></button>
          </span>
        </div>
        <div v-if="filteredMarkers.length === 0" class="annotation-empty">暂无匹配的标记</div>
      </div>

      <div v-if="regionPopoverMode" class="region-popover" :class="`arrow-${regionPopoverSide}`" :style="regionPopoverStyle">
        <header>
          <strong>{{ regionPopoverMode === 'create' ? '新增区域' : '编辑区域' }}</strong>
          <button type="button" title="关闭" aria-label="关闭" @click="cancelRegionPopover">×</button>
        </header>
        <div class="region-popover-body">
          <label for="region-popover-name">区域名称</label>
          <el-input id="region-popover-name" v-model.trim="regionName" maxlength="30" placeholder="请输入区域名称" :disabled="regionDrawingStarted" />
          <div v-if="regionPopoverMode === 'create'" class="region-draw-state" :class="{ completed: annotationState.draftPath.length >= 3 }">
            <svg viewBox="0 0 24 24"><path :d="mdiVectorPolygon" /></svg>
            <span>{{ regionDrawHint }}</span>
          </div>
        </div>
        <footer>
          <button type="button" class="dialog-button" @click="cancelRegionPopover">取消</button>
          <button v-if="regionPopoverMode === 'create'" type="button" class="dialog-button draw" :disabled="!regionName || regionDrawingStarted" @click="drawRegion">绘制</button>
          <button v-if="regionPopoverMode === 'create'" type="button" class="dialog-button primary" :disabled="annotationState.draftPath.length < 3" @click="confirmRegion">确定</button>
          <button v-else type="button" class="dialog-button primary" :disabled="!regionName" @click="confirmRegionEdit">确定</button>
        </footer>
      </div>

      <div v-if="routePopoverMode" class="region-popover route-popover" :class="`arrow-${regionPopoverSide}`" :style="regionPopoverStyle">
        <header>
          <strong>{{ routePopoverMode === 'create' ? '新增航线' : '编辑航线' }}</strong>
          <button type="button" title="关闭" aria-label="关闭" @click="cancelRoutePopover">×</button>
        </header>
        <div class="region-popover-body">
          <label for="route-popover-name">航线名称</label>
          <el-input id="route-popover-name" v-model.trim="routeName" maxlength="30" placeholder="请输入航线名称" :disabled="routeDrawingStarted" />
          <div v-if="routePopoverMode === 'create'" class="region-draw-state route-draw-state" :class="{ completed: annotationState.draftRoutePath.length >= 2 }">
            <svg viewBox="0 0 24 24"><path :d="mdiRoutes" /></svg>
            <span>{{ routeDrawHint }}</span>
          </div>
        </div>
        <footer>
          <button type="button" class="dialog-button" @click="cancelRoutePopover">取消</button>
          <button v-if="routePopoverMode === 'create'" type="button" class="dialog-button draw route-draw-button" :disabled="!routeName || routeDrawingStarted" @click="drawRoute">绘制</button>
          <button v-if="routePopoverMode === 'create'" type="button" class="dialog-button primary" :disabled="annotationState.draftRoutePath.length < 2" @click="confirmRoute">确定</button>
          <button v-else type="button" class="dialog-button primary" :disabled="!routeName" @click="confirmRouteEdit">确定</button>
        </footer>
      </div>

      <div v-if="markerPopoverMode" class="region-popover marker-popover" :class="`arrow-${regionPopoverSide}`" :style="regionPopoverStyle">
        <header>
          <strong>{{ markerPopoverMode === 'create' ? '新增标记' : '编辑标记' }}</strong>
          <button type="button" title="关闭" aria-label="关闭" @click="cancelMarkerPopover">×</button>
        </header>
        <div class="region-popover-body marker-popover-body">
          <label for="marker-popover-name">标记名称</label>
          <el-input id="marker-popover-name" v-model.trim="markerName" maxlength="30" placeholder="请输入标记名称" :disabled="markerDrawingStarted" />
          <template v-if="markerPopoverMode === 'create'">
            <label for="marker-popover-type">标记类型</label>
            <div class="marker-type-select">
              <span :class="`marker-type-${markerTypeKey(markerType)}`"><svg viewBox="0 0 24 24"><path :d="markerTypeIcon(markerType)" /></svg></span>
              <el-select id="marker-popover-type" v-model="markerType" :disabled="markerDrawingStarted" popper-class="marker-type-options">
                <el-option v-for="option in markerTypes" :key="option.value" :label="option.value" :value="option.value">
                  <span class="marker-option"><span :class="`marker-type-${markerTypeKey(option.value)}`"><svg viewBox="0 0 24 24"><path :d="option.icon" /></svg></span>{{ option.value }}</span>
                </el-option>
              </el-select>
            </div>
            <div class="region-draw-state marker-draw-state" :class="{ completed: annotationState.draftMarkerPosition }">
              <span :class="`marker-type-${markerTypeKey(markerType)}`"><svg viewBox="0 0 24 24"><path :d="markerTypeIcon(markerType)" /></svg></span>
              <span>{{ markerDrawHint }}</span>
            </div>
          </template>
        </div>
        <footer>
          <button type="button" class="dialog-button" @click="cancelMarkerPopover">取消</button>
          <button v-if="markerPopoverMode === 'create'" type="button" class="dialog-button draw marker-draw-button" :disabled="!markerName || markerDrawingStarted" @click="drawMarker">绘制</button>
          <button v-if="markerPopoverMode === 'create'" type="button" class="dialog-button primary" :disabled="!annotationState.draftMarkerPosition" @click="confirmMarker">确定</button>
          <button v-else type="button" class="dialog-button primary" :disabled="!markerName" @click="confirmMarkerEdit">确定</button>
        </footer>
      </div>
    </template>

    <template v-else-if="mapToolState.activeTool === '地图'">
      <div class="map-settings-content">
        <section class="map-setting-section">
          <header class="map-setting-title"><svg viewBox="0 0 24 24"><path :d="mdiLayersOutline" /></svg><strong>地图类型</strong></header>
          <div class="map-type-grid">
            <button v-for="item in mapTypeOptions" :key="item.name" type="button" class="map-type-card" :class="{ active: mapToolState.mapType === item.name }" @click="mapToolState.mapType = item.name">
              <span class="map-preview-image"><img :src="item.image" :alt="`${item.name}预览`" /><i><svg viewBox="0 0 24 24"><path :d="item.icon" /></svg></i></span>
              <span class="map-type-card-footer"><span>{{ item.name }}</span><i aria-hidden="true"></i></span>
            </button>
          </div>
        </section>

        <section class="map-setting-section">
          <header class="map-setting-title"><svg viewBox="0 0 24 24"><path :d="mdiCubeOutline" /></svg><strong>地图维度</strong></header>
          <div class="map-dimension-segment">
            <button v-for="item in mapDimensionOptions" :key="item.name" type="button" :class="{ active: mapToolState.mapDimension === item.name }" @click="mapToolState.mapDimension = item.name">
              <svg viewBox="0 0 24 24"><path :d="item.icon" /></svg><span>{{ item.name }}</span>
            </button>
          </div>
        </section>

        <section class="map-setting-section heatmap-section">
          <header class="map-setting-title"><svg viewBox="0 0 24 24"><path :d="mdiFire" /></svg><strong>热力图</strong></header>
          <label class="heatmap-switch-row">
            <span><strong>航迹热力图</strong><small>{{ mapToolState.heatmapEnabled ? '已开启' : '已关闭' }}</small></span>
            <input v-model="mapToolState.heatmapEnabled" type="checkbox" />
            <i aria-hidden="true"><b></b></i>
          </label>
        </section>
      </div>
    </template>

    <template v-else-if="mapToolState.activeTool === '绘制'">
      <button v-for="item in drawTools" :key="item.name" class="drawing-option" :class="{ active: mapToolState.selectedDrawTool === item.name }" type="button" @click="activateDrawTool(item.name)">
        <span class="drawing-tool-icon"><svg viewBox="0 0 24 24"><path :d="drawToolIcon(item.name)" /></svg></span>
        <span><strong>{{ item.name }}</strong><small>{{ item.description }}</small></span>
      </button>
    </template>

    <template v-else-if="mapToolState.activeTool === '测量'">
      <button v-for="item in measureTools" :key="item.name" class="measure-option" :class="{ active: mapToolState.selectedMeasureTool === item.name }" type="button" @click="activateMeasureTool(item.name)">
        <span class="measure-tool-icon"><svg viewBox="0 0 24 24"><path :d="measureToolIcon(item.name)" /></svg></span><span>{{ item.name }}</span>
      </button>
    </template>
  </section>

</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { mdiAirplane, mdiAirplaneTakeoff, mdiAlertCircleOutline, mdiAnchor, mdiBellOffOutline, mdiChartBar, mdiChevronDown, mdiChevronRight, mdiCircleOutline, mdiCircleSmall, mdiCubeOutline, mdiDeleteOutline, mdiEraser, mdiEyeOffOutline, mdiEyeOutline, mdiFerry, mdiFilterVariant, mdiFire, mdiFolder, mdiFolderOpen, mdiLan, mdiLasso, mdiLayersOutline, mdiMagnify, mdiMapMarker, mdiMapMarkerDistance, mdiMapOutline, mdiNavigation, mdiParking, mdiPencilOutline, mdiPier, mdiPlus, mdiRectangleOutline, mdiRoutes, mdiRuler, mdiSatelliteVariant, mdiShieldHomeOutline, mdiTriangleOutline, mdiVectorPolygon, mdiVectorPolyline, mdiVectorSquare, mdiWarehouse, mdiWeatherPartlyCloudy } from '@mdi/js'
import { drawTools, measureTools } from '../mock/mapToolData'
import type { FavoriteTarget } from '../mock/mapToolData'
import { entityTargets } from '../mock/entityData'
import { militaryBaseTargets } from '../mock/militaryBaseData'
import { portTargets } from '../mock/portData'
import { newsEventTargets } from '../mock/newsEventData'
import { shipTargets } from '../mock/shipData'
import type { MapMarkerType } from '../types/annotation'
import { annotationState, cancelMarkerDrawing, cancelRegionDrawing, cancelRouteDrawing, deleteMarker, deleteRegion, deleteRoute, focusMarker, focusRegion, focusRoute, renameMarker, renameRegion, renameRoute, requestMarkerDrawing, requestRegionDrawing, requestRouteDrawing, saveDraftMarker, saveDraftRegion, saveDraftRoute, toggleMarkerVisibility, toggleRegionVisibility, toggleRouteVisibility } from '../stores/annotationStore'
import { addFavoriteGroup, favoriteState, toggleFavoriteGroup } from '../stores/favoriteStore'
import { clearEntitySelection, locateSelectedTarget, selectEntity, selectMilitaryBase, selectPort, selectShip } from '../stores/entityStore'
import { locateSelectedNewsEvent, selectNewsEvent } from '../stores/newsEventStore'
import { environmentState, selectEnvironmentEntity } from '../stores/environmentStore'
import { activateDrawTool, activateMeasureTool, closeMapTool, mapToolState, type DrawToolName, type MeasureToolName } from '../stores/mapToolStore'
import baseMapImage from '../static/image/基础地图.jpg'
import satelliteMapImage from '../static/image/卫星地图.jpg'
import SmartAssistantPanel from './SmartAssistantPanel.vue'
import GeofencePanel from './GeofencePanel.vue'
import ThreatAssessmentPanel from './ThreatAssessmentPanel.vue'
import FriendlyDefensePanel from './FriendlyDefensePanel.vue'
import EventAlertPanel from './EventAlertPanel.vue'

const isMenu = computed(() => mapToolState.activeTool === '绘制' || mapToolState.activeTool === '测量')
const favoriteKeyword = ref('')
const annotationKeyword = ref('')
const selectedRegionId = ref('')
const selectedRouteId = ref('')
const selectedMarkerId = ref('')
const regionPopoverMode = ref<'create' | 'edit' | null>(null)
const routePopoverMode = ref<'create' | 'edit' | null>(null)
const markerPopoverMode = ref<'create' | 'edit' | null>(null)
const editingRegionId = ref('')
const editingRouteId = ref('')
const editingMarkerId = ref('')
const regionPopoverPosition = ref({ top: 90, left: 350 })
const regionPopoverSide = ref<'left' | 'right'>('right')
const regionName = ref('')
const routeName = ref('')
const markerName = ref('')
const markerType = ref<MapMarkerType>('通用')
const regionDrawingStarted = ref(false)
const routeDrawingStarted = ref(false)
const markerDrawingStarted = ref(false)
const annotationTabs = [
  { name: '区域', icon: mdiVectorPolygon },
  { name: '航线', icon: mdiRoutes },
  { name: '标记', icon: mdiMapMarker }
]
const mapTypeOptions = [
  { name: '基础地图', image: baseMapImage, icon: mdiMapOutline },
  { name: '卫星地图', image: satelliteMapImage, icon: mdiSatelliteVariant }
]
const mapDimensionOptions = [
  { name: '3维地图', icon: mdiCubeOutline },
  { name: '2维地图', icon: mdiMapOutline }
]
const drawToolIcons: Record<DrawToolName, string> = {
  多边形: mdiVectorPolygon,
  套索: mdiLasso,
  矩形: mdiRectangleOutline,
  圆: mdiCircleOutline,
  直线: mdiVectorPolyline,
  点: mdiCircleSmall,
  清除: mdiEraser
}
const measureToolIcons: Record<MeasureToolName, string> = {
  空间距离: mdiMapMarkerDistance,
  空间面积: mdiVectorSquare,
  三角测量: mdiTriangleOutline,
  清除: mdiEraser
}
const markerTypes: Array<{ value: MapMarkerType; icon: string }> = [
  { value: '通用', icon: mdiMapMarker },
  { value: '泊位', icon: mdiParking },
  { value: '锚地', icon: mdiAnchor },
  { value: '港口', icon: mdiWarehouse },
  { value: '码头', icon: mdiPier }
]

const filteredRegions = computed(() => {
  const keyword = annotationKeyword.value.toLocaleLowerCase('zh-CN')
  return keyword ? annotationState.regions.filter((region) => region.name.toLocaleLowerCase('zh-CN').includes(keyword)) : annotationState.regions
})

const filteredRoutes = computed(() => {
  const keyword = annotationKeyword.value.toLocaleLowerCase('zh-CN')
  return keyword ? annotationState.routes.filter((route) => route.name.toLocaleLowerCase('zh-CN').includes(keyword)) : annotationState.routes
})

const filteredMarkers = computed(() => {
  const keyword = annotationKeyword.value.toLocaleLowerCase('zh-CN')
  return keyword ? annotationState.markers.filter((marker) => marker.name.toLocaleLowerCase('zh-CN').includes(keyword)) : annotationState.markers
})

const regionDrawHint = computed(() => {
  if (annotationState.draftPath.length >= 3) return '区域绘制完成，可以点击确定保存'
  if (regionDrawingStarted.value) return '请在地图上依次点击顶点，双击结束绘制'
  return '填写名称后点击绘制，在地图上勾画区域边界'
})

const routeDrawHint = computed(() => {
  if (annotationState.draftRoutePath.length >= 2) return '航线绘制完成，可以点击确定保存'
  if (routeDrawingStarted.value) return '请在地图上依次点击航点，双击结束绘制'
  return '填写名称后点击绘制，在地图上勾画航线路径'
})

const markerDrawHint = computed(() => {
  if (annotationState.draftMarkerPosition) return '标记放置完成，可以点击确定保存'
  if (markerDrawingStarted.value) return '请在地图上点击需要放置标记的位置'
  return '填写名称并选择类型后，点击绘制放置标记'
})

const regionPopoverStyle = computed(() => ({
  top: `${regionPopoverPosition.value.top}px`,
  left: `${regionPopoverPosition.value.left}px`
}))

const filteredFavoriteGroups = computed(() => {
  const keyword = favoriteKeyword.value.toLocaleLowerCase('zh-CN')
  if (!keyword) return favoriteState.groups
  return favoriteState.groups.flatMap((group) => {
    const groupMatched = group.title.toLocaleLowerCase('zh-CN').includes(keyword)
    const items = groupMatched ? group.items : group.items.filter((item) => item.name.toLocaleLowerCase('zh-CN').includes(keyword))
    return groupMatched || items.length > 0 ? [{ ...group, items }] : []
  })
})

async function createFavoriteGroup() {
  try {
    const { value } = await ElMessageBox.prompt('请输入新的关注分组名称', '创建分组', {
      confirmButtonText: '创建',
      cancelButtonText: '取消',
      customClass: 'dark-message-box',
      inputPlaceholder: '分组名称',
      inputPattern: /\S+/,
      inputErrorMessage: '分组名称不能为空'
    })
    const title = value.trim()
    if (!addFavoriteGroup(title)) {
      ElMessage.warning('已存在同名分组')
      return
    }
    ElMessage.success('分组创建成功')
  } catch {
    // 用户取消创建时不需要提示。
  }
}

function targetIcon(type: FavoriteTarget['type']) {
  if (type === '识别舰艇') return mdiFerry
  if (type === '机场') return mdiAirplaneTakeoff
  if (type === '通信网') return mdiLan
  if (type === '港口') return mdiAnchor
  if (type === '军事基地') return mdiShieldHomeOutline
  if (type === '区域事件') return mdiAlertCircleOutline
  if (type === '天气') return mdiWeatherPartlyCloudy
  if (type === '洋流') return mdiNavigation
  return mdiAirplane
}

function favoriteTargetTypeKey(type: FavoriteTarget['type']) {
  if (type === '识别舰艇') return 'ship'
  if (type === '军用飞机') return 'military'
  if (type === '电子目标') return 'electronic'
  if (type === '雷达目标') return 'radar'
  if (type === '通信目标') return 'communication'
  if (type === '机场') return 'airport'
  if (type === '通信网') return 'network'
  if (type === '港口') return 'port'
  if (type === '军事基地') return 'base'
  if (type === '区域事件') return 'event'
  if (type === '天气') return 'weather'
  return 'marine'
}

function openFavoriteTarget(target: FavoriteTarget) {
  if (target.type === '识别舰艇') {
    if (!shipTargets.some((item) => item.id === target.id)) return
    selectShip(target.id)
    locateSelectedTarget()
    return
  }
  if (target.type === '军事基地') {
    if (!militaryBaseTargets.some((item) => item.id === target.id)) return
    clearEntitySelection()
    selectMilitaryBase(target.id)
    locateSelectedTarget()
    return
  }
  if (target.type === '港口') {
    if (!portTargets.some((item) => item.id === target.id)) return
    clearEntitySelection()
    selectPort(target.id)
    locateSelectedTarget()
    return
  }
  if (target.type === '区域事件') {
    if (!newsEventTargets.some((item) => item.id === target.id)) return
    clearEntitySelection()
    selectNewsEvent(target.id)
    locateSelectedNewsEvent()
    return
  }
  if (target.type === '天气' || target.type === '洋流') {
    const source = target.type === '天气' ? environmentState.weather : environmentState.marine
    if (!source.some((item) => item.id === target.id)) return
    clearEntitySelection()
    selectEnvironmentEntity(target.type, target.id)
    return
  }
  if (!entityTargets.some((item) => item.id === target.id)) return
  selectEntity(target.id)
  locateSelectedTarget()
}

function drawToolIcon(name: string) {
  return drawToolIcons[name as DrawToolName] ?? mdiVectorPolygon
}

function measureToolIcon(name: string) {
  return measureToolIcons[name as MeasureToolName] ?? mdiRuler
}

function markerTypeIcon(type: MapMarkerType) {
  return markerTypes.find((item) => item.value === type)?.icon ?? mdiMapMarker
}

function markerTypeKey(type: MapMarkerType) {
  return ({ 通用: 'general', 泊位: 'berth', 锚地: 'anchor', 港口: 'port', 码头: 'pier' } as Record<MapMarkerType, string>)[type]
}

function placeRegionPopover(event: MouseEvent) {
  const trigger = event.currentTarget as HTMLElement
  const panel = trigger.closest('.map-tool-panel') as HTMLElement | null
  if (!panel) return
  const triggerRect = trigger.getBoundingClientRect()
  const panelRect = panel.getBoundingClientRect()
  const popoverWidth = 300
  const showAtRight = window.innerWidth - triggerRect.right > popoverWidth + 18
  regionPopoverSide.value = showAtRight ? 'right' : 'left'
  regionPopoverPosition.value = {
    top: Math.max(44, triggerRect.top - panelRect.top - 8),
    left: showAtRight
      ? triggerRect.right - panelRect.left + 10
      : triggerRect.left - panelRect.left - popoverWidth - 10
  }
}

function selectAnnotationTab(name: string) {
  if (mapToolState.annotationMode === name) return
  if (regionDrawingStarted.value) cancelRegionDrawing()
  if (routeDrawingStarted.value) cancelRouteDrawing()
  if (markerDrawingStarted.value) cancelMarkerDrawing()
  regionPopoverMode.value = null
  routePopoverMode.value = null
  markerPopoverMode.value = null
  regionDrawingStarted.value = false
  routeDrawingStarted.value = false
  markerDrawingStarted.value = false
  mapToolState.annotationMode = name
}

function createAnnotation(event: MouseEvent) {
  if (regionDrawingStarted.value) cancelRegionDrawing()
  if (routeDrawingStarted.value) cancelRouteDrawing()
  if (markerDrawingStarted.value) cancelMarkerDrawing()
  placeRegionPopover(event)
  regionPopoverMode.value = null
  routePopoverMode.value = null
  markerPopoverMode.value = null
  regionDrawingStarted.value = false
  routeDrawingStarted.value = false
  markerDrawingStarted.value = false
  if (mapToolState.annotationMode === '标记') {
    markerName.value = ''
    markerType.value = '通用'
    editingMarkerId.value = ''
    markerPopoverMode.value = 'create'
    return
  }
  if (mapToolState.annotationMode === '航线') {
    routeName.value = ''
    editingRouteId.value = ''
    routePopoverMode.value = 'create'
    return
  }
  regionName.value = ''
  editingRegionId.value = ''
  regionPopoverMode.value = 'create'
}

function drawRegion() {
  if (!regionName.value) {
    ElMessage.warning('请输入区域名称')
    return
  }
  requestRegionDrawing(regionName.value)
  regionDrawingStarted.value = true
}

function confirmRegion() {
  if (!saveDraftRegion()) {
    ElMessage.warning('请先在地图上完成区域绘制')
    return
  }
  regionPopoverMode.value = null
  regionDrawingStarted.value = false
  ElMessage.success('区域保存成功')
}

function cancelRegionPopover() {
  if (regionPopoverMode.value === 'create') cancelRegionDrawing()
  regionPopoverMode.value = null
  editingRegionId.value = ''
  regionDrawingStarted.value = false
}

function selectRegion(id: string) {
  selectedRegionId.value = id
  focusRegion(id)
}

function drawRoute() {
  if (!routeName.value) {
    ElMessage.warning('请输入航线名称')
    return
  }
  requestRouteDrawing(routeName.value)
  routeDrawingStarted.value = true
}

function confirmRoute() {
  if (!saveDraftRoute()) {
    ElMessage.warning('请先在地图上完成航线绘制')
    return
  }
  routePopoverMode.value = null
  routeDrawingStarted.value = false
  ElMessage.success('航线保存成功')
}

function cancelRoutePopover() {
  if (routePopoverMode.value === 'create') cancelRouteDrawing()
  routePopoverMode.value = null
  editingRouteId.value = ''
  routeDrawingStarted.value = false
}

function selectRoute(id: string) {
  selectedRouteId.value = id
  focusRoute(id)
}

function editRoute(id: string, currentName: string, event: MouseEvent) {
  if (regionDrawingStarted.value) cancelRegionDrawing()
  if (routeDrawingStarted.value) cancelRouteDrawing()
  regionPopoverMode.value = null
  placeRegionPopover(event)
  editingRouteId.value = id
  routeName.value = currentName
  routeDrawingStarted.value = false
  routePopoverMode.value = 'edit'
}

function confirmRouteEdit() {
  if (!editingRouteId.value || !routeName.value) return
  renameRoute(editingRouteId.value, routeName.value)
  routePopoverMode.value = null
  editingRouteId.value = ''
  ElMessage.success('航线名称已更新')
}

function drawMarker() {
  if (!markerName.value) {
    ElMessage.warning('请输入标记名称')
    return
  }
  requestMarkerDrawing(markerName.value, markerType.value)
  markerDrawingStarted.value = true
}

function confirmMarker() {
  if (!saveDraftMarker()) {
    ElMessage.warning('请先在地图上放置标记')
    return
  }
  markerPopoverMode.value = null
  markerDrawingStarted.value = false
  ElMessage.success('标记保存成功')
}

function cancelMarkerPopover() {
  if (markerPopoverMode.value === 'create') cancelMarkerDrawing()
  markerPopoverMode.value = null
  editingMarkerId.value = ''
  markerDrawingStarted.value = false
}

function selectMarker(id: string) {
  selectedMarkerId.value = id
  focusMarker(id)
}

function editMarker(id: string, currentName: string, event: MouseEvent) {
  if (regionDrawingStarted.value) cancelRegionDrawing()
  if (routeDrawingStarted.value) cancelRouteDrawing()
  if (markerDrawingStarted.value) cancelMarkerDrawing()
  regionPopoverMode.value = null
  routePopoverMode.value = null
  placeRegionPopover(event)
  editingMarkerId.value = id
  markerName.value = currentName
  markerDrawingStarted.value = false
  markerPopoverMode.value = 'edit'
}

function confirmMarkerEdit() {
  if (!editingMarkerId.value || !markerName.value) return
  renameMarker(editingMarkerId.value, markerName.value)
  markerPopoverMode.value = null
  editingMarkerId.value = ''
  ElMessage.success('标记名称已更新')
}

function editRegion(id: string, currentName: string, event: MouseEvent) {
  if (regionDrawingStarted.value) cancelRegionDrawing()
  placeRegionPopover(event)
  editingRegionId.value = id
  regionName.value = currentName
  regionDrawingStarted.value = false
  regionPopoverMode.value = 'edit'
}

function confirmRegionEdit() {
  if (!editingRegionId.value || !regionName.value) return
  renameRegion(editingRegionId.value, regionName.value)
  regionPopoverMode.value = null
  editingRegionId.value = ''
  ElMessage.success('区域名称已更新')
}

async function removeRegion(id: string, name: string) {
  try {
    await ElMessageBox.confirm(`确定删除区域“${name}”吗？`, '删除区域', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      customClass: 'dark-message-box'
    })
    deleteRegion(id)
    if (selectedRegionId.value === id) selectedRegionId.value = ''
    ElMessage.success('区域已删除')
  } catch {
    // 用户取消删除时不需要提示。
  }
}

async function removeRoute(id: string, name: string) {
  try {
    await ElMessageBox.confirm(`确定删除航线“${name}”吗？`, '删除航线', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      customClass: 'dark-message-box'
    })
    deleteRoute(id)
    if (selectedRouteId.value === id) selectedRouteId.value = ''
    ElMessage.success('航线已删除')
  } catch {
    // 用户取消删除时不需要提示。
  }
}

async function removeMarker(id: string, name: string) {
  try {
    await ElMessageBox.confirm(`确定删除标记“${name}”吗？`, '删除标记', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      customClass: 'dark-message-box'
    })
    deleteMarker(id)
    if (selectedMarkerId.value === id) selectedMarkerId.value = ''
    ElMessage.success('标记已删除')
  } catch {
    // 用户取消删除时不需要提示。
  }
}
</script>
