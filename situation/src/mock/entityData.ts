import type { EntityTarget } from '../types/entity'

type LocalEntitySeed = Omit<EntityTarget, 'heading' | 'speed' | 'altitude' | 'timeline' | 'isFeatured'>
  & Partial<Pick<EntityTarget, 'heading' | 'speed' | 'altitude' | 'timeline' | 'isFeatured'>>

const defaultTimeline = [{ start: 8, width: 12 }, { start: 38, width: 9 }, { start: 70, width: 14 }]

function target(seed: LocalEntitySeed): EntityTarget {
  return {
    ...seed,
    heading: seed.heading ?? 0,
    speed: seed.speed ?? 0,
    altitude: seed.altitude ?? 0,
    timeline: seed.timeline ?? defaultTimeline,
    isFeatured: seed.isFeatured ?? true
  }
}

interface AirportSeed {
  id: string
  name: string
  registration: string
  model: string
  region: string
  longitude: number
  latitude: number
  role: string
  operator?: string
  status?: string
}

function airport(seed: AirportSeed): EntityTarget {
  return target({
    ...seed,
    category: '机场',
    operator: seed.operator ?? '公开资料未标明',
    country: '摩洛哥',
    status: seed.status ?? '运营中',
    description: `${seed.name}为摩洛哥境内真实航空设施；代码、类型与坐标依据公开机场目录整理。`,
    color: '#4da8ff'
  })
}

