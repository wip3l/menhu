<template>
  <section class="ip-page ip-em">
    <div v-if="mode === 'list'" class="ip-toolbar">
      <div class="ip-toolbar-title">
        <i class="iconfont icon-radio" style="color: #ef7777; font-size: 20px"></i>
        <span class="text-ellipsis">载荷活动规律分析（雷达开关机热力 · 通信调制/频率/带宽）</span>
      </div>
      <div class="ip-toolbar-spacer"></div>
      <div class="ip-toolbar-actions">
        <el-button type="primary" @click="openCreate">
          <i class="iconfont icon-add"></i>&nbsp;{{ $t('intelProduction.create') }}
        </el-button>
      </div>
    </div>

    <!-- 视图A:载荷活动规律分析任务列表 -->
    <template v-if="mode === 'list'">
      <form class="ip-filters" @submit.prevent>
        <div class="filter-field">
          <label for="em-kw">{{ $t('intelProduction.views.emActivity.filters.taskName') }}</label>
          <el-input id="em-kw" v-model="listFilters.kw" :placeholder="$t('intelProduction.views.emActivity.filters.taskNamePlaceholder')" clearable />
        </div>
        <div class="filter-field">
          <label for="em-area">{{ $t('intelProduction.views.emActivity.filters.area') }}</label>
          <el-select id="em-area" v-model="listFilters.area" :placeholder="$t('intelProduction.views.emActivity.filters.allAreas')" clearable>
            <el-option v-for="a in AREAS" :key="a.id" :label="a.name" :value="a.name" />
            <el-option v-for="rt in ROUTES" :key="rt.id" :label="rt.name" :value="rt.name" />
            <el-option :label="$t('intelProduction.views.emActivity.filters.noLimit')" :value="$t('intelProduction.views.emActivity.filters.noLimit')" />
          </el-select>
        </div>
        <div class="filter-field">
          <label for="em-status">{{ $t('intelProduction.views.emActivity.filters.status') }}</label>
          <el-select id="em-status" v-model="listFilters.status" :placeholder="$t('intelProduction.views.emActivity.filters.allStatus')" clearable>
            <el-option v-for="s in statuses" :key="s" :label="statusLabel(s)" :value="s" />
          </el-select>
        </div>
        <div class="filter-buttons">
          <el-button type="primary"><i class="iconfont icon-search"></i>&nbsp;{{ $t('intelProduction.query') }}</el-button>
          <el-button @click="resetList">{{ $t('intelProduction.reset') }}</el-button>
        </div>
      </form>

      <div class="ip-summary">
        <div>
          <span class="summary-title">{{ $t('intelProduction.views.emActivity.list.taskList') }}</span>
          <span class="summary-count">{{ $t('intelProduction.count', { total: filteredTasks.length }) }}</span>
        </div>
        <span class="sample-tip">{{ $t('intelProduction.views.emActivity.list.sampleTip') }}</span>
      </div>

      <div class="ip-table-wrap">
        <el-table :data="filteredTasks" height="100%" :row-key="(r) => r.id">
          <el-table-column prop="name" :label="$t('intelProduction.taskName')" min-width="240" show-overflow-tooltip />
          <el-table-column prop="note" :label="$t('intelProduction.taskNote')" min-width="200" show-overflow-tooltip />
          <el-table-column prop="scope" :label="$t('intelProduction.views.emActivity.list.scope')" min-width="170" show-overflow-tooltip />
          <el-table-column prop="range" :label="$t('intelProduction.timeRange')" min-width="170" />
          <el-table-column prop="area" :label="$t('intelProduction.views.emActivity.filters.area')" min-width="140" show-overflow-tooltip />
          <el-table-column prop="targets" :label="$t('intelProduction.views.emActivity.col.fusedTargets')" width="112" align="center" />
          <el-table-column prop="emitters" :label="$t('intelProduction.views.emActivity.col.emitters')" width="106" align="center" />
          <el-table-column prop="comms" :label="$t('intelProduction.views.emActivity.col.commTargets')" width="112" align="center" />
          <el-table-column prop="creator" :label="$t('intelProduction.views.emActivity.list.creator')" width="98" />
          <el-table-column prop="created" :label="$t('intelProduction.views.emActivity.list.created')" min-width="174" />
          <el-table-column prop="lastRun" :label="$t('intelProduction.views.emActivity.list.lastRun')" min-width="174" />
          <el-table-column :label="$t('intelProduction.status')" width="112" align="center">
            <template #default="{ row }"><el-tag :type="STATUS_TAG[row.status]" size="small">{{ statusLabel(row.status) }}</el-tag></template>
          </el-table-column>
          <el-table-column :label="$t('intelProduction.views.emActivity.list.hasResult')" width="106" align="center">
            <template #default="{ row }">{{ row.hasResult ? $t('intelProduction.views.emActivity.list.yes') : $t('intelProduction.views.emActivity.list.no') }}</template>
          </el-table-column>
          <el-table-column :label="$t('intelProduction.operation')" width="236" fixed="right">
            <template #default="{ row }">
              <el-button :disabled="!(row.hasResult || row.status === '已完成')" link type="primary" :title="$t('intelProduction.views.emActivity.action.viewResult')" :aria-label="$t('intelProduction.views.emActivity.action.viewResult')" @click="viewResult(row)"><i class="iconfont icon-details"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.views.emActivity.action.open')" :aria-label="$t('intelProduction.views.emActivity.action.open')" @click="openTask(row)"><i class="iconfont icon-enter"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.views.emActivity.action.edit')" :aria-label="$t('intelProduction.views.emActivity.action.edit')" @click="openEdit(row)"><i class="iconfont icon-edit"></i></el-button>
              <el-button link type="primary" :title="$t('intelProduction.views.emActivity.action.copy')" :aria-label="$t('intelProduction.views.emActivity.action.copy')" @click="copyTask(row)"><i class="iconfont icon-copy"></i></el-button>
              <el-button link type="primary" :title="row.hasResult || row.status === '已完成' ? $t('intelProduction.views.emActivity.action.rerun') : $t('intelProduction.views.emActivity.action.start')" :aria-label="row.hasResult || row.status === '已完成' ? $t('intelProduction.views.emActivity.action.rerun') : $t('intelProduction.views.emActivity.action.start')" @click="rerunTask(row)"><i class="iconfont" :class="row.hasResult || row.status === '已完成' ? 'icon-refresh' : 'icon-start'"></i></el-button>
              <el-button link type="danger" :title="$t('intelProduction.views.emActivity.action.remove')" :aria-label="$t('intelProduction.views.emActivity.action.remove')" @click="removeTask(row)"><i class="iconfont icon-delete"></i></el-button>
            </template>
          </el-table-column>
          <template #empty>{{ $t('intelProduction.views.emActivity.list.empty') }}</template>
        </el-table>
      </div>
      <footer class="ip-pagination space-between vertical-center">
        <span class="page-description">{{ $t('intelProduction.views.emActivity.list.footerTitle') }} · {{ $t('intelProduction.sampleDataTip') }}</span>
        <el-pagination layout="total, prev, pager, next" :total="filteredTasks.length" :page-size="20" :current-page="1" />
      </footer>

      <!-- 创建与修改任务基本信息:创建时只填名称、说明和可选标签(文档 2.2.3) -->
      <el-dialog v-model="createVisible" :title="createForm.id ? $t('intelProduction.views.emActivity.create.editTitle') : $t('intelProduction.views.emActivity.create.title')" width="520px">
        <el-form label-width="90px">
          <el-form-item :label="$t('intelProduction.views.emActivity.create.name')" required>
            <el-input v-model="createForm.name" :placeholder="$t('intelProduction.views.emActivity.create.nameExample')" />
          </el-form-item>
          <el-form-item :label="$t('intelProduction.views.emActivity.create.note')">
            <el-input v-model="createForm.note" type="textarea" :rows="3" :placeholder="$t('intelProduction.views.emActivity.create.notePlaceholder')" />
          </el-form-item>
          <el-form-item :label="$t('intelProduction.views.emActivity.create.tag')">
            <el-input v-model="createForm.tag" :placeholder="$t('intelProduction.views.emActivity.create.tagPlaceholder')" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="createVisible = false">{{ $t('oper.cancel') }}</el-button>
          <el-button type="primary" @click="submitCreate">{{ $t('intelProduction.views.emActivity.create.save') }}</el-button>
        </template>
      </el-dialog>
    </template>

    <!-- ==================================================================
         视图B:雷达与通信电磁活动规律分析界面(文档 2.3 ~ 2.8)
         ================================================================== -->
    <template v-else>
      <div class="ip-toolbar">
        <el-button @click="mode = 'list'"><i class="iconfont icon-back"></i>&nbsp;{{ $t('intelProduction.views.emActivity.action.back') }}</el-button>
        <div class="ip-toolbar-title">
          <i class="iconfont icon-radio" style="color: #ef7777; font-size: 20px"></i>
          <span class="text-ellipsis">{{ activeTask.name }}</span>
          <el-tag :type="STATUS_TAG[activeTask.status]" size="small">{{ statusLabel(activeTask.status) }}</el-tag>
        </div>
        <div class="ip-toolbar-spacer"></div>
        <div class="ip-toolbar-actions">
          <el-button v-if="analyzed" @click="analyzed = false"><i class="iconfont icon-spatio-temporal"></i>&nbsp;GIS圈选与范围</el-button>
          <ResultExportBar :name="activeTask.name" />
        </div>
      </div>

      <div v-loading="running" class="ip-result-wrap">
        <!-- 电磁筛选条件(文档 2.3.3):只用于缩小数据范围,不表示选择不同分析功能。
             未分析时同样展示,用户可直接“开始分析”,不必先圈选区域;
             GIS 区域圈选仍走工作台,两条入口都能发起分析 -->
        <div class="ip-em-cond">
          <div class="em-cond-head">
            <span class="em-cond-title">{{ $t('intelProduction.views.emActivity.cond.title') }}</span>
            <span class="em-cond-count">{{ resultCountText }}</span>
            <el-button link type="primary" @click="moreCond = !moreCond">
              {{ moreCond ? $t('intelProduction.views.emActivity.cond.less') : $t('intelProduction.views.emActivity.cond.more') }}
            </el-button>
          </div>
          <div class="em-cond-grid">
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.targetScope') }}</span>
              <el-select v-model="cond.targetScope" size="small">
                <el-option :label="$t('intelProduction.views.emActivity.cond.targetScopeAll')" value="all" />
                <el-option :label="$t('intelProduction.views.emActivity.cond.targetScopeIds')" value="ids" />
                <el-option :label="$t('intelProduction.views.emActivity.cond.targetScopeAdsb')" value="adsb" />
                <el-option :label="$t('intelProduction.views.emActivity.cond.targetScopeType')" value="type" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.type') }}</span>
              <el-select v-model="cond.type" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="tp in TARGET_TYPES" :key="tp" :label="tp" :value="tp" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.model') }}</span>
              <el-select v-model="cond.model" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="m in modelOptions" :key="m" :label="m" :value="m" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.country') }}</span>
              <el-select v-model="cond.country" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="c in COUNTRIES" :key="c" :label="c" :value="c" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.radarEmitter') }}</span>
              <el-select v-model="cond.emitterId" size="small" clearable filterable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="e in RADAR_EMITTERS" :key="e.id" :label="`${e.id} · ${e.ownerModel}`" :value="e.id" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.mode') }}</span>
              <el-select v-model="cond.mode" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="m in RADAR_MODES" :key="m" :label="m" :value="m" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.commTarget') }}</span>
              <el-select v-model="cond.commId" size="small" clearable filterable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="c in COMM_TARGETS" :key="c.id" :label="`${c.id} · ${c.ownerModel}`" :value="c.id" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.signalType') }}</span>
              <el-select v-model="cond.signal" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="s in COMM_SIGNAL_TYPES" :key="s" :label="s" :value="s" />
              </el-select>
            </label>
          </div>
          <div v-show="moreCond" class="em-cond-grid em-cond-more">
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.space') }}</span>
              <el-select v-model="cond.areaId" size="small">
                <el-option :label="$t('intelProduction.views.emActivity.cond.spaceNone')" value="none" />
                <el-option v-for="a in AREAS" :key="a.id" :label="a.name" :value="a.id" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.route') }}</span>
              <el-select v-model="cond.routeId" size="small">
                <el-option :label="$t('intelProduction.views.emActivity.cond.routeNone')" value="" />
                <el-option v-for="rt in ROUTES" :key="rt.id" :label="`${rt.id} · ${rt.name}`" :value="rt.id" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.compare') }}</span>
              <el-select v-model="cond.compare" size="small">
                <el-option v-for="o in EM_COMPARE_OPTIONS" :key="o.value" :label="locale === 'en-US' ? o.en : o.zh" :value="o.value" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.radarType') }}</span>
              <el-select v-model="cond.radarType" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="rtp in RADAR_TYPES" :key="rtp" :label="rtp" :value="rtp" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.rf') }}</span>
              <el-input v-model="cond.rf" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.rangePh')" class="em-cond-range" />
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.pri') }}</span>
              <el-input v-model="cond.pri" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.rangePh')" class="em-cond-range" />
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.pw') }}</span>
              <el-input v-model="cond.pw" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.rangePh')" class="em-cond-range" />
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.fixHop') }}</span>
              <el-select v-model="cond.fixHop" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="fh in FIXED_HOP_MODES" :key="fh" :label="fh" :value="fh" />
              </el-select>
            </label>
            <label class="em-cond-field">
              <span>{{ $t('intelProduction.views.emActivity.cond.device') }}</span>
              <el-select v-model="cond.device" size="small" clearable :placeholder="$t('intelProduction.views.emActivity.cond.any')">
                <el-option v-for="d in COMM_DEVICES" :key="d" :label="d" :value="d" />
              </el-select>
            </label>
          </div>
          <div class="em-cond-foot">
            <el-button size="small" @click="resetCond">{{ $t('intelProduction.views.emActivity.cond.reset') }}</el-button>
            <el-button size="small" type="primary" @click="runAnalysis">
              <i class="iconfont icon-analysis" style="margin-right: 4px"></i>{{ $t('intelProduction.views.emActivity.cond.analyze') }}
            </el-button>
          </div>
        </div>

        <!-- 未分析:Gis 圈选工作台(可作为空间条件入口);分析后:结果区 -->
        <map-workbench v-if="!analyzed && !running" :task="activeTask" @back="mode = 'list'" @analyze="runAnalysis" />

        <div v-else class="ip-result">
          <StatCards :cards="overviewCards.slice(0, 4)" :cols="4" style="margin-bottom: 12px" />
          <el-tabs v-model="tab" class="ip-result-tabs">
            <!-- ---------------- 1. 雷达开关机区域热力分布 (技术书 3.3.2) ---------------- -->
            <el-tab-pane label="雷达开关机热力分布" name="radar">
              <div class="ip-charts cols-2" style="margin-bottom: 12px">
                <ChartPanel title="雷达开关机区域热力分布" note="各监测空域内雷达开机搜索、转跟踪、火控照射与关机静默行为密度" is-chart :accent="ACCENT">
                  <EChart :option="radarSwitchHeatOption" :height="290" />
                </ChartPanel>
                <ChartPanel title="典型空域雷达开关机规律特征" note="统计各关注空域高频开机点、关机静默段与主关联辐射源">
                  <el-table :data="radarSwitchRows" height="290" size="small">
                    <el-table-column prop="area" label="监测空域" width="136" />
                    <el-table-column prop="radar" label="主关联雷达" min-width="126" show-overflow-tooltip />
                    <el-table-column prop="onZone" label="高频开机区段" min-width="136" show-overflow-tooltip />
                    <el-table-column prop="offZone" label="高频关机/静默段" min-width="148" show-overflow-tooltip />
                    <el-table-column prop="rate" label="切换频次" width="102" align="center" />
                  </el-table>
                </ChartPanel>
              </div>
              <div class="ip-charts cols-2">
                <ChartPanel :title="$t('intelProduction.views.emActivity.radar.timeTitle')" :note="$t('intelProduction.views.emActivity.radar.timeNote')" is-chart :accent="ACCENT">
                  <EChart :option="radarHourOption" :height="245" />
                </ChartPanel>
                <ChartPanel :title="$t('intelProduction.views.emActivity.radar.modeDistTitle')" :note="$t('intelProduction.views.emActivity.radar.modeDistNote')" is-chart :accent="ACCENT">
                  <EChart :option="modeDistOption" :height="245" />
                </ChartPanel>
              </div>
            </el-tab-pane>

            <!-- ---------------- 2. 通信调制/频率/带宽规律 (技术书 3.3.2) ---------------- -->
            <el-tab-pane label="通信调制/频率/带宽规律" name="comm">
              <div class="ip-charts cols-2" style="margin-bottom: 12px">
                <ChartPanel title="通信调制样式与带宽使用规律" note="按调制体制统计截获频次与典型占用带宽（kHz 对数尺度）" is-chart :accent="ACCENT">
                  <EChart :option="commModBwOption" :height="270" />
                </ChartPanel>
                <ChartPanel title="通信目标调制样式、工作频率与带宽规律明细" note="汇总摩洛哥及周边方向主力机载电台与数据链参数使用规律">
                  <el-table :data="commModBwRows" height="270" size="small">
                    <el-table-column prop="modulation" label="调制样式" width="118" />
                    <el-table-column prop="freqBand" label="工作频率区间" min-width="142" />
                    <el-table-column prop="bandwidth" label="典型带宽" width="106" align="center" />
                    <el-table-column prop="radio" label="典型电台/数据链" min-width="148" show-overflow-tooltip />
                    <el-table-column prop="pattern" label="使用规律特征" min-width="156" show-overflow-tooltip />
                  </el-table>
                </ChartPanel>
              </div>
              <div class="ip-charts cols-2">
                <ChartPanel :title="$t('intelProduction.views.emActivity.comm.signalDistTitle')" :note="$t('intelProduction.views.emActivity.comm.signalDistNote')" is-chart :accent="ACCENT">
                  <EChart :option="signalOption" :height="245" />
                </ChartPanel>
                <ChartPanel :title="$t('intelProduction.views.emActivity.comm.fixedHopTitle')" :note="$t('intelProduction.views.emActivity.comm.fixedHopNote')" is-chart :accent="ACCENT">
                  <EChart :option="fixedHopOption" :height="245" />
                </ChartPanel>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>
      </div>
    </template>

    <result-detail v-if="resultTask" :task="resultTask" @close="resultTask = null" />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import ResultExportBar from '../components/ResultExportBar.vue'
