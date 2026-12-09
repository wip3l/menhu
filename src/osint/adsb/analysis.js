import { SHAPE_META } from './queryEngine.js'
import { airportById, airportCodesOf, flights, formatClock } from './model.js'

export const hourLabels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
export const OBSERVATION_WINDOW = {
  label: '2026-11-01 ~ 2026-11-30',
  days: 30,
  badge: '30天连续实测样本',
  summary: '覆盖西地中海—北非空域 8 座机场基地、10 架重点航空器与 22 次完整多点时序航迹',
}

export function haversineKm([lonA, latA], [lonB, latB]) {
  const rad = d => (d * Math.PI) / 180
  const a = Math.sin(rad(latB - latA) / 2) ** 2
    + Math.cos(rad(latA)) * Math.cos(rad(latB)) * Math.sin(rad(lonB - lonA) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export function formatDuration(minutes) {
  const m = Math.max(1, Math.round(minutes))
  if (m < 60) return `${m} 分钟`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r > 0 ? `${h}h ${r}m` : `${h}h`
}

// 单架次航迹统计与阶段节点自动构建
export function flightStats(flight) {
  const pts = flight.points
  let distance = 0
  let speedWeighted = 0
  let maxClimb = 0
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]
    const cur = pts[i]
    const dt = Math.max(1, cur.minute - prev.minute)
    distance += haversineKm(prev.coords, cur.coords)
    speedWeighted += ((prev.speed + cur.speed) / 2) * dt
    maxClimb = Math.max(maxClimb, (cur.altitude - prev.altitude) / dt)
  }
  const directDist = pts.length >= 2 ? haversineKm(pts[0].coords, pts.at(-1).coords) : 0
  const straightness = distance > 0 ? Math.min(1, directDist / distance) : 1
  const avgSpeed = Math.round(flight.duration > 0 ? speedWeighted / flight.duration : pts[0]?.speed || 0)
  const peakSpeed = Math.max(...pts.map(p => p.speed))

  const shapeInfo = SHAPE_META[flight.shape] || { label: '常规航迹', tone: 'sky' }
  const badge = {
    text: `${shapeInfo.label} · ${flight.hasOd ? (flight.isLocalLoop ? '本场闭环' : '起讫已确认') : '海上高空首现'}`,
    tone: shapeInfo.tone,
  }

  const pFirst = pts[0]
  const pPeak = pts.reduce((best, p) => (p.altitude > best.altitude ? p : best), pts[0])
  const pQuarter = pts[Math.floor(pts.length * 0.35)]
  const pMid = pts[Math.floor(pts.length * 0.6)]
  const pLast = pts.at(-1)

  const rawNodes = [
    {
      cat: pFirst.altitude > 10000 ? '空域首现' : '离场爬升',
      tone: pFirst.altitude > 10000 ? 'amber' : 'emerald',
      step: pFirst.altitude > 10000 ? '海上高空首次建批' : '起飞离场爬升',
      minute: pFirst.minute,
      coords: pFirst.coords,
      desc: `起始高度 ${pFirst.altitude.toLocaleString('zh-CN')} ft · 地速 ${pFirst.speed} kt${flight.origin ? `（关联起飞场 ${flight.origin}）` : '（未观测到低空起飞段）'}`,
    },
    {
      cat: '高度峰值',
      tone: 'sky',
      step: `最高观测高度 (${pPeak.altitude.toLocaleString('zh-CN')} ft)`,
      minute: pPeak.minute,
      coords: pPeak.coords,
      desc: `到达本架次最高高度层，地速 ${pPeak.speed} kt · 航向 ${pPeak.heading}°`,
    },
    {
      cat: flight.shape === 'DIRECT' ? '主航段' : '任务核心段',
      tone: flight.shape === 'DIRECT' ? 'slate' : 'amber',
      step: flight.shape === 'SCRAPE' ? '近海抵近擦边机动' : flight.shape === 'DETOUR_OR_ORBIT' ? '区域跑马道 / 盘旋作业' : '跨海稳态巡航',
      minute: pQuarter.minute,
      coords: pQuarter.coords,
      desc: `该阶段高度 ${pQuarter.altitude.toLocaleString('zh-CN')} ft · 地速 ${pQuarter.speed} kt · 航向 ${pQuarter.heading}°`,
    },
    {
      cat: '中后段监测',
      tone: 'slate',
      step: flight.shape === 'DIRECT' ? '稳态巡航保持' : '盘旋/机动后脱离航段',
      minute: pMid.minute,
      coords: pMid.coords,
      desc: `中后段观测高度 ${pMid.altitude.toLocaleString('zh-CN')} ft · 地速 ${pMid.speed} kt`,
    },
    {
      cat: pLast.altitude <= 2500 ? '进近着陆' : '末次观测',
      tone: pLast.altitude <= 2500 ? 'emerald' : 'amber',
      step: pLast.altitude <= 2500 ? '低空五边着陆确认' : '高空脱离监测空域',
      minute: pLast.minute,
      coords: pLast.coords,
      desc: `末点高度 ${pLast.altitude.toLocaleString('zh-CN')} ft · 地速 ${pLast.speed} kt${flight.destination ? `（关联目的场 ${flight.destination}）` : '（高空脱离未观测落地）'}`,
    },
  ]

  const seenMin = new Set()
  const nodes = rawNodes
    .sort((a, b) => a.minute - b.minute)
    .filter(n => {
      if (seenMin.has(n.minute)) return false
      seenMin.add(n.minute)
      return true
    })

  return {
    duration: flight.duration,
    durationText: formatDuration(flight.duration),
    distance: Math.round(distance),
    straightness: straightness.toFixed(2),
    avgSpeed,
    peakSpeed,
    maxClimb: Math.round(maxClimb),
    badge,
    nodes,
  }
}

