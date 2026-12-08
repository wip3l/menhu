// 通用搜索与嵌套条件筛选引擎（支持关键词全文匹配 + 嵌套「且 / 或」条件树）
// 与 情报知识库 (KnowledgeConditionFilter) 及 态势系统 (LayerFilterDialog) 口径保持一致

export const OPERATOR_META = {
  eq: { label: '等于', needsValue: true, multi: false },
  ne: { label: '不等于', needsValue: true, multi: false },
  in: { label: '属于', needsValue: true, multi: true },
  notIn: { label: '不属于', needsValue: true, multi: true },
  contains: { label: '包含', needsValue: true, multi: false },
  excludes: { label: '不包含', needsValue: true, multi: false },
  gt: { label: '大于', needsValue: true, multi: false },
  gte: { label: '大于等于', needsValue: true, multi: false },
  lt: { label: '小于', needsValue: true, multi: false },
  lte: { label: '小于等于', needsValue: true, multi: false },
  isEmpty: { label: '为空', needsValue: false, multi: false },
  notEmpty: { label: '不为空', needsValue: false, multi: false },
}

export const FIELD_OPERATORS = {
  enum: ['eq', 'ne', 'in', 'notIn', 'contains', 'excludes'],
  text: ['contains', 'excludes', 'eq', 'ne', 'isEmpty', 'notEmpty'],
  number: ['gte', 'lte', 'gt', 'lt', 'eq', 'ne'],
  date: ['gte', 'lte', 'gt', 'lt', 'eq', 'ne'],
}

let uidSeq = 1
export function nextNodeId(prefix = 'cond') {
  uidSeq += 1
  return `${prefix}-${Date.now().toString(36)}-${uidSeq}`
}

export function createCondition(field = '', fieldsMap = null) {
  const def = field && fieldsMap ? fieldsMap[field] : null
  const ops = def ? (FIELD_OPERATORS[def.type] || FIELD_OPERATORS.text) : []
  const op = ops[0] || ''
  return {
    id: nextNodeId('cond'),
    field,
    operator: op,
    value: op === 'in' || op === 'notIn' ? [] : '',
  }
}

export function createConditionGroup(logic = 'and', withInitial = true) {
  return {
    id: nextNodeId('grp'),
    logic: logic === 'or' ? 'or' : 'and',
    children: withInitial ? [createCondition()] : [],
  }
}

export function cloneRules(node) {
  if (!node) return null
  if (Array.isArray(node.children)) {
    return {
      id: node.id || nextNodeId('grp'),
      logic: node.logic === 'or' ? 'or' : 'and',
      children: node.children.map(cloneRules).filter(Boolean),
    }
  }
  return {
    id: node.id || nextNodeId('cond'),
    field: node.field || '',
    operator: node.operator || '',
    value: Array.isArray(node.value) ? [...node.value] : (node.value ?? ''),
  }
}

export function toFieldsMap(fields) {
  if (!fields) return {}
  if (!Array.isArray(fields)) return fields
  const map = {}
  for (const f of fields) {
    if (f && f.key) map[f.key] = f
  }
  return map
}

export function operatorsForField(fieldDef) {
  const type = fieldDef?.type || 'text'
  const keys = FIELD_OPERATORS[type] || FIELD_OPERATORS.text
  return keys.map((key) => ({ value: key, label: OPERATOR_META[key].label }))
}

export function isMultiOperator(operator) {
  return Boolean(OPERATOR_META[operator]?.multi)
}

export function operatorNeedsValue(operator) {
  return OPERATOR_META[operator]?.needsValue !== false
}

export function countConditions(rules) {
  if (!rules || !Array.isArray(rules.children)) return 0
  return rules.children.reduce((sum, item) => {
    if (Array.isArray(item.children)) return sum + countConditions(item)
    return sum + 1
  }, 0)
}

function normalizeString(v) {
  return String(v ?? '').trim().toLocaleLowerCase('zh-CN')
}

function readFieldValue(row, fieldDef) {
  if (!fieldDef) return ''
  if (typeof fieldDef.read === 'function') return fieldDef.read(row)
  return row?.[fieldDef.key]
}

function isBlankValue(v) {
  if (v === null || v === undefined) return true
  if (Array.isArray(v)) return v.length === 0
  return String(v).trim() === ''
}

