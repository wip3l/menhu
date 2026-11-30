<template>
  <!-- 一致性分析:把原「异常分析」「差异分析」两页合并为一个页面壳。
       两者骨架完全同构(统计 + 主表 + 底部面板 + 详情弹窗),且态势页的交叉校验告警
       本来就把两类结论拼成一条流 —— 页面层不必再拆两页。
       合并的是外壳与入口,判定逻辑、表格列、统计口径仍各自独立:
       异常的单位是「起」(事件),差异的单位是「条」(目标对),不能相加成一个总数。 -->
  <section class="tracking-page consistency-page" style="--ip-accent: #e6b01d">
    <div class="stat-row">
      <div v-for="item in summary" :key="item.label" class="stat-box">
        <span>{{ item.label }}</span>
        <strong :style="{ color: item.color }">{{ item.value }}</strong>
        <small>{{ item.note }}</small>
      </div>
    </div>

    <!-- 两轴切换。「源内异常」= 一个源的数据与自身剖面/申报是否自洽;
         「源间差异」= 两个源的目标集合与量测是否对得上。
         右侧常驻一句口径说明,避免合并后用户分不清这是哪一类问题。 -->
    <div class="axis-bar">
      <div class="axis-tabs" role="tablist" aria-label="一致性分析维度">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="axis-tab"
          :class="{ 'is-active': activeTab === tab.key }"
          role="tab"
          :aria-selected="activeTab === tab.key"
          @click="switchTab(tab.key)"
        >
          <i :style="{ background: tab.color }"></i>
          <span>{{ tab.label }}</span>
          <b>{{ tab.count }}</b>
        </button>
      </div>
      <span class="axis-hint">{{ activeHint }}</span>
    </div>

    <!-- 子视图按需挂载:同一时刻只有一页在跑 analyzeAll(),也避免两个图表的 resize 互相干扰 -->
    <div class="axis-body">
      <AnomalyAnalysis v-if="activeTab === 'anomaly'" embedded />
      <DiscrepancyAnalysis v-else embedded />
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { analyzeAll, aircraft, emitters, radarTracks } from '../services/civil-analysis.js'
import AnomalyAnalysis from './AnomalyAnalysis.vue'
import DiscrepancyAnalysis from './DiscrepancyAnalysis.vue'
import '../styles-tracking.css'

const route = useRoute()
const router = useRouter()

const result = analyzeAll()
const anomalies = result.anomalies
const discrepancies = result.discrepancies

const TABS = {
  anomaly: {
    key: 'anomaly',
    label: '源内异常',
    color: '#ef7777',
    hint: '单个源的数据与自身剖面、申报航路是否自洽',
  },
  discrepancy: {
    key: 'discrepancy',
    label: '源间差异',
    color: '#e6b01d',
    hint: '雷达 / ADS-B / 辐射源三个源的目标集合与量测是否对得上',
  },
}

// 默认落在异常页:异常是"数据本身有问题",优先级高于"两源对不上"
const activeTab = computed(() => (route.query.tab === 'discrepancy' ? 'discrepancy' : 'anomaly'))

const tabs = computed(() => [
  { ...TABS.anomaly, count: anomalies.length },
  { ...TABS.discrepancy, count: discrepancies.length },
])

const activeHint = computed(() => TABS[activeTab.value].hint)

const switchTab = (key) => {
  if (key === activeTab.value) return
  // 用 replace 而不是 push:切 tab 不该在浏览器历史里堆一层,后退仍回到上一页
  router.replace({ query: { ...route.query, tab: key } })
}

const highAnomalies = anomalies.filter((item) => item.level === 'high').length
const highDiscrepancies = discrepancies.filter((item) => item.level === 'high').length
const adsbValid = aircraft.filter((item) => item.adsbValid !== false).length

// 涉及目标:两轴去重后的人工计数 —— 同一个目标可能同时触发异常与差异,
// 简单相加会重复,这里按 targetId / trackId 去重。
const involvedTargets = computed(() => {
  const keys = new Set()
  for (const item of anomalies) {
    if (item.targetId) keys.add(item.targetId)
  }
  for (const item of discrepancies) {
    if (item.targetId) keys.add(item.targetId)
    if (item.trackId) keys.add(item.trackId)
  }
  return keys.size
})

const summary = computed(() => [
  { label: '源内异常', value: anomalies.length, color: '#ef7777', note: `起 · 其中高危 ${highAnomalies} 起` },
  { label: '源间差异', value: discrepancies.length, color: '#e6b01d', note: `条 · 其中高危 ${highDiscrepancies} 条` },
  {
    label: '高危合计',
    value: highAnomalies + highDiscrepancies,
    color: '#ef7777',
    note: '两轴合计 · 需立即核查',
  },
  { label: '涉及目标', value: involvedTargets.value, color: '#e2ecf5', note: '跨两轴去重' },
  {
    label: '校核源',
    value: 3,
    color: '#17c7bb',
    note: `ADS-B ${adsbValid} 架 · 雷达 ${radarTracks.length} 条 · 辐射源 ${emitters.length} 个`,
  },
])
</script>

<style scoped>
/* 两轴切换条 */
.axis-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.axis-tabs {
  display: inline-flex;
  gap: 8px;
  flex-shrink: 0;
}
.axis-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 14px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: var(--custom-fill-color-lighter);
  color: var(--custom-text-color-regular);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    background 0.2s,
    color 0.2s;
}
.axis-tab i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  opacity: 0.55;
}
.axis-tab b {
  min-width: 20px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--custom-fill-color-dark);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.axis-tab:hover {
  border-color: var(--custom-color-primary);
  color: var(--custom-text-color-primary);
}
.axis-tab.is-active {
  border-color: var(--custom-color-primary);
  background: var(--custom-color-primary-light-9);
  color: var(--custom-text-color-primary);
  font-weight: 500;
}
.axis-tab.is-active i {
  opacity: 1;
}
.axis-tab.is-active b {
  background: rgba(100, 184, 255, 0.2);
  color: #64b8ff;
}
.axis-hint {
  min-width: 0;
  flex: 1;
  font-size: 12px;
  color: var(--custom-text-color-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
@media (max-width: 1280px) {
  .axis-hint {
    display: none;
  }
}

/* 子视图容器:撑满剩余高度,由子页自己滚动(它保留了 .tracking-page 的 overflow) */
.axis-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
</style>
