/* 对象类型统计 —— 独立路由 #/tools/domain-knowledge/object-types
   由左侧「对象类型」按钮进入，聚合全部类型的实例规模 / 关联 / 来源统计。 */

Object.assign(state, { otSearch: '', otGroup: 'all', otSort: 'default', otOnlyData: false });

let otCache = null;
function otReset() { otCache = null; }

function otRows() {
  if (!otCache) otCache = types.map(t => ({ t, ...statsOf(t) }));
  return otCache;
}

function otSummary(rows = otRows()) {
  const total = rows.reduce((a, x) => a + x.total, 0);
  const active = rows.filter(x => x.total > 0).length;
  const avgRel = total ? rows.reduce((a, x) => a + x.avgRel * x.total, 0) / total : 0;
  const maxRel = rows.reduce((a, x) => Math.max(a, x.maxRel), 0);
  const latest = rows.map(x => x.latest).filter(v => v && v !== '—').sort().pop() || '—';
  const srcA = rows.reduce((a, x) => a + (x.sources.find(src => src.label === '数据集 A')?.count || 0), 0);
  return {
    total, active, avgRel, maxRel, latest, srcA, srcB: total - srcA,
    types: rows.length,
    avgPerType: rows.length ? total / rows.length : 0,
    avgPerActive: active ? total / active : 0,
    groups: new Set(rows.filter(x => x.total > 0).map(x => x.t.group)).size,
  };
}

/* 当前分类范围内的全部类型（不受搜索/开关影响），用于 KPI 与图表 */
function otScopeRows() {
  return otRows().filter(x => state.otGroup === 'all' || x.t.group === state.otGroup);
}

function otGroups() {
  const rows = otRows();
  return groups.filter(([id]) => id !== 'all').map(([id, name, icon]) => {
    const list = rows.filter(x => x.t.group === id);
    return { id, name, icon, types: list.length, active: list.filter(x => x.total > 0).length, total: list.reduce((a, x) => a + x.total, 0) };
  }).sort((a, b) => b.total - a.total);
}

function otBuckets(rows = otRows()) {
  const defs = [['0', 0, 0], ['1–49', 1, 49], ['50–199', 50, 199], ['200+', 200, Infinity]];
  return defs.map(([label, lo, hi]) => ({ label, count: rows.filter(x => x.total >= lo && x.total <= hi).length }));
}

function otScope() {
  const q = (state.otSearch || '').trim().toLowerCase();
  const rows = otRows().filter(x => (state.otGroup === 'all' || x.t.group === state.otGroup) && (!state.otOnlyData || x.total > 0) && (!q || `${x.t.name} ${x.t.id}`.toLowerCase().includes(q)));
  const byName = (a, b) => a.t.name.localeCompare(b.t.name, 'zh-CN');
  const sorters = {
    count: (a, b) => b.total - a.total,
    relations: (a, b) => b.avgRel - a.avgRel,
    name: byName,
    default: (a, b) => (b.total > 0) - (a.total > 0) || b.total - a.total || byName(a, b),
  };
  return rows.slice().sort(sorters[state.otSort] || sorters.default);
}

