import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,copyFileSync as copy,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const version=JSON.parse(read('package.json','utf8')).version
const staticFiles=['manifest.webmanifest','stage-prompt.png',...['32','180','192','512','maskable'].map(n=>'stage-prompt-'+n+'.png')]
export const files=['index.html','stage-prompt.js','stage-prompt.css','inter.woff2',...staticFiles]
mkdirSync('dist',{recursive:true})
await build({entryPoints:['work/index.jsx'],bundle:true,minify:true,legalComments:'inline',
 define:{'process.env.NODE_ENV':'"production"',__VERSION__:JSON.stringify(version)},outfile:'dist/stage-prompt.js'})
const css=['globals','web','brand'].map(p=>read('app/'+p+'.css','utf8')).join('\n').replace('/inter.woff2','./inter.woff2')
write('dist/stage-prompt.css',css)
copy('work/inter.woff2','dist/inter.woff2')
for(const file of staticFiles)copy('assets/'+file,'dist/'+file)
const licenses=read('Lisensi.txt','utf8').replaceAll('&','&amp;').replaceAll('<','&lt;')
const js=read('dist/stage-prompt.js','utf8').replaceAll('</script','<\\/script')
const data=(file,type='image/png')=>'data:'+type+';base64,'+read(file).toString('base64')
const splash=read('work/splash.html','utf8').replace('__VERSION__',version)
function page(inline){
 const asset=name=>inline?data('assets/'+name):'./'+name
 const style=inline?'<style>'+css.replace('./inter.woff2',data('work/inter.woff2','font/woff2'))+'</style>':'<link rel="manifest" href="./manifest.webmanifest"><link rel="stylesheet" href="./stage-prompt.css">'
 const code=inline?'<script>'+js+'</script>':'<script src="./stage-prompt.js"></script>'
 return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#101720"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Stage Prompt"><meta name="description" content="Atur room, timer panggung, rundown, dan pesan pembicara."><title>Stage Prompt</title><link rel="icon" type="image/png" sizes="32x32" href="'+asset('stage-prompt-32.png')+'"><link rel="apple-touch-icon" href="'+asset('stage-prompt-180.png')+'">'+style+'</head><body>'+splash.replace('__LOGO__',asset('stage-prompt.png'))+'<div id="app"></div><noscript>Aktifkan JavaScript untuk membuka Stage Prompt.</noscript><template id="licenses">'+licenses+'</template><script>window.PENTAS_LAN=false;</script>'+code+'</body></html>'
}
write('dist/index.html',page(false))
const hash=createHash('sha256')
for(const a of files)hash.update(read('dist/'+a))
const worker=read('assets/sw.js','utf8').replace('__ASSETS__',JSON.stringify(files))
write('dist/sw.js',worker.replace('__BUILD__',hash.update(worker).digest('hex').slice(0,16)))
write('StagePrompt.html',page(true))
copy('StagePrompt.html','server/StagePrompt.html')
