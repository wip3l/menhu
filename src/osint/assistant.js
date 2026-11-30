// 开源情报智能助手 —— 本地问答引擎
// 数据来源就是工作台里正在展示的那一份：数据集台账 / 交换任务 / 待确认候选 / 情报成果。
// 全部是同步的纯函数计算，不发任何网络请求，与整个原型「静态演示」的口径保持一致。
import { OSINT_SECTIONS, REGION } from './data'

const STATE_TEXT = { none: '未抽取', running: '抽取中', pending: '待确认', indexed: '已入库', error: '抽取异常' }
const SECTION_TITLE = { equipment: '装备图鉴', airbase: '空军基地', forces: '兵力编制' }

// 去掉标点与空白，便于对实体名做包含判断
const compress = (text) => String(text || '').replace(/[\s，。、；：？！,.;:?!"'“”‘’（）()【】[\]]/g, '')

// 从提问里抽出可能指代实体的片段：西文型号（F-16 / F-35A）与中文词块滑窗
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

// 在三个实体栏目里找最可能被问到的条目；分数取最长命中片段长度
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

// 简介原文很长（有的上千字），面板里只给一句概括，避免气泡撑满整屏
function shorten(text, limit = 88) {
  const flat = String(text || '').replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
}

function describeEntity({ key, item }) {
  let body = ''
  if (key === 'equipment') {
    body += bullet('成果类型', item.category)
    body += bullet('服役国', item.country)
    body += bullet('原产国', item.origin)
    body += bullet('技术体系', item.techFamily)
    body += bullet('研制生产单位', item.manufacturer)
    body += bullet('状态', item.status)
    body += bullet('最近更新', item.updated)
    if (item.summary) body += `简介：${shorten(item.summary)}\n`
    return `【装备】${item.name}\n${body}在「${SECTION_TITLE.equipment}」里可以打开完整档案。`
  }
  if (key === 'airbase') {
    body += bullet('ICAO', item.icao)
    body += bullet('所属国家', item.country)
    body += bullet('军种', item.service)
    body += bullet('基地类型', item.type)
    body += bullet('跑道参数', item.runway)
    if (item.summary) body += `简介：${shorten(item.summary)}\n`
    return `【空军基地】${item.name}\n${body}在「${SECTION_TITLE.airbase}」里可以查看详情。`
  }
  body += bullet('所属国家', item.country)
  body += bullet('军种', item.service)
  body += bullet('编制层级', item.echelon)
  body += bullet('上级隶属', item.parent)
  if (item.summary) body += `简介：${shorten(item.summary)}\n`
  return `【编制单位】${item.name}\n${body}在「${SECTION_TITLE.forces}」里可以查看详情。`
}

const stateTextOf = (pipeline) => {
  if (pipeline.state === 'running') return `抽取中 ${pipeline.progress || 0}%`
  if (pipeline.state === 'pending') return `待确认 ${pipeline.pending} 条`
  if (pipeline.state === 'indexed') return `已入库 ${pipeline.objects} 个对象`
  return STATE_TEXT[pipeline.state] || '未开始'
}

// ---------- 各类问题 ----------
function answerDataset(question, ctx) {
  const datasets = ctx.datasets || []
  if (!datasets.length) return null
  const idMatch = question.match(/DS[-\s]?0*(\d{1,2})/i)
  if (idMatch) {
    const id = `DS-${String(idMatch[1]).padStart(2, '0')}`
    const row = datasets.find((entry) => entry.id === id)
    if (row) return describeDataset(row)
  }
  // 数据集名和栏目名会撞车（例如「空军基地」既是一个数据集也是一级栏目），
  // 只有问题里带了台账类词汇时才按数据集名回答，否则交给后面的栏目/总览规则
  const wantsDataset = /数据集|台账|源表|记录|字段|存储|抽取|入库|批/.test(question)
  const row = wantsDataset ? datasets.find((entry) => question.includes(entry.name)) : null
  if (row) return describeDataset(row)

  if (/数据集|台账|源表/.test(question)) {
    const lines = datasets.map(
      (entry) => `· ${entry.id} ${entry.name}：${entry.rows} 条 / ${entry.fields} 字段 / ${entry.size} · ${stateTextOf(entry.pipeline)}`
    )
    return `共 ${datasets.length} 个开源数据集：\n${lines.join('\n')}\n需要看某一张的明细，直接问数据集编号或名称。`
  }
  return null
}

function describeDataset(row) {
  const pipeline = row.pipeline
  const detail = [
    `记录数：${row.rows} 条`,
    `字段数：${row.fields}`,
    `存储占用：${row.size}`,
    `最近更新：${row.updated}`,
    `知识化状态：${stateTextOf(pipeline)}`,
  ]
  if (pipeline.state === 'indexed') detail.push(`对象 ${pipeline.objects} · 关系 ${pipeline.relations}`)
  if (pipeline.batch) detail.push(`最近批次：${pipeline.batch}`)
  if (pipeline.error) detail.push(`异常：${pipeline.error}`)
  return `【数据集】${row.id} ${row.name}\n${detail.map((line) => `· ${line}`).join('\n')}\n覆盖范围：${row.scope}`
}

function answerEntity(question, minScore = 4) {
  const hits = matchEntities(question)
  if (!hits.length) return null
  const best = hits[0]
  // 分数太低时容易误判（例如只命中「直升机」这类通用词），交回给后面的规则
  if (best.score < minScore) return null
  // 纯计数问法（「空军基地有多少个」）不该落到某一个具体条目上，
  // 除非问句里带了 F-16 这类具体型号
  const counting = /多少|几个|几处|几支|几型|数量/.test(question)
  const hasModel = (question.match(/[A-Za-z][A-Za-z0-9\-./]{2,}/g) || []).length > 0
  if (counting && !hasModel) return null

  const others = hits
    .filter(
      (hit) =>
        hit.key === best.key &&
        hit.item.name !== best.item.name &&
        hit.score >= Math.max(4, best.score - 2)
    )
    .slice(0, 3)
  let text = describeEntity(best)
  if (others.length) {
    text += `\n\n另外还匹配到：${others.map((hit) => hit.item.name).join('、')}。需要哪一个的详情可以直接说名字。`
  }
  return text
}

function answerCountry(question, ctx) {
  const country = REGION.countries.find((item) => question.includes(item.name))
  if (!country) return null
  const row = (ctx.regionRows || []).find((item) => item.iso === country.iso)
  if (!row) return null
  return [
    `【国别】${country.name}（${country.iso}）`,
    `· 装备图鉴：${row.equipment} 型`,
    `· 空军基地：${row.airbase} 处`,
    `· 兵力编制：${row.forces} 支`,
    '要按国别筛选，可以在对应栏目里用「所属国家 / 服役国」下拉。',
  ].join('\n')
}

function answerPipeline(question, ctx) {
  if (!/入库|对象|关系|待确认|候选|覆盖|异常|知识化|知识库|管道/.test(question)) return null
  const datasets = ctx.datasets || []
  const stats = ctx.pipeStats || []
  const value = (key) => stats.find((item) => item.key === key)?.value ?? 0
  const uncovered = datasets.filter((entry) => entry.pipeline.state !== 'indexed')
  const broken = datasets.filter((entry) => entry.pipeline.state === 'error')
  const lines = [
    '【知识化管道】',
    `· 已入库对象 ${value('objects')} 个，关系 ${value('relations')} 条`,
    `· 待确认候选 ${value('pending')} 条`,
    `· 已覆盖数据集 ${value('covered')}`,
    `· 异常待处理 ${value('error')} 个`,
  ]
  if (uncovered.length) {
    lines.push(`· 尚未入库：${uncovered.map((entry) => `${entry.id} ${entry.name}`).join('、')}`)
  }
  for (const entry of broken) lines.push(`· 异常详情：${entry.id} ${entry.name} —— ${entry.pipeline.error || '上次执行中断'}`)
  lines.push('在「数据中心」页点各数据集的「智能抽取」可以推进管道。')
  return lines.join('\n')
}

function answerTasks(question, ctx) {
  if (!/任务|交换|失败|进行中|进度|批次/.test(question)) return null
  const tasks = ctx.tasks || []
  if (!tasks.length) return null
  const group = (status) => tasks.filter((item) => item.status === status)
  const running = group('进行中')
  const failed = group('失败')
  const done = group('已完成')
  const lines = [`【数据交换任务】共 ${tasks.length} 条：进行中 ${running.length} · 已完成 ${done.length} · 失败 ${failed.length}`]
  for (const item of running) {
    lines.push(`· 进行中 ${item.id}（${item.dataset}·${item.type}）进度 ${item.progress}%`)
  }
  for (const item of failed) {
    const reason = item.result?.error ? `：${item.result.error}` : ''
    lines.push(`· 失败 ${item.id}（${item.dataset}·${item.type}）停在 ${item.progress}%${reason}`)
  }
  const latest = tasks[0]
  if (latest) lines.push(`最近一条：${latest.id}（${latest.time}，${latest.status}）`)
  return lines.join('\n')
}

function answerOverview(question, ctx) {
  if (!/总览|概览|统计|规模|成果|多少|几个|数量|一共|全部/.test(question)) return null
  const sections = [
    ['装备图鉴', '型', OSINT_SECTIONS.equipment.items.length],
    ['空军基地', '处', OSINT_SECTIONS.airbase.items.length],
    ['兵力编制', '支', OSINT_SECTIONS.forces.items.length],
  ]
  const lines = [
    `【开源情报总览】区域：${REGION.name}`,
    ...sections.map(([label, unit, count]) => `· ${label}：${count} ${unit}`),
    `· 合计情报成果 ${ctx.totalRecords ?? sections.reduce((sum, [, , count]) => sum + count, 0)} 项`,
    `· 覆盖 ${REGION.countries.length} 个国家（地区）：${REGION.countries.map((item) => item.name).join('、')}`,
    `· 数据集 ${(ctx.datasets || []).length} 个，交换任务 ${(ctx.tasks || []).length} 条`,
  ]
  return lines.join('\n')
}

const HELP_TEXT = [
  '我可以直接查这份开源情报数据，试试这样问：',
  '· 已入库多少个对象、还有多少待确认候选',
  '· DS-02 机载雷达有多少条记录',
  '· 摩洛哥有多少装备和基地',
  '· 哪些交换任务失败了',
  '· F-16 的服役国和研制单位',
].join('\n')

function answerUsage(question) {
  if (!/怎么用|如何|帮助|能问|会什么|能做|干什么|会做|功能|使用|介绍|help/.test(question)) return null
  return HELP_TEXT
}

const FALLBACK = `这句我还没接住，换个问法试试：\n${HELP_TEXT}`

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
    // 兜底再来一轮放宽阈值的实体匹配：「阿帕奇」这类 3 字名称只有在其它规则都没命中时才认
    answerEntity(text, 3) ||
    FALLBACK
  )
}

export const OSINT_ASSISTANT_SUGGESTIONS = [
  '还有多少待确认候选',
  'DS-02 有多少条记录',
  '哪些交换任务失败了',
  '摩洛哥有多少装备',
]

export function buildGreeting(ctx = {}) {
  const records = ctx.totalRecords
  const datasets = (ctx.datasets || []).length
  return [
    '我是开源情报智能助手，可以直接查这套工作台里的数据。',
    records ? `当前收录 ${records} 项情报成果、${datasets} 个数据集。` : '',
    '问数据、问进度、问某型装备的档案，都可以。',
  ]
    .filter(Boolean)
    .join('\n')
}
