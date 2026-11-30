// ECharts 深色主题通用配置
export const PALETTE = ['#64b8ff', '#17c7bb', '#7e5cf3', '#e6b01d', '#ef7777', '#aa87f5', '#35c3e6', '#9ae65c', '#f39c3d', '#9ba8b8']

export const TOOLTIP = {
  trigger: 'axis',
  backgroundColor: '#081525',
  borderColor: '#243b57',
  textStyle: { color: '#e2ecf5', fontSize: 12 },
}

export const TOOLTIP_ITEM = {
  ...TOOLTIP,
  trigger: 'item',
}

export const GRID = { left: 56, right: 24, top: 44, bottom: 34 }

export function legend(extra = {}) {
  return { top: 8, right: 8, textStyle: { color: '#8b9cb0', fontSize: 12 }, itemWidth: 14, itemHeight: 8, ...extra }
}

export function catAxis(data, extra = {}) {
  return {
    type: 'category',
    data,
    axisLine: { lineStyle: { color: '#243b57' } },
    axisTick: { show: false },
    axisLabel: { color: '#8b9cb0', fontSize: 12 },
    ...extra,
  }
}

export function valAxis(name = '', extra = {}) {
  return {
    type: 'value',
    name,
    nameTextStyle: { color: '#5a6b80', fontSize: 12 },
    axisLabel: { color: '#8b9cb0', fontSize: 12 },
    splitLine: { lineStyle: { color: '#16273d' } },
    ...extra,
  }
}

export function barSeries(name, data, color, extra = {}) {
  return { name, type: 'bar', data, itemStyle: { color, borderRadius: [2, 2, 0, 0] }, barMaxWidth: 24, ...extra }
}

export function lineSeries(name, data, color, extra = {}) {
  return {
    name,
    type: 'line',
    data,
    smooth: true,
    symbol: 'circle',
    symbolSize: 5,
    lineStyle: { color, width: 2 },
    itemStyle: { color },
    ...extra,
  }
}

// 热力图 visualMap(频度)
export function heatVisualMap(max, extra = {}) {
  return {
    min: 0,
    max,
    calculable: true,
    orient: 'horizontal',
    left: 'center',
    bottom: 0,
    itemHeight: 90,
    itemWidth: 10,
    textStyle: { color: '#8b9cb0', fontSize: 12 },
    inRange: { color: ['#1b2430', '#23344c', '#3a64a1', '#5298ff', '#9ecbff'] },
    ...extra,
  }
}
