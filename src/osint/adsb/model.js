import {
  AIRCRAFT_REG_MAP,
  AIRCRAFT_TYPE_DESC,
  COUNTRY_NAME_MAP,
  OBSERVATION_WINDOW,
  TYPE_CAT_META,
  airports,
  clusters,
  ewZones,
  rawSessions,
} from './data.js'

export const adsbHome = '#/systems/osint/adsb'
export const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const shortWeekdays = ['一', '二', '三', '四', '五', '六', '日']

export const airportById = Object.fromEntries(airports.map(item => [item.id, item]))
export const clusterById = Object.fromEntries(clusters.map(item => [item.id, item]))
export const ewZoneById = Object.fromEntries(ewZones.map(item => [item.id, item]))

export function parseClockMinutes(clock) {
  const [h, m] = String(clock).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function formatClock(minute, offsetHours = 0) {
  const normalized = ((Math.round(minute + offsetHours * 60) % 1440) + 1440) % 1440
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0')
  const mm = String(normalized % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

export function localWaveOf(utcStartMinute, tzOffset = 1) {
  const lm = ((utcStartMinute + tzOffset * 60) % 1440 + 1440) % 1440
  if (lm >= 300 && lm < 720) return 'morning'
  if (lm >= 720 && lm < 1080) return 'afternoon'
  return 'night'
}

export function overlapsHourWindow(utcStart, utcEnd, tzOffset, startHr, endHr) {
  if (startHr <= 0 && endHr >= 24) return true
  const off = tzOffset * 60
  const a = utcStart + off
  const b = utcEnd + off
  const ws = startHr * 60
  const we = endHr * 60
  for (const shift of [-1440, 0, 1440]) {
    if (Math.max(a, ws + shift) < Math.min(b, we + shift)) return true
  }
  return false
}

// 标准化全量航迹样本对象
export const flights = rawSessions.map((item, idx) => {
  let prev = 0
  const points = item.pts.map(([clock, lat, lon, altitude, speed, heading]) => {
    let minute = parseClockMinutes(clock)
    while (minute < prev) minute += 1440
    prev = minute
    return { minute, clock, coords: [lon, lat], altitude, speed, heading }
  })
  const maxAltitude = Math.max(...points.map(p => p.altitude))
  const altBand = maxAltitude < 25000 ? 'LOW_MID' : maxAltitude < 40000 ? 'HIGH' : 'VHIGH'
  const start = points[0].minute
  const end = points.at(-1).minute
  const sampleDates = Array.from({ length: OBSERVATION_WINDOW.days }, (_, d) =>
    new Date(Date.UTC(2026, 10, 30 + d)).toISOString().slice(0, 10))
  const eligible = sampleDates.filter((_, d) => item.days.includes((d % 7) + 1))
  return {
    id: item.id,
    clusterId: item.clusterId,
    callsign: item.cs,
    hex: item.hex,
    reg: AIRCRAFT_REG_MAP[item.hex] || '未公开',
    acType: item.acType,
    acTypeDesc: AIRCRAFT_TYPE_DESC[item.acType] || item.acType,
    typeCat: item.typeCat,
    typeCatLabel: TYPE_CAT_META[item.typeCat]?.short || item.acType,
    countryIso: item.countryIso,
    countryName: COUNTRY_NAME_MAP[item.countryIso] || item.countryIso,
    operator: item.op,
    mil: item.mil,
    hasOd: item.hasOd,
    route: item.route,
    origin: item.originAp || null,
    destination: item.destAp || null,
    days: item.days,
    cnt: item.cnt,
    points,
    start,
    end,
    duration: Math.max(10, end - start),
    maxAltitude,
    altBand,
    sampleDate: eligible[idx % Math.max(1, eligible.length)] || sampleDates[0],
  }
})

export const flightById = Object.fromEntries(flights.map(item => [item.id, item]))

// 仅允许进入 单架次航迹档案 (flight) 与 机场与基地档案 (airport)，不提供航空器个体档案路由
const archiveRecords = {
  flight: flightById,
  airport: airportById,
}

export function archiveUrl(kind, id) {
  if (!Object.hasOwn(archiveRecords, kind) || !id) return adsbHome
  return `${adsbHome}/${kind}/${encodeURIComponent(id)}`
}

export function readAdsbRoute(hash) {
  const path = String(hash || adsbHome).split('?')[0]
  if (path === adsbHome || path === `${adsbHome}/`) return { kind: 'overview', item: null }
  const segments = path.slice(adsbHome.length + 1).split('/')
  const [kind, rawId, extra] = segments
  const id = rawId ? decodeURIComponent(rawId) : ''
  if (extra !== undefined || !Object.hasOwn(archiveRecords, kind) || !Object.hasOwn(archiveRecords[kind], id)) {
    return { kind: 'missing', item: null }
  }
  return { kind, item: archiveRecords[kind][id] }
}

export function airportCodesOf(flight) {
  return [...new Set([flight.origin, flight.destination].filter(code => code && airportById[code]))]
}

export function inferGeoRegion(lat, lon) {
  if (lon >= 20 && lat >= 47) return '波兰东北—波罗的海东翼走廊'
  if (lon >= 7 && lon < 20 && lat >= 49) return '德国中部—波兰西翼高空走廊'
  if (lon >= 20 && lat >= 37 && lat < 47) return '巴尔干半岛—爱琴海空域走廊'
  if (lon >= 20 && lat < 37) return '东地中海—塞浦路斯近海空域'
  if (lon >= 11 && lon < 20 && lat >= 35.5 && lat < 40.5) return '西西里海峡—马耳他巡逻空域'
  if (lon >= 11 && lon < 20 && lat >= 40.5 && lat < 49) return '意大利半岛—亚得里亚海走廊'
  if (lon >= 11 && lon < 20 && lat < 35.5) return '利比亚的黎波里外海—中地中海区'
  if (lon >= 9 && lon < 12.5 && lat >= 33.8 && lat < 38.5) return '突尼斯湾—迦太基进近空域'
  if (lon >= 0 && lon < 9 && lat >= 47.4) return '巴黎大区终端与进近空域'
  if (lon >= 0 && lon < 9 && lat >= 43 && lat < 47.4) return '法南图卢兹—普罗旺斯走廊'
  if (lon >= 0 && lon < 9 && lat >= 38.5 && lat < 43) return '西地中海—巴利阿里群岛东侧海空'
  if (lon >= 0 && lon < 9 && lat >= 34.5 && lat < 38.5) return '阿尔及利亚北部沿海—阿尔及尔空域'
  if (lon >= 9 && lon < 16 && lat >= 34.5 && lat < 38.5) return '突尼斯—阿尔及利亚边境空域'
  if (lon >= -3.2 && lon < 0 && lat >= 37 && lat < 39.8) return '西班牙穆尔西亚—阿利坎特空域 (LELC)'
  if (lon >= -10 && lon < 0 && lat >= 39.8 && lat < 47.5) return '伊比利亚中部—比斯开湾走廊'
  if (lon < 0 && lat >= 35 && lat < 37.5) return '直布罗陀海峡—阿尔沃兰海走廊'
  if (lon < 0 && lat < 35) return '摩洛哥卡萨布兰卡—大西洋东岸外海'
  return '欧洲—地中海主航路空域'
}

export function interpolateFlight(flight, targetUtcMin) {
  if (!flight || !flight.points.length) return null
  if (targetUtcMin < flight.start || targetUtcMin > flight.end) return null
  const pts = flight.points
  const passedCoords = []
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i]
    if (cur.minute <= targetUtcMin) passedCoords.push(cur.coords)
    if (i < pts.length - 1) {
      const next = pts[i + 1]
      if (targetUtcMin >= cur.minute && targetUtcMin <= next.minute) {
        const ratio = next.minute === cur.minute ? 0 : (targetUtcMin - cur.minute) / (next.minute - cur.minute)
        const lon = cur.coords[0] + (next.coords[0] - cur.coords[0]) * ratio
        const lat = cur.coords[1] + (next.coords[1] - cur.coords[1]) * ratio
        const altitude = Math.round(cur.altitude + (next.altitude - cur.altitude) * ratio)
        const speed = Math.round(cur.speed + (next.speed - cur.speed) * ratio)
        const deltaHdg = ((next.heading - cur.heading + 540) % 360) - 180
        const heading = Math.round((cur.heading + deltaHdg * ratio + 360) % 360)
        passedCoords.push([lon, lat])
        return {
          minute: targetUtcMin,
          coords: [lon, lat],
          altitude,
          speed,
          heading,
          region: inferGeoRegion(lat, lon),
          passedCoords,
        }
      }
    }
  }
  const last = pts.at(-1)
  return {
    minute: flight.end,
    coords: last.coords,
    altitude: last.altitude,
    speed: last.speed,
    heading: last.heading,
    region: inferGeoRegion(last.coords[1], last.coords[0]),
    passedCoords,
  }
}

export function matchFlightAttributes(flight, filter) {
  if (filter.kind === 'civ' && flight.mil) return false
  if (filter.kind === 'mil' && !flight.mil) return false
  if (filter.country) {
    if (filter.country === 'NATO') {
      if (!['NL', 'DE'].includes(flight.countryIso)) return false
    } else if (filter.country === 'MAG') {
      if (!['MA', 'LY', 'MT', 'TN'].includes(flight.countryIso)) return false
    } else if (flight.countryIso !== filter.country) {
      return false
    }
  }
  if (filter.typeCat && flight.typeCat !== filter.typeCat) return false
  if (filter.altBand && flight.altBand !== filter.altBand) return false
  if (filter.odState === 'HAS_OD' && !flight.hasOd) return false
  if (filter.odState === 'NO_OD' && flight.hasOd) return false
  if (!overlapsHourWindow(flight.start, flight.end, filter.tzOffset, filter.startHr, filter.endHr)) return false

  const kw = String(filter.keyword || '').trim().toLowerCase()
  if (kw) {
    const apText = airportCodesOf(flight).map(code => `${code} ${airportById[code]?.name || ''}`).join(' ')
    const hay = `${flight.id} ${flight.hex} ${flight.reg} ${flight.callsign} ${flight.route} ${flight.operator} ${flight.acType} ${flight.countryIso} ${flight.countryName} ${apText}`.toLowerCase()
    const terms = kw.split(/\s+/).filter(Boolean)
    if (!terms.every(term => hay.includes(term))) return false
  }
  return true
}

function scaledCountForDays(flight, daysSet) {
  const matched = flight.days.filter(d => daysSet.has(d)).length
  if (matched === 0) return 0
  return Math.max(1, Math.round(flight.cnt * (matched / flight.days.length)))
}

export function computeGlobalView(filter) {
  const daysSet = new Set(filter.days)
  const weeklyRhythm = [1, 2, 3, 4, 5, 6, 7].map(day => ({ day, civ: 0, mil: 0 }))
  const matchedFlights = []

  for (const flight of flights) {
    if (!matchFlightAttributes(flight, filter)) continue
    for (const d of flight.days) {
      const perDay = scaledCountForDays(flight, new Set([d]))
      if (flight.mil) weeklyRhythm[d - 1].mil += perDay
      else weeklyRhythm[d - 1].civ += perDay
    }
    const matchedDays = flight.days.filter(d => daysSet.has(d))
    if (!matchedDays.length) continue
    const scaledCnt = scaledCountForDays(flight, daysSet)
    matchedFlights.push({
      ...flight,
      matchedDays,
      scaledCnt,
      wave: localWaveOf(flight.start, filter.tzOffset),
    })
  }

  const activeDayRatio = Math.max(1, filter.days.length) / 7
  const effDays = Math.max(1, OBSERVATION_WINDOW.days * activeDayRatio)

  const clusterSummaries = clusters.map(cl => {
    const sessList = matchedFlights.filter(f => f.clusterId === cl.id).sort((a, b) => a.start - b.start)
    if (!sessList.length) return null
    const totalCnt = sessList.reduce((sum, f) => sum + f.scaledCnt, 0)
    const dailyAvg = (totalCnt / effDays).toFixed(1)
    const hexSet = new Set(sessList.map(f => f.hex))
    const csSet = new Set(sessList.map(f => f.callsign))
    const activeWeekdays = [1, 2, 3, 4, 5, 6, 7].map(d => sessList.some(f => f.matchedDays.includes(d)))
    const waveCounts = { morning: 0, afternoon: 0, night: 0 }
    const hexTrips = {}
    for (const f of sessList) {
      waveCounts[f.wave] += f.scaledCnt
      hexTrips[f.hex] = (hexTrips[f.hex] || 0) + f.scaledCnt
    }
    const sortedHex = Object.entries(hexTrips).sort((a, b) => b[1] - a[1])
    const topHex = sortedHex[0]?.[0] || '—'
    const topHexPct = totalCnt > 0 && sortedHex[0] ? Math.round((sortedHex[0][1] / totalCnt) * 100) : 0
    const activeWaves = [waveCounts.morning, waveCounts.afternoon, waveCounts.night].filter(v => v > 0).length

    let scheduleMode = {
      tag: '双机定班 · 规律波次',
      tone: 'sky',
      desc: `固定 ${hexSet.size} 架主力飞机按早/午固定时刻分工执飞（头号机 ${topHex} 占 ${topHexPct}%）`,
    }
    if (hexSet.size >= 3 && topHexPct <= 60) {
      scheduleMode = {
        tag: '多机轮班 · 固定时刻',
        tone: 'sky',
        desc: `时刻随呼号固定：由 ${hexSet.size} 架飞机轮流套飞 ${csSet.size} 组呼号（单机最高仅占 ${topHexPct}%）`,
      }
    } else if (hexSet.size <= 2 && cl.mil) {
      scheduleMode = {
        tag: '专机包干 · 按需波次',
        tone: 'amber',
        desc: `专属军特通道：仅 ${hexSet.size} 架固定飞机 (${[...hexSet].join('/')}) 包揽，随任务切换 ${csSet.size} 个呼号`,
      }
    } else if (hexSet.size === 1 && csSet.size >= 2) {
      scheduleMode = {
        tag: '单机多号 · 专线包干',
        tone: 'emerald',
        desc: `单架航空器 (${topHex}) 交替使用 ${csSet.size} 组呼号独立执飞 ${activeWaves} 个发班波次`,
      }
    } else if (hexSet.size === 1) {
      scheduleMode = {
        tag: '单机定线 · 固定班期',
        tone: 'emerald',
        desc: `单架固定航空器 (${topHex}) 定时执飞固定呼号与波次`,
      }
    }

    // 48 槽位（每 30 分钟）24h 多机接力覆盖与跨零点连续执勤空窗分析
    const slots = Array(48).fill(0)
    for (const f of sessList) {
      const sLoc = ((f.start + filter.tzOffset * 60) % 1440 + 1440) % 1440
      const dur = Math.max(30, Math.min(1440, f.duration))
      const startSlot = Math.floor(sLoc / 30)
      const count = Math.max(1, Math.ceil(dur / 30))
      for (let k = 0; k < count; k++) slots[(startSlot + k) % 48] += 1
    }
    const coveredSlots = slots.filter(v => v >= 1).length
    const overlapSlots = slots.filter(v => v >= 2).length
    const rawGaps = []
    let gStart = -1
    for (let i = 0; i < 48; i++) {
      if (slots[i] === 0) {
        if (gStart === -1) gStart = i
      } else if (gStart !== -1) {
        rawGaps.push({ s: gStart, e: i, len: i - gStart, crossMidnight: false })
        gStart = -1
      }
    }
    if (gStart !== -1) rawGaps.push({ s: gStart, e: 48, len: 48 - gStart, crossMidnight: false })
    if (rawGaps.length >= 2 && rawGaps[0].s === 0 && rawGaps.at(-1).e === 48) {
      const first = rawGaps.shift()
      const last = rawGaps.pop()
      rawGaps.push({ s: last.s, e: first.e, len: last.len + first.len, crossMidnight: true })
    }
    const fmtSlot = idx => {
      if (idx === 48) return '24:00'
      const m = (idx % 48) * 30
      return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
    }
    const sortedGaps = rawGaps.sort((a, b) => b.len - a.len).map(gp => ({
      ...gp,
      hours: (gp.len * 0.5).toFixed(1),
      label: gp.len === 48
        ? '全天 24.0h 无观测活动'
        : `${fmtSlot(gp.s)}–${gp.crossMidnight ? '次日' : ''}${fmtSlot(gp.e)} (${(gp.len * 0.5).toFixed(1)}h)`,
    }))
    const allZoneFlights = flights.filter(f => f.clusterId === cl.id)
    const silentDays = [1, 2, 3, 4, 5, 6, 7]
      .filter(d => !allZoneFlights.some(f => f.days.includes(d)))
      .map(d => weekdays[d - 1])

    const relayProfile = {
      slots,
      coveredHours: (coveredSlots * 0.5).toFixed(1),
      overlapHours: (overlapSlots * 0.5).toFixed(1),
      coveragePct: Math.round((coveredSlots / 48) * 100),
      mainGapText: sortedGaps[0]?.label || '全天 24h 连续接力',
      subGapText: sortedGaps[1] && sortedGaps[1].len >= 2 ? sortedGaps[1].label : '',
      silentDaysText: silentDays.length ? `${silentDays.join(' / ')} 常态静默` : '全周 7 天均有覆盖',
    }

    // 关联机场集合与运力轮飞池
    const apSet = new Set()
    const poolMap = {}
    for (const f of sessList) {
      if (f.origin && airportById[f.origin]) apSet.add(f.origin)
      if (f.destination && airportById[f.destination]) apSet.add(f.destination)
      if (cl.airportLink && airportById[cl.airportLink]) apSet.add(cl.airportLink)
      if (!poolMap[f.hex]) {
        poolMap[f.hex] = {
          hex: f.hex,
          reg: f.reg,
          acType: f.acType,
          countryIso: f.countryIso,
          operator: f.operator,
          trips: 0,
          callsigns: new Set(),
          waves: { morning: 0, afternoon: 0, night: 0 },
          sampleFlightId: f.id,
          isWetLease: f.operator.includes('湿租') || (cl.airportLink === 'DAAG' && !['DZ', 'FR', 'TR'].includes(f.countryIso)),
        }
      }
      poolMap[f.hex].trips += f.scaledCnt
      poolMap[f.hex].callsigns.add(f.callsign)
      poolMap[f.hex].waves[f.wave] += f.scaledCnt
    }
    const fleetPool = Object.values(poolMap)
      .map(p => ({ ...p, callsigns: [...p.callsigns], pct: Math.round((p.trips / Math.max(1, totalCnt)) * 100) }))
      .sort((a, b) => b.trips - a.trips)

    return {
      ...cl,
      flights: sessList,
      totalCnt,
      dailyAvg,
      hexCount: hexSet.size,
      csCount: csSet.size,
      activeWeekdays,
      waveCounts,
      topHex,
      topHexPct,
      scheduleMode,
      relayProfile,
      airports: [...apSet],
      fleetPool,
    }
  }).filter(Boolean).sort((a, b) => b.totalCnt - a.totalCnt)

  const corridorClusters = clusterSummaries.filter(c => c.mode === 'CORRIDOR')
  const zoneClusters = clusterSummaries.filter(c => c.mode === 'ZONE')

  const kw = String(filter.keyword || '').trim().toLowerCase()
  const matchedEwZones = ewZones.filter(ez => {
    if (!kw) return true
    const textHit = `${ez.title} ${ez.badge} ${ez.plainSummary}`.toLowerCase().includes(kw)
    const flightHit = ez.affectedFlights.some(af => matchedFlights.some(f => f.id === af.flightId || f.hex === af.hex))
    return textHit || flightHit
  })

  const totalSorties = matchedFlights.reduce((sum, f) => sum + f.scaledCnt, 0)
  const milSorties = matchedFlights.filter(f => f.mil).reduce((sum, f) => sum + f.scaledCnt, 0)
  const uniqueHex = new Set(matchedFlights.map(f => f.hex)).size
  const uniqueCs = new Set(matchedFlights.map(f => f.callsign)).size
  const waveTotals = { morning: 0, afternoon: 0, night: 0 }
  for (const f of matchedFlights) waveTotals[f.wave] += f.scaledCnt

  const typeOrder = ['AIRLINER', 'TANKER_TRANS', 'ISR_PATROL', 'TRAINER_TAC']
  const typeStats = typeOrder.map(key => {
    const cnt = matchedFlights.filter(f => f.typeCat === key).reduce((sum, f) => sum + f.scaledCnt, 0)
    return {
      key,
      label: TYPE_CAT_META[key].label,
      short: TYPE_CAT_META[key].short,
      color: TYPE_CAT_META[key].color,
      cnt,
      pct: totalSorties > 0 ? Math.round((cnt / totalSorties) * 100) : 0,
    }
  })

  const countryMap = {}
  for (const f of matchedFlights) countryMap[f.countryIso] = (countryMap[f.countryIso] || 0) + f.scaledCnt
  const countryStats = Object.entries(countryMap)
    .map(([code, cnt]) => ({
      code,
      name: COUNTRY_NAME_MAP[code] || code,
      cnt,
      pct: totalSorties > 0 ? Math.round((cnt / totalSorties) * 100) : 0,
    }))
    .sort((a, b) => b.cnt - a.cnt)
    .slice(0, 6)

  // 关联机场与基地聚合名录
  const apMap = {}
  for (const f of matchedFlights) {
    for (const code of airportCodesOf(f)) {
      if (!apMap[code]) {
        apMap[code] = { ...airportById[code], opsCnt: 0, hexSet: new Set(), sampleFlightId: f.id }
      }
      apMap[code].opsCnt += f.scaledCnt
      apMap[code].hexSet.add(f.hex)
    }
  }
  const hasNarrowFilter = Boolean(kw || filter.country || filter.kind || filter.typeCat || filter.altBand || filter.odState)
  if (!hasNarrowFilter) {
    for (const ap of airports) {
      if (!apMap[ap.id]) {
        apMap[ap.id] = { ...ap, opsCnt: 4, hexSet: new Set(['—']), sampleFlightId: flights[0]?.id || '' }
      }
    }
  }
  const airportTargets = Object.values(apMap)
    .map(a => ({ ...a, uniqueAc: a.hexSet.has('—') ? 2 : a.hexSet.size }))
    .sort((a, b) => b.opsCnt - a.opsCnt || a.id.localeCompare(b.id))

  return {
    matchedFlights,
    clusters: clusterSummaries,
    corridorClusters,
    zoneClusters,
    ewZones: matchedEwZones,
    weeklyRhythm,
    totalSorties,
    milSorties,
    milPct: totalSorties > 0 ? Math.round((milSorties / totalSorties) * 100) : 0,
    uniqueHex,
    uniqueCs,
    waveTotals,
    typeStats,
    countryStats,
    airportTargets,
  }
}
