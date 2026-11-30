<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  mdiAccessPoint, mdiArrowLeft, mdiBookOpenPageVariantOutline, mdiBroadcast, mdiChevronRight, mdiClose,
  mdiDatabaseOutline, mdiFileDocumentMultipleOutline, mdiFileDocumentOutline, mdiGraphOutline, mdiHistory,
  mdiLinkVariant, mdiMagnify, mdiNavigationVariantOutline, mdiRadar, mdiShieldCheckOutline, mdiAccountGroup,
  mdiSitemapOutline,
} from '@mdi/js'
import IconGlyph from '../components/IconGlyph.vue'
import {
  documents, knowledgeSources, knowledgeStats, objectTypeGroups, objectTypes, objects, relationTypes, relations,
} from '../domain-data'

const emit = defineEmits(['back'])

const icons = {
  radar: mdiRadar,
  broadcast: mdiBroadcast,
  accessPoint: mdiAccessPoint,
  shield: mdiShieldCheckOutline,
  navigation: mdiNavigationVariantOutline,
  unit: mdiAccountGroup,
  doc: mdiFileDocumentMultipleOutline,
}

const demoParams = new URLSearchParams(window.location.search)
const view = ref(['objects', 'relations', 'documents'].includes(demoParams.get('view')) ? demoParams.get('view') : 'overview')
const keyword = ref('')
const activeType = ref('')
const sourceFilter = ref('')
const selectedId = ref(objects.some(o => o.id === demoParams.get('object')) ? demoParams.get('object') : '')
const detailTab = ref(['relations', 'evidence', 'timeline'].includes(demoParams.get('tab')) ? demoParams.get('tab') : 'attrs')
const sortKey = ref('conf')
const searchInput = ref(null)

const typeMap = computed(() => Object.fromEntries(objectTypes.map(t => [t.id, t])))
const relMap = computed(() => Object.fromEntries(relationTypes.map(r => [r.id, r])))
const objectMap = computed(() => Object.fromEntries(objects.map(o => [o.id, o])))

const selected = computed(() => objects.find(o => o.id === selectedId.value) ?? null)
const selectedType = computed(() => (selected.value ? typeMap.value[selected.value.type] : null))

const format = n => Number(n).toLocaleString('en-US')
const pad = n => String(n).padStart(2, '0')

const sideViews = computed(() => [
  { id: 'overview', name: '对象探索', count: pad(knowledgeStats.types) + ' 类' },
  { id: 'relations', name: '关系网络', count: pad(relationTypes.length) + ' 类' },
  { id: 'documents', name: '知识条目', count: format(knowledgeStats.documents) },
])

const degreeOf = id => relations.filter(r => r.from === id || r.to === id).length

function matchKeyword(o) {
  const key = keyword.value.trim().toLowerCase()
  if (!key) return true
  return [o.name, o.code, o.summary, ...(o.aliases || [])].join(' ').toLowerCase().includes(key)
    || o.attrs.some(a => `${a.k}${a.v}`.toLowerCase().includes(key))
}

const visibleObjects = computed(() => {
  const list = objects.filter(o =>
    (!activeType.value || o.type === activeType.value)
    && (!sourceFilter.value || o.source === sourceFilter.value)
    && matchKeyword(o))
  const sorted = [...list]
  if (sortKey.value === 'conf') sorted.sort((a, b) => b.conf - a.conf)
  else if (sortKey.value === 'updated') sorted.sort((a, b) => b.updated.localeCompare(a.updated))
  else sorted.sort((a, b) => degreeOf(b.id) - degreeOf(a.id))
  return sorted
})

const recentObjects = computed(() => [...objects].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 5))

const maxRelation = computed(() => Math.max(...relationTypes.map(r => r.count)))
const relationRows = computed(() => [...relations]
  .sort((a, b) => b.conf - a.conf)
  .slice(0, 10)
  .map(r => ({
    ...r,
    fromName: objectMap.value[r.from]?.name ?? r.from,
    toName: objectMap.value[r.to]?.name ?? r.to,
    typeName: relMap.value[r.type]?.name ?? r.type,
    color: relMap.value[r.type]?.color ?? '#8fa6bd',
  })))

