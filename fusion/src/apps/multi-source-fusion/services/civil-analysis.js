// 民航监视交叉校验分析引擎
//
// 三套分析共用同一份场景观测(aircraft / emitters / radarTracks),彼此结论自洽:
//   · 异常分析 —— 单源内部一致性:辐射源特征是否符合其自称身份(民航 or 非民航)
//   · 差异分析 —— 多源目标数比对:ADS-B / 雷达航迹 / 辐射源 三方的目标集合差集
//   · 意图分析 —— 依据机型、高度剖面、航向、辐射源特征的规则库推断
//
// 设计要点:
//   1. 全部规则可解释——每条结论都带"依据"列表,前端可直接展示推理链。
//   2. 阈值集中在 THRESHOLDS,便于调参与评审。
//   3. 异常结论会驱动差异与意图(如辐射源异常 → 该目标意图判为"疑似伪装")。

import {
  aircraft,
  emitters,
  radarTracks,
  airRoutes,
  restrictedAreas,
  emitterCoverageRadiusKm,
  civilRadarProfile,
  militaryRadarProfile,
  scenarioTime,
} from '../data/civil-scenario.js'

// ---- 判定阈值 ---------------------------------------------------------------
export const THRESHOLDS = {
  // 位置一致:雷达航迹与 ADS-B 报告位置差(米)在此范围内视为同一目标
  positionMatch: 3000,
  // 高度一致(米)
  altitudeMatch: 500,
  // 速度一致(km/h)
  speedMatch: 80,
  // 航向一致(度)
  headingMatch: 15,
  // ADS-B 广播中断判定(秒)
  adsbTimeoutSeconds: 180,
  // 偏离申报航路判定(km):超过管制容许的横向容差
  routeDeviationKm: 30,
}

const EARTH_RADIUS = 6371000
const toRad = (deg) => (deg * Math.PI) / 180

export const distanceMeters = (a, b) => {
  if (!a || !b || a.lng == null || b.lng == null) return null
  const latRad = toRad((a.lat + b.lat) / 2)
  const dx = toRad(b.lng - a.lng) * EARTH_RADIUS * Math.cos(latRad)
  const dy = toRad(b.lat - a.lat) * EARTH_RADIUS
  return Math.sqrt(dx * dx + dy * dy)
}

export const headingDelta = (a, b) => {
  if (a == null || b == null) return null
  return Math.abs(((a - b + 540) % 360) - 180)
}

const inRange = (value, range) => value >= range.min && value <= range.max
const fmt = (value, digits = 0) => (value == null ? '—' : Number(value).toFixed(digits))

// ---- 辐射源特征判定 ---------------------------------------------------------
// 判断一个辐射源是否符合"民航二次雷达"特征。返回逐项检查结果,便于展示依据。
export const judgeEmitterNature = (emitter) => {
  const rfCenter = (emitter.rfMHz[0] + emitter.rfMHz[1]) / 2
  const rfCivil = inRange(rfCenter, civilRadarProfile.rfMHz)
  const rfMilitary = inRange(rfCenter, militaryRadarProfile.rfMHz)
  const priCenter = (emitter.priUs[0] + emitter.priUs[1]) / 2
  const priCivil = inRange(priCenter, civilRadarProfile.priUs)
  const beamCivil =
    emitter.beamWidthDeg == null
      ? true
      : inRange(emitter.beamWidthDeg, civilRadarProfile.beamWidthDeg)

  // 有任一项落在军用特征区间,即可疑
  const milRf = inRange(rfCenter, militaryRadarProfile.rfMHz)
  const milPri = inRange(priCenter, militaryRadarProfile.priUs)

  const checks = [
    {
      key: 'rf',
      label: '射频',
      observed: `${fmt(rfCenter)} MHz`,
      expected: `${civilRadarProfile.rfMHz.min}~${civilRadarProfile.rfMHz.max} MHz`,
      pass: rfCivil,
    },
    {
      key: 'pri',
      label: '重频(PRI)',
      observed: `${fmt(priCenter, 2)} μs`,
      expected: `${civilRadarProfile.priUs.min}~${civilRadarProfile.priUs.max} μs`,
      pass: priCivil,
    },
    {
      key: 'beam',
      label: '波束宽度',
      observed: emitter.beamWidthDeg == null ? '—' : `${fmt(emitter.beamWidthDeg, 1)}°`,
      expected: `${civilRadarProfile.beamWidthDeg.min}~${civilRadarProfile.beamWidthDeg.max}°`,
      pass: beamCivil,
    },
  ]

  const failed = checks.filter((item) => !item.pass)
  // 置信度:不符合项越多、且明确落在军用区间,置信度越高
  let confidence = 0
  if (!rfCivil) confidence += milRf ? 0.45 : 0.28
  if (!priCivil) confidence += milPri ? 0.35 : 0.2
  if (!beamCivil) confidence += 0.12
  confidence = Math.min(0.98, confidence)

  return {
    isCivil: failed.length === 0,
    checks,
    failedCount: failed.length,
    confidence: +confidence.toFixed(2),
    // 若判定非民航,给出推测类型
    suspectedType: failed.length === 0 ? '民航二次雷达' : emitter.radarType || '非民航雷达',
  }
}

