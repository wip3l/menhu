// 电子对抗情报分析 & 情报分析与智能辅助 · 统一本体、数据工程、电子围栏与值班日报共享底座
// 支撑：知识体系(./ontology/)、分析决策(./situation/)、分析挖掘(./intel/)、情报知识库、智能问答、值班日报的跨子系统实时联动

export const EXTENDED_STORAGE_KEYS = {
  ONTOLOGIES: 'ew_portal_shared_ontologies_v1',
  ACTIVE_ONTOLOGY_ID: 'ew_portal_active_ontology_id_v1',
  DATASOURCES: 'ew_portal_shared_datasources_v1',
  FILES: 'ew_portal_shared_files_v1',
  PIPELINES: 'ew_portal_shared_pipelines_v1',
  PIPELINE_LOGS: 'ew_portal_shared_pipeline_logs_v1',
  SCHEDULES: 'ew_portal_shared_schedules_v1',
  MAPPINGS: 'ew_portal_shared_mappings_v1',
  GRAPH_PROJECTS: 'ew_portal_shared_graph_projects_v1',
  UDF_SCRIPTS: 'ew_portal_shared_udf_scripts_v1',
  CATALOGS: 'ew_portal_shared_catalogs_v1',
  STATE_MODELS: 'ew_portal_shared_state_models_v1',
  MCP_LIST: 'ew_portal_shared_mcp_v1',
  WORKFLOWS: 'ew_portal_shared_workflows_v1',
  SKILLS: 'ew_portal_shared_skills_v1',
  GEOFENCES: 'ew_portal_shared_geofences_v1',
  RISK_ALERTS: 'ew_portal_shared_risk_alerts_v1',
  DAILY_REPORTS: 'ew_portal_shared_daily_reports_v1',
  USER_PROFILE: 'ew_portal_shared_user_profile_v1',
}

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return structuredClone(fallback)
    return JSON.parse(raw)
  } catch {
    return structuredClone(fallback)
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // ignore quota error
  }
}

// ==================== 1. 本体与知识建模（44 对象类型 / 49 关系 / 13 公共属性 / 5 状态模型） ====================

export const DEFAULT_ONTOLOGIES = [
  {
    id: 'ont-ew-v31',
    name: '（新）电子对抗知识体系本体建模V3.1',
    status: 'materialized',
    statusLabel: '已物化',
    creator: 'superadmin',
    createdAt: '2026-04-12 10:18:24',
    updatedAt: '2026-10-28 15:42:10',
    description: '覆盖北非空情与电子对抗全要素（飞机平台、雷达/通信载荷、电子目标、航迹、机场、通信网、任务区域、事件与多媒体），支撑分析挖掘、知识库探索与图谱问答。',
    stats: {
      objectTypesTotal: 44,
      objectTypesActive: 14,
      entityTypes: 40,
      entityCount: 1152,
      eventTypes: 2,
      eventCount: 913,
      docTypes: 1,
      docCount: 18,
      mediaTypes: 1,
      mediaCount: 6,
      relationTypesTotal: 49,
      relationTypesActive: 11,
      relationCount: 1810,
      propertyCount: 473,
      commonPropertyCount: 13,
    },
  },
  {
    id: 'ont-maghreb-v24',
    name: '北非空情态势专题本体V2.4',
    status: 'pending',
    statusLabel: '待物化',
    creator: 'analyst_01',
    createdAt: '2026-06-05 14:22:09',
    updatedAt: '2026-09-19 09:30:11',
    description: '聚焦摩洛哥—阿尔及利亚边境典型战斗机、预警机、无人机活动规律、机场起降与主航线走廊关系建模。',
    stats: {
      objectTypesTotal: 28,
      objectTypesActive: 10,
      entityTypes: 25,
      entityCount: 640,
      eventTypes: 2,
      eventCount: 412,
      docTypes: 1,
      docCount: 9,
      mediaTypes: 0,
      mediaCount: 3,
      relationTypesTotal: 31,
      relationTypesActive: 9,
      relationCount: 980,
      propertyCount: 286,
      commonPropertyCount: 13,
    },
  },
  {
    id: 'ont-osint-v18',
    name: '开源军事装备基础本体V1.8',
    status: 'pending',
    statusLabel: '待物化',
    creator: 'osint_ops',
    createdAt: '2026-02-18 08:45:00',
    updatedAt: '2026-08-11 17:05:33',
    description: '对应开源情报维基百科模板的装备技术体制、雷达/导弹/通信载荷谱系、空军基地与部队编制结构模型。',
    stats: {
      objectTypesTotal: 22,
      objectTypesActive: 8,
      entityTypes: 19,
      entityCount: 415,
      eventTypes: 1,
      eventCount: 124,
      docTypes: 1,
      docCount: 14,
      mediaTypes: 1,
      mediaCount: 12,
      relationTypesTotal: 24,
      relationTypesActive: 7,
      relationCount: 615,
      propertyCount: 214,
      commonPropertyCount: 11,
    },
  },
]

export const ONTOLOGY_OBJECT_TYPES = [
  { id: 'ot-elec-obj', name: '电子目标', enName: 'elec_object', category: '实体', count: 731, group: '信号与目标', desc: '多源融合后的综合作战/电子辐射实体目标，关联航迹、载荷与平台型号。' },
  { id: 'ot-plane', name: '飞机装备', enName: 'plane', category: '实体', count: 83, group: '装备与设施', desc: '军用战斗机、预警机、电子战机、运输机与无人机平台技术档案。' },
  { id: 'ot-ship', name: '舰船装备', enName: 'ship', category: '实体', count: 36, group: '装备与设施', desc: '水面舰艇、两栖舰与辅助侦察船平台档案。' },
  { id: 'ot-radar-eq', name: '雷达装备', enName: 'radar_equipment', category: '实体', count: 17, group: '装备与设施', desc: '机载火控雷达、预警雷达与地面防空警戒雷达体制参数库。' },
  { id: 'ot-comm-eq', name: '通信装备', enName: 'comm_equipment', category: '实体', count: 18, group: '装备与设施', desc: 'Link-16/MIDS、UHF/VHF 跳频电台与卫通通信终端装备库。' },
  { id: 'ot-missile-eq', name: '导弹装备', enName: 'missile_equipment', category: '实体', count: 21, group: '装备与设施', desc: '空空导弹、反辐射导弹与精确制导武器技术档案。' },
  { id: 'ot-radar-sig', name: '雷达信号', enName: 'radar_signal', category: '实体', count: 90, group: '信号与目标', desc: '截获的雷达辐射源脉冲特征（RF/PW/PRI/调制模式）。' },
  { id: 'ot-comm-sig', name: '通信信号', enName: 'comm_signal', category: '实体', count: 90, group: '信号与目标', desc: '截获的战术语音、数据链与跳频通信信号特征实体。' },
  { id: 'ot-emitter', name: '辐射源', enName: 'emitter_source', category: '实体', count: 142, group: '信号与目标', desc: '独立发射雷达或通信电磁信号的物理辐射源实体。' },
  { id: 'ot-airport', name: '机场', enName: 'airport', category: '实体', count: 9, group: '装备与设施', desc: '军用空军基地与军民合用机场（跑道、ICAO、经纬度与驻场兵力）。' },
  { id: 'ot-comm-net', name: '通信网', enName: 'comm_net', category: '实体', count: 24, group: '信号与目标', desc: '由多个通联节点按频率与时隙构成的战术通信网络。' },
  { id: 'ot-mission-area', name: '任务区域', enName: 'mission_area', category: '实体', count: 15, group: '空间与轨迹', desc: '经历史航迹聚类或人工标绘的演训区、巡逻区与电子干扰区。' },
  { id: 'ot-main-route', name: '主航线', enName: 'main_route', category: '实体', count: 7, group: '空间与轨迹', desc: '高频重复出现的典型任务航线走廊及起降关联通道。' },
  { id: 'ot-track', name: '航迹', enName: 'track_segment', category: '实体', count: 898, group: '空间与轨迹', desc: '目标随时间连续演化的三维位置、速度与航向时空轨迹段。' },
  { id: 'ot-flight-mission', name: '飞行任务', enName: 'flight_mission', category: '事件', count: 486, group: '事件与组织', desc: '单架次或编队从起飞至降落的完整空中任务执行事件。' },
  { id: 'ot-event', name: '事件', enName: 'event', category: '事件', count: 427, group: '事件与组织', desc: '电子围栏越界、异常雷达开机、联合演训与边境异动事件。' },
  { id: 'ot-radar-truck', name: '雷达通信车', enName: 'radar_comm_vehicle', category: '实体', count: 8, group: '装备与设施', desc: '地面机动式雷达与通信指挥方舱车辆节点。' },
  { id: 'ot-troop', name: '部队编制', enName: 'military_unit', category: '实体', count: 12, group: '事件与组织', desc: '空军司令部、联队、飞行中队与防空团组织架构。' },
  { id: 'ot-base', name: '军事基地', enName: 'military_base', category: '实体', count: 9, group: '装备与设施', desc: '含防空阵地、弹药库、机堡与后勤保障区的军事基地实体。' },
  { id: 'ot-port', name: '港口', enName: 'port', category: '实体', count: 14, group: '装备与设施', desc: '军港与商港码头地理及泊位设施实体。' },
  { id: 'ot-country', name: '国家地区', enName: 'country_region', category: '实体', count: 7, group: '事件与组织', desc: '马格里布及萨赫勒重点关注国家与地区实体。' },
  { id: 'ot-geofence', name: '电子围栏', enName: 'electronic_fence', category: '实体', count: 5, group: '空间与轨迹', desc: '用于实时触发入侵研判与威胁告警的多边形空域围栏。' },
  { id: 'ot-intel-doc', name: '情报文档', enName: 'intel_document', category: '文档', count: 18, group: '文档与媒体', desc: '开源周报、值班日报、装备白皮书与专题研判报告。' },
  { id: 'ot-media', name: '多媒体', enName: 'media', category: '多媒体', count: 6, group: '文档与媒体', desc: '卫星光学影像、装备实拍图谱、频谱瀑布图与侦察音频。' },
  { id: 'ot-adsb', name: 'ADS-B信标', enName: 'adsb_transponder', category: '实体', count: 64, group: '信号与目标', desc: '航空器广播式自动相关监视 ICAO24 与呼号信标。' },
  { id: 'ot-ew-pod', name: '电子战吊舱', enName: 'ew_pod', category: '实体', count: 11, group: '装备与设施', desc: '机载电子侦察、自卫告警与大功率压制干扰吊舱。' },
  { id: 'ot-sat', name: '侦察卫星', enName: 'recon_satellite', category: '实体', count: 6, group: '装备与设施', desc: '光学与合成孔径雷达对地观测卫星轨道实体。' },
  { id: 'ot-airspace', name: '进近空域', enName: 'approach_airspace', category: '实体', count: 9, group: '空间与轨迹', desc: '机场周边终端管制与进离场扇区空域边界。' },
  { id: 'ot-corridor', name: '巡逻走廊', enName: 'patrol_corridor', category: '实体', count: 8, group: '空间与轨迹', desc: '沿国境线常态化空中侦察与巡逻飞行带。' },
  { id: 'ot-jam-zone', name: '干扰覆盖区', enName: 'jamming_zone', category: '实体', count: 4, group: '空间与轨迹', desc: '电磁压制与宽带干扰辐射功率覆盖包络区。' },
  { id: 'ot-freq-band', name: '频段资源', enName: 'frequency_band', category: '实体', count: 12, group: '信号与目标', desc: 'L/S/C/X/Ku/VHF/UHF 军用电磁频谱划分段。' },
  { id: 'ot-waveform', name: '信号波形', enName: 'signal_waveform', category: '实体', count: 19, group: '信号与目标', desc: '脉冲多普勒、LFM 线性调频、跳频扩频等典型波形模板。' },
  { id: 'ot-datalink', name: '战术数据链', enName: 'tactical_datalink', category: '实体', count: 6, group: '信号与目标', desc: 'Link-16、IDM、战术协同链路网络体制。' },
  { id: 'ot-defense-site', name: '防空阵地', enName: 'air_defense_site', category: '实体', count: 6, group: '装备与设施', desc: '我方与周边地空导弹及远程警戒雷达部署阵地。' },
  { id: 'ot-commander', name: '关键人员', enName: 'key_personnel', category: '实体', count: 15, group: '事件与组织', desc: '空军基地与防空部队公开履历指挥官节点。' },
  { id: 'ot-exercise', name: '联合演习', enName: 'joint_exercise', category: '实体', count: 5, group: '事件与组织', desc: '区域年度多国联合空中演训专项档案。' },
  { id: 'ot-sensor-station', name: '侦收站点', enName: 'elint_station', category: '实体', count: 7, group: '装备与设施', desc: '连/站级固定与机动电子侦察接收站点。' },
  { id: 'ot-baseline', name: '活动规律基线', enName: 'activity_baseline', category: '实体', count: 8, group: '空间与轨迹', desc: '经历史挖掘沉淀的常态活动时间、航线与辐射基线。' },
  { id: 'ot-threat-rule', name: '威胁判定规则', enName: 'threat_rule', category: '实体', count: 10, group: '软件与服务', desc: '多因子威胁评分权重、警戒圈距离与告警阈值规则。' },
  { id: 'ot-disposal-plan', name: '处置预案', enName: 'disposal_plan', category: '实体', count: 9, group: '软件与服务', desc: '分级（P1/P2/P3）电子对抗与防空警戒标准化行动预案。' },
  { id: 'ot-agent-node', name: '领域智能体', enName: 'domain_agent', category: '实体', count: 5, group: '软件与服务', desc: '挂载本体知识库与 MCP 工具的业务智能体定义。' },
  { id: 'ot-mcp-tool', name: 'MCP工具服务', enName: 'mcp_service', category: '实体', count: 10, group: '软件与服务', desc: '遵循 Model Context Protocol 的情报查询与计算工具端点。' },
  { id: 'ot-udf-op', name: '智能算子', enName: 'udf_operator', category: '实体', count: 8, group: '软件与服务', desc: '航迹聚类、信号分选、异常偏离检测等可编排算法算子。' },
  { id: 'ot-daily-brief', name: '值班简报', enName: 'shift_brief', category: '实体', count: 6, group: '软件与服务', desc: '每日态势汇总、告警核销与重点目标值班交接记录。' },
]