function objectTypesShell() {
  const scope = otScopeRows();
  const s = otSummary(scope);
  const all = otSummary();
  const gs = otGroups();
  const maxG = Math.max(...gs.map(g => g.total), 1);
  const top = scope.filter(x => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 6);
  const maxTop = Math.max(...top.map(x => x.total), 1);
  const buckets = otBuckets(scope);
  const maxB = Math.max(...buckets.map(b => b.count), 1);
  const sortValue = state.otSort;
  const share = all.total ? Math.round(s.total / all.total * 100) : 0;
  const hasData = s.total > 0;
  const scopeName = state.otGroup === 'all' ? '全部实例' : groupName(state.otGroup);

  const kpis = `<div class="stats-kpis">
    <div class="stat-kpi"><span>对象类型</span><strong>${s.types}</strong><small>其中 ${s.active} 类已有实例</small></div>
    <div class="stat-kpi"><span>实例总数</span><strong>${s.total.toLocaleString()}</strong><small>${state.otGroup === 'all' ? `覆盖 ${s.groups} 个领域分类` : `占全部实例 ${share}%`}</small></div>
    <div class="stat-kpi"><span>平均每类型实例</span><strong>${Math.round(s.avgPerType).toLocaleString()}</strong><small>${s.active ? `有数据的类型平均 ${Math.round(s.avgPerActive).toLocaleString()}` : '当前分类暂无实例'}</small></div>
    <div class="stat-kpi"><span>平均关联对象</span><strong>${hasData ? s.avgRel.toFixed(1) : '—'}</strong><small>${hasData ? `单对象最多 ${s.maxRel} 个` : '暂无数据'}</small></div>
    <div class="stat-kpi"><span>最近更新</span><strong class="sm">${hasData ? s.latest.slice(5) : '—'}</strong><small>${hasData ? '2026 年' : '暂无更新'}</small></div>
  </div>`;

  const groupChart = `<div class="chart-card"><h3>领域分类分布<span>点击筛选</span></h3><div class="hbars">${gs.map(g => `<button class="hbar ${state.otGroup === g.id ? 'active' : ''}" data-action="ot-group" data-id="${g.id}"><span title="${esc(g.name)}">${esc(g.name)}</span><span class="track"><i style="width:${Math.round(g.total / maxG * 100)}%"></i></span><b>${g.total.toLocaleString()}</b></button>`).join('')}</div></div>`;

  const topChart = top.length
    ? `<div class="chart-card"><h3>实例量 Top ${top.length}<span>当前范围</span></h3><div class="vbars">${top.map(x => `<div class="vbar" title="${esc(x.t.name)}：${x.total} 个实例"><span class="v">${x.total > 999 ? (x.total / 1000).toFixed(1) + 'k' : x.total}</span><i style="height:${Math.max(Math.round(x.total / maxTop * 100), 2)}%"></i><small>${esc(x.t.name.slice(0, 4))}</small></div>`).join('')}</div></div>`
    : `<div class="chart-card"><h3>实例量 Top</h3><p class="chart-empty">当前分类暂无实例数据</p></div>`;

  const aPct = s.total ? Math.round(s.srcA / s.total * 100) : 0;
  // 数据来源双色:主色蓝 #6197ff + 辅色青 #4fb0a1(与 style.css 中 .ot-src 小方块保持同色)
  const sourceChart = hasData
    ? `<div class="chart-card"><h3>数据来源构成<span>当前范围</span></h3><div class="donut-row"><div class="donut" style="background:conic-gradient(#6197ff 0 ${aPct}%,#4fb0a1 ${aPct}% 100%)"><span>${aPct}<i>%</i></span></div><ul class="legend"><li><i style="background:#6197ff"></i>数据集 A<b>${s.srcA.toLocaleString()}</b></li><li><i style="background:#4fb0a1"></i>数据集 B<b>${s.srcB.toLocaleString()}</b></li></ul></div></div>`
    : `<div class="chart-card"><h3>数据来源构成</h3><p class="chart-empty">当前分类暂无实例数据</p></div>`;

  const bucketChart = `<div class="chart-card"><h3>类型规模分布<span>按实例数分档</span></h3><div class="vbars">${buckets.map(b => `<div class="vbar" title="${b.label} 个实例的类型：${b.count} 个"><span class="v">${b.count}</span><i style="height:${Math.max(Math.round(b.count / maxB * 100), 2)}%"></i><small>${b.label}</small></div>`).join('')}</div></div>`;

  return `<button class="backlink" data-action="back-home">${ico('back')}返回领域知识库</button>
  <div class="headline"><div><div class="page-overline">DOMAIN KNOWLEDGE / 对象类型统计</div><div class="page-heading"><h1>对象类型统计</h1><span class="heading-count">${s.types}</span></div><p class="intro">按对象类型查看实例规模、关联情况与数据来源，点击任意类型可继续浏览其对象。</p></div><span class="sample">统计口径 · ${esc(scopeName)}</span></div>
  <section class="stats-panel">${kpis}<div class="stats-charts">${sourceChart}${groupChart}${topChart}${bucketChart}</div></section>
  <div class="toolbar"><label class="search-field">${ico('search')}<input id="ot-search" aria-label="搜索对象类型" placeholder="搜索类型名称或英文标识…" value="${esc(state.otSearch)}" autocomplete="off"></label><span class="spacer"></span><label class="switch"><input id="ot-only-data" type="checkbox" ${state.otOnlyData ? 'checked' : ''}>仅显示有数据的类型</label><label class="select-wrap"><select id="ot-sort" aria-label="类型排序"><option value="default" ${sortValue === 'default' ? 'selected' : ''}>默认排序</option><option value="count" ${sortValue === 'count' ? 'selected' : ''}>实例数从多到少</option><option value="relations" ${sortValue === 'relations' ? 'selected' : ''}>平均关联从多到少</option><option value="name" ${sortValue === 'name' ? 'selected' : ''}>类型名称排序</option></select></label></div>
  <div class="category-tabs"><button class="category-tab ${state.otGroup === 'all' ? 'active' : ''}" data-action="ot-group" data-id="all">全部<small>${types.length}</small></button>${groups.filter(([id]) => id !== 'all').map(([id, name]) => `<button class="category-tab ${state.otGroup === id ? 'active' : ''}" data-action="ot-group" data-id="${id}">${name}<small>${types.filter(t => t.group === id).length}</small></button>`).join('')}</div>
  <div id="ot-table"></div>
  <footer class="main-foot"><span id="ot-summary"></span><span>KNOWLEDGE CONNECTS EVERYTHING</span></footer>`;
}

