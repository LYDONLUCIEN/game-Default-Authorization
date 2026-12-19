// 诊断：每种自动打法的结局、玩家最后的份额和排名、压力抉择次数、拒绝董事会次数、失败原因
// 用法：node tools/diag.ts [局数] [世界] [打法,打法]
import { run, withDifficulty, rivalShare } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts';
const N = +(process.argv[2] ?? 8); const worlds = process.argv[3] && process.argv[3] !== 'all' ? [process.argv[3]] : ['singularity', 'steps']; const only = process.argv[4]?.split(',');
const base = loadContent(new URL('..', import.meta.url).pathname); const press = new Set(base.choice.filter((e: any) => e.pressure).map((e: any) => e.id));
for (const w of worlds) { const c0 = withDifficulty(base, w); const ovr = process.env.OVR ? JSON.parse(process.env.OVR) : {}; const c = { ...c0, balance: { ...c0.balance, ...ovr, end: { ...c0.balance.end, ...(ovr.end ?? {}) } } }; console.log('==', w);
  for (const id of only ?? Object.keys(BOTS)) { const p = BOTS[id]; const t: any = {}; let share = 0, top = 0, first = 0, pr = 0, ref = 0, ovr = 0, fund = 0, tru = 0, H = 0, D = 0, yr = 0;
    for (let i = 0; i < N; i++) { const s = run(c, 1000 + i * 7919, p); const e = s.ending.replace('ending_', '').replace('fail_', '✗'); t[e] = (t[e] ?? 0) + 1;
      const rs = rivalShare(c, s); const big = Math.max(0, ...Object.values(rs)) * (100 - s.myShare); share += s.myShare / N; top += big / N; if (s.myShare >= big) first++;
      pr += s.log.filter((l: any) => press.has(l.id)).length / N; ref += s.log.filter((l: any) => l.type === 'refuse').length / N; ovr += s.log.filter((l: any) => l.type === 'override').length / N; fund += s.funding / N; tru += s.TRU / N; H += s.H / N; D += s.D / N; yr += s.endYear / N; }
    console.log(' ', id.padEnd(10), JSON.stringify(t).padEnd(58), `到${yr.toFixed(0)} 份额${share.toFixed(0)} 最大对手${top.toFixed(0)} 第一${first}/${N} 压力${pr.toFixed(1)} 拒${ref.toFixed(1)} 让${ovr.toFixed(1)} 融${fund.toFixed(1)} 信${tru.toFixed(0)} 能${H.toFixed(0)} 依${D.toFixed(0)}`); } }
