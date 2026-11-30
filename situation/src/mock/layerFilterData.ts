import type { LayerFilterField } from '../types/layerFilter'

const commonFields: LayerFilterField[] = [
  { label: '名称', value: 'name' },
  { label: '类型', value: 'category' },
  { label: '所属国家', value: 'country' },
  { label: '当前状态', value: 'status' }
]

const aircraftFields: LayerFilterField[] = [
  { label: '注册号', value: 'registration' },
  { label: '机型', value: 'model' },
  { label: '运营方', value: 'operator' },
  { label: '速度', value: 'speed' },
  { label: '高度', value: 'altitude' },
  ...commonFields
]

const shipFields: LayerFilterField[] = [
  { label: '呼号', value: 'callsign' },
  { label: '海事识别码', value: 'mmsi' },
  { label: '船舶类型', value: 'shipType' },
  { label: '航速', value: 'speed' },
  ...commonFields
]

export const layerFilterFields: Record<string, LayerFilterField[]> = {
  军用飞机: aircraftFields,
  电子目标: [{ label: '目标编号', value: 'registration' }, { label: '频段', value: 'band' }, { label: '作用范围', value: 'coverage' }, ...commonFields],
  雷达目标: [{ label: '雷达编号', value: 'registration' }, { label: '频段', value: 'band' }, { label: '覆盖范围', value: 'coverage' }, ...commonFields],
  通信目标: [{ label: '目标编号', value: 'registration' }, { label: '通信频段', value: 'band' }, { label: '覆盖范围', value: 'coverage' }, ...commonFields],
  机场: [{ label: 'ICAO / IATA', value: 'registration' }, { label: '运营机构', value: 'operator' }, { label: '所在区域', value: 'region' }, ...commonFields],
  通信网: [{ label: '节点编号', value: 'registration' }, { label: '节点角色', value: 'role' }, { label: '覆盖范围', value: 'coverage' }, ...commonFields],
  港口: [
    { label: '港口代码', value: 'locode' },
    { label: '港口类别', value: 'category' },
    { label: '所在水域', value: 'waterArea' },
    { label: '吞吐规模', value: 'throughputLevel' },
    { label: '运营机构', value: 'operator' },
    ...commonFields
  ],
  军事基地: [
    { label: '基地类别', value: 'category' },
    { label: '运营方', value: 'operator' },
    { label: '驻在属性', value: 'hostStatus' },
    { label: '战略职能', value: 'strategicRole' },
    ...commonFields
  ],
  区域事件: [{ label: '事件名称', value: 'name' }, { label: '事件类别', value: 'category' }, { label: '所在区域', value: 'region' }, ...commonFields],
  天气: [
    { label: '地点名称', value: 'name' },
    { label: '区域', value: 'region' },
    { label: '天气状况', value: 'condition' },
    { label: '气温（°C）', value: 'temperature' },
    { label: '风速（m/s）', value: 'windSpeed' },
    { label: '降水（mm）', value: 'precipitation' }
  ],
  洋流: [
    { label: '位置', value: 'name' },
    { label: '流速（m/s）', value: 'speed' },
    { label: '流向（度）', value: 'direction' },
    { label: '海温（°C）', value: 'seaTemperature' }
  ]
}

export const layerFilterOperators = ['等于', '不等于', '包含', '不包含', '大于', '大于等于', '小于', '小于等于', '为空', '不为空']
