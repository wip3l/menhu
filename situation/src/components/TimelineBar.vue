<template>
  <footer class="timeline-bar" :class="{ expanded: isExpanded, collapsed: !isExpanded }">
    <BottomPanelTabs />
    <div class="timeline-topline">
      <el-date-picker
        v-model="timeRange"
        class="timeline-date-range"
        type="datetimerange"
        range-separator="至"
        start-placeholder="开始时间"
        end-placeholder="结束时间"
        format="YYYY-MM-DD HH:mm:ss"
        popper-class="timeline-date-popper"
        :clearable="false"
        :editable="false"
        unlink-panels
      />
      <div class="timeline-controls" aria-label="时间轴控制">
        <button type="button" title="回到起点" aria-label="回到起点" @click="goToStart"><svg viewBox="0 0 24 24"><path :d="mdiSkipPrevious" /></svg></button>
        <button class="control-fast" type="button" title="快退" aria-label="快退" @click="step(-5)"><svg viewBox="0 0 24 24"><path :d="mdiRewind" /></svg></button>
        <button class="control-seconds" type="button" title="后退15秒" aria-label="后退15秒" @click="seekBySeconds(-15)"><svg viewBox="0 0 24 24"><path :d="mdiRestore" /></svg><span>15秒</span></button>
        <button type="button" title="单步后退" aria-label="单步后退" @click="step(-0.1)"><svg viewBox="0 0 24 24"><path :d="mdiStepBackward" /></svg></button>
        <button class="control-speed" type="button" :title="`播放速度 ${playbackSpeed}倍，点击切换`" :aria-label="`播放速度 ${playbackSpeed}倍`" @click="cyclePlaybackSpeed">{{ playbackSpeed }}倍</button>
        <button class="control-play" type="button" :title="playing ? '暂停' : '播放'" :aria-label="playing ? '暂停' : '播放'" @click="togglePlay">
          <svg viewBox="0 0 24 24"><path :d="playing ? mdiPause : mdiPlay" /></svg><span>{{ playing ? '暂停' : '播放' }}</span>
        </button>
        <button type="button" title="单步前进" aria-label="单步前进" @click="step(0.1)"><svg viewBox="0 0 24 24"><path :d="mdiStepForward" /></svg></button>
        <button class="control-seconds forward" type="button" title="前进15秒" aria-label="前进15秒" @click="seekBySeconds(15)"><svg viewBox="0 0 24 24"><path :d="mdiRestore" /></svg><span>15秒</span></button>
        <button class="control-fast" type="button" title="快进" aria-label="快进" @click="step(5)"><svg viewBox="0 0 24 24"><path :d="mdiFastForward" /></svg></button>
        <button type="button" title="回到实时" aria-label="回到实时" @click="goToLive"><svg viewBox="0 0 24 24"><path :d="mdiSkipNext" /></svg></button>
      </div>
      <div v-if="isLive" class="timeline-live-status" aria-label="当前实时状态">
        <span></span><strong>实时</strong><time>{{ liveDateTime }}</time>
      </div>
      <div class="timeline-settings"><button type="button" title="时间轴设置" aria-label="时间轴设置">⚙</button><button type="button" title="定位当前时间" aria-label="定位当前时间">◉</button></div>
      <div class="timeline-progress-control head-progress" :class="{ live: isLive }">
        <div class="progress-track-area">
          <div class="timeline-progress-rail"><span :style="{ width: `${entityState.timelineProgress}%` }"></span></div>
          <input v-model.number="entityState.timelineProgress" type="range" min="0" max="100" step="0.1" aria-label="统一时间指针" />
          <i :style="{ left: `${entityState.timelineProgress}%` }"></i>
          <span class="head-pointer-bridge" :style="{ left: `${entityState.timelineProgress}%` }"></span>
        </div>
      </div>
    </div>

    <div v-if="isExpanded" class="timeline-workspace">
      <div class="timeline-labels">
        <div class="label-spacer"><span>目标</span></div>
        <div
          v-for="entity in timelineTargets"
          :key="entity.id"
          class="timeline-label-row"
          :class="{ selected: isTimelineTargetSelected(entity) }"
          role="button"
          tabindex="0"
          :aria-pressed="isTimelineTargetSelected(entity)"
          @click="selectTimelineTarget(entity)"
          @keydown.enter.self.prevent="selectTimelineTarget(entity)"
          @keydown.space.self.prevent="selectTimelineTarget(entity)"
        >
          <span class="timeline-target-name">
            <svg :class="{ ship: isShipTarget(entity) }" :style="isShipTarget(entity) ? undefined : { fill: entity.color }" viewBox="0 0 24 24" aria-hidden="true"><path :d="isShipTarget(entity) ? mdiFerry : mdiAirplane" /></svg>
            <span>{{ entity.name }}</span>
          </span>
          <button type="button" title="移出时间轴" aria-label="移出时间轴" @click.stop="toggleTimelineTarget(entity.id)">×</button>
        </div>
      </div>
      <div class="timeline-canvas">
        <div class="timeline-track-area">
          <div class="time-ruler">
            <span v-for="tick in rulerTicks" :key="tick" :style="{ left: `${tick}%` }"><i></i><small>{{ formatTick(tick) }}</small></span>
          </div>
          <div v-for="entity in timelineTargets" :key="entity.id" class="timeline-data-row">
            <i v-for="(segment, index) in entity.timeline" :key="index" class="timeline-segment" :style="{ left: `${segment.start}%`, width: `${segment.width}%`, background: entity.color }"></i>
          </div>
          <div class="shared-cursor" :class="{ live: isLive }" :style="{ left: `${entityState.timelineProgress}%` }">
            <span v-if="!isLive" class="cursor-time-tooltip">{{ currentTime }}</span>
          </div>
        </div>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { mdiAirplane, mdiFastForward, mdiFerry, mdiPause, mdiPlay, mdiRestore, mdiRewind, mdiSkipNext, mdiSkipPrevious, mdiStepBackward, mdiStepForward } from '@mdi/js'
