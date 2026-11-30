<template>
  <section v-loading="loading" class="realtime-situation">
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <div class="stats-wrap" :class="{ collapsed: statsCollapsed }">
      <button class="stats-collapse" type="button" @click="statsCollapsed = !statsCollapsed">
        {{
          statsCollapsed
            ? `▾ ${$t('multiSourceFusion.statsCards.statsExpand')}`
            : `▴ ${$t('multiSourceFusion.statsCards.statsCollapse')}`
        }}
      </button>
      <div v-show="!statsCollapsed" class="situation-statistics">
        <div v-for="stat in statistics" :key="stat.label" class="stat-card">
          <span>{{ stat.label }}</span>
          <strong :style="{ color: stat.color }">{{ stat.value }}</strong>
          <small>{{ stat.note }}</small>
        </div>
      </div>
    </div>

    <div class="situation-workspace">
      <aside class="target-list" :class="{ collapsed: listCollapsed }">
        <div v-show="!listCollapsed" class="list-main">
          <div class="list-heading">
            <strong>实时融合态势目标</strong>
            <el-tag size="small" type="info">{{ visibleRecords.length }}</el-tag>
          </div>
          <div class="kind-filter-row">
            <button
              class="kind-chip"
              :class="{ active: !kindFilter }"
              @click="kindFilter = ''"
            >全部</button>
            <button
              v-for="opt in anchorOptions"
              :key="opt.kind"
              class="kind-chip"
              :class="{ active: kindFilter === opt.kind }"
              :style="kindFilter === opt.kind ? { color: opt.color, borderColor: opt.color } : {}"
              @click="toggleKindFilter(opt.kind)"
            ><i :style="{ background: opt.color }"></i>{{ opt.label }}</button>
          </div>
          <el-input
            v-model="keyword"
            clearable
            placeholder="搜索目标编号、型号或空域"
            aria-label="搜索目标编号、型号或空域"
          />
          <div ref="listRef" class="list-scroll">
            <template v-for="group in groups" :key="group.kind">
              <h3 v-if="groups.length > 1">
                <i class="group-dot" :style="{ background: groupColor(group.kind) }"></i>
                {{ group.label }} <span>({{ group.records.length }})</span>
              </h3>
              <button
                v-for="record in group.records"
                :key="record.key"
                class="target-card"
                :class="{ selected: selectedKey === record.key }"
                :data-kind="record.kind"
                @click="selectRecord(record)"
              >
                <div>
                  <strong><i :style="{ background: colors[record.kind] }"></i>{{ record.id }}</strong>
                  <span class="type-badge" :style="{ color: colors[record.kind] }">
                    {{
                      record.kind === 'fused'
                        ? (record.hasAdsb
                            ? 'ADS-B锁定'
                            : `载荷推理 · ${record.probability ?? Math.round((record.confidence || 0) * 100)}%`)
                        : optionLabel(sourceTypes, record.type)
                    }}
                  </span>
                </div>
                <p>
                  {{ record.kind === 'fused' ? targetNameLabel(record.name) : deviceLabel(record) }}
                </p>
                <div class="card-secondary">
                  <span>{{ record.model || record.properties?.model || '待融合判定' }}</span>
                  <span>{{ formatNumber(record.speed) }} km/h</span>
                </div>
              </button>
            </template>
            <el-empty
              v-if="!visibleRecords.length"
              :description="$t('multiSourceFusion.noData')"
              :image-size="64"
            />
          </div>
        </div>
      </aside>

      <div class="map-workspace">
        <div class="map-body">
          <button
            class="list-collapse-toggle"
            type="button"
            :title="listCollapsed ? '展开目标列表' : '收起目标列表'"
            @click="toggleListCollapsed"
          >{{ listCollapsed ? '›' : '‹' }}</button>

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
          >
            <template #map-tools>
              <el-popover
                v-model:visible="layerSettingsOpen"
                placement="bottom-end"
                :width="220"
                trigger="click"
              >
                <template #reference>
                  <button class="layer-settings-btn map-tool-btn" type="button">
                    <i class="iconfont icon-layer"></i>
                    图层
                    <span class="layer-active-count">{{ activeLayerCount }}</span>
                  </button>
                </template>
                <div class="layer-settings-panel">
                  <div class="layer-settings-group">
                    <div class="layer-settings-title">目标类别</div>
                    <el-checkbox
                      v-for="layer in layerOptions"
                      :key="layer.kind"
                      v-model="layers[layer.kind]"
                      size="small"
                    >
                      <i class="layer-dot" :style="{ background: colors[layer.kind] }"></i>
                      {{ layer.label }} ({{ layer.count }})
                    </el-checkbox>
                  </div>
                  <el-divider />
                  <div class="layer-settings-group">
                    <div class="layer-settings-title">地图元素</div>
                    <el-checkbox v-model="showTracks" size="small">显示航迹</el-checkbox>
                    <el-checkbox v-model="showGrid" size="small">经纬网格</el-checkbox>
                    <el-checkbox v-model="satellite" size="small">卫星影像底图</el-checkbox>
                  </div>
                </div>
              </el-popover>
            </template>
          </situation-map>

          <!-- 核心功能：触发目标融合实时弹出提示 -->
          <transition-group name="fusion-toast" tag="div" class="fusion-toast-stack">
            <div
              v-for="toast in activeToasts"
              :key="toast.uid"
              class="fusion-toast-card"
              :class="toast.hasAdsb ? 'is-adsb' : 'is-osint'"
              role="status"
            >
              <div class="fusion-toast-head">
                <span class="fusion-toast-badge">
                  <i></i>
                  {{ toast.hasAdsb ? 'ADS-B 轨迹融合触发' : '多源融合 · 开源情报推理触发' }}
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
                  {{
                    toast.hasAdsb
                      ? `${toast.targetId} 融合目标，型号为 ${toast.model}（ADS-B锁定）`
                      : `${toast.targetId} 融合目标，型号为 ${toast.model}，概率 ${toast.probability}%`
                  }}
                </strong>
              </div>
              <p class="fusion-toast-sub">
                {{ toast.methodDetail }}
              </p>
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

          <!-- 融合事件与融合异常消息盒子（替代旧民航一致性告警） -->
          <div
            v-if="eventItems.length"
            class="alert-dock"
            :class="{ expanded: alertOpen, 'detail-open': !!selected }"
          >
            <transition name="alert-dock-pop">
              <div v-if="alertOpen" class="alert-dock-panel">
                <div class="alert-dock-head">
                  <span class="alert-dock-title">
                    <i class="civil-alert-dot"></i>融合动态与异常提示 {{ eventItems.length }} 条
                  </span>
                  <button
                    class="alert-dock-close"
                    type="button"
                    title="收起"
                    @click="alertOpen = false"
                  >×</button>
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

          <!-- 右侧目标详情面板 -->
          <aside v-if="selected" class="situation-detail">
            <div class="detail-heading">
              <strong>目标融合详情</strong>
              <el-button link aria-label="关闭" @click="selectedKey = ''">×</el-button>
            </div>
            <div class="detail-scroll">
              <div class="detail-id-row">
                <h2>{{ selected.id }}</h2>
                <el-tag
                  size="small"
                  :type="selected.kind === 'fused' ? (selected.hasAdsb ? 'success' : 'warning') : 'info'"
                  effect="dark"
                >
                  {{
                    selected.kind === 'fused'
                      ? (selected.hasAdsb ? 'ADS-B 融合锁定' : '载荷 + 开源库推理')
                      : optionLabel(sourceTypes, selected.type)
                  }}
                </el-tag>
              </div>
              <p class="detail-name">
                {{ selected.kind === 'fused' ? targetNameLabel(selected.name) : deviceLabel(selected) }}
              </p>

              <!-- 融合目标型号判定与候选概率分布 -->
              <template v-if="selected.kind === 'fused'">
                <div class="verdict-box">
                  <div class="verdict-top">
                    <span>判定型号</span>
                    <strong>
                      {{
                        selected.hasAdsb
                          ? selected.model
                          : `${selected.model} · ${selected.probability ?? Math.round((selected.confidence || 0) * 100)}%`
                      }}
                    </strong>
                  </div>
                  <template v-if="!selected.hasAdsb">
                    <div
                      v-for="cand in selected.inference?.candidates || []"
                      :key="cand.model"
                      class="mini-cand-row"
                    >
                      <div class="mini-cand-head">
                        <span>{{ cand.model }}</span>
                        <b>{{ cand.probability }}%</b>
                      </div>
                      <div class="mini-cand-bar">
                        <i :style="{ width: `${cand.probability}%` }"></i>
                      </div>
                    </div>
                  </template>
                  <p v-else class="adsb-lock-note">
                    ADS-B ({{ selected.callsign || selected.adsbIcao }}) 轨迹融合直接锁定型号
                  </p>
                </div>

                <div class="detail-cross-actions">
                  <a
                    v-if="selected.osintId"
                    class="cross-btn cross-btn--osint"
                    :href="osintUrl(selected.osintId)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    开源情报档案 ↗
                  </a>
                  <a
                    class="cross-btn cross-btn--situation"
                    :href="situationUrl(selected.id)"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    战场态势研判 ↗
                  </a>
                </div>
              </template>

              <h3>运动与位置状态</h3>
              <dl>
                <template v-for="item in selectedInfo" :key="item.label">
                  <dt>{{ item.label }}</dt>
                  <dd>{{ item.value }}</dd>
                </template>
              </dl>

              <template v-if="selected.kind === 'fused'">
                <h3>参与融合多源（{{ memberCount(selected) }}）</h3>
                <button
                  v-for="member in selected.members"
                  :key="member.vid || `${member.type}:${member.id}`"
                  class="member-card"
                  @click="detailSource = member"
                >
                  <span>{{ optionLabel(sourceTypes, member.type) }}</span>
                  <strong>{{ member.id }} · {{ member.name }}</strong>
                  <small>{{ member.detailText || deviceLabel(member) }}</small>
                </button>
                <el-button type="primary" class="full-detail" @click="viewResult(selected.id)">
                  查看完整融合与推理记录
                </el-button>
              </template>
              <template v-else>
                <h3>{{ $t('multiSourceFusion.objectAttributes') }}</h3>
                <dl>
                  <template v-for="(value, key) in selected.properties" :key="key">
                    <dt>{{ attributeLabel(key) }}</dt>
                    <dd>{{ translateValue(value) }}</dd>
                  </template>
                </dl>
                <el-button type="primary" class="full-detail" @click="detailSource = selected">
                  {{ $t('multiSourceFusion.sourceDetail') }}
                </el-button>
              </template>
            </div>
          </aside>
        </div>

        <footer class="playback-toolbar">
          <span>轨迹推演回放</span>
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
import { ref, reactive, computed, nextTick, onBeforeUnmount, onActivated, onDeactivated, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import SituationMap from '../components/SituationMap.vue'
import SourceDetail from '../components/SourceDetail.vue'
import { fusionService } from '../services/fusion.js'
import { realtimeEngine } from '../services/realtime.js'
import { sourceTypes } from '../data/demo.js'
import {
  formatNumber,
  formatPosition,
  formatMotion,
  targetNameLabel,
  deviceLabel,
  optionLabel,
  translateValue,
  memberCount,
} from '../utils/format.js'
import { buildOsintUrl, buildSubsystemUrl } from '../../../../../src/shared/ew-knowledge-bridge.js'

const { t, te } = useI18n()
const attributeLabel = (key) =>
  te(`multiSourceFusion.attrs.${key}`) ? t(`multiSourceFusion.attrs.${key}`) : key
const router = useRouter()

const osintUrl = (id) => buildOsintUrl('equipment', id)
const situationUrl = (targetId) => buildSubsystemUrl('situation', `?targetId=${encodeURIComponent(targetId)}`)

const snapshot = ref({ targets: [], sources: [], sourceTotal: 0, businessTime: '', stats: {} })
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
const layerSettingsOpen = ref(false)

// ---------- 实时融合触发弹出提示队列 ----------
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
    (target.hasAdsb
      ? `依据：ADS-B (${target.callsign || target.adsbIcao}) 与雷情航迹融合锁定`
      : `依据：无 ADS-B，由 ${[target.radarModel, target.commModel].filter(Boolean).join(' + ')} 匹配开源情报库推理`)
  const toast = {
    uid,
    targetId: target.id,
    model: target.model,
    probability: prob,
    hasAdsb: Boolean(target.hasAdsb),
    osintId: target.osintId || '',
    methodDetail,
    time: (target.businessTime || '').slice(11, 19) || new Date().toTimeString().slice(0, 8),
  }
  activeToasts.value = [toast, ...activeToasts.value].slice(0, 3)
  fusionHistoryEvents.value.unshift({
    key: `ft-${uid}`,
    level: target.hasAdsb ? 'medium' : 'high',
    tag: '融合',
    targetId: target.id,
    label: target.hasAdsb
      ? `${target.id} 融合目标，型号为 ${target.model}（ADS-B锁定）`
      : `${target.id} 融合目标，型号为 ${target.model}，概率 ${prob}%`,
    detail: methodDetail,
  })
  const timer = setTimeout(() => {
    dismissToast(uid)
  }, 11000)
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

// 后台全自动轨迹融合引擎：监测待融合独立多源对象，达标后自动融合并推送提示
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
  autoFusionTimer = setInterval(() => {
    runAutoFusionStep()
  }, 10000)
}