export function describeCondition(item, fieldsInput) {
  const fieldsMap = toFieldsMap(fieldsInput)
  const def = fieldsMap[item.field]
  const label = def?.label || item.field || '字段'
  const opLabel = OPERATOR_META[item.operator]?.label || item.operator || ''
  if (!operatorNeedsValue(item.operator)) {
    return `${label} ${opLabel}`
  }
  const unit = def?.unit ? ` ${def.unit}` : ''
  const valText = Array.isArray(item.value)
    ? item.value.join('、')
    : `${item.value}${unit}`
  return `${label} ${opLabel} ${valText}`
}

export function summarizeRules(rules, fieldsInput, nested = false) {
  if (!rules || !Array.isArray(rules.children) || !rules.children.length) return ''
  const fieldsMap = toFieldsMap(fieldsInput)
  const joiner = rules.logic === 'or' ? ' 或 ' : ' 且 '
  const parts = rules.children
    .map((item) => (Array.isArray(item.children) ? summarizeRules(item, fieldsMap, true) : describeCondition(item, fieldsMap)))
    .filter(Boolean)
  if (!parts.length) return ''
  const text = parts.join(joiner)
  return nested && parts.length > 1 ? `(${text})` : text
}

/**
 * 校验并归一化条件树（忽略整行均空白的占位条件，不完整行抛出中文提示）
 */
export function validateAndNormalizeRules(node, fieldsInput) {
  const fieldsMap = toFieldsMap(fieldsInput)
  if (!node || !Array.isArray(node.children)) return null

  const normalizedChildren = []
  for (const item of node.children) {
    if (Array.isArray(item.children)) {
      const sub = validateAndNormalizeRules(item, fieldsMap)
      if (sub) normalizedChildren.push(sub)
      continue
    }
    const { field, operator, value } = item
    const emptyVal = isBlankValue(value)
    // 整行为空则忽略
    if (!field && !operator && emptyVal) continue

    const def = fieldsMap[field]
    if (!def) {
      throw new Error('请为每条筛选条件选择有效的筛选字段。')
    }
    const allowed = FIELD_OPERATORS[def.type] || FIELD_OPERATORS.text
    if (!allowed.includes(operator)) {
      throw new Error(`请为「${def.label}」选择有效的操作符。`)
    }
    if (operatorNeedsValue(operator)) {
      if (isMultiOperator(operator)) {
        const list = (Array.isArray(value) ? value : [value]).map((x) => String(x ?? '').trim()).filter(Boolean)
        if (!list.length) {
          throw new Error(`请为「${def.label}」至少选择或输入一个条件值。`)
        }
        normalizedChildren.push({ id: item.id || nextNodeId('cond'), field, operator, value: list })
      } else {
        const raw = Array.isArray(value) ? (value[0] ?? '') : value
        const trimmed = String(raw ?? '').trim()
        if (!trimmed) {
          throw new Error(`请填写「${def.label}」的条件值。`)
        }
        if (def.type === 'number' && !Number.isFinite(Number(trimmed))) {
          throw new Error(`「${def.label}」的条件值必须为有效数字。`)
        }
        normalizedChildren.push({
          id: item.id || nextNodeId('cond'),
          field,
          operator,
          value: def.type === 'number' ? Number(trimmed) : trimmed,
        })
      }
    } else {
      normalizedChildren.push({ id: item.id || nextNodeId('cond'), field, operator, value: '' })
    }
  }

  if (!normalizedChildren.length) return null
  return {
    id: node.id || nextNodeId('grp'),
    logic: node.logic === 'or' ? 'or' : 'and',
    children: normalizedChildren,
  }
}

/**
 * 宽松提取当前草稿中已填写完整的条件（用于弹窗内实时匹配计数预览，不抛错）
 */
