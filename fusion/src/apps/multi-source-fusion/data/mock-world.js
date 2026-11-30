// 统一多源融合数据世界：直接消费四系统共享数据底座 (北非/摩洛哥-阿尔及利亚边境空情)
// 保持与开源情报分析系统 (OSINT)、情报综合分析系统 (Intel)、战场态势分析研判系统 (Situation) 口径完全一致。
import {
  DYNAMIC_FUSION_SCENARIOS,
  enrichFusionTarget,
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

const DEVICE_MAP = {
  radarTrack: '西部边境远程对空监视雷达站 #01',
  radarEmitter: 'ELINT 电子侦察测向站（特莱姆森/贝沙尔）',
  communication: 'COMINT 战术通信侦察站（频谱监测网）',
  adsb: 'ADS-B 1090ES 开源航空接收站',
}

export const buildSourcesForTarget = (target, fused = true) => {
  const offsetMap = {
    radarTrack: [0.008, 0.005],
    radarEmitter: [-0.012, 0.009],
    communication: [0.011, -0.008],
    adsb: [0.002, -0.002],
  }
  return (target.memberSources || []).map((member, index) => {
    const [dLng, dLat] = offsetMap[member.type] || [0.01 * index, 0.006 * index]
    const lng = +(target.lng + dLng).toFixed(5)
    const lat = +(target.lat + dLat).toFixed(5)
    const props = {
      radarTrack: {
        trackNumber: member.id,
        model: fused ? target.model : '待融合判定',
        trackQuality: '稳定跟踪',
        rcs: target.altitude > 6000 ? '3.4 m²' : '1.8 m²',
        threatLevel: target.hasAdsb ? '低' : '高',
      },
      radarEmitter: {
        emitterModel: target.radarModel || '未知辐射源',
        model: target.radarModel || '未知辐射源',
        band: target.radarBand || 'X 波段',
        carrier: target.radarRfMHz ? `${target.radarRfMHz} MHz` : '—',
        workMode: target.radarMode || '搜索',
        threatLevel: /火控|跟踪|压制|干扰/.test(target.radarMode || '') ? '高' : '中',
      },
      communication: {
        commModel: target.commModel || '未知电台',
        model: target.commModel || '未知电台',
        band: target.commBand || 'VHF/UHF',
        signalNote: member.detail,
        threatLevel: target.hasAdsb ? '低' : '中',
      },
      adsb: {
        icaoAddress: target.adsbIcao || member.id,
        flightNumber: target.callsign || member.id,
        aircraftType: target.adsbModel || target.model,
        model: target.adsbModel || target.model,
        protocol: 'ADS-B 1090ES',
        threatLevel: '低',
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
  const enriched = enrichFusionTarget(sharedTarget)
  const members = enriched.memberSources || []
  const adsbMember = members.find((m) => m.type === 'adsb')
  const primaryAnchor = adsbMember || members[0]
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
    hasAdsb: enriched.hasAdsb,
    adsbModel: enriched.adsbModel || '',
    adsbIcao: enriched.adsbIcao || '',
    callsign: enriched.callsign || '',
    radarModel: enriched.radarModel || '',
    radarBand: enriched.radarBand || '',
    radarRfMHz: enriched.radarRfMHz ?? null,
    radarMode: enriched.radarMode || '',
    commModel: enriched.commModel || '',
    commBand: enriched.commBand || '',
    confirmedModel: enriched.confirmedModel || '',
    inference: enriched.inference,
    osintId: enriched.osintId,
    osintProfile: enriched.osintProfile,
    newlyFused: Boolean(enriched.newlyFused),
    adsbDropped: Boolean(enriched.adsbDropped),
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
    trigger: enriched.hasAdsb ? 'ADS-B 轨迹融合锁定' : '无ADS-B · 电侦/通侦载荷 + 开源情报库推理',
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
    remark: enriched.hasAdsb
      ? '轨迹与 ADS-B 1090ES 关联成功，直接锁定型号'
      : `无 ADS-B 广播，基于 ${[enriched.radarModel, enriched.commModel].filter(Boolean).join(' + ')} 检索开源情报库推理推荐`,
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
  const sources = sharedTargets.flatMap((t) => buildSourcesForTarget(t, true))

  // 把尚未被触发融合的演练批次作为当前“待融合独立多源对象”注入多源对象池，
  // 让用户在「多源对象」与「实时态势」能真实看到未融合的雷情/辐射源/通信源如何被轨迹融合！
  const existingTargetIds = new Set(targets.map((t) => t.id))
  for (const scenario of DYNAMIC_FUSION_SCENARIOS) {
    if (existingTargetIds.has(scenario.id)) continue
    const enrichedScenario = enrichFusionTarget({
      ...scenario,
      businessTime: '2026-11-27 09:42:15',
    })
    sources.push(...buildSourcesForTarget(enrichedScenario, false))
  }

  return { sources, targets, ...buildHistory(sources, targets) }
}
