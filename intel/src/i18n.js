// 语言包(与参考系统同构,合并情报分析挖掘与目标跟踪多源融合命名空间)
import { createI18n } from 'vue-i18n'
import { zhCN as fusionZhCN } from '../../fusion/src/i18n.js'

export const zhCN = {
  intelProduction: {
    collapseMenu: '收起菜单',
    expandMenu: '展开菜单',
    timeMenu: '时间规律',
    areaMenu: '区域活动',
    routeMenu: '主要航线',
    emMenu: '载荷规律',
    commNetMenu: '通信组网',
    airportMenu: '起降分析',
    query: '查询',
    reset: '重置',
    reload: '重新加载',
    create: '创建任务',
    open: '打开',
    copy: '复制',
    remove: '删除',
    rerun: '重新分析',
    backToList: '返回任务列表',
    startAnalysis: '开始分析',
    analyzing: '分析中',
    analyzed: '分析完成',
    count: '共 {total} 条',
    noData: '暂无数据',
    operation: '操作',
    detail: '详情',
    all: '全部',
    timeRange: '时间范围',
    compareRange: '对比时间段',
    creator: '创建人',
    createTime: '创建时间',
    lastAnalysisTime: '最近分析时间',
    status: '任务状态',
    hasResult: '已有结果',
    taskName: '任务名称',
    taskNote: '任务说明',
    saveNote: '保存说明',
    noteSaved: '分析说明已保存到当前任务',
    resultTabs: '分析结果',
    sampleDataTip: '原型演示数据',
    prototypeOnly: '原型环境暂未接入',
    settings: '设置',
    language: '语言',
    closeTab: '关闭',
    closeOtherTabs: '关闭其他标签页',
    closeRightTabs: '关闭右侧标签页',
    expand: '展开',
    collapse: '收起',
  },
  datePicker: {
    startTime: '开始时间',
    endTime: '结束时间',
    dateTime: '日期时间',
    date: '日期',
  },
  pagination: {
    total: '共 {total} 条',
  },
  select: {
    placeholder: '请选择',
  },
  oper: {
    cancel: '取消',
    confirm: '确定',
  },
  userCenter: {
    name: '个人中心',
    logout: '退出登录',
    systemConfig: {
      theme: { label: '切换主题', dark: '深色主题', light: '浅色主题' },
      language: '系统语言',
      personalInfo: '个人信息',
      title: '系统配置',
    },
    changePassword: { title: '修改密码' },
  },
  // 右侧智能助手(顶栏入口,展开时挤压主内容区;快捷提问与七大分析模块一一对应)
  assistant: {
    title: '智能助手',
    open: '打开智能助手',
    collapse: '收起智能助手',
    placeholder: '输入问题，例如“电磁活动情况如何”',
    greeting:
      '您好，我是智能助手。\n可以点下方快捷提问了解各分析模块的最新结果，也可以直接输入问题。',
    suggestions: {
      overview: '态势总览',
      area: '区域活动',
      time: '时间规律',
      route: '轨迹航线',
      airport: '起降与进离场',
      em: '电磁活动',
      comm: '通信组网',
      usage: '功能怎么用',
    },
    questions: {
      overview: '当前态势总览',
      area: '任务区域活动情况',
      time: '目标活动的时间规律',
      route: '轨迹航线分析结果',
      airport: '机场起降与进离场规律',
      em: '电磁活动情况',
      comm: '通信组网情况',
      usage: '各个功能怎么用',
    },
    answers: {
      overview:
        '当前演示数据窗口为 2026-04-01 ~ 2026-09-30：\n· 融合目标 {targets} 个（已确认 {confirmed} 个）\n· 关注区域 {areas} 个，其中任务区域 {taskAreas} 个\n· 机场 {airports} 个、典型航线 {routes} 条\n· 雷达辐射源 {emitters} 部、通信目标 {commTargets} 个、通信网络 {commNets} 个',
      area: '共有 {total} 个任务区域，按任务性质分布：\n{detail}\n可前往“区域活动”模块查看各区域详细活动特征与行为候选。',
      areaItem: '· {kind}：{count} 个',
      time:
        '时间规律要点（默认任务口径）：\n· 累计活动 {total} 次，合计 {hours}（平均 {avg}）\n· 高峰时段：{peaks}，工作日活动量约为非工作日的 1.8 倍\n· {repeat}\n· 高频活动区域：{mainAreas}\n可前往“时间规律”模块调整任务范围重新分析。',
      route:
        '轨迹航线要点（默认任务口径）：\n· 连续轨迹 {tracks} 条，涉及目标 {targets} 个，聚类形成典型航线 {routes} 条\n· 累计航程 {dist}，轨迹完整率 {integrity}\n· 全局航线 {allRoutes} 条：入航线 {inRoutes}、任务航线 {taskRoutes}、出航线 {outRoutes}\n可前往“轨迹航线”模块查看单轨迹剖面与机动事件明细。',
      airport:
        '起降与进离场要点（以{name}为例）：\n· 起飞高峰 {depPeak}（{depDir}），进场高峰 {arrPeak}（{arrDir}）\n· 示例任务中起飞目标 {depTargets} 个、进场目标 {arrTargets} 个，其中 {both} 个既起飞又落地\n全系统共覆盖 {airports} 个机场（含阿尔及利亚方向友方基地 {friendly} 个）。\n可前往“起降与进离场”模块切换机场查看。',
      em:
        '电磁活动要点（不限空间范围）：\n· 关联雷达辐射源 {emitters} 部、通信目标 {commTargets} 个，状态观测记录 {records} 条\n· 雷达主模式：{modes}；参数主区间 {paramRange}\n· 通信主信号：{signals}\n结论边界：未截获信号不能判定为电磁静默；雷达模式变化不直接等同于任务意图变化。\n可前往“电磁活动”模块按区域/航线下钻。',
      comm:
        '通信组网要点（全量观测）：\n· 通信网络 {nets} 个，组网观测记录 {records} 条，涉及通信目标 {targets} 个\n· 平均成员 {avg} 个/次，单次最多 {max} 个\n可前往“通信组网”模块查看网络拓扑、成员变化与重叠矩阵。',
      usage:
        '系统六大分析模块：\n· {area}：区域活动统计与任务区域行为分析（轨迹形态、机动特征、多目标共同活动）\n· {time}：目标活动的时间规律与周期特征\n· {route}：轨迹运动状态、机动变化与典型航线\n· {airport}：机场起降批次与进离场规律\n· {em}：雷达信号参数与电磁活动规律\n· {commNet}：通信目标、组网关系与成员变化',
      fallback:
        '抱歉，这个问题我暂时无法解答。\n您可以问我各模块的情况：态势总览、区域活动、时间规律、轨迹航线、起降与进离场、电磁活动、通信组网，或“功能怎么用”。',
    },
  },
  info: {
    appName: '情报分析挖掘',
  },
}

