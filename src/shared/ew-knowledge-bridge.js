// 电子对抗情报分析与智能辅助系统 · 跨系统共享知识与联动数据底座
// 统一口径：我方视角为阿尔及利亚，关注北非/摩洛哥-阿尔及利亚边境空情与周边电磁态势
// 串联四个业务子系统：
//   1. 开源情报分析系统 (OSINT)      -> 装备图鉴 / 雷达与通信载荷指纹 / 基地与编制档案
//   2. 目标跟踪与分析系统 (Fusion)   -> 多源接入 / ADS-B与载荷双通道型号判定 / 实时融合态势与提示
//   3. 情报综合与分析系统 (Intel)    -> 历史任务分析 / 历史规律基线沉淀与发布
//   4. 知识体系 (Ontology)           -> 数据工程 / 本体建模 / 动态血缘 / MCP与工作流底座

export const STORAGE_KEYS = {
  FUSION_TARGETS: 'ew_portal_shared_fusion_targets_v3',
  FUSION_EVENTS: 'ew_portal_shared_fusion_events_v2',
  INTEL_BASELINES: 'ew_portal_shared_intel_baselines_v2',
  INTEL_AREAS: 'ew_portal_shared_intel_areas_v1',
  INTEL_ROUTES: 'ew_portal_shared_intel_routes_v1',
  KB_PUBLISHED_ROUTES: 'ew_portal_kb_published_routes_v1',
  INTEL_UNIFIED_TASKS: 'ew_intel_unified_tasks_v2',
  FRIENDLY_DEFENSE: 'ew_portal_shared_friendly_defense_v4',
}

export function buildOsintUrl(tab = 'equipment', id = '') {
  const params = new URLSearchParams()
  if (tab && tab !== 'overview') params.set('tab', tab)
  if (id) params.set('id', id)
  const qs = params.toString()
  return `../#/systems/osint${qs ? `?${qs}` : ''}`
}

export function buildSubsystemUrl(subsystem, hash = '') {
  const cleanHash = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : ''
  return `../${subsystem}/${cleanHash}`
}

