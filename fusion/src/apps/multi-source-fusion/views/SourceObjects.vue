<template>
  <section class="fusion-page fusion-list-page source-objects-page">
    <aside class="fusion-filter-panel">
      <div class="fusion-filter-heading">
        <i class="iconfont icon-filter"></i>
        <strong>筛选条件</strong>
      </div>

      <div class="fusion-filter-content">
        <section class="fusion-filter-section">
          <div class="fusion-stats">
            <button
              v-for="stat in statistics"
              :key="stat.key"
              type="button"
              class="stat-card is-clickable"
              :class="{ 'is-active': filters.type === stat.type }"
              @click="toggleStatType(stat.type)"
            >
              <span>{{ stat.label }}</span>
              <strong :style="{ color: stat.color }">{{ stat.value }}</strong>
            </button>
          </div>
        </section>

        <form class="fusion-filters" @submit.prevent="search">
          <div class="fusion-filter-fields">
            <div class="filter-field">
              <label for="source-type">{{ $t('multiSourceFusion.sourceType') }}</label>
              <custom-select id="source-type" v-model="filters.type" placeholder="全部类型" clearable :filterable="false">
                <el-option v-for="item in sourceTypes" :key="item.value" :label="$t(item.label)" :value="item.value" />
              </custom-select>
            </div>
            <div class="filter-field">
              <label for="source-threat">{{ $t('multiSourceFusion.threatLevel') }}</label>
              <custom-select id="source-threat" v-model="filters.threatLevel" placeholder="全部等级" clearable :filterable="false">
                <el-option v-for="option in threatLevelOptions" :key="option.value" :label="translateValue(option.label)" :value="option.value" />
              </custom-select>
            </div>
            <div class="fusion-filter-action-row">
              <div class="filter-field">
                <label for="source-model">{{ $t('multiSourceFusion.targetModel') }}</label>
                <custom-select id="source-model" v-model="filters.model" placeholder="全部型号" clearable :filterable="false">
                  <el-option v-for="option in modelOptions" :key="option.value" :label="translateValue(option.label)" :value="option.value" />
                </custom-select>
              </div>
              <div class="filter-actions">
                <el-button type="primary" native-type="submit" :title="t('multiSourceFusion.query')" :aria-label="t('multiSourceFusion.query')">
                  <IconGlyph :path="mdiMagnify" :size="16" />
                </el-button>
                <el-button native-type="button" :title="t('multiSourceFusion.reset')" :aria-label="t('multiSourceFusion.reset')" @click="resetFilters">
                  <IconGlyph :path="mdiRestore" :size="16" />
                </el-button>
              </div>
            </div>
            <div v-if="filters.mode === 'history'" class="filter-field filter-time">
              <label for="source-time">{{ $t('multiSourceFusion.businessTime') }}</label>
              <custom-date-picker id="source-time" v-model="filters.timeRange" format="YYYY-MM-DD HH:mm:ss" />
            </div>
          </div>
        </form>

        <section class="fusion-filter-section target-filter-section">
          <div class="target-filter-title">
            <h3>侦察目标</h3>
            <el-button link type="primary" @click="toggleAllTargets">{{ allTargetsSelected ? '取消全选' : '全选' }}</el-button>
          </div>
          <div class="target-filter-list">
            <div v-for="target in groupedTargets" :key="target.key" class="target-filter-item">
              <el-checkbox v-model="targetSelection" :value="target.key" />
              <span class="target-type-icon" :class="`is-${target.type}`">
                <i class="iconfont" :class="target.icon"></i>
              </span>
              <div class="target-filter-info">
                <strong>{{ target.targetNumber }}</strong>
                <span>{{ target.model || '型号未识别' }}</span>
              </div>
              <el-button class="target-archive-button" link type="primary" @click="openTargetArchive(target)">
                <span class="target-archive-label"><i class="iconfont icon-file" aria-hidden="true"></i>档案</span>
              </el-button>
            </div>
            <el-empty v-if="!groupedTargets.length" description="暂无目标" :image-size="56" />
          </div>
        </section>
      </div>
    </aside>

    <main class="fusion-results-panel">
      <header class="fusion-results-header">
        <custom-tabs v-model="filters.mode" class="fusion-mode-tabs" :tab-options="modeOptions" custom-label bottom-line @tab-change="handleModeChange">
          <template #label="{ data }"><span>{{ data.value === 'current' ? '实时数据' : '历史数据' }}</span></template>
        </custom-tabs>
        <span v-if="receiving" class="receiving-indicator"><i></i> 正在接收实时数据</span>
        <el-button v-if="filters.mode === 'current'" :type="receiving ? 'danger' : 'primary'" @click="toggleReceiving">
          <i class="iconfont" :class="receiving ? 'icon-pause' : 'icon-play'"></i>
          {{ receiving ? '停止接收' : '开始接收数据' }}
        </el-button>
      </header>

      <el-alert v-if="error" class="query-error" :title="error" type="error" show-icon :closable="false">
        <el-button link @click="load">{{ $t('multiSourceFusion.reload') }}</el-button>
      </el-alert>

      <div v-loading="loading" class="fusion-table-wrap">
        <record-table :rows="pageRows" :columns="columns">
          <template #type="{ row }">
            <el-tag :type="sourceTypes.find((item) => item.value === row.type)?.color" effect="plain" size="small" disable-transitions>
              {{ optionLabel(sourceTypes, row.type) }}
            </el-tag>
          </template>
          <template #threatLevel="{ row }">
            <el-tag v-if="threatLevelOf(row)" :type="threatTagType(threatLevelOf(row))" effect="plain" size="small" disable-transitions>{{ threatLevelOf(row) }}</el-tag>
            <span v-else>—</span>
          </template>
          <template #operation="{ row }">
            <el-button link type="primary" @click="selectedSource = row">{{ $t('multiSourceFusion.sourceDetail') }}</el-button>
          </template>
          <template #empty>{{ filters.mode === 'history' ? '暂无匹配的来源对象' : '等待接收实时来源点位' }}</template>
        </record-table>
        <footer class="fusion-pagination">
          <custom-pagination :total="visibleTotal" :current-page="page" :page-size="pageSize" @current-change="changePage" />
        </footer>
      </div>
    </main>

    <source-detail
      v-if="selectedSource"
      :source-id="selectedSource.id"
      :mode="filters.mode"
      :business-time="selectedSource.businessTime"
      :source-record="selectedSource"
      @close="selectedSource = null"
      @view-target="viewTarget"
    />
  </section>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { mdiMagnify, mdiRestore } from '@mdi/js'
