import { fields, typeLabel, types } from '../utils/schema.js'
import { safeValue } from '../utils/examples.js'
import { escape as e, markdown, button, copy } from './ui.js'

const labels = {
  format: ['Format', 'Format'],
  example: ['Exemple', 'Example'],
  examples: ['Exemples', 'Examples'],
  default: ['Valeur par défaut', 'Default value'],
  minimum: ['Minimum', 'Minimum'],
  maximum: ['Maximum', 'Maximum'],
  exclusiveMinimum: ['Minimum exclusif', 'Exclusive minimum'],
  exclusiveMaximum: ['Maximum exclusif', 'Exclusive maximum'],
  minLength: ['Longueur minimale', 'Minimum length'],
  maxLength: ['Longueur maximale', 'Maximum length'],
  minItems: ['Éléments min.', 'Minimum items'],
  maxItems: ['Éléments max.', 'Maximum items'],
  pattern: ['Expression régulière', 'Pattern'],
  nullable: ['Valeur nulle autorisée', 'Nullable'],
  readOnly: ['Lecture seule', 'Read only'],
  writeOnly: ['Écriture seule', 'Write only'],
  deprecated: ['Obsolète', 'Deprecated'],
  uniqueItems: ['Éléments uniques', 'Unique items'],
  multipleOf: ['Multiple de', 'Multiple of'],
  additionalProperties: ['Propriétés supplémentaires', 'Additional properties'],
  discriminator: ['Discriminant', 'Discriminator'],
  enum: ['Valeurs autorisées', 'Allowed values'],
  const: ['Constante', 'Constant'],
}
const normalize = (value) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
const display = (value) =>
  typeof value === 'string' ? value : JSON.stringify(value)

export class SchemaTable {
  constructor(context, raw, state, response = false) {
    Object.assign(this, context, { raw, state })
    state.open ??= new Set()
    state.details ??= new Set()
    state.query ??= ''
    this.roots = visibleFields(fields(this.spec, raw, state.choices), response)
    this.visible = new Map()
  }

  stats(rows) {
    const { t } = this
    const mandatory = rows.filter((f) => f.required).length
    return `<span class="counts">${rows.length} ${rows.length === 1 ? t('champ', 'field') : t('champs', 'fields')} · ${mandatory} ${mandatory === 1 ? t('obligatoire', 'required') : t('obligatoires', 'required')} · ${rows.length - mandatory} ${rows.length - mandatory === 1 ? t('optionnel', 'optional') : t('optionnels', 'optional')}</span>`
  }

  html() {
    const { t, state, icon } = this
    return `<div class="schema-table">
      ${this.stats(this.roots)}
      <div class="schema-tools">
      <label>${icon('search')}<input type="search" aria-label="${t('Rechercher un champ', 'Search fields')}" placeholder="${t('Rechercher un champ', 'Search fields')}" value="${e(state.query)}"></label>
      <label><input type="checkbox" ${state.only ? 'checked' : ''}>${t('Champs obligatoires uniquement', 'Required fields only')}</label>
      ${button('expand', t('Tout déplier', 'Expand all'))}${button('collapse', t('Tout replier', 'Collapse all'))}${button('reset', t('Réinitialiser', 'Reset'))}
      </div><div class="schema-results">${this.results()}</div></div>`
  }

  details(field) {
    const { t, icon, translate, spec } = this
    const node = field.node
    const rows = [['Type', e(typeLabel(spec, node))]]
    const reference = modelName(field.raw.$ref || node.items?.$ref)
    if (reference)
      rows.push([t('Modèle', 'Model'), '<code>' + e(reference) + '</code>'])
    for (const [key, pair] of Object.entries(labels)) {
      if (!Object.hasOwn(node, key)) continue
      const value = safeValue(
        node[key],
        ['example', 'default', 'examples'].includes(key) ? field.name : '',
      )
      let cell =
        typeof value === 'boolean'
          ? t(value ? 'Oui' : 'Non', value ? 'Yes' : 'No')
          : '<code>' + e(display(value)) + '</code>'
      if (key === 'enum' && Array.isArray(value))
        cell = value
          .map((v) => button('copy', display(v), '', display(v)))
          .join('')
      if (key === 'pattern')
        cell +=
          '<span>' +
          button(
            'copy',
            t('Copier le motif', 'Copy pattern'),
            icon('copy'),
            value,
          ) +
          '</span>'
      rows.push([t(...pair), cell])
    }
    return `<div class="field-info">${markdown(translate(node.description))}
      ${button('copy', t('Copier le chemin', 'Copy path'), icon('copy') + '<code>' + e(field.key) + '</code>', field.key)}
      <dl>${rows.map(([k, v]) => `<dt>${e(k)}</dt><dd>${v}</dd>`).join('')}</dl></div>`
  }

  results() {
    const { state, t, translate } = this
    const q = normalize(state.query.trim())
    let count = 0
    this.visible.clear()
    const matches = new Set()
    function match(row) {
      if (state.only && !row.required) return false
      const own =
        !q ||
        normalize(
          row.name + ' ' + (translate(row.node.description) || ''),
        ).includes(q)
      if (own) count++
      const nested = q && row.children.map(match).some(Boolean)
      if (nested) matches.add(row.key)
      return own || nested
    }
    const filtered = this.roots.filter(match)
    const indicator =
      q || state.only
        ? `<div role="status">${count} ${t('résultats', 'results')}</div>`
        : ''
    return indicator + this.table(filtered, matches, q)
  }

