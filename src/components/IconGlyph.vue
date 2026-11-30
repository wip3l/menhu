<script setup>
defineProps({
  path: { type: String, required: true },
  size: { type: [Number, String], default: 22 },
})
</script>

<template>
  <svg
    class="icon-glyph"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path :d="path" />
  </svg>
</template>
