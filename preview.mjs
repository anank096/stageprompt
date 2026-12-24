import {files} from './build.mjs'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'}
const paths=new Set([...files,'sw.js'].map(file=>'/'+file))
const i=process.argv.indexOf('--port')
const port=Number(process.env.PORT||(i>=0&&process.argv[i+1])||3000)
createServer(async(req,res)=>{
 const raw=req.url.split('?')[0],path=raw==='/'?'/index.html':raw
 if(!paths.has(path)||!['GET','HEAD'].includes(req.method)){res.writeHead(404);return res.end()}
 try{
  let data=await readFile('dist'+path)
  // Don't allow a stale offline cache to mask edits in the development preview.
  if(path==='/index.html')data=Buffer.from(data.toString().replace('<link rel="manifest" href="./manifest.webmanifest">',''))
  res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-store'})
  res.end(req.method==='HEAD'?undefined:data)
 }catch{res.writeHead(500);res.end()}
}).listen(port,'0.0.0.0',()=>console.log('Stage Prompt • http://localhost:'+port))
