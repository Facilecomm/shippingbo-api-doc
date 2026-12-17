import { generate, samples } from '../utils/examples.js'
import { escape as e, button, copy } from './ui.js'

export class JsonViewer {
  constructor(context, media, state, response) {
    Object.assign(this, context, { media, state, response })
    this.official = samples(context.spec, media)
    state.mode ??= (response ? 'full' : 'minimal')
    state.folded ??= new Set()
    state.sample ??= 0
    state.wrap ??= true
  }
  html() {
    const { state, t, icon, media, official } = this
    const generated = generate(this.spec, media.schema, {
      full: state.mode === 'full',
      choices: state.choices,
      response: this.response,
      example: official[0]?.[1],
    })
    const source = state.mode === 'official'
    const value = source ? official[state.sample]?.[1] : generated.value
    this.value = value
    this.json = JSON.stringify(value, null, 2)
    const modes = [
      ['minimal', 'Minimal'],
      ['full', t('Complet', 'Full')],
      ['official', t('Exemples', 'Examples')],
    ]
    return `<div class="json-top"><strong>JSON</strong>
      ${button('copy', t('Copier le JSON', 'Copy JSON'), icon('copy'))}
      ${button('download', t('Télécharger le JSON', 'Download JSON'), icon('down'))}
      ${button('enlarge', t('Agrandir', 'Enlarge'), '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6"/></svg>')}</div>
      <div class="json-tabs">${modes.map(([id, label]) => `<button aria-pressed="${state.mode === id}" data-mode="${id}" ${id === 'official' && !official.length ? 'disabled' : ''}>${label}</button>`).join('')}</div>
      ${
        source
          ? `<select aria-label="${t('Exemple', 'Example')}">${official.map(([name], i) => `<option value="${i}" ${i === state.sample ? 'selected' : ''}>${e(name)}</option>`).join('')}</select>`
          : `<small>${generated.warnings.length ? t('Conformité impossible à garantir', 'Cannot guarantee validity') + ' · ' + e(generated.warnings.join(', ')) : t('Exemple généré automatiquement', 'Automatically generated example')}</small>`
      }
      <div class="json-tools">${button('expand', t('Tout déplier', 'Expand all'))}${button('collapse', t('Tout replier', 'Collapse all'))}
      <button data-action="wrap" aria-pressed="${state.wrap}">${t('Retour à la ligne', 'Wrap lines')}</button></div>
      <div class="json-lines ${state.wrap ? 'wrap' : ''}" tabindex="0">${this.lines()}</div><div role="status"></div>`
  }
  lines() {
    const { state, t } = this
    const lines = []
    this.branches = []
    let number = 0
    const walk = (value, path, id, depth, label, comma, hidden) => {
      const object = value !== null && typeof value === 'object'
      const array = Array.isArray(value)
      const entries = object ? Object.entries(value) : []
      const open = array ? '[' : '{',
        close = array ? ']' : '}'
      const branch = entries.length > 0
      if (branch) this.branches.push(id)
      const folded = state.folded.has(id)
      const control = branch
        ? `<button data-fold="${e(id)}" aria-expanded="${!folded}" aria-label="${folded ? t('Déplier', 'Expand') : t('Replier', 'Collapse')}">${folded ? '▸' : '▾'}</button>`
        : ''
      const key =
        label === undefined
          ? ''
          : `<button class="json-key" data-key="${e(path)}">${e(JSON.stringify(label))}</button>: `
      const token = object
        ? open + (!branch ? close : folded ? '…' + close : '')
        : `<span class="value-${typeof value}">${e(JSON.stringify(value))}</span>`
      function line(body, active) {
        number++
        if (!hidden)
          lines.push(
            `<div class="json-line ${active ? 'selected' : ''}" style="--level:${depth}"><span>${number}</span><code>${body}</code></div>`,
          )
      }
      line(
        control + key + token + (!branch || folded ? comma : ''),
        path === state.active && label !== undefined,
      )
      entries.forEach(([name, child], i) => {
        const childPath = array ? path + '[]' : path ? path + '.' + name : name
        walk(
          child,
          childPath,
          id + '/' + i,
          depth + 1,
          array ? undefined : name,
          i === entries.length - 1 ? '' : ',',
          hidden || folded,
        )
      })
      if (branch) {
        if (folded) number++
        else line(close + comma, false)
      }
    }
    walk(this.value, '', 'root', 0, undefined, '', false)
    return lines.join('')
  }
  bind(root, onSelect) {
    this.root = root
    const { t, state } = this
    root.onchange = (event) => {
      state.sample = Number(event.target.value)
      root.innerHTML = this.html()
    }
    root.onclick = (event) => {
      const control = event.target.closest('button')
      if (!control) return
      const { action, mode, key, fold } = control.dataset
      if (action === 'copy') return copy(control, this.json, t)
      if (action === 'download') {
        const link = document.createElement('a')
        link.href = URL.createObjectURL(
          new Blob([this.json], { type: 'application/json' }),
        )
        link.download = 'example.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        return
      }
      if (action === 'enlarge') {
        const modal = document.createElement('dialog')
        modal.className = 'json-modal'
        const marker = document.createComment('')
        root.replaceWith(marker)
        modal.innerHTML = button('close', t('Fermer', 'Close'))
        modal.firstChild.onclick = () => modal.close()
        modal.append(root)
        document.body.append(modal)
        modal.onclose = () => {
          marker.replaceWith(root)
          modal.remove()
          control.focus()
        }
        modal.showModal()
        return
      }
      if (key) {
        state.active = key
        root.closest('dialog')?.close()
        onSelect(key)
      }
      if (mode) {
        state.mode = mode
        state.folded.clear()
      }
      if (action === 'expand') state.folded.clear()
      if (action === 'collapse') state.folded = new Set(this.branches)
      if (action === 'wrap') state.wrap = !state.wrap
      if (fold) {
        if (state.folded.has(fold)) state.folded.delete(fold)
        else state.folded.add(fold)
      }
      const top = root.querySelector('.json-lines').scrollTop
      root.innerHTML = this.html()
      root.querySelector('.json-lines').scrollTop = mode ? 0 : top
      const field = Object.keys(control.dataset)[0]
      const replacement = [...root.querySelectorAll('button')].find(
        (el) => el.dataset[field] === control.dataset[field],
      )
      replacement?.focus({ preventScroll: true })
    }
  }
  select(key) {
    const { root, state, t } = this
    state.active = key
    state.folded.clear()
    const lines = root.querySelector('.json-lines')
    lines.innerHTML = this.lines()
    const row = lines.querySelector('.selected')
    root.querySelector('[role=status]').textContent = row
      ? ''
      : t('Champ absent de cet exemple', 'Field missing from this example')
    if (row) lines.scrollTop = row.offsetTop - lines.clientHeight / 2
  }
}