export const ONTOLOGY_RELATION_TYPES = [
  { id: 'rel-01', name: '产生', source: '辐射源', target: '通信信号', enName: 'emit_comm_signal', count: 214, desc: '辐射源发射截获的通信信号' },
  { id: 'rel-02', name: '产生', source: '辐射源', target: '雷达信号', enName: 'emit_radar_signal', count: 238, desc: '辐射源发射截获的雷达信号' },
  { id: 'rel-03', name: '执行', source: '电子目标', target: '航迹', enName: 'execute_track', count: 412, desc: '电子目标产生时空连续航迹段' },
  { id: 'rel-04', name: '部署于', source: '飞机装备', target: '机场', enName: 'deployed_at', count: 68, desc: '航空平台常态化部署于空军基地机场' },
  { id: 'rel-05', name: '搭载', source: '飞机装备', target: '雷达装备', enName: 'equipped_radar', count: 84, desc: '飞机平台配装特定型号机载雷达' },
  { id: 'rel-06', name: '搭载', source: '飞机装备', target: '通信装备', enName: 'equipped_comm', count: 96, desc: '飞机平台配装数据链与战术电台' },
  { id: 'rel-07', name: '挂载', source: '飞机装备', target: '导弹装备', enName: 'carries_missile', count: 112, desc: '飞机平台可挂载的制导武器谱系' },
  { id: 'rel-08', name: '关联型号', source: '电子目标', target: '飞机装备', enName: 'matched_platform', count: 145, desc: '融合识别或载荷推理匹配的平台机型' },
  { id: 'rel-09', name: '起降于', source: '电子目标', target: '机场', enName: 'takeoff_landing_at', count: 132, desc: '根据航迹端点判定的起飞或降落机场' },
  { id: 'rel-10', name: '途经', source: '航迹', target: '任务区域', enName: 'passes_area', count: 98, desc: '目标航迹穿越或盘旋于特定任务空域' },
  { id: 'rel-11', name: '匹配航线', source: '航迹', target: '主航线', enName: 'matches_main_route', count: 86, desc: '实时或历史航迹与典型主航线走廊匹配' },
  { id: 'rel-12', name: '触发告警', source: '电子目标', target: '电子围栏', enName: 'triggers_fence', count: 44, desc: '目标越界进入电子围栏触发实时风险告警' },
  { id: 'rel-13', name: '组网通联', source: '通信信号', target: '通信网', enName: 'belongs_to_comm_net', count: 118, desc: '通信信号所属的物理/逻辑战术通信网络' },
  { id: 'rel-14', name: '隶属于', source: '飞机装备', target: '部队编制', enName: 'belongs_to_unit', count: 54, desc: '装备配属的飞行联队或中队编制' },
  { id: 'rel-15', name: '驻防于', source: '部队编制', target: '军事基地', enName: 'stationed_at', count: 29, desc: '部队编制常驻的军事基地设施' },
  { id: 'rel-16', name: '归属国家', source: '电子目标', target: '国家地区', enName: 'belongs_to_country', count: 185, desc: '目标的国籍与隶属阵营归属' },
  { id: 'rel-17', name: '覆盖', source: '机场', target: '进近空域', enName: 'covers_approach', count: 18, desc: '机场辐射半径对应的进近终端空域' },
  { id: 'rel-18', name: '参照基线', source: '电子目标', target: '活动规律基线', enName: 'compared_with_baseline', count: 62, desc: '实时目标行为与历史活动基线比对关联' },
  { id: 'rel-19', name: '关联事件', source: '电子目标', target: '事件', enName: 'involved_in_event', count: 74, desc: '目标参与的演训、侦察或异常事件' },
  { id: 'rel-20', name: '支撑预案', source: '事件', target: '处置预案', enName: 'triggers_disposal', count: 31, desc: '风险告警事件触发的推荐处置方案' },
  { id: 'rel-21', name: '截获自', source: '雷达信号', target: '侦收站点', enName: 'intercepted_by', count: 90, desc: '雷达信号由指定地面侦收站点截获' },
  { id: 'rel-22', name: '包含节点', source: '通信网', target: '雷达通信车', enName: 'includes_vehicle', count: 24, desc: '地面机动方舱节点接入战术通信网' },
  { id: 'rel-23', name: '工作于频段', source: '雷达装备', target: '频段资源', enName: 'operates_in_band', count: 34, desc: '雷达体制标称工作电磁频段' },
  { id: 'rel-24', name: '采用波形', source: '雷达信号', target: '信号波形', enName: 'uses_waveform', count: 47, desc: '截获脉冲对应的调制波形体制' },
  { id: 'rel-25', name: '挂载吊舱', source: '飞机装备', target: '电子战吊舱', enName: 'mounts_ew_pod', count: 16, desc: '飞机平台挂载电子侦察与干扰吊舱' },
  { id: 'rel-26', name: '形成覆盖', source: '电子战吊舱', target: '干扰覆盖区', enName: 'creates_jam_zone', count: 9, desc: '电子战吊舱开机形成压制覆盖区域' },
  { id: 'rel-27', name: '承载链路', source: '通信装备', target: '战术数据链', enName: 'carries_datalink', count: 28, desc: '通信终端承载的标准数据链体制' },
  { id: 'rel-28', name: '关联信标', source: '电子目标', target: 'ADS-B信标', enName: 'binds_adsb', count: 64, desc: '目标绑定的民/军用 ADS-B 广播身份' },
  { id: 'rel-29', name: '威胁指向', source: '电子目标', target: '防空阵地', enName: 'threatens_site', count: 22, desc: '抵近目标对我方重点防空阵地构成指向威胁' },
  { id: 'rel-30', name: '引用资料', source: '飞机装备', target: '情报文档', enName: 'cited_in_doc', count: 38, desc: '装备档案关联的开源情报与白皮书文档' },
  { id: 'rel-31', name: '关联影像', source: '机场', target: '多媒体', enName: 'has_media', count: 27, desc: '机场与基地关联的高清卫星光学影像' },
  { id: 'rel-32', name: '观测拍摄', source: '侦察卫星', target: '军事基地', enName: 'observes_base', count: 19, desc: '遥感卫星过顶获取军事基地影像' },
  { id: 'rel-33', name: '绑定算子', source: 'MCP工具服务', target: '智能算子', enName: 'invokes_udf', count: 15, desc: 'MCP 接口底层调用的算法分析算子' },
  { id: 'rel-34', name: '调用工具', source: '领域智能体', target: 'MCP工具服务', enName: 'calls_mcp', count: 26, desc: '智能体在推理链中调用的本体 MCP 接口' },
  { id: 'rel-35', name: '应用规则', source: '领域智能体', target: '威胁判定规则', enName: 'applies_rule', count: 18, desc: '态势研判智能体加载的威胁评估规则集' },
  { id: 'rel-36', name: '汇总生成', source: '值班简报', target: '事件', enName: 'summarizes_events', count: 35, desc: '值班日报汇总收录当日重要告警与异动事件' },
  { id: 'rel-37', name: '关联演习', source: '部队编制', target: '联合演习', enName: 'participates_exercise', count: 14, desc: '参演空军中队与年度联合演训关联' },
  { id: 'rel-38', name: '指挥管辖', source: '关键人员', target: '部队编制', enName: 'commands_unit', count: 15, desc: '公开履历指挥官管辖对应空军联队/基地' },
  { id: 'rel-39', name: '协同护航', source: '电子目标', target: '电子目标', enName: 'escorts_target', count: 19, desc: '战斗机与预警机/电子战机编队协同飞行' },
  { id: 'rel-40', name: '构成走廊', source: '主航线', target: '巡逻走廊', enName: 'forms_corridor', count: 12, desc: '多条高频航线聚类形成边境巡逻走廊' },
  { id: 'rel-41', name: '依托港口', source: '舰船装备', target: '港口', enName: 'homeported_at', count: 24, desc: '水面舰艇常态化停泊母港关系' },
  { id: 'rel-42', name: '隶属飞行任务', source: '航迹', target: '飞行任务', enName: 'part_of_mission', count: 110, desc: '多段航迹归并至单次完整飞行架次任务' },
  { id: 'rel-43', name: '关联雷达辐射源', source: '电子目标', target: '辐射源', enName: 'owns_emitter', count: 128, desc: '融合目标与机载/舰载物理辐射源绑定' },
  { id: 'rel-44', name: '频谱冲突检测', source: '通信信号', target: '频段资源', enName: 'occupies_band', count: 42, desc: '通信信号占用的工作频段与信道分布' },
  { id: 'rel-45', name: '历史比对', source: '飞行任务', target: '活动规律基线', enName: 'deviates_baseline', count: 37, desc: '架次任务与历史基线开展异常偏离评估' },
  { id: 'rel-46', name: '关联机场', source: '军事基地', target: '机场', enName: 'contains_airport', count: 9, desc: '综合空军基地包含的跑道与机场设施' },
  { id: 'rel-47', name: '监测范围', source: '侦收站点', target: '任务区域', enName: 'monitors_area', count: 21, desc: '地面电子侦察站有效覆盖的监测空域' },
  { id: 'rel-48', name: '情报溯源', source: '活动规律基线', target: '情报文档', enName: 'documented_by', count: 16, desc: '规律基线结论溯源至对应分析报告' },
  { id: 'rel-49', name: '关联目标', source: '任务区域', target: '电子目标', enName: 'contains_target', count: 67, desc: '区域活动分析关联的高频出现电子目标' },
]

