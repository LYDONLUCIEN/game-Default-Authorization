// 三问打法批量推演：node tools/tri.ts [局数] [世界] [打法id,…]　不带打法 id 时每种打法开一个子进程并行跑
import { run, triState, withDifficulty } from '../src/sim/sim.ts'; import { TRI } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts';
import { execFile } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; const N = +(process.argv[2] ?? 16); const diff = process.argv[3] ?? 'singularity'; const one = process.argv[4];
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
if (one) { const c: any = withDifficulty(loadContent(root), diff); if (process.env.V6) Object.assign(c.balance.v6, JSON.parse(process.env.V6)); if (process.env.BAL) Object.assign(c.balance, JSON.parse(process.env.BAL));
  const out: any[] = []; for (const id of one.split(',')) { const e: any = {}; const M: any = {}; const st: any = {};
    for (let i = 0; i < N; i++) { const s = run(c, 1000 + i * 7919, TRI[id]); e[s.ending] = (e[s.ending] ?? 0) + 1; const t = triState(c, s); const k = '低好坏'[t.int] + '低好坏'[t.spr] + '低好坏'[t.ctl]; st[k] = (st[k] ?? 0) + 1;
      for (const [k2, v] of Object.entries({ int: s.int, spr: s.spr, ctl: s.ctl, ctlMax: s.ctlMax, loss: t.loss, U: t.U, ERR: t.ERR, money: s.money, share: s.myShare, year: s.endYear, K: s.K })) (M[k2] ??= []).push(v as number); }
    out.push({ id, name: TRI[id].name, e, st, m: Object.fromEntries(Object.entries(M).map(([k, v]: any) => [k, +med(v).toFixed(0)])) }); }
  console.log(JSON.stringify(out)); }
else { const ids = Object.keys(TRI); const res = await Promise.all(ids.map((id) => new Promise((ok) => execFile(process.execPath, [process.argv[1], '' + N, diff, id], { env: process.env, maxBuffer: 1e8 }, (er: any, so: any, se: any) => ok(er ? { id, err: se.slice(-400) } : JSON.parse(so)[0])))));
  mkdirSync(root + 'out', { recursive: true }); writeFileSync(root + `out/tri_${diff}.json`, JSON.stringify(res, null, 1));
  for (const r of res) console.log(r.err ? `${r.id} ERROR ${r.err}` : `${r.id} ${r.name}\n   ${JSON.stringify(r.e).replace(/ending_|fail_|"/g, '')}  ${JSON.stringify(r.st).replace(/"/g, '')}\n   ${JSON.stringify(r.m).replace(/"/g, '')}`); }
