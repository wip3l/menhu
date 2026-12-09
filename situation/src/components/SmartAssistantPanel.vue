<template>
  <div class="assistant-panel-content">
    <header class="assistant-identity">
      <span class="assistant-avatar"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiRobotOutline" /></svg><i></i></span>
      <span class="assistant-identity-copy"><strong>智能辅助决策助手</strong><small v-if="smartAssistantState.running"><i></i>{{ localized('正在分析态势问题') }}</small><small v-else-if="activityState.active">{{ analysisScopeName }} · 近{{ comprehensiveState.hours }}小时 · 综合分析</small></span>
      <button type="button" title="新建对话" aria-label="新建对话" @click="resetConversation"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg></button>
    </header>

    <div ref="conversationScroller" class="assistant-conversation">
      <DecisionAssistantDeck />
      <section v-if="sourceAlert" class="assistant-alert-source" aria-label="本次研判的告警来源">
        <header><span><i></i>本次研判来源：事件告警</span><button type="button" @click="returnToSourceAlert">查看告警 →</button></header>
        <strong>{{ sourceAlert.title }}</strong>
        <p>分析范围：过去72小时 · {{ sourceAlert.region }}</p>
        <small>触发时间：{{ alertTime(sourceAlert.triggerHour) }} · 关联对象 {{ sourceAlert.targetIds.length }} 个</small>
      </section>
      <template v-if="smartAssistantState.messages.length === 0">
        <section class="assistant-welcome">
          <span class="welcome-intelligence" aria-hidden="true">
            <i class="welcome-orbit orbit-one"></i><i class="welcome-orbit orbit-two"></i><i class="welcome-scan"></i>
            <span><svg viewBox="0 0 24 24"><path :d="mdiRobotOutline" /></svg></span>
          </span>
          <span class="welcome-copy">
            <small><i></i>态势研判与辅助决策</small>
            <strong>你好，我是智能辅助决策助手</strong>
            <p>告诉我你的研判问题，我会结合实体、轨迹、事件和影像信息，梳理态势并提供决策参考。</p>
          </span>
        </section>

        <section class="assistant-presets">
          <header><strong>示例问题</strong><small>选择一项快速开始</small></header>
          <nav class="assistant-category-tabs" aria-label="问题类型">
            <button v-for="category in assistantQuestionCategories" :key="category.name" type="button" :class="{ active: selectedCategoryName === category.name }" @click="selectedCategoryName = category.name">
              <svg viewBox="0 0 24 24"><path :d="categoryIcon(category.key)" /></svg><span>{{ categoryLabel(category) }}</span>
            </button>
          </nav>
          <div class="assistant-question-list">
            <button v-for="(question, index) in currentQuestions" :key="question" type="button" @click.prevent.stop="selectQuestion(question)">
              <b>{{ String(index + 1).padStart(2, '0') }}</b><span>{{ question }}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowRight" /></svg>
            </button>
          </div>
        </section>
      </template>

      <template v-else>
        <article v-for="message in smartAssistantState.messages" :key="message.id" class="assistant-message" :class="message.role">
          <div v-if="message.role === 'user'" class="user-message"><span>{{ message.content }}</span><time>{{ message.createdAt }}</time></div>
          <div v-else class="assistant-response">
            <header><span class="response-avatar"><svg viewBox="0 0 24 24"><path :d="mdiRobotOutline" /></svg></span><strong>{{ localized('态势分析') }}</strong><time>{{ message.createdAt }}</time></header>
            <section v-if="message.stages" class="assistant-thinking" :class="{ finished: message.status === '已完成' || message.status === '已取消', expanded: isThinkingExpanded(message.id) }">
              <div class="thinking-title">
                <button type="button" class="thinking-summary" :aria-expanded="isThinkingExpanded(message.id)" @click="toggleThinking(message.id)">
                  <span class="thinking-pulse"></span>
                  <span class="thinking-current"><strong>{{ localized(thinkingTitle(message)) }}</strong><small>{{ localized(thinkingDetail(message)) }}</small></span>
                  <em>{{ formatDuration(messageDuration(message)) }}</em>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="isThinkingExpanded(message.id) ? mdiChevronUp : mdiChevronDown" /></svg>
                </button>
                <button v-if="message.status === '思考中' || message.status === '生成中'" type="button" class="thinking-stop" @click="cancelAssistantTask">停止</button>
              </div>
              <ol v-if="isThinkingExpanded(message.id)">
                <li v-for="stage in message.stages" :key="stage.label" :class="stage.status">
                  <i></i><span><strong>{{ localized(stage.label) }}</strong><small>{{ localized(stage.detail) }}</small></span><em>{{ localized(stageDuration(stage)) }}</em>
                </li>
              </ol>
            </section>
            <p v-if="message.content" class="assistant-answer-text">{{ message.content }}<i v-if="message.status === '生成中' && !message.textComplete"></i></p>
            <ActivityDiscoveryResult v-if="message.planId === 'activity-discovery' && message.status === '已完成'" />
            <ActivityFollowUpActions v-if="message.planId === 'activity-followup' && message.status === '已完成'" />

            <template v-if="(message.status === '生成中' || message.status === '已完成') && planFor(message.planId)">
              <div v-if="sectionVisible(message, 'metrics') && planFor(message.planId)!.metrics" class="assistant-metrics">
                <article v-for="metric in planFor(message.planId)!.metrics" :key="metric.label" :class="metric.tone ?? 'blue'"><small>{{ metric.label }}</small><strong>{{ metric.value }}</strong></article>
              </div>

              <section v-if="sectionVisible(message, 'imagery') && planFor(message.planId)!.imagery" class="assistant-imagery-card">
                <header><span><svg viewBox="0 0 24 24"><path :d="mdiImageSearchOutline" /></svg><strong>{{ planFor(message.planId)!.imagery!.title }}</strong></span><em>{{ planFor(message.planId)!.imagery!.status }}</em></header>
                <div><span><small>所在区域</small><strong>{{ planFor(message.planId)!.imagery!.location }}</strong></span><span><small>影像时间</small><strong>{{ planFor(message.planId)!.imagery!.capturedAt }}</strong></span></div>
                <ul><li v-for="item in planFor(message.planId)!.imagery!.detected" :key="item.type"><span :class="targetTypeKey(item.type)"><svg viewBox="0 0 24 24"><path :d="targetIcon(item.type)" /></svg>{{ item.type }}</span><strong>{{ item.count }}</strong></li></ul>
                <p>{{ planFor(message.planId)!.imagery!.note }}</p>
              </section>

              <section v-if="sectionVisible(message, 'table') && planFor(message.planId)!.table" class="assistant-table-wrap">
                <table><thead><tr><th v-for="column in planFor(message.planId)!.table!.columns" :key="column">{{ column }}</th></tr></thead><tbody><tr v-for="(row, rowIndex) in planFor(message.planId)!.table!.rows" :key="rowIndex"><td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td></tr></tbody></table>
              </section>

              <section v-if="sectionVisible(message, 'targets') && planFor(message.planId)!.targets" class="assistant-result-list">
                <header><strong>关联实体</strong><small>{{ planFor(message.planId)!.targets!.length }} 个结果</small></header>
                <button v-for="item in planFor(message.planId)!.targets" :key="item.id" type="button" @click="selectAssistantTarget(item)">
                  <span class="result-type-icon" :class="targetTypeKey(item.type)"><svg viewBox="0 0 24 24"><path :d="targetIcon(item.type)" /></svg></span>
                  <span><strong>{{ item.name }}</strong><small>{{ item.description }}</small></span><em>{{ item.value }}</em><svg class="result-arrow" viewBox="0 0 24 24"><path :d="mdiArrowRight" /></svg>
                </button>
              </section>

              <section v-if="sectionVisible(message, 'events') && planFor(message.planId)!.events" class="assistant-event-list">
                <header><strong>事件时间线</strong><small>{{ planFor(message.planId)!.events!.length }} 条</small></header>
                <button v-for="event in planFor(message.planId)!.events" :key="`${event.time}-${event.title}`" type="button" :class="event.level" @click="focusEvent(message.planId!, event.eventId, event.targetIds)">
                  <time>{{ event.time }}</time><i></i><span><strong>{{ event.title }}</strong><small>{{ event.description }}</small></span><em>{{ event.level }}</em>
                </button>
              </section>

              <ul v-if="sectionVisible(message, 'insights') && planFor(message.planId)!.insights" class="assistant-insights"><li v-for="insight in planFor(message.planId)!.insights" :key="insight">{{ insight }}</li></ul>

              <footer v-if="sectionVisible(message, 'actions')" class="assistant-result-actions">
                <button v-for="action in planFor(message.planId)!.actions" :key="action" type="button" :class="{ primary: action === '定位结果' || action === '启动影像识别' }" @click="runAssistantAction(action, planFor(message.planId)!)">
                  <svg viewBox="0 0 24 24"><path :d="actionIcon(action)" /></svg><span>{{ action }}</span>
                </button>
              </footer>
            </template>
          </div>
        </article>
      </template>
    </div>

    <form class="assistant-composer" @submit.prevent="submitQuestion">
      <textarea ref="questionInput" v-model.trim="draftQuestion" maxlength="500" rows="3" placeholder="输入地理查询、空间筛选、轨迹分析等问题..." aria-label="输入态势问题" :disabled="smartAssistantState.running" @keydown.enter.exact.prevent="submitQuestion"></textarea>
      <footer><span>{{ smartAssistantState.running ? '系统正在执行分析任务' : `${draftQuestion.length}/500` }}</span><button type="submit" :disabled="!draftQuestion || smartAssistantState.running" title="发送问题" aria-label="发送问题"><svg viewBox="0 0 24 24"><path :d="mdiSend" /></svg></button></footer>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { mdiAirplane, mdiAlertCircleOutline, mdiAnchor, mdiArrowRight, mdiChartBar, mdiChevronDown, mdiChevronUp, mdiCrosshairsGps, mdiDeleteOutline, mdiFerry, mdiHistory, mdiImageSearchOutline, mdiMapMarkerPath, mdiMapOutline, mdiNewspaperVariantOutline, mdiPlus, mdiRobotOutline, mdiSend, mdiShieldHomeOutline, mdiVectorSquare } from '@mdi/js'
