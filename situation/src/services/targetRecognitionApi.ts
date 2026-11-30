import { multimodalConfig } from '../config/multimodal'
import type { MultimodalDetectionResult, RecognitionTargetType } from '../types/targetRecognition'

export interface RecognitionGeoContext {
  west: number
  south: number
  east: number
  north: number
  centerLongitude: number
  centerLatitude: number
  zoom: number
}

function normalizeType(value: string): RecognitionTargetType | null {
  if (value.includes('军用飞机') || value.includes('军机') || value.includes('战斗机') || value.includes('轰炸机') || value.includes('预警机') || value.includes('舰载机') || value.includes('军用直升机') || value.includes('军用运输机')) return '军用飞机'
  if (value.includes('军舰') || value.includes('战舰') || value.includes('舰船') || value.includes('驱逐舰') || value.includes('护卫舰') || value.includes('巡洋舰') || value.includes('潜艇')) return '军舰'
  return null
}

type BboxFormat = 'xywh' | 'xyxy'

function bboxNumbers(value: unknown): { numbers: number[]; format?: BboxFormat } | null {
  if (Array.isArray(value) && value.length === 4) return { numbers: value.map(Number) }
  if (!value || typeof value !== 'object') return null
  const box = value as Record<string, unknown>
  if (box.x !== undefined && box.y !== undefined && box.width !== undefined && box.height !== undefined) {
    return { numbers: [Number(box.x), Number(box.y), Number(box.width), Number(box.height)], format: 'xywh' }
  }
  if (box.left !== undefined && box.top !== undefined && box.right !== undefined && box.bottom !== undefined) {
    return { numbers: [Number(box.left), Number(box.top), Number(box.right), Number(box.bottom)], format: 'xyxy' }
  }
  return null
}

function normalizeBbox(value: unknown, defaultFormat: BboxFormat): [number, number, number, number] | null {
  const parsed = bboxNumbers(value)
  if (!parsed) return null
  const numbers = parsed.numbers
  if (numbers.some((item) => !Number.isFinite(item))) return null
  const [rawX, rawY, third, fourth] = numbers.map((item) => Math.max(0, Math.min(1, item)))
  const format = parsed.format ?? defaultFormat
  const x = rawX
  const y = rawY
  const width = format === 'xyxy' ? third - x : third
  const height = format === 'xyxy' ? fourth - y : fourth
  if (width <= 0 || height <= 0) return null
  const boundedWidth = Math.min(width, 1 - x)
  const boundedHeight = Math.min(height, 1 - y)
  return boundedWidth > 0 && boundedHeight > 0 ? [x, y, boundedWidth, boundedHeight] : null
}

function parseContent(content: unknown): MultimodalDetectionResult {
  const text = Array.isArray(content)
    ? content.map((item) => typeof item === 'string' ? item : typeof item?.text === 'string' ? item.text : '').join('')
    : String(content ?? '')
  const normalizedText = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const jsonStart = normalizedText.indexOf('{')
  const jsonEnd = normalizedText.lastIndexOf('}')
  const jsonText = jsonStart >= 0 && jsonEnd > jsonStart ? normalizedText.slice(jsonStart, jsonEnd + 1) : normalizedText
  if (!jsonText) throw new Error('模型未返回识别结果，请重试')
  let parsed: { country?: unknown; region?: unknown; targets?: Array<Record<string, unknown>> }
  try {
    parsed = JSON.parse(jsonText) as typeof parsed
  } catch {
    throw new Error('模型返回内容不是有效 JSON，请重试')
  }
  const rawTargets = Array.isArray(parsed.targets) ? parsed.targets : []
  const arrayBoxes = rawTargets.map((item) => bboxNumbers(item.bbox ?? item.box)).filter((item): item is { numbers: number[]; format?: BboxFormat } => Boolean(item && !item.format))
  const cornerVotes = arrayBoxes.filter(({ numbers }) => numbers[2] > numbers[0] && numbers[3] > numbers[1] && (numbers[0] + numbers[2] > 1 || numbers[1] + numbers[3] > 1)).length
  const defaultBboxFormat: BboxFormat = cornerVotes >= Math.max(1, Math.ceil(arrayBoxes.length / 2)) ? 'xyxy' : 'xywh'
  const targets = rawTargets.flatMap((item) => {
    const type = normalizeType(String(item.type ?? item.targetType ?? ''))
    const bbox = normalizeBbox(item.bbox ?? item.box, defaultBboxFormat)
    if (!type || !bbox) return []
    const confidence = Number(item.confidence ?? 0.66)
    return [{
      type,
      name: typeof item.name === 'string' ? item.name : undefined,
      model: typeof item.model === 'string' ? item.model : typeof item.class === 'string' ? item.class : undefined,
      confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0.66,
      bbox
    }]
  })
  return {
    country: typeof parsed.country === 'string' ? parsed.country : undefined,
    region: typeof parsed.region === 'string' ? parsed.region : undefined,
    targets
  }
}

class ModelHttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

function modelErrorDetail(body: string) {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: unknown; code?: unknown; type?: unknown } | string; message?: unknown }
    const error = typeof parsed.error === 'object' && parsed.error !== null ? parsed.error : null
    const message = error?.message ?? parsed.message ?? parsed.error
    const code = error?.code ?? error?.type
    const detail = typeof message === 'string' ? message : body
    return `${typeof code === 'string' && code ? `[${code}] ` : ''}${detail}`.trim().slice(0, 500)
  } catch {
    return body.trim().slice(0, 500)
  }
}

