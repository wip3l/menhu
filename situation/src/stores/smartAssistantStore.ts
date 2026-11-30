import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { assistantQuestionPlans, findAssistantQuestionPlan } from '../mock/smartAssistantAnswerData'
import { entityTargets } from '../mock/entityData'
import { shipTargets } from '../mock/shipData'
import { newsEventTargets } from '../mock/newsEventData'
import { addTimelineEntity, addTimelineShip, clearEntitySelection, locateSelectedTarget, selectEntity, selectMilitaryBase, selectPort, selectShip } from './entityStore'
import { mapToolState } from './mapToolStore'
import { requestTargetRecognitionSelection, setActiveRecognitionCard, targetRecognitionState } from './targetRecognitionStore'
import { expandTimeline } from './timelineStore'
import { locateSelectedNewsEvent, selectNewsEvent } from './newsEventStore'
import { languageState, translateText } from './languageStore'
import type { AssistantActionType, AssistantChatMessage, AssistantMapCommand, AssistantQuestionPlan, AssistantResultSection, AssistantResultTarget, AssistantTaskStage, AssistantActivityAction, AssistantActivityResult, ActivityFollowUpKind } from '../types/smartAssistant'
import { activityState, activityTargets, cancelActivityRegionSelection, focusActivityTarget, focusFirstActivityPeak, requestActivityRegionSelection, toggleActivityComparison, resetActivityAnalysis, selectActivityHour, type ActivityBounds } from './activityAnalysisStore'
import { activeBottomTab, bottomPanelState, openActivityTab, showTimelineOrEmpty } from './bottomPanelStore'
import { findAlert, openAlertDetail, setAlertStatus } from './alertStore'
import { clearNewsEventSelection } from './newsEventStore'
import { clearEnvironmentSelection } from './environmentStore'
import { comprehensiveState, type AnalysisSettings } from './comprehensiveAnalysisStore'
import { buildAssistantActivityResult, activityThinkingDurations } from '../composables/assistantActivityModel'
import { activitySessions } from '../mock/timeAnalysisData'
import { clipRegionSession } from '../composables/regionAnalysisGeometry'

const state = reactive({
  messages: [] as AssistantChatMessage[],
  running: false,
  activePlanId: '',
  mapCommand: null as AssistantMapCommand | null,
  mapCommandToken: 0,
  clearMapToken: 0,
  sourceAlertId: ''
})

function currentAnalysisPlan(plan: AssistantQuestionPlan | null): AssistantQuestionPlan | null {
  if (!plan || plan.id !== 'activity-discovery') return plan
  return {
    ...plan,
    understanding: '核对边境电子目标的检出时间和观测位置，按维度查看雷达与通信记录。',
    querySteps: ['读取72小时电子目标检出记录', '定位新增目标与异常时段', '分别展示雷达和通信观测'],
    summary: '最近24小时电子目标检出增加，变化集中在两个时段。综合分析按活动、雷达和通信维度分别展示，跨维度关联仍需进一步核对。'
  }
}

type AlertSession = {
  messages: AssistantChatMessage[]
  selectedHour: number
  comparison: boolean
  selectedBounds: ActivityBounds | null
  focusedTargetId: string
  analysisSettings?: AnalysisSettings
}
const alertSessions = new Map<string, AlertSession>()

function saveAlertSession() {
  if (!state.sourceAlertId) return
  const savedTab = bottomPanelState.tabs.find((tab) => tab.alertId === state.sourceAlertId && tab.kind === 'activity')
  const currentTab = activeBottomTab.value?.alertId === state.sourceAlertId && activeBottomTab.value.kind === 'activity'
  const selectedBounds = currentTab ? activityState.selectedBounds : savedTab?.selectedBounds
  alertSessions.set(state.sourceAlertId, {
    messages: state.messages.map((message) => ({ ...message, stages: message.stages?.map((stage) => ({ ...stage })), visibleSections: message.visibleSections?.slice() })),
    selectedHour: currentTab ? activityState.selectedHour : savedTab?.selectedHour ?? activityState.selectedHour,
    comparison: currentTab ? activityState.comparison : savedTab?.comparison ?? activityState.comparison,
    selectedBounds: selectedBounds ? { ...selectedBounds } : null,
    focusedTargetId: currentTab ? activityState.focusedTargetId : savedTab?.focusedTargetId ?? activityState.focusedTargetId,
    analysisSettings: currentTab ? { ...comprehensiveState } : savedTab?.analysisSettings
  })
}

