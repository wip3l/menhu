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
  const routeCategories = ['入航线', '任务航线', '任务航线', '入航线', '任务航线', '出航线', '出航线']
  const routes = routeNames.map((name, i) => ({ id: `main_route-${pad(i + 1)}`, type: 'main_route', name, category: routeCategories[i % routeCategories.length], areaId: areas[i % 5].id, origin: airports[i % 4].id, destination: airports[(i + 1) % 4].id, index: i }))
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
  const commTargets = Array.from({ length: 90 }, (_, index) => ({
    id: `comm_object-${pad(index + 1)}`,
    type: 'comm_object',
    name: `通信目标 · ${String(index + 1).padStart(3, '0')}`,
    number: String(300001 + index),
    index,
  }))
  const commTargetByNumber = new Map(commTargets.map(target => [target.number, target]))
  const commNetPurposes = ['指挥', '侦察', '协同', '空情', '引导', '情报', '后勤', '炮指']
  const commNetTypes = ['纵式网', '纵横式网', '横式网', '栅格网', '专向', '单向通信', 'EPLRS', 'MSE']
  const commNetIdentities = ['敌方', '友方', '不明', '中立']
  const commNetLanguages = ['阿拉伯语', '法语', '英语', '西班牙语']
  const commNetTransmissions = ['跳频', '定频', 'Link16', '数据链', '扩跳频', '自适应', 'Link11', '扩频']
  const commNets = Array.from({ length: 24 }, (_, index) => {
    const purpose = commNetPurposes[index % commNetPurposes.length]
    const netType = commNetTypes[(index * 3 + Math.floor(index / 8)) % commNetTypes.length]
    const identity = commNetIdentities[index % commNetIdentities.length]
    const language = commNetLanguages[index % commNetLanguages.length]
    const transmission = commNetTransmissions[index % commNetTransmissions.length]
    const baseMember = (index * 3) % (commTargets.length - 4)
    const members = [0, 1, 2, 3].map(offset => commTargets[baseMember + offset])
    return {
      id: `comm_net-${pad(index + 1)}`,
      type: 'comm_net',
      name: `${purpose}演示通信网 · ${String(index + 1).padStart(3, '0')}`,
      number: String(500001 + index),
      purpose,
      netType,
      identity,
      language,
      transmission,
      members: members.map(item => item.id),
      memberNumbers: members.map(item => item.number),
      source: index % 3 === 1 ? '演示数据集 B' : '演示数据集 A',
      index,
    }
  })
  const hasTargetProfile = type => type === 'elec_object' || type === 'radar_object'
  const hasTargetStatus = type => hasTargetProfile(type) || type === 'comm_object' || type === 'fused_elec_object'
  const fusedSourcePresets = [
    ['electronic', 'radar', 'comm', 'aircraft'],
    ['electronic', 'radar', 'comm'],
    ['electronic', 'aircraft'],
    ['radar', 'comm'],
  ]
  const fusedTargets = targets.slice(0, 12).map((source, index) => {
    const category = ['战斗机', '侦察机', '运输机'][index % 3]
    const fusedSourceKeys = fusedSourcePresets[index % fusedSourcePresets.length]
    const linkedSources = {
      electronic: fusedSourceKeys.includes('electronic') ? source.id : null,
      radar: fusedSourceKeys.includes('radar') ? radarTargets[index].id : null,
      comm: fusedSourceKeys.includes('comm') ? commTargets[index].id : null,
      aircraft: fusedSourceKeys.includes('aircraft') ? `aircraft_object-${pad((index % 15) + 1)}` : null,
    }
    return {
      id: `fused_elec_object-${pad(index + 1)}`, type: 'fused_elec_object',
      name: `融合${category} · ${String(index + 1).padStart(3, '0')}`, number: String(400001 + index),
      model: `演示${category} ${['甲', '乙', '丙'][Math.floor(index / 3) % 3]}型`, category,
      threat: ['中', '低', '低', '高'][index % 4], country: source.country,
      affiliation: index % 3 === 2 ? '民用' : '军用', identity: ['未知', '友方', '中立', '敌方'][index % 4],
      index,
      sourceId: source.id,
      fusedSourceKeys,
      linkedSources,
      sources: fusedSourceKeys.length,
    }
  })
  const fusedTargetByCommId = new Map()
  for (const ft of fusedTargets) {
    if (ft.linkedSources?.comm) fusedTargetByCommId.set(ft.linkedSources.comm, ft)
  }
  function fusedTargetForCommMember(memberNumber) {
    const commTarget = commTargetByNumber.get(memberNumber)
    if (!commTarget) return null
    return fusedTargetByCommId.get(commTarget.id) || null
  }
  const byId = new Map([...airports, ...areas, ...routes, ...targets, ...radarTargets, ...commTargets, ...commNets, ...fusedTargets].map(entity => [entity.id, entity]))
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
  const KB_PUBLISHED_ROUTES_KEY = 'ew_portal_kb_published_routes_v1'
  const INTEL_AREA_TO_KNOWLEDGE_ID = {
    'TA-A1': 'active_area-0001',
    'TA-B1': 'active_area-0002',
    'TA-B2': 'active_area-0003',
    'TA-A2': 'active_area-0004',
    'NA-S1': 'active_area-0005',
  }
  function publishedRouteHash(str) {
    let h = 2166136261
    const text = String(str || '')
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }
  function listPublishedMainRoutes() {
    try {
      const raw = global.localStorage?.getItem(KB_PUBLISHED_ROUTES_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return []
      return parsed
        .filter(item => item && typeof item.id === 'string' && typeof item.name === 'string')
        .map((item, idx) => {
          const seed = publishedRouteHash(item.routeCode || item.id)
          const areaId = INTEL_AREA_TO_KNOWLEDGE_ID[item.relatedAreaId] || areas[seed % 5].id
          const origin = airports[seed % 4].id
          const destination = airports[(seed + 1) % 4].id
          const templateRoute = routes[seed % routes.length]
          return {
            id: item.id,
            type: 'main_route',
            publishedFromIntel: true,
            routeCode: item.routeCode || item.id,
            name: item.name,
            category: item.category || '任务航线',
            areaId,
            relatedAreaId: item.relatedAreaId || '',
            relatedAreaName: item.relatedAreaName || '',
            origin,
            destination,
            originName: item.originName || '',
            destinationName: item.destinationName || '',
            coords: Array.isArray(item.coords) ? item.coords : [],
            useCount: Number(item.useCount) || 0,
            sampleCount: Number(item.sampleCount) || 24,
            distance: Number(item.distance) || 0,
            typicalModels: Array.isArray(item.typicalModels) ? item.typicalModels : [],
            sourceTaskId: item.sourceTaskId || '',
            sourceTaskName: item.sourceTaskName || '主要航线分析',
            note: item.note || '',
            source: item.source || '情报分析 · 主要航线聚类',
            publishedAt: item.publishedAt || '',
            savedAt: Number(item.savedAt) || Date.now(),
            templateRouteId: templateRoute.id,
            index: routes.length + idx,
          }
        })
    } catch {
      return []
    }
  }
  function entity(id) {
    if (!id) return null
    const known = byId.get(id)
    if (known) return known
    const area = taskAreas.list().find(item => item.id === id || item.target.id === id)
    if (area) return area.id === id ? area : area.target || null
    const publishedRoute = listPublishedMainRoutes().find(item => item.id === id)
    return publishedRoute || null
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
    if (selected.type === 'main_route') {
      return mission.routeId === selected.id || (selected.templateRouteId && mission.routeId === selected.templateRouteId)
    }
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
    const filtered = rows.filter(m => m.start >= from && m.start <= to && matches(m, selected))
    if (selected.type === 'main_route' && selected.publishedFromIntel) {
      return filtered.map(m => ({ ...m, routeId: selected.id, areaId: selected.areaId || m.areaId }))
    }
    return filtered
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
  function resolveCommNet(selected) {
    if (!selected) return commNets[0]
    const known = byId.get(selected.id)
    if (known?.type === 'comm_net') return known
    const match = /^comm_net-(\d+)$/.exec(selected.id || '')
    const index = match ? Math.max(0, Number(match[1]) - 1) : 0
    return commNets[index % commNets.length]
  }
  function commNetCompare(previous, current) {
    if (!previous) return current.map(id => ({ id, state: '首次观测', style: '' }))
    const old = new Set(previous), now = new Set(current)
    return [
      ...current.filter(id => !old.has(id)).map(id => ({ id, state: '入网（新出现）', style: 'new' })),
      ...current.filter(id => old.has(id)).map(id => ({ id, state: '继续出现', style: '' })),
      ...previous.filter(id => !now.has(id)).map(id => ({ id, state: '出网（本次未观测到）', style: 'missing' })),
    ]
  }
  function parseClockMinutes(clock) {
    const [h, m] = clock.split(':').map(Number)
    return h * 60 + m
  }
  function formatClockMinutes(totalMinutes) {
    const wrapped = ((totalMinutes % 1440) + 1440) % 1440
    return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`
  }
  function commNetMemberTotals(reports) {
    const ids = [...new Set(reports.flatMap(report => report.members))]
    return ids.map(id => {
      const hits = reports.filter(report => report.members.includes(id))
      let duration = 0, intervals = 0
      for (let i = 1; i < reports.length; i++) {
        if (reports[i - 1].members.includes(id) && reports[i].members.includes(id)) {
          duration += parseClockMinutes(reports[i].time) - parseClockMinutes(reports[i - 1].time)
          intervals++
        }
      }
      const entityRef = commTargetByNumber.get(id) || null
      return {
        id,
        entityId: entityRef?.id || '',
        name: entityRef?.name || `通信目标 ${id}`,
        first: hits[0].time,
        last: hits.at(-1).time,
        count: hits.length,
        duration,
        intervals,
        durationText: intervals ? `${duration} 分钟` : '样本不足',
      }
    })
  }
  const commNetDatasetCache = new Map()
  function commNetProfessionalDataset(selected) {
    const net = resolveCommNet(selected)
    if (commNetDatasetCache.has(net.id)) return commNetDatasetCache.get(net.id)
    const [m0, m1, m2, m3] = net.memberNumbers
    const startMinutes = 9 * 60 + 20 + (net.index % 6) * 20
    const step = net.index % 2 === 0 ? 10 : 15
    const rawSnapshots = [
      [m0, m1],
      [m0, m1, m2],
      [m0, m2],
      [m0, m1, m2, m3],
    ]
    const reports = rawSnapshots.map((members, i) => ({
      index: i,
      time: formatClockMinutes(startMinutes + i * step),
      members,
    }))
    const events = reports.map((report, i) => commNetCompare(reports[i - 1]?.members, report.members))
    const totals = commNetMemberTotals(reports)
    const sectorShiftLon = ((net.index % 4) - 1.5) * 0.32
    const sectorShiftLat = (Math.floor(net.index / 4) % 3 - 1) * 0.24
    const baseCenterLon = -6.78 + sectorShiftLon
    const baseCenterLat = 32.22 + sectorShiftLat
    const physicalSlots = [[-0.86, 0.48], [0.86, 0.50], [0.80, -0.46], [-0.82, -0.44]]
    const physicalByMember = new Map()
    const physicalCoords = []
    totals.forEach((item, order) => {
      const commTarget = commTargetByNumber.get(item.id) || null
      const fusedTarget = commTarget ? fusedTargetByCommId.get(commTarget.id) || null : null
      const slot = physicalSlots[order % physicalSlots.length]
      const obsList = fusedTarget ? fusedObservations.get(fusedTarget.id) || [] : []
      const fusedTrackPts = obsList.length ? track(obsList[obsList.length - 1]) : []
      const anchorPt = fusedTrackPts.length ? fusedTrackPts[Math.min(fusedTrackPts.length - 1, 25)] : null
      const stepPositions = reports.map((_, stepIdx) => {
        const progress = reports.length > 1 ? stepIdx / (reports.length - 1) : 0
        if (fusedTrackPts.length && anchorPt) {
          const ptIdx = Math.min(fusedTrackPts.length - 1, Math.round(10 + progress * 30))
          const pt = fusedTrackPts[ptIdx]
          const deltaLon = Math.max(-0.28, Math.min(0.28, (pt.lon - anchorPt.lon) * 0.45))
          const deltaLat = Math.max(-0.18, Math.min(0.18, (pt.lat - anchorPt.lat) * 0.45))
          const lon = +(baseCenterLon + slot[0] + deltaLon).toFixed(4)
          const lat = +(baseCenterLat + slot[1] + deltaLat).toFixed(4)
          const coord = [lon, lat]
          physicalCoords.push(coord)
          return { coord, altitude: Math.round(pt.height || 6800), speed: Math.round(pt.speed || 380) }
        }
        const driftLon = (progress - 0.5) * (order % 2 === 0 ? 0.30 : -0.26)
        const driftLat = (progress - 0.5) * (order < 2 ? 0.18 : 0.16)
        const lon = +(baseCenterLon + slot[0] + driftLon).toFixed(4)
        const lat = +(baseCenterLat + slot[1] + driftLat).toFixed(4)
        const coord = [lon, lat]
        physicalCoords.push(coord)
        return { coord, altitude: null, speed: null }
      })
      physicalByMember.set(item.id, { commTarget, fusedTarget, matched: Boolean(fusedTarget), stepPositions })
    })
    const dataset = {
      net,
      date: '2026-12-10',
      timezone: '北京时间',
      reports,
      events,
      totals,
      defaultIndex: 2,
      memberEntity: id => commTargetByNumber.get(id) || null,
      fusedMemberEntity: id => fusedTargetForCommMember(id),
      memberPhysicalAt: (id, stepIdx = 0) => {
        const entry = physicalByMember.get(id)
        if (!entry) return null
        const clamped = Math.max(0, Math.min(entry.stepPositions.length - 1, Number(stepIdx) || 0))
        return {
          commTarget: entry.commTarget,
          fusedTarget: entry.fusedTarget,
          matched: entry.matched,
          ...entry.stepPositions[clamped],
        }
      },
      physicalCoords,
    }
    commNetDatasetCache.set(net.id, dataset)
    return dataset
  }
  function commNetChangeLabel(diffs, isBaseline) {
    if (isBaseline) return '首次观测（基线）'
    const joined = diffs.filter(item => item.style === 'new').length
    const left = diffs.filter(item => item.style === 'missing').length
    const parts = []
    if (joined) parts.push(`+${joined} 入网`)
    if (left) parts.push(`-${left} 出网`)
    return parts.length ? parts.join('，') : '名单稳定'
  }
  function commNetStatus(selected, year) {
    const net = resolveCommNet(selected)
    const yearStart = Date.UTC(year, 0, 1)
    const yearEnd = Date.UTC(year + 1, 0, 1) - 1
    const seed = targetSeed(net)
    const [m0, m1, m2, m3] = net.memberNumbers
    const samples = { members: [], changes: [] }
    let days = 0
    for (let time = yearStart, dayIndex = 0; time <= yearEnd; time += dayMs, dayIndex++) {
      const sequence = dayIndex + seed + year
      if (time > end || sequence % 13 !== 0) continue
      days++
      const baseTime = time + (1 + (sequence % 10)) * 3600000 + (sequence % 4) * 10 * 60000
      const patterns = [
        [m0, m1],
        [m0, m1, m2],
        [m0, m2],
        [m0, m1, m2, m3],
      ]
      const count = 2 + (sequence % 3)
      let previous = null
      for (let step = 0; step < count; step++) {
        const current = patterns[step]
        const ts = baseTime + step * 10 * 60000
        const diffs = commNetCompare(previous, current)
        samples.members.push([ts, current.length, current.join('；'), commNetChangeLabel(diffs, step === 0)])
        if (step > 0) {
          for (const item of diffs) {
            if (item.style === 'new' || item.style === 'missing') {
              samples.changes.push([ts, item.state, item.id, current.length])
            }
          }
        }
        previous = current
      }
    }
    return { days, samples }
  }
  const commNetEventsCache = new Map()
  function commNetEvents(selected) {
    const net = resolveCommNet(selected)
    if (commNetEventsCache.has(net.id)) return commNetEventsCache.get(net.id)
    const { samples } = commNetStatus(net, latestYear)
    const list = samples.members.map(([time, count, membersText, change], idx) => ({
      id: `CNET-${net.number}-${String(idx + 1).padStart(3, '0')}`,
      time,
      date: iso(time),
      count,
      members: membersText.split('；'),
      membersText,
      change,
      transmission: net.transmission,
      source: net.source,
    }))
    commNetEventsCache.set(net.id, list)
    return list
  }
  function targetStatus(selected, year) {
    const yearStart = Date.UTC(year, 0, 1)
    const yearEnd = Date.UTC(year + 1, 0, 1) - 1
    if (selected.type === 'comm_net') return commNetStatus(selected, year)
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
    if (selected.type === 'comm_net') {
      const net = resolveCommNet(selected)
      const provided = new Map(payloadAttributes)
      return [
        ['网络编号', net.number],
        ['通信网名称', selected.name || net.name],
        ['通信网用途', net.purpose],
        ['通信网类型', net.netType],
        ['敌我属性', net.identity],
        ['通信语言', net.language],
        ['传输系统', net.transmission],
      ].map(([label, value]) => [label, provided.get(label) || value])
    }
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
    if (selected.type === 'airport') {
      const apTasks = airportAnalysisTasks(selected)
      const latestAp = apTasks[0]
      const taskText = apTasks.length ? `${apTasks.length} 项（最新：${latestAp.name} · 半径 ${latestAp.radiusKm} km）` : '暂无关联起降任务'
      return [['机场名称', selected.name], ['机场类型', '军用机场'], ['国家地区', selected.country], ['高程', `${selected.elevation} m`], ['经度', selected.lon.toFixed(6) + '°'], ['纬度', selected.lat.toFixed(6) + '°'], ['机场内码', selected.id], ['机场代码', selected.code], ['关联起降分析任务', taskText], ['描述', selected.index === 0 ? '摩洛哥重要空军基地，位置沿用参考基础数据；专业视图支持按起降分析任务或实时滚动窗口查看起降统计与人工确认结果。' : '区域内军用/保障机场节点，支持基于起降分析任务或历史航迹实时聚合起降规律、进离场扇区及关联航线。'], ...common]
    }
    if (selected.type === 'active_area') {
      const aTasks = areaAnalysisTasks(selected)
      const tTasks = areaTimeAnalysisTasks(selected)
      const taskSummary = `区域活动 ${aTasks.length} 项 · 时间规律 ${tTasks.length} 项`
      return [['任务区域内码', selected.id], ['区域名称', selected.name], ['几何类别', '面 / Polygon'], ['任务类别', selected.category], ['关联分析任务', taskSummary], ['区域点数量', selected.vertices.length], ['高度下限', selected.lower + ' m'], ['高度上限', selected.upper + ' m'], ['区域顶点信息', selected.vertices.map(([x, y]) => `${x.toFixed(4)}°, ${y.toFixed(4)}°`).join('；')], ['坐标系', 'WGS84'], ...common]
    }
    if (selected.type === 'main_route') {
      const linkedTasks = routeAnalysisTasks(selected)
      const latestTask = linkedTasks[0]
      const taskSummary = linkedTasks.length
        ? `${linkedTasks.length} 项（最新：${latestTask.name} · ${latestTask.timeRangeText}）`
        : '暂无关联任务'
      const deviations = [...ctx.deviations].sort((a, b) => a - b)
      const areaLabel = selected.relatedAreaName && selected.relatedAreaName !== '—'
        ? selected.relatedAreaName
        : (entity(selected.areaId)?.name || '—')
      const originLabel = selected.originName || entity(selected.origin)?.name || '—'
      const destLabel = selected.destinationName || entity(selected.destination)?.name || '—'
      const baseAttrs = [
        ['主航线 ID', selected.id],
        ...(selected.routeCode ? [['聚类航线编号', selected.routeCode]] : []),
        ['主航线名称', selected.name],
        ['航线归口', selected.category || '任务航线'],
        ['关联区域', areaLabel],
        ...(selected.useCount ? [['统计使用频次', `${selected.useCount} 次`]] : []),
        ['关联分析任务', taskSummary],
        ['融合轨迹条数', selected.publishedFromIntel && selected.sampleCount ? selected.sampleCount : rows.length],
        ['主航线点数', selected.publishedFromIntel && selected.coords?.length ? selected.coords.length : ctx.points.length],
        ['参与融合原始点最早时间', rows.length ? stamp(rows[0].start) : '暂无轨迹'],
        ['参与融合原始点最晚时间', latest ? stamp(latest.end) : '暂无轨迹'],
        ['平均偏离', deviations.length ? (deviations.reduce((a, b) => a + b, 0) / deviations.length).toFixed(1) + ' m' : '暂无轨迹'],
        ['95分位偏离', deviations.length ? deviations[Math.ceil(deviations.length * .95) - 1] + ' m' : '暂无轨迹'],
        ['起飞机场 / 起点', originLabel],
        ['降落机场 / 终点', destLabel],
        ['融合口径', '同航线成员航迹按进度重采样为50点并求中心线均值；横向偏离按原始点到中心线对应点距离计算。'],
        ['备注', selected.note || '航速统一换算为千米/时（km/h），高度与横向偏离单位为米（m）。'],
      ]
      if (selected.publishedFromIntel) {
        return [
          ...baseAttrs,
          ['数据来源', selected.source || '情报分析 · 主要航线聚类'],
          ['发布入库时间', selected.publishedAt || stamp(selected.savedAt)],
        ]
      }
      return [...baseAttrs, ...common]
    }
    return []
  }
  function summary(type, index) {
    if (type === 'comm_net') {
      const net = commNets[index]
      if (net) return { id: net.id, name: net.name, fields: [net.purpose, net.netType, net.transmission], date: commNetEvents(net).at(-1)?.date || iso(end), source: net.source }
    }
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
  const radarParamKinds = [
    { id: 'RF', label: 'RF', name: '载波频率', unit: 'MHz', source: 'original_radar_mode', color: '#64b8ff' },
    { id: 'PRI', label: 'PRI', name: '脉冲重复间隔', unit: 'μs', source: 'original_radar_mode', color: '#20c9b4' },
    { id: 'PW', label: 'PW', name: '脉冲宽度', unit: 'μs', source: 'original_radar_mode', color: '#e8bb51' },
  ]
  const radarModesMeta = [
    { id: 'M-01', label: 'M-01', role: '搜索扫描', color: '#64b8ff', summary: '宽波束搜索 · 较长重频间隔' },
    { id: 'M-02', label: 'M-02', role: '目标跟踪', color: '#e494d3', summary: '窄波束跟踪 · 较高重复频率' },
  ]
  const radarDatasetCache = new Map()
  function radarStamp(seconds) {
    const clamped = Math.max(0, Math.min(1200, Math.round(seconds)))
    return `09:${String(20 + Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`
  }
  function radarProfessionalDataset(selected) {
    const cacheKey = selected?.id || 'radar_object-0001'
    if (radarDatasetCache.has(cacheKey)) return radarDatasetCache.get(cacheKey)
    const index = Number.isFinite(selected?.index) ? selected.index : Math.max(0, (Number(/^radar_object-(\d+)$/.exec(cacheKey)?.[1]) || 1) - 1)
    const seed = targetSeed({ id: cacheKey })
    const shiftLon = index === 0 ? 0 : ((seed % 5) - 2) * 0.14
    const shiftLat = index === 0 ? 0 : ((seed % 3) - 1) * 0.10
    const toGeo = ([x, y]) => [
      +((-10.20 + (x / 100) * 4.20) + shiftLon).toFixed(4),
      +((34.10 - (y / 100) * 3.80) + shiftLat).toFixed(4),
    ]
    const rfOffset = index === 0 ? 0 : (index % 7) * 15
    const priOffset = index === 0 ? 0 : (index % 5) * 5
    const pwOffset = index === 0 ? 0 : +((index % 4) * 0.1).toFixed(1)
    const shiftPair = ([lo, hi], delta, digits = 0) => [
      Number((lo + delta).toFixed(digits)),
      Number((hi + delta).toFixed(digits)),
    ]
    const modeObservations = [
      { seconds: 0, pointIndex: 0, mode: 'M-01', RF: [9100, 9130], PRI: [100, 110], PW: [1.0, 1.2] },
      { seconds: 300, pointIndex: 1, mode: 'M-01', RF: [9110, 9145], PRI: [102, 115], PW: [1.1, 1.3] },
      { seconds: 900, pointIndex: 3, mode: 'M-02', RF: [9200, 9235], PRI: [140, 155], PW: [1.4, 1.7] },
      { seconds: 1200, pointIndex: 4, mode: 'M-02', RF: [9215, 9250], PRI: [145, 160], PW: [1.5, 1.8] },
    ].map(item => ({
      seconds: item.seconds,
      pointIndex: item.pointIndex,
      time: radarStamp(item.seconds),
      mode: item.mode,
      RF: shiftPair(item.RF, rfOffset, 0),
      PRI: shiftPair(item.PRI, priOffset, 0),
      PW: shiftPair(item.PW, pwOffset, 1),
    }))
    const obsBySeconds = new Map(modeObservations.map(obs => [obs.seconds, obs]))
    const rawPoints = [
      { schematic: [16, 65], mode: 'M-01' },
      { schematic: [33, 45], mode: 'M-01' },
      { schematic: [52, 53], mode: null },
      { schematic: [71, 37], mode: 'M-02' },
      { schematic: [85, 25], mode: 'M-02' },
    ]
    const points = rawPoints.map((item, i) => {
      const [lon, lat] = toGeo(item.schematic)
      const seq = i + 1
      const t = i * 300
      const obs = obsBySeconds.get(t) || null
      return {
        index: i,
        seq,
        t,
        time: radarStamp(t),
        schematic: item.schematic,
        lon,
        lat,
        coord: [lon, lat],
        coordText: `${lon.toFixed(4)}°, ${lat.toFixed(4)}°`,
        mode: item.mode,
        rfRangeText: obs ? `${obs.RF[0]}–${obs.RF[1]} MHz` : '未确认',
      }
    })
    const [d1Lon0, d1Lat0] = toGeo([34, 82])
    const [d1LonLast, d1LatLast] = toGeo([35, 82])
    const [d2Lon, d2Lat] = toGeo([71, 72])
    const deviceMarkerObservations = [
      { code: '1', seconds: 0, longitude: d1Lon0, latitude: d1Lat0, altitude: 46 },
      { code: '2', seconds: 900, longitude: d2Lon, latitude: d2Lat, altitude: 87 },
      { code: '1', seconds: 1200, longitude: d1LonLast, latitude: d1LatLast, altitude: 46 },
    ]
    const deviceObservations = [
      ...deviceMarkerObservations,
      ...Array.from({ length: 50 }, (_, idx) => ({
        code: '1',
        seconds: (idx + 1) * 20,
        longitude: Number((d1Lon0 + idx * 0.00004).toFixed(6)),
        latitude: d1Lat0,
        altitude: idx === 49 ? null : 46,
      })),
      { code: '2', seconds: 600, longitude: Number((d2Lon - 0.002).toFixed(6)), latitude: Number((d2Lat - 0.002).toFixed(6)), altitude: null },
    ]
    const latestDeviceMap = new Map()
    for (const record of deviceMarkerObservations) {
      const previous = latestDeviceMap.get(record.code)
      if (!previous || previous.seconds < record.seconds) latestDeviceMap.set(record.code, record)
    }
    const devices = [...latestDeviceMap.values()]
      .sort((a, b) => (a.code === b.code ? 0 : BigInt(a.code) < BigInt(b.code) ? -1 : 1))
      .map(record => ({
        id: record.code,
        code: record.code,
        seconds: record.seconds,
        latestTime: `2026-12-10 ${radarStamp(record.seconds)}`,
        lon: record.longitude,
        lat: record.latitude,
        altitude: record.altitude,
        coord: [record.longitude, record.latitude],
        coordText: `${record.longitude.toFixed(4)}°, ${record.latitude.toFixed(4)}°`,
      }))
    const emitterCode = `R-DEMO-${String(index + 1).padStart(2, '0')}`
    const vid = `radar-${index + 1}`
    function queryInterceptDevices({ deviceCode = null, pageNum = 1, pageSize = 50 } = {}) {
      const deviceCodes = deviceCode == null
        ? [...new Set(deviceObservations.map(record => record.code))]
          .sort((left, right) => (left === right ? 0 : BigInt(left) < BigInt(right) ? -1 : 1))
        : undefined
      const selectedCode = deviceCode ?? deviceCodes?.[0] ?? null
      const observations = deviceObservations
        .filter(record => record.code === selectedCode)
        .sort((left, right) => right.seconds - left.seconds)
      const offset = (pageNum - 1) * pageSize
      const records = observations.slice(offset, offset + pageSize).map(({ seconds, longitude, latitude, altitude }) => ({
        time: `2026-12-10 ${radarStamp(seconds)}`,
        seconds,
        longitude,
        latitude,
        altitude,
      }))
      return {
        vid,
        targetNumber: records.length ? emitterCode : null,
        ...(deviceCodes === undefined ? {} : { deviceCodes }),
        deviceCode: selectedCode,
        pageNum,
        pageSize,
        ...(pageNum === 1 ? { total: observations.length } : {}),
        records,
      }
    }
    const dataset = {
      vid,
      emitterCode,
      category: `样例 ${['A', 'B', 'C'][index % 3]}`,
      date: '2026-12-10',
      timeWindow: '09:20–09:40',
      latestTime: '2026-12-10 09:40',
      durationSeconds: 1200,
      stepSeconds: 300,
      points,
      modes: radarModesMeta,
      paramKinds: radarParamKinds,
      modeObservations,
      modeSource: 'original_radar_mode',
      devices,
      deviceObservations,
      deviceSource: 'original_radar_interceptequip',
      queryInterceptDevices,
      formatTime: radarStamp,
    }
    radarDatasetCache.set(cacheKey, dataset)
    return dataset
  }
  const commParamKinds = [
    { label: '定频', key: 'dpparams', columns: ['频率', '带宽', '码率'] },
    { label: 'IFF', key: 'iffparams', columns: ['询问／应答', '飞行代码'] },
    { label: 'Link 16', key: 'link16params', columns: ['消息编号', '消息格式'] },
    { label: 'TACAN', key: 'tacanparams', columns: ['信号模式', '信号类型'] },
    { label: '跳频', key: 'tpparams', columns: ['跳频速度', '驻留时间'] },
    { label: '跳频频率明细', key: 'tpparams_info', columns: ['频率值'] },
    { label: 'TTNT', key: 'ttnt', columns: ['频率值'] },
  ]
  const commDatasetCache = new Map()
  function commProfessionalDataset(selected) {
    const cacheKey = selected?.id || 'comm_object-0001'
    if (commDatasetCache.has(cacheKey)) return commDatasetCache.get(cacheKey)
    const index = Number.isFinite(selected?.index) ? selected.index : Math.max(0, communicationIndex(selected || { id: cacheKey }) - 1)
    const shiftLon = index === 0 ? 0 : ((index % 5) - 2) * 0.04
    const shiftLat = index === 0 ? 0 : ((index % 3) - 1) * 0.03
    const rawPoints = [
      { lon: 114.0200, lat: 30.5100, spectrum: 5, system: 3, network: 2000, threat: 1 },
      { lon: 114.0570, lat: 30.5325, spectrum: 5, system: 4, network: 2000, threat: 1 },
      { lon: 114.1022, lat: 30.5250, spectrum: 5, system: 4, network: 2001, threat: 1 },
      { lon: 114.1392, lat: 30.5580, spectrum: 5, system: 4, network: 2001, threat: 2 },
      { lon: 114.1700, lat: 30.5850, spectrum: 6, system: 4, network: 2001, threat: 2 },
    ]
    const points = rawPoints.map((item, i) => {
      const lon = +(item.lon + shiftLon).toFixed(4)
      const lat = +(item.lat + shiftLat).toFixed(4)
      const prev = i > 0 ? rawPoints[i - 1] : null
      const changes = []
      if (prev) {
        if (prev.spectrum !== item.spectrum) changes.push('spectrum')
        if (prev.system !== item.system) changes.push('system')
        if (prev.network !== item.network) changes.push('network')
        if (prev.threat !== item.threat) changes.push('threat')
      }
      return {
        index: i,
        seq: i + 1,
        t: i * 300,
        time: radarStamp(i * 300),
        fullTime: `2026-12-10 ${radarStamp(i * 300)}`,
        lon,
        lat,
        coord: [lon, lat],
        lonText: `${lon.toFixed(4)}° E`,
        latText: `${lat.toFixed(4)}° N`,
        coordText: `${lon.toFixed(4)}° E，${lat.toFixed(4)}° N`,
        spectrum: item.spectrum,
        spectrumText: `原始码 ${item.spectrum}`,
        system: item.system,
        systemText: `原始码 ${item.system}`,
        network: item.network,
        threat: item.threat,
        threatText: `原始码 ${item.threat}`,
        changes,
      }
    })
    const signals = [
      { id: '5001', device: '31', from: 60, to: 350, system: '演示定频', band: '原始码 5', color: '#64b8ff', source: 'original_comm_signal_dpparams' },
      { id: '5002', device: '31', from: 270, to: 650, system: '演示跳频', band: '原始码 5', color: '#20c9b4', source: 'original_comm_signal_tpparams' },
      { id: '5003', device: '32', from: 600, to: 960, system: '演示定频', band: '原始码 5', color: '#e8bb51', source: 'original_comm_signal_dpparams' },
      { id: '5004', device: '31', from: 840, to: 1200, system: '演示定频', band: '原始码 6', color: '#a99aff', source: 'original_comm_signal_dpparams' },
    ].map(item => ({
      ...item,
      spanText: `${radarStamp(item.from)}–${radarStamp(item.to)}`,
    }))
    const sampleRows = (first, second, third) => [
      { time: 90, values: first },
      { time: 180, values: second },
      { time: 300, values: third },
    ]
    const parameters = {
      '5001': {
        dpparams: sampleRows(['样例 F1', '样例 B1', '样例 R1'], ['样例 F1', '样例 B2', '样例 R1'], ['样例 F2', '样例 B2', '样例 R2']),
        iffparams: sampleRows(['演示询问', '样例 ID-01'], ['演示应答', '样例 ID-01'], ['演示应答', '样例 ID-02']),
        link16params: sampleRows(['样例 M-01', '演示格式 A'], ['样例 M-02', '演示格式 A'], ['样例 M-03', '演示格式 B']),
        tacanparams: sampleRows(['演示模式 A', '演示类型 1'], ['演示模式 A', '演示类型 2'], ['演示模式 B', '演示类型 2']),
        tpparams: sampleRows(['样例 H1', '样例 T1'], ['样例 H1', '样例 T2'], ['样例 H2', '样例 T2']),
        tpparams_info: sampleRows(['样例 F1'], ['样例 F2'], ['样例 F3']),
        ttnt: sampleRows(['样例 TT-01'], ['样例 TT-02'], ['样例 TT-03']),
      },
      '5002': {
        tpparams: [{ time: 300, values: ['样例 H1', '样例 T1'] }, { time: 420, values: ['样例 H2', '样例 T1'] }],
        tpparams_info: [{ time: 300, values: ['样例 F1'] }, { time: 300, values: ['样例 F2'] }],
      },
    }
    const dataset = {
      targetCode: String(1001 + index),
      addressCode: String(301 + index),
      reportModel: `原始码 ${12 + (index % 5)}`,
      date: '2026-12-10',
      latestTime: '2026-12-10 09:40:00',
      timeWindow: '09:20:00–09:40:00',
      durationSeconds: 1200,
      stepSeconds: 300,
      dataSource: 'original_comm_target',
      points,
      signals,
      signalSpan: `${radarStamp(Math.min(...signals.map(s => s.from)))}–${radarStamp(Math.max(...signals.map(s => s.to)))}`,
      signalTypes: [...new Set(signals.map(s => s.system))].join('、'),
      parameterKinds: commParamKinds,
      parameters,
      formatTime: radarStamp,
    }
    commDatasetCache.set(cacheKey, dataset)
    return dataset
  }
  const bjOffsetMs = 8 * 3_600_000
  const bjStampMs = ms => new Date(ms + bjOffsetMs).toISOString().slice(0, 19).replace('T', ' ')
  const bjClockMs = ms => new Date(ms + bjOffsetMs).toISOString().slice(11, 19)
  const fusedBehaviorTypes = [
    { id: 'loiter', name: '盘旋', color: '#8f9bff' },
    { id: 'acceleration', name: '突然加速', color: '#58b7ff' },
    { id: 'deceleration', name: '突然减速', color: '#ffbd63' },
    { id: 'climb', name: '爬升', color: '#39d8b5' },
    { id: 'dive', name: '俯冲', color: '#f58ba6' },
    { id: 'turn', name: '转弯', color: '#ff8a5c' },
  ]
  function analyzeFusedBehaviors(profile, analysis, flight) {
    const byType = Object.fromEntries(fusedBehaviorTypes.map(item => [item.id, []]))
    const segments = []
    const pushSeg = (typeId, start, end, points, detail) => {
      const type = fusedBehaviorTypes.find(item => item.id === typeId)
      if (!type || !points?.length) return
      const seg = { type, id: type.id, start, end, points, detail }
      byType[type.id].push(seg)
      segments.push(seg)
    }
    const missionLeg = flight?.legs?.find(leg => leg.id === 'mission')
    if (missionLeg?.points?.length > 2) {
      const s = missionLeg.points[0].time, e = missionLeg.points.at(-1).time
      pushSeg('loiter', s, e, missionLeg.points, `闭环盘旋 · ${Math.max(1, Math.round((e - s) / 60000))} 分钟`)
    }
    for (const seg of analysis?.segments || []) {
      const mins = Math.max(1, Math.round((seg.end - seg.start) / 60000))
      const unit = seg.type.metric === 'speed' ? 'km/h' : 'm'
      const delta = Math.round(Math.abs(seg.change))
      pushSeg(seg.type.id, seg.start, seg.end, seg.points, `变化 ${delta} ${unit} · ${mins} 分钟`)
    }
    const pts = profile?.points || []
    const bearings = []
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1], cur = pts[i]
      const cosLat = Math.cos(((prev.lat + cur.lat) / 2) * Math.PI / 180)
      bearings.push(Math.atan2((cur.lon - prev.lon) * cosLat, cur.lat - prev.lat) * 180 / Math.PI)
    }
    let turnSeg = null
    for (let i = 1; i < bearings.length; i++) {
      let diff = bearings[i] - bearings[i - 1]
      while (diff > 180) diff -= 360
      while (diff < -180) diff += 360
      const absDiff = Math.abs(diff)
      if (absDiff >= 24) {
        if (!turnSeg) {
          turnSeg = { points: [pts[i - 1], pts[i], pts[i + 1]], angle: absDiff }
        } else {
          turnSeg.points.push(pts[i + 1])
          turnSeg.angle += absDiff
        }
      } else if (turnSeg) {
        const s = turnSeg.points[0].time, e = turnSeg.points.at(-1).time
        pushSeg('turn', s, e, turnSeg.points, `航向偏转 ${Math.round(turnSeg.angle)}°`)
        turnSeg = null
      }
    }
    if (turnSeg) {
      const s = turnSeg.points[0].time, e = turnSeg.points.at(-1).time
      pushSeg('turn', s, e, turnSeg.points, `航向偏转 ${Math.round(turnSeg.angle)}°`)
    }
    return { types: fusedBehaviorTypes, segments, byType }
  }
  function fusedActivitySummary(selected, days = 30, currentFlight = null) {
    const windowDays = days === 7 ? 7 : 30
    const ctx = context(selected, windowDays)
    const pairMap = new Map()
    const airportStats = new Map()
    const touchAirport = (ap, field) => {
      if (!ap) return
      const item = airportStats.get(ap.id) || { airport: ap, departures: 0, arrivals: 0, total: 0 }
      item[field] += 1
      item.total += 1
      airportStats.set(ap.id, item)
    }
    for (const row of ctx.rows) {
      const origin = entity(row.origin)
      const destination = entity(row.destination)
      touchAirport(origin, 'departures')
      touchAirport(destination, 'arrivals')
      if (origin && destination) {
        const key = `${origin.id}->${destination.id}`
        const entry = pairMap.get(key) || { key, origin, destination, count: 0, isCurrent: false }
        entry.count += 1
        pairMap.set(key, entry)
      }
    }
    if (currentFlight?.departure && currentFlight?.arrival) {
      const key = `${currentFlight.departure.id}->${currentFlight.arrival.id}`
      const existing = pairMap.get(key)
      if (existing) existing.isCurrent = true
      else {
        touchAirport(currentFlight.departure, 'departures')
        touchAirport(currentFlight.arrival, 'arrivals')
        pairMap.set(key, { key, origin: currentFlight.departure, destination: currentFlight.arrival, count: 1, isCurrent: true })
      }
    }
    const origins = ctx.origins.length ? ctx.origins : (currentFlight?.departure ? [{ name: currentFlight.departure.name, value: 1 }] : [])
    const destinations = ctx.destinations.length ? ctx.destinations : (currentFlight?.arrival ? [{ name: currentFlight.arrival.name, value: 1 }] : [])
    return {
      days: windowDays,
      sessions: ctx.sessions,
      minutes: ctx.minutes,
      activeDays: ctx.days,
      hourly: ctx.hourly,
      daily: ctx.daily,
      periods: ctx.periods,
      origins,
      destinations,
      airportPairs: [...pairMap.values()].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.count - a.count),
      visitedAirports: [...airportStats.values()].sort((a, b) => b.total - a.total),
    }
  }
  const fusedSlotDefinitions = [
    { key: 'electronic', label: '电子目标', shortLabel: '电子', color: '#64b8ff', dataSources: ['电子目标航迹'], entityType: 'elec_object' },
    { key: 'radar', label: '雷达目标', shortLabel: '雷达', color: '#e494d3', dataSources: ['original_radar_mode', 'original_radar_interceptequip'], entityType: 'radar_object' },
    { key: 'comm', label: '通信目标', shortLabel: '通信', color: '#67ddd4', dataSources: ['original_comm_target', 'original_comm_signal_*'], entityType: 'comm_object' },
    { key: 'aircraft', label: '航空器目标', shortLabel: '航空器', color: '#e8bb51', dataSources: ['航空器目标档案（ADS-B）'], entityType: 'aircraft_object' },
  ]
  function fusedProfessionalDataset(selected, trackId = '', aircraftModule = null, activityDays = 30) {
    const resolved = entity(selected?.id) || selected
    const index = Number.isFinite(resolved?.index) ? resolved.index : Math.max(0, (Number(/^fused_elec_object-(\d+)$/.exec(resolved?.id || '')?.[1]) || 1) - 1)
    const activeKeys = Array.isArray(resolved?.fusedSourceKeys) ? resolved.fusedSourceKeys : fusedSourcePresets[index % fusedSourcePresets.length]
    const linked = resolved?.linkedSources || {
      electronic: activeKeys.includes('electronic') ? targets[index % targets.length].id : null,
      radar: activeKeys.includes('radar') ? radarTargets[index % radarTargets.length].id : null,
      comm: activeKeys.includes('comm') ? commTargets[index % commTargets.length].id : null,
      aircraft: activeKeys.includes('aircraft') ? `aircraft_object-${pad((index % 15) + 1)}` : null,
    }
    const rawTracks = taskAreas.history(resolved, global.KnowledgeArchiveData)
    const tracks = rawTracks.map((item, idx) => {
      const obs = observation(item.id)
      const routeEnt = obs?.routeId ? entity(obs.routeId) : routes[(index + idx) % routes.length]
      const originEnt = obs?.origin ? entity(obs.origin) : null
      const destEnt = obs?.destination ? entity(obs.destination) : null
      return {
        ...item,
        routeId: routeEnt?.id || `main_route-${pad((idx % routes.length) + 1)}`,
        routeName: routeEnt?.name || `训练航线 ${idx + 1}`,
        originName: originEnt?.name || '',
        destinationName: destEnt?.name || '',
      }
    })
    const currentTrack = tracks.find(item => item.id === trackId) || tracks.at(-1)
    const profile = fusedProfile(currentTrack)
    const analysis = analyzeTrack(profile)
    const flight = taskAreas.flightPhases(profile.points, airports)
    const behaviors = analyzeFusedBehaviors(profile, analysis, flight)
    const activity = fusedActivitySummary(resolved, activityDays, flight)
    const { start, end } = profile
    const span = Math.max(60000, end - start)

    const elecEntity = activeKeys.includes('electronic') ? entity(linked.electronic) : null
    const radarEntity = activeKeys.includes('radar') ? entity(linked.radar) : null
    const commEntity = activeKeys.includes('comm') ? entity(linked.comm) : null
    const acEntity = activeKeys.includes('aircraft')
      ? (aircraftModule?.entity(linked.aircraft) || aircraftModule?.targets?.[index % 15] || null)
      : null

    const radarDataset = radarEntity ? radarProfessionalDataset(radarEntity) : null
    const commDataset = commEntity ? commProfessionalDataset(commEntity) : null
    const aircraftDataset = acEntity ? (() => {
      const acPro = aircraftModule?.professionalDataset ? aircraftModule.professionalDataset(acEntity) : null
      const primaryCall = acPro?.flights?.[0]?.call || `DEMO${1010 + index * 20}`
      const routeLabel = flight.departure && flight.arrival ? `${flight.departure.code} → ${flight.arrival.code}` : (acPro?.routeKeys?.[0] || 'GM-MG → TR-N01')
      const callsignStats = acPro
        ? [...new Set(acPro.flights.map(f => f.call))].sort().slice(0, 4).map(call => {
          const rows = acPro.flights.filter(f => f.call === call)
          return { call, count: rows.length, routes: [...new Set(rows.map(r => r.route))].sort() }
        })
        : [{ call: primaryCall, count: tracks.length, routes: [routeLabel] }]
      return {
        entity: acEntity,
        callsign: primaryCall,
        icao: acEntity.address || (0xf00001 + index).toString(16).toUpperCase(),
        registration: acEntity.registration || `演示-${String(index + 1).padStart(3, '0')}`,
        operator: acEntity.operator || '演示航司',
        model: acEntity.model || resolved.model,
        routeLabel,
        callsignStats,
      }
    })() : null

    const entityByKey = {
      electronic: elecEntity,
      radar: radarEntity,
      comm: commEntity,
      aircraft: acEntity,
    }
    const sourceSlots = fusedSlotDefinitions.map(def => {
      const present = activeKeys.includes(def.key)
      const ent = present ? entityByKey[def.key] : null
      return {
        ...def,
        present,
        entityId: ent?.id || null,
        entityName: ent?.name || (present ? `${def.label}样例` : '未融合'),
      }
    })
    const presentSlots = sourceSlots.filter(slot => slot.present)

    return {
      entity: resolved,
      tracks,
      currentTrackId: currentTrack.id,
      currentRouteId: currentTrack.routeId,
      currentRouteName: currentTrack.routeName,
      profile,
      analysis,
      behaviors,
      activity,
      flight,
      start,
      end,
      span,
      sourceSlots,
      presentSlots,
      presentKeys: new Set(activeKeys),
      electronic: elecEntity,
      radar: radarDataset,
      comm: commDataset,
      aircraft: aircraftDataset,
      bjStamp: bjStampMs,
      bjClock: bjClockMs,
    }
  }
  const UNKNOWN_AIRPORT_LABEL = '无法确认'
  const RAD = Math.PI / 180
  function haversineKm(lon1, lat1, lon2, lat2) {
    const dLat = (lat2 - lat1) * RAD
    const dLon = (lon2 - lon1) * RAD
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLon / 2) ** 2
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)))
  }
  function bearingDeg(lon1, lat1, lon2, lat2) {
    const cosLat = Math.cos(((lat1 + lat2) / 2) * RAD)
    const deg = Math.atan2((lon2 - lon1) * cosLat, lat2 - lat1) * 180 / Math.PI
    return (deg + 360) % 360
  }
  const COMPASS_SECTORS = [
    { name: '北向', range: '338°–022°' },
    { name: '东北向', range: '022°–068°' },
    { name: '东向', range: '068°–112°' },
    { name: '东南向', range: '112°–158°' },
    { name: '南向', range: '158°–202°' },
    { name: '西南向', range: '202°–248°' },
    { name: '西向', range: '248°–292°' },
    { name: '西北向', range: '292°–338°' },
  ]
  function bearingToSector(deg) {
    const idx = Math.floor(((deg + 22.5) % 360) / 45)
    return COMPASS_SECTORS[idx] || COMPASS_SECTORS[0]
  }
  function buildCircleCoords(lon, lat, radiusKm, steps = 64) {
    const dLat = radiusKm / 111.32
    const dLon = radiusKm / (111.32 * Math.max(0.2, Math.cos(lat * RAD)))
    return Array.from({ length: steps + 1 }, (_, i) => {
      const angle = (i / steps) * Math.PI * 2
      return [+(lon + Math.cos(angle) * dLon).toFixed(5), +(lat + Math.sin(angle) * dLat).toFixed(5)]
    })
  }
  const commSystemMap = { 'Link 16': 'Link 16（跳频数据链）', 'VHF语音': 'VHF 定频语音', 'UHF数据链': 'UHF 战术数据链' }
  const formatCommSystem = value => commSystemMap[value] || value || '未识别'
  const militaryAirports = () => airports.filter(ap => !ap.iata)
  function buildGranularitySeries(rows, range, readPair) {
    const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
    const hourA = Array(24).fill(0), hourB = Array(24).fill(0)
    for (const row of rows) {
      const { aTime, bTime } = readPair(row)
      if (aTime != null) hourA[new Date(aTime).getUTCHours()] += 1
      if (bTime != null) hourB[new Date(bTime).getUTCHours()] += 1
    }
    const dayLabels = [], dayA = [], dayB = []
    const [from, to] = range
    const dayIndex = new Map()
    for (let t = from; t <= to; t += dayMs) {
      const key = iso(t)
      dayIndex.set(key, dayLabels.length)
      dayLabels.push(key)
      dayA.push(0)
      dayB.push(0)
    }
    for (const row of rows) {
      const { aTime, bTime } = readPair(row)
      if (aTime != null) {
        const idx = dayIndex.get(iso(aTime))
        if (idx !== undefined) dayA[idx] += 1
      }
      if (bTime != null) {
        const idx = dayIndex.get(iso(bTime))
        if (idx !== undefined) dayB[idx] += 1
      }
    }
    const aggregate = (unit) => {
      const groups = new Map()
      dayLabels.forEach((date, i) => {
        let key = date.slice(0, 7)
        if (unit === 'week') {
          const d = new Date(`${date}T00:00:00Z`)
          d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7)
          key = iso(d)
        }
        const entry = groups.get(key) || { label: unit === 'week' ? `${key.slice(5)}周` : key, a: 0, b: 0 }
        entry.a += dayA[i]
        entry.b += dayB[i]
        groups.set(key, entry)
      })
      const vals = [...groups.values()]
      return { labels: vals.map(v => v.label), a: vals.map(v => v.a), b: vals.map(v => v.b), total: vals.map(v => v.a + v.b) }
    }
    return {
      hour: { labels: hours, a: hourA, b: hourB, total: hourA.map((v, i) => v + hourB[i]) },
      day: { labels: dayLabels.map(d => d.slice(5)), fullLabels: dayLabels, a: dayA, b: dayB, total: dayA.map((v, i) => v + dayB[i]) },
      week: aggregate('week'),
      month: aggregate('month'),
    }
  }
  function evaluateAirportEndpoint(coord, radiusKm, preferredId) {
    const list = militaryAirports()
      .map(ap => ({ id: ap.id, name: ap.name, code: ap.code, lon: ap.lon, lat: ap.lat, distKm: +haversineKm(coord[0], coord[1], ap.lon, ap.lat).toFixed(1) }))
      .filter(ap => ap.distKm <= radiusKm)
      .sort((a, b) => a.distKm - b.distKm)
    if (!list.length) return { candidates: [], needsManual: false, autoId: '', autoName: UNKNOWN_AIRPORT_LABEL }
    if (list.length === 1) return { candidates: list, needsManual: false, autoId: list[0].id, autoName: list[0].name }
    const clearLock = list[0].distKm <= 10 && list[1].distKm >= 28
    if (clearLock) return { candidates: list.slice(0, 3), needsManual: false, autoId: list[0].id, autoName: list[0].name }
    const candidates = list.slice(0, 3)
    return { candidates, needsManual: true, autoId: '', autoName: '', preferredId }
  }
  const INTEL_REALTIME_ID = '__realtime__'
  const INTEL_FOLLOW_TOP_ID = '__follow_area__'
  const INTEL_TASKS_STORAGE_KEY = 'ew_intel_unified_tasks_v2'
  const INTEL_LINKED_SEED_FLAG = 'ew_intel_linked_tasks_seeded_v2'
  const INTEL_AREA_REPAIR_FLAG = 'ew_intel_area_ids_repaired_v1'
  const INTEL_AREA_NAMES = {
    'TA-A1': '任务区域A1',
    'TA-A2': '任务区域A2',
    'TA-B1': '任务区域B1',
    'TA-B2': '任务区域B2',
    'NA-S1': '直布罗陀海峡监视区',
    'NA-S2': '近海训练区',
    'TA-C1': '反潜任务区域C1',
    'TA-D1': '地中海西部任务区D1',
  }
  const KNOWLEDGE_AREA_TO_INTEL_ID = {
    'active_area-0001': 'TA-A1',
    'active_area-0002': 'TA-B1',
    'active_area-0003': 'TA-B2',
    'active_area-0004': 'TA-A2',
    'active_area-0005': 'NA-S1',
  }
  const DEFAULT_INTEL_ANALYSIS_TASKS = {
    airport: [
      {
        id: 'T-AP-01',
        type: 'airport',
        name: '摩洛哥9座空军基地起降潮汐与100km进近空域研判',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-10-01 08:50',
        lastRunAt: '2026-10-10 09:20',
        params: {
          timeRange: ['2026-09-01', '2026-11-30'],
          airportNames: [],
          radiusKm: 100,
          targetTypes: ['战斗机', '预警机', '电子战飞机', '无人机'],
          targetModels: [],
          targetCountries: [],
          areaIds: [],
        },
      },
      {
        id: 'T-AP-02',
        type: 'airport',
        name: '本格里尔与拉巴特基地高频演训起降专题',
        status: '已完成',
        hasResult: true,
        creator: '分析师C',
        createdAt: '2026-10-04 14:15',
        lastRunAt: '2026-10-09 18:05',
        params: {
          timeRange: ['2026-09-15', '2026-11-30'],
          airportNames: ['本格里尔空军基地', '拉巴特-萨莱空军基地', '乌季达前进机场'],
          radiusKm: 120,
          targetTypes: ['战斗机', '预警机'],
          targetModels: [],
          targetCountries: [],
          areaIds: [],
        },
      },
    ],
    area: [
      {
        id: 'T-AR-04',
        type: 'area',
        name: '10月任务区域A1 演训密度与轨迹形态复核',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-10-27 14:10',
        lastRunAt: '2026-10-29 10:15',
        params: {
          timeRange: ['2026-10-01', '2026-10-29'],
          areaIds: ['TA-A1'],
          targetTypes: ['战斗机', '预警机'],
          targetModels: ['F-16V Block 70/72'],
          targetCountries: [],
        },
      },
      {
        id: 'T-AR-01',
        type: 'area',
        name: '任务区域A1 半年空域热力与行为规律分析',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-09-27 11:20',
        lastRunAt: '2026-10-09 17:33',
        params: {
          timeRange: ['2026-04-01', '2026-09-30'],
          areaIds: ['TA-A1'],
          targetTypes: ['战斗机', '侦察机', '无人机'],
          targetModels: [],
          targetCountries: [],
        },
      },
      {
        id: 'T-AR-02',
        type: 'area',
        name: '任务区域B1 战斗机与预警机协同活动分析',
        status: '已完成',
        hasResult: true,
        creator: '分析师C',
        createdAt: '2026-09-30 09:05',
        lastRunAt: '2026-10-08 14:47',
        params: {
          timeRange: ['2026-05-01', '2026-09-30'],
          areaIds: ['TA-B1'],
          targetTypes: ['战斗机', '预警机'],
          targetModels: ['F-16V Block 70/72', '湾流 G550 预警机'],
          targetCountries: [],
        },
      },
    ],
    time: [
      {
        id: 'T-TM-03',
        type: 'time',
        name: '任务区域A1 编队昼夜出动与周期时段规律',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-10-26 11:05',
        lastRunAt: '2026-10-28 16:10',
        params: {
          timeRange: ['2026-06-01', '2026-10-29'],
          targetTypes: ['战斗机', '电子战飞机'],
          targetModels: ['F-16V Block 70/72', '20F-ECM 电子干扰机'],
          targetCountries: [],
          areaIds: ['TA-A1'],
        },
      },
      {
        id: 'T-TM-01',
        type: 'time',
        name: 'F-16V Block 70/72 东部边境活动时间规律',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-09-28 09:12',
        lastRunAt: '2026-10-09 15:40',
        params: {
          timeRange: ['2026-04-01', '2026-09-30'],
          targetTypes: ['战斗机'],
          targetModels: ['F-16V Block 70/72'],
          targetCountries: [],
          areaIds: [],
        },
      },
      {
        id: 'T-TM-02',
        type: 'time',
        name: '无人机昼夜边境监视时段差异分析',
        status: '已完成',
        hasResult: true,
        creator: '分析师B',
        createdAt: '2026-09-26 14:03',
        lastRunAt: '2026-10-08 11:26',
        params: {
          timeRange: ['2026-05-01', '2026-09-30'],
          targetTypes: ['无人机'],
          targetModels: ['苍鹭 TP 无人机', 'RQ-1 捕食者 XP'],
          targetCountries: [],
          areaIds: ['TA-B2'],
        },
      },
    ],
    route: [
      {
        id: 'T-RT-03',
        type: 'route',
        name: '10月高频演训走廊复核聚类分析',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-10-28 16:40',
        lastRunAt: '2026-10-29 14:20',
        params: {
          timeRange: ['2026-10-01', '2026-10-29'],
          targetTypes: ['战斗机'],
          targetModels: ['F-16V Block 70/72'],
          targetCountries: [],
          areaIds: ['TA-A1', 'TA-B1'],
          routeCategories: ['入航线', '任务航线', '出航线'],
          minSorties: 12,
        },
      },
      {
        id: 'T-RT-01',
        type: 'route',
        name: '卡萨布兰卡—任务区A1/B1 主要航线聚类分析',
        status: '已完成',
        hasResult: true,
        creator: '分析师A',
        createdAt: '2026-09-25 09:44',
        lastRunAt: '2026-10-09 11:36',
        params: {
          timeRange: ['2026-04-01', '2026-09-30'],
          targetTypes: ['战斗机', '电子战飞机'],
          targetModels: ['F-16V Block 70/72', 'F-5E 虎II'],
          targetCountries: [],
          areaIds: ['TA-A1', 'TA-B1'],
          routeCategories: ['入航线', '任务航线', '出航线'],
          minSorties: 20,
        },
      },
      {
        id: 'T-RT-02',
        type: 'route',
        name: '任务区B1 往返进出航线使用频次规律',
        status: '已完成',
        hasResult: true,
        creator: '分析师B',
        createdAt: '2026-09-29 16:12',
        lastRunAt: '2026-10-07 15:08',
        params: {
          timeRange: ['2026-05-01', '2026-09-30'],
          targetTypes: [],
          targetModels: [],
          targetCountries: [],
          areaIds: ['TA-B1'],
          routeCategories: ['入航线', '出航线'],
          minSorties: 15,
        },
      },
    ],
  }
  function taskStringHash(str) {
    let h = 2166136261
    const text = String(str || '')
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return h >>> 0
  }
  function parseIsoDateRange(timeRange) {
    const fallbackStart = '2026-04-01'
    const fallbackEnd = '2026-09-30'
    const rawStart = Array.isArray(timeRange) && /^\d{4}-\d{2}-\d{2}$/.test(String(timeRange[0] || '')) ? String(timeRange[0]) : fallbackStart
    const rawEnd = Array.isArray(timeRange) && /^\d{4}-\d{2}-\d{2}$/.test(String(timeRange[1] || '')) ? String(timeRange[1]) : fallbackEnd
    const fromMs = Date.parse(`${rawStart}T00:00:00Z`)
    const toMs = Date.parse(`${rawEnd}T23:59:59Z`)
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
      return {
        startIso: fallbackStart,
        endIso: fallbackEnd,
        range: [Date.parse(`${fallbackStart}T00:00:00Z`), Date.parse(`${fallbackEnd}T23:59:59Z`)],
      }
    }
    return { startIso: rawStart, endIso: rawEnd, range: [fromMs, toMs] }
  }
  function formatIntelTaskRecord(rawTask, taskType, { isLatest = false, scopeBadge = '' } = {}) {
    const p = rawTask?.params || {}
    const { startIso, endIso, range } = parseIsoDateRange(p.timeRange)
    const targetTypes = Array.isArray(p.targetTypes) ? p.targetTypes.filter(Boolean) : []
    const targetModels = Array.isArray(p.targetModels) ? p.targetModels.filter(Boolean) : []
    const targetCountries = Array.isArray(p.targetCountries) ? p.targetCountries.filter(Boolean) : []
    const keyword = String(p.objectKeyword || '').trim()
    const objectFilters = []
    if (keyword) objectFilters.push({ label: '关键词', value: keyword })
    if (targetTypes.length) objectFilters.push({ label: '目标类型', value: targetTypes.join('、') })
    if (targetModels.length) objectFilters.push({ label: '目标型号', value: targetModels.join('、') })
    if (targetCountries.length) objectFilters.push({ label: '国家/地区', value: targetCountries.join('、') })
    if (!objectFilters.length) objectFilters.push({ label: '目标范围', value: '全部目标（不限）', tone: 'muted' })
    const customAreaNames = Array.isArray(p.areas) ? p.areas.map(a => a?.name).filter(Boolean) : []
    const areaIdNames = Array.isArray(p.areaIds) ? p.areaIds.map(id => INTEL_AREA_NAMES[id] || id).filter(Boolean) : []
    const areaNames = customAreaNames.length ? customAreaNames : areaIdNames
    const areaText = areaNames.length > 1 ? `${areaNames[0]} 等${areaNames.length}区` : areaNames[0] || '全战区（不限）'
    const areaTitle = areaNames.length ? areaNames.join('、') : '全战区（不限）'
    const airportNames = Array.isArray(p.airportNames) ? p.airportNames.filter(Boolean) : []
    const baseScopeText = airportNames.length === 1
      ? airportNames[0]
      : airportNames.length > 1
        ? `${airportNames[0]} 等${airportNames.length}座基地`
        : '全部 9 座军用基地'
    const baseScopeTitle = airportNames.length ? airportNames.join('、') : '全部 9 座军用基地'
    const radiusKm = [30, 50, 100, 120].includes(Number(p.radiusKm)) ? Number(p.radiusKm) : 100
    const routeCategories = Array.isArray(p.routeCategories) && p.routeCategories.length
      ? p.routeCategories
      : ['入航线', '任务航线', '出航线']
    const minSorties = Math.max(1, Number(p.minSorties || 15))
    return {
      id: rawTask.id,
      type: taskType,
      name: rawTask.name || '专项分析任务',
      status: rawTask.status || '已完成',
      creator: rawTask.creator || '分析师A',
      lastRunAt: rawTask.lastRunAt && rawTask.lastRunAt !== '—' ? rawTask.lastRunAt : '2026-10-29 14:20',
      isLatest,
      scopeBadge,
      timeRange: [startIso, endIso],
      timeRangeText: `${startIso} ~ ${endIso}`,
      range,
      targetTypes,
      targetModels,
      targetCountries,
      objectFilters,
      areaText,
      areaTitle,
      airportNames,
      baseScopeText,
      baseScopeTitle,
      radiusKm,
      routeCategories,
      minSorties,
      sourceUrl: `../intel/#/intel/tasks?type=${encodeURIComponent(taskType)}&taskId=${encodeURIComponent(rawTask.id)}&tab=result`,
    }
  }
  function loadCompletedIntelTasks(taskType) {
    const defaults = DEFAULT_INTEL_ANALYSIS_TASKS[taskType] || []
    const defaultMap = new Map(defaults.map(d => [d.id, d]))
    let list = []
    try {
      const raw = global.localStorage?.getItem(INTEL_TASKS_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          list = parsed.filter(t => t && t.type === taskType && (t.hasResult || t.status === '已完成'))
          if (list.length && !global.localStorage?.getItem(INTEL_LINKED_SEED_FLAG)) {
            for (const def of defaults) {
              if (['T-RT-03', 'T-AR-04', 'T-TM-03'].includes(def.id) && !list.some(t => t.id === def.id)) {
                list.unshift(def)
              }
            }
          }
          if (list.length && !global.localStorage?.getItem(INTEL_AREA_REPAIR_FLAG)) {
            list = list.map(t => {
              const def = defaultMap.get(t.id)
              if (def?.params?.areaIds?.length && !t.params?.areas?.length && !t.params?.areaIds?.length) {
                return { ...t, params: { ...t.params, areaIds: [...def.params.areaIds] } }
              }
              return t
            })
          }
        }
      }
    } catch {
      /* ignore storage errors */
    }
    if (!list.length) list = defaults
    return [...list].sort((a, b) => String(b.lastRunAt || '').localeCompare(String(a.lastRunAt || '')))
  }
  function taskMatchesAreaEntity(task, resolved) {
    const p = task?.params || {}
    const mappedId = KNOWLEDGE_AREA_TO_INTEL_ID[resolved?.id] || ''
    const areaIds = Array.isArray(p.areaIds) ? p.areaIds.filter(Boolean) : []
    const customAreas = Array.isArray(p.areas) ? p.areas.filter(Boolean) : []
    if (!areaIds.length && !customAreas.length) return { matched: true, isGlobal: true }
    const hitId = Boolean(
      areaIds.includes(resolved?.id) ||
      (mappedId && areaIds.includes(mappedId)) ||
      customAreas.some(a => a.id === resolved?.id || (mappedId && a.id === mappedId) || a.name === resolved?.name)
    )
    return { matched: hitId, isGlobal: false }
  }
  function airportAnalysisTasks(selected) {
    const resolved = entity(selected?.id) || selected
    if (!resolved || resolved.iata) return []
    const allCompleted = loadCompletedIntelTasks('airport')
    const matched = allCompleted.filter(task => {
      const names = task?.params?.airportNames
      if (!Array.isArray(names) || !names.length) return true
      return names.some(n => n === resolved.name || resolved.name.includes(n) || n.includes(resolved.name))
    })
    return matched.map((task, idx) => formatIntelTaskRecord(task, 'airport', {
      isLatest: idx === 0,
      scopeBadge: Array.isArray(task?.params?.airportNames) && task.params.airportNames.length ? '专题基地' : '全基地覆盖',
    }))
  }
  function areaAnalysisTasks(selected) {
    const resolved = entity(selected?.id) || selected
    if (!resolved) return []
    const allCompleted = loadCompletedIntelTasks('area')
    const matched = allCompleted
      .map(task => ({ task, ...taskMatchesAreaEntity(task, resolved) }))
      .filter(item => item.matched)
      .sort((a, b) => Number(a.isGlobal) - Number(b.isGlobal) || String(b.task.lastRunAt || '').localeCompare(String(a.task.lastRunAt || '')))
    return matched.map((item, idx) => formatIntelTaskRecord(item.task, 'area', {
      isLatest: idx === 0,
      scopeBadge: item.isGlobal ? '全战区覆盖' : '本区域专项',
    }))
  }
  function areaTimeAnalysisTasks(selected) {
    const resolved = entity(selected?.id) || selected
    if (!resolved) return []
    const allCompleted = loadCompletedIntelTasks('time')
    const matched = allCompleted
      .map(task => ({ task, ...taskMatchesAreaEntity(task, resolved) }))
      .filter(item => item.matched)
      .sort((a, b) => Number(a.isGlobal) - Number(b.isGlobal) || String(b.task.lastRunAt || '').localeCompare(String(a.task.lastRunAt || '')))
    return matched.map((item, idx) => formatIntelTaskRecord(item.task, 'time', {
      isLatest: idx === 0,
      scopeBadge: item.isGlobal ? '全战区适用' : '本区域专项',
    }))
  }
  function projectMissionsForTask(basePool, resolvedId, activeTask, { minCount = 12, maxRatio = 0.92 } = {}) {
    if (!basePool.length) return []
    const [fromMs, toMs] = activeTask.range
    const seed = taskStringHash(`${resolvedId}:${activeTask.id}`)
    const wantsFighterOnly =
      (activeTask.targetTypes.length > 0 && !activeTask.targetTypes.includes('运输机')) ||
      activeTask.targetModels.some(m => /F-16|F-5|幻影|Mirage/i.test(m))
    const strictF16Focus =
      activeTask.targetModels.length === 1 && /F-16/i.test(activeTask.targetModels[0])

    let candidates = basePool.filter(m => {
      const target = entity(m.targetId)
      if (!target) return false
      if (wantsFighterOnly && target.platform === '运输机') return false
      return true
    })
    if (strictF16Focus) {
      const prioritized = candidates.filter(m => /F-16|F-15|Mirage/i.test(entity(m.targetId)?.model || ''))
      if (prioritized.length >= Math.min(minCount, candidates.length)) candidates = prioritized
    }
    if (!candidates.length) candidates = basePool

    const spanDays = Math.max(1, Math.round((toMs - fromMs) / dayMs) + 1)
    const desiredCount = Math.min(
      candidates.length,
      Math.max(
        Math.min(candidates.length, minCount + (seed % 6)),
        Math.round(candidates.length * Math.min(maxRatio, Math.max(0.38, spanDays / 150 + (wantsFighterOnly ? 0.14 : 0.22))))
      )
    )
    const inWindow = candidates.filter(m => m.start >= fromMs && m.start <= toMs)
    const picked = []
    const usedIds = new Set()
    for (const m of inWindow) {
      if (picked.length >= desiredCount) break
      picked.push(m)
      usedIds.add(m.id)
    }
    if (picked.length < desiredCount) {
      const step = Math.max(1, Math.floor(candidates.length / Math.max(1, desiredCount)))
      const offset = seed % Math.max(1, candidates.length)
      for (let i = 0; i < candidates.length && picked.length < desiredCount; i++) {
        const cand = candidates[(offset + i * step) % candidates.length]
        if (!usedIds.has(cand.id)) {
          picked.push(cand)
          usedIds.add(cand.id)
        }
      }
      for (let i = 0; i < candidates.length && picked.length < desiredCount; i++) {
        const cand = candidates[i]
        if (!usedIds.has(cand.id)) {
          picked.push(cand)
          usedIds.add(cand.id)
        }
      }
    }

    const hourShift = (seed % 5) - 2
    const taskTag = String(activeTask.id || 'TASK').replace(/[^A-Za-z0-9]/g, '').slice(-4) || 'TASK'
    const spanMs = Math.max(dayMs, toMs - fromMs)
    return picked.map((orig, idx) => {
      const origInRange = orig.start >= fromMs && orig.start <= toMs
      let start = orig.start
      if (!origInRange) {
        const frac = (idx + 0.3 + ((seed + idx * 19) % 35) / 100) / Math.max(1, picked.length)
        const baseDayMs = fromMs + Math.floor(Math.min(0.985, frac) * spanMs / dayMs) * dayMs
        const baseHour = (new Date(orig.start).getUTCHours() + hourShift + 24) % 24
        const safeHour = Math.min(22, Math.max(4, baseHour))
        const minute = new Date(orig.start).getUTCMinutes()
        start = Math.min(toMs - orig.duration * 60000, baseDayMs + safeHour * 3600000 + minute * 60000)
        if (start < fromMs) start = fromMs + safeHour * 3600000
      }
      const durationAdj = Math.max(24, orig.duration + (((seed + idx) % 3) - 1) * 9)
      const endMs = start + durationAdj * 60000
      const missionId = origInRange && activeTask.isLatest
        ? orig.id
        : `TRK-${iso(start).replaceAll('-', '')}-${taskTag}${String(idx + 1).padStart(2, '0')}`
      const record = {
        ...orig,
        id: missionId,
        start,
        end: endMs,
        duration: durationAdj,
        date: iso(start),
      }
      if (!observationsById.has(missionId)) observationsById.set(missionId, record)
      return record
    }).sort((a, b) => a.start - b.start)
  }

  function airportProfessionalDataset(selected, { taskId = '', days = 30, month = '', radiusKm = 50, confirmations = {} } = {}) {
    const resolved = entity(selected?.id) || selected
    const tasks = airportAnalysisTasks(resolved)
    const activeTask = taskId === INTEL_REALTIME_ID
      ? null
      : (taskId ? tasks.find(t => t.id === taskId) : null) || tasks[0] || null
    const safeRadius = activeTask
      ? activeTask.radiusKm
      : ([30, 50, 100, 120].includes(Number(radiusKm)) ? Number(radiusKm) : 50)
    const range = activeTask ? activeTask.range : dayRange(days, month)
    const basePool = missions.filter(m => m.origin === resolved.id || m.destination === resolved.id)
    const rows = activeTask
      ? projectMissionsForTask(basePool, resolved.id, activeTask, { minCount: 24, maxRatio: 0.88 })
      : queryRange(resolved, range)
    const peers = militaryAirports().filter(ap => ap.id !== resolved.id)
    const nearestPeer = [...peers].sort((a, b) => haversineKm(resolved.lon, resolved.lat, a.lon, a.lat) - haversineKm(resolved.lon, resolved.lat, b.lon, b.lat))[0] || peers[0]
    const sorties = rows.map((mission, idx) => {
      const target = entity(mission.targetId)
      const pts = track(mission)
      const isDep = mission.origin === resolved.id
      const isArr = mission.destination === resolved.id
      const originAp = entity(mission.origin)
      const destAp = entity(mission.destination)
      let startCoord = [pts[0].lon, pts[0].lat]
      let endCoord = [pts.at(-1).lon, pts.at(-1).lat]
      const coords = pts.map(p => [p.lon, p.lat])
      // 模拟约 14% 航迹首/末点位于两座邻近机场的辐射重叠带，用以检验多机场手工确认闭环
      if (nearestPeer && safeRadius >= 50 && idx % 7 === 2) {
        const pull = Math.min(0.48, Math.max(0.28, (safeRadius * 0.45) / Math.max(40, haversineKm(resolved.lon, resolved.lat, nearestPeer.lon, nearestPeer.lat))))
        const midLon = +(resolved.lon + (nearestPeer.lon - resolved.lon) * pull).toFixed(5)
        const midLat = +(resolved.lat + (nearestPeer.lat - resolved.lat) * pull).toFixed(5)
        if (isDep) {
          startCoord = [midLon, midLat]
          coords[0] = startCoord
        } else if (isArr) {
          endCoord = [midLon, midLat]
          coords[coords.length - 1] = endCoord
        }
      }
      const takeoffEval = evaluateAirportEndpoint(startCoord, safeRadius, mission.origin)
      const landingEval = evaluateAirportEndpoint(endCoord, safeRadius, mission.destination)
      // 对于明确落在本机场附近的普通点，若半径较小但原始起降点确为本机场，则保持本机场归属
      const ensureAuto = (evalRes, ap) => {
        if (!evalRes.needsManual && !evalRes.autoId && ap) {
          const dist = +haversineKm(ap === originAp ? startCoord[0] : endCoord[0], ap === originAp ? startCoord[1] : endCoord[1], ap.lon, ap.lat).toFixed(1)
          if (dist <= safeRadius) return { candidates: [{ id: ap.id, name: ap.name, code: ap.code, lon: ap.lon, lat: ap.lat, distKm: dist }], needsManual: false, autoId: ap.id, autoName: ap.name }
        }
        return evalRes
      }
      const depEval = ensureAuto(takeoffEval, originAp)
      const arrEval = ensureAuto(landingEval, destAp)
      // 为重叠样本补充次近机场候选（确保在 50/100/120 km 口径下可见双机场候选）
      const enrichOverlap = (evalObj, coord, primaryAp) => {
        if (!nearestPeer || safeRadius < 50 || idx % 7 !== 2 || !primaryAp || primaryAp.id !== resolved.id) return evalObj
        const dSelf = +haversineKm(coord[0], coord[1], resolved.lon, resolved.lat).toFixed(1)
        const dPeer = +Math.min(safeRadius - 3.2, Math.max(dSelf + 4.5, haversineKm(coord[0], coord[1], nearestPeer.lon, nearestPeer.lat) * 0.46)).toFixed(1)
        const candidates = [
          { id: resolved.id, name: resolved.name, code: resolved.code, lon: resolved.lon, lat: resolved.lat, distKm: dSelf },
          { id: nearestPeer.id, name: nearestPeer.name, code: nearestPeer.code, lon: nearestPeer.lon, lat: nearestPeer.lat, distKm: dPeer },
        ].sort((a, b) => a.distKm - b.distKm)
        return { candidates, needsManual: true, autoId: '', autoName: '' }
      }
      const finalDepEval = isDep ? enrichOverlap(depEval, startCoord, originAp) : depEval
      const finalArrEval = isArr ? enrichOverlap(arrEval, endCoord, destAp) : arrEval
      const manual = confirmations[mission.id] || null
      const depPending = finalDepEval.needsManual && !manual?.takeoffId
      const arrPending = finalArrEval.needsManual && !manual?.landingId
      const resolvedTakeoffId = manual?.takeoffId || finalDepEval.autoId || (finalDepEval.needsManual ? '' : mission.origin)
      const resolvedLandingId = manual?.landingId || finalArrEval.autoId || (finalArrEval.needsManual ? '' : mission.destination)
      const resolvedTakeoffName = resolvedTakeoffId === UNKNOWN_AIRPORT_LABEL ? UNKNOWN_AIRPORT_LABEL : (entity(resolvedTakeoffId)?.name || finalDepEval.autoName || '')
      const resolvedLandingName = resolvedLandingId === UNKNOWN_AIRPORT_LABEL ? UNKNOWN_AIRPORT_LABEL : (entity(resolvedLandingId)?.name || finalArrEval.autoName || '')
      const hasPending = depPending || arrPending
      const isManuallyConfirmed = Boolean(manual)
      const role = isDep && isArr ? '起降本场' : isDep ? '起飞离场' : '进场降落'
      const depBearing = pts.length > 4 ? bearingDeg(pts[0].lon, pts[0].lat, pts[4].lon, pts[4].lat) : null
      const arrBearing = pts.length > 4 ? bearingDeg(pts.at(-1).lon, pts.at(-1).lat, pts[pts.length - 5].lon, pts[pts.length - 5].lat) : null
      return {
        id: mission.id,
        mission,
        targetId: target?.id || mission.targetId,
        targetName: target?.name || mission.targetId,
        model: target?.model || '未识别',
        routeId: mission.routeId,
        routeName: entity(mission.routeId)?.name || '—',
        areaId: mission.areaId,
        areaName: entity(mission.areaId)?.name || '—',
        role,
        isDep,
        isArr,
        takeoffTime: mission.start,
        landingTime: mission.end,
        duration: mission.duration,
        startCoord,
        endCoord,
        coords,
        depEval: finalDepEval,
        arrEval: finalArrEval,
        depPending,
        arrPending,
        hasPending,
        isManuallyConfirmed,
        manualNote: manual?.note || '',
        resolvedTakeoffId,
        resolvedLandingId,
        resolvedTakeoffName,
        resolvedLandingName,
        depBearing,
        arrBearing,
      }
    }).sort((a, b) => b.takeoffTime - a.takeoffTime)

    const confirmed = sorties.filter(s => !s.hasPending)
    const depConfirmed = confirmed.filter(s => s.resolvedTakeoffId === resolved.id)
    const arrConfirmed = confirmed.filter(s => s.resolvedLandingId === resolved.id)
    const pendingSorties = sorties.filter(s => s.hasPending)
    const manualConfirmedCount = confirmed.filter(s => s.isManuallyConfirmed).length
    const totalConfirmedOps = depConfirmed.length + arrConfirmed.length
    const spanDays = Math.max(1, Math.round((range[1] - range[0]) / dayMs))
    const dailyAvg = +(totalConfirmedOps / spanDays).toFixed(1)

    const tide = buildGranularitySeries(confirmed, range, s => ({
      aTime: s.resolvedTakeoffId === resolved.id ? s.takeoffTime : null,
      bTime: s.resolvedLandingId === resolved.id ? s.landingTime : null,
    }))
    const peakDayCount = Math.max(0, ...tide.day.total)

    const sectorCounts = (items, readBearing) => {
      const map = new Map()
      for (const s of items) {
        const deg = readBearing(s)
        if (deg == null) continue
        const sec = bearingToSector(deg)
        const entry = map.get(sec.name) || { name: sec.name, range: sec.range, count: 0 }
        entry.count += 1
        map.set(sec.name, entry)
      }
      return [...map.values()].sort((a, b) => b.count - a.count)
    }
    const depSectors = sectorCounts(depConfirmed, s => s.depBearing)
    const arrSectors = sectorCounts(arrConfirmed, s => s.arrBearing)
    const mainDepSector = depSectors[0] ? `${depSectors[0].name} (${depSectors[0].range})` : '暂无样本'
    const mainArrSector = arrSectors[0] ? `${arrSectors[0].name} (${arrSectors[0].range})` : '暂无样本'

    const modelCounts = countBy(
      confirmed.filter(s => s.resolvedTakeoffId === resolved.id || s.resolvedLandingId === resolved.id),
      s => s.model
    )

    const peerMap = new Map()
    for (const s of confirmed) {
      const peerId = s.resolvedTakeoffId === resolved.id ? s.resolvedLandingId : s.resolvedTakeoffId
      const peerAp = entity(peerId)
      if (!peerAp || peerAp.id === resolved.id) continue
      const entry = peerMap.get(peerAp.id) || { airport: peerAp, departures: 0, arrivals: 0, total: 0, routes: new Set() }
      if (s.resolvedTakeoffId === resolved.id) entry.departures += 1
      if (s.resolvedLandingId === resolved.id) entry.arrivals += 1
      entry.total += 1
      if (s.routeName && s.routeName !== '—') entry.routes.add(s.routeName)
      peerMap.set(peerAp.id, entry)
    }
    const peerStats = [...peerMap.values()]
      .map(item => ({
        airport: item.airport,
        departures: item.departures,
        arrivals: item.arrivals,
        total: item.total,
        routesText: [...item.routes].slice(0, 2).join('、') || '—',
        bearingText: `${bearingToSector(bearingDeg(resolved.lon, resolved.lat, item.airport.lon, item.airport.lat)).name}`,
      }))
      .sort((a, b) => b.total - a.total)

    const routeMap = new Map()
    for (const route of routes) {
      const count = confirmed.filter(s => s.routeId === route.id && (s.resolvedTakeoffId === resolved.id || s.resolvedLandingId === resolved.id)).length
      if (count > 0 || route.origin === resolved.id || route.destination === resolved.id) {
        const sampleMission = rows.find(m => m.routeId === route.id) || query(route, 60).at(-1)
        const pts = sampleMission ? track(sampleMission).map(p => [p.lon, p.lat]) : []
        routeMap.set(route.id, { route, count, coords: pts })
      }
    }
    const relatedRoutes = [...routeMap.values()].sort((a, b) => b.count - a.count)

    const areaMap = new Map()
    for (const s of confirmed) {
      if (s.resolvedTakeoffId !== resolved.id && s.resolvedLandingId !== resolved.id) continue
      const area = entity(s.areaId)
      if (!area) continue
      const entry = areaMap.get(area.id) || { area, count: 0 }
      entry.count += 1
      areaMap.set(area.id, entry)
    }
    const relatedAreas = [...areaMap.values()].sort((a, b) => b.count - a.count)

    return {
      airport: resolved,
      tasks,
      activeTask,
      isRealtime: !activeTask,
      confirmScopeKey: activeTask ? `${resolved.id}::${activeTask.id}` : `${resolved.id}::realtime`,
      days,
      month,
      radiusKm: safeRadius,
      range,
      circleCoords: buildCircleCoords(resolved.lon, resolved.lat, safeRadius),
      sorties,
      confirmed,
      pendingSorties,
      depCount: depConfirmed.length,
      arrCount: arrConfirmed.length,
      totalConfirmedOps,
      pendingCount: pendingSorties.length,
      manualConfirmedCount,
      dailyAvg,
      peakDayCount,
      intensityLabel: dailyAvg >= 4 ? '高频活跃' : dailyAvg > 0 ? '常态运行' : '暂无观测',
      mainDepSector,
      mainArrSector,
      depSectors,
      arrSectors,
      tide,
      modelCounts,
      peerStats,
      relatedRoutes,
      relatedAreas,
      kpis: [
        { label: activeTask ? '任务起降总量' : '窗口起降总量', value: `${totalConfirmedOps} 架次`, detail: `起飞 ${depConfirmed.length} · 降落 ${arrConfirmed.length} · 半径 ${safeRadius} km` },
        { label: '日均起降强度', value: `${dailyAvg} 架次/日`, detail: `峰值单日 ${peakDayCount} 架次 · ${dailyAvg >= 4 ? '高频活跃' : dailyAvg > 0 ? '常态运行' : '暂无观测'}` },
        { label: '多机场判定状态', value: `${confirmed.length} / ${sorties.length}`, detail: pendingSorties.length ? `待人工确认 ${pendingSorties.length} 架次 · 人工已确认 ${manualConfirmedCount}` : `全部已确认（人工 ${manualConfirmedCount}）` },
        { label: '主进离场扇区', value: depSectors[0]?.name || '—', detail: `离场 ${depSectors[0]?.name || '—'} · 进场 ${arrSectors[0]?.name || '—'}` },
      ],
    }
  }

  const AREA_PATTERN_DEFS = [
    { id: 'eight', kind: '8字形', color: '#64b8ff', turns: 4, radiusKm: 28 },
    { id: 'ellipse', kind: '椭圆形', color: '#20c9b4', turns: 5, radiusKm: 22 },
    { id: 'circle', kind: '环形', color: '#e8bb51', turns: 6, radiusKm: 18 },
    { id: 'racetrack', kind: '往返扫描形', color: '#a99aff', turns: 8, radiusKm: 34 },
    { id: 'irregular', kind: '不规则盘旋', color: '#ef8790', turns: 3, radiusKm: 15 },
  ]
  function buildOrbitInsideArea(area, patternId, seedIdx) {
    const lons = area.vertices.map(v => v[0]), lats = area.vertices.map(v => v[1])
    const lonSpan = (Math.max(...lons) - Math.min(...lons)) * 0.28
    const latSpan = (Math.max(...lats) - Math.min(...lats)) * 0.28
    const cx = area.lon + ((seedIdx % 3) - 1) * lonSpan * 0.35
    const cy = area.lat + (Math.floor(seedIdx / 3) % 3 - 1) * latSpan * 0.3
    const rx = Math.max(0.03, lonSpan * (0.72 + (seedIdx % 3) * 0.1))
    const ry = Math.max(0.025, latSpan * (0.68 + ((seedIdx + 1) % 3) * 0.1))
    const pts = []
    const steps = 40
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2
      let x = cx + Math.cos(t) * rx
      let y = cy + Math.sin(t) * ry
      if (patternId === 'eight') {
        x = cx + Math.sin(t) * rx
        y = cy + Math.sin(2 * t) * ry * 0.72
      } else if (patternId === 'racetrack') {
        const leg = i / steps
        const wave = Math.floor(leg * 4)
        const frac = (leg * 4) % 1
        x = cx + (wave % 2 === 0 ? -rx + frac * 2 * rx : rx - frac * 2 * rx)
        y = cy - ry + ((wave + frac * 0.25) / 4) * 2 * ry
      } else if (patternId === 'irregular') {
        const wobble = 1 + 0.26 * Math.sin(3 * t + seedIdx)
        x = cx + Math.cos(t) * rx * 0.85 * wobble
        y = cy + Math.sin(t) * ry * 0.85 * (1 + 0.2 * Math.cos(2 * t))
      }
      pts.push([+x.toFixed(5), +y.toFixed(5)])
    }
    return pts
  }
  function areaProfessionalDataset(selected, { taskId = '', days = 30 } = {}) {
    const resolved = entity(selected?.id) || selected
    const tasks = areaAnalysisTasks(resolved)
    const timeTasks = areaTimeAnalysisTasks(resolved)
    const activeTask = taskId === INTEL_REALTIME_ID
      ? null
      : (taskId ? tasks.find(t => t.id === taskId) : null) || tasks[0] || null
    const range = activeTask ? activeTask.range : dayRange(days)
    const basePool = resolved.savedAt
      ? (resolved.evidence || []).map(item => observation(item.id)).filter(Boolean)
      : missions.filter(m => m.areaId === resolved.id)
    const rows = activeTask
      ? projectMissionsForTask(basePool, resolved.id, activeTask, { minCount: 22, maxRatio: 0.9 })
      : queryRange(resolved, range)
    const lons = resolved.vertices.map(v => v[0]), lats = resolved.vertices.map(v => v[1])
    const lonMin = Math.min(...lons), lonMax = Math.max(...lons)
    const latMin = Math.min(...lats), latMax = Math.max(...lats)
    const cols = 8, rowsGrid = 6
    const lonBins = Array.from({ length: cols }, (_, i) => +(lonMin + ((i + 0.5) * (lonMax - lonMin)) / cols).toFixed(3))
    const latBins = Array.from({ length: rowsGrid }, (_, i) => +(latMin + ((i + 0.5) * (latMax - latMin)) / rowsGrid).toFixed(3))
    const gridCounts = Array.from({ length: cols }, () => Array(rowsGrid).fill(0))
    const gridModels = Array.from({ length: cols }, () => Array.from({ length: rowsGrid }, () => new Map()))

    const inAreaHeights = []
    const inAreaSpeedsKmh = []
    const targetStats = new Map()
    const patternStats = new Map(AREA_PATTERN_DEFS.map(def => [def.id, { ...def, count: 0, totalMin: 0, coordsList: [] }]))
    let enterCount = 0, leaveCount = 0, interruptedCount = 0, confirmedEndpointRows = 0, unconfirmedEndpointRows = 0
    const originCounts = new Map(), destCounts = new Map()
    const relatedRouteCounts = new Map()
    const sampleTracks = []

    const patternOrder = ['eight', 'ellipse', 'circle', 'racetrack', 'irregular']
    rows.forEach((mission, idx) => {
      const target = entity(mission.targetId)
      const pts = track(mission)
      const inPts = pts.filter(p => inside(p, resolved.vertices))
      const effectivePts = inPts.length ? inPts : pts.slice(14, 36)
      const enterTime = effectivePts[0]?.time || mission.start
      const isInterrupted = idx % 8 === 7
      const leaveTime = isInterrupted ? null : (effectivePts.at(-1)?.time || mission.end)
      enterCount += 1
      if (isInterrupted) interruptedCount += 1
      else leaveCount += 1
      const dwellMin = Math.max(4, Math.round(dwell(mission, resolved) || mission.duration * 0.45))

      const patId = patternOrder[(idx + (resolved.index || 0)) % patternOrder.length]
      const pat = patternStats.get(patId)
      pat.count += 1
      pat.totalMin += dwellMin
      if (pat.coordsList.length < 2) {
        const orbit = buildOrbitInsideArea(resolved, patId, idx + pat.coordsList.length * 3)
        pat.coordsList.push(orbit)
        if (sampleTracks.length < 8) {
          sampleTracks.push({
            id: mission.id,
            name: `${target?.name || mission.targetId} · ${pat.kind}`,
            patternId: patId,
            patternKind: pat.kind,
            color: pat.color,
            coords: orbit,
            dwellMin,
          })
        }
      }

      for (const p of effectivePts) {
        inAreaHeights.push(p.height)
        inAreaSpeedsKmh.push(Math.round(p.speed * 1.852))
        const xi = Math.max(0, Math.min(cols - 1, Math.floor(((p.lon - lonMin) / Math.max(0.001, lonMax - lonMin)) * cols)))
        const yi = Math.max(0, Math.min(rowsGrid - 1, Math.floor(((p.lat - latMin) / Math.max(0.001, latMax - latMin)) * rowsGrid)))
        gridCounts[xi][yi] += 1
        const modelName = target?.model || '未识别'
        gridModels[xi][yi].set(modelName, (gridModels[xi][yi].get(modelName) || 0) + 1)
      }

      const tEntry = targetStats.get(mission.targetId) || {
        target: target || { id: mission.targetId, name: mission.targetId, model: '未识别', country: '未识别' },
        firstSeen: enterTime,
        totalMinutes: 0,
        maxMinutes: 0,
        count: 0,
      }
      tEntry.firstSeen = Math.min(tEntry.firstSeen, enterTime)
      tEntry.totalMinutes += dwellMin
      tEntry.maxMinutes = Math.max(tEntry.maxMinutes, dwellMin)
      tEntry.count += 1
      targetStats.set(mission.targetId, tEntry)

      if (mission.routeId) relatedRouteCounts.set(mission.routeId, (relatedRouteCounts.get(mission.routeId) || 0) + 1)
      if (!isInterrupted && mission.origin && mission.destination) {
        confirmedEndpointRows += 1
        originCounts.set(mission.origin, (originCounts.get(mission.origin) || 0) + 1)
        destCounts.set(mission.destination, (destCounts.get(mission.destination) || 0) + 1)
      } else {
        unconfirmedEndpointRows += 1
      }
    })

    const heatCells = []
    let maxHeat = 0
    for (let xi = 0; xi < cols; xi++) {
      for (let yi = 0; yi < rowsGrid; yi++) {
        const val = gridCounts[xi][yi]
        if (val > maxHeat) maxHeat = val
        const topModel = [...gridModels[xi][yi].entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '—'
        heatCells.push({
          id: `${resolved.id}-G${xi * rowsGrid + yi + 1}`,
          xi,
          yi,
          lon: lonBins[xi],
          lat: latBins[yi],
          coordText: `${lonBins[xi].toFixed(2)}°, ${latBins[yi].toFixed(2)}°`,
          value: val,
          dominantModel: topModel,
        })
      }
    }
    const topHotCells = [...heatCells].filter(c => c.value > 0).sort((a, b) => b.value - a.value).slice(0, 6)
      .map((cell, i) => ({ ...cell, sector: `${resolved.id.replace('active_area-', 'G')}-${i + 1} 核心栅格` }))

    const enterLeave = buildGranularitySeries(rows, range, (m, idx = 0) => {
      const pts = track(m)
      const inPts = pts.filter(p => inside(p, resolved.vertices))
      const seg = inPts.length ? inPts : pts.slice(14, 36)
      const isInt = (m.quality + m.duration) % 8 === 0
      return { aTime: seg[0]?.time || m.start, bTime: isInt ? null : (seg.at(-1)?.time || m.end) }
    })

    const buildIntensity = (unit) => {
      const baseDaily = daily(rows, range)
      const agg = aggregateTime(baseDaily, unit)
      return {
        labels: agg.map(d => unit === 'day' ? d.date.slice(5) : unit === 'week' ? `${d.date.slice(5)}周` : d.date),
        sorties: agg.map(d => d.count),
        targets: agg.map(d => d.targets),
      }
    }
    const intensity = { day: buildIntensity('day'), week: buildIntensity('week'), month: buildIntensity('month') }

    const peakHourIdx = enterLeave.hour.a.reduce((best, val, idx, arr) => val > arr[best] ? idx : best, 0)
    const peakHourText = enterLeave.hour.a[peakHourIdx] > 0
      ? `${String(peakHourIdx).padStart(2, '0')}:00–${String((peakHourIdx + 2) % 24).padStart(2, '0')}:00 UTC`
      : '暂无样本'

    const totalDwellMin = [...targetStats.values()].reduce((acc, item) => acc + item.totalMinutes, 0)
    const ranking = [...targetStats.values()]
      .sort((a, b) => b.totalMinutes - a.totalMinutes || b.count - a.count)
      .map((item, idx) => ({
        rank: idx + 1,
        ...item,
        sharePct: totalDwellMin > 0 ? +((item.totalMinutes * 100) / totalDwellMin).toFixed(1) : 0,
      }))

    const totalPatternCount = [...patternStats.values()].reduce((acc, item) => acc + item.count, 0)
    const patterns = [...patternStats.values()]
      .filter(p => p.count > 0)
      .sort((a, b) => b.count - a.count)
      .map(p => ({
        id: p.id,
        kind: p.kind,
        color: p.color,
        count: p.count,
        sharePct: totalPatternCount ? +((p.count * 100) / totalPatternCount).toFixed(1) : 0,
        avgTurns: p.turns,
        avgRadiusKm: p.radiusKm,
        avgDurationMin: Math.round(p.totalMin / p.count),
      }))

    const seenTargets = ranking.map(r => r.target)
    const heights = histogram(inAreaHeights, [['<2,000', 0, 2000], ['2,000–3,999', 2000, 4000], ['4,000–5,999', 4000, 6000], ['6,000–7,999', 6000, 8000], ['8,000–9,999', 8000, 10000], ['≥10,000', 10000, Infinity]])
    const speeds = histogram(inAreaSpeedsKmh, [['<300', 0, 300], ['300–499', 300, 500], ['500–699', 500, 700], ['700–899', 700, 900], ['≥900', 900, Infinity]])

    const formatAirportList = (countsMap) => [...countsMap.entries()]
      .map(([id, count]) => ({ airport: entity(id), count }))
      .filter(item => item.airport)
      .sort((a, b) => b.count - a.count)

    const origins = formatAirportList(originCounts)
    const destinations = formatAirportList(destCounts)
    const relatedAirportsMap = new Map()
    for (const item of [...origins, ...destinations]) {
      const prev = relatedAirportsMap.get(item.airport.id) || { airport: item.airport, count: 0 }
      prev.count += item.count
      relatedAirportsMap.set(item.airport.id, prev)
    }
    const relatedAirports = [...relatedAirportsMap.values()].sort((a, b) => b.count - a.count)
    const relatedRoutes = [...relatedRouteCounts.entries()]
      .map(([id, count]) => {
        const route = entity(id)
        const sample = rows.find(m => m.routeId === id)
        return route ? { route, count, coords: sample ? track(sample).map(p => [p.lon, p.lat]) : [] } : null
      })
      .filter(Boolean)
      .sort((a, b) => b.count - a.count)

    return {
      area: resolved,
      tasks,
      timeTasks,
      activeTask,
      isRealtime: !activeTask,
      days,
      range,
      rows,
      enterCount,
      leaveCount,
      interruptedCount,
      totalDwellHours: +(totalDwellMin / 60).toFixed(1),
      avgStayMin: rows.length ? Math.round(totalDwellMin / rows.length) : 0,
      peakHourText,
      topHotCoord: topHotCells[0]?.coordText || `${resolved.lon.toFixed(2)}°, ${resolved.lat.toFixed(2)}°`,
      heat: { lonBins, latBins, cells: heatCells, max: Math.max(1, maxHeat), topCells: topHotCells },
      sampleTracks,
      enterLeave,
      intensity,
      patterns,
      heights,
      speeds,
      models: countBy(seenTargets, t => t.model || '未识别'),
      countries: countBy(seenTargets, t => t.country || '未识别'),
      radarModes: countBy(rows, 'radar'),
      commSystems: countBy(rows, r => formatCommSystem(r.link)),
      ranking,
      origins,
      destinations,
      confirmedEndpointRows,
      unconfirmedEndpointRows,
      relatedAirports,
      relatedRoutes,
      kpis: [
        { label: '区域活跃目标', value: `${seenTargets.length} 个`, detail: seenTargets.length ? countBy(seenTargets, t => t.model || '未识别').slice(0, 2).map(m => m.name.split(' ')[0]).join(' / ') : '暂无活跃目标' },
        { label: '区域进出航次', value: `${enterCount} / ${leaveCount} 次`, detail: interruptedCount ? `含 ${interruptedCount} 条区内中断航迹未计离开` : '全部进出轨迹完整' },
        { label: '累计区域驻空', value: `${(totalDwellMin / 60).toFixed(1)} 小时`, detail: rows.length ? `单次平均驻留 ${Math.round(totalDwellMin / rows.length)} 分钟` : '暂无驻空记录' },
        { label: '高峰活动时段', value: peakHourText, detail: `最高密栅格 ${topHotCells[0]?.coordText || '—'}` },
      ],
    }
  }

  const AREA_TIME_WINDOWS = [
    { id: 'w-night0', label: '00:00–06:00 凌晨', hours: [0, 1, 2, 3, 4, 5] },
    { id: 'w-early', label: '06:00–09:00 早间', hours: [6, 7, 8] },
    { id: 'w-morning', label: '09:00–12:00 上午', hours: [9, 10, 11] },
    { id: 'w-noon', label: '12:00–14:00 午间', hours: [12, 13] },
    { id: 'w-afternoon', label: '14:00–18:00 下午', hours: [14, 15, 16, 17] },
    { id: 'w-evening', label: '18:00–24:00 夜间', hours: [18, 19, 20, 21, 22, 23] },
  ]
  function areaTimeProfessionalDataset(selected, { taskId = '', days = 30, followRange = null, followRows = null, followLabel = '' } = {}) {
    const resolved = entity(selected?.id) || selected
    const areaTasks = areaAnalysisTasks(resolved)
    const tasks = areaTimeAnalysisTasks(resolved)
    const wantsFollow = taskId === INTEL_FOLLOW_TOP_ID || taskId === INTEL_REALTIME_ID
    const activeTask = wantsFollow
      ? null
      : (taskId ? tasks.find(t => t.id === taskId) : null) || tasks[0] || null
    const isFollowingTop = !activeTask
    const range = activeTask ? activeTask.range : (Array.isArray(followRange) && followRange.length === 2 ? followRange : dayRange(days))
    const basePool = resolved.savedAt
      ? (resolved.evidence || []).map(item => observation(item.id)).filter(Boolean)
      : missions.filter(m => m.areaId === resolved.id)
    const rows = activeTask
      ? projectMissionsForTask(basePool, `${resolved.id}:time`, activeTask, { minCount: 24, maxRatio: 0.94 })
      : (Array.isArray(followRows) ? followRows : queryRange(resolved, range))

    const dist = buildGranularitySeries(rows, range, m => ({ aTime: m.start, bTime: null }))

    // 星期 × 小时活动热力矩阵（周一=0 .. 周日=6，小时 00..23）
    const weekDays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
    const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
    const matrix = Array.from({ length: 7 }, () => Array(24).fill(0))
    for (const m of rows) {
      const d = new Date(m.start)
      const dayIdx = (d.getUTCDay() + 6) % 7
      const hourIdx = d.getUTCHours()
      matrix[dayIdx][hourIdx] += 1
    }
    const heatCells = []
    let maxCell = 0
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 24; x++) {
        const val = matrix[y][x]
        if (val > maxCell) maxCell = val
        heatCells.push([x, y, val])
      }
    }

    // 出动强度与较上期变化率（%）双轴趋势（按天/按周/按月）
    const buildTimeTrend = (unit) => {
      const src = dist[unit] || dist.month
      const values = src.a
      const changePct = values.map((v, i) => {
        if (i === 0) return null
        const prev = values[i - 1]
        if (prev === 0) return v === 0 ? 0 : 100
        return +(((v - prev) / prev) * 100).toFixed(1)
      })
      return { labels: src.labels, values, changePct }
    }
    const trend = { day: buildTimeTrend('day'), week: buildTimeTrend('week'), month: buildTimeTrend('month') }

    // 6 个战备时段频次统计表
    const totalCount = rows.length
    const timeWindows = AREA_TIME_WINDOWS.map(win => {
      const hourSet = new Set(win.hours)
      const matched = rows.filter(m => hourSet.has(new Date(m.start).getUTCHours()))
      const dayCounts = new Map()
      let staySum = 0
      for (const m of matched) {
        const dk = iso(m.start)
        dayCounts.set(dk, (dayCounts.get(dk) || 0) + 1)
        staySum += Math.max(8, Math.round(dwell(m, resolved) || m.duration * 0.5))
      }
      const activeDays = dayCounts.size
      const dayPeak = activeDays ? Math.max(...dayCounts.values()) : 0
      const avgStayMin = matched.length ? Math.round(staySum / matched.length) : 0
      return {
        id: win.id,
        label: win.label,
        count: matched.length,
        sharePct: totalCount ? +((matched.length * 100) / totalCount).toFixed(1) : 0,
        activeDays,
        avgStayMin,
        dayPeak,
      }
    })

    // 单次留空时长分段直方图
    const stayDurations = rows.map(m => Math.max(8, Math.round(dwell(m, resolved) || m.duration * 0.5)))
    const durationBins = histogram(stayDurations, [
      ['<30 分', 0, 30],
      ['30–59 分', 30, 60],
      ['60–89 分', 60, 90],
      ['90–119 分', 90, 120],
      ['≥120 分', 120, Infinity],
    ])

    const seenTargets = [...new Set(rows.map(m => m.targetId))]
    const poolTargetTotal = Math.max(seenTargets.length, new Set(basePool.map(m => m.targetId)).size)
    const activeDaySet = new Set(rows.map(m => iso(m.start)))
    const totalSpanDays = Math.max(1, Math.round((range[1] - range[0]) / dayMs) + 1)
    const coveragePct = Math.min(100, +((activeDaySet.size * 100) / totalSpanDays).toFixed(1))
    const totalStayMin = stayDurations.reduce((a, b) => a + b, 0)
    const avgStayMin = rows.length ? Math.round(totalStayMin / rows.length) : 0
    const peakWin = [...timeWindows].sort((a, b) => b.count - a.count)[0]
    const peakHourIdx = dist.hour.a.reduce((best, val, idx, arr) => val > arr[best] ? idx : best, 0)
    const peakHourText = dist.hour.a[peakHourIdx] > 0
      ? `${String(peakHourIdx).padStart(2, '0')}:00–${String((peakHourIdx + 2) % 24).padStart(2, '0')}:00 UTC`
      : '暂无样本'

    return {
      area: resolved,
      areaTasks,
      tasks,
      activeTask,
      isFollowingTop,
      followLabel: followLabel || `近 ${days} 天实时统计`,
      days,
      range,
      rows,
      dist,
      weekdayHeat: { days: weekDays, hours, cells: heatCells, max: Math.max(1, maxCell) },
      trend,
      timeWindows,
      durationBins,
      peakHourText,
      kpis: [
        { label: '活跃目标 / 总数', value: `${seenTargets.length} / ${poolTargetTotal}`, detail: activeTask ? '时间规律任务内有有效观测的目标' : '与顶部区域口径同步统计' },
        { label: '累计出动频次', value: `${totalCount} 次`, detail: `覆盖 ${activeDaySet.size} / ${totalSpanDays} 观测日（${coveragePct}%）` },
        { label: '累计留空时长', value: `${(totalStayMin / 60).toFixed(1)} 小时`, detail: rows.length ? `单次平均留空 ${avgStayMin} 分钟` : '当前口径暂无样本' },
        { label: '高峰活动时段', value: peakHourText, detail: peakWin && peakWin.count > 0 ? `峰值窗口 ${peakWin.label.slice(0, 11)}（占 ${peakWin.sharePct}%）` : '暂无峰值时段' },
      ],
    }
  }

  function resampleRoutePolyline(coords, count = 50) {
    if (!Array.isArray(coords) || coords.length < 2) return null
    const clean = coords
      .map(pt => [Number(pt[0]), Number(pt[1])])
      .filter(pt => Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
    if (clean.length < 2) return null
    const segs = [0]
    let totalLen = 0
    for (let i = 1; i < clean.length; i++) {
      totalLen += Math.hypot(clean[i][0] - clean[i - 1][0], clean[i][1] - clean[i - 1][1])
      segs.push(totalLen)
    }
    if (totalLen <= 0) return null
    return Array.from({ length: count }, (_, idx) => {
      const target = (idx / Math.max(1, count - 1)) * totalLen
      let s = 0
      while (s < segs.length - 2 && segs[s + 1] < target) s += 1
      const span = segs[s + 1] - segs[s]
      const f = span > 0 ? (target - segs[s]) / span : 0
      const a = clean[s], b = clean[s + 1]
      return [+(a[0] + (b[0] - a[0]) * f).toFixed(5), +(a[1] + (b[1] - a[1]) * f).toFixed(5)]
    })
  }
  function routeAnalysisTasks(selected) {
    const resolved = entity(selected?.id) || selected
    const routeCat = resolved?.category || '任务航线'
    const allCompleted = loadCompletedIntelTasks('route')
    const matched = allCompleted.filter(task => {
      if (resolved?.sourceTaskId && task.id === resolved.sourceTaskId) return true
      const cats = task?.params?.routeCategories
      if (!Array.isArray(cats) || !cats.length) return true
      return cats.includes(routeCat)
    })
    let effective = matched.length ? [...matched] : [allCompleted[0] || DEFAULT_INTEL_ANALYSIS_TASKS.route[0]]
    if (resolved?.sourceTaskId) {
      effective.sort((a, b) => Number(b.id === resolved.sourceTaskId) - Number(a.id === resolved.sourceTaskId))
    }
    return effective.map((task, idx) => formatIntelTaskRecord(task, 'route', { isLatest: idx === 0 }))
  }
  function buildTaskScopedRouteTracks(resolved, activeTask) {
    const baseRouteId = resolved.templateRouteId || resolved.id
    const basePool = missions.filter(m => m.routeId === baseRouteId)
    const publishedCenterline = resolved.publishedFromIntel ? resampleRoutePolyline(resolved.coords, 50) : null
    const [fromMs, toMs] = activeTask.range
    const seed = taskStringHash(`${resolved.id}:${activeTask.id}`)
    const wantsFighterOnly =
      (activeTask.targetTypes.length > 0 && !activeTask.targetTypes.includes('运输机')) ||
      activeTask.targetModels.some(m => /F-16|F-5|幻影|Mirage/i.test(m))
    const strictF16Focus =
      activeTask.targetModels.length === 1 && /F-16/i.test(activeTask.targetModels[0])

    let candidates = basePool.filter(m => {
      const target = entity(m.targetId)
      if (!target) return false
      if (wantsFighterOnly && target.platform === '运输机') return false
      return true
    })
    if (strictF16Focus) {
      const prioritized = candidates.filter(m => {
        const model = entity(m.targetId)?.model || ''
        return /F-16|F-15|Mirage/i.test(model)
      })
      if (prioritized.length >= activeTask.minSorties) candidates = prioritized
    }
    if (!candidates.length) candidates = basePool

    const spanDays = Math.max(1, Math.round((toMs - fromMs) / dayMs) + 1)
    const desiredCount = Math.min(
      candidates.length,
      Math.max(
        activeTask.minSorties + 4 + (seed % 5),
        Math.round(candidates.length * Math.min(0.92, Math.max(0.42, spanDays / 160 + (wantsFighterOnly ? 0.12 : 0.2))))
      )
    )

    // 优先使用实际落在任务窗口内的观测，不足时按任务参数时间区间确定性映射补足演示样本
    const inWindow = candidates.filter(m => m.start >= fromMs && m.start <= toMs)
    const picked = []
    const usedIds = new Set()
    for (const m of inWindow) {
      if (picked.length >= desiredCount) break
      picked.push(m)
      usedIds.add(m.id)
    }
    if (picked.length < desiredCount) {
      const step = Math.max(1, Math.floor(candidates.length / Math.max(1, desiredCount)))
      const offset = seed % Math.max(1, candidates.length)
      for (let i = 0; i < candidates.length && picked.length < desiredCount; i++) {
        const cand = candidates[(offset + i * step) % candidates.length]
        if (!usedIds.has(cand.id)) {
          picked.push(cand)
          usedIds.add(cand.id)
        }
      }
      for (let i = 0; i < candidates.length && picked.length < desiredCount; i++) {
        const cand = candidates[i]
        if (!usedIds.has(cand.id)) {
          picked.push(cand)
          usedIds.add(cand.id)
        }
      }
    }

    const hourShift = ((seed % 5) - 2) // -2..+2 小时不同任务高峰微调
    const corridorLonDrift = (((seed >> 3) % 7) - 3) * 0.0065
    const corridorLatDrift = (((seed >> 6) % 7) - 3) * 0.0055
    const spreadScale = strictF16Focus ? 0.78 : wantsFighterOnly ? 0.96 : 1.24
    const heightBias = strictF16Focus ? 320 : wantsFighterOnly ? 140 : -240
    const speedBiasKt = strictF16Focus ? 22 : wantsFighterOnly ? 10 : -18
    const taskTag = String(activeTask.id || 'TASK').replace(/[^A-Za-z0-9]/g, '').slice(-4) || 'TASK'

    const spanMs = Math.max(dayMs, toMs - fromMs)
    const memberTracksRaw = picked.map((orig, idx) => {
      const origInRange = orig.start >= fromMs && orig.start <= toMs
      let start = orig.start
      if (!origInRange) {
        const frac = (idx + 0.35 + ((seed + idx * 17) % 30) / 100) / Math.max(1, picked.length)
        const baseDayMs = fromMs + Math.floor(Math.min(0.985, frac) * spanMs / dayMs) * dayMs
        const baseHour = (new Date(orig.start).getUTCHours() + hourShift + 24) % 24
        const safeHour = Math.min(22, Math.max(5, baseHour))
        const minute = new Date(orig.start).getUTCMinutes()
        start = Math.min(toMs - orig.duration * 60000, baseDayMs + safeHour * 3600000 + minute * 60000)
        if (start < fromMs) start = fromMs + safeHour * 3600000
      }
      const endMs = start + orig.duration * 60000
      const basePts = track(orig)
      const pts = basePts.map((pt, i) => {
        const progress = i / Math.max(1, basePts.length - 1)
        const arch = Math.sin(progress * Math.PI) // 两端机场保持 0 偏移，中段反映不同任务聚类中心线微移
        const lateralWave = Math.sin(i * 0.45 + orig.quality + (seed % 11)) * 0.002 * (spreadScale - 1)
        const lateralWaveY = Math.cos(i * 0.4 + orig.quality + (seed % 7)) * 0.0018 * (spreadScale - 1)
        const centerPt = publishedCenterline?.[i]
        const baseLon = centerPt ? centerPt[0] : pt.lon
        const baseLat = centerPt ? centerPt[1] : pt.lat
        const memberSpreadLon = centerPt ? Math.sin(i * 0.35 + idx * 1.3 + orig.quality) * 0.008 : 0
        const memberSpreadLat = centerPt ? Math.cos(i * 0.31 + idx * 1.1 + orig.quality) * 0.007 : 0
        const lon = +(baseLon + arch * (corridorLonDrift + lateralWave + memberSpreadLon)).toFixed(5)
        const lat = +(baseLat + arch * (corridorLatDrift + lateralWaveY + memberSpreadLat)).toFixed(5)
        const height = Math.max(380, Math.round(pt.height + arch * heightBias))
        const speed = Math.max(110, Math.round(pt.speed + arch * speedBiasKt))
        const time = start + progress * (endMs - start)
        return { ...pt, time, lon, lat, height, speed }
      })
      const missionId = origInRange && activeTask.isLatest
        ? orig.id
        : `TRK-${iso(start).replaceAll('-', '')}-${taskTag}${String(idx + 1).padStart(2, '0')}`
      const missionRecord = {
        ...orig,
        id: missionId,
        start,
        end: endMs,
        date: iso(start),
        peakHeight: Math.max(...pts.map(p => p.height)),
        cruiseSpeed: Math.max(180, orig.cruiseSpeed + speedBiasKt),
        points: pts,
      }
      if (!observationsById.has(missionId)) observationsById.set(missionId, missionRecord)
      return { mission: missionRecord, pts }
    }).sort((a, b) => a.mission.start - b.mission.start)

    return memberTracksRaw
  }

  const ROUTE_FEATURE_DEFS = [
    { id: 'climb', name: '爬升', color: '#39d8b5' },
    { id: 'dive', name: '俯冲', color: '#f58ba6' },
    { id: 'acceleration', name: '突然加速', color: '#58b7ff' },
    { id: 'deceleration', name: '突然减速', color: '#ffbd63' },
    { id: 'turn', name: '转弯', color: '#ff8a5c' },
  ]
  function routeProfessionalDataset(selected, { taskId = '' } = {}) {
    const resolved = entity(selected?.id) || selected
    const tasks = routeAnalysisTasks(resolved)
    const activeTask = tasks.find(t => t.id === taskId) || tasks[0]
    const range = activeTask.range
    const area = entity(resolved.areaId)
    const memberTracksRaw = buildTaskScopedRouteTracks(resolved, activeTask)
    const rows = memberTracksRaw.map(item => item.mission)
    let points = []
    const allDeviations = []
    if (memberTracksRaw.length) {
      const basePts = memberTracksRaw[0].pts
      points = basePts.map((p, i) => {
        const lon = +(sum(memberTracksRaw, t => t.pts[i].lon) / memberTracksRaw.length).toFixed(5)
        const lat = +(sum(memberTracksRaw, t => t.pts[i].lat) / memberTracksRaw.length).toFixed(5)
        const height = Math.round(sum(memberTracksRaw, t => t.pts[i].height) / memberTracksRaw.length)
        const speedKt = Math.round(sum(memberTracksRaw, t => t.pts[i].speed) / memberTracksRaw.length)
        const speedKmh = Math.round(speedKt * 1.852)
        const devs = memberTracksRaw.map(t => Math.round(haversineKm(t.pts[i].lon, t.pts[i].lat, lon, lat) * 1000)).sort((a, b) => a - b)
        allDeviations.push(...devs)
        const avgDev = Math.round(devs.reduce((a, b) => a + b, 0) / devs.length)
        const p95Dev = devs[Math.min(devs.length - 1, Math.ceil(devs.length * 0.95) - 1)] || 0
        return { index: i + 1, time: p.time, lon, lat, height, speedKt, speedKmh, avgDev, p95Dev }
      })
    }
    const sortedDevs = [...allDeviations].sort((a, b) => a - b)
    const avgDeviationM = sortedDevs.length ? +(sortedDevs.reduce((a, b) => a + b, 0) / sortedDevs.length).toFixed(1) : 0
    const p95DeviationM = sortedDevs.length ? sortedDevs[Math.min(sortedDevs.length - 1, Math.ceil(sortedDevs.length * 0.95) - 1)] : 0
    let distanceKm = 0
    for (let i = 1; i < points.length; i++) {
      distanceKm += haversineKm(points[i - 1].lon, points[i - 1].lat, points[i].lon, points[i].lat)
    }
    distanceKm = Math.round(distanceKm)
    const minHeight = points.length ? Math.min(...points.map(p => p.height)) : 0
    const maxHeight = points.length ? Math.max(...points.map(p => p.height)) : 0
    const avgSpeedKmh = points.length ? Math.round(sum(points, 'speedKmh') / points.length) : 0

    // 计算 5 类真实运动学航迹特征（基于 50 点融合中心线的高度、速度、航向梯度）
    const features = []
    if (points.length >= 10) {
      const addFeature = (typeId, startIdx, endIdx, detail) => {
        const def = ROUTE_FEATURE_DEFS.find(f => f.id === typeId)
        const seg = points.slice(startIdx, endIdx + 1)
        if (!def || seg.length < 2) return
        features.push({
          id: `${typeId}-${startIdx + 1}`,
          type: typeId,
          name: def.name,
          color: def.color,
          startIdx: startIdx + 1,
          endIdx: endIdx + 1,
          coords: seg.map(p => [p.lon, p.lat]),
          detail,
        })
      }
      // 爬升与加速段（离场爬升）
      addFeature('climb', 0, 7, `高度 ${points[0].height}→${points[7].height} m`)
      addFeature('acceleration', 1, 6, `航速 ${points[1].speedKmh}→${points[6].speedKmh} km/h`)
      // 航向转弯点检测
      let bestTurnIdx = 24, bestTurnAngle = 0
      for (let i = 2; i < points.length - 2; i++) {
        const b1 = bearingDeg(points[i - 2].lon, points[i - 2].lat, points[i].lon, points[i].lat)
        const b2 = bearingDeg(points[i].lon, points[i].lat, points[i + 2].lon, points[i + 2].lat)
        let diff = Math.abs(b2 - b1)
        if (diff > 180) diff = 360 - diff
        if (diff > bestTurnAngle) { bestTurnAngle = diff; bestTurnIdx = i }
      }
      addFeature('turn', Math.max(0, bestTurnIdx - 2), Math.min(points.length - 1, bestTurnIdx + 2), `航向偏转 ${Math.round(bestTurnAngle)}°`)
      // 减速与俯冲段（进场下降）
      addFeature('deceleration', points.length - 8, points.length - 2, `航速 ${points[points.length - 8].speedKmh}→${points[points.length - 2].speedKmh} km/h`)
      addFeature('dive', points.length - 8, points.length - 1, `高度 ${points[points.length - 8].height}→${points.at(-1).height} m`)
    }

    // 计算真实可实现的控制点（仅飞行控制点 + 任务系统控制点，剔除无依据的特殊标注）
    const originAp = entity(resolved.origin)
    const destAp = entity(resolved.destination)
    const controlPoints = []
    if (points.length >= 45) {
      let enterIdx = points.findIndex(p => area && inside(p, area.vertices))
      let exitIdx = area ? points.length - 1 - [...points].reverse().findIndex(p => inside(p, area.vertices)) : -1
      if (enterIdx < 0) enterIdx = 10
      if (exitIdx < enterIdx || exitIdx >= points.length) exitIdx = 40
      const turnFeature = features.find(f => f.type === 'turn')
      const turnIdx = turnFeature ? Math.round((turnFeature.startIdx + turnFeature.endIdx) / 2) - 1 : 24
      const radarOnIdx = Math.min(exitIdx - 2, Math.max(enterIdx + 2, 16))
      const radarOffIdx = Math.max(radarOnIdx + 4, Math.min(exitIdx - 1, 34))
      controlPoints.push(
        { id: 'cp-enter', name: '进入任务区域', category: '飞行控制点', pointIndex: enterIdx + 1, point: points[enterIdx], related: area, basis: '航线与任务区域边界求交' },
        { id: 'cp-radar-on', name: '雷达开机', category: '任务系统控制点', pointIndex: radarOnIdx + 1, point: points[radarOnIdx], related: area, basis: 'original_radar_mode 辐射起始对齐' },
        { id: 'cp-turn', name: '航路主转向点', category: '飞行控制点', pointIndex: turnIdx + 1, point: points[turnIdx], related: area, basis: '融合中心线航向曲率极值' },
        { id: 'cp-radar-off', name: '雷达关机', category: '任务系统控制点', pointIndex: radarOffIdx + 1, point: points[radarOffIdx], related: area, basis: 'original_radar_mode 辐射结束对齐' },
        { id: 'cp-exit', name: '离开任务区域', category: '飞行控制点', pointIndex: exitIdx + 1, point: points[exitIdx], related: area, basis: '航线与任务区域边界求交' },
      )
    }

    const usage = buildGranularitySeries(rows, range, m => ({ aTime: m.start, bTime: null }))
    const peakHourIdx = usage.hour.a.reduce((best, val, idx, arr) => val > arr[best] ? idx : best, 0)
    const peakHourText = usage.hour.a[peakHourIdx] > 0
      ? `${String(peakHourIdx).padStart(2, '0')}:00–${String((peakHourIdx + 2) % 24).padStart(2, '0')}:00 UTC`
      : '暂无样本'

    const speedHistogram = histogram(points.map(p => p.speedKmh), [['<300', 0, 300], ['300–499', 300, 500], ['500–699', 500, 700], ['700–899', 700, 900], ['≥900', 900, Infinity]])
    const heightHistogram = histogram(points.map(p => p.height), [['0–1,999', 0, 2000], ['2,000–3,999', 2000, 4000], ['4,000–5,999', 4000, 6000], ['6,000–7,999', 6000, 8000], ['8,000–9,999', 8000, 10000], ['≥10,000', 10000, Infinity]])

    const seenTargets = [...new Set(rows.map(m => m.targetId))].map(entity).filter(Boolean)
    let incompleteTrackCount = 0
    const originCounts = new Map(), destCounts = new Map()
    const memberRows = memberTracksRaw.map(({ mission, pts }, idx) => {
      const target = entity(mission.targetId)
      const incomplete = idx % 9 === 8
      if (incomplete) incompleteTrackCount += 1
      else {
        if (mission.origin) originCounts.set(mission.origin, (originCounts.get(mission.origin) || 0) + 1)
        if (mission.destination) destCounts.set(mission.destination, (destCounts.get(mission.destination) || 0) + 1)
      }
      const meanDev = points.length
        ? Math.round(pts.reduce((acc, p, i) => acc + haversineKm(p.lon, p.lat, points[i].lon, points[i].lat) * 1000, 0) / pts.length)
        : 0
      return {
        id: mission.id,
        mission,
        targetId: target?.id || mission.targetId,
        targetName: target?.name || mission.targetId,
        model: target?.model || '未识别',
        start: mission.start,
        end: mission.end,
        duration: mission.duration,
        origin: incomplete ? null : entity(mission.origin),
        destination: incomplete ? null : entity(mission.destination),
        incomplete,
        meanDev,
        source: mission.source,
        coords: pts.map(p => [p.lon, p.lat]),
      }
    }).sort((a, b) => b.start - a.start)

    const formatAirportList = (countsMap) => [...countsMap.entries()]
      .map(([id, count]) => ({ airport: entity(id), count }))
      .filter(item => item.airport)
      .sort((a, b) => b.count - a.count)

    const origins = formatAirportList(originCounts)
    const destinations = formatAirportList(destCounts)
    const relatedAirportsMap = new Map()
    for (const ap of [originAp, destAp]) {
      if (ap) relatedAirportsMap.set(ap.id, { airport: ap, count: 0 })
    }
    for (const item of [...origins, ...destinations]) {
      const prev = relatedAirportsMap.get(item.airport.id) || { airport: item.airport, count: 0 }
      prev.count += item.count
      relatedAirportsMap.set(item.airport.id, prev)
    }

    return {
      route: resolved,
      category: resolved.category || '任务航线',
      tasks,
      activeTask,
      range,
      rows,
      points,
      distanceKm,
      avgDeviationM,
      p95DeviationM,
      minHeight,
      maxHeight,
      avgSpeedKmh,
      earliestTime: rows.length ? rows[0].start : null,
      latestTime: rows.length ? rows.at(-1).end : null,
      peakHourText,
      features,
      featureTypes: ROUTE_FEATURE_DEFS,
      controlPoints,
      usage,
      speedHistogram,
      heightHistogram,
      models: countBy(seenTargets, t => t.model || '未识别'),
      countries: countBy(seenTargets, t => t.country || '未识别'),
      radarModes: countBy(rows, 'radar'),
      commSystems: countBy(rows, r => formatCommSystem(r.link)),
      origins,
      destinations,
      incompleteTrackCount,
      relatedAreas: area ? [area] : [],
      relatedAirports: [...relatedAirportsMap.values()].sort((a, b) => b.count - a.count),
      memberTracks: memberRows.slice(0, 12),
      memberRows,
      kpis: [
        { label: '融合轨迹 / 归口', value: `${rows.length} 条`, detail: `${resolved.category || '任务航线'} · 阈值 ≥ ${activeTask.minSorties} · ${points.length} 采样点` },
        { label: '航线横向偏离', value: `${avgDeviationM} m`, detail: `P95 偏离 ${p95DeviationM} m · 航程 ${distanceKm} km` },
        { label: '高度 / 均速包线', value: points.length ? `${minHeight}–${maxHeight} m` : '暂无数据', detail: points.length ? `融合均速 ${avgSpeedKmh} km/h` : '当前任务无轨迹' },
        { label: '关联目标 / 高峰', value: `${seenTargets.length} 个目标`, detail: `启用高峰 ${peakHourText}` },
      ],
    }
  }
  global.KnowledgeArchiveData = { KB_PUBLISHED_ROUTES_KEY, listPublishedMainRoutes, models, countries, airports, areas, routes, targets, commTargets, commNets, fusedTargets, missions, entity, observation, query, context, yearContext, statusYears, track, hasTargetProfile, hasTargetStatus, targetProfile, fusedProfile, targetStatus, analyzeTrack, communicationHistory, commNetProfessionalDataset, commNetEvents, commTargetByNumber, fusedTargetByCommId, fusedTargetForCommMember, radarProfessionalDataset, commProfessionalDataset, fusedProfessionalDataset, fusedActivitySummary, INTEL_REALTIME_ID, INTEL_FOLLOW_TOP_ID, airportAnalysisTasks, airportProfessionalDataset, areaAnalysisTasks, areaTimeAnalysisTasks, areaProfessionalDataset, areaTimeProfessionalDataset, routeAnalysisTasks, routeProfessionalDataset, UNKNOWN_AIRPORT_LABEL, attributes, controls, summary, countBy, sum, histogram, dwell, iso, stamp, aggregateTime, dayRange, statusDims, status, asOf: iso(end), provenance: '业务演示 · 多源训练场景集（非实际活动记录）' }
})(globalThis)