import IconGlyph from '../../../../../src/components/IconGlyph.vue'
import { saveReconnaissanceArchive } from '../../../../../src/shared/reconnaissance-archive.js'
import CustomTabs from '@/components/CustomUI/CustomTabs.vue'
import CustomSelect from '@/components/CustomUI/CustomSelect.vue'
import CustomDatePicker from '@/components/CustomUI/CustomDatePicker.vue'
import CustomPagination from '@/components/CustomUI/CustomPagination.vue'
import RecordTable from '../components/RecordTable.vue'
import SourceDetail from '../components/SourceDetail.vue'
import { sourceTypes, targetCategories } from '../data/demo.js'
import { fusionService } from '../services/fusion.js'
import { optionLabel, targetNameLabel, translateValue } from '../utils/format.js'
import { useFusionList } from '../hooks/useFusionList.js'
import '../styles.css'

const router = useRouter()
const { t } = useI18n()
const selectedSource = ref(null)
const allRows = ref([])
const selectedTargetKeys = ref(null)
const receiving = ref(false)
const simulatedRows = ref([])
const targetNumbers = new Map()
const usedTargetNumbers = new Set()
let receiveTimer

const modeOptions = [
  { label: '实时数据', value: 'current' },
  { label: '历史数据', value: 'history' },
]

const loadAllSources = async (query) => {
  const result = await fusionService.querySources({ ...query, page: 1, pageSize: 9999 })
  allRows.value = result.list || []
  return result
}

const {
  filters, rows, total, page, pageSize, loading, error, options,
  load, search, reset, changeMode, changePage,
} = useFusionList(loadAllSources, {
  mode: 'current', type: '', model: '', threatLevel: '', timeRange: [],
})

