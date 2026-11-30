import { reactive } from 'vue'

/** 图层面板共用的可见状态。 */
export const layerVisibilityState = reactive<Record<string, boolean>>({
  军用飞机: true,
  电子目标: true,
  雷达目标: true,
  通信目标: true,
  机场: true,
  通信网: false,
  港口: true,
  军事基地: true,
  区域事件: true,
  天气: false,
  洋流: false
})

export function isLayerVisible(name: string) {
  return layerVisibilityState[name] !== false
}

export function toggleLayerVisibility(name: string) {
  layerVisibilityState[name] = !isLayerVisible(name)
}
