import { createRouter, createWebHashHistory } from 'vue-router'

// 情报综合与分析系统:严格对齐技术开发书 3.3 情报分析挖掘五大核心模块
// 纯前端原型:无登录鉴权,打开即进入功能页
const subsystem = 'intelProduction'

const routes = [
  { path: '/', redirect: '/intel/area' },
  { path: '/intel', redirect: '/intel/area' },
  {
    path: '/intel/area',
    name: 'areaActivity',
    component: () => import('@/apps/intel-production/views/AreaActivity.vue'),
    meta: {
      subsystem,
      module: 'areaActivity',
      title: 'intelProduction.areaMenu',
      icon: 'icon-spatio-temporal',
      color: '#17c7bb',
    },
  },
  {
    path: '/intel/time',
    name: 'timePatterns',
    component: () => import('@/apps/intel-production/views/TimePatterns.vue'),
    meta: {
      subsystem,
      module: 'timePatterns',
      title: 'intelProduction.timeMenu',
      icon: 'icon-time',
      color: '#5298ff',
    },
  },
  {
    path: '/intel/route',
    name: 'routePatterns',
    component: () => import('@/apps/intel-production/views/RoutePatterns.vue'),
    meta: {
      subsystem,
      module: 'routePatterns',
      title: 'intelProduction.routeMenu',
      icon: 'icon-trajectory',
      color: '#7e5cf3',
    },
  },
  {
    path: '/intel/em',
    name: 'emActivity',
    component: () => import('@/apps/intel-production/views/EmActivity.vue'),
    meta: {
      subsystem,
      module: 'emActivity',
      title: 'intelProduction.emMenu',
      icon: 'icon-radio',
      color: '#ef7777',
    },
  },
  {
    path: '/intel/commnet',
    name: 'commNetworks',
    component: () => import('@/apps/intel-production/views/CommNetworks.vue'),
    meta: {
      subsystem,
      module: 'commNetworks',
      title: 'intelProduction.commNetMenu',
      icon: 'icon-connection',
      color: '#aa87f5',
    },
  },
  { path: '/:catchAll(.*)', redirect: '/' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router
