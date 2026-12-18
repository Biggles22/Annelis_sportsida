const zone='Europe/Stockholm';
const dateOf=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date(value));
const timeOf=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));
const normalize=value=>value.normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
export function enrichSvtNhl(events,games,date,source){
 for(const event of events.filter(e=>e.sport==='Ishockey'&&/\bNHL,/.test(e.title))){
  const pair=/\bNHL,\s*(.+?)\s*[-–]\s*(.+)$/.exec(event.title);
  if(!pair)throw Error('SVT NHL: matchpar kan inte tolkas');
  const names=pair.slice(1).map(normalize).sort().join('|');
  const matches=games.filter(g=>dateOf(g.startTimeUTC)===date&&[g.homeTeam.placeName.default,g.awayTeam.placeName.default].map(normalize).sort().join('|')===names);
  if(matches.length!==1)throw Error('SVT NHL: matchpar/svenskt datum kan inte verifieras '+event.title);
  const game=matches[0],home=game.homeTeam.abbrev,away=game.awayTeam.abbrev;
  Object.assign(event,{league:'NHL',home,away,title:game.homeTeam.placeName.default+' – '+game.awayTeam.placeName.default,
   url:`nhl.html?a=${home}&b=${away}&date=${date}`,venue:game.venue.default,
   matchTime:timeOf(game.startTimeUTC),matchStartTimeUTC:game.startTimeUTC,timeKind:'broadcast'});
  event.meta=event.meta.replace('Separat match-/tävlingsstart ej verifierad','Matchstart '+event.matchTime+' · '+event.venue);
  event.facts.push({label:'NHL: officiellt matchprogram (kan visa resultat)',url:source},
   {label:'Arena och karta: '+event.venue,url:'https://www.openstreetmap.org/search?query='+encodeURIComponent(event.venue)});
 }
 return events;
}
