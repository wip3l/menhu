<template>
  <div class="kge-shell">
    <!-- 顶部条件过滤与保存方案栏 -->
    <div class="kge-filter-bar">
      <select v-model="selectedObjectType" class="kge-select">
        <option v-for="t in OBJECT_OPTIONS" :key="t" :value="t">{{ t }}</option>
      </select>
      <input v-model.trim="keyword" class="kge-input" placeholder="输入关键词或点击右侧添加属性条件..." />
      <button type="button" class="kge-btn" @click="addFilterRule">+ 添加过滤条件</button>
      <button type="button" class="kge-btn" @click="saveQueryScheme">保存检索方案</button>

      <div class="kge-mode-switch">
        <button type="button" :class="{ active: innerTab === 'result' }" @click="innerTab = 'result'">结果 ({{ filteredRows.length }})</button>
        <button type="button" :class="{ active: innerTab === 'explore' }" @click="innerTab = 'explore'">探索统计</button>
        <button type="button" :class="{ active: innerTab === 'graph' }" @click="innerTab = 'graph'">图谱视图</button>
      </div>
    </div>

    <!-- 动态属性过滤条件条 -->
    <div v-if="filterRules.length" class="kge-rules-bar">
      <div v-for="(r, idx) in filterRules" :key="idx" class="kge-rule-chip">
        <select v-model="r.field">
          <option value="country">国家地区</option>
          <option value="category">平台类型</option>
          <option value="radar">主力雷达</option>
          <option value="threat">威胁等级</option>
        </select>
        <span>包含</span>
        <input v-model.trim="r.value" placeholder="如：摩洛哥 / 战斗机 / APG" />
        <button type="button" @click="filterRules.splice(idx, 1)">×</button>
      </div>
      <button type="button" class="kge-link-btn" @click="filterRules = []">清空条件</button>
    </div>

    <!-- 主体区 -->
    <div class="kge-body">
      <!-- Tab 1: 结果列表 + 右侧 6 维选中项预览 -->
      <template v-if="innerTab === 'result'">
        <div class="kge-table-area">
          <div class="kge-batch-bar">
            <span>已选中 <strong>{{ selectedIds.length }}</strong> 项</span>
            <select v-model="openInAction" class="kge-mini-select" @change="runOpenIn">
              <option value="">打开于 ▾</option>
              <option value="ontology">知识体系 · 对象本体详情</option>
              <option value="graph">图谱视图 · 关系展开</option>
              <option value="situation">分析决策 · 态势研判</option>
            </select>
            <span v-if="savedSchemes.length" class="kge-scheme-pills">
              已保存方案：
              <button v-for="s in savedSchemes" :key="s.name" type="button" @click="applyScheme(s)">{{ s.name }}</button>
            </span>
          </div>

          <div class="kge-table-wrap">
            <table class="kge-table">
              <thead>
                <tr>
                  <th style="width: 34px"><input type="checkbox" :checked="allSelected" @change="toggleAll" /></th>
                  <th>平台/实体名称</th>
                  <th>VID 主键</th>
                  <th>对象分类</th>
                  <th>国家地区</th>
                  <th>翼展 / 载荷</th>
                  <th>最大时速 / 频段</th>
                  <th>活动半径</th>
                  <th>威胁等级</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in filteredRows"
                  :key="row.id"
                  :class="{ active: previewItem?.id === row.id }"
                  @click="previewItem = row"
                >
                  <td @click.stop><input type="checkbox" :value="row.id" v-model="selectedIds" /></td>
                  <td><strong>{{ row.name }}</strong></td>
                  <td><code>{{ row.id }}</code></td>
                  <td>{{ row.category }}</td>
                  <td>{{ row.country }}</td>
                  <td>{{ row.radar }}</td>
                  <td>{{ row.speedOrBand }}</td>
                  <td>{{ row.radius }}</td>
                  <td><span class="kge-pill" :class="row.threat === '高' ? 'high' : 'mid'">{{ row.threat }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 右侧 6 维选中项预览抽屉（标签/属性/状态/关系/事件/影像） -->
        <aside v-if="previewItem" class="kge-preview">
          <header class="kge-preview-head">
            <div>
              <strong>{{ previewItem.name }}</strong>
              <small>{{ previewItem.id }} · {{ previewItem.category }}</small>
            </div>
            <button type="button" @click="previewItem = null">×</button>
          </header>

          <div class="kge-dim-tabs">
            <button v-for="d in DIMS" :key="d.key" type="button" :class="{ active: previewDim === d.key }" @click="previewDim = d.key">
              {{ d.label }}
            </button>
          </div>

          <div class="kge-dim-body">
            <!-- 1. 标签 -->
            <template v-if="previewDim === 'tags'">
              <div class="kge-add-row">
                <input v-model.trim="newTagText" placeholder="新增实体标签..." @keyup.enter="addTagToPreview" />
                <button type="button" @click="addTagToPreview">+ 添加</button>
              </div>
              <div class="kge-tags">
                <span v-for="tg in previewItem.tags" :key="tg" class="kge-tag">
                  {{ tg }} <button type="button" @click="previewItem.tags = previewItem.tags.filter((x) => x !== tg)">×</button>
                </span>
              </div>
            </template>

            <!-- 2. 属性 -->
            <template v-else-if="previewDim === 'props'">
              <dl class="kge-dl">
                <div v-for="(val, k) in previewItem.props" :key="k">
                  <dt>{{ k }}</dt>
                  <dd>{{ val }}</dd>
                </div>
              </dl>
            </template>

            <!-- 3. 状态 -->
            <template v-else-if="previewDim === 'states'">
              <div v-for="st in previewItem.states" :key="st.name" class="kge-mini-card">
                <strong>{{ st.name }}</strong>
                <span>{{ st.value }}</span>
                <small>更新时间：{{ st.time }}</small>
              </div>
            </template>

            <!-- 4. 关系 -->
            <template v-else-if="previewDim === 'relations'">
              <div class="kge-add-row">
                <input v-model.trim="newRelTarget" placeholder="添加关联目标（如：联合演练区域1）" />
                <button type="button" @click="addRelationToPreview">+ 添加</button>
              </div>
              <div v-for="rel in previewItem.relations" :key="rel.rel + rel.target" class="kge-mini-card">
                <strong>{{ previewItem.name }} --({{ rel.rel }})--&gt; {{ rel.target }}</strong>
                <small>置信度：{{ rel.conf }}</small>
              </div>
            </template>

            <!-- 5. 事件 -->
            <template v-else-if="previewDim === 'events'">
              <div v-for="ev in previewItem.events" :key="ev.title" class="kge-mini-card">
                <strong>{{ ev.title }}</strong>
                <small>{{ ev.time }} · {{ ev.note }}</small>
              </div>
            </template>

            <!-- 6. 影像 -->
            <template v-else-if="previewDim === 'media'">
              <div class="kge-media-filters">
                <button v-for="mc in ['全部', '图片', '视频', '音频', '文档']" :key="mc" type="button" :class="{ active: mediaCat === mc }" @click="mediaCat = mc">
                  {{ mc }}
                </button>
                <button type="button" class="add" @click="addMediaToPreview">+ 添加</button>
              </div>
              <div v-for="m in filteredPreviewMedia" :key="m.name" class="kge-mini-card">
                <strong>[{{ m.type }}] {{ m.name }}</strong>
                <small>{{ m.desc }}</small>
              </div>
            </template>
          </div>
        </aside>
      </template>

      <!-- Tab 2: 探索（多维属性分布 ECharts 统计 + 右侧快捷结果列表） -->
      <template v-else-if="innerTab === 'explore'">
        <div class="kge-explore-grid">
          <div class="kge-chart-card">
            <h4>国家/地区分布占比（当前 {{ filteredRows.length }} 条结果）</h4>
            <InlineEChart :option="countryPieOption" height="270px" />
          </div>
          <div class="kge-chart-card">
            <h4>对象类别与威胁评级统计</h4>
            <InlineEChart :option="categoryBarOption" height="270px" />
          </div>
          <div class="kge-chart-card full">
            <h4>关键装备与载荷频次分布</h4>
            <InlineEChart :option="radarBarOption" height="240px" />
          </div>
        </div>
        <aside class="kge-explore-side">
          <h4>结果速览 ({{ filteredRows.length }})</h4>
          <div v-for="row in filteredRows" :key="row.id" class="kge-mini-card clickable" @click="previewItem = row; innerTab = 'result'">
            <strong>{{ row.name }}</strong>
            <small>{{ row.country }} · {{ row.category }} · 威胁{{ row.threat }}</small>
          </div>
        </aside>
      </template>

      <!-- Tab 3: 交互式知识图谱画布 -->
      <template v-else>
        <div class="kge-graph-canvas">
          <InlineEChart :option="graphChartOption" height="100%" />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import InlineEChart from './InlineEChart.vue'
import { ONTOLOGY_OBJECT_TYPES, ONTOLOGY_RELATION_TYPES } from '../shared/ew-ontology-store.js'

const props = defineProps({
  initialTab: { type: String, default: 'result' },
})

const innerTab = ref(props.initialTab)
const selectedObjectType = ref('全部对象')
const keyword = ref('')
const filterRules = ref([])
const selectedIds = ref([])
const openInAction = ref('')
const savedSchemes = ref([{ name: '摩洛哥高危战机方案', keyword: '摩洛哥', rules: [{ field: 'threat', value: '高' }] }])
const previewDim = ref('props')
const newTagText = ref('')
const newRelTarget = ref('')
const mediaCat = ref('全部')

const OBJECT_OPTIONS = ['全部对象', '飞机装备', '电子目标', '雷达装备', '机场', '通信网']
const DIMS = [
  { key: 'tags', label: '标签' },
  { key: 'props', label: '属性' },
  { key: 'states', label: '状态' },
  { key: 'relations', label: '关系' },
  { key: 'events', label: '事件' },
  { key: 'media', label: '影像' },
]

const entities = ref([
  {
    id: 'VID-PL-001',
    type: '飞机装备',
    name: 'F-16V Block 70/72 战斗机',
    category: '多用途战斗机',
    country: '摩洛哥',
    radar: 'AN/APG-83 SABR',
    speedOrBand: '2120 km/h · X波段',
    radius: '1360 km',
    threat: '高',
    tags: ['重点关注', '四代半主力', 'Link-16'],
    props: { 平台型号: 'F-16V Block 70/72', 翼展: '9.96 m', 机长: '15.06 m', 机高: '4.88 m', 最大时速: '2120 km/h', 实用升限: '15240 m', 活动半径: '1360 km', 主力雷达: 'AN/APG-83' },
    states: [
      { name: '目标轨迹状态', value: '乌季达当面高速抵近 (860 km/h)', time: '2026-11-30 09:18' },
      { name: '雷达工作模式', value: 'X 波段火控照射 (9420 MHz)', time: '2026-11-30 09:18' },
    ],
    relations: [
      { rel: '部署于', target: '本格里尔空军基地 (GMFM)', conf: '0.96' },
      { rel: '搭载', target: 'AN/APG-83 有源相控阵雷达', conf: '0.98' },
      { rel: '触发告警', target: '联合演练区域1', conf: '0.93' },
    ],
    events: [
      { title: '切入联合演练区域1高风险告警', time: '2026-11-30 09:18', note: '距特莱姆森防空阵地 64km，风险分 87.0' },
      { title: '“非洲狮2026”防空压制实兵演习', time: '2026-06-12', note: '从本格里尔密集起飞 14 架次' },
    ],
    media: [
      { type: '图片', name: 'F16V_Block70_机载载荷布局.jpg', desc: '高清平台外挂与雷达罩标注图' },
      { type: '文档', name: '摩洛哥皇家空军装备谱系白皮书.docx', desc: '开源技术核验章节 P.14-22' },
    ],
  },
  {
    id: 'VID-PL-002',
    type: '飞机装备',
    name: '幻影 F1CH 战斗机',
    category: '截击/强击机',
    country: '摩洛哥',
    radar: 'AN/APG-66 改进型',
    speedOrBand: '2338 km/h · X波段',
    radius: '950 km',
    threat: '中',
    tags: ['ASTRAC升级', '低空突防'],
    props: { 平台型号: '幻影 F1CH', 翼展: '8.40 m', 机长: '15.30 m', 机高: '4.50 m', 最大时速: '2338 km/h', 实用升限: '18000 m', 活动半径: '950 km', 驻防基地: '西迪苏利曼基地' },
    states: [{ name: '雷达工作模式', value: '常规脉冲搜索', time: '2026-11-29 11:20' }],
    relations: [{ rel: '部署于', target: '西迪苏利曼空军基地', conf: '0.94' }],
    events: [{ title: '东部空域低空高速巡航训练', time: '2026-11-29 10:40', note: '符合历史周四演训基线' }],
    media: [{ type: '图片', name: 'Mirage_F1CH_三视图.webp', desc: '法系升级型气动外形图谱' }],
  },
  {
    id: 'VID-EL-003',
    type: '电子目标',
    name: '20F-ECM 电子干扰机',
    category: '电子战飞机',
    country: '摩洛哥',
    radar: 'AN/ALR-46(V)3 宽带吊舱',
    speedOrBand: '2800~10800 MHz',
    radius: '1850 km',
    threat: '高',
    tags: ['电子压制', '高价值特种机'],
    props: { 平台型号: '20F-ECM', 载荷体制: 'S/C/X 宽带干扰吊舱', 巡航时速: '740 km/h', 实用升限: '12800 m', 母港: '拉巴特-萨莱基地' },
    states: [{ name: '雷达工作模式', value: '大功率宽带压制辐射', time: '2026-11-30 09:05' }],
    relations: [{ rel: '触发告警', target: '摩洛哥境内疑似电子干扰', conf: '0.95' }],
    events: [{ title: '菲吉格当面宽带压制试探', time: '2026-11-30 09:05', note: '信号主瓣直指我方贝沙尔防空雷达站' }],
    media: [{ type: '音频', name: 'UHF战术语音截获片段_0421.wav', desc: '电子战协同指挥通联样本' }],
  },
  {
    id: 'VID-EL-004',
    type: '电子目标',
    name: '湾流 G550 CAEW 预警机',
    category: '空中预警机',
    country: '摩洛哥',
    radar: 'L/S 宽带相控阵预警',
    speedOrBand: '1200~3400 MHz',
    radius: '4200 km',
    threat: '高',
    tags: ['体系指挥', '高空长航时'],
    props: { 平台型号: 'G550 CAEW', 探测覆盖: '450 km', 巡航高度: '12500 m', 主链: 'Link-16 MIDS-JTRS' },
    states: [{ name: '网络活动状态', value: 'Link-16 主控站在线（12 成员）', time: '2026-11-30 09:15' }],
    relations: [{ rel: '主控组网', target: '东部边境 Link-16 协同网', conf: '0.97' }],
    events: [{ title: '高空跑道形盘旋指挥引导', time: '2026-11-30 08:50', note: '为前沿 F-16V 编队提供广域态势' }],
    media: [{ type: '视频', name: 'Link16_MIDS跳频谱图录屏.mp4', desc: '宽带跳频时频瀑布图' }],
  },
  {
    id: 'VID-AP-005',
    type: '机场',
    name: '本格里尔空军基地 (GMFM)',
    category: '主作战空军基地',
    country: '摩洛哥',
    radar: '塔台与地面三坐标警戒',
    speedOrBand: '跑道 4184m × 45m',
    radius: '100 km 辐射圈',
    threat: '高',
    tags: ['F-16大本营', '第6空军基地'],
    props: { ICAO代码: 'GMFM', 经度: '-7.91', 纬度: '32.13', 驻场兵力: '第6战斗机联队（F-16V/CJ）', 日均起降: '24 架次' },
    states: [{ name: '飞机起降状态', value: '早间高频起降潮汐（08:00-10:00）', time: '2026-11-30 09:00' }],
    relations: [{ rel: '覆盖', target: '本格里尔进近空域', conf: '1.00' }],
    events: [{ title: '早间编队集中起飞', time: '2026-11-30 08:12', note: '连续升空 4 架 F-16V' }],
    media: [{ type: '图片', name: '本格里尔空军基地高清卫片.webp', desc: '多模态停机坪目标检测底图' }],
  },
  {
    id: 'VID-CN-006',
    type: '通信网',
    name: '东部边境 Link-16 协同网',
    category: '战术数据链网',
    country: '摩洛哥',
    radar: 'MIDS-JTRS 跳频网',
    speedOrBand: '960~1215 MHz',
    radius: '420 km 覆盖',
    threat: '高',
    tags: ['星型主控', '抗干扰跳频'],
    props: { 网络编号: 'CN-MAR-L16-01', 成员节点数: '14 个', 主控台站: 'G550 预警机', 调制体制: 'TDMA 跳频扩频' },
    states: [{ name: '网络活动状态', value: '高密度通联（42 次/h）', time: '2026-11-30 09:16' }],
    relations: [{ rel: '包含节点', target: 'F-16V Block 70/72 战斗机', conf: '0.94' }],
    events: [{ title: '演训时段话务激增 38%', time: '2026-11-30 09:02', note: '伴随边境战机前出' }],
    media: [{ type: '文档', name: '通信网逻辑拓扑导出样例.json', desc: '物理与逻辑拓扑邻接表' }],
  },
])

const previewItem = ref(entities.value[0])

const filteredRows = computed(() =>
  entities.value.filter((row) => {
    const matchType = selectedObjectType.value === '全部对象' || row.type === selectedObjectType.value
    const kw = keyword.value.toLowerCase()
    const matchKw =
      !kw ||
      row.name.toLowerCase().includes(kw) ||
      row.country.toLowerCase().includes(kw) ||
      row.category.toLowerCase().includes(kw) ||
      row.radar.toLowerCase().includes(kw)
    const matchRules = filterRules.value.every((r) => {
      if (!r.value) return true
      const v = r.value.toLowerCase()
      return String(row[r.field] || '').toLowerCase().includes(v)
    })
    return matchType && matchKw && matchRules
  })
)

const allSelected = computed(() => filteredRows.value.length > 0 && selectedIds.value.length === filteredRows.value.length)
function toggleAll(ev) {
  selectedIds.value = ev.target.checked ? filteredRows.value.map((r) => r.id) : []
}

function addFilterRule() {
  filterRules.value.push({ field: 'country', value: '' })
}

function saveQueryScheme() {
  const name = window.prompt('请输入保存的检索方案名称', `方案_${selectedObjectType.value}`)
  if (!name?.trim()) return
  savedSchemes.value.unshift({ name: name.trim(), keyword: keyword.value, rules: JSON.parse(JSON.stringify(filterRules.value)) })
}

function applyScheme(s) {
  keyword.value = s.keyword || ''
  filterRules.value = JSON.parse(JSON.stringify(s.rules || []))
}

function runOpenIn() {
  if (openInAction.value === 'ontology') window.location.href = './ontology/#/object-types'
  else if (openInAction.value === 'situation') window.location.href = './situation/'
  else if (openInAction.value === 'graph') innerTab.value = 'graph'
  openInAction.value = ''
}

function addTagToPreview() {
  if (!previewItem.value || !newTagText.value) return
  if (!previewItem.value.tags.includes(newTagText.value)) previewItem.value.tags.push(newTagText.value)
  newTagText.value = ''
}

function addRelationToPreview() {
  if (!previewItem.value || !newRelTarget.value) return
  previewItem.value.relations.unshift({ rel: '人工关联', target: newRelTarget.value, conf: '1.00' })
  newRelTarget.value = ''
}

const filteredPreviewMedia = computed(() => {
  if (!previewItem.value) return []
  return previewItem.value.media.filter((m) => mediaCat.value === '全部' || m.type === mediaCat.value)
})

function addMediaToPreview() {
  if (!previewItem.value) return
  const name = window.prompt('请输入关联影像/文档名称', '新增侦察卫片_20261130.jpg')
  if (!name?.trim()) return
  previewItem.value.media.unshift({ type: mediaCat.value === '全部' ? '图片' : mediaCat.value, name: name.trim(), desc: '分析师手动补充关联影像资料' })
}

// Explore ECharts options
const countryPieOption = computed(() => {
  const map = {}
  filteredRows.value.forEach((r) => { map[r.country] = (map[r.country] || 0) + 1 })
  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, textStyle: { color: '#9ec5ea', fontSize: 11 } },
    series: [{ type: 'pie', radius: ['42%', '68%'], label: { color: '#e4f2ff' }, data: Object.entries(map).map(([name, value]) => ({ name, value })) }],
  }
})

