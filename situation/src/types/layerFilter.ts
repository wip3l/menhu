export type FilterLogic = '且' | '或'

export interface LayerFilterCondition {
  id: string
  field: string
  operator: string
  value: string
}

export interface LayerFilterGroup {
  id: string
  logic: FilterLogic
  conditions: LayerFilterCondition[]
  groups: LayerFilterGroup[]
}

export interface LayerFilterField {
  label: string
  value: string
}
