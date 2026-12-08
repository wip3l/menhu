/* Only the embedding portal on this origin can initialize an instance. */
window.connectArchiveToPortal = function ({ initialize }) {
  // Reuse the final prototype's header instead of adding a second portal header.
  const back = window.parent !== window ? document.createElement('button') : null
  if (back) {
    const navigation = document.querySelector('.ua-sidebar-top')
    back.type = 'button'
    back.className = 'ua-link ua-back cursor-interaction'
    back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg><span>返回</span>'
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