export function hasAlertInvestigation(id: string) {
  return alertSessions.has(id) || state.sourceAlertId === id
}

export async function startAlertInvestigation(id: string) {
  const alert = findAlert(id)
  const plan = getAssistantPlan('activity-discovery')
  if (!alert || !plan) return
  if (state.running) {
    if (state.sourceAlertId === id) mapToolState.activeTool = '智能助手'
    else ElMessage.info('请先完成或停止当前分析任务')
    return
  }
  if (state.sourceAlertId === id && activeBottomTab.value?.alertId === id && activityState.active) {
    mapToolState.activeTool = '智能助手'
    clearEntitySelection()
    clearNewsEventSelection()
    clearEnvironmentSelection()
    applyMapCommand(plan)
    return
  }
  saveAlertSession()
  const session = alertSessions.get(id)
  state.messages = session?.messages.map((message) => ({ ...message, stages: message.stages?.map((stage) => ({ ...stage })), visibleSections: message.visibleSections?.slice() })) ?? []
  state.sourceAlertId = id
  state.activePlanId = plan.id
  mapToolState.activeTool = '智能助手'
  clearEntitySelection()
  clearNewsEventSelection()
  clearEnvironmentSelection()
  showTimelineOrEmpty()
  resetActivityAnalysis()
  if (session?.messages.some((message) => message.planId === plan.id && message.status === '已完成')) {
    openActivityTab(id, `综合分析 · ${alert.zoneName}`)
    selectActivityHour(session.selectedHour)
    activityState.comparison = session.comparison
    activityState.selectedBounds = session.selectedBounds
    activityState.focusedTargetId = session.focusedTargetId
    if (session.analysisSettings) Object.assign(comprehensiveState, session.analysisSettings)
    applyMapCommand(plan)
    return
  }
  setAlertStatus(id, '研判中')
  const completed = await submitAssistantQuestion('这个电子目标为何在禁区内突现，后续活动是否持续？请结合过去72小时记录分析。')
  if (completed && state.sourceAlertId === id) {
    setAlertStatus(id, '已研判')
    saveAlertSession()
  }
}

let taskSequence = 0
const stageDurations = [900, 1100, 1250, 1000, 850]

function nowText() {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit' })
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms))
}

function appendChatMessage(message: AssistantChatMessage) {
  state.messages.push(message)
  return state.messages[state.messages.length - 1]
}

async function runThinkingStages(message: AssistantChatMessage, durations: number[], sequence: number) {
  for (let index = 0; index < (message.stages?.length ?? 0); index++) {
    if (sequence !== taskSequence) return false
    const stage = message.stages![index]
    stage.status = '执行中'
    stage.startedAt = Date.now()
    await sleep(durations[index] ?? 850)
    if (sequence !== taskSequence) return false
    stage.durationMs = Date.now() - stage.startedAt
    stage.status = '完成'
  }
  message.analysisDurationMs = message.stages?.reduce((sum, stage) => sum + (stage.durationMs ?? 0), 0) ?? 0
  return true
}

async function streamActivityResult(message: AssistantChatMessage, sequence: number) {
  message.activityVisibleCount = 0
  for (let index = 1; index <= 6; index++) {
    await sleep(260)
    if (sequence !== taskSequence) return false
    message.activityVisibleCount = index
  }
  return true
}

export function focusAssistantActivity(action: AssistantActivityAction) {
  if (state.running) return
  applyActivityFocus(action)
}

