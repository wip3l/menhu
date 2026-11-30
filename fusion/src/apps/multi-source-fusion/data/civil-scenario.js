// 民航监视交叉校验场景数据集(演示专用)
//
// 地理背景:摩洛哥东北部 — 阿尔及利亚西北部边境空域
//   · 西侧(经度 < -1.0°)属摩洛哥,靠近乌季达 / 非斯方向
//   · 东侧(经度 > -1.0°)属阿尔及利亚,靠近特莱姆森方向
//   · 航路沿东西向横穿两国边境,民航与军机活动交织
//
// 场景设定:该空域内 ADS-B 广播报告 9 架航空器(8 架民航 + 1 架军机),
// 雷达航迹 12 条(含 3 条无广播目标),雷达辐射源探测到 6 个辐射源。
// 通过多源交叉校验发现三类问题:
//
//   1. 单源一致性异常(异常分析):EM-03 的射频/重频不符合民航二次雷达特征
//      (火控/搜索雷达);AC-05 的 ADS-B 广播中断;3 条低空目标的高度剖面偏离;
//      AFR1421 偏离申报航路 30 km 以上。这些是"某个源的数据不对",归异常分析。
//   2. 多源比对差异(差异分析):雷达航迹比 ADS-B 有效目标多 3 条(黑目标
//      RG-X / RG-Y / RG-Z);另有 AFR1421 的身份三源(呼号 / ICAO 24 位地址 /
//      运营人)互相矛盾 —— 身份真伪本质是"源与源的差异",同样归差异分析。
//   3. 意图推断(意图分析):只回答"它想干什么",输出 4 类意图 + 未判定
//      (抵近侦察 / 空域侵入 / 突击准备 / 无害通过 / 未判定)。
//      身份真伪、飞行阶段、观测异常各自独立成轴,不再挤进意图字段:
//        · 身份轴:民航 / 军航 / 冒用民航身份 / 无广播身份
//        · 状态轴:巡航 / 进离场 / 盘旋等待 / 低空活动 / 超低空 / 无法归类
//        · 威胁轴:由意图严重度与态势威胁(被火控照射、闯入管制区)取并集
//
// 所有几何量用经纬度表示,与项目其余部分的坐标系一致(近似平面)。

// ---- 常量:民航二次雷达特征库 -----------------------------------------------
// 民航二次雷达(A/C/S 模式)的典型射频与重频范围。用于判定辐射源是否"像民航"。
export const civilRadarProfile = {
  // 民航二次雷达常见 1030/1090 MHz;地面一次雷达 1.25~1.35 GHz
  rfMHz: { min: 1030, max: 1350 },
  // 重频(PRI)典型 3~12 μs,换算微秒量级
  priUs: { min: 2, max: 15 },
  // 民航雷达波束宽度(度)
  beamWidthDeg: { min: 1.2, max: 4.5 },
}

// 军用/火控雷达特征(不属于民航)
export const militaryRadarProfile = {
  rfMHz: { min: 8000, max: 35000 },
  priUs: { min: 0.1, max: 600 },
}

