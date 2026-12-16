// 批量跑局：node tools/batch.ts [每种打法的局数] [打法id,…]
import { run, routeStatus, laborDep, critDep, withDifficulty } from '../src/sim/sim.ts';
import { BOTS } from '../src/sim/bots.ts';
import { loadContent } from '../src/sim/content.ts';
import { writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; const diff = process.argv[4] ?? 'singularity'; const c = withDifficulty(loadContent(root), diff);
const N = +(process.argv[2] ?? 200); const ids = process.argv[3] ? process.argv[3].split(',') : Object.keys(BOTS);
const kinds: any = Object.fromEntries(JSON.parse((await import('node:fs')).readFileSync(root + 'data/endings.json', 'utf8')).map((e: any) => [e.id, e.kind]));
const out: any[] = []; const med = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
for (const id of ids) { const p = BOTS[id]; const ends: any = {}; const yrs: number[] = [], D: number[] = [], K: number[] = [], H: number[] = [], T: number[] = [], ops: number[] = [], rp: number[] = [], tech: number[] = [], U: number[] = [], ev: number[] = [], crit: number[] = [], lab: number[] = [], sh: number[] = []; let win = 0, early = 0;
  const evc: any = {};
  for (let i = 0; i < N; i++) { const s = run(c, 1000 + i * 7919, p); ends[s.ending] = (ends[s.ending] ?? 0) + 1; yrs.push(s.endYear); D.push(s.D); K.push(s.K); H.push(s.H); T.push(s.TRU); ops.push(s.ops); tech.push(Object.keys(s.tech).length); U.push(s.U); crit.push(critDep(c, s)); lab.push(laborDep(c, s)); sh.push(s.SHARE);
    if (['dominant', 'coexist'].includes(kinds[s.ending])) win++; if (s.endYear < 2033) early++;
    let n = 0; for (const l of s.log) if (l.type === 'world') { n++; evc[l.id] = (evc[l.id] ?? 0) + 1; } ev.push(n); }
  const top = Object.entries(evc).sort((a: any, b: any) => b[1] - a[1]).slice(0, 8).map(([k, v]: any) => `${k}:${(v / N).toFixed(1)}`).join(' ');
  out.push({ id, name: p.name, N, win: +(100 * win / N).toFixed(1), early, endings: ends, endYear: med(yrs), D: +med(D).toFixed(1), K: +med(K).toFixed(1), H: +med(H).toFixed(1), TRU: +med(T).toFixed(1), U: +med(U).toFixed(1), crit: +med(crit).toFixed(1), labor: +med(lab).toFixed(1), share: +med(sh).toFixed(0), ops: med(ops), tech: med(tech), worldEvents: med(ev), top });
  const o = out[out.length - 1]; console.log(`\n== ${id} ${p.name}\n 通关 ${o.win}%  2033前结束 ${early}  结束年份 ${o.endYear}  D ${o.D} K ${o.K} H ${o.H} TRU ${o.TRU} U ${o.U} 关键 ${o.crit} 劳动 ${o.labor} 分配 ${o.share} 操作 ${o.ops} 科技 ${o.tech} 世界事件 ${o.worldEvents}\n `, JSON.stringify(ends), '\n ', top); }
writeFileSync(root + `out/batch_${diff}.json`, JSON.stringify(out, null, 1));