function applyActivityFocus(action: AssistantActivityAction) {
  if (activeBottomTab.value?.kind !== 'activity' || (activeBottomTab.value.alertId ?? '') !== action.alertId) {
    openActivityTab(action.alertId, action.alertId ? `综合分析 · ${findAlert(action.alertId)?.zoneName ?? '告警研判'}` : '综合分析')
  }
  clearEntitySelection()
  cancelActivityRegionSelection()
  Object.assign(comprehensiveState, { dimension: 'activity', hours: 72, scope: action.scope, targetId: '', model: '', country: '', mapLinked: true, metric: 'count', timeView: 'heatmap', regionHotspotId: '', regionHotspotBounds: [], regionHotspotName: '' })
  if (action.scope === 'selection') activityState.selectedBounds = { ...action.bounds }
  const sessions = activitySessions.filter(s => action.targetIds.includes(s.targetId)).flatMap(session => {
    const clipped = clipRegionSession(session, action.bounds, action.start, Math.min(72,action.end+1))
    return clipped ? [clipped] : []
  })
  comprehensiveState.selectedSessionIds = sessions.map(s=>s.id)
  comprehensiveState.selectedTimeLabel = action.label
  selectActivityHour(action.hour)
  focusActivityTarget(action.targetIds[0] ?? '')
  activityState.summaryOpen = true
  bottomPanelState.expanded = true
  const points: NonNullable<AssistantMapCommand['activityFocus']>['points'] = []
  const tracks = sessions.flatMap(session=>session.visibleRuns.map(run=>({targetId:session.targetId,points:run.map(p=>({hour:p.hour,position:[...p.position] as [number,number]}))})))
  tracks.forEach(track=>{
    let position=track.points.find(p=>Math.abs(p.hour-action.hour)<1e-7)?.position
    if (!position) for(let i=1;i<track.points.length;i++) {
      const a=track.points[i-1],b=track.points[i]
      if(a.hour<action.hour && b.hour>action.hour) {const t=(action.hour-a.hour)/(b.hour-a.hour);position=[a.position[0]+(b.position[0]-a.position[0])*t,a.position[1]+(b.position[1]-a.position[1])*t];break}
    }
    if(position && !points.some(p=>p.targetId===track.targetId))points.push({targetId:track.targetId,hour:action.hour,position:[...position],label:track.points.some(p=>p.hour===action.hour)?'观测位置':'连续航段插值位置'})
  })
  const positions=tracks.flatMap(t=>t.points.map(p=>p.position))
  const bounds=positions.length?{west:Math.min(...positions.map(p=>p[0])),east:Math.max(...positions.map(p=>p[0])),south:Math.min(...positions.map(p=>p[1])),north:Math.max(...positions.map(p=>p[1]))}:action.bounds
  state.mapCommand={center:[(bounds.west+bounds.east)/2,(bounds.south+bounds.north)/2],zoom:positions.length?10:7,bounds:{...action.bounds},targetIds:action.targetIds.slice(),activityFocus:{tabId:activeBottomTab.value!.id,hour:action.hour,scope:action.scope,label:action.label,tracks,points}}
  state.mapCommandToken++
}

function stagesForPlan(plan: AssistantQuestionPlan): AssistantTaskStage[] {
  if (plan.id === 'activity-discovery' && state.sourceAlertId) {
    const alert = findAlert(state.sourceAlertId)!
    return [
      { label: '核对告警记录', detail: `核对“${alert.title}”的触发依据与关联对象。`, status: '等待' },
      { label: '读取目标观测', detail: `读取${alert.zoneName}内电子目标 E-02 的72小时检出记录。`, status: '等待' },
      { label: '核对发现位置', detail: '匹配首次观测坐标与预置禁区边界。', status: '等待' },
      { label: '识别检出时段', detail: '区分两段检出记录与中间未检出时段，对照边境活动参考。', status: '等待' },
      { label: '联动研判结果', detail: '同步地图、分析摘要与综合分析面板。', status: '等待' }
    ]
  }
  return [
    { label: '理解问题', detail: plan.understanding, status: '等待' },
    ...plan.querySteps.slice(0, 3).map((detail, index) => ({ label: ['查询系统数据', '执行空间分析', '组织分析结果'][index], detail, status: '等待' as const })),
    { label: '联动系统', detail: '更新 GIS 标绘、实体详情与可用操作', status: '等待' }
  ]
}

function applyMapCommand(plan: AssistantQuestionPlan) {
  const alert = plan.id === 'activity-discovery' ? findAlert(state.sourceAlertId) : null
  state.mapCommand = alert ? { center: alert.center, zoom: 10, bounds: alert.bounds, targetIds: alert.targetIds } : plan.mapCommand
  state.mapCommandToken += 1
}

function preparePlanTimeline(plan: AssistantQuestionPlan) {
  const ids = plan.mapCommand.trajectoryIds ?? []
  ids.forEach((id) => {
    if (shipTargets.some((item) => item.id === id)) addTimelineShip(id)
    else if (entityTargets.some((item) => item.id === id)) addTimelineEntity(id)
  })
  if (ids.length > 0) expandTimeline()
}