// ---------- 1. 开源情报装备-载荷指纹映射库（与 src/osint/dataset.js 真实 ID 一一对应） ----------
export const OSINT_EQUIPMENT_PROFILES = [
  {
    code: 'F-16V',
    model: 'F-16V Block 70/72',
    fullName: 'F‑16V Block 70/72 “战隼”战斗机',
    osintId: 'EQ-MAR-AIR-175920391280868147',
    role: '多用途战斗机',
    category: '战斗机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '本格里尔空军基地 (第6空军基地)',
    homeBaseId: 'BASE-MAR-GMFM',
    unit: '阿特拉斯中队 / 猎鹰中队',
    unitId: 'UNIT-MAR-AF-290992464492859394',
    threatCapabilityScore: 94,
    combatRadiusKm: 1360,
    maxRangeKm: 4220,
    maxSpeedKmh: 2120,
    cruiseSpeedKmh: 860,
    ceilingM: 15240,
    radars: [
      { model: 'AN/APG-83', osintId: 'EQ-MAR-WEP-363427013009547266', band: 'X 波段', rfRangeMHz: [8500, 10500], priUs: [0.22, 0.45], role: '机载有源相控阵火控雷达' },
      { model: 'AN/APG-80', osintId: 'EQ-MAR-WEP-363468268536012801', band: 'X 波段', rfRangeMHz: [8600, 10200], priUs: [0.25, 0.50], role: '机载火控雷达' },
    ],
    comms: [
      { model: 'MIDS-JTRS', osintId: 'EQ-MAR-WEP-363473466302078978', band: 'UHF/L (960-1215 MHz)', standard: 'Link-16 跳频数据链' },
      { model: 'IDM-401', osintId: 'EQ-MAR-WEP-278258460645138434', band: 'VHF/UHF', standard: '改进型战术数据调制解调器' },
      { model: 'AN/ARC-210(V)', osintId: 'EQ-MAR-WEP-363472336499187714', band: 'VHF/UHF (30-512 MHz)', standard: '跳频抗干扰电台' },
    ],
    weapons: ['AIM-120C-8 中距空空导弹', 'AIM-9X Block II', 'AGM-88 HARM 反辐射导弹', 'AGM-65 小牛'],
    speedEnvelope: [520, 1450],
    altEnvelope: [250, 14500],
    summary: '摩洛哥皇家空军主力四代半多用途战机，装备 AN/APG-83 SABR 有源相控阵雷达与 MIDS-JTRS/IDM-401 战术数据链，具备防空压制与超视距打击能力。',
  },
  {
    code: 'F-16CJ',
    model: 'F-16CJ Blk 52',
    fullName: 'F-16CJ Blk 52型“战隼”歼击机',
    osintId: 'EQ-MAR-AIR-175920391280859472',
    role: '多用途战斗机',
    category: '战斗机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '本格里尔空军基地 (BAFRA Nº6)',
    homeBaseId: 'BASE-MAR-GMFM',
    unit: '第6空军基地战斗机大队',
    unitId: 'BRANCH-MAR-AIR',
    threatCapabilityScore: 88,
    combatRadiusKm: 1200,
    maxRangeKm: 3900,
    maxSpeedKmh: 2100,
    cruiseSpeedKmh: 840,
    ceilingM: 15000,
    radars: [
      { model: 'AN/APG-68', osintId: 'EQ-MAR-WEP-363426007710375938', band: 'X 波段', rfRangeMHz: [8800, 9900], priUs: [0.30, 0.65], role: '机载脉冲多普勒火控雷达' },
    ],
    comms: [
      { model: 'IDM-401', osintId: 'EQ-MAR-WEP-278258460645138434', band: 'VHF/UHF', standard: '战术数据调制解调器' },
      { model: 'AN/ARC-238', osintId: 'EQ-MAR-WEP-278257479396106241', band: 'UHF (225-400 MHz)', standard: 'HAVE QUICK II 跳频电台' },
    ],
    weapons: ['AIM-120C-7/8', 'AIM-9X', 'AGM-65 小牛', '宝石路激光制导炸弹'],
    speedEnvelope: [500, 1380],
    altEnvelope: [300, 14000],
    summary: '摩洛哥现役主力战机批次，配装 AN/APG-68(V)9 雷达及 AN/ARC-238 抗干扰电台，常在东部边境空域执行巡逻与截击训练。',
  },
  {
    code: 'F-5E',
    model: 'F-5E 虎II',
    fullName: 'F-5E型“虎II”式战斗机',
    osintId: 'EQ-MAR-AIR-276792132344225794',
    role: '轻型战斗/截击机',
    category: '战斗机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '梅克内斯-巴萨廷空军基地 (第2空军基地)',
    homeBaseId: 'BASE-MAR-GMFM',
    unit: '阿特拉斯中队',
    unitId: 'UNIT-MAR-AF-290992464492859394',
    threatCapabilityScore: 72,
    combatRadiusKm: 890,
    maxRangeKm: 2480,
    maxSpeedKmh: 1700,
    cruiseSpeedKmh: 720,
    ceilingM: 15700,
    radars: [
      { model: 'AN/APQ-159', osintId: 'EQ-MAR-WEP-363428750504173569', band: 'X 波段', rfRangeMHz: [9300, 9750], priUs: [0.45, 0.90], role: '轻型机载火控雷达' },
      { model: 'AN/APQ-153', osintId: 'EQ-MAR-WEP-363460649125617665', band: 'X 波段', rfRangeMHz: [9350, 9650], priUs: [0.50, 1.00], role: '机载火控测距雷达' },
    ],
    comms: [
      { model: 'AN/ARC-164', osintId: 'EQ-MAR-WEP-363470523213488130', band: 'UHF (225-400 MHz)', standard: 'UHF 机载战术电台' },
      { model: 'AN/ARC-222', osintId: 'EQ-MAR-WEP-363471409113407490', band: 'VHF (30-152 MHz)', standard: 'VHF 战术电台' },
    ],
    weapons: ['AIM-9P/X 响尾蛇', 'AGM-65 小牛'],
    speedEnvelope: [460, 1180],
    altEnvelope: [200, 12800],
    summary: '经现代化航电升级的轻型战机，常从梅克内斯/乌季达方向前出执行东部边境高速抵近试探与对地近距支援。',
  },
  {
    code: 'Mirage-F1',
    model: '幻影 F1CH',
    fullName: '达索幻影 F1CH',
    osintId: 'EQ-MAR-AIR-276808414800125954',
    role: '截击/强击机',
    category: '战斗机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '西迪苏利曼空军基地 (第5空军基地)',
    homeBaseId: 'BASE-MAR-GMFM',
    unit: '第5空军基地战斗机中队',
    unitId: 'BRANCH-MAR-AIR',
    threatCapabilityScore: 76,
    combatRadiusKm: 950,
    maxRangeKm: 3300,
    maxSpeedKmh: 2338,
    cruiseSpeedKmh: 780,
    ceilingM: 18000,
    radars: [
      { model: 'AN/APG-66', osintId: 'EQ-MAR-WEP-363410475066007554', band: 'X 波段', rfRangeMHz: [9700, 9950], priUs: [0.35, 0.72], role: '升级型多模式火控雷达' },
    ],
    comms: [
      { model: 'AN/ARC-222', osintId: 'EQ-MAR-WEP-363471409113407490', band: 'VHF/UHF', standard: '法/美混合战术加密电台' },
    ],
    weapons: ['玛特拉 R.550 魔术', '玛特拉超530', 'AM-39 飞鱼', 'AS-30L 激光制导导弹'],
    speedEnvelope: [500, 1300],
    altEnvelope: [200, 13500],
    summary: '经 ASTRAC 升级的法系战机，具备低空高速突防与对海/对地精确打击能力。',
  },
  {
    code: 'G550-CAEW',
    model: '湾流 G550 预警机',
    fullName: '“湾流”G550 型预警机',
    osintId: 'EQ-MAR-AIR-175920391280880094',
    role: '空中预警与电子侦察机',
    category: '预警机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '拉巴特-萨莱空军基地 (第1空军基地)',
    homeBaseId: 'BASE-MAR-GMME',
    unit: 'E.R.I.G.E远程侦察与干预中队',
    unitId: 'UNIT-MAR-AF-290991898035326977',
    threatCapabilityScore: 86,
    combatRadiusKm: 4200,
    maxRangeKm: 11500,
    maxSpeedKmh: 940,
    cruiseSpeedKmh: 820,
    ceilingM: 15500,
    radars: [
      { model: 'AN/ALR-46(V)3', osintId: 'EQ-MAR-WEP-276546022602186753', band: 'L/S 宽带', rfRangeMHz: [1200, 3400], priUs: [1.5, 4.2], role: '机载预警/电子侦察综合系统' },
    ],
    comms: [
      { model: 'MIDS-JTRS', osintId: 'EQ-MAR-WEP-363473466302078978', band: 'UHF/L (960-1215 MHz)', standard: 'Link-16 指挥引导数据链' },
      { model: 'AN/ARC-210(V)', osintId: 'EQ-MAR-WEP-363472336499187714', band: 'VHF/UHF/SATCOM', standard: '多波段卫通与语音电台' },
    ],
    weapons: ['无攻击武器（高价值电磁侦察与指挥引导平台）'],
    speedEnvelope: [580, 920],
    altEnvelope: [8500, 14500],
    summary: '高空长航时空中预警与信号情报平台，沿边境跑道形航线盘旋即可覆盖纵深 350~450 km 空域与电磁频谱。',
  },
  {
    code: '20F-ECM',
    model: '20F-ECM 电子干扰机',
    fullName: '20F-ECM型“隼”电子干扰机',
    osintId: 'EQ-MAR-AIR-175920391280891508',
    role: '电子战与干扰飞机',
    category: '电子战飞机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '拉巴特-萨莱空军基地 (第1空军基地)',
    homeBaseId: 'BASE-MAR-GMME',
    unit: 'E.R.I.G.E远程侦察与干预中队',
    unitId: 'UNIT-MAR-AF-290991898035326977',
    threatCapabilityScore: 84,
    combatRadiusKm: 1850,
    maxRangeKm: 3600,
    maxSpeedKmh: 860,
    cruiseSpeedKmh: 740,
    ceilingM: 12800,
    radars: [
      { model: 'AN/ALR-46(V)3', osintId: 'EQ-MAR-WEP-276546022602186753', band: 'S/C/X 宽带干扰', rfRangeMHz: [2800, 10800], priUs: [0.15, 1.2], role: '机载电子侦察与压制干扰吊舱' },
    ],
    comms: [
      { model: 'AN/ARC-210(V)', osintId: 'EQ-MAR-WEP-363472336499187714', band: 'VHF/UHF', standard: '电子战协同指挥电台' },
      { model: 'AN/ARC-164', osintId: 'EQ-MAR-WEP-363470523213488130', band: 'UHF', standard: 'UHF 抗干扰通信' },
    ],
    weapons: ['大功率宽带电子干扰吊舱 / 频谱侦察套件'],
    speedEnvelope: [520, 860],
    altEnvelope: [5500, 12200],
    summary: '专门执行防空雷达电子侦察与压制干扰的特种电子战平台，常在战机演训前抵近边境测绘我方雷达信号参数。',
  },
  {
    code: 'Heron-TP',
    model: '苍鹭 TP 无人机',
    fullName: '“苍鹭”TP 型无人机（Heron TP / Eitan）',
    osintId: 'EQ-MAR-AIR-175920391280812049',
    role: '中高空长航时侦察无人机',
    category: '无人机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '乌季达前进基地 / 盖尼特拉基地',
    homeBaseId: 'BASE-MAR-GMME',
    unit: 'E.R.I.G.E远程侦察与干预中队',
    unitId: 'UNIT-MAR-AF-290991898035326977',
    threatCapabilityScore: 74,
    combatRadiusKm: 1600,
    maxRangeKm: 7400,
    maxSpeedKmh: 407,
    cruiseSpeedKmh: 290,
    ceilingM: 13700,
    radars: [
      { model: 'SAR 合成孔径侦察雷达', osintId: 'EQ-MAR-WEP-278249973206753282', band: 'Ku/X 波段', rfRangeMHz: [9400, 16200], priUs: [0.8, 2.5], role: '机载合成孔径成像与海陆监视雷达' },
    ],
    comms: [
      { model: 'SATCOM Ku 测控链路', osintId: 'EQ-MAR-WEP-278257921786126337', band: 'C/Ku 波段', standard: '视距/卫通宽带测控数传链' },
    ],
    weapons: ['光电/红外转塔', '合成孔径雷达', '可选精确制导弹药'],
    speedEnvelope: [180, 390],
    altEnvelope: [4200, 12500],
    summary: '中高空长航时侦察无人机，留空可达 30 小时，常在菲吉格与乌季达边境走廊执行长时间往返扫描侦察。',
  },
  {
    code: 'RQ-1',
    model: 'RQ-1 捕食者 XP',
    fullName: 'RQ-1型“捕食者” XP 无人机',
    osintId: 'EQ-MAR-AIR-175920391280863898',
    role: '中空战术侦察无人机',
    category: '无人机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '乌季达前进基地 / 达赫拉前进基地',
    homeBaseId: 'BASE-ESH-GMMH',
    unit: 'E.R.I.G.E远程侦察与干预中队',
    unitId: 'UNIT-MAR-AF-290991898035326977',
    threatCapabilityScore: 66,
    combatRadiusKm: 1100,
    maxRangeKm: 3700,
    maxSpeedKmh: 217,
    cruiseSpeedKmh: 165,
    ceilingM: 7620,
    radars: [
      { model: 'Lynx SAR 侦察雷达', osintId: 'EQ-MAR-WEP-363460649125617665', band: 'Ku 波段', rfRangeMHz: [15200, 16800], priUs: [1.1, 3.0], role: '战术级对地成像雷达' },
    ],
    comms: [
      { model: 'C 波段战术测控链路', osintId: 'EQ-MAR-WEP-363471409113407490', band: 'C 波段 (4.4-5.0 GHz)', standard: '无人机视距测控链' },
    ],
    weapons: ['光电/合成孔径侦察载荷'],
    speedEnvelope: [120, 230],
    altEnvelope: [1800, 7200],
    summary: '低速长航时边境监视无人机，RCS 小且多关闭 ADS-B，依靠 Ku 波段 SAR 与 C 波段测控信号识别。',
  },
  {
    code: 'CN-235MPA',
    model: 'CN-235MPA 巡逻机',
    fullName: 'CN‑235MPA “威慑者”巡逻机 (T.19B, VIGMA)',
    osintId: 'EQ-MAR-AIR-175920391280818242',
    role: '海上巡逻与电子监视机',
    category: '侦察机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '盖尼特拉空军基地 (第3空军基地)',
    homeBaseId: 'BASE-MAR-GMME',
    unit: '第3空军基地海上巡逻大队',
    unitId: 'BRANCH-MAR-AIR',
    threatCapabilityScore: 62,
    combatRadiusKm: 1500,
    maxRangeKm: 4350,
    maxSpeedKmh: 450,
    cruiseSpeedKmh: 380,
    ceilingM: 7600,
    radars: [
      { model: '海面搜索雷达 (X波段)', osintId: 'EQ-MAR-WEP-278250984797380610', band: 'X 波段', rfRangeMHz: [9100, 9450], priUs: [1.0, 2.2], role: '机载对海/沿岸监视雷达' },
    ],
    comms: [
      { model: 'AN/ARC-210(V)', osintId: 'EQ-MAR-WEP-363472336499187714', band: 'VHF/UHF', standard: '海空协同通信电台' },
    ],
    weapons: ['海面监视雷达 / 光电侦察套件'],
    speedEnvelope: [280, 460],
    altEnvelope: [600, 6800],
    summary: '双发涡桨海上/沿岸巡逻机，常沿地中海西部纳祖尔至奥兰以北海域执行巡逻与舰船监视。',
  },
  {
    code: 'C-295M',
    model: 'C-295M 运输机',
    fullName: 'C-295M 型运输机[T.21]',
    osintId: 'EQ-MAR-AIR-175920391280827384',
    role: '中型战术运输机',
    category: '运输机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '盖尼特拉空军基地 (第3空军基地)',
    homeBaseId: 'BASE-MAR-GMME',
    unit: '第3空军基地战术运输联队',
    unitId: 'BRANCH-MAR-AIR',
    threatCapabilityScore: 34,
    combatRadiusKm: 1300,
    maxRangeKm: 4600,
    maxSpeedKmh: 480,
    cruiseSpeedKmh: 430,
    ceilingM: 9100,
    radars: [
      { model: '机载气象与导航雷达', osintId: 'EQ-MAR-WEP-278250984797380610', band: 'X 波段', rfRangeMHz: [9320, 9380], priUs: [2.5, 4.5], role: '机载导航气象雷达' },
    ],
    comms: [
      { model: 'AN/ARC-222', osintId: 'EQ-MAR-WEP-363471409113407490', band: 'VHF (118-137 MHz)', standard: '军民双用空管/战术电台' },
    ],
    weapons: ['无武装（兵力与前线弹药投送）'],
    speedEnvelope: [320, 500],
    altEnvelope: [2500, 8200],
    summary: '中型战术运输机，负责向乌季达、布阿尔法等东部前沿机场前送人员与防空保障物资。',
  },
  {
    code: 'B200T',
    model: '超级空中国王 200T',
    fullName: '“超级空中国王”200T 型侦察机（Beechcraft Super King Air B200T）',
    osintId: 'EQ-MAR-AIR-291285570924679169',
    role: '轻型侦察监视机',
    category: '侦察机',
    country: '摩洛哥',
    operator: '摩洛哥皇家空军',
    homeBase: '卡萨布兰卡/拉巴特基地',
    homeBaseId: 'BASE-MAR-GMME',
    unit: 'E.R.I.G.E远程侦察与干预中队',
    unitId: 'UNIT-MAR-AF-290991898035326977',
    threatCapabilityScore: 58,
    combatRadiusKm: 1150,
    maxRangeKm: 2900,
    maxSpeedKmh: 530,
    cruiseSpeedKmh: 450,
    ceilingM: 10600,
    radars: [
      { model: '对地监视雷达', osintId: 'EQ-MAR-WEP-278250984797380610', band: 'X 波段', rfRangeMHz: [9200, 9500], priUs: [1.4, 2.8], role: '轻型情报侦察雷达' },
    ],
    comms: [
      { model: 'AN/ARC-210(V)', osintId: 'EQ-MAR-WEP-363472336499187714', band: 'VHF/UHF', standard: '战术情报回传链路' },
    ],
    weapons: ['光电侦察与信号监听套件'],
    speedEnvelope: [330, 540],
    altEnvelope: [3000, 9500],
    summary: '常伪装通用航空特征在边境浅近纵深活动的小型情报侦察机。',
  },
  {
    code: 'A320-200',
    model: 'A320-200 (民航)',
    fullName: '空客 A320-200 商业客机',
    osintId: '',
    role: '商业民航客机',
    category: '民航',
    country: '摩洛哥/法国',
    operator: '摩洛哥皇家航空 / 商业航司',
    homeBase: '卡萨布兰卡穆罕默德五世国际机场',
    homeBaseId: '',
    unit: '商业定期航班',
    unitId: '',
    threatCapabilityScore: 10,
    combatRadiusKm: 3000,
    maxRangeKm: 6100,
    maxSpeedKmh: 870,
    cruiseSpeedKmh: 830,
    ceilingM: 12000,
    radars: [
      { model: '民航气象雷达/二次应答', osintId: '', band: 'L/X 民用波段', rfRangeMHz: [1030, 1090], priUs: [5.0, 12.0], role: '民航 S 模式应答机' },
    ],
    comms: [
      { model: 'VHF-AM 空管电台', osintId: '', band: 'VHF (118-137 MHz)', standard: 'ICAO 民航空管语音' },
    ],
    weapons: ['无（商用民航）'],
    speedEnvelope: [680, 900],
    altEnvelope: [8500, 11800],
    summary: '沿国际民航走廊飞行的常规商业航班，持续广播完整 ADS-B 1090ES 身份，作为多源融合白名单对照目标。',
  },
]

export function findOsintProfile(modelOrCode) {
  if (!modelOrCode) return null
  const needle = String(modelOrCode).toLowerCase().replace(/[\s‑–—-]+/g, '')
  return (
    OSINT_EQUIPMENT_PROFILES.find(
      (p) =>
        p.code.toLowerCase().replace(/[\s‑–—-]+/g, '') === needle ||
        p.model.toLowerCase().replace(/[\s‑–—-]+/g, '') === needle ||
        p.fullName.toLowerCase().replace(/[\s‑–—-]+/g, '').includes(needle) ||
        needle.includes(p.code.toLowerCase().replace(/[\s‑–—-]+/g, ''))
    ) || null
  )
}