// ---- 异常分析 ---------------------------------------------------------------
// 基于单源一致性:辐射源自称归属某民航目标,但其射频/重频特征不符合民航。
// 输出事件列表,每条带 type / level / value / 依据 / 关联目标。
export const analyzeAnomalies = () => {
  const list = []

  // (1) 辐射源特征与身份不符 —— 核心场景
  for (const emitter of emitters) {
    const judge = judgeEmitterNature(emitter)
    const linked = aircraft.find((item) => item.id === emitter.linkedTrack)
    if (judge.isCivil) continue

    // 未关联任何 ADS-B 目标的非民航辐射源,分两种情况:
    //   · 机载(高度 > 0):说明"出现了不该出现的辐射源",单列为机载火控开机;
    //   · 地面(高度 = 0):那是地面台站,"身份不符民航"无从谈起,不判(EM-05 走差异分析)。
    if (!linked && emitter.linkedTrack) {
      if (emitter.altitude <= 0) continue
      list.push({
        id: `${emitter.id}-airborneFireControl`,
        type: 'airborneFireControl',
        level: 'high',
        targetId: emitter.linkedTrack,
        targetName: emitter.linkedTrack,
        emitterId: emitter.id,
        value: emitter.rfMHz[0],
        unit: 'MHz',
        title: '机载火控雷达开机',
        detail: `辐射源 ${emitter.id} 位于高度 ${emitter.altitude} m、随平台移动,射频 ${fmt(emitter.rfMHz[0])} MHz、重频 ${fmt(emitter.priUs[0], 2)} μs,判定为 ${judge.suspectedType}`,
        evidence: judge.checks.map((item) => ({
          key: item.key,
          label: item.label,
          observed: item.observed,
          expected: item.expected,
          pass: item.pass,
        })),
        confidence: judge.confidence,
        time: emitter.businessTime,
      })
      continue
    }

    list.push({
      id: `${emitter.id}-emitterMismatch`,
      type: 'emitterMismatch',
      level: 'high',
      targetId: linked?.id ?? emitter.id,
      targetName: linked?.name ?? emitter.name,
      emitterId: emitter.id,
      value: emitter.rfMHz[0],
      unit: 'MHz',
      title: '辐射源特征不符民航',
      detail: `辐射源 ${emitter.id} 射频 ${fmt(emitter.rfMHz[0])} MHz、重频 ${fmt(emitter.priUs[0], 2)} μs,不符合民航二次雷达特征,实测为 ${judge.suspectedType}`,
      evidence: judge.checks.map((item) => ({
        key: item.key,
        label: item.label,
        observed: item.observed,
        expected: item.expected,
        pass: item.pass,
      })),
      confidence: judge.confidence,
      time: emitter.businessTime,
    })
  }

  // (2) ADS-B 广播中断 —— 单源链路异常
  for (const plane of aircraft) {
    if (plane.adsbValid !== false) continue
    list.push({
      id: `${plane.id}-adsbLost`,
      type: 'adsbLost',
      level: 'medium',
      targetId: plane.id,
      targetName: plane.name,
      value: plane.lastSeen ? 360 : 0,
      unit: 's',
      title: 'ADS-B 广播中断',
      detail: `目标 ${plane.name} 自 ${plane.lastSeen} 起未收到 ADS-B 广播,已超过 ${THRESHOLDS.adsbTimeoutSeconds}s 无更新`,
      evidence: [
        { key: 'lastSeen', label: '最后广播', observed: plane.lastSeen, expected: '持续更新', pass: false },
        { key: 'timeout', label: '中断时长', observed: '> 180 s', expected: '≤ 180 s', pass: false },
      ],
      confidence: 0.95,
      time: plane.lastSeen || scenarioTime,
    })
  }

  // (3) 高度剖面异常 —— 民航巡航高度通常 6000~12000m,黑目标仅 3200m
  for (const track of radarTracks) {
    if (track.altitude == null) continue
    if (track.altitude < 4500) {
      const plane = aircraft.find((item) => item.id === track.trackId)
      list.push({
        id: `${track.id}-altitudeProfile`,
        type: 'altitudeProfile',
        level: 'medium',
        targetId: plane?.id ?? track.id,
        targetName: plane?.name ?? track.id,
        value: track.altitude,
        unit: 'm',
        title: '高度剖面偏离民航常规',
        detail: `雷达航迹 ${track.id} 高度 ${track.altitude} m,低于民航巡航高度下限 4500 m`,
        evidence: [
          { key: 'alt', label: '实测高度', observed: `${track.altitude} m`, expected: '4500~12500 m', pass: false },
        ],
        confidence: 0.72,
        time: scenarioTime,
      })
    }
  }

  // (3b) 速度剖面偏离 —— 与高度剖面同源,都是从意图轴迁来的"观测异常"。
  // 巡航层却以远低于巡航带的速度平飞(如 6600 m / 380 km/h),无法用任何
  // 飞行阶段解释;这类目标在意图轴上的结论就是「未判定」,异常在这里留档。
  // 必须先排除有阶段解释的目标:盘旋等待(470 km/h)和进离场(520 km/h)本来就慢,
  // 拿裸阈值去比会把正常机动全判成异常 —— 这也是异常分析要与状态轴对齐的原因。
  for (const plane of aircraft) {
    if (plane.altitude == null || plane.speed == null) continue
    if (plane.altitude < CRUISE_ENVELOPE.altMin) continue
    if (!['cruise', 'unclassified'].includes(flightPhaseOf(plane))) continue
    if (plane.speed >= CRUISE_ENVELOPE.speedMin && plane.speed <= CRUISE_ENVELOPE.speedMax) continue
    list.push({
      id: `${plane.id}-speedProfile`,
      type: 'speedProfile',
      level: 'medium',
      targetId: plane.id,
      targetName: plane.name,
      value: plane.speed,
      unit: 'km/h',
      title: '速度剖面偏离民航常规',
      detail: `目标 ${plane.name} 在 ${plane.altitude} m 巡航层速度仅 ${plane.speed} km/h,低于民航巡航速度下限 ${CRUISE_ENVELOPE.speedMin} km/h`,
      evidence: [
        {
          key: 'speed',
          label: '实测速度',
          observed: `${plane.speed} km/h`,
          expected: `${CRUISE_ENVELOPE.speedMin}~${CRUISE_ENVELOPE.speedMax} km/h`,
          pass: false,
        },
      ],
      confidence: 0.74,
      time: scenarioTime,
    })
  }

  // (4) 偏离申报航路 —— 从意图分析迁回异常分析。
  // 这是"目标实际位置与申报航线不符",属于单源数据一致性,不是意图:
  // 黑目标从未申报航路,不参与本项判定(否则所有无身份目标都会被判"偏离航路")。
  for (const plane of aircraft) {
    const inRoute = airRoutes.some((route) => pointInPolygon(plane.lng, plane.lat, route.points))
    if (inRoute) continue
    const deviation = routeDeviationKm(plane.lng, plane.lat, inRoute)
    if (deviation <= THRESHOLDS.routeDeviationKm) continue
    list.push({
      id: `${plane.id}-routeDeviation`,
      type: 'routeDeviation',
      level: 'medium',
      targetId: plane.id,
      targetName: plane.name,
      value: deviation,
      unit: 'km',
      title: '偏离申报航路',
      detail: `目标 ${plane.name} 到 ${airRoutes[0]?.id || '申报'} 航路走廊边界 ${deviation} km,超过 ${THRESHOLDS.routeDeviationKm} km 容许范围`,
      evidence: [
        {
          key: 'deviation',
          label: '航路偏离',
          observed: `${deviation} km`,
          expected: `≤ ${THRESHOLDS.routeDeviationKm} km`,
          pass: false,
        },
        {
          key: 'position',
          label: '实测位置',
          observed: `${fmt(plane.lng, 2)}°, ${fmt(plane.lat, 2)}°`,
          expected: '走廊范围内',
          pass: false,
        },
      ],
      confidence: 0.88,
      time: scenarioTime,
    })
  }

  // (5) 航向突变 —— 相邻航迹点航向变化过大(用轨迹序列计算)
  for (const plane of aircraft) {
    const points = plane.trajectory || []
    if (points.length < 2) continue
    const delta = headingDelta(points.at(-1).heading, points.at(-2).heading)
    if (delta != null && delta > 25) {
      list.push({
        id: `${plane.id}-headingJump`,
        type: 'headingJump',
        level: 'high',
        targetId: plane.id,
        targetName: plane.name,
        value: +delta.toFixed(1),
        unit: '°',
        title: '航向突变',
        detail: `目标 ${plane.name} 相邻轨迹点航向变化 ${delta.toFixed(1)}°,超过 25° 阈值`,
        evidence: [
          { key: 'heading', label: '航向变化', observed: `${delta.toFixed(1)}°`, expected: '≤ 25°', pass: false },
        ],
        confidence: 0.85,
        time: points.at(-1).businessTime || scenarioTime,
      })
    }
  }

  // 汇总:高危优先
  const levelOrder = { high: 0, medium: 1, low: 2 }
  list.sort((a, b) => (levelOrder[a.level] ?? 9) - (levelOrder[b.level] ?? 9))
  return list
}

