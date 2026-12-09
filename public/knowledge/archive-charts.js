(function (global) {
  'use strict'
  const colors = ['#64b8ff', '#20c9b4', '#e8bb51', '#a99aff', '#ef8790', '#76b7b2']
  const { projectMercator, unprojectMercator } = global.ArchiveArcgisBasemap
  const projection = { project: projectMercator, unproject: unprojectMercator }
  const text = '#d9e8f7', muted = '#9fb4ca', line = '#29435f'
  const base = () => ({ animationDuration: 300, color: colors, backgroundColor: 'transparent', textStyle: { color: text, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 12 }, tooltip: { trigger: 'axis', renderMode: 'richText', backgroundColor: '#081525', borderColor: line, textStyle: { color: text } }, grid: { left: 16, right: 20, top: 44, bottom: 18, containLabel: true }, legend: { top: 4, right: 8, textStyle: { color: muted, fontSize: 12 }, itemWidth: 13, itemHeight: 8 }, aria: { enabled: true } })
  const axis = name => ({ type: 'value', name, nameTextStyle: { color: muted, fontSize: 12 }, axisLabel: { color: muted }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: line, type: 'dashed' } } })
  function empty(message = '当前范围暂无记录') { return { ...base(), tooltip: { show: false }, graphic: [{ type: 'text', left: 'center', top: 'middle', style: { text: message, fill: muted, font: '13px Microsoft YaHei' } }], series: [] } }
  function trend(labels, series, unit = '次', options = {}) {
    if (!labels.length) return empty()
    const result = { ...base(), xAxis: { type: 'category', boundaryGap: false, data: labels, axisLabel: { color: muted, hideOverlap: true }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }, yAxis: axis(unit), series: series.map(s => ({ type: 'line', smooth: .25, symbolSize: 4, showSymbol: labels.length <= 12, lineStyle: { width: 2 }, emphasis: { focus: 'series' }, ...s })) }
    if (options.integer) result.yAxis.minInterval = 1
    if (labels.length > 16 && options.zoom !== false) { result.grid.bottom = 42; result.dataZoom = [{ type: 'inside' }, { type: 'slider', bottom: 1, height: 16, borderColor: line, textStyle: { color: muted }, fillerColor: '#64b8ff22', backgroundColor: '#081525' }] }
    return result
  }
  function donut(data, unit = '个') {
    if (!data.some(row => row.value > 0)) return empty()
    return { ...base(), tooltip: { ...base().tooltip, trigger: 'item', formatter: `{b}\n{c} ${unit}（{d}%）` }, legend: { type: 'scroll', orient: 'vertical', right: 0, top: 'middle', width: '44%', textStyle: { color: text, width: 120, overflow: 'truncate' }, itemWidth: 10, itemHeight: 8 }, series: [{ type: 'pie', center: ['30%', '50%'], radius: ['47%', '70%'], avoidLabelOverlap: true, label: { show: false }, emphasis: { scaleSize: 5, label: { show: true, position: 'center', color: text, fontSize: 13, formatter: '{c}' } }, data }] }
  }
  function bars(data, unit = '个', horizontal = true) {
    if (!data.length) return empty()
    const result = { ...base(), grid: { left: 12, right: 56, top: 28, bottom: 18, containLabel: true }, tooltip: { ...base().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } }, series: [{ type: 'bar', barMaxWidth: 18, data: data.map(d => d.value), label: { show: true, position: horizontal ? 'right' : 'top', color: text, fontSize: 12 }, itemStyle: { borderRadius: horizontal ? [0, 2, 2, 0] : [2, 2, 0, 0] } }] }
    const category = { type: 'category', data: data.map(d => d.name), inverse: horizontal, axisLabel: { color: muted, width: 110, overflow: 'truncate' }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }
    result.xAxis = horizontal ? axis(unit) : category
    result.yAxis = horizontal ? category : axis(unit)
    return result
  }
  function dual(points) {
    if (!points.length) return empty('当前范围暂无可用轨迹')
    return { ...base(), grid: { left: 16, right: 20, top: 46, bottom: 24, containLabel: true }, xAxis: { type: 'category', boundaryGap: false, data: points.map(p => p.index), name: '采样点', axisLabel: { color: muted }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }, yAxis: [axis('航速（kt）'), { ...axis('高度（m）'), splitLine: { show: false } }], series: [{ type: 'line', name: '航速（kt）', data: points.map(p => p.speed), showSymbol: false, smooth: .25, lineStyle: { width: 2 } }, { type: 'line', name: '高度（m）', yAxisIndex: 1, data: points.map(p => p.height), showSymbol: false, smooth: .25, lineStyle: { width: 2 } }] }
  }
  const stateColors = { full: '#43d99b', partial: '#ffb84d', none: '#29435f', active: '#43d99b', idle: '#ffb84d', silent: '#29435f', complete: '#43d99b', missing: '#29435f', continuous: '#43d99b', broken: '#ffb84d', lost: '#29435f' }
  const statusDate = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'full', timeZone: 'UTC' })
  function status(rows, levels, annual = false) {
    if (!rows.length) return empty()
    const option = base()
    return {
      ...option,
      animation: false,
      tooltip: { ...option.tooltip, trigger: 'item', confine: true, formatter: ({ value, seriesName }) => `${statusDate.format(new Date(value[0]))}\n${seriesName}` },
      legend: {
        bottom: 0,
        left: 'center',
        selectedMode: false,
        icon: 'roundRect',
        itemWidth: 11,
        itemHeight: 11,
        textStyle: { color: muted, fontSize: 12 },
        data: levels.map(level => level.label),
      },
      calendar: {
        range: [rows[0].date, rows.at(-1).date],
        orient: 'horizontal',
        top: annual ? 38 : 28,
        left: annual ? 42 : 'center',
        right: annual ? 12 : undefined,
        cellSize: annual ? ['auto', 15] : 28,
        splitLine: { show: false },
        itemStyle: { color: 'transparent', borderWidth: 0 },
        yearLabel: { show: false },
        monthLabel: { position: 'start', margin: 8, formatter: '{M}月', color: muted, fontSize: 12 },
        dayLabel: { firstDay: 1, position: 'start', margin: 8, nameMap: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], color: muted, fontSize: 12 },
      },
      series: levels.map(level => ({
        name: level.label,
        type: 'scatter',
        coordinateSystem: 'calendar',
        symbol: 'roundRect',
        symbolSize: annual ? 8 : 23,
        itemStyle: { color: stateColors[level.id], opacity: 1 },
        emphasis: { scale: false, itemStyle: { borderColor: text, borderWidth: 1 } },
        data: rows.filter(row => row.level === level.id).map(row => [row.date, 1]),
      })),
    }
  }
  function graph(nodes, edges) {
    if (!nodes.length) return empty()
    const others = nodes.length - 1
    const data = nodes.map((n, i) => ({ ...n, name: n.name, category: n.category || 0, x: i ? 500 + Math.cos((i - 1) * 2 * Math.PI / Math.max(others, 1) - Math.PI / 2) * 230 : 500, y: i ? 270 + Math.sin((i - 1) * 2 * Math.PI / Math.max(others, 1) - Math.PI / 2) * 150 : 270, symbolSize: i ? 34 : 48, itemStyle: { color: i ? '#132e49' : '#194d73', borderWidth: 1.5, borderColor: colors[n.category || 0] } }))
    const categories = ['中心对象', '关联实体', '设备与事件', '通信与资料'].map(name => ({ name }))
    return { ...base(), legend: { show: false }, tooltip: { ...base().tooltip, trigger: 'item', formatter: item => item.dataType === 'edge' ? item.data.relation : item.name }, series: [{ type: 'graph', categories, layout: 'none', roam: true, draggable: true, data, links: edges.map(e => ({ ...e, label: { show: true, formatter: e.relation } })), label: { show: true, position: 'bottom', color: text, fontSize: 12, width: 130, overflow: 'break', lineHeight: 16 }, edgeSymbol: ['none', 'arrow'], edgeSymbolSize: [0, 7], lineStyle: { color: '#7890ac', curveness: .06 }, edgeLabel: { color: muted, fontSize: 12 }, emphasis: { focus: 'adjacency' } }] }
  }
  function geo(selected, layer, rows, points, data) {
    const selectedArea = selected.type === 'active_area' ? selected : data.entity(selected.areaId) || data.entity(rows.at(-1)?.areaId)
    const selectedRoute = selected.type === 'main_route' ? selected : data.entity(rows.at(-1)?.routeId)
    const focus = selected.type === 'airport' ? selected : selectedArea
    const geo = { map: 'knowledge-region', projection, roam: true, zoom: selected.type === 'airport' ? 6 : 4.2, center: projectMercator(focus ? [focus.lon, focus.lat] : [-7.4, 32.5]), scaleLimit: { min: 1, max: 24 }, itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' }, emphasis: { label: { show: false }, itemStyle: { areaColor: '#24455f50' } }, label: { show: false } }
    const relatedAirports = new Set(rows.flatMap(row => [row.origin, row.destination])); if (selected.type === 'airport') relatedAirports.add(selected.id)
    const series = [{ type: 'scatter', coordinateSystem: 'geo', name: '关联机场', symbol: 'pin', symbolSize: 30, itemStyle: { color: colors[0] }, label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 12 }, data: data.airports.filter(a => relatedAirports.has(a.id)).map(a => ({ name: a.name, value: [a.lon, a.lat], entityId: a.id })) }]
    if (layer === 'route' || layer === 'controls' || layer === 'intercepts') {
      const path = points.length ? points : data.track(rows.at(-1))
      if (path.length) series.push({ type: 'lines', coordinateSystem: 'geo', polyline: true, name: selected.type === 'main_route' ? '融合主航线' : '代表轨迹', lineStyle: { color: colors[0], width: 2.5, opacity: .95 }, data: [{ coords: path.map(p => [p.lon, p.lat]) }] })
      if (layer === 'intercepts') series.push({ type: 'scatter', coordinateSystem: 'geo', name: '截获点位', symbolSize: 5, itemStyle: { color: colors[1] }, data: path.map(p => ({ name: data.stamp(p.time), value: [p.lon, p.lat, p.height] })) })
    }
    if (selectedArea && ['area', 'controls', 'route'].includes(layer)) series.push({ type: 'lines', coordinateSystem: 'geo', polyline: true, name: '任务区域边界', lineStyle: { color: colors[2], type: 'dashed', width: 2, opacity: 1 }, data: [{ coords: [...selectedArea.vertices, selectedArea.vertices[0]], entityId: selectedArea.id }] })
    if (selected.type === 'airport' && layer === 'approach') {
      const ring = Array.from({ length: 65 }, (_, i) => [selected.lon + Math.cos(i * Math.PI / 32) * .22, selected.lat + Math.sin(i * Math.PI / 32) * .18])
      series.push({ type: 'lines', coordinateSystem: 'geo', polyline: true, name: '进近示意范围', lineStyle: { color: colors[2], type: 'dashed', opacity: .9 }, data: [{ coords: ring }] })
    }
    if (layer === 'controls' && selectedRoute) series.push({ type: 'scatter', coordinateSystem: 'geo', name: '控制点', symbolSize: 11, itemStyle: { color: colors[2] }, label: { show: true, formatter: '{b}', color: text, position: 'right', fontSize: 12 }, data: data.controls(selectedRoute, rows.at(-1)).map(c => ({ name: c.name, value: [c.point.lon, c.point.lat] })) })
    return { ...base(), legend: { show: false }, tooltip: { ...base().tooltip, trigger: 'item', formatter: p => p.name || p.seriesName }, geo, series }
  }
  const timeLabel = time => new Date(time).toISOString().slice(11, 19)
  function profileTimeAxis(profile, show = true) {
    return {
      type: 'time', min: profile.start, max: profile.end, splitNumber: 5,
      axisLabel: { show, color: muted, formatter: timeLabel, hideOverlap: true, showMinLabel: false, showMaxLabel: false },
      axisLine: { show, lineStyle: { color: line } }, axisTick: { show: false }, splitLine: { show: false },
    }
  }
  function profileTimeline(profile, intervals, showAxis) {
    const option = base()
    return {
      ...option, useUTC: true, animation: false, legend: { show: false },
      grid: { left: 27, right: 27, top: 7, bottom: showAxis ? 25 : 7 },
      xAxis: profileTimeAxis(profile, showAxis),
      yAxis: { type: 'category', data: ['区间'], show: false },
      tooltip: { ...option.tooltip, trigger: 'item', confine: true, formatter: ({ data: item }) =>
        `${item.name}\n${timeLabel(item.value[0])} ～ ${timeLabel(item.value[1])}` },
      series: [{
        type: 'custom', encode: { x: [0, 1], y: 2 },
        data: intervals.map(interval => ({ name: interval.name, value: [interval.start, interval.end, 0], itemStyle: { color: interval.color } })),
        renderItem(params, api) {
          const [left, y] = api.coord([api.value(0), api.value(2)])
          const [right] = api.coord([api.value(1), api.value(2)])
          const width = Math.max(0, right - left - 1)
          const interval = intervals[params.dataIndex]
          const children = [{ type: 'rect', shape: { x: left, y: y - 15, width, height: 30, r: 2 }, style: { fill: interval.color } }]
          const shortName = interval.name === '静默／待机' ? '待机' : interval.name.replace(/模式$/, '')
          const label = width >= interval.name.length * 12 + 4 ? interval.name : shortName
          if (width >= 29) children.push({
            type: 'text',
            style: { x: left + width / 2, y, text: label, width: width - 4, overflow: 'truncate', align: 'center', verticalAlign: 'middle', fill: '#fff', font: '12px Microsoft YaHei, sans-serif' },
          })
          return { type: 'group', children }
        },
      }],
    }
  }
  function profileShare(intervals) {
    const totals = new Map()
    for (const interval of intervals) {
      const slice = totals.get(interval.name) || { name: interval.name, value: 0, itemStyle: { color: interval.color } }
      slice.value += (interval.end - interval.start) / 1000
      totals.set(interval.name, slice)
    }
    const data = [...totals.values()]
    const total = data.reduce((sum, slice) => sum + slice.value, 0)
    const option = donut(data, '秒')
    option.legend.formatter = name => `${name}  ${Math.round(totals.get(name).value * 100 / total)}%`
    option.series[0].center = ['34%', '50%']
    return option
  }
  function profileFrequency(profile) {
    const option = base()
    const bands = { 'C 波段': [4, 8], 'X 波段': [8, 12], 'Ku 波段': [12, 18] }
    const bandSeries = Object.entries(bands).map(([name, [min, max]]) => {
      const intervals = profile.frequency.filter(interval => interval.name === name)
      const color = intervals[0].color
      return {
        name, type: 'line', data: [], itemStyle: { color }, silent: true,
        markArea: { silent: true, label: { show: false }, itemStyle: { color: `${color}25`, borderColor: `${color}99`, borderWidth: 1 },
          data: intervals.map(interval => [{ xAxis: interval.start, yAxis: min }, { xAxis: interval.end, yAxis: max }]) },
      }
    })
    const readings = profile.frequency.map(interval => [interval.start, interval.value])
    readings.push([profile.end, profile.frequency.at(-1).value])
    return {
      ...option, useUTC: true,
      grid: { left: 10, right: 16, top: 60, bottom: 16, containLabel: true },
      legend: { ...option.legend, type: 'scroll', left: 8, data: [...Object.keys(bands), '瞬时频率'] },
      xAxis: profileTimeAxis(profile),
      yAxis: { ...axis(''), min: 3, max: 20 },
      graphic: [{ type: 'text', left: 4, top: 37, style: { text: '频率（吉赫兹）', fill: muted, font: '12px Microsoft YaHei' } }],
      tooltip: { ...option.tooltip, confine: true, valueFormatter: value => `${value} 吉赫兹` },
      series: [...bandSeries, {
        name: '瞬时频率', type: 'line', step: 'end', data: readings, symbolSize: 5,
        itemStyle: { color: '#5ca8ff' }, lineStyle: { width: 2, shadowColor: '#438aff', shadowBlur: 8 },
      }],
    }
  }
  function profileMotion(profile, analysis) {
    const option = base()
    const speed = '#62b6ff', height = '#34d2b4'
    return {
      ...option, useUTC: true, color: [speed, height],
      grid: { top: 39, bottom: 14, left: 16, right: 16, containLabel: true },
      legend: { ...option.legend, top: 2, left: 'center', right: 'auto' },
      tooltip: {
        ...option.tooltip,
        confine: true,
        formatter: readings => [
          `${timeLabel(readings[0].value[0])} UTC`,
          ...readings.map(reading => `${reading.marker}${reading.seriesName}：${reading.value[1]} ${reading.seriesIndex === 0 ? '千米/时' : '米'}`),
        ].join('\n'),
      },
      xAxis: { ...profileTimeAxis(profile), axisPointer: { label: { formatter: ({ value }) => timeLabel(value) } } },
      yAxis: [
        { ...axis('千米/时'), nameLocation: 'end', nameGap: 10, nameTextStyle: { color: speed, fontSize: 12 } },
        { ...axis('米'), nameLocation: 'end', nameGap: 10, nameTextStyle: { color: height, fontSize: 12 }, splitLine: { show: false } },
      ],
      series: [
        { name: '速度', yAxisIndex: 0, data: profile.points.map(point => [point.time, Math.round(point.speed * 1.852)]) },
        { name: '高度', yAxisIndex: 1, data: profile.points.map(point => [point.time, point.height]) },
      ].map((series, index) => ({
        ...series, type: 'line', smooth: .35, showSymbol: false, sampling: 'lttb', lineStyle: { width: 2 },
        ...(analysis ? { markArea: { silent: true, label: { show: false }, data: analysis.segments
          .filter(segment => segment.type.metric === (index === 0 ? 'speed' : 'height'))
          .map(segment => [{ xAxis: segment.start, itemStyle: { color: `${segment.type.color}20` } }, { xAxis: segment.end }]) } } : {}),
      })),
    }
  }
  const segmentHours = segment => `${timeLabel(segment.start)} ～ ${timeLabel(segment.end)} UTC`
  const segmentDelta = segment => `${segment.change > 0 ? '+' : ''}${Math.round(segment.change)} ${segment.type.metric === 'speed' ? '千米/时' : '米'}`
  function profileTrackLayers(analysis, filter = '') {
    const data = analysis.segments.filter(segment => !filter || segment.type.id === filter)
    const lines = ['height', 'speed'].map((metric, index) => ({
      id: `track-${metric}`, name: '航迹分段', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 2 + index,
      lineStyle: { width: index === 0 ? 8 : 4, opacity: .95 },
      data: data.filter(segment => segment.type.metric === metric).map(segment => ({
        name: segment.type.name, coords: segment.points.map(point => [point.lon, point.lat]), lineStyle: { color: segment.type.color },
        segmentStart: segment.start, detail: `${segmentHours(segment)}\n变化量 ${segmentDelta(segment)}`,
      })),
    }))
    const labels = {
      id: 'track-labels', name: '航段行为', type: 'scatter', coordinateSystem: 'geo', z: 6,
      symbolSize: 5, labelLayout: { moveOverlap: 'shiftX' },
      label: { show: true, formatter: '{b}', distance: 8, fontSize: 12, fontWeight: 600, backgroundColor: '#0a1727eb', borderWidth: 1, borderRadius: 4, padding: [4, 6] },
      data: data.map(segment => {
        const { points, type } = segment
        const position = (points.length - 1) / 2
        const start = points[Math.floor(position)], end = points[Math.ceil(position)]
        return {
          name: type.name, value: [(start.lon + end.lon) / 2, (start.lat + end.lat) / 2],
          label: { position: type.metric === 'speed' ? 'top' : 'bottom', color: type.color, borderColor: `${type.color}a0` },
          itemStyle: { color: type.color, opacity: 1 },
          segmentStart: segment.start, detail: `${segmentHours(segment)}\n变化量 ${segmentDelta(segment)}`,
        }
      }),
    }
    return [...lines, labels]
  }
  function profileTaskAreas(areas, selectedId) {
    const confirmed = area => Boolean(area.savedAt || area.relatedKind === 'catalog')
    const color = area => confirmed(area) ? '#47dfb1' : '#65acff'
    const data = areas.map(area => ({
      name: area.name, taskAreaId: area.id, value: [area.lon, area.lat],
      detail: area.relatedKind === 'catalog'
        ? `关联任务区 · ${area.category}\n${area.count} 次观测`
        : `${area.savedAt ? '已入库' : '待确认'} · ${area.category}\n${area.evidence.length} 条盘旋航迹`,
    }))
    return [
      { id: 'profile-area-shapes', name: '任务区边界', type: 'custom', coordinateSystem: 'geo', z: 1, data,
        renderItem({ dataIndex }, api) {
          const area = areas[dataIndex]
          const active = area.id === selectedId
          return { type: 'polygon', shape: { points: area.vertices.map(vertex => api.coord(vertex)) },
            style: { fill: `${color(area)}${active ? '45' : '28'}`, stroke: color(area), lineWidth: active ? 2.5 : 1.5, lineDash: confirmed(area) ? [] : [5, 3] } }
        } },
      { id: 'profile-area-pins', name: '任务区', type: 'scatter', coordinateSystem: 'geo', symbol: 'pin', symbolSize: 24, z: 4,
        data: data.map((item, index) => ({ ...item, itemStyle: { color: color(areas[index]), opacity: .96 } })) },
    ]
  }
  function profileTrackTimeline(profile, analysis) {
    const option = base()
    return {
      ...option, useUTC: true, animation: false, legend: { show: false },
      grid: { left: 78, right: 24, top: 9, bottom: 23 },
      xAxis: profileTimeAxis(profile),
      yAxis: { type: 'category', inverse: true, data: analysis.types.map(type => type.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted }, splitArea: { show: true, areaStyle: { color: ['#122136', '#0e1b2c'] } } },
      tooltip: { ...option.tooltip, trigger: 'item', confine: true, formatter: ({ data: item }) => `${item.name}\n${item.detail}` },
      series: [{
        type: 'custom', encode: { x: [0, 1], y: 2 },
        data: analysis.segments.map(segment => ({ name: segment.type.name, value: [segment.start, segment.end, segment.lane], itemStyle: { color: segment.type.color }, segmentStart: segment.start, detail: `${segmentHours(segment)}\n变化量 ${segmentDelta(segment)}` })),
        renderItem(params, api) {
          const [left, y] = api.coord([api.value(0), api.value(2)])
          const [right] = api.coord([api.value(1), api.value(2)])
          return { type: 'rect', shape: { x: left, y: y - 7, width: Math.max(2, right - left), height: 14, r: 3 }, style: { fill: api.visual('color') } }
        },
      }],
    }
  }
  function communicationSignal(profile, samples, name, unit, decimals) {
    const option = base()
    const data = samples.map(sample => [sample.start, sample.value])
    data.push([profile.end, samples.at(-1).value])
    return {
      ...option, useUTC: true, animation: false, color: ['#34d2b4'],
      grid: { left: 58, right: 20, top: 25, bottom: 28 },
      legend: { show: false },
      tooltip: { ...option.tooltip, confine: true, axisPointer: { type: 'line' }, valueFormatter: value =>
        unit ? `${Number(value).toFixed(decimals)} ${unit}` : String(value) },
      xAxis: profileTimeAxis(profile),
      yAxis: { ...axis(unit), min: 0, minInterval: 1 },
      series: [{ name, type: 'line', step: 'end', showSymbol: false, lineStyle: { width: 2 }, areaStyle: { opacity: .10 }, data }],
    }
  }
  function aircraftRoutes(target, { airports, routes }) {
    const option = base()
    return {
      ...option,
      legend: { show: false },
      tooltip: { ...option.tooltip, trigger: 'item', confine: true, formatter: ({ data }) => `${data.name}\n${data.count} 架次` },
      geo: {
        map: 'knowledge-region', projection, roam: true, boundingCoords: [[-2, 52], [17, 33]],
        left: 10, top: 8, right: 10, bottom: 8, aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' }, emphasis: { disabled: true }, select: { disabled: true },
      },
      series: [
        { type: 'lines', name: '关联航线', coordinateSystem: 'geo', z: 2, data: routes.map((route, i) => ({
          name: route.name, count: route.count, coords: [target.base.coordinates, route.airport.coordinates],
          lineStyle: { color: colors[i], width: 2 + route.share / 20, curveness: .12, opacity: .9 },
        })) },
        { type: 'scatter', name: '关联机场', coordinateSystem: 'geo', z: 3, data: airports.map(airport => ({
          name: airport.name, value: airport.coordinates, code: airport.code, count: airport.count,
          symbolSize: airport.code === target.base.code ? 15 : 10,
          itemStyle: { color: airport.code === target.base.code ? colors[1] : colors[0], borderColor: '#e3efff', borderWidth: 1.5 },
        })), label: { show: true, position: 'right', formatter: ({ data }) => data.code, color: text, fontSize: 12, textBorderColor: '#081525', textBorderWidth: 3 } },
      ],
    }
  }
  function aircraftHistory(flights, flightTrack) {
    const option = base()
    const airports = [...new Set(flights.flatMap(flight => [flight.from, flight.to]))]
    const paths = flights.map((flight, index) => ({
      id: flight.id, name: `${flight.from.code} → ${flight.to.code} · ${timeLabel(flight.start)} UTC`,
      coords: flightTrack(flight), lineStyle: { color: colors[index % colors.length] },
    }))
    const pathsPoints = paths.flatMap(path => path.coords)
    const longitude = pathsPoints.map(([lon]) => lon), latitude = pathsPoints.map(([, lat]) => lat)
    const west = Math.min(...longitude), east = Math.max(...longitude)
    const south = Math.min(...latitude), north = Math.max(...latitude)
    const dx = Math.max(1.25, (east - west) * .17), dy = Math.max(1, (north - south) * .14)
    return {
      ...option, animation: false, legend: { show: false },
      tooltip: { ...option.tooltip, trigger: 'item', confine: true, formatter: '{b}' },
      geo: {
        map: 'knowledge-region', projection, roam: true, boundingCoords: [[west - dx, north + dy], [east + dx, south - dy]],
        left: 8, right: 8, top: 12, bottom: 12, aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' }, emphasis: { disabled: true }, select: { disabled: true },
      },
      series: [
        { id: 'aircraft-history-routes', name: '匹配航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 2,
          lineStyle: { width: 1.5, opacity: .52 }, data: paths },
        { id: 'aircraft-history-trail', name: '已回放航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 4, silent: true,
          lineStyle: { color: '#7af4df', width: 3, opacity: 1 }, data: [] },
        { id: 'aircraft-history-position', name: '当前位置', type: 'scatter', coordinateSystem: 'geo', symbolSize: 10, z: 6, silent: true,
          itemStyle: { color: '#70e8d0', borderColor: '#f0fffc', borderWidth: 2 }, data: [] },
        { type: 'scatter', name: '关联机场', coordinateSystem: 'geo', z: 5, symbolSize: 8,
          data: airports.map(airport => ({ name: airport.name, code: airport.code, value: airport.coordinates })),
          itemStyle: { color: '#91cfff', borderColor: '#ebf7ff', borderWidth: 1 },
          label: { show: true, position: 'bottom', formatter: ({ data }) => data.code, color: text, fontSize: 12, textBorderColor: '#081525', textBorderWidth: 3 } },
      ],
    }
  }
  const arrowSymbol = 'path://M0,-10 L7,8 L0,3 L-7,8 Z'
  function aircraftTrackHeading(from, to) {
    const p1 = projectMercator(from), p2 = projectMercator(to)
    return -Math.atan2(p2[0] - p1[0], -(p2[1] - p1[1])) * 180 / Math.PI
  }
  function aircraftTrackMap(dataset, initial = {}) {
    const option = base()
    const coords = [
      ...dataset.airports.map(airport => airport.coordinates),
      ...dataset.flights.flatMap(flight => flight.coords),
    ]
    const longitude = coords.map(([lon]) => lon), latitude = coords.map(([, lat]) => lat)
    const west = Math.min(...longitude), east = Math.max(...longitude)
    const south = Math.min(...latitude), north = Math.max(...latitude)
    const dx = Math.max(1.25, (east - west) * .18), dy = Math.max(1, (north - south) * .16)
    const baseCode = dataset.airports[0]?.code
    return {
      ...option, animation: false, legend: { show: false },
      tooltip: {
        ...option.tooltip, trigger: 'item', confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || params.seriesName,
      },
      geo: {
        map: 'knowledge-region', projection, roam: true,
        boundingCoords: [[west - dx, north + dy], [east + dx, south - dy]],
        left: 10, right: 10, top: 14, bottom: 14, aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
        emphasis: { disabled: true }, select: { disabled: true },
      },
      series: [
        {
          id: 'aircraft-map-routes', name: '匹配航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 2,
          lineStyle: { width: 2, opacity: .68 }, data: initial.routes || [],
        },
        {
          id: 'aircraft-map-trail', name: '已回放航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 4, silent: true,
          lineStyle: { color: '#7af4df', width: 3.5, opacity: 1 }, data: initial.trail || [],
        },
        {
          id: 'aircraft-map-arrows', name: '当前位置与航向', type: 'scatter', coordinateSystem: 'geo', z: 6,
          symbol: arrowSymbol, symbolSize: 16, data: initial.arrows || [],
        },
        {
          id: 'aircraft-map-airports', name: '关联机场', type: 'scatter', coordinateSystem: 'geo', z: 5,
          data: dataset.airports.map(airport => ({
            name: `${airport.code} · ${airport.name}`, code: airport.code, value: airport.coordinates,
            detail: airport.code === baseCode ? '运营基地' : '通航机场',
            symbolSize: airport.code === baseCode ? 11 : 8,
            itemStyle: { color: airport.code === baseCode ? colors[1] : '#91cfff', borderColor: '#ebf7ff', borderWidth: 1.5 },
          })),
          label: { show: true, position: 'bottom', formatter: ({ data }) => data.code, color: text, fontSize: 12, textBorderColor: '#081525', textBorderWidth: 3 },
        },
      ],
    }
  }
  function aircraftTimeHeatmap(heatmap) {
    if (!heatmap?.cells?.length) return empty()
    const option = base()
    const maxVal = Math.max(2, heatmap.max)
    return {
      ...option,
      animation: false,
      grid: { left: 42, right: 14, top: 10, bottom: 52 },
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: ({ data }) => {
          const [hour, dayIndex, count] = data.value
          const hourStr = `${String(hour).padStart(2, '0')}:00–${String(hour).padStart(2, '0')}:59`
          const dayName = heatmap.days[dayIndex]
          if (!count) return `${dayName} · ${hourStr}\n无起飞记录`
          return `${dayName} · ${hourStr}\n起飞 ${count} 次${data.range ? `\n起飞时刻：${data.range}` : ''}\n点击筛选${dayName}`
        },
      },
      xAxis: {
        type: 'category',
        data: heatmap.hours,
        axisLabel: { color: muted, fontSize: 11, interval: 1 },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: heatmap.days,
        inverse: true,
        axisLabel: { color: text, fontSize: 12 },
        axisLine: { show: false },
        axisTick: { show: false },
        splitArea: { show: false },
      },
      visualMap: {
        type: 'continuous',
        min: 1,
        max: maxVal,
        orient: 'horizontal',
        left: 'center',
        bottom: 2,
        itemWidth: 10,
        itemHeight: 110,
        calculable: false,
        text: ['高频', '低频'],
        textStyle: { color: muted, fontSize: 11 },
        inRange: { color: ['#1b4f7d', '#2f82cd', '#5ab4ff', '#4be5ca'] },
        outOfRange: { color: '#0d1a2b' },
      },
      series: [{
        name: '起飞频次',
        type: 'heatmap',
        data: heatmap.cells.map(cell => ({
          value: [cell.hour, cell.day, cell.count],
          range: cell.range,
          aircraftFilter: cell.count ? { kind: 'day', value: cell.day, label: `起飞星期 · ${heatmap.days[cell.day]}` } : null,
        })),
        label: {
          show: true,
          formatter: ({ value }) => value[2] > 0 ? String(value[2]) : '',
          color: '#f2f9ff',
          textBorderColor: '#071525',
          textBorderWidth: 2,
          fontSize: 11,
          fontWeight: 600,
        },
        itemStyle: { borderColor: '#091422', borderWidth: 2, borderRadius: 2 },
        emphasis: { itemStyle: { borderColor: '#e2ecf5', borderWidth: 1.5 } },
      }],
    }
  }
  function aircraftAirportCompare(airports) {
    if (!airports?.length) return empty()
    const option = base()
    return {
      ...option,
      color: [colors[0], colors[1]],
      grid: { left: 16, right: 16, top: 38, bottom: 16, containLabel: true },
      legend: { top: 4, right: 8, textStyle: { color: muted, fontSize: 12 }, itemWidth: 12, itemHeight: 8 },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: items => {
          const airport = airports[items[0].dataIndex]
          return [
            `${airport.code}${airport.isBase ? '（运营基地）' : ''} · ${airport.name}`,
            ...items.map(item => `${item.marker}${item.seriesName}：${item.value} 次`),
            `合计：${airport.total} 次`,
          ].join('\n')
        },
      },
      xAxis: {
        type: 'category',
        data: airports.map(item => item.isBase ? `${item.code}\n基地` : item.code),
        axisLabel: { color: text, fontSize: 11, lineHeight: 15 },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
      },
      yAxis: { ...axis('架次'), minInterval: 1 },
      series: [
        {
          name: '起飞',
          type: 'bar',
          barMaxWidth: 18,
          barGap: '22%',
          itemStyle: { borderRadius: [3, 3, 0, 0] },
          label: { show: true, position: 'top', color: text, fontSize: 11 },
          data: airports.map(item => ({
            value: item.departures,
            aircraftFilter: { kind: 'origin', value: item.code, label: `起飞机场 · ${item.code}` },
          })),
        },
        {
          name: '落地',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { borderRadius: [3, 3, 0, 0] },
          label: { show: true, position: 'top', color: text, fontSize: 11 },
          data: airports.map(item => ({
            value: item.arrivals,
            aircraftFilter: { kind: 'destination', value: item.code, label: `落地机场 · ${item.code}` },
          })),
        },
      ],
    }
  }
  function aircraftRouteDonut(routes) {
    if (!routes?.length) return empty()
    const total = routes.reduce((sum, item) => sum + item.value, 0)
    const option = base()
    const byName = new Map(routes.map(item => [item.name, item]))
    return {
      ...option,
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: ({ name, value, percent }) => `${name}\n${value} 次（${percent}%）\n点击筛选该航线`,
      },
      legend: {
        type: 'scroll',
        orient: 'vertical',
        right: 4,
        top: 'middle',
        width: '48%',
        itemWidth: 10,
        itemHeight: 8,
        itemGap: 8,
        textStyle: { color: text, fontSize: 11 },
        formatter: name => {
          const item = byName.get(name)
          return item ? `${name}  ${item.value}次` : name
        },
      },
      title: {
        text: String(total),
        subtext: '总架次',
        left: '27.5%',
        top: '38%',
        textAlign: 'center',
        itemGap: 4,
        textStyle: { color: text, fontSize: 18, fontWeight: 600, fontFamily: 'Microsoft YaHei, sans-serif' },
        subtextStyle: { color: muted, fontSize: 11, fontFamily: 'Microsoft YaHei, sans-serif' },
      },
      series: [{
        name: '航线占比',
        type: 'pie',
        center: ['28%', '50%'],
        radius: ['50%', '74%'],
        avoidLabelOverlap: true,
        label: { show: false },
        itemStyle: { borderColor: '#0b1726', borderWidth: 2 },
        emphasis: { scaleSize: 5 },
        data: routes.map(item => ({
          name: item.name,
          value: item.value,
          aircraftFilter: { kind: 'route', value: item.name, label: `航线 · ${item.name}` },
        })),
      }],
    }
  }
  function aircraftCallsignBars(callsigns) {
    if (!callsigns?.length) return empty()
    const option = base()
    return {
      ...option,
      grid: { left: 10, right: 44, top: 12, bottom: 10, containLabel: true },
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: items => {
          const item = callsigns[items[0].dataIndex]
          return `${item.name}\n执飞 ${item.value} 次\n关联航线：${item.routes.join(' / ')}\n点击筛选该呼号`
        },
      },
      xAxis: { ...axis(''), show: false },
      yAxis: {
        type: 'category',
        inverse: true,
        data: callsigns.map(item => item.name),
        axisLabel: { color: text, fontSize: 12 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [{
        name: 'ADS-B 呼号',
        type: 'bar',
        barMaxWidth: 14,
        showBackground: true,
        backgroundStyle: { color: '#16283c', borderRadius: 3 },
        itemStyle: { color: colors[0], borderRadius: 3 },
        label: { show: true, position: 'right', color: muted, fontSize: 12, formatter: '{c} 次' },
        data: callsigns.map(item => ({
          value: item.value,
          aircraftFilter: { kind: 'call', value: item.name, label: `ADS-B 呼号 · ${item.name}` },
        })),
      }],
    }
  }
  function aircraftDurationHistogram(durations) {
    const bands = durations?.bands || []
    if (!bands.length) return empty()
    const option = base()
    return {
      ...option,
      grid: { left: 14, right: 42, top: 34, bottom: 18, containLabel: true },
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: items => {
          const item = bands[items[0].dataIndex]
          return `${item.label}${item.isMedian ? '（中位数所在区间）' : ''}\n${item.value} 次`
        },
      },
      xAxis: {
        type: 'category',
        data: bands.map(item => item.name),
        name: '分钟',
        nameGap: 6,
        nameTextStyle: { color: muted, fontSize: 11 },
        axisLabel: { color: text, fontSize: 11, interval: 0 },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
      },
      yAxis: { ...axis('架次'), minInterval: 1 },
      series: [{
        name: '时长分布',
        type: 'bar',
        barMaxWidth: 28,
        label: { show: true, position: 'top', color: text, fontSize: 11, formatter: '{c} 次' },
        data: bands.map(item => ({
          value: item.value,
          itemStyle: {
            color: item.isMedian ? colors[1] : colors[0],
            borderRadius: [3, 3, 0, 0],
          },
        })),
      }],
    }
  }
  function profileFlightLayers(flight, filter = '') {
    const visible = flight.legs.filter(leg => !filter || leg.id === filter)
    const airports = [...new Set([flight.departure, flight.arrival].filter(Boolean))]
    return [
      { id: 'flight-legs', name: '匹配航线', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 3,
        lineStyle: { width: 4, opacity: .95 }, data: visible.map(leg => ({
          name: leg.name, coords: leg.points.map(point => [point.lon, point.lat]), lineStyle: { color: leg.color },
          segmentStart: leg.points[0].time,
          detail: `${timeLabel(leg.points[0].time)} ～ ${timeLabel(leg.points.at(-1).time)} UTC`,
        })) },
      { id: 'flight-airports', name: '起降机场', type: 'scatter', coordinateSystem: 'geo', z: 5,
        symbolSize: 8, itemStyle: { color: '#f4e1a9', borderColor: '#fff', borderWidth: 1 },
        label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 12, textBorderColor: '#081525', textBorderWidth: 3 },
        data: airports.map(airport => ({
          name: airport.name, value: [airport.lon, airport.lat], entityId: airport.id,
          detail: airport === flight.departure && airport === flight.arrival ? '起飞和降落机场' : airport === flight.departure ? '起飞机场' : '降落机场',
        })) },
    ]
  }
  function profileMap(profile, analysis, { areas = [], selectedAreaId = '', showModes = !analysis, flight } = {}) {
    const { points, modes } = profile
    const option = base()
    const position = point => [point.lon, point.lat]
    const communication = Boolean(profile.frequencyUnit)
    const markers = communication ? profile.frequency.map(interval => ({
      ...interval, detail: `工作频率 ${interval.value.toFixed(3)} ${profile.frequencyUnit}`,
    })) : modes.filter(interval => interval.name !== '静默／待机')
    let bounds = [[-12, 36], [-3.6, 29.5]]
    if (analysis) {
      const coordinates = [...points.map(position), ...areas.flatMap(area => area.vertices)]
      const longitude = coordinates.map(([lon]) => lon), latitude = coordinates.map(([, lat]) => lat)
      const west = Math.min(...longitude), east = Math.max(...longitude), south = Math.min(...latitude), north = Math.max(...latitude)
      const dx = Math.max(.08, (east - west) * .14), dy = Math.max(.08, (north - south) * .14)
      bounds = [[west - dx, north + dy], [east + dx, south - dy]]
    } else if (communication) {
      const [lon, lat] = position(points[Math.floor(points.length / 2)])
      const end = points.at(-1), start = points[0]
      const halfWidth = Math.max(.06, Math.abs(end.lon - start.lon) * .75)
      const halfHeight = Math.max(.05, Math.abs(end.lat - start.lat) * .85)
      bounds = [[lon - halfWidth, lat + halfHeight], [lon + halfWidth, lat - halfHeight]]
    }
    return {
      ...option, animation: false, legend: { show: false },
      tooltip: { ...option.tooltip, trigger: 'item', confine: true, formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || params.seriesName },
      geo: {
        map: 'knowledge-region', projection, roam: true, boundingCoords: bounds,
        layoutCenter: ['50%', '50%'], layoutSize: analysis ? '94%' : '140%',
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
        label: { show: true, fontSize: 12, color: '#d8e8f7', textBorderColor: '#102132', textBorderWidth: 2 },
        emphasis: { disabled: true }, select: { disabled: true },
      },
      series: [
        ...(!flight?.legs.length ? [{ name: '航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, silent: true,
          lineStyle: { color: '#6a92c9', width: 2, type: 'dashed', opacity: .8 }, data: [{ coords: points.map(position) }] }] : []),
        ...(analysis ? [...profileTaskAreas(areas, selectedAreaId), ...(flight ? profileFlightLayers(flight) : profileTrackLayers(analysis))] : []),
        ...(showModes ? [{ name: communication ? '通信频点' : '工作模式', type: 'scatter', coordinateSystem: 'geo', symbolSize: 8,
          data: markers.map(interval => ({
            name: interval.name, detail: interval.detail, ...(communication ? { segmentStart: interval.start } : {}), itemStyle: { color: interval.color, borderColor: '#edf6ff', borderWidth: 1 },
            value: position(points.find(point => point.time >= interval.start) || points.at(-1)),
          })),
          label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 12 } }] : []),
        { id: 'profile-playhead', name: '当前位置', type: 'scatter', coordinateSystem: 'geo', symbolSize: 12, z: 8, silent: Boolean(analysis),
          itemStyle: { color: '#96dcff', borderColor: '#fff', borderWidth: 2, shadowColor: '#438aff', shadowBlur: 10 },
          data: [position(points[0])] },
      ],
    }
  }
  global.KnowledgeArchiveCharts = { base, empty, trend, donut, bars, dual, status, graph, geo, profileTimeline, profileShare, profileFrequency, profileMotion, profileMap, profileTrackLayers, profileFlightLayers, profileTrackTimeline, profileTaskAreas, communicationSignal, aircraftRoutes, aircraftHistory, aircraftTrackMap, aircraftTrackHeading, aircraftTimeHeatmap, aircraftAirportCompare, aircraftRouteDonut, aircraftCallsignBars, aircraftDurationHistogram, colors }
})(globalThis)
