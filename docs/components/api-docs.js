import { endpointView } from '../components/endpoint.js'
import { escape as esc, markdown } from '../components/ui.js'

const $ = selector => document.querySelector(selector)
const main = $('main')
const filter = $('#filter')
const config = await import(new URL('./config.js',document.baseURI))
const {name,slug,guides,titles} = config
let lang = localStorage.shippingboLanguage === 'en' ? 'en' : 'fr'
const t = (fr, en) => lang === 'fr' ? fr : en
const translate = text => t(Object.hasOwn(titles, text) ? titles[text] : text, text)
const icon = name => {
  const paths = {
    menu: 'M3 6h18M3 12h18M3 18h18',
    book: 'M12 5Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 1v15',
    layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    copy: 'M9 9h12v12H9zM6 15H3V3h12v3'
  }
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${paths[name] || 'M9 5l7 7-7 7'}"/></svg>`
}
const spec = await fetch('./api.json').then(r => r.json())
const routes = Object.entries(spec.paths).flatMap(([p,item]) =>
  Object.entries(item).filter(([m]) => /^(post|get|patch|put|delete|options|head|trace)$/.test(m))
    .map(([m,op]) => ({s:spec, p, m, item, op, id:m+p})))
let state = {blocks:new Map()}
function current() {
  try { return decodeURI(location.hash.slice(1)) || 'intro' }
  catch { return '404' }
}
const sections = () => [
  ['intro','Documentation'],
  ['api',t('Référence API','API Reference')],
  ['tutorials',t('Tutoriels','Tutorials')]
]
function navigation() {
  const id = current()
  const query = filter.value.trim().toLowerCase()
  const guideId = id === 'intro' ? 'doc/'+guides[0][0] : id
  const active = routes.some(route => route.id === id) ? 'api' :
    id === 'tutorials' || (id.startsWith('doc/') && id !== 'doc/'+guides[0][0]) ? 'tutorials' :
    id === 'api' ? 'api' : 'intro'
  $('header nav').innerHTML = sections().map(([key,title]) =>
    `<a href="#${key}" ${key === active ? 'class="current" aria-current="page"' : ''}>${title}</a>`).join('')
  function link(key,title,symbol,keywords='') {
    if (![key,title,keywords].join(' ').toLowerCase().includes(query)) return ''
    return `<a href="#${esc(key)}" ${key === guideId ? 'class="on" aria-current="page"' : ''}>${symbol}${esc(title)}</a>`
  }
  const docs = guides.map(([key,fr,en,aliases = '']) =>
    link('doc/'+key,t(fr,en),icon('book'),[fr,en,aliases].join(' ')))
  const groups = new Map()
  for (const route of routes) {
    const group = config.groups.find(([, ,paths]) => paths.includes(route.p))?.[0] || 'API'
    if (!groups.has(group)) groups.set(group,[])
    groups.get(group).push(route)
  }
  const reference = [...groups].map(([group,items]) => {
    const label = config.groups.find(([fr]) => fr === group)
    const title = label ? t(...label) : group
    const entries = items.map(({id:key,m,p,op}) => {
      const text = translate(op.summary || config.fallback?.[p] || p)
      if (![key,text,title,op.description].join(' ').toLowerCase().includes(query)) return ''
      return `<a href="#${esc(key)}" title="${esc(p)}" ${key === id ? 'class="on" aria-current="page"' : ''}><b class="method ${m}">${m.toUpperCase()}</b><span>${esc(text)}</span></a>`
    }).join('')
    const expanded = query || items.some(item => item.id === id) || id === 'api'
    return entries ? `<details class="api-group" ${expanded ? 'open' : ''}><summary>${icon('layers')}${esc(title)}${icon('chevron')}</summary>${entries}</details>` : ''
  }).join('')
  const [, [,api], [,tutorials]] = sections()
  const download = `<a download="${slug}-api.json" href="./api.json">${icon('download')}OpenAPI · JSON</a>`
  $('#links').innerHTML =
    (docs[0] ? '<h4>'+t('Bien démarrer','Getting started')+'</h4>'+docs[0] : '') +
    (!query ? '<h4>'+tutorials+'</h4>'+link('tutorials',t('Tous les tutoriels','All tutorials'),icon('book')) : '') +
    docs.slice(1).join('') +
    (reference ? '<h4>'+api+'</h4>'+reference : '') +
    (query ? '' : download)
  if (!$('#links').textContent) $('#links').textContent = t('Aucun résultat','No results')
}
function indexPage(id) {
  const tutorials = id === 'tutorials'
  const title = sections().find(([key]) => key === id)[1]
  const entries = tutorials ? guides.map(([key,fr,en]) => ['doc/'+key,icon('book'),t(fr,en)]) :
    routes.map(({id,m,p,op}) => [id,`<b class="method ${m}">${m.toUpperCase()}</b>`,translate(op.summary || config.fallback?.[p] || p),p])
  return `<article class="directory"><h1>${title}</h1><p>${esc(name)} · ${entries.length}</p>` +
    entries.map(([key,badge,title,path]) => `<a href="#${esc(key)}">${badge}<span>${esc(title)}${path ? '<code>'+esc(path)+'</code>' : ''}</span></a>`).join('')+'</article>'
}