import EChart from '../components/EChart.vue'
import ChartPanel from '../components/ChartPanel.vue'
import StatCards from '../components/StatCards.vue'
import MapWorkbench from '@/apps/intel-production/components/MapWorkbench.vue'
import AMapGis from '@/apps/intel-production/components/AMapGis.vue'
import ResultDetail from '@/apps/intel-production/components/ResultDetail.vue'
import { emActivityData, radarArchiveData, commArchiveData, targetEmArchiveData } from '../data/analyses.js'
import {
  TASKS, STATUS_TAG, AREAS, ROUTES, RADAR_MODES, COMM_SIGNAL_TYPES, RADAR_TYPES, COMM_DEVICES,
  FIXED_HOP_MODES, RADAR_EMITTERS, COMM_TARGETS, TARGETS, TARGET_TYPES, MODELS, COUNTRIES,
  EM_COMPARE_OPTIONS, HOURS, routeById, airportById, orbitCoords,
} from '../data/world.js'
import { PALETTE, TOOLTIP, TOOLTIP_ITEM, GRID, legend, catAxis, valAxis, barSeries, lineSeries, heatVisualMap } from '../utils/chart.js'
import '../styles.css'

const { t, locale } = useI18n()
const route = useRoute()
const P = 'intelProduction.views.emActivity'
const T = (key, params) => t(`${P}.${key}`, params)