  table(rows, matches, q) {
    const { state, t, icon, spec, translate } = this
    const headings = [
      t('Champ', 'Field'),
      'Type',
      t('Obligatoire', 'Required'),
      'Description',
    ]
    return (
      `<table class="properties"><thead><tr>${headings.map((h) => '<th>' + h + '</th>').join('')}</tr></thead><tbody>` +
      rows
        .map((row) => {
          const { key, node, name, children } = row
          this.visible.set(key, row)
          const expanded = matches.has(key) || state.open.has(key)
          const detailed = state.details.has(key)
          const description = translate(node.description) || ''
          const long = description.length > 155
          const kind = node.enum
            ? 'enum'
            : ['date', 'date-time'].includes(node.format)
              ? 'date'
              : types(node)[0]
          const requirement = row.conditional
            ? t('Conditionnel', 'Conditional')
            : row.required
              ? t('Obligatoire', 'Required')
              : t('Optionnel', 'Optional')
          const branch = children.length
            ? `<button data-action="branch" aria-expanded="${expanded}" aria-label="${e(name)} (${children.length})">${icon('chev')}<small>${children.length}</small></button>`
            : ''
          const info = detailed ? this.details(row) : ''
          let nested = ''
          if (expanded && children.length) {
            const subset = children.filter(
              (child) =>
                (!state.only || child.required) &&
                (!q ||
                  matches.has(child.key) ||
                  normalize(
                    child.name +
                      ' ' +
                      (translate(child.node.description) || ''),
                  ).includes(q)),
            )
            nested = `<div class="nested">${this.stats(children)}${this.table(subset, matches, q)}</div>`
          }
          return `<tr class="property ${state.active === key ? 'selected' : ''}" data-path="${e(key)}">
        <td><div class="field-name">${branch}<button data-action="detail" aria-expanded="${detailed}"><code>${e(name).replaceAll('_', '_<wbr>')}</code></button>
        ${button('copy', t('Copier le nom', 'Copy name') + ' ' + name, icon('copy'), name)}</div>
        ${node.deprecated ? '<span class="chip required">' + t('Obsolète', 'Deprecated') + '</span>' : ''}</td>
        <td><span class="chip" data-kind="${e(kind)}">${e(typeLabel(spec, node))}</span></td>
        <td><span class="chip ${row.conditional ? 'conditional' : row.required ? 'required' : ''}">${requirement}</span></td>
        <td class="description">${description ? markdown(long ? description.slice(0, 145) + '…' : description) : '—'}
        ${long ? button('detail', detailed ? t('Voir moins', 'Show less') : t('Voir plus', 'Show more')) : ''}</td></tr>
        ${info || nested ? '<tr class="extension"><td colspan="4">' + info + nested + '</td></tr>' : ''}`
        })
        .join('') +
      '</tbody></table>'
    )
  }

  bind(root, onSelect) {
    this.root = root
    const { state, t } = this
    const search = root.querySelector('[type=search]')
    const only = root.querySelector('[type=checkbox]')
    search.oninput = () => {
      state.query = search.value
      this.refresh()
    }
    only.onchange = () => {
      state.only = only.checked
      this.refresh()
    }
    root.onclick = (event) => {
      if (event.target.closest('a,label,input,th')) return
      const control = event.target.closest('button')
      const row = event.target.closest('[data-path]')
      const key = row?.dataset.path
      const action = control?.dataset.action
      if (action === 'copy') return copy(control, control.dataset.value, t)
      if (action === 'expand') {
        function expand(rows) {
          for (const row of rows)
            if (row.children.length) {
              state.open.add(row.key)
              expand(row.children)
            }
        }
        expand(this.roots)
      } else if (action === 'collapse') {
        state.open.clear()
        state.details.clear()
        state.query = search.value = ''
      } else if (action === 'reset') {
        state.query = search.value = ''
        state.only = only.checked = false
      } else if (key) {
        if (!action || action === 'detail') {
          const row = event.target.closest('tr.property')
          if (row?.querySelector('[data-action="detail"][aria-expanded="false"]') &&
              row.querySelector('[data-action="branch"]')) {
            state.open.add(row.dataset.path)
          }
        }
        const set = action === 'branch' ? state.open : state.details
        if (set.has(key)) set.delete(key)
        else set.add(key)
        state.active = key
        onSelect(key)
      } else return
      this.refresh()
      if (control && row)
        this.find(key)
          ?.querySelector('[data-action="' + action + '"]')
          ?.focus({ preventScroll: true })
    }
  }

  refresh() {
    this.root.querySelector('.schema-results').innerHTML = this.results()
  }
  find(key) {
    return [...this.root.querySelectorAll('[data-path]')].find(
      (row) => row.dataset.path === key,
    )
  }
  select(key) {
    const { state, root } = this
    state.query = root.querySelector('[type=search]').value = ''
    state.only = root.querySelector('[type=checkbox]').checked = false
    let rows = this.roots
    while (rows.length) {
      const parent = rows.find(
        (f) => key.startsWith(f.key + '.') || key.startsWith(f.key + '[]'),
      )
      if (!parent) break
      state.open.add(parent.key)
      rows = parent.children
    }
    state.active = key
    this.refresh()
    this.find(key)?.scrollIntoView({ block: 'center' })
  }
}

function modelName(pointer) {
  return pointer && String(pointer).replace(/^#\/components\/schemas\//, '').replaceAll('~1', '/').replaceAll('~0', '~')
}

// Present a single required object directly. Keep each child's original key
// so copying paths and highlighting the JSON still include the envelope.
function visibleFields(rows, response) {
  if (!response || rows.length !== 1) return rows
  const [root] = rows
  if (!root.raw?.$ref || !root.required || root.node.type !== 'object' || root.node.nullable ||
      root.node.description || root.node.oneOf || root.node.anyOf) return rows
  const children = root.children
  return children.length ? children : rows
}
