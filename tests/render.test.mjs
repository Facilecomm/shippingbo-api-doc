import {endpointView} from '../docs/components/endpoint.js'
import {markdown} from '../docs/components/ui.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const read = file=>readFileSync(new URL('../docs/'+file,import.meta.url),'utf8')
const json = file=>JSON.parse(read(file))
const api=json('api.json')
const operations=spec=>Object.entries(spec.paths).flatMap(([path,item])=>
  Object.keys(item).filter(k=>/^(get|post|patch|put|delete|head|options|trace)$/.test(k)).map(m=>m+path))
const ids=[...operations(api),...operations(json('OAuth.json'))]
const guides=Object.keys(json('fr.json')).map(k=>'doc/'+k)
const pages=['intro','start','auth','limits','hooks','api','guides',...ids,...guides]

async function session(spec=api){
  const elements=new Map()
  const buttons=['fr','en'].map(lang=>({dataset:{lang},setAttribute(){}}))
  const select=selector=>{
    if(!elements.has(selector))elements.set(selector,{setAttribute(){},classList:{toggle(){},remove(){}},textContent:''})
    return elements.get(selector)
  }
  const document={querySelector:select,querySelectorAll:s=>s==='[data-lang]'?buttons:[],body:select('body'),documentElement:{}}
  const location={hash:'#intro'}, window={}
  let done
  const ready=new Promise(resolve=>{done=resolve})
  window.scrollTo=done
  const fetch=async path=>({ok:true,json:async()=>path==='api.json'?spec:json(path)})
  vm.runInNewContext(read('app.js').replace(/^import .*$/gm,''),{endpointView,markdown,document,window,location,localStorage:{},fetch},{timeout:5000})
  await ready
  return {
    select, buttons,
    show(id){location.hash='#'+id; window.onhashchange();return select('main').innerHTML}
  }
}
test('Toutes les pages dans chaque langue',async()=>{
  const {show,select,buttons}=await session()
  for(const button of buttons){
    await button.onclick()
    const links=new Set()
    for(const id of pages){
      const html=show(id)
      assert.match(html,/<h1>[^<]+<\/h1>/,id)
      assert(!html.includes('@@')&&!html.includes('class="sample"'),id)
      if(ids.includes(id))assert(html.includes('class="line"'),id)
      if(id==='api')assert.equal((html.match(/class="result"/g)||[]).length,ids.length)
      if(id==='limits')assert.equal((html.match(/<tbody>/g)||[]).length,2)
      if(guides.includes(id))assert(html.includes('class="neighbors"'),id)
      for(const [,target]of html.matchAll(/href="#([^"]+)"/g))links.add(target)
    }
    for(const target of links)assert(pages.includes(target),'Lien absent '+target)
    const nav=select('aside').innerHTML
    for(const id of ids)assert.equal(nav.split('href="#'+id+'"').length,2,id)
  }
})
test('Ajout, modification et suppression de routes sans changer le site',async()=>{
  const copy=structuredClone(api)
  copy.components.schemas['test/model']={
    type:'object',required:['code'],properties:{code:{type:'string',example:'widget'},label:{type:'string'}}
  }
  const schema={$ref:'#/components/schemas/test~1model'}
  copy.paths['/integration_test']={
    parameters:[{name:'limit',in:'query',schema:{type:'integer'},description:'Path default'}],
    put:{
      summary:'Test <widget>',
      parameters:[
        {name:'limit',in:'query',required:true,schema:{type:'integer'},example:3},
        {name:'locale',in:'query',schema:{type:'string'}}
      ],
      requestBody:{required:true,content:{
        'application/json':{schema},
        'text/plain':{schema:{type:'string'},example:'widget in plain text'}
      }},
      responses:{201:{description:'Created widget',content:{'application/json':{schema}}}}
    }
  }
  copy.paths['/orders'].get.summary='Updated summary'
  copy.paths['/temporary']={post:{summary:'Temporary',responses:{200:{description:'OK'}}}}
  const prior=await session(copy)
  assert(prior.select('aside').innerHTML.includes('href="#post/temporary"'))
  delete copy.paths['/temporary']
  const {show,select}=await session(copy)
  const html=show('put/integration_test')
  assert.match(html,/Test &lt;widget&gt;/)
  assert.match(html,/Autres ressources/)
  assert.match(html,/class="chip required">Obligatoire/)
  assert.match(html,/class="chip ">Optionnel/)
  assert.match(html,/integration_test\?limit=3/)
  assert.match(html,/text\/plain/)
  assert.match(html,/201 · Created widget/)
  assert.match(html,/<code>code<\/code>/)
  assert(!html.includes('Path default'))
  assert.match(show('get/orders'),/Updated summary/)
  assert(!select('aside').innerHTML.includes('href="#post/temporary"'))
  assert(show('api').includes(operations(copy).length+' opérations Shippingbo'))
})
