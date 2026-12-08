import { formatClock, weekdays } from './model.js'
import { hourLabels } from './analysis.js'

const axisLabel = { color: '#9db3cc', fontSize: 11.5 }
const splitLine = { lineStyle: { color: 'rgba(73, 139, 222, 0.16)', type: 'dashed' } }
const tooltipStyle = {
  backgroundColor: 'rgba(8, 21, 37, 0.96)',
  borderColor: 'rgba(102, 183, 255, 0.45)',
  textStyle: { color: '#f2f7ff', fontSize: 12 },
}

// 周内 7 天军民活动节律堆叠柱状图 + 日均基线
export function weeklyRhythmChart(weeklyRhythm, selectedDays, baseline) {
  const selectedSet = new Set(selectedDays)
  return {
    color: ['#3898f5', '#f59e0b'],
    animationDuration: 320,
    textStyle: { fontSize: 12 },
    legend: { top: 2, right: 6, textStyle: axisLabel, itemWidth: 11, itemHeight: 8 },
    grid: { top: 32, right: 14, bottom: 8, left: 10, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      ...tooltipStyle,
      formatter(params) {
        const idx = params[0]?.dataIndex ?? 0
        const row = weeklyRhythm[idx]
        if (!row) return ''
        const total = row.civ + row.mil
        const diff = baseline > 0 ? Math.round(((total - baseline) / baseline) * 100) : 0
        const diffStr = diff >= 0 ? `+${diff}%` : `${diff}%`
        return [
          `<strong>${weekdays[idx]}</strong>（点击柱体单选/取消）`,
          `合计：<strong>${total}</strong> 架次（较周均 ${diffStr}）`,
          `民航商业：${row.civ} 架次 · 军用及特种：${row.mil} 架次`,
        ].join('<br/>')
      },
    },
    xAxis: {
      type: 'category',
      data: weekdays,
      axisLabel: {
        ...axisLabel,
        formatter: (value, index) => (index >= 5 ? `{wknd|${value}}` : value),
        rich: { wknd: { color: '#f6c273', fontSize: 11.5, fontWeight: 600 } },
      },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#243c59' } },
    },
    yAxis: { type: 'value', minInterval: 1, axisLabel, splitLine },
    series: [
      {
        name: '民航商业',
        type: 'bar',
        stack: 'total',
        barMaxWidth: 26,
        itemStyle: { color: '#3898f5' },
        data: weeklyRhythm.map(row => ({
          value: row.civ,
          itemStyle: {
            color: '#3898f5',
            opacity: selectedSet.has(row.day) ? 1 : 0.28,
            borderRadius: row.mil === 0 ? [3, 3, 0, 0] : [0, 0, 0, 0],
          },
        })),
        ...(baseline > 0
          ? {
              markLine: {
                symbol: 'none',
                silent: true,
                lineStyle: { color: '#66b7ff', type: 'dashed', width: 1.2 },
                label: {
                  show: true,
                  position: 'insideEndTop',
                  formatter: `周日均基线 ${baseline.toFixed(0)}`,
                  color: '#8fd0ff',
                  fontSize: 11,
                  backgroundColor: 'rgba(8, 21, 37, 0.85)',
                  padding: [2, 5],
                  borderRadius: 2,
                },
                data: [{ yAxis: baseline }],
              },
            }
          : {}),
      },
      {
        name: '军用及特种',
        type: 'bar',
        stack: 'total',
        barMaxWidth: 26,
        itemStyle: { color: '#f59e0b' },
        data: weeklyRhythm.map(row => ({
          value: row.mil,
          itemStyle: {
            color: '#f59e0b',
            opacity: selectedSet.has(row.day) ? 1 : 0.28,
            borderRadius: [3, 3, 0, 0],
          },
        })),
      },
    ],
  }
}

// 电磁干扰 / 信号盲区 24h 时段分布柱状图
export function ewHourlyChart(activeHours, isJamming) {
  return {
    animationDuration: 260,
    grid: { top: 14, right: 10, bottom: 6, left: 6, containLabel: true },
    tooltip: {
      trigger: 'axis',
      ...tooltipStyle,
      formatter: params => {
        const p = params[0]
        return `${p.name} UTC · ${isJamming ? '定位异常观测' : '过境边界记录'} <strong>${p.value}</strong> 架次`
      },
    },
    xAxis: {
      type: 'category',
      data: hourLabels,
      axisLabel: { ...axisLabel, interval: 3, fontSize: 10.5 },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#243c59' } },
    },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { ...axisLabel, fontSize: 10.5 }, splitLine },
    series: [
      {
        type: 'bar',
        barMaxWidth: 14,
        data: activeHours,
        itemStyle: {
          color: isJamming ? '#ef4444' : '#64748b',
          borderRadius: [2, 2, 0, 0],
        },
      },
    ],
  }
}

