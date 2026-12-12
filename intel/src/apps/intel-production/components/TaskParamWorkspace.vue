<template>
  <div class="tpw-root">
    <!-- ==================== 顶部：统一任务参数配置条（单入口通用筛选 + 专项参数） ==================== -->
    <div class="ip-card tpw-params-card">
      <div class="tpw-params-row">
        <span class="ip-section-title tpw-params-title" :style="{ '--ip-accent': typeMeta.color }">
          任务参数
        </span>

        <!-- 通用：分析时间范围 -->
        <div class="tpw-field">
          <label>时间范围 <i class="req">*</i></label>
          <el-date-picker
            v-model="draft.params.timeRange"
            type="daterange"
            size="small"
            value-format="YYYY-MM-DD"
            range-separator="~"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            style="width: 206px"
          />
          <div class="am-heat-presets">
            <button
              type="button"
              :class="{ 'is-active': activePreset === '30d' }"
              @click="applyTimePreset('30d')"
            >
              近30天
            </button>
            <button
              type="button"
              :class="{ 'is-active': activePreset === '90d' }"
              @click="applyTimePreset('90d')"
            >
              近90天
            </button>
            <button
              type="button"
              :class="{ 'is-active': activePreset === '180d' }"
              @click="applyTimePreset('180d')"
            >
              近半年
            </button>
          </div>
        </div>

        <i class="am-heat-sep" aria-hidden="true"></i>

        <!-- 通用对象筛选组件（仅保留结构化条件筛选，同时联动下方 GIS 热力图层） -->
        <div class="tpw-field">
          <label>{{ filterSchema.label }}</label>
          <UniversalSearchBar
            ref="searchBarRef"
            v-model:keyword="draft.params.objectKeyword"
            v-model:rules="draft.params.objectRules"
            :show-keyword="false"
            :fields="filterSchema.fields"
            :match-counter="previewActiveCount"
            :dialog-title="filterSchema.dialogTitle"
            :unit-label="previewUnitLabel"
          />
          <span v-if="!hasObjectRules" class="tpw-filter-empty">{{ filterSchema.emptyText }}</span>
        </div>

        <!-- 非对象类专项参数（仅在对应任务类型展示） -->
        <template v-if="task.type === 'route'">
          <i class="am-heat-sep" aria-hidden="true"></i>
          <div class="tpw-field">
            <label>航线归口</label>
            <div class="tpw-toggle-group">
              <button
                v-for="c in ROUTE_CATEGORIES"
                :key="c"
                type="button"
                class="tpw-toggle-chip"
                :class="{ 'is-active': (draft.params.routeCategories || []).includes(c) }"
                @click="toggleRouteCategory(c)"
              >
                {{ c }}
              </button>
            </div>
          </div>
          <div class="tpw-field">
            <label>最小航次</label>
            <el-input-number
              v-model="draft.params.minSorties"
              size="small"
              :min="5"
              :max="100"
              :step="5"
              controls-position="right"
              style="width: 84px"
            />
          </div>
        </template>

        <template v-else-if="task.type === 'airport'">
          <i class="am-heat-sep" aria-hidden="true"></i>
          <div class="tpw-field">
            <label>空军基地</label>
            <el-select
              v-model="airportNamesModel"
              size="small"
              multiple
              filterable
              :filter-method="onAirportFilter"
              collapse-tags
              collapse-tags-tooltip
              :max-collapse-tags="1"
              clearable
              :placeholder="`全部基地 (${AIRPORT_BASES.length}座)`"
              class="tpw-airport-select"
              @visible-change="onAirportDropdownVisible"
            >
              <el-option
                v-for="ap in filteredAirportBases"
                :key="ap.icao"
                :label="ap.name"
                :value="ap.name"
              >
                <div class="tpw-airport-opt">
                  <span>{{ ap.name }}</span>
                  <small class="mono">{{ ap.icao }}</small>
                </div>
              </el-option>
            </el-select>
          </div>
          <div class="tpw-field">
            <label>辐射半径</label>
            <el-input-number
              v-model="draft.params.radiusKm"
              size="small"
              :min="20"
              :max="250"
              :step="10"
              controls-position="right"
              style="width: 90px"
            />
            <span class="tpw-unit mono">km</span>
          </div>
        </template>

        <template v-else-if="task.type === 'em'">
          <i class="am-heat-sep" aria-hidden="true"></i>
          <div class="tpw-field">
            <label>载荷类型 <i class="req">*</i></label>
            <div class="tpw-toggle-group">
              <button
                type="button"
                class="tpw-toggle-chip"
                :class="{ 'is-active': (draft.params.payloadTypes || []).includes('radar') }"
                @click="togglePayloadType('radar')"
              >
                雷达辐射源
              </button>
              <button
                type="button"
                class="tpw-toggle-chip"
                :class="{ 'is-active': (draft.params.payloadTypes || []).includes('comm') }"
                @click="togglePayloadType('comm')"
              >
                通信载荷
              </button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- 已生效的任务通用筛选条件标签条（无条件时自动隐藏） -->
    <UniversalSearchTags
      v-model:rules="draft.params.objectRules"
      :fields="filterSchema.fields"
      @edit="openConditionDialog"
    />

    <!-- ==================== GIS 热力参考控制条（自动联动顶部时间范围与通用对象筛选，无重复搜索框） ==================== -->
    <div class="ip-card am-heat-bar" :class="{ 'is-radar-mode': heatFilter.enabled && heatMode === 'radar' }">
      <div class="am-heat-toggle">
        <el-switch v-model="heatFilter.enabled" size="small" />
        <div class="am-heat-mode-switch" role="tablist" aria-label="空间参考底图类型">
          <button
            type="button"
            role="tab"
            :aria-selected="heatMode === 'trajectory'"
            :class="{ 'is-active': heatMode === 'trajectory' }"
            :disabled="!heatFilter.enabled"
            @click="switchHeatMode('trajectory')"
          >
            目标轨迹参考
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="heatMode === 'radar'"
            :class="{ 'is-active': heatMode === 'radar' }"
            :disabled="!heatFilter.enabled"
            @click="switchHeatMode('radar')"
          >
            雷达开关机热力
          </button>
        </div>
      </div>

      <!-- 目标轨迹参考模式：支持在「热力模式 / 轨迹模式 / 叠加模式」间切换以辅助圈选分析区域 -->
      <template v-if="heatFilter.enabled && heatMode === 'trajectory'">
        <i class="am-heat-sep" aria-hidden="true"></i>
        <div class="am-radar-seg" role="group" aria-label="目标轨迹参考视图模式">
          <button
            type="button"
            :class="{ 'is-active': trajViewMode === 'heatmap' }"
            @click="trajViewMode = 'heatmap'"
          >
            热力模式
          </button>
          <button
            type="button"
            :class="{ 'is-active': trajViewMode === 'tracks' }"
            @click="trajViewMode = 'tracks'"
          >
            轨迹模式
          </button>
          <button
            type="button"
            :class="{ 'is-active': trajViewMode === 'both' }"
            @click="trajViewMode = 'both'"
          >
            热力+轨迹
          </button>
        </div>
        <span class="tpw-sync-hint">
          已联动顶部时间与筛选，切换视图辅助圈选区域
        </span>
      </template>

      <!-- 雷达开关机模式专属控制（开关机维度 + 区域空间关系 + 流向，直接合并在同一行） -->
      <template v-else-if="heatFilter.enabled && heatMode === 'radar'">
        <i class="am-heat-sep" aria-hidden="true"></i>
        <div class="am-radar-seg" role="group" aria-label="开关机事件展示">
          <button
            type="button"
            :class="{ 'is-active': radarFilter.eventMode === 'both' }"
            @click="radarFilter.eventMode = 'both'"
          >
            全部开关机
          </button>
          <button
            type="button"
            :class="{ 'is-active is-warm': radarFilter.eventMode === 'on' }"
            @click="radarFilter.eventMode = 'on'"
          >
            仅开机点
          </button>
          <button
            type="button"
            :class="{ 'is-active is-cool': radarFilter.eventMode === 'off' }"
            @click="radarFilter.eventMode = 'off'"
          >
            仅关机点
          </button>
        </div>

        <i class="am-heat-sep" aria-hidden="true"></i>

        <div class="am-heat-field">
          <label>区域筛选</label>
          <el-select
            v-model="radarFilter.scopeAreaIds"
            size="small"
            multiple
            collapse-tags
            collapse-tags-tooltip
            clearable
            :disabled="!taskAreas.length"
            :placeholder="taskAreas.length ? '全部空域（不限区域）' : '请先添加分析区域'"
            style="width: 170px; flex: 0 0 170px"
          >
            <el-option v-for="a in taskAreas" :key="a.id" :label="a.name" :value="a.id" />
          </el-select>
        </div>

        <div class="am-heat-field">
          <label>空间关系</label>
          <el-select
            v-model="radarFilter.spatialMode"
            size="small"
            :disabled="!radarFilter.scopeAreaIds.length"
            placeholder="选区后启用"
            style="width: 148px; flex: 0 0 148px"
          >
            <el-option
              v-for="m in RADAR_SPATIAL_MODES"
              :key="m.value"
              :label="m.label"
              :value="m.value"
            />
          </el-select>
        </div>

        <button
          v-if="!areaForm.isNew && areaForm.id"
          type="button"
          class="am-radar-pill"
          :class="{ 'is-active': isFocusedOnCurrentArea }"
          :title="isFocusedOnCurrentArea ? '取消限定当前区域，恢复全部空域' : `将开关机热力限定在「${areaForm.name}」内`"
          @click="toggleFocusCurrentArea"
        >
          {{ isFocusedOnCurrentArea ? `已聚焦：${areaForm.name}` : '聚焦当前区' }}
        </button>

        <button
          v-if="radarFilter.scopeAreaIds.length > 0"
          type="button"
          class="am-radar-pill"
          :class="{ 'is-active': radarFilter.showFlowLinks }"
          title="叠加所选区域命中的开机点 → 关机点虚线流向"
          @click="radarFilter.showFlowLinks = !radarFilter.showFlowLinks"
        >
          开关机流向
        </button>
      </template>

      <div class="am-heat-spacer"></div>

      <!-- 右侧热力 / 轨迹统计与图例 -->
      <div v-if="heatFilter.enabled && heatMode === 'trajectory'" class="am-heat-meta">
        <template v-if="trajViewMode === 'tracks'">
          <span class="am-heat-stat">参考轨迹 <b class="mono">{{ heatResult.trackCount }}</b> 条</span>
          <div class="am-track-legend">
            <span v-for="item in trackLegendTypes" :key="item.type" class="am-track-leg-item">
              <i :style="{ background: item.color }"></i>{{ item.type }}
            </span>
          </div>
        </template>
        <template v-else>
          <span v-if="trajViewMode === 'both'" class="am-heat-stat">
            轨迹 <b class="mono">{{ heatResult.trackCount }}</b> 条 ·
          </span>
          <span class="am-heat-stat">轨迹样本 <b class="mono">{{ heatResult.totalPoints.toLocaleString('zh-CN') }}</b> 点</span>
          <div class="am-heat-scale" title="轨迹核密度梯度（低密度 → 高密度热点）">
            <span>低</span>
            <i class="am-heat-ramp"></i>
            <span>高</span>
          </div>
        </template>
      </div>
      <div v-else-if="heatFilter.enabled && heatMode === 'radar'" class="am-heat-meta am-heat-meta--radar">
        <span class="am-radar-summary">
          辐射段 <b class="mono">{{ radarResult.sessionCount }}</b> 次<template v-if="radarFilter.scopeAreaIds.length"> · {{ activeSpatialLabel }}</template>
        </span>
        <i class="am-heat-sep" aria-hidden="true"></i>
        <div
          v-if="radarFilter.eventMode !== 'off'"
          class="am-heat-dual-item"
          title="雷达首点（开机点）暖色核密度梯度"
        >
          <span class="am-heat-stat">开机 <b class="mono is-warm">{{ radarResult.onCount }}</b></span>
          <i class="am-heat-ramp is-warm"></i>
        </div>
        <div
          v-if="radarFilter.eventMode !== 'on'"
          class="am-heat-dual-item"
          title="雷达末点（关机点）冷色核密度梯度"
        >
          <span class="am-heat-stat">关机 <b class="mono is-cool">{{ radarResult.offCount }}</b></span>
          <i class="am-heat-ramp is-cool"></i>
        </div>
      </div>
      <span v-else class="am-heat-off">热力图层已关闭</span>
    </div>

    <!-- ==================== 主体：左侧 GIS 地图 + 右侧本任务分析区域配置 ==================== -->
    <div class="am-grid">
      <!-- 左侧：GIS 地图（底图叠加热力梯度 + 自由手绘 & 多边形点选） -->
      <div class="ip-gis-wrap am-map">
        <AMapGis
          :areas="mapDisplayAreas"
          :points="airportRefPoints"
          :tracks="activeRefTracks"
          :links="activeRadarLinks"
          :heatmap-points="heatMode === 'trajectory' ? heatResult.points : []"
          :heatmap-layers="activeHeatmapLayers"
          :heatmap-visible="isHeatmapVisible"
          :interactive="drawing"
          :draw-mode="drawMode"
          :draft-coords="draftCoords"
          :draft-color="activeColor"
          :selected-area-id="areaForm.isNew ? '' : areaForm.id"
          :show-legend="false"
          :show-area-labels="true"
          height="100%"
          @draft-change="onDraftChange"
          @draft-complete="onDraftComplete"
          @draft-too-short="onDraftTooShort"
          @area-click="selectArea"
        />

        <!-- 手绘模式悬浮控制条 -->
        <div v-if="drawing" class="am-draw-bar">
          <div class="am-mode-switch">
            <button
              type="button"
              :class="{ 'is-active': drawMode === 'freehand' }"
              @click="switchDrawMode('freehand')"
            >
              <i class="iconfont icon-brush"></i>自由手绘
            </button>
            <button
              type="button"
              :class="{ 'is-active': drawMode === 'polygon' }"
              @click="switchDrawMode('polygon')"
            >
              <i class="iconfont icon-area"></i>多边形点选
            </button>
          </div>
          <span class="am-draw-hint">
            <template v-if="drawMode === 'freehand'">
              按住鼠标左键在地图拖动勾勒轮廓，松开自动闭合
            </template>
            <template v-else>
              点击地图依次加点，双击或点「完成闭合」结束（已选 {{ draftCoords.length }} 点）
            </template>
          </span>
          <div class="am-draw-ops">
            <el-button
              v-if="drawMode === 'polygon' && draftCoords.length > 0"
              size="small"
              @click="undoPoint"
            >
              撤销一点
            </el-button>
            <el-button
              v-if="drawMode === 'polygon' && draftCoords.length >= 3"
              size="small"
              type="primary"
              @click="finishPolygon"
            >
              完成闭合
            </el-button>
            <el-button v-if="draftCoords.length > 0" size="small" @click="clearDraft">清空</el-button>
            <el-button size="small" @click="exitDrawing">退出手绘</el-button>
          </div>
        </div>

        <!-- 非手绘态提示条 -->
        <span v-else class="ip-gis-tag">
          <template v-if="heatFilter.enabled && heatMode === 'radar'">
            暖色(红橙)：雷达开机点 · 冷色(青蓝)：雷达关机点{{ radarResult.topOnHotspot ? ` · 高频开机：${radarResult.topOnHotspot.name}` : '' }}
          </template>
          <template v-else-if="heatFilter.enabled && trajViewMode === 'tracks'">
            红色：任务区域 · 青色：普通区域 · 当前叠加 {{ heatResult.trackCount }} 条历史轨迹（可手绘圈选区域）
          </template>
          <template v-else>
            红色：任务区域 · 青色：普通区域{{ heatFilter.enabled && heatResult.topHotspots.length ? ` · 热力峰值：${heatResult.topHotspots[0].name}` : '' }}
          </template>
        </span>
      </div>

      <!-- 右侧：本任务分析区域列表 + 区域手绘与属性编辑 -->
      <div class="am-side">
        <div class="ip-card am-list-card">
          <header class="am-card-head am-list-head">
            <div class="am-list-head-left">
              <span class="ip-section-title" style="--ip-accent: #17c7bb; white-space: nowrap">分析区域</span>
              <span class="ip-count-pill">
                <template v-if="taskAreas.length">已设 <b>{{ taskAreas.length }}</b> 个</template>
                <template v-else>{{ task.type === 'area' ? '待划定' : '全战区' }}</template>
              </span>
            </div>
            <div class="am-list-head-ops">
              <el-dropdown trigger="click" @command="addPresetArea">
                <el-button size="small">常用空域</el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item
                      v-for="pa in PRESET_AREAS"
                      :key="pa.id"
                      :command="pa.id"
                    >
                      <div class="tpw-preset-item">
                        <span>{{ pa.name }}</span>
                        <span class="tpw-preset-meta">
                          <el-tag size="small" :type="pa.kind === 'task' ? 'danger' : 'info'" effect="plain">
                            {{ pa.kind === 'task' ? (pa.taskKind || '任务区') : '普通区' }}
                          </el-tag>
                          <i v-if="hasAreaId(pa.id)" class="iconfont icon-check-mark tpw-preset-added"></i>
                        </span>
                      </div>
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-button size="small" type="primary" @click="startNewDraw">
                <i class="iconfont icon-brush"></i>手绘区域
              </el-button>
            </div>
          </header>

          <div class="am-table-wrap">
            <el-table
              v-if="taskAreas.length"
              :data="taskAreas"
              size="small"
              height="100%"
              highlight-current-row
              :row-class-name="({ row }) => (!areaForm.isNew && row.id === areaForm.id ? 'is-selected-row' : '')"
              @row-click="selectArea"
            >
              <el-table-column prop="name" label="区域名称" min-width="125" show-overflow-tooltip />
              <el-table-column label="类型" width="112" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.kind === 'task' ? 'danger' : 'info'" size="small" effect="plain">
                    {{ row.kind === 'task' ? (row.taskKind || '任务区') : '普通区' }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="118" fixed="right">
                <template #default="{ row }">
                  <div class="am-row-ops">
                    <el-button link type="primary" size="small" @click.stop="redrawArea(row)">重绘</el-button>
                    <el-button link type="danger" size="small" @click.stop="removeTaskArea(row.id)">移除</el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>

            <div v-else class="tpw-empty-areas">
              <p v-if="task.type === 'area'">
                尚未设置分析区域。点击上方「手绘区域」参照左侧热力图直接勾勒范围，或从「常用空域」快速载入。
              </p>
              <p v-else>
                当前未限定空间区域（默认覆盖全战区）。如需聚焦特定空域，可点击「手绘区域」或「常用空域」添加。
              </p>
            </div>
          </div>
        </div>

        <div class="ip-card am-form-card">
          <header class="am-card-head am-form-head">
            <span class="ip-section-title" :style="{ '--ip-accent': activeColor }">
              {{ areaForm.isNew ? '划定新分析区域' : `编辑区域 · ${areaForm.name || areaForm.id}` }}
            </span>
            <el-tag v-if="drawing" size="small" type="warning" effect="plain">手绘中</el-tag>
          </header>

          <div class="am-form-body">
            <!-- 手绘边界状态面板 -->
            <div class="am-sketch-box" :class="{ 'is-active': drawing, 'is-ready': effectiveCoords.length >= 3 }">
              <div class="am-sketch-top">
                <span class="am-sketch-label">
                  <i class="iconfont icon-brush"></i>
                  手绘区域轮廓
                </span>
                <div class="am-sketch-btns">
                  <el-button
                    size="small"
                    :type="drawing ? 'warning' : 'primary'"
                    plain
                    @click="toggleDrawFromForm"
                  >
                    {{ drawing ? '退出手绘' : (effectiveCoords.length >= 3 ? '重新手绘' : '开始手绘') }}
                  </el-button>
                  <el-button
                    v-if="draftCoords.length > 0"
                    size="small"
                    link
                    type="danger"
                    @click="clearDraft"
                  >
                    清除草稿
                  </el-button>
                </div>
              </div>

              <div v-if="effectiveCoords.length >= 3" class="am-geo-metrics">
                <div><span>轮廓顶点</span><b class="mono">{{ effectiveCoords.length }} 个</b></div>
                <div><span>几何中心</span><b class="mono">{{ geoStats.centerText }}</b></div>
                <div><span>估算面积</span><b class="mono">{{ geoStats.areaText }}</b></div>
              </div>
              <div
                v-if="heatMode === 'radar' && effectiveCoords.length >= 3"
                class="am-radar-zone-stats"
              >
                <div class="am-rz-grid">
                  <div><span>区内开机</span><b class="mono is-warm">{{ polygonRadarStats.onInCount }} 次</b></div>
                  <div><span>区内关机</span><b class="mono is-cool">{{ polygonRadarStats.offInCount }} 次</b></div>
                  <div><span>完整开关</span><b class="mono">{{ polygonRadarStats.bothInCount }} 次</b></div>
                  <div><span>跨区进出</span><b class="mono">{{ polygonRadarStats.crossCount }} 次</b></div>
                </div>
                <div class="am-rz-foot">
                  <span class="am-rz-tendency">
                    {{ polygonRadarStats.tendency }} · {{ polygonRadarStats.topEmitter }}
                  </span>
                  <button
                    v-if="!areaForm.isNew && areaForm.id"
                    type="button"
                    class="am-rz-link"
                    @click="toggleFocusCurrentArea"
                  >
                    {{ isFocusedOnCurrentArea ? '取消区域筛选' : '按此区筛热力' }}
                  </button>
                </div>
              </div>
              <p v-else-if="effectiveCoords.length < 3" class="am-sketch-empty">
                {{
                  drawing
                    ? (drawMode === 'freehand'
                      ? '请在左侧地图按住鼠标左键自由勾勒区域边界，松开自动闭合。'
                      : `已点选 ${draftCoords.length} 个顶点，至少需要 3 个顶点闭合区域。`)
                    : '尚未绘制边界，点击「开始手绘」在左侧地图直接勾勒空域范围。'
                }}
              </p>
            </div>

            <!-- 区域属性表单 -->
            <div class="am-form-grid">
              <div class="am-field span-2">
                <label>区域名称 <i class="req">*</i></label>
                <el-input v-model="areaForm.name" size="small" placeholder="例如：贝沙尔前沿电子警戒区" />
              </div>
              <div class="am-field">
                <label>区域性质</label>
                <el-select v-model="areaForm.kind" size="small" style="width: 100%">
                  <el-option label="任务区域" value="task" />
                  <el-option label="普通区域" value="normal" />
                </el-select>
              </div>
              <div class="am-field">
                <label>任务类型</label>
                <el-select v-model="areaForm.taskKind" size="small" :disabled="areaForm.kind !== 'task'" style="width: 100%">
                  <el-option v-for="tk in TASK_KINDS" :key="tk" :label="tk" :value="tk" />
                </el-select>
              </div>
              <div class="am-field span-2">
                <label>区域说明</label>
                <el-input v-model="areaForm.note" size="small" placeholder="空域用途与分析关注点" />
              </div>
            </div>
          </div>

          <footer class="am-form-foot">
            <el-button v-if="areaForm.isNew && taskAreas.length > 0" size="small" @click="cancelNew">取消</el-button>
            <el-button
              size="small"
              type="primary"
              :disabled="areaForm.isNew && draftCoords.length < 3"
              @click="handleSaveArea"
            >
              {{ areaForm.isNew ? '确认添加区域' : '保存区域修改' }}
            </el-button>
          </footer>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import AMapGis from './AMapGis.vue'
import UniversalSearchBar from './UniversalSearchBar.vue'
import UniversalSearchTags from './UniversalSearchTags.vue'
import { TASK_KINDS, TYPE_COLORS } from '../data/world.js'
import { queryTrajectoryHeatmap } from '../data/heatmap.js'
import {
  queryRadarSwitchHeatmap,
  RADAR_SPATIAL_MODES,
  summarizePolygonRadarSwitch,
} from '../data/radarSwitchHeatmap.js'
import { getTaskFilterSchema } from '../data/taskFilterSchema.js'
import { countConditions, summarizeRules } from '../utils/conditionQuery.js'
import { fmtCoord } from '../utils/geo.js'
import {
  AIRPORT_BASES,
  PRESET_AREAS,
  ROUTE_CATEGORIES,
  TASK_TYPES,
  TASK_TYPE_MAP,
  cloneArea,
} from '../store/tasks.js'

const props = defineProps({
  task: { type: Object, required: true },
  draft: { type: Object, required: true },
})

const searchBarRef = ref(null)

const typeMeta = computed(() => TASK_TYPE_MAP[props.task?.type] || TASK_TYPES[0])
const filterSchema = computed(() => getTaskFilterSchema(props.task?.type))

// ==================== 顶部任务参数辅助 ====================
const activePreset = computed(() => {
  const [s, e] = props.draft?.params?.timeRange || []
  if (s === '2026-09-01' && e === '2026-09-30') return '30d'
  if (s === '2026-07-01' && e === '2026-09-30') return '90d'
  if (s === '2026-04-01' && e === '2026-09-30') return '180d'
  return ''
})

const applyTimePreset = (key) => {
  if (key === '30d') props.draft.params.timeRange = ['2026-09-01', '2026-09-30']
  else if (key === '90d') props.draft.params.timeRange = ['2026-07-01', '2026-09-30']
  else props.draft.params.timeRange = ['2026-04-01', '2026-09-30']
}

const toggleRouteCategory = (cat) => {
  const cur = Array.isArray(props.draft.params.routeCategories) ? [...props.draft.params.routeCategories] : []
  const idx = cur.indexOf(cat)
  if (idx > -1) {
    if (cur.length <= 1) {
      ElMessage.info('至少保留一种航线归口类型')
      return
    }
    cur.splice(idx, 1)
  } else {
    cur.push(cat)
  }
  props.draft.params.routeCategories = cur
}

const togglePayloadType = (pt) => {
  const cur = Array.isArray(props.draft.params.payloadTypes) ? [...props.draft.params.payloadTypes] : []
  const idx = cur.indexOf(pt)
  if (idx > -1) {
    if (cur.length <= 1) {
      ElMessage.warning('请至少保留一种载荷类型（雷达或通信）')
      return
    }
    cur.splice(idx, 1)
  } else {
    cur.push(pt)
  }
  props.draft.params.payloadTypes = cur
}

// ==================== 任务自有分析区域 ====================
const taskAreas = computed(() => {
  if (!Array.isArray(props.draft?.params?.areas)) {
    props.draft.params.areas = []
  }
  return props.draft.params.areas
})

const syncAreaIds = () => {
  props.draft.params.areaIds = taskAreas.value.map((a) => a.id)
}

const hasAreaId = (id) => taskAreas.value.some((a) => a.id === id)

// 起降分析：空军基地独立下拉多选筛选（支持按中文名称或 ICAO 码过滤，空选覆盖全部基地）
const airportSearchQuery = ref('')
const filteredAirportBases = computed(() => {
  const q = airportSearchQuery.value.trim().toLowerCase()
  if (!q) return AIRPORT_BASES
  return AIRPORT_BASES.filter(
    (ap) => ap.name.toLowerCase().includes(q) || ap.icao.toLowerCase().includes(q)
  )
})
const onAirportFilter = (q) => {
  airportSearchQuery.value = String(q || '')
}
const onAirportDropdownVisible = (visible) => {
  if (!visible) airportSearchQuery.value = ''
}

const airportNamesModel = computed({
  get() {
    return Array.isArray(props.draft?.params?.airportNames) ? props.draft.params.airportNames : []
  },
  set(val) {
    props.draft.params.airportNames = Array.isArray(val) ? [...val] : []
  },
})

const selectedAirportNames = computed(() =>
  props.task?.type === 'airport' ? airportNamesModel.value : []
)

// 起降分析任务在地图叠加已选空军基地标注点，便于直观参考空间范围
const airportRefPoints = computed(() => {
  if (props.task?.type !== 'airport') return []
  const names = selectedAirportNames.value
  const list = names.length ? AIRPORT_BASES.filter((ap) => names.includes(ap.name)) : AIRPORT_BASES
  return list.map((ap) => ({
    name: `${ap.name.replace(/空军基地|基地/, '')} (${ap.icao})`,
    lon: ap.lon,
    lat: ap.lat,
    kind: 'airport',
    color: '#38bdf8',
    size: 8,
  }))
})

const mapDisplayAreas = computed(() => taskAreas.value)

// ==================== 热力 / 轨迹参考图层控制（单入口联动顶部时间范围与通用对象筛选） ====================
const heatMode = ref(props.task?.type === 'em' ? 'radar' : 'trajectory')
// 目标轨迹参考子视图：'heatmap'(热力模式) | 'tracks'(轨迹模式) | 'both'(热力+轨迹)
const trajViewMode = ref('heatmap')

const heatFilter = reactive({
  enabled: true,
})

const radarFilter = reactive({
  eventMode: 'both',
  scopeAreaIds: [],
  spatialMode: 'any_in',
  showFlowLinks: false,
})

const effectiveTimeRange = computed(() => {
  const r = props.draft?.params?.timeRange
  return Array.isArray(r) && r.length === 2 && r[0] && r[1] ? r : ['2026-04-01', '2026-09-30']
})

const taskKeyword = computed(() => String(props.draft?.params?.objectKeyword || ''))
const taskRules = computed(() => props.draft?.params?.objectRules || null)
const hasObjectRules = computed(() => countConditions(taskRules.value) > 0)

const switchHeatMode = (mode) => {
  if (heatMode.value === mode) return
  heatMode.value = mode
}

const heatResult = computed(() =>
  queryTrajectoryHeatmap({
    keyword: taskKeyword.value,
    rules: taskRules.value,
    airportNames: selectedAirportNames.value,
    timeRange: effectiveTimeRange.value,
  })
)

const radarResult = computed(() =>
  queryRadarSwitchHeatmap({
    keyword: taskKeyword.value,
    rules: taskRules.value,
    timeRange: effectiveTimeRange.value,
    eventMode: radarFilter.eventMode,
    areas: taskAreas.value,
    scopeAreaIds: radarFilter.scopeAreaIds,
    spatialMode: radarFilter.spatialMode,
  })
)

const radarBaseResult = computed(() =>
  queryRadarSwitchHeatmap({
    keyword: taskKeyword.value,
    rules: taskRules.value,
    timeRange: effectiveTimeRange.value,
    eventMode: 'both',
    areas: taskAreas.value,
    scopeAreaIds: [],
    spatialMode: 'any_in',
  })
)

const activeHeatmapLayers = computed(() => {
  if (heatMode.value !== 'radar') return []
  const layers = []
  if (radarResult.value.onPoints.length) {
    layers.push({ points: radarResult.value.onPoints, palette: 'warm' })
  }
  if (radarResult.value.offPoints.length) {
    layers.push({ points: radarResult.value.offPoints, palette: 'cool' })
  }
  return layers
})

const isHeatmapVisible = computed(() => {
  if (!heatFilter.enabled) return false
  if (heatMode.value === 'radar') return true
  return trajViewMode.value === 'heatmap' || trajViewMode.value === 'both'
})

const activeRefTracks = computed(() => {
  if (!heatFilter.enabled || heatMode.value !== 'trajectory') return []
  if (trajViewMode.value !== 'tracks' && trajViewMode.value !== 'both') return []
  return heatResult.value.tracks || []
})

const trackLegendTypes = computed(() =>
  (heatResult.value.matchedTypes || []).slice(0, 4).map((tp) => ({
    type: tp,
    color: TYPE_COLORS[tp] || '#64b8ff',
  }))
)

const activeRadarLinks = computed(() => {
  if (!heatFilter.enabled || heatMode.value !== 'radar') return []
  if (!radarFilter.scopeAreaIds.length || !radarFilter.showFlowLinks) return []
  return radarResult.value.flowLinks
})

const activeSpatialLabel = computed(
  () => RADAR_SPATIAL_MODES.find((m) => m.value === radarFilter.spatialMode)?.label || ''
)

const previewUnitLabel = computed(() =>
  heatFilter.enabled && heatMode.value === 'radar' ? '次辐射段' : '条轨迹样本'
)

const previewActiveCount = (draftRules) => {
  if (heatFilter.enabled && heatMode.value === 'radar') {
    return queryRadarSwitchHeatmap({
      keyword: taskKeyword.value,
      rules: draftRules,
      timeRange: effectiveTimeRange.value,
      eventMode: radarFilter.eventMode,
      areas: taskAreas.value,
      scopeAreaIds: radarFilter.scopeAreaIds,
      spatialMode: radarFilter.spatialMode,
    }).sessionCount
  }
  return queryTrajectoryHeatmap({
    keyword: taskKeyword.value,
    rules: draftRules,
    airportNames: selectedAirportNames.value,
    timeRange: effectiveTimeRange.value,
  }).totalPoints
}

const openConditionDialog = () => {
  searchBarRef.value?.openDialog?.()
}

// ==================== 手绘与区域编辑表单 ====================
const drawing = ref(false)
const drawMode = ref('freehand')
const draftCoords = ref([])

const areaForm = reactive({
  isNew: true,
  id: '',
  name: '',
  kind: 'task',
  taskKind: '巡逻',
  note: '',
  coords: [],
})

const activeColor = computed(() => (areaForm.kind === 'task' ? '#ef7777' : '#17c7bb'))

const effectiveCoords = computed(() => (draftCoords.value.length >= 3 ? draftCoords.value : areaForm.coords))

function calcCentroid(coords) {
  if (!coords?.length) return [-5.0, 32.0]
  const lon = coords.reduce((s, c) => s + c[0], 0) / coords.length
  const lat = coords.reduce((s, c) => s + c[1], 0) / coords.length
  return [+lon.toFixed(3), +lat.toFixed(3)]
}

function calcAreaKm2(coords) {
  if (!coords || coords.length < 3) return 0
  const avgLatRad = ((coords.reduce((s, c) => s + c[1], 0) / coords.length) * Math.PI) / 180
  const kx = 111.32 * Math.cos(avgLatRad)
  const ky = 110.57
  let sum = 0
  for (let i = 0; i < coords.length; i++) {
    const [x1, y1] = coords[i]
    const [x2, y2] = coords[(i + 1) % coords.length]
    sum += (x1 * kx) * (y2 * ky) - (x2 * kx) * (y1 * ky)
  }
  return Math.round(Math.abs(sum) / 2)
}

const geoStats = computed(() => {
  const coords = effectiveCoords.value
  if (coords.length < 3) return { centerText: '—', areaText: '—' }
  const c = calcCentroid(coords)
  const area = calcAreaKm2(coords)
  return {
    centerText: fmtCoord(c[0], c[1], 2),
    areaText: `${area.toLocaleString('zh-CN')} km²`,
  }
})

const polygonRadarStats = computed(() =>
  summarizePolygonRadarSwitch(effectiveCoords.value, radarBaseResult.value.matchedSessions)
)

const isFocusedOnCurrentArea = computed(
  () => !areaForm.isNew && Boolean(areaForm.id) && radarFilter.scopeAreaIds.length === 1 && radarFilter.scopeAreaIds[0] === areaForm.id
)

const toggleFocusCurrentArea = () => {
  if (areaForm.isNew || !areaForm.id) return
  if (isFocusedOnCurrentArea.value) {
    radarFilter.scopeAreaIds = []
  } else {
    radarFilter.scopeAreaIds = [areaForm.id]
  }
}

function nextAreaId() {
  const seq = taskAreas.value.length + 1
  return `TA-${Date.now().toString(36).slice(-3).toUpperCase()}-${seq}`
}

function resetAreaFormToNew() {
  drawing.value = false
  draftCoords.value = []
  areaForm.isNew = true
  areaForm.id = nextAreaId()
  areaForm.name = ''
  areaForm.kind = 'task'
  areaForm.taskKind = '巡逻'
  areaForm.note = ''
  areaForm.coords = []
}

function fillAreaForm(area) {
  if (!area) {
    resetAreaFormToNew()
    return
  }
  drawing.value = false
  draftCoords.value = []
  areaForm.isNew = false
  areaForm.id = area.id
  areaForm.name = area.name
  areaForm.kind = area.kind || 'task'
  areaForm.taskKind = area.taskKind || '巡逻'
  areaForm.note = area.note || ''
  areaForm.coords = (area.coords || []).map((c) => [...c])
}

// 切换任务时重置编辑器状态
watch(
  () => props.task?.id,
  () => {
    heatMode.value = props.task?.type === 'em' ? 'radar' : 'trajectory'
    radarFilter.scopeAreaIds = []
    radarFilter.showFlowLinks = false
    if (taskAreas.value.length) {
      fillAreaForm(taskAreas.value[0])
    } else {
      resetAreaFormToNew()
    }
  },
  { immediate: true }
)

const selectArea = (row) => fillAreaForm(row)

const startNewDraw = () => {
  const isRadar = heatMode.value === 'radar'
  const dominantType = (isRadar ? radarResult.value.matchedTypes[0] : heatResult.value.matchedTypes[0]) || ''
  const suggestedKind = dominantType === '反潜机'
    ? '反潜'
    : dominantType === '侦察机' || dominantType === '无人机'
      ? '侦察'
      : '巡逻'
  const [s, e] = effectiveTimeRange.value
  const ruleText = summarizeRules(taskRules.value, filterSchema.value.fields)
  const baseText = selectedAirportNames.value.length
    ? (selectedAirportNames.value.length <= 2
      ? selectedAirportNames.value.join('、')
      : `${selectedAirportNames.value.slice(0, 2).join('、')}等${selectedAirportNames.value.length}座基地`)
    : ''
  const filterParts = [baseText, taskKeyword.value.trim(), ruleText].filter(Boolean)
  const filterDesc = filterParts.length ? filterParts.join(' · ') : (isRadar ? '雷达开关机热力' : '全量目标')

  areaForm.isNew = true
  areaForm.id = nextAreaId()
  areaForm.name = ''
  areaForm.kind = 'task'
  areaForm.taskKind = suggestedKind
  areaForm.note = s && e
    ? `参考「${filterDesc}」${s.slice(5)}~${e.slice(5)} ${isRadar ? '开关机热力划定' : '热力划定'}`
    : (isRadar ? '参考雷达开关机双色热力手绘划定' : '参考轨迹热力梯度手绘划定')
  areaForm.coords = []
  draftCoords.value = []
  drawMode.value = 'freehand'
  drawing.value = true
  ElMessage.info(
    isRadar
      ? '已进入地图手绘模式：可参照暖色开机 / 冷色关机热点拖动勾勒轮廓'
      : '已进入地图手绘模式：可参照热力高密区按住左键拖动勾勒轮廓'
  )
}

const redrawArea = (row) => {
  fillAreaForm(row)
  draftCoords.value = []
  drawMode.value = 'freehand'
  drawing.value = true
  ElMessage.info(`正在为「${row.name}」重绘边界：按住左键在地图拖动勾勒`)
}

const switchDrawMode = (mode) => {
  drawMode.value = mode
  draftCoords.value = []
}

const toggleDrawFromForm = () => {
  if (drawing.value) {
    drawing.value = false
  } else {
    draftCoords.value = []
    drawing.value = true
  }
}

const exitDrawing = () => {
  drawing.value = false
}

const cancelNew = () => {
  drawing.value = false
  draftCoords.value = []
  if (taskAreas.value.length) fillAreaForm(taskAreas.value[0])
  else resetAreaFormToNew()
}

const onDraftChange = (coords) => {
  draftCoords.value = coords
}

const onDraftComplete = (coords) => {
  draftCoords.value = coords
  drawing.value = false
  if (areaForm.isNew && !areaForm.name.trim()) {
    areaForm.name = `自绘分析区 ${taskAreas.value.length + 1}`
  }
  if (heatMode.value === 'radar' && areaForm.isNew) {
    const st = summarizePolygonRadarSwitch(coords, radarBaseResult.value.matchedSessions)
    const [s, e] = effectiveTimeRange.value
    if (st.onInCount + st.offInCount > 0) {
      areaForm.note = `${st.tendency} · 落区开机 ${st.onInCount} / 关机 ${st.offInCount} 次${s && e ? `（${s.slice(5)}~${e.slice(5)}）` : ''}`
    }
    ElMessage.success(
      `已完成手绘轮廓（约 ${calcAreaKm2(coords).toLocaleString('zh-CN')} km²，落区开机 ${st.onInCount} 次 / 关机 ${st.offInCount} 次）`
    )
    return
  }
  ElMessage.success(`已完成手绘轮廓（${coords.length} 个顶点，约 ${calcAreaKm2(coords).toLocaleString('zh-CN')} km²）`)
}

const onDraftTooShort = () => {
  ElMessage.warning('请按住鼠标左键在地图上拖动勾勒区域轮廓，或切换为「多边形点选」')
}

const undoPoint = () => {
  if (draftCoords.value.length) {
    draftCoords.value = draftCoords.value.slice(0, -1)
  }
}

const finishPolygon = () => {
  if (draftCoords.value.length < 3) {
    ElMessage.warning('多边形至少需要 3 个顶点')
    return
  }
  onDraftComplete(draftCoords.value)
}

const clearDraft = () => {
  draftCoords.value = []
  if (areaForm.isNew) drawing.value = true
}

const commitAreaRecord = (silent = false) => {
  const coordsToSave = draftCoords.value.length >= 3 ? draftCoords.value : areaForm.coords
  if (coordsToSave.length < 3) return false
  const finalName = areaForm.name.trim() || `自绘分析区 ${taskAreas.value.length + 1}`
  const areaObj = {
    id: areaForm.id || nextAreaId(),
    name: finalName,
    kind: areaForm.kind,
    taskKind: areaForm.kind === 'task' ? areaForm.taskKind : undefined,
    color: activeColor.value,
    coords: coordsToSave.map((c) => [...c]),
    center: calcCentroid(coordsToSave),
    note: areaForm.note,
  }
  const idx = taskAreas.value.findIndex((a) => a.id === areaObj.id)
  if (idx > -1) {
    taskAreas.value.splice(idx, 1, areaObj)
  } else {
    taskAreas.value.push(areaObj)
  }
  syncAreaIds()
  areaForm.isNew = false
  areaForm.id = areaObj.id
  areaForm.name = areaObj.name
  areaForm.coords = areaObj.coords.map((c) => [...c])
  draftCoords.value = []
  drawing.value = false
  if (!silent) {
    ElMessage.success(idx > -1 ? `已更新分析区域「${areaObj.name}」` : `已添加分析区域「${areaObj.name}」`)
  }
  return true
}

const handleSaveArea = () => {
  const coordsToSave = draftCoords.value.length >= 3 ? draftCoords.value : areaForm.coords
  if (coordsToSave.length < 3) {
    drawing.value = true
    ElMessage.warning('请先在左侧地图手绘区域轮廓')
    return
  }
  if (!areaForm.name.trim()) {
    ElMessage.warning('请输入区域名称')
    return
  }
  commitAreaRecord(false)
}

const addPresetArea = (presetId) => {
  const existing = taskAreas.value.find((a) => a.id === presetId)
  if (existing) {
    fillAreaForm(existing)
    ElMessage.info(`「${existing.name}」已在当前任务分析区域中，已为你选中`)
    return
  }
  const preset = PRESET_AREAS.find((a) => a.id === presetId)
  if (!preset) return
  const cloned = cloneArea(preset)
  taskAreas.value.push(cloned)
  syncAreaIds()
  fillAreaForm(cloned)
  ElMessage.success(`已将常用空域「${cloned.name}」加入当前任务`)
}

const removeTaskArea = (id) => {
  const idx = taskAreas.value.findIndex((a) => a.id === id)
  if (idx === -1) return
  const removed = taskAreas.value[idx]
  taskAreas.value.splice(idx, 1)
  syncAreaIds()
  radarFilter.scopeAreaIds = radarFilter.scopeAreaIds.filter((aid) => aid !== id)
  if (areaForm.id === id) {
    if (taskAreas.value.length) fillAreaForm(taskAreas.value[0])
    else resetAreaFormToNew()
  }
  ElMessage.success(`已从当前任务移除区域「${removed.name}」`)
}

// 切走标签页前静默收口已完成的手绘轮廓或区域属性修改，避免切换丢失草稿
const syncPendingArea = () => {
  if (draftCoords.value.length >= 3) {
    commitAreaRecord(true)
  } else if (!areaForm.isNew && areaForm.id && areaForm.coords.length >= 3) {
    commitAreaRecord(true)
  }
}

// 供父级顶栏「保存参数 / 发起分析」调用：自动收口已完成的手绘草稿并校验参数完整性
const prepareForSubmit = ({ requireAreaIfNeeded = true } = {}) => {
  syncPendingArea()

  const p = props.draft.params
  if (!Array.isArray(p.timeRange) || p.timeRange.length !== 2 || !p.timeRange[0] || !p.timeRange[1]) {
    ElMessage.warning('请在顶部选择完整的分析时间范围')
    return false
  }
  if (requireAreaIfNeeded && props.task.type === 'area' && !taskAreas.value.length) {
    ElMessage.warning('区域活动分析请至少手绘一个分析区域，或从「常用空域」载入')
    return false
  }
  if (props.task.type === 'em' && !p.payloadTypes?.length) {
    ElMessage.warning('请在顶部至少选择一种载荷类型（雷达或通信）')
    return false
  }
  if (props.task.type === 'route' && !p.routeCategories?.length) {
    p.routeCategories = [...ROUTE_CATEGORIES]
  }
  p._universalFilterReady = true
  syncAreaIds()
  return true
}

defineExpose({
  prepareForSubmit,
  syncPendingArea,
})
</script>

<style scoped>
.tpw-root {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 顶部任务参数配置条 */
.tpw-params-card {
  flex-shrink: 0;
  padding: 8px 14px;
}
.tpw-params-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.tpw-params-title {
  flex-shrink: 0;
  font-size: 14px;
}
.tpw-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.tpw-field > label {
  font-size: 14px;
  color: #8b9cb0;
  white-space: nowrap;
}
.tpw-field > label .req {
  font-style: normal;
  color: #f32f60;
}
.tpw-unit {
  font-size: 14px;
  color: #8b9cb0;
}
.tpw-toggle-group {
  display: inline-flex;
  gap: 4px;
}
.tpw-toggle-chip {
  height: 24px;
  padding: 0 9px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: #091727;
  color: #8b9cb0;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s, color 0.15s;
}
.tpw-toggle-chip:hover {
  border-color: rgba(100, 184, 255, 0.55);
  color: #e2ecf5;
}
.tpw-toggle-chip.is-active {
  border-color: rgba(100, 184, 255, 0.78);
  background: rgba(100, 184, 255, 0.18);
  color: #dcecff;
  font-weight: 500;
}
.tpw-filter-empty {
  font-size: 14px;
  color: #6f86a0;
  white-space: nowrap;
}
.tpw-airport-select {
  width: 248px;
  flex: 0 0 248px;
}
.tpw-airport-opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}
.tpw-airport-opt small {
  color: #7d96ae;
}
.tpw-sync-hint {
  font-size: 14px;
  color: #6f86a0;
  white-space: nowrap;
}
.tpw-preset-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-width: 210px;
}
.tpw-preset-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.tpw-preset-added {
  color: #17c7bb;
  font-size: 14px;
}