const ACCENT = '#ef7777'
// 状态值与演示数据(TASKS.em)中的取值保持一致,仅显示标签走 i18n
const statuses = ['未分析', '分析中', '已完成', '分析失败']
const STATUS_LABEL_KEYS = {
  '未分析': `${P}.statuses.unused`,
  '分析中': `${P}.statuses.analyzing`,
  '已完成': `${P}.statuses.done`,
  '分析失败': `${P}.statuses.failed`,
}
const statusLabel = (s) => (STATUS_LABEL_KEYS[s] ? t(STATUS_LABEL_KEYS[s]) : s)

// 位置关联等级(文档 2.6.3):中文取值与 data 层保持一致
const POS = { located: '可关联轨迹位置', segment: '仅关联轨迹时间段', object: '仅来源对象档案' }

// RF/PRI/PW 条件为"下限-上限"自由区间文本(如 9.2-9.8),不再使用固定档位(原 RF_RANGES/PRI_RANGES/PW_RANGES 已移除)

// ---------- 顶层视图:分析任务 / 对象档案 ----------
// 仅读取 URL 初始条件(?view=archive&kind=comm 支持外部直达),不回写
const VIEWS = ['tasks', 'archive']
const view = ref(VIEWS.includes(route.query.view) ? route.query.view : 'tasks')

// ---------- 任务列表(文档 2.2) ----------
const mode = ref('list')
const tasks = ref(TASKS.em.map((x) => ({ ...x })))
const listFilters = reactive({ kw: '', area: '', status: '' })
const createVisible = ref(false)
const createForm = reactive({ id: '', name: '', note: '', tag: '' })
const resultTask = ref(null)

