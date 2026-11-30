/* Only the embedding portal on this origin can initialize an instance. */
window.connectArchiveToPortal = function ({ initialize }) {
  // Reuse the final prototype's header instead of adding a second portal header.
  if (window.parent !== window) {
    const navigation = document.querySelector('.ua-chrome-left')
    const back = document.createElement('button')
    back.type = 'button'
    back.className = 'ua-link cursor-interaction'
    back.textContent = '‹ 返回查询结果'
    back.addEventListener('click', () => window.parent.postMessage({ type: 'archive:close' }, window.location.origin))
    navigation?.prepend(back)
  }
  window.addEventListener('message', event => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return
    const { type, payload } = event.data || {}
    if (type !== 'archive:initialize' || !payload?.record || !payload?.ontology) return
    try {
      initialize(payload)
      document.documentElement.classList.add('archive-ready')
      window.parent.postMessage({ type: 'archive:initialized' }, window.location.origin)
    } catch (error) {
      window.parent.postMessage({ type: 'archive:error', message: String(error?.message || error) }, window.location.origin)
    }
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      window.parent.postMessage({ type: 'archive:close' }, window.location.origin)
    }
  })
  if (window.parent === window) document.documentElement.classList.add('archive-ready')
  window.parent.postMessage({ type: 'archive:ready' }, window.location.origin)
}