// ---------- 2. 双通道型号判定推理算法（ADS-B 轨迹融合 vs 无 ADS-B 载荷+开源情报库推理） ----------
export function inferModelsFromPayloads({
  hasAdsb = false,
  adsbModel = '',
  radarModel = '',
  radarRfMHz = null,
  radarBand = '',
  commModel = '',
  commBand = '',
  speed = null,
  altitude = null,
} = {}) {
  // 通道 A：与 ADS-B 轨迹融合成功 -> 直接确定目标型号
  if (hasAdsb && adsbModel) {
    const prof = findOsintProfile(adsbModel)
    const prob = prof?.category === '民航' ? 99 : 97
    return {
      method: 'adsb',
      methodLabel: 'ADS-B 轨迹融合锁定',
      topModel: prof?.model || adsbModel,
      topProbability: prob,
      osintId: prof?.osintId || '',
      evidence: [
        `ADS-B 1090ES 航迹时空关联成功（位置误差 < 0.18 km）`,
        `直接提取广播机型：${prof?.model || adsbModel}`,
        radarModel ? `机载辐射源 ${radarModel} 与该平台开源情报特征一致` : '与雷情一次航迹运动矢量高度吻合',
      ],
      candidates: [
        {
          model: prof?.model || adsbModel,
          code: prof?.code || adsbModel,
          role: prof?.role || '航空器',
          probability: prob,
          osintId: prof?.osintId || '',
          matchedFeatures: ['ADS-B 轨迹直接融合', radarModel && `雷达:${radarModel}`, commModel && `通信:${commModel}`].filter(Boolean),
        },
      ],
    }
  }

  // 通道 B：无 ADS-B -> 依据雷达辐射源型号/频段 + 通信设备型号/波段 + 飞行包线，匹配开源情报库
  const rModelNorm = String(radarModel || '').toLowerCase()
  const cModelNorm = String(commModel || '').toLowerCase()
  const rBandNorm = String(radarBand || '').toLowerCase()
  const cBandNorm = String(commBand || '').toLowerCase()

  const scored = OSINT_EQUIPMENT_PROFILES.filter((p) => p.category !== '民航').map((profile) => {
    let score = 6
    const matched = []

    // 雷达型号 + 射频区间联合匹配（核心权重 52 + 22）
    let radarHit = false
    for (const r of profile.radars) {
      const rm = r.model.toLowerCase()
      const rfHit = radarRfMHz != null && radarRfMHz >= r.rfRangeMHz[0] && radarRfMHz <= r.rfRangeMHz[1]
      if (rModelNorm && (rm.includes(rModelNorm) || rModelNorm.includes(rm))) {
        score += 52
        matched.push(`雷达型号命中 ${r.model}`)
        if (rfHit) {
          score += 22
          matched.push(`射频 ${radarRfMHz} MHz 精准吻合`)
        }
        radarHit = true
        break
      }
      if (rfHit) {
        score += 20
        matched.push(`射频 ${radarRfMHz} MHz 落入 ${r.model} 工作带`)
        radarHit = true
      } else if (rBandNorm && r.band.toLowerCase().includes(rBandNorm.replace('波段', '').trim())) {
        score += 10
        matched.push(`雷达波段吻合 (${r.band})`)
      }
    }

    // 通信设备型号/波段匹配（核心权重 36）
    for (const c of profile.comms) {
      const cm = c.model.toLowerCase()
      if (cModelNorm && (cm.includes(cModelNorm) || cModelNorm.includes(cm))) {
        score += 36
        matched.push(`通信载荷命中 ${c.model}`)
        break
      }
      if (cBandNorm && c.band.toLowerCase().includes(cBandNorm.split('/')[0].trim())) {
        score += 12
        matched.push(`通信频段匹配 (${c.standard})`)
      }
    }

    // 速度/高度运动包线匹配（辅助权重 16）
    if (speed != null) {
      if (speed >= profile.speedEnvelope[0] && speed <= profile.speedEnvelope[1]) {
        score += 10
        matched.push(`航速 ${Math.round(speed)} km/h 符合包线`)
      } else {
        score = Math.max(2, score - 12)
      }
    }
    if (altitude != null && altitude > 0) {
      if (altitude >= profile.altEnvelope[0] && altitude <= profile.altEnvelope[1]) {
        score += 6
      } else {
        score = Math.max(2, score - 6)
      }
    }

    if (!radarHit && !matched.length) matched.push('同战区现役平台先验')
    return { profile, score, matched }
  })

  scored.sort((a, b) => b.score - a.score)
  const top3 = scored.slice(0, 3)
  const expScores = top3.map((item) => Math.exp(item.score / 18))
  const expSum = expScores.reduce((s, v) => s + v, 0) || 1
  const probs = expScores.map((v) => Math.round((v / expSum) * 100))
  // 归一化保证概率和为 100%，且最高不超过 93%（区分于 ADS-B 直出）
  if (probs[0] > 92) {
    const diff = probs[0] - 90
    probs[0] = 90
    probs[1] = Math.max(2, probs[1] + Math.ceil(diff * 0.65))
    probs[2] = Math.max(1, 100 - probs[0] - probs[1])
  } else {
    const sum = probs.reduce((a, b) => a + b, 0)
    probs[0] += 100 - sum
  }

  const candidates = top3.map((item, idx) => ({
    model: item.profile.model,
    code: item.profile.code,
    role: item.profile.role,
    probability: probs[idx],
    osintId: item.profile.osintId,
    matchedFeatures: item.matched,
  }))

  return {
    method: 'osint_inference',
    methodLabel: '无ADS-B · 载荷+开源情报库推理',
    topModel: candidates[0].model,
    topProbability: candidates[0].probability,
    osintId: candidates[0].osintId,
    evidence: [
      '未检出 ADS-B 广播（疑似关闭应答机的军用/静默目标）',
      ...(radarModel ? [`电侦融合雷达辐射源：${radarModel}${radarRfMHz ? ` (${radarRfMHz} MHz)` : ''}`] : []),
      ...(commModel ? [`通侦融合通信目标：${commModel}${commBand ? ` (${commBand})` : ''}`] : []),
      `结合开源情报装备-载荷矩阵匹配，首选型号 ${candidates[0].model}（概率 ${candidates[0].probability}%）`,
    ],
    candidates,
  }
}

