import type { AlertItem, FilterGroup, TimelineTick, TrackPoint } from '../types/dashboard'

export const filterGroups: FilterGroup[] = [
  {
    title: '目标类型',
    total: '12,141 个监测目标',
    metrics: [
      { name: '地空导弹', value: 320, max: 360 },
      { name: '作战飞机', value: 287, max: 360 },
      { name: '指挥控制机', value: 232, max: 360 },
      { name: '水面舰艇', value: 198, max: 360 },
      { name: '无人作战艇', value: 176, max: 360 }
    ]
  },
  {
    title: '传感器类型',
    metrics: [
      { name: '多光谱', value: 217, max: 240 },
      { name: '合成孔径雷达', value: 42, max: 240 },
      { name: '射频侦测', value: 39, max: 240 },
      { name: '高光谱', value: 25, max: 240 },
      { name: '电子情报', value: 22, max: 240 }
    ]
  },
  {
    title: '任务区域',
    metrics: [
      { name: '东部海域', value: 7494, max: 8000 },
      { name: '西北空域', value: 1530, max: 8000 },
      { name: '南部航道', value: 697, max: 8000 },
      { name: '边境纵深', value: 664, max: 8000 },
      { name: '远海岛链', value: 182, max: 8000 }
    ]
  },
  {
    title: '轨道/链路',
    metrics: [
      { name: '低轨侦察链路', value: 8320, max: 9000 },
      { name: '同步中继链路', value: 1963, max: 9000 },
      { name: '战术数据链', value: 1020, max: 9000 }
    ]
  }
]

export const trackPoints: TrackPoint[] = [
  { id: 1, name: '鹰眼-07', type: '无人机', x: 72, y: 35, status: '在线' },
  { id: 2, name: '蓝盾-12', type: '雷达', x: 68, y: 47, status: '锁定' },
  { id: 3, name: '海锋-03', type: '军舰', x: 61, y: 58, status: '在线' },
  { id: 4, name: '赤焰-21', type: '导弹', x: 78, y: 52, status: '告警' },
  { id: 5, name: '云雀-44', type: '飞机', x: 56, y: 41, status: '在线' },
  { id: 6, name: '前哨-19', type: '雷达', x: 82, y: 31, status: '锁定' },
  { id: 7, name: '银翼-16', type: '无人机', x: 49, y: 61, status: '在线' },
  { id: 8, name: '海盾-28', type: '军舰', x: 74, y: 67, status: '告警' }
]

export const timelineTicks: TimelineTick[] = [
  { time: '00:30' },
  { time: '01:00' },
  { time: '01:30' },
  { time: '02:00' },
  { time: '02:30', active: true },
  { time: '03:00' },
  { time: '03:30' },
  { time: '04:00' },
  { time: '04:30' },
  { time: '05:00' },
  { time: '05:30' }
]

export const alertItems: AlertItem[] = [
  { title: '南部航道出现高速目标', level: '高', location: 'N21.8 E116.3', time: '02:43:12' },
  { title: '东部海域雷达回波增强', level: '中', location: 'N26.1 E122.9', time: '02:41:36' },
  { title: '低轨侦察链路切换完成', level: '低', location: '第七中继段', time: '02:38:04' }
]

export const systemStats = [
  { label: '在线单元', value: '1,284', tone: 'blue' },
  { label: '告警目标', value: '37', tone: 'red' },
  { label: '任务链路', value: '96%', tone: 'green' }
]