import { assistantQuestionCategories, type AssistantQuestionCategory, type AssistantQuestionType } from '../mock/smartAssistantData'
import { cancelAssistantTask, getAssistantPlan, resetAssistantConversation, returnToSourceAlert, runAssistantAction, selectAssistantTarget, selectAssistantTargetById, smartAssistantState, submitAssistantQuestion } from '../stores/smartAssistantStore'
import type { AssistantActionType, AssistantChatMessage, AssistantEntityType, AssistantResultSection, AssistantTaskStage } from '../types/smartAssistant'
import { languageState, translateText } from '../stores/languageStore'
import ActivityDiscoveryResult from './ActivityDiscoveryResult.vue'
import DecisionAssistantDeck from './DecisionAssistantDeck.vue'
import { activityState } from '../stores/activityAnalysisStore'
import { analysisScopeName, comprehensiveState } from '../stores/comprehensiveAnalysisStore'
import { alertTime, findAlert } from '../stores/alertStore'
import ActivityFollowUpActions from './ActivityFollowUpActions.vue'

const sourceAlert = computed(() => findAlert(smartAssistantState.sourceAlertId))

const selectedCategoryName = ref<AssistantQuestionType>('地理查询')
const draftQuestion = ref('')
const questionInput = ref<HTMLTextAreaElement | null>(null)
const conversationScroller = ref<HTMLDivElement | null>(null)
const expandedThinkingIds = ref(new Set<string>())
const analysisClock = ref(Date.now())
const analysisClockTimer = window.setInterval(() => { analysisClock.value = Date.now() }, 100)

