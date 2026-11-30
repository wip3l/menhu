// 置信度分级(全系统统一口径):
//   · 置信度只分 高/中/低 三级,数值仅作内部排序依据,不直接展示百分比;
//   · 信源可信度(开源 / 闭源 / 融合)独立标注,不与置信度混用;
//   · "稳定/候选"是规律沉淀等级(稳定度),不是置信度,不得混用。
export const CONFIDENCE_TAG = { 高: 'danger', 中: 'warning', 低: 'info' }

// 0~1 数值 → 高/中/低(≥0.8 高,≥0.6 中,其余低)
export function confidenceLevel(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '中'
  return n >= 0.8 ? '高' : n >= 0.6 ? '中' : '低'
}
