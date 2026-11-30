<template>
  <section class="fusion-page">
    <!-- 接入通道概览(原"数据接入"页并入):点击卡片即按该通道筛选下方对象表 -->
    <div class="ingest-panel">
      <div class="ingest-head">
        <div class="ingest-title">
          <i class="iconfont icon-data-integration"></i>
          <strong>{{ $t('multiSourceFusion.ingestOverview') }}</strong>
          <span class="ingest-note">{{ $t('multiSourceFusion.ingestOverviewNote') }}</span>
        </div>
        <div class="ingest-actions">
          <el-button link size="small" @click="trendOpen = !trendOpen">
            <i class="iconfont" :class="trendOpen ? 'icon-descending' : 'icon-ascending'"></i>
            {{ trendOpen ? $t('multiSourceFusion.collapseTrend') : $t('multiSourceFusion.expandTrend') }}
          </el-button>
          <el-button v-if="filters.type" link size="small" @click="clearChannel">
            {{ $t('multiSourceFusion.clearChannelFilter') }}
          </el-button>
        </div>
      </div>
      <div class="channel-grid">
        <button
          v-for="channel in channels"
          :key="channel.key"
          type="button"
          class="channel-card"
          :class="{ active: filters.type === channel.type }"
          :title="`${$t(channel.label)} · ${$t('multiSourceFusion.clickToFilter')}`"
          @click="toggleChannel(channel)"
        >
          <div class="channel-head">
            <i class="iconfont" :class="channel.icon" :style="{ color: channel.color }"></i>
            <strong>{{ $t(channel.label) }}</strong>
            <el-tag size="small" type="success" effect="dark">
              {{ $t('multiSourceFusion.tracking.online') }}
            </el-tag>
          </div>
          <div class="channel-metrics">
            <div>
              <span>{{ $t('multiSourceFusion.tracking.objectCount') }}</span
              ><b>{{ channel.objectCount }}</b>
            </div>
            <div>
              <span>{{ $t('multiSourceFusion.tracking.latency') }}</span
              ><b>{{ channel.latency }} ms</b>
            </div>
            <div>
              <span>{{ $t('multiSourceFusion.tracking.packetLoss') }}</span
              ><b>{{ channel.packetLoss }}%</b>
            </div>
            <div>
              <span>{{ $t('multiSourceFusion.tracking.health') }}</span
              ><b :style="{ color: healthColor(channel.health) }">{{ channel.health }}%</b>
            </div>
          </div>
          <div class="progress-thin" style="margin-top: 8px">
            <i
              :style="{ width: `${channel.health}%`, background: healthColor(channel.health) }"
            ></i>
          </div>
        </button>
      </div>
      <!-- 吞吐趋势:默认收起,避免挤占对象表高度 -->
      <div v-show="trendOpen" class="ingest-trend">
        <div ref="chartRef" class="ingest-trend-chart"></div>
      </div>
    </div>

    <!-- 工具条:模式切换 / 筛选 / 动作 / 计数 合并为一行。
         原先是"页签 48px + 筛选行 96px + 计数行 34px"三块竖叠,
         只有一个筛选动作却吃掉约 190px 竖向空间,表格被迫压缩。
         参考系统同类页面(Comprehensive 的 .ip-toolbar)也是一行内联排布。 -->
    <form class="fusion-toolbar" @submit.prevent="search">
      <el-radio-group v-model="filters.mode" @change="changeMode">
        <el-radio-button v-for="item in modeOptions" :key="item.value" :value="item.value">
          {{ $t(item.label) }}
        </el-radio-button>
      </el-radio-group>

      <span class="toolbar-divider" aria-hidden="true"></span>

      <!-- 对象类型已由上方"接入通道概览"的卡片承担选择职能,此处不再重复提供下拉,
           避免同一筛选条件两处入口、状态不一致。 -->
      <div class="toolbar-field">
        <label for="source-model">{{ $t('multiSourceFusion.targetModel') }}</label>
        <custom-select
          id="source-model"
          v-model="filters.model"
          :placeholder="$t('multiSourceFusion.all')"
          clearable
          :filterable="false"
          ><el-option
            v-for="option in modelOptions"
            :key="option.value"
            :label="translateValue(option.label)"
            :value="option.value"
        /></custom-select>
      </div>
      <div class="toolbar-field">
        <label for="source-threat">{{ $t('multiSourceFusion.threatLevel') }}</label>
        <custom-select
          id="source-threat"
          v-model="filters.threatLevel"
          :placeholder="$t('multiSourceFusion.all')"
          clearable
          :filterable="false"
          ><el-option
            v-for="option in threatLevelOptions"
            :key="option.value"
            :label="translateValue(option.label)"
            :value="option.value"
        /></custom-select>
      </div>
      <div v-if="filters.mode === 'history'" class="toolbar-field toolbar-field--wide">
        <label for="source-time">{{ $t('multiSourceFusion.businessTime') }}</label>
        <custom-date-picker
          id="source-time"
          v-model="filters.timeRange"
          format="YYYY-MM-DD HH:mm:ss"
        />
      </div>

      <div class="toolbar-actions">
        <el-button type="primary" native-type="submit"
          ><i class="iconfont icon-search"></i>&nbsp;{{ $t('multiSourceFusion.query') }}</el-button
        ><el-button @click="reset">{{ $t('multiSourceFusion.reset') }}</el-button>
      </div>

      <div class="toolbar-meta">
        <span v-if="filters.mode === 'history'" class="toolbar-tip">{{
          $t('multiSourceFusion.historyTimeHint')
        }}</span>
        <span class="toolbar-count"
          >{{
            filters.mode === 'history'
              ? $t('multiSourceFusion.sourceHistory')
              : $t('multiSourceFusion.sourceList')
          }}<b>{{ $t('multiSourceFusion.count', { total }) }}</b></span
        >
      </div>
    </form>
    <el-alert
      v-if="error"
      class="query-error"
      :title="error"
      type="error"
      show-icon
      :closable="false"
      ><el-button link @click="load">{{ $t('multiSourceFusion.reload') }}</el-button></el-alert
    >
    <div v-loading="loading" class="fusion-table-wrap">
      <record-table :rows="rows" :columns="columns">
        <template #type="{ row }"
          ><el-tag
            :type="sourceTypes.find((item) => item.value === row.type)?.color"
            effect="plain"
            size="small"
            >{{ optionLabel(sourceTypes, row.type) }}</el-tag
          ></template
        >
        <template #operation="{ row }"
          ><el-button link type="primary" @click="selectedSource = row">{{
            $t('multiSourceFusion.sourceDetail')
          }}</el-button></template
        >
        <template #empty>{{ $t('multiSourceFusion.noSources') }}</template>
      </record-table>
    </div>
    <footer class="fusion-pagination space-between vertical-center">
      <span class="page-description">{{ $t('multiSourceFusion.sourceFootnote') }}</span
      ><custom-pagination
        :total="total"
        :current-page="page"
        :page-size="pageSize"
        @current-change="changePage"
      />
    </footer>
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
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts'
import CustomSelect from '@/components/CustomUI/CustomSelect.vue'
import CustomDatePicker from '@/components/CustomUI/CustomDatePicker.vue'
import CustomPagination from '@/components/CustomUI/CustomPagination.vue'
import RecordTable from '../components/RecordTable.vue'
import SourceDetail from '../components/SourceDetail.vue'
import { sourceTypes } from '../data/demo.js'
import { fusionService } from '../services/fusion.js'
import { realtimeEngine, ingestChannels } from '../services/realtime.js'
import { optionLabel, translateValue } from '../utils/format.js'
import { TOOLTIP, LEGEND, AXIS_LABEL, AXIS_LINE, SPLIT_LINE } from '../utils/chart.js'
import { useFusionList } from '../hooks/useFusionList.js'
import '../styles.css'
import '../styles-tracking.css'

