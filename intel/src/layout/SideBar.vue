<template>
  <aside class="side-bar" :aria-label="appStore.systemName">
    <a
      class="side-bar-brand"
      href="../"
      title="返回门户首页"
      aria-label="返回门户首页"
    >
      <img :src="systemLogo" alt="" />
    </a>
    <div class="side-bar-rule" aria-hidden="true"></div>

    <nav class="side-bar-nav" aria-label="情报分析挖掘与目标融合导航">
      <div class="nav-group-label" aria-hidden="true">分析挖掘</div>
      <button
        v-for="item in navItems"
        :key="item.key || 'all'"
        type="button"
        class="nav-item"
        :class="{ 'is-active': !isFusionRoute && activeKey === item.key }"
        :style="{ '--nav-accent': item.color }"
        :aria-current="!isFusionRoute && activeKey === item.key ? 'page' : undefined"
        :title="item.tip"
        @click="handleSelectType(item.key)"
      >
        <i class="iconfont" :class="item.icon"></i>
        <span>{{ item.label }}</span>
        <em v-if="item.count > 0" class="nav-badge">{{ item.count }}</em>
      </button>

      <div class="nav-group-divider" aria-hidden="true"></div>
      <div class="nav-group-label" aria-hidden="true">目标融合</div>
      <button
        v-for="item in fusionItems"
        :key="item.routeName"
        type="button"
        class="nav-item"
        :class="{ 'is-active': route.name === item.routeName }"
        :style="{ '--nav-accent': item.color }"
        :aria-current="route.name === item.routeName ? 'page' : undefined"
        :title="item.tip"
        @click="handleSelectFusion(item.routeName)"
      >
        <i class="iconfont" :class="item.icon"></i>
        <span>{{ item.label }}</span>
      </button>
    </nav>

    <div class="side-bar-foot">
      <a class="side-back" href="../" title="返回门户首页" aria-label="返回门户首页">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path fill="currentColor" d="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z" />
        </svg>
      </a>
    </div>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { appStore } from '@/store'
import { TASK_TYPES, taskStore } from '@/apps/intel-production/store/tasks.js'
import systemLogo from '../../../src/static/image/system-logo.png'

const route = useRoute()
const router = useRouter()

const fusionItems = [
  {
    routeName: 'fusionSources',
    label: '多源对象',
    tip: '多源对象查看：查看雷达辐射源、通信目标、雷达探测目标等来源对象',
    icon: 'icon-data-source',
    color: '#64b8ff',
  },
  {
    routeName: 'fusionResults',
    label: '融合结果',
    tip: '融合结果：查看融合目标、来源成员、轨迹与载荷推理型号',
    icon: 'icon-pipeline',
    color: '#17c7bb',
  },
  {
    routeName: 'fusionSituation',
    label: '融合地图',
    tip: '融合地图：融合目标与未融对象的地图展示与航迹回放',
    icon: 'icon-gis-service',
    color: '#7e5cf3',
  },
]

const isFusionRoute = computed(() => route.meta?.group === 'fusion')

const countByType = computed(() => {
  const map = {}
  for (const t of taskStore.tasks) {
    map[t.type] = (map[t.type] || 0) + 1
  }
  return map
})

const navItems = computed(() => [
  {
    key: '',
    label: '全部任务',
    tip: '查看全部情报分析挖掘任务',
    icon: 'icon-task-management',
    color: '#64b8ff',
    count: taskStore.tasks.length,
  },
  ...TASK_TYPES.map((tp) => ({
    key: tp.key,
    label: tp.shortLabel,
    tip: `${tp.label}：${tp.desc}`,
    icon: tp.icon,
    color: tp.color,
    count: countByType.value[tp.key] || 0,
  })),
])

const activeKey = computed(() => {
  if (taskStore.activeTaskId) {
    const active = taskStore.tasks.find((t) => t.id === taskStore.activeTaskId)
    if (active?.type) return active.type
  }
  return taskStore.activeType || ''
})

const handleSelectType = (typeKey) => {
  taskStore.activeType = typeKey
  taskStore.activeTaskId = ''
  const target = {
    name: 'taskCenter',
    query: typeKey ? { type: typeKey } : {},
  }
  if (isFusionRoute.value) {
    router.push(target)
  } else {
    router.replace(target)
  }
}