const categoryIcons: Record<AssistantQuestionCategory['key'], string> = { anomaly: mdiAlertCircleOutline, geography: mdiMapOutline, spatial: mdiVectorSquare, track: mdiMapMarkerPath, statistics: mdiChartBar, event: mdiAlertCircleOutline, imagery: mdiImageSearchOutline }
const currentQuestions = computed(() => assistantQuestionCategories.find((item) => item.name === selectedCategoryName.value)?.questions ?? [])

function localized(value: string) { return translateText(value) }
function categoryIcon(key: AssistantQuestionCategory['key']) { return categoryIcons[key] }
function categoryLabel(category: AssistantQuestionCategory) {
  return category.key === 'geography' && languageState.current === 'en-US' ? 'Query' : category.name
}
function planFor(id?: string) { return id ? getAssistantPlan(id) : null }
function sectionVisible(message: AssistantChatMessage, section: AssistantResultSection) {
  if (message.status === '已完成' && message.visibleSections === undefined) return true
  return message.visibleSections?.includes(section) ?? false
}
async function selectQuestion(question: string) {
  if (smartAssistantState.running) return
  draftQuestion.value = question
  await submitQuestion()
}

function activeThinkingStage(message: AssistantChatMessage) {
  return message.stages?.find((stage) => stage.status === '执行中')
    ?? message.stages?.find((stage) => stage.status === '已取消')
    ?? [...(message.stages ?? [])].reverse().find((stage) => stage.status === '完成')
    ?? message.stages?.[0]
}

function thinkingTitle(message: AssistantChatMessage) {
  if (message.status === '已完成') return '分析过程已完成'
  if (message.status === '已取消') return '分析任务已停止'
  if (message.status === '生成中') return '正在生成分析结论'
  const stage = activeThinkingStage(message)
  return stage ? `正在执行 · ${stage.label}` : '正在理解并执行任务'
}

function thinkingDetail(message: AssistantChatMessage) {
  if (message.status === '已完成') return `共完成 ${message.stages?.length ?? 0} 个分析步骤，可展开查看详情`
  if (message.status === '生成中') return '正在根据查询数据组织结构化答案'
  return activeThinkingStage(message)?.detail ?? ''
}

function stageElapsed(stage: AssistantTaskStage) {
  if (stage.durationMs !== undefined) return stage.durationMs
  if (stage.status === '执行中' && stage.startedAt) return Math.max(0, analysisClock.value - stage.startedAt)
  return 0
}

function messageDuration(message: AssistantChatMessage) {
  if (message.analysisDurationMs !== undefined) return message.analysisDurationMs
  return message.stages?.reduce((total, stage) => total + stageElapsed(stage), 0) ?? 0
}

function formatDuration(durationMs: number) {
  if (durationMs < 1000) return durationMs > 0 ? `${Math.max(0.1, durationMs / 1000).toFixed(1)}秒` : '0.0秒'
  return `${(durationMs / 1000).toFixed(1)}秒`
}

function stageDuration(stage: AssistantTaskStage) {
  if (stage.status === '等待') return '等待中'
  return formatDuration(stageElapsed(stage))
}

