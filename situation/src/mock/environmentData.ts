import type { MarineEntity, WeatherEntity } from '../types/environment'

// 摩洛哥与阿尔及利亚西部场景采用固定合成值；天气和洋流并非实时观测。
const demonstrationTime = '固定演示快照（非实时）'

const weatherSamples: Array<Omit<WeatherEntity, 'type' | 'time' | 'source'>> = [
  { id: 'weather-tangier', name: '丹吉尔天气', region: '摩洛哥 · 丹吉尔', longitude: -5.812, latitude: 35.766, condition: '阵雨', weatherCode: 80, temperature: 24.4, windSpeed: 5.8, windDirection: 65, precipitation: 1.2 },
  { id: 'weather-tetouan', name: '得土安天气', region: '摩洛哥 · 得土安', longitude: -5.368, latitude: 35.578, condition: '多云', weatherCode: 2, temperature: 24.8, windSpeed: 4.6, windDirection: 83, precipitation: 0 },
  { id: 'weather-nador', name: '纳祖尔天气', region: '摩洛哥 · 纳祖尔', longitude: -2.933, latitude: 35.168, condition: '晴', weatherCode: 0, temperature: 27.3, windSpeed: 3.9, windDirection: 112, precipitation: 0 },
  { id: 'weather-oujda', name: '乌季达天气', region: '摩洛哥 · 东方大区', longitude: -1.909, latitude: 34.681, condition: '晴', weatherCode: 0, temperature: 30.1, windSpeed: 3.1, windDirection: 155, precipitation: 0 },
  { id: 'weather-figuig', name: '菲吉格天气', region: '摩洛哥 · 东方大区', longitude: -1.228, latitude: 32.109, condition: '晴', weatherCode: 0, temperature: 33.6, windSpeed: 2.7, windDirection: 198, precipitation: 0 },
  { id: 'weather-bouarfa', name: '布阿尔法天气', region: '摩洛哥 · 东方大区', longitude: -1.963, latitude: 32.534, condition: '晴间多云', weatherCode: 1, temperature: 31.8, windSpeed: 4.2, windDirection: 205, precipitation: 0 },
  { id: 'weather-fes', name: '非斯天气', region: '摩洛哥 · 非斯-梅克内斯大区', longitude: -5.003, latitude: 34.064, condition: '多云', weatherCode: 2, temperature: 27.6, windSpeed: 3.5, windDirection: 92, precipitation: 0 },
  { id: 'weather-rabat', name: '拉巴特天气', region: '摩洛哥 · 拉巴特-塞拉-盖尼特拉大区', longitude: -6.841, latitude: 34.021, condition: '晴间多云', weatherCode: 1, temperature: 24.5, windSpeed: 4.4, windDirection: 45, precipitation: 0 },
  { id: 'weather-casablanca', name: '卡萨布兰卡天气', region: '摩洛哥 · 卡萨布兰卡-塞塔特大区', longitude: -7.589, latitude: 33.573, condition: '雨', weatherCode: 61, temperature: 23.8, windSpeed: 5.3, windDirection: 32, precipitation: 0.8 },
  { id: 'weather-marrakesh', name: '马拉喀什天气', region: '摩洛哥 · 马拉喀什-萨菲大区', longitude: -8.008, latitude: 31.630, condition: '晴', weatherCode: 0, temperature: 32.5, windSpeed: 2.8, windDirection: 176, precipitation: 0 },
  { id: 'weather-ouarzazate', name: '瓦尔扎扎特天气', region: '摩洛哥 · 德拉-塔菲拉勒特大区', longitude: -6.893, latitude: 30.921, condition: '晴', weatherCode: 0, temperature: 31.3, windSpeed: 3.7, windDirection: 224, precipitation: 0 },
  { id: 'weather-errachidia', name: '拉希迪耶天气', region: '摩洛哥 · 德拉-塔菲拉勒特大区', longitude: -4.428, latitude: 31.931, condition: '晴', weatherCode: 0, temperature: 34.2, windSpeed: 3.2, windDirection: 196, precipitation: 0 },
  { id: 'weather-agadir', name: '阿加迪尔天气', region: '摩洛哥 · 苏斯-马塞大区', longitude: -9.599, latitude: 30.427, condition: '晴间多云', weatherCode: 1, temperature: 26.2, windSpeed: 6.1, windDirection: 28, precipitation: 0 },
  { id: 'weather-essaouira', name: '索维拉天气', region: '摩洛哥 · 马拉喀什-萨菲大区', longitude: -9.766, latitude: 31.509, condition: '雾', weatherCode: 45, temperature: 22.9, windSpeed: 7.2, windDirection: 18, precipitation: 0 },
  { id: 'weather-maghnia', name: '马格尼亚天气', region: '阿尔及利亚 · 特莱姆森省', longitude: -1.731, latitude: 34.847, condition: '晴间多云', weatherCode: 1, temperature: 29.4, windSpeed: 3.4, windDirection: 132, precipitation: 0 },
  { id: 'weather-tlemcen', name: '特莱姆森天气', region: '阿尔及利亚 · 特莱姆森省', longitude: -1.316, latitude: 34.879, condition: '雷雨', weatherCode: 95, temperature: 26.7, windSpeed: 5.8, windDirection: 98, precipitation: 3.2 },
  { id: 'weather-oran', name: '奥兰天气', region: '阿尔及利亚 · 奥兰省', longitude: -0.630, latitude: 35.697, condition: '晴间多云', weatherCode: 1, temperature: 26.8, windSpeed: 4.9, windDirection: 52, precipitation: 0 },
  { id: 'weather-sidi-bel-abbes', name: '西迪贝勒阿巴斯天气', region: '阿尔及利亚 · 西迪贝勒阿巴斯省', longitude: -0.630, latitude: 35.195, condition: '阴', weatherCode: 3, temperature: 27.1, windSpeed: 3.3, windDirection: 118, precipitation: 0 },
  { id: 'weather-ain-sefra', name: '艾因塞夫拉天气', region: '阿尔及利亚 · 纳马省', longitude: -0.578, latitude: 32.752, condition: '晴', weatherCode: 0, temperature: 32.4, windSpeed: 3.9, windDirection: 221, precipitation: 0 },
  { id: 'weather-bechar', name: '贝沙尔天气', region: '阿尔及利亚 · 贝沙尔省', longitude: -2.216, latitude: 31.617, condition: '晴', weatherCode: 0, temperature: 35.1, windSpeed: 2.8, windDirection: 189, precipitation: 0 },
  { id: 'weather-beni-abbes', name: '贝尼阿巴斯天气', region: '阿尔及利亚 · 贝尼阿巴斯省', longitude: -2.166, latitude: 30.133, condition: '晴', weatherCode: 0, temperature: 36.0, windSpeed: 2.3, windDirection: 165, precipitation: 0 },
  { id: 'weather-timimoun', name: '提米蒙天气', region: '阿尔及利亚 · 提米蒙省', longitude: 0.232, latitude: 29.263, condition: '晴', weatherCode: 0, temperature: 37.2, windSpeed: 2.4, windDirection: 207, precipitation: 0 },
  { id: 'weather-adrar', name: '阿德拉尔天气', region: '阿尔及利亚 · 阿德拉尔省', longitude: -0.293, latitude: 27.873, condition: '晴', weatherCode: 0, temperature: 38.0, windSpeed: 2.1, windDirection: 200, precipitation: 0 },
  { id: 'weather-ghardaia', name: '盖尔达耶天气', region: '阿尔及利亚 · 盖尔达耶省', longitude: 3.675, latitude: 32.490, condition: '晴间多云', weatherCode: 1, temperature: 33.8, windSpeed: 3.2, windDirection: 174, precipitation: 0 }
]

