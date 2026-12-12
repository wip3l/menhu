(function (global) {
  'use strict'
  const colors = ['#64b8ff', '#20c9b4', '#e8bb51', '#a99aff', '#ef8790', '#76b7b2']
  const { projectMercator, unprojectMercator } = global.ArchiveArcgisBasemap
  const projection = { project: projectMercator, unproject: unprojectMercator }
  const text = '#d9e8f7', muted = '#9fb4ca', line = '#29435f'
  const base = () => ({ animationDuration: 300, color: colors, backgroundColor: 'transparent', textStyle: { color: text, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 14 }, tooltip: { trigger: 'axis', renderMode: 'richText', backgroundColor: '#081525', borderColor: line, textStyle: { color: text } }, grid: { left: 16, right: 20, top: 44, bottom: 18, containLabel: true }, legend: { top: 4, right: 8, textStyle: { color: muted, fontSize: 14 }, itemWidth: 13, itemHeight: 8 }, aria: { enabled: true } })
  const axis = name => ({ type: 'value', name, nameTextStyle: { color: muted, fontSize: 14 }, axisLabel: { color: muted }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: line, type: 'dashed' } } })
  function empty(message = '当前范围暂无记录') { return { ...base(), tooltip: { show: false }, graphic: [{ type: 'text', left: 'center', top: 'middle', style: { text: message, fill: muted, font: '14px Microsoft YaHei' } }], series: [] } }
  function trend(labels, series, unit = '次', options = {}) {
    if (!labels.length) return empty()
    const result = { ...base(), xAxis: { type: 'category', boundaryGap: false, data: labels, axisLabel: { color: muted, hideOverlap: true }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }, yAxis: axis(unit), series: series.map(s => ({ type: 'line', smooth: .25, symbolSize: 4, showSymbol: labels.length <= 12, lineStyle: { width: 2 }, emphasis: { focus: 'series' }, ...s })) }
    if (options.integer) result.yAxis.minInterval = 1
    if (labels.length > 16 && options.zoom !== false) { result.grid.bottom = 42; result.dataZoom = [{ type: 'inside' }, { type: 'slider', bottom: 1, height: 16, borderColor: line, textStyle: { color: muted }, fillerColor: '#64b8ff22', backgroundColor: '#081525' }] }
    return result
  }
  function donut(data, unit = '个') {
    if (!data.some(row => row.value > 0)) return empty()
    return { ...base(), tooltip: { ...base().tooltip, trigger: 'item', formatter: `{b}\n{c} ${unit}（{d}%）` }, legend: { type: 'scroll', orient: 'vertical', right: 4, top: 'middle', width: '54%', textStyle: { color: text, width: 182, overflow: 'truncate' }, itemWidth: 10, itemHeight: 8, itemGap: 8 }, series: [{ type: 'pie', center: ['24%', '50%'], radius: ['42%', '64%'], avoidLabelOverlap: true, label: { show: false }, emphasis: { scaleSize: 5, label: { show: true, position: 'center', color: text, fontSize: 14, formatter: '{c}' } }, data }] }
  }
  function bars(data, unit = '个', horizontal = true) {
    if (!data.length) return empty()
    const result = { ...base(), grid: { left: 12, right: 56, top: 28, bottom: 18, containLabel: true }, tooltip: { ...base().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } }, series: [{ type: 'bar', barMaxWidth: 18, data: data.map(d => d.value), label: { show: true, position: horizontal ? 'right' : 'top', color: text, fontSize: 14 }, itemStyle: { borderRadius: horizontal ? [0, 2, 2, 0] : [2, 2, 0, 0] } }] }
    const category = { type: 'category', data: data.map(d => d.name), inverse: horizontal, axisLabel: { color: muted, interval: data.length <= 10 ? 0 : 'auto', width: 118, overflow: 'truncate' }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }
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
        textStyle: { color: muted, fontSize: 14 },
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
        monthLabel: { position: 'start', margin: 8, formatter: '{M}月', color: muted, fontSize: 14 },
        dayLabel: { firstDay: 1, position: 'start', margin: 8, nameMap: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'], color: muted, fontSize: 14 },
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
    return { ...base(), legend: { show: false }, tooltip: { ...base().tooltip, trigger: 'item', formatter: item => item.dataType === 'edge' ? item.data.relation : item.name }, series: [{ type: 'graph', categories, layout: 'none', roam: true, draggable: true, data, links: edges.map(e => ({ ...e, label: { show: true, formatter: e.relation } })), label: { show: true, position: 'bottom', color: text, fontSize: 14, width: 130, overflow: 'break', lineHeight: 16 }, edgeSymbol: ['none', 'arrow'], edgeSymbolSize: [0, 7], lineStyle: { color: '#7890ac', curveness: .06 }, edgeLabel: { color: muted, fontSize: 14 }, emphasis: { focus: 'adjacency' } }] }
  }
  function geo(selected, layer, rows, points, data) {
    const selectedArea = selected.type === 'active_area' ? selected : data.entity(selected.areaId) || data.entity(rows.at(-1)?.areaId)
    const selectedRoute = selected.type === 'main_route' ? selected : data.entity(rows.at(-1)?.routeId)
    const focus = selected.type === 'airport' ? selected : selectedArea
    const geo = { map: 'knowledge-region', projection, roam: true, zoom: selected.type === 'airport' ? 6 : 4.2, center: projectMercator(focus ? [focus.lon, focus.lat] : [-7.4, 32.5]), scaleLimit: { min: 1, max: 24 }, itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' }, emphasis: { label: { show: false }, itemStyle: { areaColor: '#24455f50' } }, label: { show: false } }
    const relatedAirports = new Set(rows.flatMap(row => [row.origin, row.destination])); if (selected.type === 'airport') relatedAirports.add(selected.id)
    const series = [{ type: 'scatter', coordinateSystem: 'geo', name: '关联机场', symbol: 'pin', symbolSize: 30, itemStyle: { color: colors[0] }, label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 14 }, data: data.airports.filter(a => relatedAirports.has(a.id)).map(a => ({ name: a.name, value: [a.lon, a.lat], entityId: a.id })) }]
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
    if (layer === 'controls' && selectedRoute) series.push({ type: 'scatter', coordinateSystem: 'geo', name: '控制点', symbolSize: 11, itemStyle: { color: colors[2] }, label: { show: true, formatter: '{b}', color: text, position: 'right', fontSize: 14 }, data: data.controls(selectedRoute, rows.at(-1)).map(c => ({ name: c.name, value: [c.point.lon, c.point.lat] })) })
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
            style: { x: left + width / 2, y, text: label, width: width - 4, overflow: 'truncate', align: 'center', verticalAlign: 'middle', fill: '#fff', font: '14px Microsoft YaHei, sans-serif' },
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
      graphic: [{ type: 'text', left: 4, top: 37, style: { text: '频率（吉赫兹）', fill: muted, font: '14px Microsoft YaHei' } }],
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
        { ...axis('千米/时'), nameLocation: 'end', nameGap: 10, nameTextStyle: { color: speed, fontSize: 14 } },
        { ...axis('米'), nameLocation: 'end', nameGap: 10, nameTextStyle: { color: height, fontSize: 14 }, splitLine: { show: false } },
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
      label: { show: true, formatter: '{b}', distance: 8, fontSize: 14, fontWeight: 600, backgroundColor: '#0a1727eb', borderWidth: 1, borderRadius: 4, padding: [4, 6] },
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
        })), label: { show: true, position: 'right', formatter: ({ data }) => data.code, color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 } },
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
          label: { show: true, position: 'bottom', formatter: ({ data }) => data.code, color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 } },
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
          label: { show: true, position: 'bottom', formatter: ({ data }) => data.code, color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 },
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
        axisLabel: { color: muted, fontSize: 14, interval: 1 },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: heatmap.days,
        inverse: true,
        axisLabel: { color: text, fontSize: 14 },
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
        textStyle: { color: muted, fontSize: 14 },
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
          fontSize: 14,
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
      legend: { top: 4, right: 8, textStyle: { color: muted, fontSize: 14 }, itemWidth: 12, itemHeight: 8 },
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
        axisLabel: { color: text, fontSize: 14, lineHeight: 15 },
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
          label: { show: true, position: 'top', color: text, fontSize: 14 },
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
          label: { show: true, position: 'top', color: text, fontSize: 14 },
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
        textStyle: { color: text, fontSize: 14 },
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
        subtextStyle: { color: muted, fontSize: 14, fontFamily: 'Microsoft YaHei, sans-serif' },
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
        axisLabel: { color: text, fontSize: 14 },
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
        label: { show: true, position: 'right', color: muted, fontSize: 14, formatter: '{c} 次' },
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
        nameTextStyle: { color: muted, fontSize: 14 },
        axisLabel: { color: text, fontSize: 14, interval: 0 },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
      },
      yAxis: { ...axis('架次'), minInterval: 1 },
      series: [{
        name: '时长分布',
        type: 'bar',
        barMaxWidth: 28,
        label: { show: true, position: 'top', color: text, fontSize: 14, formatter: '{c} 次' },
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
        label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 },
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
        label: { show: true, fontSize: 14, color: '#d8e8f7', textBorderColor: '#102132', textBorderWidth: 2 },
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
          label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 14 } }] : []),
        { id: 'profile-playhead', name: '当前位置', type: 'scatter', coordinateSystem: 'geo', symbolSize: 12, z: 8, silent: Boolean(analysis),
          itemStyle: { color: '#96dcff', borderColor: '#fff', borderWidth: 2, shadowColor: '#438aff', shadowBlur: 10 },
          data: [position(points[0])] },
      ],
    }
  }
  const radarModeColor = mode => mode === 'M-01' ? '#64b8ff' : mode === 'M-02' ? '#e494d3' : '#9fb4ca'
  function radarMapState(dataset, { time = dataset.durationSeconds, showEquipment = true, focusDeviceId = '' } = {}) {
    const { points, devices, stepSeconds, durationSeconds } = dataset
    const clamped = Math.max(0, Math.min(durationSeconds, Number(time) || 0))
    const legIndex = Math.min(points.length - 2, Math.floor(clamped / stepSeconds))
    const ratio = (clamped - legIndex * stepSeconds) / stepSeconds
    const a = points[legIndex], b = points[legIndex + 1]
    const coord = [
      +(a.lon + (b.lon - a.lon) * ratio).toFixed(4),
      +(a.lat + (b.lat - a.lat) * ratio).toFixed(4),
    ]
    const exactIndex = clamped % stepSeconds === 0 ? clamped / stepSeconds : -1
    const trailCoords = [...points.slice(0, legIndex + 1).map(p => p.coord), coord]
    const heading = aircraftTrackHeading(a.coord, b.coord)
    const pointData = points.map(point => {
      const active = point.index === exactIndex
      const modeColor = radarModeColor(point.mode)
      return {
        name: `观测点 ${point.seq} · ${point.time}`,
        value: point.coord,
        seq: point.seq,
        radarPointIndex: point.index,
        detail: `地理坐标：${point.coordText}\n工作模式：${point.mode || '未确认'}\n点击定位到该观测点`,
        symbolSize: active ? 28 : 24,
        itemStyle: {
          color: active ? '#176b75' : '#0e243b',
          borderColor: active ? '#ffffff' : modeColor,
          borderWidth: active ? 2.5 : 2,
          shadowColor: active ? '#6fe1dc' : 'transparent',
          shadowBlur: active ? 12 : 0,
        },
        label: {
          show: true,
          position: active ? 'bottom' : 'inside',
          distance: active ? 7 : 0,
          formatter: () => active ? `#${point.seq}` : String(point.seq),
          color: active ? '#9df7ec' : '#f3f8ff',
          fontSize: 14,
          fontWeight: 600,
          backgroundColor: active ? '#081726e8' : 'transparent',
          borderColor: active ? '#49b8b4' : 'transparent',
          borderWidth: active ? 1 : 0,
          borderRadius: active ? 4 : 0,
          padding: active ? [2, 6] : 0,
        },
      }
    })
    const deviceData = showEquipment ? devices.map(device => {
      const focused = device.id === focusDeviceId
      return {
        name: `截获设备 ${device.code}`,
        value: device.coord,
        deviceId: device.id,
        radarDeviceId: device.id,
        detail: `最近观测：${device.latestTime}\n地理坐标：${device.coordText}${device.altitude != null ? `\n高度：${device.altitude} m` : ''}`,
        symbolSize: focused ? 22 : 16,
        itemStyle: {
          color: focused ? '#ffda83' : '#b6c7ff',
          borderColor: '#081525',
          borderWidth: focused ? 2 : 1.5,
          shadowColor: focused ? '#ffda8399' : '#8fa9ff66',
          shadowBlur: focused ? 14 : 6,
        },
        label: {
          show: true,
          position: 'bottom',
          distance: 6,
          formatter: () => `◆ ${device.code}`,
          color: focused ? '#ffebb2' : '#d4e0ff',
          fontSize: 14,
          fontWeight: 600,
          backgroundColor: focused ? '#2a2210e8' : '#09182be6',
          borderColor: focused ? '#e8bb51' : '#4a6299',
          borderWidth: 1,
          borderRadius: 4,
          padding: [2, 6],
        },
      }
    }) : []
    const sightlines = showEquipment ? devices.map(device => {
      const focused = device.id === focusDeviceId
      return {
        name: `${device.id} 截获方向`,
        coords: [device.coord, coord],
        lineStyle: {
          color: focused ? '#ffda83' : '#a99aff',
          width: focused ? 2 : 1.2,
          type: 'dashed',
          opacity: focused ? 0.85 : 0.35,
        },
      }
    }) : []
    const arrowData = [{
      name: `当前回放位置 · ${dataset.formatTime(clamped)}`,
      value: coord,
      symbolRotate: heading,
      itemStyle: {
        color: '#ffda83',
        borderColor: '#081525',
        borderWidth: 1.5,
        shadowColor: '#ffda8399',
        shadowBlur: 10,
      },
    }]
    return {
      clamped, exactIndex, coord, heading,
      series: [
        { id: 'radar-pro-trail', data: clamped > 0 ? [{ coords: trailCoords }] : [] },
        { id: 'radar-pro-sightlines', data: sightlines },
        { id: 'radar-pro-devices', data: deviceData },
        { id: 'radar-pro-points', data: pointData },
        { id: 'radar-pro-arrow', data: arrowData },
      ],
    }
  }
  function radarTrackMap(dataset, initial = {}) {
    const option = base()
    const coords = [
      ...dataset.points.map(point => point.coord),
      ...dataset.devices.map(device => device.coord),
    ]
    const longitude = coords.map(([lon]) => lon), latitude = coords.map(([, lat]) => lat)
    const west = Math.min(...longitude), east = Math.max(...longitude)
    const south = Math.min(...latitude), north = Math.max(...latitude)
    const dx = Math.max(.55, (east - west) * .24), dy = Math.max(.45, (north - south) * .26)
    const computed = radarMapState(dataset, initial)
    const seriesById = Object.fromEntries(computed.series.map(item => [item.id, item.data]))
    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || params.seriesName,
      },
      geo: {
        map: 'knowledge-region',
        projection,
        roam: true,
        boundingCoords: [[west - dx, north + dy], [east + dx, south - dy]],
        left: 10, right: 10, top: 14, bottom: 14,
        aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
        label: { show: true, fontSize: 14, color: '#d8e8f7', textBorderColor: '#102132', textBorderWidth: 2 },
        emphasis: { disabled: true },
        select: { disabled: true },
      },
      series: [
        {
          id: 'radar-pro-track',
          name: '观测航迹',
          type: 'lines',
          coordinateSystem: 'geo',
          polyline: true,
          silent: true,
          z: 2,
          lineStyle: { color: '#4fb8c2', width: 2.5, type: 'dashed', opacity: .55 },
          data: [{ coords: dataset.points.map(point => point.coord) }],
        },
        {
          id: 'radar-pro-trail',
          name: '已回放航迹',
          type: 'lines',
          coordinateSystem: 'geo',
          polyline: true,
          silent: true,
          z: 3,
          lineStyle: { color: '#6fe1dc', width: 3.5, opacity: .98, shadowColor: '#6fe1dc66', shadowBlur: 8 },
          data: seriesById['radar-pro-trail'],
        },
        {
          id: 'radar-pro-sightlines',
          name: '截获方位线',
          type: 'lines',
          coordinateSystem: 'geo',
          silent: true,
          z: 3,
          data: seriesById['radar-pro-sightlines'],
        },
        {
          id: 'radar-pro-devices',
          name: '截获设备',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'diamond',
          z: 5,
          data: seriesById['radar-pro-devices'],
        },
        {
          id: 'radar-pro-points',
          name: '观测点位',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'circle',
          z: 6,
          data: seriesById['radar-pro-points'],
        },
        {
          id: 'radar-pro-arrow',
          name: '当前航向',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: arrowSymbol,
          symbolSize: 18,
          silent: true,
          z: 8,
          data: seriesById['radar-pro-arrow'],
        },
      ],
    }
  }
  function radarParamChart(dataset, modeId, kindId, currentSeconds = -1) {
    const kindMeta = dataset.paramKinds.find(item => item.id === kindId) || dataset.paramKinds[0]
    const matched = (dataset.modeObservations || []).filter(obs => obs.mode === modeId && Array.isArray(obs[kindMeta.id]))
    if (!matched.length) return empty(`模式 ${modeId} 暂无 ${kindMeta.id} 参数范围记录`)
    const option = base()
    const lows = matched.map(obs => obs[kindMeta.id][0])
    const highs = matched.map(obs => obs[kindMeta.id][1])
    const minVal = Math.min(...lows), maxVal = Math.max(...highs)
    const span = Math.max(maxVal - minVal, kindMeta.id === 'PW' ? 0.3 : kindMeta.id === 'PRI' ? 12 : 25)
    const step = kindMeta.id === 'PW' ? 0.2 : kindMeta.id === 'PRI' ? 10 : 20
    const yMin = Math.max(0, Number((Math.floor((minVal - span * 0.45) / step) * step).toFixed(2)))
    const yMax = Number((Math.ceil((maxVal + span * 0.65) / step) * step).toFixed(2))
    const seriesItems = matched.map(obs => {
      const [lo, hi] = obs[kindMeta.id]
      return {
        value: [obs.pointIndex, lo, hi],
        seq: obs.pointIndex + 1,
        time: obs.time,
        seconds: obs.seconds,
        lo,
        hi,
        active: obs.seconds === currentSeconds,
        radarPointIndex: obs.pointIndex,
      }
    })
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 20, top: 42, bottom: 22, containLabel: true },
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: ({ data }) => {
          if (!data || data.lo == null) return ''
          return `${data.time}（点位 #${data.seq} · ${modeId}）\n${kindMeta.id} ${kindMeta.name}范围：${data.lo} – ${data.hi} ${kindMeta.unit}\n点击联动定位该观测点`
        },
      },
      xAxis: {
        type: 'category',
        data: dataset.points.map(point => `${point.time.slice(0, 5)}\n点${point.seq}`),
        axisLabel: { color: muted, fontSize: 14, lineHeight: 16 },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
      },
      yAxis: {
        ...axis(kindMeta.unit),
        min: yMin,
        max: yMax,
        splitNumber: 4,
      },
      series: [{
        name: `${kindMeta.id} 观测范围（${kindMeta.unit}）`,
        type: 'custom',
        encode: { x: 0, y: [1, 2] },
        data: seriesItems,
        renderItem(params, api) {
          const item = seriesItems[params.dataIndex]
          const [x, yTop] = api.coord([api.value(0), api.value(2)])
          const [, yBottom] = api.coord([api.value(0), api.value(1)])
          const barWidth = 30
          const barHeight = Math.max(8, yBottom - yTop)
          const fill = item.active ? '#ffda83' : kindMeta.color
          const stroke = item.active ? '#ffffff' : kindMeta.color
          return {
            type: 'group',
            children: [
              {
                type: 'rect',
                shape: { x: x - barWidth / 2, y: yTop, width: barWidth, height: barHeight, r: 4 },
                style: {
                  fill,
                  opacity: item.active ? 0.94 : 0.78,
                  stroke,
                  lineWidth: item.active ? 2 : 1,
                  shadowColor: item.active ? '#ffda8388' : 'transparent',
                  shadowBlur: item.active ? 10 : 0,
                },
              },
              {
                type: 'line',
                shape: { x1: x - barWidth / 2 - 4, y1: yTop, x2: x + barWidth / 2 + 4, y2: yTop },
                style: { stroke: item.active ? '#ffffff' : fill, lineWidth: 2 },
              },
              {
                type: 'line',
                shape: { x1: x - barWidth / 2 - 4, y1: yBottom, x2: x + barWidth / 2 + 4, y2: yBottom },
                style: { stroke: item.active ? '#ffffff' : fill, lineWidth: 2 },
              },
              {
                type: 'text',
                style: {
                  x,
                  y: yTop - 12,
                  text: `${item.lo}–${item.hi}`,
                  align: 'center',
                  verticalAlign: 'bottom',
                  fill: item.active ? '#ffebb2' : text,
                  font: '600 14px Microsoft YaHei, sans-serif',
                },
              },
            ],
          }
        },
      }],
    }
  }
  function commMapState(dataset, { time = dataset.durationSeconds } = {}) {
    const { points, stepSeconds, durationSeconds } = dataset
    const clamped = Math.max(0, Math.min(durationSeconds, Number(time) || 0))
    const legIndex = Math.min(points.length - 2, Math.floor(clamped / stepSeconds))
    const ratio = (clamped - legIndex * stepSeconds) / stepSeconds
    const a = points[legIndex], b = points[legIndex + 1]
    const coord = [
      +(a.lon + (b.lon - a.lon) * ratio).toFixed(4),
      +(a.lat + (b.lat - a.lat) * ratio).toFixed(4),
    ]
    const exactIndex = clamped % stepSeconds === 0 ? clamped / stepSeconds : -1
    const trailCoords = [...points.slice(0, legIndex + 1).map(p => p.coord), coord]
    const heading = aircraftTrackHeading(a.coord, b.coord)
    const pointData = points.map(point => {
      const active = point.index === exactIndex
      const ringColor = point.threat >= 2 ? '#e8bb51' : '#67ddd4'
      return {
        name: `观测点 ${point.seq} · ${point.time}`,
        value: point.coord,
        seq: point.seq,
        commPointIndex: point.index,
        detail: `经纬度：${point.coordText}\n频段：${point.spectrumText} · 传输系统：${point.systemText}\n网络编号：${point.network} · 威胁等级：${point.threatText}\n点击定位到该观测点`,
        symbolSize: active ? 28 : 24,
        itemStyle: {
          color: active ? '#17646d' : '#0e243b',
          borderColor: active ? '#ffffff' : ringColor,
          borderWidth: active ? 2.5 : 2,
          shadowColor: active ? '#67ddd4' : 'transparent',
          shadowBlur: active ? 12 : 0,
        },
        label: {
          show: true,
          position: active ? 'bottom' : 'inside',
          distance: active ? 7 : 0,
          formatter: () => active ? `#${point.seq}` : String(point.seq),
          color: active ? '#9df7ec' : '#f3f8ff',
          fontSize: 14,
          fontWeight: 600,
          backgroundColor: active ? '#081726e8' : 'transparent',
          borderColor: active ? '#49b8b4' : 'transparent',
          borderWidth: active ? 1 : 0,
          borderRadius: active ? 4 : 0,
          padding: active ? [2, 6] : 0,
        },
      }
    })
    const arrowData = [{
      name: `当前回放位置 · ${dataset.formatTime(clamped)}`,
      value: coord,
      symbolRotate: heading,
      itemStyle: {
        color: '#ffdb80',
        borderColor: '#081525',
        borderWidth: 1.5,
        shadowColor: '#ffdb8099',
        shadowBlur: 10,
      },
    }]
    return {
      clamped, exactIndex, coord, heading,
      series: [
        { id: 'comm-pro-trail', data: clamped > 0 ? [{ coords: trailCoords }] : [] },
        { id: 'comm-pro-points', data: pointData },
        { id: 'comm-pro-arrow', data: arrowData },
      ],
    }
  }
  function commTrackMap(dataset, initial = {}) {
    const option = base()
    const coords = dataset.points.map(point => point.coord)
    const longitude = coords.map(([lon]) => lon), latitude = coords.map(([, lat]) => lat)
    const west = Math.min(...longitude), east = Math.max(...longitude)
    const south = Math.min(...latitude), north = Math.max(...latitude)
    const dx = Math.max(.032, (east - west) * .28), dy = Math.max(.024, (north - south) * .34)
    const computed = commMapState(dataset, initial)
    const seriesById = Object.fromEntries(computed.series.map(item => [item.id, item.data]))
    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || params.seriesName,
      },
      geo: {
        map: 'knowledge-region',
        projection,
        roam: true,
        boundingCoords: [[west - dx, north + dy], [east + dx, south - dy]],
        left: 10, right: 10, top: 14, bottom: 14,
        aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
        label: { show: false },
        emphasis: { disabled: true },
        select: { disabled: true },
      },
      series: [
        {
          id: 'comm-pro-track',
          name: '通信轨迹',
          type: 'lines',
          coordinateSystem: 'geo',
          polyline: true,
          silent: true,
          z: 2,
          lineStyle: { color: '#4fb8c2', width: 2.5, type: 'dashed', opacity: .58 },
          data: [{ coords }],
        },
        {
          id: 'comm-pro-trail',
          name: '已回放轨迹',
          type: 'lines',
          coordinateSystem: 'geo',
          polyline: true,
          silent: true,
          z: 3,
          lineStyle: { color: '#67ddd4', width: 3.5, opacity: .98, shadowColor: '#67ddd466', shadowBlur: 8 },
          data: seriesById['comm-pro-trail'],
        },
        {
          id: 'comm-pro-points',
          name: '观测点位',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'circle',
          z: 6,
          data: seriesById['comm-pro-points'],
        },
        {
          id: 'comm-pro-arrow',
          name: '当前航向',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: arrowSymbol,
          symbolSize: 18,
          silent: true,
          z: 8,
          data: seriesById['comm-pro-arrow'],
        },
      ],
    }
  }
  function commSignalTimeline(dataset, tick = dataset.durationSeconds, selectedSignalId = '') {
    const { signals, durationSeconds, formatTime } = dataset
    if (!signals.length) return empty('暂无关联信号')
    const option = base()
    const clamped = Math.max(0, Math.min(durationSeconds, Number(tick) || 0))
    return {
      ...option,
      animation: false,
      grid: { left: 82, right: 44, top: 18, bottom: 28 },
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: ({ data }) => {
          if (!data?.commSignalId) return ''
          return `信号 ${data.commSignalId}（${data.system} · ${data.band}）\n观测时段：${data.spanText}\n来源设备：${data.device}\n点击查看该信号参数详情`
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: durationSeconds,
        interval: 300,
        axisLabel: { color: muted, fontSize: 14, formatter: value => formatTime(value) },
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: line, type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: signals.map(signal => `信号 ${signal.id}`),
        axisLabel: { color: text, fontSize: 14 },
        axisLine: { show: false },
        axisTick: { show: false },
        splitArea: { show: true, areaStyle: { color: ['#101f33', '#0b1726'] } },
      },
      series: [{
        id: 'comm-signal-spans',
        name: '信号观测时段',
        type: 'custom',
        encode: { x: [0, 1], y: 2 },
        markLine: {
          silent: true,
          symbol: ['none', 'none'],
          lineStyle: { color: '#ffdb80', width: 2, type: 'dashed' },
          label: { show: false },
          data: [{ xAxis: clamped }],
        },
        data: signals.map((signal, index) => ({
          name: `信号 ${signal.id}`,
          commSignalId: signal.id,
          system: signal.system,
          band: signal.band,
          device: signal.device,
          spanText: signal.spanText,
          active: signal.from <= clamped && clamped <= signal.to,
          selected: signal.id === selectedSignalId,
          value: [signal.from, signal.to, index],
          itemStyle: { color: signal.color },
        })),
        renderItem(params, api) {
          const signal = signals[params.dataIndex]
          const [left, y] = api.coord([api.value(0), api.value(2)])
          const [right] = api.coord([api.value(1), api.value(2)])
          const width = Math.max(8, right - left)
          const active = signal.from <= clamped && clamped <= signal.to
          const selected = signal.id === selectedSignalId
          const children = [{
            type: 'rect',
            shape: { x: left, y: y - 11, width, height: 22, r: 4 },
            style: {
              fill: signal.color,
              opacity: active || selected ? 0.92 : 0.42,
              stroke: selected ? '#ffffff' : active ? '#aaf4e8' : 'transparent',
              lineWidth: selected ? 2 : active ? 1 : 0,
            },
          }]
          if (width >= 76) {
            children.push({
              type: 'text',
              style: {
                x: left + width / 2,
                y,
                text: `${signal.system} · 设备${signal.device}`,
                width: width - 10,
                overflow: 'truncate',
                align: 'center',
                verticalAlign: 'middle',
                fill: active || selected ? '#071422' : '#d9e8f7',
                font: '600 14px Microsoft YaHei, sans-serif',
              },
            })
          }
          return { type: 'group', children }
        },
      }],
    }
  }
  function fusedInterpolatePoint(points, time) {
    const clamped = Math.max(points[0].time, Math.min(points.at(-1).time, time))
    const nextIdx = points.findIndex(point => point.time > clamped)
    if (nextIdx < 0) {
      const last = points.at(-1), prev = points[Math.max(0, points.length - 2)]
      return { point: last, prev, next: last, index: points.length - 1, trailCoords: points.map(p => [p.lon, p.lat]) }
    }
    const prevIdx = Math.max(0, nextIdx - 1)
    const a = points[prevIdx], b = points[nextIdx]
    const ratio = b.time > a.time ? (clamped - a.time) / (b.time - a.time) : 0
    const point = {
      time: clamped,
      lon: +(a.lon + (b.lon - a.lon) * ratio).toFixed(5),
      lat: +(a.lat + (b.lat - a.lat) * ratio).toFixed(5),
      speed: a.speed + (b.speed - a.speed) * ratio,
      height: a.height + (b.height - a.height) * ratio,
    }
    const trailCoords = [...points.slice(0, prevIdx + 1).map(p => [p.lon, p.lat]), [point.lon, point.lat]]
    return { point, prev: a, next: b, index: prevIdx, trailCoords }
  }
  function fusedMapState(dataset, { time = dataset.start, legFilter = '', behaviorFilter = '', areas = [], selectedAreaId = '' } = {}) {
    const { profile, flight, behaviors, bjClock } = dataset
    const interp = fusedInterpolatePoint(profile.points, time)
    const { point, prev, next, trailCoords } = interp
    const coord = [point.lon, point.lat]
    const heading = aircraftTrackHeading([prev.lon, prev.lat], [next.lon, next.lat])
    const areaSeries = profileTaskAreas(areas, selectedAreaId)
    const visibleLegs = flight.legs.filter(leg => !legFilter || leg.id === legFilter)
    const legData = visibleLegs.map(leg => ({
      name: leg.name,
      coords: leg.points.map(p => [p.lon, p.lat]),
      lineStyle: { color: leg.color, opacity: behaviorFilter ? 0.38 : 0.92 },
      fusedSeekTime: leg.points[0].time,
      detail: `${bjClock(leg.points[0].time)} ～ ${bjClock(leg.points.at(-1).time)} 北京时间\n点击跳转至该航段起点`,
    }))
    const activeBehaviors = behaviorFilter ? (behaviors?.byType?.[behaviorFilter] || []) : []
    const behaviorLineData = activeBehaviors.map((seg, idx) => ({
      name: `${seg.type.name} #${idx + 1}`,
      coords: seg.points.map(p => [p.lon, p.lat]),
      lineStyle: { color: seg.type.color, width: 6, opacity: 0.98, shadowColor: `${seg.type.color}aa`, shadowBlur: 10 },
      fusedSeekTime: seg.start,
      detail: `${bjClock(seg.start)} ～ ${bjClock(seg.end)} 北京时间\n${seg.detail}\n点击跳转至该特征起点`,
    }))
    const behaviorMarkerData = activeBehaviors.map((seg, idx) => ({
      name: `${seg.type.name} #${idx + 1}`,
      value: [seg.points[0].lon, seg.points[0].lat],
      fusedSeekTime: seg.start,
      itemStyle: { color: seg.type.color, borderColor: '#ffffff', borderWidth: 2 },
      label: {
        show: true,
        position: 'top',
        distance: 6,
        formatter: () => seg.type.name,
        color: '#f4f8ff',
        fontSize: 14,
        fontWeight: 600,
        backgroundColor: '#091829eb',
        borderColor: seg.type.color,
        borderWidth: 1,
        borderRadius: 4,
        padding: [2, 6],
      },
      detail: `${bjClock(seg.start)} ～ ${bjClock(seg.end)} 北京时间\n${seg.detail}`,
    }))
    const airportsList = [...new Set([flight.departure, flight.arrival].filter(Boolean))]
    const airportData = airportsList.map(ap => ({
      name: ap.name,
      value: [ap.lon, ap.lat],
      entityId: ap.id,
      detail: ap === flight.departure && ap === flight.arrival ? '起飞与降落机场' : ap === flight.departure ? '起飞机场' : '降落机场',
    }))
    const arrowData = [{
      name: `融合当前位置 · ${bjClock(point.time)}`,
      value: coord,
      symbolRotate: heading,
      itemStyle: { color: '#ffdb80', borderColor: '#081525', borderWidth: 1.5, shadowColor: '#ffdb8099', shadowBlur: 10 },
    }]
    return {
      point, coord, heading,
      series: [
        ...areaSeries,
        { id: 'fused-flight-legs', data: legData },
        { id: 'fused-trail', data: point.time > dataset.start ? [{ coords: trailCoords }] : [] },
        { id: 'fused-behavior-highlight', data: behaviorLineData },
        { id: 'fused-behavior-markers', data: behaviorMarkerData },
        { id: 'fused-airports', data: airportData },
        { id: 'fused-arrow', data: arrowData },
      ],
    }
  }
  function fusedTrackMap(dataset, initial = {}) {
    const option = base()
    const coords = [
      ...dataset.profile.points.map(p => [p.lon, p.lat]),
      ...(initial.areas || []).flatMap(area => area.vertices),
    ]
    const longitude = coords.map(([lon]) => lon), latitude = coords.map(([, lat]) => lat)
    const west = Math.min(...longitude), east = Math.max(...longitude)
    const south = Math.min(...latitude), north = Math.max(...latitude)
    const dx = Math.max(.14, (east - west) * .18), dy = Math.max(.14, (north - south) * .20)
    const computed = fusedMapState(dataset, initial)
    const byId = Object.fromEntries(computed.series.map(item => [item.id, item]))
    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || params.seriesName,
      },
      geo: {
        map: 'knowledge-region',
        projection,
        roam: true,
        boundingCoords: [[west - dx, north + dy], [east + dx, south - dy]],
        left: 10, right: 10, top: 14, bottom: 14,
        aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
        label: { show: true, fontSize: 14, color: '#d8e8f7', textBorderColor: '#102132', textBorderWidth: 2 },
        emphasis: { disabled: true },
        select: { disabled: true },
      },
      series: [
        byId['profile-area-shapes'],
        byId['profile-area-pins'],
        { id: 'fused-base-track', name: '融合基准航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, silent: true, z: 2, lineStyle: { color: '#5c82ad', width: 2, type: 'dashed', opacity: .55 }, data: [{ coords: dataset.profile.points.map(p => [p.lon, p.lat]) }] },
        { id: 'fused-flight-legs', name: '融合航段', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 3, lineStyle: { width: 4, opacity: .92 }, data: byId['fused-flight-legs'].data },
        { id: 'fused-trail', name: '已回放航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, silent: true, z: 4, lineStyle: { color: '#7af4df', width: 3, opacity: .95, shadowColor: '#7af4df66', shadowBlur: 6 }, data: byId['fused-trail'].data },
        { id: 'fused-behavior-highlight', name: '航迹特征高亮', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 5, data: byId['fused-behavior-highlight'].data },
        { id: 'fused-behavior-markers', name: '航迹特征标注', type: 'scatter', coordinateSystem: 'geo', symbol: 'circle', symbolSize: 11, z: 6, data: byId['fused-behavior-markers'].data },
        { id: 'fused-airports', name: '起降机场', type: 'scatter', coordinateSystem: 'geo', symbolSize: 9, z: 7, itemStyle: { color: '#f4e1a9', borderColor: '#081525', borderWidth: 1.5 }, label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 }, data: byId['fused-airports'].data },
        { id: 'fused-arrow', name: '当前融合航向', type: 'scatter', coordinateSystem: 'geo', symbol: arrowSymbol, symbolSize: 18, silent: true, z: 9, data: byId['fused-arrow'].data },
      ],
    }
  }
  function fusedAirportsMap(activity) {
    const option = base()
    const visited = activity?.visitedAirports || []
    const pairs = activity?.airportPairs || []
    const coords = visited.length ? visited.map(item => [item.airport.lon, item.airport.lat]) : [[-9.13, 30.62], [-5.72, 34.21]]
    const longitude = coords.map(([lon]) => lon), latitude = coords.map(([, lat]) => lat)
    const west = Math.min(...longitude), east = Math.max(...longitude)
    const south = Math.min(...latitude), north = Math.max(...latitude)
    const dx = Math.max(.55, (east - west) * .28), dy = Math.max(.45, (north - south) * .32)
    const buffers = visited.map(item => ({
      name: `${item.airport.name} 起降匹配点`,
      value: [item.airport.lon, item.airport.lat],
      symbolSize: 48,
      itemStyle: {
        color: 'rgba(126, 200, 255, 0.08)',
        borderColor: 'rgba(200, 226, 255, 0.45)',
        borderWidth: 1.2,
      },
    }))
    const arcs = pairs.map(pair => ({
      name: `${pair.origin.name} → ${pair.destination.name}`,
      coords: [[pair.origin.lon, pair.origin.lat], [pair.destination.lon, pair.destination.lat]],
      lineStyle: {
        color: pair.isCurrent ? '#7be39c' : '#64b8ff',
        width: pair.isCurrent ? 3 : 2,
        opacity: pair.isCurrent ? 0.96 : 0.65,
        curveness: 0.24,
      },
      detail: `${pair.isCurrent ? '当前航次起降航线 · ' : ''}近${activity.days}天共 ${pair.count} 次（按航迹首尾位置匹配）`,
    }))
    const nodes = visited.map(item => ({
      name: item.airport.name,
      value: [item.airport.lon, item.airport.lat],
      entityId: item.airport.id,
      symbol: 'roundRect',
      symbolSize: 18,
      itemStyle: {
        color: '#4684f0',
        borderColor: '#ffffff',
        borderWidth: 1.8,
        shadowColor: '#4684f088',
        shadowBlur: 10,
      },
      label: {
        show: true,
        position: 'bottom',
        distance: 6,
        formatter: '{b}',
        color: '#edf5ff',
        fontSize: 14,
        fontWeight: 600,
        textBorderColor: '#081525',
        textBorderWidth: 3,
      },
      detail: `起飞 ${item.departures} 次 · 降落 ${item.arrivals} 次（按历史航迹首尾匹配）\n点击查看机场完整档案`,
    }))
    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || '',
      },
      geo: {
        map: 'knowledge-region',
        projection,
        roam: true,
        boundingCoords: [[west - dx, north + dy], [east + dx, south - dy]],
        left: 10, right: 10, top: 14, bottom: 14,
        aspectScale: 1,
        itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
        label: { show: true, fontSize: 14, color: '#d8e8f7', textBorderColor: '#102132', textBorderWidth: 2 },
        emphasis: { disabled: true },
        select: { disabled: true },
      },
      series: [
        { id: 'fused-airports-buffers', name: '机场范围', type: 'scatter', coordinateSystem: 'geo', silent: true, z: 2, data: buffers },
        { id: 'fused-airports-arcs', name: '起降航线弧', type: 'lines', coordinateSystem: 'geo', symbol: ['none', 'arrow'], symbolSize: 8, z: 4, data: arcs },
        { id: 'fused-airports-nodes', name: '起降机场', type: 'scatter', coordinateSystem: 'geo', z: 6, cursor: 'pointer', data: nodes },
      ],
    }
  }
  function fusedAirportBars(items, title, color = '#5b82f2') {
    if (!items?.length) return empty(`暂无${title}记录`)
    const option = base()
    const labels = items.map(item => item.name)
    return {
      ...option,
      animation: false,
      legend: { show: false },
      grid: { left: 14, right: 14, top: 28, bottom: 14, containLabel: true },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: params => {
          const first = params?.[0]
          return first ? `${title}\n${first.name}：${first.value} 次` : ''
        },
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: {
          color: muted,
          fontSize: 14,
          interval: 0,
          formatter: value => value.length > 7 ? `${value.slice(0, 6)}…` : value,
        },
      },
      yAxis: {
        ...axis('架次'),
        minInterval: 1,
        splitNumber: 4,
      },
      series: [{
        name: title,
        type: 'bar',
        barMaxWidth: 52,
        itemStyle: { color, borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: 'top', color: text, fontSize: 14, fontWeight: 600 },
        data: items.map(item => item.value),
      }],
    }
  }
  function fusedActivityHourly(hourly) {
    const option = base()
    const values = hourly || Array(24).fill(0)
    const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
    return {
      ...option,
      animation: false,
      legend: { show: false },
      grid: { left: 12, right: 14, top: 28, bottom: 10, containLabel: true },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        confine: true,
        formatter: params => {
          const p = params?.[0]
          return p ? `${p.name}:00–${p.name}:59 UTC\n累计活动时长：${p.value} 分钟` : ''
        },
      },
      xAxis: {
        type: 'category',
        data: hours,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: 3 },
      },
      yAxis: { ...axis('分钟'), splitNumber: 4 },
      series: [{
        name: '小时活动时长',
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: { color: '#5897f5', borderRadius: [3, 3, 0, 0] },
        data: values,
      }],
    }
  }
  function fusedActivityDaily(daily) {
    const option = base()
    const rows = daily || []
    return {
      ...option,
      animation: false,
      legend: { show: false },
      grid: { left: 12, right: 16, top: 28, bottom: 10, containLabel: true },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        confine: true,
        formatter: params => {
          const p = params?.[0]
          const row = rows[p?.dataIndex]
          return row ? `${row.date}\n活动频次：${row.count} 次\n累计时长：${row.minutes} 分钟` : ''
        },
      },
      xAxis: {
        type: 'category',
        data: rows.map(row => row.date.slice(5)),
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, hideOverlap: true },
      },
      yAxis: { ...axis('次/日'), minInterval: 1, splitNumber: 4 },
      series: [{
        name: '活动频次',
        type: 'line',
        smooth: false,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { color: '#649bff', width: 2 },
        itemStyle: { color: '#79b2ff', borderColor: '#0e1d30', borderWidth: 1.5 },
        areaStyle: { color: 'rgba(100, 155, 255, 0.14)' },
        data: rows.map(row => row.count),
      }],
    }
  }
  function fusedActivityPeriods(periods) {
    const option = base()
    const palette = ['#5b82f2', '#7ed06d', '#f5c75d', '#ee6b6e']
    const items = (periods || []).map((item, idx) => ({
      name: item.name,
      value: item.value,
      itemStyle: { color: palette[idx % palette.length] },
    }))
    const total = items.reduce((sum, item) => sum + item.value, 0)
    return {
      ...option,
      animation: false,
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => {
          const pct = total > 0 ? ((params.value / total) * 100).toFixed(1) : '0.0'
          return `${params.name}\n累计时长：${params.value} 分钟（${pct}%）`
        },
      },
      legend: {
        bottom: 2,
        left: 'center',
        itemWidth: 11,
        itemHeight: 11,
        textStyle: { color: muted, fontSize: 14 },
      },
      series: [{
        name: '活动时间占比',
        type: 'pie',
        radius: ['28%', '64%'],
        center: ['50%', '43%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#121d2d', borderWidth: 2 },
        label: {
          show: true,
          color: text,
          fontSize: 14,
          formatter: params => total > 0 ? `${params.percent.toFixed(0)}%` : '0%',
        },
        labelLine: { length: 10, length2: 8, lineStyle: { color: line } },
        data: items,
      }],
    }
  }
  function fusedActivityDuration(daily) {
    const option = base()
    const rows = daily || []
    return {
      ...option,
      animation: false,
      legend: { show: false },
      grid: { left: 12, right: 16, top: 28, bottom: 10, containLabel: true },
      tooltip: {
        ...option.tooltip,
        trigger: 'axis',
        confine: true,
        formatter: params => {
          const p = params?.[0]
          const row = rows[p?.dataIndex]
          return row ? `${row.date}\n累计活动时长：${row.minutes} 分钟\n当日观测架次：${row.count} 次` : ''
        },
      },
      xAxis: {
        type: 'category',
        data: rows.map(row => row.date.slice(5)),
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, hideOverlap: true },
      },
      yAxis: { ...axis('分钟'), splitNumber: 4 },
      series: [{
        name: '每日活动时长',
        type: 'bar',
        barMaxWidth: 16,
        itemStyle: { color: '#3bc5b8', borderRadius: [3, 3, 0, 0] },
        data: rows.map(row => row.minutes),
      }],
    }
  }
  function commNetTopologyState(dataset, index = 0) {
    const reports = dataset?.reports || []
    const clamped = Math.max(0, Math.min(reports.length - 1, Number(index) || 0))
    const report = reports[clamped] || { time: '', members: [] }
    const diffs = dataset?.events?.[clamped] || []
    const totals = dataset?.totals || []
    const totalsById = new Map(totals.map(item => [item.id, item]))
    const fixedSlots = [[-96, 54], [96, 54], [96, -50], [-96, -50]]
    const slotOf = memberId => {
      const idx = totals.findIndex(item => item.id === memberId)
      const order = idx >= 0 ? idx : 0
      if (totals.length <= 4 && order < fixedSlots.length) return fixedSlots[order]
      const angle = -Math.PI / 2 + (order * 2 * Math.PI) / Math.max(1, totals.length)
      return [+(Math.cos(angle) * 108).toFixed(1), +(Math.sin(angle) * 66).toFixed(1)]
    }
    const activeEntries = []
    const activeLinks = []
    const missingLinks = []
    const edgeLabels = []
    const pulseNodes = [{
      name: `${dataset.net.name} · 通信网核心`,
      value: [0, 0],
      symbol: 'circle',
      symbolSize: 66,
      itemStyle: { color: '#3b8be0' },
    }]
    const nodes = [{
      name: dataset.net.name,
      value: [0, 0],
      symbol: 'circle',
      symbolSize: 78,
      itemStyle: {
        color: '#12365c',
        borderColor: '#64b8ff',
        borderWidth: 2.5,
        shadowColor: '#64b8ff66',
        shadowBlur: 18,
      },
      label: {
        show: true,
        position: 'inside',
        formatter: () => `通信网\n${dataset.net.number}`,
        color: '#edf6ff',
        fontSize: 14,
        fontWeight: 600,
        lineHeight: 18,
      },
      detail: `网络编号：${dataset.net.number}\n当前时刻：${report.time}（${dataset.timezone}）\n在网成员：${report.members.length} 个`,
    }]
    for (const item of diffs) {
      const coord = slotOf(item.id)
      const stat = totalsById.get(item.id)
      const target = dataset.memberEntity?.(item.id) || null
      const isNew = item.style === 'new'
      const isMissing = item.style === 'missing'
      const isTop = coord[1] >= 0
      const shortTag = isNew ? '入网' : isMissing ? '出网' : clamped === 0 ? '基线' : '在网'
      const color = isNew ? '#3fe0a8' : isMissing ? '#f3bd52' : '#5cb5ff'
      const bg = isNew ? '#0d3a2f' : isMissing ? '#2e2412' : '#112d4b'
      const textColor = isNew ? '#a6ffdf' : isMissing ? '#ffdc8a' : '#e6f3ff'
      if (isNew) {
        pulseNodes.push({
          name: `${item.id} 入网脉冲`,
          value: coord,
          symbol: 'circle',
          symbolSize: 46,
          itemStyle: { color: '#3fe0a8' },
        })
      }
      if (!isMissing) activeEntries.push({ id: item.id, coord, isNew })
      const linkObj = {
        name: `${item.id} → 通信网 ${dataset.net.number}`,
        coords: [coord, [0, 0]],
        detail: `${item.state} · 上报时刻 ${report.time}`,
        lineStyle: isMissing
          ? { color: '#f3bd52', width: 2, type: [6, 5], opacity: 0.78 }
          : { color, width: isNew ? 2.8 : 2.1, opacity: isNew ? 0.96 : 0.82, shadowColor: isNew ? '#3fe0a866' : 'transparent', shadowBlur: isNew ? 10 : 0 },
      }
      if (isMissing) missingLinks.push(linkObj)
      else activeLinks.push(linkObj)
      edgeLabels.push({
        name: shortTag,
        value: [+(coord[0] * 0.56).toFixed(1), +(coord[1] * 0.56).toFixed(1)],
        label: {
          show: true,
          position: 'inside',
          formatter: shortTag,
          color: isNew ? '#7ff5cb' : isMissing ? '#ffd982' : '#a8ccf0',
          fontSize: 14,
          fontWeight: isNew || isMissing ? 600 : 400,
          backgroundColor: isNew ? '#0b2d25eb' : isMissing ? '#2c2210eb' : '#0b1c30e6',
          borderColor: isNew ? '#268065' : isMissing ? '#735822' : '#264463',
          borderWidth: 1,
          borderRadius: 4,
          padding: [2, 6],
        },
      })
      const detailLines = [
        `状态：${item.state}`,
        ...(target ? [`名称：${target.name}`] : []),
        ...(stat ? [`观测区间：${stat.first} – ${stat.last}（${stat.count} 次）`, `持续入网：${stat.durationText}`] : []),
        ...(target ? ['点击节点查看通信目标档案'] : []),
      ]
      nodes.push({
        name: target ? `${target.name}（${item.id}）` : `目标 ${item.id}`,
        memberId: item.id,
        memberState: item.state,
        ...(target ? { entityId: target.id } : {}),
        value: coord,
        symbol: 'roundRect',
        symbolSize: isNew ? [102, 42] : [96, 38],
        itemStyle: {
          color: bg,
          borderColor: color,
          borderWidth: isNew ? 2.5 : 2,
          borderType: isMissing ? 'dashed' : 'solid',
          opacity: isMissing ? 0.86 : 1,
          shadowColor: isNew ? '#3fe0a866' : isMissing ? '#f3bd5233' : '#5cb5ff44',
          shadowBlur: isNew ? 14 : 8,
        },
        label: {
          show: true,
          position: 'inside',
          formatter: () => item.id,
          color: textColor,
          fontSize: 14,
          fontWeight: 600,
        },
        detail: detailLines.join('\n'),
      })
      edgeLabels.push({
        name: `${item.id}-caption`,
        value: [coord[0], coord[1] + (isTop ? 28 : -28)],
        label: {
          show: true,
          position: 'inside',
          formatter: target ? `${target.name}${isNew ? ' · 新入网' : isMissing ? ' · 已出网' : ''}` : item.id,
          color: isNew ? '#6ff0c2' : isMissing ? '#f6c45d' : '#a8bed5',
          fontSize: 14,
          fontWeight: isNew || isMissing ? 600 : 400,
        },
      })
    }
    const meshLinks = []
    for (let i = 0; i < activeEntries.length; i++) {
      for (let j = i + 1; j < activeEntries.length; j++) {
        meshLinks.push({
          coords: [activeEntries[i].coord, activeEntries[j].coord],
          lineStyle: {
            color: activeEntries[i].isNew || activeEntries[j].isNew ? '#3fe0a8' : '#64b8ff',
            width: 1.2,
            type: [4, 4],
            opacity: 0.22,
            curveness: 0.14,
          },
        })
      }
    }
    return {
      clamped,
      report,
      series: [
        { id: 'comm-net-topo-mesh', data: meshLinks },
        { id: 'comm-net-topo-links-active', data: activeLinks },
        { id: 'comm-net-topo-links-missing', data: missingLinks },
        { id: 'comm-net-topo-pulse', data: pulseNodes },
        { id: 'comm-net-topo-nodes', data: nodes },
        { id: 'comm-net-topo-edge-labels', data: edgeLabels },
      ],
    }
  }
  function commNetTopology(dataset, index = 0) {
    const option = base()
    const computed = commNetTopologyState(dataset, index)
    const seriesById = Object.fromEntries(computed.series.map(item => [item.id, item.data]))
    return {
      ...option,
      animation: true,
      animationDuration: 360,
      animationDurationUpdate: 420,
      animationEasingUpdate: 'cubicOut',
      legend: { show: false },
      grid: { left: 14, right: 14, top: 14, bottom: 14 },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || '',
      },
      xAxis: { type: 'value', min: -170, max: 170, show: false },
      yAxis: { type: 'value', min: -108, max: 108, show: false },
      series: [
        {
          id: 'comm-net-topo-mesh',
          name: '在网共现连线',
          type: 'lines',
          coordinateSystem: 'cartesian2d',
          silent: true,
          z: 1,
          data: seriesById['comm-net-topo-mesh'],
        },
        {
          id: 'comm-net-topo-links-active',
          name: '在网链路',
          type: 'lines',
          coordinateSystem: 'cartesian2d',
          z: 2,
          effect: {
            show: true,
            period: 2.6,
            trailLength: 0.32,
            symbol: 'circle',
            symbolSize: 5,
            color: '#b6f6ff',
          },
          data: seriesById['comm-net-topo-links-active'],
        },
        {
          id: 'comm-net-topo-links-missing',
          name: '出网链路',
          type: 'lines',
          coordinateSystem: 'cartesian2d',
          z: 2,
          data: seriesById['comm-net-topo-links-missing'],
        },
        {
          id: 'comm-net-topo-pulse',
          name: '动态脉冲',
          type: 'effectScatter',
          coordinateSystem: 'cartesian2d',
          silent: true,
          z: 3,
          rippleEffect: { brushType: 'stroke', scale: 2.15, period: 2.4 },
          data: seriesById['comm-net-topo-pulse'],
        },
        {
          id: 'comm-net-topo-nodes',
          name: '通信网节点',
          type: 'scatter',
          coordinateSystem: 'cartesian2d',
          z: 5,
          cursor: 'pointer',
          emphasis: { scale: 1.08 },
          data: seriesById['comm-net-topo-nodes'],
        },
        {
          id: 'comm-net-topo-edge-labels',
          name: '状态标签',
          type: 'scatter',
          coordinateSystem: 'cartesian2d',
          silent: true,
          z: 6,
          symbolSize: 1,
          itemStyle: { opacity: 0 },
          data: seriesById['comm-net-topo-edge-labels'],
        },
      ],
    }
  }
  function commNetPhysicalTopologyState(dataset, index = 0) {
    const reports = dataset?.reports || []
    const clamped = Math.max(0, Math.min(reports.length - 1, Number(index) || 0))
    const report = reports[clamped] || { time: '', members: [] }
    const diffs = dataset?.events?.[clamped] || []
    const totals = dataset?.totals || []
    const totalsById = new Map(totals.map(item => [item.id, item]))
    const activeEntries = []
    const missingEntries = []
    const nodes = []
    const pulseNodes = []
    const allLats = (dataset?.physicalCoords || []).map(([, y]) => y)
    const midLat = allLats.length ? (Math.min(...allLats) + Math.max(...allLats)) / 2 : 32.2

    for (const item of diffs) {
      const phys = dataset.memberPhysicalAt?.(item.id, clamped)
      if (!phys?.coord) continue
      const { coord, commTarget, fusedTarget, matched, altitude, speed } = phys
      const stat = totalsById.get(item.id)
      const isNew = item.style === 'new'
      const isMissing = item.style === 'missing'
      const fillBg = matched
        ? (isNew ? '#13493b' : isMissing ? '#382a12' : '#18375c')
        : (isNew ? '#153932' : isMissing ? '#2e2514' : '#1a2a3c')
      const borderColor = isNew ? '#3fe0a8' : isMissing ? '#f3bd52' : (matched ? '#b794ff' : '#7f9bb8')

      if (isNew) {
        pulseNodes.push({
          name: `${fusedTarget ? fusedTarget.name : item.id} 入网脉冲`,
          value: coord,
          symbol: 'circle',
          symbolSize: 28,
          itemStyle: { color: '#3fe0a8' },
        })
      }
      if (isMissing) missingEntries.push({ id: item.id, coord })
      else activeEntries.push({ id: item.id, coord, isNew, matched, label: fusedTarget ? fusedTarget.name : item.id })

      const detailLines = matched
        ? [
          `融合目标编号：${fusedTarget.number}（${fusedTarget.category} · ${fusedTarget.model}）`,
          `匹配来源：通信目标 ${item.id}（${commTarget?.name || item.id}）`,
          `网络状态：${item.state}（上报时刻 ${report.time}）`,
          `物理坐标：${coord[0].toFixed(4)}°E, ${coord[1].toFixed(4)}°N${altitude ? ` · 高度 ${altitude} m` : ''}${speed ? ` · ${speed} km/h` : ''}`,
          ...(stat ? [`观测区间：${stat.first} – ${stat.last}（${stat.count} 次）`] : []),
          '点击节点查看融合电子目标档案',
        ]
        : [
          `融合状态：未匹配到融合电子目标（仅保留通信目标）`,
          `通信目标编号：${item.id}${commTarget ? `（${commTarget.name}）` : ''}`,
          `网络状态：${item.state}（上报时刻 ${report.time}）`,
          `估算位置：${coord[0].toFixed(4)}°E, ${coord[1].toFixed(4)}°N`,
          ...(stat ? [`观测区间：${stat.first} – ${stat.last}（${stat.count} 次）`] : []),
          ...(commTarget ? ['点击节点查看通信目标档案'] : []),
        ]

      const shortStatus = isNew ? ' · 入网' : isMissing ? ' · 出网' : ''
      const captionText = matched
        ? `${fusedTarget.name}${shortStatus}\n${fusedTarget.number} ← ${item.id}`
        : `${item.id} · 未融合${shortStatus}`

      const targetEntity = matched ? fusedTarget : commTarget
      nodes.push({
        name: matched ? `${fusedTarget.name}（${fusedTarget.number}）` : `${commTarget?.name || '通信目标'}（${item.id} · 未融合）`,
        memberId: item.id,
        memberState: item.state,
        ...(targetEntity ? { entityId: targetEntity.id } : {}),
        value: coord,
        symbol: matched ? 'circle' : 'diamond',
        symbolSize: isNew ? 22 : 18,
        itemStyle: {
          color: fillBg,
          borderColor,
          borderWidth: isNew ? 3 : 2.2,
          borderType: matched && !isMissing ? 'solid' : 'dashed',
          opacity: isMissing ? 0.85 : 1,
          shadowColor: isNew ? '#3fe0a888' : matched ? '#a78bfa66' : '#5cb5ff33',
          shadowBlur: isNew ? 14 : matched ? 10 : 6,
        },
        label: {
          show: true,
          position: coord[1] >= midLat ? 'top' : 'bottom',
          distance: 8,
          formatter: captionText,
          color: isNew ? '#8ef7d1' : isMissing ? '#ffdc8a' : (matched ? '#edf4ff' : '#b7cbe0'),
          fontSize: 14,
          fontWeight: matched || isNew ? 600 : 400,
          lineHeight: 18,
          backgroundColor: matched ? '#0a1b30eb' : '#132131e0',
          borderColor: isNew ? '#268065' : isMissing ? '#735822' : (matched ? '#6350a1' : '#3d5875'),
          borderWidth: 1,
          borderRadius: 4,
          padding: [3, 7],
        },
        detail: detailLines.join('\n'),
      })
    }

    const activeLinks = []
    for (let i = 0; i < activeEntries.length; i++) {
      for (let j = i + 1; j < activeEntries.length; j++) {
        const a = activeEntries[i], b = activeEntries[j]
        const highlight = a.isNew || b.isNew
        activeLinks.push({
          name: `${a.label} ↔ ${b.label}`,
          coords: [a.coord, b.coord],
          detail: `同网物理通联链路 · 上报时刻 ${report.time}`,
          lineStyle: {
            color: highlight ? '#3fe0a8' : '#64b8ff',
            width: highlight ? 2.6 : 2,
            opacity: highlight ? 0.92 : 0.78,
            curveness: 0.14,
            shadowColor: highlight ? '#3fe0a866' : '#64b8ff44',
            shadowBlur: highlight ? 8 : 4,
          },
        })
      }
    }

    const missingLinks = []
    if (activeEntries.length) {
      for (const m of missingEntries) {
        let nearest = activeEntries[0]
        let bestDist = Infinity
        for (const a of activeEntries) {
          const d = (a.coord[0] - m.coord[0]) ** 2 + (a.coord[1] - m.coord[1]) ** 2
          if (d < bestDist) {
            bestDist = d
            nearest = a
          }
        }
        missingLinks.push({
          name: `${m.id}（已出网）`,
          coords: [m.coord, nearest.coord],
          detail: `出网（本次未观测到）· 上报时刻 ${report.time}`,
          lineStyle: { color: '#f3bd52', width: 2, type: [6, 5], opacity: 0.78, curveness: 0.14 },
        })
      }
    }

    return {
      clamped,
      report,
      series: [
        { id: 'comm-net-phys-links-active', data: activeLinks },
        { id: 'comm-net-phys-links-missing', data: missingLinks },
        { id: 'comm-net-phys-pulse', data: pulseNodes },
        { id: 'comm-net-phys-nodes', data: nodes },
      ],
    }
  }
  function commNetPhysicalTopology(dataset, index = 0) {
    const option = base()
    const computed = commNetPhysicalTopologyState(dataset, index)
    const seriesById = Object.fromEntries(computed.series.map(item => [item.id, item.data]))
    const bounds = safeGeoBounds(dataset?.physicalCoords || [], [[-8.6, 30.8], [-4.8, 33.8]], 0.62)
    return {
      ...option,
      animation: true,
      animationDuration: 360,
      animationDurationUpdate: 420,
      animationEasingUpdate: 'cubicOut',
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: params => params.data?.detail ? `${params.name}\n${params.data.detail}` : params.name || '',
      },
      geo: {
        ...baseGeoConfig(bounds),
        left: 6, right: 6, top: 8, bottom: 8,
      },
      series: [
        {
          id: 'comm-net-phys-links-active',
          name: '物理通联链路',
          type: 'lines',
          coordinateSystem: 'geo',
          z: 2,
          effect: {
            show: true,
            period: 2.8,
            trailLength: 0.3,
            symbol: 'circle',
            symbolSize: 5,
            color: '#c4f8ff',
          },
          data: seriesById['comm-net-phys-links-active'],
        },
        {
          id: 'comm-net-phys-links-missing',
          name: '出网链路',
          type: 'lines',
          coordinateSystem: 'geo',
          z: 2,
          data: seriesById['comm-net-phys-links-missing'],
        },
        {
          id: 'comm-net-phys-pulse',
          name: '入网脉冲',
          type: 'effectScatter',
          coordinateSystem: 'geo',
          silent: true,
          z: 3,
          rippleEffect: { brushType: 'stroke', scale: 2.4, period: 2.4 },
          data: seriesById['comm-net-phys-pulse'],
        },
        {
          id: 'comm-net-phys-nodes',
          name: '物理组网节点',
          type: 'scatter',
          coordinateSystem: 'geo',
          z: 5,
          cursor: 'pointer',
          emphasis: { scale: 1.15 },
          labelLayout: { moveOverlap: 'shiftY' },
          data: seriesById['comm-net-phys-nodes'],
        },
      ],
    }
  }
  function safeGeoBounds(coords, fallback = [[-9.5, 30.2], [-5.2, 34.6]], minPad = 0.24) {
    const valid = (coords || []).filter(c => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]))
    const list = valid.length ? valid : fallback
    const lons = list.map(([lon]) => lon), lats = list.map(([, lat]) => lat)
    const west = Math.min(...lons), east = Math.max(...lons)
    const south = Math.min(...lats), north = Math.max(...lats)
    const dx = Math.max(minPad, (east - west) * 0.22)
    const dy = Math.max(minPad * 0.85, (north - south) * 0.24)
    return [[west - dx, north + dy], [east + dx, south - dy]]
  }
  function baseGeoConfig(boundingCoords) {
    return {
      map: 'knowledge-region',
      projection,
      roam: true,
      boundingCoords,
      left: 10, right: 10, top: 14, bottom: 14,
      aspectScale: 1,
      itemStyle: { areaColor: 'transparent', borderColor: '#8ea5c17a' },
      label: { show: true, fontSize: 14, color: '#d8e8f7', textBorderColor: '#102132', textBorderWidth: 2 },
      emphasis: { disabled: true },
      select: { disabled: true },
    }
  }
  function altitudeRampColor(height, minH, maxH) {
    const ratio = maxH > minH ? Math.max(0, Math.min(1, (height - minH) / (maxH - minH))) : 0.5
    const stops = [
      [0.0, [56, 152, 245]],
      [0.35, [32, 201, 180]],
      [0.7, [232, 187, 81]],
      [1.0, [239, 108, 108]],
    ]
    for (let i = 1; i < stops.length; i++) {
      if (ratio <= stops[i][0]) {
        const [t0, c0] = stops[i - 1], [t1, c1] = stops[i]
        const f = (ratio - t0) / Math.max(0.001, t1 - t0)
        const ch = c0.map((v, k) => Math.round(v + (c1[k] - v) * f))
        return `rgb(${ch[0]},${ch[1]},${ch[2]})`
      }
    }
    return 'rgb(239,108,108)'
  }

  function airportSituationMap(dataset, options = {}) {
    const option = base()
    const ap = dataset.airport
    const {
      showCircle = true,
      showSorties = true,
      highlightedSortieId = '',
      visibleRouteIds = new Set(),
      visibleAreaIds = new Set(),
    } = options
    const highlighted = highlightedSortieId ? dataset.sorties.find(s => s.id === highlightedSortieId) || null : null
    const shownSorties = showSorties ? dataset.sorties.slice(0, 14) : []
    if (highlighted && !shownSorties.some(s => s.id === highlighted.id)) shownSorties.unshift(highlighted)
    const activeRoutes = dataset.relatedRoutes.filter(item => visibleRouteIds.has(item.route.id) && item.coords.length > 1)
    const activeAreas = dataset.relatedAreas.filter(item => visibleAreaIds.has(item.area.id))

    const allCoords = [
      [ap.lon, ap.lat],
      ...(showCircle ? dataset.circleCoords : []),
      ...(highlighted ? highlighted.coords : shownSorties.slice(0, 4).flatMap(s => [s.startCoord, s.endCoord])),
      ...activeRoutes.flatMap(r => r.coords),
      ...activeAreas.flatMap(a => a.area.vertices),
    ]
    const boundingCoords = safeGeoBounds(allCoords, [[ap.lon - 1.2, ap.lat - 0.9], [ap.lon + 1.2, ap.lat + 0.9]], 0.32)

    const areaShapes = activeAreas.map(item => ({
      name: item.area.name,
      entityId: item.area.id,
      value: [item.area.lon, item.area.lat],
      detail: `关联任务区域 · ${item.area.category}\n往来航次：${item.count} 次`,
    }))
    const routeLines = activeRoutes.map(item => ({
      name: item.route.name,
      entityId: item.route.id,
      coords: item.coords,
      lineStyle: { color: '#a99aff', width: 3.2, opacity: 0.92, type: 'solid' },
      detail: `关联主航线 · ${item.route.category}\n本场关联航次：${item.count} 次`,
    }))
    const sortieLines = shownSorties.map(s => {
      const isHl = highlighted?.id === s.id
      const color = isHl ? '#ff6f7d' : s.hasPending ? '#e8bb51' : s.isDep ? '#64b8ff' : '#20c9b4'
      return {
        name: `${s.id} · ${s.targetName}`,
        sortieId: s.id,
        coords: s.coords,
        lineStyle: {
          color,
          width: isHl ? 3.8 : s.hasPending ? 2.4 : 1.7,
          opacity: !highlighted || isHl ? (isHl ? 1 : 0.72) : 0.16,
          type: !isHl && !s.hasPending ? 'dashed' : 'solid',
        },
        detail: `${s.role} · ${s.model}\n起飞：${s.resolvedTakeoffName || '待确认'}\n降落：${s.resolvedLandingName || '待确认'}`,
      }
    })
    const candidateLinks = []
    const endpointMarkers = []
    const extraAirportMap = new Map()
    if (highlighted) {
      if (highlighted.depPending) {
        endpointMarkers.push({ name: '待确认起飞首点', value: highlighted.startCoord, itemStyle: { color: '#e8bb51', borderColor: '#fff', borderWidth: 1.5 }, detail: `航迹 ${highlighted.id} 起飞首点\n${highlighted.startCoord[0].toFixed(4)}°, ${highlighted.startCoord[1].toFixed(4)}°` })
        highlighted.depEval.candidates.forEach(c => {
          candidateLinks.push({ name: `候选起飞：${c.name}`, coords: [highlighted.startCoord, [c.lon, c.lat]], lineStyle: { color: '#e8bb51', width: 2.2, type: 'dashed', opacity: 0.95 }, detail: `距首点 ${c.distKm} km` })
          if (c.id !== ap.id) extraAirportMap.set(c.id, { name: c.name, value: [c.lon, c.lat], entityId: c.id, detail: `候选机场（距首点 ${c.distKm} km）`, isCandidate: true })
        })
      }
      if (highlighted.arrPending) {
        endpointMarkers.push({ name: '待确认降落末点', value: highlighted.endCoord, itemStyle: { color: '#ff8a5c', borderColor: '#fff', borderWidth: 1.5 }, detail: `航迹 ${highlighted.id} 降落末点\n${highlighted.endCoord[0].toFixed(4)}°, ${highlighted.endCoord[1].toFixed(4)}°` })
        highlighted.arrEval.candidates.forEach(c => {
          candidateLinks.push({ name: `候选降落：${c.name}`, coords: [highlighted.endCoord, [c.lon, c.lat]], lineStyle: { color: '#ff8a5c', width: 2.2, type: 'dashed', opacity: 0.95 }, detail: `距末点 ${c.distKm} km` })
          if (c.id !== ap.id) extraAirportMap.set(c.id, { name: c.name, value: [c.lon, c.lat], entityId: c.id, detail: `候选机场（距末点 ${c.distKm} km）`, isCandidate: true })
        })
      }
    }
    dataset.peerStats.slice(0, 6).forEach(p => {
      if (!extraAirportMap.has(p.airport.id)) {
        extraAirportMap.set(p.airport.id, {
          name: p.airport.name,
          value: [p.airport.lon, p.airport.lat],
          entityId: p.airport.id,
          detail: `对端通达机场 · 往来 ${p.total} 架次（点击进入档案）`,
          isCandidate: false,
        })
      }
    })
    const airportPins = [
      {
        name: ap.name,
        value: [ap.lon, ap.lat],
        entityId: ap.id,
        symbolSize: 16,
        itemStyle: { color: '#38bdf8', borderColor: '#ffffff', borderWidth: 2, shadowColor: '#38bdf899', shadowBlur: 12 },
        detail: `当前基地 · ${ap.code}\n辐射判定半径：${dataset.radiusKm} km\n已确认起降：${dataset.totalConfirmedOps} 架次`,
      },
      ...[...extraAirportMap.values()].map(item => ({
        ...item,
        symbolSize: item.isCandidate ? 13 : 10,
        itemStyle: { color: item.isCandidate ? '#e8bb51' : '#85b8f5', borderColor: '#081525', borderWidth: 1.5 },
      })),
    ]

    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: p => p.data?.detail ? `${p.name}\n${p.data.detail}` : p.name || p.seriesName,
      },
      geo: baseGeoConfig(boundingCoords),
      series: [
        {
          id: 'ap-areas',
          name: '关联任务区域',
          type: 'custom',
          coordinateSystem: 'geo',
          z: 1,
          data: areaShapes,
          renderItem({ dataIndex }, api) {
            const area = activeAreas[dataIndex]?.area
            if (!area) return null
            return {
              type: 'polygon',
              shape: { points: area.vertices.map(v => api.coord(v)) },
              style: { fill: 'rgba(32, 201, 180, 0.22)', stroke: '#20c9b4', lineWidth: 2, lineDash: [5, 3] },
            }
          },
        },
        {
          id: 'ap-radius',
          name: `辐射判定圈 (${dataset.radiusKm} km)`,
          type: 'lines',
          coordinateSystem: 'geo',
          polyline: true,
          silent: true,
          z: 2,
          lineStyle: { color: '#38bdf8', width: 2, type: 'dashed', opacity: 0.85 },
          data: showCircle ? [{ name: `辐射半径 ${dataset.radiusKm} km`, coords: dataset.circleCoords }] : [],
        },
        { id: 'ap-routes', name: '关联主航线', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 3, data: routeLines },
        { id: 'ap-sorties', name: '进离场航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 4, data: sortieLines },
        { id: 'ap-candidates', name: '候选机场连线', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 5, data: candidateLinks },
        { id: 'ap-endpoints', name: '待确认端点', type: 'scatter', coordinateSystem: 'geo', symbolSize: 12, z: 6, data: endpointMarkers },
        {
          id: 'ap-pins',
          name: '机场节点',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'circle',
          z: 7,
          cursor: 'pointer',
          label: { show: true, formatter: '{b}', position: 'bottom', distance: 6, color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 },
          labelLayout: { moveOverlap: 'shiftY' },
          data: airportPins,
        },
      ],
    }
  }

  function airportTideChart(dataset, granularity = 'hour') {
    const src = dataset.tide[granularity] || dataset.tide.hour
    if (!src.labels.length || src.total.every(v => v === 0)) return empty('当前窗口暂无已确认起降记录')
    const option = base()
    const isHour = granularity === 'hour'
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 20, top: 44, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { ...option.legend, top: 4, right: 8 },
      xAxis: {
        type: 'category',
        data: src.labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: isHour ? 1 : 'auto', hideOverlap: true },
      },
      yAxis: { ...axis('架次'), minInterval: 1 },
      series: [
        { name: '起飞架次', type: 'bar', barMaxWidth: 16, itemStyle: { color: '#64b8ff', borderRadius: [3, 3, 0, 0] }, data: src.a },
        { name: '降落架次', type: 'bar', barMaxWidth: 16, itemStyle: { color: '#20c9b4', borderRadius: [3, 3, 0, 0] }, data: src.b },
        { name: '总架次', type: 'line', smooth: 0.25, symbolSize: 5, showSymbol: src.labels.length <= 16, lineStyle: { color: '#e8bb51', width: 2 }, itemStyle: { color: '#e8bb51' }, data: src.total },
      ],
    }
  }

  function areaSituationMap(dataset, options = {}) {
    const option = base()
    const area = dataset.area
    const {
      showHeatmap = true,
      showTracks = true,
      showRoutes = false,
      showAirports = true,
      selectedPatternId = '',
      selectedCellId = '',
    } = options

    const visibleTracks = showTracks
      ? dataset.sampleTracks.filter(t => !selectedPatternId || t.patternId === selectedPatternId)
      : []
    const visibleRoutes = showRoutes ? dataset.relatedRoutes.filter(r => r.coords.length > 1) : []
    const visibleAirports = showAirports ? dataset.relatedAirports : []
    const heatCells = showHeatmap ? dataset.heat.cells.filter(c => c.value > 0) : []

    const allCoords = [
      ...area.vertices,
      ...visibleRoutes.flatMap(r => r.coords),
      ...visibleAirports.map(a => [a.airport.lon, a.airport.lat]),
    ]
    const boundingCoords = safeGeoBounds(allCoords, area.vertices, 0.22)

    const heatDots = heatCells.map(c => {
      const ratio = c.value / Math.max(1, dataset.heat.max)
      const isSelected = selectedCellId && c.id === selectedCellId
      const color = ratio >= 0.72 ? '#ff6b57' : ratio >= 0.45 ? '#e8bb51' : '#38bdf8'
      return {
        name: `空域栅格 (${c.coordText})`,
        cellId: c.id,
        value: [c.lon, c.lat],
        symbolSize: isSelected ? 34 : Math.round(14 + ratio * 24),
        itemStyle: {
          color,
          opacity: isSelected ? 0.72 : 0.28 + ratio * 0.34,
          borderColor: isSelected ? '#ffffff' : color,
          borderWidth: isSelected ? 2 : 0.8,
        },
        detail: `轨迹采样密度：${c.value} 点\n高频机型：${c.dominantModel}`,
      }
    })

    const trackLines = visibleTracks.map(t => ({
      name: t.name,
      coords: t.coords,
      lineStyle: { color: t.color, width: selectedPatternId ? 2.8 : 2, opacity: 0.92 },
      detail: `轨迹形态：${t.patternKind}\n单次驻空：${t.dwellMin} 分钟`,
    }))
    const routeLines = visibleRoutes.map(r => ({
      name: r.route.name,
      entityId: r.route.id,
      coords: r.coords,
      lineStyle: { color: '#a99aff', width: 2.5, type: 'dashed', opacity: 0.85 },
      detail: `关联主航线 · 穿过区域 ${r.count} 航次`,
    }))
    const airportPins = visibleAirports.map(a => ({
      name: a.airport.name,
      value: [a.airport.lon, a.airport.lat],
      entityId: a.airport.id,
      symbolSize: 11,
      itemStyle: { color: '#64b8ff', borderColor: '#081525', borderWidth: 1.5 },
      detail: `关联机场 · 涉及区域任务 ${a.count} 航次（点击进入档案）`,
    }))

    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: p => p.data?.detail ? `${p.name}\n${p.data.detail}` : p.name || p.seriesName,
      },
      geo: baseGeoConfig(boundingCoords),
      series: [
        {
          id: 'area-polygon',
          name: '任务区域边界',
          type: 'custom',
          coordinateSystem: 'geo',
          z: 1,
          data: [{ name: area.name, value: [area.lon, area.lat], detail: `${area.category} · ${area.lower}–${area.upper} m` }],
          renderItem(_, api) {
            return {
              type: 'polygon',
              shape: { points: area.vertices.map(v => api.coord(v)) },
              style: { fill: 'rgba(23, 199, 187, 0.16)', stroke: '#20c9b4', lineWidth: 2.5 },
            }
          },
        },
        { id: 'area-heat', name: '空间热力密度', type: 'scatter', coordinateSystem: 'geo', symbol: 'circle', z: 2, data: heatDots },
        { id: 'area-routes', name: '关联主航线', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 3, data: routeLines },
        { id: 'area-tracks', name: '区域内典型轨迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 4, data: trackLines },
        {
          id: 'area-airports',
          name: '关联机场',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'circle',
          z: 5,
          cursor: 'pointer',
          label: { show: true, formatter: '{b}', position: 'bottom', distance: 5, color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 },
          data: airportPins,
        },
      ],
    }
  }

  function areaSpatialHeatmap(dataset) {
    const { lonBins, latBins, cells, max } = dataset.heat
    if (!cells.some(c => c.value > 0)) return empty('当前窗口暂无区域内轨迹密度样本')
    const option = base()
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 14, bottom: 56, containLabel: true },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: p => {
          const cell = p.data?.cell
          return cell ? `经纬度：${cell.coordText}\n轨迹采样密度：${cell.value} 点\n高频机型：${cell.dominantModel}` : ''
        },
      },
      xAxis: {
        type: 'category',
        data: lonBins.map(v => `${v.toFixed(2)}°`),
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, rotate: 24 },
      },
      yAxis: {
        type: 'category',
        data: latBins.map(v => `${v.toFixed(2)}°`),
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14 },
      },
      visualMap: {
        min: 0,
        max,
        calculable: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 2,
        itemWidth: 12,
        itemHeight: 110,
        textStyle: { color: muted, fontSize: 14 },
        inRange: { color: ['#0d1e33', '#1a4a78', '#2095b4', '#e8bb51', '#ef6c6c'] },
      },
      series: [{
        name: '航迹点密度',
        type: 'heatmap',
        data: cells.map(c => ({ value: [c.xi, c.yi, c.value], cell: c })),
        itemStyle: { borderColor: '#0a1626', borderWidth: 1.5 },
        emphasis: { itemStyle: { borderColor: '#ffffff', borderWidth: 1.5 } },
      }],
    }
  }

  function areaEnterLeaveChart(dataset, granularity = 'hour') {
    const src = dataset.enterLeave[granularity] || dataset.enterLeave.hour
    if (!src.labels.length || src.total.every(v => v === 0)) return empty('当前窗口暂无进出记录')
    const option = base()
    const isHour = granularity === 'hour'
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 44, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { ...option.legend, top: 4, right: 8 },
      xAxis: {
        type: 'category',
        data: src.labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: isHour ? 1 : 'auto', hideOverlap: true },
      },
      yAxis: { ...axis('次'), minInterval: 1 },
      series: [
        { name: '进入次数', type: 'bar', barMaxWidth: 14, itemStyle: { color: '#20c9b4', borderRadius: [3, 3, 0, 0] }, data: src.a },
        { name: '离开次数', type: 'bar', barMaxWidth: 14, itemStyle: { color: '#64b8ff', borderRadius: [3, 3, 0, 0] }, data: src.b },
      ],
    }
  }

  function areaIntensityTrendChart(dataset, granularity = 'day') {
    const src = dataset.intensity[granularity] || dataset.intensity.day
    if (!src.labels.length || src.sorties.every(v => v === 0)) return empty('当前窗口暂无活动趋势样本')
    const option = base()
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 44, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis' },
      legend: { ...option.legend, top: 4, right: 8 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: src.labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, hideOverlap: true },
      },
      yAxis: { ...axis('次 / 个'), minInterval: 1 },
      series: [
        { name: '观测航次', type: 'line', smooth: 0.28, symbolSize: 5, showSymbol: src.labels.length <= 16, lineStyle: { color: '#20c9b4', width: 2.2 }, itemStyle: { color: '#20c9b4' }, areaStyle: { color: 'rgba(32, 201, 180, 0.14)' }, data: src.sorties },
        { name: '活跃目标数', type: 'line', smooth: 0.28, symbolSize: 5, showSymbol: src.labels.length <= 16, lineStyle: { color: '#64b8ff', width: 2, type: 'dashed' }, itemStyle: { color: '#64b8ff' }, data: src.targets },
      ],
    }
  }

  function areaTimeDistChart(dataset, granularity = 'hour') {
    const src = dataset.dist?.[granularity] || dataset.dist?.hour
    if (!src || !src.labels.length || src.a.every(v => v === 0)) return empty('当前口径暂无分时出动样本')
    const option = base()
    const isHour = granularity === 'hour'
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 32, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { show: false },
      xAxis: {
        type: 'category',
        data: src.labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: isHour ? 1 : 'auto', hideOverlap: true },
      },
      yAxis: { ...axis('出动频次'), minInterval: 1 },
      series: [{
        name: '出动频次',
        type: 'bar',
        barMaxWidth: 20,
        itemStyle: { color: '#64b8ff', borderRadius: [3, 3, 0, 0] },
        data: src.a,
      }],
    }
  }

  function areaWeekdayHourHeatmap(dataset) {
    const heat = dataset.weekdayHeat
    if (!heat || !heat.cells.some(c => c[2] > 0)) return empty('当前口径暂无星期 × 小时热力样本')
    const option = base()
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 14, bottom: 54, containLabel: true },
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: p => {
          const [hIdx, dIdx, val] = p.value || [0, 0, 0]
          return `${heat.days[dIdx]} ${heat.hours[hIdx]}:00 UTC\n出动频次：${val} 次`
        },
      },
      xAxis: {
        type: 'category',
        data: heat.hours,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: 1 },
      },
      yAxis: {
        type: 'category',
        data: heat.days,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14 },
      },
      visualMap: {
        min: 0,
        max: heat.max,
        calculable: false,
        orient: 'horizontal',
        left: 'center',
        bottom: 2,
        itemWidth: 12,
        itemHeight: 110,
        textStyle: { color: muted, fontSize: 14 },
        inRange: { color: ['#0d1e33', '#1a4a78', '#2095b4', '#e8bb51', '#ef6c6c'] },
      },
      series: [{
        name: '出动频次',
        type: 'heatmap',
        data: heat.cells,
        itemStyle: { borderColor: '#0a1626', borderWidth: 1.5 },
        emphasis: { itemStyle: { borderColor: '#ffffff', borderWidth: 1.5 } },
      }],
    }
  }

  function areaTimeIntensityTrendChart(dataset, granularity = 'month') {
    const src = dataset.trend?.[granularity] || dataset.trend?.month
    if (!src || !src.labels.length || src.values.every(v => v === 0)) return empty('当前口径暂无阶段趋势样本')
    const option = base()
    const seriesLabel = granularity === 'day' ? '日出动频次' : granularity === 'week' ? '周出动频次' : '月出动频次'
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 20, top: 46, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis' },
      legend: { ...option.legend, top: 4, left: 'center', right: 'auto' },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: src.labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, hideOverlap: true },
      },
      yAxis: [
        { ...axis(seriesLabel), minInterval: 1 },
        { ...axis('增减幅 %'), splitLine: { show: false } },
      ],
      series: [
        {
          name: seriesLabel,
          type: 'line',
          smooth: 0.25,
          symbolSize: 5,
          showSymbol: src.labels.length <= 16,
          lineStyle: { color: '#7e5cf3', width: 2.2 },
          itemStyle: { color: '#7e5cf3' },
          areaStyle: { color: 'rgba(126, 92, 243, 0.16)' },
          data: src.values,
        },
        {
          name: '较上期变化率(%)',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.25,
          connectNulls: false,
          symbolSize: 5,
          showSymbol: src.labels.length <= 16,
          lineStyle: { color: '#ef7777', width: 1.9, type: 'dashed' },
          itemStyle: { color: '#ef7777' },
          data: src.changePct,
        },
      ],
    }
  }

  function areaStayDurationChart(dataset) {
    const bins = dataset.durationBins || []
    if (!bins.length || bins.every(b => b.value === 0)) return empty('当前口径暂无留空时长样本')
    const option = base()
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 32, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { show: false },
      xAxis: {
        type: 'category',
        data: bins.map(b => b.name),
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: 0 },
      },
      yAxis: { ...axis('出动频次'), minInterval: 1 },
      series: [{
        name: '出动频次',
        type: 'bar',
        barMaxWidth: 32,
        itemStyle: { color: '#20c9b4', borderRadius: [3, 3, 0, 0] },
        data: bins.map(b => b.value),
      }],
    }
  }

  function routeSituationMap(dataset, options = {}) {
    const option = base()
    const {
      altitudeMode = false,
      showRawTracks = true,
      selectedControlId = '',
      controlCategory = 'all',
      featureFilter = '',
      visibleAreaIds = new Set(dataset.relatedAreas.map(a => a.id)),
      visibleAirportIds = new Set(dataset.relatedAirports.map(a => a.airport.id)),
    } = options
    const pts = dataset.points
    const activeAreas = dataset.relatedAreas.filter(a => visibleAreaIds.has(a.id))
    const activeAirports = dataset.relatedAirports.filter(a => visibleAirportIds.has(a.airport.id))

    const allCoords = [
      ...pts.map(p => [p.lon, p.lat]),
      ...activeAreas.flatMap(a => a.vertices),
      ...activeAirports.map(a => [a.airport.lon, a.airport.lat]),
    ]
    const boundingCoords = safeGeoBounds(allCoords, [[-9.2, 30.5], [-5.5, 34.4]], 0.28)

    const rawLines = showRawTracks
      ? dataset.memberTracks.map(m => ({
        name: `${m.id} · ${m.targetName}`,
        coords: m.coords,
        lineStyle: { color: '#7db7f2', width: 1.3, opacity: 0.26 },
        detail: `成员航迹 · ${m.model}\n平均横偏：${m.meanDev} m`,
      }))
      : []

    let centerlineLines = []
    if (pts.length > 1) {
      if (altitudeMode) {
        for (let i = 1; i < pts.length; i++) {
          const midH = (pts[i - 1].height + pts[i].height) / 2
          centerlineLines.push({
            name: `融合航段 #${i}→#${i + 1}`,
            coords: [[pts[i - 1].lon, pts[i - 1].lat], [pts[i].lon, pts[i].lat]],
            lineStyle: { color: altitudeRampColor(midH, dataset.minHeight, dataset.maxHeight), width: 4.2, opacity: 0.96 },
            detail: `点位 #${i}–#${i + 1}\n平均高度：${Math.round(midH)} m\n航速：${pts[i].speedKmh} km/h`,
          })
        }
      } else {
        centerlineLines = [{
          name: `${dataset.route.name}（50 点融合中心线）`,
          coords: pts.map(p => [p.lon, p.lat]),
          lineStyle: { color: '#ff5d6c', width: 3.6, opacity: 0.96, shadowColor: '#ff5d6c55', shadowBlur: 8 },
          detail: `${dataset.category} · 融合 ${dataset.rows.length} 条航迹\n平均横偏 ${dataset.avgDeviationM} m · P95 ${dataset.p95DeviationM} m`,
        }]
      }
    }

    const activeFeatures = featureFilter ? dataset.features.filter(f => f.type === featureFilter) : []
    const featureLines = activeFeatures.map(f => ({
      name: f.name,
      coords: f.coords,
      lineStyle: { color: f.color, width: 6.5, opacity: 0.98, shadowColor: `${f.color}99`, shadowBlur: 10 },
      detail: `航迹特征：${f.name}（点 #${f.startIdx}–#${f.endIdx}）\n${f.detail}`,
    }))

    const shownControls = dataset.controlPoints.filter(c => controlCategory === 'all' || c.category === controlCategory)
    const labelPlacement = {
      'cp-enter': { position: 'top', distance: 12, offset: [-16, -4] },
      'cp-radar-on': { position: 'left', distance: 12, offset: [-4, 0] },
      'cp-turn': { position: 'bottom', distance: 14, offset: [-36, 6] },
      'cp-exit': { position: 'right', distance: 14, offset: [10, -14] },
      'cp-radar-off': { position: 'right', distance: 14, offset: [14, 16] },
    }
    const controlMarkers = shownControls.map((c, idx) => {
      const isSelected = selectedControlId && c.id === selectedControlId
      const isSystem = c.category === '任务系统控制点'
      const color = isSystem ? '#20c9b4' : '#e8bb51'
      const place = labelPlacement[c.id] || { position: idx % 2 === 0 ? 'right' : 'left', distance: 10, offset: [0, 0] }
      return {
        name: c.name,
        controlId: c.id,
        value: [c.point.lon, c.point.lat],
        symbolSize: isSelected ? 17 : 12,
        itemStyle: { color, borderColor: '#ffffff', borderWidth: isSelected ? 2.5 : 1.5, shadowColor: `${color}88`, shadowBlur: isSelected ? 12 : 4 },
        label: { show: true, formatter: '{b}', position: place.position, distance: place.distance, offset: place.offset, color: '#edf6ff', fontSize: 14, backgroundColor: '#091829e6', borderColor: color, borderWidth: 1, borderRadius: 4, padding: [2, 6] },
        detail: `${c.category} · 点位 #${c.pointIndex}\n高度 ${c.point.height} m · 航速 ${c.point.speedKmh} km/h\n依据：${c.basis}`,
      }
    })

    const airportPins = activeAirports.map(item => ({
      name: item.airport.name,
      value: [item.airport.lon, item.airport.lat],
      entityId: item.airport.id,
      symbolSize: 12,
      itemStyle: { color: '#64b8ff', borderColor: '#081525', borderWidth: 1.5 },
      detail: `关联机场 · 确认起降 ${item.count} 架次（点击进入档案）`,
    }))

    return {
      ...option,
      animation: false,
      legend: { show: false },
      tooltip: {
        ...option.tooltip,
        trigger: 'item',
        confine: true,
        formatter: p => p.data?.detail ? `${p.name}\n${p.data.detail}` : p.name || p.seriesName,
      },
      geo: baseGeoConfig(boundingCoords),
      series: [
        {
          id: 'rt-areas',
          name: '关联任务区域',
          type: 'custom',
          coordinateSystem: 'geo',
          z: 1,
          data: activeAreas.map(a => ({ name: a.name, entityId: a.id, value: [a.lon, a.lat], detail: `关联任务区域 · ${a.category}` })),
          renderItem({ dataIndex }, api) {
            const area = activeAreas[dataIndex]
            if (!area) return null
            return {
              type: 'polygon',
              shape: { points: area.vertices.map(v => api.coord(v)) },
              style: { fill: 'rgba(232, 187, 81, 0.16)', stroke: '#e8bb51', lineWidth: 2, lineDash: [5, 3] },
            }
          },
        },
        { id: 'rt-raw', name: '原始成员航迹', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 2, data: rawLines },
        { id: 'rt-centerline', name: '融合主航线', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 3, data: centerlineLines },
        { id: 'rt-features', name: '航迹特征高亮', type: 'lines', coordinateSystem: 'geo', polyline: true, z: 4, data: featureLines },
        {
          id: 'rt-airports',
          name: '关联机场',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'circle',
          z: 5,
          cursor: 'pointer',
          label: { show: true, formatter: '{b}', position: 'bottom', distance: 5, color: text, fontSize: 14, textBorderColor: '#081525', textBorderWidth: 3 },
          labelLayout: { moveOverlap: 'shiftY' },
          data: airportPins,
        },
        {
          id: 'rt-controls',
          name: '控制点',
          type: 'scatter',
          coordinateSystem: 'geo',
          symbol: 'circle',
          z: 6,
          data: controlMarkers,
        },
      ],
    }
  }

  function routeProfileDualChart(dataset) {
    const pts = dataset.points
    if (!pts.length) return empty('当前窗口暂无融合航线剖面样本')
    const option = base()
    const xData = pts.map(p => p.index)
    const xAxisConfig = {
      type: 'category',
      boundaryGap: false,
      data: xData,
      name: '融合采样点（1–50）',
      nameLocation: 'middle',
      nameGap: 26,
      nameTextStyle: { color: muted, fontSize: 14 },
      axisLabel: { color: muted, fontSize: 14 },
      axisLine: { lineStyle: { color: line } },
      axisTick: { show: false },
    }
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 22, top: 62, bottom: 38, containLabel: true },
      legend: { ...option.legend, top: 4, left: 'center', right: 'auto' },
      xAxis: xAxisConfig,
      yAxis: [{ ...axis('航速（km/h）'), nameGap: 14 }, { ...axis('高度（m）'), nameGap: 14, splitLine: { show: false } }],
      series: [
        { name: '航速（km/h）', type: 'line', smooth: 0.25, showSymbol: false, lineStyle: { color: '#64b8ff', width: 2.2 }, itemStyle: { color: '#64b8ff' }, areaStyle: { color: 'rgba(100, 184, 255, 0.15)' }, data: pts.map(p => p.speedKmh) },
        { name: '高度（m）', type: 'line', yAxisIndex: 1, smooth: 0.25, showSymbol: false, lineStyle: { color: '#20c9b4', width: 2.2 }, itemStyle: { color: '#20c9b4' }, areaStyle: { color: 'rgba(32, 201, 180, 0.10)' }, data: pts.map(p => p.height) },
      ],
    }
  }

  function routeUsageChart(dataset, granularity = 'hour') {
    const src = dataset.usage[granularity] || dataset.usage.hour
    if (!src.labels.length || src.a.every(v => v === 0)) return empty('当前窗口暂无航线启用记录')
    const option = base()
    const isHour = granularity === 'hour'
    return {
      ...option,
      animation: false,
      grid: { left: 16, right: 16, top: 32, bottom: 20, containLabel: true },
      tooltip: { ...option.tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { show: false },
      xAxis: {
        type: 'category',
        data: src.labels,
        axisLine: { lineStyle: { color: line } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 14, interval: isHour ? 1 : 'auto', hideOverlap: true },
      },
      yAxis: { ...axis('启用架次'), minInterval: 1 },
      series: [{
        name: '航线启用架次',
        type: 'bar',
        barMaxWidth: 20,
        itemStyle: { color: '#64b8ff', borderRadius: [3, 3, 0, 0] },
        data: src.a,
      }],
    }
  }

  global.KnowledgeArchiveCharts = { base, empty, trend, donut, bars, dual, status, graph, geo, profileTimeline, profileShare, profileFrequency, profileMotion, profileMap, profileTrackLayers, profileFlightLayers, profileTrackTimeline, profileTaskAreas, communicationSignal, aircraftRoutes, aircraftHistory, aircraftTrackMap, aircraftTrackHeading, aircraftTimeHeatmap, aircraftAirportCompare, aircraftRouteDonut, aircraftCallsignBars, aircraftDurationHistogram, radarMapState, radarTrackMap, radarParamChart, commMapState, commTrackMap, commSignalTimeline, commNetTopologyState, commNetTopology, commNetPhysicalTopologyState, commNetPhysicalTopology, fusedInterpolatePoint, fusedMapState, fusedTrackMap, fusedAirportsMap, fusedAirportBars, fusedActivityHourly, fusedActivityDaily, fusedActivityPeriods, fusedActivityDuration, airportSituationMap, airportTideChart, areaSituationMap, areaSpatialHeatmap, areaEnterLeaveChart, areaIntensityTrendChart, areaTimeDistChart, areaWeekdayHourHeatmap, areaTimeIntensityTrendChart, areaStayDurationChart, routeSituationMap, routeProfileDualChart, routeUsageChart, colors }
})(globalThis)