// ---- 6 个雷达辐射源 ---------------------------------------------------------
// EM-01~02/04:摩洛哥侧民航二次雷达台站
// EM-03:阿尔及利亚侧地面台站,射频 9.35GHz(火控波段)、重频 0.35μs,明显偏离民航特征
// EM-05:边境地带的一次雷达,未关联任何民航目标
// EM-06:机载火控雷达(高度 320 m,随机载平台移动),关联超低空突入目标 RG-Z
export const emitters = [
  {
    id: 'EM-01',
    name: '辐射源-EM-01',
    kind: 'radarEmitter',
    // 摩洛哥乌季达方向
    lng: -2.1,
    lat: 33.6,
    altitude: 0,
    speed: 0,
    heading: 0,
    rfMHz: [1090, 1090],
    priUs: [6.2, 6.2],
    beamWidthDeg: 2.1,
    radarType: '民航二次雷达',
    mode: 'S',
    // 与哪架民航航迹关联(由融合逻辑填充)
    linkedTrack: 'AC-01',
    businessTime: '2026-03-04 18:16:35',
  },
  {
    id: 'EM-02',
    name: '辐射源-EM-02',
    kind: 'radarEmitter',
    // 摩洛哥非斯方向
    lng: -2.0,
    lat: 33.75,
    altitude: 0,
    speed: 0,
    heading: 0,
    rfMHz: [1030, 1030],
    priUs: [8.4, 8.4],
    beamWidthDeg: 2.6,
    radarType: '民航二次雷达',
    mode: 'A/C',
    linkedTrack: 'AC-02',
    businessTime: '2026-03-04 18:16:35',
  },
  {
    // 关键异常源:射频与重频均不符合民航特征,且位于阿尔及利亚侧
    id: 'EM-03',
    name: '辐射源-EM-03',
    kind: 'radarEmitter',
    lng: -0.82,
    lat: 33.08,
    altitude: 0,
    speed: 0,
    heading: 0,
    rfMHz: [9350, 9350],
    priUs: [0.35, 0.35],
    beamWidthDeg: 0.9,
    radarType: '火控雷达(推测)',
    mode: '—',
    linkedTrack: 'AC-03',
    businessTime: '2026-03-04 18:16:35',
  },
  {
    id: 'EM-04',
    name: '辐射源-EM-04',
    kind: 'radarEmitter',
    // 摩洛哥拉巴特—乌季达航路上空
    lng: -2.22,
    lat: 33.45,
    altitude: 0,
    speed: 0,
    heading: 0,
    rfMHz: [1090, 1090],
    priUs: [5.8, 5.8],
    beamWidthDeg: 2.3,
    radarType: '民航二次雷达',
    mode: 'S',
    linkedTrack: 'AC-04',
    businessTime: '2026-03-04 18:16:35',
  },
  {
    id: 'EM-05',
    name: '辐射源-EM-05',
    kind: 'radarEmitter',
    // 边境地带,单位置一次雷达
    lng: -1.15,
    lat: 33.92,
    altitude: 0,
    speed: 0,
    heading: 0,
    rfMHz: [1250, 1250],
    priUs: [7.1, 7.1],
    beamWidthDeg: 3.4,
    radarType: '民航一次雷达',
    mode: '—',
    // 该辐射源无所属民航目标 —— 对应"孤立辐射源"
    linkedTrack: null,
    businessTime: '2026-03-04 18:16:35',
  },
  {
    // 关键:机载火控雷达。与地面台站的区别是 altitude > 0 且随平台移动 ——
    // 判定「突击准备」不能只看低空高速,必须能区分"被地面火控照射"(态势威胁)
    // 与"目标自己火控开机"(攻击动作),两者的判定依据和处置动作完全不同。
    id: 'EM-06',
    name: '辐射源-EM-06',
    kind: 'radarEmitter',
    lng: -0.61,
    lat: 33.35,
    altitude: 320,
    speed: 938,
    heading: 210,
    rfMHz: [9800, 9800],
    priUs: [0.28, 0.28],
    beamWidthDeg: 1.2,
    radarType: '机载火控雷达',
    mode: '—',
    linkedTrack: 'RG-Z',
    businessTime: '2026-03-04 18:16:35',
  },
]

