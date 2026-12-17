import { resolve, schema, types } from './schema.js'

const sensitive =
  /(?:password|secret|authorization|access[_-]?token|refresh[_-]?token|api[_-]?key|^token$|private[_-]?key)/i
export function safeValue(value, name = '') {
  if (sensitive.test(name)) return 'REDACTED'
  if (Array.isArray(value)) return value.map((v) => safeValue(v))
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, safeValue(v, k)]),
    )
  return typeof value === 'string'
    ? value.replace(
        /(?:Bearer\s+\S+|eyJ[\w-]+\.[\w-]+\.[\w-]+|gh[pousr]_\w{20,}|sk-[\w-]{20,})/gi,
        'REDACTED',
      )
    : value
}

export function samples(spec, media) {
  const model = resolve(spec, media.schema)
  const entries = []
  for (const [name, item] of Object.entries(media.examples || {})) {
    const example = resolve(spec, item)
    if (Object.hasOwn(example, 'value'))
      entries.push([name, safeValue(example.value)])
  }
  for (const source of [media, model]) {
    if (Object.hasOwn(source, 'example'))
      entries.push(['JSON', safeValue(source.example)])
    for (const [name, value] of Object.entries(source['x-examples'] || {}))
      entries.push([name, safeValue(value)])
  }
  if (Array.isArray(model.examples))
    model.examples.forEach((v, i) =>
      entries.push([String(i + 1), safeValue(v)]),
    )
  return entries
}

const formats = {
  date: '2026-01-15',
  'date-time': '2026-01-15T12:00:00Z',
  time: '12:00:00Z',
  uuid: '123e4567-e89b-42d3-a456-426614174000',
  email: 'user@example.com',
  uri: 'https://example.com/',
  url: 'https://example.com/',
  hostname: 'example.com',
  ipv4: '192.0.2.1',
  ipv6: '2001:db8::1',
  byte: 'YWJj',
  regex: '^[a-z]+$',
}

function scalar(node, type, preferred, index) {
  const choices = [
    preferred,
    node.example,
    node.examples?.[0],
    node.default,
    ...(node.enum || []),
  ]
  if (Object.hasOwn(node, 'const')) choices.unshift(node.const)
  if (type === 'string') {
    choices.push(
      formats[node.format],
      index ? 'Example' + index : 'Example',
      'ABC',
      'abc',
      '123',
      'FR',
      'EUR',
      'A',
    )
    const simple = node.pattern?.match(
      /^\^?(\[A-Z\]|\[a-z\]|\[0-9\]|\\d)\{(\d+)\}\$?$/,
    )
    if (simple)
      choices.push(
        ({ '[A-Z]': 'A', '[a-z]': 'a' }[simple[1]] || '1').repeat(
          Math.min(4096, Number(simple[2])),
        ),
      )
  }
  if (type === 'number' || type === 'integer') {
    const step = node.multipleOf || 1
    const lower =
      typeof node.exclusiveMinimum === 'number'
        ? node.exclusiveMinimum + step
        : (node.minimum ?? Math.min(1, node.maximum ?? 1)) +
          (node.exclusiveMinimum === true ? step : 0)
    choices.push(
      Number(((Math.ceil(lower / step) + index) * step).toPrecision(12)),
      0,
      -step,
    )
  }
  if (type === 'boolean') choices.push(index % 2 === 0, false)
  if (type === 'null' || types(node).includes('null')) choices.push(null)
  for (let value of choices) {
    if (value === undefined) continue
    if (
      value === null &&
      types(node).includes('null') &&
      (!node.enum || node.enum.includes(null))
    )
      return null
    if (type === 'integer' ? !Number.isInteger(value) : typeof value !== type)
      continue
    if (type === 'string') {
      if (node.minLength > 4096) continue
      value = value
        .padEnd(node.minLength || 0, 'a')
        .slice(0, node.maxLength ?? Infinity)
      if (node.pattern && !new RegExp(node.pattern).test(value)) continue
      if (
        formats[node.format] &&
        value !== formats[node.format] &&
        !node.enum &&
        !node.example &&
        !preferred
      )
        continue
    }
    if (typeof value === 'number') {
      if (value < node.minimum || value > node.maximum) continue
      if (
        typeof node.exclusiveMinimum === 'number'
          ? value <= node.exclusiveMinimum
          : node.exclusiveMinimum && value === node.minimum
      )
        continue
      if (
        typeof node.exclusiveMaximum === 'number'
          ? value >= node.exclusiveMaximum
          : node.exclusiveMaximum && value === node.maximum
      )
        continue
      if (
        node.multipleOf &&
        Math.abs(
          value / node.multipleOf - Math.round(value / node.multipleOf),
        ) > 1e-8
      )
        continue
    }
    if (node.enum && !node.enum.includes(value)) continue
    if (Object.hasOwn(node, 'const') && value !== node.const) continue
    return value
  }
  throw Error('constraint')
}

export function generate(
  spec,
  raw,
  { full = false, response = false, choices = {}, example } = {},
) {
  const warnings = new Set()
  let budget = 5000
  function build(input, path, seen, preferred, index = 0) {
    const node = schema(spec, input, choices, path)
    if (
      --budget < 0 ||
      node.circular ||
      node.unresolved ||
      (input?.$ref && seen.includes(input.$ref)) ||
      seen.length > 40
    ) {
      warnings.add(path || '$')
      return null
    }
    const ancestors = [...seen, input?.$ref]
    const type = types(node).find((t) => t && t !== 'null') || types(node)[0]
    const hint = preferred ?? node.example ?? node.default
    if (type === 'object') {
      const result = []
      const entries = Object.entries(node.properties || {})
      for (const key of node.required || []) {
        if (!entries.some(([name]) => name === key))
          entries.push([key, node.additionalProperties || {}])
      }
      for (const [name, child] of entries) {
        const childPath = path ? path + '.' + name : name
        const property = schema(spec, child, choices, childPath)
        if (response ? property.writeOnly : property.readOnly) continue
        if (
          !full &&
          !node.required?.includes(name) &&
          node.discriminator?.propertyName !== name
        )
          continue
        if (
          ancestors.includes(child.$ref) &&
          child.$ref &&
          !node.required?.includes(name)
        )
          continue
        const value = build(child, childPath, ancestors, hint?.[name], index)
        result.push([name, safeValue(value, name)])
      }
      if (!entries.length && node.additionalProperties && full)
        result.push([
          'key',
          build(node.additionalProperties, path + '.*', ancestors),
        ])
      if (
        result.length < (node.minProperties || 0) ||
        result.length > node.maxProperties
      )
        warnings.add(path || '$')
      return Object.fromEntries(result)
    }
    if (type === 'array') {
      const count = Math.max(node.minItems || 0, node.maxItems === 0 ? 0 : 1)
      if (count > 100 || count > node.maxItems) warnings.add(path)
      const items = Array.from({ length: Math.min(count, 100) }, (_, i) =>
        build(node.items || {}, path + '[]', ancestors, hint?.[i], i),
      )
      if (
        node.uniqueItems &&
        new Set(items.map((v) => JSON.stringify(v))).size !== items.length
      )
        warnings.add(path)
      return items
    }
    if (!type) return safeValue(hint ?? node.const ?? '')
    try {
      return scalar(node, type, preferred, index)
    } catch {
      warnings.add(path || '$')
      return null
    }
  }
  return { value: build(raw, '', [], example), warnings: [...warnings] }
}