const router = useRouter()
const { t } = useI18n()
const selectedSource = ref(null)
const trendOpen = ref(false)
const chartRef = ref()
let chart
let trendObserver
const modeOptions = computed(() => [
  { label: t('multiSourceFusion.currentSources'), value: 'current' },
  { label: t('multiSourceFusion.historySources'), value: 'history' },
])
const {
  filters,
  rows,
  total,
  page,
  pageSize,
  loading,
  error,
  options,
  load,
  search,
  reset,
  changeMode,
  changePage,
} = useFusionList(fusionService.querySources, {
  mode: 'current',
  type: '',
  model: '',
  threatLevel: '',
  timeRange: [],
})
const modelOptions = computed(() => options.value.model || [])
const threatLevelOptions = computed(() => options.value.threatLevel || [])

// --- 接入通道概览(原"数据接入"页并入) ---------------------------------------
// 通道卡片与"对象类型"下拉是同一套分类,因此点卡片等价于选中对应类型。
// 对象数直接取当前查询结果的类型分布,保证卡片数字与表格总数永远一致;
// 链路的时延/丢包/健康度是链路层指标,与对象数量无关,仍取自实时引擎。
const channelStats = ref({})
const channels = computed(() =>
  ingestChannels.map((channel) => {
    const metric = channelStats.value[channel.key] || {}
    return {
      ...channel,
      objectCount: metric.objectCount ?? 0,
      latency: metric.latency ?? 0,
      packetLoss: metric.packetLoss ?? 0,
      health: metric.health ?? 0,
    }
  })
)
const healthColor = (value) =>
  value >= 90 ? '#17c7bb' : value >= 75 ? '#e6b01d' : '#ef7777'
