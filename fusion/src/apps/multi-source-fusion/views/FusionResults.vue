<template>
  <section class="fusion-page">
    <div class="fusion-stats-wrap" :class="{ collapsed: statsCollapsed }">
      <button class="stats-collapse" type="button" @click="statsCollapsed = !statsCollapsed">
        {{
          statsCollapsed
            ? `▾ ${$t('multiSourceFusion.statsCards.statsExpand')}`
            : `▴ ${$t('multiSourceFusion.statsCards.statsCollapse')}`
        }}
      </button>
      <div v-show="!statsCollapsed" class="fusion-stats">
        <div v-for="stat in statistics" :key="stat.label" class="stat-card">
          <span>{{ stat.label }}</span>
          <strong :style="{ color: stat.color }">{{ stat.value }}</strong>
          <small>{{ stat.note }}</small>
        </div>
      </div>
    </div>

    <form class="fusion-toolbar" @submit.prevent="search">
      <el-radio-group v-model="filters.mode" @change="handleModeChange">
        <el-radio-button v-for="item in modeOptions" :key="item.value" :value="item.value">
          {{ $t(item.label) }}
        </el-radio-button>
      </el-radio-group>

      <span class="toolbar-divider" aria-hidden="true"></span>

      <div class="toolbar-field">
        <label for="fusion-id">目标编号/型号</label>
        <custom-input
          id="fusion-id"
          v-model="filters.keyword"
          placeholder="搜索 FT 编号、名称或型号"
          clearable
        />
      </div>
      <div class="toolbar-field">
        <label for="fusion-method">型号判定通道</label>
        <custom-select
          id="fusion-method"
          v-model="filters.method"
          placeholder="全部通道"
          clearable
          :filterable="false"
        >
          <el-option label="ADS-B 轨迹融合锁定" value="adsb" />
          <el-option label="无ADS-B · 载荷+开源库推理" value="osint_inference" />
        </custom-select>
      </div>
      <div class="toolbar-field">
        <label for="fusion-state">{{ $t('multiSourceFusion.stateFlow.currentState') }}</label>
        <custom-select
          id="fusion-state"
          v-model="filters.fusionState"
          :placeholder="$t('multiSourceFusion.allStatuses')"
          clearable
          :filterable="false"
        >
          <el-option
            v-for="option in fusionStates"
            :key="option.value"
            :label="translateValue(option.label)"
            :value="option.value"
          />
        </custom-select>
      </div>
      <div v-if="filters.mode === 'history'" class="toolbar-field toolbar-field--wide">
        <label for="fusion-time">{{ $t('multiSourceFusion.businessTime') }}</label>
        <custom-date-picker
          id="fusion-time"
          v-model="filters.timeRange"
          format="YYYY-MM-DD HH:mm:ss"
        />
      </div>

      <div class="toolbar-actions">
        <el-button type="primary" native-type="submit">
          <i class="iconfont icon-search"></i>&nbsp;{{ $t('multiSourceFusion.query') }}
        </el-button>
        <el-button @click="reset">{{ $t('multiSourceFusion.reset') }}</el-button>
      </div>

      <div class="toolbar-meta">
        <span class="toolbar-tip">双通道判定：优先 ADS-B 融合锁定，无 ADS-B 时凭雷达/通信载荷检索开源情报库推理</span>
        <span class="toolbar-count">
          {{ filters.mode === 'history' ? '历史融合目标' : '当前融合目标' }}
          <b>{{ $t('multiSourceFusion.count', { total }) }}</b>
        </span>
      </div>
    </form>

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
        <template #id="{ row }">
          <el-button class="fusion-link" link type="primary" @click="selectedTarget = row">
            {{ row.id }}
          </el-button>
        </template>
        <template #name="{ row }">
          <span class="target-name-text">{{ targetNameLabel(row.name) }}</span>
        </template>
        <template #method="{ row }">
          <el-tag
            size="small"
            effect="dark"
            :type="row.hasAdsb ? 'success' : 'warning'"
          >
            {{ row.hasAdsb ? 'ADS-B 融合锁定' : '载荷 + 开源库推理' }}
          </el-tag>
        </template>
        <template #identity="{ row }">
          <div class="model-verdict-cell">
            <div class="model-verdict-top">
              <strong>{{ row.model || '待判定' }}</strong>
              <span v-if="!row.hasAdsb" class="prob-pill" :class="row.probability >= 90 ? 'is-high' : 'is-mid'">
                {{ row.probability ?? Math.round((row.confidence || 0) * 100) }}%
              </span>
            </div>
            <small v-if="!row.hasAdsb && row.inference?.candidates?.length > 1" class="model-alt">
              次选：{{ row.inference.candidates[1].model }} ({{ row.inference.candidates[1].probability }}%)
            </small>
            <small v-else-if="row.hasAdsb" class="model-alt">
              呼号 {{ row.callsign || row.adsbIcao }} · 直出型号
            </small>
          </div>
        </template>
        <template #sources="{ row }">
          <div class="tag-flex">
            <el-tag
              v-for="type in memberTypes(row)"
              :key="type"
              size="small"
              type="info"
              effect="plain"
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
          >
            {{ optionLabel(fusionStates, row.fusionState) }}
          </el-tag>
        </template>
        <template #operation="{ row }">
          <div class="op-links">
            <a
              v-if="row.osintId"
              class="osint-inline-link"
              :href="osintUrl(row.osintId)"
              target="_blank"
              rel="noopener noreferrer"
              title="在开源情报分析系统中查看该型装备完整档案"
            >
              开源档案
            </a>
            <span v-else class="muted-text">—</span>
          </div>
        </template>
        <template #empty>{{ $t('multiSourceFusion.noTargets') }}</template>
      </record-table>
    </div>

    <footer class="fusion-pagination space-between vertical-center">
      <span class="page-description">
        融合结果与型号判定同步至「实时融合态势」及「战场态势分析研判系统」，并归档为「情报综合与分析系统」历史数据源。
      </span>
      <custom-pagination
        :total="total"
        :current-page="page"
        :page-size="pageSize"
        @current-change="changePage"
      />
    </footer>

    <target-detail
      v-if="selectedTarget"
      :target-id="selectedTarget.id"
      :mode="filters.mode"
      :business-time="selectedTarget.businessTime"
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
import CustomSelect from '@/components/CustomUI/CustomSelect.vue'
import CustomInput from '@/components/CustomUI/CustomInput.vue'
import CustomDatePicker from '@/components/CustomUI/CustomDatePicker.vue'
import CustomPagination from '@/components/CustomUI/CustomPagination.vue'
import RecordTable from '../components/RecordTable.vue'
import SourceDetail from '../components/SourceDetail.vue'
import TargetDetail from '../components/TargetDetail.vue'
import { sourceTypes, fusionStates } from '../data/demo.js'
import { fusionService } from '../services/fusion.js'
import {
  optionLabel,
  memberTypes,
  targetNameLabel,
  translateValue,
} from '../utils/format.js'
import { useFusionList } from '../hooks/useFusionList.js'
import { buildOsintUrl } from '../../../../../src/shared/ew-knowledge-bridge.js'
import '../styles.css'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const selectedTarget = ref(null)
const selectedSource = ref(null)
const statsCollapsed = ref(false)
const osintUrl = (id) => buildOsintUrl('equipment', id)

