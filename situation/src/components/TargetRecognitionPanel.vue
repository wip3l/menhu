<template>
  <div class="recognition-panel-content">
    <div class="recognition-list-toolbar">
      <strong>卫星影像</strong>
      <button type="button" class="recognition-create-button" :disabled="targetRecognitionState.status === '识别中'" @click="requestTargetRecognitionSelection">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiImageSearchOutline" /></svg><span>目标识别</span>
      </button>
    </div>

    <section v-if="targetRecognitionState.status !== '空闲'" class="recognition-progress-card" :class="taskTone">
      <header class="recognition-progress-head">
        <span class="recognition-state-icon">
          <i v-if="isRecognitionRunning" class="recognition-spinner"></i>
          <svg v-else viewBox="0 0 24 24"><path :d="taskStatusIcon" /></svg>
        </span>
        <span class="recognition-progress-title">
          <small>{{ localizedPhase }}</small>
          <strong>{{ localizedTaskHeadline }}</strong>
        </span>
        <span v-if="targetRecognitionState.startedAt" class="recognition-elapsed" title="识别任务已用时间">
          <svg viewBox="0 0 24 24"><path :d="mdiTimerOutline" /></svg>{{ formattedElapsed }}
        </span>
        <button v-if="canDismissTask" type="button" class="recognition-dismiss-task" title="关闭任务提示" aria-label="关闭任务提示" @click="dismissTargetRecognitionTask">
          <svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg>
        </button>
      </header>

      <div class="recognition-progress-main">
        <div class="recognition-task-preview">
          <span class="recognition-task-placeholder"><svg viewBox="0 0 24 24"><path :d="mdiImageSearchOutline" /></svg><small>框选影像</small></span>
          <img v-if="targetRecognitionState.taskImageUrl" :src="targetRecognitionState.taskImageUrl" alt="当前目标识别框选影像" />
          <span v-if="isRecognitionRunning" class="recognition-preview-scan" aria-hidden="true"><i></i></span>
          <b v-if="targetRecognitionState.taskZoom">L{{ targetRecognitionState.taskZoom }}</b>
        </div>
        <div class="recognition-progress-copy">
          <div class="recognition-progress-value"><span>总体进度</span><strong>{{ targetRecognitionState.progress }}%</strong></div>
          <div class="recognition-progress-track" role="progressbar" :aria-valuenow="targetRecognitionState.progress" aria-valuemin="0" aria-valuemax="100">
            <i :style="{ width: `${targetRecognitionState.progress}%` }"></i>
          </div>
          <p v-if="targetRecognitionState.status !== '识别失败'" :title="localizedLastMessage">{{ localizedLastMessage }}</p>
          <div class="recognition-task-metrics">
            <span v-if="targetRecognitionState.tileTotal">{{ tileProgressLabel }}</span>
            <span v-if="targetRecognitionState.selectedBounds">{{ coordinatesLinkedLabel }}</span>
          </div>
        </div>
      </div>

      <div v-if="targetRecognitionState.status === '识别失败'" class="recognition-error-detail" role="alert">{{ localizedLastMessage }}</div>

      <div class="recognition-step-row" aria-label="识别处理阶段">
        <span v-for="(step, index) in recognitionSteps" :key="step" :class="stepState(index)"><i></i><small>{{ stepLabel(step) }}</small></span>
      </div>

      <footer v-if="showTaskActions" class="recognition-task-actions">
        <button v-if="isRecognitionRunning" type="button" class="danger" @click="cancelTask">
          <svg viewBox="0 0 24 24"><path :d="mdiStopCircleOutline" /></svg><span>取消识别</span>
        </button>
        <button v-else-if="targetRecognitionState.status === '框选中' || targetRecognitionState.status === '待识别'" type="button" @click="cancelTargetRecognitionSelection">
          <svg viewBox="0 0 24 24"><path :d="mdiClose" /></svg><span>取消框选</span>
        </button>
        <template v-else>
          <button v-if="targetRecognitionState.selectedBounds" type="button" class="primary" @click="retryTask">
            <svg viewBox="0 0 24 24"><path :d="mdiRefresh" /></svg><span>重新识别</span>
          </button>
          <button type="button" @click="requestTargetRecognitionSelection">
            <svg viewBox="0 0 24 24"><path :d="mdiSelectionDrag" /></svg><span>重新框选</span>
          </button>
        </template>
      </footer>
    </section>

    <div class="recognition-filter-row">
      <label class="recognition-keyword-field">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMagnify" /></svg>
        <input v-model.trim="keyword" type="text" placeholder="搜索区域或目标" aria-label="搜索识别图像和目标" />
      </label>
      <el-select v-model="country" class="recognition-country-select" popper-class="recognition-select-popper" placeholder="全部国家" aria-label="按国家筛选">
        <el-option label="全部国家" value="" />
        <el-option v-for="item in countryOptions" :key="item" :label="item" :value="item" />
      </el-select>
    </div>

    <div class="recognition-card-list">
      <article
        v-for="card in filteredCards"
        :key="card.id"
        class="recognition-image-card"
        :class="{ active: targetRecognitionState.activeCardId === card.id }"
        @click="setActiveRecognitionCard(card.id)"
      >
        <div class="recognition-card-summary">
          <div class="recognition-card-image" :class="{ failed: failedImageIds.has(card.id) }">
            <span class="recognition-image-placeholder"><svg viewBox="0 0 24 24"><path :d="mdiImageSearchOutline" /></svg><small>GIS 框选影像</small></span>
            <img v-if="!failedImageIds.has(card.id)" :src="card.imageUrl" :alt="`${card.region}目标识别图像`" @error="markImageFailed(card.id)" />
            <button type="button" title="删除图像" aria-label="删除识别图像" @click.stop="removeCard(card.id, card.region)">
              <svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg>
            </button>
          </div>
          <div class="recognition-card-meta">
            <span><small>国家</small><strong>{{ card.country }}</strong></span>
            <span><small>所在区域</small><strong :title="card.region">{{ card.region }}</strong></span>
            <span class="recognition-card-time"><small>日期时间</small><strong>{{ card.capturedAt }}</strong></span>
          </div>
        </div>
        <div v-if="card.detections.length > 0" class="recognition-type-stats">
          <button
            v-for="group in detectionGroups(card)"
            :key="group.type"
            type="button"
            :class="[`type-${typeKey(group.type)}`, { active: isExpanded(card.id, group.type) }]"
            @click.stop="toggleType(card.id, group.type)"
          >
            <svg viewBox="0 0 24 24"><path :d="typeIcon(group.type)" /></svg>
            <span>{{ group.type }}</span><strong>{{ group.targets.length }}</strong>
            <svg class="recognition-expand-icon" viewBox="0 0 24 24"><path :d="isExpanded(card.id, group.type) ? mdiChevronUp : mdiChevronDown" /></svg>
          </button>
        </div>
        <div v-else class="recognition-card-empty-result">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiImageSearchOutline" /></svg>
          <span>未识别出目标</span>
          <small>当前影像中未发现军用飞机或军舰</small>
        </div>
        <div v-for="group in detectionGroups(card)" :key="`${card.id}-${group.type}`" v-show="isExpanded(card.id, group.type)" class="recognition-target-list">
          <button v-for="target in group.targets" :key="target.id" type="button" class="recognition-target-row" @click.stop="openTarget(target)">
            <svg class="recognition-target-icon" :class="`type-${typeKey(target.type)}`" viewBox="0 0 24 24"><path :d="typeIcon(target.type)" /></svg>
            <span><strong>{{ target.name }}</strong><small :title="target.model">{{ target.model }} · 置信度 {{ Math.round(target.confidence * 100) }}%</small></span>
            <span class="recognition-target-actions">
              <i title="定位" aria-label="定位目标" @click.stop="locateTarget(target)"><svg viewBox="0 0 24 24"><path :d="mdiCrosshairsGps" /></svg></i>
              <i :class="{ active: targetInTimeline(target) }" :title="targetInTimeline(target) ? '移出时间轴' : '加入时间轴'" @click.stop="toggleTargetTimeline(target)"><svg viewBox="0 0 24 24"><path :d="mdiChartTimelineVariant" /></svg></i>
            </span>
          </button>
        </div>
      </article>
      <div v-if="filteredCards.length === 0" class="recognition-empty">
        <svg viewBox="0 0 24 24"><path :d="mdiImageSearchOutline" /></svg>
        <strong>暂无匹配的卫星影像</strong>
        <small>可调整搜索条件或在地图上框选新的识别区域</small>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { mdiAirplane, mdiAlertCircleOutline, mdiChartTimelineVariant, mdiCheckCircleOutline, mdiChevronDown, mdiChevronUp, mdiClose, mdiCrosshairsGps, mdiDeleteOutline, mdiFerry, mdiImageSearchOutline, mdiMagnify, mdiRefresh, mdiSelectionDrag, mdiStopCircleOutline, mdiTimerOutline } from '@mdi/js'
