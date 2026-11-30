export type RecognitionTargetType = '军用飞机' | '军舰'
export type RecognitionStatus = '空闲' | '框选中' | '待识别' | '识别中' | '已完成' | '识别失败' | '已取消'
export type RecognitionPhase = '等待框选' | '准备影像' | '处理影像' | '智能识别' | '校验结果' | '加载标注' | '识别完成' | '识别失败' | '已取消'

export interface RecognitionBounds {
  west: number
  south: number
  east: number
  north: number
}

export interface RecognitionDetection {
  id: string
  targetId: string
  type: RecognitionTargetType
  name: string
  model: string
  confidence: number
  bbox: [number, number, number, number]
  bounds: RecognitionBounds
  longitude: number
  latitude: number
}

export interface RecognitionImageCard {
  id: string
  imageUrl: string
  country: string
  region: string
  capturedAt: string
  bounds: RecognitionBounds
  zoom: number
  width: number
  height: number
  tileCount: number
  detections: RecognitionDetection[]
  source: '大模型识别'
}

export interface MultimodalDetectionResult {
  country?: string
  region?: string
  targets: Array<{
    type: RecognitionTargetType
    name?: string
    model?: string
    confidence?: number
    bbox: [number, number, number, number]
  }>
}
