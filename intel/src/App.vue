<template>
  <el-config-provider :locale="localeEl[appStore.lang]" :message="{ max: 3, grouping: true }">
    <Layout>
      <router-view v-slot="{ Component, route: slotRoute }">
        <component
          :is="Component"
          v-if="slotRoute.meta.keepAlive === false"
          :key="slotRoute.fullPath"
        />
        <keep-alive v-else :include="cachedPaths">
          <component :is="getCachedComponent(Component, slotRoute)" :key="slotRoute.fullPath" />
        </keep-alive>
      </router-view>
    </Layout>
  </el-config-provider>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { h } from 'vue'
import { useRoute } from 'vue-router'
import zhCN from 'element-plus/dist/locale/zh-cn.mjs'
import enUS from 'element-plus/dist/locale/en.mjs'
import Layout from '@/layout/index.vue'
import { appStore } from '@/store'

const localeEl = ref({ 'zh-CN': zhCN, 'en-US': enUS })
const route = useRoute()

const keepAliveComponentMap = ref({})
const getCachedComponent = (component, route) => {
  if (!route.name) return
  const cacheKey = route.fullPath
  keepAliveComponentMap.value[cacheKey] =
    keepAliveComponentMap.value[cacheKey] || h({ name: cacheKey, render: () => h(component) })
  return keepAliveComponentMap.value[cacheKey]
}

const cachedPaths = computed(() => appStore.historyList.map((item) => item.fullPath))

// 销毁已关闭标签页的组件缓存
watch(
  () => appStore.historyList,
  () => {
    setTimeout(() => {
      const alive = new Set(appStore.historyList.map((item) => item.fullPath))
      Object.keys(keepAliveComponentMap.value).forEach((key) => {
        if (!alive.has(key)) delete keepAliveComponentMap.value[key]
      })
    }, 200)
  },
  { deep: true }
)
</script>
