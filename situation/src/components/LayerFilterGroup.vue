<template>
  <section class="filter-group-editor" :class="{ nested }">
    <div class="filter-group-logic">
      <el-select v-model="group.logic" aria-label="条件关系" popper-class="layer-filter-select-popper">
        <el-option label="且" value="且" />
        <el-option label="或" value="或" />
      </el-select>
    </div>

    <div class="filter-group-body">
      <div v-for="condition in group.conditions" :key="condition.id" class="filter-condition-row">
        <span>筛选字段</span>
        <el-select v-model="condition.field" placeholder="请选择筛选字段" popper-class="layer-filter-select-popper">
          <el-option v-for="field in fields" :key="field.value" :label="field.label" :value="field.value" />
        </el-select>
        <el-select v-model="condition.operator" placeholder="操作符" popper-class="layer-filter-select-popper">
          <el-option v-for="operator in layerFilterOperators" :key="operator" :label="operator" :value="operator" />
        </el-select>
        <el-input v-if="needsValue(condition.operator)" v-model.trim="condition.value" placeholder="请输入条件值" />
        <span v-else class="filter-value-placeholder">无需填写值</span>
        <button type="button" class="filter-delete-button" title="删除条件" aria-label="删除条件" @click="removeCondition(condition.id)">
          <svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg>
        </button>
      </div>

      <div v-for="(child, index) in group.groups" :key="child.id" class="filter-child-group">
        <button type="button" class="filter-group-delete" title="删除关系" aria-label="删除关系" @click="removeGroup(index)">
          <svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg>
        </button>
        <LayerFilterGroup :group="child" :fields="fields" nested />
      </div>

      <div class="filter-group-actions">
        <button type="button" @click="addCondition"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg>添加条件</button>
        <button type="button" @click="addGroup"><svg viewBox="0 0 24 24"><path :d="mdiSourceBranch" /></svg>添加关系</button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { mdiDeleteOutline, mdiPlus, mdiSourceBranch } from '@mdi/js'
import { layerFilterOperators } from '../mock/layerFilterData'
import type { LayerFilterCondition, LayerFilterField, LayerFilterGroup } from '../types/layerFilter'

defineOptions({ name: 'LayerFilterGroup' })

const props = withDefaults(defineProps<{
  group: LayerFilterGroup
  fields: LayerFilterField[]
  nested?: boolean
}>(), {
  nested: false
})

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function createCondition(): LayerFilterCondition {
  return { id: createId('condition'), field: '', operator: '', value: '' }
}

function addCondition() {
  props.group.conditions.push(createCondition())
}

function addGroup() {
  props.group.groups.push({
    id: createId('group'),
    logic: '且',
    conditions: [createCondition()],
    groups: []
  })
}

function removeCondition(id: string) {
  const index = props.group.conditions.findIndex((item) => item.id === id)
  if (index >= 0) props.group.conditions.splice(index, 1)
}

function removeGroup(index: number) {
  props.group.groups.splice(index, 1)
}

function needsValue(operator: string) {
  return operator !== '为空' && operator !== '不为空'
}
</script>
