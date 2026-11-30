/* Business-shaped, deterministic TRAINING data. Not actual military activity. */
(function (global) {
  'use strict'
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
  ].map((a, i) => ({ ...a, id: `airport-${pad(i + 1)}`, type: 'airport', country: '摩洛哥', index: i }))
  const areas = Array.from({ length: 15 }, (_, i) => {
    const lon = -7.5 + (i % 5) * .38, lat = 32.15 + Math.floor(i / 5) * .38
    const vertices = [[lon - .25, lat - .12], [lon + .11, lat - .2], [lon + .29, lat + .21], [lon - .18, lat + .3]]
    return { id: `active_area-${pad(i + 1)}`, type: 'active_area', name: i === 0 ? 'F-16编队任务训练区' : ['北部协同训练区', '沿海观测区', '中部巡航区', '联合验证区'][i % 4] + ` ${String(i + 1).padStart(2, '0')}`, lon, lat, vertices, category: ['编队训练', '区域观测', '常规巡航'][i % 3], lower: 3000, upper: 10500, index: i }
  })
  const routes = routeNames.map((name, i) => ({ id: `main_route-${pad(i + 1)}`, type: 'main_route', name, areaId: areas[i % 5].id, origin: airports[i % 4].id, destination: airports[(i + 1) % 4].id, index: i }))
  const targets = Array.from({ length: 731 }, (_, i) => ({ id: `elec_object-${pad(i + 1)}`, type: 'elec_object', name: `${models[i % models.length].split(' ')[0]} 训练目标 ${String(i + 1).padStart(3, '0')}`, model: models[i % models.length], country: countries[i % 3], platform: i % 5 === 4 ? '运输机' : '战斗机', radar: ['脉冲多普勒搜索', '跟踪搜索', '地形测绘', '低功率搜索'][i % 4], link: ['Link 16', 'VHF语音', 'UHF数据链'][i % 3], index: i }))
  const byId = new Map([...airports, ...areas, ...routes, ...targets].map(entity => [entity.id, entity]))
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
  function entity(id) { return byId.get(id) || null }
  function dayRange(days = 30, month = '') {
    if (month) { const [year, m] = month.split('-').map(Number); return [Date.UTC(year, m - 1, 1), Math.min(end, Date.UTC(year, m, 1) - 1)] }
    return [Date.UTC(2026, 9, 30 - days), end]
  }
  function matches(mission, selected) {
    if (selected.type === 'elec_object') return mission.targetId === selected.id
    if (selected.type === 'airport') return mission.origin === selected.id || mission.destination === selected.id
    if (selected.type === 'active_area') return mission.areaId === selected.id
    if (selected.type === 'main_route') return mission.routeId === selected.id
    return false
  }
  function query(selected, days = 30, month = '') {
    const [from, to] = dayRange(days, month)
    return missions.filter(m => m.start >= from && m.start <= to && matches(m, selected))
  }
  function track(mission) {
    if (!mission) return []
    const a = entity(mission.origin), b = entity(mission.destination), area = entity(mission.areaId)
    const waypoints = [[a.lon, a.lat], [area.lon - .2, area.lat - .1], [area.lon, area.lat + .22], [area.lon + .18, area.lat], [b.lon, b.lat]]
    return Array.from({ length: 50 }, (_, i) => {
      const progress = i / 49, phase = progress * 4, segment = Math.min(3, Math.floor(phase)), f = phase - segment
      const pointA = waypoints[segment], pointB = waypoints[segment + 1]
      const envelope = Math.min(1, progress * 7, (1 - progress) * 7)
      const dx = Math.sin(i * .45 + mission.quality) * .002, dy = Math.cos(i * .4 + mission.quality) * .0018
      return { index: i + 1, time: mission.start + progress * (mission.end - mission.start), lon: +(pointA[0] + (pointB[0] - pointA[0]) * f + dx).toFixed(5), lat: +(pointA[1] + (pointB[1] - pointA[1]) * f + dy).toFixed(5), height: Math.round(430 + envelope * (mission.peakHeight - 430) + Math.sin(i * .38) * 130), speed: Math.round(115 + envelope * (mission.cruiseSpeed - 115) + Math.sin(i * .7) * 12), deviation: Math.round(Math.hypot(dx * Math.cos(pointA[1] * Math.PI / 180), dy) * 111320) }
    })
  }
  const countBy = (rows, key) => [...rows.reduce((result, row) => { const name = typeof key === 'function' ? key(row) : row[key]; result.set(name, (result.get(name) || 0) + 1); return result }, new Map())].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  const sum = (rows, key) => rows.reduce((n, r) => n + (typeof key === 'function' ? key(r) : r[key]), 0)
  function daily(rows, days = 30, month = '') {
    const [from, to] = dayRange(days, month), values = []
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
    return { selected, rows, seenTargets, latest, points, deviations, daily: daily(rows, days, month), hourly: hourValues, sessions: rows.length, minutes: sum(rows, 'duration'), days: new Set(rows.map(m => m.date)).size, models: countBy(seenTargets, 'model'), countries: countBy(seenTargets, 'country'), radarModes: countBy(rows, 'radar'), links: countBy(rows, 'link'), origins: countBy(rows, m => entity(m.origin).name), destinations: countBy(rows, m => entity(m.destination).name), heights: histogram(heights, [['0–1,999', 0, 2000], ['2,000–3,999', 2000, 4000], ['4,000–5,999', 4000, 6000], ['6,000–7,999', 6000, 8000], ['8,000–9,999', 8000, 10000], ['10,000–11,999', 10000, 12000]]), speeds: histogram(speeds, [['0–199', 0, 200], ['200–399', 200, 400], ['400–599', 400, 600], ['600–799', 600, 800], ['800–999', 800, 1000], ['≥1,000', 1000, Infinity]]), periods: [0, 6, 12, 18].map(start => ({ name: `${String(start).padStart(2, '0')}–${String(start + 6).padStart(2, '0')}时`, value: +hourValues.slice(start, start + 6).reduce((a, b) => a + b, 0).toFixed(1) })), ranking: seenTargets.map(t => ({ ...t, minutes: +sum(rows.filter(m => m.targetId === t.id), m => selected.type === 'active_area' ? dwell(m, selected) : m.duration).toFixed(1), count: rows.filter(m => m.targetId === t.id).length })).sort((a, b) => b.minutes - a.minutes) }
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
  function attributes(selected) {
    const ctx = context(selected), rows = ctx.rows, latest = ctx.latest
    const common = [['数据来源', latest ? `${latest.source} / 多源训练场景集` : '档案场景参数集'], ['更新时间', latest ? stamp(latest.end) : '2026-10-29 09:20:00']]
    if (selected.type === 'elec_object') return [
      ['电子目标 ID', selected.id], ['目标名称', selected.name], ['目标类别', '空中目标'], ['平台型号', selected.model], ['平台类型', selected.platform], ['敌我属性', '训练协同目标'], ['国家地区', selected.country], ['装备内码', `TR-EQ-${pad(selected.index + 1)}`], ['威胁等级', '未评估'], ['设备用途', selected.platform === '运输机' ? '运输保障训练' : '编队与区域训练'], ['部署信息', latest ? entity(latest.origin).name : '暂无观测'], ['活动区域', latest ? entity(latest.areaId).name : '暂无观测'], ['载荷信息', '机载雷达 / 战术通信设备（场景配置）'], ['最新经度', ctx.points.length ? ctx.points.at(-1).lon + '°' : '暂无观测'], ['最新纬度', ctx.points.length ? ctx.points.at(-1).lat + '°' : '暂无观测'], ['最新高度', ctx.points.length ? ctx.points.at(-1).height + ' m' : '暂无观测'], ['本次截获时间', latest ? stamp(latest.end) : '暂无观测'], ['首次截获时间', rows.length ? stamp(rows[0].start) : '暂无观测'], ['截获次数', `${rows.length} 次 / 近30天`], ['目标描述', '按雷达航迹与电子侦察记录关联形成的训练目标档案，包含活动时间、空间分布及来源证据。'], ...common,
    ]
    if (selected.type === 'airport') return [['机场名称', selected.name], ['机场类型', '军用训练场景'], ['国家地区', selected.country], ['高程', `${selected.elevation} m`], ['经度', selected.lon.toFixed(6) + '°'], ['纬度', selected.lat.toFixed(6) + '°'], ['机场内码', selected.id], ['场景代码', selected.code], ['跑道配置', '单跑道 / 双向运行（场景配置）'], ['容量评估', `${selected.capacity} 架（场景设定）`], ['描述', selected.index === 0 ? '基础名称及位置沿用参考材料，业务记录用于验证起降统计、部署分析与关联航线的浏览流程。' : '训练场景中的机场节点，用于起降活动与区域协同分析。'], ...common]
    if (selected.type === 'active_area') return [['任务区域内码', selected.id], ['区域名称', selected.name], ['几何类别', '面 / Polygon'], ['任务类别', selected.category], ['区域点数量', selected.vertices.length], ['高度下限', selected.lower + ' m'], ['高度上限', selected.upper + ' m'], ['区域顶点信息', selected.vertices.map(([x, y]) => `${x.toFixed(4)}°, ${y.toFixed(4)}°`).join('；')], ['坐标系', 'WGS84'], ['管控要求', '按训练窗口实施空域使用管理，区域内活动按观测记录统计。'], ...common]
    if (selected.type === 'main_route') {
      const deviations = [...ctx.deviations].sort((a, b) => a - b)
      return [['主航线 ID', selected.id], ['主航线名称', selected.name], ['融合轨迹条数', rows.length], ['主航线点数', ctx.points.length], ['参与融合原始点最早时间', rows.length ? stamp(rows[0].start) : '暂无轨迹'], ['参与融合原始点最晚时间', latest ? stamp(latest.end) : '暂无轨迹'], ['平均偏离', deviations.length ? (deviations.reduce((a, b) => a + b, 0) / deviations.length).toFixed(1) + ' m' : '暂无轨迹'], ['95分位偏离', deviations.length ? deviations[Math.ceil(deviations.length * .95) - 1] + ' m' : '暂无轨迹'], ['起飞机场', entity(selected.origin).name], ['降落机场', entity(selected.destination).name], ['关联任务区域', entity(selected.areaId).name], ['融合口径', '近30天同航线轨迹按进度重采样为50点，再按对应点求均值；偏离量为原始轨迹点到融合点的距离。'], ['备注', '航速使用节（kt），高度与偏离使用米；分布统计对当前融合轨迹的50个采样点计数。'], ...common]
    }
    return []
  }
  function summary(type, index) {
    const selected = ({ airport: airports, active_area: areas, main_route: routes, elec_object: targets })[type]?.[index]
    if (!selected) return null
    const ctx = context(selected)
    const fields = type === 'main_route' ? ['训练航线', ctx.rows.length, ctx.points.length] : type === 'airport' ? ['军用训练场景', selected.country, `${selected.elevation} m`] : type === 'active_area' ? ['面', selected.category, selected.vertices.length] : ['空中目标', selected.platform, ctx.rows.length ? ctx.rows[0].date : '暂无观测']
    return { id: selected.id, name: selected.name, fields, date: ctx.latest?.date || '2026-10-29', source: ctx.latest?.source || '档案场景参数集' }
  }
  global.KnowledgeArchiveData = { models, countries, airports, areas, routes, targets, missions, entity, query, context, track, attributes, controls, summary, countBy, sum, histogram, dwell, iso, stamp, aggregateTime, dayRange, statusDims, status, asOf: '2026-10-29', provenance: '业务演示 · 多源训练场景集（非实际活动记录）' }
})(globalThis)