export function extractValidDraftRules(node, fieldsInput) {
  const fieldsMap = toFieldsMap(fieldsInput)
  if (!node || !Array.isArray(node.children)) return null
  const validChildren = []
  for (const item of node.children) {
    if (Array.isArray(item.children)) {
      const sub = extractValidDraftRules(item, fieldsMap)
      if (sub) validChildren.push(sub)
      continue
    }
    const def = fieldsMap[item.field]
    if (!def) continue
    const allowed = FIELD_OPERATORS[def.type] || FIELD_OPERATORS.text
    if (!allowed.includes(item.operator)) continue
    if (operatorNeedsValue(item.operator)) {
      if (isMultiOperator(item.operator)) {
        const list = (Array.isArray(item.value) ? item.value : [item.value]).map((x) => String(x ?? '').trim()).filter(Boolean)
        if (!list.length) continue
        validChildren.push({ field: item.field, operator: item.operator, value: list })
      } else {
        const raw = Array.isArray(item.value) ? (item.value[0] ?? '') : item.value
        const trimmed = String(raw ?? '').trim()
        if (!trimmed) continue
        if (def.type === 'number' && !Number.isFinite(Number(trimmed))) continue
        validChildren.push({
          field: item.field,
          operator: item.operator,
          value: def.type === 'number' ? Number(trimmed) : trimmed,
        })
      }
    } else {
      validChildren.push({ field: item.field, operator: item.operator, value: '' })
    }
  }
  if (!validChildren.length) return null
  return { logic: node.logic === 'or' ? 'or' : 'and', children: validChildren }
}

function testLeafCondition(row, item, fieldsMap) {
  const def = fieldsMap[item.field]
  if (!def) return true
  const actualRaw = readFieldValue(row, def)
  const op = item.operator

  if (op === 'isEmpty') return isBlankValue(actualRaw)
  if (op === 'notEmpty') return !isBlankValue(actualRaw)

  if (def.type === 'number') {
    const a = Number(actualRaw)
    const b = Number(item.value)
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false
    if (op === 'eq') return a === b
    if (op === 'ne') return a !== b
    if (op === 'gt') return a > b
    if (op === 'gte') return a >= b
    if (op === 'lt') return a < b
    if (op === 'lte') return a <= b
    return true
  }

  if (def.type === 'date') {
    const a = String(actualRaw ?? '').trim()
    const b = String(item.value ?? '').trim()
    if (!a || !b) return false
    if (op === 'eq') return a === b
    if (op === 'ne') return a !== b
    if (op === 'gt') return a > b
    if (op === 'gte') return a >= b
    if (op === 'lt') return a < b
    if (op === 'lte') return a <= b
    return true
  }

  // text / enum
  const actualValues = Array.isArray(actualRaw) ? actualRaw.map(normalizeString) : [normalizeString(actualRaw)]
  if (op === 'in' || op === 'notIn') {
    const expectedSet = new Set((Array.isArray(item.value) ? item.value : [item.value]).map(normalizeString))
    const hit = actualValues.some((v) => expectedSet.has(v))
    return op === 'in' ? hit : !hit
  }
  const expected = normalizeString(Array.isArray(item.value) ? item.value[0] : item.value)
  if (op === 'eq') return actualValues.some((v) => v === expected)
  if (op === 'ne') return actualValues.every((v) => v !== expected)
  if (op === 'contains') return actualValues.some((v) => v.includes(expected))
  if (op === 'excludes') return actualValues.every((v) => !v.includes(expected))
  return true
}

export function compileRuleMatcher(rules, fieldsInput) {
  if (!rules || !Array.isArray(rules.children) || !rules.children.length) {
    return () => true
  }
  const fieldsMap = toFieldsMap(fieldsInput)
  const tests = rules.children.map((item) => {
    if (Array.isArray(item.children)) return compileRuleMatcher(item, fieldsMap)
    return (row) => testLeafCondition(row, item, fieldsMap)
  })
  return rules.logic === 'or'
    ? (row) => tests.some((fn) => fn(row))
    : (row) => tests.every((fn) => fn(row))
}

/**
 * 通用关键词搜索：支持空格分词（AND 关系），匹配对象全部可检索字段
 */
export function compileKeywordMatcher(keyword, fieldsInput) {
  const tokens = String(keyword ?? '')
    .trim()
    .toLocaleLowerCase('zh-CN')
    .split(/\s+/)
    .filter(Boolean)
  if (!tokens.length) return () => true
  const fields = Array.isArray(fieldsInput) ? fieldsInput : Object.values(fieldsInput || {})
  return (row) => {
    const pool = fields
      .map((f) => {
        const val = readFieldValue(row, f)
        return Array.isArray(val) ? val.join(' ') : String(val ?? '')
      })
      .join(' ')
      .toLocaleLowerCase('zh-CN')
    return tokens.every((tk) => pool.includes(tk))
  }
}
