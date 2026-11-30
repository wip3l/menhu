import type { MapRoute, RegionPoint } from '../types/annotation'

export const classicRouteMocks: MapRoute[] = [
  {
    id: 'route-khh-south-departure',
    name: '高雄机场南向离场航迹',
    visible: false,
    path: [
      [120.349, 22.575],
      [120.292, 22.568],
      [120.224, 22.548],
      [120.151, 22.501],
      [120.073, 22.425],
      [119.982, 22.319],
      [119.887, 22.197],
      [119.785, 22.061]
    ] as RegionPoint[]
  },
  {
    id: 'route-khh-south-arrival',
    name: '巴士海峡北向进场航迹',
    visible: false,
    path: [
      [119.744, 21.918],
      [119.841, 22.061],
      [119.934, 22.196],
      [120.026, 22.319],
      [120.112, 22.421],
      [120.194, 22.496],
      [120.276, 22.548],
      [120.349, 22.575]
    ] as RegionPoint[]
  },
  {
    id: 'route-taiwan-strait-southbound',
    name: '台湾海峡南下走廊',
    visible: false,
    path: [
      [119.824, 23.382],
      [119.885, 23.211],
      [119.947, 23.043],
      [120.008, 22.891],
      [120.071, 22.748],
      [120.137, 22.612],
      [120.205, 22.487],
      [120.274, 22.369]
    ] as RegionPoint[]
  },
  {
    id: 'route-khh-eastbound-departure',
    name: '高雄东向爬升航迹',
    visible: false,
    path: [
      [120.349, 22.575],
      [120.438, 22.574],
      [120.536, 22.585],
      [120.641, 22.611],
      [120.751, 22.648],
      [120.866, 22.696],
      [120.981, 22.755],
      [121.096, 22.824]
    ] as RegionPoint[]
  },
  {
    id: 'route-penghu-corridor',
    name: '澎湖西北向航路',
    visible: false,
    path: [
      [120.349, 22.575],
      [120.263, 22.626],
      [120.166, 22.704],
      [120.061, 22.807],
      [119.947, 22.929],
      [119.826, 23.067],
      [119.695, 23.219],
      [119.558, 23.381]
    ] as RegionPoint[]
  },
  {
    id: 'route-khh-west-holding',
    name: '高雄西南等待航迹',
    visible: false,
    path: [
      [120.092, 22.514],
      [120.021, 22.474],
      [119.973, 22.405],
      [119.991, 22.337],
      [120.061, 22.309],
      [120.128, 22.351],
      [120.157, 22.421],
      [120.132, 22.482],
      [120.092, 22.514]
    ] as RegionPoint[]
  }
]

export const classicRouteIdsByTargetMock: Record<string, string[]> = {
  'et-bai': ['route-khh-south-departure'],
  'et-bal': ['route-khh-south-arrival', 'route-khh-west-holding'],
  'et-bao': ['route-taiwan-strait-southbound'],
  'et-ban': ['route-penghu-corridor'],
  'et-bar': ['route-khh-eastbound-departure', 'route-penghu-corridor']
}
