import { resolve, schema, fields, parameterSchema } from '../utils/schema.js'
import { generate, samples, safeValue } from '../utils/examples.js'
import { SchemaTable } from './schema-table.js'
import { JsonViewer } from './json-viewer.js'
import { escape as e, markdown } from './ui.js'

const reasons = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  301: 'Moved Permanently',
  302: 'Found',
  304: 'Not Modified',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}
export function responseEntries(spec, responses) {
  return Object.entries(responses || {})
    .filter(([code]) => /^(default|[1-5](\d\d|XX))$/.test(code))
    .map(([code, item]) => [code, resolve(spec, item)])
}

function variants(spec, raw, state, t) {
  const options = []
  function add(node, path) {
    if (!node.variants) return
    options.push(`<label class="variant">${e(path || t('Variante', 'Variant'))}
      <select data-variant="${e(path)}">${node.variants.map((name, i) => `<option value="${i}" ${state.choices[path] === i ? 'selected' : ''}>${e(name)}</option>`).join('')}</select></label>`)
  }
  function visit(rows) {
    for (const row of rows) {
      add(row.node, row.key)
      visit(row.children)
    }
  }
  add(schema(spec, raw, state.choices), '')
  visit(fields(spec, raw, state.choices))
  return options.join('')
}

function scopeInfo(op, t) {
  const state = op['x-scope-status']
  const alternatives = (op.security || [])
    .filter(rule => rule.ShippingboAuth?.length)
    .map(rule => rule.ShippingboAuth.map(scope => `<code>${e(scope)}</code>`).join(t(' et ', ' and ')))
  if (!state && !alternatives.length) return ''
  const detail = state === 'base-access'
    ? t('Accès API de base, sans scope supplémentaire', 'Base API access, no additional scope')
    : state === 'unverified-route'
      ? t('Disponibilité de cette route en API v1 à confirmer', 'API v1 route availability unconfirmed')
      : alternatives.length
        ? alternatives.join(t(' ou ', ' or '))
        : t('Aucun scope public confirmé', 'No confirmed public scope')
  const rules = Object.entries(op['x-object-scopes'] || {})
  const byObject = rules.length
    ? `<details class="scope-rules"><summary>${t('Scope supplémentaire par objet', 'Additional scope by object')}</summary>
       <dl>${rules.map(([name, scopes]) =>
         `<dt><code>${e(name)}</code></dt><dd>${scopes.map(scope => `<code>${e(scope)}</code>`).join(t(' ou ', ' or '))}</dd>`
       ).join('')}</dl></details>`
    : ''
  return `<p class="scope-info"><strong>${t('Accès OAuth', 'OAuth access')}</strong> ${detail}</p>${byObject}`
}