// ---- 差异分析 ---------------------------------------------------------------
// 核心:比对三方目标集合,找出"多出的目标"与"缺失的目标"。
//   雷达航迹有、ADS-B 无 → 黑目标(多余)
//   ADS-B 有、雷达航迹无 → 漏探(缺失)
//   辐射源有、民航无       → 不明辐射源
export const analyzeDiscrepancies = () => {
  // ADS-B 侧:只统计广播有效的目标
  const adsbTargets = aircraft.filter((item) => item.adsbValid !== false)
  const adsbIds = new Set(adsbTargets.map((item) => item.id))

  const results = []

  // (1) 雷达航迹逐条与 ADS-B 匹配
  for (const track of radarTracks) {
    // 先按显式关联关系匹配:雷达航迹已标注所属目标时,即便该目标 ADS-B
    // 广播中断(不在 adsbTargets 内),它仍是同一目标,不能判为黑目标 ——
    // 否则一次广播中断会同时产生「ADS-B 中断」与「黑目标」两条互相矛盾的结论。
    const linkedPlane = track.trackId
      ? aircraft.find((item) => item.id === track.trackId)
      : null

    const candidates = adsbTargets
      .map((plane) => ({ plane, distance: distanceMeters(track, plane) }))
      .filter((item) => item.distance != null)
      .sort((a, b) => a.distance - b.distance)

    const nearest = candidates[0]
    const positionMatched =
      nearest &&
      nearest.distance <= THRESHOLDS.positionMatch &&
      (track.altitude == null ||
        nearest.plane.altitude == null ||
        Math.abs(track.altitude - nearest.plane.altitude) <= THRESHOLDS.altitudeMatch)

    // 有显式关联但 ADS-B 缺失:只记录"仅雷达可见",不重复计为黑目标
    if (linkedPlane && linkedPlane.adsbValid === false) {
      results.push({
        id: `${track.id}-radarOnly`,
        kind: 'radarOnly',
        level: 'medium',
        trackId: track.id,
        targetId: linkedPlane.id,
        targetName: linkedPlane.name,
        title: '仅雷达可见(ADS-B 已中断)',
        detail: `雷达航迹 ${track.id} 仍跟踪目标 ${linkedPlane.name},但该目标 ADS-B 广播已于 ${linkedPlane.lastSeen} 中断`,
        position: { lng: track.lng, lat: track.lat },
        observed: {
          lng: track.lng,
          lat: track.lat,
          altitude: track.altitude,
          speed: track.speed,
          heading: track.heading,
        },
        confidence: 0.9,
        recommendation: '以雷达航迹为准持续跟踪,同时排查 ADS-B 收发链路',
      })
      continue
    }

    const matched = positionMatched

    if (!matched) {
      // 黑目标:雷达有、ADS-B 无
      results.push({
        id: `${track.id}-ghost`,
        kind: 'ghost',
        level: 'high',
        trackId: track.id,
        targetId: null,
        targetName: track.id,
        title: '黑目标(雷达有 / ADS-B 无)',
        detail: `雷达航迹 ${track.id} 在 ADS-B 侧无对应目标,位置 (${fmt(track.lng, 2)}°, ${fmt(track.lat, 2)}°),高度 ${track.altitude} m`,
        position: { lng: track.lng, lat: track.lat },
        observed: {
          lng: track.lng,
          lat: track.lat,
          altitude: track.altitude,
          speed: track.speed,
          heading: track.heading,
        },
        // 与最近 ADS-B 目标的距离,用于说明"确实没有匹配"
        nearestDistance: nearest?.distance ? Math.round(nearest.distance) : null,
        confidence: 0.93,
        recommendation: '重点核查:该目标无广播身份,建议雷达持续跟踪并派机查证',
      })
      continue
    }

    // 匹配成功 → 比对各项观测差异
    const plane = nearest.plane
    const deltas = []
    if (nearest.distance > THRESHOLDS.positionMatch * 0.5)
      deltas.push({
        key: 'position',
        label: '位置',
        value: Math.round(nearest.distance),
        unit: 'm',
        threshold: THRESHOLDS.positionMatch,
        exceeded: nearest.distance > THRESHOLDS.positionMatch,
      })
    if (track.altitude != null && plane.altitude != null) {
      const da = Math.abs(track.altitude - plane.altitude)
      deltas.push({
        key: 'altitude',
        label: '高度',
        value: da,
        unit: 'm',
        threshold: THRESHOLDS.altitudeMatch,
        exceeded: da > THRESHOLDS.altitudeMatch,
      })
    }
    if (track.speed != null && plane.speed != null) {
      const ds = Math.abs(track.speed - plane.speed)
      deltas.push({
        key: 'speed',
        label: '速度',
        value: Math.round(ds),
        unit: 'km/h',
        threshold: THRESHOLDS.speedMatch,
        exceeded: ds > THRESHOLDS.speedMatch,
      })
    }
    if (track.heading != null && plane.heading != null) {
      const dh = headingDelta(track.heading, plane.heading)
      deltas.push({
        key: 'heading',
        label: '航向',
        value: +(dh ?? 0).toFixed(1),
        unit: '°',
        threshold: THRESHOLDS.headingMatch,
        exceeded: (dh ?? 0) > THRESHOLDS.headingMatch,
      })
    }

    const exceeded = deltas.filter((item) => item.exceeded)
    if (exceeded.length) {
      results.push({
        id: `${track.id}-deviation`,
        kind: 'deviation',
        level: exceeded.length >= 2 ? 'high' : 'medium',
        trackId: track.id,
        targetId: plane.id,
        targetName: plane.name,
        title: '观测偏差超阈值',
        detail: `雷达航迹 ${track.id} 与 ADS-B 目标 ${plane.name} 匹配,但 ${exceeded.map((item) => item.label).join('、')} 超出容许范围`,
        position: { lng: track.lng, lat: track.lat },
        observed: {
          lng: track.lng,
          lat: track.lat,
          altitude: track.altitude,
          speed: track.speed,
          heading: track.heading,
        },
        deltas,
        exceededCount: exceeded.length,
        confidence: 0.7,
        recommendation: '核对雷达标校与 ADS-B 数据时延',
      })
    }
  }

  // (2) ADS-B 有、雷达航迹无 → 漏探
  const trackedIds = new Set(radarTracks.map((track) => track.trackId).filter(Boolean))
  for (const plane of adsbTargets) {
    if (trackedIds.has(plane.id)) continue
    results.push({
      id: `${plane.id}-missing`,
      kind: 'missing',
      level: 'medium',
      trackId: null,
      targetId: plane.id,
      targetName: plane.name,
      title: '漏探(ADS-B 有 / 雷达无)',
      detail: `ADS-B 目标 ${plane.name} 未被任何雷达航迹覆盖`,
      position: { lng: plane.lng, lat: plane.lat },
      observed: { lng: plane.lng, lat: plane.lat, altitude: plane.altitude, speed: plane.speed, heading: plane.heading },
      confidence: 0.68,
      recommendation: '检查雷达覆盖与低空盲区',
    })
  }

  // (3) 辐射源有、无对应民航目标 → 不明辐射源
  for (const emitter of emitters) {
    if (emitter.linkedTrack) continue
    const judge = judgeEmitterNature(emitter)
    results.push({
      id: `${emitter.id}-orphan`,
      kind: 'orphanEmitter',
      level: 'medium',
      trackId: null,
      targetId: null,
      targetName: emitter.id,
      emitterId: emitter.id,
      title: '不明辐射源(无对应民航目标)',
      detail: `辐射源 ${emitter.id}(${emitter.radarType})未关联任何 ADS-B 目标`,
      position: { lng: emitter.lng, lat: emitter.lat },
      observed: { lng: emitter.lng, lat: emitter.lat, altitude: emitter.altitude },
      emitterNature: judge,
      confidence: 0.66,
      recommendation: '比对该辐射源历史出现位置,判断是否为固定台站',
    })
  }

  // (4) 身份三源比对 —— 呼号 / ICAO 24 位地址 / 登记运营人互相矛盾。
  // 这是"源与源的差异",不是意图结论:目标"是不是它自称的那架飞机"和
  // "它想干什么"是两个问题。旧版把它当"疑似伪装"塞进意图轴,
  // 结果同一个事实在页面里说两遍,还把火控雷达照射错误地算成伪装证据。
  for (const plane of adsbTargets) {
    const identity = checkIdentityConsistency(plane)
    if (!identity.available || !identity.suspected) continue
    const failed = identity.checks.filter((item) => !item.pass)
    const track = radarTracks.find((item) => item.trackId === plane.id)
    results.push({
      id: `${plane.id}-identityConflict`,
      kind: 'identityConflict',
      level: 'high',
      trackId: track?.id || null,
      targetId: plane.id,
      targetName: plane.name,
      title: '身份三源不一致',
      detail: `目标自称 ${plane.callsign}(${plane.airline}),但 ${failed
        .map((item) => `${item.label} ${item.observed}`)
        .join('、')},与登记资料矛盾`,
      position: { lng: plane.lng, lat: plane.lat },
      observed: {
        lng: plane.lng,
        lat: plane.lat,
        altitude: plane.altitude,
        speed: plane.speed,
        heading: plane.heading,
      },
      identityChecks: identity.checks,
      confidence: +(0.8 + 0.06 * identity.failedCount).toFixed(2),
      recommendation: '核查 ICAO 24 位地址来源,移交身份识别与空管核实',
    })
  }

  return results
}

