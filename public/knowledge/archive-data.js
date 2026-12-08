/* Business-shaped, deterministic TRAINING data. Not actual military activity. */
(function (global) {
  'use strict'
  const taskAreas = global.KnowledgeTaskAreas
  const dayMs = 86400000
  const end = Date.UTC(2026, 9, 29, 23, 59, 59)
  const iso = value => new Date(value).toISOString().slice(0, 10)
  const stamp = value => new Date(value).toISOString().slice(0, 19).replace('T', ' ')
  const pad = n => String(n).padStart(4, '0')
  const models = ['F-16C/D Fighting Falcon', 'Mirage 2000-5', 'F-15C Eagle', 'Su-30MKK', 'C-130J-30']
  const countries = ['摩洛哥', '法国', '美国']
  const routeNames = ['四月主航线', '联合编队训练航线', '区域观测航线', '常规巡航航线', '设备标定航线', '综合验证航线', '日常保障航线']
  const airports = [
    { name: '本格里尔空军基地', lon: -7.910833, lat: 32.130556, elevation: 430, code: 'GM-MG', capacity: 16 },
    { name: '北部保障机场', lon: -5.72, lat: 34.21, elevation: 580, code: 'TR-N01', capacity: 12 },
    { name: '沿海训练机场', lon: -6.81, lat: 33.96, elevation: 95, code: 'TR-C02', capacity: 20 },
    { name: '西部备降机场', lon: -9.13, lat: 30.62, elevation: 75, code: 'TR-W03', capacity: 10 },
    ...Array.from({ length: 5 }, (_, i) => ({ name: ['东部训练机场', '南部保障机场', '中部转场机场', '山地备降机场', '沿海保障机场'][i], lon: -6.9 + i * .21, lat: 31.1 + i * .3, elevation: 280 + i * 65, code: `TR-A0${i + 4}`, capacity: 12 + i * 2 })),
    { name: '阿尔及尔胡阿里·布迈丁国际机场', lon: 3.2154, lat: 36.691, code: 'DAAG', iata: 'ALG', country: '阿尔及利亚' },
  ].map((a, i) => ({ country: '摩洛哥', ...a, id: `airport-${pad(i + 1)}`, type: 'airport', index: i }))
  const areas = Array.from({ length: 15 }, (_, i) => {
    const lon = -7.5 + (i % 5) * .38, lat = 32.15 + Math.floor(i / 5) * .38
    const vertices = [[lon - .25, lat - .12], [lon + .11, lat - .2], [lon + .29, lat + .21], [lon - .18, lat + .3]]
    return { id: `active_area-${pad(i + 1)}`, type: 'active_area', name: i === 0 ? 'F-16编队任务训练区' : ['北部协同训练区', '沿海观测区', '中部巡航区', '联合验证区'][i % 4] + ` ${String(i + 1).padStart(2, '0')}`, lon, lat, vertices, category: ['编队训练', '区域观测', '常规巡航'][i % 3], lower: 3000, upper: 10500, index: i }
  })
  const routes = routeNames.map((name, i) => ({ id: `main_route-${pad(i + 1)}`, type: 'main_route', name, areaId: areas[i % 5].id, origin: airports[i % 4].id, destination: airports[(i + 1) % 4].id, index: i }))
  const targets = Array.from({ length: 731 }, (_, i) => ({ id: `elec_object-${pad(i + 1)}`, type: 'elec_object', name: `${models[i % models.length].split(' ')[0]} 训练目标 ${String(i + 1).padStart(3, '0')}`, model: models[i % models.length], country: countries[i % 3], platform: i % 5 === 4 ? '运输机' : '战斗机', radar: ['脉冲多普勒搜索', '跟踪搜索', '地形测绘', '低功率搜索'][i % 4], link: ['Link 16', 'VHF语音', 'UHF数据链'][i % 3], index: i }))
  const radarTargets = Array.from({ length: 90 }, (_, index) => {
    const variant = ['甲', '乙', '丙'][index % 3]
    return {
      id: `radar_object-${pad(index + 1)}`,
      type: 'radar_object',
      name: `雷达目标 · ${String(index + 1).padStart(3, '0')}`,
      number: String(200001 + index),
      model: `演示空中目标 ${variant}型`,
      platformModel: `演示飞行平台 ${variant}型`,
      platform: ['固定翼飞机', '直升机', '无人机'][index % 3],
      radar: `演示观测雷达 ${variant}型`,
      index,
    }
  })
  const hasTargetProfile = type => type === 'elec_object' || type === 'radar_object'
  const hasTargetStatus = type => hasTargetProfile(type) || type === 'comm_object' || type === 'fused_elec_object'
  const fusedTargets = targets.slice(0, 12).map((source, index) => {
    const category = ['战斗机', '侦察机', '运输机'][index % 3]
    return {
      id: `fused_elec_object-${pad(index + 1)}`, type: 'fused_elec_object',
      name: `融合${category} · ${String(index + 1).padStart(3, '0')}`, number: String(400001 + index),
      model: `演示${category} ${['甲', '乙', '丙'][Math.floor(index / 3) % 3]}型`, category,
      threat: ['中', '低', '低', '高'][index % 4], country: source.country,
      affiliation: index % 3 === 2 ? '民用' : '军用', identity: ['未知', '友方', '中立', '敌方'][index % 4],
      sourceId: source.id, sources: 3,
    }
  })
  const byId = new Map([...airports, ...areas, ...routes, ...targets, ...radarTargets, ...fusedTargets].map(entity => [entity.id, entity]))
  const missions = []
  for (let day = 0; day < 60; day++) {
    const midnight = Date.UTC(2026, 7, 31 + day)
    for (let slot = 0; slot < 5 + day % 6; slot++) {
      const route = routes[(day + slot) % routes.length]
      const target = targets[(day * 7 + slot * 3) % 36]
      const start = midnight + (5 + (slot * 2 + day % 3) % 15) * 3600000 + (slot * 7 % 50) * 60000
      const duration = 42 + (day * 11 + slot * 13) % 79
      missions.push({ id: `TRK-${iso(midnight).replaceAll('-', '')}-${String(slot + 1).padStart(3, '0')}`, targetId: target.id, routeId: route.id, areaId: route.areaId, origin: route.origin, destination: route.destination, start, end: start + duration * 60000, duration, date: iso(start), peakHeight: 5400 + (day * 431 + slot * 697) % 5100, cruiseSpeed: 290 + (slot * 23 + day * 9) % 170, radar: target.radar, link: target.link, source: ['雷达航迹融合', '电子侦察关联', '多源交叉校核'][slot % 3], quality: 87 + (day + slot) % 12 })
    }
  }
  const radarObservations = new Map(radarTargets.map(target => {
    const rows = Array.from({ length: 5 }, (_, index) => {
      const example = missions[(target.index + radarTargets.length * index) % missions.length]
      return { ...example, id: `RDR-${pad(target.index + 1)}-${index + 1}`, targetId: target.id, radar: target.radar, link: '', source: '雷达观测样例' }
    })
    return [target.id, rows]
  }))
  const fusedObservations = new Map(fusedTargets.map(target => [target.id, missions.filter(row => row.targetId === target.sourceId)
    .map(row => ({ ...row, id: `FUS-${target.number}-${row.id}`, targetId: target.id, source: '融合航迹样例' }))]))
  const observationsById = new Map([...missions, ...Array.from(radarObservations.values()).flat(), ...Array.from(fusedObservations.values()).flat()].map(row => [row.id, row]))
  function entity(id) {
    if (!id) return null
    const known = byId.get(id)
    if (known) return known
    const area = taskAreas.list().find(item => item.id === id || item.target.id === id)
    return area?.id === id ? area : area?.target || null
  }
  function observation(id) {
    const known = observationsById.get(id)
    if (known) return known
    const sample = /^通信观测-(\d{4}-\d{2}-\d{2})-(.+)$/.exec(id)
    if (!sample) return null
    const time = Date.parse(`${sample[1]}T00:00:00Z`)
    if (!Number.isFinite(time) || time > end) return null
    return communicationObservation(sample[2], time)
  }
  function dayRange(days = 30, month = '') {
    if (month) { const [year, m] = month.split('-').map(Number); return [Date.UTC(year, m - 1, 1), Math.min(end, Date.UTC(year, m, 1) - 1)] }
    return [Date.UTC(2026, 9, 30 - days), end]
  }
  function matches(mission, selected) {
    if (hasTargetProfile(selected.type) || selected.type === 'fused_elec_object') return mission.targetId === selected.id
    if (selected.type === 'airport') return mission.origin === selected.id || mission.destination === selected.id
    if (selected.type === 'active_area') return mission.areaId === selected.id
    if (selected.type === 'main_route') return mission.routeId === selected.id
    return false
  }
  function query(selected, days = 30, month = '') {
    return queryRange(selected, dayRange(days, month))
  }
  function queryRange(selected, [from, to]) {
    if (selected.type === 'active_area' && selected.savedAt) {
      return selected.evidence.map(item => observation(item.id)).filter(mission => mission && mission.start >= from && mission.start <= to)
        .sort((a, b) => a.start - b.start)
    }
    const rows = selected.type === 'radar_object' ? radarObservations.get(selected.id) || []
      : selected.type === 'fused_elec_object' ? fusedObservations.get(selected.id) || [] : missions
    return rows.filter(m => m.start >= from && m.start <= to && matches(m, selected))
  }
  function track(mission) {
    if (!mission) return []
    if (mission.points) return mission.points
    const a = entity(mission.origin), b = entity(mission.destination), area = entity(mission.areaId)
    const waypoints = [[a.lon, a.lat], [area.lon - .2, area.lat - .1], [area.lon, area.lat + .22], [area.lon + .18, area.lat], [b.lon, b.lat]]
    const points = Array.from({ length: 50 }, (_, i) => {
      const progress = i / 49, phase = progress * 4, segment = Math.min(3, Math.floor(phase)), f = phase - segment
      const pointA = waypoints[segment], pointB = waypoints[segment + 1]
      const envelope = Math.min(1, progress * 7, (1 - progress) * 7)
      const dx = Math.sin(i * .45 + mission.quality) * .002, dy = Math.cos(i * .4 + mission.quality) * .0018
      return { index: i + 1, time: mission.start + progress * (mission.end - mission.start), lon: +(pointA[0] + (pointB[0] - pointA[0]) * f + dx).toFixed(5), lat: +(pointA[1] + (pointB[1] - pointA[1]) * f + dy).toFixed(5), height: Math.round(430 + envelope * (mission.peakHeight - 430) + Math.sin(i * .38) * 130), speed: Math.round(115 + envelope * (mission.cruiseSpeed - 115) + Math.sin(i * .7) * 12), deviation: Math.round(Math.hypot(dx * Math.cos(pointA[1] * Math.PI / 180), dy) * 111320) }
    })
    return mission.targetId.startsWith('fused_elec_object-') ? taskAreas.demoLoop(points, 0) : points
  }
  function targetProfile(ctx) {
    const duration = 1_000_000
    const start = ctx.points[0]?.time ?? Date.UTC(2026, 5, 23, 14, 10)
    const end = ctx.points.at(-1)?.time ?? start + duration
    const course = [[-10.3, 31.2], [-8.4, 32.3], [-7.6, 33.2], [-7.1, 33.8], [-6.9, 34.2]]
    const points = ctx.points.length ? ctx.points : Array.from({ length: 49 }, (_, index) => {
      const phase = index / 12
      const segment = Math.min(Math.floor(phase), course.length - 2)
      const from = course[segment], to = course[segment + 1], progress = phase - segment
      const flightProgress = index / 48
      return {
        lon: from[0] + (to[0] - from[0]) * progress,
        lat: from[1] + (to[1] - from[1]) * progress,
        time: start + (end - start) * index / 48,
        speed: Math.round(165 + 85 * Math.sin(flightProgress * Math.PI) + 11 * Math.sin(phase * 2.6)),
        height: Math.round(2200 + 4100 * Math.sin(flightProgress * Math.PI * .86) + 220 * Math.sin(phase * 2.2)),
      }
    })
    const intervals = (bounds, labels, colors) => labels.map((name, index) => ({
      name,
      color: colors[index],
      start: start + (end - start) * bounds[index],
      end: start + (end - start) * bounds[index + 1],
    }))
    const modes = intervals(
      [0, .05, .30, .48, .73, .85, 1],
      ['静默／待机', '搜索模式', '静默／待机', '跟踪模式', '静默／待机', '火控模式'],
      ['#3d4451', '#3979db', '#3d4451', '#c1438e', '#3d4451', '#d45050'],
    )
    const frequency = intervals(
      [0, .09, .35, .50, .72, .84, 1],
      ['X 波段', 'C 波段', 'X 波段', 'X 波段', 'X 波段', 'Ku 波段'],
      ['#86aa36', '#517ddb', '#86aa36', '#86aa36', '#86aa36', '#ae62ad'],
    ).map((interval, index) => ({ ...interval, value: [9.2, 7.5, 9.2, 9.5, 9.2, 13.6][index] }))
    return { start, end, points, modes, frequency }
  }
  function fusedProfile(track) {
    const profile = targetProfile(track)
    const { start, end } = profile
    const sequence = new Date(start).getUTCDate()
    const communication = [0, .22, .54, .80].map((progress, index) => ({
      start: start + (end - start) * progress,
      value: [122.5, 144.5, 238.2, 305.7][(index + sequence) % 4],
    }))
    return { ...profile, communication }
  }
  function fusedStatus(selected, range) {
    const rows = queryRange(selected, range).sort((a, b) => a.start - b.start)
    const samples = { points: [], frequency: [], mode: [], communication: [] }
    for (const row of rows) {
      const profile = fusedProfile({ points: track(row) })
      const point = profile.points.at(-1)
      samples.points.push([point.time, stamp(profile.start), `${profile.points.length} 个`, `${point.lon.toFixed(4)}° / ${point.lat.toFixed(4)}°`])
      profile.frequency.forEach(item => samples.frequency.push([item.start, item.name, `${item.value.toFixed(1)} 吉赫兹`]))
      profile.modes.forEach(item => samples.mode.push([item.start, item.name, `${((item.end - item.start) / 60000).toFixed(1)} 分钟`]))
      profile.communication.forEach(item => samples.communication.push([item.start, `${item.value.toFixed(1)} 兆赫兹`]))
    }
    Object.values(samples).forEach(records => records.sort((a, b) => a[0] - b[0]))
    return { days: new Set(rows.map(row => row.date)).size, samples }
  }
  const trackTypes = [
    { id: 'acceleration', name: '突然加速', color: '#58b7ff', metric: 'speed' },
    { id: 'deceleration', name: '突然减速', color: '#ffbd63', metric: 'speed' },
    { id: 'dive', name: '俯冲', color: '#f58ba6', metric: 'height' },
    { id: 'climb', name: '爬升', color: '#39d8b5', metric: 'height' },
  ]
  function analyzeTrack(profile) {
    const segments = []
    const points = profile.points
    for (const [lane, type] of trackTypes.entries()) {
      const isSpeed = type.metric === 'speed'
      const direction = ['acceleration', 'climb'].includes(type.id) ? 1 : -1
      const scale = isSpeed ? 1.852 : 1
      const threshold = isSpeed ? 36 : 450
      let segment
      for (let i = 1; i < points.length; i++) {
        const previous = points[i - 1], point = points[i]
        const elapsed = (point.time - previous.time) / 60000
        const change = (point[type.metric] - previous[type.metric]) * scale
        if (elapsed <= 0 || change * direction / elapsed < threshold) {
          segment = null
          continue
        }
        if (segment) {
          segment.end = point.time
          segment.points.push(point)
          segment.change += change
        } else {
          segment = { type, lane, start: previous.time, end: point.time, points: [previous, point], change }
          segments.push(segment)
        }
      }
    }
    return { types: trackTypes, segments }
  }
  const targetSeed = selected => [...selected.id].reduce((total, character) => total + character.charCodeAt(0), 0)
  const communicationIndex = selected => Number(/^comm_object-(\d+)$/.exec(selected.id)?.[1]) || 1
  function communicationSample(selected, time, sequence) {
    const start = time + (8 + sequence % 10) * 3600000
    const end = start + (28 + sequence % 9) * 60000
    const variant = (communicationIndex(selected) - 1) % 3
    const scale = [1, .14, .08][variant]
    const course = Array.from({ length: 37 }, (_, index) => {
      const fraction = index / 36, arc = Math.sin(fraction * Math.PI)
      return {
        index: index + 1,
        time: start + (end - start) * fraction,
        lon: -9.4 + sequence % 19 / 30 + (.79 * fraction + .04 * arc) * scale,
        lat: 32.2 + sequence % 23 / 30 + (.7 * fraction + .08 * arc) * scale,
        speed: Math.round([105, 18, 11][variant] + (arc * 32 + Math.sin(index * .62) * 6) * scale),
        height: Math.round([480, 110, 12][variant] + arc * [1760, 46, 1][variant]),
      }
    })
    const points = taskAreas.demoLoop(course, variant, .034 + variant * .004)
    const intervals = [0, .38, .71, 1]
    const frequency = intervals.slice(0, -1).map((from, index) => {
      const band = (sequence + index) % 3
      return {
        name: `示例频段${['甲', '乙', '丙'][band]}`, color: ['#58b7ff', '#a993ff', '#39d8b5'][band],
        value: [123, 287, 462][band] + (sequence % 8) / 8,
        start: start + (end - start) * from, end: start + (end - start) * intervals[index + 1],
      }
    })
    return { start, end, points, frequency, frequencyUnit: '兆赫兹' }
  }
  function communicationHistory(selected) {
    const year = new Date(end).getUTCFullYear()
    const yearStart = Date.UTC(year, 0, 1)
    const lastDay = Math.floor((end - yearStart) / dayMs)
    const day = lastDay - (lastDay + targetSeed(selected) + year) % 11
    return Array.from({ length: 6 }, (_, index) => communicationObservation(selected.id, yearStart + (day - (5 - index) * 11) * dayMs))
  }
  function communicationObservation(targetId, time) {
    const selected = { id: targetId }
    const year = new Date(time).getUTCFullYear()
    const sequence = (time - Date.UTC(year, 0, 1)) / dayMs + targetSeed(selected) + year
    const profile = communicationSample(selected, time, sequence)
    const { start, end, points } = profile
    const variant = (communicationIndex(selected) - 1) % 3
    const bandwidths = [50, 100, 150]
    const bandwidth = [0, 4, 9, 12, 18, 25, 30, 34].map((point, index) => ({
      start: points[point].time, value: bandwidths[(index + variant) % bandwidths.length],
    }))
    const protocol = [1, 15, 2, 1, 2, 15, 1].map((value, index) => ({ start: points[index * 5].time, value }))
    const date = iso(time)
    return {
      ...profile, bandwidth, protocol, id: `通信观测-${date}-${targetId}`, date, targetId,
      duration: (end - start) / 60000, peakHeight: Math.max(...points.map(point => point.height)),
      cruiseSpeed: Math.max(...points.map(point => point.speed)), radar: '未记录', link: '通信信号', source: '通信观测样例', quality: 90 + sequence % 9,
    }
  }
  function targetStatus(selected, year) {
    const yearStart = Date.UTC(year, 0, 1)
    const yearEnd = Date.UTC(year + 1, 0, 1) - 1
    if (selected.type === 'fused_elec_object') return fusedStatus(selected, [yearStart, yearEnd])
    const seed = targetSeed(selected)
    const missionsByDay = new Map(queryRange(selected, [yearStart, yearEnd]).map(mission => [mission.date, mission]))
    const communication = selected.type === 'comm_object'
    const electronic = selected.type === 'elec_object'
    const keys = electronic ? ['points'] : communication ? ['points', 'frequency'] : ['points', 'frequency', 'mode']
    const samples = Object.fromEntries(keys.map(key => [key, []]))
    let days = 0
    for (let time = yearStart, index = 0; time <= yearEnd; time += dayMs, index++) {
      const date = iso(time)
      const mission = missionsByDay.get(date)
      const sequence = index + seed + year
      const sample = Boolean(mission) || (time <= end && sequence % 11 === 0)
      const active = { points: sample, frequency: sample && (communication || sequence % 4 !== 0), mode: sample && sequence % 5 !== 0 }
      if (!sample) continue
      days++
      if (communication) {
        const example = communicationSample(selected, time, sequence)
        const point = example.points.at(-1)
        samples.points.push([point.time, example.points.length, point.lon.toFixed(4), point.lat.toFixed(4)])
        if (active.frequency) {
          const interval = example.frequency[0]
          samples.frequency.push([interval.start, interval.name, `${interval.value.toFixed(3)} ${example.frequencyUnit}`])
        }
        continue
      }
      const start = time + (8 + sequence % 10) * 3600000
      const points = mission ? track(mission) : [
        { time: start, lon: -9.4 + (sequence % 19) / 30, lat: 32.2 + (sequence % 23) / 30 },
        { time: start + 7 * 60000, lon: -9.1 + (sequence % 19) / 30, lat: 32.6 + (sequence % 23) / 30 },
        { time: start + 15 * 60000, lon: -8.8 + (sequence % 19) / 30, lat: 32.9 + (sequence % 23) / 30 },
      ]
      const point = points.at(-1)
      samples.points.push([point.time, points.length, point.lon.toFixed(4), point.lat.toFixed(4)])
      if (electronic) continue
      const profile = targetProfile({ points })
      if (active.frequency) {
        const interval = profile.frequency[sequence % profile.frequency.length]
        const variation = (sequence % 7 - 3) / 10
        samples.frequency.push([interval.start, interval.name, `${(interval.value + variation).toFixed(2)} 吉赫兹`])
      }
      if (active.mode) {
        const interval = profile.modes[sequence % profile.modes.length]
        samples.mode.push([interval.start, interval.name, `${((interval.end - interval.start) / 60000).toFixed(1)} 分钟`])
      }
    }
    return { days, samples }
  }
  const countBy = (rows, key) => [...rows.reduce((result, row) => { const name = typeof key === 'function' ? key(row) : row[key]; result.set(name, (result.get(name) || 0) + 1); return result }, new Map())].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  const sum = (rows, key) => rows.reduce((n, r) => n + (typeof key === 'function' ? key(r) : r[key]), 0)
  function daily(rows, [from, to]) {
    const values = []
    for (let t = from; t <= to; t += dayMs) {
      const date = iso(t), matching = rows.filter(m => m.date === date).sort((a, b) => a.start - b.start)
      // 相邻任务之间的空档，用于判定轨迹连续性；单任务当天无空档，任务重叠按 0 计
      const gaps = matching.slice(1).map((m, i) => Math.round((m.start - matching[i].end) / 60000))
      values.push({
        date,
        count: matching.length,
        minutes: sum(matching, 'duration'),
        targets: new Set(matching.map(m => m.targetId)).size,
        quality: matching.length ? Math.round(sum(matching, 'quality') / matching.length) : 0,
        sources: new Set(matching.map(m => m.source)).size,
        first: matching.length ? matching[0].start : null,
        last: matching.length ? matching[matching.length - 1].end : null,
        maxGap: gaps.length ? Math.max(0, ...gaps) : null,
      })
    }
    return values
  }
  const latestYear = new Date(end).getUTCFullYear()
  const statusYears = Array.from({ length: 5 }, (_, index) => latestYear - index)
  function yearContext(selected, year) {
    const range = [Date.UTC(year, 0, 1), Date.UTC(year + 1, 0, 1) - 1]
    const rows = queryRange(selected, range)
    const days = daily(rows, range)
    return { rows, daily: days, days: days.filter(day => day.count > 0).length }
  }
  function aggregateTime(series, unit) {
    if (unit === 'day') return series
    const groups = new Map()
    series.forEach(row => {
      let key = row.date.slice(0, 7)
      if (unit === 'week') { const d = new Date(`${row.date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); key = iso(d) }
      const group = groups.get(key) || { date: key, count: 0, minutes: 0, targets: 0 }
      group.count += row.count; group.minutes += row.minutes; group.targets += row.targets; groups.set(key, group)
    })
    return [...groups.values()]
  }
  function histogram(values, bins) { return bins.map(([name, min, max]) => ({ name, value: values.filter(v => v >= min && v < max).length })) }
  function hourly(rows) {
    const hours = Array(24).fill(0)
    rows.forEach(m => { for (let t = m.start; t < m.end;) { const next = Math.min(m.end, Math.floor(t / 3600000) * 3600000 + 3600000); hours[new Date(t).getUTCHours()] += (next - t) / 60000; t = next } })
    return hours.map(v => +v.toFixed(1))
  }
  function inside(point, polygon) {
    let result = false
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, yi] = polygon[i], [xj, yj] = polygon[j]
      if ((yi > point.lat) !== (yj > point.lat) && point.lon < (xj - xi) * (point.lat - yi) / (yj - yi) + xi) result = !result
    }
    return result
  }
  function dwell(mission, area) {
    const points = track(mission)
    return points.slice(1).reduce((minutes, point, i) => minutes + (inside({ lon: (point.lon + points[i].lon) / 2, lat: (point.lat + points[i].lat) / 2 }, area.vertices) ? (point.time - points[i].time) / 60000 : 0), 0)
  }
  function context(selected, days = 30, month = '') {
    const rows = query(selected, days, month), seenTargets = [...new Set(rows.map(m => m.targetId))].map(entity)
    const latest = rows.at(-1)
    let points = track(latest), deviations = points.map(p => p.deviation)
    if (selected.type === 'main_route' && rows.length) {
      const tracks = rows.map(track)
      points = points.map((p, i) => ({ ...p, lon: +(sum(tracks, t => t[i].lon) / tracks.length).toFixed(5), lat: +(sum(tracks, t => t[i].lat) / tracks.length).toFixed(5), height: Math.round(sum(tracks, t => t[i].height) / tracks.length), speed: Math.round(sum(tracks, t => t[i].speed) / tracks.length) }))
      deviations = tracks.flatMap(t => t.map((p, i) => Math.round(Math.hypot((p.lon - points[i].lon) * Math.cos(p.lat * Math.PI / 180), p.lat - points[i].lat) * 111320)))
    }
    const heights = seenTargets.map(t => rows.filter(m => m.targetId === t.id).at(-1).peakHeight)
    const speeds = seenTargets.map(t => rows.filter(m => m.targetId === t.id).at(-1).cruiseSpeed * 1.852)
    const hourValues = hourly(rows)
    return { selected, rows, seenTargets, latest, points, deviations, daily: daily(rows, dayRange(days, month)), hourly: hourValues, sessions: rows.length, minutes: sum(rows, 'duration'), days: new Set(rows.map(m => m.date)).size, models: countBy(seenTargets, target => target.model || '未记录'), countries: countBy(seenTargets, target => target.country || '未记录'), radarModes: countBy(rows, 'radar'), links: countBy(rows, 'link'), origins: countBy(rows.filter(m => m.origin), m => entity(m.origin).name), destinations: countBy(rows.filter(m => m.destination), m => entity(m.destination).name), heights: histogram(heights, [['0–1,999', 0, 2000], ['2,000–3,999', 2000, 4000], ['4,000–5,999', 4000, 6000], ['6,000–7,999', 6000, 8000], ['8,000–9,999', 8000, 10000], ['10,000–11,999', 10000, 12000]]), speeds: histogram(speeds, [['0–199', 0, 200], ['200–399', 200, 400], ['400–599', 400, 600], ['600–799', 600, 800], ['800–999', 800, 1000], ['≥1,000', 1000, Infinity]]), periods: [0, 6, 12, 18].map(start => ({ name: `${String(start).padStart(2, '0')}–${String(start + 6).padStart(2, '0')}时`, value: +hourValues.slice(start, start + 6).reduce((a, b) => a + b, 0).toFixed(1) })), ranking: seenTargets.map(t => ({ ...t, minutes: +sum(rows.filter(m => m.targetId === t.id), m => selected.type === 'active_area' ? dwell(m, selected) : m.duration).toFixed(1), count: rows.filter(m => m.targetId === t.id).length })).sort((a, b) => b.minutes - a.minutes) }
  }
  // 统一实例的状态不止一种：观测 / 活动 / 数据质量 / 轨迹连续性各自独立判定
  const statusDims = [
    { id: 'observation', name: '观测状态', levels: [['full', '有观测'], ['none', '无观测']], of: d => d.count ? 'full' : 'none' },
    { id: 'activity', name: '活动状态', levels: [['active', '活动中'], ['idle', '短时活动'], ['silent', '静默']], of: d => d.minutes >= 90 ? 'active' : d.minutes > 0 ? 'idle' : 'silent' },
    { id: 'quality', name: '数据质量', levels: [['complete', '完整'], ['partial', '部分缺失'], ['missing', '缺失']], of: d => !d.count ? 'missing' : d.quality >= 93 ? 'complete' : 'partial' },
    { id: 'continuity', name: '轨迹连续性', levels: [['continuous', '连续'], ['broken', '短时中断'], ['lost', '中断']], of: d => !d.count ? 'lost' : d.maxGap === null ? 'continuous' : d.maxGap <= 240 ? 'continuous' : d.maxGap <= 720 ? 'broken' : 'lost' },
  ]
  function status(ctx, dimId = 'observation') {
    const dim = statusDims.find(d => d.id === dimId) || statusDims[0]
    const series = ctx.daily.map(day => ({ date: day.date, level: dim.of(day), day }))
    const counts = dim.levels.map(([id, label]) => ({ id, label, count: series.filter(row => row.level === id).length }))
    return { dim, series, counts }
  }
  function controls(route, pointMission) {
    const area = entity(route.areaId), points = track(pointMission || query(route).at(-1))
    if (!points.length) return []
    return [
      { name: '进入任务区域', category: '飞行控制点', point: points[10], related: area, event: '进入区域边界' },
      { name: '雷达开机', category: '任务系统控制点', point: points[16], related: area, event: '进入搜索工作状态' },
      { name: '雷达关机', category: '任务系统控制点', point: points[34], related: area, event: '结束搜索工作状态' },
      { name: '离开任务区域', category: '飞行控制点', point: points[40], related: area, event: '离开区域边界' },
    ]
  }
  function attributes(selected, payloadAttributes = []) {
    if (selected.type === 'fused_elec_object') return [
      ['目标编号', selected.number], ['目标型号', selected.model], ['目标类型', selected.category], ['威胁等级', selected.threat],
      ['显示名称', selected.name], ['国家/地区', selected.country], ['军民属性', selected.affiliation], ['敌我属性', selected.identity],
    ]
    if (selected.type === 'comm_object') {
      const index = communicationIndex(selected)
      const variant = (index - 1) % 3
      const sample = ['甲', '乙', '丙'][variant]
      const provided = new Map(payloadAttributes)
      return [
        ['目标编号', String(300000 + index).padStart(6, '0')],
        ['通信目标型号', `演示通信目标 ${sample}型`],
        ['武器平台型号', `演示搭载平台 ${sample}型`],
        ['平台类型', ['固定翼飞机', '地面车辆', '水面舰艇'][variant]],
        ['敌我属性', ['未知', '友方', '敌方'][variant]],
        ['技术体制', ['数字语音', '窄带数据', '多信道通信'][variant]],
        ['显示名称', selected.name],
      ].map(([label, value]) => [label, provided.get(label) || value])
    }
    if (hasTargetProfile(selected.type)) {
      const fields = new Map(payloadAttributes)
      const targetNumber = selected.number || (selected.index == null ? selected.id : String(100001 + selected.index))
      const threatLevel = selected.index == null ? '未评估' : ['中', '低', '高'][selected.index % 3]
      return [
        ['目标编号', fields.get('目标编号') || targetNumber],
        ['目标型号', fields.get('目标型号') || selected.model || '未识别'],
        ['武器平台型号', fields.get('武器平台型号') || selected.platformModel || (selected.platform && selected.model) || '未识别'],
        ['武器平台类型', fields.get('武器平台类型') || selected.platform || '未识别'],
        ['威胁等级', fields.get('威胁等级') || threatLevel],
        ['显示名称', fields.get('显示名称') || selected.name],
      ]
    }
    if (!entity(selected.id)) return []
    if (selected.type === 'active_area' && selected.savedAt) return [
      ['区域编号', selected.id], ['区域名称', selected.name], ['任务类型', selected.category],
      [({ radar_object: '关联雷达目标', comm_object: '关联通信目标', fused_elec_object: '关联融合电子目标' })[selected.target.type] || '关联电子目标', selected.target.name], ['证据航迹', `${selected.evidence.length} 条`],
      ['区域顶点', selected.vertices.map(([lon, lat]) => `${lon.toFixed(4)}°，${lat.toFixed(4)}°`).join('；')],
      ['坐标系', 'WGS84'], ['观测高度', `${selected.lower}–${selected.upper} 米`],
      ['备注', selected.notes || '—'], ['数据来源', selected.source], ['入库时间（UTC）', stamp(selected.savedAt)],
    ]
    const ctx = context(selected), rows = ctx.rows, latest = ctx.latest
    const common = [['数据来源', latest ? `${latest.source} / 多源训练场景集` : '档案场景参数集'], ['更新时间', latest ? stamp(latest.end) : '2026-10-29 09:20:00']]
    if (selected.type === 'airport' && selected.iata) return [['机场名称', selected.name], ['机场类型', '民用国际机场'], ['国家地区', selected.country], ['国际民航组织代码', selected.code], ['国际航空运输协会代码', selected.iata], ['经度', `${selected.lon.toFixed(4)}°`], ['纬度', `${selected.lat.toFixed(4)}°`], ['数据来源', '民航运行演示数据集']]
    if (selected.type === 'airport') return [['机场名称', selected.name], ['机场类型', '军用训练场景'], ['国家地区', selected.country], ['高程', `${selected.elevation} m`], ['经度', selected.lon.toFixed(6) + '°'], ['纬度', selected.lat.toFixed(6) + '°'], ['机场内码', selected.id], ['场景代码', selected.code], ['跑道配置', '单跑道 / 双向运行（场景配置）'], ['容量评估', `${selected.capacity} 架（场景设定）`], ['描述', selected.index === 0 ? '基础名称及位置沿用参考材料，业务记录用于验证起降统计、部署分析与关联航线的浏览流程。' : '训练场景中的机场节点，用于起降活动与区域协同分析。'], ...common]
    if (selected.type === 'active_area') return [['任务区域内码', selected.id], ['区域名称', selected.name], ['几何类别', '面 / Polygon'], ['任务类别', selected.category], ['区域点数量', selected.vertices.length], ['高度下限', selected.lower + ' m'], ['高度上限', selected.upper + ' m'], ['区域顶点信息', selected.vertices.map(([x, y]) => `${x.toFixed(4)}°, ${y.toFixed(4)}°`).join('；')], ['坐标系', 'WGS84'], ['管控要求', '按训练窗口实施空域使用管理，区域内活动按观测记录统计。'], ...common]
    if (selected.type === 'main_route') {
      const deviations = [...ctx.deviations].sort((a, b) => a - b)
      return [['主航线 ID', selected.id], ['主航线名称', selected.name], ['融合轨迹条数', rows.length], ['主航线点数', ctx.points.length], ['参与融合原始点最早时间', rows.length ? stamp(rows[0].start) : '暂无轨迹'], ['参与融合原始点最晚时间', latest ? stamp(latest.end) : '暂无轨迹'], ['平均偏离', deviations.length ? (deviations.reduce((a, b) => a + b, 0) / deviations.length).toFixed(1) + ' m' : '暂无轨迹'], ['95分位偏离', deviations.length ? deviations[Math.ceil(deviations.length * .95) - 1] + ' m' : '暂无轨迹'], ['起飞机场', entity(selected.origin).name], ['降落机场', entity(selected.destination).name], ['关联任务区域', entity(selected.areaId).name], ['融合口径', '近30天同航线轨迹按进度重采样为50点，再按对应点求均值；偏离量为原始轨迹点到融合点的距离。'], ['备注', '航速使用节（kt），高度与偏离使用米；分布统计对当前融合轨迹的50个采样点计数。'], ...common]
    }
    return []
  }
  function summary(type, index) {
    if (type === 'fused_elec_object') {
      const target = fusedTargets[index]
      if (target) return { id: target.id, name: target.name, fields: [target.category, target.model, target.sources], date: fusedObservations.get(target.id).at(-1)?.date || iso(end), source: '融合演示数据' }
    }
    const selected = ({ airport: airports, active_area: areas, main_route: routes, elec_object: targets })[type]?.[index]
    if (!selected) return null
    if (type === 'airport' && selected.iata) return { id: selected.id, name: selected.name, fields: ['民用国际机场', selected.country, '–'], date: '2026-12-02', source: '民航运行演示数据集' }
    const ctx = context(selected)
    const fields = type === 'main_route' ? ['训练航线', ctx.rows.length, ctx.points.length] : type === 'airport' ? ['军用训练场景', selected.country, `${selected.elevation} m`] : type === 'active_area' ? ['面', selected.category, selected.vertices.length] : ['空中目标', selected.platform, ctx.rows.length ? ctx.rows[0].date : '暂无观测']
    return { id: selected.id, name: selected.name, fields, date: ctx.latest?.date || '2026-10-29', source: ctx.latest?.source || '档案场景参数集' }
  }
  global.KnowledgeArchiveData = { models, countries, airports, areas, routes, targets, fusedTargets, missions, entity, observation, query, context, yearContext, statusYears, track, hasTargetProfile, hasTargetStatus, targetProfile, fusedProfile, targetStatus, analyzeTrack, communicationHistory, attributes, controls, summary, countBy, sum, histogram, dwell, iso, stamp, aggregateTime, dayRange, statusDims, status, asOf: iso(end), provenance: '业务演示 · 多源训练场景集（非实际活动记录）' }
})(globalThis)