import { isInTimeline, isShipInTimeline, locateSelectedTarget, selectEntity, selectShip, toggleTimelineEntity, toggleTimelineShip } from '../stores/entityStore'
import { cancelRunningTargetRecognition, cancelTargetRecognitionSelection, deleteRecognitionCard, dismissTargetRecognitionTask, requestTargetRecognitionSelection, retryTargetRecognition, setActiveRecognitionCard, targetRecognitionState } from '../stores/targetRecognitionStore'
import type { RecognitionDetection, RecognitionImageCard, RecognitionTargetType } from '../types/targetRecognition'
import { languageState, translateText } from '../stores/languageStore'

const keyword = ref('')
const country = ref('')
const expanded = ref<Record<string, RecognitionTargetType[]>>({})
const failedImageIds = ref(new Set<string>())
const recognitionSteps = ['准备影像', '处理影像', '智能识别', '校验结果', '加载标注'] as const
const conciseStepLabels: Record<typeof recognitionSteps[number], string> = {
  准备影像: '准备',
  处理影像: '处理',
  智能识别: '识别',
  校验结果: '校验',
  加载标注: '标注'
}

const isRecognitionRunning = computed(() => targetRecognitionState.status === '识别中')
const canDismissTask = computed(() => ['已完成', '识别失败', '已取消'].includes(targetRecognitionState.status))
const showTaskActions = computed(() => ['框选中', '待识别', '识别中', '识别失败', '已取消'].includes(targetRecognitionState.status))
const taskTone = computed(() => {
  if (targetRecognitionState.status === '已完成') return 'tone-success'
  if (targetRecognitionState.status === '识别失败') return 'tone-error'
  if (targetRecognitionState.status === '已取消') return 'tone-cancelled'
  return 'tone-running'
})
const taskStatusIcon = computed(() => {
  if (targetRecognitionState.status === '已完成') return mdiCheckCircleOutline
  if (targetRecognitionState.status === '识别失败') return mdiAlertCircleOutline
  if (targetRecognitionState.status === '已取消') return mdiStopCircleOutline
  return mdiSelectionDrag
})
const taskHeadline = computed(() => {
  if (targetRecognitionState.status === '识别中') return '目标识别任务进行中'
  if (targetRecognitionState.status === '已完成') return '目标识别任务已完成'
  if (targetRecognitionState.status === '识别失败') return '目标识别任务未完成'
  if (targetRecognitionState.status === '已取消') return '目标识别任务已取消'
  if (targetRecognitionState.status === '待识别') return '等待开始识别'
  return '等待框选识别区域'
})
const localizedPhase = computed(() => translateText(targetRecognitionState.phase))
const localizedTaskHeadline = computed(() => translateText(taskHeadline.value))
const localizedLastMessage = computed(() => translateText(targetRecognitionState.lastMessage))
const tileProgressLabel = computed(() => languageState.current === 'en-US'
  ? `Tiles ${targetRecognitionState.tileLoaded}/${targetRecognitionState.tileTotal}`
  : `瓦片 ${targetRecognitionState.tileLoaded}/${targetRecognitionState.tileTotal}`)
