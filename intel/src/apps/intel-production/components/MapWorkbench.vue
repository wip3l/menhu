<template>
  <div class="ip-workbench">
    <!-- 中间:地图 -->
    <div class="ip-workbench-map">
      <AMapGis
        :interactive="drawing"
        :draft-coords="draft"
        :areas="mapAreas"
        :points="demoPoints"
        :viewport="viewport"
        height="100%"
        @map-click="onMapClick"
      />

      <!-- 顶部控件区:GIS 触发按钮组 + 工具栏 -->
      <div class="wb-map-controls">
        <div class="wb-trigger-group">
          <button
            type="button"
            class="wb-trigger"
            :class="{ 'is-active': typesOpen }"
            :title="$t('intelProduction.views.shared.workbench.setTypes')"
            @click="typesOpen = !typesOpen"
          >
            <i class="iconfont icon-analysis"></i>
            <span>{{ $t('intelProduction.views.shared.workbench.setTypes') }}</span>
          </button>
          <button
            type="button"
            class="wb-trigger"
            :class="{ 'is-active': timeOpen }"
            :title="$t('intelProduction.views.shared.workbench.setTime')"
            @click="timeOpen = !timeOpen"
          >
            <i class="iconfont icon-time"></i>
            <span>{{ $t('intelProduction.views.shared.workbench.setTime') }}</span>
          </button>
          <button
            type="button"
            class="wb-trigger"
            :class="{ 'is-active': regionMenuOpen }"
            :title="$t('intelProduction.views.shared.workbench.setRegion')"
            @click="regionMenuOpen = !regionMenuOpen"
          >
            <i class="iconfont icon-spatio-temporal"></i>
            <span>{{ $t('intelProduction.views.shared.workbench.setRegion') }}</span>
          </button>
          <el-button type="primary" size="small" class="wb-run-cta" @click="emit('analyze')">
            <i class="iconfont icon-analysis" style="margin-right: 4px"></i>
            {{ $t('intelProduction.startAnalysis') }}
          </el-button>
        </div>
        <!-- 区域范围菜单:手动圈选 / 区域推荐 -->
        <div v-if="regionMenuOpen" class="wb-region-menu">
          <button type="button" class="wb-region-menu-item" @click="onManualDraw">
            <i class="iconfont icon-search"></i>
            <span>{{ $t('intelProduction.views.shared.workbench.manualDraw') }}</span>
          </button>
          <button type="button" class="wb-region-menu-item" @click="onOpenRecommend">
            <i class="iconfont icon-god-eyes"></i>
            <span>{{ $t('intelProduction.views.shared.workbench.recommended') }}</span>
          </button>
        </div>
        <!-- 圈选/保存/分析工具栏:默认隐藏,选择"手动圈选"后显示 -->
        <div v-if="drawToolbarVisible" class="ip-workbench-toolbar wb-toolbar">
          <template v-if="!drawing">
            <el-button size="small" type="primary" @click="startDraw">
              <i class="iconfont icon-search" style="margin-right: 4px"></i>
              {{ $t('intelProduction.views.shared.workbench.draw') }}
            </el-button>
          </template>
          <template v-else>
            <span class="wb-drawing-tip">{{ $t('intelProduction.views.shared.workbench.drawing') }}</span>
            <el-button size="small" type="primary" @click="finishDraw">
              {{ $t('intelProduction.views.shared.workbench.finishDraw') }}
            </el-button>
            <el-button size="small" @click="cancelDraw">
              {{ $t('intelProduction.views.shared.workbench.cancelDraw') }}
            </el-button>
          </template>
          <el-button size="small" @click="saveRegion">
            {{ $t('intelProduction.views.shared.workbench.saveRegion') }}
          </el-button>
          <el-button size="small" type="primary" @click="emit('analyze')">
            <i class="iconfont icon-analysis" style="margin-right: 4px"></i>
            {{ $t('intelProduction.startAnalysis') }}
          </el-button>
        </div>
      </div>

      <!-- 浮层:对象类型 -->
      <div v-if="typesOpen" class="wb-float-panel wb-types-panel">
        <div class="wb-panel-title">
          <i class="iconfont icon-analysis"></i>
          {{ $t('intelProduction.views.shared.workbench.typePanel') }}
          <button type="button" class="wb-collapse-btn" @click="typesOpen = false">
            <span>{{ $t('intelProduction.views.shared.workbench.collapse') }}</span>
            <i class="iconfont icon-enter wb-collapse-icon"></i>
          </button>
        </div>
        <div class="wb-type-list">
          <div v-for="item in typeRows" :key="item.key" class="ip-workbench-type-row">
            <div class="wb-type-info">
              <i class="iconfont" :class="item.icon"></i>
              <span class="wb-type-name">{{ $t(`intelProduction.views.shared.workbench.types.${item.key}`) }}</span>
              <span class="wb-type-count">{{ item.count }}</span>
            </div>
            <div class="wb-type-actions">
              <el-button
                link
                size="small"
                class="wb-filter-btn"
                :class="{ 'is-applied': filters[item.key] }"
                :title="$t('intelProduction.views.shared.workbench.filterTitle')"
                @click="openFilter(item)"
              >
                <i class="iconfont icon-filter"></i>
              </el-button>
              <el-switch v-model="item.on" size="small" />
            </div>
          </div>
        </div>
      </div>

      <!-- 浮层:时间范围 -->
      <div v-if="timeOpen" class="wb-float-panel wb-time-panel">
        <div class="wb-float-head">
          <span>{{ $t('intelProduction.views.shared.workbench.setTime') }}</span>
          <button type="button" class="wb-x-btn" @click="timeOpen = false">
            <i class="iconfont icon-close"></i>
          </button>
        </div>
        <el-date-picker
          v-model="timeRange"
          type="datetimerange"
          size="small"
          value-format="YYYY-MM-DD HH:mm"
          range-separator="~"
          style="width: 100%"
          :start-placeholder="$t('datePicker.startTime')"
          :end-placeholder="$t('datePicker.endTime')"
        />
      </div>

      <!-- 浮层:区域推荐(不默认上图,点加号上图) -->
      <div v-if="recommendOpen" class="wb-float-panel wb-recommend-panel">
        <div class="wb-panel-title">
          <i class="iconfont icon-god-eyes"></i>
          {{ $t('intelProduction.views.shared.workbench.recommended') }}
          <button type="button" class="wb-collapse-btn" @click="recommendOpen = false">
            <span>{{ $t('intelProduction.views.shared.workbench.collapse') }}</span>
            <i class="iconfont icon-enter wb-collapse-icon"></i>
          </button>
        </div>
        <div class="wb-region-list">
          <div v-for="region in recommended" :key="region.id" class="ip-workbench-region-row">
            <span class="wb-region-name" :title="region.note">{{ region.name }}</span>
            <el-button
              link
              size="small"
              class="wb-add-btn"
              :class="{ 'is-on': activeAreaIds.includes(region.id) }"
              :title="activeAreaIds.includes(region.id)
                ? $t('intelProduction.views.shared.workbench.removeFromMap')
                : $t('intelProduction.views.shared.workbench.addToMap')"
              @click="toggleRecommend(region)"
            >
              <i class="iconfont icon-add"></i>
            </el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧:任务摘要与已保存区域 -->
    <div class="ip-workbench-side wb-side">
      <div v-if="task" class="wb-task-meta">
        <div class="wb-panel-title">
          <i class="iconfont icon-analysis"></i>
          当前分析任务配置
        </div>
        <div class="wb-meta-rows">
          <div><span>任务名称</span><strong :title="task.name">{{ task.name }}</strong></div>
          <div><span>目标范围</span><strong>{{ task.scope || '全战区目标' }}</strong></div>
          <div><span>历史窗口</span><strong>{{ task.range || '2026-04-01 ~ 2026-09-30' }}</strong></div>
          <div><span>已选空域</span><strong>{{ mapAreas.length ? mapAreas.map((a) => a.name).join('、') : '不限区域（全战区）' }}</strong></div>
        </div>
      </div>

      <div class="wb-panel-title">
        <i class="iconfont icon-god-eyes"></i>
        {{ $t('intelProduction.views.shared.workbench.savedRegions') }}
      </div>
      <div class="wb-region-list">
        <div v-for="(region, index) in savedRegions" :key="region.name + index" class="ip-workbench-region-row">
          <span class="wb-region-name" :title="region.name">{{ region.name }}</span>
          <el-button link size="small" @click="locateRegion(region)">
            {{ $t('intelProduction.views.shared.workbench.locate') }}
          </el-button>
          <el-button link size="small" type="danger" @click="removeRegion(index)">
            {{ $t('intelProduction.views.shared.workbench.delete') }}
          </el-button>
        </div>
        <div v-if="!savedRegions.length" class="wb-region-empty">
          {{ $t('intelProduction.views.shared.workbench.emptyRegions') }}
        </div>
      </div>
      <div class="wb-side-footer">
        <el-button class="wb-back-btn" type="primary" @click="emit('analyze')">
          <i class="iconfont icon-analysis" style="margin-right: 4px"></i>
          {{ $t('intelProduction.startAnalysis') }}
        </el-button>
        <el-button class="wb-back-btn" @click="emit('back')">
          <i class="iconfont icon-back" style="margin-right: 4px"></i>
          {{ $t('intelProduction.views.shared.workbench.backToList') }}
        </el-button>
      </div>
    </div>

    <!-- 过滤条件弹窗 -->
    <FilterDialog
      v-model="filterDialogOpen"
      :type-key="filterTypeKey"
      :initial="filters[filterTypeKey]"
      @confirm="onFilterConfirm"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage, ElMessageBox } from 'element-plus'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import FilterDialog from '@/apps/intel-production/components/FilterDialog.vue'
