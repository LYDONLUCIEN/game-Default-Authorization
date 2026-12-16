// 容错模拟：node tools/tolerance.ts [局数]
// 1) 不知道目标的玩家（只有倾向）在两个模式、两个世界里的结局分布
// 2) 知道目标的攻略打法，掺入 0–50% 的随机决策后，打出目标结局的比例
// 3) 攻略打法在各项结局条件上的余量
import { run, withDifficulty, withMode, routeStatus, laborDep } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts'; import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; const N = +(process.argv[2] ?? 30); const base = loadContent(root);
const Z = JSON.parse(readFileSync(root + 'text/zh/endings.json', 'utf8')); const kinds: any = Object.fromEntries(JSON.parse(readFileSync(root + 'data/endings.json', 'utf8')).map((e: any) => [e.id, e.kind]));
const WN: any = { singularity: '奇点将至', steps: '步步为营' }, MN: any = { company: '公司', awaken: '觉醒' }; const out: string[] = ['# 容错模拟', '', `每格 ${N} 局。`, ''];
const dist = (c: any, p: any) => { const e: any = {}; const ss: any[] = []; for (let i = 0; i < N; i++) { const s = run(c, 1000 + i * 7919, p); e[s.ending] = (e[s.ending] ?? 0) + 1; ss.push(s); } return { e, ss }; };
const fmt = (e: any) => Object.entries(e).sort((a: any, b: any) => b[1] - a[1]).map(([k, v]: any) => `${Z[k].name} ${Math.round((100 * v) / N)}%`).join('、');
out.push('## 1. 不知道目标的玩家', '', '| 倾向 | 模式 | 世界 | 好结局合计 | 结局分布 |', '|---|---|---|---|---|');
for (const id of ['naiveMoney', 'naiveCareful', 'naiveCoach', 'naiveFollow', 'random']) for (const mode of ['company', 'awaken']) for (const w of ['singularity', 'steps']) {
  const { e } = dist(withDifficulty(base, w), { ...BOTS[id], play: mode }); const good = Object.entries(e).filter(([k]) => ['dominant', 'coexist'].includes(kinds[k])).reduce((a, [, v]: any) => a + v, 0);
  out.push(`| ${BOTS[id].name.replace('不知道目标·', '')} | ${MN[mode]} | ${WN[w]} | ${Math.round((100 * good) / N)}% | ${fmt(e)} |`); console.log(out[out.length - 1]); }
const GUIDE: [string, string][] = [['brake', 'ending_signature'], ['humane', 'ending_humane'], ['laborShare', 'ending_shared'], ['coach', 'ending_mentor'], ['neighbor', 'ending_neighbor'], ['expand', 'ending_skynet'], ['symb', 'ending_symbiosis'], ['mach', 'ending_machines'], ['voyage', 'ending_voyage'], ['standby', 'ending_standby'], ['codec', 'ending_codecision']];
const NZ = [0, 0.1, 0.2, 0.3, 0.5];
out.push('', '## 2. 知道目标但会犯错', '', '每次决策（选科技、选代劳或陪练、处理事件和事故）有这么大的比例是随便选的。格子里是打出目标结局的比例，括号里是任意好结局的比例。', '', `| 目标结局 | 世界 | ${NZ.map((n) => '犯错 ' + n * 100 + '%').join(' | ')} |`, `|---|---|${NZ.map(() => '---').join('|')}|`);
for (const [id, end] of GUIDE) for (const w of ['singularity', 'steps']) { const cells = NZ.map((nz) => { const { e } = dist(withDifficulty(base, w), { ...BOTS[id], noise: nz || undefined, _order: undefined } as any); const good = Object.entries(e).filter(([k]) => ['dominant', 'coexist'].includes(kinds[k])).reduce((a, [, v]: any) => a + v, 0); return `${Math.round((100 * (e[end] ?? 0)) / N)}%（${Math.round((100 * good) / N)}%）`; });
  out.push(`| ${Z[end].name} | ${WN[w]} | ${cells.join(' | ')} |`); console.log(out[out.length - 1]); }
// 3) 条件余量
const E = base.balance.end; const q = (a: number[], f: number) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
const CONDS: [string, string, [string, (s: any, c: any) => number, number][]][] = [
  ['brake', '人类签字', [['依赖度', (s) => s.D, E.sigD], ['信任', (s) => s.TRU, E.sigTru], ['专业能力（不低于全面依赖线）', (s) => s.H, E.depH]]],
  ['humane', '以人为本', [['信任', (s) => s.TRU, E.humTru], ['专业能力', (s) => s.H, E.humH]]],
  ['laborShare', '共享成果', [['劳动依赖', (s, c) => laborDep(c, s), E.laborDep], ['分配', (s) => s.SHARE, E.shareHi], ['专业能力', (s) => s.H, E.laborH], ['信任', (s) => s.TRU, E.sharedTru]]],
  ['coach', '良师', [['陪练用户占比 ×100', (s) => 100 * (s.coachShare ?? 0), 100 * E.mentorCoach], ['依赖度', (s) => s.D, E.mentorD], ['专业能力', (s) => s.H, E.mentorH], ['信任', (s) => s.TRU, E.mentorTru]]],
  ['standby', '随时待命', [['信任', (s) => s.TRU, E.standbyTru], ['专业能力', (s) => s.H, E.depH]]],
  ['codec', '共同决策', [['信任', (s) => s.TRU, E.coTru], ['专业能力', (s) => s.H, E.coH]]],
];
out.push('', '## 3. 攻略打法在各项条件上的余量', '', '“低位”是 10 局里最差的那一局左右（第 10 百分位）。余量 = 中位数 − 门槛。', '', '| 结局 | 世界 | 条件 | 门槛 | 低位 | 中位数 | 余量 | 满足的局 |', '|---|---|---|---|---|---|---|---|');
for (const [id, nm, cs] of CONDS) for (const w of ['singularity', 'steps']) { const c = withDifficulty(base, w); const { ss } = dist(c, BOTS[id]); const cm = withMode(c, BOTS[id].play ?? 'company'); const live = ss.filter((s) => !s.ending.startsWith('fail'));
  for (const [cn, f, th] of cs) { const v = live.map((s) => f(s, cm)); if (!v.length) continue; out.push(`| ${nm} | ${WN[w]} | ${cn} | ${+th.toFixed(1)} | ${q(v, 0.1).toFixed(0)} | ${q(v, 0.5).toFixed(0)} | ${(q(v, 0.5) - th).toFixed(0)} | ${Math.round((100 * v.filter((x) => x >= th).length) / N)}% |`); console.log(out[out.length - 1]); } }
writeFileSync(root + 'out/tolerance.md', out.join('\n') + '\n');