// ---------- 3. 默认共享实时融合目标（摩洛哥-阿尔及利亚边境统一场景，贯通子系统 2 与子系统 4） ----------
export const DEFAULT_SHARED_FUSION_TARGETS = [
  {
    id: 'FT-260901',
    name: '东部边境静默战斗机 01',
    category: 'aircraft',
    country: '摩洛哥',
    region: '乌季达—特莱姆森边境空域',
    lng: -1.62,
    lat: 34.72,
    altitude: 7850,
    speed: 920,
    heading: 96,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: false,
    adsbModel: '',
    radarModel: 'AN/APG-83',
    radarBand: 'X 波段',
    radarRfMHz: 9420,
    radarMode: '跟踪',
    commModel: 'MIDS-JTRS',
    commBand: 'UHF/L',
    fusionState: 'confirmed',
    status: 'auto',
    memberSources: [
      { id: 'TRK-10101', type: 'radarTrack', label: '雷情航迹 #10101', detail: '高速单机航迹 · 920 km/h · 航向 096° 东进' },
      { id: 'ELINT-20301', type: 'radarEmitter', label: '雷达辐射源 AN/APG-83', detail: 'X波段 9420 MHz · PRI 0.28μs · 跟踪模式' },
      { id: 'COMINT-40301', type: 'communication', label: '通信目标 MIDS-JTRS', detail: 'Link-16 跳频数据链 · 969-1206 MHz' },
    ],
    route: [[-2.48, 34.62], [-2.12, 34.68], [-1.84, 34.71], [-1.62, 34.72], [-1.42, 34.76]],
  },
  {
    id: 'FT-260902',
    name: '菲吉格当面电子干扰机 02',
    category: 'aircraft',
    country: '摩洛哥',
    region: '菲吉格—贝沙尔边境走廊',
    lng: -1.48,
    lat: 32.28,
    altitude: 9600,
    speed: 745,
    heading: 118,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: false,
    adsbDropped: true,
    adsbModel: '',
    radarModel: 'AN/ALR-46(V)3',
    radarBand: 'S/C/X 宽带',
    radarRfMHz: 6250,
    radarMode: '宽带电子侦察/压制',
    commModel: 'AN/ARC-210(V)',
    commBand: 'VHF/UHF',
    fusionState: 'confirmed',
    status: 'auto',
    memberSources: [
      { id: 'TRK-10102', type: 'radarTrack', label: '雷情航迹 #10102', detail: '中高空盘旋航迹 · 745 km/h · 航向 118°' },
      { id: 'ELINT-20302', type: 'radarEmitter', label: '宽带干扰源 AN/ALR-46(V)3', detail: 'S/C/X 宽带 6250 MHz · 脉冲压制样式' },
      { id: 'COMINT-40302', type: 'communication', label: '通信目标 AN/ARC-210(V)', detail: 'UHF 跳频指挥链路 · 312.4 MHz' },
    ],
    route: [[-2.35, 32.56], [-1.96, 32.45], [-1.70, 32.35], [-1.48, 32.28], [-1.25, 32.16]],
  },
  {
    id: 'FT-260903',
    name: '东北前沿低空突防目标 03',
    category: 'aircraft',
    country: '摩洛哥',
    region: '布阿尔法—梅舍里亚边境',
    lng: -1.78,
    lat: 33.42,
    altitude: 1450,
    speed: 830,
    heading: 84,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: false,
    adsbModel: '',
    radarModel: 'AN/APQ-159',
    radarBand: 'X 波段',
    radarRfMHz: 9520,
    radarMode: '边扫描边跟踪',
    commModel: 'AN/ARC-164',
    commBand: 'UHF',
    fusionState: 'unconfirmed',
    status: 'auto',
    memberSources: [
      { id: 'TRK-10103', type: 'radarTrack', label: '雷情航迹 #10103', detail: '低空高速目标 · 1450 m · 830 km/h' },
      { id: 'ELINT-20303', type: 'radarEmitter', label: '雷达辐射源 AN/APQ-159', detail: 'X波段 9520 MHz · PRI 0.58μs · TWS 模式' },
      { id: 'COMINT-40303', type: 'communication', label: '通信目标 AN/ARC-164', detail: 'UHF 284.6 MHz 定频战术语音' },
    ],
    route: [[-2.75, 33.36], [-2.40, 33.39], [-2.08, 33.40], [-1.78, 33.42], [-1.45, 33.46]],
  },
  {
    id: 'FT-260904',
    name: '高空预警指挥平台 04',
    category: 'aircraft',
    country: '摩洛哥',
    region: '非斯—乌季达纵深预警轨道',
    lng: -3.28,
    lat: 34.48,
    altitude: 12400,
    speed: 810,
    heading: 62,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: true,
    adsbModel: '湾流 G550 预警机',
    adsbIcao: '0200E8',
    callsign: 'RMAF04',
    adsbAirline: '摩洛哥皇家空军',
    radarModel: 'AN/ALR-46(V)3',
    radarBand: 'L/S 宽带',
    radarRfMHz: 2850,
    radarMode: '广域预警搜索',
    commModel: 'MIDS-JTRS',
    commBand: 'UHF/L',
    fusionState: 'confirmed',
    status: 'auto',
    anomalyTags: [],
    memberSources: [
      { id: 'ADSB-0200E8', type: 'adsb', label: 'ADS-B 0200E8 (RMAF04)', detail: '1090ES 广播 · Gulfstream G550 CAEW · 12400 m' },
      { id: 'TRK-10104', type: 'radarTrack', label: '雷情航迹 #10104', detail: '高空跑道形盘旋航迹 · 810 km/h' },
      { id: 'ELINT-20304', type: 'radarEmitter', label: '机载预警辐射源', detail: 'L/S波段 2850 MHz · 360° 持续扫描' },
      { id: 'COMINT-40304', type: 'communication', label: '通信目标 MIDS-JTRS', detail: 'Link-16 主控网络节点' },
    ],
    route: [[-4.10, 34.18], [-3.68, 34.34], [-3.28, 34.48], [-3.52, 34.66], [-3.98, 34.42]],
  },
  {
    id: 'FT-260905',
    name: '乌季达长航时侦察无人机 05',
    category: 'aircraft',
    country: '摩洛哥',
    region: '乌季达南—边境监视走廊',
    lng: -1.86,
    lat: 34.12,
    altitude: 7200,
    speed: 285,
    heading: 108,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: false,
    adsbModel: '',
    radarModel: 'SAR 合成孔径侦察雷达',
    radarBand: 'Ku/X 波段',
    radarRfMHz: 15600,
    radarMode: '合成孔径条带成像',
    commModel: 'SATCOM Ku 测控链路',
    commBand: 'C/Ku 波段',
    fusionState: 'confirmed',
    status: 'auto',
    memberSources: [
      { id: 'TRK-10105', type: 'radarTrack', label: '雷情航迹 #10105', detail: '中空低速小RCS目标 · 285 km/h' },
      { id: 'ELINT-20305', type: 'radarEmitter', label: 'SAR 侦察雷达辐射源', detail: 'Ku波段 15.6 GHz · 侧视条带扫描' },
      { id: 'COMINT-40305', type: 'communication', label: 'SATCOM Ku 测控数传', detail: '宽带图像下行链路 · 14.2 GHz' },
    ],
    route: [[-2.35, 34.38], [-2.10, 34.25], [-1.86, 34.12], [-1.92, 33.86], [-2.22, 34.05]],
  },
  {
    id: 'FT-260906',
    name: '地中海西部海上巡逻机 06',
    category: 'aircraft',
    country: '摩洛哥',
    region: '纳祖尔—奥兰以北海域',
    lng: -2.18,
    lat: 35.62,
    altitude: 3100,
    speed: 385,
    heading: 78,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: true,
    adsbModel: 'CN-235MPA 巡逻机',
    adsbIcao: '020114',
    callsign: 'RMAF235',
    adsbAirline: '摩洛哥皇家空军',
    radarModel: '海面搜索雷达 (X波段)',
    radarBand: 'X 波段',
    radarRfMHz: 9280,
    radarMode: '对海搜索',
    commModel: 'AN/ARC-210(V)',
    commBand: 'VHF/UHF',
    fusionState: 'confirmed',
    status: 'auto',
    anomalyTags: [],
    memberSources: [
      { id: 'ADSB-020114', type: 'adsb', label: 'ADS-B 020114 (RMAF235)', detail: '1090ES 广播 · CN-235MPA · 3100 m' },
      { id: 'TRK-10106', type: 'radarTrack', label: '雷情航迹 #10106', detail: '海上低中空巡逻航迹 · 385 km/h' },
      { id: 'ELINT-20306', type: 'radarEmitter', label: '海面监视雷达', detail: 'X波段 9280 MHz · 对海广域搜索' },
    ],
    route: [[-3.12, 35.42], [-2.68, 35.52], [-2.18, 35.62], [-1.62, 35.72], [-2.25, 35.80]],
  },
  {
    id: 'FT-260907',
    name: '前线运输补给航班 07',
    category: 'aircraft',
    country: '摩洛哥',
    region: '梅克内斯—乌季达内陆航线',
    lng: -3.85,
    lat: 34.25,
    altitude: 6100,
    speed: 445,
    heading: 72,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: true,
    adsbModel: 'C-295M 运输机',
    adsbIcao: '02009C',
    callsign: 'RMAF295',
    adsbAirline: '摩洛哥皇家空军',
    radarModel: '机载气象与导航雷达',
    radarBand: 'X 波段',
    radarRfMHz: 9350,
    radarMode: '导航气象',
    commModel: 'AN/ARC-222',
    commBand: 'VHF',
    fusionState: 'confirmed',
    status: 'auto',
    anomalyTags: [],
    memberSources: [
      { id: 'ADSB-02009C', type: 'adsb', label: 'ADS-B 02009C (RMAF295)', detail: '1090ES 广播 · CASA C-295M · 6100 m' },
      { id: 'TRK-10107', type: 'radarTrack', label: '雷情航迹 #10107', detail: '稳定转场航迹 · 445 km/h' },
    ],
    route: [[-5.50, 33.88], [-4.68, 34.06], [-3.85, 34.25], [-2.88, 34.52], [-1.95, 34.78]],
  },
  {
    id: 'FT-260908',
    name: '卡萨—阿尔及尔民航对照 08',
    category: 'aircraft',
    country: '摩洛哥/法国',
    region: '地中海北侧国际航路 UM603',
    lng: -2.45,
    lat: 36.12,
    altitude: 10650,
    speed: 835,
    heading: 82,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: true,
    adsbModel: 'A320-200 (民航)',
    adsbIcao: '394A18',
    callsign: 'AFR1421',
    adsbAirline: '法国航空',
    radarModel: '民航气象雷达/二次应答',
    radarBand: 'L 波段',
    radarRfMHz: 1090,
    radarPriUs: 6.4,
    radarMode: '民航 S 模式应答',
    commModel: 'VHF-AM 空管电台',
    commBand: 'VHF',
    fusionState: 'confirmed',
    status: 'auto',
    anomalyTags: [],
    memberSources: [
      { id: 'ADSB-394A18', type: 'adsb', label: 'ADS-B 394A18 (AFR1421)', detail: '1090ES 广播 · Airbus A320-200 · 10650 m' },
      { id: 'TRK-10108', type: 'radarTrack', label: '雷情航迹 #10108', detail: '国际航路巡航 · 835 km/h' },
    ],
    route: [[-4.20, 35.85], [-3.30, 35.98], [-2.45, 36.12], [-1.40, 36.26], [-0.45, 36.38]],
  },
  {
    id: 'FT-260912',
    name: '乌季达南疑似伪装民航 12',
    category: 'aircraft',
    country: '摩洛哥',
    region: '乌季达南—特莱姆森边境走廊',
    lng: -1.68,
    lat: 34.28,
    altitude: 1380,
    speed: 960,
    heading: 132,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: true,
    adsbModel: 'A320-200 (民航)',
    adsbIcao: '0209F1',
    callsign: 'AFR2814',
    adsbAirline: '法国航空',
    radarModel: 'AN/APG-83',
    radarBand: 'X 波段',
    radarRfMHz: 9460,
    radarPriUs: 0.32,
    radarMode: '跟踪',
    commModel: 'MIDS-JTRS',
    commBand: 'UHF/L',
    fusionState: 'unconfirmed',
    status: 'auto',
    memberSources: [
      { id: 'ADSB-0209F1', type: 'adsb', label: 'ADS-B 0209F1 (AFR2814)', detail: '1090ES 广播 · 自称 Airbus A320-200（法国航空）' },
      { id: 'TRK-10112', type: 'radarTrack', label: '雷情航迹 #10112', detail: '低空超高速突防航迹 · 1380 m · 960 km/h · 末段急转' },
      { id: 'ELINT-20312', type: 'radarEmitter', label: '雷达辐射源 AN/APG-83', detail: 'X波段 9460 MHz · PRI 0.32μs · 机载相控阵跟踪态' },
      { id: 'COMINT-40312', type: 'communication', label: '通信目标 MIDS-JTRS', detail: 'Link-16 跳频战术数据链 · 969-1206 MHz' },
    ],
    route: [[-2.52, 34.48], [-2.22, 34.48], [-1.94, 34.47], [-1.68, 34.28]],
  },
  {
    id: 'FT-260913',
    name: '布阿尔法外侧疑似伪装通航 13',
    category: 'aircraft',
    country: '摩洛哥',
    region: '布阿尔法—边境浅近纵深',
    lng: -1.92,
    lat: 33.18,
    altitude: 6200,
    speed: 415,
    heading: 166,
    businessTime: '2026-11-27 09:42:15',
    hasAdsb: true,
    adsbModel: 'A320-200 (民航)',
    adsbIcao: '0204C8',
    callsign: 'RAM742',
    adsbAirline: '摩洛哥皇家航空',
    radarModel: '对地监视雷达',
    radarBand: 'X 波段',
    radarRfMHz: 9340,
    radarPriUs: 1.8,
    radarMode: '边扫描边跟踪',
    commModel: 'AN/ARC-210(V)',
    commBand: 'VHF/UHF',
    fusionState: 'unconfirmed',
    status: 'auto',
    memberSources: [
      { id: 'ADSB-0204C8', type: 'adsb', label: 'ADS-B 0204C8 (RAM742)', detail: '1090ES 广播 · 自称 Airbus A320-200（摩洛哥皇家航空）' },
      { id: 'TRK-10113', type: 'radarTrack', label: '雷情航迹 #10113', detail: '中空低速边境折返航迹 · 6200 m · 415 km/h' },
      { id: 'ELINT-20313', type: 'radarEmitter', label: '机载对地监视雷达', detail: 'X波段 9340 MHz · PRI 1.8μs · 侧视扫描监视' },
      { id: 'COMINT-40313', type: 'communication', label: '通信目标 AN/ARC-210(V)', detail: 'VHF/UHF 跳频战术情报回传链路 · 308.2 MHz' },
    ],
    route: [[-2.35, 33.42], [-2.12, 33.36], [-1.96, 33.32], [-1.92, 33.18]],
  },
]

// 供“目标跟踪与分析系统 -> 实时融合态势”动态演练触发的新增融合目标池
export const DYNAMIC_FUSION_SCENARIOS = [
  {
    id: 'FT-260909',
    name: '突现无广播战斗机 09',
    category: 'aircraft',
    country: '摩洛哥',
    region: '乌季达东—特莱姆森当面',
    lng: -1.52,
    lat: 34.48,
    altitude: 6400,
    speed: 980,
    heading: 102,
    hasAdsb: false,
    adsbModel: '',
    radarModel: 'AN/APG-68',
    radarBand: 'X 波段',
    radarRfMHz: 9380,
    radarMode: '跟踪',
    commModel: 'IDM-401',
    commBand: 'VHF/UHF',
    fusionState: 'unconfirmed',
    status: 'auto',
    newlyFused: true,
    memberSources: [
      { id: 'TRK-10109', type: 'radarTrack', label: '雷情航迹 #10109', detail: '高速东进航迹 · 980 km/h' },
      { id: 'ELINT-20309', type: 'radarEmitter', label: '雷达辐射源 AN/APG-68', detail: 'X波段 9380 MHz · 脉冲多普勒跟踪' },
      { id: 'COMINT-40309', type: 'communication', label: '通信目标 IDM-401', detail: 'VHF/UHF 战术数据调制解调器' },
    ],
    route: [[-2.35, 34.60], [-1.92, 34.54], [-1.52, 34.48], [-1.18, 34.42]],
  },
  {
    id: 'FT-260910',
    name: '新融合低空突击编队 10',
    category: 'aircraft',
    country: '摩洛哥',
    region: '菲吉格西北走廊',
    lng: -1.72,
    lat: 32.68,
    altitude: 920,
    speed: 940,
    heading: 112,
    hasAdsb: false,
    adsbModel: '',
    radarModel: 'AN/APG-66',
    radarBand: 'X 波段',
    radarRfMHz: 9820,
    radarMode: '火控跟踪',
    commModel: 'AN/ARC-222',
    commBand: 'VHF/UHF',
    fusionState: 'unconfirmed',
    status: 'auto',
    newlyFused: true,
    memberSources: [
      { id: 'TRK-10110', type: 'radarTrack', label: '雷情航迹 #10110', detail: '低空突防航迹 · 920 m · 940 km/h' },
      { id: 'ELINT-20310', type: 'radarEmitter', label: '雷达辐射源 AN/APG-66', detail: 'X波段 9820 MHz · 火控跟踪态' },
      { id: 'COMINT-40310', type: 'communication', label: '通信目标 AN/ARC-222', detail: 'VHF/UHF 战术加密电台' },
    ],
    route: [[-2.48, 32.96], [-2.10, 32.82], [-1.72, 32.68], [-1.36, 32.54]],
  },
  {
    id: 'FT-260911',
    name: 'ADS-B 融合侦察监视机 11',
    category: 'aircraft',
    country: '摩洛哥',
    region: '拉巴特—乌季达边境线',
    lng: -2.42,
    lat: 34.86,
    altitude: 7600,
    speed: 470,
    heading: 88,
    hasAdsb: true,
    adsbModel: '超级空中国王 200T',
    adsbIcao: '0201A2',
    callsign: 'RMAF200',
    radarModel: '对地监视雷达',
    radarBand: 'X 波段',
    radarRfMHz: 9320,
    radarMode: '边扫描边跟踪',
    commModel: 'AN/ARC-210(V)',
    commBand: 'VHF/UHF',
    fusionState: 'confirmed',
    status: 'auto',
    newlyFused: true,
    memberSources: [
      { id: 'ADSB-0201A2', type: 'adsb', label: 'ADS-B 0201A2 (RMAF200)', detail: '1090ES 广播 · Super King Air B200T' },
      { id: 'TRK-10111', type: 'radarTrack', label: '雷情航迹 #10111', detail: '边境平行巡航航迹 · 470 km/h' },
      { id: 'ELINT-20311', type: 'radarEmitter', label: '机载对地监视雷达', detail: 'X波段 9320 MHz' },
    ],
    route: [[-3.30, 34.82], [-2.85, 34.84], [-2.42, 34.86], [-1.96, 34.88]],
  },
]

