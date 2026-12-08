// 开源航迹（ADS-B）全空域与场站实测样本数据集
// 仅保留常规航线走廊、重点空域（战术盘旋区 / 导航干扰区 / 低空盲区）及正常军民航迹样本
// 时间为协调世界时（UTC），坐标为 [经度, 纬度]，高度为英尺（ft），地速为节（kt），航向为度（°）

export const OBSERVATION_WINDOW = {
  label: '2026-11-30 ~ 2026-12-07',
  days: 8,
  badge: '8天连续实测样本',
  summary: '已剔除异常时间戳与单点误码碎片，关联 26 座核心机场与基地',
}

export const TZ_OPTIONS = [
  { offset: 1, label: '当地时间 (UTC+1)', short: 'UTC+1' },
  { offset: 8, label: '北京时间 (UTC+8)', short: 'UTC+8' },
  { offset: 0, label: '协调世界时 (UTC)', short: 'UTC' },
]

export const GIS_VIEWPORTS = {
  theater: { key: 'theater', label: '全战区视野', center: [8.5, 41.0], span: [46.0, 27.5] },
  west_med: { key: 'west_med', label: '西地中海', center: [1.5, 41.2], span: [19.0, 17.0] },
  central_med: { key: 'central_med', label: '中东地中海', center: [16.0, 38.2], span: [26.0, 14.5] },
}

export const COUNTRY_FILTER_OPTIONS = [
  { value: '', label: '全部注册国' },
  { value: 'DZ', label: '阿尔及利亚 (DZ)' },
  { value: 'FR', label: '法国 (FR)' },
  { value: 'ES', label: '西班牙 (ES)' },
  { value: 'IT', label: '意大利 (IT)' },
  { value: 'TR', label: '土耳其 (TR)' },
  { value: 'NATO', label: '北约多国 (NL/DE)' },
  { value: 'MAG', label: '摩洛哥/利比亚/马耳他' },
]

export const COUNTRY_NAME_MAP = {
  DZ: '阿尔及利亚 (DZ)',
  FR: '法国 (FR)',
  ES: '西班牙 (ES)',
  IT: '意大利 (IT)',
  TR: '土耳其 (TR)',
  NL: '北约机队/荷兰 (NL)',
  DE: '德国 (DE)',
  LB: '黎巴嫩 (LB)',
  MA: '摩洛哥 (MA)',
  LY: '利比亚 (LY)',
  MT: '马耳他 (MT)',
  DK: '丹麦湿租 (DK)',
  TN: '突尼斯 (TN)',
  SA: '沙特 (SA)',
  CY: '塞浦路斯 (CY)',
}

export const TYPE_CAT_META = {
  AIRLINER: { key: 'AIRLINER', label: '干支线客机 (B738/A320/A332)', short: '干支线客机', color: '#55abf8' },
  TANKER_TRANS: { key: 'TANKER_TRANS', label: '军用运输与加油机 (MRTT/IL76)', short: '军用运输/加油', color: '#fb923c' },
  ISR_PATROL: { key: 'ISR_PATROL', label: '特种巡逻与侦察机 (AT76/B350/GLF4)', short: '特种巡逻/侦察', color: '#f59e0b' },
  TRAINER_TAC: { key: 'TRAINER_TAC', label: '战术教练机 (PC21)', short: '战术教练机', color: '#eab308' },
}

export const ALT_BAND_OPTIONS = [
  { value: '', label: '全部高度层' },
  { value: 'LOW_MID', label: '中低空 (< 25,000 ft)' },
  { value: 'HIGH', label: '常规高空 (25,000–39,999 ft)' },
  { value: 'VHIGH', label: '超高空 (≥ 40,000 ft)' },
]

export const OD_STATE_OPTIONS = [
  { value: '', label: '全部起降状态' },
  { value: 'HAS_OD', label: '明确起降机场对 (公开OD)' },
  { value: 'NO_OD', label: '无公开起降 (本场盘旋/空域任务)' },
]

export const AIRCRAFT_TYPE_DESC = {
  B738: 'Boeing 737-800',
  B38M: 'Boeing 737 MAX 8',
  A332: 'Airbus A330-200 / MRTT',
  A321: 'Airbus A321-200',
  A21N: 'Airbus A321neo',
  A319: 'Airbus A319-100',
  A320: 'Airbus A320-200',
  E195: 'Embraer E195-E2',
  AT76: 'ATR 72-600 MP 海上巡逻型',
  B350: 'Beechcraft King Air 350ER ISR',
  PC21: 'Pilatus PC-21 战术教练机',
  IL76: 'Ilyushin Il-76TD 重型运输机',
  GLF4: 'Gulfstream IV 政务专机',
}

export const AIRCRAFT_REG_MAP = {
  '0a0044': '7T-VJV',
  '0a00e3': '7T-VKF',
  '0a00e4': '7T-VKG',
  '0a00e5': '7T-VKH',
  '0a008f': '7T-VKP',
  '0a00e6': '7T-VKL',
  '0a0091': '7T-VKJ',
  '452134': 'OY-JZI',
  '4bb068': 'TC-JTP',
  '4bb207': 'TC-LSH',
  '01808f': '5A-WLA',
  '4d23bb': '9H-MSA',
  '0180bf': '5A-MSB',
  '02008b': 'CN-ROZ',
  '0201a2': 'CN-MAX',
  '348305': 'EC-NPU',
  '3472c9': 'EC-NJI',
  '32002e': 'MM62313',
  '33fd5f': 'MM62299',
  '3b75a7': 'F-UJCT',
  '359643': 'E.27-19',
  '480c43': 'T-057',
  '0a4021': '7T-WIG',
  '0a4006': '7T-VPS',
  '748049': 'OD-MRL',
  '0a0075': '7T-VKQ',
  '394c05': 'F-HTVE',
  '3571d2': 'E.27-14',
  '3e8910': '54+18',
  '4400c9': 'OE-FZA',
}

