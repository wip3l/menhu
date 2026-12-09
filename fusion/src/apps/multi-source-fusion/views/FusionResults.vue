<template>
  <section class="fusion-page fusion-list-page fusion-results-page">
    <aside class="fusion-filter-panel">
      <header class="fusion-filter-heading">
        <i class="iconfont icon-filter" aria-hidden="true"></i>
        <strong>筛选条件</strong>
        <el-button
          class="stats-toggle"
          link
          native-type="button"
          :aria-expanded="!filtersCollapsed"
          aria-controls="fusion-filter-content"
          :aria-label="filtersToggleLabel"
          :title="filtersToggleLabel"
          @click="filtersCollapsed = !filtersCollapsed"
        >
          <IconGlyph :path="filtersCollapsed ? mdiChevronDown : mdiChevronUp" :size="18" />
        </el-button>
      </header>

      <div v-show="!filtersCollapsed" id="fusion-filter-content" class="fusion-filter-content">
        <div class="fusion-stats fusion-filter-section">
          <button
            v-for="stat in statistics"
            :key="stat.key"
            type="button"
            class="stat-card"
            :class="{
              'is-clickable': stat.stateFilter && filters.mode === 'current',
              'is-active': stat.stateFilter && filters.fusionState === stat.stateFilter,
            }"
            :disabled="!stat.stateFilter || filters.mode !== 'current'"
            :aria-pressed="stat.stateFilter && filters.mode === 'current' ? filters.fusionState === stat.stateFilter : undefined"
            @click="toggleStateFilter(stat.stateFilter)"
          >
            <span>{{ stat.label }}</span>
            <strong :style="{ color: stat.color }">{{ stat.value }}</strong>
          </button>
        </div>

        <form class="fusion-filters" @submit.prevent="search">
          <div class="fusion-filter-fields" :class="{ 'is-history': filters.mode === 'history' }">
            <template v-if="filters.mode === 'current'">
              <div class="filter-field">
                <label for="fusion-state">{{ $t('multiSourceFusion.fusionStatus') }}</label>
                <custom-select
                  id="fusion-state"
                  v-model="filters.fusionState"
                  placeholder="全部状态"
                  clearable
                  :filterable="false"
                >
                  <el-option
                    v-for="option in statusFilterOptions"
                    :key="option.value"
                    :label="option.label"
                    :value="option.value"
                  />
                </custom-select>
              </div>

              <div class="filter-field">
                <label for="fusion-category">{{ $t('multiSourceFusion.targetCategory') }}</label>
                <custom-select
                  id="fusion-category"
                  v-model="filters.category"
                  placeholder="全部大类"
                  clearable
                  :filterable="false"
                >
                  <el-option
                    v-for="option in targetCategories"
                    :key="option.value"
                    :label="$t(option.label)"
                    :value="option.value"
                  />
                </custom-select>
              </div>
            </template>

            <div class="fusion-filter-action-row">
              <div class="filter-field">
                <label for="fusion-id">
                  {{ filters.mode === 'history' ? $t('multiSourceFusion.targetKeyword') : $t('multiSourceFusion.targetId') }}
                </label>
                <custom-input
                  id="fusion-id"
                  v-model="filters.keyword"
                  :placeholder="filters.mode === 'history' ? '输入目标ID或名称' : '输入融合目标ID'"
                  :maxlength="255"
                  clearable
                />
              </div>
              <div class="filter-actions">
                <el-button
                  type="primary"
                  native-type="submit"
                  :title="t('multiSourceFusion.query')"
                  :aria-label="t('multiSourceFusion.query')"
                >
                  <IconGlyph :path="mdiMagnify" :size="16" />
                </el-button>
                <el-button
                  native-type="button"
                  :title="t('multiSourceFusion.reset')"
                  :aria-label="t('multiSourceFusion.reset')"
                  @click="reset"
                >
                  <IconGlyph :path="mdiRestore" :size="16" />
                </el-button>
              </div>
            </div>

            <div v-if="filters.mode === 'history'" class="filter-field filter-time">
              <label for="fusion-time">{{ $t('multiSourceFusion.businessTime') }}</label>
              <custom-date-picker
                id="fusion-time"
                v-model="filters.timeRange"
                format="YYYY-MM-DD HH:mm:ss"
              />
            </div>
          </div>
        </form>
      </div>
    </aside>

    <main class="fusion-results-panel">
      <header class="fusion-results-header">
        <custom-tabs
          v-model="filters.mode"
          class="fusion-mode-tabs"
          :tab-options="modeOptions"
          bottom-line
          @tab-change="handleModeChange"
        />
        <el-popover placement="bottom-end" :width="280" trigger="click" title="融合说明">
          <template #reference>
            <el-button class="fusion-info-button" native-type="button" title="融合说明" aria-label="融合说明">
              <IconGlyph :path="mdiInformationOutline" :size="18" />
            </el-button>
          </template>
          <p class="fusion-info-text">多源融合判定基于雷情航迹、电侦／通侦载荷检索开源情报库推理。</p>
          <p class="fusion-info-text">融合结果与型号判定同步至「实时综合态势」及「战场态势分析研判系统」。</p>
        </el-popover>
      </header>

      <el-alert
        v-if="error"
        class="query-error"
        :title="error"
        type="error"
        show-icon
        :closable="false"
      >
        <el-button link @click="load">{{ $t('multiSourceFusion.reload') }}</el-button>
      </el-alert>

      <div v-loading="loading" class="fusion-table-wrap">
        <record-table :rows="rows" :columns="columns">
          <template #name="{ row }">
            <el-button class="fusion-link fusion-target-link" link type="primary" :title="targetNameLabel(row.name)" @click="openTarget(row)">
              <span class="fusion-target-name">{{ targetNameLabel(row.name) }}</span>
            </el-button>
            <div class="target-sub-id">{{ row.id }}</div>
          </template>

          <template #model="{ row }">
            <div class="model-verdict-cell">
              <div class="model-verdict-top">
                <strong :title="row.model">{{ row.model || '未知' }}</strong>
                <span class="prob-pill" :class="(row.probability ?? Math.round((row.confidence || 0) * 100)) >= 88 ? 'is-high' : 'is-mid'">
                  {{ row.probability ?? Math.round((row.confidence || 0) * 100) }}%
                </span>
              </div>
              <small v-if="row.radarModel || row.commModel" class="model-alt" :title="[row.radarModel, row.commModel].filter(Boolean).join(' · ')">
                {{ [row.radarModel, row.commModel].filter(Boolean).join(' · ') }}
              </small>
            </div>
          </template>

          <template #memberTotal="{ row }">
            <el-button class="fusion-link" link type="primary" @click="openTarget(row, 'members')">
              {{ $t('multiSourceFusion.memberCount', { count: memberCount(row) }) }}
            </el-button>
          </template>

          <template #sources="{ row }">
            <div class="tag-flex">
              <el-tag
                v-for="type in memberTypes(row)"
                :key="type"
                size="small"
                :type="sourceTypes.find((item) => item.value === type)?.color || 'info'"
                effect="plain"
                disable-transitions
              >
                {{ optionLabel(sourceTypes, type) }}
              </el-tag>
            </div>
          </template>

          <template #fusionState="{ row }">
            <el-tag
              :type="fusionStates.find((state) => state.value === row.fusionState)?.color || 'info'"
              size="small"
              effect="plain"
              disable-transitions
            >
              {{ optionLabel(fusionStates, row.fusionState) }}
            </el-tag>
          </template>

          <template #operation="{ row }">
            <el-button class="fusion-link" link type="primary" @click="openTarget(row)">
              {{ $t('multiSourceFusion.targetOperation') }}
            </el-button>
          </template>

          <template #empty>{{ $t('multiSourceFusion.noTargets') }}</template>
        </record-table>
        <footer class="fusion-pagination">
          <custom-pagination
            :total="total"
            :current-page="page"
            :page-size="pageSize"
            @current-change="changePage"
          />
        </footer>
      </div>
    </main>

    <target-detail
      v-if="selectedTarget"
      :target-id="selectedTarget.id"
      :mode="filters.mode"
      :business-time="selectedTarget.businessTime"
      :initial-tab="detailInitialTab"
      @close="closeDetail"
      @view-source="selectedSource = $event"
      @state-changed="reloadWithStats"
    />
    <source-detail
      v-if="selectedSource"
      :source-id="selectedSource.id"
      :mode="filters.mode"
      :business-time="selectedSource.businessTime"
      :source-record="selectedSource"
      @close="selectedSource = null"
      @view-target="handleRelatedTarget"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onActivated, onDeactivated } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { mdiChevronDown, mdiChevronUp, mdiInformationOutline, mdiMagnify, mdiRestore } from '@mdi/js'
