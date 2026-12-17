import { createRouter, createWebHashHistory } from 'vue-router'

// 情报分析挖掘：统一分析任务中心 + 并入目标融合（三页闭环）
// 保留旧专题、区域与多源融合路由自动重定向，确保跨子系统跳转兼容
const routes = [
  { path: '/', redirect: '/intel/tasks' },
  { path: '/intel', redirect: '/intel/tasks' },
  {
    path: '/intel/tasks',
    name: 'taskCenter',
    component: () => import('@/apps/intel-production/views/TaskCenter.vue'),
    meta: { title: '分析任务', group: 'intel' },
  },
  { path: '/intel/areas', redirect: '/intel/tasks' },
  // 兼容其他子系统的旧路径直达链接
  { path: '/intel/area', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'area' } }) },
  { path: '/intel/time', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'time' } }) },
  { path: '/intel/route', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'route' } }) },
  { path: '/intel/airport', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'airport' } }) },
  { path: '/intel/em', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'em' } }) },
  { path: '/intel/commnet', redirect: (to) => ({ path: '/intel/tasks', query: { ...to.query, type: 'commnet' } }) },

  // 并入：目标融合（多源对象查看 -> 融合结果 -> 融合地图）
  { path: '/multi-source-fusion', redirect: '/multi-source-fusion/sources' },
  {
    path: '/multi-source-fusion/sources',
    name: 'fusionSources',
    component: () => import('../../fusion/src/apps/multi-source-fusion/views/SourceObjects.vue'),
    meta: { group: 'fusion', module: 'fusionSources', title: 'multiSourceFusion.sourcesMenu', icon: 'icon-data-source', color: '#64b8ff' },
  },
  {
    path: '/multi-source-fusion/results',
    name: 'fusionResults',
    component: () => import('../../fusion/src/apps/multi-source-fusion/views/FusionResults.vue'),
    meta: { group: 'fusion', module: 'fusionResults', title: 'multiSourceFusion.resultsMenu', icon: 'icon-pipeline', color: '#17c7bb' },
  },
  {
    path: '/multi-source-fusion/situation',
    name: 'fusionSituation',
    component: () => import('../../fusion/src/apps/multi-source-fusion/views/RealtimeSituation.vue'),
    meta: { group: 'fusion', module: 'fusionSituation', title: 'multiSourceFusion.situationMenu', icon: 'icon-gis-service', color: '#7e5cf3' },
  },
  { path: '/multi-source-fusion/ingest', redirect: '/multi-source-fusion/sources' },
  { path: '/multi-source-fusion/tracking', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/anomaly', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/consistency', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/discrepancy', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/intent', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/alert', redirect: '/multi-source-fusion/situation' },

  { path: '/:catchAll(.*)', redirect: '/intel/tasks' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router