async function streamAnswer(message: AssistantChatMessage, fullText: string, sequence: number) {
  message.status = '生成中'
  message.content = ''
  message.textComplete = false
  // 先处理完整回答，再分段输出，避免逐段处理导致文本不一致。
  const renderedText = languageState.current === 'en-US' ? translateText(fullText) : fullText
  const characters = Array.from(renderedText)
  for (let index = 0; index < characters.length;) {
    if (sequence !== taskSequence) return false
    const size = /[，。；：！？]/.test(characters[index]) ? 1 : 2
    const chunk = characters.slice(index, index + size).join('')
    message.content += chunk
    index += size
    await sleep(/[，。；：！？]/.test(chunk) ? 105 : 48)
  }
  if (sequence !== taskSequence) return false
  message.textComplete = true
  return true
}

function resultSectionsForPlan(plan: AssistantQuestionPlan) {
  const sections: AssistantResultSection[] = []
  if (plan.metrics?.length) sections.push('metrics')
  if (plan.imagery) sections.push('imagery')
  if (plan.table) sections.push('table')
  if (plan.targets?.length) sections.push('targets')
  if (plan.events?.length) sections.push('events')
  if (plan.insights?.length) sections.push('insights')
  if (plan.actions.length) sections.push('actions')
  return sections
}

async function streamResultSections(message: AssistantChatMessage, plan: AssistantQuestionPlan, sequence: number) {
  message.visibleSections = []
  for (const section of resultSectionsForPlan(plan)) {
    if (sequence !== taskSequence) return false
    await sleep(section === 'actions' ? 220 : 360)
    if (sequence !== taskSequence) return false
    message.visibleSections.push(section)
  }
  return true
}

export async function submitAssistantQuestion(question: string) {
  const value = question.trim()
  if (!value || state.running) return false
  const sequence = ++taskSequence
  const plan = currentAnalysisPlan(findAssistantQuestionPlan(value))
  if (plan?.id !== 'activity-discovery' && state.sourceAlertId) {
    saveAlertSession()
    state.sourceAlertId = ''
  }
  if (plan?.id !== 'activity-discovery' && activityState.active) {
    showTimelineOrEmpty()
    resetActivityAnalysis()
    state.clearMapToken += 1
  }
  appendChatMessage({ id: `user-${Date.now()}`, role: 'user', content: value, createdAt: nowText() })
  if (!plan) {
    const fallback = appendChatMessage({ id: `assistant-${Date.now()}`, role: 'assistant', content: '', createdAt: nowText(), status: '生成中' })
    state.running = true
    const streamed = await streamAnswer(fallback, '请选择异常发现、地理查询、空间筛选、轨迹查询、空间统计、区域事件或影像研判中的示例问题，或在问题中补充明确的地点、目标类型和时间范围。', sequence)
    if (!streamed) return false
    fallback.status = '已完成'
    state.running = false
    return false
  }

  state.activePlanId = plan.id
  if (plan.id === 'activity-discovery' && state.sourceAlertId) setAlertStatus(state.sourceAlertId, '研判中')
  state.running = true
  const assistantMessage = appendChatMessage({
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content: '',
    createdAt: nowText(),
    status: '思考中',
    stages: stagesForPlan(plan),
    planId: plan.id
  })
  if (!await runThinkingStages(assistantMessage, plan.id === 'activity-discovery' ? activityThinkingDurations.discovery : stageDurations, sequence)) return false
  applyMapCommand(plan)
  if (plan.id === 'activity-discovery') {
    const alert = findAlert(state.sourceAlertId)
    openActivityTab(alert?.id ?? '', alert ? `综合分析 · ${alert.zoneName}` : '综合分析')
    assistantMessage.activityResult = buildAssistantActivityResult('discovery', state.sourceAlertId)
    assistantMessage.activityVisibleCount = 0
    const result = assistantMessage.activityResult
    applyActivityFocus(alert ? result.actions[0] : result.periods[0]?.action ?? result.actions[0])
    activityState.comparison = true
  }
  if (plan.category === '轨迹查询' || plan.id === 'event-ryukyu-air-base') preparePlanTimeline(plan)
  const sourceAlert = plan.id === 'activity-discovery' ? findAlert(state.sourceAlertId) : null
  const summary = sourceAlert
    ? `过去72小时，电子目标 E-02 在${sourceAlert.zoneName}内首次检出，随后形成两段观测记录，共检出${sourceAlert.detectionHours.length}次。首次至末次检出相隔${sourceAlert.updatedHour - sourceAlert.triggerHour}小时，期间存在未检出间隔，不能视为全程持续活动。首次坐标位于禁区内，但缺少禁区外连续观测，暂不能确认其进入路线或突现原因。边境活动在对应时段有所增强，可继续核对空间位置与目标关联。`
    : assistantMessage.activityResult
      ? `边境电子目标活动明显增强，变化集中在${assistantMessage.activityResult.periods.length}个时段。新增目标E-02在菲吉格禁区内首次检出，随后重复出现。已将异常时段、观测轨迹和分析摘要联动至地图；可点击下方时段或目标继续核验。`
      : plan.summary
  const streamed = await streamAnswer(assistantMessage, summary, sequence)
  if (!streamed) return false
  const sectionsStreamed = await streamResultSections(assistantMessage, plan, sequence)
  if (!sectionsStreamed) return false
  if (assistantMessage.activityResult && !await streamActivityResult(assistantMessage, sequence)) return false
  assistantMessage.analysisDurationMs = assistantMessage.stages?.reduce((total, stage) => total + (stage.durationMs ?? 0), 0) ?? 0
  assistantMessage.status = '已完成'
  state.running = false
  if (plan.id === 'activity-discovery' && state.sourceAlertId) {
    setAlertStatus(state.sourceAlertId, '已研判')
    saveAlertSession()
  }
  return true
}

