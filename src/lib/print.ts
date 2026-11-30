export function printNode(id: string, title: string) {
  const el = document.getElementById(id)
  const w = window.open('', '_blank')
  if (!el || !w) return false
  const head = [...document.querySelectorAll('link[rel=stylesheet], style')].map((n) => n.outerHTML).join('')
  const root = document.documentElement
  w.document.write(`<!doctype html><html lang="pt-BR" class="${root.className}" ${[...root.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `${a.name}="${a.value}"`).join(' ')}><head><meta charset="utf-8"><title>${title}</title>${head}</head><body class="${document.body.className}" style="padding:24px">${el.outerHTML}</body></html>`)
  w.document.close()
  w.onload = () => { w.focus(); w.print() }
  setTimeout(() => { try { w.focus(); w.print() } catch { /* janela fechada */ } }, 800)
  return true
}
