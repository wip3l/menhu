export const ECHARTS_MIN_FONT_THEME_NAME = 'ew-min-font-14'

export const ECHARTS_MIN_FONT_THEME = {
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
  calendar: {
    dayLabel: { fontSize: 14 },
    monthLabel: { fontSize: 14 },
    yearLabel: { fontSize: 14 },
  },
  geo: { label: { fontSize: 14 } },
  bar: { label: { fontSize: 14 } },
  line: { label: { fontSize: 14 } },
  pie: { label: { fontSize: 14 } },
  scatter: { label: { fontSize: 14 } },
  graph: { label: { fontSize: 14 }, edgeLabel: { fontSize: 14 } },
}

export function ensureEChartsMinFontTheme(echartsLib) {
  if (echartsLib && typeof echartsLib.registerTheme === 'function') {
    echartsLib.registerTheme(ECHARTS_MIN_FONT_THEME_NAME, ECHARTS_MIN_FONT_THEME)
  }
  return ECHARTS_MIN_FONT_THEME_NAME
}
