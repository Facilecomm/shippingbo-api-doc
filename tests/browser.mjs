import { readFileSync as readContract } from 'node:fs'
const contract = JSON.parse(readContract(new URL('../docs/api.json', import.meta.url)))
const orderRequest = contract.paths['/orders'].post.requestBody.content['application/json'].schema
const orderRequestSchema = orderRequest.$ref
  ? orderRequest.$ref.split('/').slice(1).reduce((node, key) => node[key], contract)
  : orderRequest
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const json = name => JSON.parse(readFileSync(new URL('../docs/'+name+'.json',import.meta.url)))
const prefix = '/shippingbo-api-doc/'
const files = new URL('../docs/', import.meta.url)
const directory = resolve(fileURLToPath(files))
const contentTypes = {
  html: 'text/html; charset=utf-8', js: 'application/javascript', css: 'text/css',
  json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp'
}
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://127.0.0.1')
  if (!pathname.startsWith(prefix)) return response.writeHead(404).end()
  try {
    const path = resolve(directory,decodeURIComponent(pathname.slice(prefix.length)) || 'index.html')
    if (!path.startsWith(directory+sep)) return response.writeHead(404).end()
    const data = readFileSync(path)
    response.writeHead(200, {'Content-Type': contentTypes[path.split('.').pop()] || 'application/octet-stream'})
    response.end(data)
  } catch {
    response.writeHead(404).end()
  }
})
const ids = ['api','OAuth'].flatMap(name =>
  Object.entries(json(name).paths).flatMap(([path, item]) =>
    Object.keys(item).filter(m => /^(get|post|patch|put|delete|options|head|trace)$/.test(m)).map(m => m+path)))