import { AIRPORTS, AREAS } from '@/apps/intel-production/data/world.js'

const { t } = useI18n()

const props = defineProps({
  task: { type: Object, default: null },
})

const emit = defineEmits(['back', 'analyze'])

// ================= 对象类型(演示数据) =================
const typeRows = ref([
  { key: 'electronic', icon: 'icon-analysis', count: 731, on: true },
  { key: 'comm', icon: 'icon-radio', count: 90, on: true },
  { key: 'radar', icon: 'icon-god-eyes', count: 90, on: true },
  { key: 'airport', icon: 'icon-landing', count: 9, on: false },
  { key: 'net', icon: 'icon-connection', count: 24, on: false },
])

// ================= 浮层面板开关 =================
const typesOpen = ref(false)
const timeOpen = ref(false)
const regionMenuOpen = ref(false)
const recommendOpen = ref(false)
// 圈选工具栏(圈选区域/保存区域/开始分析)默认隐藏,手动圈选后显示
const drawToolbarVisible = ref(false)

// ================= 过滤条件 =================
const filters = ref({})
const filterDialogOpen = ref(false)
const filterTypeKey = ref('electronic')

const openFilter = (item) => {
  filterTypeKey.value = item.key
  filterDialogOpen.value = true
}

const onFilterConfirm = ({ typeKey, logic, conditions }) => {
  filters.value = { ...filters.value, [typeKey]: { logic, conditions } }
  ElMessage.success(t('intelProduction.views.shared.workbench.filterApplied'))
}

