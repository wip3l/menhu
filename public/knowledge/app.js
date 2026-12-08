const paths = {
  back: "M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z",
  arrow: "M4,11V13H16L10.5,18.5L11.92,19.92L19.84,12L11.92,4.08L10.5,5.5L16,11H4Z",
  chevron: "M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z",
  down: "M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z",
  search: "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z",
  list: "M7,5H21V7H7V5M7,13V11H21V13H7M4,4.5A1.5,1.5 0 0,1 5.5,6A1.5,1.5 0 0,1 4,7.5A1.5,1.5 0 0,1 2.5,6A1.5,1.5 0 0,1 4,4.5M4,10.5A1.5,1.5 0 0,1 5.5,12A1.5,1.5 0 0,1 4,13.5A1.5,1.5 0 0,1 2.5,12A1.5,1.5 0 0,1 4,10.5M7,19V17H21V19H7M4,16.5A1.5,1.5 0 0,1 5.5,18A1.5,1.5 0 0,1 4,19.5A1.5,1.5 0 0,1 2.5,18A1.5,1.5 0 0,1 4,16.5Z",
  grid: "M3 11H11V3H3M5 5H9V9H5M13 21H21V13H13M15 15H19V19H15M3 21H11V13H3M5 15H9V19H5M13 3V11H21V3M19 9H15V5H19Z",
  layers: "M12,18.54L19.37,12.8L21,14.07L12,21.07L3,14.07L4.62,12.81L12,18.54M12,16L3,9L12,2L21,9L12,16M12,4.53L6.26,9L12,13.47L17.74,9L12,4.53Z",
  graph: "M21 16V13C21 11.89 20.11 11 19 11H13V8H15V2H9V8H11V11H5C3.89 11 3 11.89 3 13V16H1V22H7V16H5V13H11V16H9V22H15V16H13V13H19V16H17V22H23V16H21M11 4H13V6H11V4M5 20H3V18H5V20M13 20H11V18H13V20M21 20H19V18H21V20Z",
  pin: "M12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5M12,2A7,7 0 0,1 19,9C19,14.25 12,22 12,22C12,22 5,14.25 5,9A7,7 0 0,1 12,2M12,4A5,5 0 0,0 7,9C7,10 7,12 12,18.71C17,12 17,10 17,9A5,5 0 0,0 12,4Z",
  plane: "M20.56 3.91C21.15 4.5 21.15 5.45 20.56 6.03L16.67 9.92L18.79 19.11L17.38 20.53L13.5 13.1L9.6 17L9.96 19.47L8.89 20.53L7.13 17.35L3.94 15.58L5 14.5L7.5 14.87L11.37 11L3.94 7.09L5.36 5.68L14.55 7.8L18.44 3.91C19 3.33 20 3.33 20.56 3.91Z",
  radar: "M19.07,4.93L17.66,6.34C19.1,7.79 20,9.79 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12C4,7.92 7.05,4.56 11,4.07V6.09C8.16,6.57 6,9.03 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12C18,10.34 17.33,8.84 16.24,7.76L14.83,9.17C15.55,9.9 16,10.9 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12C8,10.14 9.28,8.59 11,8.14V10.28C10.4,10.63 10,11.26 10,12A2,2 0 0,0 12,14A2,2 0 0,0 14,12C14,11.26 13.6,10.62 13,10.28V2H12A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12C22,9.24 20.88,6.74 19.07,4.93Z",
  signal: "M12,21L15.6,16.2C14.6,15.45 13.35,15 12,15C10.65,15 9.4,15.45 8.4,16.2L12,21M12,3C7.95,3 4.21,4.34 1.2,6.6L3,9C5.5,7.12 8.62,6 12,6C15.38,6 18.5,7.12 21,9L22.8,6.6C19.79,4.34 16.05,3 12,3M12,9C9.3,9 6.81,9.89 4.8,11.4L6.6,13.8C8.1,12.67 9.97,12 12,12C14.03,12 15.9,12.67 17.4,13.8L19.2,11.4C17.19,9.89 14.7,9 12,9Z",
  ship: "M6,6H18V9.96L12,8L6,9.96M3.94,19H4C5.6,19 7,18.12 8,17C9,18.12 10.4,19 12,19C13.6,19 15,18.12 16,17C17,18.12 18.4,19 20,19H20.05L21.95,12.31C22.03,12.06 22,11.78 21.89,11.54C21.76,11.3 21.55,11.12 21.29,11.04L20,10.62V6C20,4.89 19.1,4 18,4H15V1H9V4H6A2,2 0 0,0 4,6V10.62L2.71,11.04C2.45,11.12 2.24,11.3 2.11,11.54C2,11.78 1.97,12.06 2.05,12.31M20,21C18.61,21 17.22,20.53 16,19.67C13.56,21.38 10.44,21.38 8,19.67C6.78,20.53 5.39,21 4,21H2V23H4C5.37,23 6.74,22.65 8,22C10.5,23.3 13.5,23.3 16,22C17.26,22.65 18.62,23 20,23H22V21H20Z",
  target: "M12,8A4,4 0 0,1 16,12A4,4 0 0,1 12,16A4,4 0 0,1 8,12A4,4 0 0,1 12,8M3.05,13H1V11H3.05C3.5,6.83 6.83,3.5 11,3.05V1H13V3.05C17.17,3.5 20.5,6.83 20.95,11H23V13H20.95C20.5,17.17 17.17,20.5 13,20.95V23H11V20.95C6.83,20.5 3.5,17.17 3.05,13M12,5A7,7 0 0,0 5,12A7,7 0 0,0 12,19A7,7 0 0,0 19,12A7,7 0 0,0 12,5Z",
  route: "M18,15A3,3 0 0,1 21,18A3,3 0 0,1 18,21C16.69,21 15.58,20.17 15.17,19H14V17H15.17C15.58,15.83 16.69,15 18,15M18,17A1,1 0 0,0 17,18A1,1 0 0,0 18,19A1,1 0 0,0 19,18A1,1 0 0,0 18,17M18,8A1.43,1.43 0 0,0 19.43,6.57C19.43,5.78 18.79,5.14 18,5.14C17.21,5.14 16.57,5.78 16.57,6.57A1.43,1.43 0 0,0 18,8M18,2.57A4,4 0 0,1 22,6.57C22,9.56 18,14 18,14C18,14 14,9.56 14,6.57A4,4 0 0,1 18,2.57M8.83,17H10V19H8.83C8.42,20.17 7.31,21 6,21A3,3 0 0,1 3,18C3,16.69 3.83,15.58 5,15.17V14H7V15.17C7.85,15.47 8.53,16.15 8.83,17M6,17A1,1 0 0,0 5,18A1,1 0 0,0 6,19A1,1 0 0,0 7,18A1,1 0 0,0 6,17M6,3A3,3 0 0,1 9,6C9,7.31 8.17,8.42 7,8.83V10H5V8.83C3.83,8.42 3,7.31 3,6A3,3 0 0,1 6,3M6,5A1,1 0 0,0 5,6A1,1 0 0,0 6,7A1,1 0 0,0 7,6A1,1 0 0,0 6,5M11,19V17H13V19H11M7,13H5V11H7V13Z",
  document: "M6,2A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6M6,4H13V9H18V20H6V4M8,12V14H16V12H8M8,16V18H13V16H8Z",
  book: "M19 1L14 6V17L19 12.5V1M21 5V18.5C19.9 18.15 18.7 18 17.5 18C15.8 18 13.35 18.65 12 19.5V6C10.55 4.9 8.45 4.5 6.5 4.5C4.55 4.5 2.45 4.9 1 6V20.65C1 20.9 1.25 21.15 1.5 21.15C1.6 21.15 1.65 21.1 1.75 21.1C3.1 20.45 5.05 20 6.5 20C8.45 20 10.55 20.4 12 21.5C13.35 20.65 15.8 20 17.5 20C19.15 20 20.85 20.3 22.25 21.05C22.35 21.1 22.4 21.1 22.5 21.1C22.75 21.1 23 20.85 23 20.6V6C22.4 5.55 21.75 5.25 21 5M10 18.41C8.75 18.09 7.5 18 6.5 18C5.44 18 4.18 18.19 3 18.5V7.13C3.91 6.73 5.14 6.5 6.5 6.5C7.86 6.5 9.09 6.73 10 7.13V18.41Z",
  media: "M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5C21,3.89 20.1,3 19,3M10,8V16L15,12L10,8Z",
  bolt: "M11 9.47V11H14.76L13 14.53V13H9.24L11 9.47M13 1L6 15H11V23L18 9H13V1Z",
  clock: "M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z",
  columns: "M4 5V18H21V5H4M14 7V16H11V7H14M6 7H9V16H6V7M19 16H16V7H19V16Z",
  close: "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",
  sort: "M18 21L14 17H17V7H14L18 3L22 7H19V17H22M2 19V17H12V19M2 13V11H9V13M2 7V5H6V7H2Z",
  expand: "M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z",
  filter: "M6,13H18V11H6M3,6V8H21V6M10,18H14V16H10V18Z",
  delete: "M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19M8,9H16V19H8V9M15.5,4L14.5,3H9.5L8.5,4H5V6H19V4H15.5Z",
  plus: "M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z",
  branch: "M13,14C9.64,14 8.54,15.35 8.18,16.24C9.25,16.7 10,17.76 10,19A3,3 0 0,1 7,22A3,3 0 0,1 4,19C4,17.69 4.83,16.58 6,16.17V7.83C4.83,7.42 4,6.31 4,5A3,3 0 0,1 7,2A3,3 0 0,1 10,5C10,6.31 9.17,7.42 8,7.83V13.12C8.88,12.47 10.16,12 12,12C14.67,12 15.56,10.66 15.85,9.77C14.77,9.32 14,8.25 14,7A3,3 0 0,1 17,4A3,3 0 0,1 20,7C20,8.34 19.12,9.5 17.91,9.86C17.65,11.29 16.68,14 13,14M7,18A1,1 0 0,0 6,19A1,1 0 0,0 7,20A1,1 0 0,0 8,19A1,1 0 0,0 7,18M7,4A1,1 0 0,0 6,5A1,1 0 0,0 7,6A1,1 0 0,0 8,5A1,1 0 0,0 7,4M17,6A1,1 0 0,0 16,7A1,1 0 0,0 17,8A1,1 0 0,0 18,7A1,1 0 0,0 17,6Z",
  check: "M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M12 20C7.59 20 4 16.41 4 12S7.59 4 12 4 20 7.59 20 12 16.41 20 12 20M16.59 7.58L10 14.17L7.41 11.59L6 13L10 17L18 9L16.59 7.58Z",
  pending: "M11 7V13L16.2 16.1L17 14.9L12.5 12.2V7H11M20 12V18H22V12H20M20 20V22H22V20H20M18 20C16.3 21.3 14.3 22 12 22C6.5 22 2 17.5 2 12S6.5 2 12 2C16.8 2 20.9 5.4 21.8 10H19.7C18.8 6.6 15.7 4 12 4C7.6 4 4 7.6 4 12S7.6 20 12 20C14.4 20 16.5 18.9 18 17.3V20Z",
  reset: "M14.73,20.83L17.58,18L14.73,15.17L16.15,13.76L19,16.57L21.8,13.76L23.22,15.17L20.41,18L23.22,20.83L21.8,22.24L19,19.4L16.15,22.24L14.73,20.83M13,19.88C13.04,20.18 12.94,20.5 12.71,20.71C12.32,21.1 11.69,21.1 11.3,20.71L7.29,16.7C7.06,16.47 6.96,16.16 7,15.87V10.75L2.21,4.62C1.87,4.19 1.95,3.56 2.38,3.22C2.57,3.08 2.78,3 3,3V3H17V3C17.22,3 17.43,3.08 17.62,3.22C18.05,3.56 18.13,4.19 17.79,4.62L13,10.75V19.88M5.04,5L9,10.06V15.58L11,17.58V10.05L14.96,5H5.04Z",
  tray: "M2 12H4V17H20V12H22V17A2 2 0 0 1 20 19H4A2 2 0 0 1 2 17Z",
}
const ico = (name, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${paths[name] || paths.grid}"/></svg>`
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=[['all','全部类型','grid'],['equipment','装备与设施','plane'],['signal','信号与目标','signal'],['space','空间与轨迹','route'],['activity','事件与组织','graph'],['content','文档与媒体','document']];
const styleMap={equipment:['#85acf4','#23344c'],signal:['#6cc2b5','#1d3636'],space:['#8db4ff','#22344f'],activity:['#bea0e8','#302b42'],content:['#d1ac74','#373023']};
const rawTypes = [
  ['主航线','main_route',7,'space','route'],
  ['电子目标','elec_object',731,'signal','target'],
  ['融合电子目标','fused_elec_object',globalThis.KnowledgeArchiveData.fusedTargets.length,'signal','target'],
  ['雷达设备','radar',17,'equipment','radar'],
  ['飞机装备','plane',83,'equipment','plane'],
  ['通信设备','comm',18,'equipment','signal'],
  ['航迹','flight_mission',898,'space','route'],
  ['雷达目标','radar_object',90,'signal','target'],
  ['通信目标','comm_object',90,'signal','target'],
  ['航空器目标','aircraft_object',globalThis.KnowledgeAircraft.targets.length,'signal','plane'],
  ['通信网','comm_net',24,'signal','graph'],
  ['导弹装备','missile',21,'equipment','bolt'],
  ['事件','event',15,'activity','clock'],
  ['文档','document',0,'content','document'],
  ['多媒体','media',6,'content','media'],
  ['机场','airport',globalThis.KnowledgeArchiveData.airports.length,'space','plane'],
  ['任务区域','active_area',15,'space','pin'],
  ['通信网活动','comm_net_activity',0,'activity','graph'],
];
const types=rawTypes.map(([name,id,count,group,icon])=>({name,id,count,group,icon}));
let total=types.reduce((s,t)=>s+t.count,0);
const routeNames=['四月主航线','联合编队训练航线','区域观测航线','常规巡航航线','设备标定航线','综合验证航线','日常保障航线'];
const recordCache=new Map();const data=t=>{if(!recordCache.has(t.id))recordCache.set(t.id,records(t));return recordCache.get(t.id);};
const state = {
  type: types.find(type => type.id === 'elec_object'),
  onlyData: false,
  openGroups: new Set(['signal']),
  view: 'table',
  search: '',
  rules: null,
  pageNum: 1,
  pageSize: 12,
  sort: 'default',
  columns: ['field1', 'field2', 'field3', 'relations', 'date'],
  globalSearch: '',
}
const app = document.getElementById('app')
const number = value => value.toLocaleString('zh-CN')
const Q = globalThis.KnowledgeConditionFilter
const sortOptions = [
  ['default', '默认顺序'], ['date', '最近更新'], ['name', '对象名称'], ['relations', '关联数量'],
]

function tint(type) {
  const [accent, background] = styleMap[type.group]
  return `--accent:${accent};--tint:${background}`
}

function groupName(group) {
  return groups.find(([id]) => id === group)?.[1] || ''
}

function options(items, selected) {
  return items.map(([value, label]) => `<option value="${esc(value)}"${String(value) === String(selected) ? ' selected' : ''}>${esc(label)}</option>`).join('')
}

function iconButton(icon, action, label, { id = '', pressed } = {}) {
  return `<button type="button" class="icon-btn" data-action="${action}" data-id="${esc(id)}" aria-label="${esc(label)}" title="${esc(label)}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${ico(icon)}</button>`
}

function topbar() {
  return `<header class="topbar knowledge-header">
    <div class="knowledge-brand">
      <button type="button" class="btn knowledge-home-btn" data-action="portal-back">${ico('back')}<span>返回门户</span></button>
      <span class="header-divider" aria-hidden="true"></span>
      <button type="button" class="brand-button" data-action="portal-back" aria-label="返回门户首页" title="返回门户首页"><img src="system-logo.png" width="34" height="34" alt=""></button>
      <h1>情报知识库</h1>
    </div>
    <div class="global-wrap">
      <label class="global-search">${ico('search')}<input id="global-search" aria-label="全库搜索" placeholder="全库搜索类型或对象…" autocomplete="off" value="${esc(state.globalSearch)}"><kbd class="keyhint">Ctrl K</kbd></label>
      <div id="global-results"></div>
    </div>
  </header>`
}

function side() {
  return `<aside class="knowledge-catalog" aria-labelledby="catalog-title">
    <div class="catalog-heading">
      <h2 id="catalog-title">${ico('layers')}对象类型</h2>
      <p id="catalog-total">${types.length} 类 · ${number(total)} 个对象</p>
    </div>
    <div class="catalog-filters">
      <label class="switch"><input id="only-data" type="checkbox" ${state.onlyData ? 'checked' : ''}>仅显示有对象的类型</label>
    </div>
    <nav id="types" class="catalog-tree" aria-label="对象类型"></nav>
  </aside>`
}

function renderTypes() {
  const visible = types.filter(type => !state.onlyData || type.count > 0)
  const host = document.getElementById('types')
  host.innerHTML = groups.slice(1).map(([id, name, icon]) => {
    const children = visible.filter(type => type.group === id)
    if (!children.length) return ''
    const expanded = state.openGroups.has(id)
    return `<div class="catalog-group">
      <button type="button" class="catalog-group-toggle" data-action="type-group" data-id="${id}" aria-expanded="${expanded}" aria-controls="catalog-${id}">
        ${ico(expanded ? 'down' : 'chevron', 'catalog-chevron')}${ico(icon, 'catalog-group-icon')}<span>${name}</span><small class="catalog-count">${children.length} 类</small>
      </button>
      <div id="catalog-${id}" class="catalog-children" ${expanded ? '' : 'hidden'}>
        ${children.map(type => {
          const active = state.type.id === type.id
          return `<div class="catalog-item${active ? ' is-active' : ''}">
            <button type="button" class="catalog-type" data-action="open-type" data-id="${type.id}" ${active ? 'aria-current="true"' : ''} title="${type.name} · ${number(type.count)} 个对象">
              ${ico(type.icon)}<span>${type.name}</span><small class="catalog-count">${number(type.count)}</small>
            </button>
          </div>`
        }).join('')}
      </div>
    </div>`
  }).join('') || '<p class="catalog-empty">没有匹配的对象类型</p>'
}

function render() {
  const tree = document.getElementById('types')
  const treeScroll = tree?.scrollTop || 0
  app.innerHTML = `${topbar()}<div class="knowledge-layout">${side()}<main class="knowledge-results" id="type-results" aria-labelledby="selected-type">${resultShell()}</main></div>`
  renderTypes()
  document.getElementById('types').scrollTop = treeScroll
  renderResults()
}

function openType(id) {
  const type = types.find(item => item.id === id)
  if (!type) return false
  const switching = state.type !== type
  state.openGroups.add(type.group)
  if (switching) {
    Object.assign(state, { type, search: '', rules: null, pageNum: 1, sort: 'default' })
  }
  state.globalSearch = ''
  render()
  if (switching) window.scrollTo(0, 0)
  return true
}

function recordConditionFields(type = state.type, list = data(type)) {
  const fields = {
    name: { label: '对象名称', type: 'text', read: record => record.name ?? '' },
    id: { label: '对象编号', type: 'text', read: record => record.id ?? '' },
  }
  schemaOf(type).forEach(([label], index) => {
    const key = `field${index + 1}`
    const values = list.map(record => record[key]).filter(value => value !== undefined && value !== null && value !== '')
    const fieldType = values.length && values.every(value => typeof value === 'number' && Number.isFinite(value))
      ? 'number'
      : values.length && values.every(value => /^\d{4}-\d{2}-\d{2}$/.test(String(value)))
        ? 'date'
        : 'text'
    fields[key] = {
      label,
      type: fieldType,
      read: record => record[key] ?? '',
      ...(fieldType === 'text' ? { options: [...new Set(values.map(String))].slice(0, 30) } : {}),
    }
  })
  if (type.id === 'aircraft_object') {
    fields.registration = { label: '注册尾号', type: 'text', read: record => record.registration ?? '' }
    fields.icaoAddress = { label: '民航识别地址（ICAO）', type: 'text', read: record => record.icaoAddress ?? '' }
  }
  fields.relations = { label: '关联对象', type: 'number', read: record => record.relations }
  fields.source = { label: '数据来源', type: 'text', read: record => record.source ?? '', options: [...new Set(list.map(record => record.source).filter(Boolean))].slice(0, 30) }
  fields.date = { label: '更新时间', type: 'date', read: record => record.date ?? '' }
  return fields
}

function filterButtonMarkup(ruleCount) {
  return `${ico('filter')}<span>条件筛选</span>${ruleCount ? `<span class="query-filter-badge">${ruleCount}</span>` : ''}`
}

function resultShell() {
  const type = state.type
  const records = data(type)
  const ruleCount = Q.count(state.rules)
  return `<section class="result-panel" aria-label="对象列表">
    <div class="results-header">
      <div class="results-main-left">
        <div class="results-title"><span class="type-icon results-type-icon" style="${tint(type)}">${ico(type.icon)}</span><h2 id="selected-type" tabindex="-1">${type.name}</h2><span id="result-count" role="status"></span></div>
        <span class="results-divider" aria-hidden="true"></span>
        <div class="query-fields" role="group" aria-label="对象列表筛选">
          <span class="search-field query-keyword-input">${ico('search')}<input id="record-search" type="search" aria-label="检索对象" placeholder="检索名称、编号或字段…" value="${esc(state.search)}" autocomplete="off"></span>
          <button type="button" class="btn query-filter-trigger" data-action="open-filter" aria-haspopup="dialog" data-filter-active="${ruleCount > 0}" ${records.length ? '' : 'disabled'}>${filterButtonMarkup(ruleCount)}</button>
          <button type="button" class="btn query-reset" data-action="reset-results">${ico('reset')}重置</button>
        </div>
      </div>
      <div class="results-actions">
        <label class="results-sort">${ico('sort')}<select id="record-sort" aria-label="对象排序">${options(sortOptions, state.sort)}</select></label>
        <div class="tool-relative">
          <button type="button" class="btn" data-action="columns" aria-label="设置显示字段" aria-expanded="false">${ico('columns')}显示字段</button>
          <div id="column-popover"></div>
        </div>
        <div class="segmented" role="group" aria-label="对象展示方式">
          ${[['table', '表格', 'list'], ['cards', '卡片', 'grid']].map(([id, label, icon]) => `<button type="button" data-action="view" data-id="${id}" class="${state.view === id ? 'active' : ''}" aria-pressed="${state.view === id}">${ico(icon)}${label}</button>`).join('')}
        </div>
      </div>
    </div>
    <div id="filter-tags"></div>
    <div id="records"></div>
    <div id="pagination"></div>
  </section>`
}

function availableCols() {
  return [
    ...schemaOf(state.type).map(([label], index) => [`field${index + 1}`, label]),
    ['relations', '关联对象'], ['source', '数据来源'], ['date', '更新时间'],
  ]
}

function filteredRecords() {
  const words = state.search.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matchesRules = Q.matcher(state.rules, recordConditionFields())
  const list = data(state.type).filter(record => {
    const text = [record.name, record.id, record.field1, record.field2, record.field3, record.registration, record.icaoAddress, record.source].join(' ').toLowerCase()
    return words.every(word => text.includes(word)) && matchesRules(record)
  })
  if (state.sort === 'date') list.sort((a, b) => b.date.localeCompare(a.date))
  if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }))
  if (state.sort === 'relations') list.sort((a, b) => b.relations - a.relations)
  return list
}

