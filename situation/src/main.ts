import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import './styles/global.css'
import App from './App.vue'
import { installLanguageBridge } from './stores/languageStore'

// 挂载前统一设置中文界面。
installLanguageBridge()
createApp(App).use(ElementPlus, { locale: zhCn }).mount('#app')
