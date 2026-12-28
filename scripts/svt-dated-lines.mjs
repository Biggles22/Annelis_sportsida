export function svtLiveLines(text,sectionDate,targetDate){
 const lines=(text.includes('Livesändningar')?text.slice(text.indexOf('Livesändningar')+'Livesändningar'.length):'').split('\n').map(s=>s.trim()).filter(Boolean);
 const next=new Date(Date.parse(sectionDate+'T12:00Z')+86400000).toISOString().slice(0,10);
 const nextWeekday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',weekday:'long'}).format(new Date(next+'T12:00Z'));
 let sport;const out=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(/^[A-Za-zÅÄÖåäö ]+:$/.test(line)){sport=line;continue;}
  if(!/^\d/.test(line))continue;
  const note=(line+' '+(lines[i+1]||'')).match(/spelas natten mot ([a-zåäö]+)/i);
  let date=sectionDate;
  if(note){if(note[1].toLowerCase()!==nextWeekday)throw Error('SVT nattdatum är inte entydigt');date=next;}
  if(date===targetDate){if(sport)out.push(sport);out.push(line.replace(/\s*\(spelas natten mot[^)]*\)/i,''));}
 }
 return out;
}