const modelOptions = computed(() => options.value.model || [])
const threatLevelOptions = computed(() => options.value.threatLevel?.length ? options.value.threatLevel : [
  { value: '高', label: '高' }, { value: '中', label: '中' }, { value: '低', label: '低' },
])
const currentRecords = computed(() => [...allRows.value, ...simulatedRows.value])
const groupKeyOf = (source) => source.targetId ? `target:${source.targetId}` : `source:${source.id}`
const targetIconOf = (type) => ({
  radarEmitter: 'icon-military_radar',
  communication: 'icon-radio',
  radarTrack: 'icon-target',
  other: 'icon-others1',
}[type] || 'icon-target')
const targetNumberOf = (key) => {
  if (!targetNumbers.has(key)) {
    let number
    do number = String(Math.floor(100000 + Math.random() * 900000))
    while (usedTargetNumbers.has(number))
    usedTargetNumbers.add(number)
    targetNumbers.set(key, number)
  }
  return targetNumbers.get(key)
}

const groupedTargets = computed(() => {
  const groups = new Map()
  currentRecords.value.forEach((source) => {
    const key = groupKeyOf(source)
    if (!groups.has(key)) groups.set(key, { key, source, type: source.type, model: source.targetModel || formatModel(source) })
    else {
      const group = groups.get(key)
      if (source.businessTime > group.source.businessTime) {
        group.source = source
        group.type = source.type
      }
      group.model ||= source.targetModel || formatModel(source)
    }
  })
  return [...groups.values()].map((group) => ({
    ...group,
    icon: targetIconOf(group.type),
    targetNumber: targetNumberOf(group.key),
  }))
})

const targetSelection = computed({
  get: () => selectedTargetKeys.value ?? groupedTargets.value.map((target) => target.key),
  set: (keys) => { selectedTargetKeys.value = keys },
})
let previousGroupKeys = []
watch(groupedTargets, (targets) => {
  const nextKeys = targets.map((target) => target.key)
  if (selectedTargetKeys.value === null || (!previousGroupKeys.length && nextKeys.length)) selectedTargetKeys.value = nextKeys
  else {
    const hadAllSelected = previousGroupKeys.length > 0 && previousGroupKeys.every((key) => selectedTargetKeys.value.includes(key))
    const nextSet = new Set(nextKeys)
    const selected = new Set(selectedTargetKeys.value.filter((key) => nextSet.has(key)))
    if (hadAllSelected) nextKeys.forEach((key) => selected.add(key))
    selectedTargetKeys.value = [...selected]
  }
  previousGroupKeys = nextKeys
}, { immediate: true })

const statistics = computed(() => {
  const countByType = (type) => currentRecords.value.filter((source) => source.type === type).length
  return [
    { key: 'radarEmitter', type: 'radarEmitter', label: '雷达辐射源', value: countByType('radarEmitter'), color: 'var(--custom-color-warning)' },
    { key: 'communication', type: 'communication', label: '通信目标', value: countByType('communication'), color: 'var(--custom-color-success)' },
    { key: 'radarTrack', type: 'radarTrack', label: '雷达探测目标', value: countByType('radarTrack'), color: 'var(--custom-color-primary)' },
    { key: 'other', type: 'other', label: '其他', value: countByType('other'), color: 'var(--custom-color-info)' },
  ]
})

const allTargetsSelected = computed(() => groupedTargets.value.length > 0 && targetSelection.value.length === groupedTargets.value.length)
const visibleRows = computed(() => currentRecords.value
  .filter((row) => targetSelection.value.includes(groupKeyOf(row)))
  .sort((a, b) => String(b.businessTime || '').localeCompare(String(a.businessTime || ''))))
const visibleTotal = computed(() => visibleRows.value.length)
const pageRows = computed(() => visibleRows.value.slice((page.value - 1) * pageSize, page.value * pageSize).map((row) => ({ ...row, targetNumber: targetNumberOf(groupKeyOf(row)) })))

const toggleStatType = (type) => {
  filters.type = filters.type === type ? '' : type
  search()
}
const resetFilters = () => { reset(); selectedSource.value = null }
const handleModeChange = () => {
  stopReceiving()
  simulatedRows.value = []
  selectedTargetKeys.value = null
  changeMode()
}
const formatLongitude = (row) => row.lng == null || !Number.isFinite(Number(row.lng)) ? '—' : `${Math.abs(row.lng).toFixed(4)}°${row.lng < 0 ? 'W' : 'E'}`
const formatLatitude = (row) => row.lat == null || !Number.isFinite(Number(row.lat)) ? '—' : `${Math.abs(row.lat).toFixed(4)}°${row.lat < 0 ? 'S' : 'N'}`
const formatAltitude = (row) => row.altitude == null || !Number.isFinite(Number(row.altitude)) ? '—' : `${Number(row.altitude).toFixed(0)} m`
const formatModel = (row) => translateValue(row.properties?.model ?? row.properties?.aircraftType ?? row.properties?.emitterModel ?? row.properties?.commModel ?? '') || '—'
const threatLevelOf = (row) => row.properties?.threatLevel || ''
const threatTagType = (level) => level === '高' || level === '高危' ? 'danger' : level === '中' || level === '中危' ? 'warning' : 'info'

