export declare const ECHARTS_MIN_FONT_THEME_NAME: string
export declare const ECHARTS_MIN_FONT_THEME: Record<string, unknown>
export declare function ensureEChartsMinFontTheme(echartsLib: {
  registerTheme?: (themeName: string, theme: Record<string, unknown>) => void
}): string