/* 热力梯度控制条（单行精简版，雷达模式下内联承载开关机与空间关系控制） */
.am-heat-bar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px 10px;
  padding: 6px 14px;
  flex-shrink: 0;
  overflow-x: auto;
}
.am-heat-bar.is-radar-mode {
  border-color: rgba(100, 184, 255, 0.28);
  background: linear-gradient(160deg, #0d1d31 0%, #091524 100%);
}
.am-heat-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
.am-heat-mode-switch {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  gap: 2px;
  flex-shrink: 0;
}
.am-heat-mode-switch button {
  height: 20px;
  padding: 0 9px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.am-heat-mode-switch button:hover:not(:disabled):not(.is-active) {
  color: #e2ecf5;
}
.am-heat-mode-switch button.is-active {
  background: #64b8ff;
  color: #081525;
  font-weight: 600;
}
.am-heat-mode-switch button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.am-heat-sep {
  width: 1px;
  height: 16px;
  background: #1f3652;
  flex-shrink: 0;
}
.am-heat-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.am-heat-field > label {
  font-size: 14px;
  color: #8b9cb0;
  white-space: nowrap;
}
.am-heat-presets {
  display: inline-flex;
  gap: 4px;
  flex-shrink: 0;
}
.am-heat-presets button {
  height: 24px;
  padding: 0 7px;
  border: 1px solid #243b57;
  border-radius: 3px;
  background: #0b1726;
  color: #8b9cb0;
  font-size: 14px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.am-heat-presets button:hover {
  border-color: #64b8ff;
  color: #e2ecf5;
}
.am-heat-presets button.is-active {
  border-color: rgba(100, 184, 255, 0.72);
  background: rgba(100, 184, 255, 0.16);
  color: #dcecff;
}
.am-heat-spacer {
  flex: 1;
}
.am-heat-meta {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.am-heat-stat {
  font-size: 14px;
  color: #8b9cb0;
  white-space: nowrap;
}
.am-heat-stat b {
  color: #64b8ff;
  font-weight: 600;
}
.am-heat-stat b.is-warm {
  color: #ff7e42;
}
.am-heat-stat b.is-cool {
  color: #36d6e6;
}
.am-heat-meta--radar {
  gap: 9px;
}
.am-heat-dual-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.am-heat-scale {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #8b9cb0;
}
.am-heat-ramp {
  display: inline-block;
  width: 72px;
  height: 8px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: linear-gradient(90deg, #1e6cff 0%, #17c7bb 28%, #4be27d 50%, #f5d027 72%, #ff7828 88%, #ff2a4b 100%);
}
.am-heat-ramp.is-warm {
  width: 42px;
  background: linear-gradient(90deg, rgba(255, 196, 61, 0.35) 0%, #ffc43d 28%, #ff8024 62%, #ff2a4b 100%);
}
.am-heat-ramp.is-cool {
  width: 42px;
  background: linear-gradient(90deg, rgba(36, 118, 255, 0.35) 0%, #2476ff 30%, #1ae0da 68%, #9ff4ff 100%);
}
.am-heat-off {
  font-size: 14px;
  color: #6f86a0;
}

.am-radar-seg {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #081322;
  gap: 2px;
  flex-shrink: 0;
}
.am-radar-seg button {
  height: 20px;
  padding: 0 8px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.am-radar-seg button:hover:not(.is-active) {
  color: #e2ecf5;
}
.am-radar-seg button.is-active {
  background: rgba(100, 184, 255, 0.24);
  color: #e6f3ff;
  font-weight: 500;
}
.am-radar-seg button.is-active.is-warm {
  background: rgba(255, 112, 54, 0.26);
  color: #ffb894;
}
.am-radar-seg button.is-active.is-cool {
  background: rgba(26, 224, 218, 0.22);
  color: #9bf6ff;
}
.am-radar-pill {
  height: 24px;
  padding: 0 8px;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #091727;
  color: #9fb4ca;
  font-size: 14px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.am-radar-pill:hover {
  border-color: #64b8ff;
  color: #e6f2ff;
}
.am-radar-pill.is-active {
  border-color: rgba(100, 184, 255, 0.78);
  background: rgba(100, 184, 255, 0.18);
  color: #e6f3ff;
}
.am-radar-summary {
  font-size: 14px;
  color: #8b9cb0;
  white-space: nowrap;
  flex-shrink: 0;
}
.am-radar-summary b {
  color: #64b8ff;
  font-weight: 600;
}

/* 主体左右分栏 */
.am-grid {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.42fr) minmax(360px, 430px);
  gap: 10px;
}

.am-map {
  height: 100%;
  min-height: 320px;
}

/* 地图顶部手绘悬浮工具栏 */
.am-draw-bar {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  z-index: 15;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  border: 1px solid rgba(100, 184, 255, 0.55);
  border-radius: 5px;
  background: rgba(7, 17, 31, 0.92);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.am-mode-switch {
  display: inline-flex;
  padding: 2px;
  border: 1px solid #243b57;
  border-radius: 4px;
  background: #0a1626;
  gap: 2px;
}
.am-mode-switch button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: 0;
  border-radius: 3px;
  background: transparent;
  color: #8b9cb0;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.am-mode-switch button i {
  font-size: 14px;
}
.am-mode-switch button.is-active {
  background: #64b8ff;
  color: #081525;
  font-weight: 500;
}

.am-draw-hint {
  font-size: 14px;
  color: #f4ce6a;
  flex: 1;
  min-width: 180px;
}

.am-draw-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
.am-draw-ops .el-button + .el-button {
  margin-left: 0;
}

/* 右侧区域配置栏 */
.am-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}

.am-list-card {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.am-card-head {
  padding: 9px 14px;
  border-bottom: 1px solid #1c3551;
  flex-shrink: 0;
}
.am-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.am-list-head-left {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}
.am-track-legend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.am-track-leg-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  color: #a9bfd6;
  white-space: nowrap;
}
.am-track-leg-item i {
  display: inline-block;
  width: 12px;
  height: 3px;
  border-radius: 2px;
}
.am-list-head-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.am-list-head-ops .el-button + .el-button {
  margin-left: 0;
}
.am-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.am-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.am-table-wrap :deep(.el-table) {
  --el-table-bg-color: #0b1726;
  --el-table-tr-bg-color: #0b1726;
  --el-table-header-bg-color: #102139;
  --el-table-row-hover-bg-color: #142438;
  --el-table-border-color: #16273d;
  --el-table-text-color: #c5d4e4;
  --el-table-header-text-color: #d9e8f7;
}
.am-table-wrap :deep(.is-selected-row > td) {
  background: rgba(100, 184, 255, 0.12) !important;
}

.tpw-empty-areas {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px 20px;
  text-align: center;
}
.tpw-empty-areas p {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: #7d93ab;
}

.am-row-ops {
  display: flex;
  align-items: center;
  gap: 6px;
}
.am-row-ops .el-button {
  margin-left: 0;
  padding: 2px 2px;
}

.am-form-card {
  flex-shrink: 0;
}
.am-form-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 14px;
}

.am-sketch-box {
  padding: 9px 11px;
  border: 1px dashed #29435f;
  border-radius: 5px;
  background: rgba(9, 23, 39, 0.72);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.am-sketch-box.is-active {
  border-color: #64b8ff;
  border-style: solid;
  background: rgba(100, 184, 255, 0.08);
}
.am-sketch-box.is-ready:not(.is-active) {
  border-style: solid;
  border-color: rgba(23, 199, 187, 0.36);
}
.am-sketch-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.am-sketch-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #e2ecf5;
}
.am-sketch-label i {
  color: #64b8ff;
  font-size: 14px;
}
.am-sketch-btns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.am-geo-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid #172b42;
}
.am-geo-metrics > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.am-geo-metrics span {
  font-size: 14px;
  color: #7d93ab;
}
.am-geo-metrics b {
  font-size: 14px;
  font-weight: 500;
  color: #dcebff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.am-radar-zone-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 7px;
  border-top: 1px dashed #213a56;
}
.am-rz-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.am-rz-grid > div {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.am-rz-grid span {
  font-size: 14px;
  color: #7d93ab;
  white-space: nowrap;
}
.am-rz-grid b {
  font-size: 14px;
  font-weight: 600;
  color: #dcebff;
}
.am-rz-grid b.is-warm {
  color: #ff8048;
}
.am-rz-grid b.is-cool {
  color: #36d6e6;
}
.am-rz-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.am-rz-tendency {
  font-size: 14px;
  color: #9fb4ca;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.am-rz-link {
  border: 0;
  padding: 0;
  background: transparent;
  color: #64b8ff;
  font-size: 14px;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}
.am-rz-link:hover {
  text-decoration: underline;
}

.am-sketch-empty {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #8b9cb0;
}

.am-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
}
.am-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.am-field.span-2 {
  grid-column: 1 / -1;
}
.am-field > label {
  font-size: 14px;
  color: #8b9cb0;
}
.am-field > label .req {
  font-style: normal;
  color: #f32f60;
}
.am-form-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 14px 10px;
}

@media (max-width: 1024px) {
  .am-grid {
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }
  .am-map {
    height: 360px;
  }
}
</style>
