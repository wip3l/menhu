<template>
  <section v-loading="loading" class="realtime-situation">
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />

    <!-- 主工作区：左侧筛选面板 + 右侧 GIS 地图工作区 -->
    <div class="situation-workspace" :class="{ 'list-collapsed': listCollapsed }">
      <!-- 左侧筛选面板：统计、目标类型图层与目标清单 -->
      <aside class="target-list" :class="{ collapsed: listCollapsed }">
        <div v-show="!listCollapsed" class="target-list-inner">
          <div class="target-list-controls">
            <div class="list-heading">
              <i class="iconfont icon-filter" aria-hidden="true"></i>
              <strong>筛选条件</strong>
              <el-tag size="small" type="info">{{ visibleRecords.length }}</el-tag>
            </div>
          </div>

          <div class="sidebar-filters">
            <div class="sidebar-filter-heading">
              <strong>态势统计</strong>
              <button
                class="stats-collapse"
                type="button"
                :title="statsCollapsed ? '展开统计' : '收起统计'"
                :aria-label="statsCollapsed ? '展开统计' : '收起统计'"
                @click="statsCollapsed = !statsCollapsed"
              >
                {{ statsCollapsed ? '展开' : '收起' }}
              </button>
            </div>
            <div v-show="!statsCollapsed" class="situation-statistics">
              <div v-for="stat in statistics" :key="stat.label" class="stat-card">
                <span>{{ stat.label }}</span>
                <strong :style="{ color: stat.color }">{{ stat.value }}</strong>
              </div>
            </div>

            <div class="sidebar-filter-heading layer-filter-heading">
              <strong>目标类型与目标</strong>
              <span>{{ visibleRecords.length }} 个显示</span>
            </div>
            <el-input
              v-model="keyword"
              clearable
              placeholder="搜索目标ID、名称或型号"
              aria-label="搜索目标ID、名称或型号"
              class="target-search"
            />
          </div>

          <div class="target-list-body">
            <!-- 按目标类型归类的可折叠目标列表 -->
            <div ref="listRef" class="list-scroll">
              <div
                v-for="group in groupedList"
                :key="group.kind"
                class="target-group"
              >
                <div class="group-header">
                  <button
                    type="button"
                    class="group-toggle"
                    :aria-expanded="!collapsedGroups[group.kind]"
                    @click="toggleGroup(group.kind)"
                  >
                    <span class="group-caret" :class="{ folded: collapsedGroups[group.kind] }" aria-hidden="true"></span>
                    <span class="group-label">{{ group.label }} ({{ group.records.length }})</span>
                  </button>
                  <button
                    type="button"
                    class="layer-visibility-toggle"
                    :class="{ hidden: !layerVisibility[group.kind] }"
                    :aria-label="`${layerVisibility[group.kind] ? '隐藏' : '显示'}${group.label}`"
                    :title="`${layerVisibility[group.kind] ? '隐藏' : '显示'}${group.label}`"
                    @click="toggleLayerVisibility(group.kind)"
                  >
                    <IconGlyph :path="layerVisibility[group.kind] ? mdiEye : mdiEyeOff" :size="16" />
                  </button>
                </div>

                <div v-show="!collapsedGroups[group.kind]" class="group-cards">
                  <div
                    v-for="record in group.records"
                    :key="record.key"
                    class="target-card"
                    :class="{ selected: selectedKey === record.key }"
                  >
                    <button
                      type="button"
                      class="target-card-main"
                      :class="{ selected: selectedKey === record.key }"
                      @click="selectRecord(record)"
                    >
                      <div class="tc-row1">
                        <strong class="tc-title" :title="cardTitle(record)">
                          <i :style="{ background: kindColor(record) }"></i>
                          <span>{{ cardTitle(record) }}</span>
                        </strong>
                        <span
                          class="type-badge"
                          :style="{ color: kindColor(record) }"
                        >
                          {{ cardBadge(record) }}
                        </span>
                      </div>
                      <p class="tc-model">型号：{{ cardModel(record) }}</p>
                    </button>
                  </div>
                </div>
              </div>

              <el-empty
                v-if="!filteredRecords.length"
                :description="$t('multiSourceFusion.noData')"
                :image-size="64"
              />
            </div>
          </div>
        </div>

        <!-- 侧边栏折叠手柄（<< / >>） -->
        <button
          class="target-list-trigger"
          type="button"
          :aria-label="listCollapsed ? '展开目标清单' : '收起目标清单'"
          :title="listCollapsed ? '展开目标清单' : '收起目标清单'"
          @click="toggleListCollapsed"
        >
          {{ listCollapsed ? '»' : '«' }}
        </button>
      </aside>

      <!-- 右侧地图工作区：图层与目标详情悬浮在地图上，底部保留航迹回放条 -->
      <div class="map-workspace">
        <div class="map-body" :class="{ 'has-selected-target': selected }">
          <div class="map-canvas-wrap">
            <situation-map
              ref="mapRef"
              :records="visibleRecords"
              :selected-key="selectedKey"
              :show-tracks="showTracks"
              :show-grid="showGrid"
              :satellite="satellite"
              :route-polygons="[]"
              :coverage-circles="[]"
              :show-geometry="false"
              @select="selectRecord"
            />

            <div class="layer-toolbar">
              <div class="layer-group">
                <el-checkbox v-model="showTracks" size="small">历史航迹</el-checkbox>
                <el-checkbox v-model="showGrid" size="small">经纬网格</el-checkbox>
                <el-checkbox v-model="satellite" size="small">卫星底图</el-checkbox>
              </div>
            </div>

            <!-- 动态融合触发提示队列 -->
            <transition-group name="fusion-toast" tag="div" class="fusion-toast-stack">
              <div
                v-for="toast in activeToasts"
                :key="toast.uid"
                class="fusion-toast-card is-osint"
                role="status"
              >
                <div class="fusion-toast-head">
                  <span class="fusion-toast-badge">
                    <i></i>
                    多源轨迹融合 · 开源情报推理触发
                  </span>
                  <time>{{ toast.time }}</time>
                  <button
                    type="button"
                    class="fusion-toast-close"
                    aria-label="关闭融合提示"
                    @click="dismissToast(toast.uid)"
                  >×</button>
                </div>
                <div class="fusion-toast-headline">
                  <strong>
                    {{ `${toast.targetId} 融合目标，型号为 ${toast.model}，概率 ${toast.probability}%` }}
                  </strong>
                </div>
                <p class="fusion-toast-sub">{{ toast.methodDetail }}</p>
                <div class="fusion-toast-actions">
                  <button type="button" class="toast-btn-primary" @click="focusTargetById(toast.targetId)">
                    定位目标
                  </button>
                  <a
                    v-if="toast.osintId"
                    class="toast-btn-osint"
                    :href="osintUrl(toast.osintId)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    开源情报档案 ↗
                  </a>
                  <a
                    class="toast-btn-situation"
                    :href="situationUrl(toast.targetId)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    送入态势研判 ↗
                  </a>
                </div>
              </div>
            </transition-group>

            <!-- 融合事件与异常提示角标 -->
            <div v-if="eventItems.length" class="alert-dock" :class="{ expanded: alertOpen }">
              <transition name="alert-dock-pop">
                <div v-if="alertOpen" class="alert-dock-panel">
                  <div class="alert-dock-head">
                    <span class="alert-dock-title">
                      <i class="civil-alert-dot"></i>融合动态与异常提示 {{ eventItems.length }} 条
                    </span>
                    <button class="alert-dock-close" type="button" title="收起" @click="alertOpen = false">×</button>
                  </div>
                  <div class="alert-dock-tabs">
                    <button
                      v-for="tab in eventTabs"
                      :key="tab.value || 'all'"
                      type="button"
                      :class="{ active: alertFilter === tab.value }"
                      @click="alertFilter = tab.value"
                    >
                      {{ tab.label }}<span>{{ tab.count }}</span>
                    </button>
                  </div>
                  <div class="alert-dock-list">
                    <button
                      v-for="item in eventVisible"
                      :key="item.key"
                      class="alert-dock-item"
                      :class="`lv-${item.level}`"
                      @click="focusTargetById(item.targetId)"
                    >
                      <span class="alert-dock-item-head">
                        <em>{{ item.tag }}</em><b>{{ item.label }}</b>
                      </span>
                      <small>{{ item.detail }}</small>
                    </button>
                    <p v-if="!eventVisible.length" class="alert-dock-empty">当前分类暂无提示</p>
                  </div>
                </div>
              </transition>
              <button
                class="alert-dock-toggle"
                type="button"
                :aria-expanded="alertOpen"
                @click="alertOpen = !alertOpen"
              >
                <i class="iconfont icon-notice"></i>
                <span>融合提示</span>
                <b class="alert-dock-badge">{{ eventItems.length }}</b>
              </button>
            </div>
          </div>

          <!-- 融合目标详情悬浮在地图画布右侧 -->
          <aside v-if="selected" class="situation-detail">
            <div class="detail-heading">
              <strong>{{ $t('multiSourceFusion.situation.targetInfo') }}</strong>
              <el-button link aria-label="关闭" @click="selectedKey = ''">×</el-button>
            </div>
            <div class="detail-scroll">
              <h2>{{ cardTitle(selected) }}</h2>
              <div class="detail-status-row">
                <el-tag
                  size="small"
                  :type="selectedTagType"
                  effect="plain"
                >
                  {{ selectedTagLabel }}
                </el-tag>
                <span class="detail-id-code">{{ selected.id }}</span>
              </div>

              <!-- 融合目标专属信息 -->
              <template v-if="selected.kind === 'fused'">
                <div class="model-section-head">
                  <h3>可能型号</h3>
                  <span v-if="selected.confirmedModel" class="model-confirm-badge is-confirmed">
                    {{ isCustomConfirmedModel ? '人工输入 · 已确认' : '已人工确认' }}
                  </span>
                  <span v-else class="model-confirm-badge is-pending">待人工确认</span>
                </div>
                <div class="model-probabilities">
                  <div class="primary-model-line" :class="{ 'is-confirmed': Boolean(selected.confirmedModel) }">
                    <strong :title="selected.model || '未知'">{{ selected.model || '未知' }}</strong>
                    <div class="primary-model-meta">
                      <span class="prob-note" :class="{ 'is-confirmed': Boolean(selected.confirmedModel) }">
                        {{
                          selected.confirmedModel
                            ? '人工确认 100%'
                            : `置信度 ${selected.probability ?? Math.round((selected.confidence || 0) * 100)}%`
                        }}
                      </span>
                      <button
                        v-if="!selected.inference?.candidates?.length && selected.model && selected.confirmedModel !== selected.model"
                        type="button"
                        class="cand-confirm-btn"
                        :disabled="Boolean(confirmingModel) || confirmingCustom"
                        @click="confirmTargetModel(selected.model, 'candidate')"
                      >
                        {{ confirmingModel === selected.model ? '确认中...' : '确认' }}
                      </button>
                    </div>
                  </div>
                  <template v-if="selected.inference?.candidates?.length">
                    <div
                      v-for="cand in selected.inference.candidates"
                      :key="cand.model"
                      class="prob-row"
                      :class="{ 'is-confirmed': selected.confirmedModel === cand.model }"
                    >
                      <div class="prob-head">
                        <span class="prob-model-name" :title="cand.model">{{ cand.model }}</span>
                        <div class="prob-head-actions">
                          <b>{{ cand.probability }}%</b>
                          <span v-if="selected.confirmedModel === cand.model" class="cand-confirmed-tag">
                            已确认
                          </span>
                          <button
                            v-else
                            type="button"
                            class="cand-confirm-btn"
                            :disabled="Boolean(confirmingModel) || confirmingCustom"
                            @click="confirmTargetModel(cand.model, 'candidate')"
                          >
                            {{ confirmingModel === cand.model ? '确认中...' : '确认' }}
                          </button>
                        </div>
                      </div>
                      <el-progress
                        :percentage="cand.probability"
                        :show-text="false"
                        :stroke-width="4"
                        :color="selected.confirmedModel === cand.model ? '#1ebb6c' : undefined"
                      />
                    </div>
                  </template>
                  <div class="custom-model-entry">
                    <el-input
                      v-model="customModelInput"
                      size="small"
                      clearable
                      :maxlength="80"
                      placeholder="自行输入型号"
                      aria-label="自行输入目标型号"
                      class="custom-model-input"
                      @keyup.enter="submitCustomModel"
                    />
                    <el-button
                      size="small"
                      type="primary"
                      class="custom-model-submit"
                      :disabled="!customModelInput.trim() || confirmingCustom || Boolean(confirmingModel)"
                      :loading="confirmingCustom"
                      @click="submitCustomModel"
                    >
                      确认
                    </el-button>
                  </div>
                </div>

                <h3>{{ $t('multiSourceFusion.situation.motionState') }}</h3>
                <dl class="detail-dl">
                  <template v-for="item in selectedMotionFields" :key="item.label">
                    <dt>{{ item.label }}</dt>
                    <dd>{{ item.value }}</dd>
                  </template>
                </dl>

                <h3>{{ $t('multiSourceFusion.situation.memberComposition', { count: memberCount(selected) }) }}</h3>
                <div class="member-list">
                  <button
                    v-for="member in selected.members || []"
                    :key="member.vid || `${member.type}:${member.id}`"
                    type="button"
                    class="member-card"
                    @click="detailSource = member"
                  >
                    <strong>{{ member.name || member.id }}</strong>
                    <small>型号：{{ member.properties?.model || member.properties?.aircraftType || '未知' }}</small>
                  </button>
                </div>

                <div class="detail-cross-actions">
                  <a
                    v-if="selected.osintId"
                    class="cross-btn cross-btn--osint"
                    :href="osintUrl(selected.osintId)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    开源档案 ↗
                  </a>
                  <a
                    class="cross-btn cross-btn--situation"
                    :href="situationUrl(selected.id)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    态势研判 ↗
                  </a>
                </div>

                <el-button type="primary" class="full-detail" @click="viewResult(selected.id)">
                  {{ $t('multiSourceFusion.targetOperation') }}
                </el-button>
              </template>

              <!-- 单一来源对象专属信息 -->
              <template v-else>
                <h3>型号</h3>
                <p class="source-model-val">{{ cardModel(selected) }}</p>

                <h3>{{ $t('multiSourceFusion.situation.motionState') }}</h3>
                <dl class="detail-dl">
                  <template v-for="item in selectedMotionFields" :key="item.label">
                    <dt>{{ item.label }}</dt>
                    <dd>{{ item.value }}</dd>
                  </template>
                </dl>

                <h3>{{ $t('multiSourceFusion.objectAttributes') }}</h3>
                <dl class="detail-dl selected-attributes">
                  <template v-for="(value, key) in selected.properties || {}" :key="key">
                    <dt>{{ attributeLabel(key) }}</dt>
                    <dd>{{ translateValue(value) || '—' }}</dd>
                  </template>
                </dl>

                <el-button type="primary" class="full-detail" @click="detailSource = selected">
                  {{ $t('multiSourceFusion.sourceDetail') }}
                </el-button>
              </template>
            </div>
          </aside>
        </div>

        <!-- 地图底部中央悬浮的航迹回放控制条 -->
        <footer class="playback-toolbar">
          <span>{{ $t('multiSourceFusion.integration.trackPlayback') }}</span>
          <el-button size="small" @click="togglePlayback">
            {{ $t(playing ? 'multiSourceFusion.situation.pause' : 'multiSourceFusion.situation.play') }}
          </el-button>
          <el-button size="small" @click="resetPlayback">{{ $t('multiSourceFusion.reset') }}</el-button>
          <el-select v-model="playbackSpeed" size="small" style="width: 75px">
            <el-option v-for="speed in [1, 2, 5]" :key="speed" :label="`${speed}x`" :value="speed" />
          </el-select>
          <el-slider
            v-model="frame"
            :min="0"
            :max="frameCount - 1"
            :show-tooltip="false"
            @change="pause"
          />
          <time>{{ businessTime || '—' }}</time>
        </footer>
      </div>
    </div>

    <source-detail
      v-if="detailSource"
      :source-id="detailSource.id"
      :source-record="detailSource"
      @close="detailSource = null"
      @view-target="viewResult($event.targetId)"
    />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick, onBeforeUnmount, onActivated, onDeactivated, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { mdiEye, mdiEyeOff } from '@mdi/js'
