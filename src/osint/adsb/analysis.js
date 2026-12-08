import {
  AIRCRAFT_TYPE_DESC,
  AIRPORT_PRESET_PROFILES,
  COUNTRY_NAME_MAP,
  OBSERVATION_WINDOW,
  SORTIE_PRESET_NODES,
} from './data.js'
import { airportById, airportCodesOf, flights, formatClock } from './model.js'

export const hourLabels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
export const waveLabels = ['早波次 (05–11时)', '午波次 (12–17时)', '晚波次 (18–04时)']

export function average(values) {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0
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

// 单架次航迹统计与阶段节点自动构建（优先使用精细预置节点）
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

  const preset = SORTIE_PRESET_NODES[flight.id]
  let nodes
  let badge
  if (preset) {
    badge = preset.badge
    nodes = preset.waypoints
  } else {
    badge = flight.mil
      ? { text: '军用及特种任务架次', tone: 'amber' }
      : { text: '常规航线完整架次', tone: 'emerald' }
    const pFirst = pts[0]
    const pPeak = pts.reduce((best, p) => (p.altitude > best.altitude ? p : best), pts[0])
    const pMid = pts[Math.floor(pts.length / 2)]
    const pLast = pts.at(-1)
    nodes = [
      {
        cat: pFirst.altitude > 10000 ? '高空建批' : '离场爬升',
        tone: pFirst.altitude > 10000 ? 'amber' : 'emerald',
        step: pFirst.altitude > 10000 ? '空域高空首次捕获' : '起飞离场爬升',
        minute: pFirst.minute,
        coords: pFirst.coords,
        desc: `起始高度 ${pFirst.altitude.toLocaleString('zh-CN')} ft · 地速 ${pFirst.speed} kt${flight.origin ? `（关联起飞场 ${flight.origin}）` : ''}`,
      },
      {
        cat: '高度峰值',
        tone: 'sky',
        step: `巡航顶点 (${pPeak.altitude.toLocaleString('zh-CN')} ft)`,
        minute: pPeak.minute,
        coords: pPeak.coords,
        desc: `到达本架次最高观测高度层，地速 ${pPeak.speed} kt · 航向 ${pPeak.heading}°`,
      },
      ...(pMid.minute !== pPeak.minute && pMid.minute !== pFirst.minute && pMid.minute !== pLast.minute
        ? [{
            cat: '中段巡航',
            tone: 'slate',
            step: '主航段稳态飞行',
            minute: pMid.minute,
            coords: pMid.coords,
            desc: `中段观测高度 ${pMid.altitude.toLocaleString('zh-CN')} ft · 地速 ${pMid.speed} kt`,
          }]
        : []),
      {
        cat: pLast.altitude <= 2500 ? '进近着陆' : '末次观测',
        tone: pLast.altitude <= 2500 ? 'emerald' : 'amber',
        step: pLast.altitude <= 2500 ? '低空五边着陆确认' : '飞离当前覆盖区',
        minute: pLast.minute,
        coords: pLast.coords,
        desc: `末点高度 ${pLast.altitude.toLocaleString('zh-CN')} ft · 地速 ${pLast.speed} kt${flight.destination ? `（关联目的场 ${flight.destination}）` : ''}`,
      },
    ].sort((a, b) => a.minute - b.minute)
  }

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

// 机场与基地档案完整构建（合并预置深度画像与动态关联样本）
export function buildAirportDossier(airportId) {
  const ap = airportById[airportId]
  if (!ap) return null

  const relatedFlights = flights.filter(f => airportCodesOf(f).includes(airportId))
  const preset = AIRPORT_PRESET_PROFILES[airportId]
  const natureInfo = NATURE_META[ap.nature] || NATURE_META.CIVIL

  if (preset) {
    const depCnt = Math.round(preset.ops5d * (preset.depPct / 100))
    const arrCnt = preset.ops5d - depCnt
    return {
      airport: ap,
      natureInfo,
      relatedFlights,
      totalOps: preset.ops5d,
      depCnt,
      arrCnt,
      dailyAvg: (preset.ops5d / OBSERVATION_WINDOW.days).toFixed(1),
      uniqueAc: preset.uniqueAc,
      topDirText: preset.topDirText,
      topDirSub: preset.topDirSub,
      peakText: preset.peakText,
      peakSub: preset.peakSub,
      milCivilProfile: preset.milCivilProfile,
      routes: preset.routes,
      countries: preset.countries,
      hourlyDep: preset.hourlyDep,
      hourlyArr: preset.hourlyArr,
      operators: preset.operators,
      aircraftTypes: preset.aircraftTypes,
      frequentFleet: preset.frequentFleet,
      rareVisitors: preset.rareVisitors,
      spokes: preset.spokes,
    }
  }

  const totalOps = Math.max(4, relatedFlights.reduce((sum, f) => sum + f.cnt, 0))
  const depOps = relatedFlights.filter(f => f.origin === airportId).reduce((sum, f) => sum + f.cnt, 0)
  const depCnt = depOps > 0 ? depOps : Math.round(totalOps / 2)
  const arrCnt = Math.max(0, totalOps - depCnt)
  const milOps = relatedFlights.filter(f => f.mil).reduce((sum, f) => sum + f.cnt, 0)
  const milPct = relatedFlights.length > 0
    ? Math.round((milOps / Math.max(1, totalOps)) * 100)
    : (ap.nature === 'MILITARY' ? 94 : ap.nature === 'DUAL_USE' ? 28 : 4)
  const civPct = Math.max(0, 100 - milPct)

  const peerMap = {}
  for (const f of relatedFlights) {
    const peer = f.origin === airportId ? (f.destination || '任务空域') : (f.origin || '远端走廊')
    if (!peerMap[peer]) peerMap[peer] = { peer, cnt: 0, mil: f.mil, durSum: 0, n: 0, sample: f }
    peerMap[peer].cnt += f.cnt
    peerMap[peer].durSum += f.duration
    peerMap[peer].n += 1
  }
  const peerList = Object.values(peerMap).sort((a, b) => b.cnt - a.cnt)

  const routes = peerList.length
    ? peerList.map((p, idx) => ({
        name: `${airportId} ↔ ${p.peer}${airportById[p.peer] ? ` (${airportById[p.peer].name.slice(0, 6)})` : ''}`,
        peer: airportById[p.peer] ? p.peer : null,
        kind: p.mil ? '军机连通' : '民航直连',
        cnt: p.cnt,
        pct: Math.round((p.cnt / Math.max(1, totalOps)) * 100),
        avgDur: formatDuration(p.durSum / Math.max(1, p.n)),
        isPrimary: idx === 0,
      }))
    : [{ name: `${airportId} ↔ 区域通航干线`, peer: null, kind: ap.nature === 'MILITARY' ? '军机连通' : '民航直连', cnt: totalOps, pct: 100, avgDur: '1h 45m', isPrimary: true }]

  const spokes = peerList.slice(0, 5).map(p => {
    const pm = airportById[p.peer]
    const lastPt = p.sample.points.at(-1)
    return {
      code: pm ? p.peer : null,
      label: pm ? `${p.peer} ${pm.name.slice(0, 5)}` : p.peer,
      coords: pm ? pm.coords : lastPt.coords,
      cnt: p.cnt,
      mil: p.mil,
    }
  })
  if (!spokes.length) {
    spokes.push({ code: 'DAAG', label: 'DAAG 阿尔及尔', coords: airportById.DAAG.coords, cnt: 4, mil: ap.nature === 'MILITARY' })
  }

  const fleetMap = {}
  for (const f of relatedFlights) {
    if (!fleetMap[f.hex]) {
      fleetMap[f.hex] = {
        hex: f.hex, reg: f.reg, type: f.acType, op: f.operator, cnt: 0, note: f.route, sampleFlightId: f.id,
      }
    }
    fleetMap[f.hex].cnt += f.cnt
  }
  const allFleet = Object.values(fleetMap).sort((a, b) => b.cnt - a.cnt)
  const frequentFleet = allFleet.filter(f => f.cnt >= 3)
  const rareVisitors = allFleet.filter(f => f.cnt < 3)
  if (!frequentFleet.length && allFleet.length) frequentFleet.push(allFleet[0])

  const hourlyDep = Array(24).fill(0)
  const hourlyArr = Array(24).fill(0)
  for (const f of relatedFlights) {
    const sh = Number(formatClock(f.start).slice(0, 2))
    const eh = Number(formatClock(f.end).slice(0, 2))
    if (f.origin === airportId) hourlyDep[sh] += Math.max(1, f.cnt)
    else hourlyArr[eh] += Math.max(1, f.cnt)
  }
  if (!relatedFlights.length) {
    hourlyDep[8] = 3
    hourlyDep[14] = 2
    hourlyArr[10] = 3
    hourlyArr[17] = 2
  }

  const opTotals = {}
  const typeTotals = {}
  const countryTotals = {}
  for (const f of relatedFlights) {
    opTotals[f.operator] = (opTotals[f.operator] || 0) + f.cnt
    typeTotals[f.acType] = (typeTotals[f.acType] || 0) + f.cnt
    countryTotals[f.countryIso] = (countryTotals[f.countryIso] || 0) + f.cnt
  }
  const toShareList = (obj, fmt = k => k) => Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([k, v]) => ({ name: fmt(k), pct: Math.round((v / Math.max(1, totalOps)) * 100) }))

  const operators = Object.keys(opTotals).length ? toShareList(opTotals) : [{ name: `${ap.name} 驻场保障单位`, pct: 100 }]
  const aircraftTypes = Object.keys(typeTotals).length
    ? toShareList(typeTotals, k => `${k} (${AIRCRAFT_TYPE_DESC[k] || k})`)
    : [{ name: '常规主力机型', pct: 100 }]
  const countries = Object.keys(countryTotals).length
    ? toShareList(countryTotals, k => COUNTRY_NAME_MAP[k] || k)
    : [{ name: COUNTRY_NAME_MAP[ap.country] || ap.country, pct: 100 }]

  const topPeer = peerList[0]?.peer || '区域干线'
  return {
    airport: ap,
    natureInfo,
    relatedFlights,
    totalOps,
    depCnt,
    arrCnt,
    dailyAvg: (totalOps / OBSERVATION_WINDOW.days).toFixed(1),
    uniqueAc: Math.max(1, allFleet.length),
    topDirText: `${topPeer} 方向`,
    topDirSub: ap.role,
    peakText: ap.nature === 'MILITARY' ? '07:00–13:00' : '07:00–11:00 · 14:00–18:00',
    peakSub: ap.nature === 'MILITARY' ? '工作日昼间集中出动' : '早晚双波次进出港',
    milCivilProfile: {
      classification: natureInfo.label,
      tone: natureInfo.tone,
      milPct,
      civPct,
      routeMatchedPct: ap.nature === 'MILITARY' ? 18 : 88,
      lowAltInferredPct: ap.nature === 'MILITARY' ? 82 : 12,
      basis: `${ap.role}；通过公开航线反查与低空起降半径空间反演联合归属本场起降活动。`,
      forces: allFleet.length
        ? allFleet.slice(0, 4).map(f => ({
            unit: f.op,
            type: f.type,
            country: COUNTRY_NAME_MAP[ap.country] || ap.country,
            sharePct: Math.max(8, Math.round((f.cnt / Math.max(1, totalOps)) * 100)),
            role: f.note,
          }))
        : [{ unit: `${ap.name}驻场编成`, type: '多机型保障', country: COUNTRY_NAME_MAP[ap.country] || ap.country, sharePct: 100, role: ap.role }],
    },
    routes,
    countries,
    hourlyDep,
    hourlyArr,
    operators,
    aircraftTypes,
    frequentFleet,
    rareVisitors,
    spokes,
  }
}