// ---------- 融合动态与异常消息盒子 ----------
const alertOpen = ref(false)
const alertFilter = ref('')

const eventItems = computed(() => {
  const list = [...fusionHistoryEvents.value]
  for (const target of snapshot.value.targets || []) {
    if (target.anomalyTags?.length) {
      list.push({
        key: `an-${target.id}`,
        level: target.anomalyTags.some((x) => /火控|干扰|低空/.test(x)) ? 'high' : 'medium',
        tag: '异常',
        targetId: target.id,
        label: `${target.id} (${target.model}) · ${target.anomalyTags.join(' / ')}`,
        detail: target.hasAdsb
          ? `${target.region || ''} · ADS-B锁定`
          : `${target.region || ''} · 概率 ${target.probability ?? Math.round((target.confidence || 0) * 100)}%`,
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

// ---------- 图层与筛选 ----------
const layers = reactive({
  fused: true,
  radarTrack: true,
  radarEmitter: true,
  communication: true,
  other: true,
})

const colors = {
  fused: '#f0c53a',
  radarTrack: '#64b8ff',
  adsb: '#17c7bb',
  radarEmitter: '#ef7777',
  communication: '#aa87f5',
  other: '#9ba8b8',
}

const frame = ref(4)
const playing = ref(false)
const playbackSpeed = ref(1)
let playbackTimer
let requestId = 0
let active = true
let initialToastTimer = null

const frameCount = computed(() =>
  Math.max(
    2,
    ...(snapshot.value.targets || [])
      .concat(snapshot.value.sources || [])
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
    ...(snapshot.value.sources || []).map((record) => ({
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

const kindFilter = ref('')

const visibleRecords = computed(() =>
  records.value.filter(
    (record) =>
      (record.kind === 'adsb' ? layers.other : layers[record.kind]) &&
      (!kindFilter.value ||
        (kindFilter.value === 'other'
          ? record.kind === 'adsb' || record.kind === 'other'
          : record.kind === kindFilter.value)) &&
      `${record.id} ${targetNameLabel(record.name) || ''} ${record.model || ''} ${record.region || ''} ${deviceLabel(record)}`
        .toLowerCase()
        .includes(keyword.value.trim().toLowerCase())
  )
)

const selected = computed(() => visibleRecords.value.find((record) => record.key === selectedKey.value))

const anchorOptions = computed(() => [
  { kind: 'fused', label: '融合目标', color: colors.fused },
  { kind: 'radarEmitter', label: '雷达辐射源', color: colors.radarEmitter },
  { kind: 'communication', label: '通信目标', color: colors.communication },
  { kind: 'radarTrack', label: '雷情航迹', color: colors.radarTrack },
  { kind: 'other', label: 'ADS-B', color: colors.adsb },
])

const groups = computed(() =>
  anchorOptions.value
    .map((opt) => ({
      kind: opt.kind,
      label: opt.label,
      records: visibleRecords.value.filter((record) =>
        opt.kind === 'other' ? record.kind === 'adsb' || record.kind === 'other' : record.kind === opt.kind
      ),
    }))
    .filter((group) => group.records.length > 0)
)

const layerOptions = computed(() => [
  { kind: 'fused', label: '已融合目标', count: (snapshot.value.targets || []).length },
  { kind: 'radarTrack', label: '未融合雷情航迹', count: (snapshot.value.sources || []).filter((r) => r.type === 'radarTrack').length },
  { kind: 'radarEmitter', label: '未融合雷达辐射源', count: (snapshot.value.sources || []).filter((r) => r.type === 'radarEmitter').length },
  { kind: 'communication', label: '未融合通信目标', count: (snapshot.value.sources || []).filter((r) => r.type === 'communication').length },
  { kind: 'other', label: '未融合 ADS-B', count: (snapshot.value.sources || []).filter((r) => r.type === 'adsb' || r.type === 'other').length },
])

const toggleKindFilter = (kind) => {
  kindFilter.value = kindFilter.value === kind ? '' : kind
}
const groupColor = (kind) => colors[kind] || colors.other
const activeLayerCount = computed(() => {
  const kindCount = Object.values(layers).filter(Boolean).length
  const mapCount = [showTracks.value, showGrid.value, satellite.value].filter(Boolean).length
  return kindCount + mapCount
})

let savedListScroll = 0
const toggleListCollapsed = () => {
  if (!listCollapsed.value) savedListScroll = listRef.value?.scrollTop || 0
  listCollapsed.value = !listCollapsed.value
  if (!listCollapsed.value)
    setTimeout(() => {
      if (listRef.value) listRef.value.scrollTop = savedListScroll
    }, 230)
}

const statistics = computed(() => {
  const { targets = [], sources = [], stats = {} } = snapshot.value
  return [
    {
      label: '实时融合目标',
      value: stats.fusionTargetCount ?? targets.length,
      note: `覆盖 ${stats.fusedSourceCount ?? 0} 个多源侦察对象`,
      color: colors.fused,
    },
    {
      label: 'ADS-B 融合锁定',
      value: stats.adsbLockedCount ?? targets.filter((x) => x.hasAdsb).length,
      note: '轨迹关联命中 · 直接确定型号',
      color: '#1ebb6c',
    },
    {
      label: '载荷 + 开源库推理',
      value: stats.osintInferredCount ?? targets.filter((x) => !x.hasAdsb).length,
      note: '无 ADS-B · 雷达/通信载荷匹配推荐',
      color: '#64b8ff',
    },
    {
      label: '待融合独立多源',
      value: stats.unfusedSourceCount ?? sources.length,
      note: '融合算法引擎全自动关联监测中',
      color: colors.communication,
    },
  ]
})

const selectedInfo = computed(() =>
  selected.value
    ? [
        { label: '最新位置', value: formatPosition(selected.value) },
        { label: '运动参数', value: formatMotion(selected.value) },
        { label: '空域区域', value: selected.value.region || '摩洛哥—阿尔及利亚边境空域' },
        { label: '更新时间', value: selected.value.businessTime },
      ]
    : []
)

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
    kindFilter.value = ''
    frame.value = frameCount.value - 1
    await nextTick()
    mapRef.value?.resetView?.()
    if (!hasShownWelcomeToast && result.targets?.length) {
      hasShownWelcomeToast = true
      initialToastTimer = setTimeout(() => {
        if (active && result.targets?.[0]) {
          pushFusionToast(result.targets[0])
        }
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
.trigger-fusion-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 4px;
  border: 1px solid rgba(240, 197, 58, 0.65);
  background: linear-gradient(135deg, rgba(240, 197, 58, 0.24), rgba(23, 199, 187, 0.16));
  color: #ffe380;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  transition: transform 0.15s, border-color 0.15s, background 0.15s;
  &:hover {
    border-color: #f0c53a;
    background: linear-gradient(135deg, rgba(240, 197, 58, 0.36), rgba(23, 199, 187, 0.24));
    transform: translateY(-1px);
  }
}

/* 实时目标融合弹出提示栈 */
.fusion-toast-stack {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 35;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(500px, calc(100% - 48px));
  pointer-events: none;
}
.fusion-toast-card {
  pointer-events: auto;
  padding: 12px 14px;
  border-radius: 6px;
  border: 1px solid rgba(240, 197, 58, 0.65);
  border-left: 4px solid #f0c53a;
  background: rgba(8, 20, 34, 0.94);
  backdrop-filter: blur(8px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.52);
  &.is-adsb {
    border-color: rgba(30, 187, 108, 0.6);
    border-left-color: #1ebb6c;
    .fusion-toast-badge {
      color: #4ee396;
      i {
        background: #1ebb6c;
      }
    }
  }
}
.fusion-toast-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: #8ba6be;
  time {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
  }
}
.fusion-toast-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: #f6ce63;
  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #f0c53a;
    animation: civil-alert-pulse 1.6s ease-out infinite;
  }
}
.fusion-toast-close {
  border: 0;
  background: transparent;
  color: #8ba6be;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  &:hover {
    color: #fff;
  }
}
.fusion-toast-headline {
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.45;
  color: #f0f7ff;
  strong {
    font-weight: 600;
  }
}
.fusion-toast-sub {
  margin: 4px 0 10px;
  font-size: 12px;
  color: #9ab3ca;
}
.fusion-toast-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.toast-btn-primary,
.toast-btn-osint,
.toast-btn-situation {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border-radius: 4px;
  font-size: 12px;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
}
.toast-btn-primary {
  background: rgba(100, 184, 255, 0.22);
  border-color: rgba(100, 184, 255, 0.55);
  color: #b7deff;
  &:hover {
    background: rgba(100, 184, 255, 0.34);
  }
}
.toast-btn-osint {
  background: rgba(23, 199, 187, 0.16);
  border-color: rgba(23, 199, 187, 0.5);
  color: #62e6dc;
}
.toast-btn-situation {
  background: rgba(240, 197, 58, 0.16);
  border-color: rgba(240, 197, 58, 0.5);
  color: #ffe07c;
}
.fusion-toast-enter-active,
.fusion-toast-leave-active {
  transition: all 0.25s ease;
}
.fusion-toast-enter-from,
.fusion-toast-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.97);
}

.detail-id-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  h2 {
    margin: 0;
  }
}
.detail-name {
  margin: 8px 0 12px;
  color: var(--custom-text-color-secondary);
}
.verdict-box {
  padding: 12px;
  border-radius: 6px;
  background: rgba(16, 34, 56, 0.72);
  border: 1px solid rgba(100, 184, 255, 0.28);
  margin-bottom: 12px;
}
.verdict-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  span {
    font-size: 11px;
    color: #8ea7bf;
  }
  strong {
    font-size: 13px;
    color: #ffe07c;
  }
}
.mini-cand-row {
  margin-bottom: 7px;
  &:last-of-type {
    margin-bottom: 0;
  }
}
.mini-cand-head {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 3px;
  color: #cfe0ef;
  b {
    color: #64b8ff;
    font-variant-numeric: tabular-nums;
  }
}
.mini-cand-bar {
  height: 5px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
  i {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, #3c98ff, #17c7bb);
    border-radius: 3px;
  }
}
.adsb-lock-note {
  margin: 0;
  font-size: 12px;
  color: #6ee7a8;
}
.detail-cross-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 14px;
}
.cross-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  border-radius: 4px;
  font-size: 12px;
  text-decoration: none;
  border: 1px solid transparent;
  &--osint {
    background: rgba(23, 199, 187, 0.16);
    border-color: rgba(23, 199, 187, 0.45);
    color: #62e6dc;
  }
  &--situation {
    background: rgba(100, 184, 255, 0.16);
    border-color: rgba(100, 184, 255, 0.45);
    color: #8cc9ff;
  }
}

.civil-alert-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef7777;
  animation: civil-alert-pulse 1.8s ease-out infinite;
}
.alert-dock {
  position: absolute;
  right: 14px;
  bottom: 14px;
  z-index: 30;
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
  height: 34px;
  padding: 0 10px 0 12px;
  border-radius: 17px;
  border: 1px solid rgba(240, 197, 58, 0.5);
  background: var(--custom-bg-color);
  color: var(--custom-text-color-regular);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  i {
    font-size: 15px;
    color: #f0c53a;
  }
}
.alert-dock-badge {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: #ef7777;
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.alert-dock-panel {
  width: 340px;
  max-height: min(58vh, 420px, calc(100vh - 320px));
  display: flex;
  flex-direction: column;
  border-radius: 6px;
  border: 1px solid var(--custom-border-color);
  background: var(--custom-bg-color);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  overflow: hidden;
}
.alert-dock-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 8px 9px 12px;
  border-bottom: 1px solid var(--custom-border-color-light);
  background: var(--custom-fill-color-light);
}
.alert-dock-title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #f6ce63;
}
.alert-dock-close {
  width: 20px;
  height: 20px;
  border: 0;
  background: transparent;
  color: var(--custom-text-color-secondary);
  font-size: 16px;
  cursor: pointer;
}
.alert-dock-tabs {
  display: flex;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--custom-border-color-light);
  button {
    flex: 1;
    padding: 3px 0;
    border-radius: 3px;
    border: 1px solid var(--custom-border-color);
    background: transparent;
    color: var(--custom-text-color-secondary);
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    span {
      margin-left: 4px;
    }
    &.active {
      border-color: var(--custom-color-primary);
      background: var(--custom-fill-color-light);
      color: var(--custom-color-primary);
    }
  }
}
.alert-dock-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px;
  overflow-y: auto;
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
      padding: 0 4px;
      border-radius: 2px;
      background: rgba(239, 119, 119, 0.22);
      color: #ef7777;
      font-style: normal;
      font-size: 10px;
      line-height: 16px;
    }
    b {
      overflow: hidden;
      color: var(--custom-text-color-primary);
      font-size: 12px;
      font-weight: 500;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  small {
    color: var(--custom-text-color-secondary);
    font-size: 11px;
    line-height: 15px;
  }
  &.lv-medium {
    border-color: rgba(230, 176, 29, 0.3);
    border-left-color: #e6b01d;
    background: rgba(230, 176, 29, 0.07);
    em {
      background: rgba(230, 176, 29, 0.22);
      color: #e6b01d;
    }
  }
}
.alert-dock-empty {
  margin: 18px 0;
  color: var(--custom-text-color-placeholder);
  font-size: 12px;
  text-align: center;
}
.alert-dock-pop-enter-active,
.alert-dock-pop-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.alert-dock-pop-enter-from,
.alert-dock-pop-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}
@keyframes civil-alert-pulse {
  0% { box-shadow: 0 0 0 0 rgba(240, 197, 58, 0.7); }
  70% { box-shadow: 0 0 0 7px rgba(240, 197, 58, 0); }
  100% { box-shadow: 0 0 0 0 rgba(240, 197, 58, 0); }
}

