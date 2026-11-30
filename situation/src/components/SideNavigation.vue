<template>
  <aside ref="navRoot" class="side-nav">
    <div class="nav-logo" aria-label="系统标识" title="战场态势分析研判系统">
      <img src="../static/logo/logo-animated.svg" alt="系统标识" />
    </div>

    <div class="nav-group">
      <button
        v-for="item in upperModules"
        :key="item.id"
        class="nav-button"
        :class="{
          active: isUpperActive(item.id),
          'has-unread-alert': hasAlertAccent(item.id),
        }"
        type="button"
        :data-nav="item.id"
        :aria-label="item.title"
        :title="item.title"
        @click="handleUpperClick(item.id)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path :d="item.icon" />
        </svg>
        <span
          v-if="item.id === 'threat' && highThreatCount"
          class="map-alert-badge"
          :aria-label="`${highThreatCount}个高危目标`"
        >{{ highThreatCount }}</span>
        <span
          v-else-if="item.id === 'alerts' && unreadAlertCount"
          class="map-alert-badge"
          :aria-label="`${unreadAlertCount}条未读告警`"
        >{{ unreadAlertCount }}</span>
      </button>
    </div>

    <div class="nav-spacer"></div>

    <div class="nav-group system">
      <button
        class="nav-button"
        :class="{ active: settingsOpen }"
        aria-label="设置"
        title="界面设置"
        @click="settingsOpen = !settingsOpen"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path :d="mdiCogOutline" />
        </svg>
      </button>
    </div>

    <button
      class="nav-button"
      type="button"
      aria-label="返回门户首页"
      title="返回门户首页"
      @click="backToPortal"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path :d="mdiArrowLeft" />
      </svg>
    </button>

    <div v-if="settingsOpen" class="language-popover" role="dialog" aria-label="界面语言" @click.stop>
      <header class="language-popover-head">
        <span class="language-popover-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiTranslate" /></svg></span>
        <strong>界面语言</strong>
      </header>
      <div class="language-options">
        <button
          v-for="option in languageOptions"
          :key="option.code"
          type="button"
          class="language-option"
          :class="{ active: languageState.current === option.code }"
          @click="setLanguage(option.code)"
        >
          <span class="language-option-mark">{{ option.mark }}</span>
          <span class="language-option-copy"><strong>{{ option.label }}</strong><small>{{ option.description }}</small></span>
          <i aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  mdiArrowLeft,
  mdiBellOutline,
  mdiCogOutline,
  mdiCrosshairsGps,
  mdiHistory,
  mdiRobotOutline,
  mdiShieldCheckOutline,
  mdiTranslate,
} from '@mdi/js'
import { languageState, setLanguage, type LanguageCode } from '../stores/languageStore'
import { mapToolState, selectMapTool } from '../stores/mapToolStore'
import { activeBottomTab, bottomPanelState, openActivityTab } from '../stores/bottomPanelStore'
import { unreadAlertCount } from '../stores/alertStore'
import { highThreatCount } from '../stores/battleAssessmentStore'

const navRoot = ref<HTMLElement | null>(null)
const settingsOpen = ref(false)
const languageOptions: Array<{ code: LanguageCode; mark: string; label: string; description: string }> = [
  { code: 'zh-CN', mark: '中', label: '中文', description: '简体中文' },
]

const upperModules = [
  { id: 'threat', title: '目标威胁评估与意图研判', icon: mdiCrosshairsGps },
  { id: 'defense', title: '我方防务与警戒圈设置', icon: mdiShieldCheckOutline },
  { id: 'alerts', title: '事件告警', icon: mdiBellOutline },
  { id: 'baseline', title: '历史规律基线比对工作台', icon: mdiHistory },
  { id: 'assistant', title: '智能辅助决策助手', icon: mdiRobotOutline },
]

function isUpperActive(id: string) {
  if (id === 'threat') return mapToolState.activeTool === '威胁研判'
  if (id === 'defense') return mapToolState.activeTool === '我方防务'
  if (id === 'alerts') return mapToolState.activeTool === '事件告警'
  if (id === 'baseline') return activeBottomTab.value?.kind === 'activity' && bottomPanelState.expanded
  if (id === 'assistant') return mapToolState.activeTool === '智能助手'
  return false
}

function hasAlertAccent(id: string) {
  if (id === 'threat') return highThreatCount.value > 0
  if (id === 'alerts') return unreadAlertCount.value > 0
  return false
}

function handleUpperClick(id: string) {
  if (id === 'threat') selectMapTool('威胁研判')
  else if (id === 'defense') selectMapTool('我方防务')
  else if (id === 'alerts') selectMapTool('事件告警')
  else if (id === 'assistant') selectMapTool('智能助手')
  else if (id === 'baseline') {
    if (activeBottomTab.value?.kind === 'activity' && bottomPanelState.expanded) {
      bottomPanelState.expanded = false
    } else {
      openActivityTab('', '历史规律基线比对')
    }
  }
}

function backToPortal() {
  window.location.href = '../'
}

function handleDocumentClick(event: MouseEvent) {
  if (!(event.target instanceof Node) || !navRoot.value?.contains(event.target)) settingsOpen.value = false
}

onMounted(() => document.addEventListener('click', handleDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', handleDocumentClick))
</script>