// ---- 意图分析:四轴判定 -----------------------------------------------------
//
// 核心原则:一个字段只回答一个问题。
//   · 身份轴(identity):它是谁 —— 民航 / 军航 / 冒用民航身份 / 无广播身份。
//     依据是呼号、ICAO 24 位地址、运营人三源交叉;判不出来就说判不出来。
//   · 状态轴(phase):它在怎么飞 —— 巡航 / 进离场 / 盘旋等待 / 低空 / 超低空。
//     纯观测,不打分,不做推断。
//   · 意图轴(intent):它想干什么 —— 抵近侦察 / 空域侵入 / 突击准备 / 无害通过。
//     只对"行为可解释为军事目的"的目标下结论,证据不足即未判定。
//   · 威胁轴(threat):我要不要处置 —— 由意图严重度与态势威胁取并集。
//
// 为什么不再用「5 大类 10 标签」:旧版把飞行阶段(进离场/盘旋)、观测异常
// (航路偏离/剖面异常/通信失联)、身份属性(疑似伪装)都当成"意图"。
// 这三类东西异常分析和差异分析本来就在判,而且阈值更细 —— 同一目标会在
// 两个页面拿到不同置信度。现在它们各回各家,意图只留 4 类 + 未判定。
//
// 民航目标的"意图"不是推断出来的:身份可验证、空间合规、剖面可解释,
// 结论就是「无害通过」;三项里任何一项不成立,都不该硬给一个意图结论。

// 意图标签:结论展示与分布统计用(4 类 + 未判定)
// severity 是该意图的固有严重度,用于与态势威胁(threats)取并集
export const INTENT_LABELS = {
  reconnaissance: { label: 'multiSourceFusion.civil.intentTypes.reconnaissance', color: '#f39c3d', severity: 'high' },
  intrusion: { label: 'multiSourceFusion.civil.intentTypes.intrusion', color: '#ff5c5c', severity: 'urgent' },
  strikePrep: { label: 'multiSourceFusion.civil.intentTypes.strikePrep', color: '#ef7777', severity: 'urgent' },
  innocentPassage: { label: 'multiSourceFusion.civil.intentTypes.innocentPassage', color: '#17c7bb', severity: 'low' },
  undetermined: { label: 'multiSourceFusion.civil.intentTypes.undetermined', color: '#9ba8b8', severity: 'attention' },
}

// 身份轴:答"它是谁",不参与意图打分
export const IDENTITY_KINDS = {
  civil: { label: 'multiSourceFusion.civil.identityKinds.civil', color: '#17c7bb' },
  military: { label: 'multiSourceFusion.civil.identityKinds.military', color: '#5b9bf7' },
  suspect: { label: 'multiSourceFusion.civil.identityKinds.suspect', color: '#ef7777' },
  unknown: { label: 'multiSourceFusion.civil.identityKinds.unknown', color: '#9ba8b8' },
}

// 状态轴:答"它在怎么飞",纯观测
export const FLIGHT_PHASES = {
  cruise: { label: 'multiSourceFusion.civil.flightPhases.cruise', color: '#17c7bb' },
  terminal: { label: 'multiSourceFusion.civil.flightPhases.terminal', color: '#5b9bf7' },
  holding: { label: 'multiSourceFusion.civil.flightPhases.holding', color: '#aa87f5' },
  lowLevel: { label: 'multiSourceFusion.civil.flightPhases.lowLevel', color: '#e6b01d' },
  veryLow: { label: 'multiSourceFusion.civil.flightPhases.veryLow', color: '#f39c3d' },
  unclassified: { label: 'multiSourceFusion.civil.flightPhases.unclassified', color: '#9ba8b8' },
}

// 状态轴的中文短语:规则说明与证据里用纯文本,不掺 i18n key
const PHASE_TEXT = {
  cruise: '巡航',
  terminal: '进离场爬降',
  holding: '盘旋等待',
  lowLevel: '低空活动',
  veryLow: '超低空',
  unclassified: '阶段无法归类',
}

// 威胁等级:排序、染色、告警推送共用
export const THREAT_LEVELS = {
  none: { label: 'multiSourceFusion.civil.threats.none', order: 4, color: '#9ba8b8' },
  low: { label: 'multiSourceFusion.civil.threats.low', order: 3, color: '#17c7bb' },
  attention: { label: 'multiSourceFusion.civil.threats.attention', order: 2, color: '#e6b01d' },
  high: { label: 'multiSourceFusion.civil.threats.high', order: 1, color: '#ef7777' },
  urgent: { label: 'multiSourceFusion.civil.threats.urgent', order: 0, color: '#ff5c5c' },
}

// 民航运行包线(简化)。剖面异常判定用它,而不是到处写死 4500。
// 下限取 6000 m:短程航线(如 A320 执飞的 1 小时航段)巡航高度常在 6600~7200 m,
// 把下限压到 7000 会把正常巡航误判成"阶段无法归类"。
const CRUISE_ENVELOPE = { altMin: 6000, altMax: 12500, speedMin: 600, speedMax: 950 }
const TERMINAL_ALT = 6000 // 终端区(进离场)高度上限
const CLIMB_RATE = 6 // m/s,超过视为明确爬升/下降
const BORDER_LNG = -1.0 // 摩洛哥(<) / 阿尔及利亚(>)

