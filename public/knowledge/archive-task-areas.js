(function (global) {
  'use strict'

  const storagePrefix = 'knowledge:task-area:'
  const source = '航迹发现演示'
  const categories = ['盘旋巡航', '区域观测', '训练演练', '其他']
  const day = 86400000
  const radians = Math.PI / 180
  const distance = (a, b) => Math.hypot((b.lon - a.lon) * Math.cos((a.lat + b.lat) * radians / 2), b.lat - a.lat)

  function demoLoop(points, index, radius = .11 + (index % 3) * .013) {
    const first = 15, last = 31
    const exit = Math.min(last + 6, points.length - 1)
    const anchor = points[Math.floor((first + last) / 2)]
    return points.map((point, i) => {
      if (i < first - 4 || i >= exit) return point
      if (i < first || i > last) {
        const weight = i < first ? (i - (first - 5)) / 5 : (exit - i) / (exit - last)
        return { ...point, lon: point.lon + (anchor.lon - point.lon) * weight, lat: point.lat + (anchor.lat - point.lat) * weight }
      }
      const angle = (i - first) * Math.PI * 2 / (last - first)
      return { ...point, lon: anchor.lon + radius * (Math.cos(angle) - 1) / Math.cos(anchor.lat * radians), lat: anchor.lat + radius * Math.sin(angle) }
    })
  }

  function history(selected, data) {
    if (selected.type === 'comm_object') return data.communicationHistory(selected)
    const missions = data.query(selected, 60).sort((a, b) => a.start - b.start).slice(-8)
    if (missions.length) {
      return missions.map((mission, index) => {
        const points = data.track(mission)
        const addDemoLoop = selected.type !== 'fused_elec_object' && index % 2 === (missions.length - 1) % 2
        return { id: mission.id, points: addDemoLoop ? demoLoop(points, index) : points }
      })
    }
    const { points } = data.targetProfile({ points: [] })
    return [4, 0].map((days, index) => ({
      id: `DEMO-${index + 1}`,
      points: demoLoop(points.map(point => ({ ...point, time: point.time - days * day })), index),
    }))
  }

  function findLoop(points) {
    let best
    for (let i = 0; i + 8 < points.length; i++) {
      const first = points[i]
      const range = points.slice(i, i + 23)
      let traveled = 0, turn = 0, lastHeading
      for (let j = 1; j < range.length; j++) {
        const from = range[j - 1], to = range[j]
        const step = distance(from, to)
        if (step < .0001) continue
        const heading = Math.atan2(to.lat - from.lat, (to.lon - from.lon) * Math.cos(first.lat * radians))
        if (lastHeading != null) turn += Math.atan2(Math.sin(heading - lastHeading), Math.cos(heading - lastHeading))
        lastHeading = heading
        traveled += step
        if (j < 8 || to.time - first.time < 300000 || traveled < .10 || Math.abs(turn) < 5) continue
        const closure = distance(first, to) / traveled
        if (closure <= .16 && (!best || closure < best.closure)) best = { closure, points: range.slice(0, j + 1) }
      }
    }
    return best?.points
  }

  function recommendations(selected, tracks) {
    const groups = []
    for (const { id, points } of tracks) {
      const loop = findLoop(points)
      if (!loop) continue
      const [first, last] = [loop[0], loop.at(-1)]
      const lon = loop.reduce((sum, point) => sum + point.lon, 0) / loop.length
      const lat = loop.reduce((sum, point) => sum + point.lat, 0) / loop.length
      const group = groups.find(area => distance(area, { lon, lat }) <= .20)
      const evidence = { id, start: first.time, end: last.time }
      if (group) {
        group.points.push(...loop)
        group.evidence.push(evidence)
      } else groups.push({ lon, lat, points: loop, evidence: [evidence] })
    }
    return groups.map(({ points, evidence }, index) => {
      const lon = points.map(point => point.lon), lat = points.map(point => point.lat), height = points.map(point => point.height)
      const west = Math.min(...lon) - .024, east = Math.max(...lon) + .024
      const south = Math.min(...lat) - .024, north = Math.max(...lat) + .024
      return {
        id: `active_area-discovered-${selected.id}-${evidence[0].id}`, name: `盘旋任务区 ${String(index + 1).padStart(2, '0')}`,
        type: 'active_area', category: categories[0], source,
        target: { id: selected.id, name: selected.name, model: selected.model, type: selected.type },
        evidence, lon: (west + east) / 2, lat: (south + north) / 2,
        lower: Math.min(...height), upper: Math.max(...height), vertices: [[west, south], [east, south], [east, north], [west, north]],
      }
    })
  }

  function flightPhases(points, airports) {
    const closest = point => {
      const match = airports.reduce((nearest, airport) => {
        const gap = distance(point, airport)
        return gap < nearest.gap ? { airport, gap } : nearest
      }, { airport: null, gap: .08 })
      return match.airport
    }
    const departure = closest(points[0])
    const arrival = closest(points.at(-1))
    const loop = findLoop(points)
    if (!loop) return { departure, arrival, legs: [] }
    const start = points.indexOf(loop[0]), end = points.indexOf(loop.at(-1))
    const legs = [
      { id: 'outbound', name: '出航航线', color: '#64b8ff', points: points.slice(0, start + 1) },
      { id: 'mission', name: '任务航线', color: '#47dfb1', points: loop },
      { id: 'return', name: '返航航线', color: '#f5bd69', points: points.slice(end) },
    ].filter(leg => leg.points.length > 1)
    return { departure, arrival, legs }
  }

  function list(storage) {
    try {
      storage ??= global.localStorage
      return Array.from({ length: storage.length }, (_, index) => storage.key(index))
        .filter(key => key?.startsWith(storagePrefix))
        .map(key => {
          try { return JSON.parse(storage.getItem(key)) } catch { return null }
        })
        .filter(area => area?.type === 'active_area' && typeof area.id === 'string' && typeof area.name === 'string' &&
          typeof area.target?.id === 'string' && Number.isFinite(area.savedAt) && Number.isFinite(area.lon) && Number.isFinite(area.lat) &&
          Array.isArray(area.vertices) && area.vertices.length >= 3 && area.vertices.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) &&
          Array.isArray(area.evidence) && area.evidence.length && area.evidence.every(item => typeof item?.id === 'string' && Number.isFinite(item.start) && Number.isFinite(item.end)))
        .sort((a, b) => b.savedAt - a.savedAt || a.id.localeCompare(b.id))
    } catch { return [] }
  }

  function save(area, { name, category, notes }) {
    const record = { ...area, name: name.trim(), category, notes: notes.trim(), savedAt: Date.now() }
    if (!record.name || !categories.includes(category)) throw new Error('请填写区域名称并选择任务类型。')
    const storage = global.localStorage
    const key = storagePrefix + area.id
    const previous = list(storage).find(item => item.id === area.id)
    if (previous) return previous
    storage.setItem(key, JSON.stringify(record))
    return record
  }

  global.KnowledgeTaskAreas = { storagePrefix, categories, demoLoop, history, recommendations, flightPhases, list, save }
})(globalThis)