import IconGlyph from '../../../../../src/components/IconGlyph.vue'
import CustomTabs from '@/components/CustomUI/CustomTabs.vue'
import CustomSelect from '@/components/CustomUI/CustomSelect.vue'
import CustomInput from '@/components/CustomUI/CustomInput.vue'
import CustomDatePicker from '@/components/CustomUI/CustomDatePicker.vue'
import CustomPagination from '@/components/CustomUI/CustomPagination.vue'
import RecordTable from '../components/RecordTable.vue'
import SourceDetail from '../components/SourceDetail.vue'
import TargetDetail from '../components/TargetDetail.vue'
import { sourceTypes, targetCategories, fusionStates } from '../data/demo.js'
import { fusionService } from '../services/fusion.js'
import {
  formatPosition,
  optionLabel,
  memberTypes,
  memberCount,
  targetNameLabel,
} from '../utils/format.js'
import { useFusionList } from '../hooks/useFusionList.js'
import '../styles.css'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const selectedTarget = ref(null)
const detailInitialTab = ref('members')
const selectedSource = ref(null)
const filtersCollapsed = ref(false)
const filtersToggleLabel = computed(() => t(
  filtersCollapsed.value ? 'multiSourceFusion.statsCards.statsExpand' : 'multiSourceFusion.statsCards.statsCollapse'
))

