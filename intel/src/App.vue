<template>
  <el-config-provider :locale="localeEl[appStore.lang]" :message="{ max: 3, grouping: true }">
    <Layout>
      <router-view />
    </Layout>
  </el-config-provider>
</template>

<script setup>
import { ref } from 'vue'
import zhCN from 'element-plus/dist/locale/zh-cn.mjs'
import enUS from 'element-plus/dist/locale/en.mjs'
import Layout from '@/layout/index.vue'
import { appStore } from '@/store'

const localeEl = ref({ 'zh-CN': zhCN, 'en-US': enUS })
</script>