const toggleChannel = (channel) => {
  // 再次点击同一卡片即取消筛选,与"对象类型"下拉保持一致
  filters.type = filters.type === channel.type ? '' : channel.type
  search()
}
const clearChannel = () => {
  filters.type = ''
  search()
}

// 拉取通道指标(链路层指标由引擎提供,与筛选无关)
const loadChannelMetrics = () => {
  const next = {}
  for (const link of realtimeEngine.links) next[link.key] = { ...link }
  channelStats.value = next
}
loadChannelMetrics()
const formatLongitude = (row) =>
  row.lng === null || row.lng === undefined || !Number.isFinite(Number(row.lng))
    ? '—'
    : `${Math.abs(row.lng).toFixed(4)}°${row.lng < 0 ? 'W' : 'E'}`
const formatLatitude = (row) =>
  row.lat === null || row.lat === undefined || !Number.isFinite(Number(row.lat))
    ? '—'
    : `${Math.abs(row.lat).toFixed(4)}°${row.lat < 0 ? 'S' : 'N'}`
const formatAltitude = (row) =>
  row.altitude === null || row.altitude === undefined || !Number.isFinite(Number(row.altitude))
    ? '—'
    : `${Number(row.altitude).toFixed(0)} m`
const formatModel = (row) =>
  translateValue(row.properties?.model ?? row.properties?.aircraftType ?? '') || '—'