const modeOptions = [
  { label: 'multiSourceFusion.currentResults', value: 'current' },
  { label: 'multiSourceFusion.historyTargets', value: 'history' },
]

const statusFilterOptions = [
  { value: 'auto', label: '自动融合' },
  { value: 'manual', label: '人工修正' },
  { value: 'confirmed', label: '已确认' },
  { value: 'unconfirmed', label: '待确认' },
  { value: 'invalid', label: '已失效' },
]

const {
  filters,
  rows,
  total,
  page,
  pageSize,
  loading,
  error,
  load,
  search,
  reset,
  changeMode,
  changePage,
} = useFusionList(fusionService.queryTargets, {
  mode: 'current',
  keyword: '',
  fusionState: '',
  category: '',
  timeRange: [],
})

const stats = ref({ total: 0, confirmed: 0, unconfirmed: 0, invalid: 0 })
const loadStats = async () => {
  try {
    const result = await fusionService.queryTargets({
      mode: 'current',
      page: 1,
      pageSize: 999,
    })
    const list = result.list || []
    stats.value = {
      total: result.total ?? list.length,
      confirmed: list.filter((item) => item.fusionState === 'confirmed').length,
      unconfirmed: list.filter((item) => item.fusionState === 'unconfirmed').length,
      invalid: list.filter((item) => item.fusionState === 'invalid').length,
    }
  } catch (cause) {
    console.error('加载融合统计失败', cause)
  }
}

watch(() => filters.mode, loadStats)
watch(total, loadStats)
loadStats()

const statistics = computed(() => {
  const isHistory = filters.mode === 'history'
  return [
    {
      key: 'total',
      label: '融合目标总数',
      value: isHistory ? '—' : stats.value.total,
      color: 'var(--custom-color-primary)',
    },
    {
      key: 'confirmed',
      stateFilter: 'confirmed',
      label: '已确认',
      value: isHistory ? '—' : stats.value.confirmed,
      color: 'var(--custom-color-success)',
    },
    {
      key: 'unconfirmed',
      stateFilter: 'unconfirmed',
      label: '待确认',
      value: isHistory ? '—' : stats.value.unconfirmed,
      color: 'var(--custom-color-warning)',
    },
    {
      key: 'invalid',
      stateFilter: 'invalid',
      label: '已失效',
      value: isHistory ? '—' : stats.value.invalid,
      color: 'var(--custom-color-danger)',
    },
  ]
})

const toggleStateFilter = (state) => {
  if (filters.mode !== 'current') return
  filters.fusionState = filters.fusionState === state ? '' : state
  search()
}

const columns = computed(() => [
  { prop: 'name', label: t('multiSourceFusion.targetName'), minWidth: 148, showOverflowTooltip: false },
  { prop: 'model', label: t('multiSourceFusion.targetModel'), minWidth: 165, showOverflowTooltip: false },
  {
    prop: 'position',
    label: t('multiSourceFusion.latestPosition'),
    minWidth: 216,
    format: formatPosition,
  },
  { prop: 'memberTotal', label: t('multiSourceFusion.memberTotal'), width: 126, showOverflowTooltip: false },
  { prop: 'sources', label: t('multiSourceFusion.includedSources'), minWidth: 224, showOverflowTooltip: false },
  { prop: 'fusionState', label: t('multiSourceFusion.stateFlow.currentState'), width: 108, showOverflowTooltip: false },
  { prop: 'operation', label: t('multiSourceFusion.operation'), width: 96, fixed: 'right', showOverflowTooltip: false },
])

