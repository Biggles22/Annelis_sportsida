import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {svtLiveLines} from './svt-dated-lines.mjs';
import {hasSvtProgram} from './svt-program-section.mjs';
import {enrichSvtNhl} from './svt-nhl-events.mjs';
const c={};vm.runInNewContext(fs.readFileSync('dist/guide-data.js','utf8'),c);const guide=c.sportGuide;
const source='https://www.svt.se/sport/artikel/sport-pa-tv-sa-sander-svt-sport';
const response=await fetch(source,{signal:AbortSignal.timeout(45000)});if(!response.ok)throw Error('SVT HTTP '+response.status);
const html=await response.text();
const label=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',weekday:'long',day:'numeric',month:'long'}).format(new Date(guide.date+'T12:00Z')).toLocaleUpperCase('sv-SE');
const sections=[...html.matchAll(/<h2[^>]*>([^<]+)<\/h2>([\s\S]*?)(?=<h2|$)/g)];
const section=sections.find(m=>m[1].trim()===label)?.[2];if(!section)throw Error('SVT saknar datum '+label);
const text=section.replace(/<br\s*\/?\s*>|<\/p>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&');
if(!hasSvtProgram(text))throw Error('SVT saknar igenkännbart dagsprogram');
const priorDate=new Date(Date.parse(guide.date+'T12:00Z')-86400000).toISOString().slice(0,10);
const priorLabel=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',weekday:'long',day:'numeric',month:'long'}).format(new Date(priorDate+'T12:00Z')).toLocaleUpperCase('sv-SE');
const priorSection=sections.find(m=>m[1].trim()===priorLabel)?.[2]||'';
const priorText=priorSection.replace(/<br\s*\/?\s*>|<\/p>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&');
const lines=[...svtLiveLines(text,guide.date,guide.date),...svtLiveLines(priorText,priorDate,guide.date)];
let sport;const events=[];
for(const line of lines){
 if(/^[A-Za-zÅÄÖåäö ]+:$/.test(line)){sport=line.slice(0,-1);continue;}
 const normalized=line.replace(/^(\d{2})-(\d{2})-(?=\d{2}\.)/,'$1.$2-');
 const match=/^(\d{1,2})\.(\d{2})(?:\s*[-–]\s*(\d{1,2})\.(\d{2}))?,\s*([^,]+),\s*(.+?)\.?$/.exec(normalized);if(!match){if(/^\d/.test(line))throw Error('Okänd SVT-tid: '+line);continue;}
 if(!sport)throw Error('SVT sport saknas');
 if(sport==='Curling')throw Error('Tävlingsspecifik komplettering krävs för '+sport);
 if(sport==='Bordtennis'&&!['2026-12-10','2026-12-11','2026-12-12','2026-12-13'].includes(guide.date))throw Error('Tävlingsspecifik komplettering krävs för '+sport);
 const time=match[1].padStart(2,'0')+':'+match[2],end=match[3]?match[3].padStart(2,'0')+':'+match[4]:null;
 const title=(sport==='Vintersport'?'':sport+' – ')+match[6];
 // Convert Stockholm wall time, including summer/winter offsets.
 let instant=Date.parse(guide.date+'T'+time+':00Z');
 for(let i=0;i<2;i++){const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant)).filter(p=>p.type!=='literal').map(p=>[p.type,+p.value]));instant-=Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second)-Date.parse(guide.date+'T'+time+':00Z');}
 events.push({date:guide.date,sport:['Bordtennis','Fotboll','Ishockey','Handboll','Ridsport','Längdskidor'].includes(sport)?sport:'Övrigt',time,title,meta:(end?'Sändning till '+end:'Sluttid ej verifierad')+' · Separat match-/tävlingsstart ej verifierad',channel:match[5].replaceAll('/',' / '),service:'SVT / SVT Play',url:source,sourceUrl:source,broadcastUrl:source,startTimeUTC:new Date(instant).toISOString(),facts:[{label:'SVT:s officiella sändningsprogram',url:source}]});
}
for(const e of events.filter(e=>e.sport==='Bordtennis'&&['2026-12-11','2026-12-12','2026-12-13'].includes(e.date))){const u='https://www.svt.se/sport/bordtennis/sa-sander-svt-bordtennis-2026';const r=await fetch(u);if(!r.ok)throw Error('SVT bordtennis HTTP '+r.status);const t=(await r.text()).replace(/<[^>]+>/g,' ');if(e.date==='2026-12-13'&&e.time==='04:00'){if(!t.includes('Semifinaler: 06.15-10.15'))throw Error('Ändrad WTT-tid ej verifierad');e.time='06:15';e.startTimeUTC=e.date+'T05:15:00.000Z';}if(!t.includes(e.date==='2026-12-13'?'Söndag 13 december':e.date==='2026-12-12'?'Lördag 12 december':'Fredag 11 december')||!t.includes(e.time.replace(':','.')))throw Error('WTT-pass kan inte bekräftas');Object.assign(e,{title:'WTT Finals Hong Kong – '+(Number(e.time.slice(0,2))<10?'morgonpass':'dagpass'),venue:'Kai Tak Arena, Hongkong',league:'WTT Finals Hong Kong',url:'bordtennis.html?date='+guide.date+'&pass='+e.time,meta:(e.date==='2026-12-13'?'Semifinaler och finaler':e.date==='2026-12-12'?'Kvartsfinaler':'Åttondelsfinaler')+' · Individuella matchstarter ej verifierade',ttSession:{round:e.date==='2026-12-13'?'Semifinaler och finaler':e.date==='2026-12-12'?'Kvartsfinaler':'Åttondelsfinaler',note:e.date==='2026-12-13'?(e.time==='06:15'?'SVT:s tävlingsguide, uppdaterad 12 december kl. 18.17, anger 06.15–10.15. Allmänna programmet, uppdaterat kl. 15.24, anger ännu 04.00–08.00. Den senare tävlingsguiden används. Semifinaler: Hugo Calderano – Wang Chuqin; Truls Möregårdh – Shunsuke Togami; Wang Yidi – Miwa Harimoto; Kuai Man – Sun Yingsha. Separata matchstarter ej verifierade.':'Finalpass 13.00–15.30 enligt SVT. Finalernas matchpar och separata matchstarter ej verifierade.'):e.date==='2026-12-12'?'Verifierade matchpar i passet: Hina Hayata – Wang Yidi; Truls Möregårdh – Wen Ruibo. Motståndaren till Hugo Calderano är inte entydigt angiven. Individuella matchstarter ej verifierade.':'',source:u,checkedAt:new Date().toISOString()}});e.facts.push({label:'SVT: tävlingsspecifikt program',url:u},{label:'Arrangören: arena',url:'https://kaitaksportspark.com.hk/events-tickets/wtt-finals-hong-kong-2026'});}
for(const e of events.filter(e=>e.sport==='Bordtennis'&&e.date==='2026-12-10')){const u='https://sbtf.se/landslag/truls-pa-plats-pa-wtt-finals-tungviktsmote-direkt/';const r=await fetch(u);if(!r.ok)throw Error('SBTF HTTP '+r.status);const t=(await r.text()).replace(/<[^>]+>/g,' ');if(!t.includes('12:30')||!t.includes('Lebrun'))throw Error('SBTF matchtid kan inte verifieras');Object.assign(e,{title:'Truls Möregårdh – Félix Lebrun',matchTime:'12:30',venue:'Kai Tak Arena, Hongkong',league:'WTT Finals Hong Kong',url:'bordtennis.html?date='+guide.date,meta:'Åttondelsfinal herrsingel · Planerad matchstart 12:30 · Kai Tak Arena',ttMatch:{home:'Truls Möregårdh',away:'Félix Lebrun',source:u,checkedAt:new Date().toISOString()}});e.facts.push({label:'SBTF: matchpar och planerad svensk matchstart',url:u},{label:'Arena: arrangörens evenemangssida',url:'https://kaitaksportspark.com.hk/events-tickets/wtt-finals-hong-kong-2026'});}
if(events.some(e=>e.sport==='Ishockey'&&/\bNHL,/.test(e.title))){
 const prior=new Date(Date.parse(guide.date+'T12:00Z')-86400000).toISOString().slice(0,10);
 const url='https://api-web.nhle.com/v1/schedule/'+prior;
 const schedule=JSON.parse(execFileSync('curl',['--fail','--silent','--show-error','--location','--max-time','45','--retry','1',url],{encoding:'utf8',maxBuffer:10000000}));
 enrichSvtNhl(events,(schedule.gameWeek||[]).flatMap(d=>d.games||[]),guide.date,url);
}
if(!events.length&&lines.length)throw Error('SVT-sektionen kunde inte tolkas för '+guide.date);
guide.svtCheck={date:guide.date,checkedAt:new Date().toISOString(),sourceUrl:source,confirmedBroadcasts:events.length,status:events.length?'verified':'verified-empty'};
guide.events=guide.events.filter(e=>e.sourceUrl!==source);
for(const e of guide.events){if(e.sourceUrl?.includes('/sport/langd/'))e.sport='Längdskidor';if(e.sourceUrl?.includes('/sport/segling/'))e.sport='Segling';}
guide.events=guide.events.filter(e=>!/Pay-Per-View|Endast PPV/i.test(e.title+' '+e.meta+' '+e.sourceUrl));
guide.events.push(...events);guide.events.sort((a,b)=>a.sport.localeCompare(b.sport,'sv')||a.time.localeCompare(b.time));
fs.writeFileSync('dist/guide-data.js','globalThis.sportGuide='+JSON.stringify(guide)+';\n');
console.log(JSON.stringify({date:guide.date,svt:events.length,total:guide.events.length}));
