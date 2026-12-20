import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const load=name=>fs.readFileSync('dist/'+name,'utf8');
const readData=(base='guide-data.js')=>{const c={};vm.runInNewContext(load(base),c);return c.sportGuide||c.sportGuidePreview};
const current=readData();
const tomorrow=new Date(Date.parse(current.date+'T12:00Z')+86400000).toISOString().slice(0,10);
const previewFile=[...load('index.html').matchAll(/src="(guide-\d{4}-\d{2}-\d{2}\.js)/g)][0]?.[1];
assert.ok(previewFile,'Both-day build must attach preview');
const next=readData(previewFile);assert.equal(next.date,tomorrow);
const nhl=JSON.parse(load('nhl-data.json'));
for(const day of [current,next]){
 assert.ok(day.events.length>0);
 if(day.svtCheck){assert.equal(day.svtCheck.date,day.date);assert.equal(day.events.filter(e=>e.sourceUrl===day.svtCheck.sourceUrl).length,day.svtCheck.confirmedBroadcasts);if(!day.svtCheck.confirmedBroadcasts)assert.equal(day.svtCheck.status,'verified-empty');}
 for(const e of day.events){
  if(/^Viaplay NHL-måndag:/.test(e.title)){assert.equal(e.league,'NHL');assert.ok(e.home&&e.away);assert.equal(e.url,`nhl.html?a=${e.home}&b=${e.away}&date=${day.date}`);assert.ok(nhl.fixtures.some(g=>g.homeTeam.abbrev===e.home&&g.awayTeam.abbrev===e.away&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(g.startTimeUTC))===day.date),'Studio must link to an officially verified fixture');}
  for(const key of ['date','time','sport','title','channel','service','sourceUrl','broadcastUrl'])assert.ok(e[key],key);
  assert.ok(!/pay-per-view/i.test(e.sourceUrl),'Separate PPV is outside subscription');assert.equal(e.date,day.date);assert.match(e.time,/^(?:[01]\d|2[0-3]):[0-5]\d$/);
  if(!e.url.startsWith('http'))assert.ok(fs.existsSync('dist/'+e.url.split('?')[0]));
 }
 for(const e of day.events.filter(e=>e.league==='NHL')){
  const game=nhl.fixtures.find(g=>g.homeTeam.abbrev===e.home&&g.awayTeam.abbrev===e.away&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(g.startTimeUTC))===day.date);
  assert.ok(game,'NHL fixture '+e.title);assert.equal(game.homeTeam.score,undefined);assert.equal(game.awayTeam.score,undefined);assert.equal(game.gameState,undefined);
 }
}
function ui({path='dagens-sport.html',when=current.date+'T10:00:00Z',search='',channels,previewOverride}={}){
 class FixedDate extends Date{constructor(...a){super(...(a.length?a:[when]))}}
 const node=()=>({dataset:{},textContent:'',hidden:true,innerHTML:'',addEventListener(){},before(){},after(){}});
 const root=node();if(path==='dagens-sport.html')root.dataset.view='timeline';
 const count=node(),picker=node(),heading=node();
 const c={Intl,Date:FixedDate,URLSearchParams,location:{search},requestAnimationFrame(){},localStorage:{getItem:()=>channels?JSON.stringify({version:6,sports:['Ishockey'],channels}):null},document:{head:{insertAdjacentHTML(){}},querySelector:k=>({'#events':root,'#count':count,'[data-guide-days]':picker,'.today-heading h1':heading,'.guide .section-head h2':heading})[k],querySelectorAll:()=>[],createElement:node}};
 const files=[...load(path).matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"/g)].map(m=>m[1]);
 vm.createContext(c);files.forEach(file=>vm.runInContext(file===previewFile&&previewOverride?previewOverride:load(file),c));
 return {html:root.innerHTML,count:count.textContent,picker};
}
for(const path of ['index.html','dagens-sport.html'])for(const day of [current,next]){
 const view=ui({path,search:'?dag='+day.date});
 assert.equal(Number.parseInt(view.count,10),day.events.filter(e=>!e.status).length);
 assert.ok(view.picker.innerHTML.includes('I dag')&&view.picker.innerHTML.includes('I morgon'));
 assert.ok(view.picker.innerHTML.includes('aria-current="date">'+(day===current?'I dag':'I morgon')));
 const disney=ui({path,search:'?dag='+day.date,channels:['Disney+']});
 const wanted=day.events.filter(e=>e.sport==='Ishockey'&&e.service==='Disney+'&&!e.status);
 assert.equal(Number.parseInt(disney.count,10),wanted.length);
 if(path==='dagens-sport.html'){
  const times=[...view.html.matchAll(/class="time">(\d\d:\d\d)/g)].map(x=>x[1]);
  assert.deepEqual(times,[...times].sort());
 }
 assert.equal(Number.parseInt(ui({path,when:current.date+'T23:10:00Z'}).count,10),next.events.length,'Stockholm midnight uses tomorrow, not stale primary');
}
// Primary overrides a stale same-date preview, preserving same-day updates.
const stalePreview=load(previewFile).replace(next.date,current.date);
assert.equal(Number.parseInt(ui({previewOverride:stalePreview}).count,10),current.events.length,'Primary must override stale same-date preview');
// Exercise actual detail context for every NHL and SHL match on both dates.
for(const day of [current,next])for(const e of day.events.filter(e=>['NHL','SHL'].includes(e.league))){
 const root={before(){},after(){}},extra=[];
 const c={Intl,Date,URLSearchParams,location:{pathname:e.league==='NHL'?'/nhl.html':'/shl.html',search:'?a='+e.home+'&b='+e.away+'&date='+e.date+(e.gameId?'&game='+e.gameId:'')},sportGuide:current,sportGuidePreview:next,shlSnapshot:readDataSnapshot(),fetch:async()=>({json:async()=>nhl}),document:{querySelector:()=>root,createElement(){const n={innerHTML:''};extra.push(n);return n}}};c.globalThis=c;
 vm.runInNewContext(load('match-context.js'),c);await new Promise(r=>setTimeout(r,0));
 const html=extra.map(n=>n.innerHTML).join('');assert.ok(html.includes('Matchstart '),e.title);assert.ok(!html.includes('Ingen verifierad sändning'),e.title);assert.ok(html.includes(e.channel),e.title);assert.ok(!html.includes('Slutresultat'));if(e.gameId){const m=nhl.fixtures.find(m=>m.id===e.gameId);const t=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(m.startTimeUTC));assert.ok(html.includes('Matchstart '+t));assert.ok(html.includes(e.time));for(const other of day.events.filter(o=>o.home===e.home&&o.away===e.away&&o.gameId&&o.gameId!==e.gameId))assert.ok(!html.includes('<b>'+other.time+'</b>'));}
}
function readDataSnapshot(){const c={};vm.runInNewContext(load('shl-data.js'),c);return c.shlSnapshot;}
console.log('PASS: both dates, fields, links, exact filter counts, chronological order, Stockholm midnight and NHL/SHL detail channels/start times; score-free fixtures.');

for(const day of [current,next]) for(const e of day.events.filter(e=>e.league==='NHL')){const fixture=nhl.fixtures.find(m=>m.homeTeam.abbrev===e.home&&m.awayTeam.abbrev===e.away&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(m.startTimeUTC))===day.date);assert.equal(e.venue,fixture.venue,'NHL guide venue must match official fixture');if(e.meta.startsWith('NHL · Grundserien · '))assert.ok(e.meta.endsWith(fixture.venue),'Rendered arena must match fixture');}