// 26 座核心机场与军用基地底座字典
export const airports = [
  { id: 'DAAG', iata: 'ALG', name: '阿尔及尔胡阿里·布迈丁国际机场', country: 'DZ', coords: [3.2154, 36.691], nature: 'DUAL_USE', role: '国家民航枢纽与军用运输保障总站' },
  { id: 'DAAK', iata: '—', name: '布法里克空军基地 (Boufarik AB)', country: 'DZ', coords: [2.8761, 36.5458], nature: 'MILITARY', role: '阿空军伊尔-76/C-130战略运输与加油机主基地' },
  { id: 'DAOO', iata: 'ORN', name: '奥兰艾哈迈德·本·贝拉国际机场', country: 'DZ', coords: [-0.6212, 35.6239], nature: 'DUAL_USE', role: '阿尔及利亚西部核心干线与军民合用枢纽' },
  { id: 'DAOF', iata: 'TIN', name: '廷杜夫基地机场 (Tindouf)', country: 'DZ', coords: [-8.1671, 27.7004], nature: 'DUAL_USE', role: '西南战略前沿防空与重装投送基地' },
  { id: 'LFPO', iata: 'ORY', name: '巴黎奥利国际机场', country: 'FR', coords: [2.3794, 48.7233], nature: 'CIVIL', role: '法国往返北非马格里布方向第一大客运门户' },
  { id: 'LFPG', iata: 'CDG', name: '巴黎戴高乐国际机场', country: 'FR', coords: [2.5479, 49.0097], nature: 'CIVIL', role: '欧洲洲际航空核心枢纽' },
  { id: 'LFML', iata: 'MRS', name: '马赛普罗旺斯国际机场', country: 'FR', coords: [5.2214, 43.4393], nature: 'CIVIL', role: '法南地中海沿岸对阿航线高频枢纽' },
  { id: 'LFMI', iata: 'QIE', name: '伊斯特尔空军基地 (Istres AB)', country: 'FR', coords: [4.9242, 43.5236], nature: 'MILITARY', role: '法国空天军 A330 MRTT 战略加油机核心母港' },
  { id: 'LTFM', iata: 'IST', name: '伊斯坦布尔国际机场', country: 'TR', coords: [28.7519, 41.2753], nature: 'DUAL_USE', role: '欧亚非跨洲际核心枢纽与军政运输过境节点' },
  { id: 'OEMA', iata: 'MED', name: '麦地那穆罕默德亲王国际机场', country: 'SA', coords: [39.7051, 24.5534], nature: 'CIVIL', role: '北非宽体客机朝觐与远程客运终点站' },
  { id: 'OEJN', iata: 'JED', name: '吉达阿卜杜勒阿齐兹国王国际机场', country: 'SA', coords: [39.1565, 21.6796], nature: 'CIVIL', role: '红海东岸核心国际枢纽' },
  { id: 'HLLM', iata: 'MJI', name: '的黎波里米蒂加机场 (Mitiga)', country: 'LY', coords: [13.276, 32.8941], nature: 'DUAL_USE', role: '利比亚西部军民合用主力进出港机场' },
  { id: 'DTTA', iata: 'TUN', name: '突尼斯迦太基国际机场', country: 'TN', coords: [10.2272, 36.851], nature: 'DUAL_USE', role: '突尼斯首都国际枢纽与军运共用场站' },
  { id: 'GMMN', iata: 'CMN', name: '卡萨布兰卡穆罕默德五世机场', country: 'MA', coords: [-7.5899, 33.3675], nature: 'CIVIL', role: '摩洛哥最大国际干线枢纽' },
  { id: 'LEMD', iata: 'MAD', name: '马德里巴拉哈斯国际机场', country: 'ES', coords: [-3.5626, 40.4719], nature: 'CIVIL', role: '伊比利亚半岛核心国际航空枢纽' },
  { id: 'GCLP', iata: 'LPA', name: '大加那利国际机场', country: 'ES', coords: [-15.3866, 27.9319], nature: 'DUAL_USE', role: '大西洋东岸门户与海空搜救支点' },
  { id: 'LIRF', iata: 'FCO', name: '罗马菲乌米奇诺国际机场', country: 'IT', coords: [12.2389, 41.8003], nature: 'CIVIL', role: '意大利中地中海国际干线枢纽' },
  { id: 'LIPA', iata: 'AVB', name: '罗马外围军警巡逻起降基地', country: 'IT', coords: [12.445, 41.654], nature: 'MILITARY', role: '意大利海上巡逻与 ISR 特种机出动基地' },
  { id: 'LELC', iata: 'MJV', name: '圣哈维尔空军基地 (San Javier AB)', country: 'ES', coords: [-0.803, 37.775], nature: 'MILITARY', role: '西班牙空军飞行学院 PC-21 高频训练主基地' },
  { id: 'LERT', iata: 'ROZ', name: '罗塔海军航空站 (NAS Rota)', country: 'ES', coords: [-6.3497, 36.6452], nature: 'MILITARY', role: '直布罗陀西口联合海空战略支点' },
  { id: 'LICZ', iata: 'NSY', name: '锡戈内拉海军航空站 (NAS Sigonella)', country: 'IT', coords: [14.9224, 37.4017], nature: 'MILITARY', role: '北约中地中海核心侦察与保障基地' },
  { id: 'LICD', iata: 'LMP', name: '兰佩杜萨前沿机场 (Lampedusa)', country: 'IT', coords: [12.6181, 35.4979], nature: 'DUAL_USE', role: '西西里海峡南口前沿海空巡逻过站支点' },
  { id: 'LCRA', iata: 'AKT', name: '阿克罗蒂里皇家空军基地 (Akrotiri)', country: 'CY', coords: [32.9879, 34.5904], nature: 'MILITARY', role: '东地中海前沿侦察与加油基地' },
  { id: 'EDDK', iata: 'CGN', name: '科隆-波恩机场 / 北约前进基地', country: 'DE', coords: [7.1427, 50.8659], nature: 'DUAL_USE', role: '北约多国 MRTT 加油机队与跨区投送主基地' },
  { id: 'EHEH', iata: 'EIN', name: '埃因霍温空军基地', country: 'NL', coords: [5.3745, 51.4501], nature: 'DUAL_USE', role: '北约多国 MRTT 机队驻训母港' },
  { id: 'EYKA', iata: 'KUN', name: '考纳斯 / 波罗的海东翼前沿场站', country: 'NL', coords: [24.0848, 54.9639], nature: 'DUAL_USE', role: '北约东翼空中走廊前沿起降支点' },
]

// 8 条固定航线走廊 + 3 处战术盘旋重点区域
export const clusters = [
  {
    id: 'C_DAAG_LFPO',
    mode: 'CORRIDOR',
    title: '阿尔及尔 — 巴黎奥利 (DAAG → LFPO)',
    color: '#55abf8',
    mil: false,
    note: '相同起降机场对聚合通道：全天分布早、午、下午、晚 4 个发班波次，由 4 架客机轮换执飞 4 组呼号。',
    airportLink: 'DAAG',
  },
  {
    id: 'C_PARIS_DAAG',
    mode: 'CORRIDOR',
    title: '巴黎两场 — 阿尔及尔 (LFPO/PG → DAAG)',
    color: '#38bdf8',
    mil: false,
    note: '早高峰南向回程主走廊：06:45–08:50 连续两波次密集过境法南与西地中海，晚间另有夜航补班。',
    airportLink: 'DAAG',
  },
  {
    id: 'C_LTFM_DAAG',
    mode: 'CORRIDOR',
    title: '伊斯坦布尔 — 阿尔及尔 (LTFM ↔ DAAG)',
    color: '#10b981',
    mil: false,
    note: '横贯地中海东西向干线：由土航与阿航 3 架窄体机轮换执飞，集中在早间与午后两个时段过境。',
    airportLink: 'DAAG',
  },
  {
    id: 'C_DZ_SAUDI',
    mode: 'CORRIDOR',
    title: '阿尔及利亚 — 沙特麦地那/吉达',
    color: '#2dd4bf',
    mil: false,
    note: '单机多号典型样本：宽体机 0a0044 (7T-VJV) 交替使用 DAH328/329/462 三个呼号往返北非与沙特。',
    airportLink: 'DAAG',
  },
  {
    id: 'C_HLLM_DTTA',
    mode: 'CORRIDOR',
    title: '的黎波里米蒂加 — 突尼斯 (HLLM → DTTA)',
    color: '#818cf8',
    mil: false,
    note: '北非近海短途走廊：早间 06:30–08:00 连续两班北上突尼斯湾，午后单班补充。',
    airportLink: 'HLLM',
  },
  {
    id: 'C_GMMN_LFPO',
    mode: 'CORRIDOR',
    title: '卡萨布兰卡 — 巴黎奥利 (GMMN → LFPO)',
    color: '#a78bfa',
    mil: false,
    note: '摩洛哥北上法国固定通道：早班与午班各 1 波次纵贯西班牙内陆空域。',
    airportLink: 'GMMN',
  },
  {
    id: 'C_LEMD_GCLP',
    mode: 'CORRIDOR',
    title: '马德里 — 加那利群岛 (LEMD → GCLP)',
    color: '#60a5fa',
    mil: false,
    note: '西南大西洋高密度走廊：早晚双高峰固定航班组，航迹高度重合。',
    airportLink: 'LEMD',
  },
  {
    id: 'C_MIL_NATO',
    mode: 'CORRIDOR',
    title: '德国科隆 — 波兰/波罗的海东翼走廊',
    color: '#fb923c',
    mil: true,
    note: '未公开民航 OD，但起终坐标稳定落在科隆基地与东翼前沿，单机 480c43 轮换 MMF67/MMF41 往返。',
    airportLink: 'EDDK',
  },
  {
    id: 'C_MIL_SICILY',
    mode: 'ZONE',
    inferredTag: '海上巡逻作业区',
    title: '西西里海峡 · 海上长航时往复盘旋区',
    color: '#f59e0b',
    mil: true,
    zonePoly: [[11.2, 38.1], [15.9, 38.1], [15.9, 35.8], [11.2, 35.8]],
    zoneLabel: '海上往复区 · 西西里海峡',
    avgLoiter: '4h 56m',
    altBand: '15,000–27,000 ft',
    note: '无公开 OD，航迹在公海水域呈多趟平行折返（曲折度 >3.5）；执飞机型为意军警 AT76 与空军 B350，辅助研判为海上巡逻监控空域。',
    airportLink: 'LIPA',
  },
  {
    id: 'C_MIL_ISTRES',
    mode: 'ZONE',
    inferredTag: '空中加油跑马道',
    title: '法南普罗旺斯 · 恒高椭圆闭合盘旋区',
    color: '#fb923c',
    mil: true,
    zonePoly: [[1.6, 44.1], [5.1, 44.1], [5.1, 42.9], [1.6, 42.9]],
    zoneLabel: '椭圆盘旋区 · 法南 FL250',
    avgLoiter: '5h 25m',
    altBand: 'FL250 (25,000 ft)',
    note: '长轴约 85 km 椭圆闭合绕圈且高度波动 <150 ft；执飞机型为法国空天军 A332 MRTT 加油机，辅助研判为空中加油锚点。',
    airportLink: 'LFMI',
  },
  {
    id: 'C_MIL_LELC',
    mode: 'ZONE',
    inferredTag: '基地周边驻训区',
    title: '西班牙穆尔西亚西北 · 本场闭环盘旋区',
    color: '#eab308',
    mil: true,
    zonePoly: [[-2.35, 39.2], [-0.45, 39.2], [-0.45, 37.55], [-2.35, 37.55]],
    zoneLabel: '本场盘旋区 · LELC 西北',
    avgLoiter: '1h 18m',
    altBand: '4,300–22,100 ft',
    note: '单架 PC-21 教练机 359643 轮换 MRL11/19/31 呼号原场起降，高度在 4,300–22,100 ft 起伏且周末停飞，符合院校驻训空域特征。',
    airportLink: 'LELC',
  },
]

