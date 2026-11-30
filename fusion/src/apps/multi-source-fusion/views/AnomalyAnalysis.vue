<template>
  <!-- embedded:作为「一致性分析」的子视图挂载时,顶部统计与页面内边距由父页统一提供 -->
  <section
    class="tracking-page anomaly-page"
    :class="{ 'tracking-page--embedded': embedded }"
    style="--ip-accent: #ef7777"
  >
    <div v-if="!embedded" class="stat-row">
      <div v-for="item in summary" :key="item.label" class="stat-box">
        <span>{{ item.label }}</span>
        <strong :style="{ color: item.color }">{{ item.value }}</strong>
        <small>{{ item.note }}</small>
      </div>
    </div>

    <!-- 主表:单源一致性异常清单。筛选条件收进标题栏。
         不用 panel--fill:异常条目通常只有 2~5 条,flex:1 会把表格撑满整屏、
         下方留出大片空白。这里按内容自适应,行数多时表格内部滚动。 -->
    <div class="panel anomaly-main-panel">
      <div class="panel-title">
        <span>单源一致性异常清单</span>
        <div class="panel-title-actions">
          <el-select
            v-model="levelFilter"
            size="small"
            clearable
            placeholder="等级"
            style="width: 110px"
          >
            <el-option v-for="(item, key) in levels" :key="key" :value="key" :label="item.label" />
          </el-select>
          <el-select
            v-model="typeFilter"
            size="small"
            clearable
            placeholder="异常类型"
            style="width: 180px"
          >
            <el-option
              v-for="(label, key) in civilTypes"
              :key="key"
              :value="key"
              :label="label"
            />
          </el-select>
          <el-tag size="small" type="info">{{ rows.length }}</el-tag>
        </div>
      </div>
      <div class="panel-body">
        <!-- 行数少时按内容高度(不留空白),超过 8 行则撑满面板并在内部滚动 -->
        <el-table
          :data="rows"
          :height="rows.length > 8 ? '100%' : undefined"
          max-height="420"
          size="small"
          stripe
        >
          <el-table-column label="异常类型" width="196">
            <template #default="{ row }">
              <!-- 不用 el-tag:主题对 .el-tag--light/.el-tag--dark 的文字色有全局覆盖,
                   与内联底色叠加后对比度不可控。这里用原生色块,前景/背景成对定义。 -->
              <span class="type-chip" :class="`type-chip--${typeTagType(row.type)}`">
                {{ civilTypes[row.type] || row.type }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="等级" width="84">
            <template #default="{ row }">
              <span :style="{ color: levelColor(row.level) }">● {{ levels[row.level]?.label }}</span>
            </template>
          </el-table-column>
          <el-table-column label="关联目标" width="140">
            <template #default="{ row }">
              <a class="target-link">{{ row.targetName || row.targetId }}</a>
            </template>
          </el-table-column>
          <el-table-column label="实测值" width="110">
            <template #default="{ row }">
              <span class="mono">{{ row.value }}{{ row.unit }}</span>
            </template>
          </el-table-column>
          <el-table-column label="判定说明" min-width="220">
            <template #default="{ row }">
              <span class="muted">{{ row.detail }}</span>
            </template>
          </el-table-column>
          <el-table-column label="置信度" width="90">
            <template #default="{ row }">
              <span class="mono">{{ (row.confidence * 100).toFixed(0) }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="校验依据" width="100">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openEvidence(row)">
                查看
              </el-button>
            </template>
          </el-table-column>
          <el-table-column label="发生时间" width="170">
            <template #default="{ row }">
              <span class="muted mono">{{ row.time }}</span>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="当前未检测到异常" />
          </template>
        </el-table>
      </div>
    </div>

    <!-- 底部两栏:左为异常类型分布,右为辐射源特征校验总览 -->
    <div class="anomaly-foot">
      <div class="panel">
        <div class="panel-title">
          <span>按异常类型分布</span>
          <span class="muted">共 {{ anomalies.length }} 起 · 高危 {{ highCount }} 起</span>
        </div>
        <div ref="chartRef" class="chart-box"></div>
      </div>
      <div class="panel">
        <div class="panel-title">
          <span>辐射源特征校验</span>
          <span class="muted">民航二次雷达特征库比对</span>
        </div>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          size="small"
          class="channel-note"
          title="民航二次雷达典型特征:射频 1030~1350 MHz、重频 2~15 μs、波束宽度 1.2~4.5°。任一项显著偏离即判定为身份与辐射源特征矛盾。"
        />
        <div class="channel-list">
          <div v-for="item in emitterChecks" :key="item.id" class="channel-row emitter-row">
            <span class="channel-name">
              <i :style="{ background: item.isCivil ? '#17c7bb' : '#ef7777' }"></i>{{ item.id }}
            </span>
            <span class="channel-bar">
              <i
                :style="{
                  width: `${item.isCivil ? 100 : Math.round((1 - item.confidence) * 100)}%`,
                  background: item.isCivil ? '#17c7bb' : '#ef7777',
                }"
              ></i>
            </span>
            <b class="channel-total">{{ item.rfLabel }}</b>
            <span class="channel-high" :style="{ color: item.isCivil ? '#17c7bb' : '#ef7777' }">
              {{ item.isCivil ? '符合' : item.suspectedType }}
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 校验依据抽屉 -->
    <el-dialog v-model="evidenceOpen" title="辐射源特征校验依据" width="520px">
      <template v-if="evidenceRow">
        <p class="evidence-title">{{ evidenceRow.detail }}</p>
        <el-table :data="evidenceRow.evidence" size="small" border>
          <el-table-column prop="label" label="校验项" width="110" />
          <el-table-column prop="observed" label="实测值" width="120" />
          <el-table-column prop="expected" label="民航特征范围" />
          <el-table-column label="结论" width="80">
            <template #default="{ row }">
              <el-tag size="small" :type="row.pass ? 'success' : 'danger'">
                {{ row.pass ? '符合' : '不符' }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import * as echarts from 'echarts'
import { analyzeAll, judgeEmitterNature, emitters } from '../services/civil-analysis.js'
import { zhCN } from '../../../i18n.js'
import { TOOLTIP, AXIS_LABEL, AXIS_LINE, SPLIT_LINE } from '../utils/chart.js'
import '../styles-tracking.css'

const { t } = useI18n()

// 独立路由访问时自己出统计卡;被一致性分析页内嵌时不重复出
defineProps({ embedded: { type: Boolean, default: false } })

// 民航场景字典(直接取 zhCN,避免 key 路径过深)
const civilDict = zhCN.multiSourceFusion.civil
const civilTypes = civilDict.anomalyTypes
const levels = { high: { label: '高危' }, medium: { label: '中危' }, low: { label: '低危' } }

const levelFilter = ref('')
const typeFilter = ref('')
const evidenceOpen = ref(false)
const evidenceRow = ref(null)

const result = analyzeAll()
const anomalies = result.anomalies

// 统计卡
const highCount = computed(() => anomalies.filter((item) => item.level === 'high').length)
const summary = computed(() => [
  { label: '异常总数', value: anomalies.length, color: '#e2ecf5', note: '单源一致性异常' },
  { label: '高危异常', value: highCount.value, color: '#ef7777', note: '需立即核查' },
  {
    label: '涉及目标',
    value: new Set(anomalies.map((item) => item.targetId).filter(Boolean)).size,
    color: '#e6b01d',
    note: '关联民航目标',
  },
  {
    label: '辐射源校验',
    value: `${emitters.filter((e) => judgeEmitterNature(e).isCivil).length}/${emitters.length}`,
    color: '#17c7bb',
    note: '符合民航特征 / 总数',
  },
])

const rows = computed(() =>
  anomalies.filter((item) => {
    if (levelFilter.value && item.level !== levelFilter.value) return false
    if (typeFilter.value && item.type !== typeFilter.value) return false
    return true
  })
)

// 异常类型标签:走 Element Plus 的 type 体系(danger / warning / info),
// 主题已为 .el-tag--dark 统一设好深色文字,保证亮底上可读。
const typeTagType = (type) =>
  ({
    emitterMismatch: 'danger',
    airborneFireControl: 'danger',
    headingJump: 'danger',
    adsbLost: 'warning',
    altitudeProfile: 'warning',
    speedProfile: 'warning',
    routeDeviation: 'warning',
  })[type] || 'info'
const levelColor = (level) =>
  ({ high: '#ef7777', medium: '#e6b01d', low: '#9ba8b8' })[level] || '#e2ecf5'

// 辐射源校验总览
const emitterChecks = computed(() =>
  emitters.map((emitter) => {
    const judge = judgeEmitterNature(emitter)
    return {
      id: emitter.id,
      isCivil: judge.isCivil,
      confidence: judge.confidence,
      suspectedType: judge.suspectedType,
      rfLabel: `${emitter.rfMHz[0]} MHz`,
    }
  })
)

const openEvidence = (row) => {
  evidenceRow.value = row
  evidenceOpen.value = true
}

// 图表
const chartRef = ref()
let chart
let observer

const renderChart = () => {
  if (!chartRef.value) return
  if (!chart) chart = echarts.init(chartRef.value)
  const counts = Object.entries(civilTypes).map(([key, label]) => ({
    key,
    label,
    value: anomalies.filter((item) => item.type === key).length,
  }))
  chart.setOption(
    {
      // 左侧留出 150px 专给类目标签:最长标签"高度剖面偏离民航常规"(10 字)
      // 单行约需 130px,这样无需折行即可完整显示,也避免了"…民航常/规"这类
      // 语义割裂的断行。containLabel 关闭,让 left 作为精确预留。
      grid: { left: 150, right: 40, top: 16, bottom: 16, containLabel: false },
      tooltip: { ...TOOLTIP, trigger: 'axis', axisPointer: { type: 'shadow' } },
      xAxis: { type: 'value', ...AXIS_LABEL, splitLine: SPLIT_LINE, minInterval: 1 },
      yAxis: {
        type: 'category',
        data: counts.map((item) => item.label),
        ...AXIS_LABEL,
        axisLine: AXIS_LINE,
        axisLabel: {
          ...AXIS_LABEL.axisLabel,
          width: 140,
          overflow: 'truncate',
          margin: 8,
          align: 'right',
        },
      },
      series: [
        {
          type: 'bar',
          barWidth: 14,
          data: counts.map((item, index) => ({
            value: item.value,
            itemStyle: {
              color: index === 0 ? '#ef7777' : '#64b8ff',
              borderRadius: [0, 2, 2, 0],
            },
          })),
          label: { show: true, position: 'right', color: '#8b9cb0', fontSize: 11 },
        },
      ],
    },
    true
  )
  chart.resize()
}

watch(rows, renderChart)
onMounted(() => {
  nextTick(renderChart)
  observer = new ResizeObserver(() => chart?.resize())
  if (chartRef.value) observer.observe(chartRef.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  chart?.dispose()
})
</script>

<style scoped>
/* 主表:内容自适应高度,避免 3 条异常配整屏留白。
   注意是 0 0 auto 而不是 0 1 auto —— 允许 flex 压缩会在窄屏/矮屏下把表格
   裁成只剩一两行(overflow:hidden 直接吞掉),此时应让整页滚动而不是静默丢行。 */
.anomaly-main-panel {
  flex: 0 0 auto;
  min-height: 0;
  overflow: hidden;
}
.anomaly-main-panel .panel-body {
  flex: 0 1 auto;
  min-height: 0;
}
.evidence-title {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--custom-text-color-regular);
}
/* 辐射源行:列宽由 styles-tracking.css 的 .anomaly-page .channel-row 统一控制
   (全局规则特异性高于 scoped 同名规则,此处不再重复声明 grid-template-columns)。 */
.emitter-row .channel-total {
  white-space: nowrap;
  font-size: 12px;
}
.emitter-row .channel-high {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: right;
}
/* 异常类型色块:深色底(低透明度同色)+ 亮色文字,在深色主题上对比度稳定。
   与项目内 .intent-badge 的体例一致(背景色 alpha 22%)。 */
.type-chip {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}
.type-chip--danger {
  background: rgba(239, 119, 119, 0.18);
  color: #ef7777;
}
.type-chip--warning {
  background: rgba(230, 176, 29, 0.18);
  color: #e6b01d;
}
.type-chip--info {
  background: rgba(155, 168, 184, 0.18);
  color: #9ba8b8;
}
</style>
