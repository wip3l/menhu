// 图表 / 地图统一色板
// ---------------------------------------------------------------------------
// 与 Intelligence-production 原型同一套 ECharts 深色主题口径:
// 底图(蒙版)用 --custom-bg-color 系列,主色为 #64b8ff,强调色为 #e6b01d,
// 类别色依次为 蓝 / 青 / 紫 / 黄 / 红 / 浅紫 / 天蓝 / 黄绿 / 橙 / 灰蓝。
// 所有页面从这里取色,避免同一语义在不同页面出现两种颜色。
export const PALETTE = [
  '#64b8ff',
  '#17c7bb',
  '#7e5cf3',
  '#e6b01d',
  '#ef7777',
  '#aa87f5',
  '#35c3e6',
  '#9ae65c',
  '#f39c3d',
  '#9ba8b8',
]

// 业务语义色(与主题变量同值,便于在 ECharts option 里直接用字面量)
export const COLORS = {
  primary: '#64b8ff',
  accent: '#e6b01d',
  cyan: '#17c7bb',
  purple: '#7e5cf3',
  red: '#ef7777',
  orange: '#f39c3d',
  gray: '#9ba8b8',
  text: '#8b9cb0',
  textDim: '#5a6b80',
  line: '#243b57',
  splitLine: '#16273d',
  tooltipBg: '#081525',
  tooltipBorder: '#243b57',
  tooltipText: '#e2ecf5',
  mapBg: '#151e2b',
}

// ECharts 提示框(深色底 + 亮边框,与参考系统一致)
export const TOOLTIP = {
  trigger: 'axis',
  backgroundColor: COLORS.tooltipBg,
  borderColor: COLORS.tooltipBorder,
  textStyle: { color: COLORS.tooltipText, fontSize: 12 },
}

export const TOOLTIP_ITEM = { ...TOOLTIP, trigger: 'item' }

// 轴与图例的公共样式(读 CSS 变量会拿到改版后的深藏蓝底,这里给等价的静态值)
export const AXIS_LABEL = { color: COLORS.text, fontSize: 12 }
export const SPLIT_LINE = { lineStyle: { color: COLORS.splitLine } }
export const AXIS_LINE = { lineStyle: { color: COLORS.line } }
export const LEGEND = { textStyle: { color: COLORS.text, fontSize: 12 }, itemWidth: 14, itemHeight: 8 }

// 类别轴 / 数值轴
export const catAxis = (data, extra = {}) => ({
  type: 'category',
  data,
  axisLine: AXIS_LINE,
  axisTick: { show: false },
  axisLabel: AXIS_LABEL,
  ...extra,
})

export const valAxis = (name = '', extra = {}) => ({
  type: 'value',
  name,
  nameTextStyle: { color: COLORS.textDim, fontSize: 12 },
  axisLabel: AXIS_LABEL,
  splitLine: SPLIT_LINE,
  ...extra,
})

// 横向条形图(异常类型分布等)的柱体样式
export const barStyle = (color) => ({
  color,
  borderRadius: [0, 2, 2, 0],
})

export const barStyleVertical = (color) => ({
  color,
  borderRadius: [2, 2, 0, 0],
})
