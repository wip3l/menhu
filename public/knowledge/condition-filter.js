(function (global) {
  'use strict'

  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
  const comparisons = {
    eq: ['等于', (a, b) => a === b],
    ne: ['不等于', (a, b) => a !== b],
    gt: ['大于', (a, b) => a > b],
    gte: ['大于或等于', (a, b) => a >= b],
    lt: ['小于', (a, b) => a < b],
    lte: ['小于或等于', (a, b) => a <= b],
    contains: ['包含', (a, b) => a.includes(b)],
    excludes: ['不包含', (a, b) => !a.includes(b)],
  }
  const operators = {
    text: ['contains', 'excludes', 'eq', 'ne'],
    number: ['eq', 'ne', 'gt', 'gte', 'lt', 'lte'],
    date: ['eq', 'ne', 'gt', 'gte', 'lt', 'lte'],
    'datetime-local': ['eq', 'ne', 'gt', 'gte', 'lt', 'lte'],
  }
  const condition = () => ({ field: '', operator: '', value: '' })
  const group = () => ({ logic: 'and', children: [condition()] })
  const options = (items, selected) => items.map(([value, label]) =>
    `<option value="${escape(value)}"${value === selected ? ' selected' : ''}>${escape(label)}</option>`).join('')

  function typedValue(value, type) {
    if (type === 'number') return Number(value)
    if (type === 'date') return typeof value === 'number' ? value : Date.parse(`${String(value).trim()}T00:00:00Z`)
    if (type === 'datetime-local') return typeof value === 'number' ? Math.floor(value / 1000) * 1000 : Date.parse(`${value.replace(' ', 'T')}Z`)
    return String(value).trim().toLocaleLowerCase('zh-CN')
  }

  function count(rules) {
    if (!rules) return 0
    return rules.children.reduce((sum, item) => sum + (item.children ? count(item) : 1), 0)
  }

  function describeCondition(item, fields) {
    const label = fields[item.field]?.label || item.field
    const op = comparisons[item.operator]?.[0] || item.operator
    return `${label} ${op} ${item.value}`
  }

  function summarize(rules, fields, nested = false) {
    if (!rules?.children?.length) return ''
    const joiner = rules.logic === 'or' ? ' 或 ' : ' 且 '
    const text = rules.children.map(item => item.children ? summarize(item, fields, true) : describeCondition(item, fields)).join(joiner)
    return nested && rules.children.length > 1 ? `(${text})` : text
  }

  function matcher(rules, fields) {
    if (!rules) return () => true
    const tests = rules.children.map(item => {
      if (item.children) return matcher(item, fields)
      const field = fields[item.field]
      if (!field || !comparisons[item.operator]) return () => true
      const expected = typedValue(item.value, field.type)
      return row => comparisons[item.operator][1](typedValue(field.read(row), field.type), expected)
    })
    return rules.logic === 'or' ? row => tests.some(test => test(row)) : row => tests.every(test => test(row))
  }

  function open({ host, trigger, title, fields, initial, icon, onApply }) {
    let draft = initial ? structuredClone(initial) : group()
    const dialog = document.createElement('dialog')
    dialog.className = 'knowledge-filter-dialog'
    dialog.setAttribute('aria-label', title)
    const iconButton = (action, name, symbol) => `<button type="button" class="ua-quiet knowledge-filter-icon" data-filter-action="${action}" aria-label="${name}" title="${name}">${icon(symbol)}</button>`
    dialog.innerHTML = `<form class="knowledge-filter-form" novalidate>
      <header><h3>${escape(title)}</h3>${iconButton('cancel', '关闭筛选', 'close')}</header>
      <div class="knowledge-filter-body"><div data-filter-tree></div></div>
      <footer><p data-filter-error role="alert"></p><button type="button" class="ua-quiet" data-filter-action="clear">清空</button><button type="button" class="ua-quiet" data-filter-action="cancel">取消</button><button type="submit" class="ua-quiet knowledge-filter-confirm">确定</button></footer>
    </form>`
    const tree = dialog.querySelector('[data-filter-tree]')
    const error = dialog.querySelector('[data-filter-error]')
    const lookup = path => path ? path.split('.').reduce((node, index) => node.children[index], draft) : draft

    function groupMarkup(node, path = '', depth = 0) {
      const children = node.children.map((item, index) => {
        const id = path ? `${path}.${index}` : String(index)
        if (item.children) return groupMarkup(item, id, depth + 1)
        const type = fields[item.field]?.type || 'text'
        const choices = type === 'text' ? fields[item.field]?.options : null
        const listId = choices?.length ? `kf-list-${id.replaceAll('.', '-')}` : ''
        const methods = (operators[type] || []).map(key => [key, comparisons[key][0]])
        return `<div class="knowledge-filter-condition" data-filter-path="${id}">
          <label><span>筛选字段</span><select data-filter-input="field">${options([['', '请选择筛选字段'], ...Object.entries(fields).map(([key, field]) => [key, field.label])], item.field)}</select></label>
          <select data-filter-input="operator" aria-label="操作符"${item.field ? '' : ' disabled'}>${options([['', '操作符'], ...methods], item.operator)}</select>
          <input data-filter-input="value" aria-label="条件值" type="${type}" placeholder="请输入条件值" value="${escape(item.value)}"${listId ? ` list="${listId}"` : ''}${type === 'number' ? ' step="any"' : type === 'datetime-local' ? ' step="1"' : ''}${item.field ? '' : ' disabled'}>
          ${listId ? `<datalist id="${listId}">${choices.map(value => `<option value="${escape(value)}"></option>`).join('')}</datalist>` : ''}
          ${iconButton('remove', '删除条件', 'delete')}
        </div>`
      }).join('')
      return `<div class="knowledge-filter-group${depth ? ' is-nested' : ''}" data-filter-path="${path}">
        <select class="knowledge-filter-logic" data-filter-input="logic" aria-label="条件关系">${options([['and', '且'], ['or', '或']], node.logic)}</select>
        ${depth ? iconButton('remove', '删除条件组', 'delete') : ''}
        <div class="knowledge-filter-branches">${children}<div class="knowledge-filter-add">
          <button type="button" class="ua-quiet" data-filter-action="condition">${icon('plus')}添加条件</button>
          ${depth < 4 ? `<button type="button" class="ua-quiet" data-filter-action="group">${icon('branch')}添加关系</button>` : ''}
        </div></div>
      </div>`
    }

    function render(path = '', focus = '') {
      tree.innerHTML = groupMarkup(draft)
      if (focus) {
        const scope = tree.querySelector(`[data-filter-path="${path}"]`)
        scope?.querySelector(`[data-filter-input="${focus}"]`)?.focus()
      }
    }

    function update(event) {
      const input = event.target
      const key = input.dataset.filterInput
      if (!key) return
      const { filterPath } = input.closest('[data-filter-path]').dataset
      const node = lookup(filterPath)
      if (node[key] === input.value) return
      node[key] = input.value
      error.textContent = ''
      if (key === 'field') {
        node.operator = ''
        node.value = ''
        render(filterPath, node.field ? 'operator' : 'field')
      }
    }

    dialog.addEventListener('input', update)
    dialog.addEventListener('change', update)
    dialog.addEventListener('click', event => {
      const button = event.target.closest('[data-filter-action]')
      if (!button) return
      const { filterAction: action } = button.dataset
      if (action === 'cancel') { dialog.close(); return }
      error.textContent = ''
      if (action === 'clear') { draft = group(); render('0', 'field'); return }
      const path = button.closest('[data-filter-path]').dataset.filterPath
      if (action === 'remove') {
        const parts = path.split('.')
        const index = Number(parts.pop())
        const parent = parts.join('.')
        lookup(parent).children.splice(index, 1)
        render(parent, 'logic')
        return
      }
      const node = lookup(path)
      const next = path ? `${path}.${node.children.length}` : String(node.children.length)
      node.children.push(action === 'group' ? group() : condition())
      render(action === 'group' ? `${next}.0` : next, 'field')
    })

    function complete(node) {
      if (node.children) {
        const children = node.children.map(complete).filter(Boolean)
        return children.length ? { logic: node.logic, children } : null
      }
      const { field, operator, value } = node
      if (!field && !operator && !value) return null
      const type = fields[field]?.type
      if (!type || !operators[type].includes(operator) || !value.trim() || (type !== 'text' && !Number.isFinite(typedValue(value, type)))) {
        throw new Error('请为每条条件选择字段、操作符并填写有效的条件值。')
      }
      return { field, operator, value: value.trim() }
    }

    dialog.querySelector('form').addEventListener('submit', event => {
      event.preventDefault()
      let rules
      try { rules = complete(draft) } catch (issue) { error.textContent = issue.message; return }
      onApply(rules)
      dialog.close()
    })
    dialog.addEventListener('close', () => {
      dialog.remove()
      if (trigger.isConnected) trigger.focus({ preventScroll: true })
    }, { once: true })
    render()
    host.append(dialog)
    dialog.showModal()
    tree.querySelector('[data-filter-input="field"]')?.focus()
  }

  global.KnowledgeConditionFilter = { open, matcher, count, summarize, describeCondition }
})(globalThis)