import IconGlyph from '../../../../../src/components/IconGlyph.vue'
import SituationMap from '../components/SituationMap.vue'
import SourceDetail from '../components/SourceDetail.vue'
import { fusionService } from '../services/fusion.js'
import { realtimeEngine } from '../services/realtime.js'
import { sourceTypes, fusionStates } from '../data/demo.js'
import {
  targetNameLabel,
  optionLabel,
  translateValue,
  memberCount,
} from '../utils/format.js'
import { buildOsintUrl, buildSubsystemUrl } from '../../../../../src/shared/ew-knowledge-bridge.js'

const { t, te } = useI18n()
const attributeLabel = (key) =>
  te(`multiSourceFusion.attrs.${key}`) ? t(`multiSourceFusion.attrs.${key}`) : key
const route = useRoute()
const router = useRouter()

const osintUrl = (id) => buildOsintUrl('equipment', id)
const situationUrl = (targetId) => buildSubsystemUrl('situation', `?targetId=${encodeURIComponent(targetId)}`)

const snapshot = ref({ targets: [], sources: [], allSources: [], sourceTotal: 0, businessTime: '', stats: {} })
const loading = ref(false)
const error = ref('')
const keyword = ref('')
const selectedKey = ref('')
const detailSource = ref(null)
const mapRef = ref(null)
const listRef = ref(null)
const listCollapsed = ref(false)
const statsCollapsed = ref(false)
const showTracks = ref(true)
const showGrid = ref(false)
const satellite = ref(true)