export const ONTOLOGY_COMMON_PROPERTIES = [
  { name: '实体唯一标识', field: 'entity_id', type: 'STRING', refs: 44, isPrimary: true, desc: '全局唯一对象主键 VID' },
  { name: '实体显示名称', field: 'display_name', type: 'STRING', refs: 44, isPrimary: false, desc: '前端图谱与检索卡片默认标题' },
  { name: '经度', field: 'lng', type: 'DOUBLE', refs: 29, isPrimary: false, desc: 'WGS84 空间经度坐标' },
  { name: '纬度', field: 'lat', type: 'DOUBLE', refs: 29, isPrimary: false, desc: 'WGS84 空间纬度坐标' },
  { name: '空间几何坐标', field: 'coordinates', type: 'GEOMETRY', refs: 18, isPrimary: false, desc: '点/线/多边形 GeoJSON 几何体' },
  { name: '通用业务时间', field: 'common_time', type: 'TIMESTAMP', refs: 36, isPrimary: false, desc: '时空轴回放与时间规律分析统一时间戳' },
  { name: '国家/地区', field: 'country', type: 'STRING', refs: 31, isPrimary: false, desc: '归属国家或地区标识' },
  { name: '置信度', field: 'confidence', type: 'DOUBLE', refs: 24, isPrimary: false, desc: '多源融合或情报核验可信度（0~1）' },
  { name: '数据来源', field: 'data_source', type: 'STRING', refs: 40, isPrimary: false, desc: 'ELINT/COMINT/ADS-B/OSINT 源头标记' },
  { name: '标签集合', field: 'tags', type: 'ARRAY', refs: 38, isPrimary: false, desc: '用于分面过滤与专题归类的语义标签' },
  { name: '威胁等级', field: 'threat_level', type: 'STRING', refs: 16, isPrimary: false, desc: '高/中/低或 CRITICAL/HIGH 风险评级' },
  { name: '创建人', field: 'created_by', type: 'STRING', refs: 44, isPrimary: false, desc: '记录入库或手工编辑操作人' },
  { name: '更新时间', field: 'updated_at', type: 'TIMESTAMP', refs: 44, isPrimary: false, desc: '最新一次物化同步时间' },
]

export const ONTOLOGY_PROPERTIES_GROUPED = [
  {
    objectType: '电子目标 (elec_object)',
    fields: [
      { name: '电子目标ID', field: 'elec_object_id', type: 'STRING', common: true, primary: true, display: true },
      { name: '目标呼号/批号', field: 'target_name', type: 'STRING', common: true, primary: false, display: true },
      { name: '平台型号', field: 'platform_model', type: 'STRING', common: false, primary: false, display: true },
      { name: '国家地区', field: 'country', type: 'STRING', common: true, primary: false, display: false },
      { name: '主要用途', field: 'purpose', type: 'STRING', common: false, primary: false, display: false },
      { name: '部署信息', field: 'deploy_information', type: 'TEXT', common: false, primary: false, display: false },
      { name: '当前航速(km/h)', field: 'speed_kmh', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '当前航向(°)', field: 'heading_deg', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: 'ADS-B ICAO24', field: 'adsb_icao', type: 'STRING', common: false, primary: false, display: false },
      { name: '关联雷达型号', field: 'radar_model', type: 'STRING', common: false, primary: false, display: false },
    ],
  },
  {
    objectType: '飞机装备 (plane)',
    fields: [
      { name: '平台型号ID', field: 'platform_model_id', type: 'STRING', common: true, primary: true, display: false },
      { name: '平台型号', field: 'platform_model', type: 'STRING', common: true, primary: false, display: true },
      { name: '平台类型', field: 'platform_type_id', type: 'STRING', common: false, primary: false, display: false },
      { name: '翼展(m)', field: 'wingspan', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '机长(m)', field: 'length', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '机高(m)', field: 'height', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '雷达反射面积(m²)', field: 'rcs', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '最大时速(km/h)', field: 'max_speed_kmh', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '实用升限(m)', field: 'service_ceiling_m', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '活动半径(km)', field: 'combat_radius_km', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '最大航程(km)', field: 'max_range_km', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '发动机型号', field: 'engine_model', type: 'STRING', common: false, primary: false, display: false },
    ],
  },
  {
    objectType: '雷达信号 (radar_signal)',
    fields: [
      { name: '辐射源信号ID', field: 'radar_signal_id', type: 'STRING', common: true, primary: true, display: false },
      { name: '工作载频 RF(MHz)', field: 'rf_mhz', type: 'DOUBLE', common: false, primary: false, display: true },
      { name: '脉冲宽度 PW(μs)', field: 'pw_us', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '脉冲重复间隔 PRI(μs)', field: 'pri_us', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '重频抖动类型', field: 'pri_jitter', type: 'STRING', common: false, primary: false, display: false },
      { name: '扫描周期(s)', field: 'scan_period_s', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '脉内调制方式', field: 'intra_modulation', type: 'STRING', common: false, primary: false, display: false },
      { name: '信噪比 SNR(dB)', field: 'snr_db', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '工作状态', field: 'work_mode', type: 'STRING', common: false, primary: false, display: false },
    ],
  },
  {
    objectType: '机场 (airport)',
    fields: [
      { name: '机场编号', field: 'airport_id', type: 'STRING', common: true, primary: true, display: false },
      { name: '机场名称', field: 'airport_name', type: 'STRING', common: true, primary: false, display: true },
      { name: 'ICAO代码', field: 'icao_code', type: 'STRING', common: false, primary: false, display: false },
      { name: '跑道长度(m)', field: 'runway_length_m', type: 'INTEGER', common: false, primary: false, display: false },
      { name: '辐射评估半径(km)', field: 'radiation_radius_km', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '驻场部队', field: 'deployed_units', type: 'STRING', common: false, primary: false, display: false },
    ],
  },
  {
    objectType: '通信网 (comm_net)',
    fields: [
      { name: '通信网ID', field: 'comm_net_id', type: 'STRING', common: true, primary: true, display: false },
      { name: '网络名称', field: 'net_name', type: 'STRING', common: true, primary: false, display: true },
      { name: '中心频率(MHz)', field: 'center_freq_mhz', type: 'DOUBLE', common: false, primary: false, display: false },
      { name: '调制体制', field: 'modulation', type: 'STRING', common: false, primary: false, display: false },
      { name: '组网拓扑类型', field: 'topology_type', type: 'STRING', common: false, primary: false, display: false },
      { name: '成员节点数', field: 'node_count', type: 'INTEGER', common: false, primary: false, display: false },
    ],
  },
]

export const DEFAULT_FUNCTIONS = [
  { id: 'fn-01', name: '目标电磁指纹机型识别', method: 'match_emitter_platform', resultType: 'dict', status: '已发布', desc: '输入 RF/PW/PRI 与通信频段，结合开源装备库输出 Top-N 候选机型匹配度。', createdAt: '2026-04-15 11:20:00' },
  { id: 'fn-02', name: '机场起降概率研判', method: 'infer_airport_takeoff_landing', resultType: 'dict', status: '已发布', desc: '结合 9 座空军基地与航迹首尾端点距离计算起降候选机场概率分布。', createdAt: '2026-04-18 09:42:10' },
  { id: 'fn-03', name: '主航线走廊相似度匹配', method: 'match_main_corridor', resultType: 'dict', status: '已发布', desc: '计算实时航迹与历史主航线的平均偏差、P95 偏差与航向一致性。', createdAt: '2026-04-21 16:08:30' },
  { id: 'fn-04', name: '未来航迹外推与区域入侵预测', method: 'predict_trajectory_intrusion', resultType: 'dict', status: '已发布', desc: '基于运动学与历史惯性外推未来 30 分钟轨迹点及各任务区入侵概率。', createdAt: '2026-05-02 14:11:05' },
  { id: 'fn-05', name: '多因子战场威胁评分', method: 'compute_threat_score', resultType: 'dict', status: '已发布', desc: '综合距离接近度、电磁火控模式、基线偏离与装备能力输出风险等级。', createdAt: '2026-05-06 10:35:22' },
  { id: 'fn-06', name: '电子围栏越界空间判定', method: 'check_geofence_crossing', resultType: 'dict', status: '已发布', desc: '使用射线法判定多目标点位与电子围栏多边形的穿越及停留时长。', createdAt: '2026-05-12 15:18:40' },
  { id: 'fn-07', name: '雷达开关机时段聚类', method: 'cluster_radar_duty_cycle', resultType: 'dict', status: '已发布', desc: '按小时/航段聚合雷达开机与静默切换规律并生成热力指标。', createdAt: '2026-05-19 11:05:19' },
  { id: 'fn-08', name: '通信网物理与逻辑拓扑抽取', method: 'extract_comm_topology', resultType: 'dict', status: '已发布', desc: '依据频点同步与通联时序自动构建物理通联和指挥逻辑网络图。', createdAt: '2026-06-01 09:20:44' },
  { id: 'fn-09', name: '处置措施智能推荐引擎', method: 'recommend_disposal_plans', resultType: 'dict', status: '已发布', desc: '依据威胁评级与电子围栏意图输出 P1/P2/P3 分级处置行动方案。', createdAt: '2026-06-14 17:40:00' },
  { id: 'fn-10', name: '值班日报自动摘要生成', method: 'compile_shift_daily_brief', resultType: 'dict', status: '待发布', desc: '汇聚当日全部越界告警、高频辐射与重点目标动态形成结构化简报。', createdAt: '2026-07-03 08:55:12' },
]

