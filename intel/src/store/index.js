// 情报综合与分析系统 · 应用状态
import { reactive, watch } from 'vue'
import router from '@/router'
import { i18n, setLocale } from '@/i18n'

export const appStore = reactive({
  systemName: '情报综合与分析系统',
  lang: i18n.global.locale.value,
  isEn: i18n.global.locale.value === 'en-US',
  theme: 'dark',
  isDark: true,
  curModule: null,
  // 精简左侧导览：统一分析任务中心 + 监测区域管理（不再按专题分拆任务创建）
  navigationList: [
    { key: 'taskCenter', to: '/intel/tasks', icon: 'icon-task-management', title: '分析任务' },
    { key: 'areaManage', to: '/intel/areas', icon: 'icon-gis-service', title: '监测区域' },
  ],
  initApp() {
    watch(
      () => router.currentRoute.value,
      (route) => {
        if (!route.name) return
        this.curModule = this.navigationList.find((item) => item.key === route.name) || this.navigationList[0]
      },
      { immediate: true }
    )
  },
  switchLanguage(lang) {
    setLocale(lang)
    this.lang = lang
    this.isEn = lang === 'en-US'
  },
  applyLanguage() {
    this.switchLanguage(this.lang)
  },
})