export const enUS = {
  intelProduction: {
    collapseMenu: 'Collapse Menu',
    expandMenu: 'Expand Menu',
    timeMenu: 'Time Patterns',
    areaMenu: 'Area Activity',
    routeMenu: 'Main Routes',
    emMenu: 'Payload Patterns',
    commNetMenu: 'Comm Networks',
    airportMenu: 'Airport Ops',
    query: 'Query',
    reset: 'Reset',
    reload: 'Reload',
    create: 'Create Task',
    open: 'Open',
    copy: 'Copy',
    remove: 'Delete',
    rerun: 'Re-run Analysis',
    backToList: 'Back to Task List',
    startAnalysis: 'Start Analysis',
    analyzing: 'Analyzing',
    analyzed: 'Analysis Complete',
    count: 'Total {total}',
    noData: 'No Data',
    operation: 'Actions',
    detail: 'Detail',
    all: 'All',
    timeRange: 'Time Range',
    compareRange: 'Comparison Period',
    creator: 'Creator',
    createTime: 'Created At',
    lastAnalysisTime: 'Last Analyzed At',
    status: 'Task Status',
    hasResult: 'Has Result',
    taskName: 'Task Name',
    taskNote: 'Task Note',
    saveNote: 'Save Note',
    noteSaved: 'Analysis note saved to the current task',
    resultTabs: 'Analysis Results',
    sampleDataTip: 'Prototype Demo Data',
    prototypeOnly: 'Not available in prototype',
    settings: 'Settings',
    language: 'Language',
    closeTab: 'Close',
    closeOtherTabs: 'Close Other Tabs',
    closeRightTabs: 'Close Tabs to the Right',
    expand: 'Expand',
    collapse: 'Collapse',
  },
  datePicker: {
    startTime: 'Start Time',
    endTime: 'End Time',
    dateTime: 'Date & Time',
    date: 'Date',
  },
  pagination: {
    total: 'Total {total}',
  },
  select: {
    placeholder: 'Please select',
  },
  oper: {
    cancel: 'Cancel',
    confirm: 'OK',
  },
  userCenter: {
    name: 'Personal Center',
    logout: 'Sign Out',
    systemConfig: {
      theme: { label: 'Switch Theme', dark: 'Dark Theme', light: 'Light Theme' },
      language: 'System Language',
      personalInfo: 'Personal Info',
      title: 'System Settings',
    },
    changePassword: { title: 'Change Password' },
  },
  // 右侧智能助手(顶栏入口,展开时挤压主内容区;快捷提问与七大分析模块一一对应)
  assistant: {
    title: 'AI Assistant',
    open: 'Open Assistant',
    collapse: 'Collapse Assistant',
    placeholder: 'Ask something, e.g. "How is electromagnetic activity"',
    greeting:
      'Hello, I am the AI assistant.\nUse the quick questions below for the latest results of each analysis module, or type your own question.',
    suggestions: {
      overview: 'Overview',
      area: 'Area Activity',
      time: 'Time Patterns',
      route: 'Route Patterns',
      airport: 'Airport Ops',
      em: 'EM Activity',
      comm: 'Comm Networks',
      usage: 'How to Use',
    },
    questions: {
      overview: 'Current situation overview',
      area: 'Task area activity',
      time: 'Temporal patterns of target activity',
      route: 'Route pattern analysis results',
      airport: 'Airport departure & arrival patterns',
      em: 'Electromagnetic activity status',
      comm: 'Communication network status',
      usage: 'How to use each module',
    },
    answers: {
      overview:
        'Current demo data window: 2026-04-01 ~ 2026-09-30:\n· {targets} fused targets ({confirmed} confirmed)\n· {areas} areas of interest, including {taskAreas} task areas\n· {airports} airports, {routes} typical routes\n· {emitters} radar emitters, {commTargets} communication targets, {commNets} communication networks',
      area:
        'There are {total} task areas in total, by task kind:\n{detail}\nOpen the "Area Activity" module for detailed activity features and behavior candidates of each area.',
      areaItem: '· {kind}: {count}',
      time:
        'Time pattern highlights (default task scope):\n· {total} activities in total, {hours} (avg {avg})\n· Peak hours: {peaks}; weekday activity is ~1.8x that of weekends\n· {repeat}\n· High-frequency areas: {mainAreas}\nOpen the "Time Patterns" module to re-analyze with a different task scope.',
      route:
        'Route pattern highlights (default task scope):\n· {tracks} continuous tracks covering {targets} targets, clustered into {routes} typical routes\n· Total distance {dist}, track integrity {integrity}\n· {allRoutes} routes in total: {inRoutes} inbound, {taskRoutes} in-area, {outRoutes} outbound\nOpen the "Route Patterns" module for single-track profiles and maneuver events.',
      airport:
        'Airport ops highlights (using {name} as an example):\n· Departure peak {depPeak} ({depDir}), arrival peak {arrPeak} ({arrDir})\n· In the sample task: {depTargets} targets departed, {arrTargets} arrived, {both} did both\nThe system covers {airports} airports in total (including {friendly} friendly bases toward Algeria).\nOpen the "Airport Departures & Arrivals" module to switch airports.',
      em:
        'EM activity highlights (no spatial restriction):\n· {emitters} radar emitters and {commTargets} communication targets, {records} status observation records\n· Main radar modes: {modes}; main parameter range {paramRange}\n· Main comm signals: {signals}\nBoundary: no interception does not mean EM silence; radar mode changes do not directly imply mission intent.\nOpen the "Electromagnetic Activity" module to drill down by area or route.',
      comm:
        'Communication network highlights (all observations):\n· {nets} networks, {records} observation records, covering {targets} communication targets\n· Avg {avg} members per observation, max {max}\nOpen the "Communication Networks" module for topology, member changes and the overlap matrix.',
      usage:
        'Six analysis modules:\n· {area}: area activity statistics and task-area behavior analysis (track patterns, maneuvers, multi-target co-activity)\n· {time}: temporal patterns and periodicity of target activity\n· {route}: track motion state, maneuver changes and typical routes\n· {airport}: airport departure/arrival batches and approach/departure patterns\n· {em}: radar signal parameters and electromagnetic activity patterns\n· {commNet}: communication targets, network membership and changes',
      fallback:
        'Sorry, I cannot answer that yet.\nYou can ask me about: situation overview, area activity, time patterns, route patterns, airport ops, EM activity, communication networks, or "how to use".',
    },
  },
  info: {
    appName: 'Intelligence Analysis & Mining',
  },
}

