import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = name => JSON.parse(readFileSync(new URL('../docs/' + name + '.json', import.meta.url)))
const api = read('api')
const body = op => op.requestBody.content['application/json'].schema

test('Inbound delivery line deletion and OAuth revocation', () => {
  const item = api.paths['/supply_capsule_items/{supply_capsule_item_id}']
  assert.equal(item.parameters[0].schema.type, 'integer')
  assert.equal(item.parameters[0].required, true)
  assert.deepEqual(item.delete.security[0].ShippingboAuth, ['supply_capsule'])
  const revoke = read('OAuth').paths['/oauth/revoke'].post
  assert.deepEqual(body(revoke).required, ['client_id', 'client_secret', 'token'])
  assert.ok(revoke.responses['200'])
})

test('Preparation runs accept both payload shapes and retain calculated response fields', () => {
  const variants = body(api.paths['/preparation_runs'].post).oneOf
  const wrapped = variants.find(s => s.properties.preparation_run)
  const flat = variants.find(s => s.properties.preparation_search_id)
  assert.deepEqual(wrapped.properties.preparation_run, flat)
  assert.deepEqual(flat.required, ['preparation_search_id'])
  const models = api.components.schemas
  assert.equal(models.PreparationRun.properties.actual_orders_ids.items.type, 'integer')
  assert.equal(models.Shipment.properties.supplier_id.type, 'integer')
  const patch = body(api.paths['/pre_order_reservations/{pre_order_reservation_id}'].patch)
  assert.equal(patch.properties.end_reservation_date.format, 'date')
  assert.equal(patch.properties.pre_order_reservation_items_attributes.items.properties.quantity.type, 'integer')
})

test('MCP discovery examples and application guide link are available in both languages', () => {
  for (const language of ['guides', 'fr']) {
    const [, html, , examples] = read(language)['connect-mcp']
    assert.ok(html.includes('href="#doc/create-application"'))
    assert.ok(examples[0].cURL.includes('/.well-known/oauth-protected-resource'))
    assert.deepEqual(JSON.parse(examples[1].JSON).scopes_supported, ['mcp'])
  }
})
