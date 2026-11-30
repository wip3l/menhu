import type { AssistantQuestionPlan, AssistantResultTarget } from '../types/smartAssistant'

function target(id: string, name: string, type: AssistantResultTarget['type'], description: string, value?: string): AssistantResultTarget {
  return { id, name, type, description, value }
}

export const assistantQuestionPlans: AssistantQuestionPlan[] = [
  {
    id: 'activity-discovery', category: '异常发现', question: '过去72小时，边境方向电子目标活动有什么变化？', keywords: ['72小时', '边境方向', '电子目标', '变化'],
    understanding: '对边境观察区的电子、雷达与通信活动记录进行时序对比。',
    querySteps: ['读取72小时活动记录', '计算前48小时基线', '定位近期变化时段'],
    summary: '最近24小时的活动记录高于前48小时的小时均值，变化集中在两个时段。电子、雷达和通信活动存在时间重合，需要结合区域与目标继续核对。',
    actions: [],
    mapCommand: { center: [-1.35, 33.45], zoom: 7, bounds: { west: -2.7, south: 31.75, east: 0.15, north: 35.35 }, targetIds: ['electronic-oujda-01', 'electronic-figuig-01', 'radar-oujda-01', 'comm-oujda-01'] }
  },
  {
    id: 'geo-oujda', category: '地理查询', question: '查询乌季达周边的机场、雷达与通信目标。', keywords: ['乌季达', '机场', '雷达', '通信'],
    understanding: '以乌季达为中心查询东部边境场景中的航空与电磁态势实体。',
    querySteps: ['定位乌季达城市范围', '读取机场与传感器实体', '关联通信网节点', '在地图上高亮结果'],
    summary: '乌季达周边已关联安加德机场、1个模拟监视雷达、1个模拟通信目标和东部通信网汇聚节点。传感器点位均为演示数据，不表示真实部署。',
    metrics: [{ label: '关联实体', value: '4', tone: 'blue' }, { label: '公开设施', value: '1', tone: 'green' }, { label: '模拟目标', value: '3', tone: 'yellow' }],
    targets: [target('airport-oujda-oud', '乌季达安加德机场', '机场', '东部边境地区公共航空门户'), target('radar-oujda-01', '乌季达机动雷达目标 R-01', '雷达目标', '模拟空域监视目标'), target('comm-oujda-01', '乌季达机动通信目标 C-01', '通信目标', '模拟区域通信中继'), target('network-east-01', '东部通信网节点 N-02', '通信网', '模拟骨干汇聚节点')],
    actions: ['定位结果', '清除地图结果'], mapCommand: { center: [-1.91, 34.70], zoom: 11, targetIds: ['airport-oujda-oud', 'radar-oujda-01', 'comm-oujda-01', 'network-east-01'] }
  },
  {
    id: 'spatial-border', category: '空间筛选', question: '筛选摩洛哥与阿尔及利亚边境附近的态势实体。', keywords: ['摩洛哥', '阿尔及利亚', '边境', '实体'],
    understanding: '沿乌季达—马格尼耶和菲吉格方向建立边境观察范围，筛选机场、电磁目标、基地与事件。',
    querySteps: ['加载两国边境范围', '执行实体空间过滤', '区分公开设施与模拟目标', '汇总边境事件'],
    summary: '当前边境场景覆盖乌季达和菲吉格两个重点走廊，包含公开机场、阿尔及利亚西部基地代表点、模拟电磁目标以及三项长期边境事件。',
    metrics: [{ label: '重点走廊', value: '2', tone: 'blue' }, { label: '边境事件', value: '3', tone: 'red' }, { label: '数据属性', value: '公开+模拟', tone: 'yellow' }],
    targets: [target('airport-oujda-oud', '乌季达安加德机场', '机场', '公开机场'), target('base-dz-mecheria', '迈舍里耶空军基地', '军事基地', '公开设施代表点'), target('electronic-figuig-01', '菲吉格机动电子目标 E-02', '电子目标', '模拟目标')],
    actions: ['定位结果', '清除地图结果'], mapCommand: { center: [-1.15, 33.55], zoom: 7, bounds: { west: -2.35, south: 31.75, east: 0.15, north: 35.25 }, targetIds: ['airport-oujda-oud', 'radar-oujda-01', 'comm-oujda-01', 'electronic-oujda-01', 'electronic-figuig-01', 'comm-figuig-01'], militaryBaseIds: ['base-dz-mecheria'], eventIds: ['event-ma-dz-border-closure-1994', 'event-dz-breaks-relations-2021', 'event-dz-closes-airspace-2021'] }
  },
  {
    id: 'track-ben-guerir', category: '轨迹查询', question: '查看本盖里尔空军基地周边的军机演示轨迹。', keywords: ['本盖里尔', '军机', '轨迹'],
    understanding: '查询本盖里尔基地周边的合成军机目标，并加入时间轴。', querySteps: ['定位基地', '筛选周边军机', '读取演示航迹', '加入时间轴'],
    summary: '已定位本盖里尔空军基地及皇家空军训练编队01。该目标为界面演示用合成航迹，不代表真实飞行活动。',
    targets: [target('base-ma-ben-guerir', '本盖里尔空军基地', '军事基地', '公开设施代表点'), target('air-rmaf-ben-guerir-01', '皇家空军训练编队 01', '军用飞机', '合成训练航迹')],
    actions: ['定位结果', '加入时间轴', '清除地图结果'], mapCommand: { center: [-7.94, 32.15], zoom: 10, targetIds: ['air-rmaf-ben-guerir-01'], militaryBaseIds: ['base-ma-ben-guerir'], trajectoryIds: ['air-rmaf-ben-guerir-01'] }
  },
  {
    id: 'statistics-morocco', category: '空间统计', question: '统计当前摩洛哥场景内各类实体数量。', keywords: ['统计', '摩洛哥', '实体', '数量'],
    understanding: '统计当前西北非场景中摩洛哥境内已加载的各类实体。', querySteps: ['读取当前实体图层', '按类型与国家聚合', '校验公开与模拟属性', '生成统计结果'],
    summary: '当前场景聚焦摩洛哥及其东部边境，包含军用飞机演示目标、电子/雷达/通信目标、机场、通信网、港口、军事基地和区域事件。',
    table: { columns: ['类别', '数量', '数据说明'], rows: [['军用飞机', '3', '合成演示'], ['电子/雷达/通信目标', '9', '合成演示'], ['机场', '6', '公开设施'], ['通信网', '4', '合成演示'], ['港口', '7', '摩洛哥公开设施'], ['军事基地', '5', '摩洛哥公开代表点']] },
    actions: ['定位结果', '清除地图结果'], mapCommand: { center: [-5.4, 33.1], zoom: 6 }
  },
  {
    id: 'event-border-history', category: '区域事件', question: '梳理摩洛哥与阿尔及利亚边境相关事件。', keywords: ['摩洛哥', '阿尔及利亚', '边境', '事件'],
    understanding: '按时间顺序整理影响两国陆地边界、外交关系和空域通行的公开事件。', querySteps: ['检索区域事件', '按时间排序', '关联边境基础设施', '生成事件链'],
    summary: '当前事件链包含1994年陆地边界关闭、2021年阿尔及利亚宣布断交，以及随后关闭对摩洛哥航空器开放的领空。',
    events: [
      { eventId: 'event-ma-dz-border-closure-1994', time: '1994-08-27', title: '两国陆地边界关闭', description: '边境长期未恢复常态通行。', level: '关注', longitude: -1.73, latitude: 34.76, targetIds: [] },
      { eventId: 'event-dz-breaks-relations-2021', time: '2021-08-24', title: '阿尔及利亚宣布与摩洛哥断交', description: '双边关系进一步趋紧。', level: '异常', longitude: -1.91, latitude: 34.68, targetIds: ['comm-oujda-01'] },
      { eventId: 'event-dz-closes-airspace-2021', time: '2021-09-22', title: '阿尔及利亚关闭相关领空', description: '摩洛哥航空器需要绕飞。', level: '异常', longitude: -1.25, latitude: 32.20, targetIds: ['airport-oujda-oud'] }
    ],
    actions: ['定位结果', '清除地图结果'], mapCommand: { center: [-1.45, 33.55], zoom: 7, eventIds: ['event-ma-dz-border-closure-1994', 'event-dz-breaks-relations-2021', 'event-dz-closes-airspace-2021'], targetIds: ['airport-oujda-oud', 'comm-oujda-01'] }
  },
  {
    id: 'imagery-tangier-med', category: '影像研判', question: '打开丹吉尔地中海港附近卫星影像进行研判。', keywords: ['丹吉尔', '地中海港', '卫星影像', '研判'],
    understanding: '定位丹吉尔地中海港和卡萨塞吉尔海军基地周边影像，准备框选识别。', querySteps: ['定位港区', '加载高层级卫星影像', '叠加港口与基地实体', '准备目标识别任务'],
    summary: '已定位丹吉尔地中海港和邻近的卡萨塞吉尔海军基地代表点，可继续框选港池区域进行影像识别。',
    imagery: { title: '丹吉尔地中海港卫星影像', location: '摩洛哥·直布罗陀海峡南岸', capturedAt: '最新可用影像', status: '实体叠加完成', detected: [], note: '港口与基地信息来自公开资料；识别结果需通过地图框选后由多模态模型生成。' },
    targets: [target('port-tangier-med', '丹吉尔地中海港', '港口', '国际集装箱与滚装枢纽'), target('base-ma-ksar-sghir', '卡萨塞吉尔海军基地', '军事基地', '公开设施代表点')],
    actions: ['定位结果', '启动影像识别', '查看识别历史', '清除地图结果'], mapCommand: { center: [-5.53, 35.86], zoom: 13, bounds: { west: -5.64, south: 35.80, east: -5.43, north: 35.93 }, portIds: ['port-tangier-med'], militaryBaseIds: ['base-ma-ksar-sghir'] }
  }
]

export function findAssistantQuestionPlan(question: string) {
  const normalized = question.replace(/[，。！？,.!?\s]/g, '').toLocaleLowerCase('zh-CN')
  const exact = assistantQuestionPlans.find((plan) => plan.question.replace(/[，。！？,.!?\s]/g, '').toLocaleLowerCase('zh-CN') === normalized)
  if (exact) return exact
  let bestPlan: AssistantQuestionPlan | null = null
  let bestScore = 0
  for (const plan of assistantQuestionPlans) {
    const score = plan.keywords.reduce((total, keyword) => total + (normalized.includes(keyword.replace(/\s/g, '').toLocaleLowerCase('zh-CN')) ? 1 : 0), 0)
    if (score > bestScore) {
      bestPlan = plan
      bestScore = score
    }
  }
  return bestScore >= 2 ? bestPlan : null
}
