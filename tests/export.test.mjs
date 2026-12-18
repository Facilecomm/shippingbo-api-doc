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
  for (const [name, field] of Object.entries(body(revoke).properties)) {
    assert.equal(field.type, 'string', name)
    assert.equal(field.minLength, 1, name)
    if (name !== 'client_id') assert.equal(field.writeOnly, true)
  }
  assert.ok(item.delete.responses['400'].description)
  const line = api.components.schemas.SupplyCapsuleItem.properties
  assert.equal(line.quantity.minimum, 0)
  for (const key of ['created_at', 'updated_at']) assert.equal(line[key].format, 'date-time')
  for (const key of ['expected_serials', 'received_serials']) assert.equal(line[key].items.type, 'string')
})

test('Exported response fields retain their types, nullability and translations', () => {
  const expected = {
    PreparationRun: {
      string: ['computed_state', 'preparation_search_name'],
      integer: ['actual_orders_count', 'preparation_search_id', 'preparation_run_preparator_id'],
      object: ['preparation_search_filters'],
      array: ['actual_orders_ids'],
    },
    ReturnOrder: {
      string: ['custom_shipping_ref', 'custom_barcode'],
      integer: ['custom_shipping_method_id', 'custom_carrier_id'],
    },
    ReturnOrderExpectedItem: { string: ['comment'] },
    Shipment: { integer: ['supplier_id'] },
    SupplyCapsule: {
      string: ['reception_type', 'comment', 'external_ref', 'packing_list', 'arrived_at',
        'container', 'bonding_of_truck', 'carrier', 'driver_name'],
      integer: ['package_count', 'pallet_count'],
    },
  }
  const translations = read('api-fr')
  const schemas = api.components.schemas
  for (const [model, groups] of Object.entries(expected)) {
    for (const [type, names] of Object.entries(groups)) {
      for (const name of names) {
        const field = schemas[model].properties[name]
        const key = model + '.' + name
        assert.equal(field.type, type, key)
        assert.ok(translations[field.description]?.trim(), key)
        if (name.endsWith('_id')) assert.equal(field.format, 'int64', key)
        if (name.endsWith('_count')) assert.equal(field.minimum, 0, key)
        const computed = ['computed_state', 'actual_orders_count', 'actual_orders_ids']
        assert.equal(field.nullable ?? false, !computed.includes(name), key)
      }
    }
  }
  const run = schemas.PreparationRun.properties
  assert.ok(run.computed_state.enum.includes('action_required'))
  assert.equal(run.actual_orders_ids.items.format, 'int64')
  assert.equal(schemas.SupplyCapsule.properties.arrived_at.format, 'date-time')
  assert.equal(schemas.ReturnOrderExpectedItem.properties.comment.maxLength, 255)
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