// 根据多源实测观测量（航迹高度/速度、ELINT 雷达模式、应答状态）自动推导目标状态标与异常特征标
export function deriveFusionTags(rawTarget) {
  const radarMode = String(rawTarget.radarMode || '')
  const radarModel = String(rawTarget.radarModel || '')
  const altitude = Number(rawTarget.altitude) || 0
  const speed = Number(rawTarget.speed) || 0
  const hasAdsb = Boolean(rawTarget.hasAdsb)
  const legacyTags = Array.isArray(rawTarget.anomalyTags) ? rawTarget.anomalyTags : []
  const newlyFused = Boolean(rawTarget.newlyFused) || legacyTags.includes('新触发融合')
  const adsbDropped =
    !hasAdsb &&
    (Boolean(rawTarget.adsbDropped) ||
      legacyTags.includes('ADS-B中途关闭') ||
      rawTarget.id === 'FT-260902')

  const statusTags = []
  if (newlyFused) statusTags.push('新触发融合')

  const anomalyTags = []
  // 0. ADS-B 民航身份反伪装快速判定（有 ADS-B 声称民航，但载荷或运动包线明显违背民航特征）
  const adsbModel = String(rawTarget.adsbModel || '')
  const adsbProf = findOsintProfile(adsbModel)
  const isCivilClaim = hasAdsb && (adsbProf?.category === '民航' || /民航|A319|A320|A321|B737|B738/i.test(adsbModel))
  const radarRfMHz = rawTarget.radarRfMHz == null ? null : Number(rawTarget.radarRfMHz)
  const commModel = String(rawTarget.commModel || '')
  const commBand = String(rawTarget.commBand || '')
  const nonCivilRadar =
    Boolean(radarModel && /APG|APQ|ALR|SAR|火控|对地监视|海面搜索|干扰/i.test(radarModel)) ||
    (radarRfMHz != null && radarRfMHz > 1350 && !/民航|气象/i.test(radarModel))
  const nonCivilComm =
    Boolean(commModel && /MIDS|Link-16|IDM|ARC|SATCOM|测控|战术/i.test(commModel)) ||
    Boolean(commBand && /UHF|Ku|C\s*波段/i.test(commBand))
  const nonCivilKinematics =
    (altitude > 0 && altitude < 4500) ||
    (speed > 0 && (speed > 930 || (altitude >= 5500 && speed < 550)))
  const adsbSpoofSuspected = Boolean(isCivilClaim && (nonCivilRadar || nonCivilComm || nonCivilKinematics))
  if (adsbSpoofSuspected) {
    anomalyTags.push('疑似伪装ADS-B')
  }

  // 1. ELINT 雷达辐射源工作模式特征
  if (/宽带.*(压制|干扰)|电子.*压制|干扰/.test(radarMode)) {
    anomalyTags.push('宽带干扰辐射')
  } else if (/火控/.test(radarMode) || (radarMode === '跟踪' && /APG|火控/i.test(radarModel))) {
    anomalyTags.push('火控雷达跟踪态')
  } else if (/合成孔径|SAR/i.test(radarMode) || /SAR/i.test(radarModel)) {
    anomalyTags.push('SAR条带成像辐射')
  }

  // 2. 雷情航迹运动学包线特征
  if (altitude > 0 && altitude <= 1000 && speed >= 800) {
    anomalyTags.push('超低空高速')
  } else if (altitude > 0 && altitude <= 2000 && speed >= 750) {
    anomalyTags.push('低空高速')
  }

  return { statusTags, anomalyTags, newlyFused, adsbDropped, adsbSpoofSuspected }
}

export function enrichFusionTarget(rawTarget) {
  const inference = inferModelsFromPayloads({
    hasAdsb: rawTarget.hasAdsb,
    adsbModel: rawTarget.adsbModel,
    radarModel: rawTarget.radarModel,
    radarRfMHz: rawTarget.radarRfMHz,
    radarBand: rawTarget.radarBand,
    commModel: rawTarget.commModel,
    commBand: rawTarget.commBand,
    speed: rawTarget.speed,
    altitude: rawTarget.altitude,
  })
  const finalModel = rawTarget.confirmedModel || inference.topModel
  const finalProb = rawTarget.confirmedModel ? 100 : inference.topProbability
  const osintProfile = findOsintProfile(finalModel)
  const { statusTags, anomalyTags, newlyFused, adsbDropped, adsbSpoofSuspected } = deriveFusionTags(rawTarget)
  const unmaskedInference = adsbSpoofSuspected
    ? inferModelsFromPayloads({
        hasAdsb: false,
        adsbModel: '',
        radarModel: rawTarget.radarModel,
        radarRfMHz: rawTarget.radarRfMHz,
        radarBand: rawTarget.radarBand,
        commModel: rawTarget.commModel,
        commBand: rawTarget.commBand,
        speed: rawTarget.speed,
        altitude: rawTarget.altitude,
      })
    : null
  return {
    ...rawTarget,
    newlyFused,
    adsbDropped,
    adsbSpoofSuspected,
    unmaskedInference,
    statusTags,
    anomalyTags,
    model: finalModel,
    probability: finalProb,
    confidence: +(finalProb / 100).toFixed(2),
    inference,
    osintId: rawTarget.confirmedModel
      ? osintProfile?.osintId || ''
      : rawTarget.osintId || osintProfile?.osintId || inference.osintId || '',
    osintProfile,
  }
}

export function getSharedFusionTargets() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FUSION_TARGETS)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed.map(enrichFusionTarget)
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SHARED_FUSION_TARGETS.map(enrichFusionTarget)
}

export function saveSharedFusionTargets(targets) {
  try {
    const slim = targets.map(({ osintProfile, ...rest }) => rest)
    window.localStorage.setItem(STORAGE_KEYS.FUSION_TARGETS, JSON.stringify(slim))
  } catch {
    // ignore
  }
}

export function resetSharedFusionTargets() {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.FUSION_TARGETS)
  } catch {
    // ignore
  }
  return DEFAULT_SHARED_FUSION_TARGETS.map(enrichFusionTarget)
}

// ---------- 4. 历史规律基线库（由情报综合分析沉淀，供跨子系统与智能问答消费） ----------
export const DEFAULT_INTEL_BASELINES = [
  {
    id: 'BL-F16V-01',
    title: 'F-16V 东部边境常规巡逻规律基线',
    model: 'F-16V Block 70/72',
    sourceModule: '综合分析 · 型号典型活动链',
    publishedAt: '2026-11-26 17:30',
    sampleCount: 42,
    confidence: '高 (92%)',
    typicalHours: '09:00-11:30 · 14:30-16:30',
    typicalBase: '本格里尔空军基地',
    typicalRoute: 'RT-01 本格里尔 → 乌季达西部防空识别区',
    typicalArea: '乌季达西侧 80~140 km 纵深训练区',
    normalMinDistanceToFriendlyKm: 95,
    typicalRadarMode: '搜索',
    typicalAdsb: '演训前半段开启，入区后偶发静默',
    typicalComm: 'MIDS-JTRS / IDM-401 常规编队通联',
    summary: '历史 42 架次表明：F-16V 通常在白天双峰时段活动，一般止步于我方特莱姆森防线以西 95 km 外，以搜索模式为主；若抵近 90 km 内且切入跟踪态并全程静默，属于明显偏离历史基线的高危异动。',
  },
  {
    id: 'BL-20FECM-02',
    title: '20F-ECM 电子干扰机边境侦察规律基线',
    model: '20F-ECM 电子干扰机',
    sourceModule: '电磁活动分析 · 任务沉淀',
    publishedAt: '2026-11-25 16:15',
    sampleCount: 18,
    confidence: '高 (89%)',
    typicalHours: '10:00-12:00 · 15:00-17:00',
    typicalBase: '拉巴特-萨莱空军基地',
    typicalRoute: 'RT-03 拉巴特 → 菲吉格西部走廊',
    typicalArea: '菲吉格西侧高空侦察轨道',
    normalMinDistanceToFriendlyKm: 110,
    typicalRadarMode: '被动电子侦察（无宽带压制）',
    typicalAdsb: '转场开启，临近边境关闭',
    typicalComm: 'AN/ARC-210(V) UHF 跳频回传',
    summary: '历史 18 架次显示：20F-ECM 常规以 110 km 外被动侦听为主；一旦前出至菲吉格—贝沙尔 100 km 内并开启 S/C/X 宽带压制发射，通常预示针对我方防空雷达网的电子对抗试探。',
  },
  {
    id: 'BL-F5E-03',
    title: 'F-5E 虎II 东部前沿巡逻基线',
    model: 'F-5E 虎II',
    sourceModule: '航路规律分析 · 任务沉淀',
    publishedAt: '2026-11-24 14:40',
    sampleCount: 31,
    confidence: '高 (88%)',
    typicalHours: '08:30-11:00',
    typicalBase: '梅克内斯-巴萨廷空军基地',
    typicalRoute: 'RT-02 梅克内斯 → 布阿尔法北侧',
    typicalArea: '中空 4500~7500 m 边境平行巡逻',
    normalMinDistanceToFriendlyKm: 85,
    typicalRadarMode: '搜索',
    typicalAdsb: '部分架次关闭',
    typicalComm: 'AN/ARC-164 UHF 语音',
    summary: '常规维持中空 5000 m 以上平行边境飞行；若高度骤降至 2000 m 以下且航向直指我方梅舍里亚方向，高度符合低空突防试探特征。',
  },
  {
    id: 'BL-G550-04',
    title: '湾流 G550 预警机纵深预警轨道基线',
    model: '湾流 G550 预警机',
    sourceModule: '区域活动分析 · 任务沉淀',
    publishedAt: '2026-11-23 11:20',
    sampleCount: 26,
    confidence: '高 (94%)',
    typicalHours: '08:00-14:00（长航时 4~6 小时）',
    typicalBase: '拉巴特-萨莱空军基地',
    typicalRoute: '非斯—乌季达纵深跑道形轨道',
    typicalArea: '距我方防线 180~260 km 纵深高空',
    normalMinDistanceToFriendlyKm: 185,
    typicalRadarMode: '广域预警搜索',
    typicalAdsb: '全程开启军用/政务应答',
    typicalComm: 'MIDS-JTRS Link-16 指挥网主控',
    summary: '高价值预警平台长期在 185 km 以外纵深安全区执行广域监视与 Link-16 组网引导，与前沿战斗机同时在线时构成体系化空中编成。',
  },
  {
    id: 'BL-HERON-05',
    title: '苍鹭 TP 无人机边境监视基线',
    model: '苍鹭 TP 无人机',
    sourceModule: '时间规律分析 · 任务沉淀',
    publishedAt: '2026-11-22 18:05',
    sampleCount: 29,
    confidence: '高 (90%)',
    typicalHours: '07:00-19:00（日间长航时留空）',
    typicalBase: '乌季达前进基地',
    typicalRoute: '乌季达南—布阿尔法往返扫描带',
    typicalArea: '边境西侧 45~90 km 往返扫描',
    normalMinDistanceToFriendlyKm: 65,
    typicalRadarMode: '合成孔径条带成像',
    typicalAdsb: '全程关闭',
    typicalComm: 'SATCOM Ku 宽带测控',
    summary: '高频出现于乌季达南侧走廊，以合成孔径雷达对我方边境阵地实施条带成像侦察；若逼近 65 km 以内需重点防范抵近侦察。',
  },
  {
    id: 'BL-CN235-06',
    title: 'CN-235MPA 地中海西部巡逻基线',
    model: 'CN-235MPA 巡逻机',
    sourceModule: '机场活动分析 · 任务沉淀',
    publishedAt: '2026-11-21 15:10',
    sampleCount: 22,
    confidence: '中 (84%)',
    typicalHours: '09:00-13:00',
    typicalBase: '盖尼特拉空军基地',
    typicalRoute: '纳祖尔沿岸—地中海西部公海',
    typicalArea: '阿尔沃兰海南部海域',
    normalMinDistanceToFriendlyKm: 120,
    typicalRadarMode: '对海搜索',
    typicalAdsb: '常规开启',
    typicalComm: 'AN/ARC-210(V) 海空通联',
    summary: '主要担负海域监视与沿岸巡逻，常规与我方奥兰港保持 120 km 以上安全间隔。',
  },
]

