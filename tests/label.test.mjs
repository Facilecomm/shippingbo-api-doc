import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'

for (const [slug,count,guides] of [['label',4,6],['tms',5,3],['marketplace',5,2],['label-provider',8,1]]) {
const directory = new URL('../docs/'+slug+'/',import.meta.url)
const read = file => readFileSync(new URL(file,directory),'utf8')
const spec = JSON.parse(read('api.json'))

const routes = Object.entries(spec.paths).flatMap(([path,item]) =>
  Object.keys(item).filter(m => /^(post|get|patch|put|delete|options|head|trace)$/.test(m)).map(m => '#'+m+path))
test(slug+' API references stay inside its own contract', () => {
  assert.equal(routes.length,count)
  JSON.stringify(spec,(key,value) => {
    if (key === '$ref') {
      assert.match(value,/^#\//)
      const target = value.slice(2).split('/').reduce((node,key) =>
        node?.[key.replaceAll('~1','/').replaceAll('~0','~')],spec)
      assert.ok(target,value)
    }
    return value
  })
})

test(slug+' guides are paired and have valid local links', () => {
  const names = lang => readdirSync(new URL(lang+'/',directory)).sort()
  assert.deepEqual(names('fr'),names('en'))
  assert.equal(names('fr').length,guides)
  const targets = new Set([...routes,
    ...names('fr').map(name => '#doc/'+name.replace('.html',''))])
  for (const lang of ['fr','en']) for (const file of names(lang)) {
    const html = read(lang+'/'+file)
    assert.doesNotMatch(html,/<script|javascript:|\.md"|stoplight-id/i)
    for (const [,hash] of html.matchAll(/href="(#[^"]+)"/g)) assert.ok(targets.has(decodeURI(hash)),hash)
  }
})
}