const coordinatesLinkedLabel = computed(() => translateText('已关联经纬度'))
const formattedElapsed = computed(() => {
  const minutes = Math.floor(targetRecognitionState.elapsedSeconds / 60)
  const seconds = targetRecognitionState.elapsedSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
})
const activeStepIndex = computed(() => {
  const phaseIndex = recognitionSteps.indexOf(targetRecognitionState.phase as typeof recognitionSteps[number])
  if (targetRecognitionState.status === '已完成') return recognitionSteps.length
  return phaseIndex
})

const countryOptions = computed(() => Array.from(new Set(targetRecognitionState.cards.map((item) => item.country))))
const filteredCards = computed(() => {
  targetRecognitionState.dataVersion
  const search = keyword.value.toLocaleLowerCase('zh-CN')
  return targetRecognitionState.cards.filter((card) => {
    if (country.value && card.country !== country.value) return false
    if (!search) return true
    return card.country.toLocaleLowerCase('zh-CN').includes(search)
      || card.region.toLocaleLowerCase('zh-CN').includes(search)
      || card.detections.some((item) => item.name.toLocaleLowerCase('zh-CN').includes(search) || item.model.toLocaleLowerCase('zh-CN').includes(search) || item.type.includes(search))
  })
})

function detectionGroups(card: RecognitionImageCard) {
  const types: RecognitionTargetType[] = ['军用飞机', '军舰']
  return types.map((type) => ({ type, targets: card.detections.filter((item) => item.type === type) }))
}

