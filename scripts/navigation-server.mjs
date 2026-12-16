import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { extname } from 'node:path'

const base = '/shinny-potato'
const cache = new Map()
const mime = {js:'text/javascript',css:'text/css',json:'application/json',html:'text/html',svg:'image/svg+xml',woff2:'font/woff2'}
function asset(path) {
  if (!cache.has(path)) {
    const raw = readFileSync('dist/'+path)
    const ext = extname(path).slice(1)
    const body = ['js','json','css','svg','html'].includes(ext) ? gzipSync(raw) : raw
    cache.set(path,{body,headers:{
      'Content-Type':mime[ext] || 'image/'+ext,
      'Cache-Control':'max-age=600',
      ETag:'"'+createHash('sha256').update(raw).digest('hex')+'"',
      ...(body===raw?{}:{'Content-Encoding':'gzip'})
    }})
  }
  return cache.get(path)
}
export async function serveNavigation(intercept) {
  const requests = []
  const server = createServer((req,res)=>{
    let path = new URL(req.url,'http://localhost').pathname.slice(base.length+1)
    if (intercept?.(path,req,res)) return
    if (!extname(path)) path='index.html'
    if (!existsSync('dist/'+path)) return res.writeHead(404).end()
    const {body,headers}=asset(path)
    const hit = req.headers['if-none-match']===headers.ETag
    requests.push([path, hit?304:200, hit?0:body.length])
    res.writeHead(hit?304:200,headers).end(hit?undefined:body)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port+base
  return { origin, requests, server }
}