function isThinkingExpanded(id: string) { return expandedThinkingIds.value.has(id) }
function toggleThinking(id: string) {
  const next = new Set(expandedThinkingIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedThinkingIds.value = next
}

function targetIcon(type: AssistantEntityType | '军用飞机' | '军舰' | '民船') {
  if (type === '港口') return mdiAnchor
  if (type === '军事基地') return mdiShieldHomeOutline
  if (type === '区域事件') return mdiNewspaperVariantOutline
  if (type === '民船' || type === '军舰') return mdiFerry
  return mdiAirplane
}

function targetTypeKey(type: AssistantEntityType | '军用飞机' | '军舰' | '民船') {
  if (type === '军事基地') return 'base'
  if (type === '港口') return 'port'
  if (type === '区域事件') return 'event'
  if (type === '军舰') return 'warship'
  if (type === '民船') return 'ship'
  if (type === '军用飞机') return 'military'
  return 'aircraft'
}

function actionIcon(action: AssistantActionType) {
  if (action === '定位结果') return mdiCrosshairsGps
  if (action === '加入时间轴') return mdiMapMarkerPath
  if (action === '查看识别历史') return mdiHistory
  if (action === '启动影像识别') return mdiImageSearchOutline
  return mdiDeleteOutline
}

async function submitQuestion() {
  if (!draftQuestion.value || smartAssistantState.running) return
  const question = draftQuestion.value
  draftQuestion.value = ''
  await submitAssistantQuestion(question)
  nextTick(() => questionInput.value?.focus())
}

function resetConversation() { resetAssistantConversation(); draftQuestion.value = ''; selectedCategoryName.value = '地理查询'; nextTick(() => questionInput.value?.focus()) }

function focusEvent(planId: string, eventId: string | undefined, targetIds: string[]) {
  const plan = getAssistantPlan(planId)
  if (!plan) return
  runAssistantAction('定位结果', plan)
  if (eventId) {
    selectAssistantTargetById(eventId)
    return
  }
  const target = plan.targets?.find((item) => targetIds.includes(item.id))
  if (target) selectAssistantTarget(target)
  else if (targetIds[0]) selectAssistantTargetById(targetIds[0])
}

function scrollConversationToBottom() {
  nextTick(() => window.requestAnimationFrame(() => {
    const scroller = conversationScroller.value
    if (!scroller) return
    scroller.scrollTop = scroller.scrollHeight
    window.requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight })
  }))
}

watch(
  () => smartAssistantState.messages.map((message) => `${message.content}-${message.status}-${message.textComplete}-${message.visibleSections?.join(',')}-${message.stages?.map((stage) => stage.status).join(',')}`).join('|'),
  scrollConversationToBottom,
  { flush: 'post' }
)

onBeforeUnmount(() => window.clearInterval(analysisClockTimer))
</script>