export function getSharedIntelBaselines() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.INTEL_BASELINES)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_INTEL_BASELINES]
}

export function publishIntelBaseline(baseline) {
  const list = getSharedIntelBaselines()
  const item = {
    id: baseline.id || `BL-CUSTOM-${Date.now().toString().slice(-5)}`,
    publishedAt: baseline.publishedAt || new Date().toISOString().replace('T', ' ').slice(0, 16),
    ...baseline,
  }
  const idx = list.findIndex((x) => x.id === item.id)
  if (idx >= 0) list[idx] = item
  else list.unshift(item)
  try {
    window.localStorage.setItem(STORAGE_KEYS.INTEL_BASELINES, JSON.stringify(list))
  } catch {
    // ignore
  }
  return item
}

export function removeIntelBaseline(id) {
  const next = getSharedIntelBaselines().filter((x) => x.id !== id)
  try {
    window.localStorage.setItem(STORAGE_KEYS.INTEL_BASELINES, JSON.stringify(next))
  } catch {
    // ignore
  }
  return next
}

// ---------- 4B. 情报综合与分析系统产出数据（任务区域 + 主要航线，实时联动子系统 3 与子系统 4） ----------
export const DEFAULT_SHARED_INTEL_AREAS = [
  {
    id: 'TA-E01',
    name: '乌季达—特莱姆森前沿演训任务区',
    kind: 'task',
    taskKind: '演训',
    color: '#ef7777',
    coords: [
      [-1.38, 34.42],
      [-0.68, 34.42],
      [-0.62, 35.02],
      [-1.34, 35.04],
    ],
    center: [-1.01, 34.72],
    sourceTaskId: 'T-AR-01',
    sourceTaskName: '边境前沿高频演训与抵近空域规律分析',
    peakHours: '09:00-11:30 / 14:30-16:30',
    dominantModels: ['F-16V Block 70/72', 'F-16CJ Blk 52'],
    note: '战斗机高频抵近与火控跟踪活动空域，紧邻我方特莱姆森防空雷达阵地',
    visible: true,
  },
  {
    id: 'TA-E02',
    name: '菲吉格—贝沙尔电子干扰任务区',
    kind: 'task',
    taskKind: '电子干扰',
    color: '#ff7a33',
    coords: [
      [-1.88, 31.86],
      [-0.96, 31.86],
      [-0.92, 32.56],
      [-1.84, 32.58],
    ],
    center: [-1.4, 32.22],
    sourceTaskId: 'T-EM-01',
    sourceTaskName: '菲吉格当面机载干扰载荷规律分析',
    peakHours: '09:30-12:00 / 15:00-17:00',
    dominantModels: ['20F-ECM 电子干扰机', '超级空中国王 200T'],
    note: '电子战平台宽带侦察与压制辐射高发区，直面我方贝沙尔防空与电抗阵地',
    visible: true,
  },
  {
    id: 'TA-E03',
    name: '布阿尔法—梅舍里亚边境巡逻任务区',
    kind: 'task',
    taskKind: '巡逻',
    color: '#e6b01d',
    coords: [
      [-1.36, 33.12],
      [-0.46, 33.12],
      [-0.42, 33.86],
      [-1.32, 33.88],
    ],
    center: [-0.89, 33.5],
    sourceTaskId: 'T-AR-02',
    sourceTaskName: '中段边境巡逻与低空试探活动分析',
    peakHours: '08:30-11:00 / 14:00-16:00',
    dominantModels: ['F-5E 虎II', '苍鹭 TP 无人机'],
    note: '轻型战斗机与长航时无人机重点巡逻及低空试探空域',
    visible: true,
  },
  {
    id: 'TA-E04',
    name: '非斯—乌季达纵深预警任务区',
    kind: 'task',
    taskKind: '跟踪监视',
    color: '#17c7bb',
    coords: [
      [-4.28, 34.04],
      [-3.02, 34.04],
      [-2.96, 34.82],
      [-4.24, 34.84],
    ],
    center: [-3.62, 34.44],
    sourceTaskId: 'T-AR-02',
    sourceTaskName: '战斗机与预警机协同活动分析',
    peakHours: '08:00-14:00',
    dominantModels: ['湾流 G550 预警机'],
    note: '高空预警机跑道形盘旋与 Link-16 态势指挥引导核心空域',
    visible: true,
  },
  {
    id: 'TA-D1',
    name: '地中海西部海域巡逻任务区',
    kind: 'task',
    taskKind: '侦察',
    color: '#5298ff',
    coords: [
      [-1.68, 35.48],
      [-0.42, 35.48],
      [-0.38, 36.26],
      [-1.64, 36.28],
    ],
    center: [-1.03, 35.88],
    sourceTaskId: 'T-AR-01',
    sourceTaskName: '地中海西部沿岸海上巡逻与监视规律',
    peakHours: '09:00-13:00',
    dominantModels: ['CN-235MPA 巡逻机'],
    note: '纳祖尔至奥兰以北海域对海搜索与舰船电子监视任务区',
    visible: true,
  },
]

export const DEFAULT_SHARED_INTEL_ROUTES = [
  {
    id: 'RT-E01',
    name: '梅克内斯—乌季达前出主航线',
    category: '入航线',
    color: '#64b8ff',
    coords: [
      [-5.52, 33.88],
      [-4.68, 34.06],
      [-3.85, 34.25],
      [-2.88, 34.52],
      [-2.12, 34.68],
      [-1.6, 34.73],
      [-1.15, 34.76],
    ],
    useCount: 126,
    typicalModels: ['F-16V Block 70/72', 'C-295M 运输机'],
    targetAreaId: 'TA-E01',
    sourceTaskId: 'T-RT-01',
    sourceTaskName: '主要航线聚类分析（北部边境前出通道）',
    note: '主力战机与前线补给机由梅克内斯向乌季达及特莱姆森方向前出的高频主航线',
    visible: true,
  },
  {
    id: 'RT-E02',
    name: '拉巴特—菲吉格电子侦察主航线',
    category: '入航线',
    color: '#aa87f5',
    coords: [
      [-6.75, 34.05],
      [-4.92, 33.42],
      [-3.25, 32.86],
      [-2.35, 32.56],
      [-1.72, 32.35],
      [-1.25, 32.14],
    ],
    useCount: 68,
    typicalModels: ['20F-ECM 电子干扰机', 'F-16CJ Blk 52'],
    targetAreaId: 'TA-E02',
    sourceTaskId: 'T-RT-01',
    sourceTaskName: '主要航线聚类分析（南部电子侦察走廊）',
    note: '拉巴特起飞沿菲吉格走廊抵近我方贝沙尔防空网的电子对抗与侦察主航线',
    visible: true,
  },
  {
    id: 'RT-E03',
    name: '本格里尔—布阿尔法常态巡逻主航线',
    category: '入航线',
    color: '#17c7bb',
    coords: [
      [-7.91, 32.13],
      [-5.95, 32.58],
      [-4.15, 32.96],
      [-2.75, 33.18],
      [-1.95, 33.16],
      [-1.35, 33.18],
    ],
    useCount: 94,
    typicalModels: ['F-5E 虎II', 'F-16V Block 70/72'],
    targetAreaId: 'TA-E03',
    sourceTaskId: 'T-RT-02',
    sourceTaskName: '中段边境往返进出航线使用频次规律',
    note: '中段边境常态中空巡逻走廊，常规飞行高度 4500~7500 m',
    visible: true,
  },
  {
    id: 'RT-E04',
    name: '纳祖尔—地中海西部海上巡逻主航线',
    category: '任务航线',
    color: '#38bdf8',
    coords: [
      [-3.12, 35.42],
      [-2.68, 35.52],
      [-2.18, 35.62],
      [-1.58, 35.73],
      [-0.96, 35.84],
    ],
    useCount: 82,
    typicalModels: ['CN-235MPA 巡逻机'],
    targetAreaId: 'TA-D1',
    sourceTaskId: 'T-RT-02',
    sourceTaskName: '地中海西部海域巡逻主航线聚类',
    note: '海上巡逻机沿北非海岸外侧高频巡逻航线',
    visible: true,
  },
  {
    id: 'TR-E04',
    name: '非斯—乌季达纵深预警盘旋航线',
    category: '任务航线',
    color: '#5be59e',
    coords: [
      [-4.1, 34.18],
      [-3.68, 34.34],
      [-3.28, 34.48],
      [-3.52, 34.66],
      [-3.98, 34.42],
      [-4.1, 34.18],
    ],
    useCount: 74,
    typicalModels: ['湾流 G550 预警机'],
    targetAreaId: 'TA-E04',
    sourceTaskId: 'T-RT-01',
    sourceTaskName: '预警机区内作业轨道提取',
    note: '预警机在纵深安全区执行广域扫描与指挥引导的跑道形作业航线',
    visible: true,
  },
  {
    id: 'RT-E05',
    name: '乌季达南—边境无人机侦察扫描航线',
    category: '任务航线',
    color: '#e6b01d',
    coords: [
      [-2.35, 34.38],
      [-2.1, 34.25],
      [-1.86, 34.12],
      [-1.92, 33.86],
      [-2.22, 34.05],
    ],
    useCount: 88,
    typicalModels: ['苍鹭 TP 无人机', 'RQ-1 捕食者 XP'],
    targetAreaId: 'TA-E03',
    sourceTaskId: 'T-RT-02',
    sourceTaskName: '无人机往返条带侦察航线聚类',
    note: '长航时侦察无人机在乌季达南侧边境走廊执行 SAR 成像的往返航线',
    visible: true,
  },
]

function calcPolygonCenter(coords) {
  if (!Array.isArray(coords) || !coords.length) return [-1.5, 34.0]
  const lon = coords.reduce((s, p) => s + Number(p[0] || 0), 0) / coords.length
  const lat = coords.reduce((s, p) => s + Number(p[1] || 0), 0) / coords.length
  return [+lon.toFixed(3), +lat.toFixed(3)]
}

