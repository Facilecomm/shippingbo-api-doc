import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = name => JSON.parse(readFileSync(new URL('../docs/' + name, import.meta.url)))
const api = read('api.json')
const fr = read('api-fr.json')
const oauth = read('OAuth.json')

function request(operation) {
  const s = operation.requestBody.content['application/json'].schema
  return s.$ref ? api.components.schemas[s.$ref.split('/').pop()] : s
}

test('Localized operations, complete path declarations and documented scope decisions', () => {
  const scopes = api.components.securitySchemes.ShippingboAuth.flows.authorizationCode.scopes
  for (const spec of [api, oauth]) {
    for (const [path, item] of Object.entries(spec.paths)) {
      for (const method of ['get', 'post', 'patch', 'put', 'delete', 'head', 'options', 'trace']) {
        const op = item[method]
        if (!op) continue
        const key = method + ' ' + path
        assert.ok(op.description?.trim() && fr[op.description]?.trim(), key)
        const params = [...(item.parameters || []), ...(op.parameters || [])].map(p =>
          p.$ref ? spec.components.parameters[p.$ref.split('/').pop()] : p)
        const names = new Set()
        for (const p of params) {
          const id = p.in + ':' + p.name
          assert.ok(p.name && !p.name.endsWith('=') && !names.has(id), key + ' ' + id)
          names.add(id)
          if (p.in === 'path') assert.equal(p.required, true, key)
        }
        for (const [, name] of path.matchAll(/\{([^{}]+)\}/g)) {
          assert.ok(names.has('path:' + name), key)
        }
        if (spec !== api) continue
        if (!op.security) {
          assert.ok(['base-access', 'unverified-route', 'unverified-scope'].includes(op['x-scope-status']), key)
          continue
        }
        assert.ok(op.security.length && !op['x-scope-status'], key)
        for (const rule of op.security) {
          assert.deepEqual(rule.Api_version, [], key)
          assert.deepEqual(rule.Api_oauth_id, [], key)
          assert.ok(rule.ShippingboAuth.length, key)
          for (const name of rule.ShippingboAuth) assert.ok(Object.hasOwn(scopes, name), key)
        }
        for (const allowed of Object.values(op['x-object-scopes'] || {})) {
          assert.ok(allowed.length && allowed.every(s => Object.hasOwn(scopes, s)), key)
        }
      }
    }
  }
})

test('Scopes represent alternatives, base access and additional webhook rights', () => {
  assert.deepEqual(api.paths['/orders'].get.security.map(r => r.ShippingboAuth), [['order'], ['preparation']])
  assert.deepEqual(api.paths['/orders'].post.security.map(r => r.ShippingboAuth), [['order']])
  assert.equal(api.paths['/carriers'].get['x-scope-status'], 'base-access')
  const hook = api.paths['/update_hooks'].post
  assert.deepEqual(hook.security[0].ShippingboAuth, ['web_hook'])
  assert.deepEqual(hook['x-object-scopes'].ProductStockVariation, ['stock', 'product'])
})

test('Creation, partial updates, alternative identifiers and required filters', () => {
  const order = request(api.paths['/orders'].post)
  assert.deepEqual(order.required.slice().sort(), ['origin', 'origin_created_at', 'origin_ref', 'source', 'source_ref'])
  assert.equal(order.properties.client_ref.type, 'string')
  assert.equal(order.properties.cash_on_delivery_cents.type, 'integer')
  assert.equal(order.properties.order_items_attributes.type, 'array')
  const patch = request(api.paths['/orders/{orderId}'].patch)
  assert.ok(!patch.required?.length)
  assert.equal(patch.properties.order_items_attributes.items.$ref, '#/components/schemas/OrderItemUpdate')
  for (const resource of ['product_barcodes', 'product_additional_fields']) {
    const body = request(api.paths['/' + resource].post)
    assert.deepEqual(body.anyOf.map(s => s.required), [['product_id'], ['user_ref']])
    assert.deepEqual(body.required, ['key', 'value'])
  }
  for (const resource of ['product_stock_variations', 'product_additional_fields', 'dangerous_goods_product_informations']) {
    const filter = api.paths['/' + resource].get.parameters.find(p => p.name === 'search[product_id__eq]')
    assert.equal(filter.required, true)
    assert.equal(filter.schema.type, 'integer')
  }
})

test('Token renewal and authorization code have separate requirements', () => {
  const token = request(oauth.paths['/oauth/token'].post)
  assert.ok(!token.required.includes('redirect_uri'))
  assert.ok(token.properties.refresh_token)
  const grants = Object.fromEntries(token.oneOf.map(s => [s.properties.grant_type.enum[0], s.required]))
  assert.deepEqual(grants.refresh_token, ['refresh_token'])
  assert.deepEqual(grants.authorization_code, ['code', 'redirect_uri'])
})