// 航司登记资料:呼号前缀 → 运营人 + ICAO 24 位地址号段。
// 用于身份自洽性校验(呼号 vs 地址 vs 航司),不再拿地面辐射源反推"目标伪装"。
const AIRLINE_REGISTRY = {
  RAM: { airline: '摩洛哥皇家航空', icaoRange: [0x020000, 0x027fff] },
  DAH: { airline: '阿尔及利亚航空', icaoRange: [0x0a0000, 0x0a7fff] },
  AFR: { airline: '法国航空', icaoRange: [0x380000, 0x3bffff] },
  IBE: { airline: '伊比利亚航空', icaoRange: [0x340000, 0x37ffff] },
  TK: { airline: '土耳其航空', icaoRange: [0x4b8000, 0x4bffff] },
  THY: { airline: '土耳其航空', icaoRange: [0x4b8000, 0x4bffff] },
}

// 军方登记资料:呼号前缀 → 所属军种 + 国家号段。
// 军机与民航共用国家号段(摩洛哥 020000~027FFF),所以"地址落在本国号段内"
// 对军机同样是有效的自洽性检验 —— 只是可对照的对象从航司换成军种。
const MILITARY_REGISTRY = {
  RMAF: { airline: '摩洛哥皇家空军', icaoRange: [0x020000, 0x027fff] },
  AAF: { airline: '阿尔及利亚空军', icaoRange: [0x0a0000, 0x0a7fff] },
}

