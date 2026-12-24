"use client"
import {createPortal} from "react-dom"
import React,{useState,useEffect,useRef,useMemo} from "react"
import {Monitor,Share2,Settings,Volume2,VolumeX,Clock3,RotateCcw,Maximize,Minimize,SkipBack,SkipForward,ChevronDown,GripVertical,MoreHorizontal,Copy,Check,Pencil,Play,Pause,X,Trash2,MessageSquareText,Send,Plus,Minus,Timer,EyeOff,ChevronUp,ListVideo,Zap,Download,Upload} from "lucide-react"
import {Search,ExternalLink,Eye,ArrowDownUp,Settings2,Link2,Wifi,WifiOff,ListChecks,CalendarDays,ChevronsUpDown,ChevronsDownUp,Moon,ArrowUp} from "lucide-react"
import {ChevronRight,Pin,Layers,QrCode} from "lucide-react"
import {Folder,FolderPlus,LayoutGrid} from "lucide-react"
import {uid,roles,presets as defaults,copyRoom,cleanOutput,newRoom,exportRoom,exportCSV,parseCSV} from './rooms'
import {firstRoom,formatClock,shortTime,mirrorStyle,zoneLabel,zones,linkOptions} from './desktop'
import {Radio,SlidersHorizontal,Info} from 'lucide-react'
import QRCode from './qr'
import useRoom from './useRoom'
import {WebSidebar,useWebStatus} from './Web'
import {initial,advance,read,select,fmt,pad,clock,wallClock,sumDur,modes,isUp,linked,arm,totalInfo,fresh,goNext,chooseTimer,toggleTimer,resetTimer,adjustDuration} from './timer'
const standalone=!window.PENTAS_LAN
const colors=['#ffffff','#bcf65b','#ffca52','#ff646d']
const durations=sec=>[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map((n,i)=>n?n+[' jam',' mnt',' dtk'][i]:'').filter(Boolean).join(' ')
function Button({label,children,className='',...rest}){return <button type="button" className={'icon '+className} aria-label={label} title={label} {...rest}>{children}</button>}

function Workspace({lobby,rooms,controller,admin}){
 return lobby&&admin?rooms:controller
}
function savedHost(){try{return localStorage.getItem('pentas-host')||''}catch{return ''}}
function Connections({s,meta,outputs,room,open}){
 const screens=standalone&&location.protocol==='file:'?Object.values(outputs).filter(w=>w&&!w.closed&&w.roomId===room).map(w=>({name:w.viewerOptions?.identifier||w.document.title,role:w.outputRole})):meta.devices||[]
 return <div className="form"><b>{s.name}</b>{screens.length?screens.map((x,i)=><div className="row spread" key={i}><span className="greendot"/><span>{x.name||'Device '+(i+1)}</span><span className="flex"/><small>{x.role}</small></div>):<p>Belum ada layar terhubung. Buka Viewer dari Output Links.</p>}<button className="soft" onClick={()=>open({type:'share'})}><Monitor/>Output Links</button></div>
}
function MoreUI({modal,s,meta,outputs,room,open,change,rooms,shareFor,notify,installDemo}){
 if(modal.type==='connections')return <Connections {...{s,meta,outputs,room,open}}/>
 if(modal.type==='license')return <div className="form"><Wordmark/><p>Stage Prompt v{__VERSION__} · Aplikasi mandiri tanpa akun.</p><pre className="licenses">{document.getElementById('licenses')?.content.textContent}</pre></div>
 if(modal.type==='desktop')return <div className="form"><button className="soft" onClick={()=>open({type:'help'})}>Panduan penggunaan</button><button className="soft" onClick={()=>window.showStageIntro(true)}>Lihat splash screen</button><button className="soft" onClick={installDemo}>Tambahkan room demo</button><button className="soft" onClick={()=>open({type:'alloutputs'})}>Semua output</button>{!s.deleted&&<button className="soft" onClick={()=>open({type:'settings'})}>Pengaturan · {s.name}</button>}<button className="soft" onClick={()=>open({type:'license'})}>Lisensi komponen</button></div>
 if(modal.type==='alloutputs')return <div className="form">{rooms.filter(r=>!r.deleted).map(r=><div key={r.rid}><b>{r.name}</b><div className="filebuttons">{roles.map(([id,name])=><button key={id} className="smallbtn" onClick={()=>shareFor(r.rid,id)}>{name}</button>)}</div></div>)}</div>
 if(modal.type==='shortcuts')return <div className="form">{[['Space','Mulai / jeda'],['←','Reset / sesi sebelumnya'],['→','Sesi berikutnya'],['R','Reset'],['B','Blackout'],['F','Flash'],['+ / −','Tambah / kurangi 1 menit'],['Esc','Sembunyikan pesan']].map(([k,l])=><div className="row spread" key={k}><kbd>{k}</kbd>{l}</div>)}</div>
 if(modal.type==='logs')return <div className="form">{!s.log?.length?<p>Belum ada aktivitas di room ini.</p>:s.log.slice().reverse().map((a,i)=><div className="row spread" key={i}><small>{new Date(a.at).toLocaleTimeString('id-ID')}</small><span>{a.text}</span></div>)}</div>
 return <div className="form"><b>Rooms</b><p>Pilih Open untuk masuk ke Controller. Tekan Rooms untuk kembali. Dengan tombol Folder, Anda dapat mengelompokkan acara. Pilih ikon kisi atau daftar untuk mengatur tampilan.</p><b>Output Links</b><p>Gunakan Viewer untuk layar pembicara. Customize mengatur tampilan dan logo. Tambah output untuk menyimpan desain. Identifier memberi nama layar. Delay menunda tampilan hingga 60 detik.</p><b>Web dan offline</b><p>Untuk satu laptop, buka HTML langsung atau gunakan folder web pada server statis. Semua tab pada browser dan alamat yang sama berbagi data. Gunakan menu instalasi browser pada localhost atau HTTPS untuk memasang versi web. Di iPhone, buka alamat web melalui Safari lalu pilih Bagikan dan Tambahkan ke Layar Utama. Ekspor JSON sebelum berpindah perangkat.</p><b>WiFi</b><p>Ekstrak paket Stage Prompt di komputer, jalankan program sesuai sistem operasi, lalu hubungkan semua perangkat ke jaringan lokal yang sama. Gunakan Link &amp; QR di Output Links. Versi HTML mandiri hanya untuk satu komputer.</p><button className="soft" onClick={()=>open({type:'shortcuts'})}>Keyboard shortcuts</button></div>
}
function DelayedStage({s,now,opts={},...rest}){
 const records=useRef([]),delay=1000*Math.min(60,Math.max(0,+opts.delay||0)),at=now-delay
 const q=records.current
 if(q.at(-1)?.s!==s)q.push({s,now})
 while(q.length>1&&q[1].now<=at)q.shift()
 const state=delay?q[0].s:s
 const shown=advance(state,at)
 return <Stage {...rest} s={shown} t={read(shown,at)} now={at} opts={opts}/>
}
function Modal({title,close,children}){
 const d=useRef(null)
 useEffect(()=>{const el=d.current;el.showModal();return ()=>el.close()},[])
 return <dialog className={title==='Output Links'?'outputs':''} ref={d} onCancel={close} onClick={e=>{if(e.target===d.current)close()}}><div className="inside"><div className="row spread"><h2>{title==='Output Links'&&<Monitor/>}{title}</h2><Button label="Tutup" onClick={close}><X/></Button></div>{children}</div></dialog>
}
function Code({url}){
 const qr=useMemo(()=>{const q=new QRCode(0,0);q.addData(url);q.make();return q},[url])
 const n=qr.getModuleCount()
 return <svg className="qr" viewBox={[-4,-4,n+8,n+8].join(' ')} shapeRendering="crispEdges" aria-label="Kode QR"><rect x="-4" y="-4" width={n+8} height={n+8} fill="#fff"/><path fill="#050605" d={qr.modules.map((r,y)=>r.map((c,x)=>c?'M'+x+' '+y+'h1v1h-1z':'').join('')).join('')}/></svg>
}
const edits=role=>['control','operator','moderator'].includes(role)
const query=new URLSearchParams(location.search)
// Use one short URL for all logo instances in the embedded file.
const wordmark=(()=>{
 const src=document.getElementById('sp-logo').getAttribute('src')
 if(!src.startsWith('data:')||!URL.createObjectURL)return src
 const bytes=Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0))
 return URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
})()
function Wordmark(){return <span className="wordmark"><img src={wordmark} alt="Stage Prompt" draggable="false"/><img src={wordmark} alt="" aria-hidden draggable="false"/></span>}
function Miniature({role,t,s}){
 if(role==='stage'||role==='transparent')return <div className={'tiny '+role}><b>{t.display}</b></div>
 return <div className={'tiny '+role}>{role!=='agenda'&&<div className="mtop">{t.time}</div>}<div className="mlist">{[0,1,2,3,4].map(i=><b key={i}/>)}</div>{['control','moderator'].includes(role)&&<div className="mcues"><b/><b/><b/></div>}</div>
}
function Preview({s,t,now,opts={},transparent=false}){
 const v=opts,fill=t.color==='var(--lime)'?(v.fg||'white'):t.color
 return <div className={'preview '+(transparent?'transbg':'')} style={{backgroundColor:transparent?'':v.bg,transform:mirrorStyle(v)}}>
 {s.blackout?<span className="blacklabel">Blackout</span>:<>
  {s.msg?.fullscreen?<div className="pfull"><Notice now={now} msg={s.msg}/></div>:<>
  <div className="pname"><span>{!v.hideLogo&&(v.logo?<img className="brandpic" src={v.logo}/>:<Wordmark/>)}</span><b>{!v.hideTitle&&t.item.title}</b><span>{t.showClock?formatClock(s,wallClock(now,v.zone||s.zone)):''}</span></div>
  <div key={t.item.id+t.phase+s.flashAt} className={'pnum '+t.pulseClass} style={{fontSize:'min('+((s.msg?23:34)*(v.size||100)/100)+'cqw,'+(162*(v.size||100)/100/(shortTime(t.display).length||5))+'cqw)',color:fill}}>{t.item.mode==='clock'?wallClock(now,opts.zone||s.zone):shortTime(t.display)}</div>
  <Notice now={now} msg={s.msg}/>
  <div className="speaker">{!v.hidePerson&&t.item.person}</div>
  <div className="pbar" style={{display:v.hideBar?'none':undefined,'--a':Math.max(0,100*(1-t.yellow/t.total))+'%','--b':Math.max(0,100*(1-t.red/t.total))+'%'}}><span style={{width:100-t.progress+'%'}}/></div>
 </>}</>}
 </div>
}
function Share({meta,notify,popup,s,t,now,room,open,initialRole,write,admin}){
 const [selected,choose]=useState(initialRole||'stage'),[host,pick]=useState(meta.hosts?.find(h=>h===savedHost())||''),[qr,show]=useState(false),[opts,set]=useState({}),field=useRef()
 const list=s.outputs||[],custom=list.find(x=>x.id===selected)
 const role=custom?.role||selected,view=['stage','transparent'].includes(role),label=custom?.name||roles.find(x=>x[0]===role)?.[1]||'Viewer'
 const base=standalone?location.href.split(/[?#]/)[0]:(host||meta.url||location.origin)+'/'
 const params=new URLSearchParams({view:role,room})
 if(custom)params.set('output',custom.id)
 if(view&&!custom)for(const k of ['hideLogo','mirror','hideTools','hideTitle','hidePerson','hideBar'])if(opts[k])params.set(k,'1')
 const keyed=!standalone&&(edits(role)||role==='ask'),key=meta.linkRoom===room&&meta.links?.[role]
 const url=keyed&&!key?'':base+'?'+params.toString()+(keyed?'#op='+key:'')
 function tab(id){setFlip('0');tools(false);choose(id);set(list.find(x=>x.id===id)||{});show(false)}
 async function save(copy){
  if(copy&&list.length>=30)return notify('Maksimal 30 output tambahan.')
  const out=cleanOutput({...opts,role,name:opts.name||label+' '+(list.length+1)})
  if(!copy)out.id=custom.id
  if(await write({...s,outputs:copy?[...list,out]:list.map(x=>x.id===out.id?out:x)})){
   set(out);choose(out.id);config(false);creating(false);notify('Output tersimpan.')
  }
 }
 async function del(){
  if(confirm('Hapus output ini? Tautan output ini akan berhenti.')&&await write({...s,outputs:list.filter(x=>x.id!==custom.id)})){tab('stage');config(false);creating(false)}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(finalLink)}catch{field.current.select();if(!document.execCommand('copy'))return notify('Salin tautan dari kolom yang dipilih.')}
  notify('Tautan disalin')
 }
 const dirty=custom&&Object.keys(opts).length>0&&JSON.stringify(custom)!==JSON.stringify(opts)
 const [customizing,config]=useState(false),[extra,more]=useState(false)
 const [device,nameDevice]=useState(''),[delay,lag]=useState('0'),[zone,zoneSet]=useState('')
 const [flip,setFlip]=useState('0'),[controls,tools]=useState(false)
 const [draft,creating]=useState(false)
 const upload=useRef()
 const changing={...opts,mirror:flip==='1'||flip==='3'||!!opts.mirror,flip:flip==='2'||flip==='3'||!!opts.flip,hideTools:controls||!!opts.hideTools,delay:Math.min(60,Math.max(0,Number(delay)||0)),zone,identifier:device}
 const ready=!(custom&&dirty)&&!draft&&!(!custom&&(opts.logo||opts.fg||opts.bg||opts.size||opts.name))
 const preview=s
 const sample={...t,display:'10:00',time:'10:00',total:600,yellow:180,red:30,color:'white',pulseClass:'',progress:100,showClock:false}
 function addOutput(){
  if(!view)tab('stage')
  set({...opts,name:'Viewer '+(list.length+1)});creating(true);config(true)
 }
 async function loadLogo(e){
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  if(f.size>150000||!['image/png','image/jpeg','image/webp'].includes(f.type))return notify('Pilih PNG, JPEG, atau WebP maksimal 150 KB.')
  const reader=new FileReader()
  reader.onload=()=>{set({...opts,logo:reader.result,hideLogo:false});config(true)}
  reader.readAsDataURL(f)
 }
 const link=new URL(url||location.href)
 if(device.trim())link.searchParams.set('device',device.trim())
 if(view){
  if(changing.delay)link.searchParams.set('delay',changing.delay)
  if(zone)link.searchParams.set('zone',zone)
  if(changing.mirror)link.searchParams.set('mirror','1')
  if(changing.flip)link.searchParams.set('flip','1')
  if(changing.hideTools)link.searchParams.set('hideTools','1')
 }
 const finalLink=url?link.href:''
 return <div className="sharebody">
 <div className="shareactions"><button onClick={addOutput}><Plus/> Add Output</button><Button label="Output menu" onClick={()=>more(!extra)}><MoreHorizontal/></Button>
 {extra&&<div className="pop"><button onClick={()=>{tab('ask');more(false)}}>Submit questions link</button><button onClick={()=>{open({type:'connections'})}}>Live Connections</button><button onClick={()=>open({type:'help'})}>Docs</button></div>}</div>
 <div className="outtabs">{[...roles.filter(x=>x[0]!=='ask'),...list.map(o=>[o.id,o.name]),...(role==='ask'?[['ask','Questions']]:[])].map(([id,title])=><button key={id} aria-pressed={id===selected} onClick={()=>{tab(id);config(false);creating(false);more(false)}}><Miniature role={list.find(x=>x.id===id)?.role||id} t={sample} s={s}/><span>{title}</span></button>)}</div>
 <div className="outcolumns">
 <div><p>{label} Preview</p>{view?<div className="livepreview"><Preview s={preview} t={t} now={now} opts={changing} transparent={role==='transparent'}/></div>:<Miniature role={role} t={sample} s={s}/>}
 {view&&<button className="smallbtn config" onClick={()=>config(!customizing)}><Pencil/> {customizing?'Link Options':'Customize'}</button>}
 </div>
 <div className="options">
 {view&&customizing?<><p>Customize Output</p>
 <label className="option">Name<input maxLength={35} placeholder={label+' '+(list.length+1)} value={opts.name||''} onChange={e=>set({...opts,name:e.target.value})}/></label>
 <div className="option">Color<div className="swatches">{[['fg','Timer','#ffffff'],['bg','BG','#100e10']].map(([k,l,c])=><label key={k}>{l}<input aria-label={l} type="color" value={opts[k]||c} disabled={role==='transparent'&&k==='bg'} onChange={e=>set({...opts,[k]:e.target.value})}/></label>)}</div></div>
 <label className="option">Size {opts.size||100}%<input type="range" min="40" max="100" value={opts.size||100} onChange={e=>set({...opts,size:+e.target.value})}/></label>
 <div className="outchecks">{[['hideTitle','Hide title'],['hidePerson','Hide speaker'],['hideBar','Hide progress'],['hideLogo','Hide logo']].map(([k,v])=><label key={k}><input type="checkbox" checked={!!opts[k]} onChange={e=>set({...opts,[k]:e.target.checked})}/>{v}</label>)}</div>
 <div className="filebuttons"><button className="smallbtn" onClick={()=>save(true)}><Plus/>{custom&&!draft?'Duplicate':'Add Output'}</button>{custom&&!draft&&<><button className="smallbtn" onClick={()=>save(false)}><Check/>Save</button><Button label="Delete output" onClick={del}><Trash2/></Button></>}</div>
 <small>Simpan untuk menerapkan desain pada tautan output.</small></>:<>
 <p>Output Options <span title="Konfigurasi tampilan">ⓘ</span><button onClick={()=>open({type:'help'})}>Docs <ExternalLink/></button></p>
 {view?<><div className="option">Logo <div className="buttons">{['Stage Prompt','Hidden','Custom'].map((x,i)=><button key={x} className={(opts.hideLogo?1:opts.logo?2:0)===i?'sel':''} onClick={()=>i===2?upload.current.click():set({...opts,hideLogo:i===1,logo:undefined})}>{x}</button>)}</div><input hidden type="file" ref={upload} accept="image/png,image/jpeg,image/webp" onChange={loadLogo}/></div>
 <label className="option">Room<input readOnly value={s.name}/></label></>:<p className="descript">{{control:'Dashboard lengkap untuk mengatur acara, timer dan pesan.',agenda:'Lihat jadwal, pembicara, dan sesi aktif.',moderator:'Pantau acara serta kelola pesan dan pertanyaan.',operator:'Kendalikan waktu dengan tombol besar dan papan angka.',ask:'Kirim pertanyaan untuk dipilih moderator. Nama peserta opsional.'}[role]}</p>}
 <p>Link Options <span title="Pengaturan berlaku untuk tautan ini">ⓘ</span></p>
 <label className="option">Identifier<input value={device} maxLength={40} onChange={e=>nameDevice(e.target.value)} placeholder="Enter device name (optional)"/></label>
 {view&&<><label className="option">Mirror<select value={flip} onChange={e=>{setFlip(e.target.value);if(opts.mirror||opts.flip)set({...opts,mirror:false,flip:false})}}><option value="0">Not mirrored</option><option value="1">Horizontal</option><option value="2">Vertical</option><option value="3">Horizontal + vertical</option></select></label>
 <label className="option">Delay<span className="delayinput"><input type="number" min="0" max="60" step=".1" value={delay} onChange={e=>lag(e.target.value)}/>Seconds</span></label>
 <label className="option">Timezone<select value={zone} onChange={e=>zoneSet(e.target.value)}><option value="">Room Default: {s.zone||Intl.DateTimeFormat().resolvedOptions().timeZone}</option>{zones.map(z=><option key={z}>{z}</option>)}</select></label>
 <label className="option">Hide<span><input type="checkbox" checked={controls} onChange={e=>tools(e.target.checked)}/> Hide controls overlay</span></label></>}
 {!standalone&&meta.hosts?.length>1&&<label className="option">Network<select value={host||meta.url} onChange={e=>pick(e.target.value)}>{meta.hosts.map(h=><option key={h}>{h}</option>)}</select></label>}
 {!ready&&<button className="smallbtn" onClick={()=>config(true)}>Save in Customize</button>}
 {!standalone&&edits(role)&&<small>Tautan khusus tim tepercaya.</small>}
 </>}
 </div></div>
 {qr&&finalLink&&<div className="qrover" onClick={()=>show(false)}><Code url={finalLink}/><button className="smallbtn">Tutup QR</button></div>}
 <div className="urlbar"><Link2/><input aria-label="Tautan output" readOnly ref={field} value={finalLink} placeholder="Menyiapkan tautan…" onClick={e=>e.target.select()}/><button disabled={!finalLink||!ready} onClick={copy}><Copy/>Copy</button></div>
 <div className="outfoot"><small>{standalone?'Local · This browser':meta.url} · {label}</small><span className="flex"/>{!standalone&&<button disabled={!finalLink||!ready} onClick={()=>base.includes('127.0.0.1')?notify('Sambungkan laptop ke WiFi lalu mulai ulang aplikasi.'):show(true)}><QrCode/>Link &amp; QR</button>}
 <button disabled={!finalLink||!ready} onClick={()=>{if(standalone&&location.protocol==='file:')popup(role,changing);else window.open(finalLink,'_blank','noopener,noreferrer')}}><ExternalLink/>Open Link</button></div>
 </div>
}
function FilePanel({s,create,write,close,notify,folder='',lobby=false}){
 const [draft,set]=useState(null),[csv,setCsv]=useState(false)
 async function load(e){
  const f=e.target.files[0];if(!f)return
  e.target.value='';set(null)
  try{
   if(f.size>1500000)throw Error('Maksimal ukuran berkas 1,5 MB.')
   const text=await f.text(),isCSV=/\.csv$/i.test(f.name)
   const doc=isCSV?parseCSV(text,f.name.replace(/\.csv$/i,'')):copyRoom(JSON.parse(text))
   setCsv(isCSV);set(doc)
  }catch(err){notify(err instanceof SyntaxError?'Gunakan JSON Stage Prompt atau CSV.':err.message)}
 }
 async function append(){
  if(s.items.length+draft.items.length>200)return notify('Maksimal 200 sesi per room.')
  if(await write({...s,items:s.items.concat(draft.items)}))close()
 }
 return <div className="form">
 {!lobby&&<><b>Ekspor · {s.name}</b><div className="filebuttons"><button className="soft" onClick={()=>exportRoom(s)}><Download/>Room JSON</button><button className="soft" onClick={()=>exportCSV(s)}>Timer CSV</button><button className="soft" onClick={()=>exportCSV(s,true)}>Pesan CSV</button></div></>}
 <label>Impor JSON Stage Prompt atau CSV<input type="file" accept=".json,.csv" onChange={load}/></label>
 <p>CSV memakai kolom Judul, Pembicara, Durasi, Mulai dan Catatan. Durasi berupa menit, MM:SS atau HH:MM:SS.</p>
 <button className="smallbtn" onClick={()=>exportCSV({...initial,name:'Contoh-rundown'})}><Download/>Contoh CSV</button>
 {draft&&<><label>Nama room<input maxLength={75} value={draft.name} onChange={e=>set({...draft,name:e.target.value})}/></label>
 <div className="importrows">{draft.items.map(x=><p key={x.id}><span>{x.title}</span> <b>{fmt(x.dur)}</b></p>)}</div>
 <small>{draft.items.length} timer · {draft.messages.length} pesan · {durations(sumDur(draft.items))}</small>
 {draft.items.some(i=>i.trigger==='scheduled')&&<p>Pemicu terjadwal disalin dalam keadaan nonaktif. Simpan kembali jam mulai untuk mengaktifkannya.</p>}
 <button className="primary" disabled={!draft.name.trim()} onClick={()=>create(draft.name,draft,folder)}>Buat room baru</button>
 {csv&&!lobby&&<button className="soft" onClick={append}>Tambahkan ke rundown aktif</button>}</>}
 </div>
}
const count=(n,label)=>n+' '+label+(n===1?'':'s')
function Rooms({s,rooms,change,meta,status,open,create,notify,room,now,folders,commit,folder,setFolder,shareFor,admin}){
 const web=useWebStatus()
 const [filter,search]=useState(''),[mode,setMode]=useState(()=>{try{return localStorage.getItem('pentas-web-mode')||'list'}catch{return 'list'}}),[sort,order]=useState('manual'),[dialog,edit]=useState(null),[trash,bin]=useState(false)
 const drag=useRef(null)
 useEffect(()=>{try{localStorage.setItem('pentas-web-mode',mode)}catch{}},[mode])
 const get=id=>folders.find(f=>f.id===id)
 const path=id=>{const parts=[];while(get(id)&&!parts.includes(get(id))){parts.unshift(get(id));id=get(id).parent}return parts}
 const breadcrumb=path(folder),folderOptions=folders.map(x=>[x.id,path(x.id).map(v=>v.name).join(' / ')])
 const go=id=>{setFolder(id);search('');bin(false)}
 const active=rooms.filter(r=>!r.deleted)
 const displayed=rooms.filter(r=>(trash?!!r.deleted:!r.deleted&&(r.folder||'')===folder)&&r.name.toLowerCase().includes(filter.toLowerCase())).sort((a,b)=>
  Number(!!b.pinned)-Number(!!a.pinned)||(sort==='name'?a.name.localeCompare(b.name,'id'):sort==='new'?(b.modified||0)-(a.modified||0):sort==='date'?(a.eventDate||'9999').localeCompare(b.eventDate||'9999'):(a.rank||0)-(b.rank||0)))
 const dirs=trash?[]:folders.filter(f=>(f.parent||'')===folder&&f.name.toLowerCase().includes(filter.toLowerCase())).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||a.name.localeCompare(b.name,'id'))
 const patch=(rid,vals)=>commit(rooms.map(x=>x.rid===rid?{...x,...vals,modified:Date.now()}:x),folders)
 async function submit(e){
  e.preventDefault()
  const d=dialog, name=e.target.elements.title.value.trim(),parent=e.target.elements.folder?.value||''
  if(!name)return notify('Isi nama dahulu.')
  if(d.kind==='folder'){
   if(folders.length>=150&&!d.id)return notify('Maksimal 150 folder.')
   const updated=d.id?folders.map(f=>f.id===d.id?{...f,name,parent}:f):[...folders,{id:uid(),name,parent}]
   if(await commit(rooms,updated))edit(null)
  }else if(d.kind==='room'){
   if(await patch(d.rid,{name,folder:parent}))edit(null)
  }else if(await create(name,d.copy?copyRoom(d.copy):{},parent))edit(null)
 }
 async function discard(x){
  if(x.deleted){
   if(x.rid==='main')return
   if(confirm('Hapus permanen “'+x.name+'” beserta rundown dan pesannya?'))await commit(rooms.filter(r=>r.rid!==x.rid),folders)
   return
  }
  if(!confirm('Pindahkan “'+x.name+'” ke Sampah? Timer dan semua output room ini akan berhenti.'))return
  await patch(x.rid,{...fresh(x),msg:null,items:x.items.map(i=>({...i,due:null})),deleted:true})
 }
 function reorder(target){
  const from=drag.current;drag.current=null
  if(!from||from===target.rid)return
  const group=displayed.filter(x=>!!x.pinned===!!target.pinned),i=group.findIndex(x=>x.rid===from),j=group.indexOf(target)
  if(i<0)return
  group.splice(j,0,...group.splice(i,1))
  commit(rooms.map(r=>group.includes(r)?{...r,rank:group.indexOf(r)+1}:r),folders)
 }
 const moveTo=id=>{if(drag.current)patch(drag.current,{folder:id});drag.current=null}
 const drop=id=>({onDragOver:e=>e.preventDefault(),onDrop:e=>{e.preventDefault();moveTo(id)}})
 const removeFolder=f=>{
  if(!confirm('Hapus folder “'+f.name+'”? Isi folder akan dipindahkan satu tingkat ke atas.'))return
  commit(rooms.map(r=>r.folder===f.id?{...r,folder}:r),folders.filter(x=>x!==f).map(x=>x.parent===f.id?{...x,parent:folder}:x))
 }
 return <main className={'rooms webrooms '+(trash||folder?'managing':'')}>
  <WebSidebar {...{meta,status,notify,open,active,shareFor,now,change,go,folder,trash,bin,rooms,dirs:folders,search,web}} mark={<Wordmark/>}/>
  <div className="mobweb"><Wordmark/><span className="flex"/><Button label="Panduan" onClick={()=>open({type:'help'})}><Info/></Button><Button label="Settings" onClick={()=>open({type:'desktop'})}><Settings/></Button></div>
  <section className="roomlist">
   <div className="row lobbytitle"><h1>{trash?'Sampah':get(folder)?.name||'Rooms'}</h1><span className="flex"/><button onClick={()=>open({type:'files',folder,lobby:true})}><Upload/>Import JSON</button><button className="smallbtn" onClick={()=>edit({kind:'new',parent:folder})}><Plus/>Create Room</button></div>
   <div className="roomtools">
    <label className="roomsearch"><input type="search" aria-label="Cari room" placeholder="Cari room…" value={filter} onChange={e=>search(e.target.value)}/><Search/></label>
    <button className="smallbtn newdir" onClick={()=>edit({kind:'folder',parent:folder})}><FolderPlus/>Folder</button>
    <select aria-label="Urutkan room" value={sort} onChange={e=>order(e.target.value)}><option value="manual">Urutan manual</option><option value="name">Nama A–Z</option><option value="date">Tanggal acara</option><option value="new">Terakhir diubah</option></select>
    <div className="buttons"><Button label="Daftar" aria-pressed={mode==='list'} onClick={()=>setMode('list')}><ListVideo/></Button><Button label="Kisi" aria-pressed={mode==='grid'} onClick={()=>setMode('grid')}><LayoutGrid/></Button></div>
   </div>
   <div className="crumbs"><button onClick={()=>go('')} {...drop('')}><Layers/>Semua room</button>{!trash&&breadcrumb.map(f=><React.Fragment key={f.id}><ChevronRight/><button {...drop(f.id)} onClick={()=>go(f.id)}>{f.name}</button></React.Fragment>)}<span className="flex"/><button aria-pressed={trash} onClick={()=>{bin(!trash);search('')}}><Trash2/>Sampah ({rooms.filter(r=>r.deleted).length})</button></div>
   {dirs.map(f=><div className="roomdir" key={f.id} {...drop(f.id)}><button onClick={()=>go(f.id)}><Folder/>{f.name}</button><Button label={'Sematkan folder '+f.name} aria-pressed={!!f.pinned} onClick={()=>commit(rooms,folders.map(x=>x===f?{...x,pinned:!x.pinned}:x))}><Pin/></Button><Button label={'Edit folder '+f.name} onClick={()=>edit({...f,kind:'folder'})}><Pencil/></Button><Button label={'Hapus folder '+f.name} onClick={()=>removeFolder(f)}><Trash2/></Button></div>)}
   <div className={'roomcards '+mode}>{displayed.map(r=>{
    const a=advance(r,now),v=read(a,now),movable=!trash&&sort==='manual'&&!filter
    return <article key={r.rid} draggable={movable} onDragStart={e=>{drag.current=r.rid;e.dataTransfer.setData('text/plain',r.rid)}} onDragEnd={()=>drag.current=null} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorder(r)}}>
     {mode==='list'&&!trash&&<button className="webthumb" aria-label={'Masuk '+r.name} onClick={()=>change(r.rid)}><Preview s={a} t={v} now={now}/></button>}
     <div className="row">{movable&&<GripVertical className="handle"/>}<h3>{r.pinned&&<Pin/>}{r.name}</h3><span className="flex"/>{trash?<button className="smallbtn" onClick={()=>patch(r.rid,{deleted:false})}>Pulihkan</button>:<button className="smallbtn" aria-label={'Buka '+r.name} onClick={()=>change(r.rid)}>Open</button>}</div>
     {mode==='grid'&&!trash&&<button className="previewbutton" title={'Buka '+r.name} onClick={()=>change(r.rid)}><Preview s={a} t={v} now={now}/></button>}
     <p className="roommeta">{[count(r.items.length,'Timer'),count((r.messages||defaults).length,'Message'),count(4+(r.outputs||[]).length,'Output'),zoneLabel(r)].join('  ·  ')}</p>
     {!trash&&(v.running||v.ms>0&&r.origin!=null)&&<div className={'roomlive '+(v.running?'live':'')}><i/>{v.status} · {v.item.title} <b>{v.time}</b></div>}
     <div className="roomactions"><span>{r.eventDate?new Date(r.eventDate+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'Tanpa tanggal'}</span><div className="tools">
     {!trash&&<><Button label={'Output '+r.name} onClick={()=>shareFor(r.rid,'stage')}><Monitor/></Button>
     <Button label={(r.pinned?'Lepas pin ':'Sematkan ')+r.name} aria-pressed={!!r.pinned} onClick={()=>patch(r.rid,{pinned:!r.pinned})}><Pin/></Button>
     <Button label={'Ubah atau pindah '+r.name} onClick={()=>edit({kind:'room',rid:r.rid,name:r.name,parent:r.folder})}><Pencil/></Button>
     <Button label={'Duplikat '+r.name} onClick={()=>edit({kind:'new',name:(r.name.slice(0,65)+' · Salinan'),parent:folder,copy:a})}><Copy/></Button></>}
     <Button label={'Ekspor '+r.name} onClick={()=>exportRoom(a)}><Download/></Button>
     {(!trash||r.rid!=='main')&&<Button label={'Hapus '+r.name} onClick={()=>discard(r)}><Trash2/></Button>}</div></div>
    </article>})}</div>
   {!displayed.length&&!dirs.length&&<div className="emptyrooms">{filter?'Tidak ada hasil pencarian.':trash?'Sampah kosong.':'Belum ada room dalam folder ini.'}</div>}
  </section>
  {dialog&&<Modal title={dialog.kind==='folder'?(dialog.id?'Edit folder':'Buat folder'):dialog.kind==='room'?'Ubah room':dialog.copy?'Duplikat room':'Buat Room'} close={()=>edit(null)}>
   <form className="form" onSubmit={submit}><label>{dialog.kind==='folder'?'Nama folder':'Nama room'}<input name="title" autoFocus maxLength={75} required defaultValue={dialog.name||''}/></label>
   <label>Lokasi<select name="folder" defaultValue={dialog.parent||''}><option value="">Semua room</option>{folderOptions.filter(([id])=>!dialog.id||!path(id).some(f=>f.id===dialog.id)).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
   {dialog.copy&&<p>Rundown, pesan, dan pengaturan output akan disalin. Timer kembali ke awal. Jadwal otomatis perlu diaktifkan kembali.</p>}
   <button className="primary">{dialog.copy?'Duplikat':dialog.kind==='new'?'Buat dan buka':dialog.kind==='folder'&&!dialog.id?'Buat folder':'Simpan'}</button></form>
   {null}</Modal>}
 </main>
}
function Cue({s,write,m,i,open,notify}){
 const [text,draft]=useState(m.text),on=s.msg?.id===m.id
 const ref=useRef(null)
 useEffect(()=>{if(document.activeElement!==ref.current)draft(m.text)},[m.text])
 const change=(patch={},show=on)=>{
  const {fullscreen:legacy,flashAt,...draftMessage}=m
  const {fullscreen,...val}={...draftMessage,text:text.trim(),...patch}
  if(!val.text&&on&&!show)return write({...s,msg:null})
  if(!val.text)return notify('Tulis pesan dahulu.')
  write({...s,messages:(s.messages||defaults).map(x=>x.id===m.id?val:x),msg:show?{...val,fullscreen:fullscreen??(on&&!!s.msg.fullscreen)}:on?null:s.msg})
 }
 return <div className={'cue '+(on?'on':'')}>
  <button className="cueno" title="Edit atau hapus pesan" onClick={()=>open({type:'message',id:m.id})}>{m.question?'?':i+1}</button>
  <div className="cuebody">
   <textarea ref={ref} aria-label={'Pesan '+(i+1)} value={text} maxLength={160} onChange={e=>draft(e.target.value)} placeholder="Enter message ..." onBlur={e=>{if(!e.currentTarget.closest('.cue').contains(e.relatedTarget)&&text.trim()!==m.text&&text.trim())change()}} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();change({},true)}}}/>
   <div className="cuefoot">
    {[0,1,3].map(j=><button key={j} title={['Putih','Hijau','','Merah'][j]} aria-pressed={m.color===colors[j]} style={{color:['#fff','#00b35d','','#f11'][j]}} onClick={()=>change({color:colors[j]})}>A</button>)}
    <button title="Tebal" aria-pressed={!!m.bold} onClick={()=>change({bold:!m.bold})}><b>B</b></button>
    <button title="Huruf besar" aria-pressed={!!m.caps} onClick={()=>change({caps:!m.caps})}>aA</button>
    <span className="flex"/>
    <div className="buttons"><button className="showmsg" onClick={()=>change({fullscreen:false},!on)}><i/>{on?'Hide':'Show'}</button><Button label="Pesan layar penuh" onClick={()=>change({fullscreen:!on||!s.msg.fullscreen},true)} aria-pressed={on&&!!s.msg.fullscreen}><Maximize/></Button></div>
   </div>
  </div>
 </div>
}
function Messages({s,write,open,notify,now,admin}){
 const list=s.messages||defaults
 const [selecting,set]=useState(false),[ids,mark]=useState([])
 const batch=async()=>{if(!ids.length||!confirm('Hapus pesan yang dipilih?'))return;if(await write({...s,messages:list.filter(m=>!ids.includes(m.id)),msg:ids.includes(s.msg?.id)?null:s.msg})){set(false);mark([])}}
 return <aside className="messages pane">
  <div className="headbar"><h2>Messages</h2><button className="muted" onClick={()=>{set(!selecting);mark([])}}>{selecting?'Cancel':'Select'}</button><span className="flex"/>
  {selecting?<Button label="Hapus pilihan" disabled={!ids.length} onClick={batch}><Trash2/></Button>:<button className="quickbtn" disabled={!s.msg} onClick={()=>write({...s,msg:{...s.msg,flashAt:now}})}><Zap/>Flash</button>}</div>
  <div className="scroll msgs">
   {list.map((m,i)=>selecting?<label key={m.id} className="checkline"><input type="checkbox" checked={ids.includes(m.id)} onChange={()=>mark(ids.includes(m.id)?ids.filter(x=>x!==m.id):[...ids,m.id])}/>{m.text}</label>:<Cue key={m.id} {...{s,write,m,i,open,notify}}/>)}
   <button className="smallbtn addmsg" onClick={()=>open({type:'message'})}><Plus/>Add Message</button>
   {admin&&<button className="moderatorlink" onClick={()=>open({type:'share',role:'ask'})}>Submit questions link</button>}
   {admin&&<button className="moderatorlink" onClick={()=>open({type:'share',role:'moderator'})}>Output moderator</button>}
  </div>
 </aside>
}
function Toggle({value,change,label}){
 return <button type="button" role="switch" aria-checked={!!value} onClick={()=>change(!value)} className="toggle">{label}<i/></button>
}
function SettingsForm({s,save,notify,open,admin}){
 const [d,edit]=useState({...s}),file=useRef()
 const field=(key,v)=>edit(prev=>({...prev,[key]:v}))
 const submit=e=>{
  e.preventDefault()
  if(!d.name.trim())return notify('Isi nama acara.')
  if(+d.red>+d.yellow)return notify('Batas merah harus lebih kecil dari batas kuning.')
  save({...s,name:d.name.trim(),zone:d.zone||'',hour12:!!d.hour12,yellow:+d.yellow,red:+d.red,overtime:d.overtime||'minus',auto:d.auto,clock:d.clock,showNext:d.showNext})
 }
 return <form className="form" onSubmit={submit}>
  <label>Nama acara<input required maxLength={75} value={d.name} onChange={e=>field('name',e.target.value)}/></label>
  <div className="fields">{[['yellow','Kuning'],['red','Merah']].map(([key,label],idx)=><label key={key}><span className="row"><i className="dot" style={{background:colors[idx+2]}}/>{label} (detik tersisa)</span><input type="number" min="0" max="359999" required value={d[key]} onChange={e=>field(key,e.target.value)}/></label>)}</div>
  <label>Timezone<select value={d.zone||''} onChange={e=>field('zone',e.target.value)}><option value="">Waktu perangkat</option>{zones.map(z=><option key={z}>{z}</option>)}</select></label>
  <Toggle label="12 hour clock (AM / PM)" value={!!d.hour12} change={v=>field('hour12',v)}/>
  <label>Setelah hitung mundur habis<select value={d.overtime||'minus'} onChange={e=>field('overtime',e.target.value)}><option value="minus">Lanjut · −00:01</option><option value="plus">Lanjut · +00:01</option><option value="hold">Tahan angka di 00:00</option></select></label>
  <div className="group">{[['auto','Mulai sesi berikutnya otomatis'],['clock','Jam di layar pembicara'],['showNext','Sesi berikutnya di layar pembicara']].map(([k,label])=><Toggle key={k} value={d[k]} change={v=>field(k,v)} label={label}/>)}</div>
  {admin&&<button type="button" className="soft" onClick={()=>open({type:'files'})}><Download/>Impor dan ekspor</button>}
  <button className="primary">Simpan pengaturan</button>
 </form>
}
function Editor({s,id,copy,save,notify}){
 const idx=s.items.findIndex(i=>i.id===id),it=s.items[idx]||copy||{title:'',person:'',mode:'down',dur:300}
 const [value,update]=useState({heading:'',custom:it.warn!=null,warn:s.yellow,urgent:s.red,yellowPulse:0,redPulse:0,endPulse:0,notes:'',trigger:'default',at:s.eventTime||'09:00',...it,h:Math.floor(it.dur/3600),m:Math.floor(it.dur/60)%60,sec:it.dur%60})
 const field=k=>({value:value[k],onChange:e=>update({...value,[k]:e.target.value})})
 function submit(e){
  e.preventDefault()
  const {h,m,sec,title,person,mode}=value,dur=h*3600+m*60+Number(sec)
  if(!title.trim()||dur<1)return notify('Isi nama sesi dan durasi minimal 1 detik.')
  if(id&&idx<0)return notify('Sesi ini telah dihapus.')
  if(!id&&s.items.length>=200)return notify('Maksimal 200 sesi.')
  const {trigger,at}=value
  const item=arm({title:title.trim(),person:person.trim(),heading:value.heading.trim(),notes:value.notes.trim(),mode,dur,id:id||uid(),trigger,at},s.eventDate,Date.now(),s.zone),items=[...s.items]
  if(value.custom){
   if(+value.urgent>+value.warn)return notify('Batas merah harus lebih kecil dari batas kuning.')
   item.warn=+value.warn;item.urgent=+value.urgent
  }
  for(const k of ['yellowPulse','redPulse','endPulse'])item[k]=+value[k]
  item.warnBell=!!value.warnBell
  if(trigger==='scheduled'&&!item.due&&(!id||it.trigger!=='scheduled'||it.at!==at))return notify('Atur tanggal acara di Room › Jadwal acara dan pilih jam yang akan datang.')
  if(item.due&&items.some(x=>x.id!==id&&x.due===item.due))return notify('Jam mulai ini sudah dipakai timer lain.')
  if(id)items[idx]=item;else items.push(item)
  save({...s,items})
 }
 function move(to){
  const items=s.items.slice();items.splice(to,0,...items.splice(idx,1));save({...s,items,index:items.indexOf(s.items[s.index])})
 }
 function remove(){
  if(!confirm('Hapus sesi “'+it.title+'”'+(idx===s.index?' dan hentikan timer':'')+'?'))return
  const items=s.items.filter(i=>i.id!==id)
  save({...((idx===s.index)?select(s,Math.min(idx,items.length-1)):{...s,index:items.indexOf(s.items[s.index])}),items})
 }
 return <form className="form" onSubmit={submit}>
  <label>Nama sesi<input {...field('title')} placeholder="Contoh: Presentasi tim" maxLength="70" required autoFocus/></label>
  <label>Pembicara<input {...field('person')} maxLength="55" placeholder="Nama atau jabatan (opsional)"/></label>
  <div className="fields">{[['h','Jam'],['m','Menit'],['sec','Detik']].map(([k,n])=><label key={k}>{n}<input type="number" min={0} max={k==='h'?99:59} required {...field(k)}/></label>)}</div>
  <label>Heading<input maxLength={64} {...field('heading')} placeholder="Judul kelompok (opsional)"/></label>
  <label>Catatan operator<textarea rows="2" maxLength={500} {...field('notes')}/></label>
  <label>Mode timer<select {...field('mode')}>{Object.entries(modes).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
  <label>Pemicu mulai<select {...field('trigger')}>
   <option value="default">Ikuti room ({s.auto?'otomatis':'manual'})</option>
   <option value="manual">Manual</option>
   <option value="linked">Tertaut · mulai saat sesi sebelumnya habis</option>
   <option value="scheduled">Terjadwal · mulai pada jam tertentu</option>
  </select></label>
  {value.trigger==='scheduled'&&<label>Jam mulai · {s.eventDate||'Atur tanggal di Room › Jadwal acara'}<input type="time" step="1" required {...field('at')}/></label>}
  <details className="alerts"><summary>Peringatan, flash dan bel</summary>
   <Toggle label="Atur batas khusus sesi ini" value={value.custom} change={custom=>update({...value,custom})}/>
   {value.custom&&<div className="fields"><label>Kuning (detik)<input required type="number" min="0" max="359999" {...field('warn')}/></label><label>Merah (detik)<input required type="number" min="0" max="359999" {...field('urgent')}/></label></div>}
   <div className="fields">{[['yellowPulse','Kuning'],['redPulse','Merah'],['endPulse','Habis']].map(([k,l])=><label key={k}>Flash {l}<select {...field(k)}>{[0,1,2,3,-1].map(n=><option value={n} key={n}>{n===-1?'Terus':n?n+'×':'Mati'}</option>)}</select></label>)}</div>
   <Toggle label="Bel saat kuning dan merah" value={!!value.warnBell} change={warnBell=>update({...value,warnBell})}/>
   <small>Aktifkan ikon suara pada perangkat yang akan membunyikan bel.</small>
  </details>
  {id&&idx>=0&&<div className="row">
   <Button label="Naikkan sesi" disabled={!idx} className="soft" onClick={()=>move(idx-1)}><ChevronUp/></Button>
   <Button label="Turunkan sesi" disabled={idx===s.items.length-1} className="soft" onClick={()=>move(idx+1)}><ChevronDown/></Button>
   <button type="button" className="soft" disabled={s.items.length>=200} onClick={()=>{let items=s.items.slice();items.splice(idx+1,0,{...it,id:uid(),...(it.trigger==='scheduled'?{trigger:'manual',due:null}:{})});save({...s,items,index:items.indexOf(s.items[s.index])})}}><Copy/>Duplikat</button>
   <Button label="Hapus sesi" className="danger" disabled={s.items.length===1} onClick={remove}><Trash2/></Button>
  </div>}
  <button className="primary">{id?'Simpan perubahan':'Tambah timer'}</button>
 </form>
}
const planned=s=>s.eventTime??'09:00'
const dayTime=seconds=>fmt(((Math.floor(seconds)%86400)+86400)%86400,true)
function Schedule({s,save}){
 const [date,dateSet]=useState(s.eventDate||''),[time,setTime]=useState(planned(s))
 return <form className="form" onSubmit={e=>{e.preventDefault();save({...s,eventDate:date,eventTime:time,items:s.items.map(i=>date===s.eventDate?i:arm(i,date,Date.now(),s.zone))})}}>
 <label>Tanggal acara<input type="date" value={date} onChange={e=>dateSet(e.target.value)}/></label>
 <label>Jam mulai acara<input type="time" step="1" value={time} onChange={e=>setTime(e.target.value)}/></label>
 <p>Kosongkan jam agar jadwal mengikuti waktu mulai aktual. Setel pemicu Terjadwal pada masing-masing timer untuk memulai otomatis pada tanggal ini.</p>
 <button className="primary">Simpan jadwal</button></form>
}
function MessageEdit({s,save,notify,id}){
 const list=s.messages||defaults,base=list.find(m=>m.id===id)
 const [m,set]=useState(base||{id:uid(),text:'',color:colors[0],flash:false,bold:false})
 function commit(show){
  if(!m.text.trim())return notify('Isi pesan terlebih dahulu.')
  if(!id&&list.length>=160)return notify('Maksimal 160 pesan.')
  const {fullscreen,flashAt,...item}={...m,text:m.text.trim()}
  save({...s,messages:id?list.map(x=>x.id===id?item:x):[...list,item],msg:show?item:s.msg?.id===item.id?{...item,fullscreen:s.msg.fullscreen}:s.msg})
 }
 return <form className="form" onSubmit={e=>{e.preventDefault();commit(false)}}>
 <label>Pesan untuk pembicara<textarea autoFocus rows="3" required maxLength={160} value={m.text} onChange={e=>set({...m,text:e.target.value})} placeholder="Tulis pesan di sini…"/></label>
 <div className="row spread"><div className="colors">{colors.map((c,i)=><button type="button" key={c} title={['Putih','Hijau','Kuning','Merah'][i]} aria-pressed={m.color===c} style={{backgroundColor:c}} onClick={()=>set({...m,color:c})}>{m.color===c&&<Check/>}</button>)}</div><small>{m.text.length}/160</small></div>
 <div className="group"><Toggle label="Teks tebal" value={m.bold} change={bold=>set({...m,bold})}/><Toggle label="Kedipkan pesan" value={m.flash} change={flash=>set({...m,flash})}/></div>
 <div className="fields"><button className="soft">Simpan</button><button type="button" className="primary" onClick={()=>commit(true)}><Send/>Tampilkan</button></div>
 {base&&<button type="button" className="delete" onClick={()=>{if(confirm('Hapus pesan ini?'))save({...s,messages:list.filter(x=>x.id!==id),msg:s.msg?.id===id?null:s.msg})}}><Trash2/>Hapus pesan</button>}
 </form>
}
function MonitorPane({admin,room,s,t,now,status,meta,outputs,open,write,popup,run,reset,adjust,choose,audio,sound,info,notify}){
 const [drag,seek]=useState(null),[steps,setSteps]=useState(false)
 const seconds=drag??t.ms/1000,rest=t.total-seconds,part=100*Math.min(1,seconds/t.total)
 const visible=standalone&&location.protocol==='file:'?Object.values(outputs).filter(w=>w&&!w.closed&&w.roomId===room).length:meta.screens||0
 const scrubPreview=drag===null?t:read({...s,elapsed:seconds*1000,start:null},now)
 useEffect(()=>seek(null),[t.item.id])
 
 function commit(e){
  if(drag===null)return
  write({...s,elapsed:Math.round(+e.currentTarget.value*1000),start:t.running?now:null});seek(null)
 }
 function clear(){
  if(confirm('Kembali ke timer pertama dan hapus progres acara? Durasi terkini dan pesan tetap tersimpan.'))write(fresh(s))
 }
 const first=t.total?Math.max(0,100*(1-t.yellow/t.total)):0,second=Math.max(0,100*(1-t.red/t.total))
 const out=()=>open({type:'share'})
 const preciseValue=rest
 const precise=(preciseValue<0?'−':'')+fmt(Math.floor(Math.abs(preciseValue)))+'.'+Math.floor(Math.abs(preciseValue)*10+1e-6)%10
 const [detail,details]=useState(false)
 return <aside className="control pane">
  <div className="headbar"><h2>Dashboard</h2><span className="flex"/><Button label="Pengaturan acara" onClick={()=>open({type:'settings'})}><ChevronDown/></Button>{admin&&<button className="outputbtn" onClick={out}><Monitor/>Output Links</button>}</div>
  <div className="scroll controllerScroll">
   <button className="previewbutton" title="Buka layar pembicara" aria-label="Buka layar pembicara" onClick={()=>standalone?popup('stage'):window.open('/?view=stage&room='+room,'_blank','noopener')}><Preview s={s} t={scrubPreview} now={now}/></button>
   <div className="precise"><button title="On Air" aria-pressed={!!s.onAir} onClick={()=>write({...s,onAir:!s.onAir})}>ON AIR</button><span className="digitsmall"><i className={t.running?'reddot':''}/>{shortTime(precise)}</span></div>
   <div className="scrub">
    <div className="sides">{Array.from({length:6},(_,i)=><span key={i}>{fmt(t.total*(isUp(t.item)?i:6-i)/6)}</span>)}</div>
    <div className="ruler" style={{'--a':first+'%','--b':second+'%','--pos':part+'%'}}>
     <div className="elapsedband"/><i/>
     <input type="range" aria-label="Posisi waktu" min="0" max={t.total} step="0.1" value={Math.min(seconds,t.total)} onInput={e=>seek(+e.currentTarget.value)} onPointerUp={commit} onKeyUp={commit} onPointerCancel={()=>seek(null)} onBlur={commit}/>
    </div>
   </div>
   <div className="transportline">
    <div className="buttons"><Button label="Kurangi durasi" onClick={()=>setSteps(steps===-1?0:-1)}><ChevronDown/></Button><button aria-label="Kurangi satu menit" onClick={()=>adjust(-60)}>−1m</button></div>
    <Button label={t.running||t.ms?'Atur ulang sesi aktif':'Sesi sebelumnya'} disabled={!s.index&&!t.running&&!t.ms} onClick={()=>reset(true)}><SkipBack fill="currentColor"/></Button>
    <Button label={t.running?'Jeda':t.ms?'Lanjut':'Mulai'} className={t.running?'pausebtn':'go'} onClick={run}>{t.running?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</Button>
    <Button label="Sesi berikutnya" disabled={s.index===s.items.length-1} onClick={()=>write(goNext(s,now))}><SkipForward fill="currentColor"/></Button>
    <div className="buttons"><button aria-label="Tambah satu menit" onClick={()=>adjust(60)}>+1m</button><Button label="Tambah durasi" onClick={()=>setSteps(steps===1?0:1)}><ChevronDown/></Button></div>
   </div>
   {!!steps&&<div className="stepselect">{[600,300,30,10,1].map(n=><button key={n} onClick={()=>{adjust(n*steps);setSteps(0)}}>{steps===1?'+':'−'}{n>=60?n/60+'m':n+'d'}</button>)}</div>}
   <div className="timing">
    <div className="timingTitle"><Clock3/>{formatClock(s,wallClock(now,s.zone))} <span>{(s.zone||Intl.DateTimeFormat().resolvedOptions().timeZone).replaceAll('_',' ')}</span></div>
    <div className="timingEnd"><button title="Jadwal acara" onClick={()=>open({type:'schedule'})}>Cue finish<small>{formatClock(s,dayTime(info.starts[s.index]+t.item.dur))}</small><b>{formatClock(s,dayTime(info.finish))}</b></button><button title="Rincian waktu" onClick={()=>details(!detail)}>Over / Under<small>{info.delta===0?'Sesuai durasi':info.delta>0?'Lebih lama':'Lebih cepat'}</small><b className={info.delta>0?'late':''}>{info.delta>0?'+':''}{fmt(info.delta,true)}</b></button></div>
    <button className="detailtoggle" aria-label="Rincian waktu" onClick={()=>details(!detail)}>{detail?<ChevronUp/>:<ChevronDown/>}</button>
    {detail&&<div className="detailtime"><p>Rencana selesai <b>{dayTime(info.plannedEnd)}</b></p><p>Estimasi selesai <b>{dayTime(info.estimatedEnd)}</b></p><button onClick={clear}><RotateCcw/>Ulangi acara</button></div>}
   </div>
   <button className="connections" disabled={!admin} onClick={()=>open({type:'connections'})}>Live Connections <span>{visible}</span><span className="flex"/><ChevronRight/></button>
   <div className="signature"><Wordmark/><span>·</span><span>{standalone?'Lokal':status}</span><span className="flex"/><Wifi/></div>
  </div>
 </aside>
}
function TimerPane({reset,s,t,now,open,write,choose,run,info,notify}){
 const [selected,mark]=useState(null),[compact,fold]=useState(false),[more,menu]=useState(false)
 const [collapsed,collapse]=useState([]),[follow,following]=useState(true)
 const drag=useRef(),activeRow=useRef(),scroller=useRef()
 useEffect(()=>{
  const row=activeRow.current,el=scroller.current
  if(!row||!el||!follow)return
  if(s.index&&t.item.heading){el.scrollTop=Math.max(0,row.offsetTop-30);return}
  if(row.offsetTop<el.scrollTop||row.offsetTop+row.offsetHeight>el.scrollTop+el.clientHeight)el.scrollTop=Math.max(0,row.offsetTop-70)
 },[t.item.id,follow])
 function move(e,i){
  e.preventDefault()
  const from=drag.current;drag.current=null
  if(from==null||from===i)return
  const items=s.items.slice();items.splice(i,0,...items.splice(from,1))
  write({...s,items,index:items.indexOf(t.item)})
 }
 const shortcut=(idx,play=false)=>{
  if(selected){const id=s.items[idx].id;mark(selected.includes(id)?selected.filter(v=>v!==id):[...selected,id]);return}
  if(idx===s.index){if(play)run();return}
  choose(idx,play)
 }
 async function batch(remove){
  if(!selected.length)return
  if(remove&&selected.length===s.items.length)return notify('Sisakan minimal satu timer.')
  if(remove&&!confirm('Hapus '+selected.length+' timer yang dipilih?'))return
  const items=s.items.flatMap(it=>!selected.includes(it.id)?[it]:remove?[]:[it,{...it,id:uid(),...(it.trigger==='scheduled'?{trigger:'manual',due:null}:{})}])
  if(items.length>200)return notify('Maksimal 200 timer.')
  const index=items.indexOf(t.item)
  if(await write(index===-1?{...fresh(s),items}:{...s,index,items}))mark(null)
 }
 const add=()=>open({type:'edit'})
 const dat=s.eventDate?new Date(s.eventDate+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}):'Tanggal acara'
 return <section className="timerpane pane">
  <div className="headbar">
   <h2>Timers</h2>
   <button className="muted" onClick={()=>mark(selected?null:[])}>{selected?'Cancel':'Select'}</button>
   <span className="flex"/>
   {selected?<><span>{selected.length} dipilih</span><Button label="Duplikat pilihan" disabled={!selected.length} onClick={()=>batch(false)}><Copy/></Button><Button label="Hapus pilihan" disabled={!selected.length} onClick={()=>batch(true)}><Trash2/></Button></>:<>
    <button className={'quickbtn '+(s.blackout?'engaged':'')} aria-pressed={!!s.blackout} onClick={()=>write({...s,blackout:!s.blackout})}><i/>Blackout</button>
    <button className="quickbtn" disabled={!!s.blackout} onClick={()=>write({...s,flashAt:now})}><Zap/>Flash</button>
    <Button label="Menu timer" onClick={()=>menu(!more)}><MoreHorizontal/></Button>
   </>}
   {more&&<div className="pop"><button onClick={()=>{following(!follow);menu(false)}}>{follow?'✓ ':''}Follow active timer</button><button onClick={()=>{write({...s,flashScreen:!s.flashScreen});menu(false)}}>{s.flashScreen?'✓ ':''}Flash whole screen</button><button onClick={()=>{collapse(collapsed.length?[]:s.items.filter(i=>i.heading).map(i=>i.id));menu(false)}}>{collapsed.length?'Expand':'Collapse'} groups</button><button onClick={()=>{open({type:'schedule'});menu(false)}}><CalendarDays/>{dat}</button><button onClick={()=>{add();menu(false)}}><Plus/>Add Timer</button><button onClick={()=>{write({...s,auto:!s.auto});menu(false)}}><Link2/>Otomatis {s.auto?'aktif':'nonaktif'}</button><button onClick={()=>{fold(!compact);menu(false)}}><ChevronsUpDown/>{compact?'Perluas':'Ringkas'} daftar</button></div>}
  </div>
  <div className={'scroll timerlist '+(compact?'compact':'')} ref={scroller}>
  {s.items.map((it,i)=>{
   const active=i===s.index,scheduled=dayTime(info.starts[i])
   const edit=()=>open({type:'edit',id:it.id})
   const group=s.items.slice(0,i+1).reverse().find(v=>v.heading)
   const hidden=group&&collapsed.includes(group.id)&&!active&&!selected
   return <React.Fragment key={it.id}>{it.heading&&<button className="groupheading" onClick={()=>collapse(collapsed.includes(it.id)?collapsed.filter(x=>x!==it.id):[...collapsed,it.id])}>{collapsed.includes(it.id)?'▸ ':''}{it.heading}</button>}
   {!hidden&&<div className={'timerrow '+(active?'currentrow ':'')+(active&&t.running?'running ':'')+(selected?.includes(it.id)?'marked':'')} key={it.id} style={{'--played':(100-t.progress)+'%'}} ref={active?activeRow:null}
    draggable={!selected} onDragStart={e=>{drag.current=i;e.dataTransfer.setData('text/plain',String(i))}} onDragEnd={()=>drag.current=null} onDrop={e=>move(e,i)} onDragOver={e=>e.preventDefault()} onClick={()=>shortcut(i)}>
    <span className="number">{selected?<input type="checkbox" checked={selected.includes(it.id)} readOnly/>:i+1}</span>
    <button title={it.trigger==='scheduled'?(it.due?'Terjadwal · '+it.at:'Jadwal tidak aktif'):linked(s,it)&&i>0?'Tertaut ke sesi sebelumnya':'Atur waktu mulai'} className="plan" onClick={e=>{if(!selected){e.stopPropagation();edit()}}}><span>{it.trigger==='scheduled'?(it.due?'Jadwal':'Nonaktif'):i>0&&linked(s,it)?'Tertaut':'Mulai'}</span><b>{formatClock(s,scheduled,!scheduled.endsWith(':00'))}</b></button>
    <button className="length" title={modes[it.mode]} onClick={e=>{if(!selected){e.stopPropagation();edit()}}}><span>Durasi</span><b>{fmt(active?t.total:it.dur)}</b><span>{({up:'Count up',down:'Countdown',hidden:'Hidden',clock:'Jam',downClock:'C/D + Jam',upClock:'C/U + Jam'})[it.mode]}</span></button>
    <div className="titleline"><strong>{it.title}</strong>{it.person&&<span> {it.person}</span>}{it.notes&&<small className="cueNote">{it.notes}</small>}</div>
    <div className="rowactions" onClick={e=>{if(!selected)e.stopPropagation()}}>
     {!selected&&<>
      <Button label={active?'Atur ulang timer':'Pilih timer '+it.title} onClick={()=>active?reset(false):choose(i)}>{active?<RotateCcw/>:<Timer/>}</Button>
      <Button label={'Atur sesi '+it.title} onClick={edit}><Settings/></Button>
      <Button label={(active&&t.running?'Jeda ':'Mulai ')+it.title} className={active&&t.running?'pausebtn':'go'} onClick={()=>shortcut(i,true)}>{active&&t.running?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</Button>
      <Button label={'Opsi '+it.title} onClick={()=>open({type:'actions',id:it.id})}><MoreHorizontal/></Button>
     </>}
    </div>
   </div>}</React.Fragment>
  })}
  <div className="listfooter"><button className="smallbtn" onClick={add}><Plus/>Add Timer</button><button className="muted" onClick={()=>open({type:'schedule'})}><CalendarDays/>{dat}</button></div>
  </div>
 </section>
}
function Console(props){
 const [tab,show]=useState('control'),[menu,set]=useState(false)
 const {s,t,now,audio,sound,open,roomsView,full,expand,status,admin}=props
 const info=totalInfo(s,t,now)
 const tot=info.total
 return <main className={'console tab-'+tab}>
  <div className="consolehead">
   {admin&&<button className="webback" onClick={roomsView} aria-label="Rooms" title="Rooms"><Layers/><span>Rooms</span></button>}
   <button title="Ubah nama acara" onClick={()=>open({type:'settings'})}>{s.name}</button><span className="flex"/>{status==='Terputus'&&<span style={{color:'#ff7676'}}>Terputus</span>}
   <Button label={sound?'Matikan bel':'Aktifkan bel akhir sesi'} onClick={audio}>{sound?<Volume2/>:<VolumeX/>}</Button>
   <button className="smallbtn roomBtn" onClick={()=>set(!menu)}>Room<ChevronDown/></button>
   {menu&&<div className="pop" onClick={()=>set(false)}>
    {admin&&<><button onClick={roomsView}><Layers/>Rooms</button><button onClick={()=>open({type:'files'})}><Download/>Impor dan ekspor</button></>}
    {admin&&<button onClick={()=>open({type:'share'})}><Monitor/>Output Links</button>}
    <button onClick={()=>open({type:'schedule'})}><CalendarDays/>Jadwal acara</button>
    <button onClick={()=>open({type:'settings'})}><Settings/>Pengaturan</button>
    <button onClick={()=>open({type:'logs'})}>Logs</button>
    <button onClick={()=>open({type:'shortcuts'})}>Shortcuts</button>
    <button onClick={expand}>{full?<Minimize/>:<Maximize/>}Layar penuh</button>
   </div>}
  </div>
  <nav className="mobilebar">{[['control',Monitor,'Dashboard'],['timer',Timer,'Timers'],['messages',MessageSquareText,'Messages']].map(([k,I,v])=><button key={k} className={tab===k?'selected':''} onClick={()=>show(k)}><I/>{v}</button>)}</nav>
  <MonitorPane {...props} info={info}/>
  <TimerPane {...props} info={info}/>
  <Messages {...props}/>
  <div className="overall"><span>{fmt(info.elapsed)}</span><div className="roomtrack" title={fmt(info.elapsed)+' / '+fmt(tot)}>
   <div className="blocks">{s.items.map((it,i)=><span key={it.id} style={{flexGrow:it.dur}}/>)}</div>
   <i style={{left:100*info.elapsed/tot+'%'}}/></div><span>−{fmt(info.left)}</span></div>
 </main>
}
function Agenda({s,t,now,status,compact=false}){
 const starts=totalInfo(s,t,now).starts
 return <section className={'eventagenda '+(compact?'compactagenda':'')}>
 {!compact&&<Wordmark/>}<div className="row spread"><h2>{s.name}</h2>{!compact&&<b>{clock(now)}</b>}</div>
 {!compact&&<div className="agendabanner"><div><b>{t.item.title}</b><p>{t.item.person}</p></div><strong style={{color:t.color}}>{t.time}</strong></div>}
 {status==='Terputus'&&<p>Koneksi terputus</p>}
 <div className="agendarows"><div><span>Mulai</span><span>Sesi · Pembicara</span><span>Durasi</span></div>{s.items.map((x,i)=><div key={x.id} className={s.index===i?'nowrow':''}><span>{dayTime(starts[i])}</span><span><b>{x.title}</b><small>{x.person}</small></span><span>{fmt(x.dur)}</span></div>)}</div>
 </section>
}
function Operator(props){
 const {s,t,now,choose,reset,run,write,adjust,expand,notify}=props
 const [val,set]=useState('')
 function apply(sign){
  const x=val.padStart(6,'0'),duration=Number(x.slice(0,2))*3600+Number(x.slice(2,4))*60+Number(x.slice(4))
  if(!duration||duration>359999)return notify('Masukkan durasi antara 1 detik dan 99:59:59.')
  adjust(sign?duration*sign:duration-t.total);set('')
 }
 const num=val.padStart(6,'0').match(/../g).join(':')
 return <main className="deck">
 <div className="row spread"><h2>{s.name} · Operator</h2><div className="tools"><button className="quickbtn" aria-pressed={!!s.blackout} onClick={()=>write({...s,blackout:!s.blackout})}>Blackout</button><button className="quickbtn" onClick={()=>write({...s,flashAt:now})}><Zap/>Flash</button><Button label="Layar penuh" onClick={expand}><Maximize/></Button></div></div>
 <div className="deckgrid"><div><button className="previewbutton" onClick={run}><Preview {...{s,t,now}}/></button>
 <div className="deckkeys"><button onClick={()=>adjust(-60)}>−1m</button><button title="Reset" onClick={()=>reset(true)}><SkipBack/></button><button className="go" onClick={run}>{t.running?<Pause/>:<Play/>}{t.running?'Jeda':'Mulai'}</button><button title="Berikutnya" disabled={s.index===s.items.length-1} onClick={()=>write(goNext(s,now))}><SkipForward/></button><button onClick={()=>adjust(60)}>+1m</button></div>
 <select aria-label="Tampilan" value={t.item.mode} onChange={e=>write({...s,items:s.items.map((x,i)=>i===s.index?{...x,mode:e.target.value}:x)})}>{Object.entries(modes).map(([k,label])=><option value={k} key={k}>{label}</option>)}</select>
 {t.item.notes&&<p className="productionnotes">{t.item.notes}</p>}
 <div className="deckcards">{s.items.map((x,i)=><div key={x.id} className={i===s.index?'nowrow':''}><button onClick={()=>choose(i)}>{i+1}. {x.title}</button><span>{fmt(x.dur)}</span><button onClick={()=>i===s.index?reset():choose(i)}>Set</button><button aria-label={'Putar atau jeda '+x.title} onClick={()=>i===s.index?run():choose(i,true)}>{i===s.index&&t.running?<Pause/>:<Play/>}</button></div>)}</div></div>
 <div className="numpad"><small>Atur durasi · {t.item.title}</small><b>{num}</b><div>{['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(x=><button key={x} onClick={()=>set(x==='C'?'':x==='⌫'?val.slice(0,-1):(val+x).slice(-6))}>{x}</button>)}
 <button onClick={()=>apply(-1)}>−</button><button className="go" onClick={()=>apply(0)}>Set</button><button onClick={()=>apply(1)}>+</button></div></div></div></main>
}
function Questions({s,room,write,meta}){
 const [sent,done]=useState(''),[busy,set]=useState(false)
 async function submit(e){
  e.preventDefault()
  const form=e.currentTarget,body=form.elements.body.value.trim(),author=form.elements.author.value.trim()
  if(!body||busy)return
  set(true)
  try{
   if(standalone){
    const messages=s.messages||defaults
    if(messages.length>=160)throw Error()
    if(!await write({...s,messages:[...messages,{id:uid(),text:author?body+' — '+author:body,color:colors[0],question:true}]}))throw Error()
   }else{
    const res=await fetch('/api/question?room='+encodeURIComponent(room),{method:'POST',headers:{'Content-Type':'application/json','X-Pentas':'1','X-Operator':meta.key},body:JSON.stringify({body,author})})
    if(!res.ok)throw Error()
   }
   form.reset();done('Pertanyaan masuk ke antrean moderator.')
  }catch{done('Pengiriman gagal. Periksa koneksi atau minta tautan terbaru.')}
  finally{set(false)}
 }
 return <main className="askpage"><Wordmark/><h2>{s.name}</h2><form className="form" onSubmit={submit}><label>Nama (opsional)<input name="author" maxLength={30}/></label><label>Pertanyaan<textarea name="body" required rows={4} maxLength={125} onChange={()=>done('')}/></label><button className="primary" disabled={busy}>Kirim pertanyaan</button><p role="status">{sent}</p></form></main>
}
function PopupScreens({rooms,outputs,now,status,toggleScreen,sound,audio}){
 return Object.entries(outputs).map(([key,w])=>{
  if(!w||w.closed)return null
  const raw=rooms.find(x=>x.rid===w.roomId&&!x.deleted)
  const s=raw&&advance(raw,now),t=s&&read(s,now),role=w.outputRole
  const design=w.viewerOptions?.id?s?.outputs?.find(x=>x.id===w.viewerOptions.id):w.viewerOptions
  const opts=design&&{...design,...Object.fromEntries(['delay','zone','identifier','mirror','flip','hideTools'].map(k=>[k,w.viewerOptions[k]]))}
  const content=!s||!opts?<div className="stage">Output tidak tersedia</div>:role==='agenda'?<Agenda {...{s,t,now,status}}/>:<DelayedStage {...{s,t,now,status,sound,audio,opts}} full={!!w.document.fullscreenElement} transparent={role==='transparent'} expand={()=>toggleScreen(w.document)}/>
  return createPortal(content,w.document.body,key)
 })
}
function Notice({msg,now,large=false}){
 const node=useRef()
 useEffect(()=>{
  const el=node.current
  if(!el)return
  function fit(){
   el.style.fontSize=''
   let size=parseFloat(el.ownerDocument.defaultView.getComputedStyle(el).fontSize)
   while(el.scrollHeight>el.clientHeight+1&&size>5){
    size-=1;el.style.fontSize=size+'px'
   }
  }
  fit()
  const target=el.ownerDocument.defaultView
  target.addEventListener('resize',fit)
  return ()=>target.removeEventListener('resize',fit)
 },[msg,large])
 return msg?<div key={msg.flashAt||0} ref={node} className={'notice '+(msg.flash?'flash':now<msg.flashAt+3000?'pulse3':'')} style={{color:msg.color,fontWeight:msg.bold?800:540}}>{(msg.caps?msg.text.toUpperCase():msg.text).replace(/\s+/g,' ')}</div>:null
}
function Stage({s,t,now,status,full,expand,sound,audio,opts={},transparent=false}){
 const [tools,show]=useState(true),timeout=useRef()
 function wake(){show(true);clearTimeout(timeout.current);timeout.current=setTimeout(()=>show(false),2800)}
 useEffect(()=>{wake();return()=>clearTimeout(timeout.current)},[])
 return <main style={{backgroundColor:transparent?'':opts.bg,transform:mirrorStyle(opts)}} className={'stage '+(transparent?'transparent ':'')+(tools?'':'invisible')} onPointerMove={wake} onClick={wake} onDoubleClick={expand}>
  {s.blackout&&<div className="blackveil"/>}
  {s.flashScreen&&t.pulseClass&&<div key={s.flashAt+t.phase} className={'whiteflash '+t.pulseClass}/>}
  {!s.msg?.fullscreen&&<><div className="stageTop"><span>{!opts.hideLogo&&(opts.logo?<img className="brandpic" src={opts.logo}/>:<Wordmark/>)}</span><span>{s.onAir?'● ON AIR':t.status}</span><span>{status==='Terputus'?'Koneksi terputus':t.showClock&&formatClock(s,wallClock(now,opts.zone||s.zone))}</span></div>
  <div className="middle"><div className="stageTitle">{!opts.hideTitle&&t.item.title}</div>
  <div key={t.item.id+t.phase+s.flashAt} className={'stageTime '+t.pulseClass} style={{fontSize:'min('+(149*(opts.size||100)/100/(shortTime(t.display).length||5))+'vw,'+((s.msg?32:43)*(opts.size||100)/100)+'dvh)',color:t.color==='var(--lime)'?(opts.fg||'#fff'):t.color}}>{t.item.mode==='clock'?wallClock(now,opts.zone||s.zone):shortTime(t.display)}</div>
  <Notice now={now} msg={s.msg} large/></div>
  <div className="bottom"><div className="stagePerson">{!opts.hidePerson&&t.item.person}</div>{s.showNext&&s.items[s.index+1]&&<span>Berikutnya · {s.items[s.index+1].title}</span>}</div>
  </>}
  {s.msg?.fullscreen&&<div className="fullmsg"><Notice now={now} msg={s.msg} large/></div>}
  {!opts.hideTools&&<div className="stageTools"><Button label="Bel" onClick={audio}>{sound?<Volume2/>:<VolumeX/>}</Button><Button label="Layar penuh" onClick={expand}>{full?<Minimize/>:<Maximize/>}</Button></div>}
  {!opts.hideBar&&!s.msg?.fullscreen&&<div className="stageBar" style={{'--a':Math.max(0,100*(1-t.yellow/t.total))+'%','--b':Math.max(0,100*(1-t.red/t.total))+'%',clipPath:'inset(0 0 0 '+(100-t.progress)+'%)'}}/>}
 </main>
}
export default function StagePrompt(){
 const [outputs,setOutputs]=useState({})
 function popup(role,opts={}){
  if(location.protocol!=='file:'||edits(role)||role==='ask'){
   const url=location.href.split(/[?#]/)[0]+'?view='+role+'&room='+room
   window.open(url,'_blank','noopener');close();return
  }
  const key=room+':'+(opts.id||role)
  const previous=outputs[key]
  if(previous&&!previous.closed){previous.close()}
  const w=window.open('','_blank','popup,width=1140,height=690')
  if(!w)return notify('Izinkan jendela pop-up untuk membuka layar kedua.')
  w.roomId=room;w.outputRole=role;w.document.title=s.name+' • '+roles.find(x=>x[0]===role)[1]+' | Stage Prompt';w.viewerOptions=opts;if(role==='transparent')w.document.body.style.background='transparent'
  w.document.documentElement.lang='id'
  w.document.head.appendChild(document.querySelector('link[rel=icon]').cloneNode(true))
  document.querySelectorAll('style,link[rel=stylesheet]').forEach(el=>{const css=el.cloneNode(true);if(el.href)css.href=el.href;w.document.head.appendChild(css)})
  w.document.addEventListener('fullscreenchange',()=>isFull(!!w.document.fullscreenElement))
  w.addEventListener('pagehide',()=>setOutputs(last=>last[key]===w?{...last,[key]:null}:last),{once:true})
  w.document.addEventListener('keydown',e=>{if(e.key==='f')toggleScreen(w.document)})
  setOutputs(last=>({...last,[key]:w}))
  close()
 }
 useEffect(()=>{
  function cleanup(){for(const w of Object.values(outputs))if(w&&!w.closed)w.close()}
  window.addEventListener('pagehide',cleanup)
  return()=>window.removeEventListener('pagehide',cleanup)
 },[outputs])
 const [modal,open]=useState(null),[toast,tell]=useState(''),[view,setView]=useState(roles.some(x=>x[0]===query.get('view'))?query.get('view'):'control'),[full,isFull]=useState(false),[sound,hear]=useState(false)
 const tid=useRef(),ctx=useRef(),prev=useRef()
 function notify(value){clearTimeout(tid.current);tell(value);tid.current=setTimeout(()=>tell(''),3000)}
 const fromUrl=()=>location.hash==='#rooms'?null:new URLSearchParams(location.hash.slice(1)).get('room')||query.get('room')
 const [room,focusRoom]=useState(fromUrl()||'main'),[lobby,lobbySet]=useState(!fromUrl()&&(!query.has('view')||location.hash==='#rooms'))
 const [folder,setFolder]=useState('')
 const [store,now,status,meta,sendState]=useRoom(notify,room)
 const {rooms:extra=[],folders=[],...base}=store
 const rooms=[{...base,rid:'main',pinned:base.pinned??true},...extra]
 const raw=rooms.find(x=>x.rid===room)||rooms[0]
 const admin=(standalone||meta.role==='admin')&&view==='control'
 const pack=(all,dirs)=>({...all[0],folders:dirs,rooms:all.slice(1)})
 const commit=(all,dirs)=>sendState(pack(all,dirs))
 const write=state=>{
  const it=state.items[state.index]
  const action=state.index!==raw.index?'Select':state.start!==raw.start?state.start!=null?'Play':state.elapsed?'Pause':'Reset':state.blackout!==raw.blackout?'Blackout '+(state.blackout?'on':'off'):state.onAir!==raw.onAir?'On Air '+(state.onAir?'on':'off'):state.msg?.id!==raw.msg?.id?state.msg?'Show message':'Hide message':it?.dur!==raw.items[raw.index].dur?'Duration '+fmt(it.dur):''
  const log=action?[...(raw.log||[]),{at:now,text:action+' · '+it.title}].slice(-80):raw.log
  return commit(rooms.map(x=>x.rid===room?{...state,log,rid:room,modified:Date.now()}:x),folders)
 }
 function navigate(id){
  const next=id?'#room='+encodeURIComponent(id):'#rooms'
  if(location.hash!==next)try{history.pushState(null,'',next)}catch{location.hash=next}
 }
 const change=id=>{
  focusRoom(id);lobbySet(false);open(null);navigate(id)
 }
 const roomsView=()=>{
  setFolder(raw.folder||'');lobbySet(true);open(null);navigate('')
 }
 useEffect(()=>{
  const onBack=()=>{if(!admin)return;const id=location.hash==='#rooms'?null:fromUrl();if(id)focusRoom(id);lobbySet(!id);open(null)}
  window.addEventListener('popstate',onBack);return()=>window.removeEventListener('popstate',onBack)
 },[admin])
 useEffect(()=>{if(now&&admin&&!lobby&&(raw.deleted||raw.rid!==room))lobbySet(true)},[now,admin,raw.deleted,room,lobby,raw.rid])
 useEffect(()=>{if(folder&&!folders.some(x=>x.id===folder))setFolder('')},[folder,folders])
 const shareFor=(id,role)=>{focusRoom(id);open({type:'share',role})}
 async function create(name,values={},parent=''){
  if(!name.trim())return notify('Isi nama room.')
  const next=newRoom(name,values,parent)
  if(await commit([...rooms,next],folders)){change(next.rid);return true}
  return false
 }
 async function installDemo(){
  const missing=firstRoom.rooms.filter(r=>!rooms.some(x=>x.rid===r.rid))
  if(!missing.length){close();notify('Room demo sudah tersedia. Cek juga Sampah.');return}
  if(await commit([...rooms,...missing],folders)){setFolder('');close();notify('Room demo ditambahkan.')}
 }
 const s=useMemo(()=>advance(raw,now),[raw,now]),t=read(s,now),next=s.items[s.index+1],stage=view==='stage'||view==='transparent'||(meta.operator===false&&edits(view))
 useEffect(()=>{
  const name=roles.find(x=>x[0]===view)?.[1]||'Controller'
  document.title=(lobby&&admin?'Rooms':s.name+' · '+name)+' | Stage Prompt'
 },[view,s.name,admin,lobby])
 const close=()=>{open(null);tell('')}
 const save=async state=>{if(await write(state))close()}
 const choose=(index,play=false)=>{
  if(index>=0&&index<s.items.length&&index!==s.index)write(chooseTimer(s,index,now,play))
 }
 const run=()=>write(toggleTimer(s,now))
 const adjust=n=>write(adjustDuration(s,n))
 const reset=(back=false)=>write(resetTimer(s,back))
 function ring(){
  const a=ctx.current;if(!a)return
  const osc=a.createOscillator(),vol=a.createGain()
  osc.frequency.value=880;vol.gain.value=.22;vol.gain.exponentialRampToValueAtTime(.0001,a.currentTime+1)
  osc.connect(vol);vol.connect(a.destination);osc.start();osc.stop(a.currentTime+1)
 }
 function audio(){
  if(!sound){try{ctx.current??=new (window.AudioContext||window.webkitAudioContext)();ctx.current.resume();ring()}catch{return notify('Audio tidak tersedia di browser ini.')}}
  hear(!sound);notify(sound?'Bel dinonaktifkan':'Bel akhir sesi aktif di perangkat ini')
 }
 const expand=()=>toggleScreen(document)
 async function toggleScreen(document){
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
   else notify('Gunakan mode layar penuh dari menu browser.')
  }catch{notify('Layar penuh diblokir browser.')}
 }
 useEffect(()=>{
  const role=new URLSearchParams(location.search).get('view')
  if(roles.some(x=>x[0]===role))setView(role);if(role==='transparent')document.body.style.background='transparent'
  const change=()=>isFull(!!document.fullscreenElement)
  document.addEventListener('fullscreenchange',change)
  return()=>document.removeEventListener('fullscreenchange',change)
 },[])
 useEffect(()=>{
  if(!stage)return
  let lock,done=false
  async function wake(){try{if(!document.hidden){lock=await navigator.wakeLock?.request('screen');if(done)lock?.release()}}catch{}}
  wake();document.addEventListener('visibilitychange',wake)
  return()=>{done=true;lock?.release();document.removeEventListener('visibilitychange',wake)}
 },[stage])
 useEffect(()=>{
  const p=prev.current
  if(p?.running&&p.room===room&&sound&&((p.id===t.item.id&&((p.left>0&&t.left<=0)||(t.running&&t.item.warnBell&&((p.left>t.yellow&&t.left<=t.yellow)||(p.left>t.red&&t.left<=t.red)))))||(p.id!==t.item.id&&p.left<=1&&linked(s,t.item))))ring()
  prev.current={room,id:t.item.id,left:t.left,running:t.running}
 },[room,t.left,t.running,t.item.id,sound,s.auto])
 useEffect(()=>{
  function key(e){
   if((lobby&&admin)||modal||e.repeat||e.altKey||e.metaKey||e.ctrlKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return
   if(stage){if(e.key==='f')expand();return}
   if(view!=='control')return
   if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();run()}
   if(e.key==='ArrowRight'&&next)write(goNext(s,now))
   if(e.key==='ArrowLeft')reset(true)
   if(e.key==='r')reset()
   if(e.key==='b')write({...s,blackout:!s.blackout})
   if(e.key==='f')write({...s,flashAt:now})
   if(e.key==='+'||e.key==='=')adjust(60)
   if(e.key==='-')adjust(-60)
   if(e.key==='Escape'&&s.msg)write({...s,msg:null})
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 })
 const note=toast&&<div className="toast" role="status">{toast}</div>
 if(!standalone&&meta.operator===undefined)return <div className='stage'><span>{status==='Terputus'?'Koneksi terputus. Buka kembali Stage Prompt di laptop.':'Menghubungkan ke Stage Prompt…'}</span></div>
 if(!now)return null
 if(!standalone&&meta.operator&&meta.role!=='admin'&&meta.role!==view)return <div className='stage'>Gunakan tautan sesuai peran.</div>
 if(!standalone&&((edits(view)&&!meta.operator&&query.has('view'))||(view==='ask'&&!meta.operator)))return <div className="stage">Tautan tidak aktif. Minta tautan terbaru dari pengelola room.</div>
 if((raw.rid!==room||raw.deleted||meta.missing)&&!(lobby&&admin))return <div className="stage">Room tidak tersedia.{admin&&<button className="soft" onClick={roomsView}>Rooms</button>}</div>
 if(view==='ask')return <Questions {...{s,room,write,meta}}/>
 if(stage){
  const id=query.get('output')
  const design=id?s.outputs?.find(o=>o.id===id):{}
  const link=linkOptions(query)
  const opts=design&&{...design,...Object.fromEntries(Object.entries(link).filter(([,v])=>v))}
  if(!opts)return <div className="stage">Output tidak tersedia.</div>
  return <><DelayedStage {...{s,t,now,status,full,expand,sound,audio,opts}} transparent={view==='transparent'}/>{note}</>
 }
 if(view==='agenda')return <Agenda {...{s,t,now,status}}/>
 const props={s,t,room,now,status,meta,outputs,open,write,popup,run,reset,adjust,choose,audio,sound,notify,full,expand,roomsView,admin}
 return <>
 <PopupScreens {...{rooms,outputs,now,status,toggleScreen,sound,audio}}/>
 {view==='operator'?<Operator {...props}/>:view==='moderator'?<main className="moderation"><section><Preview {...{s,t,now}}/><Agenda {...{s,t,now,status}} compact/></section><Messages {...props}/></main>:<Workspace {...{lobby,admin,full}} title={s.name} rooms={<Rooms {...{s,rooms,change,meta,status,open,create,notify,room,now,folders,commit,folder,setFolder,shareFor,admin}}/>} controller={<Console key={room} {...props}/>}/>}
 {modal&&<Modal title={({connections:'Live Connections',license:'License',desktop:'Settings',help:'Stage Prompt · Docs',shortcuts:'Shortcuts',logs:'Room Logs',alloutputs:'Browser Output',files:'Impor dan ekspor',share:'Output Links',schedule:'Jadwal acara',settings:'Pengaturan acara',edit:modal.id?'Edit timer':'Tambah timer',message:modal.id?'Edit pesan':'Tambah pesan',create:'Buat Room',actions:'Opsi timer'})[modal.type]} close={close}>
 {['logs','connections','alloutputs','desktop','license','help','shortcuts'].includes(modal.type)?<MoreUI {...{modal,s,meta,outputs,room,open,change,rooms,shareFor,notify,installDemo}}/>:modal.type==='files'?<FilePanel {...{s,create,write,close,notify}} lobby={modal.lobby} folder={modal.folder??s.folder??''}/>: modal.type==='actions'?<div className="form"><button className="soft" onClick={()=>open({type:'edit',id:modal.id})}><Settings/>Atur, pindah atau hapus</button><button className="soft" onClick={()=>open({type:'edit',copy:s.items.find(v=>v.id===modal.id)})}><Copy/>Duplikat timer</button></div>:modal.type==='share'?<Share initialRole={modal.role} {...{s,t,room,now,open,meta,notify,popup,write,admin}}/>:modal.type==='settings'?<SettingsForm {...{s,save,notify,open,admin}}/>:modal.type==='schedule'?<Schedule {...{s,save}}/>:modal.type==='message'?<MessageEdit id={modal.id} {...{s,save,notify}}/>:<Editor id={modal.id} copy={modal.copy} {...{s,save,notify}}/>}{note}</Modal>}
 {!modal&&note}
 </>
}
