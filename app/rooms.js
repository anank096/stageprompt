import {initial,arm,fmt,totalInfo,read,modes} from './timer.js'
export const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(9)),x=>x.toString(16).padStart(2,'0')).join('')
export const roles=[['control','Controller'],['operator','Operator'],['stage','Viewer'],['agenda','Agenda'],['moderator','Moderator'],['transparent','Transparent BG'],['ask','Pertanyaan']]
export const validTime=v=>/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(v)
const date=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))?v:''
const str=(v,n)=>String(v??'').trim().slice(0,n)
const hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d
export const presets=[{id:'q0',text:'Sisa 5 menit',color:'#bcf65b'},{id:'q1',text:'Sisa 1 menit',color:'#ffca52'},{id:'q2',text:'Waktu habis',color:'#ff646d'}]
export function cleanOutput(o){
 return {id:uid(),logo:typeof o.logo==='string'&&o.logo.length<=205000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(o.logo)?o.logo:undefined,name:str(o.name,35)||'Viewer',role:o.role==='transparent'?'transparent':'stage',mirror:!!o.mirror,hideLogo:!!o.hideLogo,hideTools:!!o.hideTools,hideTitle:!!o.hideTitle,hideBar:!!o.hideBar,hidePerson:!!o.hidePerson,bg:hex(o.bg,'#100e10'),fg:hex(o.fg,'#ffffff'),size:Math.max(40,Math.min(100,Number(o.size)||100))}
}
export function copyRoom(v,keepSchedule=false){
 if(!Array.isArray(v?.items)||!v.items.length||v.items.length>200)throw Error('Gunakan JSON Stage Prompt dengan 1–200 timer.')
 const eventDate=date(v.eventDate),eventTime=validTime(v.eventTime)?v.eventTime:''
 const items=v.items.map(i=>{
  if(!str(i.title,70)||!Number.isInteger(i.dur)||i.dur<1||i.dur>359999)throw Error('Judul atau durasi timer tidak valid.')
  const trigger=i.trigger==='scheduled'&&validTime(i.at)?'scheduled':['manual','linked'].includes(i.trigger)?i.trigger:'default'
  const item={id:uid(),title:str(i.title,70),person:str(i.person,55),heading:str(i.heading,64),notes:str(i.notes,500),dur:i.dur,mode:Object.hasOwn(modes,i.mode)?i.mode:'down',trigger,at:validTime(i.at)?i.at:eventTime||'09:00'}
  if(Number.isInteger(i.warn)&&i.warn>=0&&i.warn<=359999&&Number.isInteger(i.urgent)&&i.urgent>=0&&i.urgent<=i.warn){item.warn=i.warn;item.urgent=i.urgent}
  for(const k of ['yellowPulse','redPulse','endPulse'])if([-1,0,1,2,3].includes(i[k]))item[k]=i[k]
  item.warnBell=!!i.warnBell
  return arm(item,eventDate,keepSchedule?Date.now():Infinity)
 })
 const messages=(Array.isArray(v.messages)?v.messages:presets).filter(m=>m?.text).slice(0,160).map(m=>({id:uid(),text:str(m.text,160),color:hex(m.color,'#ffffff'),bold:!!m.bold,caps:!!m.caps,flash:!!m.flash}))
 const outputs=Array.isArray(v.outputs)?v.outputs.filter(Boolean).slice(0,30).map(cleanOutput):[]
 const yellow=Number.isInteger(v.yellow)?Math.min(359999,Math.max(0,v.yellow)):60
 return {hour12:!!v.hour12,zone:Intl.supportedValuesOf?.('timeZone').includes(v.zone)||v.zone==='UTC'?v.zone:'',flashScreen:!!v.flashScreen,name:str(v.name,75)||'Acara baru',eventDate,eventTime,items,messages,outputs,overtime:['plus','hold'].includes(v.overtime)?v.overtime:'minus',yellow,red:Math.min(yellow,Math.max(0,Number.isInteger(v.red)?v.red:10)),auto:!!v.auto,showNext:v.showNext!==false,clock:v.clock!==false}
}
export function newRoom(name,values={},folder=''){
 return {...initial,eventDate:'',eventTime:'',items:[{id:uid(),title:'Pembukaan',person:'',mode:'down',dur:300}],messages:[],...values,name:str(name,75),rid:uid(),folder,modified:Date.now(),pinned:false}
}
export function download(name,content,type='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}))
 a.download=name.replace(/[\\/:*?"<>|]/g,'-')
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export function exportRoom(s){
 const copy=copyRoom(s)
 download(copy.name+'.json',JSON.stringify({format:'StagePrompt-3',...copy},null,2))
}
export function exportCSV(s,messages=false){
 const times=totalInfo(s,read(s,Date.now()),Date.now()).starts
 const rows=messages?[['Message','Color','Bold','Uppercase'],...(s.messages||presets).map(m=>[m.text,m.color,!!m.bold,!!m.caps])]:[['Date: '+(s.eventDate||'')],['#','Start','Duration','Title','Speaker','Notes','Trigger','Mode'],...s.items.map((it,i)=>[i+1,fmt(times[i]%86400,true),fmt(it.dur,true),it.title,it.person,it.notes,it.trigger||'default',it.mode])]
 const escape=v=>'"'+String(v??'').replace(/^(\s*[=+@-])/,"'$1").replaceAll('"','""')+'"'
 download(s.name+(messages?'-Pesan':'-Timer')+'.csv','\uFEFF'+rows.map(row=>row.map(escape).join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
export function parseCSV(input,name){
 const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const line=text.split('\n').find(x=>/duration|durasi|title|judul|sesi/i.test(x))||''
 const sep=[';',',','\t'].sort((a,b)=>line.split(b).length-line.split(a).length)[0]
 let rows=[],row=[],field='',quoted=false
 for(let j=0;j<=text.length;j++){
  const c=text[j]??'\n'
  if(c==='"'){
   if(quoted&&text[j+1]==='"'){field+='"';j++}else quoted=!quoted
  }else if(!quoted&&(c===sep||c==='\n')){
   row.push(field.trim());field=''
   if(c==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
  }else field+=c
 }
 if(quoted)throw Error('Tanda kutip CSV belum ditutup.')
 const header=rows.findIndex(r=>r.some(v=>/^(duration|durasi|length|durasi \(menit\))$/i.test(v)))
 if(header<0)throw Error('CSV perlu kolom Title dan Duration atau Judul dan Durasi.')
 const names=rows[header].map(v=>v.toLowerCase())
 const eventDate=date(rows.slice(0,header).flat().join(' ').match(/\d{4}-\d\d-\d\d/)?.[0])
 let eventTime=''
 const items=rows.slice(header+1).map((r,n)=>{
  const get=(...keys)=>r[names.findIndex(k=>keys.includes(k))]||''
  const title=get('title','judul','nama sesi','sesi','name','agenda')
  const y=get('duration','durasi','length','durasi (menit)')
  const m=y.match(/^(?:(\d+):)?(\d+):([0-5]\d)$/)
  const dur=m?(+m[1]||0)*3600+Number(m[2])*60+Number(m[3]):Math.round(Number(y)*60)
  if(!title||!Number.isInteger(dur)||dur<=0||dur>359999)throw Error('Periksa judul dan durasi pada baris '+(header+n+2)+'.')
  const start=get('start','jam','mulai','time').replace(/^(\d):/,'0$1:')
  if(!n&&validTime(start))eventTime=start
  return {title,dur,person:get('speaker','pembicara','person'),notes:get('notes','catatan'),mode:get('mode'),trigger:get('trigger','pemicu'),at:start}
 })
 return copyRoom({name,eventDate,eventTime,items,messages:[]})
}

// Merge independent edits only. Treat the transport and rundown as one
// operation, so that a concurrent timer edit cannot reset elapsed time.
export function reconcile(before,proposed,latest){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const split=root=>{const {rooms=[],folders=[],...base}=root;return {folders,all:[{...base,rid:'main',pinned:base.pinned??true},...rooms]}}
 const a=split(before),b=split(proposed),c=split(latest)
 const result=c.all.slice()
 for(const old of a.all){
  const desired=b.all.find(x=>x.rid===old.rid),pos=result.findIndex(x=>x.rid===old.rid),live=result[pos]
  if(same(old,desired))continue
  if(!live||old.deleted!==live.deleted)return null
  if(!desired){if(!same(old,live))return null;result.splice(pos,1);continue}
  if(desired.deleted!==old.deleted&&!same(old,live))return null
  const groups=[['items','index','elapsed','extra','goal','start','origin','eventDate','eventTime','auto'],['messages','msg']]
  const changes=(v,keys)=>keys.some(k=>!same(v[k],old[k]))
  if(groups.some(keys=>changes(desired,keys)&&changes(live,keys)))return null
  const updated={...live}
  for(const field of Object.keys(desired)){
   if(same(old[field],desired[field]))continue
   if(field!=='log'&&field!=='modified'&&!same(old[field],live[field]))return null
   updated[field]=desired[field]
  }
  result[pos]=updated
 }
 for(const added of b.all.filter(r=>!a.all.some(x=>x.rid===r.rid))){
  if(result.some(x=>x.rid===added.rid))return null
  result.push(added)
 }
 const folders=same(a.folders,b.folders)?c.folders:b.folders
 if(!same(a.folders,b.folders)&&!same(a.folders,c.folders))return null
 return {...result[0],rooms:result.slice(1),folders}
}