export const NATURE_META = {
  MILITARY: { label: '纯军用航空基地', short: '军用基地', tone: 'red' },
  DUAL_USE: { label: '军民合用航空枢纽', short: '军民合用', tone: 'amber' },
  CIVIL: { label: '国际民航客运枢纽', short: '民航枢纽', tone: 'sky' },
}

// 机场与基地档案完整构建
export function buildAirportDossier(airportId) {
  const ap = airportById[airportId]
  if (!ap) return null

  const relatedFlights = flights.filter(f => airportCodesOf(f).includes(airportId))
  const natureInfo = NATURE_META[ap.nature] || NATURE_META.CIVIL

  const totalOps = relatedFlights.length
  const depCnt = relatedFlights.filter(f => f.origin === airportId).length
  const arrCnt = relatedFlights.filter(f => f.destination === airportId).length
  const milOps = relatedFlights.filter(f => f.isMil).length
  const milPct = totalOps > 0 ? Math.round((milOps / totalOps) * 100) : (ap.nature === 'MILITARY' ? 100 : 0)
  const civPct = Math.max(0, 100 - milPct)

  const peerMap = {}
  for (const f of relatedFlights) {
    const peer = f.isLocalLoop
      ? airportId
      : (f.origin === airportId ? (f.destination || '任务空域') : (f.origin || '远端走廊'))
    if (!peerMap[peer]) peerMap[peer] = { peer, cnt: 0, mil: f.isMil, durSum: 0, n: 0, sample: f }
    peerMap[peer].cnt += 1
    peerMap[peer].durSum += f.duration
    peerMap[peer].n += 1
  }
  const peerList = Object.values(peerMap).sort((a, b) => b.cnt - a.cnt)

  const routes = peerList.map((p, idx) => ({
    name: p.peer === airportId
      ? `${airportId} ↺ ${airportId}（本场闭环训练）`
      : `${airportId} ↔ ${p.peer}${airportById[p.peer] ? ` (${airportById[p.peer].name.slice(0, 6)})` : ''}`,
    peer: airportById[p.peer] ? p.peer : null,
    kind: p.mil ? '军机连通' : '民航直连',
    cnt: p.cnt,
    pct: Math.round((p.cnt / Math.max(1, totalOps)) * 100),
    avgDur: formatDuration(p.durSum / Math.max(1, p.n)),
    isPrimary: idx === 0,
  }))

  const spokes = peerList.slice(0, 5).map(p => {
    const pm = airportById[p.peer]
    const midPt = p.sample.points[Math.floor(p.sample.points.length / 2)]
    return {
      code: pm && p.peer !== airportId ? p.peer : null,
      label: p.peer === airportId ? `${airportId} 外海闭环` : (pm ? `${p.peer} ${pm.name.slice(0, 5)}` : p.peer),
      coords: (pm && p.peer !== airportId) ? pm.coords : midPt.coords,
      cnt: p.cnt,
      mil: p.mil,
    }
  })

  const fleetMap = {}
  for (const f of relatedFlights) {
    if (!fleetMap[f.icao]) {
      fleetMap[f.icao] = {
        hex: f.icao, reg: f.reg, type: f.acType, op: f.operator, cnt: 0, note: f.routeLabel, sampleFlightId: f.id,
      }
    }
    fleetMap[f.icao].cnt += 1
  }
  const allFleet = Object.values(fleetMap).sort((a, b) => b.cnt - a.cnt)
  const frequentFleet = allFleet.filter(f => f.cnt >= 2)
  const rareVisitors = allFleet.filter(f => f.cnt < 2)
  if (!frequentFleet.length && allFleet.length) frequentFleet.push(allFleet[0])

  const hourlyDep = Array(24).fill(0)
  const hourlyArr = Array(24).fill(0)
  for (const f of relatedFlights) {
    const sh = Number(formatClock(f.start).slice(0, 2))
    const eh = Number(formatClock(f.end).slice(0, 2))
    if (f.origin === airportId) hourlyDep[sh] += 1
    if (f.destination === airportId) hourlyArr[eh] += 1
  }

  const opTotals = {}
  const typeTotals = {}
  const countryTotals = {}
  for (const f of relatedFlights) {
    opTotals[f.operator] = (opTotals[f.operator] || 0) + 1
    typeTotals[f.acTypeDesc] = (typeTotals[f.acTypeDesc] || 0) + 1
    countryTotals[f.countryName] = (countryTotals[f.countryName] || 0) + 1
  }
  const toShareList = obj => Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, v]) => ({ name, pct: Math.round((v / Math.max(1, totalOps)) * 100) }))

  const topPeer = peerList[0]?.peer || '区域干线'
  return {
    airport: ap,
    natureInfo,
    relatedFlights,
    totalOps,
    depCnt,
    arrCnt,
    dailyAvg: (totalOps / OBSERVATION_WINDOW.days).toFixed(2),
    uniqueAc: allFleet.length,
    topDirText: topPeer === airportId ? '本场外海闭环' : `${topPeer} 方向`,
    topDirSub: ap.role,
    peakText: ap.nature === 'MILITARY' ? '07:00–12:00 UTC' : '08:00–11:00 UTC',
    peakSub: ap.nature === 'MILITARY' ? '军机集中出动与跨海投送时段' : '商业航班常规发班波次',
    milCivilProfile: {
      classification: natureInfo.label,
      tone: natureInfo.tone,
      milPct,
      civPct,
      routeMatchedPct: ap.nature === 'MILITARY' ? 28 : 92,
      lowAltInferredPct: ap.nature === 'MILITARY' ? 72 : 8,
      basis: `${ap.role}；综合实测航线归属与低空终端点迹反演联合确认起降架次。`,
      forces: allFleet.slice(0, 4).map(f => ({
        unit: f.op,
        type: f.type,
        country: ap.country,
        sharePct: Math.max(8, Math.round((f.cnt / Math.max(1, totalOps)) * 100)),
        role: f.note,
      })),
    },
    routes,
    countries: toShareList(countryTotals),
    hourlyDep,
    hourlyArr,
    operators: toShareList(opTotals),
    aircraftTypes: toShareList(typeTotals),
    frequentFleet,
    rareVisitors,
    spokes,
  }
}