// 参考系统 5 大目标分类与精确点位色
const categoryDefs = [
  { kind: 'fused', label: '已融合目标', shortLabel: '已融合目标', color: '#e9b85b' },
  { kind: 'radarEmitter', label: '雷达辐射源', shortLabel: '雷达辐射源', color: '#ef7777' },
  { kind: 'communication', label: '通信目标', shortLabel: '通信目标', color: '#aa87f5' },
  { kind: 'radarTrack', label: '雷达探测目标', shortLabel: '雷达探测目标', color: '#5298ff' },
  { kind: 'other', label: '其他来源对象', shortLabel: '其他', color: '#9ba8b8' },
]

const colors = {
  fused: '#e9b85b',
  radarEmitter: '#ef7777',
  communication: '#aa87f5',
  radarTrack: '#5298ff',
  other: '#9ba8b8',
}

const layerVisibility = reactive({
  fused: true,
  radarEmitter: true,
  communication: true,
  radarTrack: true,
  other: true,
})

const toggleLayerVisibility = (kind) => {
  layerVisibility[kind] = !layerVisibility[kind]
}

const collapsedGroups = reactive({
  fused: false,
  radarEmitter: false,
  communication: false,
  radarTrack: false,
  other: false,
})

const toggleGroup = (kind) => {
  collapsedGroups[kind] = !collapsedGroups[kind]
}

// ---------- 实时融合触发提示 ----------
const activeToasts = ref([])
const fusionHistoryEvents = ref([])
let toastSeq = 0
const toastTimers = new Map()

const pushFusionToast = (target, extraDetail = '') => {
  if (!target) return
  const uid = ++toastSeq
  const prob = target.probability ?? Math.round((target.confidence || 0) * 100)
  const methodDetail =
    extraDetail ||
    `依据：由 ${[target.radarModel, target.commModel].filter(Boolean).join(' + ') || '雷情一次航迹'} 匹配开源情报库推理`
  const toast = {
    uid,
    targetId: target.id,
    model: target.model,
    probability: prob,
    osintId: target.osintId || '',
    methodDetail,
    time: (target.businessTime || '').slice(11, 19) || new Date().toTimeString().slice(0, 8),
  }
  activeToasts.value = [toast, ...activeToasts.value].slice(0, 3)
  fusionHistoryEvents.value.unshift({
    key: `ft-${uid}`,
    level: 'high',
    tag: '融合',
    targetId: target.id,
    label: `${target.id} 融合目标，型号为 ${target.model}，概率 ${prob}%`,
    detail: methodDetail,
  })
  const timer = setTimeout(() => dismissToast(uid), 11000)
  toastTimers.set(uid, timer)
}

const dismissToast = (uid) => {
  activeToasts.value = activeToasts.value.filter((item) => item.uid !== uid)
  const timer = toastTimers.get(uid)
  if (timer) {
    clearTimeout(timer)
    toastTimers.delete(uid)
  }
}

let autoFusionTimer = null
const stopAutoFusion = () => {
  if (autoFusionTimer) {
    clearInterval(autoFusionTimer)
    autoFusionTimer = null
  }
}
const runAutoFusionStep = async () => {
  if (!active || !fusionService.hasPendingDynamicFusion()) {
    stopAutoFusion()
    return
  }
  const result = fusionService.triggerDynamicFusion()
  const fresh = fusionService.querySituationSync()
  snapshot.value = fresh
  frame.value = frameCount.value - 1
  pushFusionToast(result.target)
  await nextTick()
  if (!fusionService.hasPendingDynamicFusion()) stopAutoFusion()
}
const startAutoFusion = () => {
  stopAutoFusion()
  if (!fusionService.hasPendingDynamicFusion()) return
  autoFusionTimer = setInterval(() => runAutoFusionStep(), 10000)
}

// ---------- 融合动态与异常消息盒 ----------
const alertOpen = ref(false)
const alertFilter = ref('')
const eventItems = computed(() => {
  const list = [...fusionHistoryEvents.value]
  for (const target of snapshot.value.targets || []) {
    if (target.anomalyTags?.length) {
      list.push({
        key: `an-${target.id}`,
        level: target.anomalyTags.some((x) => /火控|干扰|低空|SAR/.test(x)) ? 'high' : 'medium',
        tag: '异常',
        targetId: target.id,
        label: `${target.id} (${target.model}) · ${target.anomalyTags.join(' / ')}`,
        detail: `${target.region || ''} · 概率 ${target.probability ?? Math.round((target.confidence || 0) * 100)}%`,
      })
    }
  }
  return list
})
const eventVisible = computed(() =>
  alertFilter.value ? eventItems.value.filter((item) => item.tag === alertFilter.value) : eventItems.value
)
const eventTabs = computed(() => {
  const counts = {}
  for (const item of eventItems.value) counts[item.tag] = (counts[item.tag] || 0) + 1
  return [
    { value: '', label: '全部', count: eventItems.value.length },
    { value: '融合', label: '融合触发', count: counts['融合'] || 0 },
    { value: '异常', label: '融合异常', count: counts['异常'] || 0 },
  ]
})

const focusTargetById = (targetId) => {
  const rec = records.value.find((row) => row.id === targetId || row.key === `fused:${targetId}`)
  if (!rec) return
  selectedKey.value = rec.key
  mapRef.value?.locate?.(rec)
}

// ---------- 目标集合与图层过滤（对齐参考系统：已融合目标与来源成员同时展示） ----------
const frame = ref(4)
const playing = ref(false)
const playbackSpeed = ref(1)
let playbackTimer
let requestId = 0
let active = true
let initialToastTimer = null

const allSourceList = computed(() => snapshot.value.allSources || snapshot.value.sources || [])

const frameCount = computed(() =>
  Math.max(
    2,
    ...(snapshot.value.targets || [])
      .concat(allSourceList.value)
      .map((record) => record.trajectory?.length || 0)
  )
)