// ================= 中间:地图与圈选 =================
const drawing = ref(false)
const draft = ref([])
const viewport = ref(null)
const timeRange = ref(null)

const demoPoints = computed(() =>
  AIRPORTS.slice(0, 10).map((ap) => ({
    name: ap.name.replace(/空军基地.*$/, ''),
    lon: ap.lon,
    lat: ap.lat,
    kind: 'airport',
    color: ap.relation === '友方' ? '#4ad6a8' : '#e6b01d',
  }))
)

const savedRegions = ref([])

// 区域推荐:自动挂载当前任务对应的监测空域(若未指定则默认展示 A1 / B1)
const recommended = AREAS
const initialArea = AREAS.find((a) => props.task?.area && props.task.area.includes(a.name))
const activeAreaIds = ref(initialArea ? [initialArea.id] : ['TA-A1', 'TA-B1'])

const savedAreas = computed(() =>
  savedRegions.value.map((r) => ({ name: r.name, kind: 'temp', coords: r.coords, color: '#f0c53a' }))
)

// 地图区域图层:已上图的推荐区域 + 用户已保存区域
const mapAreas = computed(() => [
  ...recommended
    .filter((a) => activeAreaIds.value.includes(a.id))
    .map((a) => ({ name: a.name, kind: a.kind, coords: a.coords, color: a.color })),
  ...savedAreas.value,
])