const guides = Object.keys(json('fr')).map(key => 'doc/'+key)
let browser
const errors = []
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:'+server.address().port+prefix
  const executablePath = process.env.CHROMIUM_EXECUTABLE
  browser = await chromium.launch({executablePath})
  const context = await browser.newContext({
    viewport: {width:1366,height:850},
    serviceWorkers: 'block',
    permissions: ['clipboard-read','clipboard-write']
  })
  await context.route('**/*', route => {
    if (route.request().url().startsWith(base) && route.request().method()==='GET') return route.continue()
    errors.push('Requête bloquée : '+route.request().url())
    return route.abort()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(7500)
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {if(r.status()>=400) errors.push(r.status()+' '+r.url())})
  await page.goto(base+'#api')
  const previewURL = page.url()
  const { checkLabel } = await import('./label-browser.mjs')
  await checkLabel(page, previewURL)
  // Simulate a static host serving 404.html at the originally requested URL.
  const missing = await page.context().browser().newPage()
  const origin404 = new URL(previewURL).origin
  await missing.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin404) return route.abort()
    if (route.request().isNavigationRequest()) {
      return route.fulfill({ status: 404, contentType: 'text/html; charset=utf-8',
        body: readContract(new URL('../docs/404.html', import.meta.url)) })
    }
    const asset = url.pathname.match(/^\/(?:shippingbo-api-doc\/)?(assets\/[\w.-]+)$/)
    if (!asset) return route.abort()
    return route.fulfill({ contentType: asset[1].endsWith('.svg') ? 'image/svg+xml' : 'image/png',
      body: readContract(new URL('../docs/' + asset[1], import.meta.url)) })
  })
  for (const prefix of ['/', '/shippingbo-api-doc/']) {
    const result = await missing.goto(origin404 + prefix + 'unknown/nested/page')
    assert.equal(result.status(), 404)
    for (const [width, lang, title] of [[1440, 'fr', 'Page introuvable'], [360, 'en', 'Page not found']]) {
      await missing.setViewportSize({ width, height: 800 })
      await missing.locator('[data-lang="' + lang + '"]').click()
      const theme = width === 360 ? 'dark' : 'light'
      await missing.evaluate(value => localStorage.setItem('theme', value), theme)
      await missing.reload()
      assert.equal(await missing.locator('header img:visible').getAttribute('class'), theme === 'dark' ? 'night' : 'day')
      assert.equal(await missing.locator('h1').innerText(), title)
      assert.ok(await missing.locator('header img:visible').evaluate(img => img.naturalWidth > 0))
      assert.ok(await missing.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      assert.deepEqual(await missing.locator('nav a').evaluateAll(links => links.map(a => a.href)),
        ['intro', 'api', 'guides'].map(hash => origin404 + prefix + '#' + hash))
    }
  }
  await missing.close()
  for (const route of ['get/shipments/{id}', 'get/orders/{orderId}/shipments/{id}']) {
    await page.goto(new URL('#' + route, previewURL).href)
    await page.locator('main .line').getByText(route.slice(3), { exact: true }).waitFor()
    const result = page.locator('.responses')
    const carrier = result.locator('tr[data-path="shipment.carrier_id"]')
    await carrier.waitFor({ timeout: 5000 })
    assert.equal(await result.locator('tr[data-path="shipment"]').count(), 0)
    assert.equal(await result.locator('tr.property').count(), Object.keys(contract.components.schemas.Shipment.properties).length)
    await carrier.locator('[data-action="detail"]').click()
    assert.match(await result.locator('.json-line.selected').innerText(), /"carrier_id"/)
    await result.locator('.json-view').getByText('"carrier_name"', { exact: true }).click()
    assert.equal(await result.locator('tr.selected').getAttribute('data-path'), 'shipment.carrier_name')
  }
  {
    await page.goto(new URL('#get/orders/{orderId}/shipments', previewURL).href)
    const shipments = page.locator('.responses tr[data-path="shipments"]')
    const response = page.locator('.responses')
    const children = response.locator('tr[data-path^="shipments[]."]')
    const count = Object.keys(contract.components.schemas.Shipment.properties).length
    await shipments.locator('td').last().click()
    assert.equal(await children.count(), count)
    assert.equal(await shipments.locator('[data-action="branch"]').getAttribute('aria-expanded'), 'true')
    assert.equal(await response.locator('.field-info dd code').first().textContent(), 'Shipment')
    assert.doesNotMatch(await response.innerText(), /#\/components\//)
    assert.match(await response.locator('.json-view').innerText(), /"carrier_id"/)
    await shipments.locator('[data-action="branch"]').click()
    assert.equal(await children.count(), 0)
    await response.locator('[data-mode="minimal"]').click()
    assert.doesNotMatch(await response.locator('.json-view').innerText(), /"carrier_id"/)
    await page.goto(new URL('#post/orders', previewURL).href)
    const items = page.locator('[data-section^="body:"] tr[data-path="order_items_attributes"]')
    await items.locator('[data-action="detail"]').press('Enter')
    assert.ok(await page.locator('tr[data-path="order_items_attributes[].quantity"]').isVisible())
    await items.locator('[data-action="detail"]').press('Enter')
    await items.locator('[data-action="branch"]').click()
    await page.goto(new URL('#doc/create-application', previewURL).href)
    await page.locator('main h1').filter({ hasText: /Créer une application|Create an application/i }).waitFor({ timeout: 5000 })
  }
  for (const [hash, expected] of [
    ['get/orders', ['order', 'preparation']],
    ['post/orders', ['order']],
    ['post/update_hooks', ['web_hook']],
  ]) {
    await page.goto(new URL('#' + hash, previewURL).href)
    await page.locator('.scope-info').waitFor()
    assert.deepEqual(await page.locator('.scope-info code').allTextContents(), expected)
  }
  await page.locator('.scope-rules summary').click()
  assert.match(await page.locator('.scope-rules dl').innerText(), /ProductStockVariation/)
  await page.locator('header button').filter({hasText:/^EN$/}).click()
  await page.locator('.scope-info').getByText('OAuth access').waitFor()
  await page.locator('header button').filter({hasText:/^FR$/}).click()
  await page.locator('.scope-info').getByText('Accès OAuth').waitFor()
  await page.goto(previewURL)
  const contracts = [json('api'),json('OAuth')]
  const bodies=contracts.flatMap(doc=>Object.entries(doc.paths).flatMap(([path,item])=>
    Object.entries(item).filter(([method,op])=>ids.includes(method+path)&&op.requestBody).map(([method])=>method+path)))
  const body=page.locator('[data-section="body:application/json"]').first()
  for(const id of bodies){
    await page.goto(base+'#'+id)
    await page.waitForFunction(id=>Array.from(document.querySelectorAll('aside a.on')).some(a=>decodeURI(a.hash)==='#'+id),id)
    await page.locator('[data-section^="body:"]').first().waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id)
  }
  await page.goto(base+'#post/orders')
  await body.locator('[data-path="order_items_attributes"]').waitFor()
  const model=orderRequestSchema
  const rows=body.locator('.schema-results > table > tbody > .property')
  assert.equal(await rows.count(),Object.keys(model.properties).length)
  const required=body.getByRole('checkbox')
  await required.check()
  assert.equal(await rows.count(),model.required.length)
  await required.uncheck()
  const search=body.locator('input[type=search]')
  await search.fill('quantity')
  const quantity=body.locator('[data-path="order_items_attributes[].quantity"]')
  await quantity.waitFor()
  await search.fill('')
  const branch=body.locator('[data-path="order_items_attributes"] [data-action=branch]')
  await branch.focus()
  await page.keyboard.press('Enter')
  await quantity.waitFor()
  await page.locator('[data-lang=en]').click()
  await page.locator('html[lang=en]').waitFor()
  await quantity.waitFor()
  await body.locator('[data-mode=full]').click()
  await quantity.locator('[data-action=detail]').click()
  await body.locator('.json-line.selected [data-key="order_items_attributes[].quantity"]').first().waitFor()
  await body.locator('.json-view [data-action=copy]').click()
  const copied=JSON.parse(await page.evaluate(()=>navigator.clipboard.readText()))
  assert('quantity' in copied.order_items_attributes[0])
  await body.locator('.schema-tools [data-action=collapse]').click()
  await body.locator('[data-key="order_items_attributes[].quantity"]').first().click()
  assert(await quantity.evaluate(el=>el.classList.contains('selected')))
  await body.locator('[data-path=source] [data-action=detail]').click()
  await body.getByText(model.properties.source.pattern,{exact:true}).waitFor()
  await body.locator('[data-mode=official]').click()
  await body.locator('.json-view select').waitFor()
  await body.locator('[data-mode=minimal]').click()
  const [file]=await Promise.all([page.waitForEvent('download'),body.locator('.json-view [data-action=download]').click()])
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(await file.path()))).sort(),model.required.sort())
  await body.locator('[data-action=enlarge]').click()
  await page.locator('dialog.json-modal').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog.json-modal').waitFor({state:'detached'})
  await page.locator('#theme').click()
  for(const width of [1366,820,390]){
    await page.setViewportSize({width,height:850})
    for(const id of ['post/orders','patch/orders/{orderId}','post/products','post/addresses','post/return_orders','post/supply_capsules']){
      await page.goto(base+'#'+id)
      await page.waitForFunction(id=>Array.from(document.querySelectorAll('aside a.on')).some(a=>decodeURI(a.hash)==='#'+id),id)
      await body.locator('[data-mode=full]').click()
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' '+width)
    }
  }
  await page.setViewportSize({width:1366,height:850})
  await page.locator('#theme').click()
  await page.goto(base+'#api')
  for (const lang of ['fr','en']) {
    await page.locator('[data-lang="'+lang+'"]').click()
    await page.locator('html[lang="'+lang+'"] main h1').waitFor()
    await page.goto(base+'#api')
    await page.locator('main a.result').first().waitFor()
    const links = selector => page.locator(selector).evaluateAll(els => els.map(a => a.getAttribute('href').slice(1)).sort())
    assert.deepEqual(await links('aside .api-group a'), [...ids].sort())
    assert.deepEqual(await links('aside .track a'), [...guides].sort())
    assert.deepEqual(await links('main a.result'), [...ids].sort())
    for (const category of lang==='fr'?['Commandes','Produits']:['Orders','Products']) {
      await page.locator('aside .api-group summary').getByText(category,{exact:true}).waitFor()
    }
    for (const method of ['GET','POST','PUT','PATCH','DELETE']) {
      const badge = page.locator('main .method').getByText(method,{exact:true}).first()
      assert(await badge.isVisible(),method)
      assert(await badge.evaluate(el=>el.scrollWidth<=el.clientWidth),method)
    }
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.locator('main a[download][href="api.json"]').click()
    ])
    assert.equal(download.suggestedFilename(),'api.json')
    assert.equal(readFileSync(await download.path(),'utf8'),readFileSync(new URL('api.json',files),'utf8'))
    await page.keyboard.press('Control+k')
    await page.locator('dialog input').fill('GET /orders')
    await page.locator('dialog a[href="#get/orders"]').click()
    await page.locator('main .line').waitFor()
    await page.locator('main .code').first().getByRole('button',{name:'Python',exact:true}).click()
    assert.match(await page.locator('main pre').first().innerText(),/import requests/)
    await page.locator('main [data-copy]').first().click()
    assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/import requests/)
    await page.goto(base+'#limits')
    await page.locator('main .rate-table').waitFor()
    assert.match(await page.locator('.rate-table thead').innerText(),lang==='fr'?/Requêtes par minute/:/Requests per minute/)
    const translations = json(lang==='fr'?'fr':'guides')
    let images = 0
    for (const id of guides) {
      await page.goto(base+'#'+id)
      await page.locator('.neighbors').waitFor()
      await page.locator('article > h1').getByText(translations[id.slice(4)][0],{exact:true}).waitFor()
      for (const image of await page.locator('main img').all()) {
        await image.scrollIntoViewIfNeeded()
        assert(await image.evaluate(el=>el.decode().then(()=>el.naturalWidth>0)),id)
        images++
      }
    }
    assert(images>0,lang)
    await page.goto(base+'#api')
    await page.locator('main a.result').first().waitFor()
  }
  await page.setViewportSize({width:390,height:844})
  await page.locator('#theme').click()
  await page.reload()
  await page.locator('html[lang="en"] body.dark main h1').waitFor()
  await page.locator('#menu').click()
  const group = page.locator('aside details.api-group').filter({has:page.locator('a[href="#get/orders"]')})
  if (!await group.evaluate(el=>el.open)) await group.locator('summary').click()
  await group.locator('a[href="#get/orders"]').click()
  await page.locator('main .line').waitFor()
  assert(!await page.locator('body').evaluate(el=>el.classList.contains('open')))
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1))

  // Exercise the fallback title and category with a resource absent from the current contract.
  const updated = json('api')
  updated.paths['/integration_test'] = {put:{responses:{200:{description:'OK'}}}}
  await page.route(base+'api.json', route=>route.fulfill({json:updated}))
  await page.goto(base+'#put/integration_test')
  await page.reload()
  await page.locator('main .method.put').waitFor()
  assert(await page.locator('main .method.put').evaluate(el=>el.textContent==='PUT'&&el.scrollWidth<=el.clientWidth))
  assert.equal(await page.locator('main h1').innerText(),'/integration_test')
  await page.locator('#menu').click()
  await page.locator('aside .api-group[open] summary').getByText('Other resources',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  // File endpoints must describe a download, never an empty JSON object.
  const pdfRoutes = [
    'get/address_labels/{address_label_id}/file',
    'get/background_jobs/{background_job_id}/file',
    'get/order_documents/{orderDocumentId}/file',
  ]
  for (const [language, label, width] of [['FR', 'Fichier binaire', 1440], ['EN', 'Binary file', 390]]) {
    await page.setViewportSize({ width, height: 900 })
    await page.locator('header button').filter({ hasText: new RegExp('^' + language + '$') }).click()
    for (const route of pdfRoutes) {
      await page.goto(new URL('#' + route, page.url()).href)
      await page.locator('main .line').getByText(route.slice(3), { exact: true }).waitFor({ timeout: 5000 })
      const pdf = page.locator('.responses [data-section="200:application/pdf"]')
      await pdf.getByText(label, { exact: true }).waitFor({ timeout: 5000 })
      assert.equal(await pdf.locator('.json-view, .properties').count(), 0)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
  }
  console.log('Chromium OK',ids.length,'operations',guides.length,'tutorials')
} finally {
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
