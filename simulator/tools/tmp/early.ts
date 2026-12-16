import { run, withDifficulty } from '../../src/sim/sim.ts'; import { BOTS } from '../../src/sim/bots.ts'; import { loadContent } from '../../src/sim/content.ts';
const c = withDifficulty(loadContent(new URL('../..', import.meta.url).pathname), process.argv[3] ?? 'singularity');
const s = run(c, 1000, BOTS[process.argv[2] ?? 'grow']);
for (const p of s.series.slice(0, 40)) if (Math.round(p.t * 12) % 3 === 0) console.log(p.t, 'money', p.money, 'rev', p.rev, 'cost', p.cost, 'data', p.data, 'tech', p.nTech, 'users', p.users, 'INT', p.INT, 'SPR', p.SPR);
console.log(s.log.filter((l: any) => ['research', 'unlock', 'funding', 'open'].includes(l.type) && l.day < 900).map((l: any) => `${l.day}:${l.type[0]}:${l.id}`).join(' '));