const handleSelectFusion = (routeName) => {
  if (route.name === routeName) return
  router.push({ name: routeName })
}
</script>

<style scoped lang="scss">
.side-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex: 0 0 78px;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  width: 78px;
  height: 100vh;
  padding: 16px 7px 14px;
  border-right: 1px solid rgba(240, 247, 254, 0.08);
  background: #03070d;
  box-shadow: 12px 0 35px rgba(0, 0, 0, 0.18);
}

.side-bar-brand {
  display: grid;
  flex: 0 0 44px;
  width: 100%;
  place-items: center;
  padding: 0;
  &:focus-visible {
    outline: 2px solid var(--custom-color-primary);
    outline-offset: 2px;
  }
  img {
    display: block;
    width: 42px;
    height: 42px;
    object-fit: contain;
    filter: drop-shadow(0 0 8px rgba(49, 138, 255, 0.32));
  }
}

.side-bar-rule {
  width: 42px;
  height: 1px;
  margin: 14px 0 10px;
  background: var(--custom-border-color-light);
}

.side-bar-nav {
  display: flex;
  width: 100%;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  overflow-y: auto;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}

.nav-group-label {
  width: 100%;
  padding: 2px 0;
  color: #5f7691;
  font-size: 14px;
  font-weight: 500;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
  user-select: none;
}

.nav-group-divider {
  width: 44px;
  height: 1px;
  margin: 6px auto 4px;
  background: var(--custom-border-color-light);
  flex-shrink: 0;
}

.nav-item {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 56px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 2px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #8a9bb0;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
  i {
    font-size: 19px;
    line-height: 1;
  }
  span {
    max-width: 64px;
    padding: 0;
    font-size: 14px;
    line-height: 1.2;
    text-align: center;
    white-space: nowrap;
  }
  &:hover {
    color: #e6eef7;
    background: rgba(255, 255, 255, 0.06);
  }
  &.is-active {
    color: #ebf4fe;
    border-color: color-mix(in srgb, var(--nav-accent, #64b8ff) 46%, transparent);
    background: color-mix(in srgb, var(--nav-accent, #64b8ff) 14%, transparent);
    i {
      color: var(--nav-accent, #64b8ff);
    }
  }
}

.nav-badge {
  position: absolute;
  top: 3px;
  right: 3px;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--nav-accent, #64b8ff) 20%, rgba(8, 19, 34, 0.9));
  color: color-mix(in srgb, var(--nav-accent, #64b8ff) 85%, #ffffff);
  font-style: normal;
  font-size: 14px;
  font-weight: 600;
  line-height: 17px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.side-bar-foot {
  margin-top: auto;
  padding-top: 10px;
  display: flex;
  justify-content: center;
  width: 100%;
  border-top: 1px solid var(--custom-border-color-light);
}

.side-back {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 4px;
  border: 1px solid var(--custom-border-color-light);
  background: transparent;
  color: #8a9bb0;
  transition: color 0.18s ease, border-color 0.18s ease, background 0.18s ease;
  &:hover {
    color: #ebf4fe;
    border-color: rgba(100, 184, 255, 0.6);
    background: rgba(100, 184, 255, 0.1);
  }
}

@media (max-width: 760px) {
  .side-bar {
    position: relative;
    width: 100%;
    height: 76px;
    flex: none;
    flex-direction: row;
    padding: 6px 12px;
    border-right: 0;
    border-bottom: 1px solid var(--custom-border-color-light);
  }
  .side-bar-rule {
    display: none;
  }
  .side-bar-brand {
    flex: 0 0 44px;
    width: 44px;
  }
  .side-bar-nav {
    width: auto;
    min-width: 0;
    flex-direction: row;
    gap: 6px;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .nav-group-label {
    display: none;
  }
  .nav-group-divider {
    width: 1px;
    height: 32px;
    margin: auto 4px;
  }
  .nav-item {
    width: 82px;
    min-width: 82px;
    min-height: 56px;
    gap: 3px;
  }
  .side-bar-foot {
    margin-top: 0;
    margin-left: auto;
    padding-top: 0;
    width: auto;
    border-top: 0;
  }
}
</style>
