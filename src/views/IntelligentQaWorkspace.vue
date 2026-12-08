<script setup>
import { computed, nextTick, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  mdiArrowLeft, mdiChartBar, mdiCheck, mdiContentCopy, mdiDeleteOutline,
  mdiHistory, mdiLinkVariant, mdiMessageQuestionOutline, mdiPin, mdiPinOff,
  mdiPlus, mdiSend, mdiThumbDownOutline, mdiThumbUpOutline, mdiDatabaseSearchOutline,
} from '@mdi/js'
import IconGlyph from '../components/IconGlyph.vue'
import InlineEChart from '../components/InlineEChart.vue'
import { OSINT_SECTIONS } from '../osint/data'
import {
  OSINT_EQUIPMENT_PROFILES,
  getSharedFusionTargets,
  getSharedFriendlyDefense,
  getSharedIntelBaselines,
  evaluateTargetThreatAndIntent,
  haversineKm,
  getSharedOntologies,
  getActiveOntologyId,
  setActiveOntologyId,
} from '../shared/ew-knowledge-bridge'

const qaOntologies = ref(getSharedOntologies())
const selectedOntologyId = ref(getActiveOntologyId())
const selectedOntologyName = computed(
  () => qaOntologies.value.find((o) => o.id === selectedOntologyId.value)?.name || qaOntologies.value[0]?.name || '（新）电子对抗知识体系本体建模V3.1'
)
const deepThinking = ref(true)
const memoryRounds = ref(10)
const attachedFiles = ref([])
const qaFileInput = ref(null)

function onOntologyPick(id) {
  selectedOntologyId.value = id
  setActiveOntologyId(id)
  ElMessage.success(`已切换问答绑定本体：${selectedOntologyName.value}`)
}

function triggerAttach() {
  qaFileInput.value?.click()
}

function onAttachSelected(ev) {
  const files = Array.from(ev.target.files || [])
  if (!files.length) return
  attachedFiles.value = [...attachedFiles.value, ...files.map((f) => f.name)].slice(-4)
  ElMessage.success(`已附加 ${files.length} 个参考文件用于当前图谱问答`)
  ev.target.value = ''
}

function buildTrackMapOption(domain) {
  if (domain !== 'enemy' && domain !== 'osint' && domain !== 'friendly') return null
  const targets = getSharedFusionTargets().slice(0, 5)
  const pts = targets.map((t) => ({ name: `${t.id} ${t.model}`, value: [t.lng, t.lat] }))
  const routeLine = targets[0]?.route?.length >= 2 ? targets[0].route : [[-7.91, 32.13], [-5.2, 33.4], [-2.55, 34.4]]
  return {
    backgroundColor: '#071222',
    tooltip: { trigger: 'item', formatter: (p) => (p.name ? `${p.name} (${p.value?.[0]?.toFixed?.(2)}, ${p.value?.[1]?.toFixed?.(2)})` : '典型航迹点') },
    grid: { left: 42, right: 20, top: 20, bottom: 28 },
    xAxis: { type: 'value', name: '经度°', min: -9, max: 1, nameTextStyle: { color: '#7fa4c8', fontSize: 10 }, axisLabel: { color: '#8ba5c0', fontSize: 10 }, splitLine: { lineStyle: { color: '#14263d' } } },
    yAxis: { type: 'value', name: '纬度°', min: 30, max: 36, nameTextStyle: { color: '#7fa4c8', fontSize: 10 }, axisLabel: { color: '#8ba5c0', fontSize: 10 }, splitLine: { lineStyle: { color: '#14263d' } } },
    series: [
      { name: '主航迹走廊', type: 'line', smooth: true, symbol: 'none', lineStyle: { color: '#64b8ff', width: 2, type: 'dashed' }, data: routeLine },
      { name: '空域电子目标', type: 'scatter', symbolSize: 11, itemStyle: { color: '#ff5c72' }, label: { show: true, position: 'right', formatter: '{b}', color: '#d8ecff', fontSize: 10 }, data: pts },
    ],
  }
}

function portalOsintHash(tab = 'equipment', id = '') {
  const params = new URLSearchParams()
  if (tab && tab !== 'overview') params.set('tab', tab)
  if (id) params.set('id', id)
  const qs = params.toString()
  return `#/systems/osint${qs ? `?${qs}` : ''}`
}

const emit = defineEmits(['back'])

// ---------- 五大问答场景 (技术书 3.4.1 ~ 3.4.5) ----------
const DOMAINS = [
  {
    key: 'target',
    code: '3.4.1',
    name: '目标情报问答',
    badge: '情报整编成果',
    color: '#5298ff',
    desc: '查询目标基本信息、技战术参数、关联载荷与历史整编特征',
    prompts: [
      '查询 F-16V Block 70/72 的技战术参数与关联机载雷达/通信装备',
      '分析 20F-ECM 电子干扰机的核心干扰载荷与关联基地部署',
      '对比幻影 F1CH 与 F-5E 虎II 的航程、升限与雷达火控能力',
    ],
  },
  {
    key: 'osint',
    code: '3.4.2',
    name: '开源数据问答',
    badge: '五类开源库',
    color: '#17c7bb',
    desc: '检索空军基本信息、空军基地、空军编队、飞机平台与载荷装备五类开源成果',
    prompts: [
      '摩洛哥皇家空军有哪些主要空军基地及主力驻训机型？',
      '查询开源库中突尼斯与摩洛哥的飞机平台与载荷装备数量分布',
      '检索开源库里全部机载雷达与机载导弹清单，支持点选查看详情',
    ],
  },
  {
    key: 'equipment',
    code: '3.4.3',
    name: '典型装备问答',
    badge: '平台/雷达/通信/火打',
    color: '#aa87f5',
    desc: '针对飞机平台、雷达装备、通信装备、火打武器进行参数与配属关系问答',
    prompts: [
      'AN/APG-83 与 AN/APG-68(V)9 火控雷达的频段、体制及配属平台对比',
      '盘点摩洛哥主力机载火打武器（AIM-120C、AGM-65、飞鱼导弹）的射程与制导方式',
      'MIDS-JTRS 与 AN/ARC-210(V) 机载通信设备的调制带宽与搭载机型',
    ],
  },
  {
    key: 'friendly',
    code: '3.4.4',
    name: '我情智能问答',
    badge: '我方部署与性能',
    color: '#4ad6a8',
    desc: '查询我方防空雷达、电子对抗阵地性能指标、三圈警戒范围与部署态势',
    prompts: [
      '查询我方阿尔及利亚西部防空与雷达阵地部署及三圈警戒半径',
      '当前特莱姆森与贝沙尔阵地的装备性能及抗干扰覆盖情况如何？',
      '统计我方各阵地当前警戒压力及最近逼近敌情目标距离',
    ],
  },
  {
    key: 'enemy',
    code: '3.4.5',
    name: '敌情智能问答',
    badge: '时空侦察/载荷/航迹',
    color: '#ef7777',
    desc: '按时间与区域查询侦察发现的电子目标列表、载荷参数、活动轨迹与威胁研判',
    prompts: [
      '查询当前摩洛哥东部边境侦察发现的全部高危电子目标及载荷信息',
      '哪些敌情目标处于无 ADS-B 静音状态？它们是通过什么载荷推理锁定的？',
      '查看 FT-260901 与 FT-260902 的最新轨迹参数、意图预测与历史基线偏离',
    ],
  },
]

const PIN_KEY = 'ew_intel_qa_pins_v1'
const HIST_KEY = 'ew_intel_qa_history_v1'

