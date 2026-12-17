import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  resolve,
  schema,
  fields,
  parameterSchema,
  typeLabel,
} from '../docs/utils/schema.js'
import { generate, samples, safeValue } from '../docs/utils/examples.js'
import { responseEntries } from '../docs/components/endpoint.js'
import { markdown } from '../docs/components/ui.js'

const spec = JSON.parse(
  readFileSync(new URL('../docs/api.json', import.meta.url)),
)
const string = { type: 'string' }
const integer = { type: 'integer' }
const object = (properties, required = []) => ({
  type: 'object',
  properties,
  required,
})
const list = (items) => ({ type: 'array', items })

test('Local references, escaped pointers, inherited metadata and cycles', () => {
  const ref = { $ref: '#/components/schemas/a~1b~0c' }
  const doc = {
    components: { schemas: { 'a/b~c': object({ next: ref, name: string }) } },
  }
  assert.equal(resolve(doc, ref).type, 'object')
  assert.equal(fields(doc, ref)[0].children.length, 0)
  assert.deepEqual(generate(doc, ref, { full: true }).value, {
    name: 'Example',
  })
  assert(resolve({ x: { $ref: '#/x' } }, { $ref: '#/x' }).circular)
  assert(resolve({}, { $ref: '#/missing' }).unresolved)
  assert.equal(
    resolve({ p: integer }, { $ref: '#/p', description: 'override' })
      .description,
    'override',
  )
})

test('Parent requirements, optional objects, arrays and nullable fields', () => {
  const model = object(
    {
      items: list(object({ id: integer, note: string }, ['id'])),
      key: { ...string, nullable: true },
    },
    ['key'],
  )
  const [items, key] = fields({}, model)
  assert.equal(items.children[0].key, 'items[].id')
  assert(items.children[0].conditional)
  assert.equal(items.children[1].required, false)
  assert.equal(items.children[1].node.description, undefined)
  assert.equal(typeLabel({}, items.node), 'array<object>')
  assert.equal(typeLabel({}, key.node), 'string | null')
  assert(key.required)
  assert.equal(
    typeLabel({ openapi: '3.1.0' }, { type: ['integer', 'null'] }),
    'integer | null',
  )
  const params = parameterSchema(
    { p: { name: 'x', schema: integer, required: true } },
    [{ $ref: '#/p' }, { name: 'y', schema: string }],
  )
  assert.deepEqual(params.required, ['x'])
  assert.equal(
    fields({}, object({ dict: { additionalProperties: string } }))[0]
      .children[0].key,
    'dict.*',
  )
})

test('Minimal, full, readOnly and writeOnly examples use schema constraints', () => {
  const model = object(
    {
      count: { ...integer, minimum: 5, maximum: 10, multipleOf: 2 },
      names: {
        ...list({ ...string, minLength: 3, maxLength: 4 }),
        minItems: 2,
      },
      status: { ...string, enum: ['draft', 'final'] },
      generated: { ...integer, readOnly: true },
      privateValue: { ...string, writeOnly: true },
      optional: { ...string, example: 'hint' },
    },
    ['count', 'names', 'generated', 'privateValue'],
  )
  const minimal = generate({}, model).value
  assert.deepEqual(minimal, {
    count: 6,
    names: ['Exam', 'Exam'],
    privateValue: 'Example',
  })
  const complete = generate({}, model, { full: true, response: true }).value
  assert.equal(complete.status, 'draft')
  assert.equal(complete.optional, 'hint')
  assert(!('privateValue' in complete))
  assert.equal(complete.generated, 1)
  assert.equal(
    generate(
      {},
      object({ flag: { type: 'boolean', default: false } }, ['flag']),
    ).value.flag,
    false,
  )
  assert.equal(
    generate({}, { type: 'string', pattern: '^[A-Z]{3}$' }).value,
    'ABC',
  )
  assert(
    generate({}, { type: 'integer', maximum: 0, minimum: 2 }).warnings.length,
  )
})

test('Compositions merge required fields and honor selected alternatives', () => {
  const parts = [object({ a: string }, ['a']), object({ b: integer }, ['b'])]
  assert.deepEqual(generate({}, { allOf: parts }).value, { a: 'Example', b: 1 })
  for (const kind of ['anyOf', 'oneOf']) {
    const model = { [kind]: parts }
    assert.deepEqual(generate({}, model, { choices: { '': 1 } }).value, {
      b: 1,
    })
    assert.equal(schema({}, model).variants.length, 2)
    assert(fields({}, model)[0].conditional)
  }
  const doc = { A: object({ kind: string }, ['kind']) }
  assert.equal(
    generate(doc, {
      oneOf: [{ $ref: '#/A' }],
      discriminator: { propertyName: 'kind', mapping: { alpha: '#/A' } },
    }).value.kind,
    'alpha',
  )
})

test('Official examples, safe Markdown, redaction and HTTP response ranges', () => {
  assert.deepEqual(
    samples({ x: { value: false } }, { examples: { flag: { $ref: '#/x' } } }),
    [['flag', false]],
  )
  assert.equal(safeValue({ access_token: 'abc' }).access_token, 'REDACTED')
  assert.doesNotMatch(
    markdown('<script>alert(1)</script> [bad](javascript:alert(1))'),
    /<script|href=/,
  )
  assert.match(markdown('[text](https://example.com)'), /href="https:/)
  const codes = responseEntries(
    { empty: { description: 'No Content' } },
    { 204: { $ref: '#/empty' }, '4XX': {}, default: {}, 'x-meta': {} },
  )
  assert.deepEqual(
    codes.map(([code]) => code),
    ['204', '4XX', 'default'],
  )
  assert.equal(codes[0][1].content, undefined)
})

test('Every request body renders serializable minimal and full examples', () => {
  let count = 0
  for (const doc of [
    spec,
    JSON.parse(readFileSync(new URL('../docs/OAuth.json', import.meta.url))),
  ]) {
    for (const item of Object.values(doc.paths))
      for (const [method, operation] of Object.entries(item)) {
        if (
          !/^(get|post|patch|put|delete|options|head|trace)$/.test(method) ||
          !operation.requestBody
        )
          continue
        const body = resolve(doc, operation.requestBody)
        for (const media of Object.values(body.content || {})) {
          count++
          for (const full of [false, true]) {
            const { value } = generate(doc, media.schema, { full })
            assert.deepEqual(JSON.parse(JSON.stringify(value)), value)
          }
        }
      }
  }
  assert(count > 0)
  const order =
    spec.paths['/orders'].post.requestBody.content['application/json'].schema
  const rows = fields(spec, order)
  assert.equal(rows.length, Object.keys(resolve(spec, order).properties).length)
  assert.deepEqual(
    Object.keys(generate(spec, order).value).sort(),
    resolve(spec, order).required.slice().sort(),
  )
  assert.match(
    generate(spec, order).value.source,
    new RegExp(resolve(spec, order).properties.source.pattern),
  )
  console.log(count, 'request media types verified')
})
