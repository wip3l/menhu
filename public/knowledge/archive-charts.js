(function (global) {
  'use strict'
  const colors = ['#64b8ff', '#20c9b4', '#e8bb51', '#a99aff', '#ef8790', '#76b7b2']
  const text = '#c5d4e4', muted = '#8b9cb0', line = '#243b57'
  const base = () => ({ animationDuration: 300, color: colors, backgroundColor: 'transparent', textStyle: { color: text, fontFamily: 'Microsoft YaHei, sans-serif', fontSize: 11 }, tooltip: { trigger: 'axis', renderMode: 'richText', backgroundColor: '#081525', borderColor: line, textStyle: { color: text } }, grid: { left: 16, right: 20, top: 44, bottom: 18, containLabel: true }, legend: { top: 4, right: 8, textStyle: { color: muted, fontSize: 11 }, itemWidth: 13, itemHeight: 8 }, aria: { enabled: true } })
  const axis = name => ({ type: 'value', name, nameTextStyle: { color: muted, fontSize: 10 }, axisLabel: { color: muted }, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: line, type: 'dashed' } } })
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
    const result = { ...base(), grid: { left: 12, right: 56, top: 28, bottom: 18, containLabel: true }, tooltip: { ...base().tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } }, series: [{ type: 'bar', barMaxWidth: 18, data: data.map(d => d.value), label: { show: true, position: horizontal ? 'right' : 'top', color: text, fontSize: 10 }, itemStyle: { borderRadius: horizontal ? [0, 2, 2, 0] : [2, 2, 0, 0] } }] }
    const category = { type: 'category', data: data.map(d => d.name), inverse: horizontal, axisLabel: { color: muted, width: 110, overflow: 'truncate' }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }
    result.xAxis = horizontal ? axis(unit) : category
    result.yAxis = horizontal ? category : axis(unit)
    return result
  }
  function dual(points) {
    if (!points.length) return empty('当前范围暂无可用轨迹')
    return { ...base(), grid: { left: 16, right: 20, top: 46, bottom: 24, containLabel: true }, xAxis: { type: 'category', boundaryGap: false, data: points.map(p => p.index), name: '采样点', axisLabel: { color: muted }, axisLine: { lineStyle: { color: line } }, axisTick: { show: false } }, yAxis: [axis('航速（kt）'), { ...axis('高度（m）'), splitLine: { show: false } }], series: [{ type: 'line', name: '航速（kt）', data: points.map(p => p.speed), showSymbol: false, smooth: .25, lineStyle: { width: 2 } }, { type: 'line', name: '高度（m）', yAxisIndex: 1, data: points.map(p => p.height), showSymbol: false, smooth: .25, lineStyle: { width: 2 } }] }
  }
  const stateColors = { full: '#20c9b4', partial: '#e8bb51', none: '#344864', active: '#20c9b4', idle: '#e8bb51', silent: '#344864', complete: '#20c9b4', missing: '#344864', continuous: '#20c9b4', broken: '#e8bb51', lost: '#344864' }
  function status(rows, levels) {
    if (!rows.length) return empty()
    return { ...base(), grid: { left: 8, right: 8, top: 30, bottom: 20 }, tooltip: { ...base().tooltip, trigger: 'item', formatter: p => `${p.data && p.data.date ? p.data.date : p.name} · ${p.seriesName}` }, legend: { ...base().legend, data: levels.map(l => l.label) }, xAxis: { type: 'category', data: rows.map(r => r.date.slice(5)), axisLabel: { color: muted, interval: 5 }, axisLine: { show: false }, axisTick: { show: false } }, yAxis: { show: false, max: 1 }, series: levels.map(l => ({ type: 'bar', name: l.label, stack: 'state', data: rows.map(r => r.level === l.id ? { value: 1, date: r.date } : 0), itemStyle: { color: stateColors[l.id] || '#344864', borderRadius: [2, 2, 0, 0] }, barCategoryGap: '10%' })) }
  }
  function graph(nodes, edges) {
    if (!nodes.length) return empty()
    const others = nodes.length - 1
    const data = nodes.map((n, i) => ({ ...n, name: n.name, category: n.category || 0, x: i ? 500 + Math.cos((i - 1) * 2 * Math.PI / Math.max(others, 1) - Math.PI / 2) * 230 : 500, y: i ? 270 + Math.sin((i - 1) * 2 * Math.PI / Math.max(others, 1) - Math.PI / 2) * 150 : 270, symbolSize: i ? 34 : 48, itemStyle: { color: i ? '#132e49' : '#194d73', borderWidth: 1.5, borderColor: colors[n.category || 0] } }))
    const categories = ['中心对象', '关联实体', '设备与事件', '通信与资料'].map(name => ({ name }))
    return { ...base(), legend: { show: false }, tooltip: { ...base().tooltip, trigger: 'item', formatter: item => item.dataType === 'edge' ? item.data.relation : item.name }, series: [{ type: 'graph', categories, layout: 'none', roam: true, draggable: true, data, links: edges.map(e => ({ ...e, label: { show: true, formatter: e.relation } })), label: { show: true, position: 'bottom', color: text, fontSize: 11, width: 130, overflow: 'break', lineHeight: 16 }, edgeSymbol: ['none', 'arrow'], edgeSymbolSize: [0, 7], lineStyle: { color: '#7890ac', curveness: .06 }, edgeLabel: { color: muted, fontSize: 10 }, emphasis: { focus: 'adjacency' } }] }
  }
  function geo(selected, layer, rows, points, data) {
    const selectedArea = selected.type === 'active_area' ? selected : data.entity(selected.areaId) || data.entity(rows.at(-1)?.areaId)
    const selectedRoute = selected.type === 'main_route' ? selected : data.entity(rows.at(-1)?.routeId)
    const geo = { map: 'knowledge-region', roam: true, zoom: selected.type === 'airport' ? 6 : 4.2, center: selected.type === 'airport' ? [selected.lon, selected.lat] : selectedArea ? [selectedArea.lon, selectedArea.lat] : [-7.4, 32.5], scaleLimit: { min: 1, max: 24 }, itemStyle: { areaColor: '#182e43', borderColor: '#42617b' }, emphasis: { label: { show: false }, itemStyle: { areaColor: '#24455f' } }, label: { show: false } }
    const relatedAirports = new Set(rows.flatMap(row => [row.origin, row.destination])); if (selected.type === 'airport') relatedAirports.add(selected.id)
    const series = [{ type: 'scatter', coordinateSystem: 'geo', name: '关联机场', symbol: 'pin', symbolSize: 30, itemStyle: { color: colors[0] }, label: { show: true, formatter: '{b}', position: 'bottom', color: text, fontSize: 10 }, data: data.airports.filter(a => relatedAirports.has(a.id)).map(a => ({ name: a.name, value: [a.lon, a.lat], entityId: a.id })) }]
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
    if (layer === 'controls' && selectedRoute) series.push({ type: 'scatter', coordinateSystem: 'geo', name: '控制点', symbolSize: 11, itemStyle: { color: colors[2] }, label: { show: true, formatter: '{b}', color: text, position: 'right', fontSize: 10 }, data: data.controls(selectedRoute, rows.at(-1)).map(c => ({ name: c.name, value: [c.point.lon, c.point.lat] })) })
    return { ...base(), legend: { show: false }, tooltip: { ...base().tooltip, trigger: 'item', formatter: p => p.name || p.seriesName }, geo, series, graphic: [{ type: 'text', left: 12, bottom: 12, style: { text: 'WGS84 · 地理边界底图 / 训练场景叠加', fill: muted, font: '10px Microsoft YaHei' } }] }
  }
  global.KnowledgeArchiveCharts = { base, empty, trend, donut, bars, dual, status, graph, geo, colors }
})(globalThis)
