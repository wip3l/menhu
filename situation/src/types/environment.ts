export interface WeatherEntity {
  id: string
  type: '天气'
  name: string
  region: string
  longitude: number
  latitude: number
  time: string
  source: '演示模拟数据'
  condition: string
  weatherCode: number
  temperature: number
  windSpeed: number
  windDirection: number
  precipitation: number
}

export interface MarineEntity {
  id: string
  type: '洋流'
  name: string
  region: string
  longitude: number
  latitude: number
  time: string
  source: '演示模拟数据'
  speed: number
  direction: number
  seaTemperature: number | null
}

export type EnvironmentEntity = WeatherEntity | MarineEntity
