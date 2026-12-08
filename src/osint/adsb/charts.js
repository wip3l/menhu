import { formatClock } from './model.js'

const labelStyle = { color: '#9db3cc', fontSize: 12 }
const splitLine = { lineStyle: { color: '#233950', type: 'dashed' } }

export function countChart(labels, counts, name = '航迹样本') {
  return seriesChart(labels, [{ name, data: counts }])
}

export function seriesChart(labels, series, { baseline } = {}) {
  return {
    color: ['#55abf8', '#52d3bd', '#f6c273'],
    textStyle: { fontSize: 12 },
    legend: { show: series.length > 1, top: 4, textStyle: labelStyle },
    grid: { top: series.length > 1 ? 31 : 15, right: 14, bottom: 8, left: 12, containLabel: true },
    tooltip: { trigger: 'axis', valueFormatter: value => `${value} 条` },
    xAxis: { type: 'category', data: labels, axisLabel: { ...labelStyle, hideOverlap: true }, axisTick: { show: false } },
    yAxis: { type: 'value', minInterval: 1, axisLabel: labelStyle, splitLine },
    series: series.map(({ name, data }, index) => ({
      name, type: 'bar', data, barMaxWidth: 24, itemStyle: { borderRadius: [3, 3, 0, 0] },
      ...(index === 0 && baseline > 0 ? {
        markLine: {
          symbol: 'none', label: { show: false },
          lineStyle: { color: '#f6c273' }, data: [{ yAxis: baseline, name: '日均基线' }],
        },
      } : {}),
    })),
  }
}

export function rankingChart(rows, name = '航迹样本') {
  const entries = [...rows].reverse()
  return {
    color: ['#55abf8'],
    textStyle: { fontSize: 12 },
    grid: { top: 8, right: 26, bottom: 8, left: 12, containLabel: true },
    tooltip: { trigger: 'axis', valueFormatter: value => `${value} 条` },
    xAxis: { type: 'value', minInterval: 1, axisLabel: labelStyle, splitLine },
    yAxis: { type: 'category', data: entries.map(([label]) => label), axisLabel: { ...labelStyle, width: 120, overflow: 'truncate' } },
    series: [{ name, type: 'bar', data: entries.map(([, count]) => count), barMaxWidth: 18, label: { show: true, position: 'right', ...labelStyle } }],
  }
}

export function flightProfile(flight, minute) {
  const series = [
    { name: '高度', key: 'altitude', unit: '英尺', color: '#61b9ff' },
    { name: '地速', key: 'speed', unit: '节', color: '#52d3bd' },
  ]
  return {
    animation: false,
    textStyle: { fontSize: 12 },
    legend: { top: 0, textStyle: labelStyle },
    grid: { top: 46, left: 12, right: 12, bottom: 12, containLabel: true },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'time', min: flight.start * 60000, max: Math.max(flight.start + 1, flight.end) * 60000,
      axisLabel: { ...labelStyle, hideOverlap: true, formatter: value => formatClock(value / 60000) },
      axisPointer: { label: { formatter: ({ value }) => formatClock(value / 60000) } },
    },
    useUTC: true,
    yAxis: series.map(({ unit }, index) => ({ type: 'value', name: unit, axisLabel: labelStyle, nameTextStyle: labelStyle, splitLine: index === 0 ? splitLine : { show: false } })),
    series: series.map(({ name, key, unit, color }, index) => ({
      name, type: 'line', yAxisIndex: index, smooth: true, symbolSize: 5,
      data: flight.points.map(point => [point.minute * 60000, point[key]]),
      itemStyle: { color }, lineStyle: { width: 2 }, tooltip: { valueFormatter: value => `${Number(value).toLocaleString('zh-CN')} ${unit}` },
      ...(index === 0 && Number.isFinite(minute) ? {
        markLine: { symbol: 'none', label: { show: false }, lineStyle: { color: '#f6c273' }, data: [{ xAxis: minute * 60000 }] },
      } : {}),
    })),
  }
}
