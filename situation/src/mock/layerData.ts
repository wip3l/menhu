import { mdiAirplane, mdiAirplaneTakeoff, mdiAlertCircleOutline, mdiAnchor, mdiLan, mdiShieldHomeOutline, mdiWeatherCloudy, mdiWaves } from '@mdi/js'
import { entityTargets } from './entityData'
import { militaryBaseTargets } from './militaryBaseData'
import { portTargets } from './portData'
import { newsEventTargets } from './newsEventData'

export interface LayerItem {
  name: string
  count?: string
  icon: string
  visible?: boolean
}

export interface LayerGroup {
  title: string
  items: LayerItem[]
}

export const layerGroups: LayerGroup[] = [
  {
    title: '实体',
    items: [
      { name: '军用飞机', count: String(entityTargets.filter((item) => item.category === '军用飞机').length), icon: mdiAirplane },
      { name: '电子目标', count: String(entityTargets.filter((item) => item.category === '电子目标').length), icon: mdiAirplane },
      { name: '雷达目标', count: String(entityTargets.filter((item) => item.category === '雷达目标').length), icon: mdiAirplane },
      { name: '通信目标', count: String(entityTargets.filter((item) => item.category === '通信目标').length), icon: mdiAirplane },
      { name: '机场', count: String(entityTargets.filter((item) => item.category === '机场').length), icon: mdiAirplaneTakeoff },
      { name: '通信网', count: String(entityTargets.filter((item) => item.category === '通信网').length), icon: mdiLan, visible: false },
      { name: '港口', count: String(portTargets.length), icon: mdiAnchor },
      { name: '军事基地', count: String(militaryBaseTargets.length), icon: mdiShieldHomeOutline },
      { name: '区域事件', count: String(newsEventTargets.length), icon: mdiAlertCircleOutline }
    ]
  },
  {
    title: '环境',
    items: [
      { name: '天气', icon: mdiWeatherCloudy, visible: false },
      { name: '洋流', icon: mdiWaves, visible: false }
    ]
  }
]
