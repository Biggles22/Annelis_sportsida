import assert from 'node:assert/strict';import {svtLiveLines} from './svt-dated-lines.mjs';
const text='Livesändningar\nFotboll:\n20.00-21.00, SVT1/SVT Play, VM-krönika.\nIshockey:\n02.00-05.15, SVT1/SVT Play, Junior-VM, Sverige-Tyskland (h).\n(spelas natten mot onsdag) Guide';
assert.equal(svtLiveLines(text,'2026-12-29','2026-12-29').filter(x=>/^\d/.test(x)).length,1);
assert.ok(svtLiveLines(text,'2026-12-29','2026-12-30').some(x=>x.startsWith('02.00')));
assert.deepEqual(svtLiveLines(text,'2026-12-29','2026-12-28'),[]);
assert.throws(()=>svtLiveLines(text.replace('onsdag','fredag'),'2026-12-29','2026-12-30'));
assert.equal(svtLiveLines('Livesändningar\nIshockey:\n21.30-00.10, SVT2, JVM','2026-12-28','2026-12-28').length,2);
console.log('PASS: SVT explicit overnight weekday moves broadcast to correct Swedish date; unknown dates rejected.');