// ---- ADS-B 广播目标(8 架民航 + 1 架军机) ------------------------------------
// 航司与注册号取真实运营该空域的承运人(摩洛哥皇家航空 / 阿尔及利亚航空 /
// 法航 / 伊比利亚 / 土耳其航空),ICAO 24 位地址按各国号段取值。
// AC-05 在 18:10 后丢失广播,因此 ADS-B 侧有效目标少 1 架。
// AC-09 是军用运输机(带 military 标记),用于对照"军机但行为合规"的情形。
//
// 每条目标都带 verticalSpeed(m/s,正为爬升)与 trajectory 轨迹点:
//   · verticalSpeed 用于区分"进离场爬降"与"低空平飞异常"
//   · trajectory 用于盘旋等待判定(累计转弯角度)与航向突变判定
// 相邻轨迹点航向差控制在 25° 以内,避免盘旋轨迹被误判成"航向突变"异常。
export const aircraft = [
  {
    id: 'AC-01',
    name: 'RAM201',
    kind: 'fused',
    callsign: 'RAM201',
    icao: '020123',
    aircraftType: 'B738',
    airline: '摩洛哥皇家航空',
    // 摩洛哥乌季达以西,沿航路东飞
    lng: -2.15,
    lat: 33.62,
    altitude: 8400,
    speed: 780,
    heading: 92,
    verticalSpeed: 0,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -2.24, lat: 33.615, altitude: 8390, speed: 778, heading: 91, businessTime: '2026-03-04 18:12:35' },
      { lng: -2.2, lat: 33.618, altitude: 8395, speed: 779, heading: 92, businessTime: '2026-03-04 18:14:35' },
      { lng: -2.15, lat: 33.62, altitude: 8400, speed: 780, heading: 92, businessTime: '2026-03-04 18:16:35' },
    ],
  },
  {
    id: 'AC-02',
    name: 'DAH1035',
    kind: 'fused',
    callsign: 'DAH1035',
    icao: '0A0B4C',
    aircraftType: 'A320',
    airline: '阿尔及利亚航空',
    // 摩洛哥非斯方向
    lng: -1.98,
    lat: 33.78,
    altitude: 9200,
    speed: 820,
    heading: 88,
    verticalSpeed: 0,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -2.07, lat: 33.775, altitude: 9190, speed: 818, heading: 87, businessTime: '2026-03-04 18:12:35' },
      { lng: -2.02, lat: 33.778, altitude: 9195, speed: 819, heading: 88, businessTime: '2026-03-04 18:14:35' },
      { lng: -1.98, lat: 33.78, altitude: 9200, speed: 820, heading: 88, businessTime: '2026-03-04 18:16:35' },
    ],
  },
  {
    // 身份存疑目标:ADS-B 自称法国航空 AFR1421,但
    //   ① ICAO 24 位地址 0A7C31 落在阿尔及利亚号段(0A0000~0A7FFF),与自称的 AFR 呼号矛盾;
    //   ② 被 EM-03(火控雷达)持续照射,且位于阿尔及利亚侧、低于常规巡航层。
    // 「被照射」与「身份不符」是两条独立证据:前者是态势威胁,后者才是身份存疑。
    id: 'AC-03',
    name: 'AFR1421',
    kind: 'fused',
    callsign: 'AFR1421',
    icao: '0A7C31',
    aircraftType: 'A321',
    airline: '法国航空',
    lng: -0.78,
    lat: 33.12,
    altitude: 6800,
    speed: 640,
    heading: 118,
    verticalSpeed: -1.5,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -0.86, lat: 33.16, altitude: 6830, speed: 642, heading: 114, businessTime: '2026-03-04 18:12:35' },
      { lng: -0.82, lat: 33.14, altitude: 6815, speed: 641, heading: 116, businessTime: '2026-03-04 18:14:35' },
      { lng: -0.78, lat: 33.12, altitude: 6800, speed: 640, heading: 118, businessTime: '2026-03-04 18:16:35' },
    ],
  },
  {
    id: 'AC-04',
    name: 'IBE3102',
    kind: 'fused',
    callsign: 'IBE3102',
    icao: '34A0F5',
    aircraftType: 'A319',
    airline: '伊比利亚航空',
    // 摩洛哥西部,高空巡航
    lng: -2.28,
    lat: 33.48,
    altitude: 10400,
    speed: 860,
    heading: 96,
    verticalSpeed: 0,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -2.36, lat: 33.477, altitude: 10390, speed: 858, heading: 95, businessTime: '2026-03-04 18:12:35' },
      { lng: -2.32, lat: 33.479, altitude: 10395, speed: 859, heading: 95, businessTime: '2026-03-04 18:14:35' },
      { lng: -2.28, lat: 33.48, altitude: 10400, speed: 860, heading: 96, businessTime: '2026-03-04 18:16:35' },
    ],
  },
  {
    // ADS-B 广播自 18:10:42 起中断 —— 差异分析的"仅雷达可见"目标
    id: 'AC-05',
    name: 'TK651',
    kind: 'fused',
    callsign: 'TK651',
    icao: '4BB1C0',
    aircraftType: 'B738',
    airline: '土耳其航空',
    lng: -0.98,
    lat: 33.86,
    altitude: 7600,
    speed: 720,
    heading: 105,
    verticalSpeed: 0,
    adsbValid: false,
    lastSeen: '2026-03-04 18:10:42',
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -1.06, lat: 33.855, altitude: 7590, speed: 719, heading: 104, businessTime: '2026-03-04 18:08:42' },
      { lng: -1.02, lat: 33.858, altitude: 7595, speed: 719, heading: 105, businessTime: '2026-03-04 18:10:42' },
    ],
  },
  {
    // 进离场爬升阶段:低高度但持续爬升、速度偏小、仍在航路走廊内。
    // 这类目标若只看「高度 < 4500」会被误判成低空异常活动,
    // 因此判定必须结合 verticalSpeed(爬升率)与速度。
    id: 'AC-06',
    name: 'RAM518',
    kind: 'fused',
    callsign: 'RAM518',
    icao: '0203B7',
    aircraftType: 'B738',
    airline: '摩洛哥皇家航空',
    // 乌季达机场东南侧,沿离场程序爬升
    lng: -2.42,
    lat: 33.72,
    altitude: 5200,
    speed: 520,
    heading: 70,
    verticalSpeed: 9.5,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -2.47, lat: 33.7, altitude: 4600, speed: 492, heading: 66, businessTime: '2026-03-04 18:12:35' },
      { lng: -2.445, lat: 33.71, altitude: 4900, speed: 506, heading: 68, businessTime: '2026-03-04 18:14:35' },
      { lng: -2.42, lat: 33.72, altitude: 5200, speed: 520, heading: 70, businessTime: '2026-03-04 18:16:35' },
    ],
  },
  {
    // 盘旋等待:高度稳定、速度明显低于巡航、轨迹累计转弯接近一周。
    // 单看「速度低 + 高度正常」会误判,必须用轨迹的累计转弯角度佐证。
    id: 'AC-07',
    name: 'DAH2201',
    kind: 'fused',
    callsign: 'DAH2201',
    icao: '0A11E4',
    aircraftType: 'A320',
    airline: '阿尔及利亚航空',
    // 航路走廊内,等待航线上空
    lng: -1.35,
    lat: 33.7,
    altitude: 6900,
    speed: 470,
    heading: 110,
    verticalSpeed: 0,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    // 14 个轨迹点,每点航向递增 20°(累计 260°),高度波动 < 60m —— 典型等待航线
    trajectory: Array.from({ length: 14 }, (_, i) => {
      const deg = i * 20
      const rad = (deg * Math.PI) / 180
      return {
        lng: +(-1.35 + 0.022 * Math.cos(rad)).toFixed(4),
        lat: +(33.7 + 0.018 * Math.sin(rad)).toFixed(4),
        altitude: 6900 + (i % 2 === 0 ? 20 : -20),
        speed: 470,
        heading: (deg + 90) % 360,
        businessTime: `2026-03-04 18:${String(2 + i).padStart(2, '0')}:35`,
      }
    }),
  },
  {
    // 「未判定」示例:身份自洽、在航路内、6600 m 属巡航层,但速度只有 380 km/h
    // —— 远低于民航巡航带(600~950 km/h)。既不能判"无害通过"(剖面解释不通),
    // 也没有任何军事行为依据(判不了侦察 / 侵入 / 突击),四条意图规则整体不适用。
    // 这条数据用来说明:证据不足时页面显示"未判定",而不是默认成"正常过境"。
    id: 'AC-08',
    name: 'IBE2210',
    kind: 'fused',
    callsign: 'IBE2210',
    icao: '34B2A9',
    aircraftType: 'A320',
    airline: '伊比利亚航空',
    lng: -2.05,
    lat: 33.72,
    altitude: 6600,
    speed: 380,
    heading: 94,
    verticalSpeed: 0,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -2.13, lat: 33.717, altitude: 6600, speed: 379, heading: 93, businessTime: '2026-03-04 18:12:35' },
      { lng: -2.09, lat: 33.719, altitude: 6600, speed: 380, heading: 94, businessTime: '2026-03-04 18:14:35' },
      { lng: -2.05, lat: 33.72, altitude: 6600, speed: 380, heading: 94, businessTime: '2026-03-04 18:16:35' },
    ],
  },
  {
    // 「无害通过」示例:外军军用运输机,但各项行为都可解释 ——
    //   · 身份可验证:呼号 RMAF(摩洛哥皇家空军)与 ICAO 24 位地址 0208C4 落在摩洛哥号段内一致;
    //   · 空间合规:在 UY861 走廊内,未进入任何管制区;
    //   · 剖面正常:7800 m 平飞,巡航速度,无异常机动。
    // 军机不等于威胁 —— 这条数据用来说明意图轴判的是"行为性质",不是"军民属性"。
    id: 'AC-09',
    name: 'RMAF214',
    kind: 'fused',
    callsign: 'RMAF214',
    icao: '0208C4',
    aircraftType: 'C130',
    airline: '摩洛哥皇家空军',
    military: true,
    lng: -1.75,
    lat: 33.66,
    altitude: 7800,
    speed: 620,
    heading: 95,
    verticalSpeed: 0,
    adsbValid: true,
    businessTime: '2026-03-04 18:16:35',
    trajectory: [
      { lng: -1.83, lat: 33.657, altitude: 7795, speed: 618, heading: 94, businessTime: '2026-03-04 18:12:35' },
      { lng: -1.79, lat: 33.659, altitude: 7798, speed: 619, heading: 95, businessTime: '2026-03-04 18:14:35' },
      { lng: -1.75, lat: 33.66, altitude: 7800, speed: 620, heading: 95, businessTime: '2026-03-04 18:16:35' },
    ],
  },
]

