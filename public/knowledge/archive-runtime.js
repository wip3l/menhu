(function (global) {
  'use strict'
  const D = global.KnowledgeArchiveData, C = global.KnowledgeArchiveCharts, E = global.echarts
  const ECHARTS_MIN_FONT_THEME = 'ew-min-font-14'
  if (E && typeof E.registerTheme === 'function') {
    E.registerTheme(ECHARTS_MIN_FONT_THEME, {
      textStyle: { fontSize: 14 },
      title: { textStyle: { fontSize: 16 }, subtextStyle: { fontSize: 14 } },
      legend: { textStyle: { fontSize: 14 } },
      tooltip: { textStyle: { fontSize: 14 } },
      categoryAxis: { axisLabel: { fontSize: 14 }, nameTextStyle: { fontSize: 14 } },
      valueAxis: { axisLabel: { fontSize: 14 }, nameTextStyle: { fontSize: 14 } },
      timeAxis: { axisLabel: { fontSize: 14 }, nameTextStyle: { fontSize: 14 } },
      logAxis: { axisLabel: { fontSize: 14 }, nameTextStyle: { fontSize: 14 } },
      visualMap: { textStyle: { fontSize: 14 } },
      dataZoom: { textStyle: { fontSize: 14 } },
      radar: { axisName: { fontSize: 14 } },
      calendar: { dayLabel: { fontSize: 14 }, monthLabel: { fontSize: 14 }, yearLabel: { fontSize: 14 } },
      geo: { label: { fontSize: 14 } },
      bar: { label: { fontSize: 14 } },
      line: { label: { fontSize: 14 } },
      pie: { label: { fontSize: 14 } },
      scatter: { label: { fontSize: 14 } },
      graph: { label: { fontSize: 14 }, edgeLabel: { fontSize: 14 } },
    })
  }
  const G = global.ArchiveArcgisBasemap
  const A = global.KnowledgeAircraft
  const F = global.KnowledgeFilterBar
  const Q = global.KnowledgeConditionFilter
  const T = global.KnowledgeTaskAreas
  const root = document.getElementById('unified-archive-prototype')
  const content = root.querySelector('.ua-content'), nav = root.querySelector('.ua-nav'), dialog = root.querySelector('dialog')
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  const typeNames = { elec_object: '电子目标', fused_elec_object: '融合电子目标', radar_object: '雷达目标', comm_object: '通信目标', comm_net: '通信网', aircraft_object: '航空器目标', airport: '机场', active_area: '任务区域', main_route: '主航线', plane: '飞机装备', radar: '雷达设备', comm: '通信设备' }
  const typeIcons = { elec_object: 'target', fused_elec_object: 'target', radar_object: 'target', comm_object: 'target', comm_net: 'graph', aircraft_object: 'plane', airport: 'airport', active_area: 'pin', main_route: 'route', plane: 'plane', radar: 'radar', comm: 'signal' }
  const professional = {
    elec_object: [['track', '航段与任务区', 'route'], ['activity-pattern', '活动规律', 'trend']],
    fused_elec_object: [
      ['fused-track', '航迹与任务区', 'route'],
      ['fused-airports', '起降机场', 'airport'],
      ['fused-activity', '活动统计', 'trend'],
      ['fused-sources', '融合来源', 'graph'],
    ],
    comm_object: [
      ['comm-track', '位置与截获时间', 'pin'],
      ['comm-reports', '目标上报', 'document'],
      ['comm-signals', '关联信号', 'signal'],
    ],
    comm_net: [
      ['comm-net-stats', '在网时长', 'donut'],
      ['comm-net-replay', '成员名单回放', 'timeline'],
      ['comm-net-history', '上报记录', 'clock'],
    ],
    aircraft_object: [
      ['aircraft-track-map', '轨迹地图', 'pin'],
      ['aircraft-callsign-routes', '呼号与航线', 'signal'],
      ['aircraft-history-patterns', '历史飞行规律', 'timeline'],
    ],
    radar_object: [
      ['radar-gis', 'GIS 定位回放', 'pin'],
      ['radar-modes', '工作模式与参数', 'wave'],
      ['radar-devices', '截获设备', 'radar'],
    ],
    airport: [
      ['airport-map', '机场态势地图', 'pin'],
      ['airport-ops', '起降规律分析', 'plane'],
      ['airport-records', '起降架次明细', 'document'],
    ],
    active_area: [
      ['area-map', '区域态势与热力', 'pin'],
      ['area-activity', '进出与轨迹形态', 'route'],
      ['area-targets', '目标构成与驻空', 'target'],
      ['area-time', '时间规律分析', 'clock'],
    ],
    main_route: [
      ['route-map', '航线态势与控制点', 'pin'],
      ['route-profile', '剖面与启用规律', 'route'],
      ['route-composition', '目标构成与起降', 'donut'],
    ],
  }
  const civilAirportViews = [['map', '航线网络', 'route'], ['flights', '起降分析', 'plane'], ['deployment', '运行构成', 'donut']]
  const targetStatus = {
    points: { label: '轨迹点', headers: ['末次采样时间（UTC）', '轨迹点数', '经度', '纬度'] },
    frequency: { label: '工作频率', headers: ['采样时间（UTC）', '波段', '工作频率'] },
    mode: { label: '工作模式', headers: ['开始时间（UTC）', '工作模式', '持续时长'] },
  }
  const commNetRecordTypes = {
    members: { label: '成员上报', headers: ['截获时间（UTC）', '成员数量', '网内目标编号', '名单变化'] },
    changes: { label: '出入网动态', headers: ['观测时间（UTC）', '变化状态', '目标编号', '当前网内人数'] },
  }
  const fusedRecordTypes = {
    points: { label: '轨迹', headers: ['结束时间（UTC）', '开始时间（UTC）', '轨迹点数', '结束经纬度'] },
    frequency: { label: '雷达频率', headers: ['采样时间（UTC）', '波段', '雷达频率'] },
    mode: { label: '雷达工作模式', headers: ['开始时间（UTC）', '雷达工作模式', '持续时长'] },
    communication: { label: '通信频率', headers: ['采样时间（UTC）', '通信频率'] },
  }
  const overview = {
    attributes: { label: '属性', count: () => attributes().length, render: properties, icon: 'M20,20H4A2,2 0 0,1 2,18V6A2,2 0 0,1 4,4H20A2,2 0 0,1 22,6V18A2,2 0 0,1 20,20M4,6V18H20V6H4M6,9H18V11H6V9M6,13H16V15H6V13Z' },
    status: { label: '状态', count: ctx => isAircraft() ? '无' : isCivilAirport() ? ctx.groups.size : ctx.days, render: ctx => isAircraft() ? '<div class="ua-empty">无</div>' : isCivilAirport() ? airportStatus(ctx) : hasRecordStatus() ? targetRecordPanel(ctx) : grid([routeStatus(ctx, true), statusBasis(ctx)]), icon: 'M3,13H5.79L10.1,4.79L11.28,13.75L14.5,9.66L17.83,13H21V15H17L14.67,12.67L9.92,18.73L8.94,11.31L7,15H3V13Z' },
    relations: { label: '关系', count: ctx => relationData(ctx).nodes.length - 1, render: relations, icon: 'M9,2V8H11V11H5C3.89,11 3,11.89 3,13V16H1V22H7V16H5V13H11V16H9V22H15V16H13V13H19V16H17V22H23V16H21V13C21,11.89 20.11,11 19,11H13V8H15V2H9Z' },
    events: { label: '事件', count: ctx => isAircraft() ? A.flights(state.entity).length : isCivilAirport() ? airportReport().rows.length : isCommNet() ? D.commNetEvents(state.entity).length : ctx.rows.length, render: ctx => isAircraft() ? panel('执飞观测记录', aircraftFlightTable('aircraft-events')) : isCivilAirport() ? airportEvents() : isCommNet() ? panel('通信网截获上报记录', commNetEventsTable()) : missionTable(ctx, 'events'), icon: 'M12 12H17V17H12V12M19 3H18V1H16V3H8V1H6V3H5C3.9 3 3 3.9 3 5V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3M19 5V7H5V5H19M5 19V9H19V19H5Z' },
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
  const commNetDocuments = [
    { id: 'DOC-CNET-01', title: '通信网档案摘要', format: 'PDF', date: '2026-10-29', size: '1.4 MB' },
    { id: 'DOC-CNET-02', title: '网内成员核验记录', format: 'DOCX', date: '2026-10-28', size: '390 KB' },
    { id: 'DOC-CNET-03', title: '成员入网时长统计表', format: 'XLSX', date: '2026-10-26', size: '214 KB' },
    { id: 'DOC-CNET-04', title: '通信网拓扑演化简报', format: 'PPTX', date: '2026-10-24', size: '3.1 MB' },
    { id: 'DOC-CNET-05', title: '成员名单上报样例', format: 'CSV', date: '2026-10-22', size: '76 KB' },
    { id: 'DOC-CNET-06', title: '通信网字段说明', format: 'TXT', date: '2026-10-20', size: '10 KB' },
  ]
  const media = { generic: [], electronic: [], 'fused-target': [], 'radar-target': [], 'communication-target': [], 'comm-net': [], aircraft: [], airport: [], area: [], route: [] }
  const mediaTypes = { image: '图片', video: '视频', audio: '音频' }
  root.querySelector('#ua-media-catalog').content.querySelectorAll('img, video, audio').forEach(element => {
    const type = element.localName === 'img' ? 'image' : element.localName
    const item = { type, src: element.getAttribute('src'), title: element.dataset.title, alt: element.getAttribute('alt'), poster: element.getAttribute('poster'), credits: element.dataset.credits, attribution: element.dataset.attribution }
    element.dataset.archives.split(' ').forEach(archive => media[archive]?.push(item))
  })
  let state = { entity: D.airports[0], view: 'attributes', mediaType: 'image', days: 30, month: '', statusYear: D.statusYears[0], aggregation: 'day', mapLayer: '', relationCategory: 'entity', statusDim: 'observation', professionalStatusDim: 'observation', targetStatusDim: 'points', trackFilters: {}, recordRules: {}, pages: {}, photo: 0, payloadAttributes: [], airportRadiusKm: 50, airportConfirmations: {}, airportTaskId: '', areaTaskId: '', areaTimeTaskId: '', routeTaskId: '' }
  const history = [], instances = new Map(), chartOptions = new Map()
  let chartCounter = 0, observer, resizeFrame = 0, playback, profile, trackAnalysis, taskAreaView, aircraftView, radarView, commView, fusedView, commNetView, airportView, areaView, routeView, matchedFlight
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
      positionRadarPopup()
      positionCommPopup()
      positionFusedPopup()
    })
  }
  if (typeof ResizeObserver === 'function') { observer = new ResizeObserver(resize); observer.observe(content) }
  global.addEventListener('resize', resize)
  document.addEventListener('fullscreenchange', resize)
  function dispose() {
    if (playback) stopPlayback()
    if (aircraftView?.frame) cancelAnimationFrame(aircraftView.frame)
    if (radarView?.frame) cancelAnimationFrame(radarView.frame)
    if (commView?.frame) cancelAnimationFrame(commView.frame)
    if (fusedView?.frame) cancelAnimationFrame(fusedView.frame)
    if (commNetView?.timer !== null && commNetView?.timer !== undefined) clearInterval(commNetView.timer)
    aircraftView = null
    radarView = null
    commView = null
    fusedView = null
    commNetView = null
    airportView = null
    areaView = null
    routeView = null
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
      const instance = E.init(element, ECHARTS_MIN_FONT_THEME, { renderer: 'canvas' })
      instance.setOption(chartOptions.get(element.dataset.chart))
      const tileLayer = element.parentElement.querySelector('[data-gis-tiles]')
      if (tileLayer) {
        renderMapTiles(instance, tileLayer)
        instance.on('georoam', () => {
          renderMapTiles(instance, tileLayer)
          if (instance === playback?.chart) positionProfilePopup()
          if (instance === radarView?.mapChart) positionRadarPopup()
          if (instance === commView?.mapChart) positionCommPopup()
          if (instance === fusedView?.mapChart) positionFusedPopup()
        })
      }
      instance.on('click', params => {
        const entity = params.data?.entityId && (D.entity(params.data.entityId) || A.entity(params.data.entityId))
        if (entity) openEntity(entity)
        if (params.data?.missionId) showMission(params.data.missionId)
        if (params.data?.aircraftFlight) showAircraftFlight(params.data.aircraftFlight)
        if (params.data?.commNetEvent) showCommNetEvent(params.data.commNetEvent)
        if (aircraftView && params.data?.aircraftFilter) applyAircraftChartFilter(params.data.aircraftFilter)
        if (radarView && Number.isInteger(params.data?.radarPointIndex)) jumpRadarPoint(params.data.radarPointIndex)
        if (radarView && params.data?.radarDeviceId) toggleRadarDeviceFocus(params.data.radarDeviceId, false)
        if (commView && Number.isInteger(params.data?.commPointIndex)) jumpCommPoint(params.data.commPointIndex, false)
        if (commView && params.data?.commSignalId) selectCommSignal(params.data.commSignalId, false)
        if (fusedView && Number.isFinite(params.data?.fusedSeekTime)) {
          stopFusedPlayback()
          fusedView.time = params.data.fusedSeekTime
          drawFusedView()
        }
        if (taskAreaView && params.data?.taskAreaId) {
          if (taskAreaView.tab === 'related') selectRelatedTaskArea(params.data.taskAreaId)
          else selectTaskArea(params.data.taskAreaId)
        }
        if (airportView && params.data?.sortieId) {
          toggleAirportHighlight(params.data.sortieId)
        }
        if (areaView && params.data?.cellId) {
          toggleAreaCell(params.data.cellId)
        }
        if (routeView && params.data?.controlId) {
          toggleRouteControl(params.data.controlId)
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
    const layout = isTarget() ? ' ua-attrs--target' : isAircraft() || isFused() || isCommNet() || state.entity.type === 'comm_object' ? ' ua-attrs--communications' : ''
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
    else if (category === 'event' && isCommNet()) D.commNetEvents(current).slice(-12).reverse().forEach(row => add(row.id, `${D.stamp(row.time).slice(5, 16)} · ${row.count} 成员`, row.change, 2, { commNetEvent: row.id }))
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
    else if (isCommNet()) {
      const dataset = D.commNetProfessionalDataset(current)
      dataset.totals.forEach((member, idx) => {
        const target = dataset.memberEntity(member.id)
        add(target?.id || `member-${member.id}`, target ? target.name : member.id, idx === 0 ? '主台成员' : '网内成员', 1, { ...(target ? { entityId: target.id } : {}), objectType: '通信目标' })
      })
      add('transmission', `${dataset.net.transmission}系统`, '传输体制', 3, { objectType: '通信系统' })
      add('topology', `${dataset.net.purpose}·${dataset.net.netType}`, '组网体制', 2, { objectType: '网络属性' })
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
        const linked = current.linkedSources || { electronic: current.sourceId }
        const sourceSpecs = [
          [linked.electronic, '电子目标'],
          [linked.radar, '雷达目标'],
          [linked.comm, '通信目标'],
          [linked.aircraft, '航空器目标'],
        ]
        for (const [id, objectType] of sourceSpecs) {
          const source = id && (D.entity(id) || A.entity(id))
          if (source) add(source.id, source.name, '来源档案', 1, { entityId: source.id, objectType })
        }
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
    if (ctx.selected.type === 'comm_net') return commNetDocuments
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
      return [node.entityId ? link(D.entity(node.entityId) || A.entity(node.entityId), node.name) : node.aircraftFlight ? aircraftFlightButton(node.aircraftFlight, node.name) : node.commNetEvent ? commNetEventButton(node.commNetEvent, node.name) : esc(node.name), esc(edge.relation), esc(node.objectType || objectType)]
    }))
    const counts = { entity: relationData(ctx).nodes.length - 1, event: isAircraft() ? aircraftRelationFlights().length : isCivilAirport() ? Math.min(airportReport().rows.length, 12) : isCommNet() ? Math.min(D.commNetEvents(state.entity).length, 12) : ctx.rows.length, document: documents(ctx).length, media: mediaItems().length }
    const tabs = `<div class="business-tabs">${[['entity', '实体'], ['event', '事件'], ['document', '文档'], ['media', '多媒体']].map(([id, label]) => btn(`${label} ${counts[id]}`, 'rel-category', id, category === id)).join('')}<div class="business-relations-actions">${fullscreen()}</div></div>`
    const views = grid([
      `<section aria-label="关系图谱"><h5>图谱</h5>${graph}</section>`,
      `<section aria-label="关系列表"><h5>列表</h5>${list}</section>`,
    ])
    return `<section class="ua-panel business-relations">${tabs}${views}</section>`
  }
  function table(headers, rows, extraClass = '') { return rows.length ? `<div class="ua-table-wrap${extraClass ? ` ${extraClass}` : ''}"><table><thead><tr>${headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty() }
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
  const recordTypesFor = () => isCommNet() ? commNetRecordTypes : isFused() ? fusedRecordTypes : targetStatus
  const activeRecordKey = samples => {
    const keys = Object.keys(samples || {})
    return keys.includes(state.targetStatusDim) ? state.targetStatusDim : keys[0]
  }
  function targetRecordPanel(ctx) {
    const types = recordTypesFor()
    const key = activeRecordKey(ctx.samples)
    state.targetStatusDim = key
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
    const { headers } = recordTypesFor()[key]
    const columns = isCommNet() ? {
      members: ['datetime-local', 'number', 'text', 'text'],
      changes: ['datetime-local', 'text', 'text', 'number'],
    }[key] : {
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
    const key = activeRecordKey(statusContext()?.samples)
    const { label } = recordTypesFor()[key]
    Q.open({ host: root, trigger, title: `过滤条件 · ${label}记录`, fields: recordFilterFields(key), initial: state.recordRules[key], icon: spriteIcon,
      onApply(rules) {
        state.recordRules = { ...state.recordRules, [key]: rules }
        trigger.dataset.filterActive = String(Boolean(rules))
        trigger.title = rules ? '筛选条件已生效' : '筛选记录'
        refreshTrackRecords()
      },
    })
  }
  function commNetStatePill(label, style = '') {
    const tone = style || (label.includes('入网') ? 'new' : label.includes('出网') ? 'missing' : '')
    return `<span class="comm-net-state${tone ? ` is-${tone}` : ''}">${esc(label)}</span>`
  }
  function commNetMemberButton(id) {
    const target = D.commTargetByNumber?.get(id)
    if (target) {
      return `<button type="button" class="comm-net-member-link" data-open-id="${esc(target.id)}" aria-label="${esc(`查看通信目标 ${id} 的档案`)}">${esc(id)}</button>`
    }
    return `<span class="comm-net-member-link is-static">${esc(id)}</span>`
  }
  function commNetFusedTargetButton(fused, { showNumber = true } = {}) {
    if (!fused) return `<span class="comm-net-unfused-tag">未融合</span>`
    const numHtml = showNumber ? `<small>${esc(fused.number)}</small>` : ''
    return `<button type="button" class="comm-net-fused-link" data-open-id="${esc(fused.id)}" title="${esc(`${fused.name}（${fused.number}）· ${fused.model}`)}" aria-label="${esc(`查看融合电子目标 ${fused.name} 的档案`)}"><span>${esc(fused.name)}</span>${numHtml}</button>`
  }
  function commNetPhysicalMemberRow(id) {
    const fused = commNetView?.dataset?.fusedMemberEntity?.(id) || D.fusedTargetForCommMember?.(id) || null
    const rightMeta = fused
      ? `<span class="comm-net-phys-num">${esc(fused.number)}</span>`
      : `<span class="comm-net-phys-num is-muted">仅通信目标</span>`
    return `<div class="comm-net-phys-row">${commNetMemberButton(id)}<span class="comm-net-fused-arrow" aria-hidden="true">→</span>${commNetFusedTargetButton(fused, { showNumber: false })}${rightMeta}</div>`
  }
  function commNetPhysicalMemberPair(id) {
    const fused = commNetView?.dataset?.fusedMemberEntity?.(id) || D.fusedTargetForCommMember?.(id) || null
    return `<span class="comm-net-fused-pair is-compact">${commNetMemberButton(id)}<span class="comm-net-fused-arrow" aria-hidden="true">→</span>${commNetFusedTargetButton(fused, { showNumber: false })}</span>`
  }
  function trackRecords(samples, key) {
    const { from, to } = state.trackFilters
    if (from && to && from > to) return '<div class="ua-empty" role="status">开始日期应早于或等于结束日期。</div>'
    const matches = Q.matcher(state.recordRules[key], recordFilterFields(key))
    const filtered = samples.filter(row => {
      const [time] = row
      const date = D.iso(time)
      return (!from || date >= from) && (!to || date <= to) && matches(row)
    }).reverse()
    const rows = isCommNet()
      ? filtered.map(([time, a, b, c]) => key === 'members'
        ? [esc(D.stamp(time)), `${esc(a)} 个`, `<div class="comm-net-pro-members comm-net-pro-members--inline">${String(b).split('；').map(commNetMemberButton).join('')}</div>`, commNetStatePill(c)]
        : [esc(D.stamp(time)), commNetStatePill(a), commNetMemberButton(b), `${esc(c)} 个`])
      : filtered.map(([time, ...values]) => [D.stamp(time), ...values].map(esc))
    const summary = `<div class="ua-context business-track-count" role="status">${rows.length === samples.length ? `共 ${rows.length} 条` : `匹配 ${rows.length} 条 / 共 ${samples.length} 条`}</div>`
    const { headers, label } = recordTypesFor()[key]
    const records = rows.length ? table(headers, rows) : `<div class="ua-empty">当前条件下没有${label}记录。</div>`
    return summary + records
  }
  function refreshTrackRecords() {
    const ctx = statusContext()
    const key = activeRecordKey(ctx?.samples)
    content.querySelector('[data-track-records]').innerHTML = trackRecords(ctx.samples[key], key)
  }
  function controlsTable(ctx) { return panel('航线控制点', table(['控制点', '类别', '经度 / 纬度', '时间（UTC）', '关联区域'], D.controls(state.entity, ctx.latest).map(c => [esc(c.name), esc(c.category), `${c.point.lon.toFixed(4)}° / ${c.point.lat.toFixed(4)}°`, esc(D.stamp(c.point.time)), link(c.related)]))) }
  function mediaItems(type) {
    const key = ({ elec_object: 'electronic', fused_elec_object: 'fused-target', radar_object: 'radar-target', comm_object: 'communication-target', comm_net: 'comm-net', aircraft_object: 'aircraft', airport: 'airport', active_area: 'area', main_route: 'route' })[state.entity.type] || 'generic'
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
  const isRadar = () => state.entity.type === 'radar_object'
  const isComm = () => state.entity.type === 'comm_object'
  const isFused = () => state.entity.type === 'fused_elec_object'
  const isCommNet = () => state.entity.type === 'comm_net'
  const hasRecordStatus = () => D.hasTargetStatus(state.entity.type) || isCommNet()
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
  const statusContext = () => isAircraft() ? null : isCivilAirport() ? A.airportCalendar(state.entity.code, state.statusYear) : hasRecordStatus() ? D.targetStatus(state.entity, state.statusYear) : D.yearContext(state.entity, state.statusYear)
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
    const days = [7, 30, 60].map(value => option(value, value === 60 ? '近60天（全量）' : `近${value}天`, state.days)).join('')
    const months = ['', '2026-10', '2026-09'].map(value => option(value, value || '滚动统计', state.month)).join('')
    const month = state.entity.type === 'airport' ? `<label>统计月份<select data-month aria-label="统计月份">${months}</select></label>` : ''
    const radiusOptions = [30, 50, 100, 120].map(value => option(value, `${value} km`, state.airportRadiusKm)).join('')
    const radius = state.entity.type === 'airport' && !isCivilAirport() ? `<label>辐射半径<select data-airport-radius aria-label="机场辐射半径">${radiusOptions}</select></label>` : ''
    return `<div class="business-period"><label>统计范围<select data-days aria-label="统计范围">${days}</select></label>${month}${radius}<span class="ua-context">截至 ${D.asOf} · UTC</span></div>`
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
    else if (isCommNet()) {
      const dataset = D.commNetProfessionalDataset(state.entity)
      commNetView = { dataset, index: dataset.defaultIndex, mode: 'logical', timer: null, topoChartId: '', topoChart: null }
      content.innerHTML = renderCommNetProfessional()
    } else if (isRadar()) {
      const dataset = D.radarProfessionalDataset(state.entity)
      radarView = {
        dataset,
        time: dataset.durationSeconds,
        showEquipment: true,
        focusDeviceId: '',
        mode: dataset.points.at(-1)?.mode || dataset.modes[0].id,
        kind: 'RF',
        follow: true,
        rate: 1,
        frame: 0,
        lastFrame: null,
        mapId: '',
        mapChart: null,
        paramChartId: '',
        paramChart: null,
        popup: null,
        currentCoord: null,
        exactIndex: dataset.points.length - 1,
        lastParamKey: '',
        devicePage: { initialized: false, code: null, pageNum: 1, pageSize: 50, total: 0 },
      }
      content.innerHTML = renderRadarProfessional()
    } else if (isComm()) {
      const dataset = D.commProfessionalDataset(state.entity)
      commView = {
        dataset,
        time: dataset.durationSeconds,
        floatTime: dataset.durationSeconds,
        selectedSignalId: dataset.signals[0].id,
        paramKindKey: dataset.parameterKinds[0].key,
        rate: 1,
        frame: 0,
        lastFrame: null,
        mapId: '',
        mapChart: null,
        timelineId: '',
        timelineChart: null,
        popup: null,
        currentCoord: null,
        exactIndex: dataset.points.length - 1,
        lastTimelineKey: '',
      }
      content.innerHTML = renderCommProfessional()
    } else if (isFused()) {
      const activityDays = state.fusedActivityDays === 7 ? 7 : 30
      const dataset = D.fusedProfessionalDataset(state.entity, state.fusedTrackId, A, activityDays)
      const saved = targetTaskAreas()
      const pending = T.recommendations(state.entity, dataset.tracks).filter(area => !saved.some(record => record.id === area.id))
      pending.sort((a, b) => b.evidence.at(-1).start - a.evidence.at(-1).start)
      const related = targetRelatedTaskAreas()
      taskAreaView = { tab: 'discover', areas: [...pending, ...saved], selectedId: pending[0]?.id || saved[0]?.id || '', related, selectedRelatedId: related[0]?.id || '' }
      fusedView = {
        dataset,
        activityDays,
        time: dataset.start,
        legFilter: '',
        behaviorFilter: '',
        rate: 50,
        frame: 0,
        lastFrame: null,
        mapId: '',
        mapChart: null,
        popup: null,
        currentCoord: null,
      }
      content.innerHTML = renderFusedProfessional()
    } else if (D.hasTargetStatus(state.entity.type)) {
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
      const dataset = A.professionalDataset(state.entity)
      aircraftView = {
        dataset,
        period: [...dataset.defaults],
        call: '',
        route: '',
        days: new Set(),
        origin: '',
        destination: '',
        manualRange: null,
        weekdayRange: null,
        visibleTracks: [],
        activeWindow: null,
        selectedFlight: null,
        progress: 0,
        rate: 1,
        frame: 0,
        lastFrame: null,
        chart: null,
        mapId: '',
      }
      content.innerHTML = renderAircraftProfessional()
    } else if (state.entity.type === 'airport' && isCivilAirport()) {
      content.innerHTML = renderAirportProfessional(ctx)
    } else if (state.entity.type === 'airport') {
      const apTasks = D.airportAnalysisTasks(state.entity)
      const resolvedApTask = state.airportTaskId === D.INTEL_REALTIME_ID
        ? null
        : (state.airportTaskId ? apTasks.find(t => t.id === state.airportTaskId) : null) || apTasks[0] || null
      const effectiveApTaskId = resolvedApTask ? resolvedApTask.id : D.INTEL_REALTIME_ID
      state.airportTaskId = effectiveApTaskId
      const confirmKey = resolvedApTask ? `${state.entity.id}::${resolvedApTask.id}` : `${state.entity.id}::realtime`
      const confirmations = loadAirportConfirmations(confirmKey)
      const dataset = D.airportProfessionalDataset(state.entity, {
        taskId: effectiveApTaskId,
        days: state.days,
        month: state.month,
        radiusKm: state.airportRadiusKm,
        confirmations,
      })
      airportView = {
        dataset,
        drawerTab: 'sectors',
        showCircle: true,
        showSorties: true,
        highlightedSortieId: '',
        visibleRouteIds: new Set(dataset.relatedRoutes.slice(0, 1).map(r => r.route.id)),
        visibleAreaIds: new Set(),
        tideGran: 'hour',
        recordFilter: 'all',
        page: 1,
      }
      content.innerHTML = renderMilitaryAirportProfessional()
    } else if (state.entity.type === 'active_area') {
      const dataset = D.areaProfessionalDataset(state.entity, {
        taskId: state.areaTaskId,
        days: state.days,
      })
      state.areaTaskId = dataset.activeTask ? dataset.activeTask.id : D.INTEL_REALTIME_ID
      const followLabel = dataset.activeTask
        ? `任务 ${dataset.activeTask.id}「${dataset.activeTask.name}」（${dataset.activeTask.timeRangeText}）`
        : `近 ${state.days} 天实时滚动统计（截至 ${D.asOf}）`
      const timeDataset = D.areaTimeProfessionalDataset(state.entity, {
        taskId: state.areaTimeTaskId,
        days: state.days,
        followRange: dataset.range,
        followRows: dataset.rows,
        followLabel,
      })
      state.areaTimeTaskId = timeDataset.activeTask ? timeDataset.activeTask.id : D.INTEL_FOLLOW_TOP_ID
      areaView = {
        dataset,
        timeDataset,
        drawerTab: 'hotspots',
        showHeatmap: true,
        showTracks: true,
        showRoutes: false,
        showAirports: true,
        selectedPatternId: '',
        selectedCellId: '',
        inOutGran: 'hour',
        rankingPage: 1,
        distGran: 'hour',
        trendGran: 'month',
        statPanelMode: 'window',
      }
      content.innerHTML = renderAreaProfessional()
    } else if (state.entity.type === 'main_route') {
      const dataset = D.routeProfessionalDataset(state.entity, { taskId: state.routeTaskId })
      state.routeTaskId = dataset.activeTask?.id || ''
      routeView = {
        dataset,
        drawerTab: 'controls',
        altitudeMode: false,
        showRawTracks: true,
        controlCategory: 'all',
        selectedControlId: '',
        featureFilter: '',
        visibleAreaIds: new Set(dataset.relatedAreas.map(a => a.id)),
        visibleAirportIds: new Set(dataset.relatedAirports.map(a => a.airport.id)),
        usageGran: 'hour',
        memberPage: 1,
      }
      content.innerHTML = renderRouteProfessional()
    } else {
      content.innerHTML = `<div class="ua-content-head">${sectionHeading(state.view)}${periodControls()}</div><div class="ua-section-body" data-section-body="professional">${renderProfessional(ctx, state.view)}</div>`
    }
    mountCharts()
    if (profile) mountPlayback()
    if (aircraftView) mountAircraftProfessional()
    if (radarView) mountRadarProfessional()
    if (commView) mountCommProfessional()
    if (fusedView) mountFusedProfessional()
    if (commNetView) mountCommNetProfessional()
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
  const commNetEventButton = (id, label = id) => `<button type="button" class="ua-link" data-comm-net-event="${esc(id)}">${esc(label)}</button>`
  function commNetEventsTable() {
    const all = [...D.commNetEvents(state.entity)].reverse()
    const { page, controls } = pagination('comm-net-events', all.length, 8)
    const rows = all.slice((page - 1) * 8, page * 8).map(row => [
      esc(D.stamp(row.time)),
      commNetEventButton(row.id),
      `${row.count} 个`,
      `<div class="comm-net-pro-members comm-net-pro-members--inline">${row.members.map(commNetMemberButton).join('')}</div>`,
      commNetStatePill(row.change),
      esc(row.transmission),
    ])
    return `<div class="comm-net-events-table">${table(['截获时间（UTC）', '记录编号', '成员数量', '网内目标编号', '名单变化', '传输系统'], rows)}</div>${controls}`
  }
  function showCommNetEvent(id) {
    const row = D.commNetEvents(state.entity).find(item => item.id === id)
    if (!row) return
    const net = D.commNetProfessionalDataset(state.entity).net
    showRecord(`通信网截获记录 · ${id}`, [
      ['记录编号', row.id],
      ['网络编号', net.number],
      ['通信网名称', state.entity.name || net.name],
      ['截获时间（UTC）', D.stamp(row.time)],
      ['通信网用途', net.purpose],
      ['通信网类型', net.netType],
      ['敌我属性', net.identity],
      ['通信语言', net.language],
      ['传输系统', net.transmission],
      ['网内成员数', `${row.count} 个`],
      ['网内目标编号', row.membersText],
      ['名单变化', row.change],
      ['数据来源', row.source],
    ])
  }
  function renderCommNetProfessional() {
    const { dataset, index, mode = 'logical' } = commNetView
    const isPhysical = mode === 'physical'
    const { net, reports, totals } = dataset
    const summaryChips = [
      ['网编号', net.number],
      ['历史观测目标数', totals.length],
      ['上报次数', reports.length],
    ].map(([label, value]) => `<span class="comm-net-pro-chip"><span>${esc(label)}</span><strong>${esc(value)}</strong></span>`).join('')
    const statsRows = totals.map(item => `<tr>
      <td>${commNetMemberButton(item.id)}</td>
      <td class="comm-net-pro-mono">${esc(item.first)}</td>
      <td class="comm-net-pro-mono">${esc(item.last)}</td>
      <td class="comm-net-pro-mono">${item.count}</td>
      <td class="comm-net-pro-mono${item.intervals ? '' : ' is-muted'}">${esc(item.durationText)}</td>
    </tr>`).join('')
    const statsSection = profileSection('comm-net-stats', `
      <p class="business-copy">持续入网时长按相邻完整名单估算，取每段首次至末次连续出现的间隔。仅出现一次显示样本不足。</p>
      <div class="ua-table-wrap"><table class="comm-net-pro-table">
        <thead><tr><th scope="col">目标编号</th><th scope="col">首次观测</th><th scope="col">最近观测</th><th scope="col">出现次数</th><th scope="col">累计持续入网时长（估算）</th></tr></thead>
        <tbody data-comm-net-stats>${statsRows}</tbody>
      </table></div>`,
    `<span class="comm-net-pro-pill" data-comm-net-summary-count>历史观测 ${totals.length} 个目标</span>`)
    const stepButtons = reports.map((report, i) => {
      const extra = i === 0 ? ' data-comm-net-first-time' : i === reports.length - 1 ? ' data-comm-net-last-time' : ''
      return `<button type="button" class="comm-net-pro-step" data-action="comm-net-step" data-value="${i}" aria-pressed="${i === index}"${extra}>${esc(report.time)}</button>`
    }).join('')
    const replaySection = profileSection('comm-net-replay', `
      <div class="comm-net-pro-replay-panel" data-comm-net-replay>
        <div class="comm-net-pro-replay-grid">
          <div class="comm-net-pro-topo-stage" data-comm-net-topo-stage>
            <div class="comm-net-pro-topo-bar">
              <span class="comm-net-pro-topo-badge" data-comm-net-topo-time>${esc(reports[index].time)}</span>
              <span class="comm-net-pro-topo-comparison" data-comm-net-comparison></span>
              <div class="comm-net-pro-mode-switch" role="group" aria-label="组网视图切换">
                <button type="button" data-action="comm-net-mode" data-value="logical" aria-pressed="${!isPhysical}">逻辑组网</button>
                <button type="button" data-action="comm-net-mode" data-value="physical" aria-pressed="${isPhysical}">物理组网</button>
              </div>
            </div>
            <div class="comm-net-pro-topo-canvas" data-comm-net-topo-canvas>${chart(isPhysical ? C.commNetPhysicalTopology(dataset, index) : C.commNetTopology(dataset, index), isPhysical ? '通信网物理组网空间拓扑，点击节点可查看融合电子目标或通信目标档案' : '通信网成员动态拓扑图，点击节点可查看通信目标档案', 330)}</div>
            <div class="comm-net-pro-topo-legend" data-comm-net-legend aria-label="拓扑状态图例">
              <span><i class="is-new" aria-hidden="true"></i>入网（新出现）</span>
              <span><i class="is-active" aria-hidden="true"></i>继续出现 / 首次观测</span>
              <span><i class="is-missing" aria-hidden="true"></i>出网（本次未观测到）</span>
              <span class="comm-net-pro-topo-tip">点击成员节点可跳转通信目标档案</span>
            </div>
          </div>
          <div class="comm-net-pro-diff-col">
            <div class="comm-net-pro-members-box">
              <h4 data-comm-net-members-title>当次成员名单</h4>
              <div class="comm-net-pro-members" data-comm-net-members></div>
            </div>
            <div class="comm-net-pro-diff-box">
              <h4>与上次对比</h4>
              <div class="ua-table-wrap"><table class="comm-net-pro-table">
                <thead><tr><th scope="col">状态</th><th scope="col" data-comm-net-diff-target-col>目标编号</th></tr></thead>
                <tbody data-comm-net-changes></tbody>
              </table></div>
            </div>
          </div>
        </div>
        <div class="comm-net-pro-controls">
          <div class="comm-net-pro-controls-bar">
            <label for="comm-net-replay-time">上报时间轴</label>
            <div class="comm-net-pro-controls-right">
              <output class="comm-net-pro-clock" data-comm-net-current-time aria-live="polite">${esc(reports[index].time)}</output>
              <button type="button" class="ua-quiet comm-net-pro-play-btn" data-action="comm-net-play" aria-pressed="false">${spriteIcon('play')}<span>自动播放</span></button>
            </div>
          </div>
          <input id="comm-net-replay-time" data-comm-net-seek type="range" min="0" max="${reports.length - 1}" step="1" value="${index}" aria-describedby="comm-net-replay-note">
          <div class="comm-net-pro-bounds" role="group" aria-label="上报时刻快捷切换">${stepButtons}</div>
          <p class="business-copy comm-net-pro-note" id="comm-net-replay-note">演示按完整名单比较。动态拓扑随上报时间轴切换，入网和出网提示时间为首次观测到该变化的上报时刻。</p>
        </div>
      </div>`,
    `<div class="business-panel-actions"><span class="comm-net-pro-pill" data-comm-net-member-count>${reports[index].members.length} 个成员</span>${fullscreen()}</div>`)
    const byTime = [...new Map(reports.map((report, i) => [report.time, { report, i }])).values()]
      .sort((a, b) => b.report.time.localeCompare(a.report.time))
    const historyRows = byTime.map(({ report, i }) => `<tr data-comm-net-report-index="${i}">
      <td class="comm-net-pro-mono">${esc(report.time)}</td>
      <td><div class="comm-net-pro-members">${report.members.map(commNetMemberButton).join('')}</div></td>
      <td><button type="button" class="ua-quiet comm-net-pro-detail-btn" data-action="comm-net-seek" data-value="${i}" aria-pressed="false">查看详情</button></td>
    </tr>`).join('')
    const historySection = profileSection('comm-net-history', `
      <p class="business-copy">按上报时间倒序，每个时刻一条记录。</p>
      <div class="ua-table-wrap"><table class="comm-net-pro-table">
        <thead><tr><th scope="col">上报时间</th><th scope="col">成员编号</th><th scope="col">操作</th></tr></thead>
        <tbody data-comm-net-history>${historyRows}</tbody>
      </table></div>
      <p class="business-copy comm-net-pro-note">首条上报仅为基线。真实数据若只提供部分名单，应显示「新出现／本次未观测到」。</p>`,
    `<span class="ua-context">共 ${reports.length} 次上报</span>`)
    return `<div class="ua-content-head comm-net-pro-head">
        <div class="comm-net-pro-head-left">
          <h3>专业视图</h3>
          <div class="comm-net-pro-summary-chips" aria-label="通信网概要">${summaryChips}</div>
        </div>
        <span class="ua-context">${esc(dataset.date)} · ${esc(dataset.timezone)} · 演示上报</span>
      </div>
      <div class="business-profile comm-net-pro-root">
        ${statsSection}${replaySection}${historySection}
      </div>`
  }
  function mountCommNetProfessional() {
    if (!commNetView) return
    const topoEl = content.querySelector('[data-comm-net-topo-stage] [data-chart]')
    if (topoEl) {
      commNetView.topoChartId = topoEl.id
      commNetView.topoChart = instances.get(topoEl.id) || null
    }
    selectCommNetReport(commNetView.index)
  }
  function setCommNetPlayState(playing) {
    const btnEl = content.querySelector('[data-action="comm-net-play"]')
    if (!btnEl) return
    btnEl.setAttribute('aria-pressed', String(playing))
    btnEl.innerHTML = `${spriteIcon(playing ? 'pause' : 'play')}<span>${playing ? '暂停播放' : '自动播放'}</span>`
  }
  function pauseCommNetPlayback() {
    if (!commNetView) return
    if (commNetView.timer !== null) {
      clearInterval(commNetView.timer)
      commNetView.timer = null
    }
    setCommNetPlayState(false)
  }
  function setCommNetMode(mode) {
    if (!commNetView) return
    const nextMode = mode === 'physical' ? 'physical' : 'logical'
    if (commNetView.mode === nextMode) return
    commNetView.mode = nextMode
    content.querySelectorAll('[data-action="comm-net-mode"]').forEach(btnEl => {
      btnEl.setAttribute('aria-pressed', String(btnEl.dataset.value === nextMode))
    })
    const canvasHost = content.querySelector('[data-comm-net-topo-canvas]')
    if (canvasHost) {
      const isPhysical = nextMode === 'physical'
      const nextOption = isPhysical
        ? C.commNetPhysicalTopology(commNetView.dataset, commNetView.index)
        : C.commNetTopology(commNetView.dataset, commNetView.index)
      const label = isPhysical
        ? '通信网物理组网空间拓扑，点击节点可查看融合电子目标或通信目标档案'
        : '通信网成员动态拓扑图，点击节点可查看通信目标档案'
      replaceCharts(canvasHost, () => chart(nextOption, label, 330))
      const topoEl = canvasHost.querySelector('[data-chart]')
      commNetView.topoChartId = topoEl?.id || ''
      commNetView.topoChart = topoEl ? instances.get(topoEl.id) || null : null
    }
    selectCommNetReport(commNetView.index)
  }
  function selectCommNetReport(index) {
    if (!commNetView) return
    const { reports, events, fusedMemberEntity } = commNetView.dataset
    const isPhysical = commNetView.mode === 'physical'
    const clamped = Math.max(0, Math.min(reports.length - 1, Number(index) || 0))
    commNetView.index = clamped
    const report = reports[clamped]
    const seek = content.querySelector('[data-comm-net-seek]')
    if (seek) {
      seek.value = String(clamped)
      seek.setAttribute('aria-valuetext', report.time)
      const ratio = reports.length > 1 ? (clamped / (reports.length - 1)) * 100 : 100
      seek.style.setProperty('--playback-progress', `${ratio.toFixed(1)}%`)
    }
    const clock = content.querySelector('[data-comm-net-current-time]')
    if (clock) clock.textContent = report.time
    const topoTime = content.querySelector('[data-comm-net-topo-time]')
    if (topoTime) topoTime.textContent = report.time
    const fusedMatchedCount = report.members.filter(id => Boolean(fusedMemberEntity?.(id))).length
    const countEl = content.querySelector('[data-comm-net-member-count]')
    if (countEl) {
      countEl.textContent = isPhysical
        ? `${report.members.length} 个成员 · 已融合 ${fusedMatchedCount}`
        : `${report.members.length} 个成员`
    }
    const membersTitleEl = content.querySelector('[data-comm-net-members-title]')
    if (membersTitleEl) {
      membersTitleEl.textContent = isPhysical ? '当次物理成员（融合匹配）' : '当次成员名单'
    }
    const membersEl = content.querySelector('[data-comm-net-members]')
    if (membersEl) {
      membersEl.classList.toggle('is-physical', isPhysical)
      membersEl.innerHTML = isPhysical
        ? report.members.map(commNetPhysicalMemberRow).join('')
        : report.members.map(commNetMemberButton).join('')
    }
    const comparisonEl = content.querySelector('[data-comm-net-comparison]')
    if (comparisonEl) {
      comparisonEl.textContent = clamped ? `与 ${reports[clamped - 1].time} 的上报名单比较` : '首次上报，作为后续对比基线。'
    }
    const diffTargetCol = content.querySelector('[data-comm-net-diff-target-col]')
    if (diffTargetCol) {
      diffTargetCol.textContent = isPhysical ? '通信成员 → 融合电子目标' : '目标编号'
    }
    const changesEl = content.querySelector('[data-comm-net-changes]')
    if (changesEl) {
      changesEl.innerHTML = events[clamped].map(item => `<tr><td>${commNetStatePill(item.state, item.style)}</td><td>${isPhysical ? commNetPhysicalMemberPair(item.id) : commNetMemberButton(item.id)}</td></tr>`).join('')
    }
    const legendEl = content.querySelector('[data-comm-net-legend]')
    if (legendEl) {
      legendEl.innerHTML = isPhysical
        ? `<span><i class="is-new" aria-hidden="true"></i>入网</span>
           <span><i class="is-active" aria-hidden="true"></i>在网</span>
           <span><i class="is-missing" aria-hidden="true"></i>出网</span>
           <span><i class="is-fused" aria-hidden="true"></i>融合电子目标</span>
           <span><i class="is-unfused" aria-hidden="true"></i>未融合通信目标</span>
           <span class="comm-net-pro-topo-tip">点击节点跳转对应档案</span>`
        : `<span><i class="is-new" aria-hidden="true"></i>入网（新出现）</span>
           <span><i class="is-active" aria-hidden="true"></i>继续出现 / 首次观测</span>
           <span><i class="is-missing" aria-hidden="true"></i>出网（本次未观测到）</span>
           <span class="comm-net-pro-topo-tip">点击成员节点可跳转通信目标档案</span>`
    }
    if (commNetView.topoChartId) {
      const nextOption = isPhysical
        ? C.commNetPhysicalTopology(commNetView.dataset, clamped)
        : C.commNetTopology(commNetView.dataset, clamped)
      chartOptions.set(commNetView.topoChartId, nextOption)
      commNetView.topoChart?.setOption({ series: nextOption.series })
      resize()
    }
    content.querySelectorAll('[data-action="comm-net-step"]').forEach(btnEl => {
      btnEl.setAttribute('aria-pressed', String(Number(btnEl.dataset.value) === clamped))
    })
    content.querySelectorAll('[data-comm-net-report-index]').forEach(row => {
      const active = Number(row.dataset.commNetReportIndex) === clamped
      row.classList.toggle('is-current-report', active)
      const detailBtn = row.querySelector('[data-action="comm-net-seek"]')
      if (detailBtn) detailBtn.setAttribute('aria-pressed', String(active))
    })
  }
  function toggleCommNetPlayback() {
    if (!commNetView) return
    if (commNetView.timer !== null) {
      pauseCommNetPlayback()
      return
    }
    const { reports } = commNetView.dataset
    if (commNetView.index >= reports.length - 1) selectCommNetReport(0)
    setCommNetPlayState(true)
    commNetView.timer = setInterval(() => {
      if (!commNetView) return
      const next = commNetView.index + 1
      if (next < reports.length) selectCommNetReport(next)
      if (next >= reports.length - 1) pauseCommNetPlayback()
    }, 1200)
  }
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
  const AIRPORT_CONFIRM_STORAGE = 'ew_kb_airport_confirmations_v1'
  function loadAirportConfirmations(airportId) {
    if (state.airportConfirmations[airportId]) return state.airportConfirmations[airportId]
    try {
      const raw = global.localStorage?.getItem(AIRPORT_CONFIRM_STORAGE)
      const parsed = raw ? JSON.parse(raw) : {}
      const map = parsed && typeof parsed === 'object' ? (parsed[airportId] || {}) : {}
      state.airportConfirmations[airportId] = map
      return map
    } catch {
      return {}
    }
  }
  function saveAirportConfirmations(airportId, map) {
    state.airportConfirmations[airportId] = map
    try {
      const raw = global.localStorage?.getItem(AIRPORT_CONFIRM_STORAGE)
      const parsed = raw ? JSON.parse(raw) : {}
      const next = parsed && typeof parsed === 'object' ? parsed : {}
      next[airportId] = map
      global.localStorage?.setItem(AIRPORT_CONFIRM_STORAGE, JSON.stringify(next))
    } catch {}
  }
  const missionButton = (id, label = id) => `<button type="button" class="ua-link" data-mission="${esc(id)}">${esc(label)}</button>`
  const GRAN_LABELS = [['hour', '按时'], ['day', '按天'], ['week', '按周'], ['month', '按月']]
  const TREND_GRAN_LABELS = [['day', '按天'], ['week', '按周'], ['month', '按月']]
  function renderGranSwitch(action, current, items = GRAN_LABELS, label = '时间粒度') {
    return `<div class="pro-gran-switch" role="group" aria-label="${esc(label)}">${items.map(([id, text]) =>
      `<button type="button" class="ua-quiet" data-action="${esc(action)}" data-value="${esc(id)}" aria-pressed="${current === id}">${esc(text)}</button>`
    ).join('')}</div>`
  }
  function renderProKpiStrip(kpis) {
    return `<dl class="pro-kpi-strip">${kpis.map(item =>
      `<div class="pro-kpi-card"><dt>${esc(item.label)}</dt><dd>${esc(item.value)}</dd><small>${esc(item.detail)}</small></div>`
    ).join('')}</dl>`
  }
  function renderPagedFooter(action, currentPage, totalCount, pageSize) {
    const pages = Math.max(1, Math.ceil(totalCount / pageSize))
    if (pages <= 1) return `<div class="pro-pager-summary">共 ${totalCount} 条</div>`
    const safe = Math.min(Math.max(1, currentPage), pages)
    return `<div class="business-pagination" data-pro-pager="${esc(action)}"><span>共 ${totalCount} 条</span><button type="button" class="ua-quiet" data-action="${esc(action)}" data-value="${safe - 1}"${safe <= 1 ? ' disabled' : ''}>上一页</button><span>${safe} / ${pages}</span><button type="button" class="ua-quiet" data-action="${esc(action)}" data-value="${safe + 1}"${safe >= pages ? ' disabled' : ''}>下一页</button></div>`
  }

  /* ==================== 机场专业视图（军用/常规机场） ==================== */
  function airportFilteredSorties() {
    if (!airportView) return []
    const list = airportView.dataset.sorties
    if (airportView.recordFilter === 'dep') return list.filter(s => s.isDep)
    if (airportView.recordFilter === 'arr') return list.filter(s => s.isArr)
    if (airportView.recordFilter === 'pending') return list.filter(s => s.hasPending)
    return list
  }
  function renderAirportDrawerBody() {
    const { dataset, drawerTab, visibleRouteIds, visibleAreaIds } = airportView
    if (drawerTab === 'routes') {
      if (!dataset.relatedRoutes.length) return '<div class="ua-empty">当前窗口暂无关联主航线。</div>'
      return `<ul class="pro-drawer-list">${dataset.relatedRoutes.map(({ route, count }) => {
        const active = visibleRouteIds.has(route.id)
        return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
          <div class="pro-drawer-item-info">
            <button type="button" class="ua-link" data-open-id="${esc(route.id)}">${esc(route.name)}</button>
            <small>${esc(route.category)} · 本场 ${count} 航次</small>
          </div>
          <button type="button" class="ua-quiet pro-drawer-toggle" data-action="ap-toggle-route" data-value="${esc(route.id)}" aria-pressed="${active}" title="${active ? '从地图隐藏' : '叠加到地图'}">${active ? '已叠加' : '+ 叠加'}</button>
        </li>`
      }).join('')}</ul>`
    }
    if (drawerTab === 'areas') {
      if (!dataset.relatedAreas.length) return '<div class="ua-empty">当前窗口暂无关联任务区域。</div>'
      return `<ul class="pro-drawer-list">${dataset.relatedAreas.map(({ area, count }) => {
        const active = visibleAreaIds.has(area.id)
        return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
          <div class="pro-drawer-item-info">
            <button type="button" class="ua-link" data-open-id="${esc(area.id)}">${esc(area.name)}</button>
            <small>${esc(area.category)} · 关联 ${count} 航次</small>
          </div>
          <button type="button" class="ua-quiet pro-drawer-toggle" data-action="ap-toggle-area" data-value="${esc(area.id)}" aria-pressed="${active}" title="${active ? '从地图隐藏' : '叠加到地图'}">${active ? '已叠加' : '+ 叠加'}</button>
        </li>`
      }).join('')}</ul>`
    }
    const renderSectors = (title, items) => `
      <div class="pro-sector-block">
        <h5>${title}</h5>
        ${items.length ? `<ul class="pro-sector-list">${items.slice(0, 4).map(sec =>
          `<li><span>${esc(sec.name)} <small>${esc(sec.range)}</small></span><strong>${sec.count} 架次</strong></li>`
        ).join('')}</ul>` : '<p class="ua-context">暂无样本</p>'}
      </div>`
    return `<div class="pro-sector-summary">
      <div class="pro-rule-note">当前辐射判定口径：<strong>${dataset.radiusKm} km</strong>。航迹首/末点落入多座机场重叠区时标记为「待人工确认」，确认前暂不计入本场起降统计。</div>
      ${renderSectors('离场主方向（按起飞段航向）', dataset.depSectors)}
      ${renderSectors('进场主方向（按降落段航向）', dataset.arrSectors)}
    </div>`
  }
  function renderAirportMapStage() {
    const { dataset, showCircle, showSorties, highlightedSortieId, visibleRouteIds, visibleAreaIds } = airportView
    const highlighted = highlightedSortieId ? dataset.sorties.find(s => s.id === highlightedSortieId) : null
    const mapOpt = C.airportSituationMap(dataset, { showCircle, showSorties, highlightedSortieId, visibleRouteIds, visibleAreaIds })
    const overlay = `<div class="pro-map-toolbar">
      <button type="button" class="ua-quiet pro-map-pill" data-action="ap-toggle-circle" aria-pressed="${showCircle}">辐射判定圈 (${dataset.radiusKm}km)</button>
      <button type="button" class="ua-quiet pro-map-pill" data-action="ap-toggle-sorties" aria-pressed="${showSorties}">进离场航迹</button>
      ${highlighted ? `<button type="button" class="ua-quiet pro-map-pill is-warn" data-action="ap-clear-highlight">取消定位：${esc(highlighted.id)} ×</button>` : ''}
    </div>`
    return chart(mapOpt, `${dataset.airport.name}辐射判定圈、进离场航迹与关联航线地图`, 420, { attributionBelow: true, overlay })
  }
  function renderAirportOpsBody() {
    const { dataset, tideGran } = airportView
    const tideNote = { hour: '按 00–23 时（UTC）统计起飞与降落潮汐分布', day: '按自然日统计窗口内起降架次变化', week: '按自然周聚合起降架次趋势', month: '按自然月聚合起降架次趋势' }[tideGran]
    const tidePanel = `<div class="pro-subcard">
      <div class="pro-subhead">
        <div><h4>起降架次潮汐与趋势</h4><span class="ua-context">${tideNote} · 待确认架次暂不计入</span></div>
        ${renderGranSwitch('ap-tide-gran', tideGran, GRAN_LABELS, '起降潮汐时间粒度')}
      </div>
      <div data-ap-tide-chart>${chart(C.airportTideChart(dataset, tideGran), '机场起降架次潮汐与趋势图', 286)}</div>
    </div>`
    const modelDonut = `<div class="pro-subcard">
      <div class="pro-subhead"><div><h4>起降机型构成</h4><span class="ua-context">来源：qbcl elec_object · 仅统计已确认起降架次，不代表长期驻场编制</span></div></div>
      ${chart(C.donut(dataset.modelCounts, '架次'), '机场已确认起降机型构成图', 260)}
    </div>`
    const peerRows = dataset.peerStats.map(p => [
      link(p.airport), esc(p.bearingText), `${p.total} 架次`, `${p.departures} / ${p.arrivals}`, esc(p.routesText),
    ])
    const peerTable = `<div class="pro-subcard">
      <div class="pro-subhead"><div><h4>通达对端机场统计</h4><span class="ua-context">基于已确认起降航次端点汇总（起飞 / 降落）</span></div></div>
      ${peerRows.length ? table(['对端机场', '方位', '往来架次', '离场 / 进场', '关联主航线'], peerRows, 'pro-wide-table') : '<div class="ua-empty">当前窗口暂无已确认对端往来记录。</div>'}
    </div>`
    return `${tidePanel}<div class="pro-grid-2">${modelDonut}${peerTable}</div>`
  }
  function renderAirportRecordsBody() {
    const { dataset, recordFilter, highlightedSortieId, page } = airportView
    const filtered = airportFilteredSorties()
    const pageSize = 10
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
    const safePage = Math.min(Math.max(1, page), pages)
    airportView.page = safePage
    const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize)
    const depTotal = dataset.sorties.filter(s => s.isDep).length
    const arrTotal = dataset.sorties.filter(s => s.isArr).length
    const toolbar = `<div class="pro-records-toolbar">
      <div class="pro-gran-switch" role="group" aria-label="起降架次筛选">
        <button type="button" class="ua-quiet" data-action="ap-record-filter" data-value="all" aria-pressed="${recordFilter === 'all'}">全部 (${dataset.sorties.length})</button>
        <button type="button" class="ua-quiet" data-action="ap-record-filter" data-value="dep" aria-pressed="${recordFilter === 'dep'}">起飞离场 (${depTotal})</button>
        <button type="button" class="ua-quiet" data-action="ap-record-filter" data-value="arr" aria-pressed="${recordFilter === 'arr'}">进场降落 (${arrTotal})</button>
        <button type="button" class="ua-quiet${dataset.pendingCount > 0 ? ' is-warn-tab' : ''}" data-action="ap-record-filter" data-value="pending" aria-pressed="${recordFilter === 'pending'}">待人工确认 (${dataset.pendingCount})</button>
      </div>
      <div class="pro-records-actions">
        ${dataset.pendingCount > 0 ? '<button type="button" class="ua-quiet pro-btn-warn" data-action="ap-batch-confirm">按最近机场批量确认</button>' : ''}
        ${dataset.manualConfirmedCount > 0 ? '<button type="button" class="ua-quiet" data-action="ap-reset-confirm">重置人工确认</button>' : ''}
      </div>
    </div>`
    const renderAirportCell = (isPending, evalObj, resolvedName, sortieId) => {
      if (isPending) {
        const brief = evalObj.candidates.slice(0, 2).map(c => `${c.name.replace(/空军基地|训练机场|保障机场|备降机场/g, '')}(${c.distKm}km)`).join(' / ')
        return `<button type="button" class="pro-conflict-btn" data-action="ap-open-confirm" data-value="${esc(sortieId)}"><span class="pro-status-pill is-warn">待确认</span><span>${esc(brief)}</span></button>`
      }
      return esc(resolvedName || '—')
    }
    const rowsHtml = slice.length
      ? `<div class="ua-table-wrap pro-wide-table"><table><thead><tr>${['航迹编号', '目标名称', '机型', '起降类型', '起降时间（UTC）', '起飞机场', '降落机场', '首末点经纬度', '判定状态', '操作'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${slice.map(s => {
        const isHl = highlightedSortieId === s.id
        const statusBadge = s.hasPending
          ? '<span class="pro-status-pill is-warn">待人工确认</span>'
          : s.isManuallyConfirmed
            ? '<span class="pro-status-pill is-ok">人工已确认</span>'
            : '<span class="pro-status-pill is-auto">自动匹配</span>'
        const coordCell = `${s.startCoord[0].toFixed(2)}°,${s.startCoord[1].toFixed(2)}° → ${s.endCoord[0].toFixed(2)}°,${s.endCoord[1].toFixed(2)}°`
        const timeCell = `${D.stamp(s.takeoffTime).slice(5, 16)} ~ ${D.stamp(s.landingTime).slice(11, 16)}`
        return `<tr class="${isHl ? 'is-highlighted-row' : ''}${s.hasPending ? ' is-pending-row' : ''}">
          <td>${missionButton(s.id)}</td>
          <td>${link({ id: s.targetId, name: s.targetName })}</td>
          <td>${esc(s.model)}</td>
          <td>${esc(s.role)}</td>
          <td class="pro-mono">${esc(timeCell)}</td>
          <td>${renderAirportCell(s.depPending, s.depEval, s.resolvedTakeoffName, s.id)}</td>
          <td>${renderAirportCell(s.arrPending, s.arrEval, s.resolvedLandingName, s.id)}</td>
          <td class="pro-mono">${esc(coordCell)}</td>
          <td>${statusBadge}</td>
          <td class="pro-row-ops">
            <button type="button" class="ua-link" data-action="ap-focus-sortie" data-value="${esc(s.id)}">${isHl ? '取消定位' : '定位航迹'}</button>
            <button type="button" class="ua-link${s.hasPending ? ' is-warn-link' : ''}" data-action="ap-open-confirm" data-value="${esc(s.id)}">${s.hasPending ? '手工确认' : '修改'}</button>
          </td>
        </tr>`
      }).join('')}</tbody></table></div>${renderPagedFooter('ap-record-page', safePage, filtered.length, pageSize)}`
      : '<div class="ua-empty">当前筛选条件下暂无起降架次记录。</div>'
    return `${toolbar}${rowsHtml}`
  }
  function renderAirportTaskControls(dataset) {
    const tasks = dataset.tasks || []
    const activeTask = dataset.activeTask
    const selectedVal = activeTask ? activeTask.id : D.INTEL_REALTIME_ID
    const taskOpts = tasks.map(task => {
      const prefix = task.isLatest ? '[最新] ' : ''
      return `<option value="${esc(task.id)}"${selectedVal === task.id ? ' selected' : ''}>${esc(prefix + task.name)}</option>`
    }).join('')
    const selectBody = tasks.length
      ? `<optgroup label="关联起降分析任务">${taskOpts}</optgroup><optgroup label="实时监测"><option value="${esc(D.INTEL_REALTIME_ID)}"${selectedVal === D.INTEL_REALTIME_ID ? ' selected' : ''}>实时滚动统计（自定义口径）</option></optgroup>`
      : `<option value="${esc(D.INTEL_REALTIME_ID)}" selected>实时滚动统计（自定义口径）</option>`
    const sourceLink = activeTask?.sourceUrl
      ? `<a class="ua-quiet rt-task-source-link" href="${esc(activeTask.sourceUrl)}" target="_blank" rel="noopener noreferrer" title="在情报综合与分析系统中查看「${esc(activeTask.name)}」起降分析结果">查看源分析任务 ↗</a>`
      : ''
    return `<div class="rt-task-controls">
      <label class="rt-task-picker is-ap">
        <span>分析口径</span>
        <select data-airport-task aria-label="切换起降分析口径或关联任务">${selectBody}</select>
      </label>
      ${sourceLink}
    </div>`
  }
  function renderAirportTaskMetaStrip(dataset) {
    const task = dataset.activeTask
    if (!task) {
      return `<div class="ap-realtime-bar" aria-label="实时滚动统计口径">${periodControls()}</div>`
    }
    const filterChips = (task.objectFilters || []).map(chip =>
      `<span class="rt-meta-chip${chip.tone === 'muted' ? ' is-muted' : ''}" title="${esc(chip.label)}：${esc(chip.value)}"><em>${esc(chip.label)}：</em>${esc(chip.value)}</span>`
    ).join('')
    return `<div class="rt-task-meta-strip is-ap" aria-label="当前起降分析任务参数口径">
      <div class="rt-meta-item">
        <span>时间范围</span>
        <strong class="pro-mono">${esc(task.timeRangeText)}</strong>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>对象筛选</span>
        <div class="rt-meta-chips">${filterChips}</div>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>纳入基地</span>
        <strong title="${esc(task.baseScopeTitle)}">${esc(task.baseScopeText)}</strong>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>辐射半径</span>
        <strong class="pro-mono">${esc(task.radiusKm)} km</strong>
      </div>
      <span class="rt-meta-tail pro-mono" title="来源任务编号与最近分析时间">${esc(task.id)} · 分析于 ${esc(task.lastRunAt)}</span>
    </div>`
  }
  function renderMilitaryAirportProfessional() {
    const { dataset, drawerTab } = airportView
    const activeTask = dataset.activeTask
    const sourceBadge = activeTask ? `任务 ${esc(activeTask.id)} · 辐射半径 ${dataset.radiusKm} km` : `实时滚动统计 · 辐射半径 ${dataset.radiusKm} km`
    const mapSection = profileSection('airport-map', `
      <div class="pro-workbench">
        <div class="pro-map-col" data-ap-map-stage>${renderAirportMapStage()}</div>
        <aside class="pro-drawer" aria-label="机场态势叠加面板">
          <div class="business-tabs pro-drawer-tabs" role="tablist">
            <button type="button" class="ua-quiet" data-action="ap-drawer-tab" data-value="sectors" role="tab" aria-pressed="${drawerTab === 'sectors'}">进离场扇区</button>
            <button type="button" class="ua-quiet" data-action="ap-drawer-tab" data-value="routes" role="tab" aria-pressed="${drawerTab === 'routes'}">关联航线 (${dataset.relatedRoutes.length})</button>
            <button type="button" class="ua-quiet" data-action="ap-drawer-tab" data-value="areas" role="tab" aria-pressed="${drawerTab === 'areas'}">关联区域 (${dataset.relatedAreas.length})</button>
          </div>
          <div class="pro-drawer-body" data-ap-drawer-body>${renderAirportDrawerBody()}</div>
        </aside>
      </div>`,
      `<div class="business-panel-actions"><span class="ua-context">${sourceBadge}</span>${fullscreen()}</div>`)
    const opsSection = profileSection('airport-ops', `<div data-ap-ops-body>${renderAirportOpsBody()}</div>`,
      `<span class="ua-context">${activeTask ? `按任务「${esc(activeTask.name)}」已确认起降架次聚合` : '仅统计已确认起降航次 · 按辐射半径与人工确认结果实时聚合'}</span>`)
    const recordsSection = profileSection('airport-records', `<div data-ap-records-body>${renderAirportRecordsBody()}</div>`,
      `<span class="ua-context" data-ap-records-meta>${dataset.pendingCount ? `${dataset.pendingCount} 架次落入多机场辐射重叠区，待人工确认` : (activeTask ? `任务 ${esc(activeTask.id)} 全部起降架次已确认` : '当前窗口全部起降架次已确认')}</span>`)
    return `<div class="ua-content-head ap-pro-head">
        <div class="pro-head-title">
          <h3>专业视图</h3>
          <span class="rt-task-count-pill is-ap">${dataset.tasks.length ? `关联 ${dataset.tasks.length} 项起降任务` : '实时滚动统计'}</span>
        </div>
        ${renderAirportTaskControls(dataset)}
      </div>
      <div class="business-profile ap-pro-root" data-section-body="professional">
        ${renderAirportTaskMetaStrip(dataset)}
        <div data-ap-kpi-strip>${renderProKpiStrip(dataset.kpis)}</div>
        ${mapSection}${opsSection}${recordsSection}
      </div>`
  }
  function refreshAirportMapOnly() {
    if (!airportView) return
    const stage = content.querySelector('[data-ap-map-stage]')
    if (stage) replaceCharts(stage, () => renderAirportMapStage())
    const drawer = content.querySelector('[data-ap-drawer-body]')
    if (drawer) drawer.innerHTML = renderAirportDrawerBody()
  }
  function refreshAirportAfterConfirm() {
    if (!airportView) return
    const confirmKey = airportView.dataset.confirmScopeKey || state.entity.id
    const confirmations = loadAirportConfirmations(confirmKey)
    airportView.dataset = D.airportProfessionalDataset(state.entity, {
      taskId: state.airportTaskId,
      days: state.days,
      month: state.month,
      radiusKm: state.airportRadiusKm,
      confirmations,
    })
    const kpiHost = content.querySelector('[data-ap-kpi-strip]')
    if (kpiHost) kpiHost.innerHTML = renderProKpiStrip(airportView.dataset.kpis)
    refreshAirportMapOnly()
    const opsHost = content.querySelector('[data-ap-ops-body]')
    if (opsHost) replaceCharts(opsHost, () => renderAirportOpsBody())
    const recHost = content.querySelector('[data-ap-records-body]')
    if (recHost) recHost.innerHTML = renderAirportRecordsBody()
    const metaHost = content.querySelector('[data-ap-records-meta]')
    const activeTask = airportView.dataset.activeTask
    if (metaHost) metaHost.textContent = airportView.dataset.pendingCount ? `${airportView.dataset.pendingCount} 架次落入多机场辐射重叠区，待人工确认` : (activeTask ? `任务 ${activeTask.id} 全部起降架次已确认` : '当前窗口全部起降架次已确认')
  }
  function toggleAirportHighlight(sortieId, scrollToMap = false) {
    if (!airportView) return
    airportView.highlightedSortieId = airportView.highlightedSortieId === sortieId ? '' : sortieId
    refreshAirportMapOnly()
    const recHost = content.querySelector('[data-ap-records-body]')
    if (recHost) recHost.innerHTML = renderAirportRecordsBody()
    if (scrollToMap && airportView.highlightedSortieId) {
      content.querySelector('[data-ap-map-stage]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }
  function openAirportConfirmDialog(sortieId) {
    if (!airportView) return
    const sortie = airportView.dataset.sorties.find(s => s.id === sortieId)
    if (!sortie) return
    const renderChoiceGroup = (name, title, evalObj, currentId) => {
      const candidates = evalObj.candidates.length ? evalObj.candidates : D.airports.filter(a => !a.iata).slice(0, 4).map(a => ({ id: a.id, name: a.name, distKm: '—' }))
      const selected = currentId || candidates[0]?.id || D.UNKNOWN_AIRPORT_LABEL
      return `<fieldset class="pro-confirm-group">
        <legend>${esc(title)}${evalObj.needsManual ? ` <small class="is-warn">落入 ${candidates.length} 座机场辐射重叠区，请人工确认</small>` : ''}</legend>
        ${candidates.map(c => `<label class="pro-radio-row"><input type="radio" name="${name}" value="${esc(c.id)}"${selected === c.id ? ' checked' : ''}><span>${esc(c.name)}</span><small class="pro-mono">距端点 ${c.distKm} km</small></label>`).join('')}
        <label class="pro-radio-row is-muted"><input type="radio" name="${name}" value="${esc(D.UNKNOWN_AIRPORT_LABEL)}"${selected === D.UNKNOWN_AIRPORT_LABEL ? ' checked' : ''}><span>${esc(D.UNKNOWN_AIRPORT_LABEL)}</span><small>不计入基地起降统计</small></label>
      </fieldset>`
    }
    const dlg = document.createElement('dialog')
    dlg.className = 'business-record-dialog pro-confirm-dialog'
    dlg.innerHTML = `<div class="ua-panel-head"><h4>起降机场手工确认 · ${esc(sortie.id)}</h4><button type="button" class="ua-quiet" data-confirm-close>关闭</button></div>
      <form class="pro-confirm-form" data-ap-confirm-form>
        <p class="ua-context">${esc(sortie.targetName)}（${esc(sortie.model)}） · ${esc(D.stamp(sortie.takeoffTime))} ~ ${esc(D.stamp(sortie.landingTime).slice(11))}</p>
        ${renderChoiceGroup('takeoffId', '起飞机场', sortie.depEval, sortie.resolvedTakeoffId)}
        ${renderChoiceGroup('landingId', '降落机场', sortie.arrEval, sortie.resolvedLandingId)}
        <label class="pro-confirm-note"><span>备注（选填）</span><input name="note" maxlength="100" value="${esc(sortie.manualNote)}" placeholder="例如：结合雷达进近方向确认"></label>
        <div class="pro-confirm-foot">
          <button type="button" class="ua-link" data-confirm-locate>在地图定位该航迹</button>
          <div>
            <button type="button" class="ua-quiet" data-confirm-close>取消</button>
            <button type="submit" class="ua-quiet pro-btn-primary">确认保存</button>
          </div>
        </div>
      </form>`
    root.append(dlg)
    dlg.querySelectorAll('[data-confirm-close]').forEach(b => b.addEventListener('click', () => dlg.close()))
    dlg.querySelector('[data-confirm-locate]').addEventListener('click', () => {
      dlg.close()
      airportView.highlightedSortieId = sortie.id
      refreshAirportMapOnly()
      content.querySelector('[data-ap-map-stage]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
    dlg.querySelector('[data-ap-confirm-form]').addEventListener('submit', ev => {
      ev.preventDefault()
      const takeoffId = dlg.querySelector('input[name="takeoffId"]:checked')?.value || sortie.resolvedTakeoffId
      const landingId = dlg.querySelector('input[name="landingId"]:checked')?.value || sortie.resolvedLandingId
      const note = dlg.querySelector('input[name="note"]')?.value?.trim() || ''
      const confirmKey = airportView.dataset.confirmScopeKey || state.entity.id
      const current = { ...loadAirportConfirmations(confirmKey) }
      current[sortie.id] = { takeoffId, landingId, note }
      saveAirportConfirmations(confirmKey, current)
      dlg.close()
      refreshAirportAfterConfirm()
    })
    dlg.addEventListener('close', () => dlg.remove(), { once: true })
    dlg.showModal()
  }

  /* ==================== 任务区域专业视图 ==================== */
  function renderAreaMapStage() {
    const { dataset, showHeatmap, showTracks, showRoutes, showAirports, selectedPatternId, selectedCellId } = areaView
    const mapOpt = C.areaSituationMap(dataset, { showHeatmap, showTracks, showRoutes, showAirports, selectedPatternId, selectedCellId })
    const activePattern = selectedPatternId ? dataset.patterns.find(p => p.id === selectedPatternId) : null
    const overlay = `<div class="pro-map-toolbar">
      <button type="button" class="ua-quiet pro-map-pill" data-action="area-layer" data-value="showHeatmap" aria-pressed="${showHeatmap}">空间热力</button>
      <button type="button" class="ua-quiet pro-map-pill" data-action="area-layer" data-value="showTracks" aria-pressed="${showTracks}">典型轨迹</button>
      <button type="button" class="ua-quiet pro-map-pill" data-action="area-layer" data-value="showRoutes" aria-pressed="${showRoutes}">关联航线</button>
      <button type="button" class="ua-quiet pro-map-pill" data-action="area-layer" data-value="showAirports" aria-pressed="${showAirports}">关联机场</button>
      ${activePattern ? `<button type="button" class="ua-quiet pro-map-pill is-warn" data-action="area-clear-filter">形态筛选：${esc(activePattern.kind)} ×</button>` : ''}
      ${selectedCellId ? `<button type="button" class="ua-quiet pro-map-pill is-warn" data-action="area-clear-cell">取消栅格定位 ×</button>` : ''}
    </div>`
    return chart(mapOpt, `${dataset.area.name}边界、热力密度与典型轨迹地图`, 410, { attributionBelow: true, overlay })
  }
  function renderAreaDrawerBody() {
    const { dataset, drawerTab, selectedCellId } = areaView
    if (drawerTab === 'relations') {
      const routesHtml = dataset.relatedRoutes.length
        ? `<div class="pro-sector-block"><h5>穿过本区域的关联主航线 (${dataset.relatedRoutes.length})</h5><ul class="pro-drawer-list">${dataset.relatedRoutes.map(({ route, count }) =>
          `<li class="pro-drawer-item"><div class="pro-drawer-item-info"><button type="button" class="ua-link" data-open-id="${esc(route.id)}">${esc(route.name)}</button><small>${esc(route.category)} · ${count} 航次</small></div></li>`
        ).join('')}</ul></div>`
        : '<p class="ua-context">暂无穿过该区域的主航线。</p>'
      const airportsHtml = dataset.relatedAirports.length
        ? `<div class="pro-sector-block"><h5>关联起降机场 (${dataset.relatedAirports.length})</h5><ul class="pro-drawer-list">${dataset.relatedAirports.map(({ airport, count }) =>
          `<li class="pro-drawer-item"><div class="pro-drawer-item-info"><button type="button" class="ua-link" data-open-id="${esc(airport.id)}">${esc(airport.name)}</button><small>已确认往来 ${count} 航次</small></div></li>`
        ).join('')}</ul></div>`
        : '<p class="ua-context">暂无已确认起降机场关联。</p>'
      return `<div class="pro-sector-summary">${routesHtml}${airportsHtml}</div>`
    }
    if (!dataset.heat.topCells.length) return '<div class="ua-empty">当前窗口暂无区域内轨迹采样点。</div>'
    return `<div class="pro-sector-summary">
      <p class="ua-context">按经纬度栅格统计区域内轨迹采样密度，点击行可在地图定位高密栅格。</p>
      <ul class="pro-drawer-list">${dataset.heat.topCells.map(cell => {
        const active = selectedCellId === cell.id
        return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
          <button type="button" class="pro-drawer-row-btn" data-action="area-select-cell" data-value="${esc(cell.id)}" aria-pressed="${active}">
            <strong>${esc(cell.sector)}</strong>
            <small class="pro-mono">${esc(cell.coordText)} · ${cell.value} 点 · ${esc(cell.dominantModel.split(' ')[0])}</small>
          </button>
        </li>`
      }).join('')}</ul>
    </div>`
  }
  function renderAreaPatternsTable() {
    const { dataset, selectedPatternId } = areaView
    if (!dataset.patterns.length) return '<div class="ua-empty">当前窗口暂无可归类的区域内轨迹形态。</div>'
    return `<div class="ua-table-wrap pro-wide-table"><table><thead><tr><th>轨迹形态</th><th>航次</th><th>占比</th><th>均转弯</th><th>半径</th><th>平均留空</th></tr></thead><tbody>${dataset.patterns.map(p => {
      const active = selectedPatternId === p.id
      return `<tr class="${active ? 'is-highlighted-row' : ''}">
        <td><button type="button" class="pro-pattern-btn" data-action="area-select-pattern" data-value="${esc(p.id)}" aria-pressed="${active}"><i style="background:${p.color}" aria-hidden="true"></i>${esc(p.kind)}</button></td>
        <td class="pro-mono">${p.count} 次</td>
        <td class="pro-mono">${p.sharePct}%</td>
        <td class="pro-mono">${p.avgTurns} 次</td>
        <td class="pro-mono">${p.avgRadiusKm} km</td>
        <td class="pro-mono">${p.avgDurationMin} 分钟</td>
      </tr>`
    }).join('')}</tbody></table></div>`
  }
  function renderAreaRankingBody() {
    const { dataset, rankingPage } = areaView
    const pageSize = 8
    const pages = Math.max(1, Math.ceil(dataset.ranking.length / pageSize))
    const safePage = Math.min(Math.max(1, rankingPage), pages)
    areaView.rankingPage = safePage
    const slice = dataset.ranking.slice((safePage - 1) * pageSize, safePage * pageSize)
    if (!slice.length) return '<div class="ua-empty">当前窗口暂无区域内电子目标驻空记录。</div>'
    const rows = slice.map(item => [
      String(item.rank),
      link(item.target),
      esc(item.target.model || '未识别'),
      esc(D.stamp(item.firstSeen)),
      `${item.totalMinutes} 分钟`,
      `${item.maxMinutes} 分钟`,
      `${item.count} 次`,
      `${item.sharePct}%`,
    ])
    return table(['排名', '目标名称', '机型', '首次进入时间（UTC）', '累计驻空时长', '单次最长驻空', '观测次数', '驻空占比'], rows, 'pro-wide-table') +
      renderPagedFooter('area-ranking-page', safePage, dataset.ranking.length, pageSize)
  }
  function renderAreaTaskControls(dataset) {
    const tasks = dataset.tasks || []
    const activeTask = dataset.activeTask
    const selectedVal = activeTask ? activeTask.id : D.INTEL_REALTIME_ID
    const taskOpts = tasks.map(task => {
      const prefix = task.isLatest ? '[最新] ' : ''
      return `<option value="${esc(task.id)}"${selectedVal === task.id ? ' selected' : ''}>${esc(prefix + task.name)}</option>`
    }).join('')
    const selectBody = tasks.length
      ? `<optgroup label="关联区域活动分析任务">${taskOpts}</optgroup><optgroup label="实时监测"><option value="${esc(D.INTEL_REALTIME_ID)}"${selectedVal === D.INTEL_REALTIME_ID ? ' selected' : ''}>实时滚动统计（自定义口径）</option></optgroup>`
      : `<option value="${esc(D.INTEL_REALTIME_ID)}" selected>实时滚动统计（自定义口径）</option>`
    const sourceLink = activeTask?.sourceUrl
      ? `<a class="ua-quiet rt-task-source-link" href="${esc(activeTask.sourceUrl)}" target="_blank" rel="noopener noreferrer" title="在情报综合与分析系统中查看「${esc(activeTask.name)}」分析结果">查看源分析任务 ↗</a>`
      : ''
    return `<div class="rt-task-controls">
      <label class="rt-task-picker is-area">
        <span>分析口径</span>
        <select data-area-task aria-label="切换区域活动分析口径或关联任务">${selectBody}</select>
      </label>
      ${sourceLink}
    </div>`
  }
  function renderAreaTimeTaskControls(timeDataset) {
    const tasks = timeDataset.tasks || []
    const activeTask = timeDataset.activeTask
    const selectedVal = activeTask ? activeTask.id : D.INTEL_FOLLOW_TOP_ID
    const taskOpts = tasks.map(task => {
      const prefix = task.isLatest ? '[最新] ' : ''
      return `<option value="${esc(task.id)}"${selectedVal === task.id ? ' selected' : ''}>${esc(prefix + task.name)}</option>`
    }).join('')
    const selectBody = tasks.length
      ? `<optgroup label="关联时间规律分析任务">${taskOpts}</optgroup><optgroup label="联动口径"><option value="${esc(D.INTEL_FOLLOW_TOP_ID)}"${selectedVal === D.INTEL_FOLLOW_TOP_ID ? ' selected' : ''}>跟随顶部区域口径（同步统计）</option></optgroup>`
      : `<option value="${esc(D.INTEL_FOLLOW_TOP_ID)}" selected>跟随顶部区域口径（同步统计）</option>`
    const sourceLink = activeTask?.sourceUrl
      ? `<a class="ua-quiet rt-task-source-link" href="${esc(activeTask.sourceUrl)}" target="_blank" rel="noopener noreferrer" title="在情报综合与分析系统中查看「${esc(activeTask.name)}」时间规律分析结果">查看源分析任务 ↗</a>`
      : ''
    return `<div class="rt-task-controls area-time-controls" data-area-time-controls>
      <label class="rt-task-picker is-time">
        <span>时间规律任务</span>
        <select data-area-time-task aria-label="切换时间规律分析任务或跟随顶部口径">${selectBody}</select>
      </label>
      ${sourceLink}
    </div>`
  }
  function renderAreaTaskMetaStrip(mode, activeTask, followLabel = '') {
    if (!activeTask) {
      if (mode === 'time') {
        return `<div class="area-time-follow-note" role="status">当前与顶部区域口径同步统计：<strong>${esc(followLabel)}</strong></div>`
      }
      return `<div class="ap-realtime-bar" aria-label="实时滚动统计口径">${periodControls()}</div>`
    }
    const filterChips = (activeTask.objectFilters || []).map(chip =>
      `<span class="rt-meta-chip${chip.tone === 'muted' ? ' is-muted' : ''}" title="${esc(chip.label)}：${esc(chip.value)}"><em>${esc(chip.label)}：</em>${esc(chip.value)}</span>`
    ).join('')
    const scopeTag = activeTask.scopeBadge
      ? `<span class="area-scope-badge${activeTask.scopeBadge.includes('全战区') ? ' is-global' : ''}">${esc(activeTask.scopeBadge)}</span>`
      : ''
    return `<div class="rt-task-meta-strip ${mode === 'time' ? 'is-time' : 'is-area'}" aria-label="当前分析任务参数口径">
      <div class="rt-meta-item">
        <span>时间范围</span>
        <strong class="pro-mono">${esc(activeTask.timeRangeText)}</strong>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>对象筛选</span>
        <div class="rt-meta-chips">${filterChips}</div>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>分析区域</span>
        <strong title="${esc(activeTask.areaTitle)}">${esc(activeTask.areaText)}</strong>
        ${scopeTag}
      </div>
      <span class="rt-meta-tail pro-mono" title="来源任务编号与最近分析时间">${esc(activeTask.id)} · 分析于 ${esc(activeTask.lastRunAt)}</span>
    </div>`
  }
  function renderAreaTimeStatCard() {
    const { timeDataset, statPanelMode } = areaView
    const isWindow = statPanelMode !== 'duration'
    const rowsHtml = timeDataset.timeWindows.map(w => [
      `<span class="pro-mono">${esc(w.label)}</span>`,
      `<span class="pro-mono">${w.count} 次</span>`,
      `<span class="pro-mono">${w.sharePct}%</span>`,
      `<span class="pro-mono">${w.activeDays} 天</span>`,
      `<span class="pro-mono">${w.avgStayMin} 分钟</span>`,
      `<span class="pro-mono">${w.dayPeak} 次/日</span>`,
    ])
    const body = isWindow
      ? table(['时段区间（UTC）', '出动频次', '全天占比', '覆盖日数', '平均留空', '单日峰值'], rowsHtml, 'pro-wide-table')
      : chart(C.areaStayDurationChart(timeDataset), '任务区域单次留空时长分布直方图', 260)
    return `<div class="pro-subhead">
        <div>
          <h4>${isWindow ? '分时段活动频次统计' : '单次留空时长分布'}</h4>
          <span class="ua-context">${isWindow ? '按全天 6 个战备时段统计频次、占比、覆盖观测日与平均留空时长' : '按单次区域内连续活动时长分段统计出动架次分布'}</span>
        </div>
        ${renderGranSwitch('area-time-stat-mode', statPanelMode, [['window', '分时段统计'], ['duration', '留空时长']], '时段与留空时长切换')}
      </div>
      ${body}`
  }
  function renderAreaTimeSectionBody() {
    const { timeDataset, distGran, trendGran } = areaView
    const distNote = { hour: '分析时段内 00–23 时出动频次汇总（UTC）', day: '按自然日统计窗口内出动频次', week: '按自然周统计每周出动频次', month: '按自然月统计各月出动频次' }[distGran]
    const trendNote = { day: '按日统计出动频次及较前日增减幅（%）', week: '按周统计出动频次及较上周增减幅（%）', month: '按月统计出动频次及较上月增减幅（%）' }[trendGran]
    return `${renderAreaTaskMetaStrip('time', timeDataset.activeTask, timeDataset.followLabel)}
      ${renderProKpiStrip(timeDataset.kpis)}
      <div class="pro-grid-2">
        <div class="pro-subcard">
          <div class="pro-subhead">
            <div><h4>分时出动频次分布</h4><span class="ua-context" data-area-time-dist-note>${distNote}</span></div>
            ${renderGranSwitch('area-time-dist-gran', distGran, GRAN_LABELS, '分时出动频次粒度')}
          </div>
          <div data-area-time-dist-chart>${chart(C.areaTimeDistChart(timeDataset, distGran), '任务区域分时出动频次分布柱状图', 260)}</div>
        </div>
        <div class="pro-subcard">
          <div class="pro-subhead">
            <div><h4>星期 × 小时活动热力矩阵</h4><span class="ua-context">横向为 00–23 时（UTC），纵向为周一至周日</span></div>
          </div>
          ${chart(C.areaWeekdayHourHeatmap(timeDataset), '任务区域星期与小时活动热力矩阵', 260)}
        </div>
      </div>
      <div class="pro-grid-2 pro-subcard--mt">
        <div class="pro-subcard">
          <div class="pro-subhead">
            <div><h4>目标出动强度与阶段变化趋势</h4><span class="ua-context" data-area-time-trend-note>${trendNote}</span></div>
            ${renderGranSwitch('area-time-trend-gran', trendGran, TREND_GRAN_LABELS, '出动强度趋势粒度')}
          </div>
          <div data-area-time-trend-chart>${chart(C.areaTimeIntensityTrendChart(timeDataset, trendGran), '任务区域出动强度与较上期变化率双轴趋势图', 260)}</div>
        </div>
        <div class="pro-subcard" data-area-time-stat-card>${renderAreaTimeStatCard()}</div>
      </div>`
  }
  function refreshAreaTimeSectionOnly() {
    if (!areaView) return
    const { dataset } = areaView
    const followLabel = dataset.activeTask
      ? `任务 ${dataset.activeTask.id}「${dataset.activeTask.name}」（${dataset.activeTask.timeRangeText}）`
      : `近 ${state.days} 天实时滚动统计（截至 ${D.asOf}）`
    areaView.timeDataset = D.areaTimeProfessionalDataset(state.entity, {
      taskId: state.areaTimeTaskId,
      days: state.days,
      followRange: dataset.range,
      followRows: dataset.rows,
      followLabel,
    })
    state.areaTimeTaskId = areaView.timeDataset.activeTask ? areaView.timeDataset.activeTask.id : D.INTEL_FOLLOW_TOP_ID
    const ctrlHost = content.querySelector('[data-area-time-controls]')
    if (ctrlHost) ctrlHost.outerHTML = renderAreaTimeTaskControls(areaView.timeDataset)
    const bodyHost = content.querySelector('[data-area-time-body]')
    if (bodyHost) replaceCharts(bodyHost, () => renderAreaTimeSectionBody())
  }
  function renderAreaProfessional() {
    const { dataset, timeDataset, drawerTab, inOutGran } = areaView
    const activeTask = dataset.activeTask
    const areaTaskCount = (dataset.tasks || []).length
    const timeTaskCount = (timeDataset.tasks || []).length

    const headHtml = `<div class="ua-content-head area-pro-head">
        <div class="pro-head-title">
          <h3>专业视图</h3>
          <span class="rt-task-count-pill is-area">${areaTaskCount ? `关联 ${areaTaskCount} 项区域活动任务` : '实时滚动统计'}</span>
        </div>
        ${renderAreaTaskControls(dataset)}
      </div>`

    const mapSection = profileSection('area-map', `
      <div class="pro-workbench">
        <div class="pro-map-col" data-area-map-stage>${renderAreaMapStage()}</div>
        <aside class="pro-drawer" aria-label="区域热点与关联对象">
          <div class="business-tabs pro-drawer-tabs" role="tablist">
            <button type="button" class="ua-quiet" data-action="area-drawer-tab" data-value="hotspots" role="tab" aria-pressed="${drawerTab === 'hotspots'}">核心高密栅格</button>
            <button type="button" class="ua-quiet" data-action="area-drawer-tab" data-value="relations" role="tab" aria-pressed="${drawerTab === 'relations'}">关联航线与机场</button>
          </div>
          <div class="pro-drawer-body" data-area-drawer-body>${renderAreaDrawerBody()}</div>
        </aside>
      </div>
      <div class="pro-subcard pro-subcard--mt">
        <div class="pro-subhead"><div><h4>区域空间热力密度分布（经纬度栅格）</h4><span class="ua-context">基于区域多边形内轨迹采样点（qbcl elec_object_track）空间聚合</span></div></div>
        ${chart(C.areaSpatialHeatmap(dataset), '区域经纬度栅格轨迹密度热力图', 258)}
      </div>`,
      `<div class="business-panel-actions"><span class="ua-context">${activeTask ? `任务 ${esc(activeTask.id)} · ${esc(activeTask.timeRangeText)}` : `实时滚动统计 · 近 ${state.days} 天`}</span>${fullscreen()}</div>`)

    const activitySection = profileSection('area-activity', `
      <div class="pro-grid-2">
        <div class="pro-subcard">
          <div class="pro-subhead">
            <div><h4>区域进出频次分布</h4><span class="ua-context">进入与离开边界次数对比（UTC）</span></div>
            ${renderGranSwitch('area-inout-gran', inOutGran, GRAN_LABELS, '区域进出时间粒度')}
          </div>
          <div data-area-inout-chart>${chart(C.areaEnterLeaveChart(dataset, inOutGran), '区域进出频次柱状图', 260)}</div>
        </div>
        <div class="pro-subcard">
          <div class="pro-subhead"><div><h4>区域内轨迹几何形态统计</h4><span class="ua-context">按曲率与转弯频次定量归类 · 点击形态联动地图高亮</span></div></div>
          <div data-area-patterns>${renderAreaPatternsTable()}</div>
        </div>
      </div>
      <div class="pro-grid-2 pro-subcard--mt">
        <div class="pro-subcard">
          <div class="pro-subhead"><div><h4>区域内目标高度分布（m）</h4><span class="ua-context">统计区域内采样点高度</span></div></div>
          ${chart(C.bars(dataset.heights, '点'), '区域内目标高度分布直方图', 206)}
        </div>
        <div class="pro-subcard">
          <div class="pro-subhead"><div><h4>区域内目标速度分布（km/h）</h4><span class="ua-context">由相邻点位移推导地速</span></div></div>
          ${chart(C.bars(dataset.speeds, '点'), '区域内目标速度分布直方图', 206)}
        </div>
      </div>`)

    const airportListTable = (items, colLabel) => items.length
      ? table(['序号', '机场名称', colLabel], items.map((item, i) => [String(i + 1), link(item.airport), `${item.count} 架次`]))
      : '<div class="ua-empty">当前口径暂无已确认机场统计。</div>'

    const targetsSection = profileSection('area-targets', `
      <div class="pro-grid-2">
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>机型统计</h4><span class="ua-context">来源：elec_object.targetModel / recon_radar</span></div></div>${chart(C.donut(dataset.models, '个'), '区域内目标机型构成', 232)}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>国家 / 地区统计</h4><span class="ua-context">已归属目标口径（含未识别）</span></div></div>${chart(C.donut(dataset.countries, '个'), '区域内目标国家地区构成', 232)}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>区域内雷达工作模式分布</h4><span class="ua-context">来源：original_radar_mode / recon_radar_mode</span></div></div>${chart(C.donut(dataset.radarModes, '次'), '区域内雷达工作模式分布', 232)}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>区域内通信传输体制分布</h4><span class="ua-context">来源：original_comm_signal / recon_comm_signal_clean</span></div></div>${chart(C.donut(dataset.commSystems, '次'), '区域内通信传输体制分布', 232)}</div>
      </div>
      <div class="pro-subcard pro-subcard--mt">
        <div class="pro-subhead"><div><h4>区域内各电子目标驻空统计</h4><span class="ua-context">按轨迹在多边形边界内的采样段累计驻留时长排名</span></div></div>
        <div data-area-ranking-body>${renderAreaRankingBody()}</div>
      </div>
      <div class="pro-grid-2 pro-subcard--mt">
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>关联起飞机场统计</h4><span class="ua-context">已确认完整端点 ${dataset.confirmedEndpointRows} 航次${dataset.unconfirmedEndpointRows ? `（剔除 ${dataset.unconfirmedEndpointRows} 条中断航迹）` : ''}</span></div></div>${airportListTable(dataset.origins, '起飞架次')}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>关联降落机场统计</h4><span class="ua-context">仅统计端点已确认的航次，不推断缺失降落点</span></div></div>${airportListTable(dataset.destinations, '降落架次')}</div>
      </div>`)

    const timeSection = `<section class="ua-panel business-profile-panel area-time-panel" aria-labelledby="${sectionId('area-time')}">
      <header class="ua-panel-head area-time-head">
        <div class="pro-head-title">
          ${sectionHeading('area-time')}
          <span class="rt-task-count-pill is-time">${timeTaskCount ? `关联 ${timeTaskCount} 项时间规律任务` : '跟随顶部口径'}</span>
        </div>
        ${renderAreaTimeTaskControls(timeDataset)}
      </header>
      <div data-area-time-body>${renderAreaTimeSectionBody()}</div>
    </section>`

    return `${headHtml}
      <div class="business-profile area-pro-root" data-section-body="professional">
        ${renderAreaTaskMetaStrip('area', activeTask)}
        ${renderProKpiStrip(dataset.kpis)}
        ${mapSection}${activitySection}${targetsSection}${timeSection}
      </div>`
  }
  function refreshAreaMapOnly() {
    if (!areaView) return
    const stage = content.querySelector('[data-area-map-stage]')
    if (stage) replaceCharts(stage, () => renderAreaMapStage())
    const drawer = content.querySelector('[data-area-drawer-body]')
    if (drawer) drawer.innerHTML = renderAreaDrawerBody()
    const pat = content.querySelector('[data-area-patterns]')
    if (pat) pat.innerHTML = renderAreaPatternsTable()
  }
  function toggleAreaCell(cellId) {
    if (!areaView) return
    areaView.selectedCellId = areaView.selectedCellId === cellId ? '' : cellId
    refreshAreaMapOnly()
  }

  /* ==================== 主航线专业视图 ==================== */
  function renderRouteMapStage() {
    const { dataset, altitudeMode, showRawTracks, selectedControlId, controlCategory, featureFilter, visibleAreaIds, visibleAirportIds } = routeView
    const mapOpt = C.routeSituationMap(dataset, { altitudeMode, showRawTracks, selectedControlId, controlCategory, featureFilter, visibleAreaIds, visibleAirportIds })
    const activeFeature = featureFilter ? dataset.featureTypes.find(f => f.id === featureFilter) : null
    const altLegend = altitudeMode && dataset.points.length
      ? `<div class="pro-alt-legend" aria-label="高度色阶图例"><span>高度</span><div class="pro-alt-bar"></div><div class="pro-alt-bounds"><span>${dataset.maxHeight} m</span><span>${dataset.minHeight} m</span></div></div>`
      : ''
    const overlay = `<div class="pro-map-toolbar">
      <button type="button" class="ua-quiet pro-map-pill" data-action="rt-altitude-mode" aria-pressed="${altitudeMode}">${altitudeMode ? '高度着色：开' : '按高度着色'}</button>
      <button type="button" class="ua-quiet pro-map-pill" data-action="rt-raw-tracks" aria-pressed="${showRawTracks}">叠加成员航迹 (${dataset.memberTracks.length})</button>
      ${activeFeature ? `<button type="button" class="ua-quiet pro-map-pill is-warn" data-action="rt-clear-feature">航迹特征：${esc(activeFeature.name)} ×</button>` : ''}
    </div>${altLegend}`
    return chart(mapOpt, `${dataset.route.name}融合中心线、控制点与航迹特征地图`, 420, { attributionBelow: true, overlay })
  }
  function renderRouteDrawerBody() {
    const { dataset, drawerTab, controlCategory, selectedControlId, featureFilter, visibleAreaIds, visibleAirportIds } = routeView
    if (drawerTab === 'features') {
      if (!dataset.features.length) return '<div class="ua-empty">当前窗口暂无可识别的运动学航迹特征。</div>'
      return `<div class="pro-sector-summary">
        <p class="ua-context">基于 50 点融合中心线高度、速度及航向梯度自动识别，点击高亮对应航段。</p>
        <ul class="pro-drawer-list">${dataset.features.map(f => {
          const active = featureFilter === f.type
          return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
            <button type="button" class="pro-drawer-row-btn" data-action="rt-select-feature" data-value="${esc(f.type)}" aria-pressed="${active}">
              <span><i class="pro-dot" style="background:${f.color}"></i><strong>${esc(f.name)}</strong></span>
              <small>点 #${f.startIdx}–#${f.endIdx} · ${esc(f.detail)}</small>
            </button>
          </li>`
        }).join('')}</ul>
      </div>`
    }
    if (drawerTab === 'areas') {
      if (!dataset.relatedAreas.length) return '<div class="ua-empty">暂无关联任务区域。</div>'
      return `<ul class="pro-drawer-list">${dataset.relatedAreas.map(area => {
        const active = visibleAreaIds.has(area.id)
        return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
          <div class="pro-drawer-item-info"><button type="button" class="ua-link" data-open-id="${esc(area.id)}">${esc(area.name)}</button><small>${esc(area.category)} · ${area.lower}–${area.upper} m</small></div>
          <button type="button" class="ua-quiet pro-drawer-toggle" data-action="rt-toggle-area" data-value="${esc(area.id)}" aria-pressed="${active}">${active ? '已叠加' : '+ 叠加'}</button>
        </li>`
      }).join('')}</ul>`
    }
    if (drawerTab === 'airports') {
      if (!dataset.relatedAirports.length) return '<div class="ua-empty">暂无关联起降机场。</div>'
      return `<ul class="pro-drawer-list">${dataset.relatedAirports.map(({ airport, count }) => {
        const active = visibleAirportIds.has(airport.id)
        return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
          <div class="pro-drawer-item-info"><button type="button" class="ua-link" data-open-id="${esc(airport.id)}">${esc(airport.name)}</button><small>${esc(airport.code)} · 已确认 ${count} 架次</small></div>
          <button type="button" class="ua-quiet pro-drawer-toggle" data-action="rt-toggle-airport" data-value="${esc(airport.id)}" aria-pressed="${active}">${active ? '已叠加' : '+ 叠加'}</button>
        </li>`
      }).join('')}</ul>`
    }
    const cats = [['all', '全部'], ['飞行控制点', '飞行控制点'], ['任务系统控制点', '任务系统控制点']]
    const shown = dataset.controlPoints.filter(c => controlCategory === 'all' || c.category === controlCategory)
    return `<div class="pro-sector-summary">
      <div class="pro-gran-switch" role="group" aria-label="控制点分类筛选">${cats.map(([id, label]) =>
        `<button type="button" class="ua-quiet" data-action="rt-control-cat" data-value="${esc(id)}" aria-pressed="${controlCategory === id}">${esc(label)}</button>`
      ).join('')}</div>
      ${shown.length ? `<ul class="pro-drawer-list">${shown.map(c => {
        const active = selectedControlId === c.id
        const dotColor = c.category === '任务系统控制点' ? '#20c9b4' : '#e8bb51'
        return `<li class="pro-drawer-item${active ? ' is-active' : ''}">
          <button type="button" class="pro-drawer-row-btn" data-action="rt-select-control" data-value="${esc(c.id)}" aria-pressed="${active}">
            <span><i class="pro-dot" style="background:${dotColor}"></i><strong>${esc(c.name)}</strong></span>
            <small>${esc(c.category)} · 点 #${c.pointIndex} · ${c.point.height} m</small>
          </button>
        </li>`
      }).join('')}</ul>` : '<div class="ua-empty">当前分类下暂无控制点。</div>'}
    </div>`
  }
  function renderRouteMembersBody() {
    const { dataset, memberPage } = routeView
    const pageSize = 8
    const pages = Math.max(1, Math.ceil(dataset.memberRows.length / pageSize))
    const safePage = Math.min(Math.max(1, memberPage), pages)
    routeView.memberPage = safePage
    const slice = dataset.memberRows.slice((safePage - 1) * pageSize, safePage * pageSize)
    if (!slice.length) return '<div class="ua-empty">当前窗口暂无参与融合的成员航迹。</div>'
    const rows = slice.map(m => [
      missionButton(m.id),
      link({ id: m.targetId, name: m.targetName }),
      esc(m.model),
      `${D.stamp(m.start).slice(5, 16)} ~ ${D.stamp(m.end).slice(11, 16)}`,
      `${m.duration} 分钟`,
      m.origin ? link(m.origin) : '<span class="ua-context">端点缺失</span>',
      m.destination ? link(m.destination) : '<span class="ua-context">端点缺失</span>',
      `${m.meanDev} m`,
      esc(m.source),
    ])
    return table(['航迹编号', '目标名称', '机型', '起止时间（UTC）', '持续时长', '起飞机场', '降落机场', '平均横偏', '数据来源'], rows, 'pro-wide-table') +
      renderPagedFooter('rt-member-page', safePage, dataset.memberRows.length, pageSize)
  }
  function renderRouteTaskControls(dataset) {
    const tasks = dataset.tasks || []
    const activeTask = dataset.activeTask
    const optionsHtml = tasks.map(task => {
      const prefix = task.isLatest ? '[最新] ' : ''
      const label = `${prefix}${task.name}`
      return `<option value="${esc(task.id)}"${task.id === activeTask?.id ? ' selected' : ''}>${esc(label)}</option>`
    }).join('')
    const sourceLink = activeTask?.sourceUrl
      ? `<a class="ua-quiet rt-task-source-link" href="${esc(activeTask.sourceUrl)}" target="_blank" rel="noopener noreferrer" title="在情报综合与分析系统中查看「${esc(activeTask.name)}」完整聚类分析结果">查看源分析任务 ↗</a>`
      : ''
    return `<div class="rt-task-controls">
      <label class="rt-task-picker">
        <span>关联分析任务</span>
        <select data-route-task aria-label="切换关联分析任务">${optionsHtml}</select>
      </label>
      ${sourceLink}
    </div>`
  }
  function renderRouteTaskMetaStrip(dataset) {
    const task = dataset.activeTask
    if (!task) return ''
    const filterChips = (task.objectFilters || []).map(chip =>
      `<span class="rt-meta-chip${chip.tone === 'muted' ? ' is-muted' : ''}" title="${esc(chip.label)}：${esc(chip.value)}"><em>${esc(chip.label)}：</em>${esc(chip.value)}</span>`
    ).join('')
    return `<div class="rt-task-meta-strip" aria-label="当前分析任务参数口径">
      <div class="rt-meta-item">
        <span>时间范围</span>
        <strong class="pro-mono">${esc(task.timeRangeText)}</strong>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>对象筛选</span>
        <div class="rt-meta-chips">${filterChips}</div>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>分析区域</span>
        <strong title="${esc(task.areaTitle)}">${esc(task.areaText)}</strong>
      </div>
      <i class="rt-meta-sep" aria-hidden="true"></i>
      <div class="rt-meta-item">
        <span>聚类阈值</span>
        <strong class="pro-mono">≥ ${esc(task.minSorties)} 航次</strong>
      </div>
      <span class="rt-meta-tail pro-mono" title="来源任务编号与最近分析时间">${esc(task.id)} · 分析于 ${esc(task.lastRunAt)}</span>
    </div>`
  }
  function renderRouteProfessional() {
    const { dataset, drawerTab, usageGran } = routeView
    const activeTask = dataset.activeTask
    const controlRows = dataset.controlPoints.map(c => [
      esc(c.name), esc(c.category), `#${c.pointIndex}`,
      `${c.point.lon.toFixed(4)}° / ${c.point.lat.toFixed(4)}°`,
      `${c.point.height} m · ${c.point.speedKmh} km/h`,
      c.related ? link(c.related) : '—',
      esc(c.basis),
    ])
    const mapSection = profileSection('route-map', `
      <div class="pro-workbench">
        <div class="pro-map-col" data-rt-map-stage>${renderRouteMapStage()}</div>
        <aside class="pro-drawer" aria-label="主航线控制点与特征面板">
          <div class="business-tabs pro-drawer-tabs" role="tablist">
            <button type="button" class="ua-quiet" data-action="rt-drawer-tab" data-value="controls" role="tab" aria-pressed="${drawerTab === 'controls'}">控制点 (${dataset.controlPoints.length})</button>
            <button type="button" class="ua-quiet" data-action="rt-drawer-tab" data-value="features" role="tab" aria-pressed="${drawerTab === 'features'}">航迹特征 (${dataset.features.length})</button>
            <button type="button" class="ua-quiet" data-action="rt-drawer-tab" data-value="areas" role="tab" aria-pressed="${drawerTab === 'areas'}">关联区域</button>
            <button type="button" class="ua-quiet" data-action="rt-drawer-tab" data-value="airports" role="tab" aria-pressed="${drawerTab === 'airports'}">关联机场</button>
          </div>
          <div class="pro-drawer-body" data-rt-drawer-body>${renderRouteDrawerBody()}</div>
        </aside>
      </div>
      <div class="pro-subcard pro-subcard--mt">
        <div class="pro-subhead"><div><h4>航线控制点明细</h4><span class="ua-context">基于当前任务融合中心线与区域边界求交、曲率极值及 original_radar_mode 辐射起止时间对齐提取</span></div></div>
        ${controlRows.length ? table(['控制点', '类别', '融合点位', '经度 / 纬度', '高度 / 航速', '关联区域', '判定依据'], controlRows, 'pro-wide-table pro-wrap-last') : '<div class="ua-empty">当前分析任务暂无可提取控制点。</div>'}
      </div>`,
      `<div class="business-panel-actions"><span class="ua-context">${activeTask ? `任务 ${esc(activeTask.id)} · ` : ''}归口：${esc(dataset.category)} · 融合 ${dataset.rows.length} 条航迹 / ${dataset.points.length} 采样点</span>${fullscreen()}</div>`)

    const profileSectionHtml = profileSection('route-profile', `
      <div class="pro-profile-grid">
        <div class="pro-subcard">
          <div class="pro-subhead">
            <div><h4>沿程航速与高度剖面（1–50 融合点）</h4><span class="ua-context">航速已统一修正为千米/时（km/h），高度单位为米（m）</span></div>
          </div>
          <div data-rt-profile-chart>${chart(C.routeProfileDualChart(dataset), '主航线50点融合剖面图', 430)}</div>
        </div>
        <div class="pro-stack-2">
          <div class="pro-subcard">
            <div class="pro-subhead"><div><h4>航速分布统计（km/h）</h4><span class="ua-context">50 个融合点计数</span></div></div>
            ${chart(C.bars(dataset.speedHistogram, '点'), '主航线航速分布直方图', 192)}
          </div>
          <div class="pro-subcard">
            <div class="pro-subhead"><div><h4>高度分布统计（m）</h4><span class="ua-context">50 个融合点计数</span></div></div>
            ${chart(C.bars(dataset.heightHistogram, '点'), '主航线高度分布直方图', 192)}
          </div>
        </div>
      </div>
      <div class="pro-subcard pro-subcard--mt">
        <div class="pro-subhead">
          <div><h4>航线启用频次分布</h4><span class="ua-context">按当前分析任务时间范围（${esc(activeTask?.timeRangeText || '')}）及成员航迹截获时间聚合统计（UTC）</span></div>
          ${renderGranSwitch('rt-usage-gran', usageGran, GRAN_LABELS, '航线启用频次粒度')}
        </div>
        <div data-rt-usage-chart>${chart(C.routeUsageChart(dataset, usageGran), '主航线启用频次分布柱状图', 240)}</div>
      </div>`)

    const airportListTable = (items, colLabel) => items.length
      ? table(['序号', '机场名称', colLabel], items.map((item, i) => [String(i + 1), link(item.airport), `${item.count} 架次`]))
      : '<div class="ua-empty">当前任务窗口暂无已确认机场统计。</div>'

    const compSection = profileSection('route-composition', `
      <div class="pro-grid-2">
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>机型统计</h4><span class="ua-context">来源：elec_object.targetModel / recon_radar</span></div></div>${chart(C.donut(dataset.models, '个'), '主航线参与目标机型统计', 232)}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>国家 / 地区统计</h4><span class="ua-context">已归属目标口径</span></div></div>${chart(C.donut(dataset.countries, '个'), '主航线目标国家地区统计', 232)}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>雷达工作模式统计</h4><span class="ua-context">来源：original_radar_mode / recon_radar_mode</span></div></div>${chart(C.donut(dataset.radarModes, '次'), '主航线雷达工作模式统计', 232)}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>通信传输体制统计</h4><span class="ua-context">来源：original_comm_signal / recon_comm_signal_clean</span></div></div>${chart(C.donut(dataset.commSystems, '次'), '主航线通信传输体制统计', 232)}</div>
      </div>
      <div class="pro-grid-2 pro-subcard--mt">
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>起飞机场统计</h4><span class="ua-context">仅统计起飞端点完整航迹${dataset.incompleteTrackCount ? `（排除 ${dataset.incompleteTrackCount} 条首尾缺失航迹）` : ''}</span></div></div>${airportListTable(dataset.origins, '起飞架次')}</div>
        <div class="pro-subcard"><div class="pro-subhead"><div><h4>降落机场统计</h4><span class="ua-context">仅统计降落端点完整航迹，不推断缺失端点</span></div></div>${airportListTable(dataset.destinations, '降落架次')}</div>
      </div>
      <div class="pro-subcard pro-subcard--mt">
        <div class="pro-subhead"><div><h4>参与融合的成员航迹记录</h4><span class="ua-context">共 ${dataset.memberRows.length} 条参与任务「${esc(activeTask?.name || '')}」聚类融合的观测轨迹</span></div></div>
        <div data-rt-members-body>${renderRouteMembersBody()}</div>
      </div>`)

    return `<div class="ua-content-head rt-pro-head">
        <div class="pro-head-title">
          <h3>专业视图</h3>
          <span class="pro-category-badge">${esc(dataset.category)}</span>
          <span class="rt-task-count-pill">关联 ${(dataset.tasks || []).length} 项分析任务</span>
        </div>
        ${renderRouteTaskControls(dataset)}
      </div>
      <div class="business-profile rt-pro-root" data-section-body="professional">
        ${renderRouteTaskMetaStrip(dataset)}
        ${renderProKpiStrip(dataset.kpis)}
        ${mapSection}${profileSectionHtml}${compSection}
      </div>`
  }
  function refreshRouteMapOnly() {
    if (!routeView) return
    const stage = content.querySelector('[data-rt-map-stage]')
    if (stage) replaceCharts(stage, () => renderRouteMapStage())
    const drawer = content.querySelector('[data-rt-drawer-body]')
    if (drawer) drawer.innerHTML = renderRouteDrawerBody()
  }
  function toggleRouteControl(controlId) {
    if (!routeView) return
    routeView.selectedControlId = routeView.selectedControlId === controlId ? '' : controlId
    refreshRouteMapOnly()
  }

  const bjOffset = 8 * 3_600_000
  const bjLocalTime = value => Date.parse(value.length === 16 ? `${value}:00+08:00` : `${value}+08:00`)
  const bjTimeOnly = ms => new Date(ms + bjOffset).toISOString().slice(11, 19)
  const bjShortStamp = ms => {
    const iso = new Date(ms + bjOffset).toISOString()
    return `${iso.slice(5, 10).replace('-', '/')} ${iso.slice(11, 19)}`
  }
  const timeOfDayMs = value => {
    const [hour, minute] = value.split(':').map(Number)
    return (hour * 60 + minute) * 60_000
  }
  const dayClock = value => {
    const clamped = Math.max(0, Math.round(value))
    return `${new Date(clamped % 86_400_000).toISOString().slice(11, 19)}${clamped >= 86_400_000 ? '（次日）' : ''}`
  }
  function setSelectValue(select, value) {
    if (!select) return
    const target = String(value ?? '')
    select.querySelectorAll('option').forEach(opt => {
      if (opt.value === target) opt.setAttribute('selected', '')
      else opt.removeAttribute('selected')
    })
    try { select.value = target } catch {}
  }
  function setSelectOptions(select, items, selectedValue = '') {
    if (!select) return
    select.innerHTML = items.map(([value, label]) =>
      `<option value="${esc(value)}"${String(value) === String(selectedValue) ? ' selected' : ''}>${esc(label)}</option>`
    ).join('')
    setSelectValue(select, selectedValue)
  }
  function aircraftHistoryDashboard(dashboard) {
    const { kpis, heatmap, airports, routes, callsigns, durations } = dashboard
    const kpiStrip = `<dl class="aircraft-pro-pattern-kpis">${kpis.map(item => `
      <div>
        <dt>${esc(item.label)}</dt>
        <dd>${esc(item.value)}</dd>
        <small>${esc(item.detail)}</small>
      </div>`).join('')}</dl>`
    const drilldownBar = `<div class="aircraft-pro-drilldown" data-aircraft-drilldown hidden role="status">
      <span data-aircraft-drilldown-text></span>
      <div class="aircraft-pro-drilldown-actions">
        <button type="button" class="ua-quiet aircraft-pro-primary" data-action="aircraft-jump-map">查看轨迹地图</button>
        <button type="button" class="ua-quiet" data-action="aircraft-date-reset">清除筛选</button>
      </div>
    </div>`
    const chartCard = (title, hint, body, note = '') => `<article class="aircraft-pro-chart-card">
      <div class="aircraft-pro-chart-head"><h4>${esc(title)}</h4>${hint ? `<span class="ua-context">${esc(hint)}</span>` : ''}</div>
      ${body}
      ${note ? `<p class="aircraft-pro-card-note">${esc(note)}</p>` : ''}
    </article>`
    const row1 = `<div class="aircraft-pro-pattern-row1">
      ${chartCard('时间规律 · 星期 × 小时起飞热力', '点击色块按星期联动 · 北京时间', chart(C.aircraftTimeHeatmap(heatmap), '星期与小时起飞活动热力图', 248))}
      ${chartCard('机场规律 · 起飞与落地对比', '点击柱条按机场联动', chart(C.aircraftAirportCompare(airports), '各机场起飞与落地架次对比图', 248))}
    </div>`
    const row2 = `<div class="aircraft-pro-pattern-row2">
      ${chartCard('航线规律 · 有向航线占比', '点击扇区按航线联动', chart(C.aircraftRouteDonut(routes), '有向航线占比环形图', 226))}
      ${chartCard('航班规律 · ADS-B 呼号分布', '点击柱条按呼号联动', chart(C.aircraftCallsignBars(callsigns), 'ADS-B 呼号执飞频次图', 194), '商业航班号：演示样本未提供')}
      ${chartCard('运行规律 · 飞行时长分布', '区间升序 · 青色为中位数段', chart(C.aircraftDurationHistogram(durations), '单次飞行时长分布直方图', 194), durations.bands.length ? `单次 ${durations.min}–${durations.max} 分钟，中位数 ${durations.median} 分钟` : '暂无运行样本')}
    </div>`
    return `${drilldownBar}${kpiStrip}${row1}${row2}`
  }
  function renderAircraftProfessional() {
    const target = state.entity
    const { dataset } = aircraftView
    const { defaults, airports, dashboard, flights } = dataset
    const airportOptions = [['', '全部机场'], ...airports.map(item => [item.code, `${item.code} · ${item.name}`])]
    const optionHtml = airportOptions.map(([value, label], index) =>
      `<option value="${esc(value)}"${index === 0 ? ' selected' : ''}>${esc(label)}</option>`
    ).join('')
    const dayChecks = [
      `<label class="aircraft-pro-day-pill is-checked"><input type="checkbox" data-aircraft-clear-days checked><span>全部</span></label>`,
      ...A.weekdays.map((name, index) => `<label class="aircraft-pro-day-pill"><input type="checkbox" data-aircraft-day="${index}"><span>${name}</span></label>`),
    ].join('')
    const defaultStartDt = `${defaults[0]}T00:00`
    const defaultEndDt = `${defaults[1]}T23:59`
    const mapOverlay = `<div class="aircraft-pro-map-hud">
        <span class="aircraft-pro-mode-badge" data-aircraft-mode-badge>时间段总览</span>
        <span class="aircraft-pro-hud-text" data-aircraft-map-status role="status"></span>
      </div>
      <div class="aircraft-pro-map-legend" data-aircraft-map-legend aria-label="航线图例"></div>`
    const mapPanel = profileSection('aircraft-track-map', `
      <form class="aircraft-pro-toolbar" data-aircraft-window-form>
        <div class="aircraft-pro-toolbar-row is-primary">
          <label class="aircraft-pro-field aircraft-pro-dt-field"><span>开始时间（北京时间）</span><input type="datetime-local" data-aircraft-window-start value="${esc(defaultStartDt)}"></label>
          <label class="aircraft-pro-field aircraft-pro-dt-field"><span>结束时间（北京时间）</span><input type="datetime-local" data-aircraft-window-end value="${esc(defaultEndDt)}"></label>
          <label class="aircraft-pro-field"><span>ADS-B 呼号</span><select data-aircraft-map-call></select></label>
          <label class="aircraft-pro-field"><span>航线</span><select data-aircraft-map-route></select></label>
          <label class="aircraft-pro-field"><span>起飞机场</span><select data-aircraft-origin>${optionHtml}</select></label>
          <label class="aircraft-pro-field"><span>落地机场</span><select data-aircraft-destination>${optionHtml}</select></label>
          <div class="aircraft-pro-toolbar-btns">
            <button type="submit" class="ua-quiet aircraft-pro-primary">查询回放</button>
            <button type="button" class="ua-quiet" data-action="aircraft-date-reset">重置</button>
          </div>
        </div>
        <div class="aircraft-pro-toolbar-row is-secondary">
          <div class="aircraft-pro-days-inline">
            <span class="aircraft-pro-inline-label">起飞星期</span>
            <div class="aircraft-pro-day-pills" data-aircraft-window-days role="group" aria-label="起飞星期">${dayChecks}</div>
          </div>
          <div class="aircraft-pro-daily-fields" data-aircraft-daily-fields hidden>
            <span class="aircraft-pro-inline-label">每日时段</span>
            <input type="time" data-aircraft-daily-start aria-label="每日开始时间（北京时间）">
            <span class="ua-context">–</span>
            <input type="time" data-aircraft-daily-end aria-label="每日结束时间（北京时间）">
          </div>
          <p class="ua-context aircraft-pro-scope" data-aircraft-scope role="status"></p>
        </div>
      </form>
      <p class="aircraft-pro-error" data-aircraft-window-error role="alert"></p>
      <div class="aircraft-pro-map-workbench">
        <div class="aircraft-pro-map-col">
          <div class="aircraft-pro-map-stage" data-aircraft-map-stage>${chart(C.aircraftTrackMap(dataset), '航空器历史轨迹与回放地图，可拖动和缩放', 432, { attributionBelow: true, overlay: mapOverlay })}</div>
          <div class="aircraft-pro-playback">
            <button type="button" class="ua-quiet aircraft-pro-play-btn" data-action="aircraft-map-play" disabled>${spriteIcon('play')}<span>播放</span></button>
            <output class="aircraft-pro-clock" data-aircraft-map-clock>拖动或播放时间轴查看航迹动态</output>
            <input type="range" min="0" max="1000" value="0" data-aircraft-map-seek aria-label="回放时间轴" disabled>
            <div class="aircraft-pro-rates" role="group" aria-label="回放倍速">${[1, 2, 4].map(rate => `<button type="button" class="ua-quiet" data-action="aircraft-map-rate" data-value="${rate}" aria-pressed="${rate === 1}">${rate}×</button>`).join('')}</div>
          </div>
          <p class="ua-context aircraft-pro-map-note">GIS 示意地图 · 时间段轨迹预先显示，移动箭头表示该时刻的飞行位置和方向 · 点击右侧记录或图例可联动筛选 · 北京时间 UTC+8</p>
        </div>
        <section class="aircraft-pro-records-col" aria-label="单次飞行记录">
          <div class="aircraft-pro-records-head">
            <h4>单次飞行记录</h4>
            <span class="aircraft-pro-records-badge" data-aircraft-records-total></span>
          </div>
          <div data-aircraft-records></div>
        </section>
      </div>`,
    `<div class="business-panel-actions"><button type="button" class="ua-quiet" data-action="aircraft-map-overview" disabled>返回筛选总览</button>${fullscreen()}</div>`)
    const callsignPanel = profileSection('aircraft-callsign-routes', `
      <div class="aircraft-pro-callsign-layout">
        <aside class="aircraft-pro-callsign-aside" aria-label="ADS-B 呼号筛选">
          <div class="aircraft-pro-aside-head">
            <h4>ADS-B 呼号</h4>
            <span class="ua-context" data-aircraft-call-count></span>
          </div>
          <div class="aircraft-pro-call-list" data-aircraft-calls role="group" aria-label="ADS-B 呼号"></div>
        </aside>
        <div class="aircraft-pro-pattern-main">
          <div class="aircraft-pro-subhead">
            <h4 data-aircraft-pattern-heading>航线与时间规律</h4>
            <div class="aircraft-pro-pattern-meta" data-aircraft-pattern-meta></div>
          </div>
          <div class="aircraft-pro-route-pills" data-aircraft-routes role="group" aria-label="航线筛选"></div>
          <div class="aircraft-pro-week" data-aircraft-week role="group" aria-label="按起飞星期筛选"></div>
          <p class="ua-context aircraft-pro-hint">每格为历史样本数与占比，点击星期筛选明细，再点一次取消。</p>
          <div data-aircraft-patterns></div>
        </div>
      </div>`,
    '<span class="ua-context" data-aircraft-period-badge></span>')
    const historyPanel = profileSection('aircraft-history-patterns', aircraftHistoryDashboard(dashboard),
      `<span class="ua-context" data-aircraft-history-scope>档案历史总览 · ${flights.length} 次飞行 · ${defaults[0]} 至 ${defaults[1]} · 北京时间</span>`)
    return `<div class="ua-content-head aircraft-pro-head">
        <div class="aircraft-pro-head-left">
          <h3>专业视图</h3>
          <div class="aircraft-pro-summary-chips" data-aircraft-stats aria-label="统计期汇总"></div>
        </div>
        <span class="ua-context">民航演示 · 注册号 ${esc(target.registration)} · ICAO ${esc(target.address)} · 北京时间 UTC+8</span>
      </div>
      <div class="business-profile aircraft-pro-root">
        ${mapPanel}${callsignPanel}${historyPanel}
      </div>`
  }
  function mountAircraftProfessional() {
    const mapElement = content.querySelector('[data-aircraft-map-stage] [data-chart]')
    if (!mapElement || !aircraftView) return
    aircraftView.mapId = mapElement.id
    aircraftView.chart = instances.get(mapElement.id)
    syncAircraftView()
  }
  function aircraftRouteColor(route) {
    const index = aircraftView.dataset.routeKeys.indexOf(route)
    return C.colors[(index >= 0 ? index : 0) % C.colors.length]
  }
  function aircraftProgressPoint(coords, ratio) {
    const clamped = Math.max(0, Math.min(1, ratio))
    const step = clamped * (coords.length - 1)
    const i = Math.min(Math.floor(step), coords.length - 2)
    const frac = step - i
    const point = [
      coords[i][0] + (coords[i + 1][0] - coords[i][0]) * frac,
      coords[i][1] + (coords[i + 1][1] - coords[i][1]) * frac,
    ]
    return { i, point, from: coords[i], to: coords[i + 1] }
  }
  function aircraftClipCoords(coords, r1, r2) {
    const head = aircraftProgressPoint(coords, r1)
    const tail = aircraftProgressPoint(coords, r2)
    return [head.point, ...coords.slice(head.i + 1, tail.i + 1), tail.point]
  }
  function aircraftWeekdayClip(flight, range) {
    if (!range) return [flight.dayStart, flight.dayEnd]
    return [Math.max(flight.dayStart, range[0] - flight.midnight), Math.min(flight.dayEnd, range[1] - flight.midnight)]
  }
  function aircraftMatches(flight) {
    const { days, origin, destination } = aircraftView
    return (!days.size || days.has(flight.day)) && (!origin || flight.from.code === origin) && (!destination || flight.to.code === destination)
  }
  function aircraftSelectedDaysLabel() {
    return aircraftView.days.size ? A.weekdays.filter((_, index) => aircraftView.days.has(index)).join('、') : '全部星期'
  }
  function setAircraftPlayLabel(playing) {
    const button = content.querySelector('[data-action="aircraft-map-play"]')
    if (button) button.innerHTML = `${spriteIcon(playing ? 'pause' : 'play')}<span>${playing ? '暂停' : '播放'}</span>`
  }
  function stopAircraftPlayback() {
    if (!aircraftView?.frame) return
    cancelAnimationFrame(aircraftView.frame)
    aircraftView.frame = 0
    aircraftView.lastFrame = null
    setAircraftPlayLabel(false)
  }
  function updateAircraftChartSeries(updates) {
    const option = chartOptions.get(aircraftView.mapId)
    if (option) {
      for (const patch of updates) {
        const series = option.series.find(item => item.id === patch.id)
        if (series) series.data = patch.data
      }
    }
    aircraftView.chart?.setOption({ series: updates })
  }
  function aircraftDayTimelineMarkup(rows) {
    const spans = []
    for (const flight of rows) {
      const s = Math.max(0, Math.round(flight.dayStart / 60_000))
      const e = Math.max(s + 18, Math.round(flight.dayEnd / 60_000))
      if (e <= 1440) spans.push([s, e])
      else {
        spans.push([s, 1440])
        spans.push([0, Math.min(1440, e - 1440)])
      }
    }
    spans.sort((a, b) => a[0] - b[0])
    const merged = []
    for (const [s, e] of spans) {
      const prev = merged.at(-1)
      if (prev && s <= prev[1] + 8) prev[1] = Math.max(prev[1], e)
      else merged.push([s, e])
    }
    const bars = merged.map(([s, e]) => {
      const left = (s / 1440 * 100).toFixed(2)
      const width = Math.max(2, (e - s) / 1440 * 100).toFixed(2)
      return `<i style="left:${left}%;width:${width}%"></i>`
    }).join('')
    return `<div class="aircraft-pro-timeline24" aria-hidden="true">${bars}</div>`
  }
  function aircraftSlotChips(rows, key, tone) {
    const raw = A.timeRange(rows, key)
    if (!raw) return '—'
    return `<div class="aircraft-pro-slots">${raw.split(' / ').map(slot => `<span class="aircraft-pro-slot is-${tone}">${esc(slot)}</span>`).join('')}</div>`
  }
  function renderAircraftMapLegend(tracks) {
    const legendEl = content.querySelector('[data-aircraft-map-legend]')
    if (!legendEl) return
    const routeCounts = new Map()
    for (const flight of tracks) routeCounts.set(flight.route, (routeCounts.get(flight.route) || 0) + 1)
    const entries = [...routeCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    if (!entries.length) {
      legendEl.innerHTML = ''
      legendEl.hidden = true
      return
    }
    legendEl.hidden = false
    legendEl.innerHTML = entries.map(([name, count]) => {
      const color = aircraftRouteColor(name)
      const active = aircraftView.route === name
      return `<button type="button" class="aircraft-pro-legend-item" data-action="aircraft-legend-route" data-value="${esc(name)}" aria-pressed="${active}" title="点击按该航线筛选"><i style="background:${color}" aria-hidden="true"></i><span>${esc(name)}</span><small>${count}</small></button>`
    }).join('')
  }
  function drawAircraftMap(routesChanged = false) {
    if (!aircraftView?.chart) return
    const seek = content.querySelector('[data-aircraft-map-seek]')
    const clock = content.querySelector('[data-aircraft-map-clock]')
    const status = content.querySelector('[data-aircraft-map-status]')
    const modeBadge = content.querySelector('[data-aircraft-mode-badge]')
    const ratio = aircraftView.progress
    if (seek) {
      seek.value = String(Math.round(ratio * 1000))
      seek.style.setProperty('--playback-progress', `${(ratio * 100).toFixed(1)}%`)
    }
    if (aircraftView.activeWindow) {
      const { start, end, tracks, weekdayMode } = aircraftView.activeWindow
      const span = Math.max(1, end - start)
      const cursor = start + span * ratio
      const updates = []
      if (routesChanged) {
        const routeItems = tracks.map(flight => {
          const a = weekdayMode ? flight.dayStart : flight.start
          const b = weekdayMode ? flight.dayEnd : flight.end
          const [clipStart, clipEnd] = weekdayMode ? aircraftWeekdayClip(flight, aircraftView.manualRange) : [a, b]
          const r1 = (Math.max(start, clipStart) - a) / Math.max(1, b - a)
          const r2 = (Math.min(end, clipEnd) - a) / Math.max(1, b - a)
          const color = aircraftRouteColor(flight.route)
          return {
            name: `${flight.call} · ${flight.route}`,
            coords: aircraftClipCoords(flight.coords, r1, r2),
            lineStyle: { color, width: 2, opacity: .68 },
            detail: `${flight.id} · ${flight.date} ${flight.takeoff}–${flight.landing}（北京时间）`,
          }
        })
        updates.push({ id: 'aircraft-map-routes', data: routeItems })
        updates.push({ id: 'aircraft-map-trail', data: [] })
        renderAircraftMapLegend(tracks)
      }
      const arrows = []
      for (const flight of tracks) {
        const a = weekdayMode ? flight.dayStart : flight.start
        const b = weekdayMode ? flight.dayEnd : flight.end
        const [clipStart, clipEnd] = weekdayMode ? aircraftWeekdayClip(flight, aircraftView.manualRange) : [a, b]
        if (cursor >= clipStart && cursor < clipEnd) {
          const { point, from, to } = aircraftProgressPoint(flight.coords, (cursor - a) / Math.max(1, b - a))
          arrows.push({
            name: `${flight.call} · ${flight.route}`,
            value: point,
            symbolRotate: C.aircraftTrackHeading(from, to),
            itemStyle: { color: aircraftRouteColor(flight.route), borderColor: '#081525', borderWidth: 1.5 },
            detail: `${flight.id} · ${flight.date} ${flight.takeoff}–${flight.landing}（北京时间）`,
          })
        }
      }
      updates.push({ id: 'aircraft-map-arrows', data: arrows })
      updateAircraftChartSeries(updates)
      const clockText = tracks.length ? (weekdayMode ? dayClock(cursor) : bjShortStamp(cursor)) : '暂无可回放轨迹'
      if (clock) clock.textContent = clockText
      if (seek) seek.setAttribute('aria-valuetext', clockText)
      if (modeBadge) {
        modeBadge.textContent = weekdayMode ? '星期叠加回放' : '时间段总览'
        modeBadge.dataset.mode = weekdayMode ? 'weekday' : 'window'
      }
      if (status) {
        status.textContent = `${weekdayMode ? `${aircraftSelectedDaysLabel()} · ${dayClock(start)}–${dayClock(end)}` : '日期时间回放'} · ${tracks.length} 条匹配航迹 · 飞行中 ${arrows.length} 架次${tracks.length ? '' : ' · 暂无匹配飞行'}`
      }
      return
    }
    const flight = aircraftView.selectedFlight
    if (!flight) {
      updateAircraftChartSeries([
        { id: 'aircraft-map-routes', data: [] },
        { id: 'aircraft-map-trail', data: [] },
        { id: 'aircraft-map-arrows', data: [] },
      ])
      renderAircraftMapLegend([])
      if (clock) clock.textContent = '选择一次飞行以回放'
      return
    }
    const { i, point, from, to } = aircraftProgressPoint(flight.coords, ratio)
    const stamp = flight.start + (flight.end - flight.start) * ratio
    const clockText = bjTimeOnly(stamp)
    const updates = []
    if (routesChanged) {
      updates.push({
        id: 'aircraft-map-routes',
        data: [{
          name: `${flight.call} · ${flight.route}`,
          coords: flight.coords,
          lineStyle: { color: '#7892ab', width: 2, opacity: .75 },
          detail: `${flight.id} · ${flight.date} ${flight.takeoff}–${flight.landing}（北京时间）`,
        }],
      })
      renderAircraftMapLegend([flight])
    }
    updates.push({
      id: 'aircraft-map-trail',
      data: ratio > 0 ? [{ coords: [...flight.coords.slice(0, i + 1), point] }] : [],
    })
    updates.push({
      id: 'aircraft-map-arrows',
      data: [{
        name: `${flight.call} · ${flight.route}`,
        value: point,
        symbolRotate: C.aircraftTrackHeading(from, to),
        itemStyle: { color: '#9df7ec', borderColor: '#081525', borderWidth: 1.5 },
        detail: `${flight.id} · ${clockText}（北京时间）`,
      }],
    })
    updateAircraftChartSeries(updates)
    if (clock) clock.textContent = clockText
    if (seek) seek.setAttribute('aria-valuetext', clockText)
    if (modeBadge) {
      modeBadge.textContent = '单次飞行回放'
      modeBadge.dataset.mode = 'single'
    }
    if (status) {
      const endText = flight.endDate !== flight.date ? `${flight.endDate.slice(5)} ${flight.landing}` : flight.landing
      status.textContent = `${flight.id} · ${flight.call} · ${flight.route} · ${flight.date} ${flight.takeoff}–${endText}`
    }
  }
  function renderAircraftRecords(shown) {
    const total = content.querySelector('[data-aircraft-records-total]')
    const container = content.querySelector('[data-aircraft-records]')
    const pick = content.querySelector('[data-aircraft-flight-pick]')
    const selectedId = aircraftView.selectedFlight?.id || ''
    if (total) total.textContent = `${aircraftSelectedDaysLabel()} · ${shown.length} 条`
    if (container) {
      if (!shown.length) {
        container.innerHTML = '<div class="ua-empty">没有匹配的飞行记录。</div>'
      } else {
        const bodyRows = shown.map(flight => {
          const active = selectedId === flight.id
          const color = aircraftRouteColor(flight.route)
          return `<tr data-flight="${esc(flight.id)}" data-aircraft-row-replay="${esc(flight.id)}"${active ? ' class="is-current-flight"' : ''}>
            <td class="aircraft-pro-mono">${esc(flight.id)}</td>
            <td><span class="aircraft-pro-call-tag">${esc(flight.call)}</span></td>
            <td><span class="aircraft-pro-route-cell"><i style="background:${color}" aria-hidden="true"></i>${esc(flight.route)}</span></td>
            <td class="aircraft-pro-mono">${esc(`${flight.date} ${flight.takeoff}`)}</td>
            <td class="aircraft-pro-mono">${esc(`${flight.endDate} ${flight.landing}`)}</td>
            <td><button type="button" class="ua-quiet aircraft-pro-replay-btn" data-action="aircraft-record-replay" data-value="${esc(flight.id)}" aria-pressed="${active}" aria-label="${esc(`${flight.id} 在地图回放`)}">${spriteIcon('play')}<span>${active ? '回放中' : '回放'}</span></button></td>
          </tr>`
        }).join('')
        container.innerHTML = `<div class="ua-table-wrap business-aircraft-flight-table"><table><thead><tr><th scope="col">记录编号</th><th scope="col">ADS-B 呼号</th><th scope="col">起始 → 落地</th><th scope="col">起飞时间</th><th scope="col">落地时间</th><th scope="col">操作</th></tr></thead><tbody>${bodyRows}</tbody></table></div>`
      }
    }
    if (pick) {
      setSelectOptions(pick, [
        ['', shown.length ? '全部匹配航迹 · 总览' : '暂无可回放的飞行'],
        ...shown.map(flight => [flight.id, `${flight.date} ${flight.takeoff} · ${flight.call} · ${flight.route} · ${flight.id}`]),
      ], selectedId)
      pick.disabled = !shown.length
    }
  }
  function highlightAircraftRecordRow(selectedId) {
    content.querySelectorAll('[data-aircraft-records] tbody tr').forEach(row => {
      const active = Boolean(selectedId && row.dataset.flight === selectedId)
      row.classList.toggle('is-current-flight', active)
      const btnEl = row.querySelector('[data-action="aircraft-record-replay"]')
      if (btnEl) {
        btnEl.setAttribute('aria-pressed', String(active))
        const label = btnEl.querySelector('span')
        if (label) label.textContent = active ? '回放中' : '回放'
      }
    })
  }
  function applyEmptyAircraftMap(message) {
    stopAircraftPlayback()
    aircraftView.selectedFlight = null
    aircraftView.activeWindow = { start: 0, end: 0, tracks: [], weekdayMode: aircraftView.days.size > 0 }
    aircraftView.progress = 0
    const overviewBtn = content.querySelector('[data-action="aircraft-map-overview"]')
    const playBtn = content.querySelector('[data-action="aircraft-map-play"]')
    const seek = content.querySelector('[data-aircraft-map-seek]')
    if (overviewBtn) overviewBtn.disabled = true
    if (playBtn) playBtn.disabled = true
    if (seek) seek.disabled = true
    drawAircraftMap(true)
    const status = content.querySelector('[data-aircraft-map-status]')
    if (status) status.textContent = message
  }
  function applyAircraftWindow(start, end, position = 0, source = aircraftView.visibleTracks, weekdayMode = false) {
    stopAircraftPlayback()
    aircraftView.selectedFlight = null
    const tracks = weekdayMode
      ? source.filter(flight => {
        const [a, b] = aircraftWeekdayClip(flight, aircraftView.manualRange)
        return Math.max(a, start) < Math.min(b, end)
      })
      : source.filter(flight => flight.start < end && flight.end > start)
    aircraftView.activeWindow = { start, end, weekdayMode, tracks }
    aircraftView.progress = position / 1000
    renderAircraftRecords(tracks)
    highlightAircraftRecordRow('')
    const overviewBtn = content.querySelector('[data-action="aircraft-map-overview"]')
    const playBtn = content.querySelector('[data-action="aircraft-map-play"]')
    const seek = content.querySelector('[data-aircraft-map-seek]')
    if (overviewBtn) overviewBtn.disabled = true
    if (playBtn) playBtn.disabled = !tracks.length
    if (seek) seek.disabled = !tracks.length
    drawAircraftMap(true)
  }
  function chooseAircraftFlight(id) {
    stopAircraftPlayback()
    if (!id) {
      syncAircraftReplay()
      return
    }
    const pool = aircraftView.activeWindow?.tracks || aircraftView.visibleTracks
    const flight = pool.find(item => item.id === id) || aircraftView.visibleTracks.find(item => item.id === id)
    if (!flight) {
      syncAircraftReplay()
      return
    }
    aircraftView.activeWindow = null
    aircraftView.selectedFlight = flight
    aircraftView.progress = 0
    const pick = content.querySelector('[data-aircraft-flight-pick]')
    setSelectValue(pick, flight.id)
    highlightAircraftRecordRow(flight.id)
    const overviewBtn = content.querySelector('[data-action="aircraft-map-overview"]')
    const playBtn = content.querySelector('[data-action="aircraft-map-play"]')
    const seek = content.querySelector('[data-aircraft-map-seek]')
    if (overviewBtn) overviewBtn.disabled = false
    if (playBtn) playBtn.disabled = false
    if (seek) seek.disabled = false
    drawAircraftMap(true)
  }
  function syncAircraftReplay() {
    const { visibleTracks, days, manualRange, weekdayRange } = aircraftView
    const weekdayMode = days.size > 0
    const dailyFields = content.querySelector('[data-aircraft-daily-fields]')
    const errorEl = content.querySelector('[data-aircraft-window-error]')
    if (dailyFields) dailyFields.hidden = !weekdayMode
    if (errorEl) errorEl.textContent = ''
    if (!visibleTracks.length) {
      renderAircraftRecords([])
      applyEmptyAircraftMap('当前日期与筛选条件下没有匹配的飞行轨迹。')
      return
    }
    if (weekdayMode) {
      const clips = visibleTracks.map(flight => aircraftWeekdayClip(flight, manualRange)).filter(([a, b]) => a < b)
      if (!clips.length) {
        renderAircraftRecords([])
        applyEmptyAircraftMap('当前日期时间范围内没有匹配的飞行轨迹。')
        return
      }
      const [start, end] = weekdayRange || [Math.min(...clips.map(clip => clip[0])), Math.max(...clips.map(clip => clip[1]))]
      applyAircraftWindow(start, end, 0, visibleTracks, true)
      return
    }
    const [start, end] = manualRange || [Math.min(...visibleTracks.map(flight => flight.start)), Math.max(...visibleTracks.map(flight => flight.end))]
    applyAircraftWindow(start, end, 0, visibleTracks, false)
  }
  function syncAircraftView() {
    if (!aircraftView) return
    const { dataset, period, days } = aircraftView
    const all = dataset.flights.filter(flight => flight.date >= period[0] && flight.date <= period[1])
    const calls = [...new Set(all.map(flight => flight.call))].sort()
    if (aircraftView.call && !calls.includes(aircraftView.call)) aircraftView.call = ''
    setSelectOptions(content.querySelector('[data-aircraft-map-call]'), [['', '全部呼号'], ...calls.map(name => [name, name])], aircraftView.call)
    const callRows = all.filter(flight => !aircraftView.call || flight.call === aircraftView.call)
    const routes = [...new Set(callRows.map(flight => flight.route))].sort()
    if (aircraftView.route && !routes.includes(aircraftView.route)) aircraftView.route = ''
    setSelectOptions(content.querySelector('[data-aircraft-map-route]'), [['', '全部航线'], ...routes.map(name => [name, name])], aircraftView.route)
    const routeRows = callRows.filter(flight => !aircraftView.route || flight.route === aircraftView.route)
    const buckets = A.weekdays.map((_, index) => routeRows.filter(flight => flight.day === index))
    const allRoutesCount = new Set(all.map(flight => flight.route)).size
    const statsEl = content.querySelector('[data-aircraft-stats]')
    if (statsEl) {
      statsEl.innerHTML = [
        ['已观测呼号', calls.length],
        ['有向机场对', allRoutesCount],
        ['飞行记录', all.length],
      ].map(([label, value]) => `<span class="aircraft-pro-chip"><span>${esc(label)}</span><strong>${value}</strong></span>`).join('')
    }
    const scopeEl = content.querySelector('[data-aircraft-scope]')
    if (scopeEl) {
      scopeEl.classList.remove('is-error')
      scopeEl.textContent = `${period[0]} 至 ${period[1]}${days.size ? ' · 星期按一天叠加' : ''} · 样本 ${dataset.defaults[0]}～${dataset.defaults[1]}`
    }
    const badgeEl = content.querySelector('[data-aircraft-period-badge]')
    if (badgeEl) badgeEl.textContent = `${period[0]} 至 ${period[1]}`
    const callCountEl = content.querySelector('[data-aircraft-call-count]')
    if (callCountEl) callCountEl.textContent = `${calls.length} 个`
    const callsEl = content.querySelector('[data-aircraft-calls]')
    if (callsEl) {
      if (!calls.length) {
        callsEl.innerHTML = '<p class="ua-context">当前日期没有飞行记录。</p>'
      } else {
        const callStats = calls.map(name => {
          const rows = all.filter(flight => flight.call === name)
          const callRoutes = [...new Set(rows.map(flight => flight.route))].sort()
          return { name, count: rows.length, routes: callRoutes, color: aircraftRouteColor(callRoutes[0] || '') }
        })
        const maxCall = Math.max(1, ...callStats.map(item => item.count))
        callsEl.innerHTML = [
          `<button type="button" class="ua-quiet aircraft-pro-call-card is-all" data-action="aircraft-call" data-value="" aria-pressed="${!aircraftView.call}">
            <span class="aircraft-pro-call-top"><strong>全部呼号</strong><small>${all.length} 次</small></span>
            <span class="aircraft-pro-call-sub">覆盖 ${calls.length} 个观测呼号 · ${allRoutesCount} 条航线</span>
          </button>`,
          ...callStats.map(({ name, count, routes: callRoutes, color }) => {
            const pct = all.length ? (count * 100 / all.length).toFixed(1) : '0.0'
            const barWidth = (count / maxCall * 100).toFixed(1)
            return `<button type="button" class="ua-quiet aircraft-pro-call-card" data-action="aircraft-call" data-value="${esc(name)}" aria-pressed="${aircraftView.call === name}">
              <span class="aircraft-pro-call-top"><strong>${esc(name)}</strong><small>${count} 次 · ${pct}%</small></span>
              <span class="aircraft-pro-call-route"><i style="background:${color}" aria-hidden="true"></i><span>${esc(callRoutes.join(' / '))}</span></span>
              <span class="aircraft-pro-micro-bar" aria-hidden="true"><i style="width:${barWidth}%;background:${color}"></i></span>
            </button>`
          }),
        ].join('')
      }
    }
    const headingEl = content.querySelector('[data-aircraft-pattern-heading]')
    if (headingEl) headingEl.textContent = `${aircraftView.call ? `${aircraftView.call} · ` : ''}航线与时间规律`
    const metaEl = content.querySelector('[data-aircraft-pattern-meta]')
    if (metaEl) {
      const hasSubFilter = Boolean(aircraftView.call || aircraftView.route || days.size)
      metaEl.innerHTML = `<span class="ua-context">当前 ${routeRows.length} 条样本</span>${hasSubFilter ? '<button type="button" class="ua-link" data-action="aircraft-clear-pattern">清除筛选</button>' : ''}`
    }
    const routesEl = content.querySelector('[data-aircraft-routes]')
    if (routesEl) {
      routesEl.innerHTML = [
        `<button type="button" class="ua-quiet aircraft-pro-route-pill" data-action="aircraft-route" data-value="" aria-pressed="${!aircraftView.route}"><span>全部航线</span><small>${callRows.length}</small></button>`,
        ...routes.map(name => {
          const count = callRows.filter(flight => flight.route === name).length
          const color = aircraftRouteColor(name)
          return `<button type="button" class="ua-quiet aircraft-pro-route-pill" data-action="aircraft-route" data-value="${esc(name)}" aria-pressed="${aircraftView.route === name}"><i style="background:${color}" aria-hidden="true"></i><span>${esc(name)}</span><small>${count} 次</small></button>`
        }),
      ].join('')
    }
    const maxDay = Math.max(1, ...buckets.map(rows => rows.length))
    const weekEl = content.querySelector('[data-aircraft-week]')
    if (weekEl) {
      weekEl.innerHTML = A.weekdays.map((name, index) => {
        const count = buckets[index].length
        const pressed = days.has(index)
        const sharePct = routeRows.length ? Math.round(count * 100 / routeRows.length) : 0
        const barPct = count ? Math.max(8, Math.round(count * 100 / maxDay)) : 0
        const isPeak = count > 0 && count === maxDay
        return `<button type="button" class="ua-quiet aircraft-pro-week-btn${isPeak ? ' is-peak' : ''}" data-action="aircraft-day" data-value="${index}" aria-pressed="${pressed}"${!count && !pressed ? ' disabled' : ''}>
          <span class="aircraft-pro-week-top"><span>${name}</span><small>${sharePct}%</small></span>
          <strong>${count}</strong>
          <span class="aircraft-pro-week-bar" aria-hidden="true"><i style="width:${barPct}%"></i></span>
        </button>`
      }).join('')
    }
    const patternsEl = content.querySelector('[data-aircraft-patterns]')
    if (patternsEl) {
      const patternRows = buckets.map((rows, index) => {
        if (!rows.length) return null
        const active = days.has(index)
        return `<tr${active ? ' class="is-day-active"' : ''}>
          <td><button type="button" class="aircraft-pro-day-tag" data-action="aircraft-day" data-value="${index}" aria-pressed="${active}">${A.weekdays[index]}</button></td>
          <td class="aircraft-pro-mono"><strong>${rows.length}</strong></td>
          <td>${aircraftDayTimelineMarkup(rows)}</td>
          <td>${aircraftSlotChips(rows, 'takeoff', 'takeoff')}</td>
          <td>${aircraftSlotChips(rows, 'landing', 'landing')}</td>
        </tr>`
      }).filter(Boolean)
      patternsEl.innerHTML = patternRows.length
        ? `<div class="ua-table-wrap aircraft-pro-pattern-table"><table><thead><tr>
            <th scope="col">起飞星期</th>
            <th scope="col">样本</th>
            <th scope="col"><div class="aircraft-pro-timeline-head"><span>24h 活动带（北京时间）</span><small><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></small></div></th>
            <th scope="col">观测到的起飞时段</th>
            <th scope="col">观测到的落地时段</th>
          </tr></thead><tbody>${patternRows.join('')}</tbody></table></div>`
        : '<div class="ua-empty">没有可统计的样本。</div>'
    }
    const clearDays = content.querySelector('[data-aircraft-clear-days]')
    if (clearDays) {
      clearDays.checked = !days.size
      clearDays.closest('label')?.classList.toggle('is-checked', !days.size)
    }
    content.querySelectorAll('[data-aircraft-day]').forEach(input => {
      const checked = days.has(Number(input.dataset.aircraftDay))
      input.checked = checked
      input.closest('label')?.classList.toggle('is-checked', checked)
    })
    aircraftView.visibleTracks = routeRows.filter(aircraftMatches)
    syncAircraftReplay()
    updateAircraftDrilldownBanner()
  }
  function stepAircraftPlayback(now) {
    const view = aircraftView
    if (!view) return
    if (view.lastFrame !== null) {
      const durationMs = 5000 / (view.rate || 1)
      view.progress = Math.min(1, view.progress + (now - view.lastFrame) / durationMs)
      drawAircraftMap(false)
      if (view.progress >= 1) {
        stopAircraftPlayback()
        return
      }
    }
    view.lastFrame = now
    view.frame = requestAnimationFrame(stepAircraftPlayback)
  }
  function updateAircraftDrilldownBanner() {
    const bar = content.querySelector('[data-aircraft-drilldown]')
    const textEl = content.querySelector('[data-aircraft-drilldown-text]')
    if (!bar || !textEl) return
    if (!aircraftView?.drilldownLabel) {
      bar.hidden = true
      textEl.textContent = ''
      return
    }
    const count = aircraftView.activeWindow?.tracks.length ?? aircraftView.visibleTracks.length
    bar.hidden = false
    textEl.textContent = `已联动上方筛选：${aircraftView.drilldownLabel}（当前匹配 ${count} 条飞行记录）`
  }
  function applyAircraftChartFilter(filter) {
    if (!aircraftView || !filter) return
    const { kind, value, label } = filter
    if (kind === 'call') {
      aircraftView.call = value
      aircraftView.route = ''
    } else if (kind === 'route') {
      aircraftView.call = ''
      aircraftView.route = value
    } else if (kind === 'origin') {
      aircraftView.origin = value
      aircraftView.destination = ''
      setSelectValue(content.querySelector('[data-aircraft-origin]'), value)
      setSelectValue(content.querySelector('[data-aircraft-destination]'), '')
    } else if (kind === 'destination') {
      aircraftView.destination = value
      aircraftView.origin = ''
      setSelectValue(content.querySelector('[data-aircraft-destination]'), value)
      setSelectValue(content.querySelector('[data-aircraft-origin]'), '')
    } else if (kind === 'day') {
      aircraftView.days.clear()
      aircraftView.days.add(Number(value))
      aircraftView.weekdayRange = null
    }
    aircraftView.drilldownLabel = label || ''
    syncAircraftView()
  }
  function setActiveSidebarView(viewId) {
    state.view = viewId
    nav.querySelector('[aria-current="location"]')?.removeAttribute('aria-current')
    nav.querySelector(`a[data-view="${viewId}"]`)?.setAttribute('aria-current', 'location')
  }
  function radarModeTag(mode) {
    if (!mode) return '<span class="radar-pro-mode-tag is-unknown">未确认</span>'
    return `<span class="radar-pro-mode-tag" data-mode="${esc(mode)}">${esc(mode)}</span>`
  }
  function renderRadarProfessional() {
    const { dataset, time, showEquipment, mode, kind } = radarView
    const { emitterCode, category, latestTime, timeWindow, points, modes, paramKinds, devices, deviceSource, durationSeconds } = dataset
    const mapOverlay = `<div class="radar-pro-map-hud">
        <span class="radar-pro-state-badge" data-radar-state-badge>实测点位 #${points.length}</span>
        <span class="radar-pro-hud-text" data-radar-hud-text role="status"></span>
      </div>
      <div class="radar-pro-map-legend" aria-label="地图图例">
        <span class="radar-pro-legend-pill"><i style="background:#6fe1dc" aria-hidden="true"></i>观测航迹</span>
        <span class="radar-pro-legend-pill"><i style="background:#64b8ff" aria-hidden="true"></i>M-01 点位</span>
        <span class="radar-pro-legend-pill"><i style="background:#e494d3" aria-hidden="true"></i>M-02 点位</span>
        <span class="radar-pro-legend-pill"><i style="background:#ffda83" aria-hidden="true"></i>当前航向</span>
        <button type="button" class="radar-pro-legend-pill is-interactive" data-action="radar-toggle-layer" data-radar-legend-device aria-pressed="${showEquipment}"><i style="background:#b6c7ff" aria-hidden="true"></i>截获设备</button>
      </div>
      <div class="business-playhead-popup radar-pro-popup" data-radar-popup aria-label="当前观测点信息">
        <time data-radar-popup-time></time>
        <dl>
          <dt>坐标</dt><dd data-radar-popup-coord></dd>
          <dt>模式</dt><dd data-radar-popup-mode></dd>
          <dt>载频</dt><dd data-radar-popup-rf></dd>
        </dl>
      </div>`
    const pointPills = points.map(point => `
      <button type="button" class="ua-quiet radar-pro-point-pill" data-action="radar-point" data-value="${point.index}" aria-pressed="${point.index === points.length - 1}" aria-label="观测点 ${point.seq} ${point.time}">
        <i class="radar-pro-mode-dot" data-mode="${esc(point.mode || 'unknown')}" aria-hidden="true"></i>
        <strong>#${point.seq}</strong>
        <span>${point.time.slice(0, 5)}</span>
      </button>`).join('')
    const locationRows = [...points].reverse().map(point => `
      <tr data-radar-point-row="${point.index}"${point.index === points.length - 1 ? ' class="is-current"' : ''}>
        <td class="radar-pro-mono"><span class="radar-pro-seq-badge">${point.seq}</span></td>
        <td class="radar-pro-mono"><button type="button" class="ua-link radar-pro-time-btn" data-action="radar-point" data-value="${point.index}">${esc(point.time)}</button></td>
        <td class="radar-pro-mono">${esc(point.coordText)}</td>
        <td>${radarModeTag(point.mode)}</td>
      </tr>`).join('')
    const gisPanel = profileSection('radar-gis', `
      <div class="radar-pro-workbench">
        <div class="radar-pro-map-col">
          <div class="radar-pro-map-stage" data-radar-map-stage>
            ${chart(C.radarTrackMap(dataset, { time, showEquipment }), '雷达辐射源 GIS 定位回放地图，可拖动和缩放', 404, { attributionBelow: true, overlay: mapOverlay })}
          </div>
          <div class="radar-pro-playback">
            <button type="button" class="ua-quiet radar-pro-play-btn" data-action="radar-play" aria-label="播放定位回放">${spriteIcon('play')}<span>播放</span></button>
            <output class="radar-pro-clock" data-radar-clock>${dataset.formatTime(time)}</output>
            <input type="range" min="0" max="${durationSeconds}" value="${time}" data-radar-seek aria-label="回放时间轴">
            <div class="radar-pro-rates" role="group" aria-label="回放倍速">${[1, 2, 4].map(rate => `<button type="button" class="ua-quiet" data-action="radar-rate" data-value="${rate}" aria-pressed="${rate === 1}">${rate}×</button>`).join('')}</div>
          </div>
          <div class="radar-pro-point-bar">
            <div class="radar-pro-point-pills" role="group" aria-label="快捷定位观测点">${pointPills}</div>
            <span class="ua-context">${esc(timeWindow)}（北京时间）· 点位之间为模拟插值</span>
          </div>
        </div>
        <section class="radar-pro-locations-col" aria-label="定位记录">
          <div class="radar-pro-subhead">
            <h4>定位记录</h4>
            <span class="radar-pro-count-badge">${points.length} 条实测</span>
          </div>
          <div class="ua-table-wrap radar-pro-table-wrap" data-radar-locations>
            <table>
              <thead><tr><th scope="col">点位</th><th scope="col">观测时间</th><th scope="col">地理坐标</th><th scope="col">关联模式</th></tr></thead>
              <tbody>${locationRows}</tbody>
            </table>
          </div>
          <p class="ua-context radar-pro-subnote">点击地图编号点位或表中观测时间，可定位回放并自动联动工作模式参数。</p>
        </section>
      </div>`,
      `<div class="business-panel-actions">
        <label class="radar-pro-layer-toggle${showEquipment ? ' is-checked' : ''}" data-radar-layer-wrap>
          <input type="checkbox" data-radar-layer${showEquipment ? ' checked' : ''}>
          <span>显示截获设备</span>
        </label>
        ${fullscreen()}
      </div>`)
    const modeOptions = modes.map(item => `<option value="${esc(item.id)}"${item.id === mode ? ' selected' : ''}>${esc(item.label)} · ${esc(item.role)}</option>`).join('')
    const kindButtons = paramKinds.map(item => `
      <button type="button" class="ua-quiet radar-pro-kind-btn" data-action="radar-param-kind" data-value="${esc(item.id)}" aria-pressed="${item.id === kind}">
        <strong>${esc(item.label)}</strong>
        <span>${esc(item.name)}</span>
      </button>`).join('')
    const modesPanel = profileSection('radar-modes', `
      <div class="radar-pro-mode-toolbar">
        <div class="radar-pro-mode-picker">
          <label class="radar-pro-inline-field">
            <span>工作模式</span>
            <select data-radar-mode aria-label="工作模式">${modeOptions}</select>
          </label>
          <span class="radar-pro-mode-summary" data-radar-mode-summary></span>
        </div>
        <div class="radar-pro-kind-tabs" role="group" aria-label="参数类型">${kindButtons}</div>
      </div>
      <div class="radar-pro-param-notice" data-radar-param-notice role="status" hidden></div>
      <div class="radar-pro-mode-grid">
        <div class="radar-pro-param-table-col">
          <div class="radar-pro-subhead">
            <h4 data-radar-param-table-title>参数实测记录</h4>
            <span class="ua-context" data-radar-param-count></span>
          </div>
          <div class="ua-table-wrap radar-pro-table-wrap" data-radar-param-table></div>
        </div>
        <article class="radar-pro-chart-card">
          <div class="radar-pro-subhead">
            <h4 data-radar-param-chart-title>参数观测范围</h4>
            <span class="ua-context">点击区间条可联动定位观测点</span>
          </div>
          <div data-radar-param-chart-stage>${chart(C.radarParamChart(dataset, mode, kind, time), '工作模式雷达参数观测范围分布', 248)}</div>
        </article>
      </div>`,
      `<div class="radar-pro-mode-meta">
        <span class="radar-pro-sync-pill is-follow" data-radar-follow-pill>跟随回放联动</span>
        <button type="button" class="ua-quiet radar-pro-follow-btn" data-action="radar-follow" data-radar-follow-btn hidden>恢复跟随</button>
        <span class="ua-context" data-radar-param-source></span>
      </div>`)
    const devicesPanel = profileSection('radar-devices', `
      <div class="radar-pro-device-toolbar">
        <p class="radar-pro-device-scope">目标编号 <strong data-radar-device-target>${esc(emitterCode)}</strong></p>
        <label class="radar-pro-inline-field">
          <span>设备编号</span>
          <select data-radar-device-code aria-label="设备编号"></select>
        </label>
      </div>
      <div class="ua-table-wrap radar-pro-table-wrap radar-pro-device-history" data-radar-device-history tabindex="0" role="region" aria-label="截获设备观测记录">
        <table aria-label="所选截获设备的历史观测">
          <thead><tr>
            <th scope="col" aria-sort="descending">观测时间</th>
            <th scope="col">经度（°）</th>
            <th scope="col">纬度（°）</th>
            <th scope="col">高度（m）</th>
          </tr></thead>
          <tbody data-radar-device-rows></tbody>
        </table>
      </div>
      <div class="radar-pro-device-pagination" data-radar-device-pagination>
        <span data-radar-device-status role="status"></span>
        <div class="radar-pro-device-controls">
          <label class="radar-pro-inline-field">
            <span>每页</span>
            <select data-radar-device-pagesize aria-label="每页条数">
              <option value="10">10</option>
              <option value="50" selected>50</option>
              <option value="100">100</option>
            </select>
            <span>条</span>
          </label>
          <button type="button" class="ua-quiet" data-action="radar-device-prev">上一页</button>
          <button type="button" class="ua-quiet" data-action="radar-device-next">下一页</button>
        </div>
      </div>`,
      `<span class="ua-context">来源表 ${esc(deviceSource)} · 地图展示各设备最近一次观测位置</span>`)
    return `<div class="ua-content-head radar-pro-head">
        <div class="radar-pro-head-left">
          <h3>专业视图</h3>
          <div class="radar-pro-summary-chips" aria-label="雷达辐射源概况">
            <span class="radar-pro-chip"><span>辐射源</span><strong>${esc(emitterCode)}</strong></span>
            <span class="radar-pro-chip"><span>分类</span><strong>${esc(category)}</strong></span>
            <span class="radar-pro-chip"><span>观测点位</span><strong>${points.length}</strong></span>
            <span class="radar-pro-chip"><span>工作模式</span><strong>${modes.length}</strong></span>
            <span class="radar-pro-chip"><span>截获设备</span><strong>${devices.length}</strong></span>
          </div>
        </div>
        <span class="ua-context">最近观测：${esc(latestTime)} · 虚构样例，北京时间 UTC+8</span>
      </div>
      <div class="business-profile radar-pro-root">
        ${gisPanel}${modesPanel}${devicesPanel}
      </div>`
  }
  function mountRadarProfessional() {
    if (!radarView) return
    const mapElement = content.querySelector('[data-radar-map-stage] [data-chart]')
    const paramElement = content.querySelector('[data-radar-param-chart-stage] [data-chart]')
    if (mapElement) {
      radarView.mapId = mapElement.id
      radarView.mapChart = instances.get(mapElement.id)
      radarView.popup = mapElement.parentElement.querySelector('[data-radar-popup]')
    }
    if (paramElement) {
      radarView.paramChartId = paramElement.id
      radarView.paramChart = instances.get(paramElement.id)
    }
    renderRadarDevicePage(null, 1)
    drawRadarView(true)
  }
  function renderRadarDevicePage(code = null, pageNum = 1) {
    if (!radarView) return
    const { dataset, devicePage } = radarView
    const data = dataset.queryInterceptDevices({ deviceCode: code, pageNum, pageSize: devicePage.pageSize })
    const selector = content.querySelector('[data-radar-device-code]')
    if (selector && data.deviceCodes !== undefined) {
      selector.innerHTML = data.deviceCodes.length
        ? data.deviceCodes.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join('')
        : '<option value="">无设备</option>'
      selector.disabled = !data.deviceCodes.length
    }
    devicePage.initialized = true
    devicePage.code = data.deviceCode
    devicePage.pageNum = data.pageNum
    if (data.total !== undefined) devicePage.total = data.total
    setSelectValue(selector, data.deviceCode ?? '')
    const targetEl = content.querySelector('[data-radar-device-target]')
    if (targetEl) targetEl.textContent = data.targetNumber ?? dataset.emitterCode
    const body = content.querySelector('[data-radar-device-rows]')
    if (body) {
      body.innerHTML = data.records.length
        ? data.records.map(record => `
            <tr data-radar-device-row="${esc(data.deviceCode ?? '')}">
              <td class="radar-pro-mono">${esc(record.time)}</td>
              <td class="radar-pro-mono">${esc(record.longitude)}</td>
              <td class="radar-pro-mono">${esc(record.latitude)}</td>
              <td class="radar-pro-mono">${record.altitude == null ? '—' : esc(record.altitude)}</td>
            </tr>`).join('')
        : '<tr><td colspan="4" class="radar-pro-empty-row">暂无截获观测记录</td></tr>'
    }
    const pageCount = Math.ceil(devicePage.total / data.pageSize)
    const statusEl = content.querySelector('[data-radar-device-status]')
    if (statusEl) {
      statusEl.textContent = pageCount
        ? `共 ${devicePage.total} 条 · 第 ${data.pageNum} / ${pageCount} 页`
        : '共 0 条'
    }
    const prevBtn = content.querySelector('[data-action="radar-device-prev"]')
    const nextBtn = content.querySelector('[data-action="radar-device-next"]')
    const sizeSelect = content.querySelector('[data-radar-device-pagesize]')
    if (prevBtn) prevBtn.disabled = data.pageNum <= 1
    if (nextBtn) nextBtn.disabled = data.pageNum >= pageCount
    if (sizeSelect) sizeSelect.disabled = !devicePage.total
    const historyWrap = content.querySelector('[data-radar-device-history]')
    if (historyWrap) historyWrap.scrollTop = 0
  }
  function positionRadarPopup() {
    if (!radarView?.popup || !radarView.mapChart) return
    const { popup, mapChart, exactIndex, currentCoord, dataset } = radarView
    if (exactIndex < 0 || !currentCoord) {
      popup.hidden = true
      return
    }
    const [x, y] = mapChart.convertToPixel({ geoIndex: 0 }, currentCoord) || []
    const width = mapChart.getWidth(), height = mapChart.getHeight()
    popup.hidden = !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height
    if (popup.hidden) return
    const pw = popup.offsetWidth || 196, ph = popup.offsetHeight || 96
    const minX = 8, maxX = Math.max(minX, width - pw - 8)
    const minY = 48, maxY = Math.max(minY, height - ph - 44)
    const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val))
    const obstacles = [
      ...dataset.points.filter(p => p.index !== exactIndex).map(p => mapChart.convertToPixel({ geoIndex: 0 }, p.coord)),
      ...(radarView.showEquipment ? dataset.devices.map(d => mapChart.convertToPixel({ geoIndex: 0 }, d.coord)) : []),
    ].filter(pos => Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[1]))
    const candidates = [
      [x + 18, y + 16],
      [x - pw / 2, y + 42],
      [x - pw - 16, y + 18],
      [x + 18, y - ph - 16],
      [x - pw - 16, y - ph - 16],
    ].map(([rawX, rawY]) => {
      const left = clamp(rawX, minX, maxX), top = clamp(rawY, minY, maxY)
      let score = Math.abs(left - rawX) * 0.6 + Math.abs(top - rawY) * 0.6
      if (x >= left - 20 && x <= left + pw + 20 && y >= top - 28 && y <= top + ph + 20) score += 280
      for (const [ox, oy] of obstacles) {
        if (ox >= left - 22 && ox <= left + pw + 22 && oy >= top - 22 && oy <= top + ph + 22) score += 220
      }
      return { left, top, score }
    })
    candidates.sort((a, b) => a.score - b.score)
    popup.style.left = `${Math.round(candidates[0].left)}px`
    popup.style.top = `${Math.round(candidates[0].top)}px`
  }
  function updateRadarMapSeries(seriesUpdates) {
    const option = chartOptions.get(radarView.mapId)
    if (option) {
      for (const patch of seriesUpdates) {
        const targetSeries = option.series.find(item => item.id === patch.id)
        if (targetSeries) targetSeries.data = patch.data
      }
    }
    radarView.mapChart?.setOption({ series: seriesUpdates })
  }
  function renderRadarParameters(currentSeconds, exactIndex, force = false) {
    if (!radarView) return
    const { dataset, mode, kind, follow } = radarView
    const paramKey = `${mode}|${kind}|${currentSeconds}|${exactIndex}|${follow}`
    if (!force && radarView.lastParamKey === paramKey) return
    radarView.lastParamKey = paramKey
    const modeMeta = dataset.modes.find(item => item.id === mode) || dataset.modes[0]
    const kindMeta = dataset.paramKinds.find(item => item.id === kind) || dataset.paramKinds[0]
    const sourceEl = content.querySelector('[data-radar-param-source]')
    if (sourceEl) sourceEl.textContent = `来源表 ${dataset.modeSource} · 模式观测范围（虚构样例）`
    const summaryEl = content.querySelector('[data-radar-mode-summary]')
    if (summaryEl) summaryEl.textContent = `${modeMeta.summary}`
    const followPill = content.querySelector('[data-radar-follow-pill]')
    const followBtn = content.querySelector('[data-radar-follow-btn]')
    if (followPill) {
      followPill.textContent = follow ? '跟随回放联动' : '已手动锁定模式'
      followPill.classList.toggle('is-follow', follow)
      followPill.classList.toggle('is-manual', !follow)
    }
    if (followBtn) followBtn.hidden = follow
    const tableTitleEl = content.querySelector('[data-radar-param-table-title]')
    if (tableTitleEl) tableTitleEl.textContent = `${modeMeta.label} · ${kindMeta.label} 模式观测范围`
    const chartTitleEl = content.querySelector('[data-radar-param-chart-title]')
    if (chartTitleEl) chartTitleEl.textContent = `${modeMeta.label} · ${kindMeta.label} ${kindMeta.name}范围（${kindMeta.unit}）`
    const matched = (dataset.modeObservations || []).filter(obs => obs.mode === modeMeta.id)
    const countEl = content.querySelector('[data-radar-param-count]')
    if (countEl) countEl.textContent = `共 ${matched.length} 条记录`
    const activePoint = exactIndex >= 0 ? dataset.points[exactIndex] : null
    const noticeEl = content.querySelector('[data-radar-param-notice]')
    if (noticeEl) {
      if (activePoint && !activePoint.mode) {
        noticeEl.hidden = false
        noticeEl.textContent = `当前回放停留在观测点 #${activePoint.seq}（${activePoint.time}），该点位工作模式未确认，暂未匹配参数记录。`
      } else if (activePoint && activePoint.mode !== modeMeta.id) {
        noticeEl.hidden = false
        noticeEl.textContent = `当前观测点 #${activePoint.seq}（${activePoint.time}）关联模式为 ${activePoint.mode}，下方正在手动查看 ${modeMeta.id} 参数范围。`
      } else {
        noticeEl.hidden = true
        noticeEl.textContent = ''
      }
    }
    const tableWrap = content.querySelector('[data-radar-param-table]')
    if (tableWrap) {
      const unitHeading = `${kindMeta.label}（${kindMeta.unit}）`
      const rowsHtml = matched.map(obs => {
        const [minVal, maxVal] = obs[kindMeta.id]
        const current = obs.seconds === currentSeconds
        return `<tr data-radar-point-row="${obs.pointIndex}"${current ? ' class="is-current"' : ''}>
          <td class="radar-pro-mono"><button type="button" class="ua-link radar-pro-time-btn" data-action="radar-point" data-value="${obs.pointIndex}">${esc(obs.time)}</button></td>
          <td class="radar-pro-mono"><strong>${esc(minVal)}</strong></td>
          <td class="radar-pro-mono"><strong>${esc(maxVal)}</strong></td>
        </tr>`
      }).join('')
      tableWrap.innerHTML = matched.length
        ? `<table aria-label="模式参数范围"><thead><tr><th scope="col">观测时间</th><th scope="col">${esc(`${unitHeading} 最小值`)}</th><th scope="col">${esc(`${unitHeading} 最大值`)}</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
        : '<div class="ua-empty">当前工作模式下暂无参数范围记录。</div>'
    }
    content.querySelectorAll('[data-action="radar-param-kind"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.value === kindMeta.id))
    })
    if (radarView.paramChart && !radarView.paramChart.isDisposed()) {
      const paramOption = C.radarParamChart(dataset, modeMeta.id, kindMeta.id, currentSeconds)
      chartOptions.set(radarView.paramChartId, paramOption)
      radarView.paramChart.setOption(paramOption, true)
    }
  }
  function syncRadarLayerControls() {
    if (!radarView) return
    const { showEquipment } = radarView
    const checkbox = content.querySelector('[data-radar-layer]')
    if (checkbox) checkbox.checked = showEquipment
    content.querySelector('[data-radar-layer-wrap]')?.classList.toggle('is-checked', showEquipment)
    content.querySelector('[data-radar-legend-device]')?.setAttribute('aria-pressed', String(showEquipment))
  }
  function drawRadarView(forceParams = false) {
    if (!radarView) return
    const { dataset, time, showEquipment, focusDeviceId, follow } = radarView
    const computed = C.radarMapState(dataset, { time, showEquipment, focusDeviceId })
    const { clamped, exactIndex, coord, series } = computed
    radarView.time = clamped
    radarView.exactIndex = exactIndex
    radarView.currentCoord = coord
    const activePoint = exactIndex >= 0 ? dataset.points[exactIndex] : null
    if (activePoint && follow && activePoint.mode && radarView.mode !== activePoint.mode) {
      radarView.mode = activePoint.mode
      setSelectValue(content.querySelector('[data-radar-mode]'), activePoint.mode)
    }
    updateRadarMapSeries(series)
    const seek = content.querySelector('[data-radar-seek]')
    if (seek) {
      const pct = (clamped / dataset.durationSeconds * 100).toFixed(1)
      seek.value = String(clamped)
      seek.style.setProperty('--playback-progress', `${pct}%`)
      seek.setAttribute('aria-valuetext', dataset.formatTime(clamped))
    }
    const clock = content.querySelector('[data-radar-clock]')
    const timeText = dataset.formatTime(clamped)
    if (clock) clock.textContent = activePoint ? timeText : `${timeText} · 模拟回放`
    const badge = content.querySelector('[data-radar-state-badge]')
    if (badge) {
      badge.textContent = activePoint ? `实测点位 #${activePoint.seq}` : '模拟回放'
      badge.dataset.state = activePoint ? 'exact' : 'interp'
    }
    const hudText = content.querySelector('[data-radar-hud-text]')
    if (hudText) {
      const coordLabel = `${coord[0].toFixed(4)}°, ${coord[1].toFixed(4)}°`
      hudText.textContent = activePoint
        ? `${timeText} · 坐标 ${coordLabel} · 模式 ${activePoint.mode || '未确认'}`
        : `${timeText} · 插值坐标 ${coordLabel}`
    }
    if (radarView.popup) {
      if (activePoint) {
        radarView.popup.querySelector('[data-radar-popup-time]').textContent = `#${activePoint.seq} · ${activePoint.time} 北京时间`
        radarView.popup.querySelector('[data-radar-popup-coord]').textContent = activePoint.coordText
        radarView.popup.querySelector('[data-radar-popup-mode]').textContent = activePoint.mode || '未确认'
        radarView.popup.querySelector('[data-radar-popup-rf]').textContent = activePoint.rfRangeText || '未确认'
      }
      positionRadarPopup()
    }
    content.querySelectorAll('.radar-pro-point-pill[data-action="radar-point"]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.value) === exactIndex))
    })
    content.querySelectorAll('[data-radar-locations] tbody tr[data-radar-point-row]').forEach(row => {
      row.classList.toggle('is-current', Number(row.dataset.radarPointRow) === exactIndex)
    })
    syncRadarLayerControls()
    renderRadarParameters(clamped, exactIndex, forceParams)
  }
  function jumpRadarPoint(pointIndex) {
    if (!radarView) return
    const point = radarView.dataset.points[pointIndex]
    if (!point) return
    stopRadarPlayback()
    radarView.time = point.t
    radarView.follow = true
    drawRadarView()
  }
  function toggleRadarDeviceFocus(deviceId, scrollToMap = false) {
    if (!radarView) return
    if (radarView.focusDeviceId === deviceId && radarView.showEquipment) {
      radarView.focusDeviceId = ''
    } else {
      radarView.focusDeviceId = deviceId
      radarView.showEquipment = true
    }
    drawRadarView()
    if (scrollToMap) {
      const mapStage = content.querySelector('[data-radar-map-stage]')
      const behavior = !global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'
      mapStage?.scrollIntoView({ block: 'nearest', behavior })
    }
  }
  function setRadarPlayLabel(playing) {
    const button = content.querySelector('[data-action="radar-play"]')
    if (!button) return
    button.innerHTML = `${spriteIcon(playing ? 'pause' : 'play')}<span>${playing ? '暂停' : '播放'}</span>`
    button.setAttribute('aria-label', playing ? '暂停定位回放' : '播放定位回放')
  }
  function stopRadarPlayback() {
    if (!radarView?.frame) return
    cancelAnimationFrame(radarView.frame)
    radarView.frame = 0
    radarView.lastFrame = null
    setRadarPlayLabel(false)
  }
  function stepRadarPlayback(now) {
    const view = radarView
    if (!view) return
    if (view.lastFrame !== null) {
      const durationMs = 6000 / (view.rate || 1)
      const delta = (now - view.lastFrame) / durationMs * view.dataset.durationSeconds
      const current = Number.isFinite(view.floatTime) ? view.floatTime : view.time
      view.floatTime = Math.min(view.dataset.durationSeconds, current + delta)
      view.time = Math.round(view.floatTime)
      drawRadarView()
      if (view.time >= view.dataset.durationSeconds) {
        stopRadarPlayback()
        return
      }
    }
    view.lastFrame = now
    view.frame = requestAnimationFrame(stepRadarPlayback)
  }
  function commActiveSignals(dataset, tick) {
    return dataset.signals.filter(signal => signal.from <= tick && tick <= signal.to)
  }
  function commLatestSnapshot(signal, tick, records) {
    if (!signal || tick < signal.from || tick > signal.to) return null
    let latest = null
    for (const item of records) {
      if (item.time <= tick) latest = item
    }
    return latest
  }
  function commThreatBadge(threat, text) {
    return `<span class="comm-pro-threat-tag" data-level="${esc(threat)}">${esc(text)}</span>`
  }
  function renderCommProfessional() {
    const { dataset, time, selectedSignalId } = commView
    const { targetCode, addressCode, reportModel, latestTime, timeWindow, points, signals, signalSpan, signalTypes, durationSeconds, dataSource } = dataset
    const mapOverlay = `<div class="comm-pro-map-hud">
        <span class="comm-pro-state-badge" data-comm-state-badge>实测点位 #${points.length}</span>
        <span class="comm-pro-hud-text" data-comm-hud-text role="status"></span>
        <span class="comm-pro-hud-signals" data-comm-hud-signals aria-label="同时段关联信号"></span>
      </div>
      <div class="comm-pro-map-legend" aria-label="地图图例">
        <span class="comm-pro-legend-pill"><i style="background:#67ddd4" aria-hidden="true"></i>通信轨迹</span>
        <span class="comm-pro-legend-pill"><i style="background:#83e1dc" aria-hidden="true"></i>常规点位</span>
        <span class="comm-pro-legend-pill"><i style="background:#e8bb51" aria-hidden="true"></i>威胁升级点位</span>
        <span class="comm-pro-legend-pill"><i style="background:#ffdb80" aria-hidden="true"></i>当前航向</span>
      </div>
      <div class="business-playhead-popup comm-pro-popup" data-comm-popup aria-label="当前观测点上报详情">
        <time data-comm-popup-time></time>
        <dl>
          <dt>频段</dt><dd data-comm-popup-spectrum></dd>
          <dt>传输系统</dt><dd data-comm-popup-system></dd>
          <dt>网络编号</dt><dd data-comm-popup-network></dd>
          <dt>威胁等级</dt><dd data-comm-popup-threat></dd>
          <dt>经纬度</dt><dd data-comm-popup-coord></dd>
        </dl>
      </div>`
    const pointPills = points.map(point => `
      <button type="button" class="ua-quiet comm-pro-point-pill" data-action="comm-point" data-value="${point.index}" aria-pressed="${point.index === points.length - 1}" aria-label="观测点 ${point.seq}，${point.time}">
        <i class="comm-pro-point-dot" data-threat="${point.threat}" aria-hidden="true"></i>
        <strong>#${point.seq}</strong>
        <span>${point.time.slice(0, 5)}</span>
      </button>`).join('')
    const trackPanel = profileSection('comm-track', `
      <div class="comm-pro-workbench">
        <div class="comm-pro-map-col">
          <div class="comm-pro-map-stage" data-comm-map-stage>
            ${chart(C.commTrackMap(dataset, { time }), '通信目标 GIS 轨迹与截获位置回放地图，可拖动和缩放', 404, { attributionBelow: true, overlay: mapOverlay })}
          </div>
          <div class="comm-pro-playback">
            <button type="button" class="ua-quiet comm-pro-play-btn" data-action="comm-play" aria-label="播放轨迹回放">${spriteIcon('play')}<span>播放</span></button>
            <output class="comm-pro-clock" data-comm-clock>${dataset.formatTime(time)}</output>
            <input type="range" min="0" max="${durationSeconds}" value="${time}" data-comm-seek aria-label="轨迹时间轴">
            <div class="comm-pro-rates" role="group" aria-label="回放倍速">${[1, 2, 4].map(rate => `<button type="button" class="ua-quiet" data-action="comm-rate" data-value="${rate}" aria-pressed="${rate === 1}">${rate}×</button>`).join('')}</div>
          </div>
          <div class="comm-pro-point-bar">
            <div class="comm-pro-point-pills" role="group" aria-label="快捷定位观测点">${pointPills}</div>
            <span class="ua-context">${esc(timeWindow)}（北京时间）· 点与点之间显示模拟插值</span>
          </div>
        </div>
        <aside class="comm-pro-live-col" aria-label="当前时刻实时关联">
          <section class="comm-pro-live-card" aria-label="同时段关联信号">
            <div class="comm-pro-subhead">
              <h4>同时段关联信号</h4>
              <span class="comm-pro-count-badge" data-comm-live-signal-count></span>
            </div>
            <div class="comm-pro-live-signals" data-comm-live-signals></div>
          </section>
          <section class="comm-pro-live-card" aria-label="当前点位上报快照">
            <div class="comm-pro-subhead">
              <h4>当前观测快照</h4>
              <span class="ua-context" data-comm-live-snap-tag></span>
            </div>
            <dl class="comm-pro-live-snapshot" data-comm-live-snapshot></dl>
          </section>
        </aside>
      </div>`,
      `<div class="business-panel-actions"><span class="ua-context">虚构定位记录 · 示意地图 · 北京时间</span>${fullscreen()}</div>`)
    const reportRows = [...points].reverse().map(point => `
      <tr data-comm-report-row="${point.index}"${point.index === points.length - 1 ? ' class="is-current"' : ''}>
        <td class="comm-pro-mono"><button type="button" class="ua-link comm-pro-time-btn" data-action="comm-point" data-value="${point.index}" data-scroll-map="true">${esc(point.fullTime)}</button></td>
        <td class="comm-pro-mono">${esc(point.lonText)}</td>
        <td class="comm-pro-mono">${esc(point.latText)}</td>
        <td><span class="comm-pro-code-tag${point.changes.includes('spectrum') ? ' is-changed' : ''}">${esc(point.spectrumText)}</span></td>
        <td><span class="comm-pro-code-tag${point.changes.includes('system') ? ' is-changed' : ''}">${esc(point.systemText)}</span></td>
        <td class="comm-pro-mono"><span class="comm-pro-net-tag${point.changes.includes('network') ? ' is-changed' : ''}">${esc(point.network)}</span></td>
        <td>${commThreatBadge(point.threat, point.threatText)}</td>
      </tr>`).join('')
    const reportsPanel = profileSection('comm-reports', `
      <div class="ua-table-wrap comm-pro-table-wrap" data-comm-reports-table>
        <table>
          <thead><tr>
            <th scope="col">截获时间（北京时间）</th>
            <th scope="col">经度</th>
            <th scope="col">纬度</th>
            <th scope="col">频段</th>
            <th scope="col">传输系统</th>
            <th scope="col">上报网络编号</th>
            <th scope="col">上报威胁等级</th>
          </tr></thead>
          <tbody>${reportRows}</tbody>
        </table>
      </div>`,
      `<span class="ua-context">历史上报记录 · 按截获时间倒序 · 点击时间可定位地图观测点</span>`)
    const signalRows = signals.map(signal => `
      <tr data-comm-signal-row="${esc(signal.id)}">
        <td class="comm-pro-mono"><span class="comm-pro-signal-id"><i style="background:${signal.color}" aria-hidden="true"></i>${esc(signal.id)}</span></td>
        <td class="comm-pro-mono">${esc(signal.device)}</td>
        <td class="comm-pro-mono">${esc(signal.spanText)}</td>
        <td><span class="comm-pro-sys-tag" data-sys="${esc(signal.system)}">${esc(signal.system)}</span></td>
        <td><span class="comm-pro-code-tag">${esc(signal.band)}</span></td>
        <td><span class="comm-pro-window-tag" data-comm-signal-state="${esc(signal.id)}">非当前</span></td>
        <td><button type="button" class="ua-quiet comm-pro-detail-btn" data-action="comm-open-signal" data-value="${esc(signal.id)}" aria-pressed="${signal.id === selectedSignalId}">参数详情</button></td>
      </tr>`).join('')
    const signalsPanel = profileSection('comm-signals', `
      <dl class="comm-pro-signal-kpis">
        <div><dt>信号记录数</dt><dd>${signals.length} 条</dd><small>按目标编号关联</small></div>
        <div><dt>观测时间范围</dt><dd class="comm-pro-mono">${esc(signalSpan)}</dd><small>北京时间 UTC+8</small></div>
        <div><dt>上报类型</dt><dd>${esc(signalTypes)}</dd><small>含定频与跳频样例</small></div>
        <div><dt>当前时刻在测</dt><dd data-comm-active-count>1 条</dd><small data-comm-signal-status role="status"></small></div>
      </dl>
      <article class="comm-pro-timeline-card">
        <div class="comm-pro-subhead">
          <h4>信号观测时段与回放联动</h4>
          <span class="ua-context">黄色虚线为当前回放时刻 · 点击色条切换下方参数详情</span>
        </div>
        <div data-comm-timeline-stage>${chart(C.commSignalTimeline(dataset, time, selectedSignalId), '关联信号观测时段分布图', 174)}</div>
      </article>
      <div class="ua-table-wrap comm-pro-table-wrap comm-pro-signals-table" data-comm-signals-table>
        <table>
          <thead><tr>
            <th scope="col">信号编号</th>
            <th scope="col">来源设备代码</th>
            <th scope="col">观测时段</th>
            <th scope="col">传输系统</th>
            <th scope="col">频段</th>
            <th scope="col">回放状态</th>
            <th scope="col">操作</th>
          </tr></thead>
          <tbody>${signalRows}</tbody>
        </table>
      </div>
      <section class="comm-pro-detail-card" data-comm-signal-detail aria-label="信号参数详情">
        <div class="comm-pro-detail-head">
          <div>
            <h4>参数详情</h4>
            <p class="ua-context" data-comm-signal-detail-title></p>
          </div>
          <button type="button" class="ua-quiet comm-pro-jump-btn" data-action="comm-jump-signal">定位至信号时段</button>
        </div>
        <div class="comm-pro-param-tabs" data-comm-param-tabs role="group" aria-label="参数表"></div>
        <div class="comm-pro-param-meta">
          <span class="ua-context" data-comm-param-source></span>
          <span class="comm-pro-param-status" data-comm-param-status role="status"></span>
        </div>
        <div class="ua-table-wrap comm-pro-table-wrap" data-comm-param-table></div>
      </section>
      <p class="ua-context comm-pro-source-foot">数据结构来源 <code>${esc(dataSource)}</code></p>`,
      `<span class="ua-context">按目标编号关联 · 虚构上报记录 · 北京时间</span>`)
    return `<div class="ua-content-head comm-pro-head">
        <div class="comm-pro-head-left">
          <h3>专业视图</h3>
          <div class="comm-pro-summary-chips" aria-label="通信目标上报概况">
            <span class="comm-pro-chip"><span>目标编号</span><strong>${esc(targetCode)}</strong></span>
            <span class="comm-pro-chip"><span>通信地址编号</span><strong>${esc(addressCode)}</strong></span>
            <span class="comm-pro-chip"><span>上报型号</span><strong>${esc(reportModel)}</strong></span>
            <span class="comm-pro-chip"><span>关联信号</span><strong>${signals.length} 条</strong></span>
          </div>
        </div>
        <span class="ua-context">最近截获：${esc(latestTime)} · 虚构上报样例，北京时间 UTC+8</span>
      </div>
      <div class="business-profile comm-pro-root">
        ${trackPanel}${reportsPanel}${signalsPanel}
      </div>`
  }
  function mountCommProfessional() {
    if (!commView) return
    const mapElement = content.querySelector('[data-comm-map-stage] [data-chart]')
    const timelineElement = content.querySelector('[data-comm-timeline-stage] [data-chart]')
    if (mapElement) {
      commView.mapId = mapElement.id
      commView.mapChart = instances.get(mapElement.id)
      commView.popup = mapElement.parentElement.querySelector('[data-comm-popup]')
    }
    if (timelineElement) {
      commView.timelineId = timelineElement.id
      commView.timelineChart = instances.get(timelineElement.id)
    }
    renderCommParamSection()
    drawCommView(true)
  }
  function positionCommPopup() {
    if (!commView?.popup || !commView.mapChart) return
    const { popup, mapChart, exactIndex, currentCoord, dataset } = commView
    if (exactIndex < 0 || !currentCoord) {
      popup.hidden = true
      return
    }
    const [x, y] = mapChart.convertToPixel({ geoIndex: 0 }, currentCoord) || []
    const width = mapChart.getWidth(), height = mapChart.getHeight()
    popup.hidden = !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height
    if (popup.hidden) return
    const pw = popup.offsetWidth || 226, ph = popup.offsetHeight || 138
    const minX = 8, maxX = Math.max(minX, width - pw - 8)
    const minY = 50, maxY = Math.max(minY, height - ph - 44)
    const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val))
    const obstacles = dataset.points
      .filter(point => point.index !== exactIndex)
      .map(point => mapChart.convertToPixel({ geoIndex: 0 }, point.coord))
      .filter(pos => Array.isArray(pos) && Number.isFinite(pos[0]) && Number.isFinite(pos[1]))
    const candidates = [
      [x + 18, y + 14],
      [x - pw / 2, y + 44],
      [x - pw - 16, y + 18],
      [x + 18, y - ph - 16],
      [x - pw - 16, y - ph - 16],
    ].map(([rawX, rawY]) => {
      const left = clamp(rawX, minX, maxX), top = clamp(rawY, minY, maxY)
      let score = Math.abs(left - rawX) * 0.6 + Math.abs(top - rawY) * 0.6
      if (x >= left - 20 && x <= left + pw + 20 && y >= top - 28 && y <= top + ph + 20) score += 280
      for (const [ox, oy] of obstacles) {
        if (ox >= left - 22 && ox <= left + pw + 22 && oy >= top - 22 && oy <= top + ph + 22) score += 220
      }
      return { left, top, score }
    })
    candidates.sort((a, b) => a.score - b.score)
    popup.style.left = `${Math.round(candidates[0].left)}px`
    popup.style.top = `${Math.round(candidates[0].top)}px`
  }
  function updateCommMapSeries(seriesUpdates) {
    const option = chartOptions.get(commView.mapId)
    if (option) {
      for (const patch of seriesUpdates) {
        const targetSeries = option.series.find(item => item.id === patch.id)
        if (targetSeries) targetSeries.data = patch.data
      }
    }
    commView.mapChart?.setOption({ series: seriesUpdates })
  }
  function commSelectedSignal() {
    return commView?.dataset.signals.find(item => item.id === commView.selectedSignalId) || commView?.dataset.signals[0]
  }
  function commParamRecords() {
    if (!commView) return []
    const signal = commSelectedSignal()
    return commView.dataset.parameters[signal?.id]?.[commView.paramKindKey] || []
  }
  function updateCommParameterActive() {
    if (!commView) return
    const { dataset, time } = commView
    const signal = commSelectedSignal()
    const records = commParamRecords()
    const current = commLatestSnapshot(signal, time, records)
    content.querySelectorAll('[data-comm-param-table] tbody tr[data-param-time]').forEach(row => {
      row.classList.toggle('is-active', current !== null && Number(row.dataset.paramTime) === current.time)
    })
    const statusEl = content.querySelector('[data-comm-param-status]')
    if (statusEl) {
      statusEl.textContent = !records.length
        ? '当前信号在此表暂无模拟参数记录。'
        : current
        ? `${dataset.formatTime(time)} 回放 · 最近参数观测 ${dataset.formatTime(current.time)}`
        : `${dataset.formatTime(time)} 回放 · 当前没有可对应的参数观测。`
      statusEl.dataset.state = !records.length ? 'empty' : current ? 'matched' : 'outside'
    }
  }
  function renderCommParamSection() {
    if (!commView) return
    const { dataset, paramKindKey } = commView
    const signal = commSelectedSignal()
    const kind = dataset.parameterKinds.find(item => item.key === paramKindKey) || dataset.parameterKinds[0]
    commView.paramKindKey = kind.key
    const titleEl = content.querySelector('[data-comm-signal-detail-title]')
    if (titleEl && signal) {
      titleEl.textContent = `信号 ${signal.id} · 设备 ${signal.device} · ${signal.spanText}（${signal.system} · ${signal.band}）`
    }
    const tabsEl = content.querySelector('[data-comm-param-tabs]')
    if (tabsEl) {
      const signalParams = dataset.parameters[signal?.id] || {}
      tabsEl.innerHTML = dataset.parameterKinds.map(item => {
        const count = signalParams[item.key]?.length || 0
        return `<button type="button" class="ua-quiet comm-pro-param-tab" data-action="comm-param-kind" data-value="${esc(item.key)}" aria-pressed="${item.key === kind.key}"><span>${esc(item.label)}</span><small>${count}</small></button>`
      }).join('')
    }
    const sourceEl = content.querySelector('[data-comm-param-source]')
    if (sourceEl) {
      sourceEl.textContent = `来源表 original_comm_signal_${kind.key} · 虚构样例，5001 用于预览七种表结构`
    }
    const tableWrap = content.querySelector('[data-comm-param-table]')
    const records = commParamRecords()
    if (tableWrap) {
      if (!records.length) {
        tableWrap.innerHTML = `<div class="ua-empty">信号 ${esc(signal?.id || '')} 在 <code>original_comm_signal_${esc(kind.key)}</code> 暂无模拟参数记录。</div>`
      } else {
        const headers = ['参数观测时间', ...kind.columns].map(label => `<th scope="col">${esc(label)}</th>`).join('')
        const rowsHtml = records.map(entry => `
          <tr data-param-time="${entry.time}" data-comm-param-row="${entry.time}">
            <td class="comm-pro-mono"><button type="button" class="ua-link comm-pro-time-btn" data-action="comm-seek-time" data-value="${entry.time}">${esc(dataset.formatTime(entry.time))}</button></td>
            ${entry.values.map(val => `<td class="comm-pro-mono">${esc(val)}</td>`).join('')}
          </tr>`).join('')
        tableWrap.innerHTML = `<table><thead><tr>${headers}</tr></thead><tbody>${rowsHtml}</tbody></table>`
      }
    }
    content.querySelectorAll('[data-comm-signals-table] [data-action="comm-open-signal"]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.value === signal?.id))
    })
    updateCommParameterActive()
  }
  function selectCommSignal(signalId, scrollToDetail = false) {
    if (!commView) return
    const signal = commView.dataset.signals.find(item => item.id === signalId)
    if (!signal) return
    commView.selectedSignalId = signal.id
    const firstWithData = commView.dataset.parameterKinds.find(kind => commView.dataset.parameters[signal.id]?.[kind.key]?.length)
    commView.paramKindKey = (firstWithData || commView.dataset.parameterKinds[0]).key
    renderCommParamSection()
    drawCommView(true)
    if (scrollToDetail) {
      const detail = content.querySelector('[data-comm-signal-detail]')
      const behavior = !global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'
      detail?.scrollIntoView({ block: 'nearest', behavior })
    }
  }
  function drawCommView(forceTimeline = false) {
    if (!commView) return
    const { dataset, time, selectedSignalId } = commView
    const computed = C.commMapState(dataset, { time })
    const { clamped, exactIndex, coord, series } = computed
    commView.time = clamped
    commView.exactIndex = exactIndex
    commView.currentCoord = coord
    const activePoint = exactIndex >= 0 ? dataset.points[exactIndex] : null
    const timeText = dataset.formatTime(clamped)
    const activeSigs = commActiveSignals(dataset, clamped)
    const activeIds = new Set(activeSigs.map(item => item.id))
    updateCommMapSeries(series)
    const seek = content.querySelector('[data-comm-seek]')
    if (seek) {
      const pct = (clamped / dataset.durationSeconds * 100).toFixed(1)
      seek.value = String(clamped)
      seek.style.setProperty('--playback-progress', `${pct}%`)
      seek.setAttribute('aria-valuetext', timeText)
    }
    const clock = content.querySelector('[data-comm-clock]')
    if (clock) clock.textContent = activePoint ? timeText : `${timeText} · 模拟回放`
    const badge = content.querySelector('[data-comm-state-badge]')
    if (badge) {
      badge.textContent = activePoint ? `实测点位 #${activePoint.seq}` : '模拟回放'
      badge.dataset.state = activePoint ? 'exact' : 'interp'
    }
    const hudText = content.querySelector('[data-comm-hud-text]')
    if (hudText) {
      hudText.textContent = `${timeText} · ${coord[0].toFixed(4)}° E，${coord[1].toFixed(4)}° N`
    }
    const hudSignals = content.querySelector('[data-comm-hud-signals]')
    if (hudSignals) {
      hudSignals.textContent = `同时段信号：${activeSigs.length ? activeSigs.map(s => s.id).join('、') : '无匹配信号'}`
    }
    if (commView.popup) {
      if (activePoint) {
        commView.popup.querySelector('[data-comm-popup-time]').textContent = `截获时间 ${activePoint.fullTime}`
        commView.popup.querySelector('[data-comm-popup-spectrum]').textContent = activePoint.spectrumText
        commView.popup.querySelector('[data-comm-popup-system]').textContent = activePoint.systemText
        commView.popup.querySelector('[data-comm-popup-network]').textContent = String(activePoint.network)
        commView.popup.querySelector('[data-comm-popup-threat]').textContent = activePoint.threatText
        commView.popup.querySelector('[data-comm-popup-coord]').textContent = activePoint.coordText
      }
      positionCommPopup()
    }
    const liveCountEl = content.querySelector('[data-comm-live-signal-count]')
    if (liveCountEl) liveCountEl.textContent = `${activeSigs.length} 条在测`
    const liveSignalsEl = content.querySelector('[data-comm-live-signals]')
    if (liveSignalsEl) {
      liveSignalsEl.innerHTML = activeSigs.length
        ? activeSigs.map(sig => `
          <div class="comm-pro-live-sig-item">
            <div class="comm-pro-live-sig-info">
              <strong class="comm-pro-signal-id"><i style="background:${sig.color}" aria-hidden="true"></i>信号 ${esc(sig.id)}</strong>
              <span>${esc(sig.system)} · ${esc(sig.band)} · 设备 ${esc(sig.device)}</span>
            </div>
            <button type="button" class="ua-quiet comm-pro-mini-btn" data-action="comm-open-signal" data-value="${esc(sig.id)}" data-scroll-detail="true">参数</button>
          </div>`).join('')
        : '<p class="ua-context comm-pro-live-empty">当前回放时刻无匹配关联信号。</p>'
    }
    const snapTagEl = content.querySelector('[data-comm-live-snap-tag]')
    const snapEl = content.querySelector('[data-comm-live-snapshot]')
    if (snapEl) {
      if (activePoint) {
        if (snapTagEl) snapTagEl.textContent = `点位 #${activePoint.seq} · ${activePoint.time}`
        const field = (label, value, changed = false) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}${changed ? '<em class="comm-pro-change-dot">变动</em>' : ''}</dd></div>`
        snapEl.innerHTML = [
          field('频段', activePoint.spectrumText, activePoint.changes.includes('spectrum')),
          field('传输系统', activePoint.systemText, activePoint.changes.includes('system')),
          field('上报网络编号', String(activePoint.network), activePoint.changes.includes('network')),
          field('上报威胁等级', activePoint.threatText, activePoint.changes.includes('threat')),
          field('地理坐标', activePoint.coordText, false),
        ].join('')
      } else {
        const nearest = dataset.points[Math.min(dataset.points.length - 1, Math.floor(clamped / dataset.stepSeconds))]
        if (snapTagEl) snapTagEl.textContent = `${timeText} · 模拟插值`
        snapEl.innerHTML = `
          <div><dt>插值经度</dt><dd class="comm-pro-mono">${coord[0].toFixed(4)}° E</dd></div>
          <div><dt>插值纬度</dt><dd class="comm-pro-mono">${coord[1].toFixed(4)}° N</dd></div>
          <div><dt>最近实测点</dt><dd>点位 #${nearest.seq}（${esc(nearest.time)}）</dd></div>
          <div><dt>参考网络 / 频段</dt><dd>${esc(nearest.network)} · ${esc(nearest.spectrumText)}</dd></div>`
      }
    }
    content.querySelectorAll('.comm-pro-point-pill[data-action="comm-point"]').forEach(button => {
      button.setAttribute('aria-pressed', String(Number(button.dataset.value) === exactIndex))
    })
    content.querySelectorAll('[data-comm-reports-table] tbody tr[data-comm-report-row]').forEach(row => {
      row.classList.toggle('is-current', Number(row.dataset.commReportRow) === exactIndex)
    })
    content.querySelectorAll('[data-comm-signals-table] tbody tr[data-comm-signal-row]').forEach(row => {
      const isActive = activeIds.has(row.dataset.commSignalRow)
      row.classList.toggle('is-active', isActive)
      const tag = row.querySelector('[data-comm-signal-state]')
      if (tag) {
        tag.textContent = isActive ? '在测' : '非当前'
        tag.classList.toggle('is-live', isActive)
      }
    })
    const activeCountEl = content.querySelector('[data-comm-active-count]')
    if (activeCountEl) activeCountEl.textContent = `${activeIds.size} 条`
    const signalStatusEl = content.querySelector('[data-comm-signal-status]')
    if (signalStatusEl) signalStatusEl.textContent = `${timeText} · 当前时刻 ${activeIds.size} 条信号在观测时段内`
    updateCommParameterActive()
    const timelineKey = `${clamped}|${selectedSignalId}`
    if (commView.timelineChart && !commView.timelineChart.isDisposed() && (forceTimeline || commView.lastTimelineKey !== timelineKey)) {
      commView.lastTimelineKey = timelineKey
      const option = C.commSignalTimeline(dataset, clamped, selectedSignalId)
      chartOptions.set(commView.timelineId, option)
      commView.timelineChart.setOption(option, true)
    }
  }
  function jumpCommPoint(pointIndex, scrollToMap = false) {
    if (!commView) return
    const point = commView.dataset.points[pointIndex]
    if (!point) return
    stopCommPlayback()
    commView.time = point.t
    commView.floatTime = point.t
    drawCommView()
    if (scrollToMap) {
      const mapStage = content.querySelector('[data-comm-map-stage]')
      const behavior = !global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'
      mapStage?.scrollIntoView({ block: 'nearest', behavior })
    }
  }
  function setCommPlayLabel(playing) {
    const button = content.querySelector('[data-action="comm-play"]')
    if (!button) return
    button.innerHTML = `${spriteIcon(playing ? 'pause' : 'play')}<span>${playing ? '暂停' : '播放'}</span>`
    button.setAttribute('aria-label', playing ? '暂停轨迹回放' : '播放轨迹回放')
  }
  function stopCommPlayback() {
    if (!commView?.frame) return
    cancelAnimationFrame(commView.frame)
    commView.frame = 0
    commView.lastFrame = null
    setCommPlayLabel(false)
  }
  function stepCommPlayback(now) {
    const view = commView
    if (!view) return
    if (view.lastFrame !== null) {
      const durationMs = 6000 / (view.rate || 1)
      const delta = (now - view.lastFrame) / durationMs * view.dataset.durationSeconds
      const current = Number.isFinite(view.floatTime) ? view.floatTime : view.time
      view.floatTime = Math.min(view.dataset.durationSeconds, current + delta)
      view.time = Math.round(view.floatTime)
      drawCommView()
      if (view.time >= view.dataset.durationSeconds) {
        stopCommPlayback()
        return
      }
    }
    view.lastFrame = now
    view.frame = requestAnimationFrame(stepCommPlayback)
  }
  function renderFusedBehaviorsAside() {
    if (!fusedView) return ''
    const { behaviors, bjClock } = fusedView.dataset
    const activeId = fusedView.behaviorFilter
    const buttons = behaviors.types.map(type => {
      const count = behaviors.byType[type.id]?.length || 0
      return `<button type="button" class="fused-pro-behavior-btn" data-action="fused-behavior-filter" data-value="${esc(type.id)}" aria-pressed="${activeId === type.id}" style="--bh-color:${type.color}">
        <span class="fused-pro-behavior-name"><i aria-hidden="true"></i>${esc(type.name)}</span>
        <small>${count} 段</small>
      </button>`
    }).join('')
    const activeList = activeId ? (behaviors.byType[activeId] || []) : behaviors.segments.slice(0, 6)
    const activeTitle = activeId
      ? `${behaviors.types.find(item => item.id === activeId)?.name || ''}检出明细（${activeList.length} 段）`
      : `本航次特征摘要（共 ${behaviors.segments.length} 段）`
    const itemsHtml = activeList.length
      ? `<ul class="fused-pro-behavior-hits">${activeList.map(seg => `<li>
          <button type="button" class="fused-pro-hit-btn" data-action="fused-seek-event" data-value="${seg.start}">
            <span class="fused-pro-src-badge" style="--src-color:${seg.type.color}"><i aria-hidden="true"></i>${esc(seg.type.name)}</span>
            <time class="fused-pro-mono">${esc(bjClock(seg.start))}–${esc(bjClock(seg.end))}</time>
            <small>${esc(seg.detail)}</small>
          </button>
        </li>`).join('')}</ul>`
      : '<p class="ua-context fused-pro-behavior-empty">当前航次未检出该类航迹特征。</p>'
    return `<div class="fused-pro-behavior-panel" data-fused-behavior-panel>
      <div class="fused-pro-behavior-grid" role="group" aria-label="筛选航迹特征">${buttons}</div>
      <div class="fused-pro-behavior-detail">
        <div class="fused-pro-behavior-subhead">
          <strong>${esc(activeTitle)}</strong>
          ${activeId ? '<button type="button" class="ua-link" data-action="fused-behavior-filter" data-value="">清除筛选</button>' : ''}
        </div>
        ${itemsHtml}
      </div>
    </div>`
  }
  function renderFusedAirportsBody(dataset, activity) {
    const { flight, bjStamp } = dataset
    const airportCards = [
      ['起飞机场', flight.departure, dataset.start],
      ['降落机场', flight.arrival, dataset.end],
    ].map(([label, airport, ts]) => `
      <div class="fused-pro-airport-card">
        <dt>${spriteIcon('airport')}<span>${esc(label)}</span>${airport ? `<small class="fused-pro-mono">${esc(airport.code)}</small>` : ''}</dt>
        <dd>${airport ? link(airport) : '未匹配'}</dd>
        <time class="fused-pro-mono">${esc(bjStamp(ts))} 北京时间</time>
      </div>`).join('')
    return `<div class="fused-pro-section-stack">
      <dl class="fused-pro-airports">${airportCards}</dl>
      <div class="fused-pro-airport-map-stage">
        ${chart(C.fusedAirportsMap(activity), '起降机场分布与历史起降航线弧线地图，可拖动和缩放', 296, { attributionBelow: true })}
      </div>
      <div class="fused-pro-stat-grid">
        <div class="fused-pro-chart-card">
          <div class="fused-pro-subhead"><h4>起飞机场统计</h4><span class="ua-context">近${activity.days}天 · ${activity.origins.reduce((s, r) => s + r.value, 0)} 架次</span></div>
          ${chart(C.fusedAirportBars(activity.origins, '起飞机场统计', '#5b82f2'), '近统计范围起飞机场频次柱状图', 210)}
        </div>
        <div class="fused-pro-chart-card">
          <div class="fused-pro-subhead"><h4>降落机场统计</h4><span class="ua-context">近${activity.days}天 · ${activity.destinations.reduce((s, r) => s + r.value, 0)} 架次</span></div>
          ${chart(C.fusedAirportBars(activity.destinations, '降落机场统计', '#39b8c8'), '近统计范围降落机场频次柱状图', 210)}
        </div>
      </div>
    </div>`
  }
  function renderFusedActivityBody(activity) {
    return `<div class="fused-pro-activity-summary">
        <span class="fused-pro-chip"><span>观测架次</span><strong>${activity.sessions} 次</strong></span>
        <span class="fused-pro-chip"><span>累计活动时长</span><strong>${activity.minutes} 分钟</strong></span>
        <span class="fused-pro-chip"><span>活跃天数</span><strong>${activity.activeDays} / ${activity.days} 天</strong></span>
        <span class="ua-context">统计口径：融合观测记录（UTC）</span>
      </div>
      <div class="fused-pro-activity-grid">
        <div class="fused-pro-chart-card">
          <div class="fused-pro-subhead"><h4>活动趋势分布（小时）</h4><span class="ua-context">00–23 时累计时长</span></div>
          ${chart(C.fusedActivityHourly(activity.hourly), '按小时分布的活动时长柱状图', 215)}
        </div>
        <div class="fused-pro-chart-card">
          <div class="fused-pro-subhead"><h4>活动频次趋势（次/日）</h4><span class="ua-context">近${activity.days}天每日架次</span></div>
          ${chart(C.fusedActivityDaily(activity.daily), '近统计范围每日活动频次趋势图', 215)}
        </div>
        <div class="fused-pro-chart-card">
          <div class="fused-pro-subhead"><h4>活动时间占比（%）</h4><span class="ua-context">按 6 小时时段汇总</span></div>
          ${chart(C.fusedActivityPeriods(activity.periods), '四个时段活动时长占比环形图', 215)}
        </div>
        <div class="fused-pro-chart-card">
          <div class="fused-pro-subhead"><h4>每日活动时长趋势（分钟/日）</h4><span class="ua-context">近${activity.days}天累计时长</span></div>
          ${chart(C.fusedActivityDuration(activity.daily), '近统计范围每日累计活动时长柱状图', 215)}
        </div>
      </div>`
  }
  function renderFusedSourcesSection(dataset) {
    const { sourceSlots, tracks, electronic, radar, comm, aircraft } = dataset
    const cards = sourceSlots.map(slot => {
      if (!slot.present) {
        return `<article class="fused-pro-source-card is-absent" data-fused-source-card="${esc(slot.key)}">
          <header class="fused-pro-source-card-head">
            <span class="fused-pro-src-badge" style="--src-color:#5b718a"><i aria-hidden="true"></i>${esc(slot.label)}</span>
            <span class="fused-pro-status-tag is-absent">未融合</span>
          </header>
          <p class="ua-context fused-pro-source-empty">当前融合目标未关联${esc(slot.label)}档案。</p>
        </article>`
      }
      let rows = []
      let sourceNote = slot.dataSources.join('、')
      if (slot.key === 'electronic') {
        rows = [
          ['关联档案', slot.entityName],
          ['平台型号', electronic?.model || dataset.entity.model || '—'],
          ['历史航迹', `${tracks.length} 条观测航次`],
        ]
      } else if (slot.key === 'radar' && radar) {
        const modes = [...new Set((radar.modeObservations || []).map(item => item.mode))].join('、') || '—'
        rows = [
          ['关联档案', slot.entityName],
          ['辐射源编号', radar.emitterCode],
          ['已观测模式', `${modes}（${radar.modeObservations.length} 条观测）`],
          ['截获设备', `${radar.devices.length} 部 · 共 ${radar.deviceObservations.length} 条记录`],
        ]
        sourceNote = `${radar.modeSource}、${radar.deviceSource}`
      } else if (slot.key === 'comm' && comm) {
        rows = [
          ['关联档案', slot.entityName],
          ['目标 / 地址编号', `${comm.targetCode} / ${comm.addressCode}`],
          ['历史上报', `${comm.points.length} 个点位（最近 ${comm.latestTime}）`],
          ['关联信号', `${comm.signals.length} 条（${comm.signalTypes}）`],
        ]
        sourceNote = `${comm.dataSource}、original_comm_signal_*`
      } else if (slot.key === 'aircraft' && aircraft) {
        const routeList = [...new Set(aircraft.callsignStats.flatMap(item => item.routes))].slice(0, 3).join(' / ') || aircraft.routeLabel
        rows = [
          ['关联档案', slot.entityName],
          ['ADS-B 呼号 / ICAO', `${aircraft.callsign} · ${aircraft.icao}`],
          ['注册尾号 / 航司', `${aircraft.registration} · ${aircraft.operator}`],
          ['历史通达航线', `${aircraft.callsignStats.length} 个呼号 · ${routeList}`],
        ]
      }
      const dlHtml = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
      const openBtn = slot.entityId
        ? `<button type="button" class="ua-link fused-pro-source-link" data-open-id="${esc(slot.entityId)}">前往${esc(slot.label)}完整档案 ↗</button>`
        : ''
      return `<article class="fused-pro-source-card is-present" data-fused-source-card="${esc(slot.key)}" style="--src-color:${slot.color}">
        <header class="fused-pro-source-card-head">
          <span class="fused-pro-src-badge" style="--src-color:${slot.color}"><i aria-hidden="true"></i>${esc(slot.label)}</span>
          <span class="fused-pro-status-tag is-present">已融合</span>
        </header>
        <dl class="fused-pro-source-dl">${dlHtml}</dl>
        <footer class="fused-pro-source-card-foot">
          <span class="ua-context">来源：${esc(sourceNote)}</span>
          ${openBtn}
        </footer>
      </article>`
    }).join('')
    return profileSection('fused-sources', `<div class="fused-pro-sources-grid">${cards}</div>`,
      `<span class="ua-context">共融合 ${dataset.presentSlots.length} / ${sourceSlots.length} 类源目标 · 单源明细与专业图表可进入对应完整档案查看</span>`)
  }
  function renderFusedProfessional() {
    const { dataset, time } = fusedView
    const { tracks, currentTrackId, sourceSlots, flight, analysis, behaviors, activity, bjStamp, bjClock } = dataset
    const sourceChips = sourceSlots.map(slot => {
      if (slot.present) {
        return `<button type="button" class="fused-pro-source-chip is-present" data-action="fused-jump-view" data-value="fused-sources" style="--src-color:${slot.color}" title="查看已融合的${esc(slot.label)}来源信息">
          <i aria-hidden="true"></i><span>${esc(slot.label)}</span><strong>已融合</strong>
        </button>`
      }
      return `<span class="fused-pro-source-chip is-absent" title="当前融合目标未关联${esc(slot.label)}">
        <i aria-hidden="true"></i><span>${esc(slot.label)}</span><small>未融合</small>
      </span>`
    }).join('')
    const trackSelector = `<label class="fused-pro-track-pick"><span>回放航次（北京时间）</span><select data-fused-track aria-label="回放航次">${[...tracks].reverse().map(item =>
      `<option value="${esc(item.id)}"${item.id === currentTrackId ? ' selected' : ''}>${esc(bjStamp(item.points[0].time))} · ${esc(item.routeName)}</option>`).join('')}</select></label>`
    const mapOverlay = `<div class="fused-pro-map-hud">
        <span class="fused-pro-leg-badge" data-fused-leg-badge>出航航线</span>
        <span class="fused-pro-hud-text" data-fused-hud-text role="status"></span>
        <span class="fused-pro-bh-chip" data-fused-bh-chip hidden></span>
      </div>
      <div class="business-playhead-popup fused-pro-popup" data-fused-popup aria-label="当前融合位置读数">
        <time data-fused-popup-time></time>
        <dl data-fused-popup-dl></dl>
      </div>`
    const legFilters = flight.legs.length
      ? `<div class="fused-pro-leg-filters" role="group" aria-label="筛选航段">${flight.legs.map(leg =>
        `<button type="button" class="ua-quiet" data-action="fused-leg-filter" data-value="${esc(leg.id)}" aria-pressed="false"><i style="background:${leg.color}" aria-hidden="true"></i>${esc(leg.name)}</button>`).join('')}</div>`
      : ''
    const mapAreas = taskAreaView.tab === 'related' ? taskAreaView.related : taskAreaView.areas
    const mapSelectedAreaId = taskAreaView.tab === 'related' ? taskAreaView.selectedRelatedId : taskAreaView.selectedId
    const trackPanel = profileSection('fused-track', `
      <div class="fused-pro-section-stack">
        <div class="fused-pro-workbench">
          <div class="fused-pro-map-col">
            <div class="fused-pro-map-stage" data-fused-map-stage>
              ${chart(C.fusedTrackMap(dataset, { time, behaviorFilter: fusedView.behaviorFilter, areas: mapAreas, selectedAreaId: mapSelectedAreaId }), '融合航迹、航迹特征与任务区地图，可拖动和缩放', 404, { attributionBelow: true, overlay: mapOverlay })}
            </div>
            <div class="fused-pro-playback">
              <button type="button" class="ua-quiet fused-pro-play-btn" data-action="fused-play" aria-label="播放融合航迹">${spriteIcon('play')}<span>播放</span></button>
              <output class="fused-pro-clock" data-fused-clock>${esc(bjClock(time))}</output>
              <input type="range" min="0" max="1000" value="0" data-fused-seek aria-label="融合回放时间轴">
              <div class="fused-pro-rates" role="group" aria-label="回放倍速">${[1, 10, 50, 100].map(rate => `<button type="button" class="ua-quiet" data-action="fused-rate" data-value="${rate}" aria-pressed="${rate === 50}">${rate}×</button>`).join('')}</div>
            </div>
            <div class="fused-pro-subcontrols">
              ${legFilters}
              <span class="ua-context">${esc(dataset.currentRouteName)} · ${esc(bjClock(dataset.start))}–${esc(bjClock(dataset.end))}（北京时间）</span>
            </div>
          </div>
          <aside class="business-task-areas fused-pro-aside" aria-labelledby="archive-task-areas">
            <header class="business-task-head">
              <div id="archive-task-areas" class="business-tabs business-task-tabs" role="tablist" aria-label="任务区与航迹特征">
                <button type="button" class="ua-quiet" data-action="task-area-tab" data-value="discover" role="tab" aria-selected="${taskAreaView.tab === 'discover'}" aria-pressed="${taskAreaView.tab === 'discover'}">任务区发现</button>
                <button type="button" class="ua-quiet" data-action="task-area-tab" data-value="related" role="tab" aria-selected="${taskAreaView.tab === 'related'}" aria-pressed="${taskAreaView.tab === 'related'}">关联任务区<small class="business-task-tab-count" data-related-count>${taskAreaView.related.length}</small></button>
                <button type="button" class="ua-quiet" data-action="task-area-tab" data-value="features" role="tab" aria-selected="${taskAreaView.tab === 'features'}" aria-pressed="${taskAreaView.tab === 'features'}">航迹特征<small class="business-task-tab-count">${behaviors.segments.length}</small></button>
              </div>
            </header>
            <div data-task-areas>${renderTaskAreas()}</div>
            <p class="business-task-notice" data-task-notice role="status"></p>
          </aside>
        </div>
        <div class="fused-pro-chart-card fused-pro-motion-card">
          <div class="fused-pro-subhead"><h4>速度与高度变化</h4><span class="ua-context">基于当前融合航迹点位计算（UTC）</span></div>
          ${chart(C.profileMotion(dataset.profile, analysis), '融合航迹速度与高度随时间变化的双轴曲线图', 205)}
        </div>
      </div>`,
      `<div class="business-panel-actions"><span class="ua-context">融合航迹、6 类航迹特征与任务区</span>${fullscreen()}</div>`)

    const airportsPanel = profileSection('fused-airports',
      `<div data-fused-airports-body>${renderFusedAirportsBody(dataset, activity)}</div>`,
      `<span class="ua-context" data-fused-airports-meta>本次起降 + 近${activity.days}天起降机场统计</span>`)

    const periodToggle = `<div class="fused-pro-period-toggle" role="group" aria-label="活动统计范围">
      <button type="button" class="ua-quiet" data-action="fused-activity-days" data-value="7" aria-pressed="${fusedView.activityDays === 7}">近7天</button>
      <button type="button" class="ua-quiet" data-action="fused-activity-days" data-value="30" aria-pressed="${fusedView.activityDays === 30}">近30天</button>
    </div>`
    const activityPanel = profileSection('fused-activity',
      `<div data-fused-activity-body>${renderFusedActivityBody(activity)}</div>`,
      `<div class="fused-pro-subhead-right">${periodToggle}<span class="ua-context">截至 ${esc(D.asOf)}</span></div>`)

    const sourcesPanel = renderFusedSourcesSection(dataset)

    return `<div class="ua-content-head fused-pro-head">
        <div class="fused-pro-head-left">
          <h3>专业视图</h3>
          <div class="fused-pro-source-strip" aria-label="融合来源构成">${sourceChips}</div>
        </div>
        <div class="fused-pro-head-right">${trackSelector}</div>
      </div>
      <div class="business-profile fused-pro-root">
        ${trackPanel}${airportsPanel}${activityPanel}${sourcesPanel}
      </div>`
  }
  function mountFusedProfessional() {
    if (!fusedView) return
    const mapElement = content.querySelector('[data-fused-map-stage] [data-chart]')
    if (mapElement) {
      fusedView.mapId = mapElement.id
      fusedView.mapChart = instances.get(mapElement.id)
      fusedView.popup = mapElement.parentElement.querySelector('[data-fused-popup]')
    }
    drawFusedView()
  }
  function positionFusedPopup() {
    if (!fusedView?.popup || !fusedView.mapChart || !fusedView.currentCoord) return
    const { popup, mapChart, currentCoord } = fusedView
    const [x, y] = mapChart.convertToPixel({ geoIndex: 0 }, currentCoord) || []
    const width = mapChart.getWidth(), height = mapChart.getHeight()
    popup.hidden = !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height
    if (popup.hidden) return
    const pw = popup.offsetWidth || 208, ph = popup.offsetHeight || 110
    const hud = popup.parentElement?.querySelector('.fused-pro-map-hud')
    const hudBottom = hud && hud.offsetHeight ? hud.offsetTop + hud.offsetHeight + 8 : 56
    const minX = 8, maxX = Math.max(minX, width - pw - 8)
    const minY = Math.max(56, hudBottom), maxY = Math.max(minY, height - ph - 12)
    const onLeft = x + pw + 22 > width
    const left = Math.max(minX, Math.min(maxX, onLeft ? x - pw - 16 : x + 16))
    const top = Math.max(minY, Math.min(maxY, y - ph / 2))
    popup.style.left = `${Math.round(left)}px`
    popup.style.top = `${Math.round(top)}px`
  }
  function updateFusedMapSeries(seriesUpdates) {
    const option = chartOptions.get(fusedView?.mapId)
    if (option) {
      for (const patch of seriesUpdates) {
        const targetSeries = option.series.find(item => item.id === patch.id)
        if (targetSeries) targetSeries.data = patch.data
      }
    }
    fusedView?.mapChart?.setOption({ series: seriesUpdates })
  }
  function drawFusedView() {
    if (!fusedView) return
    const { dataset, time, legFilter, behaviorFilter } = fusedView
    const isRelated = taskAreaView?.tab === 'related'
    const areas = isRelated ? taskAreaView.related : (taskAreaView?.areas || [])
    const selectedAreaId = isRelated ? taskAreaView.selectedRelatedId : (taskAreaView?.selectedId || '')
    const computed = C.fusedMapState(dataset, { time, legFilter, behaviorFilter, areas, selectedAreaId })
    const { point, coord, series } = computed
    fusedView.time = point.time
    fusedView.currentCoord = coord
    updateFusedMapSeries(series)
    const progress = (point.time - dataset.start) / dataset.span
    const seek = content.querySelector('[data-fused-seek]')
    if (seek) {
      seek.value = String(Math.round(progress * 1000))
      seek.style.setProperty('--playback-progress', `${(progress * 100).toFixed(1)}%`)
      seek.setAttribute('aria-valuetext', dataset.bjStamp(point.time))
    }
    const clockText = dataset.bjClock(point.time)
    const fullStamp = dataset.bjStamp(point.time)
    const clockEl = content.querySelector('[data-fused-clock]')
    if (clockEl) clockEl.textContent = clockText
    const leg = dataset.flight.legs.find(item => point.time >= item.points[0].time && point.time <= item.points.at(-1).time) || dataset.flight.legs[0]
    const legBadge = content.querySelector('[data-fused-leg-badge]')
    if (legBadge && leg) {
      legBadge.textContent = leg.name
      legBadge.style.setProperty('--leg-color', leg.color)
    }
    const hudText = content.querySelector('[data-fused-hud-text]')
    if (hudText) hudText.textContent = `${clockText} · ${Math.round(point.speed * 1.852)} km/h · ${Math.round(point.height)} m`
    const bhChip = content.querySelector('[data-fused-bh-chip]')
    if (bhChip) {
      const activeType = behaviorFilter ? dataset.behaviors.types.find(item => item.id === behaviorFilter) : null
      bhChip.hidden = !activeType
      if (activeType) {
        const count = dataset.behaviors.byType[activeType.id]?.length || 0
        bhChip.textContent = `航迹特征：${activeType.name}（${count} 段）`
        bhChip.style.setProperty('--bh-color', activeType.color)
      }
    }
    if (fusedView.popup) {
      fusedView.popup.querySelector('[data-fused-popup-time]').textContent = `${fullStamp} 北京时间`
      const rows = [
        ['速度', `${Math.round(point.speed * 1.852)} km/h`],
        ['高度', `${Math.round(point.height)} m`],
        ['经纬度', `${point.lon.toFixed(4)}°, ${point.lat.toFixed(4)}°`],
      ]
      fusedView.popup.querySelector('[data-fused-popup-dl]').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')
      positionFusedPopup()
    }
  }
  function switchFusedActivityDays(days) {
    if (!fusedView) return
    const nextDays = days === 7 ? 7 : 30
    if (fusedView.activityDays === nextDays) return
    fusedView.activityDays = nextDays
    state.fusedActivityDays = nextDays
    const activity = D.fusedActivitySummary(state.entity, nextDays, fusedView.dataset.flight)
    fusedView.dataset.activity = activity
    content.querySelectorAll('[data-action="fused-activity-days"]').forEach(btnEl => {
      btnEl.setAttribute('aria-pressed', String(Number(btnEl.dataset.value) === nextDays))
    })
    const metaEl = content.querySelector('[data-fused-airports-meta]')
    if (metaEl) metaEl.textContent = `本次起降 + 近${nextDays}天起降机场统计`
    const actBody = content.querySelector('[data-fused-activity-body]')
    if (actBody) replaceCharts(actBody, () => renderFusedActivityBody(activity))
    const airBody = content.querySelector('[data-fused-airports-body]')
    if (airBody) replaceCharts(airBody, () => renderFusedAirportsBody(fusedView.dataset, activity))
  }
  function setFusedPlayLabel(playing) {
    const button = content.querySelector('[data-action="fused-play"]')
    if (!button) return
    button.innerHTML = `${spriteIcon(playing ? 'pause' : 'play')}<span>${playing ? '暂停' : '播放'}</span>`
    button.setAttribute('aria-label', playing ? '暂停融合航迹' : '播放融合航迹')
  }
  function stopFusedPlayback() {
    if (!fusedView?.frame) return
    cancelAnimationFrame(fusedView.frame)
    fusedView.frame = 0
    fusedView.lastFrame = null
    setFusedPlayLabel(false)
  }
  function stepFusedPlayback(now) {
    const view = fusedView
    if (!view) return
    if (view.lastFrame !== null) {
      const nextTime = Math.min(view.dataset.end, view.time + (now - view.lastFrame) * view.rate * 10)
      view.time = nextTime
      drawFusedView()
      if (view.time >= view.dataset.end) {
        stopFusedPlayback()
        return
      }
    }
    view.lastFrame = now
    view.frame = requestAnimationFrame(stepFusedPlayback)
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
    if (taskAreaView.tab === 'features' && fusedView) return renderFusedBehaviorsAside()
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
    if (!taskAreaView) return
    if (fusedView) {
      drawFusedView()
      return
    }
    const targetChart = playback?.chart
    if (!targetChart) return
    const isRelated = taskAreaView.tab === 'related'
    const list = isRelated ? taskAreaView.related : taskAreaView.areas
    const id = isRelated ? taskAreaView.selectedRelatedId : taskAreaView.selectedId
    const series = C.profileTaskAreas(list, id)
    targetChart.setOption({ series })
  }
  function switchTaskAreaTab(tab) {
    if (!taskAreaView || (tab !== 'discover' && tab !== 'related' && !(tab === 'features' && fusedView)) || taskAreaView.tab === tab) return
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
    state = { ...state, entity: selected, view: 'attributes', mediaType: 'image', mapLayer: '', pages: {}, photo: 0, relationCategory: 'entity', targetStatusDim: selected.type === 'comm_net' ? 'members' : 'points', trackFilters: {}, recordRules: {}, fusedTrackId: '', airportTaskId: '', areaTaskId: '', areaTimeTaskId: '', routeTaskId: '', payloadAttributes: [] }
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
      const topAnchor =
        (state.entity?.type === 'main_route' && view === 'route-map' && content.querySelector('.rt-pro-head')) ||
        (state.entity?.type === 'airport' && view === 'airport-map' && content.querySelector('.ap-pro-head')) ||
        (state.entity?.type === 'active_area' && view === 'area-map' && content.querySelector('.area-pro-head'))
      const scrollTarget = topAnchor || document.getElementById(sectionId(view))
      scrollToHeading(scrollTarget, true)
      return
    }
    const target = event.target.closest('button')
    if (!target) {
      const flightRow = aircraftView && event.target.closest('tr[data-aircraft-row-replay]')
      if (flightRow) {
        chooseAircraftFlight(flightRow.dataset.aircraftRowReplay)
        setActiveSidebarView('aircraft-track-map')
      }
      const radarPointRow = radarView && event.target.closest('tr[data-radar-point-row]')
      if (radarPointRow) {
        jumpRadarPoint(Number(radarPointRow.dataset.radarPointRow))
      }
      const commReportRow = commView && event.target.closest('tr[data-comm-report-row]')
      if (commReportRow) {
        jumpCommPoint(Number(commReportRow.dataset.commReportRow), true)
      }
      const commParamRow = commView && event.target.closest('tr[data-comm-param-row]')
      if (commParamRow) {
        stopCommPlayback()
        commView.time = Number(commParamRow.dataset.commParamRow)
        commView.floatTime = commView.time
        drawCommView()
      }
      const fusedSeekRow = fusedView && event.target.closest('tr[data-fused-seek-row]')
      if (fusedSeekRow) {
        stopFusedPlayback()
        fusedView.time = Number(fusedSeekRow.dataset.fusedSeekRow)
        drawFusedView()
        content.querySelector('[data-fused-map-stage]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
      return
    }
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
    else if (target.dataset.commNetEvent) showCommNetEvent(target.dataset.commNetEvent)
    else if (target.dataset.action === 'fullscreen') target.closest('section')?.requestFullscreen?.().catch(() => {})
    else if (target.dataset.action) {
      const { action, value } = target.dataset
      const section = target.closest('[data-section-body]')?.dataset.sectionBody
      if (airportView) {
        if (action === 'ap-drawer-tab') {
          airportView.drawerTab = value
          target.parentElement.querySelectorAll('[data-action="ap-drawer-tab"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const drawer = content.querySelector('[data-ap-drawer-body]')
          if (drawer) drawer.innerHTML = renderAirportDrawerBody()
          return
        }
        if (action === 'ap-toggle-circle') {
          airportView.showCircle = !airportView.showCircle
          refreshAirportMapOnly()
          return
        }
        if (action === 'ap-toggle-sorties') {
          airportView.showSorties = !airportView.showSorties
          refreshAirportMapOnly()
          return
        }
        if (action === 'ap-clear-highlight') {
          toggleAirportHighlight('')
          return
        }
        if (action === 'ap-toggle-route') {
          if (airportView.visibleRouteIds.has(value)) airportView.visibleRouteIds.delete(value)
          else airportView.visibleRouteIds.add(value)
          refreshAirportMapOnly()
          return
        }
        if (action === 'ap-toggle-area') {
          if (airportView.visibleAreaIds.has(value)) airportView.visibleAreaIds.delete(value)
          else airportView.visibleAreaIds.add(value)
          refreshAirportMapOnly()
          return
        }
        if (action === 'ap-tide-gran') {
          airportView.tideGran = value
          const host = content.querySelector('[data-ap-ops-body]')
          if (host) replaceCharts(host, () => renderAirportOpsBody())
          return
        }
        if (action === 'ap-record-filter') {
          airportView.recordFilter = value
          airportView.page = 1
          const host = content.querySelector('[data-ap-records-body]')
          if (host) host.innerHTML = renderAirportRecordsBody()
          return
        }
        if (action === 'ap-record-page') {
          airportView.page = Number(value) || 1
          const host = content.querySelector('[data-ap-records-body]')
          if (host) host.innerHTML = renderAirportRecordsBody()
          return
        }
        if (action === 'ap-focus-sortie') {
          toggleAirportHighlight(value, true)
          return
        }
        if (action === 'ap-open-confirm') {
          openAirportConfirmDialog(value)
          return
        }
        if (action === 'ap-batch-confirm') {
          const confirmKey = airportView.dataset.confirmScopeKey || state.entity.id
          const current = { ...loadAirportConfirmations(confirmKey) }
          for (const s of airportView.dataset.pendingSorties) {
            current[s.id] = {
              takeoffId: s.depPending ? (s.depEval.candidates[0]?.id || s.resolvedTakeoffId) : s.resolvedTakeoffId,
              landingId: s.arrPending ? (s.arrEval.candidates[0]?.id || s.resolvedLandingId) : s.resolvedLandingId,
              note: '按最近候选机场批量确认',
            }
          }
          saveAirportConfirmations(confirmKey, current)
          refreshAirportAfterConfirm()
          return
        }
        if (action === 'ap-reset-confirm') {
          const confirmKey = airportView.dataset.confirmScopeKey || state.entity.id
          saveAirportConfirmations(confirmKey, {})
          refreshAirportAfterConfirm()
          return
        }
      }
      if (areaView) {
        if (action === 'area-time-dist-gran') {
          areaView.distGran = value
          target.parentElement.querySelectorAll('[data-action="area-time-dist-gran"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const noteHost = content.querySelector('[data-area-time-dist-note]')
          if (noteHost) {
            noteHost.textContent = { hour: '分析时段内 00–23 时出动频次汇总（UTC）', day: '按自然日统计窗口内出动频次', week: '按自然周统计每周出动频次', month: '按自然月统计各月出动频次' }[value] || ''
          }
          const host = content.querySelector('[data-area-time-dist-chart]')
          if (host) replaceCharts(host, () => chart(C.areaTimeDistChart(areaView.timeDataset, value), '任务区域分时出动频次分布柱状图', 260))
          return
        }
        if (action === 'area-time-trend-gran') {
          areaView.trendGran = value
          target.parentElement.querySelectorAll('[data-action="area-time-trend-gran"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const noteHost = content.querySelector('[data-area-time-trend-note]')
          if (noteHost) {
            noteHost.textContent = { day: '按日统计出动频次及较前日增减幅（%）', week: '按周统计出动频次及较上周增减幅（%）', month: '按月统计出动频次及较上月增减幅（%）' }[value] || ''
          }
          const host = content.querySelector('[data-area-time-trend-chart]')
          if (host) replaceCharts(host, () => chart(C.areaTimeIntensityTrendChart(areaView.timeDataset, value), '任务区域出动强度与较上期变化率双轴趋势图', 260))
          return
        }
        if (action === 'area-time-stat-mode') {
          areaView.statPanelMode = value === 'duration' ? 'duration' : 'window'
          const host = content.querySelector('[data-area-time-stat-card]')
          if (host) replaceCharts(host, () => renderAreaTimeStatCard())
          return
        }
        if (action === 'area-drawer-tab') {
          areaView.drawerTab = value
          target.parentElement.querySelectorAll('[data-action="area-drawer-tab"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const drawer = content.querySelector('[data-area-drawer-body]')
          if (drawer) drawer.innerHTML = renderAreaDrawerBody()
          return
        }
        if (action === 'area-layer') {
          areaView[value] = !areaView[value]
          refreshAreaMapOnly()
          return
        }
        if (action === 'area-select-cell') {
          toggleAreaCell(value)
          return
        }
        if (action === 'area-clear-cell') {
          areaView.selectedCellId = ''
          refreshAreaMapOnly()
          return
        }
        if (action === 'area-select-pattern') {
          areaView.selectedPatternId = areaView.selectedPatternId === value ? '' : value
          refreshAreaMapOnly()
          return
        }
        if (action === 'area-clear-filter') {
          areaView.selectedPatternId = ''
          refreshAreaMapOnly()
          return
        }
        if (action === 'area-inout-gran') {
          areaView.inOutGran = value
          target.parentElement.querySelectorAll('[data-action="area-inout-gran"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const host = content.querySelector('[data-area-inout-chart]')
          if (host) replaceCharts(host, () => chart(C.areaEnterLeaveChart(areaView.dataset, value), '区域进出频次柱状图', 260))
          return
        }
        if (action === 'area-trend-gran') {
          areaView.trendGran = value
          target.parentElement.querySelectorAll('[data-action="area-trend-gran"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const host = content.querySelector('[data-area-trend-chart]')
          if (host) replaceCharts(host, () => chart(C.areaIntensityTrendChart(areaView.dataset, value), '区域活动强度趋势图', 260))
          return
        }
        if (action === 'area-ranking-page') {
          areaView.rankingPage = Number(value) || 1
          const host = content.querySelector('[data-area-ranking-body]')
          if (host) host.innerHTML = renderAreaRankingBody()
          return
        }
      }
      if (routeView) {
        if (action === 'rt-drawer-tab') {
          routeView.drawerTab = value
          target.parentElement.querySelectorAll('[data-action="rt-drawer-tab"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const drawer = content.querySelector('[data-rt-drawer-body]')
          if (drawer) drawer.innerHTML = renderRouteDrawerBody()
          return
        }
        if (action === 'rt-altitude-mode') {
          routeView.altitudeMode = !routeView.altitudeMode
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-raw-tracks') {
          routeView.showRawTracks = !routeView.showRawTracks
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-control-cat') {
          routeView.controlCategory = value
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-select-control') {
          toggleRouteControl(value)
          return
        }
        if (action === 'rt-select-feature') {
          routeView.featureFilter = routeView.featureFilter === value ? '' : value
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-clear-feature') {
          routeView.featureFilter = ''
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-toggle-area') {
          if (routeView.visibleAreaIds.has(value)) routeView.visibleAreaIds.delete(value)
          else routeView.visibleAreaIds.add(value)
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-toggle-airport') {
          if (routeView.visibleAirportIds.has(value)) routeView.visibleAirportIds.delete(value)
          else routeView.visibleAirportIds.add(value)
          refreshRouteMapOnly()
          return
        }
        if (action === 'rt-usage-gran') {
          routeView.usageGran = value
          target.parentElement.querySelectorAll('[data-action="rt-usage-gran"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
          const host = content.querySelector('[data-rt-usage-chart]')
          if (host) replaceCharts(host, () => chart(C.routeUsageChart(routeView.dataset, value), '主航线启用频次分布柱状图', 240))
          return
        }
        if (action === 'rt-member-page') {
          routeView.memberPage = Number(value) || 1
          const host = content.querySelector('[data-rt-members-body]')
          if (host) host.innerHTML = renderRouteMembersBody()
          return
        }
      }
      if (action === 'comm-net-mode' && commNetView) {
        setCommNetMode(value)
        return
      }
      if (action === 'comm-net-play' && commNetView) {
        toggleCommNetPlayback()
        return
      }
      if (action === 'comm-net-step' && commNetView) {
        pauseCommNetPlayback()
        selectCommNetReport(Number(value))
        return
      }
      if (action === 'comm-net-seek' && commNetView) {
        pauseCommNetPlayback()
        selectCommNetReport(Number(value))
        setActiveSidebarView('comm-net-replay')
        const replayPanel = content.querySelector('#archive-comm-net-replay')
        if (replayPanel) scrollToHeading(replayPanel, true)
        return
      }
      if (fusedView) {
        if (action === 'fused-play') {
          if (fusedView.frame) stopFusedPlayback()
          else {
            if (fusedView.time >= fusedView.dataset.end) {
              fusedView.time = fusedView.dataset.start
              drawFusedView()
            }
            setFusedPlayLabel(true)
            fusedView.frame = requestAnimationFrame(stepFusedPlayback)
          }
          return
        }
        if (action === 'fused-rate') {
          const rate = Number(value)
          if (!Number.isFinite(rate) || rate <= 0) return
          fusedView.rate = rate
          target.parentElement.querySelectorAll('[data-action="fused-rate"]').forEach(btnEl => {
            btnEl.setAttribute('aria-pressed', String(Number(btnEl.dataset.value) === rate))
          })
          return
        }
        if (action === 'fused-leg-filter') {
          fusedView.legFilter = fusedView.legFilter === value ? '' : value
          target.parentElement.querySelectorAll('button').forEach(btnEl => {
            btnEl.setAttribute('aria-pressed', String(btnEl.dataset.value === fusedView.legFilter))
          })
          drawFusedView()
          return
        }
        if (action === 'fused-behavior-filter') {
          fusedView.behaviorFilter = value && fusedView.behaviorFilter !== value ? value : ''
          const container = content.querySelector('[data-task-areas]')
          if (container && taskAreaView?.tab === 'features') container.innerHTML = renderFusedBehaviorsAside()
          drawFusedView()
          return
        }
        if (action === 'fused-activity-days') {
          switchFusedActivityDays(Number(value))
          return
        }
        if (action === 'fused-seek-event') {
          stopFusedPlayback()
          fusedView.time = Number(value)
          drawFusedView()
          content.querySelector('[data-fused-map-stage]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
          return
        }
        if (action === 'fused-jump-view') {
          const targetHeading = document.getElementById(sectionId(value))
          if (targetHeading) {
            setActiveSidebarView(value)
            scrollToHeading(targetHeading, true)
          }
          return
        }
      }
      if (commView) {
        if (action === 'comm-point') {
          jumpCommPoint(Number(value), target.dataset.scrollMap === 'true')
          return
        }
        if (action === 'comm-seek-time') {
          stopCommPlayback()
          commView.time = Number(value)
          commView.floatTime = commView.time
          drawCommView()
          return
        }
        if (action === 'comm-play') {
          if (commView.frame) stopCommPlayback()
          else {
            if (commView.time >= commView.dataset.durationSeconds) {
              commView.time = 0
              drawCommView()
            }
            commView.floatTime = commView.time
            setCommPlayLabel(true)
            commView.frame = requestAnimationFrame(stepCommPlayback)
          }
          return
        }
        if (action === 'comm-rate') {
          const rate = Number(value)
          if (!Number.isFinite(rate) || rate <= 0) return
          commView.rate = rate
          target.parentElement.querySelectorAll('[data-action="comm-rate"]').forEach(btnEl => {
            btnEl.setAttribute('aria-pressed', String(Number(btnEl.dataset.value) === rate))
          })
          return
        }
        if (action === 'comm-open-signal') {
          selectCommSignal(value, target.dataset.scrollDetail === 'true')
          return
        }
        if (action === 'comm-param-kind') {
          if (commView.paramKindKey === value) return
          commView.paramKindKey = value
          renderCommParamSection()
          content.querySelector('[data-comm-param-tabs] [aria-pressed="true"]')?.focus({ preventScroll: true })
          return
        }
        if (action === 'comm-jump-signal') {
          const signal = commSelectedSignal()
          if (!signal) return
          stopCommPlayback()
          const records = commParamRecords()
          commView.time = records.length ? records[0].time : signal.from
          commView.floatTime = commView.time
          drawCommView()
          return
        }
      }
    if (radarView) {
        if (action === 'radar-point') {
          jumpRadarPoint(Number(value))
          return
        }
        if (action === 'radar-play') {
          if (radarView.frame) stopRadarPlayback()
          else {
            if (radarView.time >= radarView.dataset.durationSeconds) {
              radarView.time = 0
              drawRadarView()
            }
            radarView.floatTime = radarView.time
            radarView.follow = true
            setRadarPlayLabel(true)
            radarView.frame = requestAnimationFrame(stepRadarPlayback)
          }
          return
        }
        if (action === 'radar-rate') {
          const rate = Number(value)
          if (!Number.isFinite(rate) || rate <= 0) return
          radarView.rate = rate
          target.parentElement.querySelectorAll('[data-action="radar-rate"]').forEach(btnEl => {
            btnEl.setAttribute('aria-pressed', String(Number(btnEl.dataset.value) === rate))
          })
          return
        }
        if (action === 'radar-toggle-layer') {
          radarView.showEquipment = !radarView.showEquipment
          if (!radarView.showEquipment) radarView.focusDeviceId = ''
          drawRadarView()
          return
        }
        if (action === 'radar-param-kind') {
          if (radarView.kind === value) return
          radarView.kind = value
          renderRadarParameters(radarView.time, radarView.exactIndex, true)
          return
        }
        if (action === 'radar-follow') {
          radarView.follow = true
          const activePoint = radarView.exactIndex >= 0 ? radarView.dataset.points[radarView.exactIndex] : null
          if (activePoint?.mode) {
            radarView.mode = activePoint.mode
            setSelectValue(content.querySelector('[data-radar-mode]'), activePoint.mode)
          }
          renderRadarParameters(radarView.time, radarView.exactIndex, true)
          return
        }
        if (action === 'radar-device-prev') {
          if (radarView.devicePage.pageNum > 1) renderRadarDevicePage(radarView.devicePage.code, radarView.devicePage.pageNum - 1)
          return
        }
        if (action === 'radar-device-next') {
          const pageCount = Math.ceil(radarView.devicePage.total / radarView.devicePage.pageSize)
          if (radarView.devicePage.pageNum < pageCount) renderRadarDevicePage(radarView.devicePage.code, radarView.devicePage.pageNum + 1)
          return
        }
        if (action === 'radar-focus-device') {
          toggleRadarDeviceFocus(value, true)
          return
        }
      }
      if (action === 'aircraft-date-reset' && aircraftView) {
        const { defaults } = aircraftView.dataset
        aircraftView.period = [...defaults]
        aircraftView.call = ''
        aircraftView.route = ''
        aircraftView.days.clear()
        aircraftView.origin = ''
        aircraftView.destination = ''
        aircraftView.manualRange = null
        aircraftView.weekdayRange = null
        aircraftView.drilldownLabel = ''
        const startInput = content.querySelector('[data-aircraft-window-start]')
        const endInput = content.querySelector('[data-aircraft-window-end]')
        if (startInput) startInput.value = `${defaults[0]}T00:00`
        if (endInput) endInput.value = `${defaults[1]}T23:59`
        for (const selector of ['[data-aircraft-daily-start]', '[data-aircraft-daily-end]']) {
          const field = content.querySelector(selector)
          if (field) field.value = ''
        }
        for (const selector of ['[data-aircraft-origin]', '[data-aircraft-destination]']) {
          setSelectValue(content.querySelector(selector), '')
        }
        syncAircraftView()
        return
      }
      if (action === 'aircraft-jump-map' && aircraftView) {
        setActiveSidebarView('aircraft-track-map')
        scrollToHeading(document.getElementById(sectionId('aircraft-track-map')), true)
        return
      }
      if (action === 'aircraft-clear-pattern' && aircraftView) {
        aircraftView.call = ''
        aircraftView.route = ''
        aircraftView.days.clear()
        aircraftView.weekdayRange = null
        aircraftView.drilldownLabel = ''
        syncAircraftView()
        return
      }
      if (action === 'aircraft-legend-route' && aircraftView) {
        aircraftView.route = aircraftView.route === value ? '' : value
        syncAircraftView()
        return
      }
      if (action === 'aircraft-map-rate' && aircraftView) {
        const rate = Number(value)
        if (!Number.isFinite(rate) || rate <= 0) return
        aircraftView.rate = rate
        target.parentElement.querySelectorAll('[data-action="aircraft-map-rate"]').forEach(btnEl => {
          btnEl.setAttribute('aria-pressed', String(Number(btnEl.dataset.value) === rate))
        })
        return
      }
      if (action === 'aircraft-call' && aircraftView) {
        aircraftView.call = value
        aircraftView.route = ''
        syncAircraftView()
        return
      }
      if (action === 'aircraft-route' && aircraftView) {
        aircraftView.route = value
        syncAircraftView()
        return
      }
      if (action === 'aircraft-day' && aircraftView) {
        const dayIndex = Number(value)
        if (aircraftView.days.has(dayIndex)) aircraftView.days.delete(dayIndex)
        else aircraftView.days.add(dayIndex)
        if (!aircraftView.days.size) aircraftView.weekdayRange = null
        syncAircraftView()
        return
      }
      if (action === 'aircraft-map-overview' && aircraftView) {
        syncAircraftReplay()
        return
      }
      if (action === 'aircraft-record-replay' && aircraftView) {
        chooseAircraftFlight(value)
        setActiveSidebarView('aircraft-track-map')
        const mapStage = content.querySelector('[data-aircraft-map-stage]')
        const behavior = !global.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'
        mapStage?.scrollIntoView({ block: 'nearest', behavior })
        return
      }
      if (action === 'aircraft-map-play' && aircraftView) {
        if (aircraftView.frame) stopAircraftPlayback()
        else if (aircraftView.selectedFlight || aircraftView.activeWindow?.tracks.length) {
          if (aircraftView.progress >= 1) {
            aircraftView.progress = 0
            drawAircraftMap(false)
          }
          setAircraftPlayLabel(true)
          aircraftView.frame = requestAnimationFrame(stepAircraftPlayback)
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
    if (commNetView && event.target.hasAttribute('data-comm-net-seek')) {
      pauseCommNetPlayback()
      selectCommNetReport(Number(event.target.value))
      return
    }
    if (fusedView && event.target.hasAttribute('data-fused-seek')) {
      stopFusedPlayback()
      const { start, span } = fusedView.dataset
      fusedView.time = start + span * Number(event.target.value) / 1000
      drawFusedView()
      return
    }
    if (commView && event.target.hasAttribute('data-comm-seek')) {
      stopCommPlayback()
      commView.time = Number(event.target.value)
      commView.floatTime = commView.time
      drawCommView()
      return
    }
    if (radarView && event.target.hasAttribute('data-radar-seek')) {
      stopRadarPlayback()
      radarView.time = Number(event.target.value)
      radarView.follow = true
      drawRadarView()
      return
    }
    if (aircraftView && event.target.hasAttribute('data-aircraft-map-seek')) {
      stopAircraftPlayback()
      aircraftView.progress = Number(event.target.value) / 1000
      drawAircraftMap(false)
      return
    }
    if (event.target === playback?.progress) {
      const time = profile.start + (profile.end - profile.start) * Number(event.target.value) / 1000
      if (playback.frame) stopPlayback()
      seekPlayback(time)
    }
  })
  root.addEventListener('submit', event => {
    const windowForm = event.target.closest('[data-aircraft-window-form]')
    if (windowForm && aircraftView) {
      event.preventDefault()
      const errorEl = content.querySelector('[data-aircraft-window-error]')
      const { defaults, dataSpan } = aircraftView.dataset
      const first = windowForm.querySelector('[data-aircraft-window-start]').value
      const last = windowForm.querySelector('[data-aircraft-window-end]').value
      const start = first ? bjLocalTime(first) : -Infinity
      const endRaw = last ? bjLocalTime(last) : Infinity
      const end = last && last.endsWith('23:59') ? endRaw + 59_999 : endRaw
      if (start >= end) {
        if (errorEl) errorEl.textContent = '结束时间须晚于开始时间。'
        return
      }
      const dailyStart = windowForm.querySelector('[data-aircraft-daily-start]').value
      const dailyEnd = windowForm.querySelector('[data-aircraft-daily-end]').value
      if (aircraftView.days.size && (dailyStart || dailyEnd) && (!dailyStart || !dailyEnd || dailyEnd <= dailyStart)) {
        if (errorEl) errorEl.textContent = '请填写每日起止时间，且结束时间须晚于开始时间。'
        return
      }
      if (errorEl) errorEl.textContent = ''
      aircraftView.period = [first ? first.slice(0, 10) : defaults[0], last ? last.slice(0, 10) : defaults[1]]
      const isDefaultSpan = (!first || first === `${defaults[0]}T00:00`) && (!last || last === `${defaults[1]}T23:59`)
      const [dataStart, dataEnd] = dataSpan
      aircraftView.manualRange = isDefaultSpan
        ? null
        : [first ? start : Math.min(dataStart, end - 60_000), last ? end : Math.max(dataEnd, start + 60_000)]
      if (aircraftView.days.size) {
        aircraftView.weekdayRange = dailyStart && dailyEnd ? [timeOfDayMs(dailyStart), timeOfDayMs(dailyEnd)] : null
      }
      syncAircraftView()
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
    if (radarView) {
      if (target.hasAttribute('data-radar-layer')) {
        radarView.showEquipment = Boolean(target.checked)
        if (!radarView.showEquipment) radarView.focusDeviceId = ''
        drawRadarView()
        return
      }
      if (target.hasAttribute('data-radar-mode')) {
        radarView.follow = false
        radarView.mode = target.value
        renderRadarParameters(radarView.time, radarView.exactIndex, true)
        return
      }
      if (target.hasAttribute('data-radar-device-code')) {
        renderRadarDevicePage(target.value, 1)
        return
      }
      if (target.hasAttribute('data-radar-device-pagesize')) {
        radarView.devicePage.pageSize = Number(target.value) || 50
        renderRadarDevicePage(radarView.devicePage.code, 1)
        return
      }
    }
    if (aircraftView) {
      if (target.hasAttribute('data-aircraft-flight-pick')) {
        chooseAircraftFlight(target.value)
        return
      }
      if (target.hasAttribute('data-aircraft-map-call')) {
        aircraftView.call = target.value
        aircraftView.route = ''
        syncAircraftView()
        return
      }
      if (target.hasAttribute('data-aircraft-map-route')) {
        aircraftView.route = target.value
        syncAircraftView()
        return
      }
      if (target.hasAttribute('data-aircraft-origin')) {
        aircraftView.origin = target.value
        syncAircraftView()
        return
      }
      if (target.hasAttribute('data-aircraft-destination')) {
        aircraftView.destination = target.value
        syncAircraftView()
        return
      }
      if (target.hasAttribute('data-aircraft-clear-days')) {
        aircraftView.days.clear()
        aircraftView.weekdayRange = null
        syncAircraftView()
        return
      }
      if (target.hasAttribute('data-aircraft-day')) {
        const dayIndex = Number(target.dataset.aircraftDay)
        if (aircraftView.days.has(dayIndex)) aircraftView.days.delete(dayIndex)
        else aircraftView.days.add(dayIndex)
        if (!aircraftView.days.size) aircraftView.weekdayRange = null
        syncAircraftView()
        return
      }
    }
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
    if (target.hasAttribute('data-airport-task')) {
      const nextTaskId = String(target.value || '')
      if (nextTaskId && nextTaskId !== state.airportTaskId) {
        const prevScroll = content.scrollTop
        state.airportTaskId = nextTaskId
        state.pages = {}
        renderContent()
        content.scrollTop = prevScroll
        content.querySelector('[data-airport-task]')?.focus({ preventScroll: true })
      }
      return
    }
    if (target.hasAttribute('data-area-task')) {
      const nextTaskId = String(target.value || '')
      if (nextTaskId && nextTaskId !== state.areaTaskId) {
        const prevScroll = content.scrollTop
        state.areaTaskId = nextTaskId
        state.pages = {}
        renderContent()
        content.scrollTop = prevScroll
        content.querySelector('[data-area-task]')?.focus({ preventScroll: true })
      }
      return
    }
    if (target.hasAttribute('data-area-time-task')) {
      const nextTaskId = String(target.value || '')
      if (nextTaskId && nextTaskId !== state.areaTimeTaskId) {
        state.areaTimeTaskId = nextTaskId
        refreshAreaTimeSectionOnly()
        content.querySelector('[data-area-time-task]')?.focus({ preventScroll: true })
      }
      return
    }
    if (target.hasAttribute('data-route-task')) {
      const nextTaskId = String(target.value || '')
      if (nextTaskId && nextTaskId !== state.routeTaskId) {
        const prevScroll = content.scrollTop
        state.routeTaskId = nextTaskId
        state.pages = {}
        renderContent()
        content.scrollTop = prevScroll
        content.querySelector('[data-route-task]')?.focus({ preventScroll: true })
      }
      return
    }
    if (target.hasAttribute('data-airport-radius')) {
      const nextRadius = Number(target.value)
      if ([30, 50, 100, 120].includes(nextRadius)) {
        state.airportRadiusKm = nextRadius
        if (airportView) renderContent()
      }
      return
    }
    const selector = target.hasAttribute('data-days') ? '[data-days]' : target.hasAttribute('data-month') ? '[data-month]' : ''
    if (!selector) return
    if (selector === '[data-days]') {
      state.days = Number(target.value)
      state.month = ''
      const month = content.querySelector('[data-month]')
      if (month) setSelectValue(month, '')
    } else {
      state.month = target.value
    }
    state.pages = {}
    if (airportView || areaView || routeView) {
      renderContent()
    } else {
      refreshSection('professional')
      renderNav(D.context(state.entity, state.days, state.month), statusContext())
    }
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
    state = { ...state, entity: selected, view: 'attributes', mediaType: 'image', pages: {}, photo: 0, days: 30, month: '', statusYear: D.statusYears[0], mapLayer: '', relationCategory: 'entity', targetStatusDim: selected.type === 'comm_net' ? 'members' : 'points', trackFilters: {}, recordRules: {}, fusedTrackId: '', airportTaskId: '', areaTaskId: '', areaTimeTaskId: '', routeTaskId: '', payloadAttributes: payload.attributes || [] }
    render()
  } })
  global.addEventListener('storage', event => {
    if (event.key === 'ew_intel_unified_tasks_v2' && (routeView || airportView || areaView)) {
      renderContent()
    }
  })
  if (global.parent === global) render()
})(window)
