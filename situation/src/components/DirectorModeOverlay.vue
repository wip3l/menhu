<template>
  <!-- 右上角导演模式控制条 -->
  <div class="director-bar">
    <button
      type="button"
      class="director-pill"
      :class="{ active: decisionLoopState.directorEnabled }"
      @click="toggleDirectorMode()"
    >
      <span class="director-dot"></span>
      <span>导演模式</span>
      <em>{{ decisionLoopState.directorEnabled ? '推演中' : '已关闭' }}</em>
    </button>
    <button
      type="button"
      class="director-gear"
      title="导演模式推演参数设置"
      @click="settingsOpen = !settingsOpen"
    >
      ⚙
    </button>

    <div v-if="settingsOpen" class="director-popover">
      <div class="dp-title">导演模式仿真参数</div>
      <div class="dp-row">
        <span>推演步进间隔</span>
        <select v-model.number="decisionLoopState.directorIntervalSec" @change="restartDirectorTimerIfRunning">
          <option :value="2">2 秒（高频演示）</option>
          <option :value="4">4 秒（标准推演）</option>
          <option :value="8">8 秒（慢速研判）</option>
        </select>
      </div>
      <label class="dp-check">
        <input type="checkbox" v-model="decisionLoopState.directorAutoAnalyze" />
        <span>触发越界时自动运行 6 步指挥决策链</span>
      </label>
      <div class="dp-status">{{ decisionLoopState.directorStatusText }}</div>
    </div>
  </div>

  <!-- 右下角实时风险告警中心与历史消息抽屉 -->
  <div class="risk-alert-dock">
    <div class="risk-toast-stack">
      <article
        v-for="toast in decisionLoopState.visibleToasts"
        :key="toast.id"
        class="risk-toast"
        :class="toast.severity"
      >
        <header>
          <span class="rt-level">{{ toast.level }}</span>
          <span class="rt-score">风险分 {{ toast.riskScore.toFixed(1) }}</span>
          <button type="button" class="rt-close" @click="dismissToast(toast.id)">×</button>
        </header>
        <div class="rt-target">{{ toast.targetName }}</div>
        <div class="rt-fence">触发围栏：<strong>{{ toast.fenceName }}</strong></div>
        <p class="rt-summary">{{ toast.summary }}</p>
        <footer>
          <time>{{ toast.time.slice(11) }}</time>
          <button type="button" class="rt-action" @click="openDecisionForAlert(toast)">启动 6 步决策研判 →</button>
        </footer>
      </article>
    </div>

    <button
      type="button"
      class="history-bell-btn"
      title="查看历史风险告警消息"
      @click="openHistory"
    >
      <span class="bell-icon">🔔</span>
      <span>历史告警</span>
      <span v-if="unreadRiskAlertCount > 0" class="bell-badge">{{ unreadRiskAlertCount }}</span>
    </button>
  </div>

  <!-- 历史消息抽屉 -->
  <div v-if="decisionLoopState.historyDrawerOpen" class="history-drawer">
    <header>
      <strong>实时风险告警 · 历史消息 ({{ decisionLoopState.riskAlerts.length }})</strong>
      <div style="display: flex; gap: 8px; align-items: center">
        <button type="button" class="hd-btn" @click="markAllRiskAlertsRead">全部已读</button>
        <button type="button" class="hd-close" @click="decisionLoopState.historyDrawerOpen = false">×</button>
      </div>
    </header>
    <div class="hd-list">
      <article
        v-for="item in decisionLoopState.riskAlerts"
        :key="item.id"
        class="hd-item"
        :class="[item.severity, { unread: !item.read }]"
      >
        <div class="hd-item-top">
          <span class="rt-level">{{ item.level }}</span>
          <span class="rt-score">{{ item.riskScore.toFixed(1) }}</span>
          <time>{{ item.time }}</time>
        </div>
        <div class="rt-target">{{ item.targetName }} · <strong>{{ item.fenceName }}</strong></div>
        <p class="rt-summary">{{ item.summary }}</p>
        <button type="button" class="rt-action" @click="openDecisionForAlert(item)">
          定位并执行 6 步指挥决策 →
        </button>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import {
  decisionLoopState,
  dismissToast,
  markAllRiskAlertsRead,
  openDecisionForAlert,
  restartDirectorTimerIfRunning,
  toggleDirectorMode,
  unreadRiskAlertCount,
} from '../stores/decisionLoopStore'

const settingsOpen = ref(false)

function openHistory() {
  decisionLoopState.historyDrawerOpen = !decisionLoopState.historyDrawerOpen
  if (decisionLoopState.historyDrawerOpen) markAllRiskAlertsRead()
}
</script>