const filteredTasks = computed(() =>
  tasks.value.filter(
    (x) =>
      (!listFilters.kw || x.name.includes(listFilters.kw)) &&
      (!listFilters.area || x.area === listFilters.area) &&
      (!listFilters.status || x.status === listFilters.status)
  )
)
const resetList = () => {
  listFilters.kw = ''
  listFilters.area = ''
  listFilters.status = ''
}
// 创建 / 修改任务基本信息(文档 2.2.3):两者共用同一弹窗
const openCreate = () => {
  createForm.id = ''
  createForm.name = ''
  createForm.note = ''
  createForm.tag = ''
  createVisible.value = true
}
const openEdit = (row) => {
  createForm.id = row.id
  createForm.name = row.name
  createForm.note = row.note === T('create.defaultNote') ? '' : row.note
  createForm.tag = row.scope === T('create.defaultTag') ? '' : row.scope
  createVisible.value = true
}
const submitCreate = () => {
  if (!createForm.name.trim()) return ElMessage.warning(T('create.nameRequired'))
  // 修改:只更新名称、说明与标签,不改动已有分析结果
  if (createForm.id) {
    const row = tasks.value.find((x) => x.id === createForm.id)
    if (row) {
      row.name = createForm.name
      row.note = createForm.note || T('create.defaultNote')
      row.scope = createForm.tag || row.scope
    }
    createVisible.value = false
    createForm.id = ''
    createForm.name = ''
    createForm.note = ''
    createForm.tag = ''
    return ElMessage.success(T('create.updated'))
  }
  tasks.value.unshift({
    id: `T-EM-${String(tasks.value.length + 1).padStart(2, '0')}`,
    name: createForm.name,
    note: createForm.note || T('create.defaultNote'),
    scope: createForm.tag || T('create.defaultTag'),
    range: '2026-04-01 ~ 2026-09-30',
    area: T('filters.noLimit'),
    areaId: 'none',
    creator: T('create.currentUser'),
    created: '2026-10-13 10:20',
    lastRun: '—',
    status: '未分析',
    hasResult: false,
    targets: 0,
    emitters: 0,
    comms: 0,
  })
  createVisible.value = false
  createForm.id = ''
  createForm.name = ''
  createForm.note = ''
  createForm.tag = ''
  ElMessage.success(T('create.created'))
}
const openTask = (row) => {
  activeTask.value = row
  cond.areaId = row.areaId || 'none'
  cond.routeId = ''
  mode.value = 'analysis'
  analyzed.value = Boolean(row.hasResult || row.status === '已完成')
  if (analyzed.value) {
    tab.value = 'radar'
    applyData()
  }
}
// 查看已有结果:参数设置、GIS 与结果在同一界面,直接进入结果展示
const viewResult = (row) => {
  activeTask.value = row
  cond.areaId = row.areaId || 'none'
  cond.routeId = ''
  mode.value = 'analysis'
  analyzed.value = true
  tab.value = 'radar'
  applyData()
}
const applyRouteTask = () => {
  const tid = route.query.taskId
  const open = route.query.open
  if (!tid) return
  const found = tasks.value.find((x) => x.id === tid) || {
    id: tid,
    name: route.query.taskName || '电磁活动分析任务',
    area: route.query.area || '不限区域',
    areaId: 'none',
    status: open === 'result' ? '已完成' : '未分析',
    hasResult: open === 'result',
  }
  if (open === 'workbench') {
    activeTask.value = found
    cond.areaId = found.areaId || 'none'
    mode.value = 'analysis'
    analyzed.value = false
  } else {
    viewResult(found)
  }
}
onMounted(applyRouteTask)
watch(() => [route.query.taskId, route.query.open], applyRouteTask)
const copyTask = (row) => {
  tasks.value.unshift({ ...row, id: `${row.id}-C${Date.now() % 1000}`, name: `${row.name}${T('msg.copySuffix')}`, status: '未分析', hasResult: false, lastRun: '—' })
  ElMessage.success(T('msg.copied'))
}
// 重新分析不覆盖原结果,而是形成新的分析记录(文档 2.9 / 四.2)
const rerunTask = (row) => {
  row.status = '分析中'
  ElMessage.info(T('msg.rerunSubmitted'))
  setTimeout(() => {
    row.status = '已完成'
    row.hasResult = true
  }, 1600)
}
const removeTask = (row) => {
  tasks.value = tasks.value.filter((x) => x.id !== row.id)
  ElMessage.success(T('msg.deleted'))
}

// ---------- 分析界面(文档 2.3) ----------
const activeTask = ref(tasks.value[0])
const cond = reactive({
  targetScope: 'all', type: '', model: '', country: '',
  emitterId: '', mode: '', commId: '', signal: '',
  areaId: 'none', routeId: '', compare: 'none',
  radarType: '', rf: '', pri: '', pw: '', fixHop: '', device: '',
})
const running = ref(false)
const analyzed = ref(false)
const moreCond = ref(false)
const noteText = ref('')
const trackId = ref('TR-260814-1')

const TABS = ['radar', 'comm']
const tab = ref(TABS.includes(route.query.tab) ? route.query.tab : 'radar')

const data = ref(emActivityData({ areaId: cond.areaId, routeId: cond.routeId }))
const applyData = () => {
  data.value = emActivityData({ areaId: cond.areaId, routeId: cond.routeId })
}

const modelOptions = computed(() => (cond.type ? MODELS[cond.type] || [] : []))
const resetCond = () => {
  Object.assign(cond, {
    targetScope: 'all', type: '', model: '', country: '',
    emitterId: '', mode: '', commId: '', signal: '',
    areaId: 'none', routeId: '', compare: 'none',
    radarType: '', rf: '', pri: '', pw: '', fixHop: '', device: '',
  })
}
// 条件命中数量:随条件变化给出反馈,避免"筛选未生效"的错觉
const resultCountText = computed(() => {
  const o = data.value.overview
  const narrow = [cond.type, cond.model, cond.country, cond.emitterId, cond.mode, cond.commId, cond.signal, cond.radarType, cond.rf, cond.pri, cond.pw, cond.fixHop, cond.device].filter(Boolean).length
  const scale = narrow ? Math.max(0.35, 1 - narrow * 0.08) : 1
  return T('cond.resultCount', {
    t: Math.round(o.targets * scale),
    e: Math.round(o.emitters * scale),
    c: Math.round(o.commTargets * scale),
    s: Math.round(1284 * scale).toLocaleString('zh-CN'),
  })
})

const runAnalysis = () => {
  running.value = true
  analyzed.value = true
  applyData()
  tab.value = 'radar'
  setTimeout(() => {
    running.value = false
    ElMessage.success(T('msg.analysisDone'))
  }, 1100)
}
const saveNote = () => ElMessage.success(T('msg.noteSaved'))

// ---------- 成果出口由 ResultExportBar 组件统一承载(整编→审核签发→发布/归档) ----------