const onManualDraw = () => {
  regionMenuOpen.value = false
  drawToolbarVisible.value = true
  startDraw()
}

const onOpenRecommend = () => {
  regionMenuOpen.value = false
  recommendOpen.value = true
}

const toggleRecommend = (region) => {
  const idx = activeAreaIds.value.indexOf(region.id)
  if (idx > -1) activeAreaIds.value.splice(idx, 1)
  else activeAreaIds.value.push(region.id)
}

const onMapClick = ({ lon, lat }) => {
  draft.value.push([lon, lat])
}

const startDraw = () => {
  draft.value = []
  drawing.value = true
}

const finishDraw = () => {
  if (draft.value.length < 3) {
    ElMessage.warning(t('intelProduction.views.shared.workbench.needPoints'))
    return
  }
  drawing.value = false
}

const cancelDraw = () => {
  draft.value = []
  drawing.value = false
}

const saveRegion = async () => {
  if (draft.value.length < 3) {
    ElMessage.warning(t('intelProduction.views.shared.workbench.needPoints'))
    return
  }
  try {
    const { value } = await ElMessageBox.prompt(
      t('intelProduction.views.shared.workbench.regionNamePlaceholder'),
      t('intelProduction.views.shared.workbench.saveRegion'),
      {
        confirmButtonText: t('oper.confirm'),
        cancelButtonText: t('oper.cancel'),
        inputValue: `临时分析区域${savedRegions.value.length + 1}`,
      }
    )
    const name = (value || '').trim() || `临时分析区域${savedRegions.value.length + 1}`
    savedRegions.value.push({ name, coords: [...draft.value] })
    draft.value = []
    drawing.value = false
    ElMessage.success(t('intelProduction.views.shared.workbench.regionSaved'))
  } catch {
    /* 用户取消 */
  }
}

// ================= 右侧:已保存区域 =================
const locateRegion = (region) => {
  const lons = region.coords.map((c) => c[0])
  const lats = region.coords.map((c) => c[1])
  viewport.value = {
    lonMin: Math.min(...lons),
    lonMax: Math.max(...lons),
    latMin: Math.min(...lats),
    latMax: Math.max(...lats),
  }
}

const removeRegion = async (index) => {
  try {
    await ElMessageBox.confirm(
      t('intelProduction.views.shared.workbench.confirmDeleteRegion'),
      t('intelProduction.views.shared.workbench.delete'),
      { confirmButtonText: t('oper.confirm'), cancelButtonText: t('oper.cancel') }
    )
    savedRegions.value.splice(index, 1)
    viewport.value = null
  } catch {
    /* 用户取消 */
  }
}
</script>

<style scoped>
.ip-workbench {
  height: 100%;
  min-height: 480px;
}

.wb-side {
  display: flex;
  flex-direction: column;
}

.wb-panel-title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px;
  font-size: 14px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
  border-bottom: 1px solid var(--custom-border-color-light);
  flex: none;
}

.wb-panel-title .iconfont {
  color: #f0c53a;
}

.wb-type-info {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.wb-type-info .iconfont {
  color: var(--custom-text-color-regular);
}

.wb-type-name {
  font-size: 14px;
}

.wb-type-count {
  font-size: 14px;
  color: var(--custom-text-color-placeholder);
}

/* 顶部控件区:触发按钮组 + 工具栏 */
.wb-map-controls {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  z-index: 10;
  display: flex;
  gap: 8px;
  align-items: flex-start;
  flex-wrap: wrap;
}

.wb-trigger-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 4px;
  background: rgba(8, 21, 37, 0.85);
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  flex: none;
}