const records = computed(() =>
  [
    ...(snapshot.value.targets || []).map((record) => ({
      ...record,
      kind: 'fused',
      key: `fused:${record.id}`,
    })),
    ...allSourceList.value.map((record) => ({
      ...record,
      kind: record.type,
      key: record.vid || `${record.type}:${record.id}`,
    })),
  ].map((record) => {
    const trajectory = (record.trajectory || []).slice(0, frame.value + 1)
    const point = frame.value >= frameCount.value - 1 ? {} : trajectory.at(-1) || {}
    return { ...record, ...point, trajectory }
  })
)

const businessTime = computed(() =>
  frame.value >= frameCount.value - 1 ? snapshot.value.businessTime : records.value[0]?.businessTime
)

const normalizeKind = (kind) =>
  ['fused', 'radarEmitter', 'communication', 'radarTrack'].includes(kind) ? kind : 'other'

const filteredRecords = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return records.value.filter((record) => {
    if (!kw) return true
    const pool = `${record.id} ${cardTitle(record)} ${cardModel(record)} ${record.region || ''}`.toLowerCase()
    return pool.includes(kw)
  })
})

const visibleRecords = computed(() =>
  filteredRecords.value.filter((record) => layerVisibility[normalizeKind(record.kind)])
)

const selected = computed(() => visibleRecords.value.find((record) => record.key === selectedKey.value))

const customModelInput = ref('')
const confirmingModel = ref('')
const confirmingCustom = ref(false)

const isCustomConfirmedModel = computed(() => {
  const s = selected.value
  if (!s?.confirmedModel) return false
  const candidates = s.inference?.candidates || []
  return !candidates.some((cand) => cand.model === s.confirmedModel)
})

watch(selectedKey, () => {
  customModelInput.value = ''
})

const confirmTargetModel = async (modelName, source = 'candidate') => {
  const current = selected.value
  const cleanModel = String(modelName || '').trim()
  if (!current || current.kind !== 'fused') return
  if (!cleanModel) {
    ElMessage.warning('请输入目标型号')
    return
  }
  if (source === 'custom') confirmingCustom.value = true
  else confirmingModel.value = cleanModel
  try {
    await fusionService.confirmTargetModel(current.id, cleanModel, 100, { source })
    snapshot.value = fusionService.querySituationSync()
    if (frame.value > frameCount.value - 1) frame.value = frameCount.value - 1
    if (source === 'custom') customModelInput.value = ''
    ElMessage.success(
      source === 'custom'
        ? `已手动确认型号：${cleanModel}`
        : `已人工确认型号：${cleanModel}`
    )
  } catch (cause) {
    ElMessage.error(cause?.message || '型号确认失败')
  } finally {
    confirmingModel.value = ''
    confirmingCustom.value = false
  }
}

const submitCustomModel = () => {
  confirmTargetModel(customModelInput.value, 'custom')
}

const groupedList = computed(() =>
  categoryDefs.map((def) => ({
    kind: def.kind,
    label: def.shortLabel === '其他' ? '其他' : def.label,
    color: def.color,
    records: filteredRecords.value.filter((record) => normalizeKind(record.kind) === def.kind),
  }))
)

// 参考系统精确 4 项统计卡：态势目标总数 / 已融合目标 / 独立未融对象 / 融合率
const statistics = computed(() => {
  const { targets = [], stats = {} } = snapshot.value
  const totalSrc = stats.totalSourceCount ?? allSourceList.value.length
  const fusedSrc = stats.fusedSourceCount ?? 0
  const unfusedSrc = stats.unfusedSourceCount ?? 0
  const fusionRate = stats.fusionRate ?? (totalSrc ? Math.round((fusedSrc / totalSrc) * 100) : 0)
  return [
    {
      label: '态势目标总数',
      value: targets.length + totalSrc,
      color: 'var(--custom-color-primary)',
    },
    {
      label: '已融合目标',
      value: targets.length,
      color: '#e9b85b',
    },
    {
      label: '独立未融对象',
      value: unfusedSrc,
      color: '#9ba8b8',
    },
    {
      label: '融合率',
      value: `${fusionRate}%`,
      color: '#aa87f5',
    },
  ]
})

const kindColor = (record) => colors[record.kind] || colors.other
const cardTitle = (record) =>
  record.kind === 'fused' ? targetNameLabel(record.name) || record.id : record.name || record.id
const cardModel = (record) =>
  translateValue(record.model || record.properties?.model || record.properties?.aircraftType || '') || '未知'
const cardBadge = (record) => {
  if (record.kind === 'fused') {
    return `${memberCount(record)}源融合`
  }
  return optionLabel(sourceTypes, record.type)
}
const formatCoord = (val) =>
  val === null || val === undefined || !Number.isFinite(Number(val)) ? '—' : Number(val).toFixed(3)

const selectedTagType = computed(() => {
  if (!selected.value) return 'info'
  if (selected.value.kind !== 'fused') return 'info'
  return fusionStates.find((s) => s.value === selected.value.fusionState)?.color || 'warning'
})
const selectedTagLabel = computed(() => {
  if (!selected.value) return ''
  if (selected.value.kind !== 'fused') return optionLabel(sourceTypes, selected.value.type)
  return selected.value.status === 'auto'
    ? '自动融合'
    : optionLabel(fusionStates, selected.value.fusionState)
})

const selectedMotionFields = computed(() => {
  const s = selected.value
  if (!s) return []
  return [
    { label: '经度', value: Number.isFinite(Number(s.lng)) ? `${Number(s.lng).toFixed(4)}°` : '—' },
    { label: '纬度', value: Number.isFinite(Number(s.lat)) ? `${Number(s.lat).toFixed(4)}°` : '—' },
    { label: '高度', value: Number.isFinite(Number(s.altitude)) ? `${Math.round(Number(s.altitude))} m` : '—' },
    { label: '业务时间', value: s.businessTime || '—' },
  ]
})

let savedListScroll = 0
const toggleListCollapsed = () => {
  if (!listCollapsed.value) savedListScroll = listRef.value?.scrollTop || 0
  listCollapsed.value = !listCollapsed.value
  if (!listCollapsed.value)
    setTimeout(() => {
      if (listRef.value) listRef.value.scrollTop = savedListScroll
    }, 220)
}

const pause = () => {
  playing.value = false
  clearInterval(playbackTimer)
  playbackTimer = undefined
}
const togglePlayback = () => {
  if (playing.value) {
    pause()
    return
  }
  if (frame.value >= frameCount.value - 1) frame.value = 0
  playing.value = true
  let elapsed = 0
  playbackTimer = setInterval(() => {
    elapsed += playbackSpeed.value
    if (elapsed >= 5) {
      elapsed = 0
      frame.value++
      if (frame.value >= frameCount.value - 1) pause()
    }
  }, 400)
}
const resetPlayback = () => {
  pause()
  frame.value = frameCount.value - 1
  selectedKey.value = ''
  mapRef.value?.resetView?.()
}
const selectRecord = (record) => {
  selectedKey.value = record.key
  mapRef.value?.locate?.(record)
}
const viewResult = (targetId) => {
  detailSource.value = null
  router.push({ name: 'fusionResults', query: { targetId, mode: 'current' } })
}

let hasShownWelcomeToast = false
const load = async () => {
  pause()
  const request = ++requestId
  loading.value = true
  error.value = ''
  try {
    const result = await fusionService.querySituation()
    if (!active || request !== requestId) return
    snapshot.value = result
    frame.value = frameCount.value - 1
    await nextTick()
    if (route.query.targetId) {
      focusTargetById(String(route.query.targetId))
    } else {
      if (records.value.length && !selectedKey.value) {
        selectedKey.value = records.value[0].key
      }
      mapRef.value?.resetView?.()
    }
    if (!hasShownWelcomeToast && result.targets?.length) {
      hasShownWelcomeToast = true
      initialToastTimer = setTimeout(() => {
        if (active && result.targets?.[0]) pushFusionToast(result.targets[0])
      }, 900)
    }
  } catch (cause) {
    if (active && request === requestId) error.value = t(cause.message || 'multiSourceFusion.loadFailed')
  } finally {
    if (request === requestId) loading.value = false
  }
}

