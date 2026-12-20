// “先代劳，某一年起全部改成陪练并坦白”：看丢掉的专业能力和信任还能不能补回来
// 用法：node tools/late-switch.ts [局数]    环境变量 OVR 可临时改参数，例如 OVR='{"hRecover":1}'
import { createGame, step, withDifficulty, setIndMode } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts';
const N = +(process.argv[2] ?? 12); const base = loadContent(new URL('..', import.meta.url).pathname); const ovr = process.env.OVR ? JSON.parse(process.env.OVR) : {};
for (const w of ['singularity', 'steps']) { const c0 = withDifficulty(base, w); const c = { ...c0, balance: { ...c0.balance, ...ovr, mode: 'company' } }; console.log('==', w);
  for (const Y of [2029, 2031, 2033]) { const t: any = {}; let H = 0, Hmin = 0, tru = 0, nSw = 0;
    for (let i = 0; i < N; i++) { const s = createGame(c, 1000 + i * 7919, 'store', -1); let g = 0, sw = false, lo = 100;
      while (!s.ending && g++ < 6000) { if (!sw && s.year >= Y) { sw = true; c.industries.forEach((_, ii) => { if (s.ind[ii] === 1) { if (s.indLock) s.indLock[ii] = 0; setIndMode(c, s, ii, 2); } }); }
        step(c, s, sw ? { ...BOTS.care, techOrder: BOTS.care.techOrder } : BOTS.grow); if (sw) lo = Math.min(lo, s.H); }
      const e = (s.ending ?? 'none').replace('ending_', '').replace('fail_', '✗'); t[e] = (t[e] ?? 0) + 1; H += s.H / N; if (sw) { Hmin += lo; nSw++; } tru += s.TRU / N; }
    console.log(`  ${Y} 年起改`, JSON.stringify(t).padEnd(70), `专业能力 改之后最低${(Hmin / (nSw || 1)).toFixed(0)} → 最后${H.toFixed(0)}  信任${tru.toFixed(0)}`); } }