function typeIcon(type: RecognitionTargetType) {
  return type === '军舰' ? mdiFerry : mdiAirplane
}

function stepState(index: number) {
  if (index < activeStepIndex.value) return 'completed'
  if (index === activeStepIndex.value) return 'active'
  return ''
}

function stepLabel(step: typeof recognitionSteps[number]) {
  return translateText(conciseStepLabels[step])
}

function cancelTask() {
  cancelRunningTargetRecognition()
  ElMessage.info('目标识别任务已取消')
}

async function retryTask() {
  await retryTargetRecognition()
}

function markImageFailed(cardId: string) {
  failedImageIds.value = new Set([...failedImageIds.value, cardId])
}

function typeKey(type: RecognitionTargetType) {
  if (type === '军舰') return 'warship'
  return 'military'
}

function isShipType(type: RecognitionTargetType) {
  return type === '军舰'
}

function isExpanded(cardId: string, type: RecognitionTargetType) {
  return expanded.value[cardId]?.includes(type) ?? false
}

function toggleType(cardId: string, type: RecognitionTargetType) {
  const values = expanded.value[cardId] ?? []
  expanded.value = {
    ...expanded.value,
    [cardId]: values.includes(type) ? values.filter((item) => item !== type) : [...values, type]
  }
}

function openTarget(target: RecognitionDetection) {
  if (isShipType(target.type)) selectShip(target.targetId)
  else selectEntity(target.targetId)
}

function locateTarget(target: RecognitionDetection) {
  openTarget(target)
  locateSelectedTarget()
}

function targetInTimeline(target: RecognitionDetection) {
  return isShipType(target.type) ? isShipInTimeline(target.targetId) : isInTimeline(target.targetId)
}

function toggleTargetTimeline(target: RecognitionDetection) {
  if (isShipType(target.type)) toggleTimelineShip(target.targetId)
  else toggleTimelineEntity(target.targetId)
  ElMessage.success(targetInTimeline(target) ? '已添加到时间轴' : '已从时间轴移除')
}

async function removeCard(id: string, region: string) {
  try {
    await ElMessageBox.confirm(`确定删除“${region}”的历史影像及其识别目标吗？`, '删除识别历史', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      customClass: 'dark-message-box'
    })
    const persistentRecordDeleted = await deleteRecognitionCard(id)
    if (persistentRecordDeleted) ElMessage.success('识别历史及关联目标已删除')
    else ElMessage.warning('已从当前列表移除，但本地历史数据库删除失败')
  } catch {
    // 用户取消删除时不需要提示。
  }
}
</script>