// 3 处电磁环境与信号覆盖重点区域（2 处导航干扰区 + 1 处常年低空盲区，全部关联常规过境航班）
export const ewZones = [
  {
    id: 'EW_EAST_MED',
    ewType: 'JAMMING',
    badge: '疑似卫星导航强干扰区',
    tone: 'danger',
    color: '#ef4444',
    title: '东地中海（塞浦路斯—黎以近海）多机导航失准区',
    shortLabel: '干扰区: 塞浦路斯—黎以近海',
    plainSummary: '实测该网格内 16 架过境飞机中有 13 架（81%）同时出现“卫星高度与气压表高度相差超 3,200 英尺、定位可信度评分跌至最低”，并非单机故障，研判存在持续卫星导航干扰源。',
    preventMisjudge: '航迹在此处出现的锯齿跳变或短暂漂移属于外部电磁环境影响，不应误判为航空器剧烈机动。',
    poly: [[31.2, 35.8], [35.8, 35.8], [35.8, 31.8], [31.2, 31.8]],
    center: [33.5, 33.8],
    span: [12.0, 8.0],
    passCount: 16,
    affectedCount: 13,
    affectedPct: 81,
    maxAltDiffFt: '3,850 ft',
    activeHours: [2, 2, 1, 1, 2, 3, 5, 7, 8, 9, 8, 7, 6, 7, 8, 9, 10, 9, 8, 6, 5, 4, 3, 2],
    peakNote: '全天持续存在，日间 08:00–18:00 航路繁忙期观测尤为密集',
    affectedFlights: [
      { flightId: '39144', hex: '33fd5f', cs: 'IAM1491', acType: 'B350', op: 'Italian Air Force', originAp: 'LIPA', destAp: 'LCRA', timeUtc: '10:44 UTC', symptom: '定位评分骤降至 0 · 卫星高度偏离 +3,400 ft' },
      { flightId: '71208', hex: '748049', cs: 'MEA435', acType: 'A321', op: 'Middle East Airlines', originAp: 'LCRA', destAp: 'LTFM', timeUtc: '11:18 UTC', symptom: '航迹横向偏移 14 km · 气压/卫星高度差 3,850 ft' },
      { flightId: '9007', hex: '4bb068', cs: 'THY7BH', acType: 'A321', op: 'Turkish Airlines', originAp: 'LTFM', destAp: 'DAAG', timeUtc: '05:10 UTC', symptom: '擦边过境时定位精度短暂降级 6 分钟后恢复' },
    ],
  },
  {
    id: 'EW_CENTRAL_MED',
    ewType: 'JAMMING',
    badge: '局部导航信号降级区',
    tone: 'warn',
    color: '#f97316',
    title: '中地中海（利比亚的黎波里外海）间歇性定位降级区',
    shortLabel: '干扰区: 的黎波里外海',
    plainSummary: '早午高峰多架南北向客机与海上巡逻机飞经北纬 33°–34.5° 海域时，集中出现卫星定位精度滑落与多点定位接管现象，研判为近岸局部电磁干扰外溢。',
    preventMisjudge: '仅影响卫星位置精度，气压高度与航向保持连续平稳。',
    poly: [[11.6, 34.6], [15.4, 34.6], [15.4, 32.7], [11.6, 32.7]],
    center: [13.5, 33.7],
    span: [11.0, 7.5],
    passCount: 14,
    affectedCount: 6,
    affectedPct: 43,
    maxAltDiffFt: '2,650 ft',
    activeHours: [0, 0, 0, 0, 1, 2, 4, 5, 4, 3, 4, 5, 3, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0],
    peakNote: '间歇性出现：集中于 06:00–13:00 时段，夜间基本平稳',
    affectedFlights: [
      { flightId: '211', hex: '01808f', cs: 'LWA800', acType: 'A319', op: 'Libyan Wings', originAp: 'HLLM', destAp: 'DTTA', timeUtc: '06:45 UTC', symptom: '离场爬升段定位评分跌至 4 · 卫星高度缺失' },
      { flightId: '11874', hex: '4d23bb', cs: 'MNS400', acType: 'A320', op: 'Medsky Airways', originAp: 'HLLM', destAp: 'DTTA', timeUtc: '07:31 UTC', symptom: '气压与卫星高度差 2,650 ft · 持续 9 分钟' },
      { flightId: '39617', hex: '32002e', cs: 'I2311', acType: 'AT76', op: 'Italian Guardia di Finanza', originAp: 'LIPA', destAp: 'LIPA', timeUtc: '11:29 UTC', symptom: '海峡南缘巡逻折返段退化为多点定位 (MLAT) 接续' },
    ],
  },
  {
    id: 'EW_SAHARA_BLIND',
    ewType: 'BLIND_SPOT',
    badge: '常年低空接收盲区',
    tone: 'muted',
    color: '#64748b',
    title: '北非内陆南缘 / 西撒哈拉低空地面站视距盲区带',
    shortLabel: '盲区: 北非内陆低空带',
    plainSummary: '受地面 ADS-B 接收站分布稀疏与地球曲率限制，航空器在该地带下降至 18,000 英尺以下信号自然衰减消失，属于物理覆盖边界而非目标失联。',
    preventMisjudge: '在此灰区边界高度 >15,000 ft 断联属常规覆盖截断，标注覆盖边界用于消除误判。',
    poly: [[-8.8, 30.8], [9.6, 30.8], [9.6, 26.2], [-8.8, 26.2]],
    center: [0.4, 29.5],
    span: [24.0, 13.0],
    passCount: 22,
    affectedCount: 19,
    affectedPct: 86,
    maxAltDiffFt: '无高度冲突 (纯视距衰减)',
    activeHours: [1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 3, 3, 4, 4, 3, 3, 2, 2, 2, 1, 1, 1],
    peakNote: '全天固定物理视距边界，低空进出 DAOF 等西南场站必经此带',
    affectedFlights: [
      { flightId: '69420', hex: '0a4021', cs: 'DZA204', acType: 'IL76', op: 'Algerian Air Force', originAp: 'DAAK', destAp: 'DAOF', timeUtc: '10:38 UTC', symptom: '下降穿越 17,500 ft 进入接收视距阴影自然断联' },
      { flightId: '69105', hex: '0a4006', cs: '7TVPS', acType: 'GLF4', op: 'Government of Algeria', originAp: 'DAAG', destAp: 'LFPO', timeUtc: '08:15 UTC', symptom: '北部沿海信号满格，南向内陆段仅高空巡航可见' },
    ],
  },
]