export function getSharedIntelAreas() {
  let baseList = structuredClone(DEFAULT_SHARED_INTEL_AREAS)
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.INTEL_AREAS)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) baseList = parsed
    }
  } catch {
    // ignore
  }

  // 自动合并「情报综合与分析系统」(子系统 3) 中分析员新建/配置的已完成任务区域
  try {
    const rawTasks = window.localStorage.getItem(STORAGE_KEYS.INTEL_UNIFIED_TASKS)
    if (rawTasks) {
      const tasks = JSON.parse(rawTasks)
      if (Array.isArray(tasks)) {
        const map = new Map(baseList.map((a) => [a.id, a]))
        for (const task of tasks) {
          const areas = task?.params?.areas
          if (!Array.isArray(areas)) continue
          for (const a of areas) {
            if (!a?.id || !Array.isArray(a.coords) || a.coords.length < 3) continue
            const existing = map.get(a.id)
            if (existing) {
              if (existing.fromIntelTask) {
                existing.name = a.name || existing.name
                existing.coords = a.coords.map((c) => [Number(c[0]), Number(c[1])])
                existing.center =
                  Array.isArray(a.center) && a.center.length === 2 ? a.center : calcPolygonCenter(a.coords)
                existing.taskKind = a.taskKind || existing.taskKind
              }
              continue
            }
            map.set(a.id, {
              id: a.id,
              name: a.name || a.id,
              kind: a.kind || 'task',
              taskKind: a.taskKind || (a.kind === 'task' ? '巡逻' : '监测'),
              color: a.color || (a.kind === 'task' ? '#ef7777' : '#17c7bb'),
              coords: a.coords.map((c) => [Number(c[0]), Number(c[1])]),
              center: Array.isArray(a.center) && a.center.length === 2 ? a.center : calcPolygonCenter(a.coords),
              sourceTaskId: task.id || 'INTEL-TASK',
              sourceTaskName: task.name || '情报综合分析任务',
              peakHours: '09:00-11:00 / 14:00-16:00',
              dominantModels: Array.isArray(task.params?.targetModels) ? task.params.targetModels : [],
              note: a.note || `自动接入自情报综合任务「${task.name}」`,
              fromIntelTask: true,
              visible: false, // 西部历史任务区默认静默挂载，用户可一键勾选叠加
            })
          }
        }
        return [...map.values()]
      }
    }
  } catch {
    // ignore
  }
  return baseList
}

export function saveSharedIntelAreas(areas) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.INTEL_AREAS, JSON.stringify(areas))
  } catch {
    // ignore
  }
}

export function getSharedIntelRoutes() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.INTEL_ROUTES)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    // ignore
  }
  return structuredClone(DEFAULT_SHARED_INTEL_ROUTES)
}

export function saveSharedIntelRoutes(routes) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.INTEL_ROUTES, JSON.stringify(routes))
  } catch {
    // ignore
  }
}

function formatNowTimestamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function getPublishedKnowledgeRoutes() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.KB_PUBLISHED_ROUTES)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return []
}

export function publishRouteToKnowledgeBase(routePayload) {
  const list = getPublishedKnowledgeRoutes()
  const routeCode = String(routePayload.routeCode || routePayload.id || `RT-${Date.now().toString().slice(-4)}`).trim()
  const kbId = String(routePayload.kbId || `main_route-${routeCode}`)
  const nowText = routePayload.publishedAt || formatNowTimestamp()
  const savedAt = Number(routePayload.savedAt) || Date.now()
  const coords = Array.isArray(routePayload.coords)
    ? routePayload.coords.map((pt) => [Number(pt[0]), Number(pt[1])]).filter((pt) => Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
    : []

  const record = {
    id: kbId,
    routeCode,
    name: String(routePayload.name || routeCode).trim(),
    category: routePayload.category || '任务航线',
    color: routePayload.color || '#64b8ff',
    relatedAreaId: routePayload.relatedAreaId || '',
    relatedAreaName: routePayload.relatedAreaName || '—',
    from: routePayload.from || '',
    to: routePayload.to || '',
    originName: routePayload.originName || '',
    destinationName: routePayload.destinationName || '',
    coords,
    useCount: Number(routePayload.useCount) || 0,
    sampleCount: Number(routePayload.sampleCount) || Math.max(12, Math.round((Number(routePayload.useCount) || 24) * 0.72)),
    targetCount: Number(routePayload.targetCount) || 10,
    distance: Number(routePayload.distance) || 0,
    typicalModels: Array.isArray(routePayload.typicalModels) ? routePayload.typicalModels.filter(Boolean) : [],
    sourceTaskId: routePayload.sourceTaskId || '',
    sourceTaskName: routePayload.sourceTaskName || '主要航线分析',
    sourceTimeRange: Array.isArray(routePayload.sourceTimeRange) ? routePayload.sourceTimeRange : [],
    note: String(routePayload.note || '').trim(),
    source: routePayload.source || '情报分析 · 主要航线聚类',
    publishedAt: nowText,
    savedAt,
  }

  const next = list.filter((item) => item.id !== record.id && item.routeCode !== record.routeCode)
  next.unshift(record)
  try {
    window.localStorage.setItem(STORAGE_KEYS.KB_PUBLISHED_ROUTES, JSON.stringify(next))
  } catch {
    // ignore
  }

  // 同步写入共享主航线列表，支撑跨子系统态势叠加与引用
  const sharedRoutes = getSharedIntelRoutes()
  const sharedItem = {
    id: routeCode,
    name: record.name,
    category: record.category,
    color: record.color,
    coords: record.coords,
    useCount: record.useCount,
    typicalModels: record.typicalModels,
    targetAreaId: record.relatedAreaId,
    relatedAreaName: record.relatedAreaName,
    sourceTaskId: record.sourceTaskId,
    sourceTaskName: record.sourceTaskName,
    note: record.note || `已发布入情报知识库（${record.publishedAt}）`,
    publishedToKb: true,
    kbId: record.id,
    publishedAt: record.publishedAt,
    visible: true,
  }
  const sIdx = sharedRoutes.findIndex((item) => item.id === sharedItem.id)
  if (sIdx >= 0) sharedRoutes[sIdx] = { ...sharedRoutes[sIdx], ...sharedItem }
  else sharedRoutes.unshift(sharedItem)
  saveSharedIntelRoutes(sharedRoutes)

  return record
}

// ---------- 5. qbcl 我情设备部署与威胁评估/意图预测引擎（子系统 4 核心） ----------
export const DEFAULT_FRIENDLY_DEFENSE = {
  // 三层警戒半径（公里）
  rings: {
    warningKm: 160,  // 远距预警圈（蓝）
    alertKm: 95,     // 二级警戒圈（橙）
    criticalKm: 45,  // 高危禁入圈（红）
  },
  // 威胁评估四因子权重（之和建议为 100）
  weights: {
    proximity: 40,   // 接近我情设备态势（距离 + 航向接近率）
    electromagnetic: 25, // 电磁载荷特征（火控/干扰开机 + 静默/伪装）
    baselineDeviation: 20, // 任务区入侵与主航线偏离/基线偏离
    platformCapability: 15, // 开源情报装备作战能力
  },
  showRingsOnMap: true,
  assets: [
    {
      id: 'ALG-TLM',
      equipCode: '10101',
      qbclTable: 'recon_radar_interceptequip',
      name: '特莱姆森雷达侦收站',
      type: '雷达侦收',
      lng: -1.31,
      lat: 34.88,
      height: 820,
      addressNo: 3101,
      priority: '高',
      weight: 1.15,
      enabled: true,
      updatedAt: '2026-11-27 09:42:00',
      note: '特莱姆森方向雷达辐射源截获设备',
    },
    {
      id: 'ALG-TLM-EW',
      equipCode: '20101',
      qbclTable: 'recon_comm_signal',
      name: '特莱姆森南通信侦收车',
      type: '通信侦收',
      lng: -1.22,
      lat: 34.56,
      height: null,
      addressNo: null,
      priority: '高',
      weight: 1.1,
      enabled: true,
      updatedAt: '2026-11-27 09:42:08',
      note: '特莱姆森南翼通信信号侦收设备',
    },
    {
      id: 'ALG-ORN',
      equipCode: '10102',
      qbclTable: 'recon_radar_interceptequip',
      name: '奥兰沿岸雷达侦收站',
      type: '雷达侦收',
      lng: -0.59,
      lat: 35.62,
      height: 245,
      addressNo: 3102,
      priority: '高',
      weight: 1.05,
      enabled: true,
      updatedAt: '2026-11-27 09:41:55',
      note: '奥兰沿岸对海对空雷达辐射源截获设备',
    },
    {
      id: 'ALG-NAM',
      equipCode: '30101',
      qbclTable: 'uav_measurement_control',
      name: '奈阿马无人机测控站',
      type: '无人机测控',
      lng: -0.88,
      lat: 33.46,
      height: null,
      addressNo: 3104,
      priority: '高',
      weight: 1.1,
      enabled: true,
      updatedAt: '2026-11-27 09:42:10',
      note: '布阿尔法当面无人机测控信号侦收设备',
    },
    {
      id: 'ALG-MCH',
      equipCode: '20102',
      qbclTable: 'recon_comm_signal',
      name: '梅舍里亚通信侦收站',
      type: '通信侦收',
      lng: -0.28,
      lat: 33.54,
      height: null,
      addressNo: null,
      priority: '高',
      weight: 1.0,
      enabled: true,
      updatedAt: '2026-11-27 09:41:48',
      note: '西部中段通信信号侦收设备',
    },
    {
      id: 'ALG-BCH',
      equipCode: '10103',
      qbclTable: 'recon_radar_interceptequip',
      name: '贝沙尔雷达侦收站',
      type: '雷达侦收',
      lng: -1.12,
      lat: 31.95,
      height: 780,
      addressNo: 3106,
      priority: '高',
      weight: 1.15,
      enabled: true,
      updatedAt: '2026-11-27 09:42:12',
      note: '菲吉格当面雷达辐射源截获设备',
    },
    {
      id: 'ALG-TDF',
      equipCode: '10104',
      qbclTable: 'recon_radar_interceptequip',
      name: '廷杜夫西南雷达侦收站',
      type: '雷达侦收',
      lng: -8.14,
      lat: 27.67,
      height: 410,
      addressNo: 3107,
      priority: '中',
      weight: 1.0,
      enabled: true,
      updatedAt: '2026-11-27 09:41:30',
      note: '西南边境雷达辐射源截获设备',
    },
  ],
}

export function getSharedFriendlyDefense() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.FRIENDLY_DEFENSE)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.rings && Array.isArray(parsed.assets) && parsed.assets.length) {
        const defaultById = new Map(DEFAULT_FRIENDLY_DEFENSE.assets.map((a) => [a.id, a]))
        parsed.assets = parsed.assets.map((a, idx) => {
          const def = defaultById.get(a.id)
          return {
            equipCode: def?.equipCode || String(10101 + idx),
            qbclTable: def?.qbclTable || 'recon_radar_interceptequip',
            height: def?.height ?? null,
            addressNo: def?.addressNo ?? null,
            updatedAt: def?.updatedAt || '2026-11-27 09:42:00',
            ...a,
          }
        })
        return parsed
      }
    }
  } catch {
    // ignore
  }
  return structuredClone(DEFAULT_FRIENDLY_DEFENSE)
}

export function saveSharedFriendlyDefense(config) {
  try {
    window.localStorage.setItem(STORAGE_KEYS.FRIENDLY_DEFENSE, JSON.stringify(config))
  } catch {
    // ignore
  }
}

export function haversineKm(lon1, lat1, lon2, lat2) {
  const R = 6371
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function bearingDeg(lon1, lat1, lon2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2))
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1))
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

