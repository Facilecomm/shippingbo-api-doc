const root = new URL('../', import.meta.url)
const catalog = [
  ['OMS API', './'],
  ['Label API', 'label/'],
  ['TMS API', 'tms/'],
  ['Marketplace Partner', 'marketplace/'],
  ['Label Provider', 'label-provider/']
]
const select = document.createElement('select')
select.id = 'api-switch'
select.setAttribute('aria-label', 'API')
for (const [name, path] of catalog) {
  const url = new URL(path, root)
  select.add(new Option(name, url.href))
  if (location.pathname.startsWith(url.pathname)) select.value = url.href
}
const selected = select.value
window.addEventListener('pageshow', () => { select.value = selected })
select.addEventListener('change', () => location.assign(select.value))
document.querySelector('header .brand').after(select)

const narrow = matchMedia('(max-width: 740px)')
function fitNames() {
  for (const [index,[name]] of catalog.entries()) {
    select.options[index].text = narrow.matches ? name.replace('Marketplace Partner','Marketplace') : name
  }
}
narrow.addEventListener('change',fitNames)
fitNames()
