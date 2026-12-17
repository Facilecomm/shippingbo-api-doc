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
    for (const method of ['GET','POST','PATCH','DELETE']) {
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

  // The current Shippingbo contract has no PUT operation. Exercise the badge through the data loader.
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
  console.log('Chromium OK',ids.length,'operations',guides.length,'tutorials')
} finally {
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