// 传感器及飞机轨迹为合成场景。机场信息参考以下公开资料，已关闭设施保留关闭状态：
// https://ourairports.com/countries/MA/airports.html
export const entityTargets: EntityTarget[] = [
  target({ id: 'air-rmaf-ben-guerir-01', name: '皇家空军训练编队 01', registration: 'RMAF-DEMO-01', category: '军用飞机', model: 'F-16C/D', operator: '摩洛哥皇家空军（演示）', country: '摩洛哥', region: '马拉喀什-萨菲大区·本盖里尔附近空域', status: '训练飞行（模拟）', longitude: -7.91, latitude: 32.20, heading: 48, speed: 780, altitude: 8600, route: [[-7.91, 32.20], [-7.10, 32.54], [-6.42, 32.93], [-7.18, 32.72], [-7.91, 32.20]], routeProgress: 0.02, routeDirection: 1, role: '空中训练目标', description: '用于展示本盖里尔空军基地周边空中目标态势的合成航迹。', color: '#4da8ff' }),
  target({ id: 'air-rmaf-oujda-01', name: '东部空域巡航目标 01', registration: 'RMAF-DEMO-02', category: '军用飞机', model: 'F-5E/F', operator: '摩洛哥皇家空军（演示）', country: '摩洛哥', region: '东方大区·乌季达附近空域', status: '巡航（模拟）', longitude: -1.96, latitude: 34.78, heading: 164, speed: 650, altitude: 7200, route: [[-1.96, 34.78], [-1.54, 34.32], [-1.28, 33.76], [-1.72, 34.22], [-1.96, 34.78]], routeProgress: 0.02, routeDirection: 1, role: '边境空域监视演示目标', description: '位于摩洛哥东部空域的合成目标，不代表实际飞行活动。', color: '#4da8ff' }),
  target({ id: 'air-rmaf-kenitra-01', name: '西北空域运输目标 01', registration: 'RMAF-DEMO-03', category: '军用飞机', model: 'C-130H', operator: '摩洛哥皇家空军（演示）', country: '摩洛哥', region: '拉巴特-塞拉-盖尼特拉大区', status: '转场（模拟）', longitude: -6.55, latitude: 34.36, heading: 28, speed: 520, altitude: 5800, route: [[-6.55, 34.36], [-6.20, 34.92], [-5.74, 35.42], [-6.18, 34.88], [-6.55, 34.36]], routeProgress: 0.02, routeDirection: 1, role: '运输航空演示目标', description: '用于展示盖尼特拉附近空域态势的合成运输机目标。', color: '#4da8ff' }),

  target({ id: 'electronic-oujda-01', name: '乌季达机动电子目标 E-01', registration: 'ELINT-MA-E01', category: '电子目标', model: '机动宽带辐射源', operator: '待确认', country: '摩洛哥', region: '东方大区·乌季达', status: '机动监测', longitude: -1.885, latitude: 34.690, heading: 218, speed: 62, altitude: 0, route: [[-1.885, 34.690], [-2.018, 34.590], [-2.104, 34.470], [-1.946, 34.548], [-1.885, 34.690]], routeProgress: 0.02, routeDirection: 1, role: '频谱监测', band: 'UHF/L 波段', coverage: '约 35 千米', description: '边境观察区内的机动电子目标，关联活动记录与移动轨迹。', color: '#ff9e64' }),
  target({ id: 'electronic-figuig-01', name: '菲吉格机动电子目标 E-02', registration: 'ELINT-MA-E02', category: '电子目标', model: '机动脉冲辐射源', operator: '待确认', country: '摩洛哥', region: '东方大区·菲吉格', status: '机动监测', longitude: -1.223, latitude: 32.112, heading: 302, speed: 54, altitude: 0, route: [[-1.223, 32.112], [-1.412, 32.184], [-1.574, 32.272], [-1.386, 32.198], [-1.223, 32.112]], routeProgress: 0.02, routeDirection: 1, role: '频谱监测', band: 'S 波段', coverage: '约 22 千米', description: '边境监控区内新增的机动辐射源，需核对出现时段及关联活动。', color: '#ff9e64' }),
  target({ id: 'electronic-nador-01', name: '纳祖尔沿岸机动电子目标 E-03', registration: 'ELINT-MA-E03', category: '电子目标', model: '机动海岸宽带辐射源', operator: '演示数据', country: '摩洛哥', region: '东方大区·纳祖尔沿岸', status: '机动监测（模拟）', longitude: -2.865, latitude: 35.205, heading: 248, speed: 48, altitude: 0, route: [[-2.865, 35.205], [-3.048, 35.144], [-3.214, 35.092], [-3.052, 35.158], [-2.865, 35.205]], routeProgress: 0.02, routeDirection: 1, role: '沿岸频谱监测', band: 'X 波段', coverage: '约 45 千米', description: '用于展示港区和沿岸机动电磁活动的合成目标。', color: '#ff9e64' }),

  target({ id: 'radar-oujda-01', name: '乌季达机动雷达目标 R-01', registration: 'RADAR-MA-R01', category: '雷达目标', model: '机动对空监视雷达', operator: '待确认', country: '摩洛哥', region: '东方大区·乌季达', status: '机动值勤', longitude: -1.940, latitude: 34.735, heading: 190, speed: 46, altitude: 0, route: [[-1.940, 34.735], [-1.988, 34.552], [-2.062, 34.382], [-1.972, 34.550], [-1.940, 34.735]], routeProgress: 0.02, routeDirection: 1, role: '空域监视', band: 'L 波段', coverage: '半径约 180 千米', description: '机动雷达目标，关联空域监视活动及移动轨迹。', color: '#f4c44f' }),
  target({ id: 'radar-nador-01', name: '纳祖尔机动雷达目标 R-02', registration: 'RADAR-MA-R02', category: '雷达目标', model: '机动海岸监视雷达', operator: '演示数据', country: '摩洛哥', region: '东方大区·纳祖尔', status: '机动值勤（模拟）', longitude: -2.925, latitude: 35.178, heading: 236, speed: 42, altitude: 0, route: [[-2.925, 35.178], [-3.116, 35.074], [-3.286, 34.994], [-3.102, 35.080], [-2.925, 35.178]], routeProgress: 0.02, routeDirection: 1, role: '海岸与港区监视', band: 'X 波段', coverage: '半径约 75 千米', description: '用于演示港口周边机动雷达目标的合成航迹。', color: '#f4c44f' }),
  target({ id: 'radar-tangier-01', name: '丹吉尔机动雷达目标 R-03', registration: 'RADAR-MA-R03', category: '雷达目标', model: '机动海峡监视雷达', operator: '演示数据', country: '摩洛哥', region: '丹吉尔-得土安-胡塞马大区', status: '机动值勤（模拟）', longitude: -5.535, latitude: 35.865, heading: 250, speed: 38, altitude: 0, route: [[-5.535, 35.865], [-5.726, 35.812], [-5.904, 35.766], [-5.716, 35.820], [-5.535, 35.865]], routeProgress: 0.02, routeDirection: 1, role: '海峡航道监视', band: 'X 波段', coverage: '直布罗陀海峡南岸', description: '用于展示海峡交通态势的机动合成目标。', color: '#f4c44f' }),

  target({ id: 'comm-oujda-01', name: '乌季达机动通信目标 C-01', registration: 'COM-MA-C01', category: '通信目标', model: '机动微波通信站', operator: '待确认', country: '摩洛哥', region: '东方大区·乌季达', status: '机动在线', longitude: -1.908, latitude: 34.671, heading: 226, speed: 58, altitude: 0, route: [[-1.908, 34.671], [-2.048, 34.522], [-2.174, 34.376], [-2.034, 34.532], [-1.908, 34.671]], routeProgress: 0.02, routeDirection: 1, role: '区域通信中继', band: '微波链路', coverage: '乌季达城区及东部走廊', description: '机动通信目标，关联通信活动、链路状态与移动轨迹。', color: '#58d6c7' }),
  target({ id: 'comm-figuig-01', name: '菲吉格机动通信目标 C-02', registration: 'COM-MA-C02', category: '通信目标', model: '机动边远中继站', operator: '演示数据', country: '摩洛哥', region: '东方大区·菲吉格', status: '机动在线（模拟）', longitude: -1.235, latitude: 32.105, heading: 292, speed: 52, altitude: 0, route: [[-1.235, 32.105], [-1.442, 32.188], [-1.628, 32.244], [-1.424, 32.176], [-1.235, 32.105]], routeProgress: 0.02, routeDirection: 1, role: '边境走廊通信中继', band: 'VHF/微波', coverage: '菲吉格绿洲及邻近道路', description: '合成机动通信节点，不对应具体运营商设施。', color: '#58d6c7' }),
  target({ id: 'comm-taza-01', name: '塔扎机动通信目标 C-03', registration: 'COM-MA-C03', category: '通信目标', model: '机动山地微波中继站', operator: '演示数据', country: '摩洛哥', region: '非斯-梅克内斯大区·塔扎', status: '机动在线（模拟）', longitude: -4.010, latitude: 34.235, heading: 270, speed: 44, altitude: 0, route: [[-4.010, 34.235], [-4.188, 34.248], [-4.356, 34.274], [-4.178, 34.246], [-4.010, 34.235]], routeProgress: 0.02, routeDirection: 1, role: '东西向骨干链路中继', band: '微波链路', coverage: '塔扎走廊', description: '用于展示山地机动通信链路的合成目标。', color: '#58d6c7' }),

  target({ id: 'comm-air-ident-01', name: '乌季达机载识别导航目标 C-04', registration: 'COM-MA-C04', category: '通信目标', model: '机载识别导航发射设备', operator: '待确认', country: '摩洛哥', region: '东方大区·乌季达空域', status: '空中监测', longitude: -1.87, latitude: 34.56, altitude: 7100, speed: 520, role: '识别导航信号观测', description: '关联融合飞行目标的识别与导航信号，状态按通信目标分别保存。', color: '#58d6c7' }),
  target({ id: 'comm-air-link-01', name: '乌季达机载数据链目标 C-05', registration: 'COM-MA-C05', category: '通信目标', model: '机载数据链发射设备', operator: '待确认', country: '摩洛哥', region: '东方大区·乌季达空域', status: '空中监测', longitude: -1.87, latitude: 34.56, altitude: 7100, speed: 520, role: '数据链信号观测', description: '关联融合飞行目标的数据链信号；已知频率集合不表示完整跳频顺序。', color: '#58d6c7' }),

  airport({ id: 'airport-marrakesh-rak', name: '马拉喀什梅纳拉机场', registration: 'GMMX / RAK', model: '大型国际机场', region: '马拉喀什-萨菲大区·马拉喀什', longitude: -8.035788, latitude: 31.604807, role: '国际旅游航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-casablanca-cmn', name: '穆罕默德五世国际机场', registration: 'GMMN / CMN', model: '大型国际机场', region: '卡萨布兰卡-塞塔特大区·卡萨布兰卡', longitude: -7.589970, latitude: 33.367500, role: '全国主要国际航空枢纽', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-agadir-aga', name: '阿加迪尔马西拉机场', registration: 'GMAD / AGA', model: '大型国际机场', region: '苏斯-马塞大区·阿加迪尔', longitude: -9.412003, latitude: 30.322478, role: '西南部国际旅游航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-tangier-tng', name: '丹吉尔伊本·白图泰机场', registration: 'GMTT / TNG', model: '大型国际机场', region: '丹吉尔-得土安-胡塞马大区·丹吉尔', longitude: -5.921459, latitude: 35.731741, role: '北部国际航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-rabat-rba', name: '拉巴特-塞拉机场', registration: 'GMME / RBA', model: '大型国际机场', region: '拉巴特-塞拉-盖尼特拉大区·拉巴特', longitude: -6.751520, latitude: 34.051498, role: '首都航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-fes-fez', name: '非斯赛斯国际机场', registration: 'GMFF / FEZ', model: '大型国际机场', region: '非斯-梅克内斯大区·赛斯', longitude: -4.977960, latitude: 33.927299, role: '非斯及中北部航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-oujda-oud', name: '乌季达安加德机场', registration: 'GMFO / OUD', model: '大型国际机场', region: '东方大区·乌季达', longitude: -1.926041, latitude: 34.789558, role: '东部边境地区航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-ouarzazate-ozz', name: '瓦尔扎扎特国际机场', registration: 'GMMZ / OZZ', model: '大型国际机场', region: '德拉-塔菲拉勒特大区·瓦尔扎扎特', longitude: -6.909430, latitude: 30.939100, role: '东南部旅游与区域航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-essaouira-esu', name: '索维拉莫加多尔机场', registration: 'GMMI / ESU', model: '中型机场', region: '马拉喀什-萨菲大区·索维拉', longitude: -9.681670, latitude: 31.397499, role: '大西洋沿岸旅游机场', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-nador-ndr', name: '纳祖尔阿鲁伊国际机场', registration: 'GMMW / NDR', model: '大型国际机场', region: '东方大区·阿鲁伊', longitude: -3.028210, latitude: 34.988800, role: '里夫山东部航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-tetouan-ttu', name: '得土安萨尼亚拉迈勒机场', registration: 'GMTN / TTU', model: '大型机场', region: '丹吉尔-得土安-胡塞马大区·得土安', longitude: -5.320020, latitude: 35.594299, role: '得土安及地中海沿岸航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-al-hoceima-ahu', name: '胡塞马谢里夫·伊德里西机场', registration: 'GMTA / AHU', model: '中型机场', region: '丹吉尔-得土安-胡塞马大区·胡塞马', longitude: -3.839520, latitude: 35.177101, role: '里夫中部沿海区域机场', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-errachidia-erh', name: '拉希迪耶穆莱阿里谢里夫机场', registration: 'GMFK / ERH', model: '中型机场', region: '德拉-塔菲拉勒特大区·拉希迪耶', longitude: -4.398330, latitude: 31.947500, role: '东南部区域航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-tit-mellil', name: '卡萨布兰卡蒂特迈利勒机场', registration: 'GMMT', model: '小型机场', region: '卡萨布兰卡-塞塔特大区·卡萨布兰卡', longitude: -7.465000, latitude: 33.597500, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-inezgane', name: '伊内兹甘机场', registration: 'GMAA', model: '小型机场', region: '苏斯-马塞大区·伊内兹甘', longitude: -9.546310, latitude: 30.381399, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-beni-mellal-bem', name: '贝尼迈拉勒机场', registration: 'GMMD / BEM', model: '大型机场', region: '贝尼迈拉勒-海尼夫拉大区·乌拉德亚伊什', longitude: -6.315905, latitude: 32.401895, role: '中部内陆区域机场', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-tan-tan-tta', name: '坦坦机场', registration: 'GMAT / TTA', model: '中型机场', region: '盖勒敏-农河大区·坦坦', longitude: -11.161749, latitude: 28.447563, role: '南部沿海区域机场', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-bouarfa-uar', name: '布阿尔法机场', registration: 'GMFB / UAR', model: '中型机场', region: '东方大区·布阿尔法', longitude: -1.983056, latitude: 32.514306, role: '东部内陆区域机场', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-kenitra-nna', name: '盖尼特拉空军基地机场', registration: 'GMMP / NNA', model: '军用机场', region: '拉巴特-塞拉-盖尼特拉大区·盖尼特拉', longitude: -6.595880, latitude: 34.298901, role: '军用航空设施', operator: '摩洛哥皇家空军', status: '现役' }),
  airport({ id: 'airport-meknes-mek', name: '梅克内斯巴萨廷机场', registration: 'GMFM / MEK', model: '军民用中型机场', region: '非斯-梅克内斯大区·梅克内斯', longitude: -5.515120, latitude: 33.879101, role: '区域及军用航空设施', status: '在册' }),
  airport({ id: 'airport-ben-slimane-gmd', name: '本苏莱曼机场', registration: 'GMMB / GMD', model: '小型机场', region: '卡萨布兰卡-塞塔特大区·本苏莱曼', longitude: -7.221450, latitude: 33.655399, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-guelmim-gln', name: '盖勒敏机场', registration: 'GMAG / GLN', model: '小型机场', region: '盖勒敏-农河大区·盖勒敏', longitude: -10.050300, latitude: 29.026699, role: '南部区域航空设施', status: '在册' }),
  airport({ id: 'airport-ifran', name: '伊夫兰机场', registration: 'GMFI', model: '小型机场', region: '非斯-梅克内斯大区·伊夫兰', longitude: -5.152900, latitude: 33.505299, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-sidi-slimane', name: '西迪斯利曼机场', registration: 'GMSL', model: '军用小型机场', region: '拉巴特-塞拉-盖尼特拉大区·西迪斯利曼', longitude: -6.050140, latitude: 34.230598, role: '军用航空设施', operator: '摩洛哥皇家空军', status: '现役' }),
  airport({ id: 'airport-zagora-ozg', name: '扎戈拉机场', registration: 'GMAZ / OZG', model: '大型机场', region: '德拉-塔菲拉勒特大区·扎戈拉', longitude: -5.860808, latitude: 30.265788, role: '东南部区域航空门户', operator: '摩洛哥国家机场管理局' }),
  airport({ id: 'airport-ouezzane', name: '韦赞机场', registration: 'GMFA', model: '小型机场', region: '丹吉尔-得土安-胡塞马大区·贝尼马利克', longitude: -5.635986, latitude: 34.793361, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-fes-sefrou-closed', name: '非斯塞夫鲁机场', registration: 'MA-0014', model: '已关闭机场', region: '非斯-梅克内斯大区·非斯', longitude: -4.965560, latitude: 34.008099, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-khouribga-air-base', name: '胡里卜盖空军基地机场', registration: 'MA-0006', model: '军用小型机场', region: '贝尼迈拉勒-海尼夫拉大区·胡里卜盖', longitude: -6.946100, latitude: 32.858210, role: '军用航空设施', operator: '摩洛哥皇家空军', status: '现役' }),
  airport({ id: 'airport-taouima-nador-closed', name: '陶伊马纳祖尔机场', registration: 'MA-0017', model: '已关闭机场', region: '东方大区·纳祖尔', longitude: -2.918673, latitude: 35.152986, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-taroudant', name: '塔鲁丹特机场', registration: 'GMMO', model: '小型机场', region: '苏斯-马塞大区·塔鲁丹特', longitude: -8.821549, latitude: 30.503487, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-taza', name: '塔扎机场', registration: 'GMFZ', model: '小型机场', region: '非斯-梅克内斯大区·塔扎', longitude: -3.947010, latitude: 34.231887, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-former-zagora-closed', name: '扎戈拉旧机场', registration: 'MA-0011', model: '已关闭机场', region: '德拉-塔菲拉勒特大区·扎戈拉', longitude: -5.866670, latitude: 30.320299, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-lakhmiss-narazane', name: '拉赫米斯恩阿拉扎内机场', registration: 'MA-0002', model: '小型机场', region: '苏斯-马塞大区·阿拉扎内', longitude: -8.636480, latitude: 30.497070, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-anfa-closed', name: '卡萨布兰卡安法机场', registration: 'MA-0012', model: '已关闭机场', region: '卡萨布兰卡-塞塔特大区·卡萨布兰卡', longitude: -7.661390, latitude: 33.553299, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-el-jadida-closed', name: '杰迪代机场', registration: 'MA-0013', model: '已关闭机场', region: '卡萨布兰卡-塞塔特大区·杰迪代', longitude: -8.516670, latitude: 33.233299, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-foum-zguid', name: '福姆兹吉德机场', registration: 'MA-0020', model: '小型机场', region: '苏斯-马塞大区·福姆兹吉德', longitude: -6.862440, latitude: 30.068540, role: '内陆简易航空设施', status: '在册' }),
  airport({ id: 'airport-merzouga', name: '梅尔祖卡机场', registration: 'MA-0019', model: '小型机场', region: '德拉-塔菲拉勒特大区·梅尔祖卡', longitude: -4.031690, latitude: 31.129610, role: '沙漠地区简易航空设施', status: '在册' }),
  airport({ id: 'airport-khouribga-west', name: '胡里卜盖西机场', registration: 'MA-0007', model: '小型机场', region: '贝尼迈拉勒-海尼夫拉大区·恩希拉', longitude: -7.084450, latitude: 32.876700, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-ben-guerir-air-base', name: '本盖里尔空军基地机场', registration: 'GMMG', model: '军用小型机场', region: '马拉喀什-萨菲大区·本盖里尔', longitude: -7.877885, latitude: 32.124889, role: '军用航空设施', operator: '摩洛哥皇家空军', status: '现役' }),
  airport({ id: 'airport-safi-closed', name: '萨菲机场', registration: 'MA-0015', model: '已关闭机场', region: '马拉喀什-萨菲大区·萨菲', longitude: -9.234266, latitude: 32.275414, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-sidi-ifni-closed', name: '西迪伊夫尼机场', registration: 'MA-0016', model: '已关闭机场', region: '盖勒敏-农河大区·西迪伊夫尼', longitude: -10.180278, latitude: 29.368889, role: '历史航空设施', status: '已关闭' }),
  airport({ id: 'airport-sidi-zouine', name: '西迪祖因机场', registration: 'MA-0009', model: '小型机场', region: '马拉喀什-萨菲大区·西迪祖因', longitude: -8.347680, latitude: 31.638330, role: '通用航空设施', status: '在册' }),
  airport({ id: 'airport-tata', name: '塔塔机场', registration: 'MA-0004', model: '小型机场', region: '苏斯-马塞大区·塔塔', longitude: -8.007671, latitude: 29.557381, role: '南部内陆简易航空设施', status: '在册' }),
  airport({ id: 'airport-casablanca-hospital-heliport', name: '谢赫哈利法医院直升机场', registration: 'MA-0001', model: '医院直升机场', region: '卡萨布兰卡-塞塔特大区·卡萨布兰卡', longitude: -7.667990, latitude: 33.551780, role: '医疗急救航空设施', operator: '谢赫哈利法·本·扎耶德医院', status: '在册' }),
  airport({ id: 'airport-beni-amir-heliport', name: '贝尼阿米尔直升机场', registration: 'MA-0005', model: '直升机场', region: '贝尼迈拉勒-海尼夫拉大区·特莱特乌拉德阿祖兹', longitude: -6.761160, latitude: 32.674060, role: '区域直升航空设施', status: '在册' }),

  target({ id: 'network-north-01', name: '北部通信网节点 N-01', registration: 'NET-MA-N01', category: '通信网', model: '区域骨干汇聚节点', operator: '演示数据', country: '摩洛哥', region: '丹吉尔-得土安-胡塞马大区', status: '正常（模拟）', longitude: -5.812, latitude: 35.755, role: '北部沿海骨干汇聚', coverage: '丹吉尔—得土安—胡塞马', description: '用于展示通信网拓扑的合成汇聚节点。', color: '#66a9ff' }),
  target({ id: 'network-east-01', name: '东部通信网节点 N-02', registration: 'NET-MA-N02', category: '通信网', model: '区域骨干汇聚节点', operator: '演示数据', country: '摩洛哥', region: '东方大区·乌季达', status: '正常（模拟）', longitude: -1.936, latitude: 34.665, role: '东部边境区域汇聚', coverage: '乌季达—纳祖尔—菲吉格', description: '用于展示东部通信网络连通状态的合成节点。', color: '#66a9ff' }),
  target({ id: 'network-central-01', name: '中部通信网节点 N-03', registration: 'NET-MA-N03', category: '通信网', model: '国家骨干交换节点', operator: '演示数据', country: '摩洛哥', region: '拉巴特-塞拉-盖尼特拉大区', status: '正常（模拟）', longitude: -6.835, latitude: 34.015, role: '国家骨干网中部交换', coverage: '拉巴特—卡萨布兰卡—非斯', description: '用于展示跨区域通信拓扑的合成核心节点。', color: '#66a9ff' }),
  target({ id: 'network-southwest-01', name: '西南通信网节点 N-04', registration: 'NET-MA-N04', category: '通信网', model: '区域骨干汇聚节点', operator: '演示数据', country: '摩洛哥', region: '苏斯-马塞大区·阿加迪尔', status: '正常（模拟）', longitude: -9.575, latitude: 30.410, role: '西南沿海骨干汇聚', coverage: '阿加迪尔及苏斯河谷', description: '用于展示西南地区通信网络态势的合成节点。', color: '#66a9ff' })
]