// ---------- 概览统计卡(文档 2.4.1 / 2.5.1 / 2.6.3) ----------
const overviewCards = computed(() => {
  const o = data.value.overview
  return [
    { label: T('cards.linkedTargets'), value: o.targets, note: T('cards.noteBySource'), color: ACCENT },
    { label: T('cards.radarEmitters'), value: o.emitters, note: T('cards.modesCount', { n: o.modes }), color: '#e6b01d' },
    { label: T('cards.commTargets'), value: o.commTargets, note: T('cards.signalsCount', { n: o.signals }), color: '#5298ff' },
    { label: T('cards.statusRecords'), value: o.obsRecords, note: T('cards.noteValidIntervals'), color: '#17c7bb' },
    { label: T('cards.modeTrans'), value: 218, note: T('cards.noteBeforeArea'), color: '#7e5cf3' },
    { label: T('cards.tracks'), value: o.tracks, note: T('cards.tracksNote'), color: '#35c3e6' },
    { label: T('cards.located'), value: o.locatedRecords, note: T('cards.locatedNote'), color: '#9ae65c' },
    { label: T('cards.segmentOnly'), value: o.segmentRecords, note: T('cards.segmentNote'), color: '#aa87f5' },
  ]
})

// ---------- 图表:雷达活动规律(文档 2.4) ----------
const radarHourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1 } }),
  yAxis: valAxis(T('chart.activityCount')),
  series: [barSeries(T('chart.radarActivity'), data.value.radar.hourMain, ACCENT)],
}))
const modeDistOption = computed(() => ({
  tooltip: { ...TOOLTIP_ITEM, formatter: T('chart.timesFmt', { b: '{b}', c: '{c}', d: '{d}' }) },
  legend: legend(),
  series: [
    {
      type: 'pie',
      radius: ['40%', '66%'],
      center: ['50%', '54%'],
      label: { color: '#a6b0c0' },
      data: data.value.radar.modeDist.labels.map((l, i) => ({
        name: l,
        value: data.value.radar.modeDist.values[i],
        itemStyle: { color: PALETTE[i % PALETTE.length] },
      })),
    },
  ],
}))
const radarMonthlyOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  // 图例置于底部:置于顶部会与面板标题(左上)和图表区重叠
  legend: legend({ top: 'auto', bottom: 0, left: 'center', right: 'auto' }),
  grid: { ...GRID, bottom: 62 },
  xAxis: catAxis(data.value.radar.monthly.labels),
  yAxis: [valAxis(T('chart.activityCount')), valAxis(T('chart.durationHours'), { splitLine: { show: false } })],
  series: [
    barSeries(T('chart.radarActivity'), data.value.radar.monthly.counts, ACCENT),
    lineSeries(T('chart.durationHours'), data.value.radar.monthly.hours, '#e6b01d', { yAxisIndex: 1 }),
  ],
}))
const radarDailyOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID },
  xAxis: catAxis(data.value.radar.daily.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 4, formatter: (v) => v.slice(5) } }),
  yAxis: valAxis(T('chart.activityCount')),
  series: [lineSeries(T('chart.radarActivity'), data.value.radar.daily.values, '#e6b01d', { areaStyle: { color: 'rgba(230,176,29,0.12)' } })],
}))
const radarWeekdayOption = computed(() => {
  const v = data.value.radar.weekday
  const work = v.slice(0, 5).reduce((s, x) => s + x, 0)
  const rest = v.slice(5).reduce((s, x) => s + x, 0)
  return {
    tooltip: { ...TOOLTIP_ITEM, formatter: T('chart.timesFmt', { b: '{b}', c: '{c}', d: '{d}' }) },
    legend: legend(),
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['50%', '54%'],
        label: { color: '#a6b0c0' },
        data: [
          { name: T('chart.workday'), value: work, itemStyle: { color: ACCENT } },
          { name: T('chart.restday'), value: rest, itemStyle: { color: '#e6b01d' } },
        ],
      },
    ],
  }
})
const paramHistOption = (param) => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID, left: 44, bottom: 62 },
  xAxis: catAxis(param.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0, rotate: 26 } }),
  yAxis: valAxis(T('chart.observations')),
  series: param.series.map((s, i) => ({
    name: s.name,
    type: 'bar',
    stack: 'total',
    data: s.data,
    itemStyle: { color: PALETTE[i % PALETTE.length] },
    barMaxWidth: 26,
  })),
})
const rfOption = computed(() => paramHistOption(data.value.radar.rf))
const priOption = computed(() => paramHistOption(data.value.radar.pri))
const pwOption = computed(() => paramHistOption(data.value.radar.pw))
// RF(GHz)、PRI(μs)、PW(μs)量纲不同,各用独立数值轴展示绝对值(不归一化,避免抹掉漂移量)
const paramTrendOption = computed(() => {
  const pt = data.value.radar.paramTrend
  const axis = (name, color, position = 'left', offset = 0, hideSplit = false) =>
    valAxis(name, {
      position,
      offset,
      nameTextStyle: { color, fontSize: 14 },
      axisLabel: { color, fontSize: 14 },
      axisLine: { show: true, lineStyle: { color } },
      splitLine: hideSplit ? { show: false } : { lineStyle: { color: '#16273d' } },
    })
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 62, right: 118 },
    xAxis: catAxis(pt.labels),
    yAxis: [
      axis('RF GHz', ACCENT),
      axis('PRI μs', '#5298ff', 'right', 0, true),
      axis('PW μs', '#17c7bb', 'right', 62, true),
    ],
    series: [
      lineSeries('RF', pt.rf, ACCENT),
      lineSeries('PRI', pt.pri, '#5298ff', { yAxisIndex: 1 }),
      lineSeries('PW', pt.pw, '#17c7bb', { yAxisIndex: 2 }),
    ],
  }
})

// ---------- 图表:通信活动规律(文档 2.5) ----------
const signalOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 60, bottom: 62 },
  xAxis: catAxis(data.value.comm.signalDist.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0, rotate: 22 } }),
  yAxis: valAxis(T('chart.occurrences')),
  series: [barSeries(T('chart.signalOccurrences'), data.value.comm.signalDist.values, '#5298ff')],
}))
const fixedHopOption = computed(() => ({
  tooltip: { ...TOOLTIP_ITEM, formatter: T('chart.timesFmt', { b: '{b}', c: '{c}', d: '{d}' }) },
  legend: legend(),
  series: [
    {
      type: 'pie',
      radius: ['40%', '66%'],
      center: ['50%', '54%'],
      label: { color: '#a6b0c0' },
      data: [
        { name: data.value.comm.fixedVsHop.labels[0], value: data.value.comm.fixedVsHop.values[0], itemStyle: { color: '#5298ff' } },
        { name: data.value.comm.fixedVsHop.labels[1], value: data.value.comm.fixedVsHop.values[1], itemStyle: { color: '#17c7bb' } },
      ],
    },
  ],
}))

