<template>
  <aside v-if="alertState.notificationVisible && alert" class="alert-notification" :class="levelClass(alert.level)" aria-live="polite" aria-label="新增告警提示">
    <span class="notification-icon"><svg viewBox="0 0 24 24"><path :d="mdiBellRingOutline" /></svg></span>
    <div><small>新增{{ alert.level }}等级告警</small><strong>{{ alert.title }}</strong><button type="button" @click="openAlertDetail(alert.id)">查看详情 →</button></div>
    <button type="button" class="notification-close" title="收起告警提示" aria-label="收起告警提示" @click="alertState.notificationVisible = false">×</button>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { mdiBellRingOutline } from '@mdi/js'
import { alertState, openAlertDetail } from '../stores/alertStore'
import type { AlertLevel } from '../mock/alertData'
const alert = computed(() => alertState.alerts.find((item) => item.unread))
function levelClass(level: AlertLevel) { return `level-${level === '高' ? 'high' : level === '中' ? 'medium' : 'low'}` }
let showTimer: number | undefined
let hideTimer: number | undefined
onMounted(() => {
  showTimer = window.setTimeout(() => {
    if (!alert.value) return
    alertState.notificationVisible = true
    hideTimer = window.setTimeout(() => { alertState.notificationVisible = false }, 8000)
  }, 1200)
})
onBeforeUnmount(() => { window.clearTimeout(showTimer); window.clearTimeout(hideTimer) })
</script>

<style scoped>
.alert-notification { --level-color: #ff7888; --level-border: #8d5062; --level-background: #412b3c; position: absolute; z-index: 12; top: 62px; right: 16px; width: 330px; max-width: calc(100vw - 76px); display: flex; align-items: flex-start; gap: 10px; padding: 14px; color: #deecf7; background: rgba(18,44,63,.98); border: 1px solid var(--level-border); box-shadow: 0 12px 32px #0006; border-radius: 4px; animation: alert-notification-enter .3s ease-out; }
.alert-notification.level-medium { --level-color: #e8cd77; --level-border: #8c8050; --level-background: #303b4b; }.alert-notification.level-low { --level-color: #79c7ed; --level-border: #467fa0; --level-background: #203d52; }
.notification-icon { flex: none; display: grid; place-items: center; width: 30px; height: 30px; color: var(--level-color); background: var(--level-background); border: 1px solid var(--level-border); border-radius: 4px; }.notification-icon svg { width: 18px; height: 18px; fill: currentColor; }.alert-notification > div { display: grid; gap: 7px; flex: 1; min-width: 0; }.alert-notification small { color: var(--level-color); font-size: 12px; }.alert-notification strong { font-size: 13px; line-height: 1.5; }.alert-notification button { padding: 0; text-align: left; color: #80c8f3; border: 0; background: transparent; font-size: 12px; cursor: pointer; }.alert-notification .notification-close { color: #a8c6d8; font-size: 20px; line-height: 20px; }
@keyframes alert-notification-enter { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
</style>
