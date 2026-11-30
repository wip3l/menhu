<template>
  <aside v-if="selectedEntity || selectedShip || selectedMilitaryBase || selectedPort || selectedNewsEvent || selectedEnvironment" class="entity-detail-panel" aria-label="目标详情">
    <header class="detail-title"><strong>{{ selectedEntity?.name ?? selectedShip?.name ?? selectedMilitaryBase?.name ?? selectedPort?.name ?? selectedNewsEvent?.name ?? selectedEnvironment?.name }}</strong><button type="button" aria-label="关闭详情" title="关闭" @click="clearEntitySelection">×</button></header>
    <div class="detail-actions" :style="{ gridTemplateColumns: `repeat(${displayedActions.length}, minmax(0, 1fr))` }">
      <button v-for="item in displayedActions" :key="item.name" type="button" :class="{ active: isActionActive(item.name) }" @click="handleAction(item.name)"><svg viewBox="0 0 24 24"><path :d="item.name === '关注' && isActionActive(item.name) ? mdiStar : item.icon" /></svg><span>{{ item.name }}</span></button>
    </div>
    <div v-if="favoritePopoverOpen" class="detail-favorite-popover" role="dialog" aria-label="选择关注分组">
      <header><strong>选择关注分组</strong><button type="button" title="关闭" aria-label="关闭" @click="favoritePopoverOpen = false">×</button></header>
      <div class="detail-favorite-groups">
        <label v-for="group in favoriteState.groups" :key="group.id" :class="{ selected: selectedFavoriteGroupId === group.id }">
          <input v-model="selectedFavoriteGroupId" type="radio" name="favorite-group" :value="group.id" />
          <svg viewBox="0 0 24 24"><path :d="mdiFolder" /></svg>
          <span>{{ group.title }}</span><em>{{ group.items.length }}</em>
        </label>
        <div v-if="favoriteState.groups.length === 0" class="detail-favorite-empty">请先在关注面板中创建分组</div>
      </div>
      <footer><button type="button" @click="favoritePopoverOpen = false">取消</button><button type="button" class="primary" :disabled="!selectedFavoriteGroupId" @click="confirmFavorite">确定</button></footer>
    </div>
    <div v-if="routePickerOpen" class="detail-route-picker" role="dialog" aria-label="添加已有航线">
      <header><strong>添加已有航线</strong><button type="button" title="关闭" aria-label="关闭" @click="routePickerOpen = false">×</button></header>
      <div class="detail-route-picker-list">
        <label v-for="route in availableExistingRoutes" :key="route.id" :class="{ selected: selectedExistingRouteIds.includes(route.id) }">
          <input v-model="selectedExistingRouteIds" type="checkbox" :value="route.id" />
          <svg viewBox="0 0 24 24"><path :d="mdiRoutes" /></svg><span>{{ route.name }}</span>
        </label>
        <div v-if="availableExistingRoutes.length === 0" class="detail-route-empty-small">暂无可添加的航线</div>
      </div>
      <footer><button type="button" @click="routePickerOpen = false">取消</button><button type="button" class="primary" :disabled="selectedExistingRouteIds.length === 0" @click="confirmExistingRoutes">确定</button></footer>
    </div>
    <div v-if="classicRoutePopoverMode" class="detail-route-popover" role="dialog" aria-label="经典航线设置">
      <header><strong>{{ classicRoutePopoverMode === 'create' ? '新增航线' : '编辑航线' }}</strong><button type="button" title="关闭" aria-label="关闭" @click="cancelClassicRoutePopover">×</button></header>
      <div class="detail-route-popover-body">
        <label for="classic-route-name">航线名称</label>
        <input id="classic-route-name" v-model.trim="classicRouteName" type="text" maxlength="30" placeholder="请输入航线名称" :disabled="classicRouteDrawingStarted" />
        <div v-if="classicRoutePopoverMode === 'create'" class="detail-route-draw-hint" :class="{ completed: annotationState.draftRoutePath.length >= 2 }">
          <svg viewBox="0 0 24 24"><path :d="mdiRoutes" /></svg><span>{{ classicRouteDrawHint }}</span>
        </div>
      </div>
      <footer>
        <button type="button" @click="cancelClassicRoutePopover">取消</button>
        <button v-if="classicRoutePopoverMode === 'create'" type="button" class="draw" :disabled="!classicRouteName || classicRouteDrawingStarted" @click="drawClassicRoute">绘制</button>
        <button v-if="classicRoutePopoverMode === 'create'" type="button" class="primary" :disabled="annotationState.draftRoutePath.length < 2" @click="confirmClassicRoute">确定</button>
        <button v-else type="button" class="primary" :disabled="!classicRouteName" @click="confirmClassicRouteEdit">确定</button>
      </footer>
    </div>
    <div v-if="selectedEntity && isAircraftEntity" class="aircraft-preview">
      <img :src="getAircraftImage(selectedEntity)" :alt="selectedEntity.name" />
      <span>{{ selectedEntity.model }}</span>
    </div>
    <div v-else-if="selectedEntity" class="aircraft-preview facility-preview generic-entity-preview">
      <img v-if="selectedEntity.category === '机场'" :src="getAircraftImage(selectedEntity)" :alt="selectedEntity.name" />
      <div class="facility-preview-info"><strong>{{ selectedEntity.category }}</strong><small>{{ selectedEntity.region ?? selectedEntity.country }}</small></div>
      <span>{{ selectedEntity.model }}</span>
    </div>
    <div v-else-if="selectedShip" class="aircraft-preview ship-preview">
      <img :src="getTargetShipImage(selectedShip)" :alt="selectedShip.name" />
      <span>{{ selectedShip.model ?? selectedShip.category }}</span>
    </div>
    <div v-else-if="selectedMilitaryBase" class="aircraft-preview facility-preview military-base-preview">
      <img :src="getMilitaryBaseImage(selectedMilitaryBase)" :alt="selectedMilitaryBase.name" />
      <div class="facility-preview-info"><strong>{{ selectedMilitaryBase.country }}</strong><small>{{ selectedMilitaryBase.region }}</small></div>
      <span>{{ selectedMilitaryBase.category }}</span>
    </div>
    <div v-else-if="selectedPort" class="aircraft-preview facility-preview port-preview">
      <img :src="getPortImage(selectedPort)" :alt="selectedPort.name" />
      <div class="facility-preview-info"><strong>{{ selectedPort.country }}</strong><small>{{ selectedPort.region }}</small></div>
      <span>{{ selectedPort.category }}</span>
    </div>
    <div v-else-if="selectedNewsEvent" class="aircraft-preview news-event-preview">
      <img :src="selectedNewsEvent.thumbnail" :alt="selectedNewsEvent.name" />
      <span>{{ selectedNewsEvent.category }}</span>
    </div>
    <div v-else-if="selectedEnvironment" class="aircraft-preview environment-detail-preview" :class="selectedEnvironment.type === '天气' ? 'weather-detail-preview' : 'marine-detail-preview'">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="selectedEnvironment.type === '天气' ? mdiWeatherPartlyCloudy : mdiNavigation" /></svg>
      <span>{{ selectedEnvironment.type }}</span>
    </div>
    <div class="detail-tabs" :class="{ 'base-tabs': selectedMilitaryBase || selectedPort || selectedNewsEvent, 'environment-tabs': selectedEnvironment }">
      <button type="button" :class="{ active: activeDetailTab === 'basic' }" @click="selectDetailTab('basic')">{{ basicTabLabel }}</button>
      <button v-if="selectedShip || isAircraftEntity" type="button" :class="{ active: activeDetailTab === (selectedShip ? 'records' : 'routes') }" @click="selectDetailTab(selectedShip ? 'records' : 'routes')">{{ secondaryTabLabel }} <i>{{ selectedEntity ? classicRoutes.length : 0 }}</i></button>
      <button v-if="selectedEntity?.category === '通信目标'" type="button" :class="{ active: activeDetailTab === 'network' }" @click="selectDetailTab('network')">组网情况</button>
      <button v-if="!selectedEnvironment" type="button" :class="{ active: activeDetailTab === 'alerts' }" @click="selectDetailTab('alerts')">告警 <i class="danger">0</i></button>
    </div>
    <div v-if="activeDetailTab === 'basic'" class="detail-body">
      <template v-if="selectedEntity && isAircraftEntity">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiViewGridOutline" /></svg>动态信息</h3>
          <dl class="detail-grid">
            <div><dt>经度</dt><dd>{{ formatCoordinate(aircraftDynamic?.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(aircraftDynamic?.latitude) }}</dd></div>
            <div><dt>更新时间</dt><dd>{{ currentDateTime }}</dd></div>
            <div><dt>地速</dt><dd>{{ formatNumber(aircraftDynamic?.speed, 1) }} 千米/时</dd></div>
            <div><dt>真航向</dt><dd>{{ formatHeading(aircraftDynamic?.heading) }}</dd></div>
            <div><dt>气压高度</dt><dd>{{ formatNumber(aircraftDynamic?.altitude, 0) }} 米</dd></div>
            <div><dt>垂直速度</dt><dd>{{ formatSigned(aircraftDynamic?.verticalSpeed, 1) }} 米/秒</dd></div>
            <div><dt>飞行阶段</dt><dd>{{ aircraftDynamic?.phase ?? '-' }}</dd></div>
            <div><dt>应答机编码</dt><dd>{{ aircraftDynamic?.squawk ?? '-' }}</dd></div>
            <div><dt>航班呼号</dt><dd>{{ aircraftProfile?.callSign ?? '-' }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section static-info-section">
        <h3><svg viewBox="0 0 24 24"><path :d="mdiFormatListBulleted" /></svg>静态信息</h3>
        <dl class="detail-grid">
          <div><dt>ICAO 地址码</dt><dd>{{ aircraftProfile?.icaoAddress ?? '-' }}</dd></div>
          <div><dt>注册号</dt><dd>{{ selectedEntity.registration }}</dd></div>
          <div><dt>机型代码</dt><dd>{{ selectedEntity.model }}</dd></div>
          <div><dt>完整机型</dt><dd :title="aircraftProfile?.modelFullName">{{ aircraftProfile?.modelFullName ?? '-' }}</dd></div>
          <div><dt>制造商</dt><dd>{{ aircraftProfile?.manufacturer ?? '-' }}</dd></div>
          <div><dt>制造年份</dt><dd>{{ aircraftProfile?.manufactureYear ?? '-' }}</dd></div>
          <div><dt>制造序列号</dt><dd>{{ aircraftProfile?.serialNumber ?? '-' }}</dd></div>
          <div><dt>发动机型号</dt><dd :title="aircraftProfile?.engineModel">{{ aircraftProfile?.engineModel ?? '-' }}</dd></div>
          <div><dt>发动机数量</dt><dd>{{ aircraftProfile?.engineCount ?? '-' }}</dd></div>
          <div><dt>航空器分类</dt><dd>{{ aircraftProfile?.aircraftClass ?? '-' }}</dd></div>
          <div><dt>尾流等级</dt><dd>{{ aircraftProfile?.wakeCategory ?? '-' }}</dd></div>
          <div><dt>运营机构</dt><dd :title="selectedEntity.operator">{{ selectedEntity.operator }}</dd></div>
          <div><dt>国家/地区</dt><dd>{{ selectedEntity.country }}</dd></div>
          <div><dt>任务类型</dt><dd>{{ aircraftProfile?.serviceType ?? '-' }}</dd></div>
          <div><dt>起飞机场</dt><dd :title="aircraftProfile?.departureAirport">{{ aircraftProfile?.departureAirport ?? '-' }}</dd></div>
          <div><dt>目的机场</dt><dd :title="aircraftProfile?.arrivalAirport">{{ aircraftProfile?.arrivalAirport ?? '-' }}</dd></div>
        </dl>
        </section>
      </template>
      <template v-else-if="selectedEntity">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiViewGridOutline" /></svg>目标信息</h3>
          <dl class="detail-grid">
            <div><dt>经度</dt><dd>{{ formatCoordinate(isMovingEntity ? aircraftDynamic?.longitude : selectedEntity.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(isMovingEntity ? aircraftDynamic?.latitude : selectedEntity.latitude) }}</dd></div>
            <div><dt>目标类型</dt><dd>{{ selectedEntity.category }}</dd></div>
            <div><dt>当前状态</dt><dd>{{ selectedEntity.status }}</dd></div>
            <div v-if="isMovingEntity"><dt>移动速度</dt><dd>{{ formatNumber(aircraftDynamic?.speed, 1) }} 千米/时</dd></div>
            <div v-if="isMovingEntity"><dt>移动航向</dt><dd>{{ formatHeading(aircraftDynamic?.heading) }}</dd></div>
            <div><dt>识别编号</dt><dd>{{ selectedEntity.registration }}</dd></div>
            <div><dt>设备/设施类型</dt><dd>{{ selectedEntity.model }}</dd></div>
            <div><dt>所属国家</dt><dd>{{ selectedEntity.country }}</dd></div>
            <div><dt>所在区域</dt><dd>{{ selectedEntity.region ?? '-' }}</dd></div>
            <div><dt>运营/数据机构</dt><dd>{{ selectedEntity.operator }}</dd></div>
            <div><dt>主要职能</dt><dd>{{ selectedEntity.role ?? '-' }}</dd></div>
            <div><dt>工作频段</dt><dd>{{ selectedEntity.band ?? '-' }}</dd></div>
            <div><dt>覆盖范围</dt><dd>{{ selectedEntity.coverage ?? '-' }}</dd></div>
          </dl>
        </section>
        <section v-if="selectedEntity.description" class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiFileDocumentOutline" /></svg>说明</h3>
          <p>{{ selectedEntity.description }}</p>
        </section>
      </template>
      <template v-else-if="selectedShip">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiViewGridOutline" /></svg>动态信息</h3>
          <dl class="detail-grid">
            <div><dt>经度</dt><dd>{{ formatCoordinate(shipDynamic?.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(shipDynamic?.latitude) }}</dd></div>
            <div><dt>更新时间</dt><dd>{{ currentDateTime }}</dd></div>
            <div><dt>对地航速</dt><dd>{{ formatNumber(shipDynamic?.speed, 1) }} 节</dd></div>
            <div><dt>船首向</dt><dd>{{ formatHeading(shipDynamic?.heading) }}</dd></div>
            <div><dt>对地航向</dt><dd>{{ formatHeading(shipDynamic?.course) }}</dd></div>
            <div><dt>转向率</dt><dd>{{ formatSigned(shipDynamic?.rateOfTurn, 2) }} 度/分</dd></div>
            <div><dt>航行状态</dt><dd>{{ shipDynamic?.navigationStatus ?? selectedShip.status }}</dd></div>
            <div><dt>目的地</dt><dd :title="selectedShip.destination">{{ selectedShip.destination }}</dd></div>
            <div><dt>附近港口</dt><dd>{{ selectedShip.nearbyPort }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiFormatListBulleted" /></svg>静态信息</h3>
          <dl class="detail-grid">
            <div><dt>IMO 编号</dt><dd>{{ selectedShip.imo }}</dd></div>
            <div><dt>海事识别码</dt><dd>{{ selectedShip.mmsi }}</dd></div>
            <div><dt>呼号</dt><dd>{{ shipProfile?.callSign ?? '-' }}</dd></div>
            <div><dt>船舶类型</dt><dd>{{ selectedShip.category }}</dd></div>
            <div><dt>型号/级别</dt><dd :title="selectedShip.model">{{ selectedShip.model ?? selectedShip.category }}</dd></div>
            <div><dt>船旗</dt><dd>{{ selectedShip.flag }}</dd></div>
            <div><dt>注册港</dt><dd>{{ shipProfile?.portOfRegistry ?? '-' }}</dd></div>
            <div><dt>建造年份</dt><dd>{{ shipProfile?.yearBuilt ?? '-' }}</dd></div>
            <div><dt>船长</dt><dd>{{ shipProfile?.length ?? '-' }} 米</dd></div>
            <div><dt>船宽</dt><dd>{{ shipProfile?.width ?? '-' }} 米</dd></div>
            <div><dt>吃水</dt><dd>{{ shipProfile?.draught ?? '-' }} 米</dd></div>
            <div><dt>总吨</dt><dd>{{ formatNumber(shipProfile?.grossTonnage, 0) }}</dd></div>
            <div><dt>载重吨</dt><dd>{{ formatNumber(shipProfile?.deadweight, 0) }}</dd></div>
            <div><dt>运营机构</dt><dd :title="shipProfile?.operator">{{ shipProfile?.operator ?? '-' }}</dd></div>
            <div><dt>船东</dt><dd :title="shipProfile?.owner">{{ shipProfile?.owner ?? '-' }}</dd></div>
            <div><dt>载货类型</dt><dd>{{ shipProfile?.cargo ?? '-' }}</dd></div>
            <div><dt>船级社</dt><dd :title="shipProfile?.classificationSociety">{{ shipProfile?.classificationSociety ?? '-' }}</dd></div>
            <div><dt>主机型号</dt><dd :title="shipProfile?.mainEngine">{{ shipProfile?.mainEngine ?? '-' }}</dd></div>
          </dl>
        </section>
      </template>
      <template v-else-if="selectedEnvironment">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiViewGridOutline" /></svg>位置信息</h3>
          <dl class="detail-grid">
            <div><dt>经度</dt><dd>{{ formatCoordinate(selectedEnvironment.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(selectedEnvironment.latitude) }}</dd></div>
            <div class="detail-wide"><dt>地理位置</dt><dd>{{ selectedEnvironment.region }}</dd></div>
          </dl>
        </section>
        <section v-if="selectedEnvironment.type === '天气'" class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiWeatherPartlyCloudy" /></svg>天气要素</h3>
          <dl class="detail-grid">
            <div><dt>天气状况</dt><dd>{{ selectedEnvironment.condition }}</dd></div>
            <div><dt>气温</dt><dd>{{ selectedEnvironment.temperature.toFixed(1) }} °C</dd></div>
            <div><dt>风速</dt><dd>{{ selectedEnvironment.windSpeed.toFixed(1) }} m/s</dd></div>
            <div><dt>风向（来向）</dt><dd>{{ selectedEnvironment.windDirection.toFixed(0) }}°</dd></div>
            <div><dt>降水量</dt><dd>{{ selectedEnvironment.precipitation.toFixed(1) }} mm</dd></div>
          </dl>
        </section>
        <section v-else class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiNavigation" /></svg>洋流要素</h3>
          <dl class="detail-grid">
            <div><dt>海面流速</dt><dd>{{ selectedEnvironment.speed.toFixed(2) }} m/s</dd></div>
            <div><dt>流向（去向）</dt><dd>{{ selectedEnvironment.direction.toFixed(0) }}°</dd></div>
            <div><dt>海面温度</dt><dd>{{ selectedEnvironment.seaTemperature === null ? '-' : `${selectedEnvironment.seaTemperature.toFixed(1)} °C` }}</dd></div>
          </dl>
        </section>
      </template>
      <template v-else-if="selectedNewsEvent">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiAlertCircleOutline" /></svg>事件态势</h3>
          <dl class="detail-grid">
            <div><dt>发生时间</dt><dd>{{ selectedNewsEvent.occurredAt }}</dd></div>
            <div><dt>事件等级</dt><dd>{{ selectedNewsEvent.level }}</dd></div>
            <div><dt>经度</dt><dd>{{ formatCoordinate(selectedNewsEvent.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(selectedNewsEvent.latitude) }}</dd></div>
            <div><dt>坐标精度</dt><dd>{{ selectedNewsEvent.coordinateAccuracy }}</dd></div>
            <div><dt>核验状态</dt><dd>{{ selectedNewsEvent.status }}</dd></div>
            <div class="detail-wide"><dt>坐标说明</dt><dd>{{ selectedNewsEvent.coordinateNote }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiFormatListBulleted" /></svg>新闻信息</h3>
          <dl class="detail-grid">
            <div><dt>国家/地区</dt><dd>{{ selectedNewsEvent.country }}</dd></div>
            <div><dt>事件类型</dt><dd>{{ selectedNewsEvent.category }}</dd></div>
            <div class="detail-wide"><dt>所在区域</dt><dd>{{ selectedNewsEvent.region }}</dd></div>
            <div class="detail-wide"><dt>事件摘要</dt><dd>{{ selectedNewsEvent.summary }}</dd></div>
            <div class="detail-wide"><dt>信息来源</dt><dd><a class="event-source-link" :href="selectedNewsEvent.sourceUrl" target="_blank" rel="noreferrer">{{ selectedNewsEvent.sourceName }}<svg viewBox="0 0 24 24"><path :d="mdiOpenInNew" /></svg></a></dd></div>
          </dl>
        </section>
      </template>
      <template v-else-if="selectedMilitaryBase">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiViewGridOutline" /></svg>态势信息</h3>
          <dl class="detail-grid">
            <div><dt>经度</dt><dd>{{ formatCoordinate(selectedMilitaryBase.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(selectedMilitaryBase.latitude) }}</dd></div>
            <div><dt>使用状态</dt><dd>{{ selectedMilitaryBase.status }}</dd></div>
            <div><dt>更新时间</dt><dd>{{ currentDateTime }}</dd></div>
            <div class="detail-wide"><dt>坐标说明</dt><dd>{{ selectedMilitaryBase.coordinateNote }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiFormatListBulleted" /></svg>基础信息</h3>
          <dl class="detail-grid">
            <div><dt>国家/地区</dt><dd>{{ selectedMilitaryBase.country }}</dd></div>
            <div><dt>基地类别</dt><dd>{{ selectedMilitaryBase.category }}</dd></div>
            <div class="detail-wide"><dt>所在区域</dt><dd>{{ selectedMilitaryBase.region }}</dd></div>
            <div class="detail-wide"><dt>运营方</dt><dd>{{ selectedMilitaryBase.operator }}</dd></div>
            <div class="detail-wide"><dt>驻在属性</dt><dd>{{ selectedMilitaryBase.hostStatus }}</dd></div>
            <div><dt>建立时间</dt><dd>{{ selectedMilitaryBase.established ?? '-' }}</dd></div>
            <div><dt>别名</dt><dd>{{ selectedMilitaryBase.aliases?.join('、') ?? '-' }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section mission-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiShieldHomeOutline" /></svg>职能部署</h3>
          <dl class="detail-grid">
            <div class="detail-wide"><dt>战略职能</dt><dd>{{ selectedMilitaryBase.strategicRole }}</dd></div>
            <div class="detail-wide"><dt>驻扎力量/装备</dt><dd>{{ selectedMilitaryBase.stationedAssets.join('、') }}</dd></div>
            <div class="detail-wide"><dt>基本说明</dt><dd>{{ selectedMilitaryBase.description }}</dd></div>
          </dl>
        </section>
      </template>
      <template v-else-if="selectedPort">
        <section class="target-info-section dynamic-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiViewGridOutline" /></svg>运行信息</h3>
          <dl class="detail-grid">
            <div><dt>经度</dt><dd>{{ formatCoordinate(selectedPort.longitude) }}</dd></div>
            <div><dt>纬度</dt><dd>{{ formatCoordinate(selectedPort.latitude) }}</dd></div>
            <div><dt>运营状态</dt><dd>{{ selectedPort.status }}</dd></div>
            <div><dt>更新时间</dt><dd>{{ currentDateTime }}</dd></div>
            <div class="detail-wide"><dt>所在水域</dt><dd>{{ selectedPort.waterArea }}</dd></div>
            <div class="detail-wide"><dt>坐标说明</dt><dd>{{ selectedPort.coordinateNote }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section static-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiFormatListBulleted" /></svg>基础信息</h3>
          <dl class="detail-grid">
            <div><dt>国家/地区</dt><dd>{{ selectedPort.country }}</dd></div>
            <div><dt>港口类别</dt><dd>{{ selectedPort.category }}</dd></div>
            <div><dt>UN/LOCODE</dt><dd>{{ selectedPort.locode }}</dd></div>
            <div><dt>使用状态</dt><dd>{{ selectedPort.status }}</dd></div>
            <div class="detail-wide"><dt>所在区域</dt><dd>{{ selectedPort.region }}</dd></div>
            <div class="detail-wide"><dt>运营机构</dt><dd>{{ selectedPort.operator }}</dd></div>
            <div class="detail-wide"><dt>主要港区/码头</dt><dd>{{ selectedPort.terminalFeatures }}</dd></div>
          </dl>
        </section>
        <section class="target-info-section mission-info-section">
          <h3><svg viewBox="0 0 24 24"><path :d="mdiAnchor" /></svg>能力与职能</h3>
          <dl class="detail-grid">
            <div class="detail-wide"><dt>吞吐规模</dt><dd>{{ selectedPort.throughputLevel }}</dd></div>
            <div class="detail-wide"><dt>主要货类</dt><dd>{{ selectedPort.mainCargo.join('、') }}</dd></div>
            <div class="detail-wide"><dt>战略职能</dt><dd>{{ selectedPort.strategicRole }}</dd></div>
            <div class="detail-wide"><dt>基本说明</dt><dd>{{ selectedPort.description }}</dd></div>
          </dl>
        </section>
      </template>
    </div>
    <div v-else-if="activeDetailTab === 'network' && selectedEntity?.category === '通信目标'" class="detail-body"><NetworkTargetProfile :target-id="selectedEntity.id" /></div>
    <div v-else-if="activeDetailTab === 'routes' && selectedEntity && isAircraftEntity" class="classic-route-panel">
      <template v-if="classicRoutes.length === 0">
        <div class="classic-route-empty"><svg viewBox="0 0 24 24"><path :d="mdiRoutes" /></svg><strong>暂无经典航线</strong><span>可添加已有航线，或在地图上绘制新的航线</span></div>
        <div class="classic-route-empty-actions"><button type="button" @click="openRoutePicker">添加</button><button type="button" class="primary" @click="openClassicRouteCreate">绘制</button></div>
      </template>
      <template v-else>
        <div class="classic-route-search"><svg viewBox="0 0 24 24"><path :d="mdiMagnify" /></svg><input v-model.trim="classicRouteKeyword" type="text" placeholder="搜索航线名称" aria-label="搜索经典航线" /><button type="button" title="新增航线" aria-label="新增航线" @click="openClassicRouteCreate"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg></button></div>
        <div class="classic-route-list">
          <div v-for="route in filteredClassicRoutes" :key="route.id" class="classic-route-row" :class="{ active: selectedClassicRouteId === route.id, muted: !route.visible }" role="button" tabindex="0" @click="selectClassicRoute(route.id)" @keydown.enter.self="selectClassicRoute(route.id)" @keydown.space.self.prevent="selectClassicRoute(route.id)">
            <svg class="classic-route-icon" viewBox="0 0 24 24"><path :d="mdiRoutes" /></svg><span>{{ route.name }}</span>
            <span class="classic-route-actions">
              <button type="button" title="编辑名称" aria-label="编辑航线名称" @click.stop="openClassicRouteEdit(route.id, route.name)"><svg viewBox="0 0 24 24"><path :d="mdiPencilOutline" /></svg></button>
              <button type="button" :title="route.visible ? '隐藏' : '显示'" :aria-label="route.visible ? '隐藏航线' : '显示航线'" @click.stop="toggleRouteVisibility(route.id)"><svg viewBox="0 0 24 24"><path :d="route.visible ? mdiEyeOutline : mdiEyeOffOutline" /></svg></button>
              <button type="button" title="删除" aria-label="删除经典航线" @click.stop="removeTargetClassicRoute(route.id, route.name)"><svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg></button>
            </span>
          </div>
          <div v-if="filteredClassicRoutes.length === 0" class="detail-route-empty-small">未找到匹配的航线</div>
        </div>
      </template>
    </div>
    <div v-else class="detail-secondary-empty">{{ activeDetailTab === 'records' ? '暂无航行记录' : '暂无告警信息' }}</div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import NetworkTargetProfile from './NetworkTargetProfile.vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { mdiAlertCircleOutline, mdiAnchor, mdiCrosshairsGps, mdiDeleteOutline, mdiEyeOffOutline, mdiEyeOutline, mdiFileDocumentOutline, mdiFolder, mdiFormatListBulleted, mdiMagnify, mdiMapMarkerPath, mdiNavigation, mdiOpenInNew, mdiPencilOutline, mdiPlus, mdiRoutes, mdiShieldHomeOutline, mdiStar, mdiStarOutline, mdiViewGridOutline, mdiWeatherPartlyCloudy } from '@mdi/js'
import { getAircraftImage, getMilitaryBaseImage, getPortImage, getTargetShipImage } from '../mock/targetImageData'
import { getAircraftProfile, getShipProfile } from '../mock/targetProfileData'
import { annotationState, cancelRouteDrawing, focusRoute, renameRoute, requestRouteDrawing, saveDraftRoute, toggleRouteVisibility } from '../stores/annotationStore'
import { addClassicRoute, getClassicRouteIds, removeClassicRoute } from '../stores/classicRouteStore'
import { clearEntitySelection, isInTimeline, isShipInTimeline, locateSelectedTarget, selectedEntity, selectedMilitaryBase, selectedNewsEvent, selectedPort, selectedShip, toggleTimelineEntity, toggleTimelineShip } from '../stores/entityStore'
import { locateSelectedNewsEvent } from '../stores/newsEventStore'
import { addFavoriteTarget, favoriteState, isFavoriteTarget } from '../stores/favoriteStore'
import { targetDynamicState } from '../stores/targetDynamicStore'
import { locateSelectedEnvironment, selectedEnvironment } from '../stores/environmentStore'
import { languageState } from '../stores/languageStore'
import type { FavoriteTarget } from '../mock/mapToolData'
import type { MapRoute } from '../types/annotation'
import { isMovingEntityCategory } from '../types/entity'

const actions = [
  { name: '关注', icon: mdiStarOutline },
  { name: '定位', icon: mdiCrosshairsGps },
  { name: '轨迹', icon: mdiMapMarkerPath },
  { name: '档案', icon: mdiFileDocumentOutline }
] as const

type DetailActionName = typeof actions[number]['name']

const isAircraftEntity = computed(() => selectedEntity.value?.category === '军用飞机')
const isMovingEntity = computed(() => Boolean(selectedEntity.value && isMovingEntityCategory(selectedEntity.value.category)))
const displayedActions = computed(() => selectedEnvironment.value
  ? actions.filter((item) => item.name === '关注' || item.name === '定位')
  : selectedMilitaryBase.value || selectedPort.value || selectedNewsEvent.value || (selectedEntity.value && !isMovingEntity.value)
  ? actions.filter((item) => item.name === '关注' || item.name === '定位' || item.name === '档案')
  : actions)

const favoritePopoverOpen = ref(false)
const detailNow = ref(new Date())
const selectedFavoriteGroupId = ref('')
const activeDetailTab = ref<'basic' | 'routes' | 'records' | 'alerts' | 'network'>('basic')
const classicRouteKeyword = ref('')
const routePickerOpen = ref(false)
const selectedExistingRouteIds = ref<string[]>([])
const classicRoutePopoverMode = ref<'create' | 'edit' | null>(null)
const classicRouteName = ref('')
const classicRouteDrawingStarted = ref(false)
const editingClassicRouteId = ref('')
const selectedClassicRouteId = ref('')
const currentTargetId = computed(() => selectedEntity.value?.id ?? selectedShip.value?.id ?? selectedMilitaryBase.value?.id ?? selectedPort.value?.id ?? selectedNewsEvent.value?.id ?? selectedEnvironment.value?.id ?? '')
const currentFavoriteTarget = computed<FavoriteTarget | null>(() => {
  if (selectedEntity.value) return { id: selectedEntity.value.id, name: selectedEntity.value.name, type: selectedEntity.value.category as FavoriteTarget['type'] }
  if (selectedShip.value) return { id: selectedShip.value.id, name: selectedShip.value.name, type: '识别舰艇' }
  if (selectedMilitaryBase.value) return { id: selectedMilitaryBase.value.id, name: selectedMilitaryBase.value.name, type: '军事基地' }
  if (selectedPort.value) return { id: selectedPort.value.id, name: selectedPort.value.name, type: '港口' }
  if (selectedNewsEvent.value) return { id: selectedNewsEvent.value.id, name: selectedNewsEvent.value.name, type: '区域事件' }
  if (selectedEnvironment.value) return { id: selectedEnvironment.value.id, name: selectedEnvironment.value.name, type: selectedEnvironment.value.type }
  return null
})
const basicTabLabel = computed(() => languageState.current === 'en-US' ? 'Basic' : '基本信息')
const secondaryTabLabel = computed(() => {
  if (selectedShip.value) return languageState.current === 'en-US' ? 'Voyage Records' : '航行记录'
  return languageState.current === 'en-US' ? 'Routes' : '经典航线'
})
const aircraftProfile = computed(() => selectedEntity.value ? getAircraftProfile(selectedEntity.value.id) : null)
const shipProfile = computed(() => selectedShip.value ? getShipProfile(selectedShip.value.id) : null)
const aircraftDynamic = computed(() => selectedEntity.value ? targetDynamicState.aircraft[selectedEntity.value.id] : null)
const shipDynamic = computed(() => selectedShip.value ? targetDynamicState.ships[selectedShip.value.id] : null)
const currentDateTime = computed(() => formatDateTime(detailNow.value))
const currentTargetInTimeline = computed(() => {
  if (selectedEntity.value) return isInTimeline(selectedEntity.value.id)
  if (selectedShip.value) return isShipInTimeline(selectedShip.value.id)
  return false
})
const classicRoutes = computed(() => getClassicRouteIds(currentTargetId.value)
  .map((id) => annotationState.routes.find((route) => route.id === id))
  .filter((route): route is MapRoute => Boolean(route)))
const filteredClassicRoutes = computed(() => {
  const keyword = classicRouteKeyword.value.toLocaleLowerCase('zh-CN')
  return keyword ? classicRoutes.value.filter((route) => route.name.toLocaleLowerCase('zh-CN').includes(keyword)) : classicRoutes.value
})
const availableExistingRoutes = computed(() => {
  const routeIds = new Set(getClassicRouteIds(currentTargetId.value))
  return annotationState.routes.filter((route) => !routeIds.has(route.id))
})
const classicRouteDrawHint = computed(() => {
  if (annotationState.draftRoutePath.length >= 2) return '航线绘制完成，可以点击确定保存'
  if (classicRouteDrawingStarted.value) return '请在地图上依次点击航点，双击结束绘制'
  return '填写名称后点击绘制，在地图上勾画航线路径'
})
const detailClockTimer = window.setInterval(() => {
  detailNow.value = new Date()
}, 1000)

function formatDateTime(value: Date) {
  const date = [value.getFullYear(), value.getMonth() + 1, value.getDate()].map((item) => String(item).padStart(2, '0')).join('-')
  const time = [value.getHours(), value.getMinutes(), value.getSeconds()].map((item) => String(item).padStart(2, '0')).join(':')
  return `${date} ${time}`
}

function formatCoordinate(value?: number) {
  return value === undefined ? '-' : value.toFixed(6)
}

function formatNumber(value: number | undefined, digits: number) {
  return value === undefined ? '-' : value.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

function formatSigned(value: number | undefined, digits: number) {
  if (value === undefined) return '-'
  return `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`
}

function formatHeading(value?: number) {
  if (value === undefined) return '-'
  return `${((value % 360) + 360) % 360 < 0.05 ? 0 : (((value % 360) + 360) % 360).toFixed(1)}°`
}

function isActionActive(name: DetailActionName) {
  if (name === '关注') return Boolean(currentFavoriteTarget.value && isFavoriteTarget(currentFavoriteTarget.value.id, currentFavoriteTarget.value.type))
  if (name === '轨迹') return currentTargetInTimeline.value
  return false
}

function handleAction(name: DetailActionName) {
  if (name === '关注') {
    routePickerOpen.value = false
    if (classicRoutePopoverMode.value) cancelClassicRoutePopover()
    favoritePopoverOpen.value = !favoritePopoverOpen.value
    if (favoritePopoverOpen.value) selectedFavoriteGroupId.value = favoriteState.groups[0]?.id ?? ''
    return
  }
  favoritePopoverOpen.value = false
  if (name === '定位') {
    if (selectedEnvironment.value) locateSelectedEnvironment()
    else if (selectedNewsEvent.value) locateSelectedNewsEvent()
    else locateSelectedTarget()
    return
  }
  if (name === '轨迹') toggleCurrentTimeline()
}

function confirmFavorite() {
  const target = currentFavoriteTarget.value
  if (!target || !selectedFavoriteGroupId.value) return
  const added = addFavoriteTarget(selectedFavoriteGroupId.value, target)
  if (!added) {
    ElMessage.warning('该目标已在所选关注分组中')
    return
  }
  favoritePopoverOpen.value = false
  ElMessage.success('已添加到关注目标分组')
}

function toggleCurrentTimeline() {
  if (selectedEntity.value) {
    const wasAdded = isInTimeline(selectedEntity.value.id)
    toggleTimelineEntity(selectedEntity.value.id)
    ElMessage.success(wasAdded ? '已从时间轴移除' : '已添加到时间轴')
    return
  }
  if (selectedShip.value) {
    const wasAdded = isShipInTimeline(selectedShip.value.id)
    toggleTimelineShip(selectedShip.value.id)
    ElMessage.success(wasAdded ? '已从时间轴移除' : '已添加到时间轴')
  }
}

function selectDetailTab(tab: 'basic' | 'routes' | 'records' | 'alerts' | 'network') {
  if (tab !== 'routes') {
    routePickerOpen.value = false
    if (classicRoutePopoverMode.value) cancelClassicRoutePopover()
  }
  activeDetailTab.value = tab
}

function openRoutePicker() {
  favoritePopoverOpen.value = false
  if (classicRoutePopoverMode.value) cancelClassicRoutePopover()
  selectedExistingRouteIds.value = []
  routePickerOpen.value = true
}

function confirmExistingRoutes() {
  if (!currentTargetId.value) return
  selectedExistingRouteIds.value.forEach((routeId) => addClassicRoute(currentTargetId.value, routeId))
  routePickerOpen.value = false
  ElMessage.success('经典航线添加成功')
}

function openClassicRouteCreate() {
  favoritePopoverOpen.value = false
  routePickerOpen.value = false
  if (classicRoutePopoverMode.value) cancelClassicRoutePopover()
  classicRouteName.value = ''
  editingClassicRouteId.value = ''
  classicRouteDrawingStarted.value = false
  classicRoutePopoverMode.value = 'create'
}

function drawClassicRoute() {
  if (!classicRouteName.value) {
    ElMessage.warning('请输入航线名称')
    return
  }
  requestRouteDrawing(classicRouteName.value)
  classicRouteDrawingStarted.value = true
}

function confirmClassicRoute() {
  if (!currentTargetId.value) return
  const routeId = saveDraftRoute()
  if (!routeId) {
    ElMessage.warning('请先在地图上完成航线绘制')
    return
  }
  addClassicRoute(currentTargetId.value, routeId)
  classicRoutePopoverMode.value = null
  classicRouteDrawingStarted.value = false
  ElMessage.success('经典航线保存成功')
}

function cancelClassicRoutePopover() {
  if (classicRoutePopoverMode.value === 'create') cancelRouteDrawing()
  classicRoutePopoverMode.value = null
  classicRouteDrawingStarted.value = false
  editingClassicRouteId.value = ''
}

function openClassicRouteEdit(id: string, name: string) {
  routePickerOpen.value = false
  if (classicRoutePopoverMode.value) cancelClassicRoutePopover()
  editingClassicRouteId.value = id
  classicRouteName.value = name
  classicRouteDrawingStarted.value = false
  classicRoutePopoverMode.value = 'edit'
}

function confirmClassicRouteEdit() {
  if (!editingClassicRouteId.value || !classicRouteName.value) return
  renameRoute(editingClassicRouteId.value, classicRouteName.value)
  classicRoutePopoverMode.value = null
  editingClassicRouteId.value = ''
  ElMessage.success('航线名称已更新')
}

function selectClassicRoute(id: string) {
  selectedClassicRouteId.value = id
  focusRoute(id)
}

async function removeTargetClassicRoute(id: string, name: string) {
  try {
    await ElMessageBox.confirm(`确定从当前目标中删除经典航线“${name}”吗？`, '删除经典航线', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      customClass: 'dark-message-box'
    })
    removeClassicRoute(currentTargetId.value, id)
    if (selectedClassicRouteId.value === id) selectedClassicRouteId.value = ''
    ElMessage.success('经典航线已删除')
  } catch {
    // 用户取消删除时不需要提示。
  }
}

watch(currentTargetId, () => {
  favoritePopoverOpen.value = false
  routePickerOpen.value = false
  if (classicRoutePopoverMode.value === 'create') cancelRouteDrawing()
  classicRoutePopoverMode.value = null
  classicRouteDrawingStarted.value = false
  activeDetailTab.value = 'basic'
  classicRouteKeyword.value = ''
  selectedClassicRouteId.value = ''
})

onBeforeUnmount(() => {
  window.clearInterval(detailClockTimer)
})
</script>