let realtimeUnsubscribe = null
let lastRealtimeTick = -1
const subscribeRealtime = () => {
  if (realtimeUnsubscribe) return
  realtimeUnsubscribe = realtimeEngine.subscribe((event) => {
    if (event.type !== 'tick' || !active) return
    if (event.tick - lastRealtimeTick < 4) return
    lastRealtimeTick = event.tick
    const result = fusionService.querySituationSync()
    if (!result) return
    snapshot.value = result
    if (frame.value > frameCount.value - 1) frame.value = frameCount.value - 1
  })
}

onMounted(() => {
  active = true
  load()
  subscribeRealtime()
  startAutoFusion()
})
onActivated(() => {
  active = true
  load()
  subscribeRealtime()
  startAutoFusion()
})
onDeactivated(() => {
  active = false
  requestId++
  loading.value = false
  pause()
  stopAutoFusion()
  detailSource.value = null
  realtimeUnsubscribe?.()
  realtimeUnsubscribe = null
})
onBeforeUnmount(() => {
  active = false
  requestId++
  pause()
  stopAutoFusion()
  if (initialToastTimer) clearTimeout(initialToastTimer)
  toastTimers.forEach((timer) => clearTimeout(timer))
  toastTimers.clear()
  realtimeUnsubscribe?.()
  realtimeUnsubscribe = null
})
</script>

<style scoped lang="scss">
.realtime-situation {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--custom-text-color-primary);
  background: var(--custom-bg-color);
}

/* 顶部 4 指标统计卡（对齐参考系统 .fusion-statistics + 右上角收起箭头） */
.stats-wrap {
  position: relative;
  flex-shrink: 0;
  .stats-collapse {
    position: absolute;
    right: 12px;
    top: 14px;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 3px;
    background: transparent;
    color: var(--custom-text-color-secondary);
    cursor: pointer;
    font-size: 13px;
    &:hover {
      background: var(--custom-fill-color-dark);
      color: var(--custom-color-primary);
    }
  }
  &.collapsed {
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 12px;
    .stats-collapse {
      position: static;
    }
  }
}
.situation-statistics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding: 16px 36px 16px 24px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  padding: 14px 18px;
  background: var(--custom-fill-color-light);
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  span,
  small {
    display: block;
    color: var(--custom-text-color-secondary);
    font-size: 12px;
  }
  strong {
    display: block;
    font-size: 26px;
    font-weight: 500;
    line-height: 1.15;
    margin: 7px 0;
    font-variant-numeric: tabular-nums;
  }
  small {
    margin-top: auto;
    line-height: 1.45;
  }
}

/* 主工作区 */
.situation-workspace {
  display: grid;
  grid-template-columns: 350px minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  gap: 8px;
  padding: 8px;
  border-top: 0;
}

/* 左侧目标清单（360px，参考系统结构） */
.target-list {
  position: relative;
  width: auto;
  min-width: 0;
  display: flex;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 6px;
  background: var(--custom-bg-color);
  overflow: hidden;
  transition: opacity 0.2s ease;
  &.collapsed {
    width: 0;
    border: 0;
    overflow: visible;
  }
}

.situation-workspace.list-collapsed { grid-template-columns: 0 minmax(0, 1fr); }
.target-list-inner {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  height: 100%;
}
.target-list-controls {
  flex-shrink: 0;
  padding: 12px 14px 10px;
  border-bottom: 1px solid var(--custom-border-color-lighter);
}
.list-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 14px;
  strong {
    font-weight: 500;
  }
}
.target-list-body {
  display: flex;
  flex: 1;
  min-height: 0;
}

/* 左侧 38px 竖向分类导航条（writing-mode: vertical-rl） */
.target-type-tabs {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 38px;
  padding: 8px 0;
  gap: 4px;
  border-right: 1px solid var(--custom-border-color-lighter);
  background: var(--custom-fill-color-lighter);
  overflow-y: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}
.vertical-tab {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  padding: 8px 0;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: var(--custom-text-color-secondary);
  font: inherit;
  font-size: 11px;
  writing-mode: vertical-rl;
  text-orientation: upright;
  letter-spacing: 1px;
  cursor: pointer;
  transition: color 0.18s, background 0.18s, border-color 0.18s;
  &:hover {
    color: var(--custom-text-color-primary);
    background: rgba(100, 184, 255, 0.06);
  }
  &.active {
    color: var(--custom-text-color-primary);
    border-left-color: var(--custom-color-primary);
    background: rgba(100, 184, 255, 0.12);
  }
}
.v-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* 右侧手风琴滚动清单 */
.list-scroll {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 8px 12px 14px;
}
.target-group {
  margin-bottom: 8px;
}
.group-header {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 6px 2px;
  border: 0;
  background: transparent;
  color: var(--custom-text-color-secondary);
}
.group-toggle {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  &:hover {
    color: var(--custom-text-color-primary);
  }
}
.group-caret {
  display: inline-block;
  width: 0;
  height: 0;
  border-top: 5px solid currentColor;
  border-right: 4px solid transparent;
  border-left: 4px solid transparent;
  transition: transform 0.18s ease;
  &.folded {
    transform: rotate(-90deg);
  }
}
.group-cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-left: 10px;
  padding: 6px 0 0 9px;
  border-left: 1px solid rgba(75, 109, 145, 0.36);
}
.target-card {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 5px 7px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: var(--custom-fill-color-light);
  color: inherit;
  text-align: left;
  transition: border-color 0.18s, background 0.18s;
  &:hover {
    border-color: var(--custom-color-primary);
    background: var(--custom-color-primary-light-9);
  }
}
.target-card-main {
  flex: 1;
  min-width: 0;
  padding: 6px 5px;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
  &.selected {
    border-radius: 3px;
    background: rgba(100, 184, 255, 0.1);
  }
}
.tc-row1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tc-title {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
  i {
    flex-shrink: 0;
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.type-badge {
  flex-shrink: 0;
  font-size: 11px;
  white-space: nowrap;
}
.tc-model {
  margin: 0;
  font-size: 12px;
  color: var(--custom-text-color-regular);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* 侧边栏折叠手柄（24×48） */
.target-list-trigger {
  position: absolute;
  right: -24px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 12;
  display: grid;
  place-items: center;
  width: 24px;
  height: 48px;
  padding: 0;
  border: 1px solid var(--custom-border-color-light);
  border-left: none;
  border-radius: 0 4px 4px 0;
  background: var(--custom-fill-color-light);
  color: var(--custom-text-color-secondary);
  font-size: 14px;
  cursor: pointer;
  &:hover {
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
  }
}

/* 地图工作区与覆盖在 GIS 上的图层控制 */
.map-workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.layer-toolbar {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  padding: 7px 12px;
  border: 1px solid rgba(93, 135, 177, 0.52);
  border-radius: 5px;
  background: rgba(7, 18, 32, 0.88);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(8px);
  transition: right 0.2s ease;
}
.map-body.has-selected-target .layer-toolbar {
  right: 354px;
}
.layer-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  :deep(.el-checkbox) {
    margin-right: 0;
    height: 24px;
  }
  :deep(.el-checkbox__label) {
    font-size: 12px;
    color: var(--custom-text-color-regular);
    padding-left: 6px;
  }
}
.layer-check-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.layer-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.layer-divider {
  width: 1px;
  height: 14px;
  background: var(--custom-border-color);
}

.map-body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}
.map-canvas-wrap {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow: hidden;
}

/* 融合目标详情悬浮在 GIS 右侧，地图始终铺满工作区 */
.situation-detail {
  position: absolute;
  top: 58px;
  right: 12px;
  bottom: 12px;
  z-index: 22;
  width: min(330px, 42%, calc(100% - 24px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(93, 135, 177, 0.6);
  border-radius: 5px;
  background: rgba(7, 18, 32, 0.94);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(10px);
}
.detail-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--custom-border-color-light);
  font-size: 14px;
  strong {
    font-weight: 500;
  }
}
.detail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px 16px;
  h2 {
    margin: 0 0 8px;
    font-size: 17px;
    font-weight: 500;
    color: var(--custom-text-color-primary);
  }
  h3 {
    margin: 16px 0 8px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--custom-text-color-primary);
  }
}
.detail-status-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.detail-id-code {
  font-family: Consolas, monospace;
  font-size: 11px;
  color: var(--custom-text-color-placeholder);
}
.model-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 14px 0 8px;
  h3 {
    margin: 0;
  }
}
.model-confirm-badge {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
  &.is-confirmed {
    background: rgba(30, 187, 108, 0.16);
    border: 1px solid rgba(30, 187, 108, 0.42);
    color: #5ce49e;
  }
  &.is-pending {
    background: rgba(233, 184, 91, 0.12);
    border: 1px solid rgba(233, 184, 91, 0.34);
    color: #e9b85b;
  }
}
.model-probabilities {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.primary-model-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 4px;
  border: 1px solid rgba(41, 67, 95, 0.72);
  background: rgba(16, 33, 57, 0.72);
  &.is-confirmed {
    border-color: rgba(30, 187, 108, 0.5);
    background: rgba(30, 187, 108, 0.08);
  }
  strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13.5px;
    color: var(--custom-text-color-primary);
  }
  .prob-note {
    font-size: 11.5px;
    color: #e9b85b;
    font-family: Consolas, monospace;
    white-space: nowrap;
    &.is-confirmed {
      color: #5ce49e;
    }
  }
}
.primary-model-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.prob-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 8px;
  border-radius: 4px;
  border: 1px solid rgba(28, 53, 81, 0.85);
  background: rgba(11, 23, 38, 0.76);
  transition: border-color 0.16s ease, background 0.16s ease;
  &:hover {
    border-color: rgba(100, 184, 255, 0.48);
  }
  &.is-confirmed {
    border-color: rgba(30, 187, 108, 0.55);
    background: rgba(30, 187, 108, 0.1);
  }
}
.prob-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--custom-text-color-secondary);
  b {
    color: var(--custom-color-primary);
    font-family: Consolas, monospace;
    min-width: 28px;
    text-align: right;
  }
}
.prob-model-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #c8d9ea;
}
.prob-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.cand-confirm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 3px;
  border: 1px solid rgba(100, 184, 255, 0.52);
  background: rgba(100, 184, 255, 0.14);
  color: #8cc9ff;
  font: inherit;
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  &:hover:not(:disabled) {
    background: rgba(100, 184, 255, 0.28);
    border-color: #64b8ff;
    color: #eef7ff;
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
}
.cand-confirmed-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 3px;
  background: rgba(30, 187, 108, 0.2);
  border: 1px solid rgba(30, 187, 108, 0.45);
  color: #5ce49e;
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
}
.custom-model-entry {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}
.custom-model-input {
  flex: 1;
  min-width: 0;
  :deep(.el-input__wrapper) {
    height: 28px;
    border-radius: 4px;
    background: #091727;
    box-shadow: 0 0 0 1px #29435f inset;
    &:hover,
    &.is-focus {
      box-shadow: 0 0 0 1px #4b91c8 inset;
    }
  }
  :deep(.el-input__inner) {
    font-size: 12px;
    color: #e1edf9;
  }
}
.custom-model-submit {
  flex-shrink: 0;
  height: 28px;
  padding: 0 10px;
  border-radius: 4px;
  font-size: 12px;
}
.source-model-val {
  margin: 0;
  font-size: 13px;
  color: var(--custom-text-color-regular);
}

