import type { EChartsCoreOption } from 'echarts/core'

export const reportColors = ['#2264ad', '#279995', '#7864b1', '#b88837', '#c85a68', '#5086a6']
export type ReportChart = { title: string; caption: string; option: EChartsCoreOption; empty?: boolean }
const text = { color: '#4c6076', fontSize: 12, fontFamily: 'Microsoft YaHei, sans-serif' }
const grid = { left: 48, right: 22, top: 24, bottom: 34, containLabel: true }
const axis = { axisLabel: text, axisLine: { lineStyle: { color: '#b7c7d8' } }, axisTick: { show: false }, splitLine: { lineStyle: { color: '#e6edf5' } } }
const base = { animation: false, backgroundColor: '#ffffff', color: reportColors, textStyle: text, tooltip: { show: false } }

export function reportBars(title: string, caption: string, labels: string[], values: number[], unit = '次', horizontal = false): ReportChart {
  const category = { ...axis, type: 'category', data: labels, axisLabel: { ...text, width: horizontal ? 85 : 70, overflow: 'truncate', interval: 'auto' } }
  const value = { ...axis, type: 'value', name: unit, nameTextStyle: text, minInterval: unit === '次' || unit === '个' ? 1 : undefined }
  return { title, caption, empty: !labels.length, option: { ...base, grid, xAxis: horizontal ? value : category, yAxis: horizontal ? { ...category, inverse: true } : value, series: [{ type: 'bar', data: values.map(v => +v.toFixed(2)), barMaxWidth: 18, itemStyle: { color: reportColors[0], borderRadius: horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0] } }] } }
}

export function reportLines(title: string, caption: string, labels: string[], lines: { name: string; values: (number | null)[] }[], unit: string): ReportChart {
  return { title, caption, empty: !labels.length, option: { ...base, grid: { ...grid, top: lines.length > 1 ? 40 : 24 }, legend: { show: lines.length > 1, top: 0, textStyle: text }, xAxis: { ...axis, type: 'category', data: labels, boundaryGap: false }, yAxis: { ...axis, type: 'value', name: unit, nameTextStyle: text, scale: true }, series: lines.map(line => ({ type: 'line', name: line.name, data: line.values.map(v => v === null ? null : +v.toFixed(2)), smooth: false, connectNulls: false, showSymbol: labels.length < 15, symbolSize: 4, lineStyle: { width: 2 } })) } }
}

export function reportDonut(title: string, caption: string, data: { name: string; value: number }[]): ReportChart {
  return { title, caption, empty: !data.length || !data.some(d => d.value > 0), option: { ...base, legend: { orient: 'vertical', right: 8, top: 'middle', textStyle: text, itemWidth: 10, itemHeight: 10, formatter: (name: string) => name.length > 9 ? `${name.slice(0, 8)}…` : name }, series: [{ type: 'pie', center: ['31%', '50%'], radius: ['43%', '70%'], avoidLabelOverlap: true, label: { show: false }, itemStyle: { borderColor: '#fff', borderWidth: 2 }, data: data.map(d => ({ ...d, value: +d.value.toFixed(2) })) }] } }
}

export function reportScatter(title: string, caption: string, points: number[][], xName: string, yName: string): ReportChart {
  return { title, caption, empty: !points.length, option: { ...base, grid: { ...grid, right: 42, bottom: 42 }, xAxis: { ...axis, type: 'value', name: xName, nameLocation: 'middle', nameGap: 27, nameTextStyle: text, scale: true }, yAxis: { ...axis, type: 'value', name: yName, nameTextStyle: text, scale: true }, series: [{ type: 'scatter', data: points, symbolSize: 5, itemStyle: { color: reportColors[1], opacity: .55 } }] } }
}

export function reportRegionHeat(cells: { center: [number, number]; value: number }[], metricName: string, unit: string, size: number): ReportChart {
  return {
    title: `区域热力分布 · ${metricName}`, caption: `${size}千米空间单元；频次与目标数去重统计，停留按连续航段分配。`, empty: !cells.length,
    option: { ...base, grid: { ...grid, right: 38, bottom: 42 }, xAxis: { ...axis, type: 'value', name: '经度（度）', nameLocation: 'middle', nameGap: 27, nameTextStyle: text, scale: true }, yAxis: { ...axis, type: 'value', name: '纬度（度）', nameTextStyle: text, scale: true },
      visualMap: { show: true, type: 'continuous', min: 0, max: Math.max(1,...cells.map(cell => cell.value)), dimension: 2, right: 0, top: 'middle', itemHeight: 65, itemWidth: 8, text: [unit, ''], textStyle: text, precision: unit === '分钟' ? 1 : 0, inRange: { color: ['#2868b5','#2bacc2','#55cf9f','#e8cf66','#ec647a'] } },
      series: [{ type: 'scatter', data: cells.map(cell => [...cell.center,cell.value]), symbolSize: 9, itemStyle: { opacity: .85 } }] }
  }
}

export function reportGraph(members: string[], pairs: { members: string[]; count: number }[]): ReportChart {
  // 固定圆形布局便于预览和导出保持一致；连线仅表示同网共现。
  return { title: '同网成员共现关系', caption: '无向连线表示同条源记录中的共现，不代表直接通信链路。', empty: !members.length, option: { ...base, series: [{ type: 'graph', layout: 'none', roam: false, symbolSize: 25, label: { show: true, position: 'right', ...text }, data: members.map((name, i) => ({ name, x: 100 + 75 * Math.cos(i / members.length * Math.PI * 2), y: 100 + 65 * Math.sin(i / members.length * Math.PI * 2) })), links: pairs.map(pair => ({ source: pair.members[0], target: pair.members[1], lineStyle: { width: Math.min(4, 1 + Math.log1p(pair.count) / 2) } })), lineStyle: { color: '#8ba7c3', opacity: .6, curveness: .12 }, emphasis: { disabled: true } }] } }
}