export const DEFAULT_ACTION_TYPES = [
  { id: 'act-01', name: '执行目标识别推理', enName: 'run_target_identification', type: '执行函数', status: '已发布', desc: '调用 match_emitter_platform 更新目标候选型号与置信度', createdAt: '2026-04-20 10:15:00' },
  { id: 'act-02', name: '创建电子围栏区域', enName: 'create_electronic_fence', type: '创建对象', status: '已发布', desc: '在本体中持久化多边形围栏对象并绑定监测意图', createdAt: '2026-04-25 14:30:00' },
  { id: 'act-03', name: '关联围栏电子目标', enName: 'bind_fence_targets', type: '修改对象', status: '已发布', desc: '建立任务区域/电子围栏与关注电子目标的监测关系', createdAt: '2026-04-28 09:12:00' },
  { id: 'act-04', name: '触发高风险越界告警', enName: 'emit_fence_risk_alert', type: '创建对象', status: '已发布', desc: '生成越界风险事件对象并推送至指挥屏右下角告警中心', createdAt: '2026-05-03 16:40:00' },
  { id: 'act-05', name: '执行机场起降分析', enName: 'run_airport_ops_analysis', type: '执行函数', status: '已发布', desc: '基于机场辐射半径分析起降架次与进近空域分布', createdAt: '2026-05-08 11:25:00' },
  { id: 'act-06', name: '执行主航线匹配', enName: 'run_corridor_matching', type: '执行函数', status: '已发布', desc: '计算当前轨迹与主航线走廊偏差与航向一致性', createdAt: '2026-05-14 13:50:00' },
  { id: 'act-07', name: '生成轨迹入侵预测', enName: 'run_trajectory_forecast', type: '执行函数', status: '已发布', desc: '生成未来预测航迹点与各任务区域入侵概率分布', createdAt: '2026-05-20 15:10:00' },
  { id: 'act-08', name: '生成威胁评估报告', enName: 'generate_threat_report', type: '执行函数', status: '已发布', desc: '汇总态势判断、综合分析、处置建议与关键证据四段式报告', createdAt: '2026-05-26 10:05:00' },
  { id: 'act-09', name: '更新目标关注状态', enName: 'toggle_target_watchlist', type: '修改对象', status: '已发布', desc: '将电子目标加入或移出分析师重点关注文件夹', createdAt: '2026-06-04 09:30:00' },
  { id: 'act-10', name: '发布历史活动规律基线', enName: 'publish_activity_baseline', type: '创建对象', status: '待发布', desc: '将挖掘成果写入跨子系统基线库供态势研判实时比对', createdAt: '2026-06-19 14:45:00' },
]

export const DEFAULT_STATE_MODELS = [
  {
    id: 'sm-01',
    name: '目标轨迹',
    type: '目标轨迹',
    desc: '刻画电子目标在时空维度上的连续经纬度、高度、航速、航向与爬升率演化状态。',
    attributes: [
      { name: '时间戳', field: 'ts', dataType: 'TIMESTAMP', unit: 'UTC' },
      { name: '经度', field: 'lng', dataType: 'DOUBLE', unit: '°' },
      { name: '纬度', field: 'lat', dataType: 'DOUBLE', unit: '°' },
      { name: '飞行高度', field: 'altitude', dataType: 'DOUBLE', unit: 'm' },
      { name: '地速', field: 'speed', dataType: 'DOUBLE', unit: 'km/h' },
      { name: '航向角', field: 'heading', dataType: 'DOUBLE', unit: '°' },
    ],
  },
  {
    id: 'sm-02',
    name: '雷达工作模式',
    type: '雷达工作状态',
    desc: '监测机载或地面雷达在搜索、边跟踪边扫描（TWS）、火控照射、压制干扰与静默之间的模式切换。',
    attributes: [
      { name: '截获时间', field: 'intercept_time', dataType: 'TIMESTAMP', unit: 'UTC' },
      { name: '工作载频', field: 'rf_mhz', dataType: 'DOUBLE', unit: 'MHz' },
      { name: '脉冲重复间隔', field: 'pri_us', dataType: 'DOUBLE', unit: 'μs' },
      { name: '脉宽', field: 'pw_us', dataType: 'DOUBLE', unit: 'μs' },
      { name: '开机状态', field: 'power_state', dataType: 'STRING', unit: 'ON/OFF' },
      { name: '工作模式', field: 'radar_mode', dataType: 'STRING', unit: '-' },
    ],
  },
  {
    id: 'sm-03',
    name: '通信设备工作模式',
    type: '通信工作状态',
    desc: '记录机载电台与数据链的中心频点、带宽、调制编码、跳频速率与通联活跃状态。',
    attributes: [
      { name: '通联时间', field: 'comm_time', dataType: 'TIMESTAMP', unit: 'UTC' },
      { name: '中心频率', field: 'freq_mhz', dataType: 'DOUBLE', unit: 'MHz' },
      { name: '带宽', field: 'bandwidth_khz', dataType: 'DOUBLE', unit: 'kHz' },
      { name: '调制体制', field: 'modulation', dataType: 'STRING', unit: '-' },
      { name: '通联对象', field: 'peer_node', dataType: 'STRING', unit: '-' },
    ],
  },
  {
    id: 'sm-04',
    name: '飞机起降',
    type: '时间相关的状态',
    desc: '识别电子目标进入/离开机场辐射半径、低空减速进近与接地/离地的起降事件状态序列。',
    attributes: [
      { name: '事件时间', field: 'ops_time', dataType: 'TIMESTAMP', unit: 'UTC' },
      { name: '关联机场', field: 'airport_code', dataType: 'STRING', unit: 'ICAO' },
      { name: '起降阶段', field: 'phase', dataType: 'STRING', unit: '起飞/进近/降落' },
      { name: '距机场距离', field: 'dist_km', dataType: 'DOUBLE', unit: 'km' },
    ],
  },
  {
    id: 'sm-05',
    name: '网络活动',
    type: '时间相关的状态',
    desc: '描述战术通信网在不同时间窗口内的成员上线规模、话务频次、主控节点切换与拓扑演化。',
    attributes: [
      { name: '统计窗口', field: 'window_time', dataType: 'TIMESTAMP', unit: 'UTC' },
      { name: '活跃节点数', field: 'active_nodes', dataType: 'INTEGER', unit: '个' },
      { name: '主控节点', field: 'master_node', dataType: 'STRING', unit: '-' },
      { name: '通联频次', field: 'tx_count', dataType: 'INTEGER', unit: '次/h' },
    ],
  },
]

// ==================== 2. 本体智能体底座（MCP 接口 10 / 工作流 9 / Skills 5） ====================

export const DEFAULT_MCP_INTERFACES = [
  { id: 'mcp-01', name: '电子目标时空轨迹查询', scope: 'MCP管理', type: 'MCP', status: '已发布', health: '在线', creator: 'superadmin', updatedAt: '2026-10-21 14:20', endpoint: 'mcp://ew-ontology/query_target_tracks', desc: '按目标ID/呼号与时间窗口拉取标准化航迹点与高度速度剖面。' },
  { id: 'mcp-02', name: '多源电磁特征目标识别', scope: 'MCP管理', type: '动作', status: '已发布', health: '在线', creator: 'superadmin', updatedAt: '2026-10-22 09:15', endpoint: 'mcp://ew-ontology/identify_emitter_target', desc: '融合雷达 RF/PW/PRI 与通信频段匹配开源平台装备谱系。' },
  { id: 'mcp-03', name: '机场起降与进近空域统计', scope: 'MCP管理', type: '函数', status: '已发布', health: '在线', creator: 'analyst_01', updatedAt: '2026-10-20 16:45', endpoint: 'mcp://ew-ontology/airport_ops_stats', desc: '计算指定机场辐射半径内的起降架次与候选起降机场概率。' },
  { id: 'mcp-04', name: '主航线相似度匹配服务', scope: 'MCP管理', type: '函数', status: '已发布', health: '在线', creator: 'analyst_01', updatedAt: '2026-10-19 11:30', endpoint: 'mcp://ew-ontology/match_main_route', desc: '输出实时目标与 7 条历史主航线的平均偏差、P95 与航向一致性。' },
  { id: 'mcp-05', name: '未来轨迹与任务区入侵预测', scope: 'MCP管理', type: '动作', status: '已发布', health: '在线', creator: 'superadmin', updatedAt: '2026-10-24 10:05', endpoint: 'mcp://ew-ontology/predict_intrusion', desc: '预测目标未来 30 分钟落点、降落机场与各电子围栏入侵概率。' },
  { id: 'mcp-06', name: '战场威胁综合研判接口', scope: '内部MCP', type: '动作', status: '已发布', health: '在线', creator: 'superadmin', updatedAt: '2026-10-25 15:10', endpoint: 'mcp://internal/threat_assessment_engine', desc: '内部指挥闭环调用，生成综合风险分与四段式威胁评估报告。' },
  { id: 'mcp-07', name: 'P1/P2/P3处置措施推荐接口', scope: '内部MCP', type: 'MCP', status: '已发布', health: '在线', creator: 'superadmin', updatedAt: '2026-10-25 15:18', endpoint: 'mcp://internal/disposal_recommender', desc: '根据威胁等级与防空态势输出分级行动方案与协同资源清单。' },
  { id: 'mcp-08', name: '开源装备维基百科检索', scope: '内部MCP', type: 'MCP', status: '已发布', health: '在线', creator: 'osint_ops', updatedAt: '2026-10-18 13:00', endpoint: 'mcp://internal/osint_wiki_search', desc: '检索飞机平台、机载雷达、导弹与空军基地的结构化百科词条。' },
  { id: 'mcp-09', name: '通信网拓扑关系查询', scope: '内部MCP', type: '函数', status: '已发布', health: '在线', creator: 'analyst_02', updatedAt: '2026-10-17 17:22', endpoint: 'mcp://internal/comm_net_topology', desc: '按通信网编号返回物理节点、主控台站与逻辑通联边集合。' },
  { id: 'mcp-10', name: '外部值班态势推送桥接', scope: 'MCP管理', type: 'MCP', status: '待发布', health: '接口失效', creator: 'ops_admin', updatedAt: '2026-09-30 08:40', endpoint: 'http://10.13.74.217:18698/api/brief', desc: '历史遗留外部值班日报系统推送接口（现已由本地值班日报模块接管）。' },
]