// ---- 雷达航迹(与民航目标对应,另有三条"黑目标") ----------------------------
// 雷达航迹 12 条:AC-01~AC-09 位置附近各一条,外加 RG-X / RG-Y / RG-Z 三个无广播目标。
// RG-X 在边境荒漠带低空慢速活动(抵近侦察特征);
// RG-Y 已进入阿尔及利亚侧禁飞区(空域侵入特征);
// RG-Z 在 300 m 超低空以 938 km/h 直指地面火控雷达站,且自身火控雷达开机(突击准备特征)。
export const radarTracks = [
  { id: 'RG-01', lng: -2.14, lat: 33.61, altitude: 8420, speed: 782, heading: 91, trackId: 'AC-01' },
  { id: 'RG-02', lng: -1.97, lat: 33.77, altitude: 9180, speed: 818, heading: 89, trackId: 'AC-02' },
  { id: 'RG-03', lng: -0.79, lat: 33.11, altitude: 6820, speed: 638, heading: 119, trackId: 'AC-03' },
  { id: 'RG-04', lng: -2.27, lat: 33.47, altitude: 10380, speed: 855, heading: 95, trackId: 'AC-04' },
  { id: 'RG-05', lng: -0.99, lat: 33.85, altitude: 7580, speed: 718, heading: 104, trackId: 'AC-05' },
  { id: 'RG-06', lng: -2.415, lat: 33.715, altitude: 5240, speed: 522, heading: 71, trackId: 'AC-06' },
  { id: 'RG-07', lng: -1.345, lat: 33.702, altitude: 6920, speed: 472, heading: 109, trackId: 'AC-07' },
  { id: 'RG-08', lng: -2.04, lat: 33.719, altitude: 6620, speed: 380, heading: 95, trackId: 'AC-08' },
  { id: 'RG-09', lng: -1.74, lat: 33.659, altitude: 7800, speed: 620, heading: 95, trackId: 'AC-09' },
  // 黑目标 1:无 ADS-B 对应,且无辐射源关联 —— 位于两国边境荒漠带,典型的低可探测目标
  { id: 'RG-X', lng: -1.55, lat: 32.98, altitude: 3200, speed: 520, heading: 154, trackId: null },
  // 黑目标 2:已进入阿尔及利亚侧禁飞区,低空慢速,无任何广播身份
  { id: 'RG-Y', lng: -1.05, lat: 33.02, altitude: 1800, speed: 380, heading: 40, trackId: null },
  // 黑目标 3:300 m 超低空、938 km/h 高速,航向 210° 直指地面火控雷达站 EM-03
  { id: 'RG-Z', lng: -0.61, lat: 33.35, altitude: 300, speed: 940, heading: 210, trackId: null },
]

