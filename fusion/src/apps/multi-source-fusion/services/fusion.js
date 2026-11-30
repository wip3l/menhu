import { targetCategories, fusionStates } from '../data/demo.js'
import { createMockWorldData, toFusionTargetRecord, buildSourcesForTarget } from '../data/mock-world.js'
import { targetNameLabel } from '../utils/format.js'
import {
  DYNAMIC_FUSION_SCENARIOS,
  enrichFusionTarget,
  findOsintProfile,
  resetSharedFusionTargets,
  saveSharedFusionTargets,
} from '../../../../../src/shared/ew-knowledge-bridge.js'

const clone = (value) => structuredClone(value)
const asynchronous =
  (operation) =>
  (...args) =>
    Promise.resolve().then(() => operation(...args))
const contains = (value, keyword) =>
  String(value || '')
    .toLowerCase()
    .includes(
      String(keyword || '')
        .trim()
        .toLowerCase()
    )
const inRange = (time, range) =>
  !range?.length || ((!range[0] || time >= range[0]) && (!range[1] || time <= range[1]))
const sourceModel = (source) =>
  source.properties?.model ??
  source.properties?.aircraftType ??
  source.properties?.emitterModel ??
  source.properties?.commModel ??
  ''
const sourceThreatLevel = (source) => source.properties?.threatLevel || ''
const distinctOptions = (records, pick) =>
  [...new Set(records.map(pick).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'zh'))
    .map((value) => ({ value, label: value }))
const unique = (options) => [
  ...new Map(
    options.filter((option) => option.value).map((option) => [option.value, option])
  ).values(),
]
const pageResult = (records, query) => {
  const page = Math.max(1, Number(query.page) || 1)
  const size = Math.max(1, Number(query.pageSize) || 20)
  return { list: clone(records.slice((page - 1) * size, page * size)), total: records.length }
}

const nowStr = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