// 各分析视图的语言包(由 src/apps/intel-production/i18n/messages.*.js 提供)
import { zh as timePatternsZh, en as timePatternsEn } from './apps/intel-production/i18n/messages.timePatterns.js'
import { zh as areaActivityZh, en as areaActivityEn } from './apps/intel-production/i18n/messages.areaActivity.js'
import { zh as routePatternsZh, en as routePatternsEn } from './apps/intel-production/i18n/messages.routePatterns.js'
import { zh as airportOpsZh, en as airportOpsEn } from './apps/intel-production/i18n/messages.airportOps.js'
import { zh as emActivityZh, en as emActivityEn } from './apps/intel-production/i18n/messages.emActivity.js'
import { zh as commNetworksZh, en as commNetworksEn } from './apps/intel-production/i18n/messages.commNetworks.js'
import { zh as comprehensiveZh, en as comprehensiveEn } from './apps/intel-production/i18n/messages.comprehensive.js'
import { zh as facilityZh, en as facilityEn } from './apps/intel-production/i18n/messages.facility.js'
import { zh as sharedZh, en as sharedEn } from './apps/intel-production/i18n/messages.shared.js'

zhCN.multiSourceFusion = fusionZhCN.multiSourceFusion
zhCN.message = fusionZhCN.message
enUS.multiSourceFusion = fusionZhCN.multiSourceFusion
enUS.message = fusionZhCN.message