.detail-dl {
  display: grid;
  grid-template-columns: 95px minmax(0, 1fr);
  gap: 8px 10px;
  margin: 0;
  font-size: 12px;
  dt {
    color: var(--custom-text-color-secondary);
  }
  dd {
    margin: 0;
    color: var(--custom-text-color-primary);
    word-break: break-word;
  }
}
.member-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.member-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: var(--custom-fill-color-light);
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
  &:hover {
    border-color: var(--custom-color-primary);
  }
  strong {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--custom-text-color-primary);
  }
  small {
    font-size: 11.5px;
    color: var(--custom-text-color-secondary);
  }
}
.detail-cross-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.cross-btn {
  flex: 1;
  min-width: 82px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 28px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 11.5px;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
  &--osint {
    background: rgba(23, 199, 187, 0.14);
    border-color: rgba(23, 199, 187, 0.42);
    color: #62e6dc;
  }
  &--situation {
    background: rgba(100, 184, 255, 0.14);
    border-color: rgba(100, 184, 255, 0.42);
    color: #8cc9ff;
  }
}
.full-detail {
  width: 100%;
  margin-top: 8px;
}

/* 底部 49px 航迹回放控制条（对齐参考系统 footer.playback-toolbar） */
.playback-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 49px;
  padding: 8px 16px;
  border-top: 1px solid var(--custom-border-color-light);
  background: var(--custom-bg-color);
  font-size: 12px;
  color: var(--custom-text-color-secondary);
  flex-shrink: 0;
  .el-button + .el-button {
    margin-left: 0;
  }
  .el-slider {
    flex: 1;
    margin: 0 8px;
  }
  time {
    font-family: Consolas, monospace;
    font-size: 12px;
    color: var(--custom-text-color-regular);
    white-space: nowrap;
  }
}

/* 融合弹出提示与融合动态角标 */
.fusion-toast-stack {
  position: absolute;
  top: 76px;
  left: 16px;
  z-index: 25;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(390px, calc(100% - 120px));
  pointer-events: none;
}
.fusion-toast-card {
  pointer-events: auto;
  padding: 11px 13px;
  border-radius: 6px;
  border: 1px solid rgba(233, 184, 91, 0.65);
  border-left: 4px solid #e9b85b;
  background: rgba(8, 20, 34, 0.94);
  backdrop-filter: blur(8px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
}
.fusion-toast-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: #8ba6be;
  time {
    margin-left: auto;
    font-family: Consolas, monospace;
  }
}
.fusion-toast-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: #e9b85b;
  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #e9b85b;
  }
}
.fusion-toast-close {
  border: 0;
  background: transparent;
  color: #8ba6be;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.fusion-toast-headline {
  margin-top: 5px;
  font-size: 13px;
  color: #f0f7ff;
}
.fusion-toast-sub {
  margin: 4px 0 8px;
  font-size: 11.5px;
  color: #9ab3ca;
}
.fusion-toast-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.toast-btn-primary,
.toast-btn-osint,
.toast-btn-situation {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 4px;
  font-size: 11.5px;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
}
.toast-btn-primary {
  background: rgba(100, 184, 255, 0.22);
  border-color: rgba(100, 184, 255, 0.55);
  color: #b7deff;
}
.toast-btn-osint {
  background: rgba(23, 199, 187, 0.16);
  border-color: rgba(23, 199, 187, 0.5);
  color: #62e6dc;
}
.toast-btn-situation {
  background: rgba(233, 184, 91, 0.16);
  border-color: rgba(233, 184, 91, 0.5);
  color: #ffe07c;
}

