import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
export const site=createServer(async(req,res)=>{
  let path=req.url.split('?')[0]
  if(path==='/FreeAtlas'){res.writeHead(308,{Location:'/FreeAtlas/'}).end();return}
  path=path.replace(/^\/FreeAtlas\//,'/').replace(/^\/$/,'/index.html')
  if(!/^\/(index\.html|(?:assets|data|licenses)\/[\w.-]+)$/.test(path)||!types[extname(path)]){
    res.writeHead(404).end();return
  }
  try{
    const body=await readFile('dist'+path)
    res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}).end(body)
  }catch{res.writeHead(404).end()}
})
if(import.meta.main){
  const port=Number(process.env.PORT??4173)
  site.listen(port,'127.0.0.1',()=>console.log(`FreeAtlas på http://127.0.0.1:${port}/FreeAtlas/`))
}
