import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import SwaggerParser from '@apidevtools/swagger-parser'
const root=fileURLToPath(new URL('../docs/', import.meta.url))
const read=file=>readFileSync(root+file,'utf8')
const json=file=>JSON.parse(read(file))
const methods=new Set(['get','post','put','delete','patch','head','options','trace'])
const metadata=new Set(['parameters','description','summary','servers','$ref'])
const routes=new Set()
const baseline=new Set(json('../tests/known-issues.json'))
const strictBaseline=json('../tests/known-schema-issues.json')
const issues=new Set()
function audit(issue){
 assert(baseline.has(issue),'Nouvelle anomalie : '+issue)
 issues.add(issue)
 console.warn('::warning::'+issue)
}
async function validateSchema(file,spec){
 const expected = new Set()
 for(const [path,kind,values] of strictBaseline[file]){
  for(const [keyword,params] of {
   duplicate: [['uniqueItems',{i:values?.[0] ?? 1,j:values?.[1] ?? 0}]],
   unnamed: [['required',{missingProperty:'name'}],['required',{missingProperty:'$ref'}],['oneOf',{passingSchemas:null}]],
   response: [['additionalProperties',{additionalProperty:''}]],
   component: [['pattern',{pattern:'^[a-zA-Z0-9._-]+$',propertyName:values}],['propertyNames',{propertyName:values}]]
  }[kind])expected.add(JSON.stringify([path,keyword,params]))
 }
 let details=[]
 const options={resolve:{external:false}}
 try{
  await SwaggerParser.validate(structuredClone(spec),options)
 }catch(error){
  if(!Array.isArray(error.details))throw error
  details=error.details
 }
 const additional=new Set()
 for(const {instancePath:path,keyword,params,propertyName,message} of details){
  const [,encodedPath,method]=path.split('/').slice(1)
  const route=encodedPath?.replaceAll('~1','/').replaceAll('~0','~')
  if(keyword==='minProperties'&&params.limit===1&&path.endsWith('/responses')&&issues.has('Réponses manquantes '+method+route))continue
  if(keyword==='additionalProperties'&&path.startsWith('/paths/')&&!method&&issues.has('Méthode inconnue '+params.additionalProperty+route))continue
  const signature=JSON.stringify([path,keyword,propertyName?{...params,propertyName}:params])
  assert(expected.delete(signature),file+' : nouvelle erreur OpenAPI '+path+' '+message+' '+JSON.stringify(params))
  additional.add(path)
 }
 assert.equal(expected.size,0,file+' : retirez les diagnostics résolus de tests/known-schema-issues.json')
 for(const path of additional)console.warn('::warning::Validation OpenAPI stricte '+file+' '+path)
 // Schema failures above prevent Swagger Parser from running its additional semantic checks.
 await SwaggerParser.validate(structuredClone(spec),{...options,validate:{schema:false,spec:true}})
 return additional.size
}
function refs(node,spec){
 if(!node||typeof node!=='object')return
 if(typeof node.$ref==='string'){
  assert(node.$ref.startsWith('#/'),'Référence externe à intégrer : '+node.$ref)
  let target=spec
  for(const key of node.$ref.slice(2).split('/').map(k=>decodeURIComponent(k).replaceAll('~1','/').replaceAll('~0','~'))){
   assert(target&&Object.hasOwn(target,key),'Référence absente : '+node.$ref)
   target=target[key]
  }
 }
 for(const v of Object.values(node))refs(v,spec)
}
let strictIssues=0
for(const file of ['api.json','OAuth.json']){
 const spec=json(file)
 assert.match(spec.openapi,/^3\./)
 assert(spec.info.title&&spec.info.version&&spec.paths)
 refs(spec,spec)
 const before=routes.size
 const templates=new Set()
 for(const [path,item] of Object.entries(spec.paths)){
  if(path.startsWith('x-'))continue
  assert(/^\/[^\s<>"'#]*$/.test(path),path)
  const template=path.replace(/\{[^{}\/]+\}/g,'{}')
  if(/[{}]/.test(path.replace(/\{[^{}\/]+\}/g,'')))audit('Accolade déséquilibrée '+path)
  assert(!templates.has(template),'Chemin OpenAPI équivalent en double : '+path)
  templates.add(template)
  for(const [method,op] of Object.entries(item)){
   if(metadata.has(method)||method.startsWith('x-'))continue
   const id=method+path
   if(!methods.has(method)){audit('Méthode inconnue '+id);continue}
   assert(!routes.has(id),'Opération en double : '+id)
   routes.add(id)
   assert(op&&typeof op==='object'&&!Array.isArray(op),id)
   if(!Object.keys(op.responses||{}).length)audit('Réponses manquantes '+id)
  }
 }
 assert(routes.size>before,file)
 strictIssues+=await validateSchema(file,spec)
 console.log(file,routes.size-before,'opérations')
}
assert.deepEqual(issues,baseline,'Retirez les anomalies résolues de tests/known-issues.json')
const fr=json('fr.json'),en=json('guides.json')
assert.deepEqual(Object.keys(fr).sort(),Object.keys(en).sort())
json('api-fr.json')
for(const guides of [fr,en])for(const [key,[title,body,,samples]]of Object.entries(guides)){
 assert(title&&body,key)
 for(const [,id]of body.matchAll(/href="#([^"]+)"/g))assert(routes.has(id)||id.startsWith('doc/')&&guides[id.slice(4)]||['api','guides','auth','limits','hooks','start','intro'].includes(id),key+' → '+id)
 for(const [,n]of body.matchAll(/@@(\d+)@@/g))assert(samples[n],key)
 for(const [,src]of body.matchAll(/src="([^"]+)"/g))assert(existsSync(root+decodeURIComponent(src)),src)
}
const origin = 'https://developer.shippingbo.com/'
const sitemap = read('sitemap.xml')
assert.ok(read('robots.txt').includes('Sitemap: '+origin+'sitemap.xml'))
for (const path of ['', 'label/', 'tms/', 'marketplace/']) {
  const page = read(path+'index.html')
  assert.ok(sitemap.includes('<loc>'+origin+path+'</loc>'))
  assert.ok(page.includes('rel="canonical" href="'+origin+path+'"'))
  for (const [,file] of page.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    assert.ok(existsSync(root+path+file) || file === origin+path, file)
  }
}
for (const [,url] of read('llms.txt').matchAll(/\]\((https:[^)]+)\)/g)) {
  assert.ok(url.startsWith(origin) && existsSync(root+url.slice(origin.length)), url)
}
console.log(Object.keys(fr).length,'guides bilingues.',issues.size,'anomalies historiques et',strictIssues,'emplacements supplémentaires signalés par la validation stricte.')
