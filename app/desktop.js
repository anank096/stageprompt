import {initial} from './timer.js'
import {presets} from './rooms.js'
const items=[
 ['Welcome','Leslie Knope',5],['Audience Mic','Residents',10],['Goals of the Evening','Leslie + April',15],['School Project Funding','Donna',30],['Parks Department Funding','Leslie',30],['Break','',10],['Lot 48 Repurposing, Beautification','Ann',20],['Police Chief Address','Leslie',30],['Public Works','Chris',10],['Library Budget','Tammy',10],['City Planning','Ben',15],['Community Feedback','Tom',15],['Town Hall Q&A','All',20],['Closing Remarks','Leslie',5],['End of Show','',5]
].map(([title,person,m],i)=>({title,person,dur:m*60,id:'demo-'+i,mode:'down',notes:i===7?'“legitimately funny”':'',heading:i===2?'Audience Mic':''}))
const town={...initial,rid:'townhall',name:'Demo: Pawnee Townhall',pinned:true,rank:-3,eventTime:'09:00',eventDate:'2026-05-09',zone:'America/Los_Angeles',hour12:true,index:2,elapsed:599000,items,messages:[{id:'first',text:'Please wrap up',color:'#ffffff'},{id:'second',text:'',color:'#ffffff'}],yellow:90,red:20}
const main={...initial,rid:'apa-main',name:'APA 2022 Main Event',rank:-2,eventTime:'10:00',eventDate:'2026-05-11',zone:'Europe/Berlin',items:[{...items[0],title:'Main Event',person:'',dur:600}],messages:[presets[1]]}
const pre={...main,rid:'apa-pre',name:'APA 2022 Pre Show',rank:-1,items:['House open','Intro','Welcome','Sound check','Stand by'].map((title,i)=>({...items[i],title,person:'',heading:'',dur:120}))}
export const firstRoom={...initial,rid:'main',pinned:false,messages:presets,rooms:[town,main,pre]}
export const zones=[...new Set(['Asia/Jakarta','Asia/Makassar','Asia/Jayapura','America/Los_Angeles','Europe/Berlin','UTC',...Intl.supportedValuesOf?.('timeZone')||[]])]
export function zoneLabel(r){
 const name=(r.zone||Intl.DateTimeFormat().resolvedOptions().timeZone).split('/').pop().replaceAll('_',' ')
 try{return name+' ('+new Intl.DateTimeFormat('en-US',{timeZone:r.zone||undefined,timeZoneName:'short'}).formatToParts(new Date((r.eventDate||'2026-12-23')+'T12:00:00Z')).find(v=>v.type==='timeZoneName').value+')'}catch{return name}
}
export function mirrorStyle(o){return (o.mirror?'scaleX(-1) ':'')+(o.flip?'scaleY(-1)':'')}
export function linkOptions(q){
 const keys=['mirror','flip','hideLogo','hideTools','hideBar','hidePerson','hideTitle']
 return {...Object.fromEntries(keys.map(k=>[k,q.has(k)])),delay:Math.max(0,Math.min(60,+q.get('delay')||0)),zone:zones.includes(q.get('zone'))?q.get('zone'):'',identifier:(q.get('device')||'').slice(0,40)}
}
export function shortTime(str){return str.replace(/^0(?=\d:)/,'')}
export function formatClock(s,hms,seconds=true){
 const [h,m,sec]=hms.split(':')
 const suffix=s.hour12?(+h>=12?' PM':' AM'):''
 return (s.hour12?(+h%12||12):h)+':'+m+(seconds&&sec?':'+sec:'')+suffix
}