function loadPins() {
  try {
    const raw = localStorage.getItem(PIN_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {}
  return [
    { domain: 'enemy', text: '查询当前摩洛哥东部边境侦察发现的全部高危电子目标及载荷信息' },
    { domain: 'friendly', text: '查询我方阿尔及利亚西部防空与雷达阵地部署及三圈警戒半径' },
    { domain: 'target', text: '查询 F-16V Block 70/72 的技战术参数与关联机载雷达/通信装备' },
  ]
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HIST_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {}
  return []
}

const activeDomain = ref('enemy')
const pinnedQuestions = ref(loadPins())
const historySessions = ref(loadHistory())
const currentSessionId = ref(`QA-${Date.now()}`)
const messages = ref([])
const inputText = ref('')
const chatScrollRef = ref(null)
const lastContext = ref({ domain: 'enemy', entityName: '', trackId: '' })
const detailModal = ref(null)

const currentDomainMeta = computed(() => DOMAINS.find((d) => d.key === activeDomain.value) || DOMAINS[0])

function persistPins() {
  try { localStorage.setItem(PIN_KEY, JSON.stringify(pinnedQuestions.value)) } catch {}
}
function persistHistory() {
  try { localStorage.setItem(HIST_KEY, JSON.stringify(historySessions.value.slice(0, 20))) } catch {}
}

function isPinned(text) {
  return pinnedQuestions.value.some((p) => p.text === text)
}

function togglePin(text, domainKey = activeDomain.value) {
  if (isPinned(text)) {
    pinnedQuestions.value = pinnedQuestions.value.filter((p) => p.text !== text)
    ElMessage.info('已取消置顶该常用问题')
  } else {
    pinnedQuestions.value.unshift({ domain: domainKey, text })
    ElMessage.success('已置顶至左侧常用问题')
  }
  persistPins()
}

function saveCurrentSessionToHistory(firstQuestion) {
  const existing = historySessions.value.find((s) => s.id === currentSessionId.value)
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr = `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
  const snap = messages.value.map((m) => ({
    ...m,
    // chartOption 保持纯 JSON 可序列化
  }))
  if (existing) {
    existing.messages = snap
    existing.updatedAt = timeStr
    existing.count = snap.filter((x) => x.role === 'user').length
  } else {
    historySessions.value.unshift({
      id: currentSessionId.value,
      domain: activeDomain.value,
      title: firstQuestion.slice(0, 24) + (firstQuestion.length > 24 ? '…' : ''),
      updatedAt: timeStr,
      count: 1,
      messages: snap,
    })
  }
  persistHistory()
}

function loadHistorySession(sess) {
  currentSessionId.value = sess.id
  activeDomain.value = sess.domain || 'enemy'
  messages.value = sess.messages.map((m) => ({ ...m }))
}

function deleteHistorySession(id) {
  historySessions.value = historySessions.value.filter((s) => s.id !== id)
  persistHistory()
}

function startNewSession(domainKey) {
  if (domainKey) activeDomain.value = domainKey
  currentSessionId.value = `QA-${Date.now()}`
  messages.value = []
  lastContext.value = { domain: activeDomain.value, entityName: '', trackId: '' }
}

// ---------- 语义理解 + 多源实时数据问答引擎 (3.4.1 ~ 3.4.5) ----------
function inferDomain(q) {
  if (/我方|我军|阿尔及利亚|特莱姆森|贝沙尔|奥兰|警戒圈|防空阵地/.test(q)) return 'friendly'
  if (/FT-\d+|高危|无\s*ADS-B|静音|轨迹|航迹|意图|敌情|侦察发现|逼近/.test(q)) return 'enemy'
  if (/开源|空军基地|编队|中队|突尼斯|七国|五类/.test(q)) return 'osint'
  if (/火打|导弹|AIM-120|AGM-65|飞鱼|APG-|MIDS|ARC-210|调制|频段对比|典型装备/.test(q)) return 'equipment'
  if (/F-16|20F-ECM|F-5E|幻影|G550|苍鹭|CN-235|C-295|参数|整编|对比/.test(q)) return 'target'
  return activeDomain.value
}

function buildEnemyAnswer(q) {
  const baselines = getSharedIntelBaselines()
  const targets = getSharedFusionTargets().map((t) => ({
    ...t,
    eval: evaluateTargetThreatAndIntent(t, undefined, baselines),
  }))

  let filtered = targets
  let summaryTitle = '摩洛哥东部边境当前多源融合电子目标全景'
  if (/无\s*ADS-B|静音|载荷推理/.test(q)) {
    filtered = targets.filter((t) => !t.hasAdsb)
    summaryTitle = `无 ADS-B 静音电子目标清单（共 ${filtered.length} 批，均由载荷+开源库推理锁定）`
  } else if (/高危|威胁/.test(q)) {
    filtered = targets.filter((t) => t.eval.threatScore >= 65).sort((a, b) => b.eval.threatScore - a.eval.threatScore)
    summaryTitle = `高危及中高危电子目标研判清单（共 ${filtered.length} 批）`
  } else if (/FT-\d+/i.test(q)) {
    const ids = q.match(/FT-\d+/gi).map((s) => s.toUpperCase())
    const matched = targets.filter((t) => ids.includes(t.id))
    if (matched.length) {
      filtered = matched
      summaryTitle = `指定批号目标（${ids.join('、')}）轨迹、载荷与意图研判详情`
    }
  } else if (/它|该目标|详情|载荷/.test(q) && lastContext.value.trackId) {
    const one = targets.filter((t) => t.id === lastContext.value.trackId)
    if (one.length) {
      filtered = one
      summaryTitle = `上下文追问：${one[0].id} (${one[0].model}) 载荷与历史基线深度核查`
    }
  }

  if (filtered[0]) {
    lastContext.value = { domain: 'enemy', entityName: filtered[0].model, trackId: filtered[0].id }
  }

  const columns = [
    { key: 'id', label: '批号' },
    { key: 'model', label: '判定型号(置信度)' },
    { key: 'mode', label: '识别通道' },
    { key: 'payload', label: '关联雷达/通信载荷' },
    { key: 'kinematics', label: '轨迹参数(速/高/向)' },
    { key: 'threat', label: '威胁评估与预测意图' },
  ]
  const rows = filtered.map((t) => ({
    id: t.id,
    model: `${t.model || t.adsbModel} (${(Number(t.confidence) <= 1 ? Math.round(Number(t.confidence || 0.85) * 100) : Math.round(Number(t.confidence || 85)))}%)`,
    mode: t.hasAdsb ? 'ADS-B 融合' : '载荷+开源推理',
    payload: [t.radarModel, t.commModel].filter(Boolean).join(' + ') || '常规导航/应答',
    kinematics: `${t.speed} km/h · ${t.altitude}m · ${t.heading}°`,
    threat: `${t.eval.threatLevel}危(${t.eval.threatScore}分) · ${t.eval.primaryIntent || '抵近巡逻'}`,
    _raw: t,
  }))

  const chartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
    grid: { left: 42, right: 18, top: 28, bottom: 32 },
    xAxis: {
      type: 'category',
      data: filtered.map((t) => t.id.replace('FT-', '')),
      axisLabel: { color: '#9bb0ca', fontSize: 11 },
      axisLine: { lineStyle: { color: '#263a56' } },
    },
    yAxis: {
      type: 'value',
      max: 100,
      name: '威胁评分',
      nameTextStyle: { color: '#8ca3bf', fontSize: 11 },
      axisLabel: { color: '#9bb0ca', fontSize: 11 },
      splitLine: { lineStyle: { color: 'rgba(73,139,222,0.14)' } },
    },
    series: [
      {
        name: '威胁综合分',
        type: 'bar',
        barMaxWidth: 28,
        data: filtered.map((t) => ({
          value: t.eval.threatScore,
          itemStyle: { color: t.eval.threatScore >= 72 ? '#ef7777' : t.eval.threatScore >= 45 ? '#e6b01d' : '#4ad6a8', borderRadius: [3, 3, 0, 0] },
        })),
      },
      {
        name: '型号置信度',
        type: 'line',
        data: filtered.map((t) => (Number(t.confidence) <= 1 ? Math.round(Number(t.confidence || 0.85) * 100) : Math.round(Number(t.confidence || 85)))),
        smooth: true,
        lineStyle: { color: '#5298ff', width: 2 },
        itemStyle: { color: '#5298ff' },
      },
    ],
  }

  const top = filtered[0]
  const text = top
    ? `${summaryTitle}。当前最高威胁目标为 ${top.id}（${top.model || top.adsbModel}，综合威胁 ${top.eval.threatScore} 分，预测意图「${top.eval.primaryIntent}」），距我方「${top.eval.nearestAsset?.name}」仅 ${top.eval.minDistanceKm} km（${top.eval.ringZone}）。全量结果已同步联动多源轨迹融合与态势研判引擎，点击下方溯源标签可直接查看完整档案或进入态势图。`
    : '当前查询条件下未检索到敌情目标，可放宽区域或时间条件重试。'

  const sources = [
    { label: '目标跟踪与分析系统 · 实时融合库', type: 'link', href: './fusion/' },
    { label: '战场态势分析研判 · 威胁与意图评估', type: 'link', href: './situation/' },
    ...filtered.slice(0, 2).map((t) => ({
      label: `查看 ${t.id} (${t.model || t.adsbModel}) 详细档案`,
      type: 'detail',
      detail: {
        title: `${t.id} · ${t.model || t.adsbModel} 敌情侦察与研判档案`,
        subtitle: `${t.hasAdsb ? 'ADS-B 融合锁定' : '载荷+开源库推理'} · 置信度 ${Number(t.confidence) <= 1 ? Math.round(Number(t.confidence || 0.85) * 100) : Math.round(Number(t.confidence || 85))}%`,
        kvs: [
          ['空域位置', `${t.region || '边境空域'} (${Number(t.lng).toFixed(2)}°, ${Number(t.lat).toFixed(2)}°)`],
          ['运动状态', `航速 ${t.speed} km/h · 高度 ${t.altitude} m · 航向 ${t.heading}°`],
          ['截获雷达载荷', t.radarModel ? `${t.radarModel} (${t.radarRfMHz || '—'} MHz / ${t.radarMode || '辐射'})` : '未截获'],
          ['截获通信载荷', t.commModel ? `${t.commModel} (${t.commBand || 'VHF/UHF'})` : '未截获'],
          ['威胁评分', `${t.eval.threatScore} 分 (${t.eval.threatLevel}危) · 最近阵地 ${t.eval.nearestAsset?.name} (${t.eval.minDistanceKm} km)`],
          ['预测作战意图', `${t.eval.primaryIntent} (${t.eval.primaryIntentProb}%)`],
        ],
        summary: t.eval.intentReasons?.join('；') || '多源航迹稳定，建议持续跟踪。',
      },
    })),
  ]

  return { domain: 'enemy', text, columns, rows, chartOption, chartTitle: '敌情目标威胁评分与型号判定置信度对比', sources }
}

function buildFriendlyAnswer(q) {
  const defense = getSharedFriendlyDefense()
  const targets = getSharedFusionTargets()
  const rings = defense.rings || { criticalKm: 45, alertKm: 95, warningKm: 180 }

  const rows = defense.assets.map((a) => {
    const nearest = targets
      .map((t) => ({ id: t.id, model: t.model || t.adsbModel, dist: +haversineKm(t.lng, t.lat, a.lng, a.lat).toFixed(1) }))
      .sort((x, y) => x.dist - y.dist)[0]
    return {
      name: a.name,
      type: a.type,
      coord: `${Number(a.lng).toFixed(2)}°, ${Number(a.lat).toFixed(2)}°`,
      rings: `禁入 ${rings.criticalKm} / 警戒 ${rings.alertKm} / 预警 ${rings.warningKm} km`,
      capability: a.note || '相控阵远程预警 + 电子对抗干扰',
      nearest: nearest ? `${nearest.id} (${nearest.model}) · ${nearest.dist} km` : '无逼近目标',
    }
  })

  const columns = [
    { key: 'name', label: '我方阵地/节点名称' },
    { key: 'type', label: '部署类型' },
    { key: 'coord', label: '地理坐标' },
    { key: 'rings', label: '三圈警戒半径' },
    { key: 'capability', label: '防务能力与职责' },
    { key: 'nearest', label: '最近敌情逼近' },
  ]

  const chartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
    legend: { top: 2, textStyle: { color: '#9bb0ca', fontSize: 11 } },
    grid: { left: 48, right: 16, top: 32, bottom: 32 },
    xAxis: { type: 'category', data: defense.assets.map((a) => a.name.slice(0, 6)), axisLabel: { color: '#9bb0ca', fontSize: 11 } },
    yAxis: { type: 'value', name: '距离(km)', nameTextStyle: { color: '#8ca3bf', fontSize: 11 }, axisLabel: { color: '#9bb0ca', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(73,139,222,0.14)' } } },
    series: [
      {
        name: '最近敌情距离',
        type: 'bar',
        data: defense.assets.map((a) => {
          const d = Math.min(...targets.map((t) => +haversineKm(t.lng, t.lat, a.lng, a.lat).toFixed(1)))
          return { value: d, itemStyle: { color: d <= rings.criticalKm ? '#ef7777' : d <= rings.alertKm ? '#e6b01d' : '#4ad6a8' } }
        }),
        barMaxWidth: 26,
      },
      { name: '高危禁入圈', type: 'line', data: defense.assets.map(() => rings.criticalKm), lineStyle: { color: '#ef7777', type: 'dashed' }, symbol: 'none' },
      { name: '二级警戒圈', type: 'line', data: defense.assets.map(() => rings.alertKm), lineStyle: { color: '#e6b01d', type: 'dashed' }, symbol: 'none' },
    ],
  }

  lastContext.value = { domain: 'friendly', entityName: defense.assets[0]?.name || '我方防空阵地', trackId: '' }
  const text = `我方阿尔及利亚西部防空与电子对抗体系当前共纳管 ${defense.assets.length} 个核心阵地节点，统一执行「高危禁入圈 ${rings.criticalKm} km / 警戒圈 ${rings.alertKm} km / 预警圈 ${rings.warningKm} km」三圈梯次防卫标准。结合实时融合态势，特莱姆森与贝沙尔前沿阵地当前逼近压力最高，已在战场态势研判系统中开启全自动预警联动。`

  const sources = [
    { label: '战场态势分析研判 · 我方布防与警戒圈配置', type: 'link', href: './situation/' },
    ...defense.assets.slice(0, 2).map((a) => ({
      label: `${a.name} 部署与性能详情`,
      type: 'detail',
      detail: {
        title: `${a.name} · 我方部署与性能参数`,
        subtitle: `我情数据服务 · ${a.type} · 优先级：${a.priority || '高'}`,
        kvs: [
          ['部署坐标', `${Number(a.lng).toFixed(3)}°, ${Number(a.lat).toFixed(3)}°`],
          ['三圈防卫半径', `禁入 ${rings.criticalKm} km / 警戒 ${rings.alertKm} km / 预警 ${rings.warningKm} km`],
          ['防务权重系数', `${a.weight || 1.0}×`],
          ['战备与能力描述', a.note || '远程三坐标预警雷达 + 综合电子对抗站'],
        ],
        summary: '该节点直接接入团级态势生成与研判系统，对进入警戒圈的敌情目标自动触发威胁计算与意图研判。',
      },
    })),
  ]

  return { domain: 'friendly', text, columns, rows, chartOption, chartTitle: '我方各核心阵地最近敌情逼近距离与警戒阈值对比', sources }
}

function buildOsintAnswer(q) {
  const equip = OSINT_SECTIONS.equipment || []
  const bases = OSINT_SECTIONS.airbase || []
  const forces = OSINT_SECTIONS.forces || []

  let focusRows = []
  let columns = []
  let text = ''
  let chartOption = null
  let chartTitle = '开源情报库五类成果分布统计'
  let sources = []

  if (/基地|机场|驻训/.test(q)) {
    const marBases = bases.filter((b) => b.country === '摩洛哥' || !b.country).slice(0, 8)
    columns = [
      { key: 'name', label: '空军基地名称' },
      { key: 'country', label: '所属国家' },
      { key: 'coord', label: '经纬度' },
      { key: 'runway', label: '跑道与设施' },
      { key: 'units', label: '主要驻训编队/机型' },
    ]
    focusRows = marBases.map((b) => ({
      name: b.name,
      country: b.country || '摩洛哥',
      coord: `${b.attrs?.['经度'] || '—'} / ${b.attrs?.['纬度'] || '—'}`,
      runway: b.attrs?.['跑道参数'] || b.attrs?.['类型'] || '军用主跑道',
      units: b.attrs?.['部署装备'] || b.attrs?.['基地编队'] || '主力战斗机/侦察中队',
      _item: b,
      _tab: 'airbase',
    }))
    text = `开源情报库共收录七国（地区）空军基地 ${bases.length} 座，其中摩洛哥方向重点军用机场 ${marBases.length} 座（涵盖卡萨布兰卡、西迪苏利曼、本格里尔、梅克内斯、乌季达等核心枢纽）。点击下方任意溯源记录可直接跳转开源情报系统详情页或弹窗预览完整字段。`
    const countryCounts = {}
    bases.forEach((b) => { const c = b.country || '摩洛哥'; countryCounts[c] = (countryCounts[c] || 0) + 1 })
    chartTitle = '开源库各国空军基地数量分布'
    chartOption = {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
      grid: { left: 42, right: 16, top: 24, bottom: 32 },
      xAxis: { type: 'category', data: Object.keys(countryCounts), axisLabel: { color: '#9bb0ca', fontSize: 11 } },
      yAxis: { type: 'value', axisLabel: { color: '#9bb0ca', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(73,139,222,0.14)' } } },
      series: [{ type: 'bar', data: Object.values(countryCounts), itemStyle: { color: '#17c7bb', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 32 }],
    }
    sources = marBases.slice(0, 4).map((b) => ({
      label: `开源档案：${b.name}`,
      type: 'detail',
      osintUrl: portalOsintHash('airbase', b.id),
      detail: {
        title: b.name,
        subtitle: `开源情报库 · 空军基地信息 · ${b.country || '摩洛哥'}`,
        kvs: Object.entries(b.attrs || {}).slice(0, 8),
        summary: b.summary || '已纳入开源情报年度更新服务与地理信息底座。',
        osintUrl: portalOsintHash('airbase', b.id),
      },
    }))
  } else if (/雷达|导弹|载荷/.test(q)) {
    const payloads = equip.filter((e) => ['雷达', '导弹', '通信设备'].includes(e.category)).slice(0, 10)
    columns = [
      { key: 'name', label: '载荷装备名称' },
      { key: 'category', label: '装备类别' },
      { key: 'country', label: '使用国' },
      { key: 'origin', label: '原产国' },
      { key: 'keyAttr', label: '核心技术特征' },
    ]
    focusRows = payloads.map((e) => ({
      name: e.name,
      category: e.category,
      country: e.country || '摩洛哥',
      origin: e.origin || '—',
      keyAttr: Object.entries(e.attrs || {}).filter(([, v]) => v).slice(0, 2).map(([k, v]) => `${k}:${v}`).join(' · ') || e.sub || '标准载荷',
      _item: e,
      _tab: 'equipment',
    }))
    const cats = ['飞机平台', '雷达', '通信设备', '导弹']
    chartTitle = '开源装备图鉴四大类别统计'
    chartOption = {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
      series: [{
        type: 'pie',
        radius: ['42%', '68%'],
        label: { color: '#cfe0f5', fontSize: 11 },
        data: cats.map((c, idx) => ({
          name: c,
          value: equip.filter((e) => e.category === c).length,
          itemStyle: { color: ['#5298ff', '#ef7777', '#17c7bb', '#e6b01d'][idx] },
        })),
      }],
    }
    text = `开源库当前共收录载荷与平台装备 ${equip.length} 项，其中机载雷达、通信设备及机载导弹等关键载荷已结构化入库。以下列出代表性载荷记录，点击任意溯源条目可直达开源情报详情页查看全维度参数。`
    sources = payloads.slice(0, 4).map((e) => ({
      label: `开源档案：${e.name}`,
      type: 'detail',
      osintUrl: portalOsintHash('equipment', e.id),
      detail: {
        title: e.name,
        subtitle: `开源情报库 · ${e.category} · ${e.country || '摩洛哥'}`,
        kvs: Object.entries(e.attrs || {}).filter(([, v]) => v).slice(0, 8),
        summary: e.summary || '开源装备图鉴结构化成果。',
        osintUrl: portalOsintHash('equipment', e.id),
      },
    }))
  } else {
    const aircraftCount = equip.filter((e) => e.category === '飞机平台').length
    const payloadCount = equip.length - aircraftCount
    columns = [
      { key: 'cat', label: '五类开源成果分类' },
      { key: 'count', label: '当前入库条数' },
      { key: 'scope', label: '重点覆盖对象' },
      { key: 'update', label: '更新机制' },
    ]
    focusRows = [
      { cat: '空军基本信息', count: '7 国(地区)', scope: '摩洛哥、突尼斯、利比亚等七国空军力量概况', update: '年度定期更新 + 模板录入' },
      { cat: '空军基地信息', count: `${bases.length} 座`, scope: '卡萨布兰卡、西迪苏利曼、乌季达等重点军用机场', update: '年度定期更新 + 模板录入' },
      { cat: '空军编队信息', count: `${forces.length} 支`, scope: '战斗机联队、电子战中队、侦察无人机部队', update: '年度定期更新 + 模板录入' },
      { cat: '飞机平台信息', count: `${aircraftCount} 型`, scope: 'F-16V、20F-ECM、幻影F1CH、湾流G550、苍鹭TP', update: '年度定期更新 + 模板录入' },
      { cat: '载荷装备信息', count: `${payloadCount} 型`, scope: 'AN/APG-83、AN/ALR-46、MIDS-JTRS、AIM-120C等', update: '年度定期更新 + 模板录入' },
    ]
    chartOption = {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
      grid: { left: 44, right: 16, top: 24, bottom: 32 },
      xAxis: { type: 'category', data: ['空军基地', '空军编队', '飞机平台', '载荷装备'], axisLabel: { color: '#9bb0ca', fontSize: 11 } },
      yAxis: { type: 'value', axisLabel: { color: '#9bb0ca', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(73,139,222,0.14)' } } },
      series: [{ type: 'bar', data: [bases.length, forces.length, aircraftCount, payloadCount], itemStyle: { color: '#17c7bb', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 34 }],
    }
    text = `开源情报分析系统已完整归集空军基本信息、空军基地(${bases.length})、空军编队(${forces.length})、飞机平台(${aircraftCount})与载荷装备(${payloadCount})五大类成果，支持按七国（地区）口径检索、五类模板手动补录与一键钻取详情。`
    sources = [
      { label: '进入开源情报分析系统 · 情报总览', type: 'link', href: '#/systems/osint?tab=overview' },
      { label: '查看开源装备图鉴', type: 'link', href: '#/systems/osint?tab=equipment' },
      { label: '查看开源空军基地库', type: 'link', href: '#/systems/osint?tab=airbase' },
    ]
  }

  return { domain: 'osint', text, columns, rows: focusRows, chartOption, chartTitle, sources }
}

function buildTargetOrEquipmentAnswer(q, domain) {
  const profiles = OSINT_EQUIPMENT_PROFILES
  const matched = profiles.filter((p) => {
    const hay = `${p.model} ${p.fullName || ''} ${p.role} ${p.homeBase || ''} ${p.radars?.map((r) => r.model).join(' ') || ''} ${p.comms?.map((c) => c.model).join(' ') || ''} ${p.weapons?.join(' ') || ''}`.toLowerCase()
    const tokens = q.toLowerCase().match(/[a-z0-9\-/]+|幻影|苍鹭|湾流|电子干扰|火控雷达|通信|导弹|火打|飞鱼|战斗机/g) || []
    return tokens.some((tk) => tk.length >= 2 && hay.includes(tk))
  })

  if (domain === 'equipment' && /导弹|火打|武器|AIM-120|AGM-65|飞鱼/.test(q)) {
    const missiles = (OSINT_SECTIONS.equipment || []).filter((e) => e.category === '导弹').slice(0, 8)
    const fallbackMissiles = [
      { name: 'AIM-120C-7/8 AMRAAM', type: '中距主动雷达空空导弹', range: '105~160 km', guide: '惯性+数据链+主动雷达末制导', platform: 'F-16V Block 70/72, F-16CJ' },
      { name: 'AIM-9X Sidewinder', type: '近距格斗空空导弹', range: '35 km', guide: '红外成像制导', platform: 'F-16V, F-5E 虎II' },
      { name: 'AGM-65D/G 小牛', type: '空地精确制导导弹', range: '22~28 km', guide: '红外成像/激光制导', platform: 'F-16CJ, F-5E' },
      { name: 'AM-39 飞鱼', type: '机载反舰导弹', range: '70 km', guide: '惯导+主动雷达掠海', platform: '幻影 F1CH' },
      { name: 'AGM-84L 鱼叉', type: '机载反舰导弹', range: '124 km', guide: 'GPS/惯导+主动雷达', platform: 'F-16V Block 70/72' },
    ]
    const list = missiles.length
      ? missiles.map((m) => ({
          name: m.name,
          type: m.sub || '机载导弹',
          range: m.attrs?.['最大射程'] || '60~120 km',
          guide: m.attrs?.['制导方式'] || '复合制导',
          platform: m.attrs?.['平台型号'] || 'F-16V / 幻影 F1CH',
          _id: m.id,
        }))
      : fallbackMissiles
    const columns = [
      { key: 'name', label: '火打武器型号' },
      { key: 'type', label: '武器类别' },
      { key: 'range', label: '最大射程' },
      { key: 'guide', label: '制导方式' },
      { key: 'platform', label: '适配载机平台' },
    ]
    const chartOption = {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
      grid: { left: 48, right: 16, top: 24, bottom: 42 },
      xAxis: { type: 'category', data: list.slice(0, 6).map((x) => x.name.slice(0, 10)), axisLabel: { color: '#9bb0ca', fontSize: 10, rotate: 16 } },
      yAxis: { type: 'value', name: '估算射程(km)', nameTextStyle: { color: '#8ca3bf', fontSize: 11 }, axisLabel: { color: '#9bb0ca', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(73,139,222,0.14)' } } },
      series: [{ type: 'bar', data: list.slice(0, 6).map((x) => parseInt(String(x.range).match(/\d+/)?.[0] || '80', 10)), itemStyle: { color: '#aa87f5', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 30 }],
    }
    return {
      domain: 'equipment',
      text: `已从典型装备知识库检索出 ${list.length} 型重点机载火打武器（含超视距空空导弹、精确空地导弹与反舰导弹），并与摩洛哥主力战斗机平台完成配属关系映射。`,
      columns,
      rows: list,
      chartOption,
      chartTitle: '典型机载火打武器最大打击射程对比',
      sources: [
        { label: '开源装备图鉴 · 机载导弹库', type: 'link', href: '#/systems/osint?tab=equipment' },
        { label: '数据中心 · 装备关系图谱', type: 'link', href: '#/tools/domain-knowledge' },
      ],
    }
  }

  const list = matched.length ? matched : profiles.slice(0, 5)
  if (list[0]) lastContext.value = { domain, entityName: list[0].model, trackId: '' }

  const columns = [
    { key: 'model', label: '目标/装备型号' },
    { key: 'role', label: '作战定位' },
    { key: 'radar', label: '机载雷达与频段' },
    { key: 'comm', label: '通信/数据链载荷' },
    { key: 'perf', label: '航程 / 升限 / 极速' },
    { key: 'base', label: '常驻空军基地' },
  ]
  const rows = list.map((p) => ({
    model: p.fullName || p.model,
    role: p.role,
    radar: p.radars?.map((r) => `${r.model} (${r.rfRangeMHz?.[0]}~${r.rfRangeMHz?.[1]}MHz)`).join('；') || '—',
    comm: p.comms?.map((c) => `${c.model} (${c.band})`).join('；') || '—',
    perf: `${p.maxRangeKm || '—'}km / ${p.ceilingM || '—'}m / ${p.maxSpeedKmh || '—'}km/h`,
    base: p.homeBase || '—',
  }))

  const chartOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#0c1829', borderColor: '#2d4b73', textStyle: { color: '#e5f0ff', fontSize: 12 } },
    legend: { top: 2, textStyle: { color: '#9bb0ca', fontSize: 11 } },
    grid: { left: 48, right: 48, top: 32, bottom: 36 },
    xAxis: { type: 'category', data: list.map((p) => p.model.slice(0, 12)), axisLabel: { color: '#9bb0ca', fontSize: 10, rotate: 12 } },
    yAxis: [
      { type: 'value', name: '作战半径(km)', nameTextStyle: { color: '#8ca3bf', fontSize: 11 }, axisLabel: { color: '#9bb0ca', fontSize: 11 }, splitLine: { lineStyle: { color: 'rgba(73,139,222,0.14)' } } },
      { type: 'value', name: '极速(km/h)', nameTextStyle: { color: '#8ca3bf', fontSize: 11 }, axisLabel: { color: '#9bb0ca', fontSize: 11 }, splitLine: { show: false } },
    ],
    series: [
      { name: '作战半径(km)', type: 'bar', data: list.map((p) => p.combatRadiusKm || Math.round((p.maxRangeKm || 1800) * 0.35)), itemStyle: { color: domain === 'equipment' ? '#aa87f5' : '#5298ff', borderRadius: [3, 3, 0, 0] }, barMaxWidth: 28 },
      { name: '最大时速(km/h)', type: 'line', yAxisIndex: 1, data: list.map((p) => p.maxSpeedKmh || 900), lineStyle: { color: '#e6b01d', width: 2 }, itemStyle: { color: '#e6b01d' } },
    ],
  }

  const head = list[0]
  const text = `基于电子对抗情报整编成果与典型装备知识库，共匹配 ${list.length} 型目标/装备档案。以「${head.fullName || head.model}」为例，其主配雷达为 ${head.radars?.[0]?.model || '常规机载雷达'}、通信链路为 ${head.comms?.[0]?.model || '战术电台'}，常驻 ${head.homeBase}，典型挂载含 ${(head.weapons || []).slice(0, 3).join('、') || '侦察与自卫载荷'}。`

  const sources = list.slice(0, 3).map((p) => ({
    label: `查看 ${p.model} 开源装备档案`,
    type: 'detail',
    osintUrl: p.osintId ? portalOsintHash('equipment', p.osintId) : '#/systems/osint?tab=equipment',
    detail: {
      title: `${p.fullName || p.model} · 目标整编与载荷档案`,
      subtitle: `${p.country || '摩洛哥'} · ${p.role}`,
      kvs: [
        ['常驻基地', p.homeBase || '—'],
        ['所属编队', p.unit || '—'],
        ['作战半径 / 最大航程', `${p.combatRadiusKm || '—'} km / ${p.maxRangeKm || '—'} km`],
        ['实用升限 / 最大时速', `${p.ceilingM || '—'} m / ${p.maxSpeedKmh || '—'} km/h`],
        ['雷达辐射源指纹', p.radars?.map((r) => `${r.model} (${r.band})`).join('；') || '—'],
        ['通信载荷指纹', p.comms?.map((c) => `${c.model} (${c.band})`).join('；') || '—'],
        ['典型武器挂载', (p.weapons || []).join('、') || '—'],
      ],
      summary: p.summary || '已关联至多源目标型号推理知识库与开源情报系统。',
      osintUrl: p.osintId ? portalOsintHash('equipment', p.osintId) : '#/systems/osint?tab=equipment',
    },
  }))

  return { domain, text, columns, rows, chartOption, chartTitle: '目标/典型装备作战半径与最大时速性能对比', sources }
}

function generateAnswer(questionText) {
  const domain = inferDomain(questionText)
  activeDomain.value = domain
  if (domain === 'enemy') return buildEnemyAnswer(questionText)
  if (domain === 'friendly') return buildFriendlyAnswer(questionText)
  if (domain === 'osint') return buildOsintAnswer(questionText)
  return buildTargetOrEquipmentAnswer(questionText, domain)
}

async function sendQuestion(customText, forcedDomain) {
  const q = (customText ?? inputText.value).trim()
  if (!q) return
  if (forcedDomain) activeDomain.value = forcedDomain
  inputText.value = ''

  const userMsg = { id: `U-${Date.now()}`, role: 'user', text: q, time: new Date().toLocaleTimeString('zh-CN', { hour12: false }).slice(0, 5) }
  messages.value.push(userMsg)

  const ans = generateAnswer(q)
  const attachSummary = attachedFiles.value.length ? `（已联合解析附件：${attachedFiles.value.join('、')}）` : ''
  const thinkingSteps = deepThinking.value
    ? [
        `本体绑定：已加载「${selectedOntologyName.value}」（44 类对象 · 49 类关系，记忆窗口 ${memoryRounds.value} 轮）`,
        `语义拆解：识别意图域「${DOMAINS.find((d) => d.key === ans.domain)?.name || '图谱问答'}」，构建多跳实体关系检索路径`,
        `交叉校验：实时聚合多源融合目标库、开源装备谱系与历史活动基线并生成图表文研判结论`,
      ]
    : []
  const trackMapOption = buildTrackMapOption(ans.domain)
  const aiMsg = {
    id: `A-${Date.now() + 1}`,
    role: 'assistant',
    domain: ans.domain,
    domainName: DOMAINS.find((d) => d.key === ans.domain)?.name || '智能问答',
    ontologyName: selectedOntologyName.value,
    thinkingSteps,
    thinkingOpen: true,
    text: `${ans.text}${attachSummary}`,
    columns: ans.columns,
    rows: ans.rows,
    chartOption: ans.chartOption,
    chartTitle: ans.chartTitle,
    trackMapOption,
    sources: ans.sources,
    feedback: null, // 'up' | 'down' | null
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }).slice(0, 5),
  }
  attachedFiles.value = []
  messages.value.push(aiMsg)
  saveCurrentSessionToHistory(q)

  await nextTick()
  if (chatScrollRef.value) {
    chatScrollRef.value.scrollTop = chatScrollRef.value.scrollHeight
  }
}

function rateMessage(msg, vote) {
  msg.feedback = msg.feedback === vote ? null : vote
  persistHistory()
  ElMessage.success(vote === 'up' ? '已记录「有用」评价，用于优化问答排序' : '已记录「无用」反馈，将推送至知识运营复核')
}

async function copyAnswer(msg) {
  const header = msg.columns?.map((c) => c.label).join(' | ') || ''
  const body = (msg.rows || []).map((r) => msg.columns.map((c) => r[c.key]).join(' | ')).join('\n')
  const plain = `${msg.text}\n\n${header}\n${body}`
  try {
    await navigator.clipboard.writeText(plain)
    ElMessage.success('已复制回答文本与数据表')
  } catch {
    ElMessage.success('回答内容已准备复制')
  }
}

function handleSourceClick(src) {
  if (src.type === 'detail' && src.detail) {
    detailModal.value = src.detail
  } else if (src.href) {
    if (src.href.startsWith('#')) {
      window.location.hash = src.href
    } else {
      window.open(src.href, '_blank', 'noopener')
    }
  }
}

function openExternalLink(url) {
  if (!url) return
  if (url.startsWith('#')) {
    detailModal.value = null
    window.location.hash = url
  } else {
    window.open(url, '_blank', 'noopener')
  }
}
</script>

<template>
  <div class="qa-shell">
    <!-- 顶部栏 -->
    <header class="qa-topbar">
      <button class="qa-back" type="button" @click="emit('back')">
        <IconGlyph :path="mdiArrowLeft" :size="18" />
        <span>返回门户</span>
      </button>
      <div class="qa-title">
        <IconGlyph :path="mdiMessageQuestionOutline" :size="20" style="color: #66b7ff" />
        <strong>智能问答</strong>
        <span class="qa-sub">五大业务场景 · 图表文融合 · 实时联动多源融合/开源/我情/敌情底座</span>
      </div>
      <div class="qa-top-actions" style="display: flex; align-items: center; gap: 10px">
        <select
          :value="selectedOntologyId"
          style="padding: 5px 10px; border-radius: 6px; border: 1px solid #2b4a6e; background: #0c1b2f; color: #dcebfa; font-size: 12px; max-width: 265px"
          title="选择问答绑定的知识本体"
          @change="onOntologyPick($event.target.value)"
        >
          <option v-for="o in qaOntologies" :key="o.id" :value="o.id">本体：{{ o.name }}</option>
        </select>
        <button class="qa-new-btn" type="button" @click="startNewSession()">
          <IconGlyph :path="mdiPlus" :size="16" />
          <span>开启新对话</span>
        </button>
      </div>
    </header>

    <div class="qa-body">
      <!-- 左侧栏：五大场景切换 + 置顶常用问题 + 历史问答列表 -->
      <aside class="qa-sidebar">
        <div class="qa-side-block">
          <div class="qa-side-head">五大情报问答场景</div>
          <div class="qa-domain-list">
            <button
              v-for="d in DOMAINS"
              :key="d.key"
              type="button"
              :class="['qa-domain-item', { active: activeDomain === d.key }]"
              @click="activeDomain = d.key"
            >
              <span class="qa-domain-dot" :style="{ background: d.color }" />
              <div class="qa-domain-meta">
                <strong>{{ d.name }}</strong>
                <small>{{ d.badge }}</small>
              </div>
              <span class="qa-domain-code">{{ d.code }}</span>
            </button>
          </div>
        </div>

        <div class="qa-side-block">
          <div class="qa-side-head">
            <IconGlyph :path="mdiPin" :size="14" style="color: #e6b01d" />
            <span>置顶常用问题 ({{ pinnedQuestions.length }})</span>
          </div>
          <div v-if="pinnedQuestions.length" class="qa-pin-list">
            <div v-for="p in pinnedQuestions" :key="p.text" class="qa-pin-item">
              <button type="button" class="qa-pin-text" @click="sendQuestion(p.text, p.domain)">{{ p.text }}</button>
              <button type="button" class="qa-icon-mini" title="取消置顶" @click="togglePin(p.text, p.domain)">
                <IconGlyph :path="mdiPinOff" :size="14" />
              </button>
            </div>
          </div>
          <div v-else class="qa-empty-hint">点击推荐问题右侧图钉即可置顶</div>
        </div>

        <div class="qa-side-block qa-history-block">
          <div class="qa-side-head">
            <IconGlyph :path="mdiHistory" :size="14" style="color: #66b7ff" />
            <span>历史问答记录 ({{ historySessions.length }})</span>
          </div>
          <div v-if="historySessions.length" class="qa-history-list">
            <div
              v-for="s in historySessions"
              :key="s.id"
              :class="['qa-hist-item', { active: currentSessionId === s.id }]"
              @click="loadHistorySession(s)"
            >
              <div class="qa-hist-main">
                <strong>{{ s.title }}</strong>
                <small>{{ s.updatedAt }} · {{ s.count }} 轮对话</small>
              </div>
              <button type="button" class="qa-icon-mini" title="删除记录" @click.stop="deleteHistorySession(s.id)">
                <IconGlyph :path="mdiDeleteOutline" :size="14" />
              </button>
            </div>
          </div>
          <div v-else class="qa-empty-hint">提问后自动沉淀历史会话，支持随时回溯</div>
        </div>
      </aside>

      <!-- 主问答区 -->
      <main class="qa-main">
        <div ref="chatScrollRef" class="qa-stream">
          <!-- 空态欢迎页 -->
          <div v-if="!messages.length" class="qa-welcome">
            <div class="qa-welcome-badge" :style="{ borderColor: currentDomainMeta.color, color: currentDomainMeta.color }">
              {{ currentDomainMeta.code }} · {{ currentDomainMeta.name }}
            </div>
            <h2>{{ currentDomainMeta.name }} · 智能分析助手</h2>
            <p>{{ currentDomainMeta.desc }}。支持自然语言语义理解、多轮上下文追问，结果自动以「图表 + 表格 + 研判文本 + 溯源链接」综合呈现。</p>
            <div class="qa-suggest-grid">
              <div v-for="prompt in currentDomainMeta.prompts" :key="prompt" class="qa-suggest-card">
                <button type="button" class="qa-suggest-btn" @click="sendQuestion(prompt, currentDomainMeta.key)">
                  <IconGlyph :path="mdiDatabaseSearchOutline" :size="16" style="color: #66b7ff; flex-shrink: 0" />
                  <span>{{ prompt }}</span>
                </button>
                <button
                  type="button"
                  class="qa-pin-toggle"
                  :title="isPinned(prompt) ? '取消置顶' : '置顶为常用问题'"
                  @click="togglePin(prompt, currentDomainMeta.key)"
                >
                  <IconGlyph :path="isPinned(prompt) ? mdiPinOff : mdiPin" :size="15" />
                </button>
              </div>
            </div>
          </div>

          <!-- 对话流 -->
          <div v-else class="qa-messages">
            <div v-for="msg in messages" :key="msg.id" :class="['qa-msg', `is-${msg.role}`]">
              <template v-if="msg.role === 'user'">
                <div class="qa-user-bubble">
                  <div class="qa-msg-text">{{ msg.text }}</div>
                  <div class="qa-user-meta">
                    <span>{{ msg.time }}</span>
                    <button type="button" class="qa-inline-pin" @click="togglePin(msg.text)">
                      <IconGlyph :path="isPinned(msg.text) ? mdiPinOff : mdiPin" :size="13" />
                      {{ isPinned(msg.text) ? '取消置顶' : '置顶问题' }}
                    </button>
                  </div>
                </div>
              </template>

              <template v-else>
                <div class="qa-ai-card">
                  <div class="qa-ai-head">
                    <span class="qa-ai-tag">{{ msg.domainName }}</span>
                    <span class="qa-ai-time">{{ msg.time }} · {{ msg.ontologyName || selectedOntologyName }}</span>
                  </div>
                  <!-- 深度思考推理过程 -->
                  <div v-if="msg.thinkingSteps?.length" style="margin-bottom: 10px; padding: 8px 11px; border-radius: 6px; background: rgba(100,184,255,0.08); border: 1px solid rgba(100,184,255,0.24)">
                    <button
                      type="button"
                      style="width: 100%; display: flex; justify-content: space-between; align-items: center; background: none; border: none; color: #7cc5ff; font-size: 12px; font-weight: 600; cursor: pointer; padding: 0"
                      @click="msg.thinkingOpen = !msg.thinkingOpen"
                    >
                      <span>✦ 深度思考推理过程（{{ msg.thinkingSteps.length }} 步本体多跳检索）</span>
                      <span>{{ msg.thinkingOpen ? '收起 ▲' : '展开 ▼' }}</span>
                    </button>
                    <ol v-if="msg.thinkingOpen" style="margin: 6px 0 0 18px; padding: 0; font-size: 11.5px; line-height: 1.65; color: #a7c5e3">
                      <li v-for="(st, si) in msg.thinkingSteps" :key="si">{{ st }}</li>
                    </ol>
                  </div>
                  <p class="qa-ai-prose">{{ msg.text }}</p>

                  <!-- 内嵌地理航迹态势卡片 -->
                  <div v-if="msg.trackMapOption" class="qa-visual-box" style="margin-bottom: 10px">
                    <div class="qa-box-title">
                      <span>🗺 空间航迹与目标分布内嵌视图</span>
                    </div>
                    <InlineEChart :option="msg.trackMapOption" :height="195" />
                  </div>

                  <!-- 可视化图表 -->
                  <div v-if="msg.chartOption" class="qa-visual-box">
                    <div class="qa-box-title">
                      <IconGlyph :path="mdiChartBar" :size="15" style="color: #66b7ff" />
                      <span>{{ msg.chartTitle }}</span>
                    </div>
                    <InlineEChart :option="msg.chartOption" :height="215" />
                  </div>

                  <!-- 结构化数据表 -->
                  <div v-if="msg.rows?.length" class="qa-table-box">
                    <table class="qa-table">
                      <thead>
                        <tr>
                          <th v-for="col in msg.columns" :key="col.key">{{ col.label }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="(r, idx) in msg.rows" :key="idx">
                          <td v-for="col in msg.columns" :key="col.key">{{ r[col.key] }}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <!-- 答案溯源 -->
                  <div v-if="msg.sources?.length" class="qa-sources">
                    <span class="qa-src-label">答案溯源：</span>
                    <button
                      v-for="(src, sIdx) in msg.sources"
                      :key="sIdx"
                      type="button"
                      class="qa-src-pill"
                      @click="handleSourceClick(src)"
                    >
                      <IconGlyph :path="mdiLinkVariant" :size="13" />
                      <span>{{ src.label }}</span>
                    </button>
                  </div>

                  <!-- 底部操作栏：评价(有用/无用) + 复制 -->
                  <div class="qa-ai-foot">
                    <div class="qa-feedback-group">
                      <button
                        type="button"
                        :class="['qa-act-btn', { active: msg.feedback === 'up' }]"
                        @click="rateMessage(msg, 'up')"
                      >
                        <IconGlyph :path="mdiThumbUpOutline" :size="14" />
                        <span>有用</span>
                      </button>
                      <button
                        type="button"
                        :class="['qa-act-btn', { active: msg.feedback === 'down', danger: msg.feedback === 'down' }]"
                        @click="rateMessage(msg, 'down')"
                      >
                        <IconGlyph :path="mdiThumbDownOutline" :size="14" />
                        <span>无用</span>
                      </button>
                      <button type="button" class="qa-act-btn" @click="copyAnswer(msg)">
                        <IconGlyph :path="mdiContentCopy" :size="14" />
                        <span>复制回答</span>
                      </button>
                    </div>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- 快捷推荐条 + 输入框 -->
        <div class="qa-composer">
          <div class="qa-quick-row">
            <button
              v-for="p in currentDomainMeta.prompts"
              :key="p"
              type="button"
              class="qa-quick-chip"
              @click="sendQuestion(p, currentDomainMeta.key)"
            >
              {{ p }}
            </button>
          </div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px">
            <button
              type="button"
              :style="deepThinking ? 'background:rgba(100,184,255,0.22);border-color:#64b8ff;color:#dff0ff' : 'background:#0c1a2c;border-color:#264160;color:#93aec9'"
              style="padding: 4px 10px; border-radius: 99px; border: 1px solid; font-size: 11.5px; cursor: pointer"
              @click="deepThinking = !deepThinking"
            >
              ✦ 深度思考：{{ deepThinking ? '已开启' : '关闭' }}
            </button>
            <label style="display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 99px; border: 1px solid #2b4a6e; background: rgba(100,184,255,0.14); color: #9cd1ff; font-size: 11.5px">
              <span>记忆 ·</span>
              <select v-model.number="memoryRounds" style="background: transparent; border: none; color: #eaf4ff; font-size: 11.5px; font-weight: 700; outline: none">
                <option :value="5" style="background: #0d1c30">5 轮</option>
                <option :value="10" style="background: #0d1c30">10 轮</option>
                <option :value="20" style="background: #0d1c30">20 轮</option>
              </select>
            </label>
            <input ref="qaFileInput" type="file" multiple style="display: none" @change="onAttachSelected" />
            <button
              type="button"
              style="padding: 4px 10px; border-radius: 99px; border: 1px solid #264160; background: #0c1a2c; color: #b7d2eb; font-size: 11.5px; cursor: pointer"
              @click="triggerAttach"
            >
              📎 上传附件
            </button>
            <span v-for="fn in attachedFiles" :key="fn" style="font-size: 11px; padding: 2px 8px; border-radius: 4px; background: #142a44; color: #8ccaff">
              {{ fn }}
            </span>
          </div>
          <form class="qa-input-bar" @submit.prevent="sendQuestion()">
            <input
              v-model="inputText"
              type="text"
              :placeholder="`向【${currentDomainMeta.name}】提问，支持多轮追问（如：再查一下它的载荷与威胁评估）...`"
            />
            <button type="submit" class="qa-send-btn" :disabled="!inputText.trim()">
              <IconGlyph :path="mdiSend" :size="16" />
              <span>发送</span>
            </button>
          </form>
        </div>
      </main>
    </div>

    <!-- 溯源详情弹窗 -->
    <div v-if="detailModal" class="qa-modal-mask" @click.self="detailModal = null">
      <div class="qa-modal">
        <div class="qa-modal-head">
          <div>
            <h3>{{ detailModal.title }}</h3>
            <small>{{ detailModal.subtitle }}</small>
          </div>
          <button type="button" class="qa-modal-close" @click="detailModal = null">✕</button>
        </div>
        <div class="qa-modal-grid">
          <div v-for="[k, v] in detailModal.kvs" :key="k" class="qa-kv-cell">
            <span>{{ k }}</span>
            <strong>{{ v || '—' }}</strong>
          </div>
        </div>
        <p class="qa-modal-summary">{{ detailModal.summary }}</p>
        <div class="qa-modal-foot">
          <button
            v-if="detailModal.osintUrl"
            type="button"
            class="qa-new-btn"
            @click="openExternalLink(detailModal.osintUrl)"
          >
            在开源情报系统中打开完整档案 ↗
          </button>
          <button type="button" class="qa-back" @click="detailModal = null">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qa-shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #050c16;
  color: #eaf2ff;
}
.qa-topbar {
  height: 58px;
  padding: 0 20px;
  border-bottom: 1px solid rgba(73, 139, 222, 0.24);
  background: rgba(6, 15, 28, 0.94);
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}
.qa-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid rgba(73, 139, 222, 0.35);
  background: rgba(12, 32, 58, 0.55);
  color: #cfe4ff;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}
.qa-back:hover { border-color: #66b7ff; color: #fff; }
.qa-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.qa-title strong { font-size: 16px; font-weight: 600; }
.qa-sub { font-size: 12px; color: #7e94b0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qa-top-actions { margin-left: auto; }
.qa-new-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border: 1px solid #2b82f6;
  background: rgba(36, 124, 255, 0.2);
  color: #e6f2ff;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
}
.qa-new-btn:hover { background: rgba(36, 124, 255, 0.35); }

.qa-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 300px 1fr;
}
.qa-sidebar {
  border-right: 1px solid rgba(73, 139, 222, 0.22);
  background: rgba(7, 17, 31, 0.92);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 14px 12px;
  gap: 16px;
}
.qa-side-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #8ea5c2;
  margin-bottom: 8px;
  letter-spacing: 0.04em;
}
.qa-domain-list { display: flex; flex-direction: column; gap: 6px; }
.qa-domain-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border: 1px solid rgba(73, 139, 222, 0.16);
  background: rgba(11, 25, 44, 0.55);
  border-radius: 6px;
  text-align: left;
  cursor: pointer;
  transition: 0.18s ease;
}
.qa-domain-item:hover { border-color: rgba(102, 183, 255, 0.45); background: rgba(15, 36, 64, 0.78); }
.qa-domain-item.active { border-color: #66b7ff; background: rgba(24, 65, 118, 0.48); }
.qa-domain-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.qa-domain-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.qa-domain-meta strong { font-size: 13px; color: #eef5ff; }
.qa-domain-meta small { font-size: 11px; color: #7e95b3; }
.qa-domain-code { font-size: 11px; font-family: Consolas, monospace; color: #6c84a3; }

.qa-pin-list, .qa-history-list { display: flex; flex-direction: column; gap: 6px; }
.qa-pin-item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 5px;
  background: rgba(230, 176, 29, 0.08);
  border: 1px solid rgba(230, 176, 29, 0.24);
}
.qa-pin-text {
  flex: 1;
  border: 0;
  background: none;
  text-align: left;
  color: #e5ecf7;
  font-size: 12px;
  line-height: 1.45;
  cursor: pointer;
}
.qa-pin-text:hover { color: #ffd970; }
.qa-hist-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 9px;
  border-radius: 5px;
  border: 1px solid rgba(73, 139, 222, 0.14);
  background: rgba(10, 22, 39, 0.55);
  cursor: pointer;
}
.qa-hist-item.active { border-color: #5298ff; background: rgba(25, 62, 110, 0.4); }
.qa-hist-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.qa-hist-main strong { font-size: 12px; color: #dce8f8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qa-hist-main small { font-size: 11px; color: #6e85a3; }
.qa-icon-mini {
  border: 0;
  background: none;
  color: #7c93b0;
  cursor: pointer;
  padding: 2px;
  flex-shrink: 0;
}
.qa-icon-mini:hover { color: #ef7777; }
.qa-empty-hint { font-size: 12px; color: #647b98; padding: 6px 4px; }

.qa-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: radial-gradient(circle at top right, rgba(36, 124, 255, 0.08), transparent 48%), #050c16;
}
.qa-stream {
  flex: 1;
  overflow-y: auto;
  padding: 22px 28px;
}
.qa-welcome {
  max-width: 900px;
  margin: 28px auto 0;
}
.qa-welcome-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid;
  font-size: 12px;
  margin-bottom: 12px;
}
.qa-welcome h2 { margin: 0 0 8px; font-size: 24px; font-weight: 600; }
.qa-welcome p { margin: 0 0 22px; color: #8fa6c2; line-height: 1.7; font-size: 14px; }
.qa-suggest-grid { display: grid; gap: 10px; }
.qa-suggest-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid rgba(73, 139, 222, 0.26);
  background: rgba(9, 23, 41, 0.78);
  border-radius: 8px;
}
.qa-suggest-card:hover { border-color: #66b7ff; background: rgba(14, 34, 62, 0.88); }
.qa-suggest-btn {
  flex: 1;
  border: 0;
  background: none;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  color: #e4effd;
  font-size: 13px;
  cursor: pointer;
}
.qa-pin-toggle {
  border: 1px solid rgba(230, 176, 29, 0.3);
  background: rgba(230, 176, 29, 0.08);
  color: #e6b01d;
  border-radius: 4px;
  padding: 5px 7px;
  cursor: pointer;
}

.qa-messages {
  max-width: 1040px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.qa-msg.is-user { display: flex; justify-content: flex-end; }
.qa-user-bubble {
  max-width: 74%;
  padding: 11px 15px;
  border-radius: 10px 10px 2px 10px;
  background: linear-gradient(135deg, rgba(31, 108, 226, 0.35), rgba(20, 74, 160, 0.42));
  border: 1px solid rgba(82, 152, 255, 0.45);
}
.qa-msg-text { font-size: 14px; line-height: 1.6; color: #f4f8ff; }
.qa-user-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
  font-size: 11px;
  color: #9cb8dc;
}
.qa-inline-pin {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 0;
  background: none;
  color: #ffd66b;
  cursor: pointer;
  font-size: 11px;
}

.qa-ai-card {
  padding: 16px 18px;
  border-radius: 10px;
  border: 1px solid rgba(73, 139, 222, 0.28);
  background: rgba(8, 19, 34, 0.92);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.qa-ai-head { display: flex; align-items: center; justify-content: space-between; }
.qa-ai-tag {
  padding: 2px 9px;
  border-radius: 4px;
  font-size: 12px;
  background: rgba(82, 152, 255, 0.16);
  color: #83c2ff;
  border: 1px solid rgba(82, 152, 255, 0.35);
}
.qa-ai-time { font-size: 12px; color: #6e86a6; }
.qa-ai-prose { margin: 0; font-size: 14px; line-height: 1.75; color: #e2ecf9; }

.qa-visual-box {
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid rgba(73, 139, 222, 0.2);
  background: rgba(5, 13, 24, 0.72);
}
.qa-box-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #b5cce8;
  margin-bottom: 6px;
}
.qa-table-box { overflow-x: auto; border: 1px solid rgba(73, 139, 222, 0.2); border-radius: 6px; }
.qa-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.qa-table th, .qa-table td {
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid rgba(73, 139, 222, 0.14);
}
.qa-table th { background: rgba(16, 39, 70, 0.65); color: #9fc4ef; font-weight: 600; white-space: nowrap; }
.qa-table td { color: #dbe7f7; }

.qa-sources { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.qa-src-label { font-size: 12px; color: #839bb8; }
.qa-src-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(23, 199, 187, 0.38);
  background: rgba(23, 199, 187, 0.1);
  color: #79ece3;
  font-size: 12px;
  cursor: pointer;
}
.qa-src-pill:hover { background: rgba(23, 199, 187, 0.22); }

.qa-ai-foot {
  border-top: 1px solid rgba(73, 139, 222, 0.16);
  padding-top: 10px;
  display: flex;
  justify-content: flex-end;
}
.qa-feedback-group { display: flex; gap: 8px; }
.qa-act-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid rgba(73, 139, 222, 0.26);
  background: rgba(12, 29, 52, 0.6);
  color: #b8cce4;
  font-size: 12px;
  cursor: pointer;
}
.qa-act-btn:hover { border-color: #66b7ff; color: #fff; }
.qa-act-btn.active { border-color: #4ad6a8; background: rgba(74, 214, 168, 0.18); color: #7af0c9; }
.qa-act-btn.active.danger { border-color: #ef7777; background: rgba(239, 119, 119, 0.18); color: #ff9f9f; }

.qa-composer {
  padding: 12px 28px 16px;
  border-top: 1px solid rgba(73, 139, 222, 0.22);
  background: rgba(6, 15, 28, 0.96);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.qa-quick-row { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px; }
.qa-quick-chip {
  flex-shrink: 0;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid rgba(73, 139, 222, 0.28);
  background: rgba(11, 27, 48, 0.72);
  color: #a9c4e4;
  font-size: 12px;
  cursor: pointer;
}
.qa-quick-chip:hover { border-color: #66b7ff; color: #fff; }
.qa-input-bar {
  display: flex;
  gap: 10px;
  max-width: 1040px;
  width: 100%;
  margin: 0 auto;
}
.qa-input-bar input {
  flex: 1;
  height: 42px;
  padding: 0 14px;
  border-radius: 6px;
  border: 1px solid rgba(73, 139, 222, 0.38);
  background: rgba(8, 20, 36, 0.9);
  color: #f0f6ff;
  font-size: 14px;
  outline: none;
}
.qa-input-bar input:focus { border-color: #66b7ff; }
.qa-send-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 20px;
  border-radius: 6px;
  border: 0;
  background: #247cff;
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.qa-send-btn:disabled { opacity: 0.45; cursor: not-allowed; }

.qa-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(2, 7, 15, 0.76);
  display: grid;
  place-items: center;
  padding: 20px;
}
.qa-modal {
  width: min(680px, 100%);
  border-radius: 10px;
  border: 1px solid rgba(82, 152, 255, 0.45);
  background: #081526;
  padding: 20px 22px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}
.qa-modal-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; }
.qa-modal-head h3 { margin: 0; font-size: 17px; }
.qa-modal-head small { color: #7fa0c8; font-size: 12px; }
.qa-modal-close { border: 0; background: none; color: #8da6c6; font-size: 18px; cursor: pointer; }
.qa-modal-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 14px; }
.qa-kv-cell {
  padding: 9px 11px;
  border-radius: 6px;
  background: rgba(13, 30, 54, 0.72);
  border: 1px solid rgba(73, 139, 222, 0.18);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.qa-kv-cell span { font-size: 11px; color: #7e97b8; }
.qa-kv-cell strong { font-size: 13px; color: #e8f2ff; }
.qa-modal-summary { margin: 0 0 16px; font-size: 13px; line-height: 1.7; color: #c5d7ee; }
.qa-modal-foot { display: flex; justify-content: flex-end; gap: 10px; }
</style>