// 全量常规航迹样本（彻底移除全部异常情况架次）
export const rawSessions = [
  // --- C_DAAG_LFPO ---
  {
    id: '14717', clusterId: 'C_DAAG_LFPO', hex: '0a00e3', acType: 'B738', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH1010', route: 'DAAG → LFPO', originAp: 'DAAG', destAp: 'LFPO', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 5,
    pts: [['08:39', 36.85, 3.26, 4200, 220, 15], ['08:52', 38.25, 3.78, 32500, 395, 12], ['09:08', 39.85, 4.15, 36000, 390, 9], ['09:26', 41.6, 4.55, 36000, 398, 5], ['09:44', 43.5, 4.62, 36000, 408, 355], ['10:05', 45.45, 4.35, 36000, 415, 352], ['10:26', 47.28, 3.62, 27200, 405, 336], ['10:40', 48.42, 2.95, 8900, 275, 335], ['10:52', 48.72, 2.37, 150, 132, 345]],
  },
  {
    id: '11205', clusterId: 'C_DAAG_LFPO', hex: '0a0044', acType: 'A332', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH1004', route: 'DAAG → LFPO', originAp: 'DAAG', destAp: 'LFPO', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 6,
    pts: [['11:32', 37.31, 3.39, 17250, 388, 20], ['11:42', 38.37, 3.89, 33275, 388, 14], ['11:52', 39.47, 4.14, 36000, 374, 9], ['12:07', 40.96, 4.48, 36000, 383, 10], ['12:19', 42.27, 4.85, 36000, 393, 355], ['12:34', 43.88, 4.67, 36000, 409, 355], ['12:49', 45.65, 4.46, 36000, 413, 355], ['13:04', 47.34, 3.74, 28800, 423, 337], ['13:17', 48.49, 3.01, 8725, 282, 335], ['13:32', 48.73, 2.37, 0, 120, 345]],
  },
  {
    id: '22189', clusterId: 'C_DAAG_LFPO', hex: '452134', acType: 'B738', typeCat: 'AIRLINER', countryIso: 'DK', hasOd: true, op: 'Air Algerie (湿租)',
    cs: 'DAH1006', route: 'DAAG → LFPO', originAp: 'DAAG', destAp: 'LFPO', mil: false, days: [1, 2, 3, 4, 5, 6], cnt: 4,
    pts: [['15:00', 37.1, 3.3, 11200, 320, 18], ['15:18', 38.92, 4.02, 36000, 402, 10], ['15:40', 41.35, 4.52, 36000, 410, 358], ['16:04', 43.95, 4.6, 36000, 418, 354], ['16:28', 46.3, 4.12, 35000, 415, 342], ['16:48', 48.1, 3.15, 14800, 310, 334], ['17:04', 48.72, 2.37, 0, 128, 344]],
  },
  {
    id: '26850', clusterId: 'C_DAAG_LFPO', hex: '0a00e4', acType: 'B38M', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH1008', route: 'DAAG → LFPO', originAp: 'DAAG', destAp: 'LFPO', mil: false, days: [2, 3, 4, 5, 6, 7], cnt: 4,
    pts: [['18:11', 37.02, 3.28, 9800, 310, 16], ['18:30', 39.15, 4.05, 36000, 398, 10], ['18:54', 41.82, 4.65, 36000, 404, 356], ['19:16', 44.2, 4.58, 36000, 412, 354], ['19:40', 46.62, 3.95, 34200, 418, 340], ['19:56', 48.24, 3.06, 11500, 295, 335], ['20:09', 48.72, 2.37, 100, 135, 343]],
  },

  // --- C_PARIS_DAAG ---
  {
    id: '1656', clusterId: 'C_PARIS_DAAG', hex: '0a00e5', acType: 'B38M', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH1009', route: 'LFPO → DAAG', originAp: 'LFPO', destAp: 'DAAG', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 5,
    pts: [['06:48', 48.74, 2.38, 400, 145, 190], ['06:59', 48.39, 2.24, 10925, 327, 191], ['07:09', 47.21, 2.37, 30100, 470, 174], ['07:22', 45.56, 2.6, 37000, 492, 174], ['07:32', 44.13, 2.78, 37000, 498, 174], ['07:42', 42.7, 2.96, 37000, 505, 175], ['07:53', 41.18, 3.05, 37000, 511, 177], ['08:04', 39.69, 3.12, 37000, 512, 179], ['08:25', 37.18, 3.23, 8200, 290, 175]],
  },
  {
    id: '1559', clusterId: 'C_PARIS_DAAG', hex: '0a008f', acType: 'B738', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH1231', route: 'LFPG → DAAG', originAp: 'LFPG', destAp: 'DAAG', mil: false, days: [1, 2, 3, 4, 5, 6], cnt: 5,
    pts: [['07:18', 48.99, 2.49, 2650, 157, 265], ['07:27', 48.38, 2.22, 21775, 396, 185], ['07:36', 47.3, 2.36, 34875, 466, 174], ['07:46', 45.95, 2.54, 37000, 478, 174], ['07:55', 44.74, 2.7, 37000, 483, 174], ['08:04', 43.56, 2.85, 37000, 490, 174], ['08:28', 40.4, 3.08, 37000, 485, 178], ['08:48', 37.35, 3.24, 10400, 340, 176]],
  },
  {
    id: '60687', clusterId: 'C_PARIS_DAAG', hex: '0a00e6', acType: 'B738', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH1013', route: 'LFPG → DAAG', originAp: 'LFPG', destAp: 'DAAG', mil: false, days: [1, 3, 4, 5, 6, 7], cnt: 4,
    pts: [['21:29', 49.0, 2.6, 200, 156, 83], ['21:42', 48.15, 2.3, 25275, 408, 174], ['21:59', 45.95, 2.58, 37000, 448, 175], ['22:15', 44.11, 2.8, 37000, 426, 175], ['22:31', 42.24, 2.98, 37000, 433, 178], ['22:48', 40.11, 3.07, 37000, 454, 178], ['23:02', 38.35, 3.14, 29425, 449, 178], ['23:10', 37.41, 3.25, 11375, 370, 168]],
  },

  // --- C_LTFM_DAAG ---
  {
    id: '9007', clusterId: 'C_LTFM_DAAG', hex: '4bb068', acType: 'A321', typeCat: 'AIRLINER', countryIso: 'TR', hasOd: true, op: 'Turkish Airlines',
    cs: 'THY7BH', route: 'LTFM → DAAG', originAp: 'LTFM', destAp: 'DAAG', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 5,
    pts: [['04:50', 41.68, 28.35, 16500, 390, 288], ['05:25', 43.12, 21.55, 32000, 495, 272], ['06:00', 42.18, 14.74, 32000, 470, 252], ['06:35', 41.14, 10.63, 33000, 475, 250], ['07:05', 39.37, 6.71, 33000, 488, 224], ['07:22', 37.96, 4.95, 33000, 486, 224], ['07:32', 37.13, 3.96, 17100, 370, 223]],
  },
  {
    id: '18968', clusterId: 'C_LTFM_DAAG', hex: '4bb207', acType: 'A21N', typeCat: 'AIRLINER', countryIso: 'TR', hasOd: true, op: 'Turkish Airlines',
    cs: 'THY5EC', route: 'LTFM → DAAG', originAp: 'LTFM', destAp: 'DAAG', mil: false, days: [1, 2, 3, 4, 5, 6], cnt: 5,
    pts: [['12:14', 41.68, 28.35, 16950, 394, 289], ['12:40', 43.01, 24.21, 32000, 507, 273], ['12:54', 43.13, 21.58, 32025, 501, 272], ['13:19', 42.65, 16.96, 31975, 485, 258], ['13:44', 41.69, 12.71, 31950, 465, 251], ['14:11', 40.51, 8.3, 33025, 484, 249], ['14:23', 39.37, 6.71, 33000, 492, 224], ['14:38', 37.96, 4.95, 33000, 492, 224], ['14:47', 37.13, 3.96, 17350, 374, 223]],
  },
  {
    id: '16293', clusterId: 'C_LTFM_DAAG', hex: '0a0091', acType: 'B738', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH3016', route: 'DAAG → LTFM', originAp: 'DAAG', destAp: 'LTFM', mil: false, days: [1, 2, 3, 4, 5, 7], cnt: 5,
    pts: [['09:50', 37.13, 3.96, 16200, 382, 44], ['10:25', 40.51, 8.3, 35000, 468, 69], ['11:02', 41.69, 12.71, 35000, 472, 71], ['11:45', 42.65, 16.96, 35000, 480, 78], ['12:24', 43.01, 24.21, 35000, 488, 94], ['13:04', 41.68, 28.35, 14800, 355, 108]],
  },

  // --- C_DZ_SAUDI ---
  {
    id: '14879', clusterId: 'C_DZ_SAUDI', hex: '0a0044', acType: 'A332', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH329', route: 'OEMA → DAAG', originAp: 'OEMA', destAp: 'DAAG', mil: false, days: [2, 3, 4, 5, 6], cnt: 4,
    pts: [['08:48', 35.46, 17.42, 40000, 433, 278], ['09:12', 35.84, 13.91, 40000, 444, 276], ['09:41', 36.29, 9.43, 40000, 454, 277], ['09:52', 36.41, 7.77, 40000, 461, 271], ['10:06', 36.43, 5.51, 40000, 461, 270], ['10:18', 36.42, 3.57, 39275, 476, 268], ['10:29', 36.37, 1.77, 30050, 504, 267]],
  },
  {
    id: '42565', clusterId: 'C_DZ_SAUDI', hex: '0a0044', acType: 'A332', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH328', route: 'DAOO → OEMA', originAp: 'DAOO', destAp: 'OEMA', mil: false, days: [1, 3, 4, 5, 7], cnt: 4,
    pts: [['09:47', 35.96, 0.32, 16950, 369, 66], ['10:10', 36.55, 3.52, 36975, 447, 92], ['10:45', 36.33, 8.93, 36975, 467, 97], ['11:06', 35.98, 12.38, 36975, 488, 95], ['11:25', 35.68, 15.53, 36975, 503, 97], ['11:46', 35.22, 19.22, 36975, 530, 99], ['12:16', 33.94, 24.51, 36975, 541, 133]],
  },
  {
    id: '21207', clusterId: 'C_DZ_SAUDI', hex: '0a0044', acType: 'A332', typeCat: 'AIRLINER', countryIso: 'DZ', hasOd: true, op: 'Air Algerie',
    cs: 'DAH462', route: 'DAOO → OEJN', originAp: 'DAOO', destAp: 'OEJN', mil: false, days: [1, 2, 4, 6], cnt: 4,
    pts: [['14:14', 35.58, -0.85, 7950, 249, 48], ['14:41', 36.2, 2.67, 38275, 435, 80], ['14:59', 36.44, 5.41, 39000, 472, 90], ['15:23', 36.28, 9.49, 39000, 494, 97], ['15:43', 35.95, 12.81, 39000, 511, 95], ['16:05', 35.59, 16.68, 39000, 525, 97], ['16:20', 35.27, 19.32, 39000, 535, 99]],
  },

  // --- C_HLLM_DTTA ---
  {
    id: '211', clusterId: 'C_HLLM_DTTA', hex: '01808f', acType: 'A319', typeCat: 'AIRLINER', countryIso: 'LY', hasOd: true, op: 'Libyan Wings',
    cs: 'LWA800', route: 'HLLM → DTTA', originAp: 'HLLM', destAp: 'DTTA', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 6,
    pts: [['06:38', 33.08, 12.96, 13550, 335, 305], ['06:45', 33.49, 12.27, 30375, 387, 304], ['06:52', 33.93, 11.54, 34000, 398, 325], ['06:59', 34.69, 11.2, 34025, 411, 340], ['07:06', 35.45, 10.87, 29925, 385, 340], ['07:14', 36.19, 10.58, 18175, 338, 353]],
  },
  {
    id: '11874', clusterId: 'C_HLLM_DTTA', hex: '4d23bb', acType: 'A320', typeCat: 'AIRLINER', countryIso: 'MT', hasOd: true, op: 'Medsky Airways',
    cs: 'MNS400', route: 'HLLM → DTTA', originAp: 'HLLM', destAp: 'DTTA', mil: false, days: [2, 3, 4, 5, 6], cnt: 5,
    pts: [['07:23', 33.12, 12.91, 14200, 338, 305], ['07:31', 33.71, 11.9, 34000, 388, 304], ['07:39', 34.48, 11.3, 34000, 406, 340], ['07:48', 35.36, 10.91, 31200, 392, 340], ['07:57', 36.22, 10.56, 17400, 332, 352]],
  },
  {
    id: '20962', clusterId: 'C_HLLM_DTTA', hex: '0180bf', acType: 'A320', typeCat: 'AIRLINER', countryIso: 'LY', hasOd: true, op: 'Medsky Airways',
    cs: 'MNS402', route: 'HLLM → DTTA', originAp: 'HLLM', destAp: 'DTTA', mil: false, days: [1, 3, 5, 7], cnt: 4,
    pts: [['14:02', 33.1, 12.95, 13900, 330, 305], ['14:12', 33.85, 11.68, 34000, 395, 310], ['14:24', 35.05, 11.04, 34000, 408, 340], ['14:36', 36.2, 10.58, 17900, 336, 352]],
  },

  // --- C_GMMN_LFPO ---
  {
    id: '377', clusterId: 'C_GMMN_LFPO', hex: '02008b', acType: 'B738', typeCat: 'AIRLINER', countryIso: 'MA', hasOd: true, op: 'Royal Air Maroc',
    cs: 'RAM760R', route: 'GMMN → LFPO', originAp: 'GMMN', destAp: 'LFPO', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 6,
    pts: [['07:29', 34.13, -7.17, 20475, 379, 23], ['07:55', 36.82, -5.95, 36000, 434, 13], ['08:28', 39.75, -4.42, 36000, 438, 23], ['09:02', 43.01, -2.09, 36000, 448, 31], ['09:38', 46.2, 0.28, 35575, 465, 23], ['10:16', 48.73, 2.37, 250, 138, 343]],
  },
  {
    id: '18617', clusterId: 'C_GMMN_LFPO', hex: '0201a2', acType: 'B38M', typeCat: 'AIRLINER', countryIso: 'MA', hasOd: true, op: 'Royal Air Maroc',
    cs: 'RAM764B', route: 'GMMN → LFPO', originAp: 'GMMN', destAp: 'LFPO', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 6,
    pts: [['11:51', 34.13, -7.17, 20475, 379, 23], ['12:15', 36.82, -5.95, 36000, 434, 13], ['12:42', 39.75, -4.42, 36000, 438, 23], ['13:12', 43.01, -2.09, 36000, 448, 31], ['13:40', 46.2, 0.28, 35575, 465, 23], ['14:11', 48.79, 2.75, 3750, 261, 287], ['14:23', 48.73, 2.37, 0, 120, 343]],
  },

  // --- C_LEMD_GCLP ---
  {
    id: '3761', clusterId: 'C_LEMD_GCLP', hex: '348305', acType: 'E195', typeCat: 'AIRLINER', countryIso: 'ES', hasOd: true, op: 'Binter Canarias',
    cs: 'IBB37VK', route: 'LEMD → GCLP', originAp: 'LEMD', destAp: 'GCLP', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 12,
    pts: [['06:43', 39.47, -3.87, 32700, 456, 225], ['07:05', 37.83, -6.36, 37000, 430, 229], ['07:22', 36.64, -8.23, 37025, 424, 234], ['07:45', 34.49, -10.83, 37000, 432, 221]],
  },
  {
    id: '62589', clusterId: 'C_LEMD_GCLP', hex: '3472c9', acType: 'A321', typeCat: 'AIRLINER', countryIso: 'ES', hasOd: true, op: 'Iberia Express',
    cs: 'IBS1633', route: 'LEMD → GCLP', originAp: 'LEMD', destAp: 'GCLP', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 14,
    pts: [['16:37', 39.47, -3.87, 32700, 456, 225], ['16:58', 37.83, -6.36, 37000, 430, 229], ['17:14', 36.64, -8.23, 37025, 424, 234], ['17:39', 34.49, -10.83, 37000, 432, 221]],
  },

  // --- C_MIL_NATO ---
  {
    id: '15407', clusterId: 'C_MIL_NATO', hex: '480c43', acType: 'A332', typeCat: 'TANKER_TRANS', countryIso: 'NL', hasOd: false, op: 'NATO MMF 多国机队',
    cs: 'MMF67', route: 'EDDK → 波罗的海东翼', originAp: 'EDDK', destAp: 'EYKA', mil: true, days: [1, 2, 3, 4, 5], cnt: 4,
    pts: [['09:12', 50.87, 7.12, 0, 14, 0], ['09:29', 50.88, 7.62, 10900, 338, 55], ['09:45', 51.74, 10.5, 38050, 455, 66], ['10:04', 52.64, 14.05, 41000, 440, 69], ['10:21', 53.29, 17.09, 41000, 432, 71], ['10:39', 53.95, 20.71, 41000, 440, 74], ['10:56', 54.57, 23.72, 10225, 300, 56], ['11:09', 54.97, 24.13, 150, 127, 264]],
  },
  {
    id: '47599', clusterId: 'C_MIL_NATO', hex: '480c43', acType: 'A332', typeCat: 'TANKER_TRANS', countryIso: 'NL', hasOd: false, op: 'NATO MMF 多国机队',
    cs: 'MMF41', route: '波兰东翼 → EDDK (午后返航)', originAp: 'EYKA', destAp: 'EDDK', mil: true, days: [2, 4, 5, 6], cnt: 3,
    pts: [['13:46', 50.11, 22.03, 75, 127, 271], ['14:04', 50.53, 19.31, 40000, 420, 285], ['14:23', 51.07, 15.95, 40000, 415, 282], ['14:43', 51.42, 12.3, 40000, 417, 276], ['15:00', 51.42, 9.09, 26175, 408, 246], ['15:14', 51.08, 7.18, 5300, 222, 278], ['15:24', 50.87, 7.15, 0, 9, 0]],
  },

  // --- C_MIL_SICILY ---
  {
    id: '39617', clusterId: 'C_MIL_SICILY', hex: '32002e', acType: 'AT76', typeCat: 'ISR_PATROL', countryIso: 'IT', hasOd: false, op: 'Italian Guardia di Finanza',
    cs: 'I2311', route: 'LIPA → 西西里海峡往复盘旋', originAp: 'LIPA', destAp: 'LIPA', mil: true, days: [1, 2, 3, 4, 5], cnt: 4,
    pts: [['07:49', 41.65, 12.45, 250, 123, 134], ['08:07', 40.63, 12.4, 15000, 221, 189], ['08:24', 39.63, 12.18, 15000, 218, 189], ['09:12', 37.26, 13.14, 15000, 201, 122], ['09:30', 36.73, 14.19, 15000, 177, 31], ['10:03', 37.03, 13.04, 15000, 200, 301], ['10:31', 37.85, 11.52, 15000, 200, 309], ['11:07', 36.78, 12.75, 15000, 197, 113], ['11:29', 36.35, 12.93, 15000, 202, 293], ['12:00', 36.48, 11.87, 15000, 197, 115], ['13:29', 37.58, 15.79, 15000, 253, 273], ['13:43', 37.44, 14.71, 4450, 178, 83]],
  },
  {
    id: '39144', clusterId: 'C_MIL_SICILY', hex: '33fd5f', acType: 'B350', typeCat: 'ISR_PATROL', countryIso: 'IT', hasOd: false, op: 'Italian Air Force (ISR)',
    cs: 'IAM1491', route: 'LIPA → 中东地中海远海巡逻', originAp: 'LIPA', destAp: 'LCRA', mil: true, days: [1, 3, 4, 5], cnt: 3,
    pts: [['07:21', 41.65, 12.46, 350, 148, 133], ['07:39', 41.35, 13.37, 25850, 193, 113], ['07:56', 40.9, 14.69, 27000, 250, 114], ['08:31', 39.84, 17.61, 27000, 267, 116], ['08:51', 39.09, 19.3, 27000, 277, 124], ['09:35', 37.3, 22.97, 27000, 272, 102], ['10:09', 36.68, 26.23, 27000, 299, 104], ['10:44', 35.86, 29.88, 27000, 322, 106], ['11:20', 34.69, 32.59, 1500, 117, 292]],
  },
  {
    id: '133675', clusterId: 'C_MIL_SICILY', hex: '32002e', acType: 'AT76', typeCat: 'ISR_PATROL', countryIso: 'IT', hasOd: false, op: 'Italian Guardia di Finanza',
    cs: 'I2311', route: 'LICD 兰佩杜萨 → 西西里海峡午后接力巡逻', originAp: 'LICD', destAp: 'LIPA', mil: true, days: [2, 4, 5], cnt: 3,
    pts: [['15:37', 35.5, 12.62, 200, 132, 45], ['16:09', 36.47, 13.62, 14500, 218, 82], ['16:32', 36.06, 15.24, 14500, 224, 108], ['16:58', 35.85, 16.76, 13675, 212, 96], ['17:38', 37.09, 16.39, 12475, 215, 342], ['18:03', 38.34, 15.29, 16000, 240, 328], ['18:46', 40.73, 13.05, 10700, 226, 318], ['19:05', 41.64, 12.46, 150, 128, 312]],
  },

  // --- C_MIL_ISTRES ---
  {
    id: '40006', clusterId: 'C_MIL_ISTRES', hex: '3b75a7', acType: 'A332', typeCat: 'TANKER_TRANS', countryIso: 'FR', hasOd: false, op: 'French Air Force (MRTT)',
    cs: 'FAF4132', route: 'LFMI ↔ 法南 FL250 椭圆盘旋区', originAp: 'LFMI', destAp: 'LFMI', mil: true, days: [1, 2, 4, 5], cnt: 4,
    pts: [['08:08', 43.67, 4.85, 3100, 258, 357], ['08:28', 43.66, 3.03, 25000, 456, 240], ['08:48', 43.18, 2.24, 25000, 440, 177], ['09:08', 43.58, 2.58, 25000, 431, 341], ['09:28', 43.66, 2.45, 25000, 425, 286], ['09:47', 43.26, 2.58, 25000, 431, 0], ['10:08', 43.42, 2.51, 25000, 437, 61], ['10:51', 43.7, 1.29, 1275, 147, 143], ['11:43', 47.6, 5.12, 18000, 376, 41], ['13:33', 43.46, 4.91, 1075, 162, 150]],
  },

  // --- C_MIL_LELC ---
  {
    id: '4095', clusterId: 'C_MIL_LELC', hex: '359643', acType: 'PC21', typeCat: 'TRAINER_TAC', countryIso: 'ES', hasOd: false, op: '西班牙空军第79联队',
    cs: 'MRL19', route: 'LELC 本场闭环 · 山区高低机动', originAp: 'LELC', destAp: 'LELC', mil: true, days: [1, 2, 3, 4, 5], cnt: 4,
    pts: [['07:45', 37.77, -0.82, 100, 154, 220], ['07:52', 37.92, -0.96, 19500, 212, 329], ['07:58', 38.32, -1.35, 21075, 325, 323], ['08:04', 38.75, -1.8, 17475, 309, 315], ['08:10', 39.12, -2.21, 16450, 281, 332], ['08:23', 38.96, -1.7, 4300, 126, 276], ['08:42', 38.17, -1.13, 8875, 255, 115], ['08:54', 37.95, -0.53, 3675, 192, 216], ['09:01', 37.79, -0.79, 100, 133, 226]],
  },
  {
    id: '13768', clusterId: 'C_MIL_LELC', hex: '359643', acType: 'PC21', typeCat: 'TRAINER_TAC', countryIso: 'ES', hasOd: false, op: '西班牙空军第79联队',
    cs: 'MRL11', route: 'LELC 西北空域 3 圈闭合盘旋', originAp: 'LELC', destAp: 'LELC', mil: true, days: [1, 2, 4, 5], cnt: 5,
    pts: [['08:10', 38.29, -1.35, 22025, 302, 210], ['08:17', 38.21, -1.39, 22050, 293, 145], ['08:22', 38.05, -1.18, 22075, 338, 195], ['08:26', 37.77, -1.42, 22000, 285, 355], ['08:30', 38.1, -1.42, 22075, 288, 48], ['08:34', 38.28, -1.15, 22100, 307, 138], ['08:38', 37.97, -0.94, 22125, 328, 140], ['08:42', 37.73, -0.68, 10575, 250, 45], ['08:55', 37.93, -0.61, 2850, 165, 225], ['09:00', 37.79, -0.79, 0, 125, 220]],
  },
  {
    id: '4096', clusterId: 'C_MIL_LELC', hex: '359643', acType: 'PC21', typeCat: 'TRAINER_TAC', countryIso: 'ES', hasOd: false, op: '西班牙空军第79联队',
    cs: 'MRL31', route: 'LELC 午间本场盘旋科目', originAp: 'LELC', destAp: 'LELC', mil: true, days: [1, 3, 5], cnt: 4,
    pts: [['09:50', 37.77, -0.82, 175, 168, 225], ['09:58', 37.6, -0.88, 17025, 272, 29], ['10:15', 38.15, -1.35, 17000, 306, 193], ['10:25', 38.18, -1.87, 16675, 301, 262], ['10:44', 38.26, -1.66, 18050, 228, 77], ['11:01', 38.4, -1.6, 18000, 241, 112], ['11:19', 38.11, -1.22, 16075, 306, 123], ['11:28', 37.8, -0.8, 0, 134, 198]],
  },

  // --- 其他独立常规过境样本（用于支撑电磁干扰区与盲区过境核验，均非异常事件） ---
  {
    id: '69105', clusterId: null, hex: '0a4006', acType: 'GLF4', typeCat: 'ISR_PATROL', countryIso: 'DZ', hasOd: true, op: 'Government of Algeria',
    cs: '7TVPS', route: 'DAAG → LFPO (政务专包机)', originAp: 'DAAG', destAp: 'LFPO', mil: true, days: [1, 5], cnt: 2,
    pts: [['08:15', 36.69, 3.22, 400, 162, 12], ['08:38', 39.8, 3.62, 41000, 478, 8], ['09:12', 44.15, 3.28, 41000, 482, 354], ['09:50', 48.72, 2.36, 250, 136, 342]],
  },
  {
    id: '71208', clusterId: null, hex: '748049', acType: 'A321', typeCat: 'AIRLINER', countryIso: 'LB', hasOd: true, op: 'Middle East Airlines',
    cs: 'MEA435', route: 'LCRA → LTFM (东地中海常规客运)', originAp: 'LCRA', destAp: 'LTFM', mil: false, days: [1, 2, 3, 4, 5, 6, 7], cnt: 6,
    pts: [['11:02', 34.59, 32.99, 900, 180, 340], ['11:18', 35.42, 33.65, 26400, 415, 332], ['11:42', 37.85, 31.2, 34000, 456, 325], ['12:15', 41.26, 28.74, 300, 138, 355]],
  },
  {
    id: '69420', clusterId: null, hex: '0a4021', acType: 'IL76', typeCat: 'TANKER_TRANS', countryIso: 'DZ', hasOd: true, op: 'Algerian Air Force',
    cs: 'DZA204', route: 'DAAK → DAOF (内陆后勤保障运输)', originAp: 'DAAK', destAp: 'DAOF', mil: true, days: [2, 5], cnt: 3,
    pts: [['09:20', 36.54, 2.88, 350, 152, 232], ['09:42', 34.82, 0.45, 28500, 412, 234], ['10:12', 32.35, -2.65, 30000, 425, 235], ['10:38', 29.85, -5.52, 17500, 368, 236], ['11:05', 27.7, -8.16, 1450, 155, 240]],
  },
]

