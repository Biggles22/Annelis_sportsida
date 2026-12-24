import { readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';

const api = 'https://api-web.nhle.com/v1';
let active=0;const queue=[];
const json=async url=>{if(active>=1)await new Promise(resolve=>queue.push(resolve));active++;try{await new Promise(resolve=>setTimeout(resolve,400));for(let attempt=0;attempt<3;attempt++){const r=await fetch(url,{signal:AbortSignal.timeout(60000)});if(r.status===429&&attempt<2){await new Promise(resolve=>setTimeout(resolve,5000*(attempt+1)));continue;}if(!r.ok)throw Error('NHL HTTP '+r.status+' '+url);return r.json();}}finally{active--;queue.shift()?.();}};

const snapshotUrl = new URL('../dist/nhl-data.json', import.meta.url);
const current = JSON.parse(await readFile(snapshotUrl, 'utf8'));
const guideContext = { globalThis: {} };
vm.runInNewContext(await readFile(new URL('../dist/guide-data.js', import.meta.url), 'utf8'), guideContext);
const guide = guideContext.globalThis.sportGuide;
const guides=[guide];
if(process.argv[2]){const c={};vm.runInNewContext(await readFile(new URL('../dist/'+process.argv[2],import.meta.url),'utf8'),c);guides.push(c.sportGuidePreview||c.sportGuide);}
const pairs = guides.flatMap(day=>day.events
  .filter(event => event.league === 'NHL' && event.home && event.away)
  .map(event => [event.home, event.away, day.date]));
const teams = [...new Set(pairs.flatMap(([home,away])=>[home,away]))];
const seasons = [20262027, 20252026];

const compactGame = game => ({
  id: game.id,
  gameDate: game.gameDate,
  startTimeUTC: game.startTimeUTC,
  gameState: game.gameState,
  venue: game.venue?.default || '',
  awayTeam: {
    abbrev: game.awayTeam.abbrev,
    placeName: game.awayTeam.placeName?.default || game.awayTeam.abbrev,
    ...(Number.isInteger(game.awayTeam.score) ? { score: game.awayTeam.score } : {})
  },
  homeTeam: {
    abbrev: game.homeTeam.abbrev,
    placeName: game.homeTeam.placeName?.default || game.homeTeam.abbrev,
    ...(Number.isInteger(game.homeTeam.score) ? { score: game.homeTeam.score } : {})
  }
});

const [standingsResponse, ...scheduleResponses] = await Promise.all([
  json(`${api}/standings/now`),
  ...teams.flatMap(team => seasons.map(season =>
    json(`${api}/club-schedule-season/${team}/${season}`)
  ))
]);

if(standingsResponse.standings?.length!==32||scheduleResponses.some(r=>!r.games?.length))throw Error('Incomplete NHL response');
const schedules = {};
teams.forEach((team, teamIndex) => {
  schedules[team] = seasons.flatMap((_, seasonIndex) =>
    scheduleResponses[teamIndex * seasons.length + seasonIndex].games || []
  );
});

const standings = {};
for (const row of standingsResponse.standings || []) {
  standings[row.teamAbbrev.default] = {
    leagueSequence: row.leagueSequence,
    wins: row.wins,
    losses: row.losses,
    otLosses: row.otLosses,
    points: row.points
  };
}

const completed = game => ['OFF', 'FINAL'].includes(game.gameState);
const newest = (a, b) => (b.gameDate + b.startTimeUTC).localeCompare(a.gameDate + a.startTimeUTC);
const results = teams.length ? Object.fromEntries(teams.map(team => [
  team,
  schedules[team].filter(completed).sort(newest).slice(0, 3).map(compactGame)
])) : (current.results || {});

const meetings = pairs.length ? Object.fromEntries(pairs.map(([a, b]) => [
  `${a}-${b}`,
  schedules[a]
    .filter(game => completed(game) && [game.homeTeam?.abbrev, game.awayTeam?.abbrev].includes(b))
    .sort(newest)
    .slice(0, 5)
    .map(compactGame)
])) : (current.meetings || {});

const fixtureRows = pairs.flatMap(([home, away, date]) => schedules[home]
  .filter(game => game.homeTeam?.abbrev === home && game.awayTeam?.abbrev === away &&
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(new Date(game.startTimeUTC)) === date))
  .filter(Boolean)
  .map(game => ({
    id: game.id, gameDate: game.gameDate, startTimeUTC: game.startTimeUTC,
    venue: game.venue?.default || '',
    awayTeam: { abbrev: game.awayTeam.abbrev, placeName: game.awayTeam.placeName?.default || game.awayTeam.abbrev },
    homeTeam: { abbrev: game.homeTeam.abbrev, placeName: game.homeTeam.placeName?.default || game.homeTeam.abbrev }
  }));

const fixtures=[...new Map(fixtureRows.map(g=>[g.id,g])).values()];

// Historical standings avoid revealing the outcome through changed points or record.
const pregameStandings = {};
for (const gameDate of new Set(fixtures.map(g => g.gameDate))) {
  const asOf = new Date(new Date(gameDate + 'T12:00:00Z') - 86400000).toISOString().slice(0,10);
  const response = await fetch(`${api}/standings/${asOf}`);
  if (!response.ok) continue;
  const payload = await response.json();
  if (!payload.standings?.length || payload.standings.some(row => row.date && row.date !== asOf)) continue;
  pregameStandings[gameDate] = {asOf, standings:Object.fromEntries(payload.standings.map(row => [row.teamAbbrev.default, {
    leagueSequence:row.leagueSequence,wins:row.wins,losses:row.losses,otLosses:row.otLosses,points:row.points
  }]))};
}
await writeFile(snapshotUrl, JSON.stringify({
  updatedAt: new Date().toISOString(),
  standings,
  pregameStandings,
  meetings,
  results,
  fixtures
}));