// ---------- 轨迹电磁关联(文档 2.6) ----------
const trackOptions = computed(() => [
  { id: data.value.trackLink.track.trackId, label: `${data.value.trackLink.track.trackId} · ${data.value.trackLink.track.targetId} · ${data.value.trackLink.track.model}` },
  { id: 'TR-260814-2', label: `TR-260814-2 · FT-260819 · RC-135V` },
  { id: 'TR-260814-3', label: `TR-260814-3 · FT-260822 · MQ-9` },
])
const linkAreas = computed(() => AREAS.filter((a) => a.kind === 'task').slice(0, 1))
const linkTracks = computed(() => {
  const go = routeById('RT-01')
  const back = routeById('RT-07')
  const area = linkAreas.value[0]
  return [
    { name: go.name, coords: go.coords, color: '#5298ff', width: 2 },
    { name: '任务区域内活动轨迹', coords: orbitCoords(area.center, { kind: 'eight', rx: 0.4, ry: 0.22, turns: 3, rot: -0.3, steps: 30 }), color: ACCENT, width: 1.8 },
    { name: back.name, coords: back.coords, color: '#17c7bb', width: 2, dashed: true },
  ]
})
const linkPoints = computed(() => [
  { name: airportById('AP-CMN').name, lon: airportById('AP-CMN').lon, lat: airportById('AP-CMN').lat, kind: 'airport' },
])
const linkProfileOption = computed(() => {
  const p = data.value.trackLink.track.profile
  // 事件时间(08:00 起每 30 分钟一格)折算到剖面下标,便于对照高度与电磁事件
  const events = p.labels.map(() => 0)
  data.value.trackLink.track.events.forEach((e) => {
    const h = +e.time.slice(0, 2)
    const m = +e.time.slice(3, 5)
    const idx = (h - 8) * 2 + (m >= 30 ? 1 : 0)
    if (idx >= 0 && idx < events.length) events[idx] += 1
  })
  return {
    tooltip: { ...TOOLTIP },
    // 双 Y 轴的第二轴名绘制在右上角,图例同样置顶会互相压字,因此图例移至底部
    legend: legend({ top: 'auto', bottom: 0, left: 'center', right: 'auto' }),
    grid: { ...GRID, bottom: 62 },
    xAxis: catAxis(p.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 3 } }),
    yAxis: [valAxis(T('chart.altitude')), valAxis(T('chart.eventCount'), { splitLine: { show: false }, minInterval: 1 })],
    series: [
      barSeries(T('chart.altitude'), p.alt, 'rgba(239,119,119,0.55)', { barMaxWidth: 14 }),
      lineSeries(T('chart.eventCount'), events, '#e6b01d', { yAxisIndex: 1, symbolSize: 7 }),
    ],
  }
})
const linkStageOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  legend: legend(),
  grid: { ...GRID, bottom: 78 },
  xAxis: catAxis(data.value.trackLink.stages, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0, rotate: 26 } }),
  yAxis: valAxis(T('chart.statusRecords')),
  series: [
    barSeries(T('chart.radarStatusRecords'), data.value.trackLink.stageRadar, ACCENT),
    barSeries(T('chart.commStatusRecords'), data.value.trackLink.stageComm, '#5298ff'),
  ],
}))

// ---------- 区域频率活动(文档 2.7) ----------
const freqCards = computed(() => {
  const f = data.value.areaFreq
  return [
    { label: T('freq.totalLabel'), value: T('freq.unitItems', { n: f.totals.total }), note: T('freq.unitBands', { n: f.totals.bands }), color: ACCENT },
    { label: T('freq.radarFreq'), value: f.totals.radarFreq, note: T('chart.radarFreqObs'), color: '#e6b01d' },
    { label: T('freq.commFreq'), value: f.totals.commFreq, note: T('chart.commFreqObs'), color: '#5298ff' },
    { label: T('freq.newFreq'), value: T('freq.unitItems', { n: 2 }), note: f.periodCompare.newFreq, color: '#17c7bb' },
  ]
})
const freqHeatOption = computed(() => {
  const m = data.value.areaFreq.matrix
  const max = Math.max(...m.data.flat())
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => `${m.freqs[p.value[0]]}<br/>${m.periods[p.value[1]]}${T('chart.heatTip', { n: p.value[2] })}`,
    },
    grid: { left: 138, right: 30, top: 16, bottom: 62 },
    xAxis: catAxis(m.periods),
    yAxis: catAxis(m.freqs, { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
    visualMap: heatVisualMap(max, { orient: 'vertical', left: 6, top: 'center', itemHeight: 90 }),
    series: [
      {
        type: 'heatmap',
        data: m.freqs.flatMap((f, fi) => m.periods.map((_, pi) => [fi, pi, m.data[fi][pi]])),
        itemStyle: { borderColor: '#16161a', borderWidth: 1 },
      },
    ],
  }
})