const columns = computed(() => [
  { prop: 'targetNumber', label: '目标编号', width: 112 },
  { prop: 'type', label: t('multiSourceFusion.objectType'), width: 118, showOverflowTooltip: false },
  { prop: 'businessTime', label: t('multiSourceFusion.latestBusinessTime'), width: 162 },
  { prop: 'lng', label: t('multiSourceFusion.longitude'), minWidth: 102, format: formatLongitude },
  { prop: 'lat', label: t('multiSourceFusion.latitude'), minWidth: 102, format: formatLatitude },
  { prop: 'altitude', label: t('multiSourceFusion.altitude'), minWidth: 84, format: formatAltitude },
  { prop: 'model', label: t('multiSourceFusion.targetModel'), minWidth: 140, format: formatModel },
  { prop: 'threatLevel', label: t('multiSourceFusion.threatLevel'), width: 88, showOverflowTooltip: false },
  { prop: 'operation', label: t('multiSourceFusion.operation'), width: 76, fixed: 'right', showOverflowTooltip: false },
])

const toggleAllTargets = () => {
  selectedTargetKeys.value = allTargetsSelected.value ? [] : groupedTargets.value.map((target) => target.key)
  page.value = 1
}
const openTargetArchive = (target) => {
  const { source, model, targetNumber } = target
  const record = {
    id: source.targetId || target.key,
    name: targetNameLabel(source.targetName || source.name) || `侦察目标 ${targetNumber}`,
    model,
    source: translateValue(source.device) || '实时侦察',
  }
  const attributes = [
    ['目标编号', targetNumber],
    ['目标型号', model && model !== '—' ? model : '未识别'],
    ['武器平台型号', source.targetModel || '未识别'],
    ['武器平台类型', source.targetPlatformType || (source.targetCategory ? optionLabel(targetCategories, source.targetCategory) : '未识别')],
    ['威胁等级', threatLevelOf(source) || '未评估'],
    ['显示名称', record.name],
  ]
  try {
    window.location.assign(saveReconnaissanceArchive(record, attributes))
  } catch {
    ElMessage.error('暂时无法打开电子目标档案，请重试。')
  }
}
const stopReceiving = () => {
  receiving.value = false
  if (receiveTimer) clearInterval(receiveTimer)
  receiveTimer = undefined
}
const toggleReceiving = () => {
  if (receiving.value) return stopReceiving()
  receiving.value = true
  receiveTimer = setInterval(() => {
    const candidates = allRows.value
    if (!candidates.length) return
    const source = candidates[Math.floor(Math.random() * candidates.length)]
    const timestamp = new Date()
    const pad = (value) => String(value).padStart(2, '0')
    const businessTime = `${timestamp.getFullYear()}-${pad(timestamp.getMonth() + 1)}-${pad(timestamp.getDate())} ${pad(timestamp.getHours())}:${pad(timestamp.getMinutes())}:${pad(timestamp.getSeconds())}`
    simulatedRows.value.unshift({
      ...source,
      id: `live-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      businessTime,
      lng: Number(source.lng) + (Math.random() - 0.5) * 0.02,
      lat: Number(source.lat) + (Math.random() - 0.5) * 0.02,
    })
    page.value = 1
  }, 1800)
}

const viewTarget = (source) => {
  if (filters.mode === 'current' && fusionService.isBackend) return
  selectedSource.value = null
  router.push({ name: 'fusionResults', query: {
    targetId: source.targetId,
    mode: filters.mode,
    businessTime: filters.mode === 'history' ? source.businessTime : undefined,
  } })
}

watch(() => filters.mode, () => { if (filters.mode !== 'current') stopReceiving() })
watch([() => filters.type, () => filters.model, () => filters.threatLevel, () => filters.timeRange], () => { page.value = 1 })
onBeforeUnmount(stopReceiving)
</script>