// 典型单架次精细阶段节点补充（其余架次自动计算生成）
export const SORTIE_PRESET_NODES = {
  '11205': {
    badge: { text: '点对点直飞 · 起讫已确认', tone: 'emerald' },
    waypoints: [
      { cat: '离场建批', tone: 'emerald', step: '离场爬升入航', minute: 692, coords: [3.39, 37.31], desc: 'DAAG 起飞北上入海，穿越 17,250 ft / 388 kt 切入西地中海航路' },
      { cat: '进入巡航', tone: 'sky', step: '到达 FL360 巡航顶点 (TOC)', minute: 712, coords: [4.14, 39.47], desc: '改平进入 36,000 ft 标准巡航层，地速稳定于 374–413 kt' },
      { cat: '跨海稳态', tone: 'slate', step: '西地中海至法南稳态巡航', minute: 754, coords: [4.67, 43.88], desc: '连续稳态直线巡航，航迹大圆偏移率低于 3%' },
      { cat: '开始下降', tone: 'sky', step: '到达下降顶点 (TOD)', minute: 784, coords: [3.74, 47.34], desc: '穿越 28,800 ft 持续下高并按 STAR 程序收敛进近航向' },
      { cat: '进近着陆', tone: 'emerald', step: '五边进近着陆 LFPO', minute: 812, coords: [2.37, 48.73], desc: '降至 0 ft / 120 kt 平稳着陆巴黎奥利国际机场' },
    ],
  },
  '13768': {
    badge: { text: '区域环形盘旋 · 低空降落确认', tone: 'amber' },
    waypoints: [
      { cat: '空域首现', tone: 'amber', step: '训练空域高空建批', minute: 490, coords: [-1.35, 38.29], desc: '于 22,025 ft / 302 kt 首次捕获进入穆尔西亚西北训练空域' },
      { cat: '跑马道盘旋', tone: 'amber', step: '空域第 1 圈左转盘旋', minute: 502, coords: [-1.18, 38.05], desc: '维持 FL220 (22,025–22,075 ft) 进行封闭空域盘旋，地速 293–338 kt' },
      { cat: '航向折返', tone: 'amber', step: '南端折返拐点大坡度转向', minute: 506, coords: [-1.42, 37.77], desc: '抵达空域南缘后连续转向北上，高度保持 22,000 ft' },
      { cat: '跑马道盘旋', tone: 'amber', step: '完成 3 圈空域科目绕飞', minute: 518, coords: [-0.94, 37.97], desc: '高度维持 22,125 ft，累计区域盘旋时长 28 分钟' },
      { cat: '脱离空域', tone: 'sky', step: '训练结束大速率下降脱离', minute: 522, coords: [-0.68, 37.73], desc: '航向转东南脱离训练区，4 分钟内急降 11,550 ft' },
      { cat: '进近着陆', tone: 'emerald', step: '基地低空接地确认 (LELC)', minute: 540, coords: [-0.79, 37.79], desc: '高度归 0 ft / 125 kt，距 San Javier 跑道基准点 1.8 km 反演确认着陆' },
    ],
  },
  '15407': {
    badge: { text: '跨国远程投送 · 高空直飞', tone: 'sky' },
    waypoints: [
      { cat: '离场建批', tone: 'emerald', step: '科隆基地滑出离场', minute: 552, coords: [7.12, 50.87], desc: '德国科隆-波恩基地 (EDDK) 滑出起飞，航向东偏北' },
      { cat: '连续爬升', tone: 'sky', step: '沿东翼走廊快速爬升', minute: 569, coords: [7.62, 50.88], desc: '穿过 10,900 ft 加速至 338 kt 沿北约东翼走廊爬升' },
      { cat: '进入巡航', tone: 'sky', step: '高空改平 FL410', minute: 604, coords: [14.05, 52.64], desc: '改平至 41,000 ft 高空巡航层，地速 440 kt' },
      { cat: '跨区直飞', tone: 'slate', step: '德国北部—波兰高空稳态巡航', minute: 639, coords: [20.71, 53.95], desc: '维持 FL410 / 440 kt 高直线度飞向波罗的海东翼' },
      { cat: '进近着陆', tone: 'emerald', step: '东翼前沿下降进近', minute: 669, coords: [24.13, 54.97], desc: '由高空连续下降至 150 ft / 127 kt 抵达东翼前沿场站' },
    ],
  },
}

