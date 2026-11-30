export const eventLevels = [
  { name: '一般', value: '99+', tone: 'normal' },
  { name: '重要', value: '0', tone: 'important' },
  { name: '严重', value: '0', tone: 'critical' }
]

export const eventRanks = [
  { name: '有飞机出印度', value: 30340, percent: 85 },
  { name: '有飞机入或驶离', value: 5857, percent: 18 }
]

export interface FavoriteTarget {
  id: string
  name: string
  type: '军用飞机' | '电子目标' | '雷达目标' | '通信目标' | '机场' | '通信网' | '港口' | '军事基地' | '区域事件' | '天气' | '洋流' | '识别舰艇'
}

export interface FavoriteGroup {
  id: string
  title: string
  expanded: boolean
  items: FavoriteTarget[]
}

export const favoriteGroups: FavoriteGroup[] = [
  {
    id: 'northwest-africa-key-targets',
    title: '西北非重点目标',
    expanded: true,
    items: []
  },
  {
    id: 'border-situation',
    title: '摩阿边境态势',
    expanded: true,
    items: []
  }
]

export const annotations = [
  { name: '印度', type: '区域' },
  { name: '中国海岸带戒区', type: '区域' }
]

export const drawTools = [
  { name: '多边形', description: '按每个顶点指定绘制一个多边形' },
  { name: '套索', description: '通过点击并拖动绘制一个多边形' },
  { name: '矩形', description: '通过设置两个角点绘制一个矩形' },
  { name: '圆', description: '通过设置中心和半径绘制一个圆形' },
  { name: '直线', description: '通过指定每个顶点绘制一条直线' },
  { name: '点', description: '通过点击绘制一个点' },
  { name: '清除', description: '清除画面上所有绘制的图形' }
] as const

export const measureTools = [
  { name: '空间距离' },
  { name: '空间面积' },
  { name: '三角测量' },
  { name: '清除' }
] as const