export function endpointView(context, operation, session) {
  const { t, translate, request } = context
  const { s: spec, m, p, item, op } = operation
  const blocks = []
  const states = (session.blocks ??= new Map())
  const current = { ...context, spec }
  const parameters = new Map()
  for (const param of [...(item.parameters || []), ...(op.parameters || [])]) {
    const value = resolve(spec, param)
    if (value.name) parameters.set(value.in + ':' + value.name, value)
  }
  const list = [...parameters.values()]
  const body = resolve(spec, op.requestBody)
  const media = Object.entries(body.content || {}).map(([type, entry]) => [
    type,
    {
      ...entry,
      'x-examples': { ...body['x-examples'], ...entry['x-examples'] },
    },
  ])
  const [mime, content] =
    media.find(([type]) => type.includes('json')) || media[0] || []
  const server = (op.servers || item.servers || spec.servers)?.[0]
  const origin = (server?.url || 'https://app.shippingbo.com')
    .replace(
      /\{([^}]+)\}/g,
      (token, key) => server?.variables?.[key]?.default ?? token,
    )
    .replace(/\/$/, '')
  const value = (param) =>
    encodeURIComponent(
      safeValue(
        param.example ?? generate(spec, param.schema).value,
        param.name,
      ),
    )
  const path = p.replace(/\{([^}]+)\}/g, (token, key) =>
    parameters.has('path:' + key)
      ? value(parameters.get('path:' + key))
      : token,
  )
  const query = list
    .filter((x) => x.in === 'query' && x.required)
    .map((x) => encodeURIComponent(x.name) + '=' + value(x))
    .join('&')
  const url = origin + path + (query ? '?' + query : '')
  const example = content && samples(spec, content)[0]?.[1]
  const payload = mime?.includes('json')
    ? JSON.stringify(example ?? generate(spec, content.schema).value, null, 2)
    : example === undefined
      ? undefined
      : String(example)
  const requestCode = `<div class="request-code"><h2>${t('Exemple de requête', 'Request example')}</h2>
    ${m !== 'get' && /^https:\/\/(app|oauth)\.shippingbo\.com$/.test(origin) ? '<p>' + t('Cette requête cible la production. Vérifiez les données avant de l’exécuter.', 'This request targets production. Check the data before running it.') + '</p>' : ''}
    ${request(url, m, payload, p.startsWith('/oauth'), mime, true)}</div>`

  function block(
    id,
    title,
    raw,
    {
      mime = '',
      media,
      response = false,
      description = '',
      required,
      extra = '',
    } = {},
  ) {
    if (!states.has(id)) states.set(id, { choices: Object.create(null) })
    const state = states.get(id)
    const index = blocks.length
    const node = schema(spec, raw, state.choices)
    const binary =
      node.format === 'binary' || mime === 'application/octet-stream'
    const json = media && !binary && /[/+]json(?:;|$)/i.test(mime)
    const table = new SchemaTable(current, raw, state, response)
    const viewer = json ? new JsonViewer(current, media, state, response) : null
    const preview = media && !json ? samples(spec, media)[0]?.[1] : undefined
    const summary =
      typeof required === 'boolean'
        ? `<span class="chip ${required ? 'required' : ''}">${required ? t('Corps obligatoire', 'Required body') : t('Corps optionnel', 'Optional body')}</span>`
        : ''
    const tableHtml = table.roots.length
      ? table.html()
      : `<p>${binary ? t('Fichier binaire', 'Binary file') : e(node.format || node.type || t('Schéma non précisé', 'Schema unspecified'))}</p>`
    const markup = `<div class="schema-block" data-block="${index}" data-section="${e(id)}">
      <div class="schema-doc"><div class="schema-heading"><h2>${e(title)}</h2>${mime ? '<code>' + e(mime) + '</code>' : ''}${summary}</div>
      ${viewer ? '<button class="jump-json">' + t('Voir le JSON', 'View JSON') + '</button>' : ''}
      ${markdown(translate(description))}${variants(spec, raw, state, t)}${tableHtml}</div>
      <div class="schema-side">${viewer ? '<div class="json-view">' + viewer.html() + '</div>' : preview !== undefined && !binary ? '<pre>' + e(preview) + '</pre>' : ''}${extra}</div></div>`
    blocks.push({ table, viewer, state })
    return markup
  }

  const groups = {
    path: t('Paramètres de chemin', 'Path parameters'),
    query: t('Paramètres de requête', 'Query parameters'),
    header: t('En-têtes de requête', 'Request headers'),
    cookie: 'Cookies',
  }
  let html = ''
  let pending = requestCode
  for (const [location, title] of Object.entries(groups)) {
    const params = list.filter((x) => x.in === location)
    if (!params.length) continue
    html += block(location, title, parameterSchema(spec, params), {
      extra: pending,
    })
    pending = ''
  }
  for (const [type, entry] of media) {
    html += block(
      'body:' + type,
      t('Corps de la requête', 'Request body'),
      entry.schema || {},
      {
        mime: type,
        media: entry,
        required: !!body.required,
        description: body.description,
        extra: pending,
      },
    )
    pending = ''
  }
  html += pending
  const responses = responseEntries(spec, op.responses)
  const [status, response] =
    responses.find(([code]) => code === session.status) || responses[0] || []
  html += `<div class="responses"><h2>${t('Réponses', 'Responses')}</h2><div class="http-codes">`
  for (const [code] of responses) {
    html += `<button data-status="${code}" aria-pressed="${code === status}">${code} ${reasons[code] || ''}</button>`
  }
  html += '</div>'
  if (response) {
    html += `<div class="response-text"><strong>${status} · ${e(translate(response.description))}</strong></div>`
    const headers = Object.entries(response.headers || {}).map(([name, h]) => ({
      ...resolve(spec, h),
      name,
    }))
    if (headers.length)
      html += block(
        status + ':headers',
        t('En-têtes de réponse', 'Response headers'),
        parameterSchema(spec, headers),
      )
    const bodies = Object.entries(response.content || {})
    if (!bodies.length)
      html += '<p>' + t('Aucun corps documenté', 'No documented body') + '</p>'
    for (const [type, entry] of bodies) {
      html += block(
        status + ':' + type,
        t('Corps de la réponse', 'Response body'),
        entry.schema || {},
        { mime: type, media: entry, response: true },
      )
    }
  } else
    html +=
      '<p>' + t('Aucune réponse documentée', 'No documented response') + '</p>'
  html += '</div>'
  function bind(article, redraw) {
    for (const root of article.querySelectorAll('[data-block]')) {
      const { table, viewer, state } = blocks[root.dataset.block]
      const container = root.querySelector('.schema-table')
      const jump = root.querySelector('.jump-json')
      if (jump)
        jump.onclick = () =>
          root.querySelector('.json-view').scrollIntoView({ block: 'center' })
      if (container) table.bind(container, (key) => viewer?.select(key))
      viewer?.bind(root.querySelector('.json-view'), (key) => {
        if (container) table.select(key)
      })
      for (const select of root.querySelectorAll('[data-variant]')) {
        select.onchange = () => {
          state.choices[select.dataset.variant] = Number(select.value)
          redraw()
        }
      }
    }
    for (const button of article.querySelectorAll('[data-status]')) {
      button.onclick = () => {
        session.status = button.dataset.status
        redraw()
        article
          .querySelector('[data-status][aria-pressed=true]')
          ?.focus({ preventScroll: true })
      }
    }
  }
  if (op.requestBody && !Object.keys(body.content || {}).length)
    html +=
      '<section data-section="body:unspecified"><h2>' +
      t('Corps de la requête', 'Request body') +
      '</h2><p>' +
      t('Aucun format documenté', 'No documented media type') +
      '</p></section>'
  html = scopeInfo(op, t) + html
  return { html, bind }
}