export const createFusionService = (initialData = createMockWorldData()) => {
  const data = clone(initialData)
  let categoryOptions = []

  const syncToSharedStorage = () => {
    const validShared = data.targets
      .filter((t) => t.fusionState !== 'invalid')
      .map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        country: t.country || '摩洛哥',
        region: t.region || '摩洛哥—阿尔及利亚边境空域',
        lng: t.lng,
        lat: t.lat,
        altitude: t.altitude,
        speed: t.speed,
        heading: t.heading,
        businessTime: t.businessTime,
        hasAdsb: Boolean(t.hasAdsb),
        adsbModel: t.adsbModel || '',
        adsbIcao: t.adsbIcao || '',
        callsign: t.callsign || '',
        radarModel: t.radarModel || '',
        radarBand: t.radarBand || '',
        radarRfMHz: t.radarRfMHz ?? null,
        radarMode: t.radarMode || '',
        commModel: t.commModel || '',
        commBand: t.commBand || '',
        confirmedModel: t.confirmedModel || '',
        fusionState: t.fusionState,
        status: t.status,
        newlyFused: Boolean(t.newlyFused),
        adsbDropped: Boolean(t.adsbDropped),
        statusTags: t.statusTags || [],
        anomalyTags: t.anomalyTags || [],
        memberSources: t.memberSources || [],
        route: t.route || [],
        osintId: t.osintId || '',
      }))
    saveSharedFusionTargets(validShared)
  }

  const collection = (kind, options = {}) => {
    const historyKey = { sources: 'sourceHistory', targets: 'targetHistory' }[kind]
    return data[options.mode === 'history' ? historyKey : kind] || []
  }
  const findRecord = (kind, id, options = {}) => {
    const record = collection(kind, options).find(
      (item) =>
        item.id === id && (!options.businessTime || item.businessTime === options.businessTime)
    )
    if (!record)
      throw new Error(
        kind === 'sources' ? 'multiSourceFusion.sourceMissing' : 'multiSourceFusion.targetMissing'
      )
    return record
  }
  const enrichSource = (source, options) => {
    const target = collection('targets', options).find(
      (item) =>
        item.id === source.targetId &&
        (options?.mode !== 'history' || item.businessTime <= source.businessTime)
    )
    return {
      ...source,
      targetName: target?.name || '',
      targetModel: target?.model || '',
      participation: source.targetId ? 'fused' : 'independent',
    }
  }
  const VALID_STATES = ['confirmed', 'unconfirmed', 'invalid']
  const normalizeFusionState = (target) => {
    if (VALID_STATES.includes(target.fusionState)) return target.fusionState
    const raw = String(target.rawState ?? target.status ?? '').trim()
    if (raw === 'pending' || raw === '待确认' || raw === 'unconfirmed') return 'unconfirmed'
    if (raw === 'invalid' || raw === '已失效' || raw === 'expired') return 'invalid'
    return 'confirmed'
  }

  const enrichTarget = (target, options) => ({
    ...target,
    fusionState: normalizeFusionState(target),
    members: (target.memberIds || [])
      .map((id) => {
        const candidates = collection('sources', options).filter(
          (source) =>
            source.id === id &&
            (options?.mode !== 'history' || source.businessTime <= target.businessTime)
        )
        return candidates.sort((a, b) => b.businessTime.localeCompare(a.businessTime))[0]
      })
      .filter(Boolean)
      .map((source) => enrichSource(source, options)),
  })

  const buildSituation = () => {
    const targets = data.targets
      .filter((target) => target.status !== 'pending' && target.fusionState !== 'invalid')
      .map((target) => enrichTarget(target))
    const mergedIds = new Set(targets.flatMap((target) => target.members.map((member) => member.id)))
    const fusedSourceCount = targets.reduce((sum, target) => sum + target.memberIds.length, 0)
    const unfusedSources = data.sources
      .filter((source) => !mergedIds.has(source.id))
      .map((source) => enrichSource(source))
    const totalSourceCount = fusedSourceCount + unfusedSources.length
    const situationTargetCount = targets.length + unfusedSources.length
    return {
      targets,
      sources: unfusedSources,
      stats: {
        totalSourceCount,
        fusedSourceCount,
        unfusedSourceCount: unfusedSources.length,
        fusionTargetCount: targets.length,
        adsbLockedCount: targets.filter((t) => t.hasAdsb).length,
        osintInferredCount: targets.filter((t) => !t.hasAdsb).length,
        situationTargetCount,
        reductionRate: totalSourceCount
          ? +(((totalSourceCount - situationTargetCount) / totalSourceCount) * 100).toFixed(1)
          : 0,
      },
      sourceTotal: totalSourceCount,
      businessTime: data.targets[0]?.businessTime || nowStr(),
    }
  }

  return {
    isBackend: false,
    get data() {
      return data
    },
    querySituationSync: () => clone(buildSituation()),
    querySituation: asynchronous(() => clone(buildSituation())),
    querySources: asynchronous((query = {}) => {
      const records = collection('sources', query)
      const options = {
        model: distinctOptions(records, sourceModel),
        threatLevel: distinctOptions(records, sourceThreatLevel),
      }
      const filtered = records
        .map((source) => enrichSource(source, query))
        .filter(
          (source) =>
            (!query.type || source.type === query.type) &&
            (!query.model || sourceModel(source) === query.model) &&
            (!query.threatLevel || sourceThreatLevel(source) === query.threatLevel) &&
            inRange(source.businessTime, query.timeRange)
        )
      return { ...pageResult(filtered, query), options }
    }),
    queryTargets: asynchronous((query = {}) => {
      const records = collection('targets', query)
        .filter(
          (target) =>
            (contains(target.id, query.keyword) ||
              contains(targetNameLabel(target.name), query.keyword) ||
              contains(target.model, query.keyword)) &&
            (!query.fusionState || target.fusionState === query.fusionState) &&
            (!query.category || target.category === query.category) &&
            (!query.method ||
              (query.method === 'adsb' ? Boolean(target.hasAdsb) : !target.hasAdsb)) &&
            inRange(target.businessTime, query.timeRange)
        )
        .map((target) => enrichTarget(target, query))
      categoryOptions = unique([
        ...categoryOptions,
        ...records.map((record) => {
          const mapped = targetCategories.find((c) => c.value === record.category)
          return {
            value: record.category,
            label: mapped?.label || record.rawCategory,
          }
        }),
      ])
      return { ...pageResult(records, query), options: { category: categoryOptions } }
    }),
    getSource: asynchronous((id, options = {}) => {
      return clone(enrichSource(findRecord('sources', id, options), options))
    }),
    canUpdateState: () => true,
    getTarget: asynchronous((id, options = {}) => {
      return clone(enrichTarget(findRecord('targets', id, options), options))
    }),
    // 人工采纳推荐型号（开源情报库推理结果人工确认）
    confirmTargetModel: asynchronous((id, modelName, probability = 100) => {
      const target = findRecord('targets', id)
      const prevModel = target.model
      const prof = findOsintProfile(modelName)
      target.confirmedModel = modelName
      target.model = modelName
      target.probability = probability
      target.confidence = +(probability / 100).toFixed(2)
      target.osintId = prof?.osintId || target.osintId
      target.osintProfile = prof || target.osintProfile
      target.fusionState = 'confirmed'
      target.status = 'manual'
      target.edits ||= []
      target.edits.unshift({
        time: nowStr(),
        operator: '值班分析员',
        summary: 'multiSourceFusion.editSummary',
        previous: { name: target.name, model: prevModel, category: target.category, fusionState: target.fusionState },
        changes: { name: target.name, model: modelName, category: target.category, fusionState: 'confirmed' },
      })
      target.recognition ||= []
      target.recognition.unshift({
        businessTime: nowStr(),
        source: '人工采纳开源情报库推荐型号',
        model: modelName,
        category: target.category,
        confidence: target.confidence,
      })
      syncToSharedStorage()
      return clone(enrichTarget(target))
    }),
    setTargetState: asynchronous((id, state) => {
      if (!fusionStates.some((option) => option.value === state))
        throw new Error('multiSourceFusion.stateFlow.invalidState')
      const target = findRecord('targets', id)
      const previousState = enrichTarget(target).fusionState
      if (state === previousState) return clone(enrichTarget(target))
      const memberIds = target.releasedMemberIds || target.memberIds || []
      const members = memberIds.map((memberId) => findRecord('sources', memberId))
      const previous = {
        name: target.name,
        model: target.model,
        category: target.category,
        fusionState: previousState,
      }
      if (state === 'invalid') {
        for (const source of data.sources) {
          if (source.targetId === id) {
            source.targetId = null
            source.participation = 'independent'
          }
        }
        target.releasedMemberIds = [...memberIds]
        target.memberIds = []
      } else {
        target.memberIds = [...memberIds]
        delete target.releasedMemberIds
        if (target.status !== 'pending')
          members.forEach((member) => {
            member.targetId = id
            member.participation = 'fused'
          })
      }
      target.fusionState = state
      target.edits ||= []
      target.edits.unshift({
        time: nowStr(),
        operator: 'multiSourceFusion.currentUser',
        summary: 'multiSourceFusion.stateFlow.changeLog',
        previous,
        changes: { ...previous, fusionState: state },
      })
      syncToSharedStorage()
      return clone(enrichTarget(target))
    }),
    saveTarget: asynchronous((id, values) => {
      const target = findRecord('targets', id)
      const name = String(values.name || '').trim()
      if (!name) throw new Error('multiSourceFusion.nameCannotBeEmpty')
      if (!targetCategories.some((option) => option.value === values.category))
        throw new Error('multiSourceFusion.invalidCategory')
      const changes = {
        name,
        category: values.category,
        model: String(values.model || '').trim(),
        remark: String(values.remark || '').trim(),
      }
      const previous = Object.fromEntries(Object.keys(changes).map((key) => [key, target[key]]))
      const changed = Object.keys(changes).some((key) => (target[key] || '') !== changes[key])
      if (changed) {
        const time = nowStr()
        target.edits ||= []
        target.edits.unshift({
          time,
          operator: 'multiSourceFusion.currentUser',
          previous,
          changes,
          summary: 'multiSourceFusion.editSummary',
        })
        Object.assign(target, changes, { status: 'manual', confirmedModel: changes.model })
        syncToSharedStorage()
      }
      return clone(enrichTarget(target))
    }),
    hasPendingDynamicFusion: () => {
      const existingIds = new Set(data.targets.map((t) => t.id))
      return DYNAMIC_FUSION_SCENARIOS.some((s) => !existingIds.has(s.id))
    },
    // 实时触发一次新的多源轨迹融合：将未融合独立源合成为融合目标，并输出型号与概率事件
    triggerDynamicFusion: () => {
      const existingIds = new Set(data.targets.map((t) => t.id))
      let nextScenario = DYNAMIC_FUSION_SCENARIOS.find((s) => !existingIds.has(s.id))
      if (!nextScenario) {
        // 如果 3 个预置场景都已触发，允许基于当前已有融合目标重新播报一条实时轨迹再融合事件
        const candidate = data.targets[Math.floor(Math.random() * data.targets.length)]
        return {
          replayed: true,
          target: clone(enrichTarget(candidate)),
          message: candidate.hasAdsb
            ? `${candidate.id} 融合目标，型号为 ${candidate.model}（ADS-B锁定）`
            : `${candidate.id} 融合目标，型号为 ${candidate.model}，概率 ${candidate.probability}%`,
          methodLabel: candidate.inference?.methodLabel || (candidate.hasAdsb ? 'ADS-B 轨迹融合锁定' : '载荷+开源情报库推理'),
          timestamp: nowStr(),
        }
      }
      const enriched = enrichFusionTarget({
        ...nextScenario,
        businessTime: nowStr(),
      })
      const targetRecord = toFusionTargetRecord(enriched)
      // 将对应的未融合独立源绑定到新融合目标
      const memberIdSet = new Set(targetRecord.memberIds)
      let boundAny = false
      for (const src of data.sources) {
        if (memberIdSet.has(src.id)) {
          src.targetId = targetRecord.id
          src.participation = 'fused'
          src.businessTime = targetRecord.businessTime
          boundAny = true
        }
      }
      if (!boundAny) {
        data.sources.unshift(...buildSourcesForTarget(enriched, true))
      }
      data.targets.unshift(targetRecord)
      syncToSharedStorage()
      return {
        replayed: false,
        target: clone(enrichTarget(targetRecord)),
        message: targetRecord.hasAdsb
          ? `${targetRecord.id} 融合目标，型号为 ${targetRecord.model}（ADS-B锁定）`
          : `${targetRecord.id} 融合目标，型号为 ${targetRecord.model}，概率 ${targetRecord.probability}%`,
        methodLabel: targetRecord.inference.methodLabel,
        timestamp: targetRecord.businessTime,
      }
    },
    resetDynamicFusions: () => {
      resetSharedFusionTargets()
      const fresh = createMockWorldData()
      data.sources.splice(0, data.sources.length, ...fresh.sources)
      data.targets.splice(0, data.targets.length, ...fresh.targets)
      return clone(buildSituation())
    },
    calculate: asynchronous(() => {
      let updated = 0
      for (const target of data.targets) {
        if (target.status === 'pending' && target.fusionState !== 'invalid') {
          target.status = 'auto'
          for (const source of data.sources) {
            if (target.memberIds.includes(source.id)) source.targetId = target.id
          }
          updated++
        }
      }
      syncToSharedStorage()
      return { total: data.targets.length, updated }
    }),
  }
}

export const fusionService = createFusionService()