import { entityState, selectEntity, selectShip, timelineTargets, toggleTimelineTarget } from '../stores/entityStore'
import { bottomPanelState } from '../stores/bottomPanelStore'
import BottomPanelTabs from './BottomPanelTabs.vue'
import type { EntityTarget } from '../types/entity'
import type { ShipTarget } from '../types/ship'

const playing = ref(false)
const playbackSpeed = ref(1)
const playbackSpeeds = [0.5, 1, 2, 4]
const isExpanded = computed(() => bottomPanelState.expanded)
const now = ref(new Date())
const timeRange = ref<[Date, Date]>([
  new Date(2025, 8, 2, 0, 0, 34),
  new Date(2025, 8, 2, 1, 0, 34)
])
const rulerTicks = Array.from({ length: 13 }, (_, index) => (index / 12) * 100)
let timer: number | null = null
let clockTimer: number | null = window.setInterval(() => {
  now.value = new Date()
}, 1000)
const isLive = computed(() => entityState.timelineProgress >= 99.5)

function isShipTarget(entity: EntityTarget | ShipTarget): entity is ShipTarget {
  return 'imo' in entity
}

function selectTimelineTarget(entity: EntityTarget | ShipTarget) {
  if (isShipTarget(entity)) selectShip(entity.id)
  else selectEntity(entity.id)
}

function isTimelineTargetSelected(entity: EntityTarget | ShipTarget) {
  return isShipTarget(entity) ? entityState.selectedShipId === entity.id : entityState.selectedEntityId === entity.id
}

const liveDateTime = computed(() => {
  const value = now.value
  const date = [value.getFullYear(), value.getMonth() + 1, value.getDate()].map((item) => String(item).padStart(2, '0')).join('-')
  const time = [value.getHours(), value.getMinutes(), value.getSeconds()].map((item) => String(item).padStart(2, '0')).join(':')
  return `${date} ${time}`
})

const currentTime = computed(() => {
  if (isLive.value) return '实时'
  const seconds = Math.round(entityState.timelineProgress * 36)
  const minutes = Math.floor(seconds / 60)
  const remain = seconds % 60
  return `09-02 00:${String(minutes).padStart(2, '0')}:${String(remain).padStart(2, '0')}`
})

function formatTick(percent: number) {
  const minutes = Math.round(percent * 0.6)
  return `09-02 ${minutes === 60 ? '01:00' : `00:${String(minutes).padStart(2, '0')}`}`
}

function step(amount: number) {
  entityState.timelineProgress = Math.min(100, Math.max(0, entityState.timelineProgress + amount))
}

function seekBySeconds(seconds: number) {
  step((seconds / 3600) * 100)
}

function goToStart() {
  stopPlayback()
  entityState.timelineProgress = 0
}

function goToLive() {
  stopPlayback()
  entityState.timelineProgress = 100
}

function cyclePlaybackSpeed() {
  const currentIndex = playbackSpeeds.indexOf(playbackSpeed.value)
  playbackSpeed.value = playbackSpeeds[(currentIndex + 1) % playbackSpeeds.length]
}

function stopPlayback() {
  playing.value = false
  if (timer !== null) window.clearInterval(timer)
  timer = null
}

function togglePlay() {
  if (playing.value) {
    stopPlayback()
    return
  }
  if (entityState.timelineProgress >= 100) entityState.timelineProgress = 0
  playing.value = true
  timer = window.setInterval(() => {
    if (entityState.timelineProgress >= 100) {
      entityState.timelineProgress = 100
      stopPlayback()
      return
    }
    entityState.timelineProgress = Math.min(100, entityState.timelineProgress + 0.25 * playbackSpeed.value)
  }, 120)
}

onBeforeUnmount(() => {
  if (timer !== null) window.clearInterval(timer)
  if (clockTimer !== null) window.clearInterval(clockTimer)
  clockTimer = null
})
</script>
