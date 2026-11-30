<template>
  <div class="ip-stats-wrap" :class="{ collapsed: collapsed }">
    <button class="stats-collapse" type="button" @click="collapsed = !collapsed">
      {{ collapsed ? `▾ ${t('intelProduction.views.shared.statExpand')}` : `▴ ${t('intelProduction.views.shared.statCollapse')}` }}
    </button>
    <div v-show="!collapsed" class="ip-stats" :class="`cols-${cols}`">
      <div v-for="card in cards" :key="card.label" class="stat-card">
        <span>{{ card.label }}</span>
        <strong :style="{ color: card.color || '' }">{{ card.value }}</strong>
        <small>{{ card.note }}</small>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

defineProps({
  cards: { type: Array, default: () => [] },
  cols: { type: Number, default: 4 },
})
const collapsed = ref(false)
</script>
