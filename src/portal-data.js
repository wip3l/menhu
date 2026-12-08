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
  // 数据中心:复用本原型内置对象库页面(路由 /tools/domain-knowledge)
  { id: 'domainKnowledge', route: '/tools/domain-knowledge' },
  { id: 'intelligentCenter', route: '/tools/intelligent-center' },
  // 智能问答(技术书 3.4):内置五大场景图表文问答工作台
  { id: 'intelligentQa', route: '/tools/intelligent-qa' },
  // 知识体系:本地完整本体建模、数据工程与智能体底座(多页入口 /ontology/)
  { id: 'knowledgeSystem', page: './ontology/' },
  // 值班日报:本地态势汇聚、值班交接与简报导出工作台
  { id: 'shiftDailyReport', route: '/tools/daily-report' },
]

// 专业智能体
export const portalAgents = [
  { id: 'osintAgent' },
  { id: 'intelExtractionAgent' },
  { id: 'targetTrackAgent' },
  { id: 'intelFusionAgent' },
  { id: 'situationAssessmentAgent' },
]
