<template>
  <div class="magic-card">
    <div :class="['card']" :style="cardStyle">
      <slot />
    </div>
  </div>
</template>

<script setup>
defineProps({
  cardStyle: { type: [String, Object], default: '' },
})
</script>

<style scoped>
.card {
  border-radius: 6px;
  background-color: transparent;
  box-shadow: -1px -1px 0 var(--custom-border-color) inset, 1px 1px 0 var(--custom-border-color) inset;
  position: relative;
}
</style>
