export const KNOWLEDGE_ARCHIVE_HASH = '#/tools/domain-knowledge/archive'
const storageKey = (id) => `ew_reconnaissance_archive:${id}`

export function saveReconnaissanceArchive(record, attributes) {
  const payload = {
    type: 'knowledge:archive',
    record,
    ontology: { id: 'elec_object', name: '电子目标' },
    attributes,
  }
  window.localStorage.setItem(storageKey(record.id), JSON.stringify(payload))
  const query = new URLSearchParams({ target: record.id })
  return `../${KNOWLEDGE_ARCHIVE_HASH}?${query}`
}

export function readReconnaissanceArchive(id) {
  try {
    const payload = JSON.parse(window.localStorage.getItem(storageKey(id)))
    if (payload?.record?.id === id && payload.ontology?.id === 'elec_object') return payload
  } catch {
    return null
  }
  return null
}