zhCN.intelProduction.views = {
  timePatterns: timePatternsZh,
  areaActivity: areaActivityZh,
  routePatterns: routePatternsZh,
  airportOps: airportOpsZh,
  emActivity: emActivityZh,
  commNetworks: commNetworksZh,
  comprehensive: comprehensiveZh,
  facility: facilityZh,
  shared: sharedZh,
}
enUS.intelProduction.views = {
  timePatterns: timePatternsEn,
  areaActivity: areaActivityEn,
  routePatterns: routePatternsEn,
  airportOps: airportOpsEn,
  emActivity: emActivityEn,
  commNetworks: commNetworksEn,
  comprehensive: comprehensiveEn,
  facility: facilityEn,
  shared: sharedEn,
}

const storageKey = 'intelligence-production-language'

// 语言优先级:URL ?lang= > localStorage > 默认 zh-CN
// 支持 ?lang= 是为了便于验证与分享(例如直接给出英文页链接),不影响原有本地记忆行为
function urlLocale() {
  try {
    const raw = new URLSearchParams(window.location.search).get('lang')
    if (!raw) return null
    const v = raw.toLowerCase()
    if (v === 'en' || v === 'en-us') return 'en-US'
    if (v === 'zh' || v === 'zh-cn') return 'zh-CN'
    return null
  } catch {
    return null
  }
}

function storedLocale() {
  const fromUrl = urlLocale()
  if (fromUrl) return fromUrl
  try {
    return window.localStorage.getItem(storageKey) === 'en-US' ? 'en-US' : 'zh-CN'
  } catch {
    return 'zh-CN'
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: storedLocale(),
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN, 'en-US': enUS },
})

export function setLocale(lang) {
  if (!['zh-CN', 'en-US'].includes(lang)) return
  i18n.global.locale.value = lang
  document.documentElement.lang = lang === 'zh-CN' ? 'zh-CN' : 'en'
  try { window.localStorage.setItem(storageKey, lang) } catch { /* Storage may be unavailable. */ }
}