const objectRelations = computed(() => {
  const id = selectedId.value
  if (!id) return []
  return relations
    .filter(r => r.from === id || r.to === id)
    .map(r => {
      const outbound = r.from === id
      const other = objectMap.value[outbound ? r.to : r.from]
      const type = relMap.value[r.type]
      if (!other || !type) return null
      return {
        ...r,
        other,
        color: type.color,
        label: outbound ? type.name : type.reverse,
        direction: outbound ? 'out' : 'in',
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.conf - a.conf)
})

const graphNodes = computed(() => {
  const list = objectRelations.value.slice(0, 6)
  const count = list.length || 1
  return list.map((rel, i) => {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2
    return {
      ...rel,
      x: Math.round(170 + Math.cos(angle) * 104),
      y: Math.round(122 + Math.sin(angle) * 76),
    }
  })
})

const evidenceDocs = computed(() => {
  if (!selected.value) return []
  const id = selected.value.id
  const cited = relations.filter(r => (r.from === id || r.to === id) && r.evidence?.startsWith('DOC-'))
  const citedIds = cited.map(r => r.evidence)
  return documents.filter(d => d.objects.includes(id) || citedIds.includes(d.id))
})

const timeline = computed(() => {
  if (!selected.value) return []
  if (selected.value.timeline) return selected.value.timeline
  return [
    { date: selected.value.updated, text: `由 ${selected.value.source} 库同步最新一次记录，未发现属性冲突。` },
    { date: '2026-08-30', text: '完成属性补全与同型对象校验。' },
  ]
})

function resetFilters() {
  activeType.value = ''
  sourceFilter.value = ''
  keyword.value = ''
}

function switchView(next) {
  view.value = next
  if (next !== 'objects') activeType.value = ''
  if (next === 'documents' || next === 'relations') selectedId.value = ''
}

function openType(id) {
  activeType.value = id
  sourceFilter.value = ''
  keyword.value = ''
  view.value = 'objects'
}

function openSearch() {
  view.value = 'objects'
  activeType.value = ''
}

function selectObject(id) {
  selectedId.value = id
  detailTab.value = 'attrs'
}

function focusInGraph() {
  if (!selected.value) return
  view.value = 'relations'
  detailTab.value = 'relations'
}

function currentTypeLabel() {
  return activeType.value ? typeMap.value[activeType.value].name : '全部类型'
}

function shortCode(code) {
  const parts = String(code).split('-')
  return parts.length > 1 ? parts[parts.length - 1] : code
}

function onKeydown(event) {
  if (event.key === 'Escape') selectedId.value = ''
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
    event.preventDefault()
    searchInput.value?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="dk-page">
    <header class="dk-header">
      <div class="dk-header-left">
        <button class="dk-back" type="button" aria-label="返回门户" @click="emit('back')">
          <IconGlyph :path="mdiArrowLeft" :size="18" />
        </button>
        <div class="dk-brand">
          <img src="../static/image/system-logo.png" alt="" />
          <div><strong>中电安世</strong><small>电子对抗数据情报分析与智能决策平台</small></div>
        </div>
        <nav class="dk-crumb" aria-label="面包屑">
          <span>辅助工具</span>
          <IconGlyph :path="mdiChevronRight" :size="13" />
          <b>领域知识库</b>
        </nav>
      </div>
      <div class="dk-header-right">
        <span class="dk-sync"><i></i>已同步 · {{ knowledgeStats.syncedAt }}</span>
        <label class="dk-search">
          <IconGlyph :path="mdiMagnify" :size="16" />
          <input ref="searchInput" v-model="keyword" type="search" placeholder="检索对象、关系或文献…" @focus="openSearch" />
          <kbd>/</kbd>
        </label>
      </div>
    </header>

    <div class="dk-hero">
      <div class="dk-hero-copy">
        <h1>领域知识库</h1>
        <p>以对象为核心组织领域知识：从对象属性、关联关系一路回溯到原始证据，支撑情报分析与态势研判。</p>
      </div>
      <div class="dk-kpis">
        <div><strong>{{ pad(knowledgeStats.types) }}</strong><small>对象类型</small></div>
        <div><strong>{{ format(knowledgeStats.objects) }}</strong><small>知识对象</small></div>
        <div><strong>{{ format(knowledgeStats.relations) }}</strong><small>关联关系</small></div>
        <div><strong>{{ format(knowledgeStats.documents) }}</strong><small>知识条目</small></div>
      </div>
    </div>

    <div class="dk-body">
      <aside class="dk-side">
        <div class="dk-side-group">
          <h3>知识视图</h3>
          <button
            v-for="item in sideViews" :key="item.id" type="button"
            :class="['dk-side-view', { 'is-active': view === item.id || (view === 'objects' && item.id === 'overview') }]"
            @click="switchView(item.id)"
          >
            <IconGlyph :path="item.id === 'overview' ? mdiBookOpenPageVariantOutline : item.id === 'relations' ? mdiGraphOutline : mdiFileDocumentOutline" :size="16" />
            <span>{{ item.name }}</span><em>{{ item.count }}</em>
          </button>
        </div>

        <div class="dk-side-group">
          <h3>对象类型</h3>
          <template v-for="group in objectTypeGroups" :key="group.name">
            <div class="dk-side-sub">{{ group.name }}</div>
            <button
              v-for="id in group.ids" :key="id" type="button"
              :class="['dk-side-type', { 'is-active': activeType === id && view === 'objects' }]"
              @click="openType(id)"
            >
              <i :style="{ background: typeMap[id].color }"></i>
              <span>{{ typeMap[id].name }}</span>
              <em>{{ format(typeMap[id].count) }}</em>
            </button>
          </template>
        </div>

        <div class="dk-side-group dk-side-sources">
          <h3>数据来源</h3>
          <div v-for="s in knowledgeSources" :key="s.id" class="dk-source">
            <span>{{ s.label }}</span><em>{{ format(s.count) }}</em>
          </div>
        </div>
      </aside>

      <main class="dk-main">
        <!-- 对象探索总览 -->
        <section v-if="view === 'overview'" class="dk-view">
          <div class="dk-view-head">
            <h2>对象类型</h2>
            <span>{{ pad(knowledgeStats.types) }} 类 · {{ format(knowledgeStats.objects) }} 个对象</span>
          </div>

          <div class="dk-type-grid">
            <button v-for="t in objectTypes" :key="t.id" type="button" class="dk-type-card" @click="openType(t.id)">
              <span class="dk-type-icon" :style="{ color: t.color, borderColor: `${t.color}55`, background: `${t.color}12` }">
                <IconGlyph :path="icons[t.icon]" :size="22" />
              </span>
              <div class="dk-type-main">
                <div class="dk-type-title"><strong>{{ t.name }}</strong><em>{{ format(t.count) }}</em></div>
                <p>{{ t.desc }}</p>
                <div class="dk-type-keys"><span v-for="k in t.keys" :key="k">{{ k }}</span></div>
              </div>
              <div class="dk-type-meta">
                <span>{{ format(t.relations) }} 条关系</span>
                <IconGlyph :path="mdiChevronRight" :size="15" />
              </div>
            </button>
          </div>

          <div class="dk-split">
            <section class="dk-panel">
              <header><h3>最近更新</h3><span>近 7 天</span></header>
              <button v-for="o in recentObjects" :key="o.id" type="button" class="dk-recent" @click="selectObject(o.id)">
                <i :style="{ background: typeMap[o.type].color }"></i>
                <div><strong>{{ o.name }}</strong><small>{{ o.code }} · {{ typeMap[o.type].name }}</small></div>
                <em>{{ o.updated.slice(5) }}</em>
              </button>
            </section>

            <section class="dk-panel">
              <header><h3>关系类型分布</h3><span>{{ format(knowledgeStats.relations) }} 条</span></header>
              <div class="dk-bars">
                <div v-for="r in relationTypes" :key="r.id" class="dk-bar-row">
                  <span>{{ r.name }}</span>
                  <div class="dk-bar"><i :style="{ width: `${Math.max((r.count / maxRelation) * 100, 6)}%`, background: r.color }"></i></div>
                  <em>{{ format(r.count) }}</em>
                </div>
              </div>
            </section>
          </div>
        </section>

        <!-- 对象列表 -->
        <section v-else-if="view === 'objects'" class="dk-view">
          <div class="dk-view-head">
            <h2>{{ currentTypeLabel() }}</h2>
            <span>{{ visibleObjects.length }} 个对象<span v-if="keyword"> · 关键词「{{ keyword }}」</span></span>
          </div>

          <div class="dk-toolbar">
            <div class="dk-chips">
              <button type="button" :class="{ 'is-on': !sourceFilter }" @click="sourceFilter = ''">全部来源</button>
              <button v-for="s in knowledgeSources" :key="s.id" type="button" :class="{ 'is-on': sourceFilter === s.id }" @click="sourceFilter = s.id">{{ s.id }}</button>
            </div>
            <div class="dk-toolbar-right">
              <button v-if="activeType || sourceFilter || keyword" type="button" class="dk-reset" @click="resetFilters">清除筛选</button>
              <label class="dk-sort">排序
                <select v-model="sortKey">
                  <option value="conf">置信度</option>
                  <option value="updated">更新时间</option>
                  <option value="degree">关联数量</option>
                </select>
              </label>
            </div>
          </div>

          <div class="dk-table-wrap">
            <table class="dk-table">
              <thead>
                <tr><th>对象</th><th>类型</th><th>关键特征</th><th>关联</th><th>来源</th><th>更新</th><th>置信度</th></tr>
              </thead>
              <tbody>
                <tr v-for="o in visibleObjects" :key="o.id" :class="{ 'is-active': selectedId === o.id }" @click="selectObject(o.id)">
                  <td class="dk-cell-name">
                    <i :style="{ background: typeMap[o.type].color }"></i>
                    <div><strong>{{ o.name }}</strong><small>{{ o.code }}</small></div>
                  </td>
                  <td><span class="dk-tag">{{ typeMap[o.type].name }}</span></td>
                  <td class="dk-cell-attr"><span>{{ o.attrs[0].k }}</span>{{ o.attrs[0].v }}</td>
                  <td class="dk-cell-num">{{ degreeOf(o.id) }}</td>
                  <td class="dk-cell-src">{{ o.source }}</td>
                  <td class="dk-cell-date">{{ o.updated }}</td>
                  <td>
                    <div class="dk-conf"><div><i :style="{ width: `${o.conf * 100}%` }"></i></div><em>{{ o.conf.toFixed(2) }}</em></div>
                  </td>
                </tr>
                <tr v-if="!visibleObjects.length">
                  <td colspan="7" class="dk-empty">没有匹配的对象，试试更换关键词或清除筛选。</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- 关系网络 -->
        <section v-else-if="view === 'relations'" class="dk-view">
          <div class="dk-view-head">
            <h2>关系网络</h2>
            <span>{{ relationTypes.length }} 类关系 · {{ format(knowledgeStats.relations) }} 条实例</span>
          </div>

          <div class="dk-rel-grid">
            <section v-for="r in relationTypes" :key="r.id" class="dk-rel-card">
              <header>
                <i :style="{ background: r.color }"></i>
                <strong>{{ r.name }}</strong>
                <em>{{ format(r.count) }}</em>
              </header>
              <p>{{ r.desc }}</p>
              <small>反向读作「{{ r.reverse }}」</small>
            </section>
          </div>

          <section class="dk-panel dk-panel--table">
            <header><h3>高置信关系实例</h3><span>按置信度排序 · 前 10 条</span></header>
            <div class="dk-rel-rows">
              <button v-for="(r, i) in relationRows" :key="i" type="button" class="dk-rel-row" @click="selectObject(r.from)">
                <span class="dk-rel-from">{{ r.fromName }}</span>
                <span class="dk-rel-arrow" :style="{ color: r.color, borderColor: `${r.color}44` }">{{ r.typeName }}<IconGlyph :path="mdiChevronRight" :size="13" /></span>
                <span class="dk-rel-to">{{ r.toName }}</span>
                <em>{{ r.conf.toFixed(2) }}</em>
              </button>
            </div>
          </section>
        </section>

        <!-- 知识条目 -->
        <section v-else class="dk-view">
          <div class="dk-view-head">
            <h2>知识条目</h2>
            <span>{{ format(knowledgeStats.documents) }} 条 · 已收录分析成果与原始记录</span>
          </div>
          <div class="dk-doc-grid">
            <article v-for="d in documents" :key="d.id" class="dk-doc">
              <header>
                <span class="dk-doc-kind">{{ d.kind }}</span>
                <em>{{ d.date }}</em>
              </header>
              <h3>{{ d.title }}</h3>
              <p>{{ d.summary }}</p>
              <div class="dk-doc-tags">
                <span v-for="t in d.tags" :key="t">{{ t }}</span>
              </div>
              <footer>
                <span>{{ d.source }} · {{ d.pages }} 页 · {{ d.id }}</span>
                <button type="button" @click="selectObject(d.objects[0])">查看关联对象<IconGlyph :path="mdiChevronRight" :size="13" /></button>
              </footer>
            </article>
          </div>
        </section>
      </main>

      <!-- 对象详情 -->
      <aside v-if="selected" class="dk-detail">
        <div class="dk-detail-head">
          <span class="dk-detail-type" :style="{ color: selectedType.color, borderColor: `${selectedType.color}55`, background: `${selectedType.color}14` }">
            {{ selectedType.name }}
          </span>
          <button type="button" class="dk-detail-close" aria-label="关闭详情" @click="selectedId = ''"><IconGlyph :path="mdiClose" :size="16" /></button>
          <h2>{{ selected.name }}</h2>
          <div class="dk-detail-code">{{ selected.code }}<span v-if="selected.aliases.length"> · 别名 {{ selected.aliases.join(' / ') }}</span></div>
          <p class="dk-detail-summary">{{ selected.summary }}</p>
          <div class="dk-detail-meta">
            <div class="dk-detail-conf">
              <div><i :style="{ width: `${selected.conf * 100}%` }"></i></div>
              <span>置信度 {{ selected.conf.toFixed(2) }}</span>
            </div>
            <span class="dk-detail-chip">{{ selected.source }}</span>
            <span class="dk-detail-chip">{{ selected.updated }}</span>
          </div>
        </div>

        <div class="dk-tabs">
          <button v-for="tab in [{ id: 'attrs', label: '属性' }, { id: 'relations', label: `关系 ${objectRelations.length}` }, { id: 'evidence', label: '证据' }, { id: 'timeline', label: '时间线' }]" :key="tab.id" type="button" :class="{ 'is-on': detailTab === tab.id }" @click="detailTab = tab.id">{{ tab.label }}</button>
        </div>

        <div class="dk-detail-body">
          <div v-if="detailTab === 'attrs'" class="dk-attrs">
            <div v-for="a in selected.attrs" :key="a.k" class="dk-attr">
              <span>{{ a.k }}</span>
              <strong>{{ a.v }}</strong>
              <em>{{ a.src }}</em>
            </div>
            <div class="dk-attr-note">
              <IconGlyph :path="mdiDatabaseOutline" :size="14" />
              属性按「来源优先级 + 多源一致度」融合，冲突项保留多值并标记待裁决。
            </div>
          </div>

          <div v-else-if="detailTab === 'relations'" class="dk-rel-pane">
            <svg class="dk-graph" viewBox="0 0 340 244" role="img" aria-label="以当前对象为中心的关系图">
              <circle cx="170" cy="122" r="98" fill="rgba(36,124,255,.07)" />
              <line v-for="n in graphNodes" :key="`l-${n.other.id}`" :x1="170" :y1="122" :x2="n.x" :y2="n.y" :stroke="n.color" stroke-opacity=".5" stroke-width="1" stroke-dasharray="3 3" />
              <circle cx="170" cy="122" r="27" fill="#0a1f33" :stroke="selectedType.color" stroke-width="1.3" />
              <text x="170" y="126" text-anchor="middle" class="dk-graph-center">{{ shortCode(selected.code) }}</text>
              <g v-for="n in graphNodes" :key="n.other.id" class="dk-graph-node" @click="selectObject(n.other.id)">
                <circle :cx="n.x" :cy="n.y" r="16" fill="#08192b" :stroke="n.color" stroke-opacity=".85" />
                <text :x="n.x" :y="n.y + 4" text-anchor="middle" class="dk-graph-label">{{ shortCode(n.other.code) }}</text>
                <text :x="n.x" :y="n.y + 30" text-anchor="middle" class="dk-graph-caption">{{ n.label }}</text>
              </g>
              <text v-if="!graphNodes.length" x="170" y="180" text-anchor="middle" class="dk-graph-caption">暂无关联对象</text>
            </svg>

            <div class="dk-rel-list">
              <button v-for="r in objectRelations" :key="`${r.from}-${r.to}-${r.type}`" type="button" class="dk-rel-item" @click="selectObject(r.other.id)">
                <span class="dk-rel-dir" :class="r.direction">{{ r.direction === 'out' ? '出' : '入' }}</span>
                <div>
                  <strong>{{ r.label }} · {{ r.other.name }}</strong>
                  <small>{{ r.other.code }} · 置信度 {{ r.conf.toFixed(2) }} · 证据 {{ r.evidence }}</small>
                </div>
                <IconGlyph :path="mdiChevronRight" :size="14" />
              </button>
              <p v-if="!objectRelations.length" class="dk-empty">该对象尚无已入库的关联关系。</p>
            </div>
          </div>

          <div v-else-if="detailTab === 'evidence'" class="dk-evidence">
            <button v-for="d in evidenceDocs" :key="d.id" type="button" class="dk-evidence-item" @click="view = 'documents'">
              <span class="dk-doc-kind">{{ d.kind }}</span>
              <strong>{{ d.title }}</strong>
              <small>{{ d.id }} · {{ d.date }} · {{ d.source }} · {{ d.pages }} 页</small>
              <p>{{ d.summary }}</p>
            </button>
            <div class="dk-attr-note">
              <IconGlyph :path="mdiLinkVariant" :size="14" />
              每个属性与关系均可回溯到具体文献或原始记录，支持证据链复核。
            </div>
          </div>

          <div v-else class="dk-timeline">
            <div v-for="(event, i) in timeline" :key="i" class="dk-timeline-item">
              <span class="dk-timeline-date">{{ event.date }}</span>
              <p>{{ event.text }}</p>
            </div>
            <div class="dk-attr-note">
              <IconGlyph :path="mdiHistory" :size="14" />
              变更历史按抽取批次留存，可定位到具体规则与来源版本。
            </div>
          </div>
        </div>

        <div class="dk-detail-foot">
          <button type="button" class="dk-btn-primary" @click="focusInGraph">
            <IconGlyph :path="mdiSitemapOutline" :size="15" />在图谱中展开
          </button>
          <button type="button" class="dk-btn-ghost" @click="selectedId = ''">返回列表</button>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.dk-page {
  --dk-accent: #6fcda9;
  --dk-accent-soft: rgba(111, 205, 169, .12);
  --dk-line: rgba(73, 139, 222, .2);
  --dk-line-strong: rgba(75, 158, 255, .5);
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #03070d url('../static/image/bg1.png') center top / cover no-repeat;
  overflow: hidden;
}
.dk-page::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(3, 7, 13, .86), rgba(3, 7, 13, .95) 42%, rgba(3, 7, 13, .98)),
    linear-gradient(90deg, rgba(3, 7, 13, .9), rgba(3, 7, 13, .62));
}

/* header */
.dk-header {
  position: relative;
  z-index: 3;
  flex: 0 0 62px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 0 26px;
  border-bottom: 1px solid rgba(73, 139, 222, .18);
  background: rgba(3, 9, 16, .74);
  backdrop-filter: blur(12px);
}
.dk-header-left { display: flex; align-items: center; gap: 18px; min-width: 0; }
.dk-back {
  width: 32px; height: 32px; display: grid; place-items: center;
  border: 1px solid var(--dk-line); background: rgba(7, 17, 30, .8); color: #9fbdd9;
  cursor: pointer; transition: border-color .2s ease, color .2s ease;
}
.dk-back:hover { color: #fff; border-color: var(--dk-line-strong); }
.dk-brand { display: flex; align-items: center; gap: 10px; }
.dk-brand img { width: 32px; height: 32px; object-fit: contain; filter: drop-shadow(0 0 6px rgba(31, 145, 255, .28)); }
.dk-brand div { display: flex; flex-direction: column; gap: 1px; }
.dk-brand strong { font-size: 14px; letter-spacing: .02em; }
.dk-brand small { color: #66788c; font-size: 10.5px; }
.dk-crumb { display: flex; align-items: center; gap: 6px; padding-left: 18px; border-left: 1px solid rgba(73, 139, 222, .18); color: #6f8299; font-size: 12.5px; }
.dk-crumb b { color: #d7e7f8; font-weight: 600; }
.dk-header-right { display: flex; align-items: center; gap: 14px; }
.dk-sync { display: flex; align-items: center; gap: 6px; color: #6d8299; font-size: 11.5px; white-space: nowrap; }
.dk-sync i { width: 6px; height: 6px; border-radius: 50%; background: var(--dk-accent); box-shadow: 0 0 7px var(--dk-accent); }
.dk-search {
  width: 292px; height: 34px; display: flex; align-items: center; gap: 8px;
  padding: 0 10px; border: 1px solid var(--dk-line); background: rgba(6, 15, 26, .9); color: #6f8299;
  transition: border-color .2s ease, box-shadow .2s ease;
}
.dk-search:focus-within { border-color: rgba(111, 205, 169, .55); box-shadow: 0 0 0 3px rgba(111, 205, 169, .08); }
.dk-search input { flex: 1; min-width: 0; border: 0; background: none; color: #e4eefb; font-size: 12.5px; outline: none; }
.dk-search input::-webkit-search-cancel-button { display: none; }
.dk-search input::placeholder { color: #5c7085; }
.dk-search kbd { padding: 1px 5px; border: 1px solid rgba(73, 139, 222, .25); color: #5f7287; font: 10px Consolas, monospace; }

/* hero */
.dk-hero {
  position: relative; z-index: 2; flex: 0 0 auto;
  display: flex; align-items: flex-end; justify-content: space-between; gap: 32px;
  padding: 26px 26px 20px;
}
.dk-hero-copy h1 { margin: 0 0 8px; font-size: 27px; font-weight: 600; letter-spacing: .06em; }
.dk-hero-copy h1::before { content: ""; display: inline-block; width: 3px; height: 20px; margin-right: 12px; vertical-align: -3px; background: var(--dk-accent); box-shadow: 0 0 12px rgba(111, 205, 169, .7); }
.dk-hero-copy p { margin: 0; max-width: 720px; color: #8497ab; font-size: 12.5px; line-height: 1.7; }
.dk-kpis { display: flex; align-items: stretch; border: 1px solid var(--dk-line); background: rgba(5, 14, 25, .6); }
.dk-kpis div { min-width: 96px; padding: 11px 16px; border-left: 1px solid rgba(73, 139, 222, .14); }
.dk-kpis div:first-child { border-left: 0; }
.dk-kpis strong { display: block; color: #dcecff; font: 20px/1.2 Consolas, monospace; }
.dk-kpis small { color: #6f8299; font-size: 11px; }

/* layout */
.dk-body {
  position: relative; z-index: 2; flex: 1; min-height: 0;
  display: grid; grid-template-columns: 216px minmax(0, 1fr);
  gap: 0;
}
.dk-body:has(.dk-detail) { grid-template-columns: 216px minmax(0, 1fr) 392px; }
.dk-side {
  padding: 6px 14px 20px 26px; border-right: 1px solid rgba(73, 139, 222, .14);
  overflow-y: auto;
}
.dk-side-group + .dk-side-group { margin-top: 22px; }
.dk-side h3 { margin: 0 0 10px; color: #61758c; font-size: 11px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; }
.dk-side-view, .dk-side-type {
  width: 100%; display: flex; align-items: center; gap: 9px;
  padding: 8px 9px; margin-bottom: 2px; border: 1px solid transparent; background: none;
  color: #9fb0c4; font-size: 12.5px; text-align: left; cursor: pointer;
  transition: background .18s ease, color .18s ease, border-color .18s ease;
}
.dk-side-view:hover, .dk-side-type:hover { background: rgba(16, 42, 72, .42); color: #e2eefb; }
.dk-side-view.is-active { border-color: rgba(111, 205, 169, .38); background: var(--dk-accent-soft); color: #b7f0d8; }
.dk-side-view em, .dk-side-type em { margin-left: auto; color: #5f7287; font: 11px/1 Consolas, monospace; }
.dk-side-view.is-active em { color: #8fe0c1; }
.dk-side-sub { margin: 14px 0 6px; padding-left: 9px; color: #53677d; font-size: 11px; letter-spacing: .06em; }
.dk-side-type i { width: 5px; height: 5px; border-radius: 50%; flex: 0 0 5px; opacity: .8; }
.dk-side-type.is-active { background: rgba(16, 42, 72, .62); color: #fff; box-shadow: inset 2px 0 0 var(--dk-accent); }
.dk-side-type.is-active em { color: #cfe3f6; }
.dk-side-sources { padding-top: 16px; border-top: 1px solid rgba(73, 139, 222, .14); }
.dk-source { display: flex; justify-content: space-between; padding: 4px 9px; color: #72869c; font-size: 11.5px; }
.dk-source em { color: #8fa2b7; font: 11px Consolas, monospace; }

/* main */
.dk-main { min-width: 0; padding: 6px 26px 24px; overflow-y: auto; }
.dk-view { animation: dk-fade .28s ease both; }
@keyframes dk-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.dk-view-head { display: flex; align-items: baseline; gap: 14px; margin-bottom: 14px; }
.dk-view-head h2 { margin: 0; font-size: 17px; font-weight: 600; letter-spacing: .04em; }
.dk-view-head span { color: #65788e; font-size: 11.5px; }

.dk-type-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.dk-type-card {
  display: grid; grid-template-columns: 44px minmax(0, 1fr); grid-template-rows: 1fr auto;
  gap: 0 12px; padding: 15px 15px 12px; border: 1px solid rgba(73, 139, 222, .18);
  background: linear-gradient(160deg, rgba(8, 21, 36, .88), rgba(5, 13, 23, .9));
  text-align: left; cursor: pointer; transition: border-color .2s ease, transform .2s ease, background .2s ease;
}
.dk-type-card:hover { transform: translateY(-3px); border-color: rgba(111, 205, 169, .45); background: linear-gradient(160deg, rgba(11, 30, 48, .95), rgba(6, 16, 27, .95)); }
.dk-type-icon { width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid; }
.dk-type-main { min-width: 0; }
.dk-type-title { display: flex; align-items: baseline; gap: 8px; }
.dk-type-title strong { font-size: 14px; font-weight: 600; }
.dk-type-title em { color: #8ea4bb; font: 13px Consolas, monospace; }
.dk-type-main p { margin: 5px 0 9px; color: #6f8299; font-size: 11.5px; line-height: 1.55; }
.dk-type-keys { display: flex; flex-wrap: wrap; gap: 5px; }
.dk-type-keys span { padding: 2px 6px; border: 1px solid rgba(73, 139, 222, .18); color: #7e93a9; font-size: 10.5px; }
.dk-type-meta {
  grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between;
  margin-top: 12px; padding-top: 9px; border-top: 1px solid rgba(73, 139, 222, .12);
  color: #5e7288; font-size: 11px;
}
.dk-type-card:hover .dk-type-meta { color: #8fd8bd; }

.dk-split { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 10px; margin-top: 16px; }
.dk-panel { border: 1px solid rgba(73, 139, 222, .18); background: rgba(5, 14, 25, .74); }
.dk-panel > header { display: flex; align-items: baseline; justify-content: space-between; padding: 12px 14px; border-bottom: 1px solid rgba(73, 139, 222, .12); }
.dk-panel h3 { margin: 0; font-size: 13px; font-weight: 600; }
.dk-panel header span { color: #5f7287; font-size: 11px; }

.dk-recent { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 0; border-bottom: 1px solid rgba(73, 139, 222, .08); background: none; text-align: left; cursor: pointer; }
.dk-recent:last-child { border-bottom: 0; }
.dk-recent:hover { background: rgba(14, 36, 62, .5); }
.dk-recent i { width: 5px; height: 22px; flex: 0 0 5px; opacity: .85; }
.dk-recent div { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dk-recent strong { font-size: 12.5px; font-weight: 600; color: #d3e3f5; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dk-recent small { color: #6b7f95; font-size: 10.5px; }
.dk-recent em { margin-left: auto; color: #61758c; font: 11px Consolas, monospace; }

.dk-bars { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 9px; }
.dk-bar-row { display: grid; grid-template-columns: 48px minmax(0, 1fr) 52px; align-items: center; gap: 8px; }
.dk-bar-row span { color: #8ea2b8; font-size: 11.5px; }
.dk-bar { height: 4px; background: rgba(73, 139, 222, .12); }
.dk-bar i { display: block; height: 100%; opacity: .85; }
.dk-bar-row em { color: #7f93a9; font: 10.5px Consolas, monospace; text-align: right; }

/* toolbar + table */
.dk-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 9px 12px; border: 1px solid rgba(73, 139, 222, .18); border-bottom: 0; background: rgba(5, 14, 25, .74); }
.dk-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.dk-chips button { padding: 4px 10px; border: 1px solid rgba(73, 139, 222, .22); background: rgba(8, 20, 34, .7); color: #8497ab; font-size: 11px; cursor: pointer; transition: .18s ease; }
.dk-chips button:hover { color: #dfeefc; border-color: var(--dk-line-strong); }
.dk-chips button.is-on { border-color: rgba(111, 205, 169, .55); background: var(--dk-accent-soft); color: #a9efd4; }
.dk-toolbar-right { display: flex; align-items: center; gap: 12px; }
.dk-reset { padding: 0; border: 0; background: none; color: #7f95ab; font-size: 11px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.dk-sort { display: flex; align-items: center; gap: 6px; color: #61758c; font-size: 11px; white-space: nowrap; }
.dk-sort select { padding: 3px 6px; border: 1px solid rgba(73, 139, 222, .22); background: #071220; color: #b6c8dc; font-size: 11px; outline: none; }

.dk-table-wrap { border: 1px solid rgba(73, 139, 222, .18); background: rgba(5, 14, 25, .74); overflow: hidden; }
.dk-table { width: 100%; border-collapse: collapse; }
.dk-table th { padding: 9px 12px; border-bottom: 1px solid rgba(73, 139, 222, .16); color: #61758c; font-size: 10.5px; font-weight: 500; letter-spacing: .08em; text-align: left; white-space: nowrap; }
.dk-table td { padding: 10px 12px; border-bottom: 1px solid rgba(73, 139, 222, .08); color: #a7b9cd; font-size: 12px; vertical-align: middle; }
.dk-table tbody tr { cursor: pointer; transition: background .16s ease; }
.dk-table tbody tr:hover { background: rgba(14, 39, 66, .5); }
.dk-table tbody tr.is-active { background: rgba(16, 52, 46, .45); box-shadow: inset 2px 0 0 var(--dk-accent); }
.dk-table tbody tr:last-child td { border-bottom: 0; }
.dk-cell-name { display: flex; align-items: flex-start; gap: 9px; min-width: 220px; }
.dk-cell-name i { width: 5px; height: 30px; flex: 0 0 5px; margin-top: 1px; opacity: .85; }
.dk-cell-name div { display: flex; flex-direction: column; gap: 2px; }
.dk-cell-name strong { color: #dbe9f8; font-size: 12.5px; font-weight: 600; }
.dk-cell-name small { color: #5f7287; font: 10.5px Consolas, monospace; }
.dk-tag { padding: 2px 7px; border: 1px solid rgba(73, 139, 222, .26); color: #8fa6bd; font-size: 10.5px; white-space: nowrap; }
.dk-cell-attr { color: #90a4ba; font-size: 11.5px; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dk-cell-attr span { margin-right: 6px; color: #5f7287; }
.dk-cell-num, .dk-cell-src, .dk-cell-date { font: 11px Consolas, monospace; color: #8ba0b6; }
.dk-conf { display: flex; align-items: center; gap: 7px; }
.dk-conf div { width: 46px; height: 3px; background: rgba(73, 139, 222, .15); }
.dk-conf div i { display: block; height: 100%; background: linear-gradient(90deg, #3ecf8e, #6fcda9); }
.dk-conf em { color: #8fa5bb; font: 10.5px Consolas, monospace; }
.dk-empty { padding: 34px 12px; color: #64788e; font-size: 12px; text-align: center; }

/* relations */
.dk-rel-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.dk-rel-card { padding: 12px 13px; border: 1px solid rgba(73, 139, 222, .18); background: rgba(5, 14, 25, .8); }
.dk-rel-card header { display: flex; align-items: center; gap: 8px; }
.dk-rel-card header i { width: 4px; height: 14px; }
.dk-rel-card header strong { font-size: 13px; font-weight: 600; }
.dk-rel-card header em { margin-left: auto; color: #7f93a9; font: 11px Consolas, monospace; }
.dk-rel-card p { margin: 7px 0 6px; color: #6d8197; font-size: 11px; line-height: 1.55; }
.dk-rel-card small { color: #53677d; font-size: 10px; }
.dk-panel--table { margin-top: 14px; }
.dk-rel-rows { display: flex; flex-direction: column; }
.dk-rel-row { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) 40px; align-items: center; gap: 12px; padding: 9px 14px; border: 0; border-bottom: 1px solid rgba(73, 139, 222, .08); background: none; text-align: left; cursor: pointer; }
.dk-rel-row:hover { background: rgba(14, 39, 66, .45); }
.dk-rel-row:last-child { border-bottom: 0; }
.dk-rel-from, .dk-rel-to { color: #c2d5e9; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dk-rel-to { color: #9db2c8; }
.dk-rel-arrow { display: inline-flex; align-items: center; gap: 2px; padding: 2px 7px; border: 1px solid; font-size: 10.5px; white-space: nowrap; }
.dk-rel-row em { color: #7d93a9; font: 10.5px Consolas, monospace; text-align: right; }

/* documents */
.dk-doc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.dk-doc { display: flex; flex-direction: column; padding: 14px 15px; border: 1px solid rgba(73, 139, 222, .18); background: linear-gradient(160deg, rgba(8, 21, 36, .88), rgba(5, 13, 23, .9)); transition: border-color .2s ease, transform .2s ease; }
.dk-doc:hover { border-color: rgba(111, 205, 169, .45); transform: translateY(-2px); }
.dk-doc header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 9px; }
.dk-doc header em { color: #61758c; font: 10.5px Consolas, monospace; }
.dk-doc-kind { padding: 2px 7px; border: 1px solid rgba(111, 205, 169, .4); background: rgba(111, 205, 169, .1); color: #9fe4c8; font-size: 10px; }
.dk-doc h3 { margin: 0 0 7px; font-size: 13.5px; font-weight: 600; line-height: 1.45; }
.dk-doc p { margin: 0 0 10px; color: #71859b; font-size: 11.5px; line-height: 1.62; }
.dk-doc-tags { display: flex; gap: 5px; margin-bottom: 11px; }
.dk-doc-tags span { padding: 1px 6px; border: 1px solid rgba(73, 139, 222, .2); color: #7d92a8; font-size: 10px; }
.dk-doc footer { margin-top: auto; padding-top: 9px; border-top: 1px solid rgba(73, 139, 222, .12); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dk-doc footer span { color: #5d7187; font: 10px Consolas, monospace; }
.dk-doc footer button { display: inline-flex; align-items: center; gap: 2px; padding: 0; border: 0; background: none; color: #7fc9ae; font-size: 11px; cursor: pointer; }
.dk-doc footer button:hover { color: #b7f0d8; }

/* detail */
.dk-detail { min-width: 0; display: flex; flex-direction: column; border-left: 1px solid rgba(73, 139, 222, .22); background: #050c16; }
.dk-detail-head { position: relative; padding: 16px 18px 14px; border-bottom: 1px solid rgba(73, 139, 222, .14); }
.dk-detail-type { display: inline-block; padding: 2px 8px; border: 1px solid; font-size: 10.5px; }
.dk-detail-close { position: absolute; top: 14px; right: 14px; width: 26px; height: 26px; display: grid; place-items: center; border: 1px solid transparent; background: none; color: #6f8299; cursor: pointer; }
.dk-detail-close:hover { border-color: var(--dk-line); color: #fff; }
.dk-detail-head h2 { margin: 10px 0 6px; font-size: 16px; font-weight: 600; line-height: 1.45; }
.dk-detail-code { color: #66798f; font: 10.5px Consolas, monospace; }
.dk-detail-summary { margin: 10px 0 12px; color: #8497ab; font-size: 11.5px; line-height: 1.65; }
.dk-detail-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dk-detail-conf { flex: 1 0 100%; display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.dk-detail-conf div { flex: 1; height: 3px; background: rgba(73, 139, 222, .16); }
.dk-detail-conf div i { display: block; height: 100%; background: linear-gradient(90deg, #3ecf8e, #6fcda9); }
.dk-detail-conf span { color: #7d93a9; font: 10.5px Consolas, monospace; }
.dk-detail-chip { padding: 1px 7px; border: 1px solid rgba(73, 139, 222, .22); color: #7d92a8; font-size: 10px; }

.dk-tabs { display: flex; border-bottom: 1px solid rgba(73, 139, 222, .14); }
.dk-tabs button { flex: 1; padding: 9px 4px; border: 0; border-bottom: 2px solid transparent; background: none; color: #71859b; font-size: 11.5px; cursor: pointer; transition: .18s ease; }
.dk-tabs button:hover { color: #d4e6f7; }
.dk-tabs button.is-on { border-bottom-color: var(--dk-accent); color: #b7f0d8; }

.dk-detail-body { flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px 18px; }
.dk-attrs { display: flex; flex-direction: column; }
.dk-attr { display: grid; grid-template-columns: 74px minmax(0, 1fr) auto; gap: 10px; padding: 9px 0; border-bottom: 1px solid rgba(73, 139, 222, .1); align-items: baseline; }
.dk-attr span { color: #66798f; font-size: 11px; }
.dk-attr strong { color: #d5e5f6; font-size: 12px; font-weight: 500; line-height: 1.5; }
.dk-attr em { color: #4f6379; font: 9.5px Consolas, monospace; }
.dk-attr-note { display: flex; gap: 7px; margin-top: 14px; padding: 9px 10px; border: 1px dashed rgba(73, 139, 222, .24); color: #65788e; font-size: 10.5px; line-height: 1.6; }

.dk-graph { width: 100%; height: auto; display: block; margin-bottom: 12px; }
.dk-graph-center { fill: #dff0ff; font: 600 9px Consolas, monospace; }
.dk-graph-label { fill: #9fb6cc; font: 8px Consolas, monospace; }
.dk-graph-caption { fill: #6c8095; font-size: 7.5px; }
.dk-graph-node { cursor: pointer; }
.dk-graph-node:hover circle { fill: rgba(20, 60, 96, .9); }
.dk-graph-node:hover .dk-graph-caption { fill: #a9efd4; }

.dk-rel-list { display: flex; flex-direction: column; }
.dk-rel-item { display: flex; align-items: center; gap: 9px; padding: 8px 2px; border: 0; border-bottom: 1px solid rgba(73, 139, 222, .1); background: none; text-align: left; cursor: pointer; }
.dk-rel-item:hover { background: rgba(14, 39, 66, .4); }
.dk-rel-dir { width: 18px; height: 18px; flex: 0 0 18px; display: grid; place-items: center; border: 1px solid rgba(73, 139, 222, .3); color: #7d92a8; font-size: 9px; }
.dk-rel-dir.out { border-color: rgba(111, 205, 169, .45); color: #9fe4c8; }
.dk-rel-item div { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 2px; }
.dk-rel-item strong { color: #cfe0f2; font-size: 11.5px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dk-rel-item small { color: #5f7287; font: 9.5px Consolas, monospace; }
.dk-rel-item > svg { color: #4f6379; }

.dk-evidence { display: flex; flex-direction: column; gap: 8px; }
.dk-evidence-item { display: flex; flex-direction: column; gap: 5px; padding: 11px 12px; border: 1px solid rgba(73, 139, 222, .16); background: rgba(8, 20, 34, .6); text-align: left; cursor: pointer; }
.dk-evidence-item:hover { border-color: rgba(111, 205, 169, .42); }
.dk-evidence-item strong { color: #d3e4f5; font-size: 12px; font-weight: 600; line-height: 1.5; }
.dk-evidence-item small { color: #5f7287; font: 9.5px Consolas, monospace; }
.dk-evidence-item p { margin: 0; color: #71859b; font-size: 11px; line-height: 1.6; }

.dk-timeline { position: relative; padding-left: 14px; }
.dk-timeline::before { content: ""; position: absolute; left: 3px; top: 4px; bottom: 4px; width: 1px; background: rgba(73, 139, 222, .22); }
.dk-timeline-item { position: relative; padding-bottom: 14px; }
.dk-timeline-item::before { content: ""; position: absolute; left: -14px; top: 5px; width: 7px; height: 7px; border-radius: 50%; background: #0a1f33; border: 1px solid var(--dk-accent); }
.dk-timeline-date { color: #7d93a9; font: 10px Consolas, monospace; }
.dk-timeline-item p { margin: 5px 0 0; color: #93a7bc; font-size: 11.5px; line-height: 1.62; }

.dk-detail-foot { flex: 0 0 auto; min-width: 0; display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid rgba(73, 139, 222, .14); background: rgba(3, 10, 18, .7); }
.dk-btn-primary { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 10px; border: 1px solid rgba(111, 205, 169, .5); background: rgba(111, 205, 169, .14); color: #b7f0d8; font-size: 11.5px; cursor: pointer; transition: .18s ease; }
.dk-btn-primary:hover { background: rgba(111, 205, 169, .24); }
.dk-btn-ghost { flex: 0 0 auto; white-space: nowrap; padding: 8px 12px; border: 1px solid rgba(73, 139, 222, .22); background: none; color: #8ba0b6; font-size: 11.5px; cursor: pointer; }
.dk-btn-ghost:hover { color: #fff; border-color: var(--dk-line-strong); }

@media (max-width: 1440px) {
  .dk-type-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dk-rel-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 1280px) {
  .dk-body, .dk-body:has(.dk-detail) { grid-template-columns: 196px minmax(0, 1fr); }
  .dk-detail { position: fixed; top: 62px; right: 0; bottom: 0; width: 392px; z-index: 8; box-shadow: -18px 0 40px rgba(0, 0, 0, .55); }
  .dk-kpis div { min-width: 82px; padding: 9px 12px; }
  .dk-sync { display: none; }
}
@media (max-width: 980px) {
  .dk-page { overflow: auto; height: auto; min-height: 100vh; }
  .dk-hero { flex-direction: column; align-items: flex-start; gap: 14px; padding: 18px 18px 14px; }
  .dk-body, .dk-body:has(.dk-detail) { grid-template-columns: 1fr; }
  .dk-side { display: flex; gap: 22px; padding: 0 18px 12px; border-right: 0; border-bottom: 1px solid rgba(73, 139, 222, .14); overflow-x: auto; }
  .dk-side-group { flex: 0 0 auto; }
  .dk-main { padding: 12px 18px 24px; overflow: visible; }
  .dk-type-grid, .dk-doc-grid, .dk-split { grid-template-columns: 1fr; }
  .dk-search { width: 180px; }
  .dk-crumb, .dk-brand small { display: none; }
}
</style>
