// 情报分析挖掘 · 应用状态
import { reactive, watch } from 'vue'
import router from '@/router'
import { i18n, setLocale } from '@/i18n'

export const appStore = reactive({
  systemName: '情报分析挖掘',
  lang: i18n.global.locale.value,
  isEn: i18n.global.locale.value === 'en-US',
  theme: 'dark',
  isDark: true,
  curModule: null,
  navigationList: [
    { key: 'taskCenter', to: '/intel/tasks', icon: 'icon-task-management', title: '分析任务' },
    { key: 'fusionSources', to: '/multi-source-fusion/sources', icon: 'icon-data-source', title: '多源对象查看' },
    { key: 'fusionResults', to: '/multi-source-fusion/results', icon: 'icon-pipeline', title: '融合结果' },
    { key: 'fusionSituation', to: '/multi-source-fusion/situation', icon: 'icon-gis-service', title: '融合地图' },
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
