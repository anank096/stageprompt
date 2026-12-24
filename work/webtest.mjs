import assert from 'node:assert/strict'
import {readFileSync as read, existsSync} from 'node:fs'
import vm from 'node:vm'
import {firstRoom,linkOptions} from '../app/desktop.js'
import {read as measure,arm} from '../app/timer.js'
assert.equal(arm({trigger:'scheduled',at:'09:00'},'2026-12-26',1,'Asia/Jakarta').due, Date.parse('2026-12-26T02:00:00Z'))
assert.equal(measure(firstRoom.rooms[0],Date.now()).time,'05:01')
assert.equal(linkOptions(new URLSearchParams('delay=172')).delay,60)
const manifest=JSON.parse(read('dist/manifest.webmanifest'))
for(const icon of manifest.icons)assert(existsSync('dist/'+icon.src))
const single=read('StagePrompt.html','utf8')
assert(!single.includes('src="./stage-prompt.js"'))
assert(single.includes('window.PENTAS_LAN=false;'))
assert(single.includes('data:font/woff2;base64,'))
const hooks={},scope='https://example.invalid/timer/',local=new Map()
const cache={
 async addAll(list){for(const url of list){assert(url.startsWith(scope));const name=url.slice(scope.length);assert(read('dist/'+name).length);local.set(url,name)}},
 async match(url){return local.get(url)}
}
const caches={async open(){return cache},async keys(){return []}}
const self={registration:{scope},clients:{async claim(){}},addEventListener(n,f){hooks[n]=f}}
vm.runInNewContext(read('dist/sw.js','utf8'),{self,caches,URL,fetch:async()=>{throw Error('Offline')}})
for (const n of ['install','activate']){
 let work
 hooks[n]({waitUntil(p){work=p}})
 await work
}
async function hit(path){
 let output
 hooks.fetch({request:{method:'GET',url:scope+path},respondWith(p){output=p}})
 return output
}
assert.equal(await hit(''),'index.html')
assert.equal(await hit('index.html?room=main&view=stage'),'index.html')
assert.equal(await hit('?view=operator&room=demo'),'index.html')
assert.equal(await hit('stage-prompt.js'),'stage-prompt.js')
assert.equal(await hit('api/state'),undefined)
assert.equal(await hit('api/question'),undefined)
console.log('Web offline fallback, local assets, routes, timer and zone tests PASS')
const version=JSON.parse(read('package.json')).version
assert.equal(manifest.short_name,'Stage Prompt')
for(const html of [single,read('dist/index.html','utf8')]){
 assert(html.includes('Versi '+version))
 assert(html.includes('<title>Stage Prompt</title>'))
 assert(html.includes('<em id="sp-credit">@copyright anangtaufiqurrohman</em>'))
 assert(!html.includes('Pentas Web'))
}
assert(single.includes(read('assets/stage-prompt.png').toString('base64')))
assert.equal(await hit('stage-prompt.png'),'stage-prompt.png')
console.log('Stage Prompt branding, original logo, version and credit OK')