const categoryBarOption = computed(() => {
  const map = {}
  filteredRows.value.forEach((r) => { map[r.type] = (map[r.type] || 0) + 1 })
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 80, right: 20, top: 16, bottom: 24 },
    xAxis: { type: 'value', axisLabel: { color: '#9bb4cc' }, splitLine: { lineStyle: { color: '#172940' } } },
    yAxis: { type: 'category', data: Object.keys(map), axisLabel: { color: '#cfe4f9' } },
    series: [{ type: 'bar', barWidth: 16, data: Object.values(map), itemStyle: { color: '#64b8ff', borderRadius: [0, 4, 4, 0] } }],
  }
})

const radarBarOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 140, right: 24, top: 14, bottom: 24 },
  xAxis: { type: 'value', axisLabel: { color: '#9bb4cc' }, splitLine: { lineStyle: { color: '#172940' } } },
  yAxis: { type: 'category', data: filteredRows.value.map((r) => r.name), axisLabel: { color: '#cfe4f9', fontSize: 11 } },
  series: [{ type: 'bar', barWidth: 14, data: filteredRows.value.map((r) => (r.threat === '高' ? 92 : 64)), itemStyle: { color: '#2bd4a7', borderRadius: [0, 4, 4, 0] } }],
}))

// Graph View option (all top ontology object types + semantic edges)
const graphChartOption = computed(() => {
  const topTypes = ONTOLOGY_OBJECT_TYPES.slice(0, 18)
  const names = new Set(topTypes.map((t) => t.name))
  const links = ONTOLOGY_RELATION_TYPES.filter((r) => names.has(r.source) && names.has(r.target)).map((r) => ({
    source: r.source,
    target: r.target,
    value: r.name,
  }))
  const palette = { 信号与目标: '#ff6477', 装备与设施: '#64b8ff', 空间与轨迹: '#2bd4a7', 事件与组织: '#f5b841', 文档与媒体: '#a78bfa' }
  return {
    tooltip: { formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} --(${p.data.value})--> ${p.data.target}` : `${p.data.name}（实例 ${p.data.count}）`) },
    series: [
      {
        type: 'graph',
        layout: 'force',
        roam: true,
        draggable: true,
        label: { show: true, position: 'right', color: '#eaf4ff', fontSize: 11.5 },
        edgeLabel: { show: true, formatter: '{c}', color: '#7fa8cf', fontSize: 10 },
        force: { repulsion: 320, edgeLength: 115 },
        data: topTypes.map((t) => ({
          name: t.name,
          count: t.count,
          symbolSize: Math.max(22, Math.min(44, 18 + Math.log2(t.count + 1) * 3.5)),
          itemStyle: { color: palette[t.group] || '#64b8ff' },
        })),
        links,
        lineStyle: { color: '#3b6896', width: 1.5, curveness: 0.14 },
      },
    ],
  }
})
</script>

<style scoped>
.kge-shell {
  display: flex;
  flex-direction: column;
  height: calc(100dvh - 44px);
  background: #0a1424;
  color: #e4eef9;
  padding: 12px 16px;
  gap: 10px;
}
.kge-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #101f33;
  border: 1px solid #1e3550;
}
.kge-select,
.kge-input,
.kge-mini-select {
  padding: 6px 10px;
  border-radius: 5px;
  border: 1px solid #294666;
  background: #0a1626;
  color: #eaf4ff;
  font-size: 12.5px;
}
.kge-input {
  flex: 1;
  min-width: 200px;
}
.kge-btn {
  padding: 6px 11px;
  border-radius: 5px;
  border: 1px solid #2b4a6e;
  background: #0e2038;
  color: #cfe4f9;
  font-size: 12px;
  cursor: pointer;
}
.kge-btn:hover {
  border-color: #64b8ff;
  color: #64b8ff;
}
.kge-mode-switch {
  margin-left: auto;
  display: flex;
  gap: 5px;
}
.kge-mode-switch button {
  padding: 6px 12px;
  border-radius: 5px;
  border: 1px solid #264160;
  background: #0a1626;
  color: #a9c2dc;
  font-size: 12px;
  cursor: pointer;
}
.kge-mode-switch button.active {
  background: #64b8ff;
  border-color: #64b8ff;
  color: #061424;
  font-weight: 700;
}
.kge-rules-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: #0d1b2e;
  border: 1px solid #1c334f;
}
.kge-rule-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 5px;
  background: #132842;
  font-size: 12px;
}
.kge-rule-chip select,
.kge-rule-chip input {
  padding: 3px 6px;
  border-radius: 4px;
  border: 1px solid #2a4769;
  background: #091525;
  color: #eaf4ff;
  font-size: 11.5px;
}
.kge-rule-chip button,
.kge-link-btn {
  background: none;
  border: none;
  color: #7cc5ff;
  cursor: pointer;
  font-size: 12px;
}
.kge-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
}
.kge-table-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kge-batch-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: #9ab5d1;
}
.kge-scheme-pills button {
  margin-left: 6px;
  padding: 2px 8px;
  border-radius: 99px;
  border: 1px solid #2b4a6e;
  background: #10233b;
  color: #8ccaff;
  font-size: 11px;
  cursor: pointer;
}
.kge-table-wrap {
  flex: 1;
  overflow: auto;
  border: 1px solid #1e3550;
  border-radius: 8px;
  background: #0d1a2c;
}
.kge-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.kge-table th,
.kge-table td {
  padding: 10px 11px;
  border-bottom: 1px solid #1a2f4a;
  text-align: left;
}
.kge-table th {
  background: #10233a;
  color: #9ec5ea;
  position: sticky;
  top: 0;
}
.kge-table tbody tr {
  cursor: pointer;
}
.kge-table tbody tr:hover,
.kge-table tbody tr.active {
  background: #142c47;
}
.kge-pill {
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
}
.kge-pill.high {
  background: rgba(243, 47, 96, 0.2);
  color: #ff8596;
}
.kge-pill.mid {
  background: rgba(230, 176, 29, 0.2);
  color: #ffd56b;
}

.kge-preview {
  width: 350px;
  flex-shrink: 0;
  background: #101f33;
  border: 1px solid #243f5f;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.kge-preview-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 12px 14px;
  border-bottom: 1px solid #1d334f;
}
.kge-preview-head strong {
  display: block;
  font-size: 14px;
}
.kge-preview-head small {
  font-size: 11px;
  color: #84a0bc;
}
.kge-preview-head button {
  background: none;
  border: none;
  color: #9bb4cc;
  font-size: 18px;
  cursor: pointer;
}
.kge-dim-tabs {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  border-bottom: 1px solid #1d334f;
}
.kge-dim-tabs button {
  padding: 8px 4px;
  border: none;
  background: #0c1829;
  color: #9bb4cc;
  font-size: 11.5px;
  cursor: pointer;
}
.kge-dim-tabs button.active {
  background: rgba(100, 184, 255, 0.16);
  color: #64b8ff;
  font-weight: 700;
}
.kge-dim-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kge-add-row {
  display: flex;
  gap: 6px;
}
.kge-add-row input {
  flex: 1;
  padding: 6px 8px;
  border-radius: 5px;
  border: 1px solid #294666;
  background: #091525;
  color: #eaf4ff;
  font-size: 12px;
}
.kge-add-row button {
  padding: 6px 10px;
  border-radius: 5px;
  border: none;
  background: #64b8ff;
  color: #061424;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.kge-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.kge-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 99px;
  background: #142a44;
  border: 1px solid #2a4a6e;
  font-size: 12px;
}
.kge-tag button {
  background: none;
  border: none;
  color: #9ab5d1;
  cursor: pointer;
}
.kge-dl {
  margin: 0;
}
.kge-dl > div {
  display: grid;
  grid-template-columns: 92px 1fr;
  padding: 6px 0;
  border-bottom: 1px solid #1b314a;
  font-size: 12px;
}
.kge-dl dt {
  color: #85a0bb;
}
.kge-dl dd {
  margin: 0;
  color: #eaf4ff;
}
.kge-mini-card {
  padding: 9px 10px;
  border-radius: 6px;
  background: #0b1728;
  border: 1px solid #1d3450;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
}
.kge-mini-card.clickable {
  cursor: pointer;
}
.kge-mini-card.clickable:hover {
  border-color: #64b8ff;
}
.kge-mini-card small {
  color: #84a0bc;
  font-size: 11px;
}
.kge-media-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.kge-media-filters button {
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid #274464;
  background: #0b1728;
  color: #b7d0e8;
  font-size: 11px;
  cursor: pointer;
}
.kge-media-filters button.active {
  background: rgba(100, 184, 255, 0.2);
  border-color: #64b8ff;
  color: #64b8ff;
}
.kge-media-filters button.add {
  margin-left: auto;
  background: #64b8ff;
  color: #061424;
  font-weight: 700;
}

.kge-explore-grid {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  overflow-y: auto;
}
.kge-chart-card {
  background: #101f33;
  border: 1px solid #1e3550;
  border-radius: 8px;
  padding: 12px 14px;
}
.kge-chart-card.full {
  grid-column: 1 / -1;
}
.kge-chart-card h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: #9ec5ea;
}
.kge-explore-side {
  width: 265px;
  flex-shrink: 0;
  background: #101f33;
  border: 1px solid #1e3550;
  border-radius: 8px;
  padding: 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.kge-explore-side h4 {
  margin: 0 0 4px;
  font-size: 13px;
  color: #8ccaff;
}
.kge-graph-canvas {
  flex: 1;
  background: #081322;
  border: 1px solid #1e3550;
  border-radius: 8px;
  padding: 10px;
}
</style>