<style scoped>
.director-bar {
  position: absolute;
  top: 14px;
  right: 16px;
  z-index: 36;
  display: flex;
  align-items: center;
  gap: 6px;
}
.director-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 13px;
  border-radius: 99px;
  border: 1px solid #2b4a6e;
  background: rgba(10, 22, 38, 0.92);
  color: #e4f1ff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  transition: all 0.18s;
}
.director-pill.active {
  border-color: #ff5c72;
  background: rgba(56, 15, 27, 0.94);
  color: #ffd6dc;
}
.director-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #6c859e;
}
.director-pill.active .director-dot {
  background: #ff4f61;
  box-shadow: 0 0 10px #ff4f61;
}
.director-pill em {
  font-style: normal;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 99px;
  background: rgba(100, 184, 255, 0.16);
  color: #8ccaff;
}
.director-pill.active em {
  background: rgba(255, 79, 97, 0.25);
  color: #ff99a4;
}
.director-gear {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid #2b4a6e;
  background: rgba(10, 22, 38, 0.92);
  color: #c5dcf3;
  font-size: 14px;
  cursor: pointer;
}
.director-popover {
  position: absolute;
  top: 40px;
  right: 0;
  width: 270px;
  padding: 12px;
  border-radius: 8px;
  background: rgba(12, 24, 41, 0.97);
  border: 1px solid #2f4f73;
  color: #dcebfa;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 12px;
}
.dp-title {
  font-weight: 700;
  color: #64b8ff;
}
.dp-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.dp-row select {
  padding: 4px 6px;
  border-radius: 4px;
  background: #081524;
  border: 1px solid #2b4563;
  color: #e4f1ff;
  font-size: 11px;
}
.dp-check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: #b7cde4;
}
.dp-status {
  padding: 6px 8px;
  border-radius: 5px;
  background: #081422;
  color: #89a9c8;
  font-size: 11px;
  line-height: 1.45;
}

.risk-alert-dock {
  position: absolute;
  right: 16px;
  bottom: calc(var(--bottom-panel-visible-height, 44px) + 14px);
  z-index: 35;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: none;
}
.risk-toast-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 315px;
  pointer-events: auto;
}
.risk-toast {
  padding: 10px 12px;
  border-radius: 7px;
  background: rgba(13, 22, 36, 0.95);
  border: 1px solid #2c4a6b;
  border-left: 3px solid #ff4f61;
  color: #e8f3ff;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.5);
  font-size: 12px;
}
.risk-toast.warning {
  border-left-color: #ffc83d;
}
.risk-toast header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.rt-level {
  font-size: 11px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 3px;
  background: rgba(255, 79, 97, 0.22);
  color: #ff808e;
}
.risk-toast.warning .rt-level,
.hd-item.warning .rt-level {
  background: rgba(255, 200, 61, 0.2);
  color: #ffd56b;
}
.rt-score {
  font-size: 11px;
  font-weight: 700;
  color: #ffd27d;
}
.rt-close {
  margin-left: auto;
  background: none;
  border: none;
  color: #8aa3bd;
  font-size: 15px;
  cursor: pointer;
}
.rt-target {
  font-weight: 700;
  color: #f0f8ff;
  margin-bottom: 2px;
}
.rt-fence {
  font-size: 11.5px;
  color: #8ec5f8;
  margin-bottom: 4px;
}
.rt-summary {
  margin: 0 0 6px;
  font-size: 11px;
  line-height: 1.45;
  color: #b1c6dc;
}
.risk-toast footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.risk-toast time {
  font-size: 11px;
  color: #7c95af;
}
.rt-action {
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid rgba(100, 184, 255, 0.45);
  background: rgba(100, 184, 255, 0.14);
  color: #84c9ff;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.rt-action:hover {
  background: #64b8ff;
  color: #061424;
}

.history-bell-btn {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 99px;
  border: 1px solid #2e4d70;
  background: rgba(10, 22, 38, 0.94);
  color: #e4f2ff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
}
.bell-badge {
  padding: 0 6px;
  border-radius: 99px;
  background: #ff4f61;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.history-drawer {
  position: absolute;
  top: 56px;
  right: 16px;
  bottom: calc(var(--bottom-panel-visible-height, 44px) + 60px);
  width: 360px;
  z-index: 40;
  background: rgba(11, 22, 37, 0.97);
  border: 1px solid #2b4a6e;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
  color: #e6f2ff;
}
.history-drawer header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  border-bottom: 1px solid #1e3550;
  font-size: 13px;
}
.hd-btn {
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid #2c4a6e;
  background: #10243b;
  color: #b7d3ee;
  font-size: 11px;
  cursor: pointer;
}
.hd-close {
  background: none;
  border: none;
  color: #8ea7c2;
  font-size: 18px;
  cursor: pointer;
}
.hd-list {
  flex: 1;
  overflow-y: auto;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hd-item {
  padding: 9px 10px;
  border-radius: 6px;
  background: #0c192b;
  border: 1px solid #1d334e;
  border-left: 3px solid #ff4f61;
  font-size: 12px;
}
.hd-item.warning {
  border-left-color: #ffc83d;
}
.hd-item-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.hd-item-top time {
  margin-left: auto;
  font-size: 11px;
  color: #7c95af;
}
</style>