// 重点机场/基地的深度画像补充（其余 24 座自动基于关联架次与字典生成）
export const AIRPORT_PRESET_PROFILES = {
  DAAG: {
    ops5d: 142,
    depPct: 51,
    uniqueAc: 58,
    topDirText: '法国方向 (42%)',
    topDirSub: '巴黎 / 马赛为主力干线',
    peakText: '早 08–10h · 晚 16–19h',
    peakSub: '早间出港集中，晚间返航集中',
    milCivilProfile: {
      classification: '军民合用国际枢纽',
      tone: 'amber',
      milPct: 6,
      civPct: 94,
      routeMatchedPct: 91,
      lowAltInferredPct: 9,
      basis: '定期民航客运占 94%，叠加军用运输机（C-130/IL-76）低频转场保障；军机起降约 78% 通过低空点迹反演匹配确认。',
      forces: [
        { unit: '阿尔及利亚航空等定期承运人', type: 'B738 / A320 / A332', country: 'DZ · FR · TR', sharePct: 94, role: '主力国际与国内商业客运' },
        { unit: '阿尔及利亚空军第2运输联队', type: 'C-130H / IL-76', country: 'DZ · 阿尔及利亚空军', sharePct: 4, role: '本国后勤与西南方向补给转场' },
        { unit: '政务与外交过境保障机队', type: 'GLF4 / 专包机', country: 'DZ · 区域友邻', sharePct: 2, role: '低频政务外交往返保障' },
      ],
    },
    routes: [
      { name: 'DAAG ↔ LFPO (巴黎奥利)', peer: 'LFPO', kind: '民航直连', cnt: 28, pct: 32, avgDur: '2h 15m', isPrimary: true },
      { name: 'DAAG ↔ LFML (马赛)', peer: 'LFML', kind: '民航直连', cnt: 18, pct: 21, avgDur: '1h 30m', isPrimary: false },
      { name: 'DAAG ↔ LTFM (伊斯坦布尔)', peer: 'LTFM', kind: '民航直连', cnt: 15, pct: 17, avgDur: '3h 25m', isPrimary: false },
      { name: 'DAAG ↔ OEMA (麦地那)', peer: 'OEMA', kind: '民航直连', cnt: 12, pct: 14, avgDur: '4h 10m', isPrimary: false },
      { name: 'DAAG ↔ DAOF (西南军民补给)', peer: 'DAOF', kind: '军机直连', cnt: 6, pct: 7, avgDur: '1h 45m', isPrimary: false },
    ],
    countries: [
      { name: '法国 (FR)', pct: 42 },
      { name: '阿尔及利亚国内 (DZ)', pct: 26 },
      { name: '土耳其 (TR)', pct: 12 },
      { name: '沙特 (SA)', pct: 10 },
      { name: '其他国家', pct: 10 },
    ],
    hourlyDep: [1, 1, 0, 1, 2, 3, 6, 9, 11, 8, 5, 4, 6, 7, 5, 4, 3, 3, 2, 2, 1, 1, 1, 1],
    hourlyArr: [2, 1, 1, 0, 1, 2, 3, 4, 6, 8, 7, 6, 5, 5, 7, 9, 10, 11, 8, 5, 4, 3, 2, 2],
    operators: [
      { name: 'Air Algerie (阿尔及利亚航空)', pct: 58 },
      { name: 'Air France / Transavia', pct: 16 },
      { name: 'Turkish Airlines', pct: 12 },
      { name: 'Tassili / 其他承运人', pct: 14 },
    ],
    aircraftTypes: [
      { name: 'B738 / B38M (窄体客机)', pct: 54 },
      { name: 'A320 / A321 (窄体客机)', pct: 24 },
      { name: 'A332 (宽体客机)', pct: 14 },
      { name: 'GLF4 / IL76 / 公务及保障机', pct: 8 },
    ],
    frequentFleet: [
      { hex: '0a0044', reg: '7T-VJV', type: 'A332', op: 'Air Algerie', cnt: 14, note: '主力宽体客机，高频执飞巴黎与沙特线', sampleFlightId: '11205' },
      { hex: '0a00e3', reg: '7T-VKF', type: 'B738', op: 'Air Algerie', cnt: 11, note: '高频执飞巴黎奥利早班', sampleFlightId: '14717' },
      { hex: '4bb068', reg: 'TC-JTP', type: 'A321', op: 'Turkish Airlines', cnt: 9, note: '伊斯坦布尔方向高频外航', sampleFlightId: '9007' },
    ],
    rareVisitors: [
      { hex: '0a4006', reg: '7T-VPS', type: 'GLF4', op: 'Government of Algeria', cnt: 2, note: '政务专机往返巴黎', sampleFlightId: '69105' },
      { hex: '452134', reg: 'OY-JZI', type: 'B738', op: 'Air Algerie (丹麦湿租)', cnt: 4, note: '外籍注册湿租运力补充', sampleFlightId: '22189' },
    ],
    spokes: [
      { code: 'LFPO', label: 'LFPO 巴黎奥利', coords: [2.3794, 48.7233], cnt: 28, mil: false },
      { code: 'LFML', label: 'LFML 马赛', coords: [5.2214, 43.4393], cnt: 18, mil: false },
      { code: 'LTFM', label: 'LTFM 伊斯坦布尔', coords: [28.7519, 41.2753], cnt: 15, mil: false },
      { code: 'OEMA', label: 'OEMA 麦地那', coords: [39.7051, 24.5534], cnt: 12, mil: false },
      { code: 'DAOF', label: 'DAOF 廷杜夫(军民)', coords: [-8.1671, 27.7004], cnt: 6, mil: true },
    ],
  },
  LELC: {
    ops5d: 23,
    depPct: 50,
    uniqueAc: 11,
    topDirText: '本场闭环 (78%)',
    topDirSub: '穆尔西亚西北训练空域与近海扇区',
    peakText: '上午 08:00–13:00',
    peakSub: '工作日昼间集中，周末基本静默',
    milCivilProfile: {
      classification: '纯军用训练基地',
      tone: 'red',
      milPct: 96,
      civPct: 4,
      routeMatchedPct: 11,
      lowAltInferredPct: 89,
      basis: '公开民航航线表仅覆盖 11%，89% 起降通过 3,000 ft 以下低空点迹空间反演归属本场；96% 活动由军用教练与运输机构成。',
      forces: [
        { unit: '西班牙空军飞行学院 (AGA)', type: 'PC-21 (MRLxx 编队)', country: 'ES · 西班牙空军', sharePct: 84, role: '常驻中低空编队与盘旋科目训练' },
        { unit: '西班牙空军战术运输中队', type: 'C295 / CN235', country: 'ES · 西班牙空军', sharePct: 12, role: 'LERT 等军用基地间兵力与物资转场' },
        { unit: '北约友邻交流保障机', type: 'A400M / 政府公务机', country: 'DE · 欧洲盟国', sharePct: 4, role: '低频跨国访问或联合演训过境' },
      ],
    },
    routes: [
      { name: 'LELC ↔ 穆尔西亚西北训练区 (本场闭环)', peer: 'LELC', kind: '军用闭环', cnt: 18, pct: 78, avgDur: '52m', isPrimary: true },
      { name: 'LELC ↔ LERT (罗塔海军航空站)', peer: 'LERT', kind: '军机直连', cnt: 3, pct: 13, avgDur: '1h 08m', isPrimary: false },
      { name: 'LELC ↔ LEMD (马德里联络保障)', peer: 'LEMD', kind: '军机直连', cnt: 2, pct: 9, avgDur: '55m', isPrimary: false },
    ],
    countries: [
      { name: '西班牙本地/转场 (ES)', pct: 96 },
      { name: '欧洲交流访客', pct: 4 },
    ],
    hourlyDep: [0, 0, 0, 0, 0, 0, 0, 3, 8, 7, 6, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    hourlyArr: [0, 0, 0, 0, 0, 0, 0, 0, 4, 7, 7, 6, 5, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    operators: [
      { name: '西班牙空军飞行学院 (AGA)', pct: 91 },
      { name: '西班牙空军运输队', pct: 9 },
    ],
    aircraftTypes: [
      { name: 'PC21 (Pilatus PC-21)', pct: 84 },
      { name: 'C295 / CN235 (战术运输机)', pct: 12 },
      { name: '其他联络/保障机型', pct: 4 },
    ],
    frequentFleet: [
      { hex: '359643', reg: 'E.27-19', type: 'PC21', op: '西班牙空军第79联队', cnt: 13, note: '主力驻场教练机，轮换 MRL11/19/31', sampleFlightId: '13768' },
      { hex: '3571d2', reg: 'E.27-14', type: 'PC21', op: '西班牙空军第79联队', cnt: 9, note: '同联队高频昼间训练机', sampleFlightId: '4095' },
    ],
    rareVisitors: [
      { hex: '3e8910', reg: '54+18', type: 'A400', op: '德国空军', cnt: 1, note: '统计窗口内观测 1 次外籍访问', sampleFlightId: '4096' },
    ],
    spokes: [
      { code: 'LERT', label: 'LERT 罗塔海军站', coords: [-6.3497, 36.6452], cnt: 3, mil: true },
      { code: 'LEMD', label: 'LEMD 马德里方向', coords: [-3.5626, 40.4719], cnt: 2, mil: true },
    ],
  },
}

// 专题判读口径悬浮提示
export const HELP_TIPS = {
  corridors: {
    title: '航线走廊与排班模式拆解',
    summary: '对照走廊的「物理飞机数 : 呼号数 : 早/午/晚波次稳定性」，还原通道真实排班性质：',
    rules: [
      { label: '多机轮班 · 固定时刻', tone: 'sky', text: '每天早/午发班准点，背后由多架客机轮流套飞同一组呼号（商业干线常态）。' },
      { label: '单机多号 · 专线包干', tone: 'emerald', text: '单架专属航空器交替使用多个往返呼号包揽整条走廊发班波次。' },
      { label: '专机包干 · 按需波次', tone: 'amber', text: '整条通道仅由 1–2 架固定军特机包揽，随任务需求切换动态呼号与出动时段。' },
    ],
  },
  zones: {
    title: '重点区域 · 三类空域判读口径',
    summary: '将地图上所有面状重点空域按成因分为三类，支持同屏总览或按类型过滤：',
    rules: [
      { label: '战术盘旋区（橙框）', tone: 'amber', text: '军特机主动绕圈作业（海上巡逻/空中加油跑马道/基地驻训），叠合 24h 时间轴识别多机接力与执勤空窗。' },
      { label: '导航干扰区（红框）', tone: 'danger', text: '多架不同航司过境飞机同时出现卫星/气压高度差超 2,500–3,500 ft 与定位评分骤降，定位外部干扰源。' },
      { label: '低空信号盲区（灰框）', tone: 'muted', text: '地面接收站视距遮蔽导致低空自然断联，标出物理覆盖边界以防误判。' },
    ],
  },
  ew: {
    title: '导航干扰区与信号盲区判读指南',
    summary: '单架飞机定位抖动可能是机载设备问题；多架不同航司过境同一空域同时高度冲突，则指向外部卫星导航干扰。',
    rules: [
      { label: '疑似导航干扰区', tone: 'danger', text: '同一网格多机同时触发气压/卫星高度差峰值与定位评分跌落。' },
      { label: '常年低空盲区', tone: 'muted', text: '远岸或内陆稀疏站网导致的 <18,000 ft 自然视距衰减。' },
    ],
  },
}