// ---- 空域管制区(用于空域侵入判定与态势图叠加) ------------------------------
// 演示用简化多边形。阿尔及利亚侧边境地带设一处禁飞区,
// RG-Y 当前位于其内部,是「空域侵入」判定的唯一依据(不依赖广播身份)。
export const restrictedAreas = [
  {
    id: 'RZ-01',
    name: '边境禁飞区 RZ-01',
    kind: 'restricted',
    // 经度 -1.20~-0.90、纬度 32.90~33.10
    points: [
      [-1.2, 33.1],
      [-0.9, 33.1],
      [-0.9, 32.9],
      [-1.2, 32.9],
    ],
  },
]

// ---- 航路参考框(用于态势图几何叠加) ---------------------------------------
// 东西向航路,横穿摩洛哥—阿尔及利亚边境,是本案民航活动的主通道。
// 走廊宽度按真实航路保护区量级设定(纬度跨度约 0.16°≈18km),
// 而不是画成几百公里的大方框 —— 否则所有目标都"在航路内",
// 航路偏离指标就失去区分度(R6 规则永远不会命中)。
export const airRoutes = [
  {
    id: 'UY861',
    name: 'UY861 航路(拉巴特 — 突尼斯,东西向)',
    // 简化航路走廊多边形(示意图,非精确航路数据)
    // 注意:目标纬度不要正好压在上下边界(33.78/33.62)上 ——
    // 射线法在顶点/边线上存在判定歧义,会出现"框内但被判为框外"的矛盾结果。
    // 因此把走廊留出余量(33.80~33.60),目标点始终落在明确的内部或外部。
    points: [
      [-2.5, 33.8],
      [-0.55, 33.8],
      [-0.55, 33.6],
      [-2.5, 33.6],
    ],
  },
]

// ---- 辐射源覆盖圈(用于态势图几何叠加) -------------------------------------
// 半径按辐射源探测能力设定(km),用于直观映射目标是否在覆盖范围内。
export const emitterCoverageRadiusKm = {
  'EM-01': 120,
  'EM-02': 120,
  'EM-03': 200,
  'EM-04': 120,
  'EM-05': 160,
}

// ---- 场景观测时间线(业务时间固定,便于复现) --------------------------------
export const scenarioTime = '2026-03-04 18:16:35'
