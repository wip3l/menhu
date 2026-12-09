import { createRouter, createWebHashHistory } from 'vue-router'

// 情报综合与分析系统：统一分析任务中心（监测区域已并入任务参数配置，不再单独维护）
// 保留旧专题与区域路由自动重定向至统一分析任务中心，确保跨子系统跳转兼容
const routes = [
  { path: '/', redirect: '/intel/tasks' },
  { path: '/intel', redirect: '/intel/tasks' },
  {
    path: '/intel/tasks',
    name: 'taskCenter',
    component: () => import('@/apps/intel-production/views/TaskCenter.vue'),
    meta: { title: '分析任务' },
  },
  { path: '/intel/areas', redirect: '/intel/tasks' },
  // 兼容其他子系统（如战场态势研判）的旧路径直达链接
  { path: '/intel/area', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'area' } }) },
  { path: '/intel/time', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'time' } }) },
  { path: '/intel/route', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'route' } }) },
  { path: '/intel/airport', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'airport' } }) },
  { path: '/intel/em', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'em' } }) },
  { path: '/intel/commnet', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'commnet' } }) },
  { path: '/:catchAll(.*)', redirect: '/intel/tasks' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router
