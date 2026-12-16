import { run, withDifficulty } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts';
const root = new URL('..', import.meta.url).pathname; const c = withDifficulty(loadContent(root), process.argv[4] ?? 'singularity');
const s = run(c, +(process.argv[3] ?? 1000), BOTS[process.argv[2]]);
for (const r of s.series.filter((_: any, i: number) => i % 12 === 11)) console.log(JSON.stringify(r));
console.log(s.ending, 'rev', s.lastRev?.toFixed(1), 'cost', s.lastCost?.toFixed(1), 'funding', s.funding, 'inc', s.incidents, 'heavy', s.heavy, 'hidden', s.hidden.length, Object.keys(s.tech).join(','));
const cnt: any = {}; for (const l of s.log) { const k = l.type + (['world','choice','main','override','funding','bridge','exposed','judgement','project_start','seal','goal'].includes(l.type) ? ':' + l.id + '@' + l.year : ''); cnt[k] = (cnt[k] ?? 0) + 1; } console.log(Object.entries(cnt).map(([k, v]) => k + (v as number > 1 ? 'x' + v : '')).join(' '));
