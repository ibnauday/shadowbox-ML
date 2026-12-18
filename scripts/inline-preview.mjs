// Inlines the built JS and CSS into index.html so the preview page is one file plus product photos.
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
const dir = process.argv[2] ?? 'dist-preview'
let html = readFileSync(join(dir, 'index.html'), 'utf8')
html = html.replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/, (_, f) => {
  const js = readFileSync(join(dir, f), 'utf8').replace(/<\/script/gi, '<\\/script')
  rmSync(join(dir, f))
  return ''.concat('<script type="module">', js, '</script>')
})
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, f) => {
  const css = readFileSync(join(dir, f), 'utf8')
  rmSync(join(dir, f))
  return `<style>${css}</style>`
})
// Move the inlined script to the end of <body> so the page text comes first.
const m = html.match(/<script type="module">[\s\S]*?<\/script>/)
if (m) html = html.replace(m[0], () => '').replace('</body>', () => m[0] + '\n</body>')
writeFileSync(join(dir, 'index.html'), html)
console.log('inlined', (html.length / 1024).toFixed(0) + ' KB')
