import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCN from 'element-plus/dist/locale/zh-cn.mjs'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import * as Icons from '@element-plus/icons-vue'
import { createI18n } from 'vue-i18n'
import App from './App.vue'
import router from './router'
import { zhCN as messages } from './i18n'
import { appStore } from './store'
import './styles/theme.css'
import './styles/global.css'
import './assets/iconfont.css'
import '../../src/shared/min-font-14.css'

const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': messages },
})

const app = createApp(App)
for (const [name, comp] of Object.entries(Icons)) app.component(name, comp)
app.use(ElementPlus, { locale: zhCN })
app.use(i18n)
app.use(router)

// 参考系统中的全局约定
app.config.globalProperties.$message = ElementPlus.ElMessage
window.$message = ElementPlus.ElMessage
window.$t = i18n.global.t

appStore.initApp()

router.isReady().then(() => app.mount('#app'))
