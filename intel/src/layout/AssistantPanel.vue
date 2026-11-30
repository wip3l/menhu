<template>
  <div
    class="assistant-panel"
    :class="{ 'is-open': appStore.assistantOpen }"
    :style="{ flex: `0 0 ${openWidth}px`, width: `${openWidth}px` }"
  >
    <div class="assistant-header">
      <div class="assistant-title">
        <i class="iconfont icon-intelligent-analysis"></i>
        <span>{{ $t('assistant.title') }}</span>
      </div>
      <button
        class="assistant-close"
        type="button"
        :title="$t('assistant.collapse')"
        :aria-label="$t('assistant.collapse')"
        @click="appStore.closeAssistant()"
      >
        <i class="iconfont icon-dock-to-right"></i>
      </button>
    </div>

    <div ref="scrollRef" class="assistant-body">
      <div v-for="message in messages" :key="message.id" class="assistant-msg" :class="message.role">
        <div v-if="message.role === 'assistant'" class="msg-avatar"><i class="iconfont icon-robot"></i></div>
        <div class="msg-bubble">
          <!-- 助手回复支持换行,用 white-space: pre-wrap 保留 -->
          <p>{{ message.text }}</p>
        </div>
      </div>
    </div>

    <!-- 快捷提问:与本系统七大分析模块一一对应,点击即发送 -->
    <div class="assistant-suggestions">
      <button
        v-for="item in suggestions"
        :key="item.key"
        type="button"
        class="suggestion-chip"
        @click="ask(item.question)"
      >
        {{ item.label }}
      </button>
    </div>

    <form class="assistant-input" @submit.prevent="ask(input)">
      <el-input
        v-model="input"
        :placeholder="$t('assistant.placeholder')"
        size="default"
        clearable
        @keyup.enter="ask(input)"
      />
      <el-button type="primary" :disabled="!input.trim()" @click="ask(input)">
        <i class="iconfont icon-push"></i>
      </el-button>
    </form>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { appStore } from '@/store'
import {
  TARGETS,
  AREAS,
  TASK_AREAS,
  AIRPORTS,
  ROUTES_ALL,
  RADAR_EMITTERS,
  COMM_TARGETS,
  COMM_NETS,
  ALL_ROUTE_CATEGORIES,
  routeCategory,
} from '@/apps/intel-production/data/world.js'
import {
  timePatternsData,
  routePatternsData,
  airportOpsData,
  emActivityData,
  commNetData,
} from '@/apps/intel-production/data/analyses.js'
import {
  evaluateTargetThreatAndIntent,
  getSharedFusionTargets,
  getSharedIntelBaselines,
} from '../../../src/shared/ew-knowledge-bridge.js'

const { t } = useI18n()
const input = ref('')
const scrollRef = ref()
let messageId = 0

// 面板宽度由内联样式驱动:该组件是 flex 子项,只靠 class 控制宽度会被父级
// flex 收缩计算吞掉(实测 class 规则不生效),内联样式优先级最高、行为可预期。
// 过渡动画仍在样式表中定义,内联宽度变化同样会走 transition。
const openWidth = computed(() => (appStore.assistantOpen ? appStore.assistantWidth : 0))

const messages = ref([])

// 快捷提问项:规律基线偏离 + 3.3 五大核心分析模块
const suggestions = computed(() => [
  { key: 'baseline', label: '规律基线与偏离', question: '当前已沉淀哪些历史规律基线？实时目标有无偏离？' },
  { key: 'area', label: t('assistant.suggestions.area'), question: t('assistant.questions.area') },
  { key: 'time', label: t('assistant.suggestions.time'), question: t('assistant.questions.time') },
  { key: 'route', label: '主要航线', question: t('assistant.questions.route') },
  { key: 'em', label: '载荷规律', question: t('assistant.questions.em') },
  { key: 'comm', label: t('assistant.suggestions.comm'), question: t('assistant.questions.comm') },
])

// 用当前真实演示数据回答各模块问题,避免助手只是静态话术
const buildOverview = () => {
  const confirmed = TARGETS.filter((item) => item.status === '已确认').length
  return t('assistant.answers.overview', {
    targets: TARGETS.length,
    confirmed,
    areas: AREAS.length,
    taskAreas: TASK_AREAS.length,
    airports: AIRPORTS.length,
    routes: ROUTES_ALL.length,
    emitters: RADAR_EMITTERS.length,
    commTargets: COMM_TARGETS.length,
    commNets: COMM_NETS.length,
  })
}