export const DEFAULT_WORKFLOWS = [
  { id: 'wf-01', name: '越界目标六步自动化指挥决策流', status: '已发布', nodes: 8, runs: 142, updatedAt: '2026-10-27 11:20', desc: '触发围栏告警 → 目标识别 → 起降分析 → 主航线匹配 → 轨迹预测 → 威胁报告 → 处置措施推荐。', steps: ['围栏越界触发', '电磁指纹识别', '候选机场起降研判', '主航线匹配', '轨迹入侵预测', '综合威胁评分', 'P1/P2/P3方案生成', '推送告警中心'] },
  { id: 'wf-02', name: '无ADS-B静默目标多源融合识别流', status: '已发布', nodes: 6, runs: 96, updatedAt: '2026-10-25 16:05', desc: '汇聚雷达点迹、ELINT 与 COMINT 信号，结合开源装备指纹库完成静默目标型号推理。', steps: ['ELINT/COMINT采集', '时空点迹关联', '频段与PRI提取', '开源库匹配打分', '输出候选机型', '同步融合目标库'] },
  { id: 'wf-03', name: '历史活动规律基线自动沉淀流', status: '已发布', nodes: 5, runs: 54, updatedAt: '2026-10-23 09:40', desc: '定期对区域热力、时段、航线与雷达开机规律执行聚类并发布至态势比对基线。', steps: ['拉取30日航迹', '时空DBSCAN聚类', '提取主航线与时段', '置信度校验', '发布共享基线'] },
  { id: 'wf-04', name: '开源装备情报自动抽取与入图流', status: '已发布', nodes: 5, runs: 78, updatedAt: '2026-10-21 14:15', desc: '从开源文档与维基条目中抽取雷达、导弹与基地三元组并写入本体知识图谱。', steps: ['文档解析清洗', '命名实体识别', '装备关系三元组抽取', '本体属性对齐', '图谱增量物化'] },
  { id: 'wf-05', name: '机场进近与起降异常监测流', status: '已发布', nodes: 4, runs: 63, updatedAt: '2026-10-18 10:50', desc: '持续监测 9 座重点空军基地 100km 辐射圈内高强度起降潮汐与跨基地转场。', steps: ['100km辐射圈过滤', '起降架次计数', '对比历史日均均值', '输出异常演训告警'] },
  { id: 'wf-06', name: '通信网异常通联与主控切换检测流', status: '已发布', nodes: 5, runs: 41, updatedAt: '2026-10-15 17:30', desc: '追踪 24 个战术通信网频率跳变与突发高密度通联，预警联合演训前兆。', steps: ['通信信号分组', '构建逻辑拓扑', '检测主控节点变更', '评估通联激增指数', '生成预警线索'] },
  { id: 'wf-07', name: '雷达火控照射高危告警处置流', status: '已发布', nodes: 4, runs: 37, updatedAt: '2026-10-12 08:25', desc: '监测机载火控雷达由搜索切入火控照射/跟踪模式并即时提升目标威胁等级。', steps: ['脉内调制与PRI监测', '火控照射模式判定', '关联最近我方防空阵地', '推送高危告警卡片'] },
  { id: 'wf-08', name: '卫星遥感目标检测与基地核验流', status: '已发布', nodes: 4, runs: 29, updatedAt: '2026-10-08 15:12', desc: '调用多模态视觉模型对空军基地与港口影像进行停机坪战机/舰艇计数核验。', steps: ['卫星影像分块', '多模态目标检测', '对比基地编制基线', '更新开源基地档案'] },
  { id: 'wf-09', name: '值班日报定时汇总编排流', status: '待发布', nodes: 4, runs: 12, updatedAt: '2026-10-05 18:00', desc: '每日交班前自动拉取当日告警、越界记录与重点目标活动，组装值班日报草稿。', steps: ['汇总当日风险告警', '提取重点目标轨迹', '生成态势研判摘要', '写入值班日报工作台'] },
]

export const DEFAULT_SKILLS = [
  { id: 'sk-01', name: '电子对抗电磁指纹识别技能', category: '目标识别', version: 'v2.3', author: 'superadmin', updatedAt: '2026-10-26', desc: '规范化解析 RF/PW/PRI/调制/SNR 字段并对照北非主力战机雷达谱系输出结构化匹配表。', promptSummary: '优先检查 X 波段 8.5~10.5GHz 与 L/S 宽带预警特征，区分 AN/APG-83、AN/APG-68、AN/APQ-159 与 AN/ALR-46。' },
  { id: 'sk-02', name: '空域起降与主航线偏离研判技能', category: '轨迹挖掘', version: 'v1.9', author: 'analyst_01', updatedAt: '2026-10-22', desc: '结合机场辐射半径（默认 100km）与 7 条历史主航线走廊，输出候选机场概率及 P95 航线偏差。', promptSummary: '对航迹首尾 15 分钟点位进行机场邻域加权打分，并计算与主航线中轴的垂直距离与航向夹角。' },
  { id: 'sk-03', name: '四段式威胁评估报告撰写技能', category: '指挥决策', version: 'v2.1', author: 'superadmin', updatedAt: '2026-10-24', desc: '按「态势判断 / 综合分析 / 处置建议 / 关键证据」四段标准格式输出可下载指挥报告。', promptSummary: '量化综合风险分（0~5.0 与 0~100 双口径），明确标注 CRITICAL/HIGH/MEDIUM 等级与关键证据条目。' },
  { id: 'sk-04', name: '分层处置预案（P1/P2/P3）编排技能', category: '指挥决策', version: 'v1.6', author: 'superadmin', updatedAt: '2026-10-20', desc: '生成包含执行时机、行动步骤、协同资源、预期效果与升级触发条件的分级电子对抗处置卡片。', promptSummary: 'P1 侧重即时预警与防空雷达转级，P2 侧重频谱侦收与电子防御预置，P3 侧重跨级上报与持续跟踪。' },
  { id: 'sk-05', name: '本体图谱多跳检索与深度思考技能', category: '图谱问答', version: 'v2.0', author: 'osint_ops', updatedAt: '2026-10-18', desc: '将自然语言问题拆解为本体对象/关系多跳查询，结合 ECharts 与地图航迹卡片生成溯源答案。', promptSummary: '显式输出实体识别、关系路径规划、数据边界说明与可信度评估步骤。' },
]

// ==================== 3. 数据工程与集成（8180 核心：15种数据库 / 文件 / 管道 / 日志 / 调度 / 映射 / 图谱 / UDF / 编目） ====================

export const DATABASE_TYPES = [
  'MySQL', 'Oracle', 'PostgreSQL', 'DB2', 'SQL Server',
  'Hive', '达梦', 'Clickhouse', 'HANA', 'Doris',
  'Trino', 'Redshift', 'Oceanbase', 'Vertica', 'Iceberg',
]

export const DEFAULT_DATASOURCES = [
  { id: 'ds-01', folder: '默认', name: '10.13.74.41-qbcl', type: 'MySQL', host: '10.13.74.41', port: 3306, db: 'qbcl', schema: 'public', user: 'qb_reader', desc: '情报处理主业务库（电子目标、航迹、任务区域）', creator: 'superadmin', createdAt: '2026-03-10 09:12:00' },
  { id: 'ds-02', folder: '默认', name: '10.13.74.41-graph_data', type: 'MySQL', host: '10.13.74.41', port: 3306, db: 'graph_data', schema: 'public', user: 'graph_etl', desc: '知识图谱物化中间表库（comm_net、obj_comm、info_vehicle）', creator: 'superadmin', createdAt: '2026-03-14 14:25:10' },
  { id: 'ds-03', folder: '默认', name: '10.13.74.42-elint_ck', type: 'Clickhouse', host: '10.13.74.42', port: 8123, db: 'elint_stream', schema: 'default', user: 'ck_ops', desc: '高频雷达脉冲描述字（PDW）与实时轨迹列式时序库', creator: 'analyst_01', createdAt: '2026-04-02 11:05:33' },
  { id: 'ds-04', folder: '默认', name: '10.13.74.43-osint_pg', type: 'PostgreSQL', host: '10.13.74.43', port: 5432, db: 'osint_wiki', schema: 'public', user: 'osint_rw', desc: '开源军事情报百科与空间 PostGIS 地理要素库', creator: 'osint_ops', createdAt: '2026-04-11 16:40:00' },
  { id: 'ds-05', folder: '默认', name: '10.13.74.45-adsb_doris', type: 'Doris', host: '10.13.74.45', port: 9030, db: 'adsb_archive', schema: 'adsb', user: 'doris_ro', desc: '北非空域 ADS-B 广播历史归档分析库', creator: 'analyst_01', createdAt: '2026-05-01 08:30:19' },
  { id: 'ds-06', folder: '默认', name: '10.13.74.46-comm_dm', type: '达梦', host: '10.13.74.46', port: 5236, db: 'COMINT_DB', schema: 'SYSDBA', user: 'comint_user', desc: '通信侦察通联记录与通信网频率台账库', creator: 'superadmin', createdAt: '2026-05-12 10:15:44' },
  { id: 'ds-07', folder: '默认', name: '10.13.74.48-lake_iceberg', type: 'Iceberg', host: '10.13.74.48', port: 9083, db: 'ew_datalake', schema: 'bronze', user: 'lake_admin', desc: '多源融合原始报文数据湖（ODS 层）', creator: 'ops_admin', createdAt: '2026-06-03 15:22:08' },
  { id: 'ds-08', folder: '专题库', name: '10.13.74.50-airport_pg', type: 'PostgreSQL', host: '10.13.74.50', port: 5432, db: 'airbase_gis', schema: 'gis', user: 'gis_ro', desc: '北非军用机场、跑道与进近空域矢量库', creator: 'osint_ops', createdAt: '2026-06-19 13:45:00' },
  { id: 'ds-09', folder: '专题库', name: '10.13.74.51-hive_hist', type: 'Hive', host: '10.13.74.51', port: 10000, db: 'ew_history', schema: 'default', user: 'hive', desc: '近三年历史飞行任务与联合演训离线仓库', creator: 'analyst_02', createdAt: '2026-07-08 09:50:12' },
  { id: 'ds-10', folder: '专题库', name: '10.13.74.52-trino_fed', type: 'Trino', host: '10.13.74.52', port: 8080, db: 'federation', schema: 'ew', user: 'trino_svc', desc: '跨库联邦 SQL 查询引擎入口', creator: 'superadmin', createdAt: '2026-08-01 17:10:00' },
]

