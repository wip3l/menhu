<template>
  <section class="cfg-group" :class="{ 'is-nested': depth > 0 }">
    <div class="cfg-logic-col">
      <el-select
        v-model="group.logic"
        size="small"
        class="cfg-logic-select"
        aria-label="条件逻辑关系"
      >
        <el-option label="且" value="and" />
        <el-option label="或" value="or" />
      </el-select>
    </div>

    <button
      v-if="depth > 0"
      type="button"
      class="cfg-icon-btn cfg-group-del"
      title="删除条件组"
      aria-label="删除条件组"
      @click="emit('remove-self')"
    >
      <svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg>
    </button>

    <div class="cfg-branches">
      <template v-for="(item, idx) in group.children" :key="item.id || idx">
        <!-- 嵌套条件组 -->
        <div v-if="Array.isArray(item.children)" class="cfg-branch-item">
          <ConditionFilterGroup
            :group="item"
            :fields="fields"
            :depth="depth + 1"
            :max-depth="maxDepth"
            @remove-self="removeChild(idx)"
          />
        </div>

        <!-- 单条条件行 -->
        <div v-else class="cfg-branch-item cfg-cond-row">
          <span class="cfg-row-label">筛选字段</span>

          <el-select
            v-model="item.field"
            size="small"
            class="cfg-col-field"
            placeholder="请选择筛选字段"
            filterable
            @change="onFieldChange(item)"
          >
            <el-option
              v-for="f in fields"
              :key="f.key"
              :label="f.unit ? `${f.label} (${f.unit})` : f.label"
              :value="f.key"
            />
          </el-select>

          <el-select
            v-model="item.operator"
            size="small"
            class="cfg-col-op"
            placeholder="操作符"
            :disabled="!item.field"
            @change="onOperatorChange(item)"
          >
            <el-option
              v-for="op in opsFor(item)"
              :key="op.value"
              :label="op.label"
              :value="op.value"
            />
          </el-select>

          <div class="cfg-col-val">
            <span v-if="item.operator && !operatorNeedsValue(item.operator)" class="cfg-no-val">
              无需填写值
            </span>

            <el-select
              v-else-if="isEnumMulti(item)"
              v-model="item.value"
              size="small"
              multiple
              collapse-tags
              collapse-tags-tooltip
              filterable
              allow-create
              default-first-option
              clearable
              :disabled="!item.field"
              placeholder="请选择条件值（可多选）"
              style="width: 100%"
            >
              <el-option
                v-for="opt in fieldDef(item)?.options || []"
                :key="opt"
                :label="opt"
                :value="opt"
              />
            </el-select>

            <el-select
              v-else-if="isEnumSingle(item)"
              v-model="item.value"
              size="small"
              filterable
              allow-create
              default-first-option
              clearable
              :disabled="!item.field"
              placeholder="请选择或输入条件值"
              style="width: 100%"
            >
              <el-option
                v-for="opt in fieldDef(item)?.options || []"
                :key="opt"
                :label="opt"
                :value="opt"
              />
            </el-select>

            <el-input
              v-else-if="fieldDef(item)?.type === 'number'"
              v-model="item.value"
              size="small"
              type="number"
              clearable
              :disabled="!item.field"
              :placeholder="fieldDef(item)?.placeholder || '请输入数值'"
            >
              <template v-if="fieldDef(item)?.unit" #append>{{ fieldDef(item).unit }}</template>
            </el-input>

            <el-input
              v-else
              v-model="item.value"
              size="small"
              clearable
              :disabled="!item.field"
              :placeholder="fieldDef(item)?.placeholder || '请输入条件值'"
            />
          </div>

          <button
            type="button"
            class="cfg-icon-btn"
            title="删除条件"
            aria-label="删除条件"
            @click="removeChild(idx)"
          >
            <svg viewBox="0 0 24 24"><path :d="mdiDeleteOutline" /></svg>
          </button>
        </div>
      </template>

      <div class="cfg-branch-item cfg-actions">
        <button type="button" class="cfg-add-btn" @click="addCondition">
          <svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg>
          <span>添加条件</span>
        </button>
        <button
          v-if="depth < maxDepth"
          type="button"
          class="cfg-add-btn"
          @click="addNestedGroup"
        >
          <svg viewBox="0 0 24 24"><path :d="mdiSourceBranch" /></svg>
          <span>添加关系</span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { mdiDeleteOutline, mdiPlus, mdiSourceBranch } from '@mdi/js'
import {
  createCondition,
  createConditionGroup,
  isMultiOperator,
  operatorNeedsValue,
  operatorsForField,
  toFieldsMap,
} from '../utils/conditionQuery.js'

