import { endpointView } from '../components/endpoint.js'
import { escape as esc, markdown } from '../components/ui.js'

const $ = selector => document.querySelector(selector)
const main = $('main')
const filter = $('#filter')
const guides = [
  ['What-is-the-Label-API', 'Découvrir la Label API', 'What is the Label API?'],
  ['Application-setup', 'Configurer l’application', 'Application setup'],
  ['Accept-connections', 'Connecter un client', 'Accepting connections'],
  ['Implement-authentication', 'Vérifier la signature', 'Request authentication'],
  ['Label-request', 'Traiter une demande', 'Label request'],
  ['Status-description', 'Statuts de suivi', 'Tracking statuses']
]
const titles = {
  'Generate labels for packages in a shipment.': 'Générez une étiquette pour chaque colis de l’expédition.',
  'Generates a shipment request for packages waiting to be shipped.': 'Créez une demande pour les colis en attente d’expédition.',
  'Update tracking information for parcels shipped with SBO Label API.': 'Mettez à jour le suivi des colis expédiés via la Label API.',
  'Generate labels': 'Générer des étiquettes',
  'Generate return labels': 'Générer des étiquettes de retour',
  'Generate shipment requests': 'Générer des demandes d’expédition',
  'Push tracking information': 'Transmettre le suivi'
}
let lang = localStorage.shippingboLanguage === 'en' ? 'en' : 'fr'
const t = (fr, en) => lang === 'fr' ? fr : en
const translate = text => t(Object.hasOwn(titles, text) ? titles[text] : text, text)
const returnDescription = `Vous pouvez traiter les retours avec la même implémentation que les [étiquettes aller](#post/generate-labels).

- Un même \`consignment_id\` peut apparaître à l’aller et au retour.
- La demande ne contient ni prix d’expédition, ni \`relay_ref\`, ni valeur unitaire ou taux de taxe des articles.
- Le tableau \`parcels_info\` contient un seul colis, sans \`tracking_id\`. Shippingbo ne gère pas le suivi des retours.
- Dans la réponse, \`tracking_url\` est facultatif et ignoré.`
const icon = name => {
  const paths = {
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
function navigation() {
  const query = filter.value.trim().toLowerCase()
  function link(id, title, caption = '', keywords = '') {
    if (![id,title,keywords].join(' ').toLowerCase().includes(query)) return ''
    return `<a href="#${esc(id)}" ${id === current() ? 'aria-current="page"' : ''}>${esc(title)}${caption}</a>`
  }
  $('#links').innerHTML = `<h3>Guides</h3>` +
    guides.map(([id,fr,en]) => link('doc/'+id,t(fr,en))).join('') +
    `<h3>API · ${routes.length}</h3>` +
    routes.map(({id,m,p,op}) => link(id,translate(op.summary || p),
      `<small><b>${esc(m.toUpperCase())}</b> ${esc(p)}</small>`,op.description)).join('') +
    '<a download="label-api.json" href="./api.json">OpenAPI · JSON ↓</a>'
}

function endpoint(route) {
  const {p,m,item,op} = route
  const server = (op.servers?.[0] ?? item.servers?.[0] ?? spec.servers[0]).url
  const tracking = p === '/tracking/{tracking_id}'
  const direction = tracking ? t('Transporteur → Shippingbo','Carrier → Shippingbo') :
    t('Shippingbo → Transporteur','Shippingbo → Carrier')
  const auth = tracking ? 'X-API-ACCESS-TOKEN: <access_token>\nX-API-APP-ID: <app_id>' :
    'Authorization: X-Shippingbo-Hmac-SHA256 <signature>'
  function request(_,method,body,oauth,mime) {
    const raw = [method.toUpperCase()+' '+server+p,auth,'Content-Type: '+mime,'',body].join('\n')
    return '<pre class="http"><code>'+esc(raw)+'</code></pre>'
  }
  const view = endpointView({t,translate,request,icon},route,state)
  main.innerHTML = `<article class="endpoint">
    <strong>${direction}</strong>
    <h1>${esc(translate(op.summary || p))}</h1>
    <code class="address">${esc(m.toUpperCase()+' '+server+p)}</code>
    ${markdown(p === '/generate-return-labels' ? t(returnDescription,op.description) : translate(op.description) || '')}
    <a href="#doc/${tracking ? 'Accept-connections' : 'Implement-authentication'}">${tracking ? 'OAuth' : 'HMAC-SHA256'}</a>
    ${p === '/generate-return-labels' ? '<blockquote>'+t('Le contrat fourni référence LabelRequest et LabelResponse pour les deux sens. Vérifiez les différences décrites ci-dessus.', 'The supplied contract references LabelRequest and LabelResponse for both directions. Check the differences above.')+'</blockquote>' : ''}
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
  filter.placeholder = t('Rechercher…','Search…')
  $('#search').innerHTML = icon('search')+'<span>'+filter.placeholder+'</span><kbd>Ctrl K</kbd>'
  $('#search').title = filter.placeholder
  navigation()
  const id = current()
  const route = routes.find(r => r.id === id)
  const guide = guides.find(([key]) => 'doc/'+key === id || (id === 'intro' && key === guides[0][0]))
  document.title = (route ? translate(route.op.summary) : guide ? t(guide[1],guide[2]) : 'API')+' · Label API · Shippingbo'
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
  main.innerHTML = id === 'api' ? '<article><h1>Label API</h1>'+$('#links').innerHTML+'</article>' :
    '<article><h1>404</h1><a href="#intro">Label API</a></article>'
}
function menu(open) {
  $('#sidebar').classList.toggle('visible',open)
  $('#menu').setAttribute('aria-expanded',String(open))
}
$('#menu').onclick = () => menu(!$('#sidebar').classList.contains('visible'))
$('#search').onclick = () => {menu(true);filter.focus()}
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
$('#links').onclick = () => menu(false)
window.onhashchange = () => {
  state = {blocks:new Map()}
  filter.value = ''
  menu(false)
  render()
  window.scrollTo(0,0)
}
render()
