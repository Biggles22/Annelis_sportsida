import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const today=process.argv[2]||new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date());
const tomorrow=new Date(Date.parse(today+'T12:00Z')+86400000).toISOString().slice(0,10);
const read=(file,key)=>{const s=fs.readFileSync(file,'utf8');if(!key)return JSON.parse(s);const c={};vm.runInNewContext(s,c);return c[key];};
const run=(script,...args)=>execFileSync(process.execPath,['scripts/'+script,...args],{stdio:'inherit'});
const originals=new Map(fs.readdirSync('dist').filter(n=>fs.statSync('dist/'+n).isFile()&&n!=='nhl-swedes.json').map(n=>['dist/'+n,fs.readFileSync('dist/'+n)]));
try{
 const days=[];
 for(const date of [today,tomorrow]){
  run('build-daily-guide.mjs',date);
  run('complete-guide.mjs',date);
  run('add-svt-guide.mjs');
  run('add-disney-nhl.mjs');
  run('refresh-ha-fixtures.mjs');
  days.push({guide:read('dist/guide-data.js','sportGuide'),shl:read('dist/shl-data.js','shlSnapshot'),ha:read('dist/ha-data.json')});
 }
 fs.writeFileSync('dist/guide-data.js','globalThis.sportGuide='+JSON.stringify(days[0].guide)+';\n');
 const preview='guide-'+tomorrow+'.js';
 fs.writeFileSync('dist/'+preview,'globalThis.sportGuidePreview='+JSON.stringify(days[1].guide)+';\n');
 const shl=days[0].shl;shl.fixtures=days.flatMap(d=>d.shl.fixtures);
 fs.writeFileSync('dist/shl-data.js','globalThis.shlSnapshot='+JSON.stringify(shl)+';\n');
 const ha=days[0].ha;ha.fixtures=days.flatMap(d=>d.ha.fixtures);
 fs.writeFileSync('dist/ha-data.json',JSON.stringify(ha,null,2)+'\n');
 for(const name of fs.readdirSync('dist').filter(n=>n.endsWith('.html'))){
  let html=fs.readFileSync('dist/'+name,'utf8');
  html=html.replace(/\s*<script src="guide-\d{4}-\d{2}-\d{2}\.js[^"\s]*"><\/script>/g,'');
  html=html.replace(/(<script src="guide-data\.js[^"\s]*"><\/script>)/,`$1\n<script src="${preview}"></script>`);
  fs.writeFileSync('dist/'+name,html);
 }
 run('refresh-ha-official.mjs');
 run('refresh-nhl-snapshot.mjs',preview);
 run('align-nhl-guide-venues.mjs');
 run('version-guide-assets.mjs');
 console.log(JSON.stringify({days:days.map(d=>({date:d.guide.date,events:d.guide.events.length}))}));
}catch(error){
 for(const name of fs.readdirSync('dist'))if(name!=='nhl-swedes.json'&&fs.statSync('dist/'+name).isFile()&&!originals.has('dist/'+name))fs.unlinkSync('dist/'+name);
 for(const [file,content]of originals)fs.writeFileSync(file,content);
 throw error;
}