// ---------- 3.3.2 雷达开关机区域热力分布 & 通信调制/频率/带宽规律 ----------
const RADAR_SWITCH_AREAS = ['任务区A1 巡逻区', '任务区A2 侦察区', '任务区B1 监视区', '任务区B2 待战区', '乌季达-特莱姆森边境', '直布罗陀监视区', '反潜任务区C1', '地中海西部D1']
const RADAR_SWITCH_PHASES = ['开机搜索', '转入跟踪', '火控照射', '间歇辐射', '关机静默']
const RADAR_SWITCH_MATRIX = [
  [28, 19, 8, 14, 11],
  [24, 15, 4, 21, 16],
  [31, 24, 12, 16, 10],
  [18, 11, 5, 19, 25],
  [34, 29, 17, 13, 22],
  [26, 16, 6, 18, 9],
  [21, 12, 2, 15, 8],
  [19, 13, 4, 11, 14],
]
const radarSwitchHeatOption = computed(() => {
  const pts = []
  RADAR_SWITCH_AREAS.forEach((_, yi) => {
    RADAR_SWITCH_PHASES.forEach((__, xi) => {
      pts.push([xi, yi, RADAR_SWITCH_MATRIX[yi][xi]])
    })
  })
  return {
    tooltip: {
      ...TOOLTIP_ITEM,
      formatter: (p) => `${RADAR_SWITCH_AREAS[p.value[1]]}<br/>${RADAR_SWITCH_PHASES[p.value[0]]}：<b>${p.value[2]} 次</b>`,
    },
    grid: { left: 132, right: 20, top: 14, bottom: 44 },
    xAxis: catAxis(RADAR_SWITCH_PHASES, { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
    yAxis: catAxis(RADAR_SWITCH_AREAS, { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
    visualMap: heatVisualMap(34, { orient: 'vertical', left: 2, top: 'center', itemHeight: 82 }),
    series: [
      {
        type: 'heatmap',
        data: pts,
        label: { show: true, color: '#f1f5f9', fontSize: 14 },
        itemStyle: { borderColor: '#16161a', borderWidth: 1 },
      },
    ],
  }
})
const radarSwitchRows = [
  { area: '乌季达-特莱姆森边境', radar: 'AN/APG-83 / APG-68(V)9', onZone: '距边境 38~55 km 开机搜索', offZone: '低空折返后距境 18 km 静默', rate: '4.6 次/架次' },
  { area: '任务区B1 监视走廊', radar: 'AN/ALR-46 / EL/M-2075', onZone: '爬升至 9000m 后持续开机', offZone: '切入备用巡航扇区短暂关机', rate: '2.8 次/架次' },
  { area: '任务区A1 巡逻空域', radar: 'AN/APQ-159 / AN/APG-66', onZone: '进入跑道形巡逻北端开机', offZone: '南段返航滑降阶段关机', rate: '3.2 次/架次' },
  { area: '任务区B2 待战空域', radar: '20F-ECM / EL/M-2022', onZone: '突发抵近演练前 6 分钟开机', offZone: '待战盘旋期以间歇/静默为主', rate: '5.1 次/架次' },
  { area: '任务区A2 侦察空域', radar: 'EL/M-2022 / SAR 合成孔径', onZone: '沿边纵深切线方向开启测绘', offZone: '完成扫描条带即转入被动接收', rate: '3.9 次/架次' },
  { area: '反潜任务区C1', radar: 'AN/APS-143 海面搜索雷达', onZone: '2000m 以下低空往返段持续开机', offZone: '拉升返航离场后关机', rate: '2.1 次/架次' },
]

const commModBwRows = [
  { modulation: 'Link16 TDMA/MSK', freqBand: '960 ~ 1215 MHz (L波段)', bandwidth: '3.0 MHz / 跳', radio: 'MIDS-JTRS 战术数据链', pattern: '51频点伪随机跳频，多机协同态势分发期持续高占比' },
  { modulation: 'FHSS-MSK 跳频', freqBand: '225 ~ 400 MHz (UHF)', bandwidth: '25 kHz / 信道', radio: 'AN/ARC-210(V) / HAVE QUICK II', pattern: '抵近边境与编队截击期由定频切换为高速跳频' },
  { modulation: 'AM / FM 语音定频', freqBand: '118 ~ 137 MHz (VHF)', bandwidth: '8.33 / 25 kHz', radio: 'AN/ARC-164 / 空管电台', pattern: '起降进离场与本场指挥阶段固定频点使用，昼间密集' },
  { modulation: 'QPSK 宽带测控', freqBand: '4.4 ~ 5.0 GHz (C波段)', bandwidth: '8 ~ 20 MHz', radio: '苍鹭 TP 视距/卫通测控链', pattern: '无人机侦察回传光学/雷达载荷图像时宽带突增' },
  { modulation: 'BPSK / OQPSK', freqBand: '14.0 ~ 14.5 GHz (Ku波段)', bandwidth: '1.5 ~ 6 MHz', radio: 'G550 预警机 / 卫星通信链', pattern: '超视距长航时任务中作为主回传通道，驻留稳定' },
  { modulation: 'FSK / DPSK', freqBand: '30 ~ 88 MHz (VHF低段)', bandwidth: '25 ~ 50 kHz', radio: 'IDM-401 协同数据终端', pattern: '低空近距突防编队短突发报文，单次驻留 1.2~4.5s' },
]
const commModBwOption = computed(() => {
  const mods = ['Link16\nTDMA/MSK', 'UHF\nFHSS-MSK', 'VHF\nAM/FM', 'C波段\nQPSK', 'Ku卫通\nOQPSK', 'IDM\nFSK/DPSK']
  const counts = [148, 126, 94, 62, 54, 41]
  const bwKhz = [3000, 25, 25, 12000, 3600, 50]
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, left: 54, right: 58, bottom: 48, top: 40 },
    xAxis: catAxis(mods, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0 } }),
    yAxis: [
      valAxis('截获频次'),
      { ...valAxis('典型带宽(kHz)'), type: 'log', min: 10, max: 20000, splitLine: { show: false } },
    ],
    series: [
      barSeries('截获频次', counts, '#5298ff', { barMaxWidth: 28 }),
      lineSeries('典型带宽(kHz)', bwKhz, '#e6b01d', { yAxisIndex: 1, symbolSize: 7 }),
    ],
  }
})
const freqTimeOption = computed(() => {
  const m = data.value.areaFreq.matrix
  const rows = data.value.areaFreq.rows
  const radar = m.periods.map((_, pi) => rows.reduce((s, row, fi) => (row.type === 'radar' ? s + m.data[fi][pi] : s), 0))
  const comm = m.periods.map((_, pi) => rows.reduce((s, row, fi) => (row.type === 'comm' ? s + m.data[fi][pi] : s), 0))
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID },
    xAxis: catAxis(m.periods),
    yAxis: valAxis(T('chart.observations')),
    series: [
      { name: T('freq.radarFreq'), type: 'bar', stack: 'total', data: radar, itemStyle: { color: ACCENT }, barMaxWidth: 34 },
      { name: T('freq.commFreq'), type: 'bar', stack: 'total', data: comm, itemStyle: { color: '#5298ff' }, barMaxWidth: 34 },
    ],
  }
})
const freqCompareOption = computed(() => {
  const c = data.value.areaFreq.periodCompare
  return {
    tooltip: { ...TOOLTIP },
    legend: legend(),
    grid: { ...GRID, bottom: 46 },
    xAxis: catAxis(c.labels, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 0 } }),
    yAxis: valAxis(T('chart.observations')),
    series: [
      barSeries(T('freq.radarFreq'), c.radar, ACCENT, { barMaxWidth: 56 }),
      barSeries(T('freq.commFreq'), c.comm, '#5298ff', { barMaxWidth: 56 }),
    ],
  }
})

// ---------- 来源对象与状态(文档 2.8) ----------
const sourceTypeOption = computed(() => {
  const rows = data.value.sourceDetail
  const groups = [
    { name: t(`${P}.archive.selectRadar`), key: 'radar', color: ACCENT },
    { name: t(`${P}.archive.selectComm`), key: 'comm', color: '#5298ff' },
    { name: t(`${P}.col.fusedTrack`), key: 'target', color: '#17c7bb' },
  ]
  return {
    tooltip: { ...TOOLTIP_ITEM, formatter: T('chart.timesFmt', { b: '{b}', c: '{c}', d: '{d}' }) },
    legend: legend(),
    series: [
      {
        type: 'pie',
        radius: ['40%', '66%'],
        center: ['50%', '54%'],
        label: { color: '#a6b0c0' },
        data: groups.map((g) => ({
          name: g.name,
          value: rows.filter((x) => x.objectType === g.key).length,
          itemStyle: { color: g.color },
        })),
      },
    ],
  }
})
const sourcePosOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 90, bottom: 46 },
  xAxis: valAxis(T('chart.statusRecords')),
  yAxis: catAxis(data.value.trackLink.posStats.map((p) => p.level), { axisLabel: { color: '#a6b0c0', fontSize: 14 } }),
  series: [
    barSeries(T('chart.statusRecords'), data.value.trackLink.posStats.map((p) => p.count), '#7e5cf3', {
      barMaxWidth: 22,
      itemStyle: { color: '#7e5cf3', borderRadius: [0, 2, 2, 0] },
    }),
  ],
}))

// ---------- 对象档案(文档 2.1) ----------
const archiveKind = ref(['radar', 'comm', 'target'].includes(route.query.kind) ? route.query.kind : 'radar')
const archiveId = ref(archiveKind.value === 'radar' ? 'RE-261021' : archiveKind.value === 'comm' ? 'CT-262031' : 'FT-260814')
const archiveTab = ref('arc-overview')

const archiveOptions = computed(() => {
  if (archiveKind.value === 'radar') return RADAR_EMITTERS.map((e) => ({ id: e.id, label: `${e.id} · ${e.name} · ${e.ownerModel}` }))
  if (archiveKind.value === 'comm') return COMM_TARGETS.map((c) => ({ id: c.id, label: `${c.id} · ${c.name} · ${c.ownerModel}` }))
  return TARGETS.slice(0, 16).map((x) => ({ id: x.id, label: `${x.id} · ${x.name} · ${x.model}` }))
})

const radarArchive = computed(() => radarArchiveData(archiveKind.value === 'radar' ? archiveId.value : 'RE-261021'))
const commArchive = computed(() => commArchiveData(archiveKind.value === 'comm' ? archiveId.value : 'CT-262031'))
const targetArchive = computed(() => targetEmArchiveData(archiveKind.value === 'target' ? archiveId.value : 'FT-260814'))

