// Bundle a previously validated dist without changing the Pages artifact.
// Run from the repository root with Node 24.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const files = readdirSync('dist/assets')
const read=path=>readFileSync('dist/'+path)
const asset=name=>read('assets/'+name)
const byExt=ext=>asset(files.find(n=>n.endsWith(ext))).toString()
const uri=name=>'data:'+(name.endsWith('.svg')?'image/svg+xml':'font/woff2')+';base64,'+asset(name).toString('base64')
const script=byExt('.js').replace(/new URL\(\x60([\w.-]+\.svg)\x60,import.meta.url\).href/g,(_,file)=>JSON.stringify(uri(file)))
if(script.includes('import.meta.url')||/<\/script/i.test(script))throw Error('Inspect changed Vite assets')
const styles=byExt('.css').replace(/url\(["']?(?:\.\/)?([\w.-]+\.woff2)["']?\)/g,(_,file)=>'url('+uri(file)+')')
const digest=createHash('sha256').update(script).digest('base64')
const data=Object.fromEntries(readdirSync('dist/data').map(name=>['data/'+name,gzipSync(read('data/'+name),{level:9}).toString('base64')]))
const licenses=Object.fromEntries(readdirSync('dist/licenses').map(file=>[file,read('licenses/'+file).toString()]))
const credits=JSON.stringify(licenses).replaceAll('<','\\u003c')
const html=read('index.html').toString()
 .replace(/\s*<link rel="preload"[^>]+>/g,'')
 .replace(/<link rel="stylesheet"[^>]+>/,()=>'<style>'+styles+'</style>')
 .replace(/<script type="module"[^>]+><\/script>/,'')
 .replace(/href="\.\/assets\/([\w.-]+\.svg)"/,(_,file)=>'href="'+uri(file)+'"')
 .replace("connect-src 'self';","connect-src 'none'; script-src 'sha256-"+digest+"'; font-src data:;")
 .replace('</body>',()=>'<script id="app-credits" type="application/json">'+credits+'</script><script id="atlas-bundle" type="application/json">'+JSON.stringify(data)+'</script>\n<script type="module">'+script+'</script>\n</body>')
if(html.includes('./assets/'))throw Error('Unresolved asset')
writeFileSync('FreeAtlas-2.0.html',html)