const modeOptions = computed(() => [
  { label: t('multiSourceFusion.currentResults'), value: 'current' },
  { label: t('multiSourceFusion.historyTargets'), value: 'history' },
])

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
  method: '',
  fusionState: '',
  category: '',
  timeRange: [],
})

const stats = ref({
  total: 0,
  memberTotal: 0,
  adsbLocked: 0,
  osintInferred: 0,
  confirmed: 0,
  unconfirmed: 0,
})
const loadStats = async () => {
  try {
    const result = await fusionService.queryTargets({
      mode: filters.mode,
      page: 1,
      pageSize: 999,
    })
    const list = result.list || []
    stats.value = {
      total: result.total ?? list.length,
      memberTotal: list.reduce(
        (sum, item) => sum + (item.memberTotal ?? item.memberIds?.length ?? item.memberSources?.length ?? 0),
        0
      ),
      adsbLocked: list.filter((item) => item.hasAdsb).length,
      osintInferred: list.filter((item) => !item.hasAdsb).length,
      confirmed: list.filter((item) => item.fusionState === 'confirmed').length,
      unconfirmed: list.filter((item) => item.fusionState === 'unconfirmed').length,
    }
  } catch (cause) {
    console.error('Failed to load fusion stats:', cause)
  }
}
watch(
  () => filters.mode,
  () => loadStats()
)
watch(total, () => loadStats())
loadStats()

const statistics = computed(() => [
  {
    label: '融合目标总数',
    value: stats.value.total,
    note: `覆盖 ${stats.value.memberTotal} 个参与融合多源对象`,
    color: 'var(--custom-color-primary)',
  },
  {
    label: 'ADS-B 轨迹融合锁定',
    value: stats.value.adsbLocked,
    note: '轨迹关联成功 · 直接确定目标型号',
    color: '#1ebb6c',
  },
  {
    label: '载荷 + 开源库推理判定',
    value: stats.value.osintInferred,
    note: '无 ADS-B · 凭雷达/通信型号推荐 Top-N',
    color: '#e6b01d',
  },
  {
    label: '待人工复核确认',
    value: stats.value.unconfirmed,
    note: `已确认 ${stats.value.confirmed} 个 · 点击目标编号核验采纳`,
    color: '#17c7bb',
  },
])

const columns = computed(() => [
  { prop: 'id', label: '融合目标编号', width: 132 },
  { prop: 'name', label: '目标名称', minWidth: 185 },
  { prop: 'method', label: '判定通道', width: 162 },
  { prop: 'identity', label: '判定型号', minWidth: 235 },
  { prop: 'sources', label: '参与融合多源', minWidth: 230 },
  { prop: 'fusionState', label: '确认状态', width: 100 },
  { prop: 'operation', label: '操作', width: 96, fixed: 'right' },
])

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
  filters.method = ''
  filters.fusionState = ''
  filters.category = ''
  filters.timeRange = []
  await search()
  try {
    const result = await fusionService.getTarget(String(route.query.targetId), {
      mode: filters.mode,
      businessTime: filters.mode === 'history' ? String(route.query.businessTime || '') : undefined,
    })
    if (request === routeRequest) selectedTarget.value = result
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
.target-name-text {
  color: var(--custom-text-color-primary);
  font-weight: 500;
}
.model-verdict-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.model-verdict-top {
  display: flex;
  align-items: center;
  gap: 8px;
  strong {
    color: #e6f2ff;
  }
}
.prob-pill {
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  &.is-high {
    background: rgba(30, 187, 108, 0.18);
    color: #4ae293;
    border: 1px solid rgba(30, 187, 108, 0.45);
  }
  &.is-mid {
    background: rgba(230, 176, 29, 0.18);
    color: #f5cc5b;
    border: 1px solid rgba(230, 176, 29, 0.45);
  }
}
.model-alt {
  color: var(--custom-text-color-secondary);
  font-size: 11px;
}
.tag-flex {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.muted-text {
  color: var(--custom-text-color-secondary);
  font-size: 12px;
}
.op-links {
  display: flex;
  align-items: center;
  gap: 10px;
}
.osint-inline-link {
  color: #17c7bb;
  font-size: 13px;
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
}
</style>