export function cancelAssistantTask() {
  if (!state.running) return
  taskSequence += 1
  state.running = false
  const message = [...state.messages].reverse().find((item) => item.role === 'assistant' && (item.status === '思考中' || item.status === '生成中'))
  if (message) {
    const activeStage = message.stages?.find((stage) => stage.status === '执行中')
    if (activeStage) {
      activeStage.durationMs = activeStage.startedAt ? Date.now() - activeStage.startedAt : 0
      activeStage.status = '已取消'
    }
    message.analysisDurationMs = message.stages?.reduce((total, stage) => total + (stage.durationMs ?? 0), 0) ?? 0
    message.status = '已取消'
  }
  if (state.sourceAlertId) {
    if (message?.planId === 'activity-discovery') setAlertStatus(state.sourceAlertId, '待研判')
    saveAlertSession()
  }
}

export function resetAssistantConversation() {
  cancelAssistantTask()
  saveAlertSession()
  taskSequence += 1
  state.messages.splice(0)
  state.running = false
  state.activePlanId = ''
  state.sourceAlertId = ''
  state.mapCommand = null
  state.clearMapToken += 1
  showTimelineOrEmpty()
  resetActivityAnalysis()
}

export async function runActivityFollowUp(kind: ActivityFollowUpKind) {
  if (!activityState.active || state.running) return
  const sequence = ++taskSequence
  state.running = true
  const question = kind === 'region' ? '这些变化主要集中在哪些区域？' : kind === 'peak' ? '异常活动在什么时段最明显？' : kind === 'targets' ? '新增目标与既有目标有什么关联？' : '与历史活动基线相比有什么变化？'
  appendChatMessage({ id: `user-${Date.now()}`, role: 'user', content: question, createdAt: nowText() })
  const stages: AssistantTaskStage[] = (kind === 'targets' ? [
    ['读取新增目标', '提取E-02首次检出与后续观测记录。'],
    ['核对同小时记录', '分别统计新增目标与既有电子目标的共同检出时段。'],
    ['比对空间位置', '核对各目标的观测区域，不将时间共现视为直接关联。'],
    ['联动目标证据', '定位关联时段轨迹、观测位置与目标摘要。']
  ] : kind === 'peak' ? [
    ['读取活动时间序列', '读取72小时电子目标检出记录。'],
    ['比较历史基线', '分别计算前48小时与最近24小时的检出强度。'],
    ['定位集中时段', '提取两个集中活动时段及各时段峰值。'],
    ['联动空间证据', '将时段与可靠观测位置、连续轨迹对应。']
  ] : [
    ['理解追问范围', '保留本轮告警及72小时分析上下文。'],
    ['核对活动记录', '读取目标、业务时间与可用观测位置。'],
    ['组织支撑证据', '区分观测记录和待验证的关联结论。'],
    ['准备联动结果', '同步地图、分析面板和证据操作。']
  ]).map(([label,detail])=>({label,detail,status:'等待'}))
  const message = appendChatMessage({ id: `assistant-${Date.now()}-${kind}`, role: 'assistant', content: '', createdAt: nowText(), status: '思考中', planId: 'activity-followup', stages })
  if (!await runThinkingStages(message,activityThinkingDurations[kind],sequence)) return
  const result = buildAssistantActivityResult(kind,state.sourceAlertId)
  message.activityResult = result
  message.activityVisibleCount = 0
  if (kind === 'region') {
    activityState.summaryOpen = false
    requestActivityRegionSelection()
  } else {
    cancelActivityRegionSelection()
    const action = kind === 'targets'
      ? { ...result.periods[0].action, label:'新增与既有目标共同检出',start:55,end:55,hour:55 }
      : result.periods[0]?.action ?? result.actions[0]
    applyActivityFocus(action)
    if (kind === 'compare') {comprehensiveState.timeView='trend';activityState.comparison=true}
  }
  const answer = kind === 'region'
    ? '变化主要涉及乌季达与菲吉格方向。请在地图拖拽框选重点区域，完成后综合分析将保留选区；仅使用能够可靠定位的观测开展空间核验。'
    : kind === 'peak'
      ? `活动集中在下方${result.periods.length}个时段，已定位首段峰值及对应目标轨迹。每个时段可单独点击核验，时间趋势按电子目标检出次数统计，未检出空窗保持断开。`
      : kind === 'targets'
        ? 'E-02与既有电子目标E-01在部分业务小时共同检出，但分别位于菲吉格与乌季达方向。已同步两者同一时段的轨迹和可靠位置；当前只能确认时间共现，不能据此认定直接通信或协同行动。'
        : '已显示最近24小时检出趋势及前48小时均值基线。下方列出集中活动时段，可继续点击时段与目标在地图中核验。'
  if (!await streamAnswer(message,answer,sequence)) return
  if (!await streamActivityResult(message,sequence)) return
  message.status = '已完成'
  state.running = false
  saveAlertSession()
}

