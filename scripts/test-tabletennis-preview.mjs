import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const guides={};for(const f of ['dist/guide-data.js','dist/guide-2026-12-16.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),guides);
for(const g of [guides.sportGuide,guides.sportGuidePreview]){assert.equal(g.events.filter(e=>e.sport==='Bordtennis').length,0);assert.equal(g.svtCheck.status,'verified-empty');}
for(const query of ['date=2026-12-15','date=2026-12-16','date=2026-12-16']){const root={innerHTML:''};vm.runInNewContext(fs.readFileSync('dist/tabletennis.js','utf8'),{...guides,Intl,Date,URLSearchParams,location:{search:'?'+query},document:{querySelector:()=>root}});assert.ok(root.innerHTML.includes('Ingen match är verifierad'));assert.ok(!/Slutresultat|vinnare:|setställning:/i.test(root.innerHTML));}
console.log('PASS: no invented table-tennis matches for either guide or future URL; SVT empty days verified.');
