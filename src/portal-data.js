export const portalSystems = [
  // 开源情报分析系统:门户内置本地原型(路由 /systems/osint)
  { id: 'osintAnalysis', route: '/systems/osint' },
  // 目标跟踪与分析系统:已合入门户(多页入口 /fusion/)
  { id: 'trackAnalysis', page: './fusion/' },
  // 情报综合与分析系统:已合入门户(多页入口 /intel/)
  { id: 'intelligenceAnalysis', page: './intel/' },
  // 战场态势分析研判系统:已合入门户(多页入口 /situation/)
  { id: 'battlefieldSituation', page: './situation/' },
]

export const portalTools = [
  // 领域知识库:本原型内置页面(路由 /tools/domain-knowledge)
  { id: 'domainKnowledge', route: '/tools/domain-knowledge' },
  // 情报智能问答(技术书 3.4):内置五大场景图表文问答工作台
  { id: 'intelligentQa', route: '/tools/intelligent-qa' },
  { id: 'intelligentCenter', route: '/tools/intelligent-center' },
  { id: 'knowledgeSystem', url: 'https://anstec.cec.sc.cn/electronic-countermeasure/?lang=zh-CN#/identity-overview' },
]

// 专业智能体
export const portalAgents = [
  { id: 'osintAgent' },
  { id: 'intelExtractionAgent' },
  { id: 'targetTrackAgent' },
  { id: 'intelFusionAgent' },
  { id: 'situationAssessmentAgent' },
]