.alert-dock {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  transition: right 0.2s ease;
  &.detail-open {
    right: 344px;
  }
}
.alert-dock-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 10px 0 12px;
  border-radius: 16px;
  border: 1px solid rgba(233, 184, 91, 0.5);
  background: var(--custom-bg-color);
  color: var(--custom-text-color-regular);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  i {
    color: #e9b85b;
  }
}
.alert-dock-badge {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: #ef7777;
  color: #fff;
  font-size: 11px;
  line-height: 17px;
  text-align: center;
}
.alert-dock-panel {
  width: 320px;
  max-height: 360px;
  display: flex;
  flex-direction: column;
  border-radius: 6px;
  border: 1px solid var(--custom-border-color);
  background: var(--custom-bg-color);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.42);
  overflow: hidden;
}
.alert-dock-head {
  display: flex;
  align-items: center;
  padding: 8px 10px;
  border-bottom: 1px solid var(--custom-border-color-light);
  background: var(--custom-fill-color-light);
}
.alert-dock-title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  font-size: 12px;
  color: #e9b85b;
}
.civil-alert-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef7777;
}
.alert-dock-close {
  border: 0;
  background: transparent;
  color: var(--custom-text-color-secondary);
  font-size: 16px;
  cursor: pointer;
}
.alert-dock-tabs {
  display: flex;
  gap: 6px;
  padding: 7px 10px;
  border-bottom: 1px solid var(--custom-border-color-light);
  button {
    flex: 1;
    padding: 3px 0;
    border-radius: 3px;
    border: 1px solid var(--custom-border-color);
    background: transparent;
    color: var(--custom-text-color-secondary);
    font-size: 11px;
    cursor: pointer;
    span {
      margin-left: 4px;
    }
    &.active {
      border-color: var(--custom-color-primary);
      color: var(--custom-color-primary);
    }
  }
}
.alert-dock-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px;
}
.alert-dock-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  padding: 7px 9px;
  border-radius: 4px;
  border: 1px solid rgba(239, 119, 119, 0.28);
  border-left: 2px solid #ef7777;
  background: rgba(239, 119, 119, 0.07);
  color: var(--custom-text-color-regular);
  font: inherit;
  text-align: left;
  cursor: pointer;
  .alert-dock-item-head {
    display: flex;
    align-items: center;
    gap: 5px;
    em {
      flex-shrink: 0;
      padding: 0 5px;
      border-radius: 2px;
      background: rgba(239, 119, 119, 0.22);
      color: #ef7777;
      font-style: normal;
      font-size: 10px;
      white-space: nowrap;
    }
    b {
      overflow: hidden;
      font-size: 12px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  small {
    font-size: 11px;
    color: var(--custom-text-color-secondary);
  }
  &.lv-medium {
    border-color: rgba(233, 184, 91, 0.32);
    border-left-color: #e9b85b;
    background: rgba(233, 184, 91, 0.07);
    em {
      background: rgba(233, 184, 91, 0.22);
      color: #e9b85b;
    }
  }
}
.alert-dock-empty {
  margin: 16px 0;
  text-align: center;
  font-size: 12px;
  color: var(--custom-text-color-placeholder);
}

/* 实时综合态势统一采用多源对象查看页的深色面板与冷蓝描边。 */
.realtime-situation {
  --situation-panel: #0b1726;
  --situation-panel-raised: #102139;
  --situation-border: #1c3551;
  --situation-text-muted: #91a8c1;
  gap: 0;
  background: #07111f;
}

.situation-statistics {
  gap: 8px;
  padding: 12px 16px;
}

.stat-card {
  min-height: 98px;
  padding: 12px 16px;
  border-color: var(--situation-border);
  border-radius: 6px;
  background: linear-gradient(145deg, #102139 0%, #0b192a 72%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.025);
  transition: border-color 0.18s ease, background 0.18s ease;
  &:hover {
    border-color: #315579;
    background: linear-gradient(145deg, #13263d 0%, #0d1b2c 72%);
  }
  strong {
    margin: 5px 0;
    font-size: 24px;
  }
}

.stats-wrap .stats-collapse {
  top: 18px;
  right: 20px;
  color: #91a8c1;
}

.stats-wrap.collapsed {
  height: 30px;
  padding-right: 16px;
}

.situation-workspace {
  gap: 8px;
  padding: 0 8px 8px;
  border-top: 0;
}

.target-list,
.map-workspace {
  min-height: 0;
  border: 1px solid var(--situation-border);
  border-radius: 6px;
  background: linear-gradient(160deg, #0d1b2c 0%, #091522 100%);
}

.target-list {
  width: 350px;
  overflow: visible;
  &.collapsed {
    width: 0;
    border: 0;
  }
}

.target-list-controls {
  flex-shrink: 0;
  padding: 0 12px;
  border-bottom: 1px solid var(--situation-border);
  background: linear-gradient(110deg, rgba(16, 33, 57, 0.88), rgba(9, 21, 34, 0.72));
}

.sidebar-filters {
  flex: none;
  padding: 10px 10px 11px;
  border-bottom: 1px solid var(--situation-border);
  background: linear-gradient(180deg, rgba(13, 27, 44, 0.68), rgba(7, 17, 31, 0.34));
}

.sidebar-filter-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
  margin-bottom: 7px;
  color: #c8d9ea;
  font-size: 12px;
  strong { font-weight: 600; }
  > span { color: #91a8c1; }
}

.sidebar-filter-heading .stats-collapse {
  padding: 2px 5px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #64b8ff;
  font: inherit;
  cursor: pointer;
}

.situation-statistics {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 0;
}

.situation-statistics .stat-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 5px 8px;
  min-height: 52px;
  padding: 7px 9px;
  border-left: 2px solid rgba(100, 184, 255, 0.42);
  border-radius: 4px;
  background: linear-gradient(120deg, rgba(16, 33, 57, 0.96), rgba(10, 24, 40, 0.94));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.025);
  &:hover {
    border-color: rgba(100, 184, 255, 0.76);
    background: linear-gradient(120deg, #172c44, #102139);
  }
}

.situation-statistics .stat-card span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.situation-statistics .stat-card strong {
  grid-column: 2;
  grid-row: 1;
  margin: 0;
  font-size: 20px;
  line-height: 1;
}

.layer-filter-heading { margin: 12px 0 6px; }

.list-heading {
  min-height: 48px;
  margin: 0;
  color: #e1edf9;
  font-size: 14px;
  .iconfont { color: #64b8ff; font-size: 15px; }
  strong { flex: 1; font-weight: 600; }
  :deep(.el-tag) {
    border-color: rgba(100, 184, 255, 0.18);
    background: rgba(100, 184, 255, 0.08);
    color: #91a8c1;
  }
}

.target-list-controls :deep(.el-input__wrapper) {
  border-radius: 4px;
  background: #091727;
  box-shadow: 0 0 0 1px #29435f inset;
}

.target-search {
  margin-top: 9px;
  :deep(.el-input__wrapper) {
    min-height: 34px;
    border-radius: 4px;
    background: #091727;
    box-shadow: 0 0 0 1px #29435f inset;
    &:hover,
    &.is-focus { box-shadow: 0 0 0 1px #4b91c8 inset; }
  }
}

.target-type-tabs {
  width: 42px;
  border-right-color: var(--situation-border);
  background: rgba(7, 17, 31, 0.58);
}

.vertical-tab {
  min-height: 72px;
  gap: 7px;
  padding: 8px 0;
  border-left: 0;
  border-radius: 4px;
  color: var(--situation-text-muted);
  font-size: 12px;
  letter-spacing: 0.5px;
  &.active {
    color: #e3f1ff;
    background: rgba(100, 184, 255, 0.12);
  }
}

.list-scroll {
  width: 100%;
  padding: 8px 10px 12px;
  scrollbar-width: thin;
  scrollbar-color: #29435f transparent;
  &::-webkit-scrollbar { width: 6px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { border-radius: 6px; background: #29435f; }
}

.group-header {
  min-height: 32px;
  padding: 4px 7px;
  border: 1px solid rgba(28, 53, 81, 0.76);
  border-radius: 4px;
  background: rgba(10, 24, 40, 0.5);
  color: #b6c9dc;
  &:hover { color: #e1edf9; border-color: rgba(100, 184, 255, 0.45); }
}
.layer-visibility-toggle {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 26px;
  height: 24px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #7f9ab5;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease, border-color 0.16s ease;
  &:hover {
    border-color: rgba(100, 184, 255, 0.3);
    background: rgba(100, 184, 255, 0.08);
    color: #9fd3ff;
  }
  &.hidden { color: #58708a; }
}

.target-card {
  position: relative;
  gap: 0;
  min-height: 68px;
  padding: 0;
  border-color: var(--situation-border);
  border-radius: 4px;
  background: linear-gradient(145deg, rgba(12, 28, 46, 0.96), rgba(9, 21, 34, 0.96));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.025);
  transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
  &:hover,
  &.selected {
    border-color: rgba(100, 184, 255, 0.72);
    background: linear-gradient(145deg, #172c44 0%, #102139 90%);
    box-shadow: inset 2px 0 0 #64b8ff, 0 4px 14px rgba(0, 0, 0, 0.14);
  }
  &:hover { transform: translateY(-1px); }
}
.target-card-main {
  width: 100%;
  min-height: 56px;
  padding: 11px 12px;
}
.target-card-main:hover { color: #e1edf9; }

.tc-row1 { min-height: 17px; }
.tc-title { font-size: 12px; }
.type-badge {
  padding: 2px 6px;
  border: 1px solid currentColor;
  border-radius: 3px;
  background: rgba(233, 184, 91, 0.06);
  font-size: 12px;
  line-height: 1.2;
}
.tc-model {
  padding-left: 12px;
  color: #9fb4ca;
  font-size: 12px;
  line-height: 1.4;
}

.target-list-trigger {
  border-color: var(--situation-border);
  border-radius: 0 5px 5px 0;
  background: #102139;
  color: #b8cbe0;
}

.map-workspace {
  position: relative;
  overflow: hidden;
}

.map-body {
  border-radius: 5px 5px 0 0;
}

.layer-toolbar {
  top: 10px;
  left: 10px;
  right: 10px;
  gap: 4px 12px;
  padding: 6px 10px;
  border-color: var(--situation-border);
  border-radius: 5px;
  background: rgba(9, 23, 39, 0.94);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
}

.layer-group {
  gap: 3px 10px;
  :deep(.el-checkbox__label) { color: #b6c9dc; }
}

.map-body.has-selected-target .layer-toolbar {
  right: auto;
}

.situation-detail {
  top: 10px;
  right: 10px;
  bottom: auto;
  width: min(330px, 40%, calc(100% - 20px));
  max-height: calc(100% - 20px);
  border-color: #29435f;
  border-radius: 5px;
  background: rgba(9, 23, 39, 0.97);
}

.detail-heading {
  padding: 10px 14px;
  border-bottom-color: var(--situation-border);
  color: #dceafa;
}

.detail-scroll {
  flex: 0 1 auto;
  min-height: 0;
  padding: 12px 14px 14px;
  overflow-y: auto;
  h3 { font-size: 12px; }
}

.detail-id-code,
.prob-note,
.prob-head,
.member-card small,
.cross-btn,
.fusion-toast-head,
.fusion-toast-sub,
.toast-btn-primary,
.toast-btn-osint,
.toast-btn-situation { font-size: 12px; }

.member-card {
  border-color: var(--situation-border);
  border-radius: 5px;
  background: #0d1b2c;
}

.cross-btn,
.toast-btn-primary,
.toast-btn-osint,
.toast-btn-situation {
  min-height: 28px;
}

.playback-toolbar {
  position: absolute;
  z-index: 30;
  left: 50%;
  bottom: 12px;
  width: min(820px, calc(100% - 28px));
  min-height: 44px;
  height: auto;
  transform: translateX(-50%);
  gap: 9px;
  padding: 7px 11px;
  border: 1px solid rgba(64, 100, 137, 0.9);
  border-radius: 6px;
  background: rgba(7, 17, 31, 0.94);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(10px);
  .el-slider { min-width: 100px; }
}

.fusion-toast-card,
.alert-dock-panel {
  border-radius: 5px;
  border-color: #29435f;
  background: rgba(9, 23, 39, 0.97);
}

.fusion-toast-headline { font-size: 13px; }
.alert-dock-tabs button,
.alert-dock-item .alert-dock-item-head em,
.alert-dock-item small { font-size: 12px; }
.alert-dock-badge { font-size: 12px; }

@media (max-width: 1450px) {
  .target-list { width: 320px; }
  .map-body.has-selected-target .layer-toolbar { right: 318px; }
}

@media (max-width: 1100px) {
  .situation-statistics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .target-list { width: 290px; }
  .map-body.has-selected-target .layer-toolbar { right: 10px; }
  .situation-detail { top: auto; left: 10px; right: 10px; bottom: 10px; width: auto; max-height: 44%; }
  .layer-toolbar { max-width: calc(100% - 20px); }
  .playback-toolbar { flex-wrap: wrap; }
  .playback-toolbar .el-slider { min-width: 120px; }
}

@media (max-width: 1320px) {
  .layer-divider {
    display: none;
  }
}
@media (max-width: 1200px) {
  .target-list {
    width: 310px;
  }
  .map-body.has-selected-target .layer-toolbar {
    right: 324px;
  }
  .situation-detail {
    width: min(300px, 42%, calc(100% - 24px));
  }
}

@media (max-width: 1450px) and (min-width: 1201px) {
  .situation-workspace { grid-template-columns: 320px minmax(0, 1fr); }
}

@media (max-width: 1100px) {
  .situation-workspace { grid-template-columns: 300px minmax(0, 1fr); }
  .situation-detail { top: auto; left: 10px; right: 10px; bottom: 10px; width: auto; max-height: 44%; }
  .layer-toolbar { max-width: calc(100% - 20px); }
  .playback-toolbar { flex-wrap: wrap; }
  .playback-toolbar .el-slider { min-width: 120px; }
}

@media (max-width: 820px) {
  .situation-workspace { grid-template-columns: minmax(240px, 42%) minmax(0, 1fr); gap: 6px; padding: 6px; }
  .situation-statistics .stat-card { min-height: 58px; }
  .layer-toolbar { left: 8px; top: 8px; gap: 4px 8px; }
}

.situation-workspace {
  display: grid;
  grid-template-columns: 350px minmax(0, 1fr);
  gap: 8px;
  padding: 8px;
  border-top: 0;
}

.situation-workspace.list-collapsed { grid-template-columns: 0 minmax(0, 1fr); }

.target-list {
  width: 100%;
  min-width: 0;
  border: 1px solid var(--situation-border);
  border-radius: 6px;
  overflow: hidden;
  &.collapsed { width: 0; border: 0; overflow: visible; }
}

.target-list-inner { overflow: hidden; }
.target-list-body { flex: 1; min-height: 0; }
.list-scroll { width: 100%; }
.map-body.has-selected-target .layer-toolbar { right: auto; }

.sidebar-filters {
  flex: none;
  padding: 10px 10px 11px;
  border-bottom: 1px solid var(--situation-border);
  background: linear-gradient(180deg, rgba(13, 27, 44, 0.68), rgba(7, 17, 31, 0.34));
}

.sidebar-filter-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
  margin-bottom: 7px;
  color: #c8d9ea;
  font-size: 12px;
  strong { font-weight: 600; }
  > span { color: #91a8c1; }
}

.sidebar-filter-heading .stats-collapse {
  padding: 2px 5px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #64b8ff;
  font: inherit;
  cursor: pointer;
}

.situation-statistics {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 0;
}

.situation-statistics .stat-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 5px 8px;
  min-height: 52px;
  padding: 7px 9px;
  border-left: 2px solid rgba(100, 184, 255, 0.42);
  border-radius: 4px;
  background: linear-gradient(120deg, rgba(16, 33, 57, 0.96), rgba(10, 24, 40, 0.94));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.025);
  &:hover {
    border-color: rgba(100, 184, 255, 0.76);
    background: linear-gradient(120deg, #172c44, #102139);
  }
}

.situation-statistics .stat-card span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.situation-statistics .stat-card strong {
  grid-column: 2;
  grid-row: 1;
  margin: 0;
  font-size: 20px;
  line-height: 1;
}

.layer-filter-heading { margin: 12px 0 6px; }

@media (max-width: 1450px) and (min-width: 1201px) {
  .situation-workspace { grid-template-columns: 320px minmax(0, 1fr); }
}

@media (max-width: 1200px) and (min-width: 821px) {
  .situation-workspace { grid-template-columns: 300px minmax(0, 1fr); }
}

@media (max-width: 820px) {
  .situation-workspace { grid-template-columns: minmax(240px, 42%) minmax(0, 1fr); }
}
</style>
