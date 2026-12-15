import fs from 'node:fs';
import vm from 'node:vm';
const base={};vm.runInNewContext(fs.readFileSync('dist/guide-data.js','utf8'),base);const today=base.sportGuide.date;const tomorrow=new Date(Date.parse(today+'T12:00Z')+86400000).toISOString().slice(0,10);
const n=JSON.parse(fs.readFileSync('dist/nhl-data.json'));
for(const f of fs.readdirSync('dist').filter(f=>f==='guide-data.js'||/^guide-\d{4}-\d{2}-\d{2}\.js$/.test(f))){
 const c={};vm.runInNewContext(fs.readFileSync('dist/'+f,'utf8'),c);const g=c.sportGuide||c.sportGuidePreview;if(!g||![today,tomorrow].includes(g.date))continue;
 for(const e of g.events.filter(e=>e.league==='NHL')){
 const m=n.fixtures.find(m=>m.homeTeam.abbrev===e.home&&m.awayTeam.abbrev===e.away&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(m.startTimeUTC))===g.date);
 if(!m?.venue)throw Error('Missing NHL venue '+e.url);
 const venue=m.venue;const old=e.venue;if(old&&old!==venue)e.meta=e.meta.replace(old,venue);e.venue=venue;if(e.meta.startsWith('NHL · Grundserien · '))e.meta='NHL · Grundserien · '+venue;
 e.facts=(e.facts||[]).filter(f=>!f.label.startsWith('Arena och karta:'));e.facts.push({label:'Arena och karta: '+venue,url:'https://www.openstreetmap.org/search?query='+encodeURIComponent(venue)});
 }
 fs.writeFileSync('dist/'+f,'globalThis.'+(c.sportGuide?'sportGuide':'sportGuidePreview')+'='+JSON.stringify(g)+';\n');
}