.realtime-situation {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--custom-text-color-primary);
  background: var(--custom-bg-color);
}
.stats-wrap {
  position: relative;
  flex-shrink: 0;
  .stats-collapse {
    position: absolute;
    right: 24px;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 4px;
    height: 18px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--custom-text-color-secondary);
    cursor: pointer;
    font-size: 12px;
    &:hover {
      color: var(--custom-color-primary);
    }
  }
  &.collapsed {
    padding: 8px 24px;
    .stats-collapse {
      position: static;
      float: right;
      height: auto;
    }
  }
}
.situation-statistics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  padding: 16px 24px;
  flex-shrink: 0;
}
.stat-card {
  padding: 12px 16px;
  background: var(--custom-fill-color-lighter);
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
    font-size: 24px;
    font-weight: 500;
    margin: 5px 0;
  }
  small {
    line-height: 1.45;
  }
}
.situation-workspace {
  display: flex;
  flex: 1;
  min-height: 0;
  border-top: 1px solid var(--custom-border-color-light);
}
.target-list {
  width: 288px;
  flex-shrink: 0;
  display: flex;
  border-right: 1px solid var(--custom-border-color-light);
  transition: width 0.2s ease;
  &.collapsed {
    width: 0;
    border-right: none;
  }
}
.list-collapse-toggle {
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 18px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--custom-border-color-light);
  border-left: none;
  border-radius: 0 4px 4px 0;
  background: var(--custom-bg-color);
  color: var(--custom-text-color-secondary);
  cursor: pointer;
  z-index: 3;
}
.kind-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin: 2px 0 10px;
}
.kind-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 3px;
  border: 1px solid var(--custom-border-color-light);
  background: var(--custom-fill-color-lighter);
  color: var(--custom-text-color-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  &.active {
    background: var(--custom-color-primary-light-9);
    color: var(--custom-color-primary);
    border-color: var(--custom-color-primary);
  }
}
.list-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 14px 12px 0;
}
.list-heading,
.detail-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 14px;
}
.list-scroll {
  overflow: auto;
  flex: 1;
  margin-top: 8px;
  padding-bottom: 12px;
  h3 {
    font-weight: 500;
    font-size: 12px;
    color: var(--custom-text-color-secondary);
    margin: 14px 0 8px;
  }
}
.target-card {
  display: block;
  width: 100%;
  text-align: left;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: var(--custom-fill-color-light);
  color: inherit;
  padding: 10px 12px;
  margin-bottom: 8px;
  cursor: pointer;
  font: inherit;
  &:hover,
  &.selected {
    border-color: var(--custom-color-primary);
    background: var(--custom-color-primary-light-9);
  }
  > div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  strong {
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  i {
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  p {
    margin: 6px 0;
    font-size: 12px;
  }
  .type-badge {
    font-size: 10px;
  }
  .card-secondary {
    font-size: 11px;
    color: var(--custom-text-color-secondary);
  }
}
.map-workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.layer-settings-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 4px;
  border: 1px solid var(--custom-border-color);
  background: var(--custom-bg-color);
  color: var(--custom-text-color-regular);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  i {
    font-size: 14px;
    color: var(--custom-color-primary);
  }
}
.layer-active-count {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--custom-color-primary);
  color: #081525;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}
.layer-settings-panel {
  display: flex;
  flex-direction: column;
  gap: 4px;
  .el-divider {
    margin: 8px 0;
  }
}
.layer-settings-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  .el-checkbox {
    margin-right: 0;
    height: 28px;
  }
}
.layer-settings-title {
  margin-bottom: 4px;
  font-size: 11px;
  color: var(--custom-text-color-placeholder);
}
.layer-dot,
.group-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-right: 5px;
  border-radius: 50%;
}
.map-body {
  flex: 1;
  min-height: 0;
  position: relative;
  display: flex;
  :deep(.situation-map) {
    flex: 1;
    min-width: 0;
  }
}
.situation-detail {
  position: relative;
  flex-shrink: 0;
  width: 332px;
  background: var(--custom-bg-color);
  border-left: 1px solid var(--custom-border-color-light);
  box-shadow: -6px 0 18px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
  .detail-heading {
    padding: 12px 16px;
    margin: 0;
    border-bottom: 1px solid var(--custom-border-color-light);
    .el-button {
      font-size: 22px;
    }
  }
}
.detail-scroll {
  padding: 16px;
  overflow: auto;
  h2 {
    font-size: 17px;
    font-weight: 500;
  }
  p {
    font-size: 12px;
    line-height: 1.6;
  }
  h3 {
    font-size: 13px;
    font-weight: 500;
    margin: 16px 0 10px;
  }
  dl {
    display: grid;
    grid-template-columns: 78px minmax(0, 1fr);
    gap: 8px;
    font-size: 12px;
    line-height: 1.6;
  }
  dt {
    color: var(--custom-text-color-secondary);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
}
.member-card {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  color: inherit;
  background: var(--custom-fill-color-light);
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  padding: 10px;
  margin-bottom: 8px;
  cursor: pointer;
  font-size: 12px;
  &:hover {
    border-color: var(--custom-color-primary);
  }
  span,
  small {
    color: var(--custom-text-color-secondary);
  }
}
.full-detail {
  margin-top: 10px;
  width: 100%;
}
.playback-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px;
  border-top: 1px solid var(--custom-border-color-light);
  font-size: 12px;
  .el-slider {
    flex: 1;
    min-width: 80px;
    margin: 0 12px;
  }
  time {
    color: var(--custom-text-color-secondary);
    white-space: nowrap;
  }
}
</style>