export function evaluateTargetThreatAndIntent(target, defenseConfig = getSharedFriendlyDefense(), baselines = getSharedIntelBaselines()) {
  const enriched = target.inference ? target : enrichFusionTarget(target)
  const activeAssets = (defenseConfig.assets || []).filter((a) => a.enabled !== false)
  const rings = defenseConfig.rings || DEFAULT_FRIENDLY_DEFENSE.rings
  const weights = defenseConfig.weights || DEFAULT_FRIENDLY_DEFENSE.weights
  const totalWeight = (weights.proximity + weights.electromagnetic + weights.baselineDeviation + weights.platformCapability) || 100

  // 1. 计算距我方最近要地距离、航向接近角与 ETA
  let nearestAsset = activeAssets[0] || DEFAULT_FRIENDLY_DEFENSE.assets[0]
  let minDistanceKm = Infinity
  for (const asset of activeAssets) {
    const d = haversineKm(enriched.lng, enriched.lat, asset.lng, asset.lat)
    if (d < minDistanceKm) {
      minDistanceKm = d
      nearestAsset = asset
    }
  }
  minDistanceKm = +minDistanceKm.toFixed(1)

  const bearingToAsset = bearingDeg(enriched.lng, enriched.lat, nearestAsset.lng, nearestAsset.lat)
  const heading = Number.isFinite(enriched.heading) ? enriched.heading : 90
  const rawDiff = Math.abs(((heading - bearingToAsset + 540) % 360) - 180)
  const closingCos = Math.cos((rawDiff * Math.PI) / 180) // 1 = 正对接近, -1 = 远离
  const isApproaching = rawDiff <= 55
  const closingSpeedKmh = Math.max(0, Math.round((enriched.speed || 0) * Math.max(0, closingCos)))
  const etaMinutes = closingSpeedKmh > 40 ? Math.max(1, Math.round((minDistanceKm / closingSpeedKmh) * 60)) : null

  let ringZone = '外围监视区'
  if (minDistanceKm <= rings.criticalKm) ringZone = '高危禁入圈内'
  else if (minDistanceKm <= rings.alertKm) ringZone = '警戒圈内'
  else if (minDistanceKm <= rings.warningKm) ringZone = '预警圈内'

  // 因子 1：接近我方态势评分 (0~100)
  let proximityScore = 15
  if (minDistanceKm <= rings.criticalKm) proximityScore = 92
  else if (minDistanceKm <= rings.alertKm) proximityScore = 70 + ((rings.alertKm - minDistanceKm) / Math.max(1, rings.alertKm - rings.criticalKm)) * 22
  else if (minDistanceKm <= rings.warningKm) proximityScore = 38 + ((rings.warningKm - minDistanceKm) / Math.max(1, rings.warningKm - rings.alertKm)) * 32
  else proximityScore = Math.max(8, 36 - (minDistanceKm - rings.warningKm) * 0.12)
  if (isApproaching) proximityScore = Math.min(100, proximityScore + 12)
  else if (rawDiff > 110) proximityScore = Math.max(5, proximityScore - 18)
  proximityScore = Math.round(Math.min(100, proximityScore * (nearestAsset.weight || 1)))

  // 因子 2：电磁与静默特征评分 (0~100)
  const radarMode = String(enriched.radarMode || '')
  let emScore = enriched.hasAdsb ? 18 : 56
  if (/火控|跟踪|照射/.test(radarMode)) emScore += 36
  else if (/压制|干扰/.test(radarMode)) emScore += 34
  else if (/合成孔径|成像|侦察|边扫描/.test(radarMode)) emScore += 22
  else if (/预警|搜索/.test(radarMode)) emScore += 12
  if (enriched.osintProfile?.category === '民航') emScore = 6
  emScore = Math.min(100, Math.round(emScore))

  // 因子 3：历史规律基线比对与偏离度 (0~100)
  const baseline =
    baselines.find((b) => enriched.model && (b.model === enriched.model || enriched.model.includes(b.model.split(' ')[0]))) ||
    null

  const baselineComparisons = []
  let deviationScore = 20
  if (baseline) {
    const distDeviated = minDistanceKm < baseline.normalMinDistanceToFriendlyKm
    baselineComparisons.push({
      dimension: '距我方安全间隔',
      baselineValue: `常规 ≥ ${baseline.normalMinDistanceToFriendlyKm} km`,
      currentValue: `当前 ${minDistanceKm} km (${ringZone})`,
      deviated: distDeviated,
      severity: distDeviated ? (minDistanceKm <= rings.criticalKm ? 'high' : 'medium') : 'normal',
    })
    if (distDeviated) deviationScore += 34

    const radarDeviated =
      /火控|跟踪|压制|干扰/.test(radarMode) && !/火控|跟踪|压制|干扰/.test(baseline.typicalRadarMode || '')
    baselineComparisons.push({
      dimension: '雷达与电磁模式',
      baselineValue: baseline.typicalRadarMode,
      currentValue: radarMode || '常规辐射',
      deviated: radarDeviated,
      severity: radarDeviated ? 'high' : 'normal',
    })
    if (radarDeviated) deviationScore += 30

    const adsbDeviated = !enriched.hasAdsb && /开启/.test(baseline.typicalAdsb || '')
    baselineComparisons.push({
      dimension: 'ADS-B 广播状态',
      baselineValue: baseline.typicalAdsb,
      currentValue: enriched.hasAdsb ? `已广播 (${enriched.callsign || enriched.adsbIcao})` : '全程静默（无广播）',
      deviated: adsbDeviated,
      severity: adsbDeviated ? 'medium' : 'normal',
    })
    if (adsbDeviated) deviationScore += 16

    const lowAltDeviated = enriched.altitude > 0 && enriched.altitude < 2200 && /中空|高空/.test(baseline.typicalArea || '')
    baselineComparisons.push({
      dimension: '飞行高度剖面',
      baselineValue: baseline.typicalArea,
      currentValue: `${enriched.altitude} m · ${enriched.speed} km/h`,
      deviated: lowAltDeviated,
      severity: lowAltDeviated ? 'high' : 'normal',
    })
    if (lowAltDeviated) deviationScore += 24
  } else {
    baselineComparisons.push({
      dimension: '历史活动基线',
      baselineValue: enriched.osintProfile?.category === '民航' ? '国际商业航路常态通行' : '暂未匹配到历史规律基线',
      currentValue: `当前位于 ${enriched.region}`,
      deviated: false,
      severity: 'normal',
    })
    deviationScore = enriched.osintProfile?.category === '民航' ? 5 : 42
  }
  deviationScore = Math.min(100, Math.round(deviationScore))

  // 因子 4：开源情报装备作战能力 (0~100)
  const capabilityScore = enriched.osintProfile?.threatCapabilityScore ?? (enriched.hasAdsb ? 28 : 65)

  // 综合威胁分
  let threatScore = Math.round(
    (proximityScore * weights.proximity +
      emScore * weights.electromagnetic +
      deviationScore * weights.baselineDeviation +
      capabilityScore * weights.platformCapability) /
      totalWeight
  )
  if (enriched.osintProfile?.category === '民航') threatScore = Math.min(18, threatScore)
  const threatLevel = threatScore >= 72 ? '高' : threatScore >= 45 ? '中' : '低'

  // 意图预测引擎（多意图概率分布 + 推理证据链）
  const intentScores = {
    抵近电子侦察: 12,
    防空试探与威慑: 10,
    低空突防演练: 8,
    体系预警指挥协同: 8,
    常规边境巡逻: 20,
    后勤转场与民航过境: 10,
  }
  const intentReasons = []

  if (enriched.osintProfile?.category === '民航') {
    intentScores['后勤转场与民航过境'] += 90
    intentReasons.push('ADS-B 身份完整且沿国际航路高空平稳巡航，判定为民航正常过境')
  } else if (enriched.osintProfile?.category === '运输机') {
    intentScores['后勤转场与民航过境'] += 68
    intentScores['常规边境巡逻'] += 18
    intentReasons.push('运输机平台沿内陆基地间航线稳定飞行，符合前沿后勤保障特征')
  } else if (enriched.osintProfile?.category === '预警机') {
    intentScores['体系预警指挥协同'] += 74
    intentScores['抵近电子侦察'] += 24
    intentReasons.push('高空跑道形盘旋并开启 L/S 广域预警与 Link-16 主控链路，为前沿机群提供空中态势引导')
  } else if (enriched.osintProfile?.category === '电子战飞机') {
    intentScores['抵近电子侦察'] += 66
    intentScores['防空试探与威慑'] += 28
    intentReasons.push('专职电子干扰机在菲吉格当面开启 S/C/X 宽带辐射，直指我方贝沙尔防空雷达阵地')
  } else if (enriched.osintProfile?.category === '无人机') {
    intentScores['抵近电子侦察'] += 72
    intentScores['常规边境巡逻'] += 20
    intentReasons.push('关闭 ADS-B 并在边境走廊持续开启 Ku 波段 SAR 条带成像，典型抵近侦察特征')
  } else {
    // 战斗机/截击机类
    if (enriched.altitude > 0 && enriched.altitude < 2200 && enriched.speed >= 780) {
      intentScores['低空突防演练'] += 74
      intentScores['防空试探与威慑'] += 34
      intentReasons.push(`高度仅 ${enriched.altitude} m、航速 ${enriched.speed} km/h，显著低于历史巡逻剖面，呈典型低空高速突防姿态`)
    }
    if (/火控|跟踪|照射/.test(radarMode)) {
      intentScores['防空试探与威慑'] += 58
      intentScores['低空突防演练'] += 22
      intentReasons.push(`机载 ${enriched.radarModel} 处于「${radarMode}」状态，显著偏离历史“搜索”基线`)
    }
    if (isApproaching && minDistanceKm <= rings.alertKm) {
      intentScores['防空试探与威慑'] += 36
      intentScores['抵近电子侦察'] += 24
      intentReasons.push(`当前距我方「${nearestAsset.name}」仅 ${minDistanceKm} km 且航向直指我方（预计 ${etaMinutes ?? '—'} 分钟抵近）`)
    } else {
      intentScores['常规边境巡逻'] += 42
      intentReasons.push('尚处于警戒圈外或平行边境航向，保持常态防空监视')
    }
  }

  if (baseline) {
    const devCount = baselineComparisons.filter((c) => c.deviated).length
    if (devCount > 0) {
      intentReasons.push(`对照情报综合系统基线「${baseline.title}」，检出 ${devCount} 项异常偏离`)
    } else {
      intentReasons.push(`与情报综合系统历史基线「${baseline.title}」基本吻合`)
    }
  }

  const intentSorted = Object.entries(intentScores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  const intentSum = intentSorted.reduce((s, [, v]) => s + v, 0) || 1
  const intents = intentSorted.map(([label, val], idx) => ({
    label,
    probability: idx === 0 ? 0 : Math.round((val / intentSum) * 100),
  }))
  intents[0].probability = Math.max(1, 100 - intents.slice(1).reduce((s, x) => s + x.probability, 0))

  return {
    targetId: enriched.id,
    threatScore,
    threatLevel,
    nearestAsset,
    minDistanceKm,
    bearingToAsset: Math.round(bearingToAsset),
    isApproaching,
    closingSpeedKmh,
    etaMinutes,
    ringZone,
    factors: [
      { key: 'proximity', label: '接近我方态势', score: proximityScore, weight: weights.proximity, note: `距${nearestAsset.name} ${minDistanceKm} km · ${isApproaching ? '接近中' : '非直指'}` },
      { key: 'electromagnetic', label: '电磁与静默特征', score: emScore, weight: weights.electromagnetic, note: `${enriched.hasAdsb ? '有ADS-B' : '无ADS-B静默'} · ${radarMode || '常规辐射'}` },
      { key: 'baselineDeviation', label: '历史规律偏离度', score: deviationScore, weight: weights.baselineDeviation, note: baseline ? `对照「${baseline.title}」` : '无历史基线' },
      { key: 'platformCapability', label: '开源装备能力', score: capabilityScore, weight: weights.platformCapability, note: enriched.osintProfile ? `${enriched.osintProfile.role} · 作战半径 ${enriched.osintProfile.combatRadiusKm} km` : '待补齐' },
    ],
    baseline,
    baselineComparisons,
    primaryIntent: intents[0].label,
    primaryIntentProb: intents[0].probability,
    intents,
    intentReasons,
  }
}

export * from './ew-ontology-store.js'