function cell(record, key) {
  if (key === 'relations') return `<span class="cell-count">${number(record.relations)} 个</span>`
  return esc(record[key] ?? '—')
}

function recordIcon() {
  return `<span class="row-icon" style="${tint(state.type)}">${ico(state.type.icon)}</span>`
}

function renderTable(page, columns) {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="对象数据表">
    <table class="knowledge-table"><thead><tr><th scope="col">对象名称 / 编号</th>
      ${columns.map(([, label]) => `<th scope="col">${esc(label)}</th>`).join('')}<th scope="col" class="archive-cell">操作</th>
    </tr></thead><tbody>
      ${page.map(record => `<tr>
        <td><button type="button" class="object-link" data-action="detail" data-id="${esc(record.id)}">${recordIcon()}<span><strong>${esc(record.name)}</strong><small>${esc(record.id)}</small></span></button></td>
        ${columns.map(([key]) => `<td>${cell(record, key)}</td>`).join('')}
        <td class="archive-cell"><button type="button" class="archive-link" data-action="detail" data-id="${esc(record.id)}" aria-label="查看${esc(record.name)}档案">${ico('document')}档案</button></td>
      </tr>`).join('')}
    </tbody></table>
  </div>`
}

function renderCards(page, columns) {
  return `<div class="record-grid">${page.map(record => `<button type="button" class="record-card" data-action="detail" data-id="${esc(record.id)}">
    <div class="record-card-head">${recordIcon()}<div><strong>${esc(record.name)}</strong><small class="muted">${esc(record.id)}</small></div></div>
    <dl>${columns.map(([key, label]) => `<div><dt>${esc(label)}</dt><dd>${cell(record, key)}</dd></div>`).join('')}</dl>
    <span class="card-archive">${ico('document')}查看档案${ico('arrow')}</span>
  </button>`).join('')}</div>`
}

function renderResults() {
  const list = filteredRecords()
  const pages = Math.max(1, Math.ceil(list.length / state.pageSize))
  state.pageNum = Math.min(pages, Math.max(1, state.pageNum))
  const start = (state.pageNum - 1) * state.pageSize
  const end = Math.min(start + state.pageSize, list.length)
  const fields = recordConditionFields()
  const ruleCount = Q.count(state.rules)
  const columns = availableCols().filter(([key]) => state.columns.includes(key))
  const filterTrigger = app.querySelector('[data-action="open-filter"]')
  if (filterTrigger) {
    filterTrigger.dataset.filterActive = String(ruleCount > 0)
    filterTrigger.innerHTML = filterButtonMarkup(ruleCount)
  }
  document.getElementById('result-count').textContent = `${number(list.length)} 条${ruleCount || state.search.trim() ? ` / ${number(state.type.count)} 条` : ''}`
  let tagsMarkup = ''
  if (ruleCount) {
    if (state.rules.logic === 'and' && state.rules.children.every(item => !item.children)) {
      tagsMarkup = `<div class="filter-tags">${state.rules.children.map((item, index) => {
        const text = Q.describeCondition(item, fields)
        return `<span class="tag"><button type="button" class="tag-edit" data-action="open-filter" title="编辑筛选条件">${esc(text)}</button>${iconButton('close', 'remove-filter', `移除条件：${text}`, { id: String(index) })}</span>`
      }).join('')}</div>`
    } else {
      const summary = Q.summarize(state.rules, fields)
      tagsMarkup = `<div class="filter-tags"><span class="tag"><button type="button" class="tag-edit" data-action="open-filter" title="编辑筛选条件">${esc(summary)}</button>${iconButton('close', 'remove-filter', '清空筛选条件', { id: 'all' })}</span></div>`
    }
  }
  document.getElementById('filter-tags').innerHTML = tagsMarkup
  const page = list.slice(start, end)
  document.getElementById('records').innerHTML = !page.length
    ? `<div class="empty results-empty">${ico(state.type.count ? 'search' : 'tray')}
      <strong>${state.type.count ? '没有符合条件的对象' : '该类型暂无对象'}</strong>
      <p>${state.type.count ? '可更换关键词或重置筛选条件。' : '可从左侧切换到其他对象类型。'}</p>
      ${state.type.count ? '<button type="button" class="btn" data-action="reset-results">重置查询</button>' : ''}
    </div>`
    : state.view === 'table' ? renderTable(page, columns) : renderCards(page, columns)
  document.getElementById('pagination').innerHTML = list.length
    ? `<div class="pagination"><span>第 ${number(start + 1)}–${number(end)} 条，共 ${number(list.length)} 条</span><div class="pages">
      <label class="page-size"><select id="page-size" aria-label="每页条数">${options([10, 12, 20, 50].map(size => [size, `${size} 条 / 页`]), state.pageSize)}</select></label>
      <button type="button" class="icon-btn" data-action="prev-page" ${state.pageNum === 1 ? 'disabled' : ''} aria-label="上一页" title="上一页">${ico('back')}</button>
      <label class="page-jump"><input id="page-number" type="number" min="1" max="${pages}" value="${state.pageNum}" aria-label="跳转到页码"><span>/ ${pages} 页</span></label>
      <button type="button" class="icon-btn" data-action="next-page" ${state.pageNum === pages ? 'disabled' : ''} aria-label="下一页" title="下一页">${ico('arrow')}</button>
    </div></div>`
    : ''
}

function openConditionFilter(trigger) {
  Q.open({
    host: document.body,
    trigger,
    title: `条件筛选 · ${state.type.name}`,
    fields: recordConditionFields(),
    initial: state.rules,
    icon: ico,
    onApply(rules) {
      state.rules = rules
      changePage(1)
    },
  })
}

function refreshQuery(focusId) {
  document.getElementById('record-search').value = state.search
  state.pageNum = 1
  renderResults()
  if (focusId) document.getElementById(focusId)?.focus()
}

function closeColumns() {
  document.getElementById('column-popover')?.replaceChildren()
  app.querySelector('[data-action="columns"]')?.setAttribute('aria-expanded', 'false')
}

function columns(trigger) {
  const host = document.getElementById('column-popover')
  if (host.innerHTML) return closeColumns()
  trigger.setAttribute('aria-expanded', 'true')
  host.innerHTML = `<fieldset class="popover columns"><legend>显示字段</legend>${availableCols().map(([key, label]) =>
    `<label><input type="checkbox" class="column-check" value="${key}" ${state.columns.includes(key) ? 'checked' : ''}>${esc(label)}</label>`).join('')}</fieldset>`
}

function globalResults() {
  const host = document.getElementById('global-results')
  const query = state.globalSearch.trim().toLowerCase()
  if (!query) {
    host.replaceChildren()
    return
  }
  const matchingTypes = types.filter(type => `${type.name} ${type.id}`.toLowerCase().includes(query)).slice(0, 4)
  const matchingRecords = []
  for (const type of types) {
    const matches = data(type).filter(record => [record.name, record.id, record.registration, record.icaoAddress].join(' ').toLowerCase().includes(query))
    matchingRecords.push(...matches.slice(0, 5 - matchingRecords.length))
    if (matchingRecords.length === 5) break
  }
  host.innerHTML = `<div class="global-results">
    ${matchingTypes.length ? '<div class="label">对象类型</div>' : ''}
    ${matchingTypes.map(type => `<button type="button" class="global-item" data-action="open-type" data-id="${type.id}">${ico(type.icon)}<span>${type.name}<small>${number(type.count)} 个对象</small></span></button>`).join('')}
    ${matchingRecords.length ? '<div class="label">对象</div>' : ''}
    ${matchingRecords.map(record => `<button type="button" class="global-item" data-action="global-object" data-type="${record.type}" data-id="${esc(record.id)}">${ico('document')}<span>${esc(record.name)}<small>${esc(record.id)}</small></span></button>`).join('')}
    ${!matchingTypes.length && !matchingRecords.length ? '<div class="label">未找到相关类型或对象</div>' : ''}
  </div>`
}

function clearGlobalSearch() {
  state.globalSearch = ''
  const input = document.getElementById('global-search')
  if (input) input.value = ''
  document.getElementById('global-results')?.replaceChildren()
}

function focusAction(action, id = '') {
  const buttons = app.querySelectorAll(`[data-action="${action}"]`)
  const match = Array.from(buttons).find(button => (button.dataset.id || '') === id)
  match?.focus({ preventScroll: true })
}

document.addEventListener('click', event => {
  if (!event.target.closest('.global-wrap')) clearGlobalSearch()
  if (!event.target.closest('.tool-relative')) closeColumns()
  const button = event.target.closest('[data-action]')
  if (!button) return
  const { action, id } = button.dataset
  switch (action) {
    case 'open-type': {
      const fromCatalog = button.classList.contains('catalog-type')
      openType(id)
      if (fromCatalog && !window.matchMedia('(max-width: 680px)').matches) focusAction(action, id)
      else document.getElementById('selected-type').focus()
      break
    }
    case 'type-group':
      if (state.openGroups.has(id)) state.openGroups.delete(id)
      else state.openGroups.add(id)
      renderTypes()
      focusAction(action, id)
      break
    case 'open-filter':
      openConditionFilter(button)
      break
    case 'remove-filter':
      if (id === 'all' || !state.rules) state.rules = null
      else {
        const next = state.rules.children.filter((_, index) => index !== Number(id))
        state.rules = next.length ? { ...state.rules, children: next } : null
      }
      refreshQuery()
      focusAction('open-filter')
      break
    case 'reset-results':
      Object.assign(state, { search: '', rules: null })
      refreshQuery('record-search')
      break
    case 'view':
      state.view = id
      render()
      focusAction(action, id)
      break
    case 'columns':
      columns(button)
      break
    case 'prev-page':
    case 'next-page':
      changePage(state.pageNum + (action === 'next-page' ? 1 : -1))
      if (app.querySelector(`[data-action="${action}"]:not(:disabled)`)) focusAction(action)
      else document.getElementById('page-number')?.focus({ preventScroll: true })
      break
    case 'detail':
      showDetail(id)
      break
    case 'global-object':
      showDetail(id, button.dataset.type)
      break
  }
})

function changePage(page) {
  const viewport = app.querySelector('#records .table-scroll')
  const scrollLeft = viewport?.scrollLeft || 0
  state.pageNum = Number.isFinite(page) ? Math.trunc(page) : state.pageNum
  renderResults()
  const nextViewport = app.querySelector('#records .table-scroll')
  if (nextViewport) nextViewport.scrollLeft = scrollLeft
}

document.addEventListener('input', event => {
  const { id, value } = event.target
  if (id === 'record-search') {
    state.search = value
    changePage(1)
  }
  if (id === 'global-search') {
    state.globalSearch = value
    globalResults()
  }
})

document.addEventListener('change', event => {
  const { id, value, checked } = event.target
  if (id === 'only-data') {
    state.onlyData = checked
    renderTypes()
  }
  if (id === 'record-sort') {
    state.sort = value
    changePage(1)
  }
  if (id === 'page-size') {
    state.pageSize = Number(value)
    changePage(1)
    document.getElementById(id)?.focus({ preventScroll: true })
  }
  if (id === 'page-number') {
    changePage(value === '' ? state.pageNum : Number(value))
    if (document.activeElement === document.body) document.getElementById(id)?.focus({ preventScroll: true })
  }
  if (event.target.classList.contains('column-check')) {
    state.columns = checked ? [...state.columns, value] : state.columns.filter(key => key !== value)
    changePage(state.pageNum)
  }
})

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    document.getElementById('global-search').focus()
  }
  if (event.key === 'Escape') {
    if (document.getElementById('column-popover')?.innerHTML) {
      closeColumns()
      focusAction('columns')
    } else clearGlobalSearch()
  }
  if (event.key === 'Enter' && event.target.id === 'global-search') {
    event.preventDefault()
    app.querySelector('.global-results [data-action]')?.click()
  }
  if (event.key === 'Enter' && event.target.id === 'page-number') {
    event.preventDefault()
    changePage(event.target.value === '' ? state.pageNum : Number(event.target.value))
    document.getElementById('page-number')?.focus({ preventScroll: true })
  }
})
