export const initial={
 name:"Demo Acara Tahunan", eventDate:'2026-12-26',eventTime:'09:00', index:0, start:null, elapsed:0, extra:0,
 msg:null, yellow:60, red:10, auto:false, showNext:true, clock:true,
 items:[
 ["Pembukaan","MC",300],["Sambutan","Direktur Utama",600],
 ["Presentasi 1","Tim A",900],["Presentasi 2","Tim B",900],
 ["Presentasi 3","Tim C",900],["Diskusi & tanya jawab","Seluruh peserta",1200],["Penutup","MC",300]
 ].map(([title,person,dur],n)=>({id:String(n),title,person,dur,mode:'down'}))
}
export const pad=n=>String(n).padStart(2,'0')
export function fmt(num,full=false){
 const n=Math.floor(Math.abs(num))
 return (num<0?'−':'')+((n>=3600||full)?pad(Math.floor(n/3600))+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60)
}
export function clock(t){
 const d=new Date(t)
 return [d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(':')
}
const zoneClocks=new Map()
export function wallClock(t,zone){
 if(!zone)return clock(t)
 try{
  if(!zoneClocks.has(zone))zoneClocks.set(zone,new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}))
  return zoneClocks.get(zone).format(t)
 }catch{return clock(t)}
}
function zoneInstant(local,zone){
 if(!zone||!Number.isFinite(Date.parse(local)))return Date.parse(local)
 try{
  const format=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,dateStyle:'short',timeStyle:'medium',hourCycle:'h23'})
  const base=Date.parse(local+'Z')
  let value=base
  for(let n=0;n<3;n++) value+=base-Date.parse(format.format(value).replace(' ','T')+'Z')
  return value
 }catch{return Date.parse(local)}
}
export const modes={down:'Hitung mundur',up:'Hitung maju',clock:'Jam saat ini',downClock:'Hitung mundur + jam',upClock:'Hitung maju + jam',hidden:'Sembunyikan angka'}
export const isUp=it=>['up','upClock'].includes(it.mode)
export const sumDur=items=>items.reduce((n,i)=>n+i.dur,0)
export const linked=(s,item)=>item&&(!item.trigger||item.trigger==='default'?s.auto:item.trigger==='linked')
export const select=(s,index,start=null)=>({...s,index,start,elapsed:0,extra:0})
export const fresh=s=>({...select(s,0),origin:null,goal:null,blackout:false,flashAt:0})
export function adjustDuration(s,by){
 const items=s.items.slice(),it=items[s.index]
 items[s.index]={...it,dur:Math.max(1,Math.min(359999,it.dur+by))}
 return {...s,items,extra:0,goal:s.goal??(s.origin!=null?sumDur(s.items):null)}
}
function lock(s,now){
 if(s.origin!=null)return s
 const before=sumDur(s.items.slice(0,s.index))
 const origin=now-before*1000-s.elapsed
 let goal=sumDur(s.items)
 for(let i=s.items.length-1;i>=s.index;i--){
  const it=s.items[i]
  if(it.trigger==='scheduled'&&it.due>now){
   goal=Math.round((it.due-origin)/1000)+sumDur(s.items.slice(i))
   break
  }
 }
 return {...s,origin,goal}
}
export function chooseTimer(s,index,now,play){
 if(index<0||index>=s.items.length||index===s.index)return s
 const next=select(s,index,play?now:null)
 return play?lock(next,now):next
}
export const goNext=(s,now)=>chooseTimer(s,s.index+1,now,s.start!=null)
export function toggleTimer(s,now){
 return s.start==null?lock({...s,start:now},now):{...s,start:null,elapsed:read(s,now).ms}
}
export function resetTimer(s,back=false){
 const i=back&&s.start==null&&!s.elapsed?Math.max(0,s.index-1):s.index
 const reset=select(s,i)
 return i===0?{...reset,origin:null,goal:null}:reset
}
export function arm(item,date,now,zone){
 const due=zoneInstant(date+'T'+item.at,zone)
 return {...item,due:item.trigger==='scheduled'&&date&&due>now?due:null}
}
export function advance(raw,now){
 let s=raw.extra?adjustDuration(raw,raw.extra):raw
 // A stored absolute start lets offline viewers replay transitions after sleep.
 const scheduled=s.items.filter(it=>it.trigger==='scheduled'&&it.due&&it.due<=now).sort((a,b)=>a.due-b.due)
 function follow(until){
  while(s.start!=null&&linked(s,s.items[s.index+1])){
   const end=s.start+s.items[s.index].dur*1000-s.elapsed
   if(end>until)break
   s=select(s,s.index+1,end)
  }
 }
 for(const it of scheduled){
  follow(it.due)
  const index=s.items.findIndex(v=>v.id===it.id)
  const items=s.items.slice()
  items[index]={...it,due:null}
  s=lock(select({...s,items},index,it.due),it.due)
 }
 follow(now)
 return s
}
export function read(s,now){
 const item=s.items[s.index],total=item.dur+(s.extra||0),running=s.start!=null
 const ms=Math.max(0,s.elapsed+(running?now-s.start:0))
 const elapsed=Math.floor(ms/1000),left=total-elapsed,over=left<=0
 const yellow=item.warn??s.yellow,red=item.urgent??s.red
 const normal=fmt(isUp(item)?elapsed:left)
 const time=isUp(item)||left>=0?normal:s.overtime==='hold'?'00:00':s.overtime==='plus'?'+'+fmt(-left):normal
 const phase=over?'end':left<=red?'red':left<=yellow?'yellow':'normal'
 const phaseStart=phase==='end'?total:phase==='red'?total-red:phase==='yellow'?total-yellow:0
 const pulse=running&&phase!=='normal'&&item[phase+'Pulse']||0
 const pulseClass=now<s.flashAt+3000?'pulse3':pulse===-1?'flash':pulse&&ms-Math.max(0,phaseStart)*1000<2600?'pulse'+pulse:''
 const display=item.mode==='clock'?clock(now):item.mode==='hidden'?'':time
 const showClock=['downClock','upClock'].includes(item.mode)||(s.clock&&item.mode!=='clock')
 const status=over?(left===0?'Habis':'Melebihi waktu'):running?'Berjalan':ms?'Dijeda':'Siap'
 const color=over||left<=red?'#ff646d':left<=yellow?'#ffca52':'var(--lime)'
 return {item,total,running,phase,pulseClass,yellow,red,ms,elapsed,left,over,time,display,showClock,status,color,progress:Math.min(100,Math.max(0,100-ms/(total*10)))}
}
const seconds=value=>value.split(':').reduce((a,v)=>a*60+Number(v),0)*(value.length===5?60:1)
function plan(s,now){
 const base=seconds(s.eventTime||wallClock(s.origin??now,s.zone))
 let cursor=base
 const starts=s.items.map(it=>{
  if(it.trigger==='scheduled'&&it.at)cursor=seconds(it.at)
  const start=cursor
  cursor+=it.dur
  return start
 })
 return {base,starts,end:cursor}
}
export function totalInfo(s,t,now){
 const {base,starts,end}=plan(s,now),total=sumDur(s.items)
 const before=sumDur(s.items.slice(0,s.index))
 const elapsed=before+Math.min(t.total,t.elapsed),left=total-elapsed
 const remaining=Math.max(0,t.total*1000-t.ms)
 const finish=s.origin==null?starts[s.index]+t.total:seconds(wallClock(now+remaining,s.zone))
 let projected=now+remaining
 for(const it of s.items.slice(s.index+1)){
  if(it.trigger==='scheduled'&&it.due>now)projected=it.due
  projected+=1000*it.dur
 }
 const target=s.goal??(end-base)
 const delta=s.origin==null?0:Math.round((projected-s.origin)/1000-target)
 const plannedEnd=s.origin==null?end:seconds(wallClock(s.origin+target*1000,s.zone))
 const estimatedEnd=s.origin==null?end:seconds(wallClock(projected,s.zone))
 return {base,before,total,starts,plannedEnd,estimatedEnd,left,delta,elapsed,finish}
}