// 判定点是否在航路多边形内(射线法)
const pointInPolygon = (lng, lat, polygon) => {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

const clamp01 = (value) => Math.max(0, Math.min(1, value))

// 单条证据:label 用于 UI,observed/expected 让人能复核判定
const evidence = (label, observed, expected, pass) => ({ label, observed, expected, pass })

// 轨迹统计:累计转弯角度(度)与高度跨度(米)
const computeTurnStats = (points = []) => {
  let totalTurn = 0
  for (let i = 1; i < points.length; i++) {
    const delta = headingDelta(points[i].heading, points[i - 1].heading)
    if (delta != null) totalTurn += delta
  }
  const altitudes = points.map((p) => p.altitude).filter((v) => v != null)
  const altSpan = altitudes.length ? Math.max(...altitudes) - Math.min(...altitudes) : 0
  return { totalTurn: Math.round(totalTurn), altSpan: Math.round(altSpan), points: points.length }
}

// 身份自洽性:呼号前缀 / ICAO 24 位地址 / 登记运营人 三者互相印证。
// 军机走 MILITARY_REGISTRY,民航走 AIRLINE_REGISTRY —— 同一套检验,不同对照表。
export const checkIdentityConsistency = (plane) => {
  const callsign = (plane.callsign || '').toUpperCase()
  const prefix3 = callsign.slice(0, 3)
  const prefix2 = callsign.slice(0, 2)
  const prefix4 = callsign.slice(0, 4)
  const table = plane.military ? MILITARY_REGISTRY : AIRLINE_REGISTRY
  // 先按 4 字符匹配(RMAF / THY 这类),再退回 3 / 2 字符 —— 否则 RMAF214
  // 会被切成 RMA,查不到军种登记,白白把可验证的军机判成不明目标。
  const registry = table[prefix4] || table[prefix3] || table[prefix2] || null
  const icaoNum = plane.icao ? parseInt(plane.icao, 16) : null
  const inRange =
    registry && icaoNum != null
      ? icaoNum >= registry.icaoRange[0] && icaoNum <= registry.icaoRange[1]
      : null

  const checks = [
    evidence(
      '呼号前缀可识别',
      callsign || '无呼号',
      plane.military ? 'RMAF / AAF 等军种前缀' : 'RAM / DAH / AFR / IBE / TK 等已知承运人前缀',
      Boolean(registry)
    ),
    evidence(
      'ICAO 地址与呼号国别',
      plane.icao ? `${plane.icao}(${inRange ? '号段吻合' : '号段不符'})` : '—',
      registry ? '落在自称运营人所属国号段内' : '—',
      inRange === true
    ),
    evidence(
      '运营人与呼号一致',
      plane.airline || '—',
      registry?.airline || '—',
      Boolean(registry) && plane.airline === registry.airline
    ),
  ]
  const failed = checks.filter((item) => !item.pass)
  return {
    available: Boolean(registry) && icaoNum != null,
    checks,
    failedCount: failed.length,
    suspected: failed.length > 0,
  }
}

// 规则库:只判"它想干什么"。
// 每条规则返回 { score(0~1), reason, evidence[] };返回 null 表示该目标不适用本条。
// 适用条件是硬门槛 —— 不适用的规则完全不参与比较,而不是返回一个低分。
// 否则"没命中任何意图"会被当成"某种意图证据不足",语义就混了。
export const INTENT_RULES = [
  {
    id: 'R1',
    intent: 'reconnaissance',
    dimension: 'behavior',
    name: '抵近侦察(身份不可信 + 贴近边境 / 偏离申报航路)',
    evaluate: (ctx) => {
      // 身份可验证的民航没有"侦察"这一说,直接不适用
      if (['civil', 'military'].includes(ctx.identityKind)) return null
      // 与状态轴共用同一套包线,避免页面上出现两个"巡航层"标准
      const lowProfile = ctx.altitude != null && ctx.altitude < CRUISE_ENVELOPE.altMin
      const offRoute = ctx.routeDeviation > 30
      // 高度在巡航层、又老老实实飞在申报航路上,缺乏侦察的行为依据
      if (!lowProfile && !offRoute) return null

      const nearBorder = ctx.borderDistanceKm <= 100
      const trusted = ['civil', 'military'].includes(ctx.identityKind)
      // 证据写成"侦察迹象是否成立",而不是"是否合规":
      // 侦察类规则的"符合"应当表示该迹象出现,与 R2/R4 的合规语义分开看。
      // 页面表头统一用「判据」,避免同一列在两类规则里正反读。
      const checks = [
        evidence(
          '身份不可验证',
          ctx.hasIdentity ? `三源冲突 ${ctx.identity.failedCount} 项` : '无任何广播身份',
          '无身份 或 三源冲突',
          !trusted
        ),
        evidence('边境贴合', `${ctx.borderDistanceKm} km`, '≤ 100 km', nearBorder),
        evidence('航路偏离', ctx.inRoute ? '走廊内' : `${ctx.routeDeviation} km`, '> 30 km', offRoute),
        evidence(
          '低空 / 中空活动',
          `${ctx.altitude} m`,
          `< ${CRUISE_ENVELOPE.altMin} m`,
          lowProfile
        ),
      ]
      // 边境贴合度做成连续量:同样"贴边境"的两个目标不会并列同分
      const borderFactor = Math.max(0, 1 - ctx.borderDistanceKm / 100)
      const score =
        0.42 +
        (ctx.hasIdentity ? 0.13 : 0.16) +
        (lowProfile ? 0.14 : 0) +
        (nearBorder ? 0.1 : 0) +
        (ctx.inRoute ? 0 : 0.08) +
        0.04 * borderFactor
      return {
        // 上限 0.92:侦察是行为推断,不能盖过"已闯入管制空域""火控已开机"
        // 这类硬事实(R2 0.96 / R3 0.97),否则同一目标的行为会被推断结论顶掉。
        score: +Math.min(0.92, score).toFixed(3),
        reason: `${ctx.hasIdentity ? '冒用民航身份' : '无任何广播身份'}、距边境 ${ctx.borderDistanceKm} km、${
          ctx.inRoute ? '沿申报航路' : `偏离申报航路 ${ctx.routeDeviation} km`
        }、${ctx.altitude} m ${
          ctx.altitude < 4500 ? '低空' : ctx.altitude < CRUISE_ENVELOPE.altMin ? '中空' : '巡航层'
        }活动`,
        evidence: checks,
      }
    },
  },
  {
    id: 'R2',
    intent: 'intrusion',
    dimension: 'spatial',
    name: '空域侵入(进入管制空域)',
    evaluate: (ctx) => {
      if (!ctx.restrictedArea) return null
      const checks = [
        evidence('空域状态', `位于 ${ctx.restrictedArea.name}`, '管制区外', false),
        evidence(
          '身份可信度',
          ctx.hasIdentity ? (ctx.identityKind === 'suspect' ? '自洽性冲突' : '可验证') : '无任何广播身份',
          '可验证身份',
          ctx.hasIdentity && ctx.identityKind !== 'suspect'
        ),
      ]
      // 无身份闯入比"有身份但未绕飞"更严重,但两者都已是硬事实,不再靠别的规则加码
      return {
        score: ctx.hasIdentity ? 0.9 : 0.96,
        reason: `已进入 ${ctx.restrictedArea.name},${ctx.hasIdentity ? '虽有广播身份但未按管制要求绕飞' : '且无任何广播身份'}`,
        evidence: checks,
      }
    },
  },
  {
    id: 'R3',
    intent: 'strikePrep',
    dimension: 'capability',
    name: '突击准备(超低空高速突入 + 火控开机)',
    evaluate: (ctx) => {
      const veryLow = ctx.altitude != null && ctx.altitude < 1000
      const fast = ctx.speed != null && ctx.speed > 800
      // 门槛:必须出现"攻击动作"之一 —— 自身火控开机,或超低空高速突入。
      // 注意与「被地面火控照射」区分:那是别人照它,属于态势威胁,不是它的意图。
      if (!ctx.airborneFireControl && !(veryLow && fast)) return null

      const closeBearing = ctx.targetBearing != null && ctx.targetBearing.delta <= 30
      // 同为"迹象是否成立"语义:四条全符合 = 突击特征齐备
      const checks = [
        evidence(
          '机载火控开机',
          ctx.airborneFireControl ? `${ctx.airborneFireControl.id} 照射中` : '未探测到',
          '自身火控雷达开机',
          Boolean(ctx.airborneFireControl)
        ),
        evidence('超低空突入', `${ctx.altitude} m`, '< 1000 m', veryLow),
        evidence('高速', `${ctx.speed} km/h`, '> 800 km/h', fast),
        evidence(
          '航向指向',
          ctx.targetBearing ? `指向 ${ctx.targetBearing.name},偏差 ${ctx.targetBearing.delta}°` : '无地面高价值目标',
          '指向地面高价值目标',
          closeBearing
        ),
      ]
      const score =
        0.5 +
        (ctx.airborneFireControl ? 0.16 : 0) +
        (veryLow ? 0.13 : 0) +
        (fast ? 0.11 : 0) +
        (closeBearing ? 0.09 : 0)
      return {
        score: +Math.min(0.97, score).toFixed(3),
        reason: `${veryLow ? '超低空' : '低空'} ${ctx.altitude} m、${ctx.speed} km/h${
          ctx.airborneFireControl ? '、机载火控雷达开机' : ''
        }${ctx.targetBearing ? `、航向直指 ${ctx.targetBearing.name}(偏差 ${ctx.targetBearing.delta}°)` : ''}`,
        evidence: checks,
      }
    },
  },
  {
    id: 'R4',
    intent: 'innocentPassage',
    dimension: 'legitimacy',
    name: '无害通过(身份可验证 + 空间合规 + 剖面可解释)',
    evaluate: (ctx) => {
      // 三项缺一不可。任一项不成立都说明合法性存疑或行为异常,
      // 这时不能给"无害"这种结论 —— 返回 null,结论自然落到未判定。
      if (!['civil', 'military'].includes(ctx.identityKind)) return null
      if (!ctx.inRoute && ctx.routeDeviation > 30) return null
      if (!['cruise', 'terminal', 'holding'].includes(ctx.phase)) return null
      // 巡航阶段的速度必须落在民航巡航带内。6600 m 却只飞 380 km/h,
      // 既不是巡航也不是进离场,剖面解释不通 —— 这时不能判"无害"。
      const speedOk =
        ctx.phase !== 'cruise' ||
        (ctx.speed >= CRUISE_ENVELOPE.speedMin && ctx.speed <= CRUISE_ENVELOPE.speedMax)
      if (!speedOk) return null

      const routeOk = ctx.inRoute || ctx.routeDeviation <= 30
      const checks = [
        evidence(
          '身份自洽性',
          ctx.identityKind === 'military' ? '军航身份可验证' : '呼号 / 地址 / 运营人一致',
          '可验证身份',
          true
        ),
        evidence('申报航路', ctx.inRoute ? '走廊内' : `偏离 ${ctx.routeDeviation} km`, '走廊内或偏离 ≤ 30 km', routeOk),
        evidence('飞行阶段', PHASE_TEXT[ctx.phase], '巡航 / 进离场 / 盘旋等待', true),
        evidence(
          '速度剖面',
          `${ctx.speed} km/h`,
          ctx.phase === 'cruise' ? `${CRUISE_ENVELOPE.speedMin}~${CRUISE_ENVELOPE.speedMax} km/h(巡航)` : '—',
          speedOk
        ),
        evidence('广播链路', ctx.adsbValid ? '持续更新' : `中断 ${ctx.adsbGapSeconds} s`, '持续更新', ctx.adsbValid),
      ]
      // 链路中断会削弱身份的可验证性,但不会改变"行为无害"这个结论
      const score = (ctx.adsbValid ? 0.86 : 0.7) - (ctx.inRoute ? 0 : 0.06)
      return {
        score: +score.toFixed(3),
        reason: `身份${ctx.identityKind === 'military' ? '为可验证的军航' : '可验证'}、${
          ctx.inRoute ? '在申报航路内' : `偏离航路 ${ctx.routeDeviation} km 仍在容许范围`
        }、${PHASE_TEXT[ctx.phase]},无军事行为特征`,
        evidence: checks,
      }
    },
  },
]

// 到航路走廊边界的最近距离(km):框内为 0,框外给出正值。
// 用「点到边」而不是「点到中心点」—— 走廊本身有几度长,算中心距离会让框内目标也显示几十公里偏离。
const routeDeviationKm = (lng, lat, inRoute) => {
  if (inRoute) return 0
  const route = airRoutes[0]
  if (!route) return 0
  const distToSegment = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    if (len2 === 0) return distanceMeters({ lng: px, lat: py }, { lng: ax, lat: ay })
    let t = ((px - ax) * dx + (py - ay) * dy) / len2
    t = Math.max(0, Math.min(1, t))
    return distanceMeters({ lng: px, lat: py }, { lng: ax + t * dx, lat: ay + t * dy })
  }
  const pts = route.points
  let nearest = Infinity
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const d = distToSegment(lng, lat, a[0], a[1], b[0], b[1])
    if (d != null && d < nearest) nearest = d
  }
  return Number.isFinite(nearest) ? +(nearest / 1000).toFixed(1) : 0
}

