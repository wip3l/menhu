export type AssistantQuestionType = '异常发现' | '地理查询' | '空间筛选' | '轨迹查询' | '空间统计' | '区域事件' | '影像研判'

export interface AssistantQuestionCategory {
  name: AssistantQuestionType
  key: 'anomaly' | 'geography' | 'spatial' | 'track' | 'statistics' | 'event' | 'imagery'
  questions: string[]
}

export const assistantQuestionCategories: AssistantQuestionCategory[] = [
  { name: '异常发现', key: 'anomaly', questions: ['过去72小时，边境方向电子目标活动有什么变化？'] },
  { name: '地理查询', key: 'geography', questions: ['查询乌季达周边的机场、雷达与通信目标。'] },
  { name: '空间筛选', key: 'spatial', questions: ['筛选摩洛哥与阿尔及利亚边境附近的态势实体。'] },
  { name: '轨迹查询', key: 'track', questions: ['查看本盖里尔空军基地周边的军机演示轨迹。'] },
  { name: '空间统计', key: 'statistics', questions: ['统计当前摩洛哥场景内各类实体数量。'] },
  { name: '区域事件', key: 'event', questions: ['梳理摩洛哥与阿尔及利亚边境相关事件。'] },
  { name: '影像研判', key: 'imagery', questions: ['打开丹吉尔地中海港附近卫星影像进行研判。'] }
]