async function requestModel(path: string, body: object, signal: AbortSignal) {
  const response = await fetch(`${multimodalConfig.apiUrl}${path}`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (!response.ok) {
    const detail = modelErrorDetail(await response.text())
    throw new ModelHttpError(response.status, `HTTP ${response.status}${detail ? `：${detail}` : ''}`)
  }
  return response.json() as Promise<unknown>
}

function responseText(payload: unknown) {
  if (!payload || typeof payload !== 'object') return ''
  const data = payload as Record<string, unknown>
  if (typeof data.output_text === 'string' && data.output_text) return data.output_text
  if (Array.isArray(data.output)) {
    const text = data.output.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const content = (item as { content?: unknown }).content
      return Array.isArray(content) ? content.map((part) => {
        if (!part || typeof part !== 'object') return ''
        const value = (part as { text?: unknown }).text
        return typeof value === 'string' ? value : ''
      }) : []
    }).join('')
    if (text) return text
  }
  const choices = data.choices
  if (Array.isArray(choices)) return (choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content ?? ''
  return ''
}

export async function recognizeTargetsFromImage(imageUrl: string, geoContext: RecognitionGeoContext, requestSignal?: AbortSignal): Promise<MultimodalDetectionResult> {
  const geographicPrompt = [
    '以下坐标为当前框选 GIS 影像的权威地理范围，必须作为判断国家和所在区域的首要依据：',
    `西边界经度：${geoContext.west.toFixed(6)}`,
    `东边界经度：${geoContext.east.toFixed(6)}`,
    `南边界纬度：${geoContext.south.toFixed(6)}`,
    `北边界纬度：${geoContext.north.toFixed(6)}`,
    `中心点：经度 ${geoContext.centerLongitude.toFixed(6)}，纬度 ${geoContext.centerLatitude.toFixed(6)}`,
    `GIS 层级：L${geoContext.zoom}`,
    'country 和 region 必须根据上述经纬度范围填写，不得只凭影像外观猜测。',
    'country 使用准确的国家中文名；如果中心点位于海上，country 填写最近且最相关的沿岸国家或管辖地区。',
    'region 优先填写“州/省/特别行政区 + 城市、港口或邻近海域”的中文名称；无法确定具体设施时只填写可信的行政区或海域，禁止虚构基地、机场、港口名称。'
  ].join('\n')
  const controller = new AbortController()
  let timeoutTriggered = false
  const abortRequest = () => controller.abort()
  if (requestSignal?.aborted) controller.abort()
  else requestSignal?.addEventListener('abort', abortRequest, { once: true })
  const timeout = globalThis.setTimeout(() => {
    timeoutTriggered = true
    controller.abort()
  }, 120000)
  const systemPrompt = '你是卫星影像目标检测助手。只报告有明确影像依据的军用飞机和军舰；民用目标、建筑和无法可靠判断类别的物体不要列入。输出一个 JSON 对象，字段为 country、region、targets。每个目标包含 type、name、model、confidence、bbox；bbox 是相对图片宽高归一化的 {x,y,width,height}。无法确认具体型号时 model 写“型号待核实”，不得猜测型号或虚构目标。没有可确认目标时 targets 返回空数组。'
  const userPrompt = `${geographicPrompt}\n\n请根据图片识别可确认的军用飞机和军舰，返回 JSON。示例：{"country":"国家中文名","region":"区域中文名","targets":[{"type":"军用飞机","model":"型号待核实","name":"军用飞机目标-01","confidence":0.65,"bbox":{"x":0.1,"y":0.2,"width":0.05,"height":0.08}}]}。`
  let payload: unknown
  try {
    try {
      payload = await requestModel('/responses', {
        model: multimodalConfig.model,
        input: [
          { role: 'system', content: [{ type: 'input_text', text: systemPrompt }] },
          { role: 'user', content: [{ type: 'input_text', text: userPrompt }, { type: 'input_image', image_url: imageUrl }] }
        ]
      }, controller.signal)
    } catch (primaryError) {
      if (!(primaryError instanceof ModelHttpError) || ![400, 404, 405, 422, 501].includes(primaryError.status)) throw primaryError
      try {
        payload = await requestModel('/chat/completions', {
          model: multimodalConfig.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: [{ type: 'text', text: userPrompt }, { type: 'image_url', image_url: { url: imageUrl } }] }
          ]
        }, controller.signal)
      } catch (fallbackError) {
        if (fallbackError instanceof ModelHttpError) throw new Error(`模型接口均未接受请求。Responses ${primaryError.message}；Chat Completions ${fallbackError.message}`)
        throw fallbackError
      }
    }
  } catch (error) {
    if (controller.signal.aborted && requestSignal?.aborted) {
      const cancellationError = new Error('目标识别已取消')
      cancellationError.name = 'AbortError'
      throw cancellationError
    }
    if (timeoutTriggered) throw new Error('模型识别超时，请缩小框选范围后重试')
    throw error
  } finally {
    globalThis.clearTimeout(timeout)
    requestSignal?.removeEventListener('abort', abortRequest)
  }
  return parseContent(responseText(payload))
}
