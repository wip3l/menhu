// 开源情报智能助手 —— 本地问答引擎
// 数据来源与工作台实时状态联动：数据集台账 / 本体映射 / 交换任务 / 待确认候选 / 情报成果
import { OSINT_SECTIONS, REGION } from './data'

const STATE_TEXT = { none: '未抽取', running: '抽取中', pending: '待确认', indexed: '已入库', error: '抽取异常' }
const SECTION_TITLE = { equipment: '装备图鉴', airbase: '空军基地', forces: '兵力编制' }

const compress = (text) => String(text || '').replace(/[\s，。、；：？！,.;:?!"'“”‘’（）()【】[\]]/g, '')

function tokensOf(question) {
  const latin = question.match(/[A-Za-z][A-Za-z0-9\-./]*/g) || []
  const blocks = question.match(/[\u4e00-\u9fa5]{2,}/g) || []
  const cjk = []
  for (const block of blocks) {
    for (let size = 6; size >= 2; size -= 1) {
      for (let start = 0; start + size <= block.length; start += 1) cjk.push(block.slice(start, start + size))
    }
  }
  return { latin, cjk }
}

function matchEntities(question) {
  const { latin, cjk } = tokensOf(question)
  const hits = []
  for (const [key, section] of Object.entries(OSINT_SECTIONS)) {
    for (const item of section.items) {
      const name = compress(item.name)
      const nameEn = compress(item.nameEn || '').toLowerCase()
      let score = 0
      for (const token of latin) {
        const lower = token.toLowerCase()
        if (lower.length >= 3 && (name.toLowerCase().includes(lower) || nameEn.includes(lower))) {
          score = Math.max(score, lower.length)
        }
      }
      for (const token of cjk) {
        if (token.length >= 3 && name.includes(token)) score = Math.max(score, token.length)
      }
      if (score >= 3) hits.push({ key, item, score })
    }
  }
  return hits.sort((a, b) => b.score - a.score)
}

const bullet = (label, value) => (value === undefined || value === null || value === '' ? '' : `· ${label}：${value}\n`)

function shorten(text, limit = 88) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
}

function describeEntity({ key, item }) {
  let body = ''
  if (key === 'equipment') {
    body += bullet('成果类型', item.category)
    body += bullet('服役国', (item.operators || [item.country]).join(' · '))
    body += bullet('原产国', item.origin)
    body += bullet('技术体系', item.techFamily)
    body += bullet('研制生产单位', item.manufacturer)
    body += bullet('状态', item.status)
    body += bullet('最近更新', item.updated)
    if (item.summary) body += `简介：${shorten(item.summary)}\n`
    return `【装备】${item.name}\n${body}在「${SECTION_TITLE.equipment}」里可以打开完整档案或点击「在线编辑」修订字段。`
  }
  if (key === 'airbase') {
    body += bullet('ICAO', item.icao)
    body += bullet('所属国家', item.country)
    body += bullet('军种', item.service)
    body += bullet('基地类型', item.type)
    body += bullet('跑道参数', item.runway)
    if (item.summary) body += `简介：${shorten(item.summary)}\n`
    return `【空军基地】${item.name}\n${body}在「${SECTION_TITLE.airbase}」详情页可查看卫星地图定位与驻训编成。`
  }
  body += bullet('所属国家', item.country)
  body += bullet('军种', item.service)
  body += bullet('编制层级', item.echelon)
  body += bullet('上级隶属', item.parent)
  if (item.summary) body += `简介：${shorten(item.summary)}\n`
  return `【编制单位】${item.name}\n${body}在「${SECTION_TITLE.forces}」里可以查看建制详情与修订历史。`
}

const stateTextOf = (pipeline) => {
  if (pipeline.state === 'running') return `抽取中 ${pipeline.progress || 0}%`
  if (pipeline.state === 'pending') return `待确认 ${pipeline.pending} 项`
  if (pipeline.state === 'indexed') return `已入库 ${pipeline.objects} 对象`
  return STATE_TEXT[pipeline.state] || '未抽取'
}

function describeDataset(row) {
  const pipeline = row.pipeline
  const detail = [
    `记录数：${row.rows} 条（${row.pendingSync ? `+${row.pendingSync} 待同步` : '已对齐'}）`,
    `本体映射：${row.ontologySummary}（${row.boundSummary}）`,
    `最近更新：${row.updated}`,
    `知识化状态：${stateTextOf(pipeline)}`,
  ]
  if (pipeline.objects || pipeline.relations) detail.push(`已确认对象 ${pipeline.objects} · 关系 ${pipeline.relations}`)
  return `【数据集】${row.id} ${row.name}\n${detail.map((line) => `· ${line}`).join('\n')}\n覆盖范围：${row.scope}`
}

function answerDataset(question, ctx) {
  const datasets = ctx.datasets || []
  if (!datasets.length) return null
  const idMatch = question.match(/DS[-\s]?0*(\d{1,2})/i)
  if (idMatch) {
    const id = `DS-${String(idMatch[1]).padStart(2, '0')}`
    const row = datasets.find((entry) => entry.id === id)
    if (row) return describeDataset(row)
  }
  const wantsDataset = /数据集|台账|源表|本体|映射|抽取|入库|同步/.test(question)
  const row = wantsDataset ? datasets.find((entry) => question.includes(entry.name)) : null
  if (row) return describeDataset(row)

  if (/数据集|台账|源表|映射/.test(question)) {
    const lines = datasets.map(
      (entry) => `· ${entry.id} ${entry.name}：${entry.rows} 条 · ${entry.boundSummary} · ${stateTextOf(entry.pipeline)}`,
    )
    return `【数据集台账】共 ${datasets.length} 个工作台数据集：\n${lines.join('\n')}\n可在「数据中心」点击「字段映射」「智能抽取」或「候选复核」进行操作。`
  }
  return null
}

function answerEntity(question, minScore = 4) {
  const hits = matchEntities(question)
  if (!hits.length) return null
  const best = hits[0]
  if (best.score < minScore) return null
  const counting = /多少|几个|几处|几支|几型|数量/.test(question)
  const hasModel = (question.match(/[A-Za-z][A-Za-z0-9\-./]{2,}/g) || []).length > 0
  if (counting && !hasModel) return null

  const others = hits
    .filter(
      (hit) =>
        hit.key === best.key &&
        hit.item.name !== best.item.name &&
        hit.score >= Math.max(4, best.score - 2),
    )
    .slice(0, 3)
  let text = describeEntity(best)
  if (others.length) {
    text += `\n另外还匹配到：${others.map((hit) => hit.item.name).join('、')}。`
  }
  return text
}

function answerCountry(question, ctx) {
  const country = REGION.countries.find((item) => question.includes(item.name))
  if (!country) return null
  const row = (ctx.regionRows || []).find((item) => item.iso === country.iso)
  if (!row) return null
  return [
    `【国别覆盖】${country.name}（${country.iso}）`,
    `· 装备图鉴：${row.equipment} 型`,
    `· 空军基地：${row.airbase} 处`,
    `· 兵力编制：${row.forces} 支`,
    '在对应栏目顶部可通过国家筛选下拉或「变更范围」快速聚焦。',
  ].join('\n')
}

function answerPipeline(question, ctx) {
  if (!/入库|对象|关系|待确认|候选|覆盖|告警|知识化|知识库|管道/.test(question)) return null
  const stats = ctx.pipeStats || []
  const value = (key) => stats.find((item) => item.key === key)?.value ?? 0
  const pendingStat = stats.find((item) => item.key === 'pending')
  const lines = [
    '【知识化管道态势】',
    `· 已入库对象 ${value('objects')} 个，关系 ${value('relations')} 条`,
    `· 待确认候选 ${value('pending')} 项${pendingStat?.sub ? `（${pendingStat.sub}）` : ''}`,
    `· 已覆盖数据集 ${value('covered')}`,
    `· 本体/任务告警 ${value('error')} 项`,
    '点击数据中心对应行的「候选复核」可查看原文溯源、属性比对表并按拓扑顺序批量入库。',
  ]
  return lines.join('\n')
}

function answerTasks(question, ctx) {
  if (!/任务|交换|失败|进行中|进度|批次/.test(question)) return null
  const tasks = ctx.tasks || []
  if (!tasks.length) return null
  const running = tasks.filter((t) => t.status === '进行中')
  const done = tasks.filter((t) => t.status === '已完成')
  const lines = [`【数据交换任务】共 ${tasks.length} 条（进行中 ${running.length} · 已完成 ${done.length}）`]
  for (const item of tasks.slice(0, 4)) {
    lines.push(`· ${item.id}（${item.type} · ${item.dataset}）：${item.status} ${item.progress}% ${item.stage || ''}`)
  }
  lines.push('展开「实时进度」可查看 4 阶段管道状态及异常文档重试入口。')
  return lines.join('\n')
}

function answerOverview(question, ctx) {
  if (!/总览|概览|统计|规模|成果|多少|几个|数量|一共|全部/.test(question)) return null
  const sections = [
    ['装备图鉴', '型', OSINT_SECTIONS.equipment.items.length],
    ['空军基地', '处', OSINT_SECTIONS.airbase.items.length],
    ['兵力编制', '支', OSINT_SECTIONS.forces.items.length],
  ]
  return [
    `【开源情报总览】区域：${REGION.name}`,
    ...sections.map(([label, unit, count]) => `· ${label}：${count} ${unit}`),
    `· 合计情报成果 ${ctx.totalRecords ?? sections.reduce((sum, [, , count]) => sum + count, 0)} 项 · 6 种数据类型`,
    `· 覆盖 ${REGION.countries.length} 个国家（地区）：${REGION.countries.map((item) => item.name).join('、')}`,
    `· 数据中心管理 ${(ctx.datasets || []).length} 个工作台数据集、${(ctx.tasks || []).length} 条交换任务`,
  ].join('\n')
}

const HELP_TEXT = [
  '【开源情报分析智能体】可直接查询当前工作台实时数据：',
  '· 当前有多少待确认候选和入库对象',
  '· DS-01 装备图鉴或 DS-02 空军基地的本体映射状态',
  '· 摩洛哥有多少装备、空军基地与编制单位',
  '· 拉巴特-萨莱空军基地或 F-16V 的档案参数',
].join('\n')

function answerUsage(question) {
  if (!/怎么用|如何|帮助|能问|会什么|能做|干什么|会做|功能|使用|介绍|help/.test(question)) return null
  return HELP_TEXT
}

const FALLBACK = `暂未命中特定规则，你可以试试这样提问：\n${HELP_TEXT}`

export function answerOsintQuestion(question, ctx = {}) {
  const text = String(question || '').trim()
  if (!text) return FALLBACK
  return (
    answerDataset(text, ctx) ||
    answerEntity(text) ||
    answerCountry(text, ctx) ||
    answerPipeline(text, ctx) ||
    answerTasks(text, ctx) ||
    answerUsage(text) ||
    answerOverview(text, ctx) ||
    answerEntity(text, 3) ||
    FALLBACK
  )
}

export const OSINT_ASSISTANT_SUGGESTIONS = [
  '当前还有多少待确认候选',
  'DS-01 装备图鉴的本体映射状态',
  '摩洛哥有多少装备和空军基地',
]

export function buildGreeting(ctx = {}) {
  const records = ctx.totalRecords
  const datasets = (ctx.datasets || []).length
  return [
    '【观衡防务情报智能体已就绪】',
    records ? `· 当前汇聚 ${records} 项结构化情报成果、${datasets} 个工作台数据集与 6 种数据类型。` : '',
    '· 支持检索装备/基地/编制档案、查询本体映射进度及数据交换任务状态。',
  ]
    .filter(Boolean)
    .join('\n')
}
