const root = new URL('../', import.meta.url)
const catalog = [
  ['OMS API', './'],
  ['Label API', 'label/']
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
