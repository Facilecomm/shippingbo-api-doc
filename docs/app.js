const buttons=[...document.querySelectorAll('[data-lang]')]
const language=localStorage.shippingboLanguage==='en'?'en':'fr'
const files=new Map()
function readJSON(name){
 if(!files.has(name))files.set(name,fetch(name+'.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(name);return r.json()}).catch(e=>{files.delete(name);throw e}))
 return files.get(name)
}
let version=0
async function switchTo(lang,keep=false){
 const v=++version,en=lang==='en'
 const label=(fr,english)=>en?english:fr
 const open=[...document.querySelectorAll('aside details')].map(n=>n.open)
 const top=document.querySelector('aside').scrollTop
 const docTop=window.scrollY
 const fields=[...document.querySelectorAll('main details')].map(n=>n.open)
 const tabs=[...document.querySelectorAll('.bar .active')].map(n=>n.dataset.tab)
 const path=location.hash
 let data
 try{data=await Promise.all(['api','OAuth',en?'guides':'fr','api-fr'].map(readJSON))}
 catch(e){
  if(v!==version)return
  const main=document.querySelector('main')
  main.textContent=label('Chargement impossible. ','Unable to load the page. ')
  const retry=document.createElement('button')
  retry.className='action';retry.textContent=label('Réessayer','Retry')
  retry.onclick=()=>switchTo(lang);main.append(retry);return
 }
 if(v!==version)return
 localStorage.shippingboLanguage=lang
 document.documentElement.lang=lang
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)))
 document.querySelector('#languages').setAttribute('aria-label',label('Langue','Language'))
 document.querySelector('nav a[href="#api"]').textContent=label('Référence API','API reference')
 document.querySelector('input').placeholder=label('Rechercher une route, un guide…','Search endpoints and guides…')
 for(let [selector,txt] of [['#search',label('Rechercher','Search')],['input',label('Rechercher','Search')],['#theme',label('Changer de thème','Toggle theme')],['#close',label('Fermer','Close')]])document.querySelector(selector).setAttribute('aria-label',txt)
 mount(en,data)
 if(keep&&path===location.hash){
  document.querySelectorAll('aside details').forEach((el,i)=>el.open=open[i]||el.open)
  document.querySelector('aside').scrollTop=top
  document.querySelectorAll('main details').forEach((el,i)=>el.open=!!fields[i])
  document.querySelectorAll('.bar').forEach((el,i)=>{if(Number(tabs[i]))el.querySelectorAll('[data-tab]')[tabs[i]]?.click()})
  window.scrollTo(0,docTop)
 }
}
buttons.forEach(b=>b.onclick=()=>switchTo(b.dataset.lang,true))
switchTo(language)
function mount(en,[s,o,g,translations]){
const localize=t=>!en&&Object.hasOwn(translations,t)?translations[t]:t
const $=s=>document.querySelector(s),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),entries=Object.entries
const paths={
book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
rocket:'M8 16C10 8 15 3 22 2Q21 13 8 16L5 12L2 12L5 8L12 8M8 16L12 19L12 22L16 19L16 12M6 17L3 21L7 20M17 8a1 1 0 1 1-2 0a1 1 0 1 1 2 0',
key:'M14 14A6 6 0 1 0 10 10L2 18V22H6V19H9V16Z M17 7h.1',
speed:'M3 19A10 10 0 1 1 21 19ZM12 15L17 9M6 12h1M12 7v1',
hook:'M9 10A4 4 0 1 1 16 7M12 7L6 17M10 18A4 4 0 1 1 5 13M7 17H18M15 14A4 4 0 1 1 16 21M18 17L13 8',
code:'M7 6L1 12L7 18M17 6L23 12L17 18M14 3L10 21',
orders:'M8 5H5V22H19V5H16M8 3H16V7H8ZM9 12H15M9 16H13',
box:'M12 2L22 7V17L12 22L2 17V7ZM2 7L12 12L22 7M12 12V22M7 5L17 10',
stock:'M2 7L12 2L22 7V21H2ZM6 21V10H18V21M6 14H18M6 17H18',
truck:'M2 17V5H15V17H8M15 9H19L22 13V17H20M8 18A2 2 0 1 1 4 18A2 2 0 1 1 8 18M20 18A2 2 0 1 1 16 18A2 2 0 1 1 20 18',
back:'M9 4L3 10L9 16M3 10H15A5 5 0 0 1 15 20H12',
people:'M15 8A4 4 0 1 1 7 8A4 4 0 1 1 15 8M3 21Q3 14 11 14T19 21',
grid:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
search:'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22',
moon:'M21 14A9 9 0 0 1 10 3A9.2 9.2 0 1 0 21 14Z',sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V3M12 21V23M1 12H3M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4',
chev:'M9 5L16 12L9 19',copy:'M9 9H21V22H9ZM15 6V2H3V15H6',menu:'M3 5H21M3 12H21M3 19H21',down:'M12 2V16M6 10L12 16L18 10M3 17V21H21V17'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const groups=[[(en?'Orders':'Commandes'),'orders',/^\/(order|client_order|pre_order)/],[(en?'Products':'Produits'),'box',/^\/(product(?!_stock)|kit|pack_component|dangerous)/],[(en?'Inventory':'Stocks'),'stock',/stock_variation|^\/(slot|warehouse)/],[(en?'Shipments':'Expéditions'),'truck',/^\/(ship|carrier|address_label|package|preparation|logistician)/],[(en?'Returns':'Retours'),'back',/^\/return/],[(en?'Suppliers':'Fournisseurs'),'people',/^\/suppl/],[(en?'Addresses':'Adresses'),'book',/^\/addresses/],['Webhooks','hook',/^\/update_hooks/],['OAuth 2.0','key',/^\/oauth/],[(en?'Other resources':'Autres ressources'),'grid',/.*/]]
const first=[['intro','Introduction','book'],['start',(en?'Quickstart':'Démarrage rapide'),'rocket'],['auth',(en?'Authentication':'Authentification'),'key'],['limits',(en?'Rate limits and pagination':'Limites et pagination'),'speed'],['hooks',(en?'Webhook basics':'Principes des webhooks'),'hook']]
const ops=Object.create(null),pages=[],docs=Object.create(null),codes=[]
const verb=m=>'<b class="method '+m+'">'+m.toUpperCase()+'</b>'
const link=(id,t,i)=>'<a href="#'+esc(id)+'">'+(i?icon(i):'')+t+'</a>'
const tracks=[
 ['rocket','Application et accès','Application and access','Créez une application, autorisez un compte et préparez sa mise en ligne.','Create an app, authorize an account and prepare for launch.','Introduction create-application authentication-oauth throttling public-use'],
 ['orders','Commandes et envois','Orders and shipping','Connectez votre boutique, importez les commandes et suivez leur expédition.','Connect your store, import orders and track shipments.','connect-order-source Connect-order-source search-order split-order join-invoice manage-shipment'],
 ['box','Produits et stocks','Products and stock','Synchronisez le catalogue et distinguez le stock disponible du stock physique.','Sync your catalog and distinguish available inventory from physical stock.','Products product-sync Stocks stock-sync physical-stock-sync'],
 ['hook','Webhooks','Webhook notifications','Configurez les notifications, vérifiez leur origine et gérez les relances.','Configure notifications, verify their origin and handle retries.','Webhooks webhook-by-api intercept-tracking-info retry-policy'],
 ['back','Retours clients','Returns','Suivez le retour du produit, de la demande à la remise en stock.','Follow a return from the initial request through restocking.','Return-Orders create-return-order'],
 ['grid','ERP et flux B2B','ERP and B2B','Reliez les commandes B2B, les réceptions, la fabrication et la facturation à votre ERP.','Connect B2B orders, receipts, production and invoicing to your ERP.','Overview erp B2B-Customer-Orders Incoming-goods Supply-capsule Manufacturing-Orders Invoicing-and-Accountability'],
 ['stock','WMS externe','External WMS','Transmettez les commandes à votre entrepôt et synchronisez les mouvements de marchandises.','Send orders to the warehouse and synchronize stock movements.','introduction orders products stocks shipments supply_capsules']
].map(([i,fr,eng,desc,description,keys])=>({i,name:en?eng:fr,desc:en?description:desc,keys:keys.split(' ')}))
const guideName=en?'Tutorials':'Tutoriels'
const guideLink=k=>link('doc/'+k,esc(docs[k][0]))
// The first path segment identifies a resource, even for nested actions.
const priority={
 orders:['orders','order_items','order_item_product_mappings','order_documents','order_events','order_tags','order_dispatches','pre_order_reservations','client_order_sources','client_order_origins'],
 box:['products','kit_components','pack_components','product_barcodes','product_additional_fields','product_logistic_units','product_splitting_configs','product_instructions_files','dangerous_goods_product_informations'],
 stock:['stock_variations','product_stock_variations','warehouse_slots','slot_contents','slot_stock_variations','warehouses_transfers'],
 truck:['shipments','shipment_pallets','shipping_methods','carriers','packages','package_picture_configs','preparation_runs','address_labels','address_label_configs','address_label_summaries','logistician_service_configs'],
 back:['return_orders','return_order_expected_items'],
 people:['suppliers','supplier_products','supplier_stock_types','supplier_product_stock_types','supply_capsules','supply_capsule_items','supply_capsule_comments','supply_capsule_documents'],
 grid:['users','resellers','reseller_products','mapping_rules','uploads','uploaded_files','background_jobs']
}
function operationOrder(a,b){
 const method=['get','post','put','patch','delete','head','options','trace']
 const action=o=>o.p.split('/').slice(2).some(segment=>!segment.startsWith('{'))
 return action(a)-action(b)||method.indexOf(a.m)-method.indexOf(b.m)||a.p.split('/').length-b.p.split('/').length||a.p.localeCompare(b.p,'en')
}
function groupResources([name,i]){
 const byPath=new Map()
 for(const op of Object.values(ops)){
  if(op.group!==name)continue
  const path=op.p.split('/')[1]
  if(!byPath.has(path))byPath.set(path,[])
  byPath.get(path).push(op)
 }
 const order=priority[i]||[]
 const rank=key=>order.includes(key)?order.indexOf(key):order.length
 const resources=[...byPath].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b,'en'))
   .map(([path,items])=>({path,items:items.sort(operationOrder)}))
 return {name,i,resources}
}
const resourceLabels={
 address_label_summaries:["Récapitulatif des étiquettes", "Shipping label summaries"],
 address_labels:["Étiquettes d’expédition", "Shipping labels"],
 address_label_configs:["Configuration des étiquettes", "Label settings"],
 addresses:["Gestion des adresses", "Address management"],
 background_jobs:["Fichiers des traitements en arrière-plan", "Background job files"],
 carriers:["Liste des transporteurs", "Carrier directory"],
 client_order_origins:["Origines des commandes", "Order origins"],
 client_order_sources:["Sources de commandes", "Order sources"],
 dangerous_goods_product_informations:["Gestion des matières dangereuses", "Dangerous goods management"],
 kit_components:["Composition des kits", "Kit components"],
 logistician_service_configs:["Choix du service de transport", "Shipping service selection"],
 mapping_rules:["Règles de correspondance", "Mapping rules"],
 order_dispatches:["Répartition des commandes", "Order dispatch"],
 order_documents:["Documents de commande", "Order documents"],
 order_events:["Historique des événements", "Order events"],
 order_item_product_mappings:["Association des lignes de commande aux produits", "Matching order lines to products"],
 orders:["Gestion des commandes", "Order management"],
 order_tags:["Tags de commande", "Order tags"],
 pack_components:["Composition des packs", "Pack components"],
 packages:["Gestion des colis", "Parcel management"],
 package_picture_configs:["Configuration des photos de colis", "Parcel photo settings"],
 pre_order_reservations:["Réservations de précommandes", "Preorder reservations"],
 preparation_runs:["Vagues de préparation", "Picking waves"],
 product_additional_fields:["Champs personnalisés des produits", "Custom product fields"],
 product_barcodes:["Gestion des codes-barres", "Barcode management"],
 product_instructions_files:["Fichiers d’instructions produit", "Product instruction files"],
 product_logistic_units:["Unités logistiques des produits", "Product logistics units"],
 product_splitting_configs:["Règles de fractionnement des produits", "Product splitting rules"],
 product_stock_variations:["Mouvements de stock par produit", "Stock movements by product"],
 product_stocks:["Niveaux de stock par produit", "Stock levels by product"],
 products:["Gestion du catalogue produits", "Product catalog management"],
 resellers:["Gestion des revendeurs", "Reseller management"],
 reseller_products:["Catalogue des revendeurs", "Reseller catalog"],
 return_order_expected_items:["Articles attendus en retour", "Expected return items"],
 return_orders:["Gestion des retours clients", "Customer returns"],
 shipments:["Création des expéditions", "Shipment creation"],
 shipment_pallets:["Palettes d’expédition", "Shipment pallets"],
 shipping_methods:["Modes de livraison", "Shipping methods"],
 slot_contents:["Contenu des emplacements", "Storage location contents"],
 slot_stock_variations:["Mouvements de stock par emplacement", "Stock movements by location"],
 stock_variations:["Ajustements de stock", "Stock adjustments"],
 supplier_products:["Catalogue des fournisseurs", "Supplier catalog"],
 supplier_product_stock_types:["Types de stock par produit fournisseur", "Stock types by supplier product"],
 supplier_stock_types:["Types de stock des fournisseurs", "Supplier stock types"],
 suppliers:["Gestion des fournisseurs", "Supplier management"],
 supply_capsules:["Gestion des approvisionnements", "Inbound supply management"],
 supply_capsule_comments:["Commentaires sur les approvisionnements", "Inbound supply comments"],
 supply_capsule_documents:["Documents d’approvisionnement", "Inbound supply documents"],
 supply_capsule_items:["Articles à réceptionner", "Expected inbound items"],
 update_hooks:["Gestion des webhooks", "Webhook management"],
 uploads:["Suivi des envois de fichiers", "File upload tracking"],
 uploaded_files:["Gestion des fichiers importés", "Uploaded files"],
 users:["Comptes utilisateurs", "User accounts"],
 warehouse_slots:["Emplacements de stockage", "Warehouse locations"],
 warehouses_transfers:["Transferts entre entrepôts", "Warehouse transfers"],
 oauth:["Gestion des jetons d’accès", "Access token management"]
}
function resourceTitle({path,items},tag){
 const title=resourceLabels[path]?.[en?1:0]||path.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())
 const label=en?(items.length===1?'operation':'operations'):(items.length===1?'opération':'opérations')
 return '<'+tag+' class="resource-title" title="/'+esc(path)+'"><strong>'+esc(title)+'</strong><span aria-label="'+items.length+' '+label+'">'+items.length+'</span></'+tag+'>'
}
function sidebar(){
 const tutorials=tracks.map(t=>'<details class="track"><summary>'+icon(t.i)+t.name+icon('chev')+'</summary>'+t.keys.map(guideLink).join('')+'</details>').join('')
 const apiNav=catalog.map(({name,i,resources})=>{
  const items=resources.map(resource=>resourceTitle(resource,'h5')+resource.items.map(o=>{
   const title=esc(o.title).replace(/([a-z0-9])(?=[A-Z])/g,'$1<wbr>')
   return link(o.id,verb(o.m)+'<span>'+title+'</span>')
  }).join('')).join('')
  return '<details class="api-group"><summary>'+icon(i)+name+icon('chev')+'</summary>'+items+'</details>'
 }).join('')
 $('aside').innerHTML='<div class="mobile">'+link('api',en?'API reference':'Référence API','code')+'</div><h4>'+(en?'Getting started':'Bien démarrer')+'</h4>'+first.map(a=>link(...a)).join('')+'<h4>'+guideName+'</h4>'+link('guides',en?'All tutorials':'Tous les tutoriels','book')+tutorials+'<h4>'+(en?'API reference':'Référence API')+'</h4>'+apiNav+'<h4>'+(en?'Resources':'Ressources')+'</h4><a href="api.json" download>'+icon('down')+'OpenAPI</a>'
}
function guideIndex(){
 return '<h1>'+guideName+'</h1><p>'+(en?'Choose a workflow or open a specific step.':'Choisissez un parcours ou ouvrez directement l’étape qui vous intéresse.')+'</p><div class="tracks">'+tracks.map(t=>'<div class="trackcard"><h2>'+icon(t.i)+t.name+'</h2><p>'+t.desc+'</p><ol>'+t.keys.map(k=>'<li>'+guideLink(k)+'</li>').join('')+'</ol></div>').join('')+'</div>'
}
function tutorial(k){
 const [title,raw,,snippets,headings]=docs[k], t=tracks.find(t=>t.keys.includes(k)), n=t.keys.indexOf(k)
 const outline=headings.length?'<details class="outline"><summary>'+icon('book')+(en?'On this page':'Sur cette page')+icon('chev')+'</summary>'+headings.map((label,j)=>'<button data-part="'+j+'">'+esc(label)+'</button>').join('')+'</details>':''
 const body=content(k)
 const neighbor=(key,label)=>key?'<a href="#doc/'+key+'"><small>'+label+'</small>'+esc(docs[key][0])+'</a>':'<a href="#guides"><small>'+guideName+'</small>'+(en?'All workflows':'Tous les parcours')+'</a>'
 return '<div class="guideHead"><a class="crumb" href="#guides">'+guideName+' / '+t.name+'</a><span class="pill">'+(en?'Step ':'Étape ')+(n+1)+' / '+t.keys.length+'</span></div><h1>'+esc(title)+'</h1>'+outline+'<div class="prose">'+body+'</div><footer class="neighbors">'+neighbor(t.keys[n-1],en?'Previous step':'Étape précédente')+neighbor(t.keys[n+1],en?'Next step':'Étape suivante')+'</footer>'
}
function ref(s,value){
 const seen=new Set()
 while(value?.$ref?.startsWith('#/')&&!seen.has(value.$ref)){
  seen.add(value.$ref)
  const resolved=decodeURIComponent(value.$ref.slice(2)).split('/')
    .map(key=>key.replaceAll('~1','/').replaceAll('~0','~'))
    .reduce((node,key)=>node&&Object.hasOwn(node,key)?node[key]:undefined,s)
  if(!resolved)break
  value=resolved
 }
 return value
}
function code(samples){
 let n=codes.push(samples)-1
 return '<div class="code" data-n="'+n+'"><div class="bar">'+Object.keys(samples).map((l,i)=>'<button data-tab="'+i+'" class="'+(i?'':'active')+'">'+esc(en?l:l.replace(/^Example/, "Exemple"))+'</button>').join('')+(en?'<button aria-label="Copy" data-copy>':'<button aria-label="Copier" data-copy>')+icon('copy')+(en?'<span>Copy</span></button></div><pre>':'<span>Copier</span></button></div><pre>')+color(Object.values(samples)[0])+'</pre></div>'
}
function color(s){return esc(s).replace(/('[^'\n]*'|&quot;.*?&quot;|https?:[^\s]+)|(\bcurl\b|\bGET\b|--[a-z-]+|\bconst\b|\bawait\b|\bimport\b)/g,(a,b)=>b?'<em>'+a+'</em>':'<strong>'+a+'</strong>')}
function request(url,m='get',body,oauth=false,mediaType='application/json',isExample=false){
 const h=oauth?(m==='get'?{Authorization:(en?'Bearer YOUR_TOKEN':'Bearer VOTRE_TOKEN')}:{}):{'X-API-VERSION':'1','X-API-APP-ID':(en?'YOUR_APP_ID':'VOTRE_APP_ID'),Authorization:(en?'Bearer YOUR_TOKEN':'Bearer VOTRE_TOKEN'),'User-Agent':(en?'MyApplication/1.0':'MonApplication/1.0')}
 const payload=body===undefined||isExample?body:JSON.stringify(body,null,2)
 if(payload!==undefined)h['Content-Type']=mediaType
 const M=m.toUpperCase(),js=JSON.stringify,pretty=a=>js(a,null,2)
 const shell=value=>"'"+value.replaceAll("'","'\\''")+"'"
 return code({cURL:['curl --request '+M,'--url '+shell(url),...entries(h).map(([k,v])=>'--header '+shell(k+': '+v)),...(payload===undefined?[]:['--data '+shell(payload)])].join(' \\'+String.fromCharCode(10)+'  '),JavaScript:'const response = await fetch('+js(url)+', '+pretty({method:M,headers:h,body:payload})+');\nconsole.log(response.status, await response.text());',Python:'import requests\n\nresponse = requests.'+m+'(\n    '+js(url)+',\n    headers='+pretty(h)+(payload===undefined?'':',\n    data='+js(payload))+'\n)\nprint(response.status_code, response.text)'})
}
const sample=()=>request('https://app.shippingbo.com/orders?limit=1')
const cards=[['start','rocket',(en?'Quickstart':'Démarrage rapide'),(en?'Set up your application and send your first request.':'Configurez votre application et envoyez votre première requête.')],['auth','key',(en?'Authentication':'Authentification'),(en?'Connect your application to Shippingbo using OAuth 2.0.':'Connectez votre application à Shippingbo avec OAuth 2.0.')],['api','code',(en?'API reference':'Référence API'),(en?'Explore API endpoints, parameters and responses.':'Explorez les routes, les paramètres et les réponses de l’API.')]]
function home(){return (en?'<div class="hero"><div><span class="pill">API v'+esc(s.info.version)+'</span><h1>API documentation</h1><p>Connect your tools to Shippingbo to manage orders, sync inventory and track shipments.</p></div><img src="parcel.svg" alt=""></div><h2>Get started</h2><div class="cards">':'<div class="hero"><div><span class="pill">API v'+esc(s.info.version)+'</span><h1>Documentation API</h1><p>Connectez vos outils à Shippingbo pour gérer vos commandes, synchroniser vos stocks et suivre vos expéditions.</p></div><img src="parcel.svg" alt=""></div><h2>Premiers pas</h2><div class="cards">')+cards.map(([id,i,t,d])=>'<a class="card" href="#'+id+'"><span class="icon">'+icon(i)+'</span><h3>'+t+'</h3><p>'+d+'</p></a>').join('')+(en?'</div><h2>Your first request</h2><p>Retrieve one order with <a href="#get/orders"><code>GET /orders</code></a>. Replace <code>YOUR_APP_ID</code> and <code>YOUR_TOKEN</code> with your credentials.</p>':'</div><h2>Première requête</h2><p>Récupérez une commande avec <a href="#get/orders"><code>GET /orders</code></a>. Remplacez <code>VOTRE_APP_ID</code> et <code>VOTRE_TOKEN</code> par vos identifiants.</p>')+sample()+topic('Introduction')}
function content(key,embedded=false){
 const [,raw,,snippets]=docs[key]
 let body=raw.replace(/<div class="sample">@@(\d+)@@<\/div>/g,(_,i)=>code(snippets[i]))
 if(embedded)body=body.replace(/ id="([^"]+)"/g,' id="'+key+'-$1"')
 return body
}
function tables(key){
 return docs[key][1].match(/<table[^>]*>[\s\S]*?<\/table>/g)||[]
}
function topic(key,title){
 return '<div class="prose included" id="topic-'+key+'">'+(title?'<h2>'+esc(title)+'</h2>':'')+content(key,true)+'</div>'
}
function heading(fr,english){return '<h2>'+esc(en?english:fr)+'</h2>'}
function starter(id){
 const title=first.find(a=>a[0]===id)[1]
 const top='<div class="crumb">'+(en?'Getting started':'Bien démarrer')+'</div><h1>'+title+'</h1>'
 if(id==='limits'){
  const pagination=en?'Use <code>limit</code> to set the page size (default and maximum of 50) and <code>offset</code> to skip results. To read results 51 to 100, skip the first 50.':'Le paramètre <code>limit</code> fixe le nombre de résultats par page (50 par défaut et au maximum). Avec <code>offset</code>, indiquez le nombre de résultats à ignorer. Pour lire les résultats 51 à 100, ignorez les 50 premiers.'
  return top+'<p>'+pagination+'</p>'+heading('Lire la deuxième page','Fetch the second page')+request('https://app.shippingbo.com/orders?limit=50&offset=50')+topic('throttling')
 }
 if(id==='start'){
  return top+topic('create-application')+heading('Autoriser l’accès au compte','Authorize access to the account')+
  (en?'<p>Open the authorization URL on the application page. After the user approves access, retrieve <code>code</code> from your redirect URL. Exchange it on your server for an access token with <code>POST /oauth/token</code>.</p>':'<p>Ouvrez l’URL d’autorisation de l’application. Après validation par l’utilisateur, récupérez <code>code</code> sur votre URL de redirection. Échangez-le côté serveur contre un jeton d’accès avec <code>POST /oauth/token</code>.</p>')+
  code(docs['authentication-oauth'][3][0])+heading('Lire une commande','Read an order')+
  (en?'<p>Use your application ID and the returned <code>access_token</code>. This read-only call targets production. For a staging account, use <code>https://oms-staging.shippingbo.com</code>.</p>':'<p>Utilisez l’identifiant de votre application et la valeur <code>access_token</code> reçue. Cette lecture cible la production. Pour un compte de préproduction, utilisez <code>https://oms-staging.shippingbo.com</code>.</p>')+
  sample()+(en?'<p>HTTP 200 returns an <code>orders</code> array. If the account has no orders, the response looks like this.</p>':'<p>La réponse HTTP 200 contient un tableau <code>orders</code>. Voici la réponse si le compte ne contient aucune commande.</p>')+code({JSON:'{ "orders": [] }'})
 }
 if(id==='auth'){
  return top+(en?'<p>Use OAuth 2.0 to authorize access to a Shippingbo account. Keep the client secret and refresh token on your server.</p>':'<p>OAuth 2.0 permet à votre application d’accéder à un compte Shippingbo. Conservez le secret client et le jeton de renouvellement sur votre serveur.</p>')+
   topic('authentication-oauth')+heading('Vérifier le jeton d’accès','Inspect the access token')+
   request('https://oauth.shippingbo.com/oauth/token/info','get',undefined,true)
 }
 const jumps=[['Webhooks',en?'Settings':'Configuration'],['webhook-by-api',en?'API and verification':'API et vérification'],['retry-policy',en?'Retries':'Relances'],['intercept-tracking-info',en?'Tracking':'Suivi']]
 return top+'<div class="jumps">'+jumps.map(([key,label])=>'<button data-jump="'+key+'">'+label+'</button>').join('')+'</div>'+topic('Webhooks')+topic('webhook-by-api')+topic('retry-policy',en?'Delivery failures':'Échecs de livraison')+topic('intercept-tracking-info',en?'Custom tracking':'Personnaliser le suivi')
}
function relatedTables(m,p){
 let key=m+p
 if(key==='get/orders')return heading('Champs et opérateurs de recherche','Search fields and operators')+tables('search-order')[0]
 if(key==='post/orders')return heading('Statuts à la création d’une commande B2B','Initial B2B order statuses')+tables('B2B-Customer-Orders')[0]
 if(key==='get/orders/{orderId}')return heading('Champs de facturation','Invoicing fields')+tables('Invoicing-and-Accountability')[0]
 if(p==='/return_orders'||p==='/return_orders/{returnOrderId}')return heading('Statuts des retours','Return statuses')+tables('Return-Orders')[0]
 return ''
}
function field(s,name,a,required=false,depth=0){
 let b=ref(s,a)||{},v=ref(s,b.schema)||b,child=ref(s,v.items)||v
 let desc=b.description||v.description||'',ty=v.type||v.format||'', props=entries(child.properties||{}),alt=child.oneOf||child.anyOf||child.allOf||[]
 let info=[ty,v.format,b.in,required?(en?'required':'obligatoire'):(b.in||typeof b.required==='boolean')?(en?'optional':'facultatif'):'',v.default!=null?(en?'default ':'défaut ')+v.default:'',v.enum?.join(' | ')].filter(Boolean).join(' · ')
 return '<div class="field"><b><code>'+esc(name)+'</code></b><small>'+esc(info)+'</small>'+(desc?'<p>'+esc(localize(desc))+'</p>':'')+((props.length||alt.length)&&depth<6?(en?'<details><summary>View fields':'<details><summary>Voir les champs')+icon('chev')+'</summary>'+props.map(([n,x])=>field(s,n,x,child.required?.includes?.(n),depth+1)).join('')+alt.map((x,i)=>field(s,x.$ref?.split('/').pop()||(en?'Schema ':'Schéma ')+(i+1),x,false,depth+1)).join('')+'</details>':'')+'</div>'
}
function examples(s,c,mime){
 let sc=ref(s,c?.schema)
 let ex=entries(c?.examples||{}).flatMap(([k,item])=>{
  const example=ref(s,item)
  return example&&Object.hasOwn(example,'value')?[[k,example.value]]:[]
 })
 if(!ex.length)ex=entries(sc?.['x-examples']||{})
 if(!ex.length){
  if(c&&Object.hasOwn(c,'example'))ex=[['Example',c.example]]
  else if(sc&&Object.hasOwn(sc,'example'))ex=[['Example',sc.example]]
 }
 return Object.fromEntries(ex.map(([k,v])=>[k,typeof v==='string'&&!mime.includes('json')?v:JSON.stringify(v,null,2)]))
}
function fake(s,x,d=0){
 let b=ref(s,x)||{}
 if(d>4)return null
 return b.example??b.default??b.enum?.[0]??(b.items?[fake(s,b.items,d+1)]:b.properties?Object.fromEntries(entries(b.properties).filter(([k,v])=>!v.readOnly&&(!b.required?.length||b.required.includes(k))).map(([k,v])=>[k,fake(s,v,d+1)])):({integer:1,number:1,boolean:true}[b.type]??'string'))
}
function endpoint({s,m,p,item,op,group,title}){
 const parameters=new Map()
 for(const parameter of [...(item.parameters||[]),...(op.parameters||[])]){
  const value=ref(s,parameter)
  if(value?.name)parameters.set(value.in+':'+value.name,value)
 }
 const pars=[...parameters.values()]
 const body=ref(s,op.requestBody)
 const media=entries(body?.content||{})
 let out=(en?'<a class="crumb" href="#api">API reference / ':'<a class="crumb" href="#api">Référence API / ')+group+'</a><h1>'+esc(title)+'</h1><div class="line">'+verb(m)+'<code>'+esc(p)+'</code></div><p>'+esc(localize(op.description)||'')+'</p>'
 const quota=quotas.get(m+p)
 if(quota)out+='<p class="quota">'+icon('speed')+quota+(en?' requests per minute':' requêtes par minute')+'</p>'
 if(pars.length)out+=(en?'<h2>Parameters</h2>':'<h2>Paramètres</h2>')+pars.map(x=>field(s,x.name,x,x.required)).join('')
 if(body){
  out+=heading('Corps de la requête','Request body')
  if(body.description)out+='<p>'+esc(localize(body.description))+'</p>'
  for(const [mime,content] of media){
   const samples=examples(s,content,mime)
   out+=field(s,mime,{...content,required:!!body.required},body.required)
   if(Object.keys(samples).length)out+=code(samples)
  }
 }
 const [mime,content]=media.find(([type])=>type==='application/json')||media[0]||[]
 const example=content&&Object.values(examples(s,content,mime))[0]
 const payload=example??(mime?.includes('json')&&content.schema?JSON.stringify(fake(s,content.schema),null,2):undefined)
 const server=(op.servers||item.servers||s.servers)?.[0]
 const origin=(server?.url||'https://app.shippingbo.com').replace(/\{([^}]+)\}/g,(token,key)=>server?.variables?.[key]?.default??token).replace(/\/$/,'')
 const path=p.replace(/\{([^}]+)\}/g,(token,name)=>{
  const parameter=parameters.get('path:'+name)
  return parameter?encodeURIComponent(parameter.example??fake(s,parameter.schema)):token
 })
 const query=pars.filter(parameter=>parameter.in==='query'&&parameter.required)
  .map(parameter=>encodeURIComponent(parameter.name)+'='+encodeURIComponent(parameter.example??fake(s,parameter.schema))).join('&')
 out+=heading('Exemple de requête','Request example')
 if(m!=='get'&&/^https:\/\/(app|oauth)\.shippingbo\.com$/.test(origin))out+=en?'<p>This request targets production. Check the data before running it.</p>':'<p>Cette requête cible la production. Vérifiez les données avant de l’exécuter.</p>'
 out+=request(origin+path+(query?'?'+query:''),m,payload,p.startsWith('/oauth'),mime,true)
 out+=(en?'<h2>Responses</h2>':'<h2>Réponses</h2>')
 for(let [status,x] of entries(op.responses||{})){
  let r=ref(s,x)
  out+='<h3>'+esc(status)+' · '+esc(localize(r.description))+'</h3>'
  for(let [mime,c] of entries(r.content||{})){
   let samples=examples(s,c,mime)
   out+=field(s,mime,c)+(Object.keys(samples).length?code(samples):'')
  }
 }
 return out+relatedTables(m,p)
}
function row(x){return '<a class="result" href="#'+esc(x.id)+'">'+(x.m?verb(x.m)+'<code>'+esc(x.p)+'</code>':icon(x.i||'book'))+' '+esc(x.title)+'</a>'}
const names={
 'Get many Order':en?'List orders':'Lister les commandes',
 'Create an Order':en?'Create an order':'Créer une commande',
 'Get an Order':en?'Get an order':'Consulter une commande',
 'Update an Order':en?'Update an order':'Modifier une commande',
 'List products':en?'List products':'Lister les produits',
 'Create a Product':en?'Create a product':'Créer un produit',
 'Obtain an access token':en?'Get an access token':'Obtenir un jeton',
 'Access token information':en?'Get token information':'Consulter un jeton'
}
function list(api){
 if(!api)return guideIndex()
 const count=spec=>Object.values(ops).filter(x=>x.s===spec).length
 const description=en?count(s)+' Shippingbo operations and '+count(o)+' OAuth 2.0 operations. Download the OpenAPI specifications in JSON format.':count(s)+' opérations Shippingbo et '+count(o)+' opérations OAuth 2.0. Les spécifications OpenAPI sont disponibles au format JSON.'
 let result='<h1>'+(en?'API reference':'Référence API')+'</h1><p>'+description+'</p><a class="action" download href="api.json">'+icon('down')+'Shippingbo v'+esc(s.info.version)+'</a><a class="action" download href="OAuth.json">'+icon('down')+'OAuth 2.0</a>'
 for(const {name,resources} of catalog){
  result+='<h2>'+esc(name)+'</h2>'
  for(const resource of resources)result+=resourceTitle(resource,'h3')+resource.items.map(row).join('')
 }
 return result
}
function render(){
 let id=decodeURI(location.hash.slice(1))||'intro',d=docs[id.slice(4)],op=ops[id],api=!!op||id==='api',guide=id==='guides'||id.startsWith('doc/')
 codes.length=0
 const removed=/^(get|post|patch|put|delete|head|trace|options)\//.test(id)&&!op
 if(removed)api=true
 let html=removed?'<h1>'+(en?'Operation unavailable':'Opération indisponible')+'</h1>'+link('api',en?'API reference':'Référence API'):id==='api'||id==='guides'?list(api):op?endpoint(op):guide&&d?tutorial(id.slice(4)):first.slice(1).some(x=>x[0]===id)?starter(id):home()
 $('main').innerHTML='<article>'+html+'</article>'
 document.title=$('h1').textContent+' | Shippingbo'
 document.body.classList.remove('open')
 document.querySelectorAll('nav a').forEach((a,i)=>a.classList.toggle('current',i===(api?1:guide?2:0)))
 document.querySelectorAll('aside a').forEach(a=>{let on=decodeURI(a.hash.slice(1))===id;a.classList.toggle('on',on);if(on){a.setAttribute('aria-current','page');if(a.parentElement.tagName==='DETAILS')a.parentElement.open=true}else a.removeAttribute('aria-current')})
 const active=$('aside a.on')
 if(active?.getBoundingClientRect&&active.offsetParent){
 const r=active.getBoundingClientRect(),side=$('aside')
 if(r.bottom>window.innerHeight||r.top<side.getBoundingClientRect().top)side.scrollTop+=r.top-side.getBoundingClientRect().top-105
 }
 window.scrollTo(0,0)
}
const dialog=$('dialog'),input=$('input'),norm=x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function filter(){
 let q=norm(input.value).trim().split(/\s+/)
 let rows=pages.filter(x=>q.every(w=>x.search.includes(w)))
 $('section').innerHTML=rows.map(row).join('')||(en?'<p>No results found.</p>':'<p>Aucun résultat pour cette recherche.</p>')
 $('section').scrollTop=0
}
function theme(d){document.body.classList.toggle('dark',d);$('#theme').innerHTML=icon(d?'sun':'moon')}
theme(localStorage.theme==='dark')
$('#theme').onclick=()=>{theme(!document.body.classList.contains('dark'));localStorage.theme=document.body.classList.contains('dark')?'dark':'light'}
$('#menu').innerHTML=icon('menu')
$('#menu').onclick=()=>{document.body.classList.toggle('open');if(document.body.classList.contains('open'))$('aside a.on')?.scrollIntoView({block:'nearest'})}
$('#search').innerHTML=icon('search')+(en?'<span>Search…</span><kbd>Ctrl K</kbd>':'<span>Rechercher…</span><kbd>Ctrl K</kbd>')
$('#search').onclick=()=>{input.value='';filter();dialog.showModal();input.focus()}
input.oninput=filter
$('#close').onclick=()=>dialog.close()
document.onkeydown=e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').click()}
 if(e.key==='Escape')document.body.classList.remove('open')
 if(e.key==='Enter'&&e.target===input)$('section a')?.click()
}
document.onclick=async e=>{
 const jump=e.target.closest('[data-jump]')
 if(jump){const target=$('#topic-'+jump.dataset.jump);target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView();return}
 const part=e.target.closest('[data-part]')
 if(part){const h=$('#part-'+part.dataset.part);part.closest('details').open=false;h.focus({preventScroll:true});h.scrollIntoView();return}
 if(e.target.closest('a,main')){dialog.close();document.body.classList.remove('open')}
 if(e.target===dialog)dialog.close()
 const b=e.target.closest('.bar button')
 if(!b)return
 const c=b.closest('.code'),pre=c.querySelector('pre')
 if(b.hasAttribute('data-copy')){
  let old=b.innerHTML
  try{await navigator.clipboard.writeText(pre.textContent);b.textContent=(en?'Copied!':'Copié !')}catch{window.getSelection().selectAllChildren(pre);b.textContent='Ctrl + C'}
  setTimeout(()=>b.innerHTML=old,1800)
 }else{
 c.querySelector('.active').classList.remove('active');b.classList.add('active');pre.innerHTML=color(Object.values(codes[c.dataset.n])[b.dataset.tab])
 }
}
 Object.assign(docs,g)
 const quotas=new Map([...tables('throttling')[0].replace(/<\/?b[^>]*>/g,'').matchAll(/<td>([A-Z]+)<\/td>\s*<td>([^<]+)<\/td>\s*<td>(\d+)<\/td>/g)].map(([,method,path,n])=>[method.toLowerCase()+path,n]))
 $('nav a[href="#guides"]').textContent=guideName
 for(let t of tracks)for(let k of t.keys)docs[k][2]=t.name
 first.forEach(([id,title,i])=>pages.push({id,title,i}))
 for(let spec of [s,o])for(let [p,d] of entries(spec.paths)){
 const item=ref(spec,d)
 for(let [m,op] of entries(item)){
 if(!p.startsWith('/')||!['get','post','delete','patch','put','head','options','trace'].includes(m))continue
 let id=m+p,group=groups.find(a=>a[2].test(p))[0],title=(Object.hasOwn(names,op.summary)?names[op.summary]:localize(op.summary))||op.operationId||p
 ops[id]={id,title,m,p,group,s:spec,item,op}
 }
 }
 const catalog=groups.map(groupResources).filter(category=>category.resources.length)
 for(const category of catalog)for(const resource of category.resources)pages.push(...resource.items)
 for(let [k,[title,html,group]] of entries(g))pages.push({id:'doc/'+k,title,group,extra:html.replace(/<[^>]+>/g,' ')})
 for(let x of pages)x.search=norm([x.title,x.group,x.id,x.m,x.p,resourceLabels[x.p?.split('/')[1]]?.join(' '),x.op?.summary,translations[x.op?.summary],x.op?.operationId,x.extra].join(' '))
 sidebar();window.onhashchange=render;render()
}