const openTarget = (row, tab = 'members') => {
  detailInitialTab.value = tab
  selectedTarget.value = row
}

let routeRequest = 0
let active = false
const syncRoute = async () => {
  if (!active) return
  const request = ++routeRequest
  if (route.query.mode) {
    const nextMode = route.query.mode === 'history' ? 'history' : 'current'
    if (filters.mode !== nextMode) {
      filters.mode = nextMode
      await changeMode()
    }
  }
  if (!route.query.targetId) {
    selectedTarget.value = null
    return
  }
  filters.mode = route.query.mode === 'history' ? 'history' : 'current'
  filters.keyword = String(route.query.targetId)
  filters.fusionState = ''
  filters.category = ''
  filters.timeRange = []
  await search()
  try {
    const result = await fusionService.getTarget(String(route.query.targetId), {
      mode: filters.mode,
      businessTime: filters.mode === 'history' ? String(route.query.businessTime || '') : undefined,
    })
    if (request === routeRequest) {
      detailInitialTab.value = 'members'
      selectedTarget.value = result
    }
  } catch (cause) {
    if (request === routeRequest) ElMessage.warning(cause.message)
  }
}

watch(() => route.fullPath, syncRoute)
onActivated(() => {
  active = true
  syncRoute()
  loadStats()
})
onDeactivated(() => {
  active = false
  routeRequest++
  selectedTarget.value = null
  selectedSource.value = null
})

const closeDetail = () => {
  selectedTarget.value = null
  selectedSource.value = null
  if (route.query.targetId) {
    const query = { ...route.query }
    query.mode = filters.mode
    delete query.targetId
    delete query.businessTime
    router.replace({ name: 'fusionResults', query })
  }
}

const handleModeChange = () => {
  closeDetail()
  changeMode()
}

const handleRelatedTarget = async (source) => {
  selectedSource.value = null
  try {
    selectedTarget.value = await fusionService.getTarget(source.targetId, {
      mode: filters.mode,
      businessTime: filters.mode === 'history' ? source.businessTime : undefined,
    })
  } catch (cause) {
    ElMessage.warning(cause.message)
  }
}

const reloadWithStats = async () => {
  await load()
  loadStats()
}
</script>

<style scoped lang="scss">
.stats-toggle {
  margin-inline-start: auto;
}
.fusion-info-button {
  width: 32px;
  padding: 0;
}
.stats-toggle .icon-glyph,
.fusion-info-button .icon-glyph {
  fill: currentColor;
}
.fusion-info-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
}
.fusion-info-text + .fusion-info-text {
  margin-top: 8px;
}
.fusion-table-wrap :deep(.el-table__body .el-table__cell) {
  padding-block: 8px;
}
.fusion-table-wrap :deep(.fusion-table-header-nowrap) {
  white-space: nowrap;
}
.fusion-target-link {
  max-width: 100%;
  line-height: 20px;
}
.fusion-target-link :deep(> span) {
  min-width: 0;
}
.fusion-target-name,
.model-verdict-top strong,
.model-alt {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.target-sub-id {
  font-size: 14px;
  color: var(--custom-text-color-placeholder);
  font-family: Consolas, monospace;
  line-height: 1.4;
}
.model-verdict-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.model-verdict-top {
  display: flex;
  align-items: center;
  gap: 6px;
  line-height: 20px;
  strong {
    min-width: 0;
    color: var(--custom-text-color-primary);
    font-weight: 500;
  }
}
.prob-pill {
  flex: none;
  padding: 0 5px;
  border-radius: 3px;
  font-size: 14px;
  line-height: 18px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  &.is-high {
    background: rgba(30, 187, 108, 0.16);
    color: #4ae293;
    border: 1px solid rgba(30, 187, 108, 0.4);
  }
  &.is-mid {
    background: rgba(230, 176, 29, 0.16);
    color: #f5cc5b;
    border: 1px solid rgba(230, 176, 29, 0.4);
  }
}
.model-alt {
  color: var(--custom-text-color-secondary);
  font-size: 14px;
  line-height: 18px;
}
.tag-flex {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.tag-flex :deep(.el-tag + .el-tag) {
  margin-left: 0;
}
</style>
