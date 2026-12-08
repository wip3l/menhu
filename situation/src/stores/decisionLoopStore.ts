import { computed, reactive } from 'vue'
import {
  getSharedGeofences,
  getSharedRiskAlerts,
  pushSharedRiskAlert,
  saveSharedGeofences,
  saveSharedRiskAlerts,
  type SharedGeofence,
  type SharedRiskAlert,
} from '../../../src/shared/ew-ontology-store.js'
import {
  assessedTargets,
  battleAssessmentState,
  focusCoordinateOnMap,
  selectBattleTarget,
} from './battleAssessmentStore'
import { selectMapTool } from './mapToolStore'

export type DecisionStepKey =
  | 'identify'
  | 'airport'
  | 'corridor'
  | 'forecast'
  | 'threatReport'
  | 'disposal'

export interface DecisionStepOutput {
  key: DecisionStepKey
  title: string
  targetId: string
  targetName: string
  generatedAt: string
  payload: any
}

export const decisionLoopState = reactive({
  geofences: getSharedGeofences() as SharedGeofence[],
  riskAlerts: getSharedRiskAlerts() as SharedRiskAlert[],
  visibleToasts: getSharedRiskAlerts().slice(0, 2) as SharedRiskAlert[],
  historyDrawerOpen: false,
  directorEnabled: false,
  directorIntervalSec: 4,
  directorAutoAnalyze: true,
  directorTick: 0,
  directorStatusText: '待机（开启后自动推演目标越界与6步闭环研判）',
  activeDecisionTargetId: '',
  decisionOutputs: [] as DecisionStepOutput[],
  decisionRunning: false,
})

let directorTimer: number | null = null

export const unreadRiskAlertCount = computed(
  () => decisionLoopState.riskAlerts.filter((a) => !a.read).length
)

export function persistGeofences() {
  saveSharedGeofences(JSON.parse(JSON.stringify(decisionLoopState.geofences)))
}

export function addGeofence(input: {
  name: string
  type: string
  intent: string
  riskLevel?: string
  color?: string
  polygon?: [number, number][]
}) {
  const baseLng = -3.4 + (Math.random() - 0.5) * 2.2
  const baseLat = 33.4 + (Math.random() - 0.5) * 1.4
  const poly: [number, number][] = input.polygon || [
    [Number((baseLng - 0.55).toFixed(3)), Number((baseLat + 0.42).toFixed(3))],
    [Number((baseLng + 0.55).toFixed(3)), Number((baseLat + 0.45).toFixed(3))],
    [Number((baseLng + 0.48).toFixed(3)), Number((baseLat - 0.42).toFixed(3))],
    [Number((baseLng - 0.52).toFixed(3)), Number((baseLat - 0.38).toFixed(3))],
  ]
  const created: SharedGeofence = {
    id: `gf-${Date.now().toString().slice(-5)}`,
    name: input.name,
    type: input.type || '电子围栏',
    intent: input.intent || '重点空域电子围栏监测',
    riskLevel: input.riskLevel || '高风险',
    riskScore: input.riskLevel === '中风险' ? 64.0 : 85.0,
    visible: true,
    color: input.color || '#ff4f61',
    linkedTargetIds: [],
    polygon: poly,
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  }
  decisionLoopState.geofences.unshift(created)
  persistGeofences()
  focusGeofence(created)
  return created
}

export function updateGeofence(id: string, patch: Partial<SharedGeofence>) {
  const idx = decisionLoopState.geofences.findIndex((g) => g.id === id)
  if (idx === -1) return
  decisionLoopState.geofences[idx] = { ...decisionLoopState.geofences[idx], ...patch }
  persistGeofences()
}

export function toggleGeofenceVisibility(id: string) {
  const item = decisionLoopState.geofences.find((g) => g.id === id)
  if (!item) return
  item.visible = !item.visible
  persistGeofences()
}

