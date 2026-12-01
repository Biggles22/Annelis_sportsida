import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export const broadcasterSource='https://help.viaplay.com/sv/nhl/';
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const clubs={ANA:'Anaheim Ducks',BOS:'Boston Bruins',BUF:'Buffalo Sabres',CGY:'Calgary Flames',CAR:'Carolina Hurricanes',CHI:'Chicago Blackhawks',COL:'Colorado Avalanche',CBJ:'Columbus Blue Jackets',DAL:'Dallas Stars',DET:'Detroit Red Wings',EDM:'Edmonton Oilers',FLA:'Florida Panthers',LAK:'Los Angeles Kings',MIN:'Minnesota Wild',MTL:'Montréal Canadiens',NSH:'Nashville Predators',NJD:'New Jersey Devils',NYI:'New York Islanders',NYR:'New York Rangers',OTT:'Ottawa Senators',PHI:'Philadelphia Flyers',PIT:'Pittsburgh Penguins',SJS:'San Jose Sharks',SEA:'Seattle Kraken',STL:'St. Louis Blues',TBL:'Tampa Bay Lightning',TOR:'Toronto Maple Leafs',UTA:'Utah Mammoth',VAN:'Vancouver Canucks',VGK:'Vegas Golden Knights',WSH:'Washington Capitals',WPG:'Winnipeg Jets'};
const codeFor=s=>Object.keys(clubs).find(k=>normalize(clubs[k])===normalize(s));
const text=s=>s.replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/g,' ').replace(/&#(?:8211|8212);|&(?:ndash|mdash);/g,'–').replace(/&eacute;/g,'é').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
export function parseDisneyList(html){
 if(!text(html).includes('Matcher som visas på Disney+'))throw Error('Disney+ list section missing');
 const rows=[...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(m=>text(m[1])).map(s=>s.match(/^(\d{1,2})\/(\d{1,2}):\s*(.*?)\s*[–—]\s*(.*?)$/)).filter(Boolean);
 if(!rows.length)throw Error('No dated Disney+ fixtures in official broadcaster list');
 return rows.map(m=>{const home=codeFor(m[3]),away=codeFor(m[4]);if(!home||!away)throw Error('Unrecognized Disney+ team '+m[0]);return {day:+m[1],month:+m[2],home,away}});
}
const dayOf=utc=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(utc));
const timeOf=utc=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(utc));
const get=async(url,format)=>{const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error('HTTP '+r.status+' '+url);return format==='json'?r.json():r.text()};
export async function disneyNhlEvents(date,reader=get){
 const rows=parseDisneyList(await reader(broadcasterSource,'text'));
 const relevant=rows.filter(r=>r.day===+date.slice(8)&&r.month===+date.slice(5,7));
 if(!relevant.length)return [];
 const previous=new Date(Date.parse(date+'T12:00:00Z')-864e5).toISOString().slice(0,10),scheduleUrl='https://api-web.nhle.com/v1/schedule/'+previous;
 const schedule=await reader(scheduleUrl,'json');if(!schedule.gameWeek?.length)throw Error('NHL schedule unavailable');
 const games=schedule.gameWeek.flatMap(d=>d.games||[]);
 return relevant.map(row=>{
  const matches=games.filter(g=>g.homeTeam?.abbrev===row.home&&g.awayTeam?.abbrev===row.away&&g.startTimeUTC&&dayOf(g.startTimeUTC)===date);
  if(matches.length!==1)throw Error('Disney+ date/fixture differs from official NHL schedule: '+date+' '+row.home+'-'+row.away);
  const g=matches[0],time=timeOf(g.startTimeUTC),venue=g.venue?.default||'Arena ej verifierad';
  return {date,sport:'Ishockey',league:'NHL',home:row.home,away:row.away,title:clubs[row.home]+' – '+clubs[row.away],time,timeKind:'match',matchTime:time,venue,startTimeUTC:g.startTimeUTC,channel:'ESPN på Disney+',service:'Disney+',url:'nhl.html?a='+row.home+'&b='+row.away+'&date='+date,sourceUrl:broadcasterSource,broadcastUrl:'https://www.disneyplus.com/sv-se',meta:'NHL · '+venue+' · Matchstart '+time+' · Separat sändningsstart ej verifierad',facts:[{label:'Viaplay: matchen visas exklusivt på Disney+',url:broadcasterSource},{label:'NHL: officiellt matchprogram (kan visa resultat)',url:scheduleUrl},{label:'NHL: ESPN på Disney+ i Sverige',url:'https://www.nhl.com/sv/news/nhl-och-disney-plus-ingar-femarigt-avtal-i-sverige-och-finland'}]};
 });
}
export function mergeDisneyEvents(events,added){
 return [...events.filter(e=>!(e.league==='NHL'&&e.service==='Disney+')&&!added.some(d=>e.league==='NHL'&&e.home===d.home&&e.away===d.away&&e.date===d.date)),...added].sort((a,b)=>a.sport.localeCompare(b.sport,'sv')||a.time.localeCompare(b.time));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const path=new URL('../dist/guide-data.js',import.meta.url),raw=await readFile(path,'utf8'),g=JSON.parse(raw.replace(/^globalThis\.sportGuide\s*=\s*/,'').replace(/;\s*$/,''));
 const added=await disneyNhlEvents(g.date);g.events=mergeDisneyEvents(g.events,added);g.disneyNhlCheckedAt=new Date().toISOString();g.disneyNhlSource=broadcasterSource;
 await writeFile(path,'globalThis.sportGuide='+JSON.stringify(g)+';\n');await import('./version-guide-assets.mjs');console.log(JSON.stringify({date:g.date,verifiedDisneyNhl:added.length,events:g.events.length}));
}
