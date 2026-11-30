<template>
  <!-- embedded:作为「一致性分析」的子视图挂载。此时三个分源计数已由父页统计条给出,
       这里只保留「交叉校验结论」这张叙述卡,避免同一个数字在一屏里出现两次。 -->
  <section
    class="tracking-page"
    :class="{ 'tracking-page--embedded': embedded }"
    style="--ip-accent: #e6b01d"
  >
    <!-- 顶部分源计数:直观呈现"ADS-B 9 架 / 雷达 12 条 / 辐射源 5 个"的差异 -->
    <div class="count-row" :class="{ 'count-row--compact': embedded }">
      <template v-if="!embedded">
        <div v-for="item in sourceCounts" :key="item.key" class="count-card">
          <div class="count-head">
            <i :style="{ background: item.color }"></i>
            <span>{{ item.label }}</span>
          </div>
          <strong :style="{ color: item.color }">{{ item.value }}</strong>
          <small>{{ item.note }}</small>
        </div>
      </template>
      <div class="count-card verdict">
        <div class="count-head">
          <i style="background: #ef7777"></i>
          <span>交叉校验结论</span>
        </div>
        <div class="verdict-text">
          雷达航迹 <b>{{ result.summary.radarTrackCount }}</b> 条,ADS-B 有效目标
          <b>{{ result.summary.adsbValidCount }}</b> 架 —— 其中
          <b style="color: #ef7777">{{ ghostCount }}</b> 条雷达航迹在 ADS-B 侧完全无对应(黑目标),另有
          <b style="color: #e6b01d">{{ result.summary.radarOnlyCount }}</b> 条仅因 ADS-B 中断而无广播身份;<b style="color: #ef7777">{{ result.summary.identityConflictCount }}</b> 条目标的身份三源互相矛盾
        </div>
      </div>
    </div>

    <!-- 主表:差异清单(黑目标置顶)。
         不用 panel--fill:该面板的 flex:1 会把表格撑满整屏,而差异条目通常只有 3~5 条,
         下方会留出大片空白。这里改为内容自适应高度,行数多时表格内部滚动。 -->
    <div class="panel disc-main-panel">
      <div class="panel-title">
        <span>多源目标比对结果</span>
        <div class="panel-title-actions">
          <el-select v-model="kindFilter" size="small" clearable placeholder="差异类型" style="width: 210px">
            <el-option v-for="(label, key) in civilKinds" :key="key" :value="key" :label="label" />
          </el-select>
          <el-select v-model="levelFilter" size="small" clearable placeholder="等级" style="width: 110px">
            <el-option v-for="(item, key) in levels" :key="key" :value="key" :label="item.label" />
          </el-select>
          <el-tag size="small" type="info">{{ rows.length }}</el-tag>
        </div>
      </div>
      <div class="panel-body">
        <!-- 差异条目本身就是"短清单"(本案 3 条),用 fixed 高度撑满整屏会留下大片空白。
             改为按内容自适应:行数少时表格自然收窄,行数多时由 max-height 触发滚动。
             max-height 用 calc 预留出底部偏差面板 + 分页区的空间。 -->
        <el-table
          :data="rows"
          :height="rows.length > 8 ? '100%' : undefined"
          max-height="520"
          size="small"
          stripe
        >
          <el-table-column label="差异类型" width="230">
            <template #default="{ row }">
              <span class="kind-chip" :class="`kind-chip--${chipKind(row.kind)}`">
                {{ civilKinds[row.kind] || row.kind }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="等级" width="84">
            <template #default="{ row }">
              <span :style="{ color: levelColor(row.level) }">● {{ levels[row.level]?.label }}</span>
            </template>
          </el-table-column>
          <el-table-column label="雷达航迹" width="100">
            <template #default="{ row }">
              <span class="mono">{{ row.trackId || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="对应目标" width="130">
            <template #default="{ row }">
              <a v-if="row.targetName" class="target-link">{{ row.targetName }}</a>
              <span v-else class="danger-text">无对应</span>
            </template>
          </el-table-column>
          <el-table-column label="位置" width="150">
            <template #default="{ row }">
              <span class="mono muted">
                {{ row.position ? `${row.position.lng.toFixed(2)}°, ${row.position.lat.toFixed(2)}°` : '—' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="高度" width="90">
            <template #default="{ row }">
              <span class="mono">{{ row.observed?.altitude ?? '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="判定说明" min-width="240">
            <template #default="{ row }">
              <span class="muted">{{ row.detail }}</span>
            </template>
          </el-table-column>
          <el-table-column label="处置建议" min-width="200">
            <template #default="{ row }">
              <span class="muted">{{ row.recommendation }}</span>
            </template>
          </el-table-column>
          <el-table-column label="置信度" width="88">
            <template #default="{ row }">
              <span class="mono">{{ (row.confidence * 100).toFixed(0) }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="详情" width="80">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openDetail(row)">查看</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <el-empty description="三方目标集合一致,未发现差异" />
          </template>
        </el-table>
      </div>
    </div>

    <!-- 底部:逐条观测偏差对比(仅匹配成功的航迹) -->
    <div class="panel dev-panel">
      <div class="panel-title">
        <span>匹配航迹的逐项偏差</span>
        <span class="muted">位置阈值 3000 m / 高度 500 m / 速度 80 km/h / 航向 15°</span>
      </div>
      <div class="dev-list">
        <div v-for="item in matchedPairs" :key="item.id" class="dev-row">
          <span class="dev-name">
            {{ item.trackId }} ↔ {{ item.targetName }}
            <em v-if="!item.adsbValid" class="dev-flag">ADS-B 中断</em>
          </span>
          <div class="dev-bars">
            <div v-for="d in item.deltas" :key="d.key" class="dev-bar">
              <span class="dev-label">{{ d.label }}</span>
              <span class="dev-track">
                <i
                  :style="{
                    width: `${Math.min(100, (d.value / (d.threshold * 2)) * 100)}%`,
                    background: d.exceeded ? '#ef7777' : '#17c7bb',
                  }"
                ></i>
              </span>
              <b :style="{ color: d.exceeded ? '#ef7777' : '#8b9cb0' }">{{ d.value }}{{ d.unit }}</b>
            </div>
          </div>
        </div>
        <el-empty v-if="!matchedPairs.length" description="无可比对航迹" :image-size="56" />
      </div>
    </div>

    <el-dialog v-model="detailOpen" title="差异详情" width="560px">
      <template v-if="detailRow">
        <p class="evidence-title">{{ detailRow.detail }}</p>
        <el-descriptions :column="2" size="small" border>
          <el-descriptions-item label="差异类型">
            {{ civilKinds[detailRow.kind] || detailRow.kind }}
          </el-descriptions-item>
          <el-descriptions-item label="等级">{{ levels[detailRow.level]?.label }}</el-descriptions-item>
          <el-descriptions-item label="雷达航迹">{{ detailRow.trackId || '—' }}</el-descriptions-item>
          <el-descriptions-item label="对应目标">{{ detailRow.targetName || '无' }}</el-descriptions-item>
          <el-descriptions-item label="经度">{{ detailRow.position?.lng ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="纬度">{{ detailRow.position?.lat ?? '—' }}</el-descriptions-item>
          <el-descriptions-item label="高度">{{ detailRow.observed?.altitude ?? '—' }} m</el-descriptions-item>
          <el-descriptions-item label="速度">{{ detailRow.observed?.speed ?? '—' }} km/h</el-descriptions-item>
          <el-descriptions-item label="处置建议" :span="2">
            {{ detailRow.recommendation }}
          </el-descriptions-item>
        </el-descriptions>
        <template v-if="detailRow.deltas?.length">
          <h4 class="dlg-sub">逐项偏差</h4>
          <el-table :data="detailRow.deltas" size="small" border>
            <el-table-column prop="label" label="项" width="90" />
            <el-table-column prop="value" label="偏差" width="110" />
            <el-table-column prop="threshold" label="阈值" width="110" />
            <el-table-column label="结论" width="80">
              <template #default="{ row }">
                <el-tag size="small" :type="row.exceeded ? 'danger' : 'success'">
                  {{ row.exceeded ? '超阈' : '正常' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </template>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { analyzeAll, aircraft, emitters, radarTracks } from '../services/civil-analysis.js'
import { zhCN } from '../../../i18n.js'
import '../styles-tracking.css'

// 独立路由访问时自己出分源计数卡;被一致性分析页内嵌时由父页统一出统计
defineProps({ embedded: { type: Boolean, default: false } })

const civilDict = zhCN.multiSourceFusion.civil
const civilKinds = civilDict.discrepancyKinds
const levels = { high: { label: '高危' }, medium: { label: '中危' }, low: { label: '低危' } }

const kindFilter = ref('')
const levelFilter = ref('')
const detailOpen = ref(false)
const detailRow = ref(null)

const result = analyzeAll()
const discrepancies = result.discrepancies
// 匹配成功的航迹对(含未超阈的项),用于底部逐项偏差视图
const matchedPairs = result.matchedPairs

// 分源计数:这是本页最重要的一屏信息
const adsbValidCount = aircraft.filter((item) => item.adsbValid !== false).length
const ghostCount = computed(() => discrepancies.filter((item) => item.kind === 'ghost').length)

const sourceCounts = computed(() => [
  {
    key: 'adsb',
    label: 'ADS-B 有效目标',
    value: adsbValidCount,
    color: '#e6b01d',
    note: `共 ${aircraft.length} 架,${aircraft.length - adsbValidCount} 架广播中断`,
  },
  {
    key: 'radar',
    label: '雷达航迹',
    value: radarTracks.length,
    color: '#17c7bb',
    note: '覆盖同一空域',
  },
  {
    key: 'emitter',
    label: '雷达辐射源',
    value: emitters.length,
    color: '#64b8ff',
    note: `含 ${emitters.filter((e) => !e.radarType.includes('民航')).length} 个非民航特征`,
  },
])

const rows = computed(() =>
  discrepancies.filter((item) => {
    if (kindFilter.value && item.kind !== kindFilter.value) return false
    if (levelFilter.value && item.level !== levelFilter.value) return false
    return true
  })
)

const chipKind = (kind) =>
  ({
    ghost: 'danger',
    identityConflict: 'danger',
    radarOnly: 'warning',
    orphanEmitter: 'warning',
    deviation: 'info',
    missing: 'info',
  })[kind] || 'info'
const levelColor = (level) =>
  ({ high: '#ef7777', medium: '#e6b01d', low: '#9ba8b8' })[level] || '#e2ecf5'

const openDetail = (row) => {
  detailRow.value = row
  detailOpen.value = true
}
</script>

<style scoped>
/* 分源计数行:4 张卡(3 个计数 + 1 个结论),宽屏一行、窄屏折行 */
.count-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(150px, 1fr)) minmax(240px, 1.4fr);
  gap: 12px;
  margin-bottom: 14px;
  flex-shrink: 0;
}
/* 内嵌模式:三个分源计数卡由父页统计条承担,这里只剩结论卡,单列占满整行 */
.count-row--compact {
  grid-template-columns: 1fr;
}
.count-card {
  padding: 12px 16px;
  border-radius: 4px;
  border: 1px solid var(--custom-border-color-light);
  background: var(--custom-fill-color-lighter);
}
.count-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--custom-text-color-secondary);
}
.count-head i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.count-card strong {
  display: block;
  margin: 6px 0 2px;
  font-size: 26px;
  font-weight: 500;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}
.count-card small {
  font-size: 12px;
  color: var(--custom-text-color-secondary);
}
.verdict {
  display: flex;
  flex-direction: column;
  justify-content: center;
  border-color: rgba(239, 119, 119, 0.35);
  background: rgba(239, 119, 119, 0.06);
}
.verdict-text {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--custom-text-color-regular);
}

/* 差异类型色块 */
.kind-chip {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}
.kind-chip--danger {
  background: rgba(239, 119, 119, 0.18);
  color: #ef7777;
}
.kind-chip--warning {
  background: rgba(230, 176, 29, 0.18);
  color: #e6b01d;
}
.kind-chip--info {
  background: rgba(100, 184, 255, 0.16);
  color: #64b8ff;
}
.danger-text {
  color: #ef7777;
}

/* 主表:内容自适应高度。行数少时面板自然收窄(不留大片空白),
   行数多时限制最大高度并在表格内部滚动,避免把底部偏差面板挤出视口。 */
.disc-main-panel {
  /* 差异条目是短清单(本案 6 条),不参与 flex 压缩 —— 一旦被压缩,
     表格最后一行会被 overflow:hidden 切掉一半,新加的"身份三源不一致"正好在末尾。
     行数多时由表格自身的 max-height 触发内部滚动。 */
  flex: 0 0 auto;
  min-height: 0;
}
.disc-main-panel .panel-body {
  flex: 0 1 auto;
  min-height: 0;
}

/* 底部偏差对比 */
.dev-panel {
  flex-shrink: 0;
  margin-bottom: 0;
}
.dev-list {
  display: grid;
  /* 5 条匹配航迹:3 列排布时只占两行(3+2),比原来 auto-fit 更紧凑,
     也避免了 max-height 太小时后两行被裁掉。 */
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px 20px;
  /* 原来写死 150px,5 条记录(2 行 × 约 62px + 间距)装不下,
     RG-04 / RG-05 被截成半个。这里改为按内容自适应,超长才滚动。 */
  max-height: none;
}
@media (max-width: 1200px) {
  .dev-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.dev-row {
  min-width: 0;
}
.dev-name {
  display: block;
  font-size: 12px;
  color: var(--custom-text-color-secondary);
  margin-bottom: 4px;
}
.dev-flag {
  margin-left: 6px;
  padding: 0 5px;
  border-radius: 2px;
  font-style: normal;
  font-size: 11px;
  color: #e6b01d;
  background: rgba(230, 176, 29, 0.16);
}
.dev-bars {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px 14px;
}
.dev-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}
.dev-label {
  width: 28px;
  flex-shrink: 0;
  color: var(--custom-text-color-placeholder);
}
.dev-track {
  flex: 1;
  height: 5px;
  border-radius: 3px;
  background: var(--custom-fill-color-dark);
  overflow: hidden;
}
.dev-track i {
  display: block;
  height: 100%;
  border-radius: 3px;
}
.dev-bar b {
  width: 62px;
  text-align: right;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.evidence-title {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--custom-text-color-regular);
}
.dlg-sub {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
}

@media (max-width: 1200px) {
  .count-row {
    grid-template-columns: repeat(2, minmax(150px, 1fr));
  }
  .verdict {
    grid-column: 1 / -1;
  }
}
</style>
