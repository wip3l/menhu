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

    <!-- 快捷提问:点击即发送,降低用户不知道该问什么的门槛 -->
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
import { realtimeEngine } from '@/apps/multi-source-fusion/services/realtime.js'

const { t } = useI18n()
const input = ref('')
const scrollRef = ref()
let messageId = 0

// 面板宽度由内联样式驱动:该组件是 flex 子项,只靠 class 控制宽度会被父级
// flex 收缩计算吞掉(实测 class 规则不生效),内联样式优先级最高、行为可预期。
// 过渡动画仍在样式表中定义,内联宽度变化同样会走 transition。
const openWidth = computed(() => (appStore.assistantOpen ? appStore.assistantWidth : 0))

const messages = ref([])

// 快捷提问项:key 同时用于匹配预设问答
const suggestions = computed(() => [
  { key: 'overview', label: t('assistant.suggestions.overview'), question: t('assistant.questions.overview') },
  { key: 'anomaly', label: t('assistant.suggestions.anomaly'), question: t('assistant.questions.anomaly') },
  { key: 'channels', label: t('assistant.suggestions.channels'), question: t('assistant.questions.channels') },
  { key: 'usage', label: t('assistant.suggestions.usage'), question: t('assistant.questions.usage') },
])

// 用当前真实数据回答"当前态势"类问题,避免助手只是静态话术
const buildOverview = () => {
  const engine = realtimeEngine
  const totalSources = engine.sources.length
  const bound = engine.sources.filter((item) => item.targetId).length
  const totalTargets = engine.targets.length
  const anomalyTargets = engine.targets.filter((item) => (item.anomalies || []).length > 0).length
  const anomalyTotal = engine.targets.reduce((sum, item) => sum + (item.anomalies || []).length, 0)
  const pendingAlerts = engine.alerts.filter((item) => item.status === 'pending').length
  return t('assistant.answers.overview', {
    sources: totalSources,
    bound,
    targets: totalTargets,
    anomalyTargets,
    anomalyTotal,
    alerts: pendingAlerts,
  })
}

const buildAnomaly = () => {
  const engine = realtimeEngine
  const byType = {}
  for (const target of engine.targets) {
    for (const anomaly of target.anomalies || []) {
      byType[anomaly.type] = (byType[anomaly.type] || 0) + 1
    }
  }
  const ranked = Object.entries(byType).sort((a, b) => b[1] - a[1]).slice(0, 3)
  if (!ranked.length) return t('assistant.answers.anomalyEmpty')
  const detail = ranked
    .map(([type, count]) => `${t(`multiSourceFusion.anomaly.types.${type}`)} ${count} 起`)
    .join('、')
  const total = Object.values(byType).reduce((sum, n) => sum + n, 0)
  return t('assistant.answers.anomaly', { total, detail })
}

const buildChannels = () => {
  const engine = realtimeEngine
  const detail = engine.links
    .map((link) => {
      const fused = engine.sources.filter(
        (item) => item.type === link.type && item.targetId
      ).length
      return `${t(link.label)}：接入 ${link.objectCount} 个，已融合 ${fused} 个`
    })
    .join('\n')
  return t('assistant.answers.channels', { detail })
}

const buildUsage = () =>
  t('assistant.answers.usage', {
    sources: t('multiSourceFusion.sourcesMenu'),
    results: t('multiSourceFusion.resultsMenu'),
    situation: t('multiSourceFusion.situationMenu'),
  })

// 关键词匹配:按顺序命中第一个,未命中给出兜底提示
const KEYWORD_RULES = [
  { key: 'overview', words: ['总览', '概览', '统计', '多少', '规模', 'overview'] },
  { key: 'anomaly', words: ['异常', '告警', '报警', '风险', 'anomaly', 'alert'] },
  { key: 'channels', words: ['通道', '接入', '来源', '融合', 'channel', 'source'] },
  { key: 'usage', words: ['怎么用', '如何', '使用', '功能', '帮助', '菜单', 'usage', 'help'] },
]

const resolveAnswer = (text) => {
  const query = String(text || '').trim().toLowerCase()
  if (!query) return t('assistant.answers.fallback')
  const rule = KEYWORD_RULES.find((item) =>
    item.words.some((word) => query.includes(word.toLowerCase()))
  )
  if (!rule) return t('assistant.answers.fallback')
  if (rule.key === 'overview') return buildOverview()
  if (rule.key === 'anomaly') return buildAnomaly()
  if (rule.key === 'channels') return buildChannels()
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
  font-size: 14px;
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
  font-size: 14px;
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