export const DEFAULT_FILES = [
  { id: 'file-01', folder: '默认', name: '电子对抗本体V3.1.ttl', ext: 'ttl', category: '文档', size: '482 KB', updatedAt: '2026-10-25 14:20', uploader: 'superadmin' },
  { id: 'file-02', folder: '默认', name: '摩洛哥皇家空军装备谱系白皮书.docx', ext: 'docx', category: '文档', size: '3.4 MB', updatedAt: '2026-10-22 10:15', uploader: 'osint_ops' },
  { id: 'file-03', folder: '默认', name: 'AN-APG-83_雷达体制参数表.json', ext: 'json', category: '其他', size: '126 KB', updatedAt: '2026-10-20 16:08', uploader: 'analyst_01' },
  { id: 'file-04', folder: '默认', name: '本格里尔空军基地高清卫片.webp', ext: 'webp', category: '图片', size: '2.1 MB', updatedAt: '2026-10-19 09:30', uploader: 'osint_ops' },
  { id: 'file-05', folder: '默认', name: 'F16V_Block70_机载载荷布局.jpg', ext: 'jpg', category: '图片', size: '1.8 MB', updatedAt: '2026-10-18 11:42', uploader: 'osint_ops' },
  { id: 'file-06', folder: '默认', name: '北非主要航线走廊聚类样本.json', ext: 'json', category: '其他', size: '864 KB', updatedAt: '2026-10-16 15:10', uploader: 'analyst_01' },
  { id: 'file-07', folder: '默认', name: 'Link16_MIDS跳频谱图录屏.mp4', ext: 'mp4', category: '视频', size: '18.5 MB', updatedAt: '2026-10-15 17:20', uploader: 'analyst_02' },
  { id: 'file-08', folder: '默认', name: 'UHF战术语音截获片段_0421.wav', ext: 'wav', category: '音频', size: '4.2 MB', updatedAt: '2026-10-14 08:45', uploader: 'analyst_02' },
  { id: 'file-09', folder: '默认', name: '2026Q3北非联合演训态势汇编.docx', ext: 'docx', category: '文档', size: '5.1 MB', updatedAt: '2026-10-12 13:30', uploader: 'superadmin' },
  { id: 'file-10', folder: '默认', name: '拉巴特-萨莱基地停机坪标注.jpg', ext: 'jpg', category: '图片', size: '1.5 MB', updatedAt: '2026-10-10 10:05', uploader: 'osint_ops' },
  { id: 'file-11', folder: '默认', name: '北非9座空军基地矢量坐标包.zip', ext: 'zip', category: '压缩包', size: '940 KB', updatedAt: '2026-10-08 16:50', uploader: 'ops_admin' },
  { id: 'file-12', folder: '默认', name: '通信网逻辑拓扑导出样例.json', ext: 'json', category: '其他', size: '312 KB', updatedAt: '2026-10-05 11:20', uploader: 'analyst_01' },
  { id: 'file-13', folder: '默认', name: '电子围栏越界处置规范手册.docx', ext: 'docx', category: '文档', size: '1.9 MB', updatedAt: '2026-10-02 09:00', uploader: 'superadmin' },
]

export const DEFAULT_PIPELINES = [
  { id: 'pipe-01', folder: '默认', name: '开源数据清洗', desc: '清洗开源装备、空军基地与部队编制结构化字段并统一标准化单位', creator: 'superadmin', createdAt: '2026-04-10 10:15:00', status: '已发布', scheduleStatus: '调度中', frequency: '周期执行', cron: '每日 02:00' },
  { id: 'pipe-02', folder: '默认', name: '拆分主要航线', desc: '按起降端点与空间密度从历史航迹中拆分提取 7 条主航线走廊', creator: 'analyst_01', createdAt: '2026-04-18 14:30:00', status: '已发布', scheduleStatus: '调度中', frequency: '定时执行', cron: '每周一 03:30' },
  { id: 'pipe-03', folder: '默认', name: '装备目标匹配', desc: '关联电子目标载荷参数与开源装备指纹库生成候选型号映射', creator: 'superadmin', createdAt: '2026-05-02 09:20:00', status: '已发布', scheduleStatus: '未调度', frequency: '执行一次', cron: '手动触发' },
  { id: 'pipe-04', folder: '默认', name: '雷达辐射源脉冲归并', desc: '对 Clickhouse 截获 PDW 脉冲执行分选去重并写入 radar_signal', creator: 'analyst_01', createdAt: '2026-05-15 16:45:00', status: '已发布', scheduleStatus: '调度中', frequency: '周期执行', cron: '每 30 分钟' },
  { id: 'pipe-05', folder: '默认', name: '通信网拓扑关系抽取', desc: '解析 comm_net 与 comm_net_radios 生成物理/逻辑组网三元组', creator: 'analyst_02', createdAt: '2026-06-01 11:10:00', status: '已发布', scheduleStatus: '未调度', frequency: '周期执行', cron: '每日 04:00' },
  { id: 'pipe-06', folder: '默认', name: '机场起降架次归档', desc: '结合 9 座机场 100km 辐射圈判定每日起降与进近架次明细', creator: 'analyst_01', createdAt: '2026-06-20 15:05:00', status: '待发布', scheduleStatus: '未调度', frequency: '执行一次', cron: '未配置' },
  { id: 'pipe-07', folder: '默认', name: '电子围栏越界事件汇总', desc: '将实时越界告警事件持久化至事件对象表并供值班日报聚合', creator: 'superadmin', createdAt: '2026-07-05 09:40:00', status: '待发布', scheduleStatus: '未调度', frequency: '周期执行', cron: '每小时' },
]

export const DEFAULT_PIPELINE_LOGS = [
  { id: 'log-01', taskId: 'pipe-01', instanceName: '开源数据清洗_20261130_0200', scheduleTime: '2026-11-30 02:00:00', startTime: '2026-11-30 02:00:03', endTime: '2026-11-30 02:01:28', duration: 85, runCount: 1, runType: '周期调度', status: '成功', detail: '读取 131 条开源记录，清洗标准化 131 条，增量更新本体 14 条，无错误。' },
  { id: 'log-02', taskId: 'pipe-02', instanceName: '拆分主要航线_20261129_0330', scheduleTime: '2026-11-29 03:30:00', startTime: '2026-11-29 03:30:05', endTime: '2026-11-29 03:33:14', duration: 189, runCount: 1, runType: '定时调度', status: '成功', detail: '分析 898 段航迹，聚类输出 7 条主航线与 15 个高频任务区域。' },
  { id: 'log-03', taskId: 'pipe-03', instanceName: '装备目标匹配_20261129_1412', scheduleTime: '2026-11-29 14:12:00', startTime: '2026-11-29 14:12:02', endTime: '2026-11-29 14:12:49', duration: 47, runCount: 2, runType: '手动执行', status: '成功', detail: '完成 731 个电子目标与 83 种飞机装备谱系交叉匹配，平均置信度 0.89。' },
  { id: 'log-04', taskId: 'pipe-04', instanceName: '雷达辐射源脉冲归并_20261130_0100', scheduleTime: '2026-11-30 01:00:00', startTime: '2026-11-30 01:00:01', endTime: '2026-11-30 01:00:39', duration: 38, runCount: 1, runType: '周期调度', status: '成功', detail: '分选归并雷达脉冲 12,480 条，提取有效辐射源 90 个。' },
  { id: 'log-05', taskId: 'pipe-05', instanceName: '通信网拓扑关系抽取_20261128_0400', scheduleTime: '2026-11-28 04:00:00', startTime: '2026-11-28 04:00:04', endTime: '2026-11-28 04:00:19', duration: 15, runCount: 1, runType: '周期调度', status: '失败', detail: 'ERROR: 连接达梦源库 10.13.74.46:5236 超时（3000ms），建议重跑任务。' },
  { id: 'log-06', taskId: 'pipe-01', instanceName: '开源数据清洗_20261129_0200', scheduleTime: '2026-11-29 02:00:00', startTime: '2026-11-29 02:00:02', endTime: '2026-11-29 02:01:21', duration: 79, runCount: 1, runType: '周期调度', status: '成功', detail: '全量校验通过，写入图谱节点 44 类。' },
]

export const DEFAULT_SCHEDULES = [
  { id: 'sch-01', folder: '测试', name: '每日凌晨全量开源清洗策略', type: '周期执行', cron: '0 0 2 * * ?', desc: '每日凌晨 02:00 触发开源数据与百科增量同步', creator: 'superadmin', createdAt: '2026-04-12 09:00:00' },
  { id: 'sch-02', folder: '测试', name: '半小时电磁脉冲准实时策略', type: '周期执行', cron: '0 0/30 * * * ?', desc: '每 30 分钟归并雷达与通信信号入本体图谱', creator: 'analyst_01', createdAt: '2026-05-03 10:20:00' },
  { id: 'sch-03', folder: '测试', name: '每周主航线聚类定时策略', type: '定时执行', cron: '0 30 3 ? * MON', desc: '每周一 03:30 重算区域热力与主要航线走廊', creator: 'analyst_01', createdAt: '2026-05-19 15:40:00' },
  { id: 'sch-04', folder: '默认', name: '演训专题一次性全量物化', type: '执行一次', cron: '2026-12-01 08:00:00', desc: '用于专题演训前一次性刷新全量本体映射快照', creator: 'superadmin', createdAt: '2026-10-15 11:10:00' },
]

export const DEFAULT_MAPPINGS = [
  { id: 'map-01', name: '通信网轨迹信息', ontologyId: 'ont-ew-v31', ontologyName: '（新）电子对抗知识体系本体建模V3.1', status: '调度中', sourceTables: ['comm_net', 'comm_net_activity', 'comm_net_radios'], targetTypes: ['通信网', '通信信号', '雷达通信车'], creator: 'superadmin', createdAt: '2026-04-18 10:30:00' },
  { id: 'map-02', name: '知识体系qb数据映射', ontologyId: 'ont-ew-v31', ontologyName: '（新）电子对抗知识体系本体建模V3.1', status: '调度中', sourceTables: ['obj_elec_target', 'obj_track', 'obj_radar'], targetTypes: ['电子目标', '航迹', '雷达信号'], creator: 'superadmin', createdAt: '2026-04-22 14:15:00' },
  { id: 'map-03', name: '开源装备谱系映射', ontologyId: 'ont-ew-v31', ontologyName: '（新）电子对抗知识体系本体建模V3.1', status: '待调度', sourceTables: ['wiki_plane', 'wiki_radar', 'wiki_missile'], targetTypes: ['飞机装备', '雷达装备', '导弹装备'], creator: 'osint_ops', createdAt: '2026-05-10 09:40:00' },
  { id: 'map-04', name: '机场与进近空域映射', ontologyId: 'ont-ew-v31', ontologyName: '（新）电子对抗知识体系本体建模V3.1', status: '待调度', sourceTables: ['gis_airport', 'gis_mission_area'], targetTypes: ['机场', '任务区域', '主航线'], creator: 'analyst_01', createdAt: '2026-05-24 16:05:00' },
  { id: 'map-05', name: '通信车辆与机动节点映射', ontologyId: 'ont-ew-v31', ontologyName: '（新）电子对抗知识体系本体建模V3.1', status: '待调度', sourceTables: ['info_vehicle', 'obj_comm'], targetTypes: ['雷达通信车', '通信装备'], creator: 'analyst_02', createdAt: '2026-06-12 11:50:00' },
  { id: 'map-06', name: '越界事件与电子围栏映射', ontologyId: 'ont-ew-v31', ontologyName: '（新）电子对抗知识体系本体建模V3.1', status: '待调度', sourceTables: ['evt_geofence_alert', 'cfg_geofence'], targetTypes: ['事件', '电子围栏'], creator: 'superadmin', createdAt: '2026-07-02 13:20:00' },
]

