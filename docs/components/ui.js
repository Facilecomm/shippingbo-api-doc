export function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function markdown(text) {
  const inline = (row) =>
    escape(row).replace(
      /\x60([^\x60]+)\x60|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g,
      (match, code, label, url, bold) => {
        if (code) return '<code>' + code + '</code>'
        if (bold) return '<strong>' + bold + '</strong>'
        return /^(https?:\/\/|#|mailto:)/i.test(url)
          ? ' <a rel="noopener noreferrer" href="' + url + '">' + label + '</a>'
          : label
      },
    )
  return String(text || '')
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((block) => {
      const lines = block.split('\n')
      return lines
        .map((line) =>
          /^\s*([-*]|\d+\.)\s+/.test(line)
            ? '<ul><li>' +
              inline(line.replace(/^\s*([-*]|\d+\.)\s+/, '')) +
              '</li></ul>'
            : '<p>' + inline(line) + '</p>',
        )
        .join('')
    })
    .join('')
}

export function button(action, label, icon = '', value = '') {
  return `<button type="button" data-action="${action}" data-value="${escape(value)}" aria-label="${escape(label)}" title="${escape(label)}">${icon || escape(label)}</button>`
}

export async function copy(button, value, t) {
  try {
    await navigator.clipboard.writeText(value)
    const previous = button.innerHTML
    button.textContent = t('Copié', 'Copied')
    setTimeout(() => (button.innerHTML = previous), 1400)
  } catch {
    button.textContent = t('Copie impossible', 'Copy failed')
  }
}