function otSourceCell(x) {
  if (!x.total) return '<span class="ot-none">—</span>';
  const a = x.sources.find(s => s.label === '数据集 A')?.count || 0;
  const b = x.total - a;
  return `<span class="ot-src"><i class="srca"></i>A ${a}</span><span class="ot-src"><i class="srcb"></i>B ${b}</span>`;
}

function renderObjectTypes() {
  const rows = otRows();
  const list = otScope();
  const maxTotal = Math.max(...rows.map(x => x.total), 1);
  const host = document.getElementById('ot-table');
  if (!host) return;

  host.innerHTML = list.length ? `<div class="table-scroll"><table class="ot-table"><thead><tr><th>对象类型</th><th>领域分类</th><th class="num-col">实例数</th><th class="num-col">平均关联</th><th>数据来源</th><th>最近更新</th><th></th></tr></thead><tbody>${list.map(x => {
    const t = x.t;
    return `<tr class="ot-row ${x.total ? '' : 'zero'}" data-action="open-type" data-id="${t.id}" tabindex="0" role="link" aria-label="查看${esc(t.name)}的 ${x.total} 个对象">
      <td><div class="ot-name"><span class="type-icon" style="${tint(t)}">${ico(t.icon)}</span><div><strong>${esc(t.name)}</strong><small class="mono">${t.id}</small></div></div></td>
      <td><span class="ot-cat">${groupName(t.group)}</span></td>
      <td class="num-col"><div class="ot-count"><b>${x.total.toLocaleString()}</b><span class="ot-track"><i style="width:${Math.max(Math.round(x.total / maxTotal * 100), x.total ? 3 : 0)}%"></i></span></div></td>
      <td class="num-col">${x.total ? x.avgRel.toFixed(1) : '<span class="ot-none">—</span>'}</td>
      <td>${otSourceCell(x)}</td>
      <td class="ot-date">${x.total ? esc(x.latest.slice(5)) : '<span class="ot-none">—</span>'}</td>
      <td>${ico('chevron', 'row-arrow')}</td>
    </tr>`;
  }).join('')}</tbody></table></div>` : `<div class="empty" style="border:0;background:none">${ico('search')}<strong>没有匹配的对象类型</strong><div>尝试其他关键词，或调整分类与筛选条件。</div><button class="btn" data-action="ot-reset">重置筛选</button></div>`;

  const total = list.reduce((a, x) => a + x.total, 0);
  const scopeCount = state.otGroup === 'all' ? rows.length : rows.filter(x => x.t.group === state.otGroup).length;
  document.getElementById('ot-summary').textContent = `显示 ${list.length} / ${scopeCount} 个对象类型 · 合计 ${total.toLocaleString()} 个实例${state.otGroup === 'all' ? '' : ' · 当前分类：' + groupName(state.otGroup)}`;
}

/* 路由联动：iframe 内点击时通知外层 Vue 更新 hash，使地址栏进入独立路由 */
function otNavigate(route) {
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ type: 'knowledge:navigate', route }, window.location.origin); } catch (err) { /* ignore */ }
  }
}
function otEnter() {
  otReset();
  state.page = 'object-types';
  state.otGroup = groups.some(g => g[0] === state.group) ? state.group : 'all';
  state.otSearch = '';
  state.type = null;
  state.selected = null;
  state.globalSearch = '';
  state.mobile = false;
  closeOverlay();
  render();
  window.scrollTo(0, 0);
  otNavigate('object-types');
}
function otLeave() {
  if (state.page !== 'object-types') return;
  state.page = 'home';
  state.group = 'all';
  render();
  window.scrollTo(0, 0);
  otNavigate('library');
}

window.addEventListener('message', event => {
  if (event.origin !== window.location.origin) return;
  const d = event.data || {};
  if (d.type !== 'knowledge:route') return;
  if (d.route === 'object-types') { if (state.page !== 'object-types') otEnter(); }
  else if (state.page === 'object-types') { state.page = 'home'; render(); window.scrollTo(0, 0); }
});
