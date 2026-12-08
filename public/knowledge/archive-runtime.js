(function (global) {
  'use strict'
  const D = global.KnowledgeArchiveData, C = global.KnowledgeArchiveCharts, E = global.echarts
  const G = global.ArchiveArcgisBasemap
  const A = global.KnowledgeAircraft
  const F = global.KnowledgeFilterBar
  const Q = global.KnowledgeConditionFilter
  const T = global.KnowledgeTaskAreas
  const root = document.getElementById('unified-archive-prototype')
  const content = root.querySelector('.ua-content'), nav = root.querySelector('.ua-nav'), dialog = root.querySelector('dialog')
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const typeNames = { elec_object: '电子目标', fused_elec_object: '融合电子目标', radar_object: '雷达目标', comm_object: '通信目标', aircraft_object: '航空器目标', airport: '机场', active_area: '任务区域', main_route: '主航线', plane: '飞机装备', radar: '雷达设备', comm: '通信设备' }
  const typeIcons = { elec_object: 'target', fused_elec_object: 'target', radar_object: 'target', comm_object: 'target', aircraft_object: 'plane', airport: 'airport', active_area: 'pin', main_route: 'route', plane: 'plane', radar: 'radar', comm: 'signal' }
  const professional = {
    elec_object: [['track', '航段与任务区', 'route'], ['activity-pattern', '活动规律', 'trend']],
    fused_elec_object: [['track', '航段与任务区', 'route'], ['flight-airports', '起降机场', 'airport']],
    comm_object: [['track', '航段与任务区', 'route'], ['signal-features', '信号特征', 'wave']],
    aircraft_object: [['aircraft-routes', '航线与基地', 'route'], ['aircraft-activity', '活动规律', 'timeline'], ['aircraft-shapes', '轨迹特征', 'trend'], ['aircraft-callsigns', '历史呼号', 'signal'], ['aircraft-history', '航线历史', 'route']],
    radar_object: [['track', '航段与任务区', 'route'], ['work-mode', '工作模式', 'timeline'], ['frequency', '频率变化趋势', 'trend']],
    airport: [['map', '机场地图', 'pin'], ['flights', '起降活动', 'plane'], ['deployment', '部署分析', 'donut']],
    active_area: [['map', '区域地图', 'pin'], ['analysis', '区域分析', 'trend'], ['targets', '目标清单', 'target']],
    main_route: [['map', '航线地图', 'pin'], ['tracks', '航迹分析', 'route'], ['controls', '控制点', 'target']],
  }
  const civilAirportViews = [['map', '航线网络', 'route'], ['flights', '起降分析', 'plane'], ['deployment', '运行构成', 'donut']]
  const targetStatus = {
    points: { label: '轨迹点', headers: ['末次采样时间（UTC）', '轨迹点数', '经度', '纬度'] },
    frequency: { label: '工作频率', headers: ['采样时间（UTC）', '波段', '工作频率'] },
    mode: { label: '工作模式', headers: ['开始时间（UTC）', '工作模式', '持续时长'] },
  }
  const fusedRecordTypes = {
    points: { label: '轨迹', headers: ['结束时间（UTC）', '开始时间（UTC）', '轨迹点数', '结束经纬度'] },
    frequency: { label: '雷达频率', headers: ['采样时间（UTC）', '波段', '雷达频率'] },
    mode: { label: '雷达工作模式', headers: ['开始时间（UTC）', '雷达工作模式', '持续时长'] },
    communication: { label: '通信频率', headers: ['采样时间（UTC）', '通信频率'] },
  }
  const overview = {
    attributes: { label: '属性', count: () => attributes().length, render: properties, icon: 'M20,20H4A2,2 0 0,1 2,18V6A2,2 0 0,1 4,4H20A2,2 0 0,1 22,6V18A2,2 0 0,1 20,20M4,6V18H20V6H4M6,9H18V11H6V9M6,13H16V15H6V13Z' },
    status: { label: '状态', count: ctx => isAircraft() ? '无' : isCivilAirport() ? ctx.groups.size : ctx.days, render: ctx => isAircraft() ? '<div class="ua-empty">无</div>' : isCivilAirport() ? airportStatus(ctx) : D.hasTargetStatus(state.entity.type) ? targetRecordPanel(ctx) : grid([routeStatus(ctx, true), statusBasis(ctx)]), icon: 'M3,13H5.79L10.1,4.79L11.28,13.75L14.5,9.66L17.83,13H21V15H17L14.67,12.67L9.92,18.73L8.94,11.31L7,15H3V13Z' },
    relations: { label: '关系', count: ctx => relationData(ctx).nodes.length - 1, render: relations, icon: 'M9,2V8H11V11H5C3.89,11 3,11.89 3,13V16H1V22H7V16H5V13H11V16H9V22H15V16H13V13H19V16H17V22H23V16H21V13C21,11.89 20.11,11 19,11H13V8H15V2H9Z' },
    events: { label: '事件', count: ctx => isAircraft() ? A.flights(state.entity).length : isCivilAirport() ? airportReport().rows.length : ctx.rows.length, render: ctx => isAircraft() ? panel('执飞观测记录', aircraftFlightTable('aircraft-events')) : isCivilAirport() ? airportEvents() : missionTable(ctx, 'events'), icon: 'M12 12H17V17H12V12M19 3H18V1H16V3H8V1H6V3H5C3.9 3 3 3.9 3 5V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3M19 5V7H5V5H19M5 19V9H19V19H5Z' },
    media: { label: '影像', count: () => mediaItems().length, render: gallery, icon: 'M21,17H7V3H21M21,1H7A2,2 0 0,0 5,3V17A2,2 0 0,0 7,19H21A2,2 0 0,0 23,17V3A2,2 0 0,0 21,1M3,5H1V21A2,2 0 0,0 3,23H19V21H3M15.96,10.29L13.21,13.83L11.25,11.47L8.5,15H19.5L15.96,10.29Z' },
    documents: { label: '文档', count: ctx => documents(ctx).length, render: documentCards, icon: 'M6,2A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6M6,4H13V9H18V20H6V4M8,12V14H16V12H8M8,16V18H13V16H8Z' },
  }
  const targetDocuments = [
    { id: 'DOC-DEMO-01', title: '档案摘要', format: 'PDF', date: '2026-10-29', size: '1.8 MB' },
    { id: 'DOC-DEMO-02', title: '目标观测记录汇编', format: 'DOCX', date: '2026-10-28', size: '428 KB' },
    { id: 'DOC-DEMO-03', title: '观测状态统计表', format: 'XLSX', date: '2026-10-26', size: '256 KB' },
    { id: 'DOC-DEMO-04', title: '目标档案演示简报', format: 'PPTX', date: '2026-10-24', size: '4.2 MB' },
    { id: 'DOC-DEMO-05', title: '观测数据样例', format: 'CSV', date: '2026-10-22', size: '96 KB' },
    { id: 'DOC-DEMO-06', title: '资料字段说明', format: 'TXT', date: '2026-10-20', size: '12 KB' },
  ]
  const communicationDocuments = [
    { id: 'DOC-COM-01', title: '通信目标档案摘要', format: 'PDF', date: '2026-10-29', size: '1.2 MB' },
    { id: 'DOC-COM-02', title: '通信设备核验记录', format: 'DOCX', date: '2026-10-28', size: '360 KB' },
    { id: 'DOC-COM-03', title: '工作频率统计表', format: 'XLSX', date: '2026-10-26', size: '248 KB' },
    { id: 'DOC-COM-04', title: '通信链路演示简报', format: 'PPTX', date: '2026-10-24', size: '2.6 MB' },
    { id: 'DOC-COM-05', title: '频率采样记录样例', format: 'CSV', date: '2026-10-22', size: '84 KB' },
    { id: 'DOC-COM-06', title: '采样字段说明', format: 'TXT', date: '2026-10-20', size: '9 KB' },
  ]
  const aircraftDocuments = [
    { id: 'DOC-AIR-01', title: '航空器运行档案摘要', format: 'PDF', date: A.asOf, size: '1.6 MB' },
    { id: 'DOC-AIR-02', title: '航司与航空器资料核验记录', format: 'DOCX', date: '2026-11-30', size: '284 KB' },
    { id: 'DOC-AIR-03', title: '航线运行统计表', format: 'XLSX', date: '2026-11-28', size: '162 KB' },
    { id: 'DOC-AIR-04', title: '民航运行分析简报', format: 'PPTX', date: '2026-11-26', size: '2.4 MB' },
    { id: 'DOC-AIR-05', title: '历史架次样例', format: 'CSV', date: '2026-11-24', size: '98 KB' },
    { id: 'DOC-AIR-06', title: '航迹采样字段说明', format: 'TXT', date: '2026-11-20', size: '8 KB' },
  ]
  const airportDocuments = [
    { id: 'DOC-APT-01', title: '运输机场旅客航站区无障碍环境规划建设指南', format: 'PDF', date: '2025-05-16', publisher: '中国民用航空局', url: 'https://www.gov.cn/lianbo/bumen/202505/P020250520508161125677.pdf' },
    { id: 'DOC-APT-02', title: '民用机场公共信息标识系统设置规范', format: 'PDF', date: '2022-01-01', publisher: '中国民用航空局', url: 'https://www.caac.gov.cn/XXGK/XXGK/BZGF/HYBZ/202203/P020230608528277243319.pdf' },
    { id: 'DOC-APT-03', title: '机场航站楼规划指南（英文）', format: 'PDF', date: '2018-07-13', publisher: '美国联邦航空管理局', url: 'https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC-150-5360-13A-Airport-Terminal-Planning.pdf' },
  ]
  const media = { generic: [], electronic: [], 'fused-target': [], 'radar-target': [], 'communication-target': [], aircraft: [], airport: [], area: [], route: [] }
  const mediaTypes = { image: '图片', video: '视频', audio: '音频' }
  root.querySelector('#ua-media-catalog').content.querySelectorAll('img, video, audio').forEach(element => {
    const type = element.localName === 'img' ? 'image' : element.localName
    const item = { type, src: element.getAttribute('src'), title: element.dataset.title, alt: element.getAttribute('alt'), poster: element.getAttribute('poster'), credits: element.dataset.credits, attribution: element.dataset.attribution }
    element.dataset.archives.split(' ').forEach(archive => media[archive]?.push(item))
  })
  let state = { entity: D.airports[0], view: 'attributes', mediaType: 'image', days: 30, month: '', statusYear: D.statusYears[0], aggregation: 'day', mapLayer: '', relationCategory: 'entity', statusDim: 'observation', professionalStatusDim: 'observation', targetStatusDim: 'points', trackFilters: {}, recordRules: {}, pages: {}, photo: 0, payloadAttributes: [] }
  const history = [], instances = new Map(), chartOptions = new Map()
  let chartCounter = 0, observer, resizeFrame = 0, playback, profile, trackAnalysis, taskAreaView, aircraftHistory, matchedFlight
  E.registerMap('knowledge-region', global.KnowledgeArchiveGeography)
  function resize() {
    if (resizeFrame) return
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0
      instances.forEach((instance, id) => {
        if (instance.isDisposed()) return
        instance.resize()
        const tileLayer = document.getElementById(id)?.parentElement.querySelector('[data-gis-tiles]')
        if (tileLayer) renderMapTiles(instance, tileLayer)
      })
      positionProfilePopup()
    })
  }
  if (typeof ResizeObserver === 'function') { observer = new ResizeObserver(resize); observer.observe(content) }
  global.addEventListener('resize', resize)
  document.addEventListener('fullscreenchange', resize)
  function dispose() {
    if (playback) stopPlayback()
    if (aircraftHistory?.frame) cancelAnimationFrame(aircraftHistory.frame)
    aircraftHistory = null
    playback = null
    profile = null
    trackAnalysis = null
    taskAreaView = null
    matchedFlight = null
    instances.forEach(chart => chart.dispose())
    instances.clear()
    chartOptions.clear()
  }
  global.addEventListener('pagehide', () => { dispose(); observer?.disconnect(); if (resizeFrame) cancelAnimationFrame(resizeFrame) }, { once: true })
  function chart(option, label, height = 250, { attributionBelow = false, overlay = '' } = {}) {
    const id = `business-chart-${++chartCounter}`
    chartOptions.set(id, option)
    const element = `<div class="business-chart" id="${id}" data-chart="${id}" style="height:${height}px" role="img" aria-label="${esc(label)}"></div>`
    if (!option.geo) return element
    const attribution = `<small class="business-gis-attribution${attributionBelow ? ' business-gis-attribution--below' : ''}" title="${esc(G.imageryCredits)}">${G.imageryAttribution}</small>`
    return `<div class="business-gis"><div data-gis-tiles aria-hidden="true"></div>${element}${overlay}${attributionBelow ? '' : attribution}</div>${attributionBelow ? attribution : ''}`
  }
  function renderMapTiles(instance, layer) {
    const { clientWidth: width, clientHeight: height } = layer
    if (!width || !height) return
    const positionA = [0, 0], positionB = [10, 10]
    const worldA = G.projectMercator(positionA), worldB = G.projectMercator(positionB)
    const origin = instance.convertToPixel({ geoIndex: 0 }, positionA)
    const reference = instance.convertToPixel({ geoIndex: 0 }, positionB)
    const scale = worldA.map((coordinate, index) => (reference[index] - origin[index]) / (worldB[index] - coordinate))
    const left = worldA[0] - origin[0] / scale[0]
    const top = worldA[1] - origin[1] / scale[1]
    const tiles = G.visibleArcgisTiles([left, top, left + width / scale[0], top + height / scale[1]], width, height)
    const previous = new Map([...layer.children].map(image => [image.dataset.tile, image]))
    for (const tile of tiles) {
      let image = previous.get(tile.key)
      if (image) previous.delete(tile.key)
      else {
        image = document.createElement('img')
        image.alt = ''
        image.dataset.tile = tile.key
        image.src = tile.url
        layer.append(image)
      }
      const x = Math.round(tile.x), y = Math.round(tile.y)
      image.style.left = `${x}px`
      image.style.top = `${y}px`
      image.style.width = `${Math.round(tile.x + tile.width) - x}px`
      image.style.height = `${Math.round(tile.y + tile.height) - y}px`
    }
    previous.forEach(image => image.remove())
  }
  function mountCharts(scope = content) {
    scope.querySelectorAll('[data-chart]').forEach(element => {
      const instance = E.init(element, null, { renderer: 'canvas' })
      instance.setOption(chartOptions.get(element.dataset.chart))
      const tileLayer = element.parentElement.querySelector('[data-gis-tiles]')
      if (tileLayer) {
        renderMapTiles(instance, tileLayer)
        instance.on('georoam', () => {
          renderMapTiles(instance, tileLayer)
          if (instance === playback?.chart) positionProfilePopup()
        })
      }
      instance.on('click', params => {
        const entity = params.data?.entityId && (D.entity(params.data.entityId) || A.entity(params.data.entityId))
        if (entity) openEntity(entity)
        if (params.data?.missionId) showMission(params.data.missionId)
        if (params.data?.aircraftFlight) showAircraftFlight(params.data.aircraftFlight)
        if (taskAreaView && params.data?.taskAreaId) {
          if (taskAreaView.tab === 'related') selectRelatedTaskArea(params.data.taskAreaId)
          else selectTaskArea(params.data.taskAreaId)
        }
        if (playback && Number.isFinite(params.data?.segmentStart)) {
          stopPlayback()
          seekPlayback(params.data.segmentStart)
        }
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
  function attributes() {
    const { entity, payloadAttributes } = state
    if (isAircraft()) return [
      ['民航识别地址（ICAO）', entity.address], ['注册尾号', entity.registration], ['机型 / 制造商', `${entity.model} / ${entity.manufacturer}`],
      ['机型代码', entity.code], ['国籍国', entity.country], ['运营航司', entity.operator], ['航空器类别', entity.category], ['显示名称', entity.name],
    ]
    const fields = D.attributes(entity, payloadAttributes)
    if (isCivilAirport()) {
      const { foreign, aircraft } = airportReport()
      fields.push(['外籍航空器占比', `${share(foreign, aircraft.length)}%（按识别地址去重）`])
    }
    return fields.length ? fields : [['对象名称', entity.name], ['对象 ID', entity.id], ['所属类型', typeNames[entity.type] || entity.ontology || '知识对象'], ...payloadAttributes, ['数据来源', entity.source || '训练场景参数集']]
  }
  function properties() {
    const rows = attributes()
    const layout = isTarget() ? ' ua-attrs--target' : isAircraft() || isFused() || state.entity.type === 'comm_object' ? ' ua-attrs--communications' : ''
    const details = panel('基本信息', `<dl class="ua-attrs${layout}">${rows.map(([name, value]) => `<div class="ua-field${['描述', '目标描述', '备注', '区域顶点信息', '融合口径', '管控要求'].includes(name) ? ' ua-wide' : ''}"><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`, `<span class="ua-context">${rows.length} 项</span>`)
    return isCivilAirport() ? details + airportOverview(airportReport()) : details
  }
  function metrics(ctx) {
    if (!professional[state.entity.type]) return ''
    return `<div class="business-metrics">${[['观测任务', ctx.sessions, '次'], ['关联目标', ctx.seenTargets.length, '个'], ['活动时长', (ctx.minutes / 60).toFixed(1), 'h'], ['有观测日期', ctx.days, '天']].map(([label, value, unit]) => `<div><span>${label}</span><strong>${value}<small>${unit}</small></strong></div>`).join('')}</div>`
  }
  function relationData(ctx, category = 'entity') {
    const current = state.entity, nodes = [{ id: current.id, entityId: current.id, name: current.name, category: 0 }], edges = []
    const add = (id, name, relation, category = 1, details = {}) => {
      if (!nodes.some(n => n.id === id)) nodes.push({ id, name, category, ...details })
      if (!edges.some(e => e.target === id)) edges.push({ source: current.id, target: id, relation })
    }
    if (category === 'event' && isAircraft()) aircraftRelationFlights().forEach(row => add(row.id, `${row.date.slice(5)} ${row.callsign}`, '执飞记录', 2, { aircraftFlight: row.id }))
    else if (category === 'event' && isCivilAirport()) airportReport().rows.slice(0, 12).forEach(({ flight, departure, time }) => add(flight.id, `${D.stamp(time).slice(5, 16)} · ${flight.callsign}`, departure ? '离港记录' : '进港记录', 2))
    else if (category === 'event') ctx.rows.slice(-12).forEach(m => { add(m.id, `${m.date.slice(5)} ${D.entity(m.targetId).name}`, '观测记录', 2); nodes.at(-1).missionId = m.id })
    else if (category === 'document') documents(ctx).forEach(doc => add(doc.id, doc.title, doc.url ? '公开参考资料' : '证据来源', 2))
    else if (category === 'media') mediaItems().forEach((item, i) => add(`media-${i}`, item.title, '关联资料', 3, { objectType: mediaTypes[item.type] }))
    else if (isCivilAirport()) airportReport().aircraft.slice(0, 8).forEach(({ target }) => add(target.id, target.name, target.base.code === current.code ? '主驻示例' : '关联起降', 1, { entityId: target.id, objectType: '航空器' }))
    else if (isAircraft()) {
      add('operator', current.operator, '运营关系', 1, { objectType: '航空公司' })
      add('model', `${current.manufacturer} ${current.model}`, '机型归属', 2, { objectType: '航空器机型' })
      add(current.base.code, current.base.name, '主驻基地', 1, { objectType: '民航机场' })
      current.destinations.forEach(airport => add(airport.code, airport.name, '航线通达', 1, { objectType: '民航机场' }))
    }
    else if (current.type === 'active_area' && current.savedAt) {
      const objectType = typeNames[current.target.type] || typeNames.elec_object
      add(current.target.id, current.target.name, `关联${objectType}`, 1, { entityId: current.target.id, objectType })
    }
    else if (current.type === 'comm_object') {
      const fields = Object.fromEntries(attributes())
      const platform = fields['平台类型']
      const model = fields['武器平台型号']
      const [device, network, terminal] = {
        固定翼飞机: ['机载电台', '空地演示通信网', '地面通联终端'],
        地面车辆: ['车载电台', '地面演示通信网', '地面中继终端'],
        水面舰艇: ['舰载电台', '海上演示通信网', '岸基通联终端'],
      }[platform] ?? ['通信电台', '演示通信网', '通联终端']
      add('platform', model, '搭载平台', 1, { objectType: platform })
      add('radio', `${device} · ${fields['技术体制']}`, '使用设备', 2, { objectType: '通信设备' })
      add('network', network, '接入网络', 3, { objectType: '通信网' })
      add('terminal', terminal, '通联对端', 2, { objectType: '通信设备' })
    }
    else {
      const targets = ctx.seenTargets.filter(t => t.id !== current.id).slice(0, 4)
      if (isTarget()) {
        if (current.platformModel || current.model) add('platform', current.platformModel || current.model, '搭载平台', 1)
        if (current.radar) add('radar-equipment', current.radar, current.type === 'radar_object' ? '观测雷达' : '搭载雷达', 2)
        if (current.link) add('communication-equipment', current.link, '通信链路', 3)
      }
      if (isFused()) {
        const source = D.entity(current.sourceId)
        if (source) add(source.id, source.name, '来源档案', 1, { entityId: source.id, objectType: '电子目标' })
      }
      targets.forEach(t => add(t.id, t.name, current.type === 'main_route' ? '参与融合' : '区域内目标', 1, { entityId: t.id }))
      const latest = ctx.latest
      const candidates = current.type === 'airport' ? [[latest?.areaId, '关联区域'], [latest?.routeId, '关联航线']] : [[latest?.origin || current.origin, '起飞机场'], [latest?.destination || current.destination, '降落机场'], [latest?.areaId || current.areaId, '活动区域'], [latest?.routeId, '关联航线']]
      candidates.forEach(([id, relation]) => { const target = D.entity(id); if (target && id !== current.id) add(id, target.name, relation, 1, { entityId: id }) })
      if (current.type === 'main_route') D.controls(current, ctx.latest).forEach((point, i) => add(`control-${i}`, point.name, '航线控制点', 2))
    }
    if (category === 'entity' && D.hasTargetStatus(current.type)) {
      targetTaskAreas().forEach(area => add(area.id, area.name, '关联任务区', 1, { entityId: area.id, objectType: '任务区域' }))
    }
    return { nodes, edges }
  }
  function documents(ctx) {
    if (ctx.selected.type === 'airport') return airportDocuments
    if (ctx.selected.type === 'comm_object') return communicationDocuments
    if (isAircraft()) return aircraftDocuments
    if (D.hasTargetProfile(ctx.selected.type) || isFused()) {
      const [summary, ...materials] = targetDocuments
      return [{ ...summary, title: `${typeNames[ctx.selected.type]}${summary.title}` }, ...materials]
    }
    return ctx.rows.length ? [{ id: 'DOC-TR-202610-01', title: '多源观测关联与参数质量核验记录', format: 'PDF', date: '2026-10-29' }, { id: 'DOC-TR-202610-02', title: '训练活动统计与场景数据说明', format: 'DOCX', date: '2026-10-29' }] : []
  }
  function relations(ctx) {
    const category = state.relationCategory
    const { nodes, edges } = relationData(ctx, category)
    const graph = chart(C.graph(nodes, edges), '档案关联关系图', 370)
    const objectType = { event: '观测记录', document: '文档' }[category] || '知识对象'
    const list = table(['关联对象', '关系', '对象类别'], edges.map(edge => {
      const node = nodes.find(item => item.id === edge.target)
      return [node.entityId ? link(D.entity(node.entityId) || A.entity(node.entityId)) : node.aircraftFlight ? aircraftFlightButton(node.aircraftFlight, node.name) : esc(node.name), esc(edge.relation), esc(node.objectType || objectType)]
    }))
    const counts = { entity: relationData(ctx).nodes.length - 1, event: isAircraft() ? aircraftRelationFlights().length : isCivilAirport() ? Math.min(airportReport().rows.length, 12) : ctx.rows.length, document: documents(ctx).length, media: mediaItems().length }
    const tabs = `<div class="business-tabs">${[['entity', '实体'], ['event', '事件'], ['document', '文档'], ['media', '多媒体']].map(([id, label]) => btn(`${label} ${counts[id]}`, 'rel-category', id, category === id)).join('')}<div class="business-relations-actions">${fullscreen()}</div></div>`
    const views = grid([
      `<section aria-label="关系图谱"><h5>图谱</h5>${graph}</section>`,
      `<section aria-label="关系列表"><h5>列表</h5>${list}</section>`,
    ])
    return `<section class="ua-panel business-relations">${tabs}${views}</section>`
  }
  function table(headers, rows) { return rows.length ? `<div class="ua-table-wrap"><table><thead><tr>${headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty() }
  function pagination(key, total, size = 8) {
    const count = Math.max(1, Math.ceil(total / size))
    const page = Math.max(1, Math.min(state.pages[key] || 1, count))
    const controls = `<div class="business-pagination" data-pagination="${key}"><span>共 ${total} 条</span><div><button type="button" data-action="page" data-value="${page - 1}" ${page <= 1 ? 'disabled' : ''}>上一页</button><span>${page} / ${count}</span><button type="button" data-action="page" data-value="${page + 1}" ${page >= count ? 'disabled' : ''}>下一页</button></div></div>`
    return { page, controls }
  }
  function missionTable(ctx, mode = 'activity', limit = 8) {
    const all = [...ctx.rows].reverse()
    const { page, controls } = pagination(mode, all.length, limit)
    const rows = all.slice((page - 1) * limit, page * limit)
    const body = mode === 'flights'
      ? table(['时间（UTC）', '目标 / 机型', '起降动作', '关联机场', '航迹记录'], rows.flatMap(m => {
        const events = []
        if (m.origin === state.entity.id) events.push([m.start, '起飞', m.destination])
        if (m.destination === state.entity.id) events.push([m.end, '降落', m.origin])
        return events.map(([time, action, other]) => [esc(D.stamp(time)), link(D.entity(m.targetId)), esc(action), link(D.entity(other)), `<button class="ua-link" type="button" data-mission="${m.id}">${esc(m.id)}</button>`])
      }))
      : table(['观测时间（UTC）', '目标 / 机型', '活动时长', '任务区域', '来源 / 质量'], rows.map(m => {
        const area = D.entity(m.areaId) || (ctx.selected.savedAt ? ctx.selected : null)
        return [esc(D.stamp(m.start)), link(D.entity(m.targetId)), `${m.duration} min`, area ? link(area) : '—', `<button class="ua-link" type="button" data-mission="${esc(m.id)}">${esc(m.source)} / ${m.quality}%</button>`]
      }))
    return panel(mode === 'flights' ? '飞机起降记录' : '活动与观测记录', body + controls)
  }
  function targetRanking(ctx) {
    const { page, controls } = pagination('ranking', ctx.ranking.length)
    const start = (page - 1) * 8
    const rows = ctx.ranking.slice(start, start + 8)
    return panel('区域内目标驻留统计', table(['排名', '目标名称', '机型', '区域内驻留', '观测次数'], rows.map((t, i) => [String(start + i + 1), link(t), esc(t.model), `${t.minutes} min`, String(t.count)])) + controls)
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
  function routeStatus(ctx, annual = false) {
    const { dim, series, counts } = D.status(ctx, annual ? state.statusDim : state.professionalStatusDim)
    const levels = dim.levels.map(([id, label]) => ({ id, label }))
    const tabs = `<div class="business-tabs">${D.statusDims.map(d => btn(d.name, 'status-dim', d.id, d.id === dim.id)).join('')}</div>`
    const detail = counts.map(c => `${c.label} ${c.count} 天`).join(' · ')
    const label = `${annual ? `${state.statusYear}年` : ''}${dim.name}日历热力图，${detail}`
    const calendar = chart(C.status(series, levels, annual), label, annual ? 200 : 250)
    const distribution = annual ? `<div class="business-year-calendar" tabindex="0" role="region" aria-label="${state.statusYear}年日历">${calendar}</div>` : calendar
    return panel('状态时间分布', tabs + distribution + `<div class="business-caption">${esc(detail)} · 共 ${series.length} 天 · 本统计范围累计 ${ctx.rows.length} 条融合轨迹</div>`)
  }
  function statusBasis(ctx) {
    const { dim, series } = D.status(ctx, state.statusDim)
    const badge = level => { const label = (dim.levels.find(item => item[0] === level) || [])[1] || level; return `<span class="business-status" data-level="${esc(level)}">${esc(label)}</span>` }
    const headers = {
      observation: ['日期', '观测任务数', '活动时长', '状态'],
      activity: ['日期', '首次活动', '末次活动', '累计时长', '状态'],
      quality: ['日期', '来源数', '平均质量分', '关联目标数', '状态'],
      continuity: ['日期', '轨迹片段', '最大空档', '状态'],
    }[dim.id]
    const rows = [...series].reverse().map(({ date, level, day }) => {
      if (dim.id === 'activity') return [date, day.first ? esc(D.stamp(day.first)) : '—', day.last ? esc(D.stamp(day.last)) : '—', day.count ? `${day.minutes} 分钟` : '—', badge(level)]
      if (dim.id === 'quality') return [date, day.count ? String(day.sources) : '—', day.count ? `${day.quality}%` : '—', day.count ? String(day.targets) : '—', badge(level)]
      if (dim.id === 'continuity') return [date, day.count ? `${day.count} 段` : '—', day.maxGap === null ? '—' : `${day.maxGap} 分钟`, badge(level)]
      return [date, String(day.count), `${day.minutes} 分钟`, badge(level)]
    })
    const timeZone = dim.id === 'activity' ? '<span class="ua-context">协调世界时</span>' : ''
    return panel(`${dim.name}依据`, table(headers, rows), timeZone, 'business-status-basis')
  }
  function targetRecordPanel(ctx) {
    const key = state.targetStatusDim, types = isFused() ? fusedRecordTypes : targetStatus
    const { label } = types[key]
    const { from, to } = state.trackFilters
    const min = `${state.statusYear}-01-01`, max = `${state.statusYear}-12-31`
    const tabs = Object.keys(ctx.samples)
    const switcher = tabs.length > 1 ? `<div class="business-tabs" role="group" aria-label="状态记录类型">${tabs.map(id => btn(types[id].label, 'target-status', id, id === key)).join('')}</div>` : ''
    const filters = F.render({ label: `${label}记录筛选`, buttonClass: 'ua-quiet', resetAction: 'reset-track-filters', fields: [
      { id: 'track-filter-from', label: '开始日期（UTC）', type: 'date', min, max, value: from },
      { id: 'track-filter-to', label: '结束日期（UTC）', type: 'date', min, max, value: to },
    ] })
    const active = Boolean(state.recordRules[key])
    const trigger = `<button type="button" class="ua-quiet knowledge-filter-icon" data-action="record-filter" aria-haspopup="dialog" aria-label="筛选${label}记录" title="${active ? '筛选条件已生效' : '筛选记录'}" data-filter-active="${active}">${spriteIcon('filter')}</button>`
    return panel(`${label}记录`, `${switcher}${filters}<div data-track-records>${trackRecords(ctx.samples[key], key)}</div>`, trigger, 'business-status-basis business-track-records')
  }
  function recordFilterFields(key) {
    const { headers } = (isFused() ? fusedRecordTypes : targetStatus)[key]
    const columns = {
      points: isFused() ? ['datetime-local', 'datetime-local', 'number', 'text'] : ['datetime-local', 'number', 'number', 'number'],
      frequency: ['datetime-local', 'text', 'number'],
      mode: ['datetime-local', 'text', 'number'],
      communication: ['datetime-local', 'number'],
    }[key]
    return Object.fromEntries(headers.map((label, index) => {
      const type = columns[index]
      const unit = label.includes('频率') ? (key === 'communication' || state.entity.type === 'comm_object' ? '（兆赫兹）' : '（吉赫兹）') : label === '持续时长' ? '（分钟）' : ''
      const read = row => type === 'number' ? Number.parseFloat(row[index]) : row[index]
      return [`column-${index}`, { label: label + unit, type, read }]
    }))
  }
  function openRecordFilter(trigger) {
    const key = state.targetStatusDim
    const { label } = (isFused() ? fusedRecordTypes : targetStatus)[key]
    Q.open({ host: root, trigger, title: `过滤条件 · ${label}记录`, fields: recordFilterFields(key), initial: state.recordRules[key], icon: spriteIcon,
      onApply(rules) {
        state.recordRules = { ...state.recordRules, [key]: rules }
        trigger.dataset.filterActive = String(Boolean(rules))
        trigger.title = rules ? '筛选条件已生效' : '筛选记录'
        refreshTrackRecords()
      },
    })
  }
  function trackRecords(samples, key) {
    const { from, to } = state.trackFilters
    if (from && to && from > to) return '<div class="ua-empty" role="status">开始日期应早于或等于结束日期。</div>'
    const matches = Q.matcher(state.recordRules[key], recordFilterFields(key))
    const rows = samples.filter(row => {
      const [time] = row
      const date = D.iso(time)
      return (!from || date >= from) && (!to || date <= to) && matches(row)
    }).reverse().map(([time, ...values]) => [D.stamp(time), ...values].map(esc))
    const summary = `<div class="ua-context business-track-count" role="status">${rows.length === samples.length ? `共 ${rows.length} 条` : `匹配 ${rows.length} 条 / 共 ${samples.length} 条`}</div>`
    const { headers, label } = (isFused() ? fusedRecordTypes : targetStatus)[key]
    const records = rows.length ? table(headers, rows) : `<div class="ua-empty">当前条件下没有${label}记录。</div>`
    return summary + records
  }
  function refreshTrackRecords() {
    const key = state.targetStatusDim
    content.querySelector('[data-track-records]').innerHTML = trackRecords(statusContext().samples[key], key)
  }
  function controlsTable(ctx) { return panel('航线控制点', table(['控制点', '类别', '经度 / 纬度', '时间（UTC）', '关联区域'], D.controls(state.entity, ctx.latest).map(c => [esc(c.name), esc(c.category), `${c.point.lon.toFixed(4)}° / ${c.point.lat.toFixed(4)}°`, esc(D.stamp(c.point.time)), link(c.related)]))) }
  function mediaItems(type) {
    const key = ({ elec_object: 'electronic', fused_elec_object: 'fused-target', radar_object: 'radar-target', comm_object: 'communication-target', aircraft_object: 'aircraft', airport: 'airport', active_area: 'area', main_route: 'route' })[state.entity.type] || 'generic'
    return type ? media[key].filter(item => item.type === type) : media[key]
  }
  function renderMedia() {
    const items = mediaItems('image'), section = root.querySelector('.ua-media')
    section.hidden = !items.length
    if (!items.length) return
    state.photo = (state.photo + items.length) % items.length
    const current = items[state.photo], image = section.querySelector('.ua-photo img')
    image.src = current.src
    image.alt = current.alt
    section.querySelector('[data-media-title]').textContent = `${current.title} · ${current.attribution ? '通用参考' : '示意'}`
    section.querySelector('[data-media-count]').textContent = `${state.photo + 1} / ${items.length}`
    section.querySelector('.ua-dots').innerHTML = items.map((_, i) => `<button type="button" data-photo-index="${i}" aria-label="第${i + 1}张" aria-current="${i === state.photo}"><span></span></button>`).join('')
    if (dialog.open) updateViewer()
  }
  function updateViewer() {
    const items = mediaItems('image'), item = items[state.photo]
    const photo = dialog.querySelector('[data-viewer-image]')
    photo.src = item.src
    photo.alt = item.alt
    dialog.querySelector('[data-viewer-count]').textContent = `${item.title} · ${state.photo + 1} / ${items.length}`
    const credits = dialog.querySelector('[data-media-credits]')
    credits.hidden = !item.credits
    credits.textContent = item.attribution || '图片来源'
    if (item.credits) credits.href = item.credits
    else credits.removeAttribute('href')
  }
  function showMission(id) {
    const m = D.observation(id)
    if (!m) return
    const target = D.entity(m.targetId)
    const area = D.entity(m.areaId) || (state.entity.savedAt ? state.entity : null)
    showRecord(`观测记录 · ${id}`, [
      ['目标', target?.name || '—'], ['机型', target?.model || '—'],
      ['开始时间（UTC）', D.stamp(m.start)], ['结束时间（UTC）', D.stamp(m.end)], ['持续时间', `${m.duration} 分钟`],
      ['起飞机场', D.entity(m.origin)?.name || '—'], ['降落机场', D.entity(m.destination)?.name || '—'],
      ['任务区域', area?.name || '—'], ['质量评分', `${m.quality}%`], ['来源', m.source], ['数据性质', target?.type === 'comm_object' ? '演示通信观测记录' : '多源训练场景记录'],
    ])
  }
  function showRecord(title, rows) {
    const node = document.createElement('dialog'); node.className = 'business-record-dialog'
    node.innerHTML = `<div class="ua-panel-head"><h4>${esc(title)}</h4><button type="button" class="ua-quiet" data-record-close>关闭</button></div>${table(['字段', '内容'], rows.map(row => row.map(esc)))}`
    root.append(node); node.querySelector('[data-record-close]').addEventListener('click', () => node.close()); node.addEventListener('close', () => node.remove(), { once: true }); node.showModal()
  }
  function gallery() {
    if (mediaItems().some(item => item.type !== 'image')) {
      const filters = Object.entries(mediaTypes).map(([type, label]) => btn(`${label} ${mediaItems(type).length}`, 'media-type', type, type === state.mediaType)).join('')
      return `<div class="business-tabs" role="group" aria-label="影像分类">${filters}</div><div data-media-gallery>${mediaGallery(state.mediaType, 'business-media-gallery')}</div>`
    }
    return mediaGallery('image')
  }
  function mediaGallery(type, style = '') {
    const items = mediaItems(type)
    if (!items.length) return '<div class="ua-empty">暂无影像资料</div>'
    const cards = items.map((item, i) => {
      if (type === 'image') return `<button type="button" data-open-photo="${i}"><img loading="lazy" width="200" height="140" src="${esc(item.src)}" alt="${esc(item.alt)}"><span>${esc(item.title)} · ${item.attribution ? '通用参考' : '示意资料'}</span></button>`
      const title = esc(item.title), src = esc(item.src)
      const player = type === 'video'
        ? `<video controls playsinline preload="none" src="${src}" poster="${esc(item.poster)}" aria-label="${title}">当前浏览器无法播放此视频</video>`
        : `<audio controls preload="none" src="${src}" aria-label="${title}">当前浏览器无法播放此音频</audio>`
      const waveform = type === 'audio' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M22 12L20 13L19 14L18 13L17 16L16 13L15 21L14 13L13 15L12 13L11 17L10 13L9 22L8 13L7 19L6 13L5 14L4 13L2 12L4 11L5 10L6 11L7 5L8 11L9 2L10 11L11 7L12 11L13 9L14 11L15 3L16 11L17 8L18 11L19 10L20 11L22 12Z"/></svg>' : ''
      const credits = item.credits ? `<a class="ua-link" href="${esc(item.credits)}" target="_blank" rel="noopener">${esc(item.attribution || '素材来源')}</a>` : ''
      return `<article class="business-media-card is-${type}"><h4>${waveform}${title}</h4>${player}${credits}</article>`
    })
    return `<div class="ua-gallery ${style}">${cards.join('')}</div>`
  }
  function documentCards(ctx) {
    const items = documents(ctx)
    if (!items.length) return '<div class="ua-empty">暂无文档资料</div>'
    const cards = items.map(({ title, format, date, size, publisher, url }) => {
      const details = `<div class="business-document-details">
          <h4>${esc(title)}</h4>
          <div>${publisher ? `<span>${esc(publisher)}</span>` : ''}<time datetime="${esc(date)}">${esc(date)}</time>${size ? `<span>${esc(size)}</span>` : ''}</div>
        </div>`
      const body = `<span class="business-document-icon">${spriteIcon('document')}</span>${details}<span class="business-document-format">${esc(format)}</span>`
      return url ? `<li><a class="business-document-card business-document-link" data-format="${esc(format)}" href="${esc(url)}" target="_blank" rel="noopener">${body}</a></li>` : `
      <li class="business-document-card" data-format="${esc(format)}">
        ${body}
      </li>`
    }).join('')
    return `<ul class="business-document-grid" aria-label="文档资料">${cards}</ul>`
  }
  const sectionId = id => `archive-${id}`
  const isTarget = () => D.hasTargetProfile(state.entity.type)
  const isFused = () => state.entity.type === 'fused_elec_object'
  const isAircraft = () => state.entity.type === 'aircraft_object'
  const isCivilAirport = () => state.entity.type === 'airport' && Boolean(state.entity.iata)
  const airportReport = () => A.airportReport(state.entity.code)
  const professionalViews = () => isCivilAirport() ? civilAirportViews : professional[state.entity.type]
  const sectionLabel = id => overview[id]?.label ?? professionalViews()?.find(([key]) => key === id)?.[1]
  const sectionHeading = id => `<h3 id="${sectionId(id)}" tabindex="-1">${esc(sectionLabel(id))}</h3>`
  const targetTaskAreas = () => T.list().filter(area => area.target.id === state.entity.id && area.target.type === state.entity.type)
  function targetRelatedTaskAreas() {
    const saved = targetTaskAreas().map(area => ({ ...area, relatedKind: 'saved' }))
    const byId = new Map()
    for (const row of D.query(state.entity, 60)) {
      if (!row.areaId) continue
      const area = D.entity(row.areaId)
      if (!area || area.type !== 'active_area') continue
      const item = byId.get(area.id) || { ...area, relatedKind: 'catalog', count: 0, minutes: 0, latest: 0 }
      item.count += 1
      item.minutes += D.dwell(row, area)
      item.latest = Math.max(item.latest, row.end)
      byId.set(area.id, item)
    }
    const catalog = [...byId.values()]
      .map(item => ({ ...item, minutes: Math.round(item.minutes) }))
      .sort((a, b) => b.count - a.count || b.latest - a.latest || a.id.localeCompare(b.id))
    return [...saved, ...catalog]
  }
  const statusContext = () => isAircraft() ? null : isCivilAirport() ? A.airportCalendar(state.entity.code, state.statusYear) : D.hasTargetStatus(state.entity.type) ? D.targetStatus(state.entity, state.statusYear) : D.yearContext(state.entity, state.statusYear)
  const spriteIcon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#archive-type-${name}"/></svg>`
  const currentAnchor = id => state.view === id ? ' aria-current="location"' : ''
  function renderNav(ctx, statusCtx) {
    const links = Object.entries(overview).map(([id, section]) => `<a href="#${sectionId(id)}" data-view="${id}"${currentAnchor(id)}><span class="ua-nav-name"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="${section.icon}"/></svg>${section.label}</span><small>${section.count(id === 'status' ? statusCtx : ctx)}</small></a>`)
    const views = professionalViews()
    const professionalLinks = views?.map(([id, label, icon]) => `<a href="#${sectionId(id)}" data-view="${id}"${currentAnchor(id)}><span class="ua-nav-name">${spriteIcon(icon)}${label}</span></a>`).join('')
    nav.innerHTML = `<div class="ua-nav-group" role="group" aria-labelledby="archive-overview-label"><h3 id="archive-overview-label">通用档案</h3><div class="ua-nav-links">${links.join('')}</div></div>` +
      (views ? `<div class="ua-nav-group ua-nav-professional" role="group" aria-labelledby="archive-professional-label"><h3 id="archive-professional-label">专业视图</h3><div class="ua-nav-links">${professionalLinks}</div></div>` : '')
  }
  function periodControls() {
    const option = (value, label, selected) => `<option value="${value}"${selected === value ? ' selected' : ''}>${label}</option>`
    const days = [7, 30].map(value => option(value, `近${value}天`, state.days)).join('')
    const months = ['', '2026-10', '2026-09'].map(value => option(value, value || '滚动统计', state.month)).join('')
    const month = state.entity.type === 'airport' ? `<label>统计月份<select data-month aria-label="统计月份">${months}</select></label>` : ''
    return `<div class="business-period"><label>统计范围<select data-days aria-label="统计范围">${days}</select></label>${month}<span class="ua-context">截至 ${D.asOf} · UTC</span></div>`
  }
  function yearControls() {
    const years = D.statusYears.map(year => `<option value="${year}"${year === state.statusYear ? ' selected' : ''}>${year}年</option>`).join('')
    return `<div class="business-period"><label>统计年份<select data-status-year aria-label="统计年份">${years}</select></label><span class="ua-context">数据截至 ${isCivilAirport() ? A.asOf : D.asOf} · UTC</span></div>`
  }
  function renderOverview(ctx, statusCtx) {
    return Object.entries(overview).map(([id, section]) => `
      <section class="ua-overview-section" aria-labelledby="${sectionId(id)}">
        <div class="ua-content-head">${sectionHeading(id)}${id === 'status' && !isAircraft() ? yearControls() : ''}</div>
        <div class="ua-section-body" data-section-body="${id}">${section.render(id === 'status' ? statusCtx : ctx)}</div>
      </section>`).join('')
  }
  function replaceCharts(body, renderBody) {
    body.querySelectorAll('[data-chart]').forEach(element => {
      instances.get(element.id)?.dispose()
      instances.delete(element.id)
      chartOptions.delete(element.id)
    })
    body.innerHTML = renderBody()
    mountCharts(body)
  }
  function refreshSection(id, target) {
    const body = content.querySelector(`[data-section-body="${id}"]`)
    const ctx = id === 'status' ? statusContext() : D.context(state.entity, state.days, state.month)
    if (id === 'professional') {
      const activeBody = target?.closest('[data-professional-view]')
      const views = activeBody ? [activeBody] : body.querySelectorAll('[data-professional-view]')
      if (views.length) views.forEach(view => replaceCharts(view, () => renderProfessional(ctx, view.dataset.professionalView)))
      else replaceCharts(body, () => renderProfessional(ctx, state.view))
      return
    }
    const section = overview[id]
    replaceCharts(body, () => section.render(ctx))
    nav.querySelector(`[data-view="${id}"] small`).textContent = section.count(ctx)
  }
  function scrollToHeading(heading, smooth = false) {
    heading.focus({ preventScroll: true })
    const behavior = smooth && !global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'
    heading.scrollIntoView({ block: 'start', behavior })
  }
  function renderContent() {
    dispose(); chartCounter = 0
    const ctx = D.context(state.entity, state.days, state.month)
    const statusCtx = statusContext()
    const section = overview[state.view]
    content.dataset.page = section ? 'overview' : 'professional'
    if (section) content.innerHTML = renderOverview(ctx, statusCtx)
    else if (D.hasTargetStatus(state.entity.type)) {
      const tracks = T.history(state.entity, D)
      const track = tracks.find(item => item.id === state.fusedTrackId) || tracks.at(-1)
      profile = state.entity.type === 'comm_object' ? track : isFused() ? D.fusedProfile(track) : D.targetProfile(track)
      trackAnalysis = D.analyzeTrack(profile)
      if (isFused()) matchedFlight = T.flightPhases(profile.points, D.airports)
      const saved = targetTaskAreas()
      const pending = T.recommendations(state.entity, tracks).filter(area => !saved.some(record => record.id === area.id))
      if (state.entity.type === 'comm_object' || isFused()) pending.sort((a, b) => b.evidence.at(-1).start - a.evidence.at(-1).start)
      const related = targetRelatedTaskAreas()
      taskAreaView = { tab: 'discover', areas: [...pending, ...saved], selectedId: pending[0]?.id || saved[0]?.id || '', related, selectedRelatedId: related[0]?.id || '' }
      content.innerHTML = renderTargetProfessional(matchedFlight ? { tracks, current: track.id } : null)
    } else if (isAircraft()) {
      content.innerHTML = renderAircraftProfessional()
    } else if (state.entity.type === 'airport') {
      content.innerHTML = renderAirportProfessional(ctx)
    } else {
      content.innerHTML = `<div class="ua-content-head">${sectionHeading(state.view)}${periodControls()}</div><div class="ua-section-body" data-section-body="professional">${renderProfessional(ctx, state.view)}</div>`
    }
    mountCharts()
    if (profile) mountPlayback()
    renderNav(ctx, statusCtx)
    root.querySelector('[data-announcement]').textContent = `${state.entity.name}，${sectionLabel(state.view)}`
  }
  function renderProfessional(ctx, view) {
    if (isCivilAirport()) return airportProfessional(view, airportReport())
    switch (view) {
      case 'map': return map(ctx, 540) + airportCounts(ctx)
      case 'flights': return flightTrend(ctx) + missionTable(ctx, 'flights', 10)
      case 'deployment': return deployment(ctx) + airportCounts(ctx)
      case 'analysis': return composition(ctx) + distributions(ctx) + grid([targetRanking(ctx), areaTrend(ctx)]) + airportCounts(ctx)
      case 'targets': return metrics(ctx) + targetRanking(ctx) + missionTable(ctx)
      case 'tracks': return routePlots(ctx) + composition(ctx) + airportCounts(ctx) + missionTable(ctx)
      case 'controls': return map(ctx, 430) + controlsTable(ctx) + routeStatus(ctx)
    }
  }
  const aircraftRelationFlights = () => A.flights(state.entity).slice(-8).reverse()
  const aircraftFlightButton = (id, label = id) => `<button type="button" class="ua-link" data-aircraft-flight="${esc(id)}">${esc(label)}</button>`
  const aircraftFeet = value => `${value.toLocaleString('zh-CN')} 英尺`
  function airportStatus({ cells, groups }) {
    const levels = [{ id: 'full', label: '有起降记录' }, { id: 'none', label: '无起降记录' }]
    const calendar = chart(C.status(cells, levels, true), `${state.statusYear}年起降日历`, 200)
    const rows = [...groups].reverse().map(([date, flights]) => [date, `${flights.length} 架次`, esc(D.stamp(flights[0].start)), esc([...new Set(flights.map(row => row.callsign))].join('、'))])
    return grid([
      panel('起降日期分布', `<div class="business-year-calendar" tabindex="0" role="region" aria-label="${state.statusYear}年日历">${calendar}</div><div class="business-caption">有记录 ${groups.size} 天 · 无记录 ${cells.length - groups.size} 天</div>`),
      panel('起降记录', table(['活动日期', '架次', '首次起降（UTC）', '呼号'], rows), '', 'business-status-basis'),
    ])
  }
  function aircraftFlightTable(key, flights = A.flights(state.entity)) {
    const size = 8
    const { page, controls } = pagination(key, flights.length, size)
    const rows = [...flights].reverse().slice((page - 1) * size, page * size).map(row => [
      aircraftFlightButton(row.id), esc(`${D.stamp(row.start).slice(0, 16)}–${D.stamp(row.end).slice(11, 16)}`), esc(row.callsign),
      esc(row.confirmed ? A.shortRoute(row.from, row.to) : '待确认'), A.fmtMinutes(row.duration), aircraftFeet(row.altitude),
    ])
    return `<div class="business-aircraft-flight-table">${table(['架次编号', '起止时间（UTC）', '呼号', '航线', '持续时长', '峰值高度'], rows)}</div>${controls}`
  }
  function showAircraftFlight(id) {
    const row = A.flights(state.entity).find(flight => flight.id === id)
    if (!row) return
    showRecord(`执飞架次 · ${id}`, [
      ['航空器', state.entity.name], ['呼号', row.callsign], ['航线', row.confirmed ? A.shortRoute(row.from, row.to) : '待确认'],
      ['起飞（UTC）', D.stamp(row.start)], ['降落（UTC）', D.stamp(row.end)], ['持续时长', A.fmtMinutes(row.duration)],
      ['峰值高度', aircraftFeet(row.altitude)], ['巡航速度', `${row.speed} 节`], ['轨迹形态', A.shapeNames[row.shape]], ['数据来源', state.entity.source],
    ])
  }
  function profileSection(id, body, meta = '') {
    return `<section class="ua-panel business-profile-panel" aria-labelledby="${sectionId(id)}"><header class="ua-panel-head">${sectionHeading(id)}${meta}</header>${body}</section>`
  }
  function aircraftStatCards(items) {
    return `<dl class="business-aircraft-stats">${items.map(([label, value, detail]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`).join('')}</dl>`
  }
  const share = (count, total) => total ? (count * 100 / total).toFixed(1) : '0.0'
  const airportPeriod = ({ start, end, days }) => `<span class="ua-context">民航模拟 · ${start} 至 ${end} · ${days} 天</span>`
  const hourLabel = hour => `${String(hour).padStart(2, '0')}:00`
  function airportOverview(report) {
    const { rows, arrivals, departures, aircraft, routes, hourly, days } = report
    const peak = period => period.reduce((best, hour) => hour.arrivals + hour.departures > best.arrivals + best.departures ? hour : best)
    const summary = aircraftStatCards([
      ['起降总量', `${rows.length} 架次`, `进港 ${arrivals} · 离港 ${departures}`],
      ['日均起降', `${(rows.length / days).toFixed(1)} 架次`, '按统计窗口自然日计算'],
      ['关联航空器', `${aircraft.length} 架`, '按识别地址去重'],
      ['主要通航方向', routes[0]?.airport.code || '暂无', routes[0]?.airport.name],
      ['上午峰值（UTC）', hourLabel(peak(hourly.slice(0, 12)).hour), '全天起降按小时累计'],
      ['下午峰值（UTC）', hourLabel(peak(hourly.slice(12)).hour), '全天起降按小时累计'],
    ])
    return panel('运行概览', summary, airportPeriod(report), 'business-airport-overview')
  }
  function airportEvents() {
    const { rows } = airportReport()
    const { page, controls } = pagination('airport-events', rows.length)
    const records = rows.slice((page - 1) * 8, page * 8).map(({ flight, target, departure, time, airport }) => [
      D.stamp(time), departure ? '离港' : '进港', esc(flight.callsign), link(target, target.registration), esc(airport.code), esc(target.source),
    ])
    return panel('模拟起降记录', table(['观测时间（UTC）', '方向', '呼号', '注册号', '往来机场', '数据来源'], records) + controls)
  }
  function renderAirportProfessional(ctx) {
    const period = isCivilAirport() ? airportPeriod(airportReport()) : periodControls()
    const sections = professionalViews().map(([id]) => profileSection(id, `<div class="ua-section-body" data-professional-view="${id}">${renderProfessional(ctx, id)}</div>`))
    return `<div class="ua-content-head"><h3>专业视图</h3>${period}</div><div class="business-profile" data-section-body="professional">${sections.join('')}</div>`
  }
  function airportProfessional(view, report) {
    const { rows, routes, hourly, countries, operators, models, purposes, sources, based, visitors } = report
    const proportion = (title, data) => panel(title, chart(C.donut(data, '架次'), title, 228))
    if (view === 'map') {
      const base = { ...state.entity, coordinates: [state.entity.lon, state.entity.lat], count: rows.length }
      const airports = [base, ...routes.map(({ airport, count }) => ({ ...airport, count }))]
      const map = chart(C.aircraftRoutes({ base }, { airports, routes }), '模拟航线网络，可拖动和缩放', 420, { attributionBelow: true })
      const routeRows = routes.map(({ airport, country, count, average, share: portion }) => [
        esc(airport.code), esc(airport.name), esc(country), String(count), A.fmtMinutes(average), `${portion.toFixed(1)}%`,
      ])
      const ranking = panel('航线频次', table(['代码', '通航机场', '国别', '架次', '平均时长', '占比'], routeRows))
      return `<div class="business-aircraft-network">${panel('往来航线', map, fullscreen())}<div class="business-airport-route-stats">${ranking}${proportion('通航国别占比', countries)}</div></div>`
    }
    if (view === 'deployment') return grid([
      proportion('运行用途', purposes), proportion('数据来源', sources),
      proportion('运营方构成', operators), proportion('机型构成', models),
    ])
    const option = C.trend(hourly.map(row => hourLabel(row.hour)), [
      { name: '进港', type: 'bar', barMaxWidth: 16, data: hourly.map(row => row.arrivals) },
      { name: '离港', type: 'bar', barMaxWidth: 16, data: hourly.map(row => row.departures) },
    ], '架次', { integer: true, zoom: false })
    option.xAxis.boundaryGap = true
    option.xAxis.axisLabel.interval = 2
    const rankings = (items, note) => table(['识别地址', '注册号', '机型', '运营方', '起降次数', '备注'], items.map(({ target, count }) => [
      esc(target.address), link(target, target.registration), esc(target.model), esc(target.operator), String(count), note,
    ]))
    return panel('小时起降分布（UTC）', chart(option, '每小时进港与离港架次对比', 282), fullscreen()) + grid([
      panel('高频驻场', rankings(based, '演示主驻机场')), panel('低频单次访客', rankings(visitors, '窗口内仅出现一次')),
    ])
  }
  function renderAircraftProfessional() {
    const target = state.entity
    const report = A.analyze(target)
    const { rows, confirmed, routes, airports, hourly, weekly, durations, heights, shapes, callsigns } = report
    const stats = aircraftStatCards([
      ['累计架次', `${rows.length} 架次`, `确认航线 ${confirmed.length} · 待确认 ${rows.length - confirmed.length} · 活跃 ${report.days} 天`],
      ['主驻基地', target.base.code, `${target.base.name} · 过夜占比 ${airports[0].overnight}%`],
      ['高频航线', routes[0].name, `占已确认架次 ${routes[0].share}%`],
      ['平均巡航与时长', aircraftFeet(report.averageAltitude), `均速 ${report.averageSpeed} 节 · ${A.fmtMinutes(report.averageMinutes)}`],
    ])
    const routeList = routes.map((route, i) => `<li><div><strong>${esc(route.name)}</strong><span>${esc(route.airport.name)}</span></div><div><span>${route.count} 架次 · ${route.share}%</span><span>平均 ${A.fmtMinutes(route.average)}</span></div><progress aria-label="已确认架次占比" max="100" value="${route.share}" style="--aircraft-accent:${C.colors[i]}"></progress></li>`).join('')
    const airportList = airports.map(item => `<li><strong>${item.code}${item.code === target.base.code ? ' · 主驻基地' : ''}</strong><span>${esc(item.name)}</span><small>${item.count} 次起降 · 过夜 ${item.overnight}%</small></li>`).join('')
    const routePanel = profileSection('aircraft-routes', `${stats}<div class="business-aircraft-network"><div>${chart(C.aircraftRoutes(target, report), '航空器航线网络及主驻机场，可拖动和缩放', 408, { attributionBelow: true })}</div><div><ul class="business-aircraft-routes">${routeList}</ul><ul class="business-aircraft-airports">${airportList}</ul></div></div>`, `<span class="ua-context">民航演示 · ${A.windowStart} 至 ${A.asOf}（${A.windowDays} 天）</span>`)
    const distributions = [
      ['日内分布（UTC）', hourly, '架次'], ['周内分布', weekly, '架次'], ['单次架次时长（小时）', durations, '架次'], ['高度层分布（英尺）', heights, '%'],
    ].map(([title, data, unit]) => {
      const option = C.bars(data, unit, false)
      Object.assign(option.grid, { right: 14, top: 30, bottom: 10 })
      option.xAxis.axisLabel.interval = data === hourly ? 2 : 0
      option.xAxis.axisLabel.hideOverlap = true
      option.series[0].label.formatter = ({ value }) => value ? `${value}${unit === '%' ? '%' : ''}` : ''
      option.series[0].label.show = data !== hourly
      if (unit === '%') option.tooltip.valueFormatter = value => `${value}%`
      return panel(title, chart(option, title, 164))
    })
    const analysisPanel = profileSection('aircraft-activity', `<div class="business-aircraft-distributions">${distributions.join('')}</div>`)
    const holding = shapes.find(shape => shape.name === '进近等待')
    const shapeStats = aircraftStatCards([
      ['平均航迹直线度', report.straightness], ['进近等待架次', `${holding.count} 架次`], ['平均等待时长', A.fmtMinutes(report.holding)], ['峰值爬升率', `${report.climb.toLocaleString('zh-CN')} 英尺/分钟`],
    ])
    const shapeShares = `<ul class="business-aircraft-shapes">${shapes.map(({ name, count }, i) => `<li><span>${name}</span><progress aria-label="${name}占比" max="${rows.length}" value="${count}" style="--aircraft-accent:${C.colors[i]}"></progress><strong>${(count / rows.length * 100).toFixed(1)}%</strong></li>`).join('')}</ul>`
    const callsignTable = table(['呼号', '关联往返航线'], callsigns.map(item => [esc(item.codes.join(' / ')), esc(item.route)]))
    return `<div class="ua-content-head"><h3>专业视图</h3></div><div class="business-profile">
      ${routePanel}${analysisPanel}${profileSection('aircraft-shapes', shapeStats + shapeShares)}
      ${profileSection('aircraft-callsigns', callsignTable)}
      ${renderAircraftHistory()}
    </div>`
  }
  const aircraftHistoryFields = ['dateFrom', 'dateTo', 'timeFrom', 'timeTo', 'weekday']
  function aircraftHistoryFilters(values = {}) {
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
    const fields = [
      { label: '开始日期', type: 'date' },
      { label: '结束日期', type: 'date' },
      { label: '每日开始时间', type: 'time' },
      { label: '每日结束时间', type: 'time' },
      { label: '起飞星期', placeholder: '全部', options: [1, 2, 3, 4, 5, 6, 0].map(day => [day, weekdays[day]]) },
    ]
    return F.render({
      label: '起飞时间筛选', submitLabel: '搜索', resetAction: 'aircraft-history-reset', buttonClass: 'ua-quiet',
      fields: fields.map((field, index) => {
        const key = aircraftHistoryFields[index]
        return { ...field, id: `aircraft-history-${key}`, value: values[key] }
      }),
    })
  }
  function renderAircraftHistory() {
    return profileSection('aircraft-history', `
      <form class="business-aircraft-history-filters" data-aircraft-history-form>
        <div data-aircraft-history-fields>${aircraftHistoryFilters(state.aircraftHistoryFilters)}</div>
        <p class="ua-context">按起飞时间（UTC）筛选已确认航线。只填一个日期时查询当天。</p>
        <p class="business-aircraft-history-error" data-aircraft-history-error role="alert" hidden></p>
      </form>
      <div data-aircraft-history-results>${renderAircraftHistoryResults()}</div>`)
  }
  function renderAircraftHistoryResults() {
    const rows = A.routeHistory(state.entity, state.aircraftHistoryFilters || {})
    const pairs = new Set(rows.map(flight => A.shortRoute(flight.from, flight.to))).size
    aircraftHistory = { rows, flight: null, frame: 0, progress: 0, lastFrame: null }
    const overviewLabel = rows.length ? `地图显示全部 ${rows.length} 次匹配飞行的航迹。` : '当前条件下没有可展示的航迹。'
    const map = rows.length
      ? chart(C.aircraftHistory(rows, A.flightTrack), '匹配飞行航迹地图，可拖动和缩放', 310, { attributionBelow: true })
      : '<div class="ua-empty business-aircraft-history-no-map">无匹配航迹</div>'
    const list = panel('匹配的飞行', `<div data-aircraft-history-table>${aircraftHistoryTable()}</div>`,
      `<span class="business-aircraft-history-count" role="status">${rows.length} 次飞行 / ${pairs} 个机场对</span>`)
    const controls = `<div class="business-aircraft-history-controls">
        <button type="button" class="ua-quiet" data-action="aircraft-history-overview" disabled>返回总览</button>
        <button type="button" class="ua-quiet" data-action="aircraft-history-play" disabled>${spriteIcon('play')}播放</button>
        <time data-aircraft-history-time class="ua-context">—</time>
        <input type="range" min="0" max="1000" value="0" data-aircraft-history-seek aria-label="航线回放进度" disabled>
      </div>`
    return `<div class="business-aircraft-history">
      ${list}${panel('航线总览', `<p class="ua-context" data-aircraft-history-description>${overviewLabel}</p>${map}${controls}`, '', 'business-aircraft-history-map')}
    </div>`
  }
  function aircraftHistoryTable() {
    const { rows, flight: selected } = aircraftHistory
    if (!rows.length) return '<div class="ua-empty">无匹配的飞行</div>'
    const size = 8
    const { page, controls } = pagination('aircraft-history', rows.length, size)
    const records = rows.slice((page - 1) * size, page * size).map(flight => [
      esc(A.shortRoute(flight.from, flight.to)), D.stamp(flight.start).slice(0, 16), D.stamp(flight.end).slice(0, 16),
      `<button type="button" class="ua-quiet" data-action="aircraft-history-select" data-value="${esc(flight.id)}" aria-pressed="${selected?.id === flight.id}" aria-label="${esc(flight.callsign)} ${D.stamp(flight.start).slice(0, 16)} 回放">${spriteIcon('play')}回放</button>`,
    ])
    return `<div class="business-aircraft-flight-table">${table(['起始 → 落地', '起飞（UTC）', '落地（UTC）', '操作'], records)}</div>${controls}`
  }
  function filterAircraftHistory(form, filters) {
    const error = form.querySelector('[data-aircraft-history-error]')
    const reversed = filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo
    error.hidden = !reversed
    error.textContent = reversed ? '开始日期应早于或等于结束日期。' : ''
    if (reversed) return
    stopAircraftReplay()
    state.aircraftHistoryFilters = filters
    state.pages = { ...state.pages, 'aircraft-history': 1 }
    replaceCharts(content.querySelector('[data-aircraft-history-results]'), renderAircraftHistoryResults)
  }
  function setAircraftReplay(id) {
    stopAircraftReplay()
    const aircraft = aircraftHistory
    const map = content.querySelector('.business-aircraft-history-map [data-chart]')
    const option = chartOptions.get(map.id)
    const paths = option.series[0].data
    const selected = paths.find(path => path.id === id)
    aircraft.flight = aircraft.rows.find(flight => flight.id === id)
    aircraft.coords = selected?.coords
    aircraft.chart = instances.get(map.id)
    aircraft.progress = 0
    aircraft.seek = content.querySelector('[data-aircraft-history-seek]')
    aircraft.time = content.querySelector('[data-aircraft-history-time]')
    aircraft.playButton = content.querySelector('[data-action="aircraft-history-play"]')
    const description = content.querySelector('[data-aircraft-history-description]')
    description.textContent = aircraft.flight
      ? `${A.shortRoute(aircraft.flight.from, aircraft.flight.to)} · ${aircraft.flight.callsign}`
      : `地图显示全部 ${aircraft.rows.length} 次匹配飞行的航迹。`
    content.querySelector('[data-action="aircraft-history-overview"]').disabled = !aircraft.flight
    aircraft.playButton.disabled = !aircraft.flight
    aircraft.seek.disabled = !aircraft.flight
    content.querySelectorAll('[data-action="aircraft-history-select"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.value === id))
    })
    aircraft.chart.setOption({ series: [{ id: 'aircraft-history-routes', data: selected ? [selected] : paths }] })
    if (selected) seekAircraftReplay(0)
    else {
      aircraft.seek.value = '0'
      aircraft.seek.removeAttribute('aria-valuetext')
      aircraft.time.textContent = '—'
      aircraft.time.removeAttribute('datetime')
      aircraft.chart.setOption({ series: [{ id: 'aircraft-history-trail', data: [] }, { id: 'aircraft-history-position', data: [] }] })
    }
  }
  function seekAircraftReplay(progress) {
    const { coords, flight, seek, time, chart: map } = aircraftHistory
    aircraftHistory.progress = progress
    const segment = progress * (coords.length - 1)
    const index = Math.min(Math.floor(segment), coords.length - 2)
    const position = coords[index].map((value, axis) => value + (coords[index + 1][axis] - value) * (segment - index))
    const stamp = flight.start + progress * (flight.end - flight.start)
    const clock = `${D.stamp(stamp)} UTC`
    seek.value = String(Math.round(progress * 1000))
    seek.setAttribute('aria-valuetext', clock)
    time.textContent = clock
    time.setAttribute('datetime', new Date(stamp).toISOString())
    map.setOption({ series: [
      { id: 'aircraft-history-trail', data: progress ? [{ coords: [...coords.slice(0, index + 1), position] }] : [] },
      { id: 'aircraft-history-position', data: [position] },
    ] })
  }
  function setAircraftPlayLabel(playing) {
    const label = playing ? '暂停' : '播放'
    aircraftHistory.playButton.innerHTML = `${spriteIcon(playing ? 'pause' : 'play')}${label}`
  }
  function stopAircraftReplay() {
    if (!aircraftHistory?.frame) return
    cancelAnimationFrame(aircraftHistory.frame)
    aircraftHistory.frame = 0
    aircraftHistory.lastFrame = null
    setAircraftPlayLabel(false)
  }
  function playAircraftReplay(now) {
    const replay = aircraftHistory
    if (replay.lastFrame !== null) {
      seekAircraftReplay(Math.min(1, replay.progress + (now - replay.lastFrame) / 16000))
      if (replay.progress === 1) {
        stopAircraftReplay()
        return
      }
    }
    replay.lastFrame = now
    replay.frame = requestAnimationFrame(playAircraftReplay)
  }
  function profilePlaybackMarkup() {
    return `<div class="business-profile-playback">
      <button type="button" class="ua-quiet" data-action="profile-play" aria-label="播放航迹">${spriteIcon('play')}</button>
      <input data-profile-seek type="range" min="0" max="1000" value="0" aria-label="航迹回放进度">
      <span class="business-profile-time"><time data-profile-time></time> / <time>${D.stamp(profile.end)}</time> · UTC</span>
      <div class="business-profile-rates" role="group" aria-label="回放速度">${[1, 10, 50, 100].map(rate => btn(`${rate}×`, 'profile-rate', rate, rate === 50)).join('')}</div>
    </div>`
  }
  function renderTargetProfessional(flights) {
    const radar = state.entity.type === 'radar_object'
    const communication = state.entity.type === 'comm_object'
    const readings = isFused()
      ? '<dt>雷达频率</dt><dd data-popup-frequency></dd><dt>雷达工作模式</dt><dd data-popup-mode></dd><dt>通信频率</dt><dd data-popup-communication></dd>'
      : radar
      ? '<dt>工作频率</dt><dd data-popup-frequency></dd><dt>工作模式</dt><dd data-popup-mode></dd>'
      : communication ? '<dt>中心频率</dt><dd data-popup-frequency></dd><dt>瞬时带宽</dt><dd data-popup-bandwidth></dd>' : ''
    const popup = `<div class="business-playhead-popup" data-profile-popup aria-label="当前位置读数">
      <time data-popup-time></time><dl><dt>速度</dt><dd data-popup-speed></dd><dt>高度</dt><dd data-popup-height></dd>
      ${readings}</dl>
    </div>`
    const { areas, selectedId } = taskAreaView
    const mapOption = C.profileMap(profile, trackAnalysis, { areas, selectedAreaId: selectedId, showModes: radar || communication, flight: matchedFlight })
    const filters = matchedFlight?.legs || trackAnalysis.types
    const trackControl = flights ? `<div class="business-period"><label>回放航迹（UTC）<select data-fused-track>${[...flights.tracks].reverse().map(track =>
      `<option value="${esc(track.id)}"${track.id === flights.current ? ' selected' : ''}>${D.stamp(track.points[0].time)}</option>`).join('')}</select></label></div>`
      : '<span class="ua-context">演示航迹 · UTC</span>'
    return `<div class="ua-content-head"><h3>专业视图</h3></div><div class="business-profile">
      <section class="ua-panel business-profile-panel" aria-labelledby="archive-track">
        <header class="ua-panel-head">${sectionHeading('track')}${trackControl}</header>
        <div class="business-task-workbench">
          <div class="business-task-map-column">
            <div class="business-profile-map">${chart(mapOption, '航段和任务区地图，可拖动和缩放', 365, { attributionBelow: true, overlay: popup })}</div>
            ${profilePlaybackMarkup()}
            ${filters.length ? `<div class="business-track-legend" role="group" aria-label="筛选航段">${filters.map(type => `<button type="button" class="ua-quiet" data-action="track-filter" data-value="${type.id}" aria-pressed="false"><i style="--segment-color:${type.color}" aria-hidden="true"></i>${type.name}</button>`).join('')}</div>` : ''}
          </div>
          <aside class="business-task-areas" aria-labelledby="archive-task-areas">
            <header class="business-task-head">
              <div id="archive-task-areas" class="business-tabs business-task-tabs" role="tablist" aria-label="任务区视图">
                <button type="button" class="ua-quiet" data-action="task-area-tab" data-value="discover" role="tab" aria-selected="${taskAreaView.tab === 'discover'}" aria-pressed="${taskAreaView.tab === 'discover'}">任务区发现</button>
                <button type="button" class="ua-quiet" data-action="task-area-tab" data-value="related" role="tab" aria-selected="${taskAreaView.tab === 'related'}" aria-pressed="${taskAreaView.tab === 'related'}">关联任务区<small class="business-task-tab-count" data-related-count>${taskAreaView.related.length}</small></button>
              </div>
            </header>
            <div data-task-areas>${renderTaskAreas()}</div>
            <p class="business-task-notice" data-task-notice role="status"></p>
          </aside>
        </div>
      </section>
      ${matchedFlight ? renderMatchedAirports() : radar ? renderRadarProfileCharts() : communication ? renderCommunicationCharts() : renderElectronicActivity()}
    </div>`
  }
  function renderMatchedAirports() {
    const { departure, arrival } = matchedFlight
    const cards = [['起飞机场', departure, profile.start], ['降落机场', arrival, profile.end]].map(([label, airport, time]) => `
      <div><dt>${spriteIcon('airport')}${label}</dt><dd>${airport ? link(airport) : '未匹配'}</dd><time>${D.stamp(time)} UTC</time></div>`).join('')
    return profileSection('flight-airports', `<dl class="business-flight-airports">${cards}</dl>`)
  }
  function renderElectronicActivity() {
    return `<section class="ua-panel business-profile-panel business-motion-section" aria-labelledby="archive-activity-pattern">
        <header class="ua-panel-head">${sectionHeading('activity-pattern')}</header>
        <div aria-labelledby="archive-track-motion"><h4 id="archive-track-motion">速度与高度变化</h4>
          ${chart(C.profileMotion(profile, trackAnalysis), '速度与高度随时间变化的双轴折线图，时间为协调世界时', 205)}
        </div>
        <div aria-labelledby="archive-motion-gantt"><h4 id="archive-motion-gantt">运动特性甘特图</h4>
          ${chart(trackAnalysis.segments.length ? C.profileTrackTimeline(profile, trackAnalysis) : C.empty('本次航迹暂无明显速度或高度变化'), '突然加速、突然减速、俯冲和爬升的时序分布', 151)}
        </div>
      </section>`
  }
  function renderTaskAreas() {
    if (taskAreaView.tab === 'related') return renderRelatedTaskAreas()
    const { areas, selectedId } = taskAreaView
    const groups = [[false, '待确认'], [true, '已入库']].map(([saved, label]) => {
      const items = areas.filter(area => Boolean(area.savedAt) === saved)
      return `<section class="business-task-group" data-area-state="${saved ? 'saved' : 'pending'}">
        <h5><i aria-hidden="true"></i>${label}<span>${items.length}</span></h5>
        ${items.length ? `<ul>${items.map(area => `<li><button type="button" class="business-task-item" data-action="select-task-area" data-value="${esc(area.id)}" aria-pressed="${selectedId === area.id}"><strong>${esc(area.name)}</strong><span>${esc(area.category)} · ${area.evidence.length} 条航迹</span></button></li>`).join('')}</ul>` : `<p>${saved ? '暂无已入库区域' : '暂无待确认区域'}</p>`}
      </section>`
    }).join('')
    const area = areas.find(item => item.id === selectedId)
    if (!area) return groups
    const evidence = area.evidence.at(-1)
    const sample = `<div class="business-task-evidence"><span>最近盘旋（UTC）</span><time>${D.stamp(evidence.start)}</time><span>持续 ${Math.round((evidence.end - evidence.start) / 60000)} 分钟</span></div>`
    const details = area.savedAt
      ? `<div class="business-task-detail">${sample}${area.notes ? `<p>${esc(area.notes)}</p>` : ''}${link(area, '查看任务区档案')}</div>`
      : `<form class="business-task-detail" data-task-form>${sample}
          <label>区域名称<input name="name" maxlength="40" required value="${esc(area.name)}"></label>
          <label>任务类型<select name="category">${T.categories.map(value => `<option value="${esc(value)}"${value === area.category ? ' selected' : ''}>${esc(value)}</option>`).join('')}</select></label>
          <label>备注（选填）<input name="notes" maxlength="120" placeholder="填写任务说明"></label>
          <button type="submit" class="ua-quiet business-task-confirm">${spriteIcon('database')}确认入库</button>
        </form>`
    return `<div class="business-task-list">${groups}</div>${details}`
  }
  function renderRelatedTaskAreas() {
    const { related, selectedRelatedId } = taskAreaView
    if (!related.length) {
      return `<div class="business-task-empty" data-related-task-areas><p>暂无已关联任务区</p><span>可在「任务区发现」确认入库后自动建立关联。</span></div>`
    }
    const items = related.map(area => {
      const meta = area.relatedKind === 'saved'
        ? `${esc(area.category)} · ${area.evidence.length} 条航迹 · 新入库`
        : `${esc(area.category)} · ${area.count} 次观测`
      return `<li><button type="button" class="business-task-item" data-action="select-related-area" data-value="${esc(area.id)}" aria-pressed="${selectedRelatedId === area.id}"><strong>${esc(area.name)}</strong><span>${meta}</span></button></li>`
    }).join('')
    const list = `<div class="business-task-list business-task-list--related" data-related-task-areas><section class="business-task-group" data-area-state="saved"><h5><i aria-hidden="true"></i>已关联清单<span>${related.length}</span></h5><ul>${items}</ul></section></div>`
    const selected = related.find(item => item.id === selectedRelatedId) || related[0]
    const altitude = `${selected.lower.toLocaleString('zh-CN')}–${selected.upper.toLocaleString('zh-CN')} 米`
    if (selected.relatedKind === 'saved') {
      const evidence = selected.evidence.at(-1)
      return `${list}<div class="business-task-detail"><div class="business-task-evidence"><span>最近盘旋（UTC）</span><time>${D.stamp(evidence.start)}</time><span>高度 ${altitude}</span></div>${selected.notes ? `<p>${esc(selected.notes)}</p>` : ''}${link(selected, '查看任务区档案')}</div>`
    }
    return `${list}<div class="business-task-detail"><div class="business-task-evidence"><span>最近活动（UTC）</span><time>${D.stamp(selected.latest)}</time><span>驻留 ${selected.minutes} 分钟 · 高度 ${altitude}</span></div>${link(selected, '查看任务区档案')}</div>`
  }
  function syncTaskAreaMap() {
    if (!taskAreaView || !playback?.chart) return
    const isRelated = taskAreaView.tab === 'related'
    const list = isRelated ? taskAreaView.related : taskAreaView.areas
    const id = isRelated ? taskAreaView.selectedRelatedId : taskAreaView.selectedId
    playback.chart.setOption({ series: C.profileTaskAreas(list, id) })
  }
  function switchTaskAreaTab(tab) {
    if (!taskAreaView || (tab !== 'discover' && tab !== 'related') || taskAreaView.tab === tab) return
    taskAreaView.tab = tab
    content.querySelectorAll('[data-action="task-area-tab"]').forEach(button => {
      const active = button.dataset.value === tab
      button.setAttribute('aria-selected', String(active))
      button.setAttribute('aria-pressed', String(active))
    })
    content.querySelector('[data-task-areas]').innerHTML = renderTaskAreas()
    content.querySelector('[data-task-notice]').textContent = ''
    syncTaskAreaMap()
  }
  function selectTaskArea(id, message = '') {
    if (!taskAreaView.areas.some(area => area.id === id)) return
    taskAreaView.selectedId = id
    content.querySelector('[data-task-areas]').innerHTML = renderTaskAreas()
    content.querySelector('[data-task-notice]').textContent = message
    syncTaskAreaMap()
  }
  function selectRelatedTaskArea(id) {
    if (!taskAreaView.related.some(area => area.id === id)) return
    taskAreaView.selectedRelatedId = id
    content.querySelector('[data-task-areas]').innerHTML = renderTaskAreas()
    syncTaskAreaMap()
  }
  function renderRadarProfileCharts() {
    return `<section class="ua-panel business-profile-panel" aria-labelledby="archive-track-motion">
        <header class="ua-panel-head"><h3 id="archive-track-motion">速度与高度变化</h3></header>
        ${chart(C.profileMotion(profile, trackAnalysis), '速度与高度随时间变化的双轴折线图，时间为协调世界时', 205)}
      </section>
      <div class="business-radar-charts">
        <section class="ua-panel business-profile-panel" aria-labelledby="archive-work-mode">
          <header class="ua-panel-head">${sectionHeading('work-mode')}</header>
          <div class="business-radar-mode-charts">
            <div><h4>工作模式时序</h4>${chart(C.profileTimeline(profile, profile.modes, true), '工作模式时序分布', 120)}</div>
            <div><h4>工作模式占比</h4>${chart(C.profileShare(profile.modes), '工作模式时间占比', 206)}</div>
          </div>
        </section>
        <section class="ua-panel business-profile-panel" aria-labelledby="archive-frequency"><header class="ua-panel-head">${sectionHeading('frequency')}</header>${chart(C.profileFrequency(profile), '工作频率变化趋势', 366)}</section>
      </div>`
  }
  function renderCommunicationCharts() {
    const signals = [
      ['frequency', '中心频率', profile.frequencyUnit, 3],
      ['bandwidth', '瞬时带宽', '千赫兹', 0],
      ['protocol', '传输体制编码', '', 0],
    ]
    const plots = signals.map(([key, title, unit, decimals]) => `
      <div aria-labelledby="archive-signal-${key}"><h4 id="archive-signal-${key}">${title}</h4>
        ${chart(C.communicationSignal(profile, profile[key], title, unit, decimals), `${title}随时间变化的阶梯折线图`, 160)}
      </div>`).join('')
    return `<section class="ua-panel business-profile-panel" aria-labelledby="archive-track-motion">
        <header class="ua-panel-head"><h3 id="archive-track-motion">速度与高度变化</h3></header>
        ${chart(C.profileMotion(profile, trackAnalysis), '速度与高度随时间变化的双轴折线图，时间为协调世界时', 205)}
      </section>
      ${profileSection('signal-features', `<div class="business-signal-charts">${plots}</div>`, '<span class="ua-context">演示数据 · UTC</span>')}`
  }
  function mountPlayback() {
    const map = content.querySelector('.business-profile-map [data-chart]')
    const popup = map.parentElement.querySelector('[data-profile-popup]')
    playback = {
      chart: instances.get(map.id),
      progress: content.querySelector('[data-profile-seek]'),
      timeLabel: content.querySelector('[data-profile-time]'),
      popup,
      readouts: Object.fromEntries(['time', 'speed', 'height', 'frequency', 'mode', 'bandwidth', 'communication'].map(key => [key, popup.querySelector(`[data-popup-${key}]`)])),
      button: content.querySelector('[data-action="profile-play"]'),
      rate: Number(content.querySelector('[data-action="profile-rate"][aria-pressed="true"]').dataset.value),
      frame: 0, previousFrame: null, point: null, filter: '',
    }
    seekPlayback(profile.start)
  }
  function seekPlayback(time) {
    playback.time = time
    const progress = (time - profile.start) / (profile.end - profile.start)
    playback.progress.value = String(Math.round(progress * 1000))
    playback.progress.style.setProperty('--playback-progress', `${progress * 100}%`)
    const timeText = D.stamp(time)
    playback.progress.setAttribute('aria-valuetext', timeText)
    playback.timeLabel.textContent = timeText
    const next = profile.points.findIndex(point => point.time > time)
    const previous = profile.points[next < 0 ? profile.points.length - 1 : next - 1]
    let point = previous
    if (next >= 0 && time !== previous.time) {
      const following = profile.points[next]
      const fraction = (time - previous.time) / (following.time - previous.time)
      point = Object.fromEntries(['lon', 'lat', 'speed', 'height'].map(key => [key, previous[key] + (following[key] - previous[key]) * fraction]))
    }
    if (point !== playback.point) {
      playback.point = point
      playback.chart.setOption({ series: [{ id: 'profile-playhead', data: [[point.lon, point.lat]] }] })
    }
    const { time: clock, speed, height, frequency, mode, bandwidth, communication } = playback.readouts
    clock.textContent = `${frequency ? timeText : timeText.slice(11)} UTC`
    clock.setAttribute('datetime', new Date(time).toISOString())
    speed.textContent = `${Math.round(point.speed * 1.852)} 千米/时`
    height.textContent = `${Math.round(point.height)} 米`
    if (frequency) {
      const sample = profile.frequency.findLast(interval => interval.start <= time)
      frequency.textContent = `${sample.value.toFixed(bandwidth ? 3 : 1)} ${profile.frequencyUnit || '吉赫兹'}`
    }
    if (mode) mode.textContent = profile.modes.findLast(interval => interval.start <= time).name
    if (bandwidth) {
      const sample = profile.bandwidth.findLast(interval => interval.start <= time)
      bandwidth.textContent = `${sample.value} 千赫兹`
    }
    if (communication) {
      const sample = profile.communication.findLast(interval => interval.start <= time)
      communication.textContent = `${sample.value.toFixed(1)} 兆赫兹`
    }
    positionProfilePopup()
  }
  function positionProfilePopup() {
    if (!playback?.popup || !playback.point) return
    const { chart, popup, point } = playback
    const [x, y] = chart.convertToPixel({ geoIndex: 0 }, [point.lon, point.lat]) || []
    const width = chart.getWidth(), height = chart.getHeight()
    popup.hidden = !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height
    if (popup.hidden) return
    const popupWidth = popup.offsetWidth || 112, popupHeight = popup.offsetHeight || 72
    const onLeft = x + popupWidth + 18 > width
    const left = onLeft ? x - popupWidth - 12 : x + 12
    const top = Math.max(6, Math.min(y - popupHeight / 2, height - popupHeight - 6))
    popup.style.left = `${Math.max(6, left)}px`
    popup.style.top = `${top}px`
  }
  function playbackFrame(now) {
    if (playback.previousFrame !== null) {
      const time = Math.min(profile.end, playback.time + (now - playback.previousFrame) * playback.rate)
      seekPlayback(time)
      if (time === profile.end) {
        stopPlayback()
        return
      }
    }
    playback.previousFrame = now
    playback.frame = requestAnimationFrame(playbackFrame)
  }
  function stopPlayback() {
    if (playback.frame) cancelAnimationFrame(playback.frame)
    playback.frame = 0
    playback.previousFrame = null
    playback.button.innerHTML = spriteIcon('play')
    playback.button.setAttribute('aria-label', '播放航迹')
  }
  function togglePlayback() {
    if (playback.frame) {
      stopPlayback()
      return
    }
    if (playback.time === profile.end) seekPlayback(profile.start)
    playback.button.innerHTML = spriteIcon('pause')
    playback.button.setAttribute('aria-label', '暂停航迹')
    playback.frame = requestAnimationFrame(playbackFrame)
  }
  function render() {
    const selected = state.entity
    const typeSymbol = `archive-type-${typeIcons[selected.type] || selected.icon}`
    const icon = document.getElementById(typeSymbol) ? typeSymbol : 'archive-type-folder'
    root.querySelector('[data-ontology-icon]').setAttribute('href', `#${icon}`)
    root.querySelector('[data-ontology]').textContent = typeNames[selected.type] || selected.ontology || '知识对象'
    root.querySelector('[data-name]').textContent = selected.name
    root.querySelector('[data-id]').textContent = `档案 ID：${selected.id}`
    root.querySelector('[data-back]').hidden = !history.length
    renderMedia(); renderContent()
  }
  function openEntity(selected, push = true) {
    if (push) history.push({ ...state })
    state = { ...state, entity: selected, view: 'attributes', mediaType: 'image', mapLayer: '', pages: {}, photo: 0, relationCategory: 'entity', targetStatusDim: 'points', trackFilters: {}, recordRules: {}, aircraftHistoryFilters: {}, fusedTrackId: '', payloadAttributes: [] }
    render(); global.scrollTo({ top: 0 })
  }
  root.addEventListener('click', event => {
    const anchor = event.target.closest('.ua-nav a[data-view]')
    if (anchor) {
      event.preventDefault()
      const view = anchor.dataset.view
      const changedPage = Boolean(overview[state.view]) !== Boolean(overview[view])
      const heading = document.getElementById(sectionId(view))
      state.view = view
      if (changedPage || !heading) renderContent()
      else {
        nav.querySelector('[aria-current="location"]')?.removeAttribute('aria-current')
        anchor.setAttribute('aria-current', 'location')
      }
      scrollToHeading(document.getElementById(sectionId(view)), true)
      return
    }
    const target = event.target.closest('button')
    if (!target) return
    if (target.dataset.openId) { const selected = D.entity(target.dataset.openId) || A.entity(target.dataset.openId); if (selected) openEntity(selected) }
    else if (target.hasAttribute('data-back')) {
      const previous = history.pop()
      if (!previous) return
      state = previous
      render()
      if (!overview[state.view]) scrollToHeading(document.getElementById(sectionId(state.view)))
    }
    else if (target.dataset.mission) showMission(target.dataset.mission)
    else if (target.dataset.aircraftFlight) showAircraftFlight(target.dataset.aircraftFlight)
    else if (target.dataset.action === 'fullscreen') target.closest('section')?.requestFullscreen?.().catch(() => {})
    else if (target.dataset.action) {
      const { action, value } = target.dataset
      const section = target.closest('[data-section-body]')?.dataset.sectionBody
      if (action === 'aircraft-history-reset') {
        const form = target.closest('[data-aircraft-history-form]')
        form.querySelector('[data-aircraft-history-fields]').innerHTML = aircraftHistoryFilters()
        filterAircraftHistory(form, {})
        form.querySelector('[data-action="aircraft-history-reset"]').focus()
        return
      }
      if (action === 'aircraft-history-select' || action === 'aircraft-history-overview') {
        setAircraftReplay(value)
        if (action === 'aircraft-history-overview') content.querySelector('[data-action="aircraft-history-select"]')?.focus({ preventScroll: true })
        return
      }
      if (action === 'aircraft-history-play') {
        if (aircraftHistory.frame) stopAircraftReplay()
        else if (aircraftHistory.flight) {
          if (aircraftHistory.progress === 1) seekAircraftReplay(0)
          setAircraftPlayLabel(true)
          aircraftHistory.frame = requestAnimationFrame(playAircraftReplay)
        }
        return
      }
      if (action === 'reset-track-filters') {
        state.trackFilters = {}
        target.closest('.query-fields').querySelectorAll('input, select').forEach(field => { field.value = '' })
        refreshTrackRecords()
        return
      }
      if (action === 'record-filter') {
        openRecordFilter(target)
        return
      }
      if (action === 'media-type') {
        if (value === state.mediaType) return
        state.mediaType = value
        target.parentElement.querySelector('[aria-pressed="true"]')?.removeAttribute('aria-pressed')
        target.setAttribute('aria-pressed', 'true')
        content.querySelector('[data-media-gallery]').innerHTML = mediaGallery(value, 'business-media-gallery')
        return
      }
      if (action === 'profile-play') {
        togglePlayback()
        return
      }
      if (action === 'track-filter') {
        playback.filter = playback.filter === value ? '' : value
        playback.chart.setOption({ series: matchedFlight ? C.profileFlightLayers(matchedFlight, playback.filter) : C.profileTrackLayers(trackAnalysis, playback.filter) })
        target.parentElement.querySelectorAll('button').forEach(button => {
          button.setAttribute('aria-pressed', String(button.dataset.value === playback.filter))
        })
        return
      }
      if (action === 'task-area-tab') {
        switchTaskAreaTab(value)
        return
      }
      if (action === 'select-task-area') {
        selectTaskArea(value)
        content.querySelector('[data-action="select-task-area"][aria-pressed="true"]')?.focus({ preventScroll: true })
        return
      }
      if (action === 'select-related-area') {
        selectRelatedTaskArea(value)
        content.querySelector('[data-action="select-related-area"][aria-pressed="true"]')?.focus({ preventScroll: true })
        return
      }
      if (action === 'profile-rate') {
        if (target.hasAttribute('aria-pressed')) return
        target.parentElement.querySelector('[aria-pressed="true"]').removeAttribute('aria-pressed')
        target.setAttribute('aria-pressed', 'true')
        playback.rate = Number(value)
        return
      }
      if (action === 'page') {
        const key = target.closest('[data-pagination]').dataset.pagination
        state.pages = { ...state.pages, [key]: Number(value) }
        if (key === 'aircraft-history') {
          content.querySelector('[data-aircraft-history-table]').innerHTML = aircraftHistoryTable()
          return
        }
      } else {
        const actions = { 'map-layer': 'mapLayer', 'rel-category': 'relationCategory', 'status-dim': section === 'professional' ? 'professionalStatusDim' : 'statusDim', 'target-status': 'targetStatusDim', aggregation: 'aggregation' }
        if (!actions[action]) return
        state[actions[action]] = value
      }
      if (section) refreshSection(section, target)
      if (action === 'target-status') content.querySelector(`[data-action="target-status"][data-value="${value}"]`).focus({ preventScroll: true })
    } else if (target.hasAttribute('data-photo-index')) { state.photo = Number(target.dataset.photoIndex); renderMedia() }
    else if (target.dataset.photo) { if (target.dataset.photo !== 'current') state.photo += target.dataset.photo === 'prev' ? -1 : 1; renderMedia(); if (target.dataset.photo === 'current') { updateViewer(); dialog.showModal() } }
    else if (target.hasAttribute('data-open-photo')) { state.photo = Number(target.dataset.openPhoto); renderMedia(); updateViewer(); dialog.showModal() }
    else if (target.hasAttribute('data-close')) dialog.close()
    else if (target.hasAttribute('data-viewer-prev') || target.hasAttribute('data-viewer-next')) { state.photo += target.hasAttribute('data-viewer-prev') ? -1 : 1; renderMedia() }
  })
  root.addEventListener('input', event => {
    if (aircraftHistory?.flight && event.target === aircraftHistory.seek) {
      stopAircraftReplay()
      seekAircraftReplay(Number(event.target.value) / 1000)
      return
    }
    if (event.target === playback?.progress) {
      const time = profile.start + (profile.end - profile.start) * Number(event.target.value) / 1000
      if (playback.frame) stopPlayback()
      seekPlayback(time)
    }
  })
  root.addEventListener('submit', event => {
    const historyForm = event.target.closest('[data-aircraft-history-form]')
    if (historyForm) {
      event.preventDefault()
      const filters = Object.fromEntries(aircraftHistoryFields.map(key => [key, historyForm.querySelector(`#aircraft-history-${key}`).value]))
      filterAircraftHistory(historyForm, filters)
      return
    }
    const form = event.target.closest('[data-task-form]')
    if (!form || !taskAreaView) return
    event.preventDefault()
    const area = taskAreaView.areas.find(item => item.id === taskAreaView.selectedId)
    if (!area || area.savedAt) return
    const name = form.querySelector('[name="name"]').value.trim()
    const category = form.querySelector('[name="category"]').value
    const notes = form.querySelector('[name="notes"]').value
    if (!name || !T.categories.includes(category)) {
      content.querySelector('[data-task-notice]').textContent = '请填写区域名称并选择任务类型。'
      return
    }
    let record
    try { record = T.save(area, { name, category, notes }) } catch {
      content.querySelector('[data-task-notice]').textContent = '任务区保存失败，请检查浏览器存储后重试。'
      return
    }
    taskAreaView.areas = taskAreaView.areas.map(item => item.id === record.id ? record : item)
    taskAreaView.related = targetRelatedTaskAreas()
    if (!taskAreaView.selectedRelatedId) taskAreaView.selectedRelatedId = record.id
    const relatedCount = content.querySelector('[data-related-count]')
    if (relatedCount) relatedCount.textContent = String(taskAreaView.related.length)
    selectTaskArea(record.id, `已入库，并关联当前${typeNames[state.entity.type]}。`)
    content.querySelector('[data-action="select-task-area"][aria-pressed="true"]')?.focus({ preventScroll: true })
    renderNav(D.context(state.entity, state.days, state.month), statusContext())
  })
  root.addEventListener('change', event => {
    const { target } = event
    if (target.hasAttribute('data-fused-track')) {
      state.fusedTrackId = target.value
      renderContent()
      content.querySelector('[data-fused-track]').focus({ preventScroll: true })
      return
    }
    const trackFilter = { 'track-filter-from': 'from', 'track-filter-to': 'to' }[target.id]
    if (trackFilter) {
      state.trackFilters = { ...state.trackFilters, [trackFilter]: target.value }
      refreshTrackRecords()
      return
    }
    if (target.hasAttribute('data-status-year')) {
      const year = Number(target.value)
      if (D.statusYears.includes(year) && year !== state.statusYear) {
        state.statusYear = year
        state.trackFilters = {}
        refreshSection('status')
      }
      return
    }
    const selector = target.hasAttribute('data-days') ? '[data-days]' : target.hasAttribute('data-month') ? '[data-month]' : ''
    if (!selector) return
    if (selector === '[data-days]') {
      state.days = Number(target.value)
      state.month = ''
      const month = content.querySelector('[data-month]')
      if (month) month.value = ''
    } else {
      state.month = target.value
    }
    state.pages = {}
    refreshSection('professional')
    renderNav(D.context(state.entity, state.days, state.month), statusContext())
  })
  let dragStart
  root.querySelector('.ua-media-stage').addEventListener('pointerdown', event => { dragStart = { x: event.clientX, y: event.clientY } })
  global.addEventListener('pointerup', event => { if (!dragStart) return; const dx = event.clientX - dragStart.x, dy = event.clientY - dragStart.y; dragStart = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { state.photo += dx < 0 ? 1 : -1; renderMedia() } })
  dialog.addEventListener('keydown', event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); state.photo += event.key === 'ArrowLeft' ? -1 : 1; renderMedia() } })
  global.KnowledgeArchiveApp = { getState: () => state, getContext: () => D.context(state.entity, state.days, state.month), chartOptions, openEntity, renderContent, dispose }
  global.connectArchiveToPortal({ initialize(payload) {
    const selected = D.entity(payload.record.id) || A.entity(payload.record.id) || {
      id: payload.record.id,
      name: payload.record.name,
      model: payload.record.model,
      source: payload.record.source,
      type: payload.ontology.id,
      ontology: payload.ontology.name,
      icon: payload.ontology.icon,
    }
    history.length = 0
    state = { ...state, entity: selected, view: 'attributes', mediaType: 'image', pages: {}, photo: 0, days: 30, month: '', statusYear: D.statusYears[0], mapLayer: '', relationCategory: 'entity', targetStatusDim: 'points', trackFilters: {}, recordRules: {}, aircraftHistoryFilters: {}, fusedTrackId: '', payloadAttributes: payload.attributes || [] }
    render()
  } })
  if (global.parent === global) render()
})(window)
