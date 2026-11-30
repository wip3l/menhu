import type { NewsEventTarget } from '../types/newsEvent'
import satelliteContextImage from '../static/image/卫星地图.jpg'

export const newsEventTargets: NewsEventTarget[] = [
  {
    id: 'event-ma-dz-border-closure-1994', name: '摩洛哥与阿尔及利亚陆地边界关闭', summary: '1994年马拉喀什发生袭击事件后，摩洛哥实施签证措施，阿尔及利亚随后关闭两国陆地边界；此后边界长期未恢复常态通行。', occurredAt: '1994-08-27 00:00', occurredDate: '1994-08-27', country: '摩洛哥 / 阿尔及利亚', region: '乌季达—马格尼耶边境走廊', category: '边境管制', level: '关注', longitude: -1.7300, latitude: 34.7600, coordinateAccuracy: '城市代表点', coordinateNote: '采用乌季达与马格尼耶之间的边境走廊代表点。', thumbnail: satelliteContextImage, sourceName: '公开历史资料', sourceUrl: 'https://en.wikipedia.org/wiki/Algeria%E2%80%93Morocco_border', relatedTargetIds: ['airport-oujda-oud', 'network-east-01'], status: '长期持续', color: '#f4c44f'
  },
  {
    id: 'event-dz-breaks-relations-2021', name: '阿尔及利亚宣布与摩洛哥断交', summary: '阿尔及利亚政府于2021年8月宣布与摩洛哥断绝外交关系，两国边境和区域安全关系进一步趋紧。', occurredAt: '2021-08-24 18:00', occurredDate: '2021-08-24', country: '阿尔及利亚 / 摩洛哥', region: '阿尔及尔—拉巴特', category: '外交事件', level: '异常', longitude: -1.9100, latitude: 34.6800, coordinateAccuracy: '城市代表点', coordinateNote: '采用摩洛哥东部城市乌季达作为边境态势代表点。', thumbnail: satelliteContextImage, sourceName: 'Reuters', sourceUrl: 'https://www.reuters.com/world/africa/algeria-cuts-diplomatic-relations-with-morocco-2021-08-24/', relatedTargetIds: ['comm-oujda-01', 'radar-oujda-01'], status: '已确认报道', color: '#ff657a'
  },
  {
    id: 'event-dz-closes-airspace-2021', name: '阿尔及利亚关闭对摩洛哥航空器开放的领空', summary: '2021年9月，阿尔及利亚宣布对摩洛哥民用和军用航空器关闭领空，区域航路需绕飞。', occurredAt: '2021-09-22 20:00', occurredDate: '2021-09-22', country: '阿尔及利亚 / 摩洛哥', region: '两国边境空域', category: '空域管制', level: '异常', longitude: -1.2500, latitude: 32.2000, coordinateAccuracy: '城市代表点', coordinateNote: '采用菲吉格附近边境空域代表点，并非单一飞行事件坐标。', thumbnail: satelliteContextImage, sourceName: 'Reuters', sourceUrl: 'https://www.reuters.com/world/africa/algeria-closes-airspace-moroccan-aviation-2021-09-22/', relatedTargetIds: ['airport-oujda-oud', 'electronic-figuig-01'], status: '持续影响', color: '#ff657a'
  },
  {
    id: 'event-ma-al-haouz-earthquake-2023', name: '摩洛哥阿特拉斯山区发生强烈地震', summary: '2023年9月8日，摩洛哥高阿特拉斯山区发生6.8级地震，阿勒哈乌兹省及马拉喀什周边受到严重影响。', occurredAt: '2023-09-08 23:11', occurredDate: '2023-09-08', country: '摩洛哥', region: '马拉喀什-萨菲大区·阿勒哈乌兹省', category: '自然灾害', level: '异常', longitude: -8.3940, latitude: 31.0730, coordinateAccuracy: '城市代表点', coordinateNote: '采用公开震中附近代表点。', thumbnail: satelliteContextImage, sourceName: 'USGS', sourceUrl: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000kufc/executive', relatedTargetIds: ['airport-marrakesh-rak', 'air-rmaf-ben-guerir-01'], status: '灾后恢复', color: '#ff657a'
  },
  {
    id: 'event-ma-southeast-floods-2024', name: '摩洛哥东南部强降雨引发洪灾', summary: '2024年9月摩洛哥东南部出现异常强降雨和洪水，多个省份道路、供电和居民点受到影响。', occurredAt: '2024-09-08 12:00', occurredDate: '2024-09-08', country: '摩洛哥', region: '德拉-塔菲拉勒特及塔塔周边', category: '自然灾害', level: '关注', longitude: -5.4200, latitude: 31.9300, coordinateAccuracy: '城市代表点', coordinateNote: '采用受影响区域中部代表点，表示区域性灾情。', thumbnail: satelliteContextImage, sourceName: '公开新闻报道', sourceUrl: 'https://reliefweb.int/country/mar', relatedTargetIds: ['network-southwest-01'], status: '灾后恢复', color: '#f4c44f'
  }
]

export const featuredNewsEventIds = newsEventTargets.map((item) => item.id)