// 机场日内进离港波次双柱图 (UTC 00-23h)
export function airportHourlyChart(hourlyDep, hourlyArr) {
  return {
    animationDuration: 280,
    legend: { top: 2, right: 8, textStyle: axisLabel, itemWidth: 10, itemHeight: 8 },
    grid: { top: 30, right: 10, bottom: 6, left: 8, containLabel: true },
    tooltip: { trigger: 'axis', ...tooltipStyle },
    xAxis: {
      type: 'category',
      data: hourLabels,
      axisLabel: { ...axisLabel, interval: 2, fontSize: 10.5 },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#243c59' } },
    },
    yAxis: { type: 'value', minInterval: 1, axisLabel, splitLine },
    series: [
      {
        name: '离港起飞',
        type: 'bar',
        barGap: '15%',
        barMaxWidth: 10,
        data: hourlyDep,
        itemStyle: { color: '#55abf8', borderRadius: [2, 2, 0, 0] },
      },
      {
        name: '进港降落',
        type: 'bar',
        barMaxWidth: 10,
        data: hourlyArr,
        itemStyle: { color: '#17c7bb', borderRadius: [2, 2, 0, 0] },
      },
    ],
  }
}

// 单架次高度-地速联合剖面（支持联动地图回放游标）
export function flightProfileChart(flight, currentMinute, tzOffset = 0) {
  return {
    color: ['#55abf8', '#17c7bb'],
    animation: false,
    textStyle: { fontSize: 12 },
    legend: { top: 0, left: 'center', textStyle: axisLabel, itemWidth: 14, itemHeight: 8 },
    grid: { top: 52, left: 16, right: 16, bottom: 14, containLabel: true },
    tooltip: {
      trigger: 'axis',
      ...tooltipStyle,
      formatter(params) {
        const ts = params[0]?.value?.[0]
        const clock = Number.isFinite(ts) ? formatClock(ts / 60000, tzOffset) : '--'
        const lines = [`<strong>${clock}</strong>`]
        for (const p of params) {
          const unit = p.seriesIndex === 0 ? 'ft' : 'kt'
          lines.push(`${p.marker}${p.seriesName}：<strong>${Number(p.value[1]).toLocaleString('zh-CN')} ${unit}</strong>`)
        }
        return lines.join('<br/>')
      },
    },
    xAxis: {
      type: 'time',
      min: flight.start * 60000,
      max: Math.max(flight.start + 1, flight.end) * 60000,
      axisLabel: {
        ...axisLabel,
        hideOverlap: true,
        formatter: value => formatClock(value / 60000, tzOffset),
      },
      axisLine: { lineStyle: { color: '#243c59' } },
    },
    useUTC: true,
    yAxis: [
      {
        type: 'value',
        name: '高度 (ft)',
        nameTextStyle: axisLabel,
        axisLabel: { ...axisLabel, formatter: v => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v) },
        splitLine,
      },
      {
        type: 'value',
        name: '地速 (kt)',
        nameTextStyle: axisLabel,
        axisLabel,
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '气压高度',
        type: 'line',
        yAxisIndex: 0,
        smooth: true,
        symbolSize: 5,
        data: flight.points.map(p => [p.minute * 60000, p.altitude]),
        itemStyle: { color: '#55abf8' },
        lineStyle: { width: 2.2 },
        areaStyle: { color: 'rgba(85, 171, 248, 0.12)' },
        ...(Number.isFinite(currentMinute)
          ? {
              markLine: {
                symbol: 'none',
                silent: true,
                label: { show: false },
                lineStyle: { color: '#f6c273', width: 1.5, type: 'dashed' },
                data: [{ xAxis: currentMinute * 60000 }],
              },
            }
          : {}),
      },
      {
        name: '地速',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        symbolSize: 4,
        data: flight.points.map(p => [p.minute * 60000, p.speed]),
        itemStyle: { color: '#17c7bb' },
        lineStyle: { width: 1.8, type: 'dashed' },
      },
    ],
  }
}
