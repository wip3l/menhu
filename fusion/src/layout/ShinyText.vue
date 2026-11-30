<script setup>
import { ref, watch, onMounted } from 'vue'
import { varToRgba, hexToRgba } from '@/utils'
import { appStore } from '@/store'

const props = defineProps({
  text: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  speed: { type: Number, default: 3 },
  className: { type: String, default: '' },
  textColor: { type: String, default: '' },
  shinyColor: { type: String, default: '' },
})
const emits = defineEmits(['on-loop'])

const textColorProxy = ref('')
const shinyColorProxy = ref('')
const applyColors = () => {
  // 文字颜色
  if (props.textColor) {
    textColorProxy.value = hexToRgba(props.textColor, 0.7)
  } else {
    textColorProxy.value = varToRgba('--custom-text-color-regular', 0.7)
  }
  // 高亮背景色
  if (props.shinyColor) {
    shinyColorProxy.value = `linear-gradient(120deg, ${hexToRgba(props.shinyColor, 0.3)} 40%, ${hexToRgba(props.shinyColor, 1)} 50%, ${hexToRgba(props.shinyColor, 0.3)} 60%)`
  } else {
    shinyColorProxy.value = `linear-gradient(120deg, ${varToRgba('--custom-text-color-strong', 0.3)} 40%, ${varToRgba('--custom-text-color-strong', 1)} 50%, ${varToRgba('--custom-text-color-strong', 0.3)} 60%)`
  }
}
watch(() => appStore.isDark, () => setTimeout(applyColors, 500), { immediate: true })
applyColors()

// 动画事件
const shinyTextRef = ref()
onMounted(() => {
  if (!shinyTextRef.value) return
  shinyTextRef.value.addEventListener('animationiteration', () => {
    emits('on-loop')
  })
})
</script>

<template>
  <div
    ref="shinyTextRef"
    class="shiny-text"
    :class="[props.className, { 'animate-shine': !props.disabled }]"
    :style="{
      color: textColorProxy,
      backgroundImage: shinyColorProxy,
      backgroundSize: '200% 100%',
      WebkitBackgroundClip: 'text',
      animationDuration: `${props.speed}s`,
    }"
  >
    {{ props.text }}
  </div>
</template>

<style scoped lang="scss">
.shiny-text {
  background-clip: text;
  display: inline-block;
}
</style>

<style scoped>
@keyframes shine {
  0% {
    background-position: 120%;
  }
  100% {
    background-position: -20%;
  }
}

.animate-shine {
  animation: shine 5s linear infinite;
}
</style>