defineOptions({ name: 'ConditionFilterGroup' })

const props = defineProps({
  group: { type: Object, required: true },
  fields: { type: Array, required: true },
  depth: { type: Number, default: 0 },
  maxDepth: { type: Number, default: 3 },
})

const emit = defineEmits(['remove-self'])

const fieldsMap = computed(() => toFieldsMap(props.fields))

const fieldDef = (item) => fieldsMap.value[item.field] || null
const opsFor = (item) => operatorsForField(fieldDef(item))

const isEnumMulti = (item) => {
  const def = fieldDef(item)
  return def?.type === 'enum' && isMultiOperator(item.operator)
}

const isEnumSingle = (item) => {
  const def = fieldDef(item)
  return def?.type === 'enum' && (item.operator === 'eq' || item.operator === 'ne')
}

const onFieldChange = (item) => {
  const ops = opsFor(item)
  item.operator = ops[0]?.value || ''
  item.value = isMultiOperator(item.operator) ? [] : ''
}

const onOperatorChange = (item) => {
  if (!operatorNeedsValue(item.operator)) {
    item.value = ''
    return
  }
  if (isMultiOperator(item.operator)) {
    if (!Array.isArray(item.value)) {
      item.value = item.value ? [String(item.value)] : []
    }
  } else if (Array.isArray(item.value)) {
    item.value = item.value[0] || ''
  }
}

const addCondition = () => {
  props.group.children.push(createCondition())
}

const addNestedGroup = () => {
  props.group.children.push(createConditionGroup(props.group.logic === 'and' ? 'or' : 'and', true))
}

const removeChild = (idx) => {
  if (props.depth === 0 && props.group.children.length === 1 && !Array.isArray(props.group.children[0].children)) {
    props.group.children.splice(0, 1, createCondition())
    return
  }
  props.group.children.splice(idx, 1)
}
</script>

<style scoped>
.cfg-group {
  position: relative;
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr);
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.cfg-group.is-nested {
  padding: 12px 38px 12px 12px;
  border: 1px dashed #34506d;
  border-radius: 5px;
  background: rgba(11, 23, 38, 0.85);
}

.cfg-logic-col {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cfg-logic-col::after {
  content: '';
  position: absolute;
  top: 50%;
  right: -14px;
  width: 14px;
  border-top: 1px solid #3b5570;
}
.cfg-logic-select {
  width: 60px;
}

.cfg-branches {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding-left: 12px;
  border-left: 1px solid #3b5570;
}
.cfg-branch-item {
  position: relative;
}
.cfg-branch-item::before {
  content: '';
  position: absolute;
  top: 50%;
  left: -13px;
  width: 12px;
  border-top: 1px solid #3b5570;
}

.cfg-cond-row {
  display: grid;
  grid-template-columns: 56px minmax(150px, 1.15fr) minmax(98px, 0.7fr) minmax(160px, 1.5fr) 28px;
  align-items: center;
  gap: 8px;
}
.cfg-row-label {
  font-size: 12px;
  color: #8b9cb0;
  text-align: right;
  white-space: nowrap;
}
.cfg-col-val {
  min-width: 0;
}
.cfg-no-val {
  display: flex;
  align-items: center;
  height: 28px;
  padding: 0 10px;
  border: 1px dashed #29435f;
  border-radius: 4px;
  background: rgba(9, 23, 39, 0.45);
  color: #6f86a0;
  font-size: 12px;
}

.cfg-icon-btn {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #091727;
  color: #8b9cb0;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.cfg-icon-btn:hover {
  border-color: rgba(243, 47, 96, 0.65);
  color: #ff7b97;
  background: rgba(243, 47, 96, 0.12);
}
.cfg-icon-btn svg {
  width: 15px;
  height: 15px;
  fill: currentColor;
}

.cfg-group-del {
  position: absolute;
  top: 8px;
  right: 6px;
}

.cfg-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 2px;
}
.cfg-add-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid #29435f;
  border-radius: 4px;
  background: #091727;
  color: #9fb4ca;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s, background 0.15s;
}
.cfg-add-btn:hover {
  border-color: #64b8ff;
  color: #64b8ff;
  background: rgba(100, 184, 255, 0.1);
}
.cfg-add-btn svg {
  width: 14px;
  height: 14px;
  fill: currentColor;
}

.cfg-col-val :deep(.el-input-group__append) {
  padding: 0 8px;
  background: #0d1f35;
  border-color: #29435f;
  color: #8b9cb0;
  font-size: 11.5px;
  box-shadow: none;
}
</style>