export function returnToSourceAlert() {
  if (state.sourceAlertId) openAlertDetail(state.sourceAlertId)
}

export function getAssistantPlan(id: string) {
  return currentAnalysisPlan(assistantQuestionPlans.find((plan) => plan.id === id) ?? null)
}

export function selectAssistantTarget(result: AssistantResultTarget) {
  if (result.type === '区域事件') {
    clearEntitySelection()
    selectNewsEvent(result.id)
    locateSelectedNewsEvent()
    return
  }
  if (result.type === '港口') selectPort(result.id)
  else if (result.type === '军事基地') selectMilitaryBase(result.id)
  else selectEntity(result.id)
  locateSelectedTarget()
}

export function selectAssistantTargetById(id: string) {
  if (newsEventTargets.some((item) => item.id === id)) {
    clearEntitySelection()
    selectNewsEvent(id)
    locateSelectedNewsEvent()
    return
  }
  if (shipTargets.some((item) => item.id === id)) selectShip(id)
  else if (entityTargets.some((item) => item.id === id)) selectEntity(id)
  else return
  locateSelectedTarget()
}

export function addPlanTargetsToTimeline(plan: AssistantQuestionPlan) {
  const ids = plan.mapCommand.trajectoryIds ?? plan.mapCommand.targetIds ?? []
  ids.forEach((id) => {
    if (shipTargets.some((item) => item.id === id)) addTimelineShip(id)
    else if (entityTargets.some((item) => item.id === id)) addTimelineEntity(id)
  })
  expandTimeline()
  ElMessage.success(`已将 ${ids.length} 个目标加入时间轴`)
}

export function runAssistantAction(action: AssistantActionType, plan: AssistantQuestionPlan) {
  if (action === '定位结果') {
    applyMapCommand(plan)
    return
  }
  if (action === '加入时间轴') {
    addPlanTargetsToTimeline(plan)
    return
  }
  if (action === '清除地图结果') {
    state.clearMapToken += 1
    return
  }
  if (action === '查看识别历史') {
    mapToolState.activeTool = '目标识别'
    const card = targetRecognitionState.cards[0]
    if (card) setActiveRecognitionCard(card.id)
    else ElMessage.info('暂无历史识别记录，可在地图上框选区域开始识别')
    return
  }
  applyMapCommand(plan)
  globalThis.setTimeout(() => {
    mapToolState.activeTool = '目标识别'
    requestTargetRecognitionSelection()
  }, 500)
}

export { state as smartAssistantState }