const buildAreas = () => {
  // 任务区域按任务性质归组统计,与"区域活动"模块的口径一致
  const byKind = {}
  for (const area of TASK_AREAS) {
    byKind[area.taskKind] = (byKind[area.taskKind] || 0) + 1
  }
  const detail = Object.entries(byKind)
    .sort((a, b) => b[1] - a[1])
    .map(([kind, count]) => t('assistant.answers.areaItem', { kind, count }))
    .join('\n')
  return t('assistant.answers.area', { total: TASK_AREAS.length, detail })
}

const buildTime = () => {
  const o = timePatternsData().overview
  return t('assistant.answers.time', {
    total: o.activityTotal,
    hours: o.totalHours,
    avg: o.avgHours,
    peaks: o.peakHours,
    repeat: o.repeat,
    mainAreas: o.mainAreas,
  })
}

const buildRoute = () => {
  const o = routePatternsData().overview
  // 全局航线按 入/任务/出 三类归口,与"典型航线"页签同一口径
  const catCount = { 入航线: 0, 任务航线: 0, 出航线: 0 }
  for (const route of ALL_ROUTE_CATEGORIES) {
    catCount[routeCategory(route.kind)] += 1
  }
  return t('assistant.answers.route', {
    tracks: o.trackCount,
    targets: o.targetCount,
    routes: o.routeCount,
    dist: o.totalDist,
    integrity: o.integrity,
    allRoutes: ALL_ROUTE_CATEGORIES.length,
    inRoutes: catCount['入航线'],
    taskRoutes: catCount['任务航线'],
    outRoutes: catCount['出航线'],
  })
}

const buildAirport = () => {
  const main = AIRPORTS[0]
  const o = airportOpsData(main.id).overview
  const friendly = AIRPORTS.filter((item) => item.relation === '友方').length
  return t('assistant.answers.airport', {
    name: main.name,
    depPeak: o.depPeak,
    depDir: o.depDir,
    arrPeak: o.arrPeak,
    arrDir: o.arrDir,
    depTargets: o.depTargets,
    arrTargets: o.arrTargets,
    both: o.both,
    airports: AIRPORTS.length,
    friendly,
  })
}

const buildEm = () => {
  const o = emActivityData().overview
  return t('assistant.answers.em', {
    emitters: o.emitters,
    commTargets: o.commTargets,
    records: o.obsRecords,
    modes: o.mainModes,
    paramRange: o.mainParamRange,
    signals: o.mainSignals,
  })
}

const buildComm = () => {
  const o = commNetData().overview
  return t('assistant.answers.comm', {
    nets: o.netCount,
    records: o.recordCount,
    targets: o.targetCount,
    avg: o.avgMembers,
    max: o.maxMembers,
  })
}

const buildUsage = () =>
  t('assistant.answers.usage', {
    area: t('intelProduction.areaMenu'),
    time: t('intelProduction.timeMenu'),
    route: t('intelProduction.routeMenu'),
    airport: t('intelProduction.airportMenu'),
    em: t('intelProduction.emMenu'),
    commNet: t('intelProduction.commNetMenu'),
    comprehensive: t('intelProduction.comprehensiveMenu'),
  })

const buildBaseline = () => {
  const baselines = getSharedIntelBaselines()
  const targets = getSharedFusionTargets()
  const deviated = targets
    .map((tg) => ({ tg, eval: evaluateTargetThreatAndIntent(tg, undefined, baselines) }))
    .filter((x) => x.eval.baselineComparisons?.some((c) => c.deviated))
  const devLines = deviated.slice(0, 3).map(
    (x) => `· ${x.tg.id} (${x.tg.model})：距我方 ${x.eval.minDistanceKm} km，意图「${x.eval.primaryIntent}」，威胁 ${x.eval.threatScore} 分`
  )
  return `当前共沉淀 ${baselines.length} 条历史规律基线（已全自动同步至「战场态势分析研判系统」）。\n对照「目标跟踪」实时融合批号，共检出 ${deviated.length} 批异常偏离目标：\n${devLines.length ? devLines.join('\n') : '· 当前实时目标均在历史规律基线范围内。'}\n点击右上角「规律基线已同步」可查看全部基线并直达态势研判。`
}

