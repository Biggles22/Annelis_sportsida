import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const load=name=>fs.readFileSync('dist/'+name,'utf8');
const readData=(base='guide-data.js')=>{const c={};vm.runInNewContext(load(base),c);return c.sportGuide||c.sportGuidePreview};
const next=readData('guide-2026-12-05.js');
assert.equal(next.date,'2026-12-05');
assert.equal(next.events.filter(e=>e.service==='Disney+'&&e.league==='NHL').length,4);
assert.ok(next.events.every(e=>e.date===next.date&&/^\d\d:\d\d$/.test(e.time)&&e.sourceUrl?.startsWith('https://')&&e.broadcastUrl?.startsWith('https://')));
const nhl=JSON.parse(load('nhl-data.json'));
for(const e of next.events.filter(e=>e.league==='NHL')){
 const g=nhl.fixtures.find(g=>g.homeTeam.abbrev===e.home&&g.awayTeam.abbrev===e.away&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(g.startTimeUTC))===next.date);
 assert.ok(g&&g.homeTeam.score===undefined&&g.awayTeam.score===undefined);
}
function ui({path='dagens-sport.html',when='2026-12-04T16:00:00Z',search='',channels}={}){
 class FixedDate extends Date{constructor(...a){super(...(a.length?a:[when]))}}
 const node=()=>({dataset:{},textContent:'',hidden:true,innerHTML:'',addEventListener(){},before(){},after(){}});
 const root=node();if(path==='dagens-sport.html')root.dataset.view='timeline';
 const count=node(),picker=node(),heading=node();
 const c={Intl,Date:FixedDate,URLSearchParams,location:{search},requestAnimationFrame(){},localStorage:{getItem:()=>channels?JSON.stringify({version:6,sports:['Ishockey'],channels}):null},document:{head:{insertAdjacentHTML(){}},querySelector:k=>({'#events':root,'#count':count,'[data-guide-days]':picker,'.today-heading h1':heading,'.guide .section-head h2':heading})[k],querySelectorAll:()=>[],createElement:node}};
 const files=[...load(path).matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"/g)].map(m=>m[1]);
 vm.createContext(c);files.forEach(file=>vm.runInContext(load(file),c));
 return {html:root.innerHTML,count:count.textContent,picker};
}
for(const path of ['index.html','dagens-sport.html']){
 const fri=ui({path,when:'2026-12-04T16:00:00Z'});
 const sat=ui({path,search:'?dag=2026-12-05'});
 assert.ok(!fri.html.includes('Nas'+'hville Predators – Columbus Blue Jackets'));
 assert.ok(sat.html.includes('Nashville Predators – Columbus Blue Jackets'));
 assert.ok(sat.html.includes('Sverige – Skottland')&&sat.html.includes('15:30'));
 if(readData().date==='2026-12-04'){
  assert.ok(fri.picker.innerHTML.includes('I morgon')&&!fri.picker.hidden);
  assert.ok(sat.picker.innerHTML.includes('2026-12-05')&&sat.picker.innerHTML.includes('aria-current="date">I morgon'));
 }else{
  const current=ui({path,when:'2026-12-05T10:00:00Z'});
  assert.equal(Number.parseInt(current.count,10),readData().events.length,'Current primary guide must override the older same-date preview');
  assert.ok(current.html.includes('Nashville Predators – Columbus Blue Jackets'));
 }
 const rollover=ui({path,when:'2026-12-04T23:10:00Z'});
 assert.ok(rollover.html.includes('Nashville Predators – Columbus Blue Jackets'));
}
const disney=ui({search:'?dag=2026-12-05',channels:['Disney+']});
assert.equal(disney.count,4);
const wanted=next.events.filter(e=>e.service==='Disney+'&&e.league==='NHL').map(e=>e.time);
assert.deepEqual([...disney.html.matchAll(/class="time">(\d\d:\d\d)/g)].map(x=>x[1]),[...wanted].sort());
console.log('PASS: primary current guide takes precedence, both day views, Stockholm midnight rollover, Disney filter, chronological display and score-free NHL fixtures.');