.wb-trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: var(--custom-text-color-regular);
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
  text-align: left;
}

.wb-trigger:hover {
  color: var(--custom-text-color-primary);
  background: rgba(255, 255, 255, 0.06);
}

.wb-trigger.is-active {
  color: var(--custom-color-primary);
  border-color: var(--custom-color-primary);
}

/* 工具栏:纳入顶部控件区,去掉全局绝对定位 */
.ip-workbench-map .ip-workbench-toolbar.wb-toolbar {
  position: static;
  top: auto;
  left: auto;
  right: auto;
  flex-wrap: wrap;
  align-items: center;
  flex: none;
}

.wb-drawing-tip {
  font-size: 14px;
  color: #f0c53a;
  align-self: center;
}

/* 浮层面板通用 */
.wb-float-panel {
  position: absolute;
  z-index: 20;
  background: var(--custom-fill-color-light);
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}

/* 浮层:对象类型 */
.wb-types-panel {
  top: 8px;
  left: 8px;
  width: 250px;
  max-height: calc(100% - 16px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.wb-collapse-btn {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 2px 4px;
  border: none;
  background: transparent;
  color: var(--custom-text-color-placeholder);
  font-size: 14px;
  cursor: pointer;
}

.wb-collapse-btn:hover {
  color: var(--custom-color-primary);
}

.wb-collapse-icon {
  display: inline-block;
  transform: rotate(180deg);
  font-size: 14px;
}

.wb-type-list {
  overflow: auto;
  min-height: 0;
}

.wb-type-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
}

.wb-filter-btn {
  padding: 0 4px;
  color: var(--custom-text-color-placeholder);
}

.wb-filter-btn:hover {
  color: var(--custom-text-color-primary);
}

.wb-filter-btn.is-applied {
  color: #f0c53a;
}

/* 浮层:时间范围 */
.wb-time-panel {
  top: 78px;
  left: 8px;
  width: 420px;
  padding: 10px 12px 12px;
}

/* 区域范围菜单:触发按钮组右侧弹出 */
.wb-region-menu {
  position: absolute;
  top: 8px;
  left: 100px;
  z-index: 25;
  min-width: 140px;
  padding: 4px;
  background: rgba(8, 21, 37, 0.92);
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}
.wb-region-menu-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--custom-text-color-regular);
  font-size: 14px;
  cursor: pointer;
  text-align: left;
}
.wb-region-menu-item:hover {
  background: rgba(31, 89, 154, 0.38);
  color: #f1f7ff;
}
.wb-region-menu-item i {
  color: var(--custom-text-color-secondary);
}

/* 区域推荐浮层 */
.wb-recommend-panel {
  top: 78px;
  left: 8px;
  width: 250px;
  max-height: calc(100% - 86px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.wb-add-btn {
  color: var(--custom-text-color-secondary);
}
.wb-add-btn:hover {
  color: var(--custom-color-primary);
}
.wb-add-btn.is-on {
  color: #f0c53a;
}

.wb-float-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 14px;
  color: var(--custom-text-color-primary);
}

.wb-x-btn {
  padding: 2px;
  border: none;
  background: transparent;
  color: var(--custom-text-color-placeholder);
  font-size: 14px;
  cursor: pointer;
  line-height: 1;
}

.wb-x-btn:hover {
  color: var(--custom-text-color-primary);
}

.wb-region-list {
  overflow: auto;
  min-height: 0;
}

.wb-region-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
}

.wb-region-empty {
  padding: 20px;
  text-align: center;
  font-size: 14px;
  color: var(--custom-text-color-placeholder);
}

.wb-side-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 12px 4px;
  flex: none;
}
.wb-run-cta {
  margin-left: 6px;
}
.wb-task-meta {
  padding-bottom: 10px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--custom-border-color-lighter);
}
.wb-meta-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(8, 17, 30, 0.55);
}
.wb-meta-rows > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.wb-meta-rows span {
  font-size: 14px;
  color: var(--custom-text-color-secondary);
}
.wb-meta-rows strong {
  font-size: 14px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wb-back-btn {
  width: 100%;
  margin-left: 0 !important;
}
</style>
