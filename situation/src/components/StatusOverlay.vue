<template>
  <section class="status-overlay">
    <div class="brand-line">
      <div>
        <p>战场态势分析研判系统</p>
        <strong>联合态势监控</strong>
      </div>
      <span class="live-badge">实时</span>
    </div>

    <div class="stats-grid">
      <div v-for="stat in systemStats" :key="stat.label" class="stat-card" :class="stat.tone">
        <span>{{ stat.label }}</span>
        <strong>{{ stat.value }}</strong>
      </div>
    </div>

    <div class="alert-list">
      <div class="alert-title">事件队列</div>
      <div v-for="item in alertItems" :key="item.title" class="alert-item">
        <span class="level">{{ item.level }}</span>
        <div>
          <strong>{{ item.title }}</strong>
          <p>{{ item.location }} · {{ item.time }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { alertItems, systemStats } from '../mock/dashboardData'
</script>
