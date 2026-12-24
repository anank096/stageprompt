import React,{useEffect,useState} from 'react'
import {Layers,Monitor,Download,Settings,BookOpen,Clock3,Wifi,Folder,Trash2,Radio} from 'lucide-react'
import {advance,read,wallClock} from './timer.js'

const lan=!!window.PENTAS_LAN
const file=location.protocol==='file:'
let promptInstall
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault()
 promptInstall=e
 window.dispatchEvent(new Event('pentas-install'))
})
window.addEventListener('appinstalled',()=>{promptInstall=null;window.dispatchEvent(new Event('pentas-install'))})

export function useWebStatus(){
 const [status,set]=useState({})
 useEffect(()=>{
  let closed=false
  const refresh=()=>{if(!closed)set({install:!!promptInstall,app:!!(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone),offline:!!window.pentasCached})}
  refresh()
  window.addEventListener('pentas-install',refresh)
  if(!file&&!lan&&'serviceWorker' in navigator&&document.querySelector('link[rel="manifest"]')){
   navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{window.pentasCached=true;refresh()}).catch(()=>{})
  }
  return ()=>{closed=true;window.removeEventListener('pentas-install',refresh)}
 },[])
 return status
}

export function WebSidebar({active,folder,go,trash,bin,rooms,dirs,search,open,now,status,meta,change,mark,notify,web}){
 const running=active.filter(r=>advance(r,now).start!=null)
 const host=meta.hosts?.find(x=>x===storedHost())||meta.url
 const root=()=>{search('');go('')}
 const today=new Date(now)
 async function install(){
  if(!promptInstall)return open({type:'help'})
  const request=promptInstall;promptInstall=null;window.dispatchEvent(new Event('pentas-install'))
  try{await request.prompt()}catch{open({type:'help'})}
 }
 function chooseHost(value){
  try{localStorage.setItem('pentas-host',value);notify('Alamat Output Links diperbarui.')}catch{notify('Penyimpanan diblokir browser.')}
 }
 return <aside className="webside">
  <div className="weblogo">{mark}</div>
  <div className="webclock"><div><Clock3/>{today.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long'})}</div><time>{wallClock(now)}</time>
   <div className={'webstate '+(status==='Terputus'?'bad':'')}><i/>{lan?(status==='Terputus'?'Terputus':'WiFi lokal'):file?'Lokal · Tanpa internet':web.offline?'Web · Siap offline':'Web · Browser ini'}</div>
   {lan&&<label className="webhost"><Wifi/><select aria-label="Alamat WiFi" value={host} onChange={e=>chooseHost(e.target.value)}>{meta.hosts?.map(h=><option key={h}>{h}</option>)}</select></label>}
  </div>
  <nav aria-label="Navigasi room">
   <button aria-pressed={!trash&&!folder} onClick={root}><Layers/>Rooms<span>{active.length}</span></button>
   {dirs.filter(d=>!d.parent).map(d=><button key={d.id} aria-pressed={!trash&&folder===d.id} onClick={()=>go(d.id)}><Folder/><b>{d.name}</b></button>)}
   <button onClick={()=>open({type:'alloutputs'})}><Monitor/>Output Links</button>
   <button aria-pressed={trash} onClick={()=>{root();bin(true)}}><Trash2/>Sampah<span>{rooms.length-active.length}</span></button>
  </nav>
  {!!running.length&&<section className="liveweb"><h2><Radio/>Sedang berjalan</h2>{running.map(r=><button key={r.rid} onClick={()=>change(r.rid)}><b>{r.name}</b><strong>{read(advance(r,now),now).time}</strong></button>)}</section>}
  <div className="webspacer"/>
  <nav aria-label="Aplikasi">
   {web.install&&!web.app&&!lan&&!file&&<button onClick={install}><Download/>Pasang aplikasi</button>}
   <button onClick={()=>open({type:'help'})}><BookOpen/>Panduan</button>
   <button onClick={()=>open({type:'desktop'})}><Settings/>Settings<span>v{__VERSION__}</span></button>
  </nav>
 </aside>
}
function storedHost(){try{return localStorage.getItem('pentas-host')}catch{return ''}}
