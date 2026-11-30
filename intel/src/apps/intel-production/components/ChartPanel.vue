<template>
  <section class="ip-panel" :style="{ '--ip-accent': accent }">
    <header>
      <span class="ip-panel-title">{{ title }}</span>
      <span v-if="note" class="ip-panel-note" :title="note">{{ note }}</span>
      <div class="ip-panel-extra"><slot name="extra" /></div>
    </header>
    <div class="ip-panel-body" :class="{ 'is-chart': isChart }"><slot /></div>
  </section>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
  note: { type: String, default: '' },
  accent: { type: String, default: '' },
  isChart: { type: Boolean, default: false },
})
</script>