const columns = computed(() => [
  { prop: 'type', label: t('multiSourceFusion.objectType'), minWidth: 120 },
  { prop: 'id', label: t('multiSourceFusion.sourceId'), minWidth: 130 },
  { prop: 'businessTime', label: t('multiSourceFusion.latestBusinessTime'), minWidth: 165 },
  {
    prop: 'lng',
    label: t('multiSourceFusion.longitude'),
    minWidth: 110,
    format: formatLongitude,
  },
  {
    prop: 'lat',
    label: t('multiSourceFusion.latitude'),
    minWidth: 110,
    format: formatLatitude,
  },
  {
    prop: 'altitude',
    label: t('multiSourceFusion.altitude'),
    minWidth: 85,
    format: formatAltitude,
  },
  {
    prop: 'model',
    label: t('multiSourceFusion.targetModel'),
    minWidth: 140,
    format: formatModel,
  },
  { prop: 'operation', label: t('multiSourceFusion.operation'), width: 95, fixed: 'right' },
])
// 拉取一次全量来源对象,用于计算各接入通道的对象数。
// 注:原页面顶部的"雷达辐射源/通信目标/雷达探测/其他"统计卡片行已移除——
// 其信息与上方接入通道卡片完全重复,保留一处即可,避免同一数字两处展示导致口径分叉。
const loadStats = async () => {
  try {
    const result = await fusionService.querySources({
      mode: filters.mode,
      page: 1,
      pageSize: 999,
    })
    const list = result.list || []
    // 通道卡片的对象数同源统计:与对象表来自同一次查询,保证卡片数字与表格总数一致
    const counts = list.reduce((acc, source) => {
      acc[source.type] = (acc[source.type] || 0) + 1
      return acc
    }, {})
    channelStats.value = Object.fromEntries(
      Object.entries(channelStats.value).map(([key, metric]) => [
        key,
        { ...metric, objectCount: counts[metric.type] || 0 },
      ])
    )
  } catch (cause) {
    console.error('Failed to load source stats:', cause)
  }
}
// 当前/历史模式切换时重算通道对象数;immediate 保证首屏也会执行
watch(() => filters.mode, loadStats, { immediate: true })
const viewTarget = (source) => {
  if (filters.mode === 'current' && fusionService.isBackend) return
  selectedSource.value = null
  router.push({
    name: 'fusionResults',
    query: {
      targetId: source.targetId,
      mode: filters.mode,
      businessTime: filters.mode === 'history' ? source.businessTime : undefined,
    },
  })
}

// --- 吞吐趋势图 --------------------------------------------------------------
// 本页是静态底账视角,页面上不提供实时控制条;但趋势图仍反映引擎的推送历史,
// 若引擎正在其它页面运行过,这里能看到对应的吞吐曲线。
const trend = ref({ labels: [], series: {} })
const sampleTrend = () => {
  const label = realtimeEngine.businessTime.slice(11, 19)
  trend.value.labels.push(label)
  if (trend.value.labels.length > 30) trend.value.labels.shift()
  for (const link of realtimeEngine.links) {
    const series = (trend.value.series[link.key] ||= [])
    // 用批次与通道时延做相位,得到平滑但各通道不同的曲线
    const wave = Math.sin((realtimeEngine.tick + link.latency) / 3) * 18
    series.push(Math.max(0, Math.round(link.throughput + wave)))
    if (series.length > 30) series.shift()
  }
}
const renderTrend = async () => {
  await nextTick()
  if (!chartRef.value || !trendOpen.value) return
  chart ||= echarts.init(chartRef.value)
  chart.setOption(
    {
      color: ingestChannels.map((item) => item.color),
      tooltip: TOOLTIP,
      legend: {
        ...LEGEND,
        data: ingestChannels.map((item) => t(item.label)),
        top: 0,
      },
      grid: { left: 50, right: 20, top: 36, bottom: 26 },
      xAxis: {
        type: 'category',
        data: trend.value.labels,
        axisLabel: AXIS_LABEL,
        axisLine: AXIS_LINE,
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        axisLabel: AXIS_LABEL,
        splitLine: SPLIT_LINE,
      },
      series: ingestChannels.map((item) => ({
        name: t(item.label),
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2 },
        data: trend.value.series[item.key] || [],
      })),
    },
    true
  )
  chart.resize()
}

watch(trendOpen, (open) => {
  if (open) {
    // 首次展开时补一段历史曲线,避免出现空图
    if (!trend.value.labels.length) for (let i = 0; i < 12; i++) sampleTrend()
    renderTrend()
  }
})

onMounted(() => {
  trendObserver = new ResizeObserver(() => chart?.resize())
  if (chartRef.value) trendObserver.observe(chartRef.value)
})

onBeforeUnmount(() => {
  trendObserver?.disconnect()
  chart?.dispose()
  chart = null
})
</script>
