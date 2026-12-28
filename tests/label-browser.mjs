import assert from 'node:assert/strict'

export async function checkLabel(page, previewURL) {
  const size = page.viewportSize()
  // Native dropdowns can fall back to a white popup for transparent options.
  for (let i = 0; i < 2; i++) {
    await page.click('#theme')
    const palette = await page.locator('#api-switch option:not(:checked)').evaluateAll(options => {
      const header = getComputedStyle(document.querySelector('header'))
      return options.map(option => {
        const style = getComputedStyle(option)
        return style.backgroundColor === header.backgroundColor &&
          style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.color === header.color
      })
    })
    assert.ok(palette.length && palette.every(Boolean), 'API options follow the header theme')
  }
  // The test server only maps the site root to index.html.
  const label = new URL('./label/',previewURL)
  const serveIndex = route => route.continue({url:new URL('index.html',label).href})
  await page.route(label.href,serveIndex)
  await page.selectOption('#api-switch', {label:'Label API'}, {timeout:5000})
  await page.waitForSelector('.guide h1', {timeout:5000})
  await page.locator('#links details summary').first().click()
  assert.ok(await page.locator('#links details[open] .method').first().isVisible())
  await page.locator('header nav a[href="#tutorials"]').click()
  await page.waitForSelector('.directory a')
  assert.equal(await page.locator('.directory a').count(),6)
  await page.locator('header nav a[href="#intro"]').click()
  await page.waitForSelector('.guide h1')
  const inlineLink = page.locator('.guide li a').first()
  assert.equal(await inlineLink.evaluate(link => getComputedStyle(link).display), 'inline')
  assert.equal(new URL(page.url()).pathname, new URL('./label/',previewURL).pathname)
  const links = await page.locator('#links a[href^="#"]:not([href="#tutorials"])').evaluateAll(nodes => nodes.map(n => n.hash))
  assert.equal(links.length,10)
  for (const hash of links) {
    await page.goto(new URL(hash,page.url()).href)
    if (hash.startsWith('#doc/')) {
      await page.waitForSelector(`.guide[data-guide="${hash.slice(5)}"]`,{timeout:3000})
      if (hash.endsWith('What-is-the-Label-API')) {
        assert.deepEqual(await page.locator('.label-flow').evaluateAll(figures =>
          figures.map(figure => figure.querySelectorAll('li:not(.flow-note)').length)),[4,4])
      }
      if (hash.endsWith('Implement-authentication')) assert.equal(await page.locator('.guide pre').count(),4)
      if (hash.endsWith('Label-request')) assert.equal(await page.locator('.guide pre').count(),3)
      assert.ok(await page.locator('.guide').count(),hash)
      if (hash.endsWith('Status-description')) assert.equal(await page.locator('.guide tbody tr').count(),17)
    } else {
      await page.waitForFunction(path => document.querySelector('.address')?.innerText.endsWith(path),hash.slice(5),{timeout:3000})
      const http = await page.locator('.http').innerText({timeout:3000})
      assert.match(http,hash.includes('/tracking/') ? /^POST https:\/\/tms\.shippingbo\.com\/tracking\/.*\nX-API-ACCESS-TOKEN:/ : /^POST https:\/\/your-label-api\.com\/.*\nAuthorization: X-Shippingbo-Hmac-SHA256/)
      assert.ok(await page.locator('.endpoint table').count())
    }
  }
  await page.setViewportSize({width:375,height:780})
  await page.keyboard.press('Control+k')
  await page.fill('#filter','tracking',{timeout:3000})
  await page.locator('#links a[href*="/tracking/"]').click({timeout:3000})
  await page.waitForSelector('.endpoint .address',{timeout:3000})
  assert.ok(page.url().includes('#post/tracking/'))
  assert.equal(await page.locator('#sidebar').isVisible(),false)
  await page.click('#menu')
  await page.mouse.click(360,270)
  assert.equal(await page.locator('#sidebar').isVisible(),false)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true)
  await page.unroute(label.href,serveIndex)
  await page.setViewportSize(size)
  await checkAdditionalApis(page,previewURL)
  await page.selectOption('#api-switch',{label:'OMS/WMS API'})
  await page.waitForURL(new URL('./',previewURL).href,{timeout:3000})
  await page.goto(previewURL)
  console.log('Label API OK · 4 operations · 6 guides')
}

async function checkAdditionalApis(page,previewURL) {
  const size = page.viewportSize()
  for (const [slug,operations,guides,server,auth] of [
    ['tms',5,3,'https://tms.shippingbo.com','X-API-ACCESS-TOKEN'],
    ['marketplace',5,2,'https://your_hostname_prod/api/v0','Authorization: Basic'],
    ['label-provider',8,1,'https://app.shippingbo.com','X-API-APP-ID']
  ]) {
    const url = new URL('./'+slug+'/',previewURL)
    const serve = route => route.continue({url:new URL('index.html',url).href})
    await page.route(url.href,serve)
    assert.equal(await page.locator('#api-switch option[value$="/label-provider/"]').count(),0)
    if (slug === 'label-provider') await page.goto(url.href)
    else await page.selectOption('#api-switch',url.href,{timeout:4000})
    await page.waitForURL(url.href,{timeout:4000})
    await page.waitForSelector('.guide h1',{timeout:4000})
    const links = await page.locator('#links a[href^="#"]:not([href="#tutorials"])').evaluateAll(nodes => nodes.map(n => n.hash))
    assert.equal(links.filter(hash => hash.startsWith('#doc/')).length,guides)
    assert.equal(new Set(links).size,operations+guides)
    for (const [lang,width] of [['fr',1280],['en',375]]) {
      await page.setViewportSize({width,height:800})
      await page.locator('#languages').getByText(lang.toUpperCase()).click({timeout:3000})
      for (const hash of links) {
        await page.goto(new URL(hash,url).href)
        if (hash.startsWith('#doc/')) {
          await page.waitForSelector('.guide[data-guide="'+hash.slice(5)+'"]',{timeout:4000})
          if (hash === '#doc/What-is-a-Shippingbo-connector') {
            assert.equal(await page.locator('.guide ul li').count(),7)
            assert.deepEqual(await page.locator('.connector-flow').evaluateAll(figures =>
              figures.map(figure => figure.querySelectorAll('li:not(.flow-note)').length)),[6,7])
            assert.equal(await page.locator('.guide a[href*="postman.com"]').count(),1)
          }
          if (hash === '#doc/test-implementation') {
            assert.equal(await page.locator('.guide pre').count(),6)
            assert.match(await page.locator('.guide').innerText(),/SMS.*webhooks/)
          }
          if (hash === '#doc/Errors-code') assert.equal(await page.locator('.guide tbody tr').count(),11)
        } else {
          const address = hash.slice(1,hash.indexOf('/')).toUpperCase()+' '+server+hash.slice(hash.indexOf('/'))
          await page.waitForFunction(value => document.querySelector('.address')?.innerText === value,address,{timeout:4000})
          const http = await page.locator('.http').innerText({timeout:3000})
          assert.ok(http.startsWith(address) && http.includes(auth),hash)
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),slug+hash)
      }
    }
    await page.setViewportSize(size)
    await page.getByText('FR',{exact:true}).first().click({timeout:3000})
    await page.unroute(url.href,serve)
    console.log(slug,operations,'operations',guides,'guides OK')
  }
}
