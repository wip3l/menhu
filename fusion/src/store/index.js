// 目标跟踪与分析系统 · 应用状态
import { reactive, watch } from 'vue'
import router from '@/router'

export const appStore = reactive({
  systemName: '目标跟踪与分析系统',
  lang: 'zh-CN',
  theme: 'dark',
  isDark: true,
  isCollapse: false,
  toggleCollapse() {
    this.isCollapse = !this.isCollapse
  },
  assistantOpen: false,
  assistantWidth: 280,
  toggleAssistant() {
    this.assistantOpen = !this.assistantOpen
  },
  closeAssistant() {
    this.assistantOpen = false
  },
  subsystemId: 'multiSourceFusion',
  currentSubsystem: {
    key: 'multiSourceFusion',
    name: '目标跟踪与分析系统',
    icon: 'icon-data-source',
  },
  curModule: null,
  // 精简为三页业务闭环：多源对象接入 -> 融合结果与型号判定 -> 实时融合态势
  navigationList: [
    { key: 'fusionSources', to: '/multi-source-fusion/sources', icon: 'icon-data-source', label: 'multiSourceFusion.sourcesMenu', color: '#64b8ff' },
    { key: 'fusionResults', to: '/multi-source-fusion/results', icon: 'icon-pipeline', label: 'multiSourceFusion.resultsMenu', color: '#17c7bb' },
    { key: 'fusionSituation', to: '/multi-source-fusion/situation', icon: 'icon-gis-service', label: 'multiSourceFusion.situationMenu', color: '#7e5cf3' },
  ],
  historyList: [],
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
    this.lang = lang
  },
})

export const userStore = reactive({
  token: localStorage.getItem('fusion-token') || '',
  username: localStorage.getItem('fusion-username') || '',
  login({ token, username }) {
    this.token = token
    this.username = username
    localStorage.setItem('fusion-token', token)
    localStorage.setItem('fusion-username', username)
  },
  logout() {
    this.token = ''
    this.username = ''
    localStorage.removeItem('fusion-token')
    localStorage.removeItem('fusion-username')
    router.push('/login')
  },
})
