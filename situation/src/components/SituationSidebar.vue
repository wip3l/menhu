<template>
  <aside class="sit-sidebar" aria-label="战场态势分析研判系统导航">
    <a class="sit-brand" href="../" title="返回门户首页" aria-label="返回门户首页">
      <img :src="systemLogo" alt="" />
    </a>
    <div class="sit-rule" aria-hidden="true"></div>

    <nav class="sit-nav" aria-label="功能导航">
      <button
        v-for="item in navItems"
        :key="item.key"
        type="button"
        class="sit-nav-item"
        :class="{ 'is-active': !situationState.panelCollapsed && situationState.activeTab === item.key }"
        :title="item.tip"
        @click="setActiveTab(item.key)"
      >
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
          <path :d="item.icon" fill="currentColor" />
        </svg>
        <span>{{ item.label }}</span>
        <em
          v-if="item.badge > 0"
          class="sit-nav-badge"
          :class="item.badgeTone"
        >
          {{ item.badge }}
        </em>
      </button>
    </nav>

    <div class="sit-sidebar-foot">
      <a class="sit-back-btn" href="../" title="返回门户首页" aria-label="返回门户首页">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path :d="mdiArrowLeft" fill="currentColor" />
        </svg>
      </a>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  mdiArrowLeft,
  mdiBellRingOutline,
  mdiMapMarkerPath,
  mdiRadar,
  mdiShieldCheckOutline,
} from '@mdi/js'
import systemLogo from '../../../src/static/image/system-logo.png'
import {
  assessedTargets,
  criticalAlertCount,
  setActiveTab,
  situationState,
  type NavTabKey,
} from '../stores/situationStore'

const navItems = computed<
  Array<{ key: NavTabKey; label: string; tip: string; icon: string; badge: number; badgeTone: string }>
>(() => [
  {
    key: 'targets',
    label: '融合目标',
    tip: '接入目标跟踪与分析系统的实时融合目标',
    icon: mdiRadar,
    badge: assessedTargets.value.length,
    badgeTone: 'is-blue',
  },
  {
    key: 'intel',
    label: '情报数据',
    tip: '接入情报综合与分析系统的任务区域与主要航线',
    icon: mdiMapMarkerPath,
    badge:
      situationState.intelAreas.filter((a) => a.visible).length +
      situationState.intelRoutes.filter((r) => r.visible).length,
    badgeTone: 'is-teal',
  },
  {
    key: 'friendly',
    label: '我情设备',
    tip: '通过 qbcl 数据库获取的我情设备部署与警戒圈',
    icon: mdiShieldCheckOutline,
    badge: situationState.defense.assets.filter((a) => a.enabled).length,
    badgeTone: 'is-green',
  },
  {
    key: 'alerts',
    label: '威胁告警',
    tip: '结合敌我态势、任务区与主航线的威胁告警与态势解读',
    icon: mdiBellRingOutline,
    badge: criticalAlertCount.value,
    badgeTone: 'is-red',
  },
])
</script>

<style scoped>
.sit-sidebar {
  position: relative;
  z-index: 25;
  display: flex;
  flex: 0 0 78px;
  width: 78px;
  height: 100vh;
  flex-direction: column;
  align-items: center;
  padding: 16px 7px 14px;
  background: var(--sit-bg-sidebar);
  border-right: 1px solid rgba(240, 247, 254, 0.08);
  box-shadow: 12px 0 35px rgba(0, 0, 0, 0.22);
}

.sit-brand {
  display: grid;
  flex: 0 0 44px;
  width: 100%;
  place-items: center;
}

.sit-brand img {
  display: block;
  width: 42px;
  height: 42px;
  object-fit: contain;
  filter: drop-shadow(0 0 8px rgba(49, 138, 255, 0.32));
}

.sit-rule {
  width: 42px;
  height: 1px;
  margin: 14px 0 10px;
  background: var(--sit-border-light);
}

.sit-nav {
  display: flex;
  width: 100%;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  scrollbar-width: none;
}

.sit-nav::-webkit-scrollbar {
  display: none;
}

.sit-nav-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 60px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 2px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
}

.sit-nav-item span {
  max-width: 56px;
  font-size: 12px;
  line-height: 1.2;
  text-align: center;
}

.sit-nav-item:hover {
  color: #e6eef7;
  background: rgba(255, 255, 255, 0.06);
}

.sit-nav-item.is-active {
  color: #ebf4fe;
  border-color: rgba(100, 184, 255, 0.38);
  background: rgba(100, 184, 255, 0.14);
}

.sit-nav-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 9px;
  font-style: normal;
  font-size: 10px;
  font-weight: 600;
  line-height: 17px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.sit-nav-badge.is-blue {
  background: rgba(100, 184, 255, 0.22);
  color: #8cc8ff;
}

.sit-nav-badge.is-teal {
  background: rgba(23, 199, 187, 0.22);
  color: #4ee6db;
}

.sit-nav-badge.is-green {
  background: rgba(30, 187, 108, 0.22);
  color: #5be59e;
}

.sit-nav-badge.is-red {
  background: #f32f60;
  color: #ffffff;
  box-shadow: 0 0 8px rgba(243, 47, 96, 0.6);
}

.sit-sidebar-foot {
  margin-top: auto;
  padding-top: 10px;
  width: 100%;
  display: flex;
  justify-content: center;
  border-top: 1px solid var(--sit-border-light);
}

.sit-back-btn {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 4px;
  border: 1px solid var(--sit-border-light);
  color: #8a9bb0;
  text-decoration: none;
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}

.sit-back-btn:hover {
  color: #ebf4fe;
  border-color: rgba(100, 184, 255, 0.6);
  background: rgba(100, 184, 255, 0.1);
}
</style>
