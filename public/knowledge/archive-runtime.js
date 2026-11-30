(function (global) {
  'use strict'
  const D = global.KnowledgeArchiveData, C = global.KnowledgeArchiveCharts, E = global.echarts
  const root = document.getElementById('unified-archive-prototype')
  const content = root.querySelector('.ua-content'), nav = root.querySelector('.ua-nav'), dialog = root.querySelector('dialog')
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const typeNames = { elec_object: '电子目标', airport: '机场', active_area: '任务区域', main_route: '主航线', plane: '飞机装备', radar: '雷达设备', comm: '通信设备' }
  const professional = {
    elec_object: [['equipment', '装备图谱'], ['activity', '活动分析'], ['map', '地理空间']],
    airport: [['map', '机场地图'], ['flights', '起降活动'], ['deployment', '部署分析']],
    active_area: [['map', '区域地图'], ['analysis', '区域分析'], ['targets', '目标清单']],
    main_route: [['map', '航线地图'], ['tracks', '航迹分析'], ['controls', '控制点']],
  }
  const media = { generic: [], electronic: [], airport: [], area: [], route: [] }
  root.querySelector('#ua-media-catalog').content.querySelectorAll('img').forEach(img => {
    const item = { src: img.getAttribute('src'), title: img.dataset.title, alt: img.alt }
    img.dataset.archives.split(' ').forEach(type => media[type]?.push(item))
  })
  let state = { entity: D.airports[0], view: 'attributes', days: 30, month: '', aggregation: 'day', mapLayer: '', relationMode: 'graph', relationCategory: 'entity', statusDim: 'observation', page: 1, photo: 0, payloadAttributes: [] }
  const history = [], instances = new Map(), chartOptions = new Map()
  let chartCounter = 0, observer, resizeFrame = 0
  E.registerMap('knowledge-region', global.KnowledgeArchiveGeography)
  function resize() {
    if (resizeFrame) return
    resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; instances.forEach(chart => { if (!chart.isDisposed()) chart.resize() }) })
  }
  if (typeof ResizeObserver === 'function') { observer = new ResizeObserver(resize); observer.observe(content) }
  global.addEventListener('resize', resize)
  document.addEventListener('fullscreenchange', resize)
  function dispose() { instances.forEach(chart => chart.dispose()); instances.clear(); chartOptions.clear() }
  global.addEventListener('pagehide', () => { dispose(); observer?.disconnect(); if (resizeFrame) cancelAnimationFrame(resizeFrame) }, { once: true })
  function chart(option, label, height = 250) {
    const id = `business-chart-${++chartCounter}`
    chartOptions.set(id, option)
    return `<div class="business-chart" id="${id}" data-chart="${id}" style="height:${height}px" role="img" aria-label="${esc(label)}"></div>`
  }
  function mountCharts() {
    content.querySelectorAll('[data-chart]').forEach(element => {
      const instance = E.init(element, null, { renderer: 'canvas' })
      instance.setOption(chartOptions.get(element.dataset.chart))
      instance.on('click', params => {
        if (params.data?.entityId && D.entity(params.data.entityId)) openEntity(D.entity(params.data.entityId))
        if (params.data?.missionId) showMission(params.data.missionId)
      })
      instances.set(element.id, instance)
    })
  }
  function btn(label, action, value = '', active = false) { return `<button type="button" class="ua-quiet" data-action="${action}" data-value="${esc(value)}"${active ? ' aria-pressed="true"' : ''}>${esc(label)}</button>` }
  function link(entity, label) { return `<button type="button" class="ua-link" data-open-id="${esc(entity.id)}">${esc(label || entity.name)}</button>` }
  function panel(title, body, actions = '', extra = '') { return `<section class="ua-panel ${extra}"><div class="ua-panel-head"><h4>${esc(title)}</h4><div class="business-panel-actions">${actions}</div></div>${body}</section>` }
  const fullscreen = () => btn('全屏', 'fullscreen')
  const grid = (items, columns = 2) => `<div class="business-grid business-grid--${columns}">${items.join('')}</div>`
  function empty(text = '当前范围暂无记录') { return `<div class="ua-empty"><strong>${esc(text)}</strong><p>可调整统计范围查看其他记录。</p></div>` }
  function properties(ctx) {
    const fields = D.attributes(state.entity)
    const rows = fields.length ? fields : [['对象名称', state.entity.name], ['对象 ID', state.entity.id], ['所属类型', typeNames[state.entity.type] || state.entity.ontology || '知识对象'], ...state.payloadAttributes, ['数据来源', '训练场景参数集']]
    return panel('基本信息', `<dl class="ua-attrs">${rows.map(([name, value]) => `<div class="ua-field${['描述', '目标描述', '备注', '区域顶点信息', '融合口径', '管控要求'].includes(name) ? ' ua-wide' : ''}"><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`, `<span class="ua-context">${rows.length} 项</span>`)
  }
  function metrics(ctx) {
    if (!professional[state.entity.type]) return ''
    return `<div class="business-metrics">${[['观测任务', ctx.sessions, '次'], ['关联目标', ctx.seenTargets.length, '个'], ['活动时长', (ctx.minutes / 60).toFixed(1), 'h'], ['有观测日期', ctx.days, '天']].map(([label, value, unit]) => `<div><span>${label}</span><strong>${value}<small>${unit}</small></strong></div>`).join('')}</div>`
  }
  function relationData(ctx, category = 'entity', equipmentOnly = false) {
    const current = state.entity, nodes = [{ id: current.id, entityId: current.id, name: current.name, category: 0 }], edges = []
    const add = (id, name, relation, category = 1, entityId = '') => {
      if (!nodes.some(n => n.id === id)) nodes.push({ id, name, category, ...(entityId ? { entityId } : {}) })
      if (!edges.some(e => e.target === id)) edges.push({ source: current.id, target: id, relation })
    }
    if (category === 'event') ctx.rows.slice(-12).forEach(m => { add(m.id, `${m.date.slice(5)} ${D.entity(m.targetId).name}`, '观测记录', 2); nodes.at(-1).missionId = m.id })
    else if (category === 'document') documents(ctx).forEach(doc => add(doc.id, doc.title, '证据来源', 2))
    else if (category === 'media') mediaItems().forEach((item, i) => add(`media-${i}`, item.title, '资料影像', 3))
    else {
      const targets = ctx.seenTargets.filter(t => t.id !== current.id).slice(0, 4)
      if (current.type === 'elec_object') {
        add('platform', current.model, '搭载平台', 1)
        add('radar-equipment', current.radar, '搭载雷达', 2)
        add('communication-equipment', current.link, '通信链路', 3)
      }
      if (!equipmentOnly) {
        targets.forEach(t => add(t.id, t.name, current.type === 'main_route' ? '参与融合' : '区域内目标', 1, t.id))
        const latest = ctx.latest
        const candidates = current.type === 'airport' ? [[latest?.areaId, '关联区域'], [latest?.routeId, '关联航线']] : [[latest?.origin || current.origin, '起飞机场'], [latest?.destination || current.destination, '降落机场'], [latest?.areaId || current.areaId, '活动区域'], [latest?.routeId, '关联航线']]
        candidates.forEach(([id, relation]) => { const target = D.entity(id); if (target && id !== current.id) add(id, target.name, relation, 1, id) })
        if (current.type === 'main_route') D.controls(current, ctx.latest).forEach((point, i) => add(`control-${i}`, point.name, '航线控制点', 2))
      }
    }
    return { nodes, edges }
  }
  function documents(ctx) { return ctx.rows.length ? [{ id: 'DOC-TR-202610-01', title: '多源观测关联与参数质量核验记录', date: '2026-10-29', summary: '记录雷达航迹、电子侦察信息的时间对齐、对象映射及重复记录剔除口径。' }, { id: 'DOC-TR-202610-02', title: '训练活动统计与场景数据说明', date: '2026-10-29', summary: `当前统计包含 ${ctx.rows.length} 次观测任务；架次、样本数和目标数采用不同统计口径，业务活动均为训练场景数据。` }] : [] }
  function relations(ctx, equipment = false) {
    const category = equipment ? 'entity' : state.relationCategory
    const data = relationData(ctx, category, equipment)
    let body
    if (state.relationMode === 'list' && !equipment) body = table(['关联对象', '关系', '对象类别'], data.edges.map(edge => { const n = data.nodes.find(n => n.id === edge.target); return [n.entityId ? link(D.entity(n.entityId)) : esc(n.name), esc(edge.relation), esc(category === 'event' ? '观测记录' : category === 'document' ? '文档' : '知识对象')] }))
    else body = chart(C.graph(data.nodes, data.edges), equipment ? '装备搭载与通信链路关系图' : '档案关联关系图', equipment ? 300 : 370)
    const counts = { entity: relationData(ctx).nodes.length - 1, event: ctx.rows.length, document: documents(ctx).length, media: mediaItems().length }
    const tabs = equipment ? '' : `<div class="business-tabs">${[['entity', '实体'], ['event', '事件'], ['document', '文档'], ['media', '多媒体']].map(([id, label]) => btn(`${label} ${counts[id]}`, 'rel-category', id, category === id)).join('')}</div>`
    const modes = equipment ? '' : `<div class="business-toggle">${btn('图谱', 'rel-mode', 'graph', state.relationMode === 'graph')}${btn('列表', 'rel-mode', 'list', state.relationMode === 'list')}</div>`
    return panel(equipment ? '装备图谱' : '关系', tabs + body, modes + fullscreen())
  }
  function table(headers, rows) { return rows.length ? `<div class="ua-table-wrap"><table><thead><tr>${headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty() }
  function pages(total, size = 8) {
    const count = Math.max(1, Math.ceil(total / size)); state.page = Math.min(state.page, count)
    return `<div class="business-pagination"><span>共 ${total} 条</span><div><button type="button" data-action="page" data-value="${state.page - 1}" ${state.page <= 1 ? 'disabled' : ''}>上一页</button><span>${state.page} / ${count}</span><button type="button" data-action="page" data-value="${state.page + 1}" ${state.page >= count ? 'disabled' : ''}>下一页</button></div></div>`
  }
  function missionTable(ctx, mode = 'activity', limit = 8) {
    const all = [...ctx.rows].reverse(), page = pages(all.length, limit), rows = all.slice((state.page - 1) * limit, state.page * limit)
    const body = mode === 'flights'
      ? table(['时间（UTC）', '目标 / 机型', '起降动作', '关联机场', '航迹记录'], rows.flatMap(m => {
        const events = []
        if (m.origin === state.entity.id) events.push([m.start, '起飞', m.destination])
        if (m.destination === state.entity.id) events.push([m.end, '降落', m.origin])
        return events.map(([time, action, other]) => [esc(D.stamp(time)), link(D.entity(m.targetId)), esc(action), link(D.entity(other)), `<button class="ua-link" type="button" data-mission="${m.id}">${esc(m.id)}</button>`])
      }))
      : table(['观测时间（UTC）', '目标 / 机型', '活动时长', '任务区域', '来源 / 质量'], rows.map(m => [esc(D.stamp(m.start)), link(D.entity(m.targetId)), `${m.duration} min`, link(D.entity(m.areaId)), `<button class="ua-link" type="button" data-mission="${m.id}">${esc(m.source)} / ${m.quality}%</button>`]))
    return panel(mode === 'flights' ? '飞机起降记录' : '活动与观测记录', body + page)
  }
  function targetRanking(ctx) {
    const page = pages(ctx.ranking.length), rows = ctx.ranking.slice((state.page - 1) * 8, state.page * 8)
    return panel('区域内目标驻留统计', table(['排名', '目标名称', '机型', '区域内驻留', '观测次数'], rows.map((t, i) => [String((state.page - 1) * 8 + i + 1), link(t), esc(t.model), `${t.minutes} min`, String(t.count)])) + page)
  }
  function airportCounts(ctx) {
    return grid([panel('起飞机场统计', table(['机场名称', '起飞架次'], ctx.origins.map(r => [esc(r.name), String(r.value)]))), panel('降落机场统计', table(['机场名称', '降落架次'], ctx.destinations.map(r => [esc(r.name), String(r.value)])))])
  }
  function map(ctx, height = 400) {
    const type = state.entity.type
    const tabs = type === 'airport' ? [['approach', '进近空域'], ['route', '关联航线'], ['area', '关联区域']] : type === 'active_area' ? [['area', '区域边界'], ['controls', '控制点'], ['route', '关联航迹'], ['airports', '关联机场']] : type === 'main_route' ? [['route', '航迹特征'], ['controls', '控制点'], ['area', '关联区域'], ['airports', '关联机场']] : [['intercepts', '截获点位'], ['airports', '起降机场'], ['area', '活动区域'], ['route', '主航线']]
    const active = tabs.some(([id]) => id === state.mapLayer) ? state.mapLayer : tabs[0][0]
    const controls = `<div class="business-tabs">${tabs.map(([id, name]) => btn(name, 'map-layer', id, active === id)).join('')}</div>`
    return panel(`${typeNames[type] || '对象'} GIS地图`, controls + chart(C.geo(state.entity, active, ctx.rows, ctx.points, D), '对象地理位置、任务边界与关联轨迹，可拖动缩放', height), fullscreen())
  }
  function flightTrend(ctx) {
    const days = ctx.daily
    const departures = days.map(d => ctx.rows.filter(m => m.date === d.date && m.origin === state.entity.id).length)
    const arrivals = days.map(d => ctx.rows.filter(m => D.iso(m.end) === d.date && m.destination === state.entity.id).length)
    return panel('起降架次', chart(C.trend(days.map(d => d.date.slice(5)), [{ name: '起飞架次', data: departures }, { name: '降落架次', data: arrivals }, { name: '总架次', data: departures.map((n, i) => n + arrivals[i]) }], '架次', { integer: true }), '起飞、降落及总架次趋势'), fullscreen())
  }
  function deployment(ctx) {
    // A deployment snapshot is separate from activity counts in the selected period.
    const occupied = Math.min(state.entity.capacity, 8 + state.entity.index % 5)
    const stationed = D.targets.slice(state.entity.index * 2, state.entity.index * 2 + occupied)
    return grid([panel('部署机型统计', chart(C.donut(D.countBy(stationed, 'model'), '架'), '场景部署快照的机型构成'), `<span class="ua-context">2026-10-29 快照</span>`), panel('最大可部署架数（场景评估）', `<div class="business-capacity"><strong>${state.entity.capacity}<small>架</small></strong><span>当前部署 ${occupied} 架 · 使用率 ${(occupied / state.entity.capacity * 100).toFixed(0)}%</span><progress max="${state.entity.capacity}" value="${occupied}"></progress><p>基于场景停机位容量；不表示真实驻场兵力。</p></div>`)])
  }
  function activity(ctx) {
    return grid([
      panel('活动趋势分布（小时）', chart(C.bars(ctx.hourly.map((value, hour) => ({ name: String(hour).padStart(2, '0'), value })), 'min', false), '24小时累计活动时长分布')),
      panel('活动频次趋势（次/日）', chart(C.trend(ctx.daily.map(d => d.date.slice(5)), [{ name: '观测任务', data: ctx.daily.map(d => d.count) }], '次', { integer: true }), '每日观测任务频次')),
      panel('活动时间占比', chart(C.donut(ctx.periods, 'min'), '四个六小时时段活动时长占比')),
      panel('活动强度趋势', chart(C.trend(ctx.daily.map(d => d.date.slice(5)), [{ name: '活动时长', data: ctx.daily.map(d => d.minutes), areaStyle: { opacity: .12 } }], 'min'), '每日累计活动时长')),
    ])
  }
  function composition(ctx) {
    return grid([panel('国家 / 地区统计', chart(C.donut(ctx.countries), '关联目标国家地区构成')), panel('机型统计', chart(C.donut(ctx.models), '关联目标机型构成')), panel('雷达工作模式分布', chart(C.donut(ctx.radarModes, '次'), '观测任务中的雷达工作模式')), panel('通信链路类型', chart(C.donut(ctx.links, '次'), '观测任务中的通信链路类型'))])
  }
  function distributions(ctx) { return grid([panel('目标峰值高度分布（m）', chart(C.bars(ctx.heights), '每个目标最近一次任务的峰值高度分布，单位米')), panel('目标巡航速度分布（km/h）', chart(C.bars(ctx.speeds), '每个目标最近一次任务的巡航速度分布，单位公里每小时'))]) }
  function areaTrend(ctx) {
    const daily = D.aggregateTime(ctx.daily, state.aggregation)
    return panel('区域内目标活动趋势分析', chart(C.trend(daily.map(d => d.date.slice(5)), [{ name: '观测任务', data: daily.map(d => d.count) }], '次', { integer: true }), '区域内观测任务数，按日周月聚合'), `<div class="business-toggle">${[['day', '日'], ['week', '周'], ['month', '月']].map(([id, label]) => btn(label, 'aggregation', id, state.aggregation === id)).join('')}</div>`)
  }
  function routePlots(ctx) {
    const points = ctx.points
    const speed = D.histogram(points.map(p => p.speed), [['<200', 0, 200], ['200–299', 200, 300], ['300–399', 300, 400], ['≥400', 400, Infinity]])
    const height = D.histogram(points.map(p => p.height), [['0–1,999', 0, 2000], ['2,000–3,999', 2000, 4000], ['4,000–5,999', 4000, 6000], ['6,000–7,999', 6000, 8000], ['8,000–9,999', 8000, 10000], ['≥10,000', 10000, Infinity]])
    return grid([panel('航速、高度趋势', chart(C.dual(points), '融合主航线的航速和高度双轴趋势'), `<span class="ua-context">${ctx.rows.length} 条轨迹 / ${points.length} 个融合点</span>`), grid([panel('航速统计（kt）', chart(C.bars(speed), '融合轨迹采样点航速分布')), panel('高度统计（m）', chart(C.bars(height), '融合轨迹采样点高度分布'))])])
  }
  function routeStatus(ctx) {
    const { dim, series, counts } = D.status(ctx, state.statusDim)
    const levels = dim.levels.map(([id, label]) => ({ id, label }))
    const tabs = `<div class="business-tabs">${D.statusDims.map(d => btn(d.name, 'status-dim', d.id, d.id === dim.id)).join('')}</div>`
    const detail = counts.map(c => `${c.label} ${c.count} 天`).join(' · ')
    return panel('状态时间分布', tabs + chart(C.status(series, levels), `按日期展示${dim.name}，可选${levels.map(l => l.label).join('、')}`, 140) + `<div class="business-caption">${esc(detail)} · 共 ${series.length} 天 · 本统计范围累计 ${ctx.rows.length} 条融合轨迹</div>`)
  }
  function statusBasis(ctx) {
    const { dim, series } = D.status(ctx, state.statusDim)
    const badge = level => { const label = (dim.levels.find(item => item[0] === level) || [])[1] || level; return `<span class="business-status" data-level="${esc(level)}">${esc(label)}</span>` }
    const headers = {
      observation: ['日期', '观测任务数', '活动时长', '状态'],
      activity: ['日期', '首次活动（UTC）', '末次活动（UTC）', '累计时长', '状态'],
      quality: ['日期', '来源数', '平均质量分', '关联目标数', '状态'],
      continuity: ['日期', '轨迹片段', '最大空档', '状态'],
    }[dim.id]
    const rows = [...series].reverse().map(({ date, level, day }) => {
      if (dim.id === 'activity') return [date, day.first ? esc(D.stamp(day.first)) : '—', day.last ? esc(D.stamp(day.last)) : '—', day.count ? `${day.minutes} min` : '—', badge(level)]
      if (dim.id === 'quality') return [date, day.count ? String(day.sources) : '—', day.count ? `${day.quality}%` : '—', day.count ? String(day.targets) : '—', badge(level)]
      if (dim.id === 'continuity') return [date, day.count ? `${day.count} 段` : '—', day.maxGap === null ? '—' : `${day.maxGap} min`, badge(level)]
      return [date, String(day.count), `${day.minutes} min`, badge(level)]
    })
    return panel(`${dim.name}依据`, table(headers, rows))
  }
  function controlsTable(ctx) { return panel('航线控制点', table(['控制点', '类别', '经度 / 纬度', '时间（UTC）', '关联区域'], D.controls(state.entity, ctx.latest).map(c => [esc(c.name), esc(c.category), `${c.point.lon.toFixed(4)}° / ${c.point.lat.toFixed(4)}°`, esc(D.stamp(c.point.time)), link(c.related)]))) }
  function mediaItems() { const key = ({ elec_object: 'electronic', airport: 'airport', active_area: 'area', main_route: 'route' })[state.entity.type] || 'generic'; return media[key] }
  function renderMedia() {
    const items = mediaItems(), section = root.querySelector('.ua-media')
    section.hidden = !items.length
    if (!items.length) return
    state.photo = (state.photo + items.length) % items.length
    section.querySelectorAll('[data-photo]').forEach(card => {
      const offset = card.dataset.photo === 'prev' ? -1 : card.dataset.photo === 'next' ? 1 : 0
      const item = items[(state.photo + offset + items.length) % items.length], image = card.querySelector('img')
      image.src = item.src; image.alt = offset ? '' : item.alt
    })
    section.querySelector('[data-media-title]').textContent = items[state.photo].title + ' · 示意'
    section.querySelector('[data-media-count]').textContent = `${state.photo + 1} / ${items.length}`
    section.querySelector('.ua-dots').innerHTML = items.map((_, i) => `<button type="button" data-photo-index="${i}" aria-label="第${i + 1}张" aria-current="${i === state.photo}"><span></span></button>`).join('')
    if (dialog.open) updateViewer()
  }
  function updateViewer() { const item = mediaItems()[state.photo]; root.querySelector('[data-viewer-image]').src = item.src; root.querySelector('[data-viewer-image]').alt = item.alt; root.querySelector('[data-viewer-count]').textContent = `${item.title} · ${state.photo + 1} / ${mediaItems().length}` }
  function showMission(id) {
    const m = D.missions.find(row => row.id === id)
    if (!m) return
    const node = document.createElement('dialog'); node.className = 'business-record-dialog'
    node.innerHTML = `<div class="ua-panel-head"><h4>观测记录 · ${esc(id)}</h4><button type="button" class="ua-quiet" data-record-close>关闭</button></div>${table(['字段', '内容'], [['目标', D.entity(m.targetId).name], ['机型', D.entity(m.targetId).model], ['开始时间（UTC）', D.stamp(m.start)], ['结束时间（UTC）', D.stamp(m.end)], ['持续时间', m.duration + ' min'], ['起飞机场', D.entity(m.origin).name], ['降落机场', D.entity(m.destination).name], ['任务区域', D.entity(m.areaId).name], ['质量评分', m.quality + '%'], ['来源', m.source], ['数据性质', '多源训练场景记录']].map(([k, v]) => [esc(k), esc(v)]))}`
    root.append(node); node.querySelector('[data-record-close]').addEventListener('click', () => node.close()); node.addEventListener('close', () => node.remove(), { once: true }); node.showModal()
  }
  function events(ctx) { return missionTable(ctx) }
  function renderNav(ctx) {
    const fields = D.attributes(state.entity)
    const common = [['attributes', '属性', fields.length || state.payloadAttributes.length + 3], ['status', '状态', ctx.days], ['relations', '关系', relationData(ctx).nodes.length - 1], ['events', '事件', ctx.rows.length], ['media', '影像', mediaItems().length]]
    nav.innerHTML = common.map(([id, name, count]) => `<button type="button" data-view="${id}"${state.view === id ? ' aria-current="page"' : ''}><span>${name}</span><small>${count}</small></button>`).join('') + (professional[state.entity.type] ? `<div class="ua-nav-label">专业视图</div>${professional[state.entity.type].map(([id, name]) => `<button type="button" data-view="${id}"${state.view === id ? ' aria-current="page"' : ''}>${name}</button>`).join('')}` : '')
  }
  function renderContent() {
    dispose(); chartCounter = 0
    const ctx = D.context(state.entity, state.days, state.month)
    const titles = { attributes: '全部属性', status: '状态与活动日期', relations: '关联关系', events: '观测事件', media: '影像资料', ...Object.fromEntries((professional[state.entity.type] || []).map(([id, name]) => [id, name])) }
    let body = ''
    if (state.view === 'attributes') body = properties(ctx)
    else if (state.view === 'status') body = routeStatus(ctx) + statusBasis(ctx)
    else if (state.view === 'relations') body = relations(ctx)
    else if (state.view === 'events') body = events(ctx)
    else if (state.view === 'media') body = `<div class="ua-gallery">${mediaItems().map((item, i) => `<button type="button" data-open-photo="${i}"><img src="${item.src}" alt="${esc(item.alt)}"><span>${esc(item.title)} · 示意资料</span></button>`).join('')}</div>`
    else if (state.view === 'equipment') body = relations(ctx, true) + properties(ctx)
    else if (state.view === 'activity') body = metrics(ctx) + activity(ctx) + missionTable(ctx)
    else if (state.view === 'map') body = map(ctx, 540) + airportCounts(ctx)
    else if (state.view === 'flights') body = flightTrend(ctx) + missionTable(ctx, 'flights', 10)
    else if (state.view === 'deployment') body = deployment(ctx) + airportCounts(ctx)
    else if (state.view === 'analysis') body = composition(ctx) + distributions(ctx) + grid([targetRanking(ctx), areaTrend(ctx)]) + airportCounts(ctx)
    else if (state.view === 'targets') body = metrics(ctx) + targetRanking(ctx) + missionTable(ctx)
    else if (state.view === 'tracks') body = routePlots(ctx) + composition(ctx) + airportCounts(ctx) + missionTable(ctx)
    else if (state.view === 'controls') body = map(ctx, 430) + controlsTable(ctx) + routeStatus(ctx)
    const controls = professional[state.entity.type] && !['attributes', 'media', 'equipment'].includes(state.view) ? `<div class="business-period"><label>统计范围<select data-days aria-label="统计范围"><option value="7"${state.days === 7 ? ' selected' : ''}>近7天</option><option value="30"${state.days === 30 ? ' selected' : ''}>近30天</option></select></label>${state.entity.type === 'airport' ? `<label>统计月份<select data-month aria-label="统计月份"><option value="">滚动统计</option><option value="2026-10"${state.month === '2026-10' ? ' selected' : ''}>2026-10</option><option value="2026-09"${state.month === '2026-09' ? ' selected' : ''}>2026-09</option></select></label>` : ''}<span class="ua-context">截至 ${D.asOf} · UTC</span></div>` : ''
    content.innerHTML = `<div class="ua-content-head"><h3>${esc(titles[state.view] || '档案详情')}</h3>${controls}</div>${body}`
    mountCharts(); renderNav(ctx)
    root.querySelector('[data-announcement]').textContent = `${state.entity.name}，${titles[state.view]}`
  }
  function render() {
    root.querySelector('[data-name]').textContent = state.entity.name
    root.querySelector('[data-ontology]').textContent = typeNames[state.entity.type] || state.entity.ontology || '知识对象'
    root.querySelector('[data-id]').textContent = `档案 ID：${state.entity.id}`
    const selected = state.entity
    const tags = selected.type === 'main_route'
      ? ['训练航线', selected.origin !== selected.destination ? '跨场航线' : '本场航线', D.query(selected).length ? '多源融合' : '待补全轨迹', '区域关联']
      : selected.type === 'elec_object' ? [selected.platform, selected.model, selected.radar, selected.link]
      : selected.type === 'airport' ? [selected.country, '训练保障', '起降活动', '部署评估']
      : selected.type === 'active_area' ? [selected.category, '多边形区域', '空域管理', 'WGS84']
      : ({ plane: ['航空装备', '平台档案'], radar: ['探测装备', '参数档案'], comm: ['通信装备', '参数档案'] })[selected.type] || ['知识对象', '基础档案']
    root.querySelector('[data-business-tags]').innerHTML = '<span class="business-archive-tags-label">标签</span>' + [...new Set(tags.filter(Boolean))].map(tag => `<span class="business-archive-tag">${esc(tag)}</span>`).join('')
    root.querySelector('[data-back]').hidden = !history.length
    renderMedia(); renderContent()
  }
  function openEntity(selected, push = true) {
    if (push) history.push({ ...state })
    state = { ...state, entity: selected, view: 'attributes', mapLayer: '', page: 1, photo: 0, relationCategory: 'entity', relationMode: 'graph', payloadAttributes: [] }
    render(); global.scrollTo({ top: 0 })
  }
  root.addEventListener('click', event => {
    const target = event.target.closest('button')
    if (!target) return
    if (target.dataset.view) { state.view = target.dataset.view; state.page = 1; renderContent() }
    else if (target.dataset.openId) { const selected = D.entity(target.dataset.openId); if (selected) openEntity(selected) }
    else if (target.hasAttribute('data-back')) { const previous = history.pop(); if (previous) { state = previous; render() } }
    else if (target.dataset.mission) showMission(target.dataset.mission)
    else if (target.dataset.action === 'fullscreen') target.closest('section')?.requestFullscreen?.().catch(() => {})
    else if (target.dataset.action) {
      const actions = { 'map-layer': 'mapLayer', 'rel-category': 'relationCategory', 'rel-mode': 'relationMode', 'status-dim': 'statusDim', aggregation: 'aggregation', page: 'page' }
      if (actions[target.dataset.action]) { state[actions[target.dataset.action]] = target.dataset.action === 'page' ? Number(target.dataset.value) : target.dataset.value; renderContent() }
    } else if (target.hasAttribute('data-photo-index')) { state.photo = Number(target.dataset.photoIndex); renderMedia() }
    else if (target.dataset.photo) { if (target.dataset.photo !== 'current') state.photo += target.dataset.photo === 'prev' ? -1 : 1; renderMedia(); if (target.dataset.photo === 'current') { updateViewer(); dialog.showModal() } }
    else if (target.hasAttribute('data-open-photo')) { state.photo = Number(target.dataset.openPhoto); renderMedia(); updateViewer(); dialog.showModal() }
    else if (target.hasAttribute('data-close')) dialog.close()
    else if (target.hasAttribute('data-viewer-prev') || target.hasAttribute('data-viewer-next')) { state.photo += target.hasAttribute('data-viewer-prev') ? -1 : 1; renderMedia() }
  })
  root.addEventListener('change', event => {
    if (event.target.hasAttribute('data-days')) { state.days = Number(event.target.value); state.month = ''; state.page = 1; renderContent() }
    if (event.target.hasAttribute('data-month')) { state.month = event.target.value; state.page = 1; renderContent() }
  })
  let dragStart
  root.querySelector('.ua-media-stage').addEventListener('pointerdown', event => { dragStart = { x: event.clientX, y: event.clientY } })
  global.addEventListener('pointerup', event => { if (!dragStart) return; const dx = event.clientX - dragStart.x, dy = event.clientY - dragStart.y; dragStart = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { state.photo += dx < 0 ? 1 : -1; renderMedia() } })
  dialog.addEventListener('keydown', event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); state.photo += event.key === 'ArrowLeft' ? -1 : 1; renderMedia() } })
  global.KnowledgeArchiveApp = { getState: () => state, getContext: () => D.context(state.entity, state.days, state.month), chartOptions, openEntity, renderContent, dispose }
  global.connectArchiveToPortal({ initialize(payload) {
    const selected = D.entity(payload.record.id) || { id: payload.record.id, name: payload.record.name, type: payload.ontology.id, ontology: payload.ontology.name }
    history.length = 0
    state = { ...state, entity: selected, view: 'attributes', page: 1, photo: 0, days: 30, month: '', mapLayer: '', payloadAttributes: payload.attributes || [] }
    render()
  } })
  if (global.parent === global) render()
})(window)
