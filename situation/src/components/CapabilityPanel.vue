<template>
  <section class="capability-panel">
    <header class="panel-title">
      <span class="filter-icon"></span>
      <span>态势感知能力</span>
    </header>

    <div class="total-card">{{ filterGroups[0].total }}</div>

    <div v-for="group in filterGroups" :key="group.title" class="filter-section">
      <div class="section-head">
        <span>{{ group.title }}</span>
        <span class="search-dot"></span>
      </div>
      <div v-for="metric in group.metrics" :key="metric.name" class="metric-row">
        <span class="metric-name">{{ metric.name }}</span>
        <span class="metric-value">{{ metric.value.toLocaleString('zh-CN') }}</span>
        <span class="metric-track">
          <span class="metric-fill" :style="{ width: `${Math.max(5, (metric.value / metric.max) * 100)}%` }"></span>
        </span>
      </div>
      <button class="more-button">显示更多</button>
    </div>

    <button class="primary-action">打开仿真参数 →</button>
  </section>
</template>

<script setup lang="ts">
import { filterGroups } from '../mock/dashboardData'
</script>