const radarArchiveCards = computed(() => {
  const a = radarArchive.value
  return [
    { label: T('cards.radarModes'), value: T('cards.unitKinds', { n: a.modes.length }), note: T('archive.autoNote'), color: ACCENT },
    { label: T('cards.stateCount'), value: a.stateCount, note: T('cards.noteValidIntervals'), color: '#e6b01d' },
    { label: T('cards.activityDays'), value: a.activityDays, note: T('cards.noteByBizTime'), color: '#5298ff' },
    { label: T('cards.relatedTracks'), value: a.tracks, note: T('cards.tracksNote'), color: '#17c7bb' },
    { label: T('cards.firstSeen'), value: a.firstSeen.slice(0, 16), color: '#7e5cf3' },
    { label: T('cards.lastSeen'), value: a.lastSeen.slice(0, 16), color: '#35c3e6' },
  ]
})
const archiveHourOption = computed(() => ({
  tooltip: { ...TOOLTIP },
  grid: { ...GRID, left: 46 },
  xAxis: catAxis(HOURS, { axisLabel: { color: '#a6b0c0', fontSize: 14, interval: 1 } }),
  yAxis: valAxis(T('chart.activityCount')),
  series: [barSeries(T('chart.radarActivity'), radarArchive.value.hour, ACCENT)],
}))
const commArchiveCards = computed(() => {
  const a = commArchive.value
  const fixed = a.signals.filter((s) => s.mode === '定频').reduce((s, x) => s + x.count, 0)
  const hop = a.signals.filter((s) => s.mode === '跳频').reduce((s, x) => s + x.count, 0)
  return [
    { label: T('cards.commSignals'), value: T('cards.unitKinds', { n: a.signals.length }), note: T('archive.autoNote'), color: '#5298ff' },
    { label: T('cards.commStates'), value: a.stateCount, note: T('cards.noteValidIntervals'), color: ACCENT },
    { label: T('cards.fixedSignals'), value: fixed, note: T('col.fixHop'), color: '#e6b01d' },
    { label: T('cards.hopSignals'), value: hop, note: T('col.hopSet'), color: '#17c7bb' },
    { label: T('cards.mainDevice'), value: a.device, note: T('col.device'), color: '#7e5cf3' },
    { label: T('cards.freqRange'), value: a.freqRange, note: T('col.freq'), color: '#35c3e6' },
  ]
})
const targetArchiveCards = computed(() => {
  const a = targetArchive.value
  return [
    { label: T('cards.linkedTargets'), value: a.target.id, note: `${a.target.type} · ${a.target.model}`, color: ACCENT },
    { label: T('cards.trackStates'), value: a.rows.length, note: T('cards.trackStatesNote'), color: '#e6b01d' },
    { label: T('cards.relatedEmitter'), value: a.emitterId, note: T('cards.noteBySource'), color: '#5298ff' },
    { label: T('cards.relatedComm'), value: a.commId, note: T('cards.noteBySource'), color: '#17c7bb' },
    { label: T('cards.locatable'), value: a.rows.filter((x) => x.pos === POS.located).length, note: T('cards.locatableNote'), color: '#7e5cf3' },
    { label: T('cards.obsScope'), value: a.rows[0].time.slice(0, 10), note: a.rows[a.rows.length - 1].time.slice(0, 10), color: '#35c3e6' },
  ]
})

// 从来源明细进入对应对象档案(文档 2.8:用户可以进入对应对象档案)
const openArchiveFromSource = (row) => {
  if (!row || !row.objectType) return
  archiveKind.value = row.objectType === 'target' ? 'target' : row.objectType
  archiveId.value = row.objectType === 'target' ? 'FT-260814' : row.id
  view.value = 'archive'
  archiveTab.value = 'arc-overview'
}

// ---------- 状态与 URL 同步 ----------
// 注意:本项目 App.vue 以 route.fullPath 作为 keep-alive 缓存键(见 App.vue 的
// getCachedComponent),任何 router.replace({ query }) 都会改变 fullPath,
// 从而新建缓存包装组件并整体重建本视图 —— mode/analyzed 会被重置回任务列表。
// 因此本页不把页签状态写入 URL,页签状态仅保存在组件内。
</script>

<style scoped>
/* 概览结论三级分级(事实/规律/候选研判/边界) */
.em-cond-range {
  width: 158px;
}
.em-grades {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.em-grade-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.6;
  color: #c8d2e0;
  font-size: 14px;
}
.em-grade-item .el-tag {
  flex-shrink: 0;
  margin-top: 1px;
}
/* 结果区外层:必须是 flex 容器,否则 <div v-loading> 作为普通块级元素会打断
   .ip-page 的 flex 链,.ip-result 的 flex:1 失效并导致底部留白/内容被裁切 */
.ip-em .ip-result-wrap {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 分析条件条:参数设置与结果查看在同一界面(文档 2.3.1) */
.ip-em .ip-em-cond {
  flex: none;
  margin-bottom: 12px;
  padding: 10px 14px 12px;
  background: var(--custom-fill-color-light);
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
}
.em-cond-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.em-cond-title {
  position: relative;
  padding-left: 10px;
  font-weight: 500;
  color: var(--custom-text-color-primary);
}
.em-cond-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 12px;
  border-radius: 2px;
  background: #ef7777;
}
.em-cond-count {
  font-size: 14px;
  color: var(--custom-text-color-placeholder);
}
.em-cond-head .el-button {
  margin-left: auto;
}
.em-cond-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 8px 12px;
}
.em-cond-more {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--custom-border-color-lighter);
}
.em-cond-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.em-cond-field > span {
  font-size: 14px;
  color: var(--custom-text-color-secondary);
}
.em-cond-field :deep(.el-select) {
  width: 100%;
}
.em-cond-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 10px;
}

/* el-alert 深色适配(仅本页作用域):
   element-plus 默认用 --el-color-*-light-9 作为浅底提示条背景,而本项目深色主题里
   --custom-color-info-light-9 取的是浅蓝 #bfd6f0(其余 light-9 均为深色),
   info 类型因此出现"浅底 + 灰蓝字"的低对比度。这里按本页说明条的深色体例覆盖,
   不改动共享 theme.css,避免影响其他页面既有观感。 */
.ip-em :deep(.el-alert) {
  align-items: flex-start;
  padding: 8px 12px;
  border: 1px solid var(--custom-border-color-light);
  border-radius: 4px;
  background: var(--custom-fill-color-lighter);
}
.ip-em :deep(.el-alert .el-alert__content) {
  padding: 0;
}
.ip-em :deep(.el-alert .el-alert__title) {
  font-size: 14px;
  line-height: 20px;
  color: var(--custom-text-color-regular);
}
.ip-em :deep(.el-alert .el-alert__icon) {
  font-size: 14px;
  line-height: 20px;
  width: 16px;
  margin-right: 6px;
}
.ip-em :deep(.el-alert--warning) {
  border-color: var(--custom-color-warning-light-9);
}
.ip-em :deep(.el-alert--warning .el-alert__icon) {
  color: #e6b01d;
}
.ip-em :deep(.el-alert--info) {
  border-color: var(--custom-color-primary-light-8);
}
.ip-em :deep(.el-alert--info .el-alert__icon) {
  color: var(--custom-color-primary);
}
</style>