const marineSamples: Array<Omit<MarineEntity, 'type' | 'time' | 'source'>> = [
  { id: 'marine-gibraltar', name: '直布罗陀海峡洋流', region: '直布罗陀海峡南部海面', longitude: -5.520, latitude: 35.975, speed: 0.72, direction: 87, seaTemperature: 22.8 },
  { id: 'marine-alboran-west', name: '阿尔沃兰海西部洋流', region: '西地中海 · 阿尔沃兰海', longitude: -4.540, latitude: 35.720, speed: 0.44, direction: 112, seaTemperature: 23.6 },
  { id: 'marine-alboran-east', name: '阿尔沃兰海东部洋流', region: '西地中海 · 阿尔沃兰海', longitude: -3.550, latitude: 35.650, speed: 0.39, direction: 128, seaTemperature: 23.9 },
  { id: 'marine-nador', name: '纳祖尔外海洋流', region: '摩洛哥北部近海', longitude: -2.770, latitude: 35.500, speed: 0.31, direction: 76, seaTemperature: 24.1 },
  { id: 'marine-ghazaouet', name: '加扎乌埃特外海洋流', region: '阿尔及利亚西部近海', longitude: -1.900, latitude: 35.450, speed: 0.28, direction: 98, seaTemperature: 24.4 },
  { id: 'marine-oran', name: '奥兰湾外海洋流', region: '阿尔及利亚 · 奥兰湾外海', longitude: -0.680, latitude: 35.940, speed: 0.36, direction: 124, seaTemperature: 24.8 },
  { id: 'marine-mostaganem', name: '穆斯塔加奈姆外海洋流', region: '阿尔及利亚西部近海', longitude: 0.090, latitude: 36.160, speed: 0.33, direction: 111, seaTemperature: 24.6 },
  { id: 'marine-atlantic-tangier', name: '丹吉尔大西洋外海洋流', region: '摩洛哥北大西洋近海', longitude: -6.100, latitude: 35.780, speed: 0.48, direction: 205, seaTemperature: 22.3 },
  { id: 'marine-rabat', name: '拉巴特外海洋流', region: '摩洛哥北大西洋近海', longitude: -7.110, latitude: 34.060, speed: 0.42, direction: 198, seaTemperature: 22.0 },
  { id: 'marine-casablanca', name: '卡萨布兰卡外海洋流', region: '摩洛哥北大西洋近海', longitude: -7.880, latitude: 33.550, speed: 0.46, direction: 207, seaTemperature: 21.7 },
  { id: 'marine-el-jadida', name: '杰迪代外海洋流', region: '摩洛哥北大西洋近海', longitude: -8.880, latitude: 33.240, speed: 0.39, direction: 216, seaTemperature: 21.5 },
  { id: 'marine-safi', name: '萨菲外海洋流', region: '摩洛哥北大西洋近海', longitude: -9.480, latitude: 32.300, speed: 0.52, direction: 211, seaTemperature: 20.8 },
  { id: 'marine-essaouira', name: '索维拉外海洋流', region: '摩洛哥北大西洋近海', longitude: -10.030, latitude: 31.510, speed: 0.56, direction: 204, seaTemperature: 20.4 },
  { id: 'marine-agadir', name: '阿加迪尔外海洋流', region: '摩洛哥北大西洋近海', longitude: -9.850, latitude: 30.320, speed: 0.49, direction: 219, seaTemperature: 20.9 }
]

export const mockWeatherEntities: WeatherEntity[] = weatherSamples.map((sample) => ({ ...sample, type: '天气', time: demonstrationTime, source: '演示模拟数据' }))
export const mockMarineEntities: MarineEntity[] = marineSamples.map((sample) => ({ ...sample, type: '洋流', time: demonstrationTime, source: '演示模拟数据' }))
