export function resolve(spec, input, seen = new Set()) {
  if (!input?.$ref) return input ?? {}
  const { $ref, ...siblings } = input
  if (!$ref.startsWith('#/') || seen.has($ref))
    return { ...siblings, circular: true }
  const target = decodeURIComponent($ref.slice(2))
    .split('/')
    .reduce((value, part) => {
      const key = part.replaceAll('~1', '/').replaceAll('~0', '~')
      return value && Object.hasOwn(value, key) ? value[key] : undefined
    }, spec)
  if (target === undefined) return { ...siblings, unresolved: true }
  return { ...resolve(spec, target, new Set([...seen, $ref])), ...siblings }
}

function merge(a, b) {
  const properties = { ...a.properties }
  for (const [key, value] of Object.entries(b.properties || {})) {
    Object.defineProperty(properties, key, {
      enumerable: true,
      configurable: true,
      value: Object.hasOwn(properties, key)
        ? { allOf: [properties[key], value] }
        : value,
    })
  }
  const merged = {
    ...a,
    ...b,
    properties,
    required: [...new Set([...(a.required || []), ...(b.required || [])])],
  }
  for (const key of [
    'minimum',
    'minItems',
    'minLength',
    'maximum',
    'maxItems',
    'maxLength',
  ]) {
    if (a[key] != null && b[key] != null)
      merged[key] = (key.startsWith('min') ? Math.max : Math.min)(
        a[key],
        b[key],
      )
  }
  if (a.enum && b.enum) merged.enum = a.enum.filter((v) => b.enum.includes(v))
  return merged
}

export function schema(
  spec,
  raw,
  choices = {},
  path = '',
  parents = new Set(),
) {
  const root = resolve(spec, raw)
  if (parents.has(raw) || parents.size > 40) return { circular: true }
  const chain = new Set([...parents, raw])
  let node = { ...root }
  for (const part of root.allOf || [])
    node = merge(node, schema(spec, part, choices, path, chain))
  const variants = node.oneOf || node.anyOf
  if (variants?.length) {
    const index = choices[path] || 0
    const branch = variants[index] || variants[0]
    const branches = variants.map((v) => schema(spec, v, choices, path, chain))
    const common = new Set(node.required || [])
    const conditional = new Set(
      branches
        .flatMap((v) => v.required || [])
        .filter(
          (k) =>
            !common.has(k) && !branches.every((v) => v.required?.includes(k)),
        ),
    )
    node = merge(node, branches[index] || branches[0])
    node.conditional = conditional
    node.variants = variants.map(
      (v, i) => v.title || v.$ref?.split('/').pop() || String(i + 1),
    )
    const discriminator = node.discriminator
    if (discriminator && branch.$ref) {
      const value =
        Object.entries(discriminator.mapping || {}).find(
          ([, ref]) => ref === branch.$ref,
        )?.[0] || branch.$ref.split('/').pop()
      const key = discriminator.propertyName
      node.properties = {
        ...node.properties,
        [key]: { type: 'string', ...node.properties[key], const: value },
      }
    }
  }
  return node
}

export function types(node) {
  const values = [].concat(
    node.type ||
      (node.items
        ? 'array'
        : node.properties || node.additionalProperties
          ? 'object'
          : node.enum?.length
            ? typeof node.enum[0]
            : ''),
  )
  if (node.nullable && !values.includes('null')) values.push('null')
  return values
}

export function typeLabel(spec, node) {
  return (
    types(node)
      .map((type) => {
        if (type === 'array') {
          const item = node.items
          return (
            'array<' +
            (item?.$ref?.split('/').pop() ||
              types(resolve(spec, item)).join(' | ') ||
              '…') +
            '>'
          )
        }
        return type && type !== 'null' && node.format
          ? type + ' · ' + node.format
          : type
      })
      .join(' | ') || (node.enum ? 'enum' : '—')
  )
}

export function fields(
  spec,
  raw,
  choices = {},
  path = '',
  parents = [],
  optionalParent = false,
) {
  let node = schema(spec, raw, choices, path)
  let prefix = path
  const refs = [...parents]
  function visit(value) {
    if (value?.$ref) {
      if (refs.includes(value.$ref)) return false
      refs.push(value.$ref)
    }
    return true
  }
  if (!visit(raw)) return []
  while (node.items) {
    if (!visit(node.items)) return []
    prefix += '[]'
    node = schema(spec, node.items, choices, prefix)
  }
  const properties = Object.entries(node.properties || {})
  if (node.additionalProperties)
    properties.push([
      '*',
      node.additionalProperties === true ? {} : node.additionalProperties,
    ])
  return properties.map(([name, value]) => {
    const key = prefix ? prefix + '.' + name : name
    const child = schema(spec, value, choices, key)
    const required = node.required?.includes(name) || false
    const conditional =
      required && (optionalParent || node.conditional?.has(name))
    let children
    return {
      name,
      key,
      raw: value,
      node: child,
      required,
      conditional,
      get children() {
        return (children ??= fields(
          spec,
          value,
          choices,
          key,
          refs,
          optionalParent || !required || conditional,
        ))
      },
    }
  })
}

export function parameterSchema(spec, list) {
  const properties = [],
    required = []
  for (const entry of list) {
    const p = resolve(spec, entry)
    if (!p.name) continue
    const {
      schema: definition,
      required: mandatory,
      in: location,
      name,
      ...meta
    } = p
    properties.push([
      name,
      { ...(definition || Object.values(p.content || {})[0]?.schema), ...meta },
    ])
    if (mandatory) required.push(name)
  }
  return {
    type: 'object',
    properties: Object.fromEntries(properties),
    required,
  }
}
