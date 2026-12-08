(function (global) {
  'use strict'

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

  function fieldMarkup({ id, label, value, options, type, placeholder, min, max, icon }) {
    const wrap = control => `<label class="query-field${type === 'search' ? ' query-keyword' : ''}"><span>${esc(label)}</span>${control}</label>`
    if (options) {
      const choices = [['', placeholder], ...options].map(([key, title]) =>
        `<option value="${esc(key)}"${String(key) === String(value ?? '') ? ' selected' : ''}>${esc(title)}</option>`).join('')
      return wrap(`<select id="${esc(id)}"${options.length ? '' : ' disabled'}>${choices}</select>`)
    }
    const attributes = Object.entries({ placeholder, min, max }).filter(([, val]) => val != null)
      .map(([key, val]) => ` ${key}="${esc(val)}"`).join('')
    const input = `<input id="${esc(id)}" type="${esc(type)}" value="${esc(value)}" autocomplete="off"${attributes}>`
    return wrap(type === 'search' ? `<span class="search-field">${icon || ''}${input}</span>` : input)
  }

  function render({ label, fields, resetAction, resetIcon, buttonClass, submitLabel }) {
    return `<div class="query-fields" role="group" aria-label="${esc(label)}">
      ${fields.map(fieldMarkup).join('')}
      ${submitLabel ? `<button type="submit" class="${esc(buttonClass)} query-submit">${esc(submitLabel)}</button>` : ''}
      <button type="button" class="${esc(buttonClass)} query-reset" data-action="${esc(resetAction)}">${resetIcon || ''}重置</button>
    </div>`
  }

  global.KnowledgeFilterBar = { render }
})(globalThis)
