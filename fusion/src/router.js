import { createRouter, createWebHashHistory } from 'vue-router'

// 子系统 2：目标跟踪与分析系统（多源轨迹融合与型号判定）
// 三页闭环：多源对象查看 -> 融合结果 -> 实时综合态势（与参考系统结构一致）
const subsystem = 'multiSourceFusion'

const routes = [
  { path: '/', redirect: '/multi-source-fusion/sources' },
  { path: '/multi-source-fusion', redirect: '/multi-source-fusion/sources' },
  {
    path: '/multi-source-fusion/sources',
    name: 'fusionSources',
    component: () => import('@/apps/multi-source-fusion/views/SourceObjects.vue'),
    meta: { subsystem, module: 'fusionSources', title: 'multiSourceFusion.sourcesMenu', icon: 'icon-data-source', color: '#64b8ff' },
  },
  {
    path: '/multi-source-fusion/results',
    name: 'fusionResults',
    component: () => import('@/apps/multi-source-fusion/views/FusionResults.vue'),
    meta: { subsystem, module: 'fusionResults', title: 'multiSourceFusion.resultsMenu', icon: 'icon-pipeline', color: '#17c7bb' },
  },
  {
    path: '/multi-source-fusion/situation',
    name: 'fusionSituation',
    component: () => import('@/apps/multi-source-fusion/views/RealtimeSituation.vue'),
    meta: { subsystem, module: 'fusionSituation', title: 'multiSourceFusion.situationMenu', icon: 'icon-gis-service', color: '#7e5cf3' },
  },
  // 旧路径兼容重定向，避免书签或历史链接失效
  { path: '/multi-source-fusion/ingest', redirect: '/multi-source-fusion/sources' },
  { path: '/multi-source-fusion/tracking', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/anomaly', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/consistency', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/discrepancy', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/intent', redirect: '/multi-source-fusion/situation' },
  { path: '/multi-source-fusion/alert', redirect: '/multi-source-fusion/situation' },
  { path: '/:catchAll(.*)', redirect: '/multi-source-fusion/situation' },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router