export const ONTOLOGY_LINEAGE_DATA = {
  'ont-ew-v31': {
    sources: [
      { id: 'src-comm-net', name: 'MySQL · comm_net', fields: ['net_id', 'net_name', 'center_freq', 'topology_type'] },
      { id: 'src-comm-act', name: 'MySQL · comm_net_activity', fields: ['activity_id', 'net_id', 'window_ts', 'tx_count'] },
      { id: 'src-comm-rad', name: 'MySQL · comm_net_radios', fields: ['radio_id', 'net_id', 'freq_mhz', 'modulation'] },
      { id: 'src-vehicle', name: 'MySQL · info_vehicle', fields: ['vehicle_id', 'model', 'lng', 'lat'] },
      { id: 'src-obj-comm', name: 'MySQL · obj_comm', fields: ['comm_id', 'target_id', 'band', 'standard'] },
      { id: 'src-elec-tgt', name: 'MySQL · obj_elec_target', fields: ['elec_object_id', 'callsign', 'platform_model', 'country'] },
      { id: 'src-pdw', name: 'Clickhouse · elint_pdw', fields: ['radar_id', 'rf_mhz', 'pw_us', 'pri_us', 'mode'] },
      { id: 'src-wiki', name: 'PostgreSQL · osint_wiki', fields: ['equip_id', 'name', 'wingspan', 'combat_radius_km'] },
    ],
    targets: [
      { id: 'tgt-elec', name: '电子目标 (elec_object)', fields: ['elec_object_id', 'target_name', 'platform_model', 'country'] },
      { id: 'tgt-comm-eq', name: '通信装备 (comm_equipment)', fields: ['comm_id', 'band', 'standard', 'modulation'] },
      { id: 'tgt-comm-net', name: '通信网 (comm_net)', fields: ['comm_net_id', 'net_name', 'center_freq_mhz', 'tx_count'] },
      { id: 'tgt-vehicle', name: '雷达通信车 (radar_comm_vehicle)', fields: ['vehicle_id', 'model', 'lng', 'lat'] },
      { id: 'tgt-radar', name: '雷达信号 (radar_signal)', fields: ['radar_signal_id', 'rf_mhz', 'pw_us', 'pri_us'] },
      { id: 'tgt-plane', name: '飞机装备 (plane)', fields: ['platform_model_id', 'platform_model', 'wingspan', 'combat_radius_km'] },
    ],
    edges: [
      { from: 'src-comm-net', to: 'tgt-comm-net', mapping: '通信网轨迹信息' },
      { from: 'src-comm-act', to: 'tgt-comm-net', mapping: '通信网轨迹信息' },
      { from: 'src-comm-rad', to: 'tgt-comm-eq', mapping: '通信网轨迹信息' },
      { from: 'src-vehicle', to: 'tgt-vehicle', mapping: '通信车辆与机动节点映射' },
      { from: 'src-obj-comm', to: 'tgt-comm-eq', mapping: '通信车辆与机动节点映射' },
      { from: 'src-obj-comm', to: 'tgt-elec', mapping: '知识体系qb数据映射' },
      { from: 'src-elec-tgt', to: 'tgt-elec', mapping: '知识体系qb数据映射' },
      { from: 'src-pdw', to: 'tgt-radar', mapping: '知识体系qb数据映射' },
      { from: 'src-wiki', to: 'tgt-plane', mapping: '开源装备谱系映射' },
    ],
  },
}

export const DEFAULT_GRAPH_PROJECTS = [
  { id: 'gp-01', folder: '默认', name: '摩洛哥F-16作战体系关联图谱', desc: '梳理 F-16V/CJ 与本格里尔基地、AN/APG-83 雷达及 Link-16 通信网的关联链路', creator: 'superadmin', createdAt: '2026-08-14 10:20:00', nodes: 42, edges: 68 },
  { id: 'gp-02', folder: '默认', name: '边境电子干扰辐射源溯源图谱', desc: '关联 20F-ECM 电子干扰机、宽带辐射信号与菲吉格当面任务区域关系', creator: 'analyst_01', createdAt: '2026-09-05 15:40:00', nodes: 28, edges: 44 },
  { id: 'gp-03', folder: '演训专题', name: '北非多国联合空中演训通联图谱', desc: '还原演训期间预警机引导战斗机编队的物理与逻辑通信拓扑网络', creator: 'analyst_02', createdAt: '2026-10-11 09:15:00', nodes: 56, edges: 94 },
]

export const DEFAULT_UDF_SCRIPTS = [
  { id: 'udf-01', folder: '默认', name: '航迹DBSCAN主航线聚类', enName: 'udf_route_dbscan', type: 'Python', method: 'cluster_main_routes', resultType: 'dict', status: '已发布', desc: '提取高频航线中轴线及包络半径（P95偏差）', createdAt: '2026-05-11 10:00:00' },
  { id: 'udf-02', folder: '默认', name: '雷达脉冲PRI分选算子', enName: 'udf_radar_pri_sort', type: 'Python', method: 'sort_radar_pulses', resultType: 'list', status: '已发布', desc: '按载频与重复间隔分选混叠脉冲序列并识别重频抖动模式', createdAt: '2026-06-03 14:20:00' },
  { id: 'udf-03', folder: '默认', name: '多边形围栏越界判定算子', enName: 'udf_polygon_fence', type: 'Java', method: 'checkFenceCross', resultType: 'boolean', status: '已发布', desc: '高性能实时判断目标经纬度是否进入电子围栏多边形', createdAt: '2026-07-19 09:35:00' },
  { id: 'udf-04', folder: '算子实验', name: '起降机场辐射圈打分算子', enName: 'udf_airport_score', type: 'Python', method: 'score_candidate_airports', resultType: 'dict', status: '待发布', desc: '结合跑道方向、高度下降率与历史起降频次计算候选机场概率', createdAt: '2026-09-22 16:10:00' },
]

export const DEFAULT_CATALOGS = {
  数据库: [
    { id: 'cat-db-1', name: '默认', desc: '主业务数据库与数仓连接目录', sort: 1, creator: 'superadmin', createdAt: '2026-03-01 09:00:00', count: 7 },
    { id: 'cat-db-2', name: '专题库', desc: 'GIS 地理、历史仓库与联邦查询库', sort: 2, creator: 'superadmin', createdAt: '2026-05-01 10:00:00', count: 3 },
  ],
  数据管道: [
    { id: 'cat-pipe-1', name: '默认', desc: '标准开源清洗与电子对抗 ETL 管道', sort: 1, creator: 'superadmin', createdAt: '2026-03-01 09:00:00', count: 7 },
  ],
  调度策略: [
    { id: 'cat-sch-1', name: '默认', desc: '生产环境标准调度策略', sort: 1, creator: 'superadmin', createdAt: '2026-03-01 09:00:00', count: 1 },
    { id: 'cat-sch-2', name: '测试', desc: '高频/定时测试与验证调度策略', sort: 2, creator: 'analyst_01', createdAt: '2026-04-10 11:00:00', count: 3 },
  ],
  文件管理: [
    { id: 'cat-file-1', name: '默认', desc: '本体文件、开源白皮书、卫片与频谱样本', sort: 1, creator: 'superadmin', createdAt: '2026-03-01 09:00:00', count: 13 },
  ],
  图谱分析: [
    { id: 'cat-gp-1', name: '默认', desc: '常规情报关联图谱项目', sort: 1, creator: 'superadmin', createdAt: '2026-03-01 09:00:00', count: 2 },
    { id: 'cat-gp-2', name: '演训专题', desc: '年度多国联合演训专题图谱', sort: 2, creator: 'analyst_02', createdAt: '2026-09-01 14:00:00', count: 1 },
  ],
  代码仓库: [
    { id: 'cat-udf-1', name: '默认', desc: '已发布生产级智能算子 UDF', sort: 1, creator: 'superadmin', createdAt: '2026-03-01 09:00:00', count: 3 },
    { id: 'cat-udf-2', name: '算子实验', desc: '研发联调中的算法算子', sort: 2, creator: 'analyst_01', createdAt: '2026-09-15 16:00:00', count: 1 },
  ],
}

// ==================== 4. 分析决策：电子围栏与实时风险告警中心（8081 核心） ====================

export const DEFAULT_GEOFENCES = [
  {
    id: 'gf-01',
    name: '联合演练区域1',
    type: '电子围栏',
    intent: '高危联合空中演训与前沿突防监测',
    riskLevel: '高风险',
    riskScore: 87.0,
    visible: true,
    color: '#ff4f61',
    linkedTargetIds: ['FUS-2026-001', 'FUS-2026-002'],
    polygon: [
      [-3.15, 34.95],
      [-1.75, 35.10],
      [-1.55, 34.05],
      [-2.95, 33.90],
    ],
    createdAt: '2026-10-12 09:30:00',
  },
  {
    id: 'gf-02',
    name: '摩洛哥境内疑似电子干扰',
    type: '电子围栏',
    intent: '监测宽带压制干扰机抵近贝沙尔防空雷达阵地',
    riskLevel: '高风险',
    riskScore: 84.5,
    visible: true,
    color: '#ff7a33',
    linkedTargetIds: ['FUS-2026-003', 'FUS-2026-005'],
    polygon: [
      [-3.85, 32.85],
      [-1.95, 32.95],
      [-1.85, 31.45],
      [-3.75, 31.35],
    ],
    createdAt: '2026-10-15 14:15:00',
  },
  {
    id: 'gf-03',
    name: '日常巡逻区域1',
    type: '电子围栏',
    intent: '边境常态化战备巡逻频次与航线偏离监控',
    riskLevel: '中风险',
    riskScore: 60.0,
    visible: true,
    color: '#ffc83d',
    linkedTargetIds: ['FUS-2026-004'],
    polygon: [
      [-5.45, 34.45],
      [-3.55, 34.55],
      [-3.45, 33.25],
      [-5.35, 33.15],
    ],
    createdAt: '2026-10-18 11:00:00',
  },
  {
    id: 'gf-04',
    name: '拉巴特近海侦察警戒区',
    type: '电子围栏',
    intent: '大西洋近岸高空预警机跑道形盘旋监测',
    riskLevel: '中风险',
    riskScore: 56.0,
    visible: true,
    color: '#38bdf8',
    linkedTargetIds: ['FUS-2026-002'],
    polygon: [
      [-7.45, 34.45],
      [-6.15, 34.55],
      [-6.05, 33.45],
      [-7.35, 33.35],
    ],
    createdAt: '2026-10-20 16:40:00',
  },
  {
    id: 'gf-05',
    name: '贝沙尔前沿防空警戒区',
    type: '电子围栏',
    intent: '我方核心防空雷达阵地前沿纵深预警保护区',
    riskLevel: '高风险',
    riskScore: 91.0,
    visible: true,
    color: '#f32f60',
    linkedTargetIds: ['FUS-2026-001', 'FUS-2026-003'],
    polygon: [
      [-2.55, 32.35],
      [-1.10, 32.45],
      [-1.05, 31.15],
      [-2.50, 31.05],
    ],
    createdAt: '2026-10-24 08:20:00',
  },
]

