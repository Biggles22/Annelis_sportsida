import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';

// A changed guide must have a new URL, even while Pages caches the old asset.
const directory = new URL('../dist/', import.meta.url);
const guide = await readFile(new URL('guide-data.js', directory));
const appVersion = createHash('sha256').update(await readFile(new URL('app.js', directory))).digest('hex').slice(0, 16);
const footballVersion = createHash('sha256').update(await readFile(new URL('allsvenskan.js', directory))).digest('hex').slice(0, 16);
const contextVersion = createHash('sha256').update(await readFile(new URL('match-context.js', directory))).digest('hex').slice(0, 16);
const nhlVersion = createHash('sha256').update(await readFile(new URL('nhl.js', directory))).digest('hex').slice(0,16);
const ttVersion = createHash('sha256').update(await readFile(new URL('tabletennis.js', directory))).digest('hex').slice(0,16);
const version = createHash('sha256').update(guide).digest('hex').slice(0, 16);
for (const name of await readdir(directory)) {
  if (!name.endsWith('.html')) continue;
  const file = new URL(name, directory);
  const source = await readFile(file, 'utf8');
  const updated = source.replace(/src="guide-data\.js(?:\?[^"\s]*)?"/g, `src="guide-data.js?v=${version}"`).replace(/src="app\.js(?:\?[^"\s]*)?"/g, `src="app.js?v=${appVersion}"`).replace(/src="allsvenskan\.js(?:\?[^"\s]*)?"/g, `src="allsvenskan.js?v=${footballVersion}"`);
  let final = updated.replace(/src="tabletennis\.js(?:\?[^"\s]*)?"/g, `src="tabletennis.js?v=${ttVersion}"`).replace(/src="match-context\.js(?:\?[^"\s]*)?"/g, `src="match-context.js?v=${contextVersion}"`);
  for(const match of final.matchAll(/src="(guide-\d{4}-\d{2}-\d{2}\.js)(?:\?[^"\s]*)?"/g)){
    const hash=createHash('sha256').update(await readFile(new URL(match[1],directory))).digest('hex').slice(0,16);
    final=final.replace(match[0],`src="${match[1]}?v=${hash}"`);
  }
  final=final.replace(/src="nhl\.js(?:\?[^"\s]*)?"/g, `src="nhl.js?v=${nhlVersion}"`);
  if (final !== source) await writeFile(file, final);
}
