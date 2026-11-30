<template>
  <el-input
    ref="eleRef"
    class="custom-textarea"
    type="textarea"
    :rows="rows"
    :resize="resize"
    :maxlength="maxlength"
    v-bind="$attrs"
  />
</template>

<script setup>
import { ref } from 'vue'

defineProps({
  rows: { type: Number, default: 3 },
  resize: { type: String, default: 'none' },
  maxlength: { type: [String, Number], default: 1000 },
})

const eleRef = ref()
defineExpose({ eleRef })
</script>

<style scoped lang="scss">
.custom-textarea.el-input {
}
</style>
