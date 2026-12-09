<template>
  <section class="ip-shell" />
</template>

<script setup>
// 监测区域管理已并入分析任务参数配置工作台（TaskParamWorkspace.vue），保留此兼容入口并自动重定向
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
onMounted(() => {
  router.replace({ name: 'taskCenter' })
})
</script>
