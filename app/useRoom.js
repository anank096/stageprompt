import {firstRoom} from './desktop'
import {useEffect,useRef,useState} from 'react'
import {initial} from './timer'
import {reconcile} from './rooms'
export default function useRoom(notify,room){
 const [raw,set]=useState(firstRoom),[status,connect]=useState('Menghubungkan'),[meta,info]=useState({})
 const [now,tick]=useState(0),ref=useRef({rev:-1,offset:0,pending:false,best:Infinity})
 const sync=ref.current
 sync.room=room
 useEffect(()=>{
  const local=!window.PENTAS_LAN
  const url=new URLSearchParams(location.search),view=url.get('view')
  const keyName=view?'pentas-link:'+sync.room+':'+view:'pentas-key'
  const isScreen=['stage','transparent','agenda'].includes(new URLSearchParams(location.search).get('view'))
  const screen=isScreen?'&screen='+Math.random().toString(36).slice(2)+'&device='+encodeURIComponent(url.get('device')||'')+'&type='+view:''
  let operatorKey=''
  if(!local){
   try{operatorKey=sessionStorage.getItem(keyName)||''}catch{}
   if(location.hash.startsWith('#op=')){
    operatorKey=location.hash.slice(4)
    try{sessionStorage.setItem(keyName,operatorKey);history.replaceState(null,'',location.pathname+location.search)}catch{}
   }
  }
  const key='pentas-offline-v1'
  let closed=false,timeout,bc
  sync.local=local
  function accept(data,before){
   if(closed||data.rev<sync.rev)return
   if(data.rev>sync.rev){
    sync.missing=!!data.missing
    sync.role=data.role
    if(data.role==='ask'&&data.state){
     const current={...initial,...data.state,rid:sync.room}
     data.state=sync.room==='main'?current:{...current,rooms:[current]}
    }
    sync.saved=data.state||(local?firstRoom:initial)
    if(!sync.queue?.length)set(sync.saved)
    sync.rev=data.rev
   }
   const after=Date.now(),rtt=after-before
   if(data.now && (rtt<=sync.best+25 || Math.abs(data.now-after-sync.offset)>3000)){
    sync.best=Math.min(sync.best,rtt)
    sync.offset=data.now-(before+after)/2
   }
   if(data.lan)info(prev=>prev.url===data.lan&&prev.operator===data.operator&&prev.screens===data.screens&&prev.linkRoom===data.linkRoom&&prev.role===data.role&&prev.missing===sync.missing&&JSON.stringify(prev.devices)===JSON.stringify(data.devices)?prev:{url:data.lan,hosts:data.hosts,operator:data.operator,key:operatorKey,screens:data.screens,role:data.role,links:data.links,linkRoom:data.linkRoom,missing:sync.missing,devices:data.devices})
   connect(local?'Di perangkat': 'Terhubung')
   tick(after+sync.offset)
  }
  async function request(body,retry=true){
   const original=body?.state,old=sync.saved
   const before=Date.now(),target=sync.room
   if(local){
    if(body){
     try{
      const latest=JSON.parse(localStorage.getItem(key)||'null')
      if(latest&&latest.rev>sync.rev){
       const merged=retry&&!sync.queue.length&&reconcile(old,original,latest.state)
       accept(latest,before)
       if(merged)return request({rev:sync.rev+1,state:merged},false)
       notify('Ada pembaruan dari tab lain. Coba lagi.');return false
      }
      localStorage.setItem(key,JSON.stringify(body))
     }catch{notify('Gagal menyimpan. Periksa ruang dan izin penyimpanan browser.');return false}
     bc?.postMessage(body)
     accept(body,before)
    }else{
     let value
     try{value=JSON.parse(localStorage.getItem(key))}catch{}
     accept(value||{rev:0},before)
    }
    return true
   }
   const scoped=sync.role&&sync.role!=='admin'
   if(body&&scoped){
    const {rooms=[],folders,...base}=body.state
    const state=target==='main'?base:rooms.find(x=>x.rid===target)
    if(!state)return false
    body={...body,state}
   }
   const ctl=new AbortController(),cancel=setTimeout(()=>ctl.abort(),5000)
   try{
    const res=await fetch('/api/state?rev='+sync.rev+screen+'&room='+encodeURIComponent(sync.room),{
     cache:'no-store',signal:ctl.signal,headers:{'X-Operator':operatorKey,...(body?{'Content-Type':'application/json','X-Pentas':'1'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})
    })
    if(res.status===403){notify('Akses operator diperlukan. Buka tautan dari server.');return false}
    if(res.status===400||res.status===413){notify('Data terlalu besar atau tidak sesuai. Ekspor dan ringkas rundown.');return false}
    if(!res.ok&&res.status!==409)throw Error()
    const data=await res.json()
    if(!body&&(sync.pending||target!==sync.room))return false
    accept(data,before)
    if(res.status===409){
     if(retry&&!sync.queue.length&&!data.missing&&data.state){
      const merged=reconcile(old,original,data.state)
      if(merged)return request({rev:sync.rev,state:merged},false)
     }
     notify('Ada perubahan lain pada data yang sama. Ulangi tindakan.');return false
    }
    return true
   }finally{clearTimeout(cancel)}
  }
  if(local&&typeof BroadcastChannel!=='undefined'){
   try{bc=new BroadcastChannel(key)}catch{}
   if(bc)bc.onmessage=e=>accept(e.data,Date.now())
  }
  let presence,heartbeat
  if(local&&location.protocol!=='file:'&&typeof BroadcastChannel!=='undefined'){
   const id=Math.random().toString(36).slice(2)
   const peers=new Map()
   try{presence=new BroadcastChannel('pentas-monitor-v1')}catch{}
   const send=kind=>presence?.postMessage({kind,id,room:sync.room,role:view,name:(url.get('device')||document.title).slice(0,120)})
   function list(){
    const devices=[]
    for(const [k,v] of peers){
     if(v.at<Date.now()-15000)peers.delete(k)
     else if(v.room===sync.room)devices.push({name:v.name,role:v.role})
    }
    info(prev=>JSON.stringify(devices)===JSON.stringify(prev.devices)?prev:{...prev,devices,screens:devices.length})
   }
   if(presence){
    presence.onmessage=({data})=>{
     if(!data||data.id===id)return
     if(data.kind==='ping'){if(isScreen)send('here');return}
     if(data.kind==='here')peers.set(data.id,{...data,at:Date.now()})
     if(data.kind==='bye')peers.delete(data.id)
     list()
    }
    const ping=()=>{if(isScreen)send('here');else{send('ping');list()}}
    const bye=()=>send('bye')
    ping();heartbeat=setInterval(ping,5000)
    window.addEventListener('pagehide',bye)
    window.addEventListener('pageshow',ping)
    sync.check=list
    sync.remove=()=>{bye();window.removeEventListener('pagehide',bye);window.removeEventListener('pageshow',ping);clearInterval(heartbeat);presence.close()}
   }
  }
  async function poll(){
   if(closed)return
   if(!sync.pending){
    try{await request()}catch{if(!closed)connect('Terputus')}
   }
   if(!closed)timeout=setTimeout(poll,document.hidden?2800:local?400:location.search.includes('view=')?350:590)
  }
  // Queue clicks from this controller, including saving a draft on blur
  // directly before Next. A remote revision conflict cancels stale writes.
  sync.queue=[]
  async function flush(){
   sync.pending=true
   while(sync.queue.length&&!closed){
    const {state,resolve}=sync.queue.shift()
    let ok=false
    try{ok=await request({rev:sync.rev+(local?1:0),state})}
    catch{connect('Terputus');notify('Perubahan belum tersimpan. Periksa koneksi dan coba lagi.')}
    resolve(ok)
    if(!ok){
     for(const job of sync.queue.splice(0))job.resolve(false)
     set(sync.saved||initial)
     break
    }
   }
   sync.pending=false
  }
  sync.write=state=>{
   if(sync.rev<0){notify('Koneksi belum siap.');return Promise.resolve(false)}
   if(!local)set(state)
   return new Promise(resolve=>{
    sync.queue.push({state,resolve})
    if(!sync.pending)flush()
   })
  }
  sync.reload=()=>{if(!local&&!sync.pending)request().catch(()=>connect('Terputus'))}
  poll()
  const id=setInterval(()=>tick(Date.now()+sync.offset),100)
  function wake(){tick(Date.now()+sync.offset)}
  document.addEventListener('visibilitychange',wake)
  return ()=>{closed=true;sync.remove?.();clearInterval(id);clearTimeout(timeout);bc?.close();document.removeEventListener('visibilitychange',wake)}
 },[])
 useEffect(()=>{if(sync.rev>=0)sync.reload?.();sync.check?.()},[room])
 return [raw,now,status,meta,(state)=>sync.write?.(state)]
}
