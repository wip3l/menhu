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
  // 精简左侧导览：分析任务与监测区域已合并，监测区域随任务配置不再单独维护
  navigationList: [
    { key: 'taskCenter', to: '/intel/tasks', icon: 'icon-task-management', title: '分析任务' },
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
