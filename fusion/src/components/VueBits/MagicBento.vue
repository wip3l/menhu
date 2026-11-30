<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  width: { type: String, default: '100%' },
  height: { type: String, default: '100%' },
  padding: { type: String, default: '40px' },
  gap: { type: Number, default: 16 },
})

const gridRef = ref(null)
const w = computed(() => props.width)
const h = computed(() => props.height)
const p = computed(() => props.padding)
</script>

<template>
  <div class="bento-section" :ref="(el) => (gridRef = el)">
    <el-space class="card-responsive" wrap :size="gap">
      <slot />
    </el-space>
  </div>
</template>

<style scoped lang="scss">
.bento-section {
  width: v-bind('w');
  height: v-bind('h');
  padding: v-bind('p');
  display: inline-block;
  position: relative;
  user-select: none;
  --glow-x: 50%;
  --glow-y: 50%;
  --glow-intensity: 0;
  --glow-radius: 200px;
}
</style>