function endpoint(route) {
  const {p,m,item,op} = route
  const server = (op.servers?.[0] ?? item.servers?.[0] ?? spec.servers[0]).url
  const {headers, direction, authGuide, authLabel, frenchDescription, note} =
    {...config, ...config.overrides?.[p]}
  function request(_,method,body,oauth,mime) {
    const raw = [method.toUpperCase()+' '+server+p,headers,...(body && !['get','head'].includes(m) ? ['Content-Type: '+mime,'',body] : [])].join('\n')
    return '<pre class="http"><code>'+esc(raw)+'</code></pre>'
  }
  const view = endpointView({t,translate,request,icon},route,state)
  main.innerHTML = `<article class="endpoint">
    <strong>${esc(t(...direction))}</strong>
    <h1>${esc(translate(op.summary || p))}</h1>
    <code class="address">${esc(m.toUpperCase()+' '+server+p)}</code>
    ${markdown(frenchDescription ? t(frenchDescription,op.description) : translate(op.description) || '')}
    <a href="#doc/${esc(authGuide)}">${esc(authLabel)}</a>
    ${note ? '<blockquote>'+esc(t(...note))+'</blockquote>' : ''}
    ${view.html}</article>`
  view.bind($('.endpoint'), render)
}

function theme(dark) {
  document.body.classList.toggle('dark',dark)
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon')
  $('#theme').title = dark ? t('Mode clair','Light mode') : t('Mode sombre','Dark mode')
}
async function render() {
  document.documentElement.lang = lang
  theme(localStorage.theme === 'dark')
  for (const btn of document.querySelectorAll('#languages button')) {
    btn.classList.toggle('active',btn.textContent.toLowerCase() === lang)
  }
  $('#menu').title = 'Menu'
  $('#menu').innerHTML = icon('menu')
  $('.mobile').innerHTML = '<a href="#api">'+icon('layers')+sections()[1][1]+'</a>'
  filter.placeholder = t('Rechercher…','Search…')
  $('#search').innerHTML = icon('search')+'<span>'+filter.placeholder+'</span><kbd>Ctrl K</kbd>'
  $('#search').title = filter.placeholder
  navigation()
  const id = current()
  const route = routes.find(r => r.id === id)
  const guide = guides.find(([key]) => 'doc/'+key === id || (id === 'intro' && key === guides[0][0]))
  document.title = (route ? translate(route.op.summary || config.fallback?.[route.p] || route.p) : guide ? t(guide[1],guide[2]) : 'API')+' · '+name+' · Shippingbo'
  if (route) return endpoint(route)
  if (guide) {
    const url = lang+'/'+guide[0]+'.html'
    const response = await fetch(url)
    const html = await response.text()
    if (current() !== id || !url.startsWith(lang+'/')) return
    if (response.ok && html.startsWith('<template>')) {
      main.innerHTML = '<article class="guide">'+html+'</article>'
      const template = $('.guide template')
      template.replaceWith(template.content)
      $('.guide').dataset.guide = guide[0]
      for (const pre of main.querySelectorAll('pre')) {
        const button = document.createElement('button')
        button.className = 'copy-snippet'
        button.textContent = t('Copier','Copy')
        button.onclick = async () => {
          try {
            await navigator.clipboard.writeText(pre.innerText)
            button.textContent = t('Copié','Copied')
          } catch {
            button.textContent = t('Copie impossible','Copy failed')
          }
        }
        pre.before(button)
      }
      return
    }
  }
  main.innerHTML = ['api','tutorials'].includes(id) ? indexPage(id) :
    '<article><h1>404</h1><a href="#intro">'+esc(name)+'</a></article>'
}
function menu(open) {
  if (!open && !filter.hidden) {
    filter.hidden = true
    filter.value = ''
    navigation()
  }
  $('#sidebar').classList.toggle('visible',open)
  $('#menu').setAttribute('aria-expanded',String(open))
}
$('#menu').onclick = () => menu(!$('#sidebar').classList.contains('visible'))
filter.hidden = true
const mobile = document.createElement('div')
mobile.className = 'mobile'
$('#sidebar').prepend(mobile)
mobile.onclick = () => menu(false)
document.addEventListener('pointerdown', event => {
  if ($('#sidebar').classList.contains('visible') &&
      !event.target.closest('#sidebar, #menu, #search')) menu(false)
})
$('#search').onclick = () => {
  menu(true)
  filter.hidden = false
  filter.focus()
  $('#sidebar').scrollTop = 0
}
filter.oninput = navigation
document.addEventListener('keydown',event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    $('#search').click()
  }
  if (event.key === 'Escape') menu(false)
})
$('#theme').onclick = () => {
  localStorage.theme = document.body.classList.contains('dark') ? 'light' : 'dark'
  theme(localStorage.theme === 'dark')
}
for (const button of document.querySelectorAll('#languages button')) {
  button.onclick = () => {
    localStorage.shippingboLanguage = lang = button.textContent.toLowerCase()
    render()
  }
}
$('#links').onclick = event => {
  if (event.target.closest('a')) menu(false)
}
window.onhashchange = () => {
  state = {blocks:new Map()}
  filter.value = ''
  menu(false)
  render()
  window.scrollTo(0,0)
}
render()
