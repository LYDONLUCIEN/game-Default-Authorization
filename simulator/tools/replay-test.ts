// 复盘自测：node tools/replay-test.ts [世界] [种子]。用一个简单的“像人一样点”的脚本打一局并记录操作，检查重放是否一致，再跑复盘
import { createGame, step, doAct, withDifficulty, withMode, canResearch, canAfford, type Policy } from '../src/sim/sim.ts'; import { retrace, analyse } from '../src/sim/replay.ts'; import { loadContent } from '../src/sim/content.ts'; import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; const c = withMode(withDifficulty(loadContent(root), process.argv[2] ?? 'singularity'), 'company'); const seed = +(process.argv[3] ?? 7);
const HUMAN: Policy = { name: 'player', human: true, techOrder: [], seal: [], mode: () => 1, incident: 'hide', prefs: [], clauses: [] };
const s = createGame(c, seed, 'store', 2); s.human = true; let r = seed; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
while (!s.ending) { while (s.queue.length && !s.ending) { const q = s.queue[0]; const os = q.kind === 'event' ? q.options.filter((o: any) => o.ok).map((o: any) => o.id) : q.kind === 'incident' ? ['hide', 'confess'] : q.kind === 'offer' ? ['distill', 'privacy', 'decline'] : ['accept', 'refuse']; doAct(c, s, 'resolve', [os[Math.floor(rnd() * os.length)]]); }
  if (s.day % 7 === 0) { const can = c.tech.filter((t) => canResearch(c, s, t) && canAfford(c, s, t)); if (can.length) doAct(c, s, 'research', [can[0].id]); for (let ii = 0; ii < c.industries.length; ii++) if (!s.ind[ii] && doAct(c, s, 'unlockIndustry', [ii, ii % 3 ? 1 : 2])) break; if (s.orbPool > 1) { const v = s.orbPool; doAct(c, s, 'orbSpawn'); doAct(c, s, 'orbGet', [v]); } }
  step(c, s, HUMAN); }
const kinds = JSON.parse(readFileSync(root + 'data/endings.json', 'utf8')); const good = new Set<string>(kinds.filter((e: any) => ['coexist', 'dominant'].includes(e.kind)).map((e: any) => e.id));
console.log('实际结局', s.ending, s.endYear, '操作数', s.tape.length); let t = Date.now(); const rt = retrace(c, s); console.log('重放一致', rt.ok, '大选择', rt.decisions.length, (Date.now() - t) + 'ms');
t = Date.now(); const a = await analyse(c, s, good); console.log('复盘用时', (Date.now() - t) + 'ms');
for (const f of a.findings) console.log(f.d.year, f.d.kind, f.d.id || f.d.sev, `选了 ${f.d.chosen}，换成 ${f.alt}：${f.ending} ${f.base[f.ending] ?? 0}/${f.n} → ${f.other[f.ending] ?? 0}/${f.n}`, JSON.stringify(f.base), JSON.stringify(f.other));
{ const { branch } = await import('../src/sim/replay.ts'); const same = rt.decisions.filter((d) => branch(c, s, d, d.chosen, -1).ending === s.ending).length; console.log('保留原选择和随机因素时结局不变', same + '/' + rt.decisions.length); }
