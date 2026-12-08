// 统一多源融合数据世界：直接消费四系统共享数据底座 (北非/摩洛哥-阿尔及利亚边境空情)
// 保持与开源情报分析系统 (OSINT)、情报综合分析系统 (Intel)、战场态势分析研判系统 (Situation) 口径一致，
// 在本子系统中仅基于雷达探测、雷达辐射源 (ELINT)、通信侦察 (COMINT) 与开源情报库完成多源轨迹融合与型号推理。
import {
  DYNAMIC_FUSION_SCENARIOS,
  enrichFusionTarget,
  findOsintProfile,
  getSharedFusionTargets,
} from '../../../../../src/shared/ew-knowledge-bridge.js'

const pad = (value) => String(value).padStart(2, '0')
const shiftDay = (value, days) => {
  if (!value) return value
  const date = new Date(String(value).replace(' ', 'T'))
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

const makeTrajectoryFromRoute = (route = [], altitude = 6000, speed = 700, heading = 90, businessTime = '2026-11-27 09:42:15', confidence = 0.9) => {
  const baseDate = new Date(String(businessTime).replace(' ', 'T'))
  const pts = route.length ? route : [[-2.0, 34.0]]
  return pts.map(([lng, lat], idx) => {
    const dt = new Date(baseDate.getTime() - (pts.length - 1 - idx) * 180 * 1000)
    const timeStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`
    return {
      businessTime: timeStr,
      lng: +Number(lng).toFixed(5),
      lat: +Number(lat).toFixed(5),
      altitude: Math.max(0, Math.round(altitude - (pts.length - 1 - idx) * 60)),
      speed: Math.round(speed - (pts.length - 1 - idx) * 6),
      heading,
      confidence: +Math.min(0.99, confidence - (pts.length - 1 - idx) * 0.015).toFixed(2),
      trackStatus: '稳定跟踪',
    }
  })
}

const SUPPORTED_SOURCE_TYPES = new Set(['radarTrack', 'radarEmitter', 'communication', 'other'])

const DEVICE_MAP = {
  radarTrack: '西部边境远程对空监视雷达站 #01',
  radarEmitter: 'ELINT 电子侦察测向站（特莱姆森/贝沙尔）',
  communication: 'COMINT 战术通信侦察站（频谱监测网）',
}

const NAME_OVERRIDES = {
  'FT-260901': '东部边境突防战斗机 01',
  'FT-260909': '乌季达东高速战斗机 09',
  'FT-260911': '多源融合侦察监视机 11',
  'FT-260912': '乌季达南低空突防战斗机 12',
  'FT-260913': '布阿尔法外侧侦察监视机 13',
}

const resolveTargetName = (target) =>
  NAME_OVERRIDES[target?.id] || String(target?.name || target?.id || '融合目标').trim()

const pickSupportedMembers = (target) => {
  const kept = (target?.memberSources || []).filter((m) => m && SUPPORTED_SOURCE_TYPES.has(m.type))
  if (kept.length) return kept
  const num = String(target?.id || '10000').replace(/\D/g, '') || '10000'
  return [
    {
      id: `TRK-${num}`,
      type: 'radarTrack',
      label: `雷情航迹 #${num}`,
      detail: `${Math.round(Number(target?.altitude) || 0)} m · ${Math.round(Number(target?.speed) || 0)} km/h`,
    },
  ]
}

const isCivilPayloadTarget = (target) =>
  /民航气象|二次应答/.test(String(target?.radarModel || '')) &&
  /VHF-AM|空管/.test(String(target?.commModel || ''))

const buildCivilPayloadInference = (target) => {
  const civilProfile = findOsintProfile('A320-200')
  const c295 = findOsintProfile('C-295M')
  const g550 = findOsintProfile('G550-CAEW')
  return {
    method: 'osint_inference',
    methodLabel: '多源载荷 + 开源情报库推理',
    topModel: civilProfile?.model || 'A320-200 (民航)',
    topProbability: 88,
    osintId: civilProfile?.osintId || '',
    evidence: [
      `雷情一次航迹稳定跟踪，处于常规国际航路巡航包线（${Math.round(Number(target.altitude) || 0)} m / ${Math.round(Number(target.speed) || 0)} km/h）`,
      `电侦特征命中 ${target.radarModel}，通侦命中 ${target.commModel}（${target.commBand || 'VHF'}）`,
      `结合开源情报装备-载荷矩阵匹配，首选型号 ${civilProfile?.model || 'A320-200 (民航)'}（概率 88%）`,
    ],
    candidates: [
      {
        model: civilProfile?.model || 'A320-200 (民航)',
        code: 'A320-200',
        role: civilProfile?.role || '商业民航客机',
        probability: 88,
        osintId: civilProfile?.osintId || '',
        matchedFeatures: ['雷达特征命中民航气象/二次监视', '通信载荷命中 VHF-AM 空管电台', '航速高度符合民航巡航包线'],
      },
      {
        model: c295?.model || 'C-295M 运输机',
        code: 'C-295M',
        role: c295?.role || '中型战术运输机',
        probability: 8,
        osintId: c295?.osintId || '',
        matchedFeatures: ['VHF 频段通信相近', '航线平稳巡航特征'],
      },
      {
        model: g550?.model || '湾流 G550 预警机',
        code: 'G550-CAEW',
        role: g550?.role || '空中预警与电子侦察机',
        probability: 4,
        osintId: g550?.osintId || '',
        matchedFeatures: ['高空巡航包线相近'],
      },
    ],
  }
}

const buildCleanInference = (inference, target) => {
  if (isCivilPayloadTarget(target)) {
    return buildCivilPayloadInference(target)
  }
  const topModel = inference?.topModel || target?.model || '未知'
  const topProb = inference?.topProbability ?? 82
  const evidence = [
    `多源时空关联完成，实测高度 ${Math.round(Number(target.altitude) || 0)} m、航速 ${Math.round(Number(target.speed) || 0)} km/h`,
    ...(target.radarModel
      ? [`电侦融合雷达辐射源：${target.radarModel}${target.radarRfMHz ? ` (${target.radarRfMHz} MHz)` : ''}`]
      : []),
    ...(target.commModel
      ? [`通侦融合通信目标：${target.commModel}${target.commBand ? ` (${target.commBand})` : ''}`]
      : []),
    `结合开源情报装备-载荷矩阵匹配，首选型号 ${topModel}（概率 ${topProb}%）`,
  ]
  return {
    ...(inference || {}),
    method: 'osint_inference',
    methodLabel: '多源载荷 + 开源情报库推理',
    evidence,
    candidates: (inference?.candidates || []).map((cand) => ({
      ...cand,
      matchedFeatures: [...(cand.matchedFeatures || [])],
    })),
  }
}

export const enrichFusionRecord = (sharedTarget) => {
  const members = pickSupportedMembers(sharedTarget)
  const cleanInput = {
    id: sharedTarget.id,
    name: resolveTargetName(sharedTarget),
    category: sharedTarget.category || 'aircraft',
    country: sharedTarget.country || '摩洛哥',
    region: sharedTarget.region || '摩洛哥—阿尔及利亚边境空域',
    lng: sharedTarget.lng,
    lat: sharedTarget.lat,
    altitude: sharedTarget.altitude,
    speed: sharedTarget.speed,
    heading: sharedTarget.heading,
    businessTime: sharedTarget.businessTime || '2026-11-27 09:42:15',
    radarModel: sharedTarget.radarModel || '',
    radarBand: sharedTarget.radarBand || '',
    radarRfMHz: sharedTarget.radarRfMHz ?? null,
    radarPriUs: sharedTarget.radarPriUs ?? null,
    radarMode: sharedTarget.radarMode || '',
    commModel: sharedTarget.commModel || '',
    commBand: sharedTarget.commBand || '',
    confirmedModel: sharedTarget.confirmedModel || '',
    modelConfirmMode: sharedTarget.modelConfirmMode || '',
    fusionState: sharedTarget.fusionState || 'confirmed',
    status: sharedTarget.status || 'auto',
    newlyFused: Boolean(sharedTarget.newlyFused),
    memberSources: members,
    route: sharedTarget.route || [],
    osintId: sharedTarget.osintId || '',
  }
  const enriched = enrichFusionTarget(cleanInput)
  const inference = buildCleanInference(enriched.inference, cleanInput)
  const confirmedModel = cleanInput.confirmedModel || ''
  const resolvedModel = confirmedModel || inference.topModel || enriched.model
  const resolvedProb = confirmedModel ? 100 : inference.topProbability ?? enriched.probability ?? 85
  const resolvedProfile = confirmedModel
    ? findOsintProfile(confirmedModel)
    : findOsintProfile(resolvedModel) || enriched.osintProfile || null
  const resolvedConfirmMode = confirmedModel
    ? cleanInput.modelConfirmMode ||
      ((inference.candidates || []).some((cand) => cand.model === confirmedModel)
        ? 'candidate'
        : 'custom')
    : ''

  return {
    ...enriched,
    name: cleanInput.name,
    model: resolvedModel,
    modelConfirmMode: resolvedConfirmMode,
    probability: resolvedProb,
    confidence: +(resolvedProb / 100).toFixed(2),
    inference,
    osintId: confirmedModel
      ? resolvedProfile?.osintId || ''
      : resolvedProfile?.osintId || inference.osintId || '',
    osintProfile: resolvedProfile,
    anomalyTags: [...(enriched.anomalyTags || [])],
    memberSources: members,
  }
}

const computeThreatLevel = (target, sourceType) => {
  const radarMode = String(target.radarMode || '')
  const score = Number(target.osintProfile?.threatCapabilityScore) || 0
  const lowFast = Number(target.altitude) > 0 && Number(target.altitude) <= 2000 && Number(target.speed) >= 750
  if (sourceType === 'radarEmitter') {
    if (/火控|跟踪|压制|干扰|SAR|成像/i.test(radarMode)) return '高'
    return score >= 70 ? '中' : '低'
  }
  if (sourceType === 'radarTrack') {
    if (lowFast || score >= 80) return '高'
    return score >= 50 ? '中' : '低'
  }
  if (score >= 80) return '高'
  return score >= 45 ? '中' : '低'
}

export const buildSourcesForTarget = (target, fused = true) => {
  const offsetMap = {
    radarTrack: [0.008, 0.005],
    radarEmitter: [-0.012, 0.009],
    communication: [0.011, -0.008],
  }
  const members = pickSupportedMembers(target)
  return members.map((member, index) => {
    const [dLng, dLat] = offsetMap[member.type] || [0.01 * index, 0.006 * index]
    const lng = +(target.lng + dLng).toFixed(5)
    const lat = +(target.lat + dLat).toFixed(5)
    const props = {
      radarTrack: {
        trackNumber: member.id,
        model: fused ? target.model : '待融合判定',
        trackQuality: '稳定跟踪',
        rcs: target.altitude > 6000 ? '3.4 m²' : '1.8 m²',
        threatLevel: computeThreatLevel(target, 'radarTrack'),
      },
      radarEmitter: {
        emitterModel: target.radarModel || '未知辐射源',
        model: target.radarModel || '未知辐射源',
        band: target.radarBand || 'X 波段',
        carrier: target.radarRfMHz ? `${target.radarRfMHz} MHz` : '—',
        workMode: target.radarMode || '搜索',
        threatLevel: computeThreatLevel(target, 'radarEmitter'),
      },
      communication: {
        commModel: target.commModel || '未知电台',
        model: target.commModel || '未知电台',
        band: target.commBand || 'VHF/UHF',
        signalNote: member.detail,
        threatLevel: computeThreatLevel(target, 'communication'),
      },
    }[member.type] || { model: '—', detail: member.detail }

    return {
      id: member.id,
      vid: `${member.type}:${member.id}`,
      rawType: member.type,
      type: member.type,
      name: member.label,
      device: DEVICE_MAP[member.type] || '多源侦察通道',
      lng,
      lat,
      altitude: target.altitude,
      speed: target.speed,
      heading: target.heading,
      businessTime: target.businessTime || '2026-11-27 09:42:15',
      activity: 'active',
      dataStatus: '有效',
      targetId: fused ? target.id : null,
      participation: fused ? 'fused' : 'independent',
      properties: props,
      detailText: member.detail,
      trajectory: makeTrajectoryFromRoute(
        (target.route || []).map(([x, y]) => [x + dLng, y + dLat]),
        target.altitude,
        target.speed,
        target.heading,
        target.businessTime,
        0.88
      ),
      dataOrigin: 'shared',
    }
  })
}

export const toFusionTargetRecord = (sharedTarget) => {
  const enriched = enrichFusionRecord(sharedTarget)
  const members = enriched.memberSources || []
  const primaryAnchor = members.find((m) => m.type === 'radarTrack') || members[0]
  return {
    id: enriched.id,
    name: enriched.name,
    category: enriched.category || 'aircraft',
    rawCategory: '航空器',
    country: enriched.country || '摩洛哥',
    region: enriched.region || '摩洛哥—阿尔及利亚边境空域',
    model: enriched.model,
    probability: enriched.probability,
    confidence: enriched.confidence,
    radarModel: enriched.radarModel || '',
    radarBand: enriched.radarBand || '',
    radarRfMHz: enriched.radarRfMHz ?? null,
    radarPriUs: enriched.radarPriUs ?? null,
    radarMode: enriched.radarMode || '',
    commModel: enriched.commModel || '',
    commBand: enriched.commBand || '',
    confirmedModel: enriched.confirmedModel || '',
    modelConfirmMode: enriched.modelConfirmMode || '',
    inference: enriched.inference,
    osintId: enriched.osintId,
    osintProfile: enriched.osintProfile,
    newlyFused: Boolean(enriched.newlyFused),
    statusTags: enriched.statusTags || [],
    anomalyTags: enriched.anomalyTags || [],
    lng: enriched.lng,
    lat: enriched.lat,
    altitude: enriched.altitude,
    speed: enriched.speed,
    heading: enriched.heading,
    businessTime: enriched.businessTime || '2026-11-27 09:42:15',
    status: enriched.confirmedModel ? 'manual' : enriched.status || 'auto',
    fusionState: enriched.fusionState || 'confirmed',
    trigger: '多源轨迹融合 · 电侦/通侦载荷 + 开源情报库推理',
    anchorId: primaryAnchor?.id || '',
    anchorType: primaryAnchor?.type || 'radarTrack',
    activity: 'active',
    memberIds: members.map((m) => m.id),
    memberSources: members,
    memberTotal: members.length,
    sourceTypes: [...new Set(members.map((m) => m.type))],
    route: enriched.route || [],
    trajectory: makeTrajectoryFromRoute(
      enriched.route,
      enriched.altitude,
      enriched.speed,
      enriched.heading,
      enriched.businessTime,
      enriched.confidence
    ),
    recognition: [
      {
        businessTime: enriched.businessTime || '2026-11-27 09:42:15',
        source: enriched.inference.methodLabel,
        model: enriched.model,
        category: 'aircraft',
        confidence: enriched.confidence,
      },
      ...(enriched.inference.candidates || []).slice(1).map((cand) => ({
        businessTime: enriched.businessTime || '2026-11-27 09:42:15',
        source: '开源情报库次选候选推荐',
        model: cand.model,
        category: 'aircraft',
        confidence: +(cand.probability / 100).toFixed(2),
      })),
    ],
    edits: [],
    remark: `基于 ${[enriched.radarModel, enriched.commModel].filter(Boolean).join(' + ') || '雷情一次航迹'} 检索开源情报库推理推荐`,
    dataOrigin: 'shared',
  }
}

const buildHistory = (sources, targets) => {
  const sourceHistory = []
  const targetHistory = []
  for (const days of [-2, -1]) {
    sourceHistory.push(
      ...structuredClone(sources).map((record) => ({
        ...record,
        businessTime: shiftDay(record.businessTime, days),
        trajectory: (record.trajectory || []).map((point) => ({
          ...point,
          businessTime: shiftDay(point.businessTime, days),
        })),
      }))
    )
    targetHistory.push(
      ...structuredClone(targets).map((record) => ({
        ...record,
        businessTime: shiftDay(record.businessTime, days),
        trajectory: (record.trajectory || []).map((point) => ({
          ...point,
          businessTime: shiftDay(point.businessTime, days),
        })),
        recognition: (record.recognition || []).map((item) => ({
          ...item,
          businessTime: shiftDay(item.businessTime, days),
        })),
      }))
    )
  }
  return { sourceHistory, targetHistory }
}

export const createMockWorldData = () => {
  const sharedTargets = getSharedFusionTargets()
  const targets = sharedTargets.map(toFusionTargetRecord)
  const sources = targets.flatMap((t) => buildSourcesForTarget(t, true))

  // 把尚未被触发融合的演练批次作为当前“待融合独立多源对象”注入多源对象池，
  // 让用户在「多源对象」与「实时态势」能真实看到未融合的雷情/辐射源/通信源如何被轨迹融合！
  const existingTargetIds = new Set(targets.map((t) => t.id))
  for (const scenario of DYNAMIC_FUSION_SCENARIOS) {
    if (existingTargetIds.has(scenario.id)) continue
    const enrichedScenario = enrichFusionRecord({
      ...scenario,
      businessTime: '2026-11-27 09:42:15',
    })
    sources.push(...buildSourcesForTarget(enrichedScenario, false))
  }

  return { sources, targets, ...buildHistory(sources, targets) }
}
