import { run, indDep } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts';
const c = loadContent(new URL('..', import.meta.url).pathname);
for (const b of process.argv.slice(2)) { const s = run(c, 1000, BOTS[b]); console.log(b, s.ending, s.endYear, c.industries.map((i: any) => i.id + ':' + indDep(c, s, i.id).toFixed(0)).join(' '), Object.keys(s.tech).length, 'rp', s.rp.toFixed(0)); }
