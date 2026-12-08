import { reactive } from 'vue'
import { activityState } from './activityAnalysisStore'

export type MapToolName =
  | '威胁研判'
  | '我方防务'
  | '图层'
  | '电子围栏'
  | '智能助手'
  | '事件告警'
  | '关注'
  | '目标识别'
  | '标绘'
  | '地图'
  | '绘制'
  | '测量'
  | '快照'
export type DrawToolName = '多边形' | '套索' | '矩形' | '圆' | '直线' | '点' | '清除'
export type MeasureToolName = '空间距离' | '空间面积' | '三角测量' | '清除'

const state = reactive({
  activeTool: '威胁研判' as MapToolName | null,
  annotationMode: '区域',
  mapType: '卫星地图',
  mapDimension: '2维地图',
  heatmapEnabled: false,
  selectedDrawTool: null as DrawToolName | null,
  drawToolToken: 0,
  clearDrawToken: 0,
  selectedMeasureTool: null as MeasureToolName | null,
  measureToolToken: 0,
  clearMeasureToken: 0,
})

export function selectMapTool(tool: MapToolName) {
  if (tool !== '智能助手') activityState.summaryOpen = false
  state.activeTool = state.activeTool === tool ? null : tool
}

export function closeMapTool() {
  state.activeTool = null
}

export function activateDrawTool(tool: DrawToolName) {
  if (tool === '清除') {
    state.selectedDrawTool = null
    state.clearDrawToken += 1
    return
  }
  state.selectedDrawTool = tool
  state.drawToolToken += 1
}

export function activateMeasureTool(tool: MeasureToolName) {
  if (tool === '清除') {
    state.selectedMeasureTool = null
    state.clearMeasureToken += 1
    return
  }
  state.selectedMeasureTool = tool
  state.measureToolToken += 1
}

export { state as mapToolState }
