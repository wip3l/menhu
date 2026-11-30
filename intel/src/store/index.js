// 应用状态(与参考系统 appStore 同构的原型简化版)
import { reactive, watch } from 'vue'
import router from '@/router'
import { i18n, setLocale, zhCN, enUS } from '@/i18n'

export const appStore = reactive({
  systemName: '情报综合与分析系统',
  lang: i18n.global.locale.value,
  isEn: i18n.global.locale.value === 'en-US',
  theme: 'dark',
  isDark: true,
  curModule: null,
  // 对齐技术开发书 3.3 情报分析挖掘五大核心模块
  navigationList: [
    { key: 'areaActivity', to: '/intel/area', icon: 'icon-spatio-temporal', label: 'intelProduction.areaMenu' },
    { key: 'timePatterns', to: '/intel/time', icon: 'icon-time', label: 'intelProduction.timeMenu' },
    { key: 'routePatterns', to: '/intel/route', icon: 'icon-trajectory', label: 'intelProduction.routeMenu' },
    { key: 'emActivity', to: '/intel/em', icon: 'icon-radio', label: 'intelProduction.emMenu' },
    { key: 'commNetworks', to: '/intel/commnet', icon: 'icon-connection', label: 'intelProduction.commNetMenu' },
  ],
  historyList: [],
  // 右侧智能助手面板:展开时挤压主内容区(与左侧菜单对称),宽度常量与 CSS 保持一致
  assistantOpen: false,
  assistantWidth: 280,
  toggleAssistant() {
    this.assistantOpen = !this.assistantOpen
  },
  closeAssistant() {
    this.assistantOpen = false
  },
  // 顶栏标签页随路由维护
  initApp() {
    watch(
      () => router.currentRoute.value,
      (route) => {
        if (!route.name || route.meta.layout === 'blank') return
        const exists = this.historyList.find((item) => item.key === route.name)
        if (!exists) {
          this.historyList.push({
            key: route.name,
            title: route.meta.title || '',
            icon: route.meta.icon || '',
            color: route.meta.color || '',
            fullPath: route.fullPath,
            pathList: [route.fullPath],
          })
        } else {
          exists.fullPath = route.fullPath
        }
        this.curModule = this.navigationList.find((item) => item.key === route.name) || null
      },
      { immediate: true }
    )
  },
  removeHistory(key) {
    const index = this.historyList.findIndex((item) => item.key === key)
    if (index > -1) this.historyList.splice(index, 1)
  },
  navTo(fullPath) {
    router.push(fullPath)
  },
  switchLanguage(lang) {
    setLocale(lang)
    this.lang = lang
    this.isEn = lang === 'en-US'
    this.systemName = (lang === 'en-US' ? enUS : zhCN).info.appName
    document.title = this.systemName
  },
  applyLanguage() {
    this.switchLanguage(this.lang)
  },
})