<style scoped>
.assistant-alert-source { margin: 10px; padding: 11px; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.assistant-alert-source header { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; margin-bottom: 9px; }.assistant-alert-source header > span { display: flex; align-items: center; gap: 5px; color: #ff9cab; font-size: 14px; }.assistant-alert-source header i { width: 5px; height: 5px; background: #ee596c; border-radius: 50%; }.assistant-alert-source button { padding: 0; color: #8ed3f5; background: transparent; border: 0; font-size: 14px; cursor: pointer; }.assistant-alert-source button:hover { color: #d4f0ff; }.assistant-alert-source > strong { color: #d5e2ec; font-size: 14px; line-height: 1.5; }.assistant-alert-source p { margin: 7px 0 5px; color: #9fb5c5; font-size: 14px; line-height: 1.5; }.assistant-alert-source > small { color: #8099ac; font-size: 14px; line-height: 1.5; }
.assistant-panel-content { height: calc(100% - 38px); min-height: 0; display: grid; grid-template-rows: 54px minmax(0, 1fr) 112px; overflow: hidden; background: rgba(7, 15, 23, 0.72); }
.assistant-identity { height: 54px; display: grid; grid-template-columns: 34px minmax(0, 1fr) 30px; gap: 9px; align-items: center; padding: 0 12px; border-bottom: 1px solid rgba(116, 156, 190, 0.16); }
.assistant-avatar, .response-avatar { position: relative; display: grid; place-items: center; color: #75c6ff; background: #10283c; border: 1px solid rgba(85, 175, 239, 0.5); border-radius: 4px; }
.assistant-avatar { width: 32px; height: 32px; }.assistant-avatar svg { width: 19px; height: 19px; fill: currentColor; }.assistant-avatar i { position: absolute; right: -2px; bottom: -2px; width: 8px; height: 8px; background: #43d894; border: 2px solid #0c1823; border-radius: 50%; }
.assistant-identity-copy { min-width: 0; display: grid; gap: 3px; }.assistant-identity-copy strong { color: #edf6fd; font-size: 14px; }.assistant-identity-copy small { display: flex; align-items: center; gap: 5px; color: #8095a7; font-size: 14px; }.assistant-identity-copy small i { width: 5px; height: 5px; background: #43d894; border-radius: 50%; box-shadow: 0 0 6px rgba(67, 216, 148, 0.8); }
.assistant-identity > button { width: 28px; height: 28px; display: grid; place-items: center; padding: 0; color: #a7bac9; background: rgba(41, 61, 78, 0.46); border: 1px solid rgba(109, 145, 174, 0.34); border-radius: 3px; cursor: pointer; }.assistant-identity > button:hover { color: #fff; background: rgba(43, 132, 200, 0.35); border-color: rgba(76, 174, 240, 0.64); }.assistant-identity > button svg { width: 16px; height: 16px; fill: currentColor; }
.assistant-conversation { min-height: 0; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(57, 144, 207, 0.62) rgba(7, 15, 23, 0.4); }.assistant-conversation::-webkit-scrollbar { width: 6px; }.assistant-conversation::-webkit-scrollbar-track { background: rgba(7, 15, 23, 0.5); }.assistant-conversation::-webkit-scrollbar-thumb { background: rgba(57, 144, 207, 0.62); border-radius: 2px; }
.assistant-welcome { position: relative; min-height: 124px; display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 12px; align-items: center; overflow: hidden; padding: 14px 16px 14px 12px; background: linear-gradient(115deg, rgba(19, 72, 108, 0.34), rgba(8, 23, 34, 0.72) 55%, rgba(10, 33, 49, 0.38)); border-bottom: 1px solid rgba(83, 165, 220, 0.24); }
.assistant-welcome::before { position: absolute; inset: 0; content: ''; pointer-events: none; background-image: linear-gradient(rgba(83, 173, 231, 0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(83, 173, 231, 0.035) 1px, transparent 1px); background-size: 18px 18px; mask-image: linear-gradient(90deg, #000, transparent 78%); }
.assistant-welcome::after { position: absolute; right: -35px; bottom: 8px; width: 145px; height: 1px; content: ''; background: linear-gradient(90deg, transparent, rgba(73, 184, 248, 0.65), transparent); transform: rotate(-28deg); animation: welcome-line-scan 3.6s ease-in-out infinite; }
.welcome-intelligence { position: relative; width: 68px; height: 68px; display: grid; place-items: center; }
.welcome-intelligence > span { position: relative; z-index: 2; width: 38px; height: 38px; display: grid; place-items: center; color: #78ceff; background: rgba(15, 52, 76, 0.92); border: 1px solid rgba(94, 198, 255, 0.72); border-radius: 4px; box-shadow: 0 0 18px rgba(43, 164, 231, 0.28), inset 0 0 12px rgba(70, 181, 242, 0.12); }
.welcome-intelligence > span::before, .welcome-intelligence > span::after { position: absolute; width: 5px; height: 5px; content: ''; border-color: #8ad7ff; border-style: solid; }
.welcome-intelligence > span::before { top: -3px; left: -3px; border-width: 1px 0 0 1px; }.welcome-intelligence > span::after { right: -3px; bottom: -3px; border-width: 0 1px 1px 0; }
.welcome-intelligence svg { width: 22px; height: 22px; fill: currentColor; }
.welcome-orbit { position: absolute; inset: 5px; border: 1px solid rgba(72, 185, 246, 0.38); border-radius: 50%; }.welcome-orbit::before { position: absolute; top: -3px; left: 50%; width: 5px; height: 5px; content: ''; background: #59c8ff; border-radius: 50%; box-shadow: 0 0 8px #59c8ff; }
.orbit-one { animation: welcome-orbit 5s linear infinite; }.orbit-two { inset: 12px; border-style: dashed; border-color: rgba(78, 217, 173, 0.32); animation: welcome-orbit 3.4s linear infinite reverse; }
.welcome-scan { position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(from 20deg, transparent 0 72%, rgba(80, 192, 250, 0.18) 82%, transparent 92%); animation: welcome-orbit 2.8s linear infinite; }
.welcome-copy { position: relative; z-index: 1; min-width: 0; display: grid; gap: 6px; }.welcome-copy > small { display: flex; align-items: center; gap: 6px; color: #5fb8eb; font-size: 14px; }.welcome-copy > small i { width: 14px; height: 1px; background: #50bdf7; box-shadow: 0 0 5px #50bdf7; }.welcome-copy > strong { color: #f1f8fd; font-size: 15px; line-height: 1.35; }.welcome-copy > p { margin: 0; color: #8ca5b7; font-size: 14px; line-height: 1.65; }
.assistant-presets > header { height: 38px; display: flex; align-items: center; justify-content: space-between; padding: 0 13px; }.assistant-presets > header strong { color: #dbe7f0; font-size: 14px; }.assistant-presets > header small { color: #6f8496; font-size: 14px; }
.assistant-category-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; padding: 0 10px 8px; }.assistant-category-tabs button { min-width: 0; height: 29px; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 0 5px; color: #8ea2b3; background: rgba(24, 37, 50, 0.72); border: 1px solid rgba(95, 128, 156, 0.26); border-radius: 3px; font-size: 14px; cursor: pointer; }.assistant-category-tabs button.active { color: #fff; background: rgba(29, 115, 181, 0.4); border-color: rgba(68, 167, 235, 0.68); box-shadow: inset 0 -2px 0 #49aef3; }.assistant-category-tabs svg { width: 14px; height: 14px; fill: currentColor; }
.assistant-question-list { padding: 2px 9px 12px; }.assistant-question-list button { width: 100%; min-height: 48px; display: grid; grid-template-columns: 24px minmax(0, 1fr) 18px; gap: 8px; align-items: center; padding: 7px 8px; color: #c6d3de; background: rgba(18, 29, 40, 0.72); border: 1px solid rgba(94, 126, 153, 0.2); border-radius: 3px; text-align: left; cursor: pointer; }.assistant-question-list button + button { margin-top: 6px; }.assistant-question-list button:hover { color: #f2f8fc; background: rgba(29, 94, 143, 0.25); border-color: rgba(65, 154, 220, 0.48); }.assistant-question-list b { color: #4faef1; font-size: 14px; }.assistant-question-list span { font-size: 14px; line-height: 1.55; }.assistant-question-list svg { width: 16px; height: 16px; fill: #638198; }
.assistant-message { padding: 10px 10px 0; }.assistant-message:last-child { padding-bottom: 12px; }.user-message { margin-left: 48px; padding: 9px 10px 7px; color: #d5e2ec; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.user-message span { display: block; font-size: 14px; line-height: 1.6; }.user-message time { display: block; margin-top: 3px; color: #8099ac; font-size: 14px; text-align: right; }
.assistant-response { overflow: hidden; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.assistant-response > header { height: 40px; display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 8px; align-items: center; padding: 0 9px; border-bottom: 1px solid rgba(74, 137, 181, .25); }.response-avatar { width: 24px; height: 24px; }.response-avatar svg { width: 15px; height: 15px; fill: currentColor; }.assistant-response > header strong { font-size: 14px; color: #dcebf5; }.assistant-response > header time { color: #60798d; font-size: 14px; }
.assistant-thinking { margin: 8px; overflow: hidden; background: rgba(5, 13, 20, 0.72); border: 1px solid rgba(69, 133, 181, 0.28); }
.thinking-title { min-height: 48px; display: flex; align-items: center; }
.thinking-summary { min-width: 0; min-height: 48px; flex: 1; display: grid; grid-template-columns: 8px minmax(0, 1fr) auto 16px; gap: 8px; align-items: center; padding: 6px 8px; color: inherit; background: transparent; border: 0; text-align: left; cursor: pointer; }
.thinking-summary:hover { background: rgba(40, 117, 171, 0.1); }
.thinking-pulse { width: 7px; height: 7px; background: #44b8ff; border-radius: 50%; box-shadow: 0 0 8px #44b8ff; animation: pulse 1s infinite; }
.assistant-thinking.finished .thinking-pulse { background: #43d894; box-shadow: none; animation: none; }
.thinking-current { min-width: 0; display: grid; gap: 3px; }
.thinking-current strong { overflow: hidden; color: #b9d8ed; font-size: 14px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.thinking-current small { overflow: hidden; color: #637c90; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.thinking-summary > em { color: #77a9ca; font-size: 14px; font-style: normal; font-variant-numeric: tabular-nums; white-space: nowrap; }
.thinking-summary > svg { width: 15px; height: 15px; fill: #7894a8; }
.thinking-stop { flex: 0 0 auto; margin-right: 7px; padding: 3px 7px; color: #ff9aa7; background: rgba(137, 39, 52, 0.2); border: 1px solid rgba(225, 83, 101, 0.38); font-size: 14px; cursor: pointer; }
.assistant-thinking ol { margin: 0; padding: 7px 8px 8px; border-top: 1px solid rgba(69, 133, 181, 0.2); list-style: none; }
.assistant-thinking li { display: grid; grid-template-columns: 12px minmax(0, 1fr) 48px; gap: 7px; align-items: start; padding: 5px 0; }
.assistant-thinking li > i { width: 7px; height: 7px; margin-top: 4px; background: #2b4051; border: 1px solid #4f6b81; border-radius: 50%; }
.assistant-thinking li.执行中 > i { background: #3baef5; box-shadow: 0 0 7px rgba(59, 174, 245, 0.8); }
.assistant-thinking li.完成 > i { background: #43d894; border-color: #43d894; }
.assistant-thinking li.已取消 > i { background: #ff7183; border-color: #ff7183; }
.assistant-thinking li span { min-width: 0; display: grid; gap: 2px; }
.assistant-thinking li strong { color: #a9bdcd; font-size: 14px; font-weight: 500; }
.assistant-thinking li small { color: #61798c; font-size: 14px; line-height: 1.35; }
.assistant-thinking li > em { color: #7092aa; font-size: 14px; font-style: normal; font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
.assistant-thinking li.执行中 > em { color: #58bdfd; }
.assistant-thinking li.完成 > em { color: #55dba2; }
.assistant-answer-text { margin: 9px 10px; color: #d8e6ef; font-size: 14px; line-height: 1.7; }.assistant-answer-text > i { display: inline-block; width: 5px; height: 13px; margin-left: 3px; vertical-align: -2px; background: #58bdfd; animation: blink 0.8s infinite; }
.assistant-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; margin: 8px; }.assistant-metrics article { --metric-color: #4da8ff; min-width: 0; padding: 7px; background: #0e1e2b; border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.assistant-metrics article.green { --metric-color: #48d69a; }.assistant-metrics article.yellow { --metric-color: #f4c44f; }.assistant-metrics article.red { --metric-color: #ff7183; }.assistant-metrics small { display: block; overflow: hidden; color: #aebfcd; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }.assistant-metrics small::before { width: 5px; height: 5px; display: inline-block; margin-right: 5px; vertical-align: 2px; content: ''; background: var(--metric-color); border-radius: 50%; }.assistant-metrics strong { display: block; margin-top: 4px; overflow: hidden; color: #e8f3fa; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.assistant-imagery-card, .assistant-table-wrap, .assistant-result-list, .assistant-event-list { margin: 8px; overflow: hidden; border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; background: rgba(13, 27, 39, .88); }.assistant-imagery-card > header, .assistant-result-list > header, .assistant-event-list > header { min-height: 34px; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 9px; border-bottom: 1px solid rgba(74, 137, 181, .25); }.assistant-imagery-card > header span { display: flex; align-items: center; gap: 6px; }.assistant-imagery-card > header svg { width: 15px; height: 15px; fill: #65bfff; }.assistant-imagery-card > header strong, .assistant-result-list > header strong, .assistant-event-list > header strong { color: #dce9f2; font-size: 14px; }.assistant-imagery-card > header em { color: #49d79a; font-size: 14px; font-style: normal; }.assistant-imagery-card > div { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 8px; }.assistant-imagery-card > div span { min-width: 0; display: grid; gap: 3px; }.assistant-imagery-card small { color: #70889a; font-size: 14px; }.assistant-imagery-card > div strong { overflow: hidden; color: #c9d8e3; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }.assistant-imagery-card ul { display: flex; gap: 6px; margin: 0; padding: 0 8px; list-style: none; }.assistant-imagery-card li { flex: 1; display: flex; align-items: center; justify-content: space-between; padding: 6px 7px; background: #0e1e2b; }.assistant-imagery-card li span { display: flex; align-items: center; gap: 5px; color: #9eb2c2; font-size: 14px; }.assistant-imagery-card li svg { width: 14px; height: 14px; fill: currentColor; }.assistant-imagery-card li .military, .assistant-imagery-card li .warship { color: #58b4ff; }.assistant-imagery-card li .ship { color: #67d987; }.assistant-imagery-card li strong { color: #fff; font-size: 14px; }.assistant-imagery-card > p { margin: 8px; color: #7f96a8; font-size: 14px; line-height: 1.55; }
.assistant-table-wrap { overflow-x: auto; }.assistant-table-wrap table { width: 100%; border-collapse: collapse; font-size: 14px; }.assistant-table-wrap th { padding: 7px 8px; color: #86a5ba; background: rgba(31, 54, 72, 0.64); font-weight: 500; text-align: left; white-space: nowrap; }.assistant-table-wrap td { padding: 7px 8px; color: #c3d0d9; border-top: 1px solid rgba(91, 130, 159, 0.15); white-space: nowrap; }
.assistant-result-list > header small, .assistant-event-list > header small { color: #688398; font-size: 14px; }.assistant-result-list > button { width: 100%; min-height: 48px; display: grid; grid-template-columns: 28px minmax(0, 1fr) auto 14px; gap: 7px; align-items: center; padding: 6px 8px; color: #c9d8e3; background: transparent; border: 0; border-top: 1px solid rgba(83, 130, 166, 0.14); text-align: left; cursor: pointer; }.assistant-result-list > button:hover { background: rgba(40, 117, 171, 0.2); }.result-type-icon { width: 26px; height: 26px; display: grid; place-items: center; color: #f6bf24; background: rgba(246, 191, 36, 0.1); border: 1px solid currentColor; border-radius: 3px; }.result-type-icon.military, .result-type-icon.warship { color: #4da8ff; background: rgba(77, 168, 255, 0.1); }.result-type-icon.ship { color: #62d77b; background: rgba(98, 215, 123, 0.1); }.result-type-icon.port { color: #d785ff; background: rgba(215, 133, 255, 0.1); }.result-type-icon.base { color: #ff7c96; background: rgba(255, 124, 150, 0.1); }.result-type-icon svg { width: 16px; height: 16px; fill: currentColor; }.assistant-result-list button > span:nth-child(2) { min-width: 0; display: grid; gap: 3px; }.assistant-result-list button > span:nth-child(2) strong { overflow: hidden; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }.assistant-result-list button > span:nth-child(2) small { overflow: hidden; color: #71899c; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }.assistant-result-list button > em { color: #7fa9c5; font-size: 14px; font-style: normal; white-space: nowrap; }.result-arrow { width: 14px; height: 14px; fill: #5c7b91; }
.assistant-event-list > button { width: 100%; display: grid; grid-template-columns: 68px 10px minmax(0, 1fr) 32px; gap: 6px; align-items: start; padding: 8px; color: #cbd8e1; background: transparent; border: 0; border-top: 1px solid rgba(83, 130, 166, 0.14); text-align: left; cursor: pointer; }.assistant-event-list > button:hover { background: rgba(40, 117, 171, 0.18); }.assistant-event-list time { color: #7791a4; font-size: 14px; font-variant-numeric: tabular-nums; }.assistant-event-list button > i { width: 7px; height: 7px; margin-top: 3px; background: #4da8ff; border-radius: 50%; box-shadow: 0 0 6px currentColor; }.assistant-event-list button.关注 > i { background: #f4c44f; }.assistant-event-list button.异常 > i { background: #ff7183; }.assistant-event-list button > span { display: grid; gap: 3px; }.assistant-event-list button strong { font-size: 14px; line-height: 1.35; }.assistant-event-list button small { color: #71899c; font-size: 14px; line-height: 1.4; }.assistant-event-list button > em { color: #89a5b8; font-size: 14px; font-style: normal; }
.assistant-insights { margin: 8px; padding: 8px 8px 8px 24px; color: #9fb3c2; background: rgba(13, 27, 39, .88); border: 1px solid rgba(70, 124, 165, .34); border-radius: 4px; }.assistant-insights li { padding: 2px 0; font-size: 14px; line-height: 1.5; }
.assistant-result-actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 8px 9px; }.assistant-result-actions button { height: 29px; display: flex; align-items: center; gap: 5px; padding: 0 8px; color: #aebfcd; background: #0e1e2b; border: 1px solid rgba(70, 124, 165, .34); border-radius: 3px; font-size: 14px; cursor: pointer; }.assistant-result-actions button:hover { color: #fff; border-color: rgba(67, 158, 221, .66); background: rgba(37, 103, 148, .34); }.assistant-result-actions button.primary { color: #fff; background: rgba(28, 126, 195, .72); border-color: #4da8ff; }.assistant-result-actions svg { width: 14px; height: 14px; fill: currentColor; }
.assistant-metrics, .assistant-imagery-card, .assistant-table-wrap, .assistant-result-list, .assistant-event-list, .assistant-insights, .assistant-result-actions { animation: assistant-result-enter 0.24s ease-out; }
.assistant-composer { height: 102px; display: grid; grid-template-rows: minmax(0, 1fr) 40px; margin: 0 9px 10px; overflow: hidden; box-sizing: border-box; background: rgba(8, 17, 25, 0.98); border: 1px solid rgba(77, 132, 174, 0.52); border-radius: 4px; box-shadow: 0 0 0 1px rgba(8, 19, 28, 0.8), 0 8px 20px rgba(0, 0, 0, 0.22); }.assistant-composer:focus-within { border-color: #3d9fe7; }.assistant-composer textarea { width: 100%; height: 100%; min-height: 0; display: block; resize: none; box-sizing: border-box; padding: 10px 10px 4px; color: #e6eff6; background: transparent; border: 0; outline: 0; font-family: inherit; font-size: 14px; line-height: 1.5; }.assistant-composer textarea::placeholder { color: #607589; }.assistant-composer textarea:disabled { opacity: 0.65; }.assistant-composer footer { min-height: 0; display: flex; align-items: center; justify-content: space-between; box-sizing: border-box; padding: 0 7px 8px 10px; }.assistant-composer footer > span { color: #53697c; font-size: 14px; }.assistant-composer footer button { width: 29px; height: 29px; flex: 0 0 auto; display: grid; place-items: center; padding: 0; color: #fff; background: #238bd4; border: 1px solid #50b4f6; border-radius: 3px; cursor: pointer; }.assistant-composer footer button:disabled { color: #607486; background: #263746; border-color: #344b5e; cursor: not-allowed; }.assistant-composer footer svg { width: 16px; height: 16px; fill: currentColor; }
@keyframes pulse { 50% { opacity: 0.35; transform: scale(0.75); } } @keyframes blink { 50% { opacity: 0; } }
@keyframes assistant-result-enter { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes welcome-orbit { to { transform: rotate(360deg); } }
@keyframes welcome-line-scan { 0%, 100% { opacity: 0.2; transform: translateX(-24px) rotate(-28deg); } 50% { opacity: 0.9; transform: translateX(22px) rotate(-28deg); } }
.result-type-icon.event { color: #ff7183; background: rgba(255, 113, 131, 0.1); }
.assistant-event-list button > i { position: relative; }
.assistant-event-list button:not(:last-child) > i::after { position: absolute; top: 8px; left: 3px; width: 1px; height: 46px; content: ''; background: linear-gradient(#386d92, rgba(56, 109, 146, 0.08)); }
</style>