export const DEFAULT_RISK_ALERTS = [
  {
    id: 'ra-01',
    level: '高风险告警',
    severity: 'critical',
    targetId: 'FUS-2026-001',
    targetName: 'F-16V Block 70/72 (无ADS-B静默)',
    fenceId: 'gf-01',
    fenceName: '联合演练区域1',
    riskScore: 87.0,
    time: '2026-11-30 09:18:42',
    summary: '目标高速切入「联合演练区域1」，AN/APG-83 雷达由搜索切入火控照射模式，距我方特莱姆森防空阵地 64 km。',
    read: false,
  },
  {
    id: 'ra-02',
    level: '高风险告警',
    severity: 'critical',
    targetId: 'FUS-2026-003',
    targetName: '20F-ECM 电子干扰机',
    fenceId: 'gf-02',
    fenceName: '摩洛哥境内疑似电子干扰',
    riskScore: 84.5,
    time: '2026-11-30 09:05:19',
    summary: '在「摩洛哥境内疑似电子干扰」空域持续开启 S/C/X 宽带压制干扰吊舱，信号主瓣指向我方贝沙尔雷达站。',
    read: false,
  },
  {
    id: 'ra-03',
    level: '风险告警',
    severity: 'warning',
    targetId: 'FUS-2026-004',
    targetName: '苍鹭 TP 侦察无人机',
    fenceId: 'gf-03',
    fenceName: '日常巡逻区域1',
    riskScore: 60.0,
    time: '2026-11-30 08:42:07',
    summary: '无人机关闭 ADS-B 并沿「日常巡逻区域1」东缘开启 Ku 波段 SAR 雷达连续条带侦察。',
    read: true,
  },
]

// ==================== 5. 值班日报（8180 本地化闭环补齐） ====================

export const DEFAULT_DAILY_REPORTS = [
  {
    id: 'dr-2026-11-30-day',
    date: '2026-11-30',
    shift: '白班 (08:00-20:00)',
    dutyOfficer: '张参谋 (superadmin)',
    reviewer: '李主任',
    status: '草稿',
    alertLevel: '二级戒备',
    updatedAt: '2026-11-30 09:20:00',
    summary: '本班次北非西部边境整体空情平稳偏紧，累计监测融合空中目标 6 批，触发高风险电子围栏越界告警 2 次、中风险告警 1 次。重点关注 F-16V 编队在「联合演练区域1」低空高速抵近及 20F-ECM 在菲吉格当面宽带干扰辐射。',
    keyTargets: [
      { target: 'F-16V Block 70/72', area: '联合演练区域1 / 乌季达当面', behavior: '关闭 ADS-B，AN/APG-83 雷达短时火控照射', assessment: '高威胁（87.0分）· 疑似防空试探与低空突防演练' },
      { target: '20F-ECM 电子干扰机', area: '摩洛哥境内疑似电子干扰', behavior: '开启 S/C/X 宽带压制辐射，持续 28 分钟', assessment: '高威胁（84.5分）· 针对贝沙尔防空雷达电磁侦察与压制试探' },
      { target: '湾流 G550 预警机', area: '拉巴特近海侦察警戒区', behavior: '11,800m 高空跑道形盘旋，Link-16 主控通联活跃', assessment: '中高威胁 · 为前沿战机提供广域态势指挥引导' },
    ],
    emSummary: '截获雷达辐射源 90 个（X 波段火控信号占比上升 14%），活跃战术通信网 24 个，其中 3 个主力通信网出现短时高密度协同通联。',
    disposalRecords: '1. 已向特莱姆森、贝沙尔防空预警单元下发二级戒备提示与抗干扰频点预案；\n2. 已开启分析决策「导演模式/电子围栏」持续追踪上述 3 批高价值目标；\n3. 已将当日异常偏离记录归档至情报知识库与历史基线比对库。',
    handoverNotes: '夜班重点盯防 20:00-23:00 跨昼夜演训窗口，持续核查乌季达前进基地苍鹭 TP 无人机夜间出动情况。',
  },
  {
    id: 'dr-2026-11-29-night',
    date: '2026-11-29',
    shift: '夜班 (20:00-08:00)',
    dutyOfficer: '王值班员',
    reviewer: '李主任',
    status: '已归档',
    alertLevel: '三级常态',
    updatedAt: '2026-11-30 07:55:00',
    summary: '夜班期间边境空域整体平稳，监测常规民航过境与内陆后勤转场运输机 4 批，未发生电子围栏高危越界事件。凌晨 02:00 开源数据清洗管道执行成功。',
    keyTargets: [
      { target: 'C-130H 战术运输机', area: '梅克内斯—拉巴特内陆航线', behavior: '开启 ADS-B 正常后勤保障转场', assessment: '低威胁 · 符合历史常规后勤基线' },
    ],
    emSummary: '夜间电磁背景噪声稳定，未检出火控照射或宽带电子压制信号；数据管道完成 131 条开源数据增量校验。',
    disposalRecords: '按常规流程完成全频段巡检与 04:00 通信网日志核查（发现 1 次达梦库连接超时，已标记重跑）。',
    handoverNotes: '白班注意复核「通信网拓扑关系抽取」管道重跑结果，并跟进本格里尔基地早间 08:30 起降潮汐。',
  },
]

export const DEFAULT_USER_PROFILE = {
  username: 'superadmin',
  fullName: '超级管理员',
  role: '超级系统管理员',
  department: '团级电子对抗情报分析中心',
  expiresAt: '2029-12-31 23:59:59',
  isAdmin: true,
  lastLogin: '2026-11-30 08:15:00',
}

// ==================== 统一持久化读写函数 ====================

export const getSharedOntologies = () => safeRead(EXTENDED_STORAGE_KEYS.ONTOLOGIES, DEFAULT_ONTOLOGIES)
export const saveSharedOntologies = (list) => safeWrite(EXTENDED_STORAGE_KEYS.ONTOLOGIES, list)
export const getActiveOntologyId = () => {
  try {
    return window.localStorage.getItem(EXTENDED_STORAGE_KEYS.ACTIVE_ONTOLOGY_ID) || DEFAULT_ONTOLOGIES[0].id
  } catch {
    return DEFAULT_ONTOLOGIES[0].id
  }
}
export const setActiveOntologyId = (id) => {
  try {
    window.localStorage.setItem(EXTENDED_STORAGE_KEYS.ACTIVE_ONTOLOGY_ID, id)
  } catch {
    // ignore
  }
}

export const getSharedDatasources = () => safeRead(EXTENDED_STORAGE_KEYS.DATASOURCES, DEFAULT_DATASOURCES)
export const saveSharedDatasources = (list) => safeWrite(EXTENDED_STORAGE_KEYS.DATASOURCES, list)

export const getSharedFiles = () => safeRead(EXTENDED_STORAGE_KEYS.FILES, DEFAULT_FILES)
export const saveSharedFiles = (list) => safeWrite(EXTENDED_STORAGE_KEYS.FILES, list)

export const getSharedPipelines = () => safeRead(EXTENDED_STORAGE_KEYS.PIPELINES, DEFAULT_PIPELINES)
export const saveSharedPipelines = (list) => safeWrite(EXTENDED_STORAGE_KEYS.PIPELINES, list)

export const getSharedPipelineLogs = () => safeRead(EXTENDED_STORAGE_KEYS.PIPELINE_LOGS, DEFAULT_PIPELINE_LOGS)
export const saveSharedPipelineLogs = (list) => safeWrite(EXTENDED_STORAGE_KEYS.PIPELINE_LOGS, list)

export const getSharedSchedules = () => safeRead(EXTENDED_STORAGE_KEYS.SCHEDULES, DEFAULT_SCHEDULES)
export const saveSharedSchedules = (list) => safeWrite(EXTENDED_STORAGE_KEYS.SCHEDULES, list)

export const getSharedMappings = () => safeRead(EXTENDED_STORAGE_KEYS.MAPPINGS, DEFAULT_MAPPINGS)
export const saveSharedMappings = (list) => safeWrite(EXTENDED_STORAGE_KEYS.MAPPINGS, list)

export const getSharedGraphProjects = () => safeRead(EXTENDED_STORAGE_KEYS.GRAPH_PROJECTS, DEFAULT_GRAPH_PROJECTS)
export const saveSharedGraphProjects = (list) => safeWrite(EXTENDED_STORAGE_KEYS.GRAPH_PROJECTS, list)

export const getSharedUdfScripts = () => safeRead(EXTENDED_STORAGE_KEYS.UDF_SCRIPTS, DEFAULT_UDF_SCRIPTS)
export const saveSharedUdfScripts = (list) => safeWrite(EXTENDED_STORAGE_KEYS.UDF_SCRIPTS, list)

export const getSharedCatalogs = () => safeRead(EXTENDED_STORAGE_KEYS.CATALOGS, DEFAULT_CATALOGS)
export const saveSharedCatalogs = (obj) => safeWrite(EXTENDED_STORAGE_KEYS.CATALOGS, obj)

export const getSharedStateModels = () => safeRead(EXTENDED_STORAGE_KEYS.STATE_MODELS, DEFAULT_STATE_MODELS)
export const saveSharedStateModels = (list) => safeWrite(EXTENDED_STORAGE_KEYS.STATE_MODELS, list)

export const getSharedMcpList = () => safeRead(EXTENDED_STORAGE_KEYS.MCP_LIST, DEFAULT_MCP_INTERFACES)
export const saveSharedMcpList = (list) => safeWrite(EXTENDED_STORAGE_KEYS.MCP_LIST, list)

export const getSharedWorkflows = () => safeRead(EXTENDED_STORAGE_KEYS.WORKFLOWS, DEFAULT_WORKFLOWS)
export const saveSharedWorkflows = (list) => safeWrite(EXTENDED_STORAGE_KEYS.WORKFLOWS, list)

export const getSharedSkills = () => safeRead(EXTENDED_STORAGE_KEYS.SKILLS, DEFAULT_SKILLS)
export const saveSharedSkills = (list) => safeWrite(EXTENDED_STORAGE_KEYS.SKILLS, list)

export const getSharedGeofences = () => safeRead(EXTENDED_STORAGE_KEYS.GEOFENCES, DEFAULT_GEOFENCES)
export const saveSharedGeofences = (list) => safeWrite(EXTENDED_STORAGE_KEYS.GEOFENCES, list)

export const getSharedRiskAlerts = () => safeRead(EXTENDED_STORAGE_KEYS.RISK_ALERTS, DEFAULT_RISK_ALERTS)
export const saveSharedRiskAlerts = (list) => safeWrite(EXTENDED_STORAGE_KEYS.RISK_ALERTS, list)
export const pushSharedRiskAlert = (alert) => {
  const list = getSharedRiskAlerts()
  const next = [{ read: false, ...alert }, ...list].slice(0, 60)
  saveSharedRiskAlerts(next)
  return next
}

export const getSharedDailyReports = () => safeRead(EXTENDED_STORAGE_KEYS.DAILY_REPORTS, DEFAULT_DAILY_REPORTS)
export const saveSharedDailyReports = (list) => safeWrite(EXTENDED_STORAGE_KEYS.DAILY_REPORTS, list)

export const getSharedUserProfile = () => safeRead(EXTENDED_STORAGE_KEYS.USER_PROFILE, DEFAULT_USER_PROFILE)
export const saveSharedUserProfile = (profile) => safeWrite(EXTENDED_STORAGE_KEYS.USER_PROFILE, profile)