// 关键词匹配:按顺序命中第一个,未命中给出兜底提示
const KEYWORD_RULES = [
  { key: 'baseline', words: ['基线', '偏离', '同步', '态势', '异常', 'baseline', 'deviation'] },
  { key: 'overview', words: ['总览', '概览', '统计', '多少', '规模', '目标', 'overview', 'summary'] },
  { key: 'area', words: ['区域', '任务区', '巡逻', '侦察', '反潜', '待战', 'area', 'patrol'] },
  { key: 'time', words: ['时间', '规律', '周期', '高峰', '时段', '峰值', 'time', 'peak', 'pattern'] },
  { key: 'route', words: ['航线', '轨迹', '航路', '机动', 'route', 'track'] },
  { key: 'airport', words: ['机场', '起降', '起飞', '降落', '进场', '离场', 'airport', 'depart'] },
  { key: 'em', words: ['电磁', '雷达', '信号', '频率', 'radar', 'signal', 'em'] },
  { key: 'comm', words: ['通信', '组网', '链路', '网络', '成员', 'comm', 'net', 'link'] },
  { key: 'usage', words: ['怎么用', '如何', '使用', '功能', '帮助', '菜单', 'usage', 'help'] },
]

const resolveAnswer = (text) => {
  const query = String(text || '').trim().toLowerCase()
  if (!query) return t('assistant.answers.fallback')
  const rule = KEYWORD_RULES.find((item) =>
    item.words.some((word) => query.includes(word.toLowerCase()))
  )
  if (!rule) return t('assistant.answers.fallback')
  if (rule.key === 'baseline') return buildBaseline()
  if (rule.key === 'overview') return buildOverview()
  if (rule.key === 'area') return buildAreas()
  if (rule.key === 'time') return buildTime()
  if (rule.key === 'route') return buildRoute()
  if (rule.key === 'airport') return buildAirport()
  if (rule.key === 'em') return buildEm()
  if (rule.key === 'comm') return buildComm()
  return buildUsage()
}

const scrollToBottom = async () => {
  await nextTick()
  if (scrollRef.value) scrollRef.value.scrollTop = scrollRef.value.scrollHeight
}

const ask = (text) => {
  const question = String(text || '').trim()
  if (!question) return
  messages.value.push({ id: ++messageId, role: 'user', text: question })
  input.value = ''
  scrollToBottom()
  // 轻微延迟模拟"思考中",让交互有反馈感(纯前端,无网络请求)
  setTimeout(() => {
    messages.value.push({ id: ++messageId, role: 'assistant', text: resolveAnswer(question) })
    scrollToBottom()
  }, 260)
}

// 首次展开时给出欢迎语,避免打开就是空白。
// immediate: true 保证面板若初始即为展开态也能看到欢迎语。
watch(
  () => appStore.assistantOpen,
  (open) => {
    if (open && !messages.value.length) {
      messages.value.push({ id: ++messageId, role: 'assistant', text: t('assistant.greeting') })
      scrollToBottom()
    }
  },
  { immediate: true }
)
</script>

<style scoped lang="scss">
.assistant-panel {
  // 宽度的实际值由模板内联样式提供(见脚本中的 openWidth),
  // 这里只声明非宽度相关样式与过渡动画。
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background-color: var(--custom-fill-color-light);
  box-shadow: -1px 0 4px var(--custom-border-color-lighter);
  transition:
    flex-basis 300ms ease-in-out,
    width 300ms ease-in-out;
  &:not(.is-open) {
    border-left: none;
    box-shadow: none;
  }
}
.assistant-header {
  height: 48px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px 0 16px;
  border-bottom: 1px solid var(--custom-border-color-lighter);
  white-space: nowrap;
}
.assistant-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  i {
    font-size: 18px;
    color: var(--custom-color-primary);
  }
}
.assistant-close {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--custom-text-color-secondary);
  cursor: pointer;
  i {
    font-size: 18px;
  }
  &:hover {
    color: var(--custom-color-primary);
  }
}
.assistant-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.assistant-msg {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.msg-avatar {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--custom-color-primary-light-9);
  color: var(--custom-color-primary);
  i {
    font-size: 15px;
  }
}
.msg-bubble {
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--custom-fill-color);
  font-size: 13px;
  line-height: 1.65;
  // 助手回复里用 \n 分段,需要保留换行
  p {
    margin: 0;
    white-space: pre-wrap;
    word-break: break-word;
  }
}
.assistant-msg.user {
  flex-direction: row-reverse;
  .msg-bubble {
    background: var(--custom-color-primary);
    color: #fff;
  }
}
.assistant-suggestions {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 12px 8px;
}
.suggestion-chip {
  padding: 4px 10px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 12px;
  background: transparent;
  color: var(--custom-text-color-secondary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    border-color: var(--custom-color-primary);
    color: var(--custom-color-primary);
  }
}
.assistant-input {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--custom-border-color-lighter);
}
</style>