// 到边境线的近似距离(km)。场景设定:经度 -1.0° 为摩洛哥 / 阿尔及利亚分界。
const borderDistanceKm = (lng, lat) =>
  +(Math.abs(lng - BORDER_LNG) * 111 * Math.cos(toRad(lat))).toFixed(1)

// 两个业务时间之间的秒数。时间串固定为 YYYY-MM-DD HH:mm:ss,同场景可直接相减。
const secondsBetween = (from, to) => {
  if (!from || !to) return null
  const parse = (value) => {
    const [date, time] = String(value).split(' ')
    if (!date || !time) return null
    const [y, m, d] = date.split('-').map(Number)
    const [hh, mm, ss] = time.split(':').map(Number)
    return Date.UTC(y, m - 1, d, hh, mm, ss) / 1000
  }
  const start = parse(from)
  const end = parse(to)
  if (start == null || end == null) return null
  return Math.max(0, Math.round(end - start))
}

// ---- 单个目标的四轴判定 -----------------------------------------------------
// 目标可以是 ADS-B 广播目标,也可以只有雷达航迹(无身份)。
// 四轴各算各的:身份看三源自洽,状态看运动学与轨迹,意图看行为判据,威胁取并集。

// 方位角(0~360,正北为 0)
const bearingTo = (from, to) => {
  const lat1 = toRad(from.lat)
  const lat2 = toRad(to.lat)
  const dLng = toRad(to.lng - from.lng)
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

// 状态轴:只做观测归类,不打分、不推断
const classifyPhase = (ctx) => {
  const { altitude, verticalSpeed, turn, speed } = ctx
  if (altitude == null) return 'unclassified'
  const vertical = Math.abs(verticalSpeed) > CLIMB_RATE
  // 盘旋等待:累计转弯接近一周、高度稳定、速度明显低于巡航
  if (turn.totalTurn >= 180 && turn.altSpan <= 120 && speed < 520) return 'holding'
  if (altitude < 1000) return 'veryLow'
  if (altitude < 4500) return 'lowLevel'
  if (vertical && altitude < TERMINAL_ALT) return 'terminal'
  if (!vertical && altitude >= CRUISE_ENVELOPE.altMin && altitude <= CRUISE_ENVELOPE.altMax) return 'cruise'
  // 不上不下又没有阶段解释(例如 6600 m 平飞):不硬塞进"巡航",标为无法归类。
  // 这条直接影响意图结论 —— 阶段无法解释的目标不该被判成无害通过。
  return 'unclassified'
}

// 状态归类的轻量入口:异常分析只需要运动学与轨迹,不需要身份
const flightPhaseOf = (target) =>
  classifyPhase({
    altitude: target.altitude,
    speed: target.speed,
    verticalSpeed: target.verticalSpeed ?? 0,
    turn: computeTurnStats(target.trajectory || []),
  })

// 身份轴:答"它是谁"。可验证的军航也是可信身份,与"不明目标"是两回事
const classifyIdentity = (target, identity) => {  if (!target.hasIdentity) return 'unknown'
  if (!identity.available) return 'unknown'
  if (identity.suspected) return 'suspect'
  return target.military ? 'military' : 'civil'
}

const evaluateTarget = (target) => {
  // 辐射源关联与身份无关:黑目标也可能自带火控雷达
  const emitter = emitters.find((item) => item.linkedTrack === target.id) || null
  const emitterJudge = emitter ? judgeEmitterNature(emitter) : null
  const isFireControl = emitter ? /火控/.test(emitter.radarType || '') : false
  // 地面火控 = 目标被照射(态势威胁);机载火控 = 目标自己在照射(攻击动作)。
  // 这两件事以前被混成"疑似伪装",是旧版最要命的因果错误。
  const groundFireControl = isFireControl && emitter.altitude <= 0 ? emitter : null
  const airborneFireControl = isFireControl && emitter.altitude > 0 ? emitter : null

  const inRoute = airRoutes.some((route) => pointInPolygon(target.lng, target.lat, route.points))
  const deviation = routeDeviationKm(target.lng, target.lat, inRoute)
  const restricted =
    restrictedAreas.find((area) => pointInPolygon(target.lng, target.lat, area.points)) || null
  const identity = target.hasIdentity
    ? checkIdentityConsistency(target)
    : { available: false, checks: [], failedCount: 0, suspected: false }

  const ctx = {
    hasIdentity: target.hasIdentity,
    adsbValid: target.adsbValid !== false,
    lastSeen: target.lastSeen || null,
    adsbGapSeconds:
      target.adsbValid === false ? secondsBetween(target.lastSeen, scenarioTime) : 0,
    altitude: target.altitude,
    speed: target.speed,
    verticalSpeed: target.verticalSpeed ?? 0,
    inRoute,
    routeDeviation: deviation,
    turn: computeTurnStats(target.trajectory || []),
    identity,
    identityKind: classifyIdentity(target, identity),
    restrictedArea: restricted,
    borderDistanceKm: borderDistanceKm(target.lng, target.lat),
    radarTracked: radarTracks.some((track) => track.trackId === target.id),
    airborneFireControl,
  }
  ctx.phase = classifyPhase(ctx)

  // 航向是否指向地面高价值目标(地面辐射源站),供突击准备判定使用
  const groundSites = emitters
    .filter((item) => item.altitude <= 0)
    .map((site) => ({
      name: `${site.id} ${site.radarType}`,
      distance: distanceMeters(target, site),
      delta: +(headingDelta(bearingTo(target, site), target.heading) ?? 180).toFixed(0),
    }))
    .sort((a, b) => a.distance - b.distance)[0]
  ctx.targetBearing = groundSites && groundSites.delta <= 60 ? groundSites : null

  const hits = []
  for (const rule of INTENT_RULES) {
    const outcome = rule.evaluate(ctx)
    if (outcome) hits.push({ rule, ...outcome })
  }
  hits.sort((a, b) => b.score - a.score)

  const top = hits[0]
  // 最高证据分不足 0.5 时不硬下结论 —— 证据不足 ≠ 无害
  const decided = Boolean(top) && top.score >= 0.5
  const intent = decided ? top.rule.intent : 'undetermined'
  const intentMeta = INTENT_LABELS[intent]

  // 态势威胁:与意图解耦。被火控照射不等于身份可疑,反之亦然
  const threats = []
  if (groundFireControl) {
    threats.push({
      type: 'fireControlTrack',
      level: 'high',
      title: '被火控雷达照射',
      detail: `${groundFireControl.id}(${groundFireControl.radarType})射频 ${groundFireControl.rfMHz[0]} MHz 持续照射本目标`,
      emitterId: groundFireControl.id,
    })
  }
  if (restricted) {
    threats.push({
      type: 'restrictedArea',
      level: 'urgent',
      title: '进入管制空域',
      detail: `目标位于 ${restricted.name} 内`,
      areaId: restricted.id,
    })
  }

  // 威胁轴 = 意图固有严重度 ∪ 态势威胁等级,取最严重者(order 越小越严重)
  const order = (value) => THREAT_LEVELS[value]?.order ?? 9
  let threat = intentMeta.severity
  for (const item of threats) if (order(item.level) < order(threat)) threat = item.level

  return {
    targetId: target.id,
    targetName: target.name,
    callsign: target.callsign || null,
    aircraftType: target.aircraftType || null,
    airline: target.airline || null,
    military: Boolean(target.military),
    // ---- 四轴 ----
    identityKind: ctx.identityKind,
    phase: ctx.phase,
    intent,
    threat,
    // 意图置信度直接取最高规则的证据分,不做权重归一
    confidence: decided ? +Math.min(0.97, top.score).toFixed(3) : 0,
    identity: {
      kind: ctx.identityKind,
      available: identity.available,
      suspected: identity.suspected,
      failedCount: identity.failedCount,
      checks: identity.checks,
    },
    rules: hits.map((item) => ({
      id: item.rule.id,
      name: item.rule.name,
      dimension: item.rule.dimension,
      intent: item.rule.intent,
      score: +item.score.toFixed(2),
      qualified: item.score >= 0.5,
      reason: item.reason,
      evidence: item.evidence,
    })),
    threats,
    features: {
      altitude: target.altitude,
      speed: target.speed,
      verticalSpeed: ctx.verticalSpeed,
      adsbValid: target.adsbValid !== false,
      adsbGapSeconds: ctx.adsbGapSeconds,
      inRoute,
      routeDeviation: deviation,
      borderDistanceKm: ctx.borderDistanceKm,
      turn: ctx.turn,
      identity,
      restrictedArea: restricted ? { id: restricted.id, name: restricted.name } : null,
      groundFireControl: groundFireControl
        ? {
            id: groundFireControl.id,
            radarType: groundFireControl.radarType,
            rfMHz: groundFireControl.rfMHz[0],
          }
        : null,
      airborneFireControl: airborneFireControl
        ? {
            id: airborneFireControl.id,
            radarType: airborneFireControl.radarType,
            rfMHz: airborneFireControl.rfMHz[0],
          }
        : null,
      emitter: emitter
        ? {
            id: emitter.id,
            radarType: emitter.radarType,
            rfMHz: emitter.rfMHz[0],
            priUs: emitter.priUs[0],
            isCivil: emitterJudge?.isCivil ?? null,
          }
        : null,
    },
    updatedAt: scenarioTime,
  }
}

export const analyzeIntent = () => {
  const results = []

  // (1) 有 ADS-B 广播的民航目标
  for (const plane of aircraft) {
    results.push(evaluateTarget({ ...plane, hasIdentity: true }))
  }

  // (2) 无广播身份的雷达目标(黑目标):没有呼号/地址,身份校验不适用
  for (const track of radarTracks) {
    if (track.trackId) continue
    results.push(
      evaluateTarget({
        ...track,
        id: track.id,
        name: track.id,
        callsign: null,
        aircraftType: null,
        airline: null,
        verticalSpeed: 0,
        trajectory: [],
        adsbValid: false,
        hasIdentity: false,
      })
    )
  }

  // 高危优先:页面列表与告警推送都按威胁等级排,而不是按目标编号
  const order = (value) => THREAT_LEVELS[value]?.order ?? 9
  return results.sort((a, b) => order(a.threat) - order(b.threat) || b.confidence - a.confidence)
}

// ---- 匹配成功的航迹对(供页面展示逐项偏差,不只展示超阈的) -------------------
export const analyzeMatchedPairs = () => {
  const pairs = []
  for (const track of radarTracks) {
    const plane = track.trackId
      ? aircraft.find((item) => item.id === track.trackId)
      : null
    if (!plane) continue
    const distance = distanceMeters(track, plane)
    const deltas = []
    if (distance != null)
      deltas.push({
        key: 'position',
        label: '位置',
        value: Math.round(distance),
        unit: 'm',
        threshold: THRESHOLDS.positionMatch,
        exceeded: distance > THRESHOLDS.positionMatch,
      })
    if (track.altitude != null && plane.altitude != null) {
      const value = Math.abs(track.altitude - plane.altitude)
      deltas.push({
        key: 'altitude',
        label: '高度',
        value,
        unit: 'm',
        threshold: THRESHOLDS.altitudeMatch,
        exceeded: value > THRESHOLDS.altitudeMatch,
      })
    }
    if (track.speed != null && plane.speed != null) {
      const value = Math.round(Math.abs(track.speed - plane.speed))
      deltas.push({
        key: 'speed',
        label: '速度',
        value,
        unit: 'km/h',
        threshold: THRESHOLDS.speedMatch,
        exceeded: value > THRESHOLDS.speedMatch,
      })
    }
    if (track.heading != null && plane.heading != null) {
      const value = +(headingDelta(track.heading, plane.heading) ?? 0).toFixed(1)
      deltas.push({
        key: 'heading',
        label: '航向',
        value,
        unit: '°',
        threshold: THRESHOLDS.headingMatch,
        exceeded: value > THRESHOLDS.headingMatch,
      })
    }
    pairs.push({
      id: `${track.id}-${plane.id}`,
      trackId: track.id,
      targetId: plane.id,
      targetName: plane.name,
      // ADS-B 已中断的目标,其雷达航迹仍可匹配,但需在 UI 上标注
      adsbValid: plane.adsbValid !== false,
      deltas,
      exceededCount: deltas.filter((item) => item.exceeded).length,
    })
  }
  return pairs
}

// ---- 汇总:供页面与态势图统一取用 -------------------------------------------
export const analyzeAll = (options = {}) => {
  const anomalies = analyzeAnomalies()
  const discrepancies = analyzeDiscrepancies()
  const intents = analyzeIntent()
  const matchedPairs = analyzeMatchedPairs()

  // 态势图可选地把"仅雷达可见/漏探"也高亮,默认开启
  const includeAll = options.includeAll !== false

  // 汇总需要在地图上高亮的异常目标
  const flaggedIds = new Set()
  for (const item of anomalies) if (item.targetId) flaggedIds.add(item.targetId)
  for (const item of discrepancies) if (item.targetId) flaggedIds.add(item.targetId)
  // 黑目标没有 targetId,用航迹 id 作为落点标识
  for (const item of discrepancies) {
    if (!item.targetId && item.trackId && includeAll) flaggedIds.add(item.trackId)
  }

  return {
    anomalies,
    discrepancies,
    intents,
    matchedPairs,
    flaggedIds,
    summary: {
      anomalyCount: anomalies.length,
      highCount: anomalies.filter((item) => item.level === 'high').length,
      discrepancyCount: discrepancies.length,
      ghostCount: discrepancies.filter((item) => item.kind === 'ghost').length,
      radarOnlyCount: discrepancies.filter((item) => item.kind === 'radarOnly').length,
      identityConflictCount: discrepancies.filter((item) => item.kind === 'identityConflict').length,
      intentCount: intents.length,
      flaggedCount: flaggedIds.size,
      adsbValidCount: aircraft.filter((item) => item.adsbValid !== false).length,
      radarTrackCount: radarTracks.length,
      emitterCount: emitters.length,
    },
  }
}

// 供态势图取用的几何要素
export const getGeometry = () => ({
  routes: airRoutes,
  emitters: emitters.map((item) => ({
    ...item,
    coverageRadiusKm: emitterCoverageRadiusKm[item.id] ?? 120,
  })),
  aircraft,
  radarTracks,
})

export { aircraft, emitters, radarTracks, airRoutes, scenarioTime }