export function deleteGeofence(id: string) {
  decisionLoopState.geofences = decisionLoopState.geofences.filter((g) => g.id !== id)
  persistGeofences()
}

export function focusGeofence(gf: SharedGeofence) {
  if (!gf.polygon?.length) return
  const avgLng = gf.polygon.reduce((s, p) => s + p[0], 0) / gf.polygon.length
  const avgLat = gf.polygon.reduce((s, p) => s + p[1], 0) / gf.polygon.length
  focusCoordinateOnMap(avgLng, avgLat)
}

export function markAllRiskAlertsRead() {
  decisionLoopState.riskAlerts.forEach((a) => {
    a.read = true
  })
  saveSharedRiskAlerts(JSON.parse(JSON.stringify(decisionLoopState.riskAlerts)))
}

export function dismissToast(id: string) {
  decisionLoopState.visibleToasts = decisionLoopState.visibleToasts.filter((t) => t.id !== id)
}

// 射线法判断点是否在电子围栏内
export function pointInPolygon(pt: [number, number], poly: [number, number][]): boolean {
  const [x, y] = pt
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

// ==================== 导演模式仿真推演引擎 ====================

const DIRECTOR_EVENTS = [
  {
    targetIndex: 0,
    fenceId: 'gf-01',
    level: '高风险告警',
    severity: 'critical' as const,
    riskScore: 87.0,
    note: '目标高速切入「联合演练区域1」，机载火控雷达由搜索转入跟踪照射模式，触发自动六步指挥决策链路。',
  },
  {
    targetIndex: 2,
    fenceId: 'gf-02',
    level: '高风险告警',
    severity: 'critical' as const,
    riskScore: 84.5,
    note: '电子战平台进入「摩洛哥境内疑似电子干扰」空域，开启 S/C/X 宽带干扰吊舱定向试探我方防空雷达。',
  },
  {
    targetIndex: 3,
    fenceId: 'gf-03',
    level: '风险告警',
    severity: 'warning' as const,
    riskScore: 60.0,
    note: '侦察平台在「日常巡逻区域1」东缘偏离历史常态走廊 18.4 km，持续进行 Ku 波段 SAR 条带成像。',
  },
]

function stepDirectorSimulation() {
  decisionLoopState.directorTick += 1
  const targets = battleAssessmentState.fusionTargets
  if (!targets.length) return

  // 推动所有活跃目标沿航向产生平滑动态位移并追加轨迹点
  targets.forEach((t, idx) => {
    if (t.fusionState === 'invalid') return
    const rad = ((t.heading || 75) * Math.PI) / 180
    const stepDeg = idx < 3 ? 0.08 : 0.045
    const nextLng = Number((t.lng + Math.sin(rad) * stepDeg).toFixed(4))
    const nextLat = Number((t.lat + Math.cos(rad) * stepDeg * 0.7).toFixed(4))
    // 防止漂出北非区域：越界时轻微转向巡逻
    if (nextLng > -0.5 || nextLng < -8.2 || nextLat > 36.2 || nextLat < 30.2) {
      t.heading = (t.heading + 145) % 360
    } else {
      t.lng = nextLng
      t.lat = nextLat
      if (Array.isArray(t.route)) {
        t.route = [...t.route.slice(-14), [nextLng, nextLat]]
      }
    }
    t.businessTime = new Date().toTimeString().slice(0, 8)
  })

  // 按周期触发电子围栏越界告警与自动决策
  const scenario = DIRECTOR_EVENTS[(decisionLoopState.directorTick - 1) % DIRECTOR_EVENTS.length]
  const pickedTarget = targets[scenario.targetIndex] || targets[0]
  const fence = decisionLoopState.geofences.find((g) => g.id === scenario.fenceId) || decisionLoopState.geofences[0]

  if (pickedTarget && fence) {
    // 导演模式将该目标牵引至对应围栏附近便于直观演示越界
    const centerLng = fence.polygon.reduce((s, p) => s + p[0], 0) / fence.polygon.length
    const centerLat = fence.polygon.reduce((s, p) => s + p[1], 0) / fence.polygon.length
    pickedTarget.lng = Number((centerLng + (Math.random() - 0.5) * 0.25).toFixed(4))
    pickedTarget.lat = Number((centerLat + (Math.random() - 0.5) * 0.2).toFixed(4))
    if (Array.isArray(pickedTarget.route)) {
      pickedTarget.route = [...pickedTarget.route.slice(-14), [pickedTarget.lng, pickedTarget.lat]]
    }

    const alert: SharedRiskAlert = {
      id: `ra-${Date.now()}`,
      level: scenario.level,
      severity: scenario.severity,
      targetId: pickedTarget.id,
      targetName: `${pickedTarget.model} (${pickedTarget.id})`,
      fenceId: fence.id,
      fenceName: fence.name,
      riskScore: scenario.riskScore,
      time: new Date().toISOString().slice(0, 19).replace('T', ' '),
      summary: scenario.note,
      read: false,
    }
    decisionLoopState.riskAlerts = pushSharedRiskAlert(alert)
    decisionLoopState.visibleToasts = [alert, ...decisionLoopState.visibleToasts].slice(0, 3)
    decisionLoopState.directorStatusText = `推演中 #${decisionLoopState.directorTick} · ${pickedTarget.model} 触发「${fence.name}」`

    if (decisionLoopState.directorAutoAnalyze && decisionLoopState.directorTick === 1) {
      runFullDecisionChain(pickedTarget.id)
    }
  }
}

export function toggleDirectorMode(enabled?: boolean) {
  const next = typeof enabled === 'boolean' ? enabled : !decisionLoopState.directorEnabled
  decisionLoopState.directorEnabled = next
  if (directorTimer !== null) {
    window.clearInterval(directorTimer)
    directorTimer = null
  }
  if (next) {
    decisionLoopState.directorStatusText = '导演模式已启动，正在注入多目标越界态势...'
    stepDirectorSimulation()
    directorTimer = window.setInterval(
      stepDirectorSimulation,
      Math.max(2000, decisionLoopState.directorIntervalSec * 1000)
    )
  } else {
    decisionLoopState.directorStatusText = '已暂停导演模式仿真'
  }
}

export function restartDirectorTimerIfRunning() {
  if (!decisionLoopState.directorEnabled) return
  if (directorTimer !== null) window.clearInterval(directorTimer)
  directorTimer = window.setInterval(
    stepDirectorSimulation,
    Math.max(2000, decisionLoopState.directorIntervalSec * 1000)
  )
}

// ==================== 6 步闭环指挥决策智能助手引擎（8081 核心） ====================

function resolveTarget(targetId?: string) {
  const id = targetId || decisionLoopState.activeDecisionTargetId || battleAssessmentState.selectedTargetId
  const found = assessedTargets.value.find((item) => item.target.id === id) || assessedTargets.value[0]
  if (found) decisionLoopState.activeDecisionTargetId = found.target.id
  return found
}

export function buildDecisionStep(stepKey: DecisionStepKey, targetId?: string): DecisionStepOutput | null {
  const found = resolveTarget(targetId)
  if (!found) return null
  const { target, assessment } = found
  const now = new Date().toTimeString().slice(0, 8)
  const riskOutOf5 = Number(Math.min(5.0, Math.max(1.2, (assessment.threatScore / 100) * 4.8)).toFixed(2))
  const criticalTag = riskOutOf5 >= 3.8 ? 'CRITICAL / 严重' : riskOutOf5 >= 2.6 ? 'HIGH / 较重' : 'MEDIUM / 中等'

  if (stepKey === 'identify') {
    const candidates = (target.inference?.candidates?.length
      ? target.inference.candidates
      : [
          { model: target.model, probability: 93, matchedFeatures: ['X波段火控载频命中', 'Link-16跳频特征匹配'] },
          { model: 'F-16CJ Blk 52', probability: 74, matchedFeatures: ['X波段脉冲多普勒接近', '高空机动包络相符'] },
          { model: '幻影 F1CH', probability: 61, matchedFeatures: ['边境快巡航速相符'] },
        ]
    ).slice(0, 3)

    return {
      key: 'identify',
      title: '① 目标识别（电磁特征 + 多源融合推理）',
      targetId: target.id,
      targetName: target.model,
      generatedAt: now,
      payload: {
        vid: `VID-${target.id}`,
        method: target.inference?.methodLabel || (target.hasAdsb ? 'ADS-B 锁定校验' : '无ADS-B·载荷+开源库推理'),
        emParams: [
          { label: '信号体制', value: target.radarBand || 'X 波段脉冲多普勒' },
          { label: 'RF 载频', value: `${target.radarRfMHz || 9420} MHz` },
          { label: 'PW 脉宽', value: '1.85 μs' },
          { label: 'PRI 重频间隔', value: '0.32 μs (参差抖动)' },
          { label: '扫描周期', value: '2.4 s (边扫边跟 TWS)' },
          { label: '调制/编码', value: 'LFM 线性调频 / 巴克码' },
          { label: '信噪比 SNR', value: '26.4 dB' },
          { label: '累计观测次数', value: '148 次' },
        ],
        candidates,
        summary: `经 ELINT/COMINT 与开源装备谱系交叉比对，判定目标 ${target.id} 极高概率为「${target.model}」（置信度 ${candidates[0]?.probability ?? target.probability}%），当前雷达处于「${target.radarMode || '跟踪照射'}」工作状态。`,
      },
    }
  }

  if (stepKey === 'airport') {
    return {
      key: 'airport',
      title: '② 起降分析（9 座空军基地候选概率研判）',
      targetId: target.id,
      targetName: target.model,
      generatedAt: now,
      payload: {
        radiusKm: 100,
        airports: [
          { name: target.osintProfile?.homeBase || '本格里尔空军基地 (第6空军基地)', icao: 'GMFM', prob: 63.3, distanceKm: 42.6, evidence: '首段航迹反向延长线穿过跑道进近扇区，与历史常驻联队一致' },
          { name: '梅克内斯-巴萨廷空军基地 (第2基地)', icao: 'GMME', prob: 23.0, distanceKm: 118.4, evidence: '历史同型号转场起降命中 19 架次' },
          { name: '拉巴特-萨莱空军基地 (第1基地)', icao: 'GMMW', prob: 13.7, distanceKm: 164.2, evidence: '曾存在跨基地演训协同出动记录' },
        ],
      },
    }
  }

  if (stepKey === 'corridor') {
    return {
      key: 'corridor',
      title: '③ 主航线匹配（走廊偏差与航向一致性）',
      targetId: target.id,
      targetName: target.model,
      generatedAt: now,
      payload: {
        corridors: [
          { name: '敌F-16跨域侦察航迹走廊', matchPct: 88.6, avgDevKm: 4.2, p95Km: 9.8, headingAlignPct: 92.4, source: '历史聚类库' },
          { name: 'F-16打击任务主航线', matchPct: 71.2, avgDevKm: 11.5, p95Km: 21.3, headingAlignPct: 81.0, source: '本体基线库' },
          { name: '东部边境常态巡逻航线', matchPct: 54.8, avgDevKm: 18.9, p95Km: 34.1, headingAlignPct: 68.5, source: '历史聚类库' },
        ],
      },
    }
  }

  if (stepKey === 'forecast') {
    return {
      key: 'forecast',
      title: '④ 轨迹预测（未来 30 分钟外推与围栏入侵概率）',
      targetId: target.id,
      targetName: target.model,
      generatedAt: now,
      payload: {
        predictedPoints: 18,
        etaMinutes: assessment.etaMinutes ?? 11,
        confidencePct: 86.4,
        expectedLanding: target.osintProfile?.homeBase || '本格里尔空军基地 (GMFM)',
        intrusionZones: [
          { name: '摩洛哥境内疑似电子干扰', prob: 57.8, level: '高风险' },
          { name: '日常巡逻区域1', prob: 28.6, level: '中风险' },
          { name: '联合演练区域1', prob: 13.6, level: '高风险' },
        ],
      },
    }
  }

  if (stepKey === 'threatReport') {
    return {
      key: 'threatReport',
      title: '⑤ 威胁评估报告（综合评分与四段式研判）',
      targetId: target.id,
      targetName: target.model,
      generatedAt: now,
      payload: {
        score5: riskOutOf5,
        score100: assessment.threatScore,
        riskTag: criticalTag,
        sections: {
          judgment: `目标 ${target.id}（${target.model}）当前位于 ${target.region}，距我方「${assessment.nearestAsset.name}」仅 ${assessment.minDistanceKm} km（${assessment.ringZone}），主意图判定为「${assessment.primaryIntent}（${assessment.primaryIntentProb}%）」。`,
          analysis: `该目标${target.hasAdsb ? '保持 ADS-B 广播' : '全程关闭 ADS-B 处于电磁静默'}，机载 ${target.radarModel || 'X波段雷达'} 呈现「${target.radarMode || '高强度辐射'}」特征，对照历史规律基线检出显著异常偏离，具备短时抵近侦察或防空试探能力。`,
          advice: `建议立即将当面防空预警与电子防御单元提升至二级戒备，开启抗干扰频点预案，并持续保持多站交叉测向锁定。`,
          evidence: assessment.intentReasons.length
            ? assessment.intentReasons
            : ['电子围栏越界触发高风险事件', '电磁指纹与主力战机火控雷达吻合度 > 90%', '距我方关键防空阵地小于警戒半径'],
        },
      },
    }
  }

  return {
    key: 'disposal',
    title: '⑥ 处置措施推荐（P1 / P2 / P3 分级行动预案）',
    targetId: target.id,
    targetName: target.model,
    generatedAt: now,
    payload: {
      plans: [
        {
          priority: 'P1',
          name: '即时防空预警转级与多源锁定',
          timing: '立即执行（T+0 ~ 3 分钟）',
          source: '本体处置预案库 · 规则 #EW-P1',
          steps: [
            `通知「${assessment.nearestAsset.name}」转入二级防空戒备，开启高重频跟踪通道`,
            '联动邻近电子侦收站开展 TDOA/FDOA 交叉定位，持续记录雷达脉内调制参数',
            '向团级指挥所推送实时高危态势标牌与预测航迹',
          ],
          resources: '前沿防空雷达营、连级 ELINT 侦收站、指挥控制中心',
          effect: '确保目标进入核心保护圈前具备全向稳定跟踪与防突防响应能力',
          escalation: '若目标进入核心圈 (<80km) 或持续火控照射超过 45 秒，自动升级至拦截预案',
        },
        {
          priority: 'P2',
          name: '频谱防御预置与定向电子抗干扰',
          timing: '紧接执行（T+3 ~ 10 分钟）',
          source: '电子对抗战法库 · 规则 #EW-P2',
          steps: [
            '针对 X 波段火控及 S/C/X 宽带干扰威胁加载频率捷变与副瓣对消参数',
            '启用备用战术通信频点与跳频密钥，隔离受干扰通信网段',
          ],
          resources: '电子防御分队、频谱监测车、通信保障连',
          effect: '降低敌方电子压制吊舱对我方预警雷达探测距离的衰减幅度',
          escalation: '监测到宽带压制功率抬升 >15 dB 时启动诱饵辐射源反制',
        },
        {
          priority: 'P3',
          name: '态势取证归档与跨班次值班交接',
          timing: '持续跟进（T+10 ~ 30 分钟）',
          source: '情报生产规范 · 规则 #EW-P3',
          steps: [
            '将本次越界轨迹、电磁特征与威胁评估报告写入情报知识库与历史基线比对库',
            '自动同步摘要至「值班日报」待审草稿供下一班次持续盯防',
          ],
          resources: '情报分析席位、值班参谋、知识图谱库',
          effect: '沉淀新型活动模式样本，持续优化未来自动预警准确率',
          escalation: '同方向 24 小时内累计越界 ≥3 次则升级为专题演训预警通报',
        },
      ],
    },
  }
}

export function runDecisionStep(stepKey: DecisionStepKey, targetId?: string) {
  const out = buildDecisionStep(stepKey, targetId)
  if (!out) return null
  const idx = decisionLoopState.decisionOutputs.findIndex(
    (o) => o.key === stepKey && o.targetId === out.targetId
  )
  if (idx >= 0) decisionLoopState.decisionOutputs.splice(idx, 1)
  decisionLoopState.decisionOutputs.push(out)
  return out
}

export async function runFullDecisionChain(targetId?: string) {
  const found = resolveTarget(targetId)
  if (!found) return
  decisionLoopState.decisionRunning = true
  decisionLoopState.decisionOutputs = []
  const order: DecisionStepKey[] = ['identify', 'airport', 'corridor', 'forecast', 'threatReport', 'disposal']
  for (const step of order) {
    runDecisionStep(step, found.target.id)
    await new Promise((r) => window.setTimeout(r, 120))
  }
  decisionLoopState.decisionRunning = false
}

export function openDecisionForAlert(alert: SharedRiskAlert) {
  alert.read = true
  saveSharedRiskAlerts(JSON.parse(JSON.stringify(decisionLoopState.riskAlerts)))
  selectBattleTarget(alert.targetId, true)
  selectMapTool('智能助手')
  runFullDecisionChain(alert.targetId)
}

export function downloadDisposalDocument() {
  const found = resolveTarget()
  const threat = decisionLoopState.decisionOutputs.find((o) => o.key === 'threatReport') || buildDecisionStep('threatReport')
  const disposal = decisionLoopState.decisionOutputs.find((o) => o.key === 'disposal') || buildDecisionStep('disposal')
  const idStep = decisionLoopState.decisionOutputs.find((o) => o.key === 'identify') || buildDecisionStep('identify')

  const lines: string[] = [
    `# 电子对抗分析决策 · 威胁评估与处置措施建议书`,
    ``,
    `- 生成时间：${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
    `- 目标标识：${found?.target.id || 'N/A'}（${found?.target.model || 'N/A'}）`,
    `- 综合风险评分：${threat?.payload?.score5 ?? '4.20'} / 5.0（${threat?.payload?.riskTag ?? 'CRITICAL'}）`,
    ``,
    `## 一、目标识别结论`,
    idStep?.payload?.summary || '',
    ``,
    `## 二、威胁评估报告`,
    `- **态势判断**：${threat?.payload?.sections?.judgment || ''}`,
    `- **综合分析**：${threat?.payload?.sections?.analysis || ''}`,
    `- **处置建议**：${threat?.payload?.sections?.advice || ''}`,
    `- **关键证据**：`,
    ...((threat?.payload?.sections?.evidence || []).map((e: string) => `  - ${e}`)),
    ``,
    `## 三、分级处置措施推荐（P1 / P2 / P3）`,
    ...((disposal?.payload?.plans || []).flatMap((p: any) => [
      `### 【优先级 ${p.priority}】${p.name}`,
      `- 执行时机：${p.timing}`,
      `- 依据来源：${p.source}`,
      `- 行动步骤：`,
      ...p.steps.map((s: string, i: number) => `  ${i + 1}. ${s}`),
      `- 协同资源：${p.resources}`,
      `- 预期效果：${p.effect}`,
      `- 升级触发条件：${p.escalation}`,
      ``,
    ])),
  ]

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `处置措施建议_${found?.target.id || 'EW'}_${new Date().toISOString().slice(0, 10)}.md`
  a.click()
  URL.revokeObjectURL(url)
}
