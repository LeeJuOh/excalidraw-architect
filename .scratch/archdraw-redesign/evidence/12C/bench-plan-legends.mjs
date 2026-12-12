// planLegends alone on a scene file, main and branch builds interleaved: node bench-plan-legends.mjs <scene.json> <main dist> <branch dist>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const [scene, ...dists] = process.argv.slice(2);
const els = JSON.parse(fs.readFileSync(scene, 'utf8')).elements;
const store = new Map(els.map(e => [e.id, e]));
const mods = await Promise.all(dists.map(d => import(pathToFileURL(d + '/core/legend.js').href)));
const res = dists.map(() => []);
for (let round = 0; round < 8; round++) {
  for (const [i, m] of mods.entries()) {
    for (let w = 0; w < 100; w++) m.planLegends(store);
    const t = performance.now();
    for (let k = 0; k < 1000; k++) m.planLegends(store);
    res[i].push((performance.now() - t) / 1000);
  }
}
for (const [i, r] of res.entries()) { r.sort((a,b)=>a-b); console.log(dists[i].split('/').slice(-2).join('/'), 'median', r[4].toFixed(4), 'min', r[0].toFixed(4), 'ms'); }
