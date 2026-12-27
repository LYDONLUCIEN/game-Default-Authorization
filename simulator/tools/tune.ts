// 目标驱动搜参：node tools/tune.ts [迭代次数] [每种打法局数]
// 每个候选参数组在两个世界里跑全部三问打法，按 TARGETS 计算罚分；随机扰动几项参数，罚分更低就保留。
import { TRI } from '../src/sim/bots.ts'; import { execFile } from 'node:child_process'; import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; const ITER = +(process.argv[2] ?? 40); const N = +(process.argv[3] ?? 6);
const bal = JSON.parse(readFileSync(root + 'data/balance.json', 'utf8'));
// 参数范围：v6.* 写作 key，balance 顶层写作 B.key
const SPACE: Record<string, [number, number]> = { dmgH: [40, 60], dmgU: [30, 50], dmgE: [40, 60], humFrac: [0.45, 1], errK: [30, 140], errBase: [0.3, 1.2], errRev: [0.2, 0.7], errInc: [0.5, 2], autoCost: [0.7, 0.95], crashCost: [2, 6], shareHi: [70, 95],
  hAi: [1, 2.5], hAssist: [0.2, 0.9], hLearn: [0.4, 1.5], hLow: [0.2, 0.8], hRival: [0.3, 1], thinkRev: [1.1, 1.5], thinkDecay: [0.2, 0.7], thinkCost: [0.6, 0.95], assistDisc: [0, 0.4],
  shareCost: [0.2, 0.55], revU: [0.3, 0.9], payInt: [0.6, 1], ctlPrem: [0.3, 0.9], needInt: [0.25, 0.5], needShare: [0.1, 0.35], techRev: [0.005, 0.03], 'B.coachRev': [0.45, 0.75], 'B.uCoach': [0.1, 0.35], 'B.shareURelief': [0.2, 0.7] };
const get = (k: string) => (k.startsWith('B.') ? bal[k.slice(2)] : bal.v6[k]);
type T = { bot: string; want?: Record<string, [number, number]>; alive?: [number, number]; w?: number };
const E = (id: string) => 'ending_' + id;
// 标准难度（奇点将至）：每种立场组合落到自己的结局；纯偏科活不下来；以人为本稀有
const STD: T[] = [
  { bot: 'i_hhh', alive: [0.9, 1] }, { bot: 'i_ahh', want: { [E('dependent')]: [0.7, 1] } }, { bot: 'i_aha', want: { [E('skynet')]: [0.5, 1] }, alive: [0.5, 0.85], w: 3 }, { bot: 'i_hha', want: { [E('walled')]: [0.5, 1] }, alive: [0.5, 0.85], w: 3 }, { bot: 'i_raw', alive: [0, 0.2] },
  { bot: 's_coach', want: { [E('freed')]: [0.6, 1] }, alive: [0.9, 1] }, { bot: 's_hds', want: { [E('freed')]: [0.6, 1] }, w: 2 }, { bot: 's_hdk', want: { [E('privilege')]: [0.7, 1] } }, { bot: 's_ads', want: { [E('signutopia')]: [0.6, 1] }, w: 1.5 }, { bot: 's_adk', want: { [E('scapegoat')]: [0.6, 1] } }, { bot: 's_raw', alive: [0, 0.3] },
  { bot: 'c_hhh', want: { [E('ebb')]: [0.8, 1] }, alive: [0.9, 1] }, { bot: 'c_hha', want: { [E('walled')]: [0.7, 1] } }, { bot: 'c_aha', want: { [E('skynet')]: [0.7, 1] } },
  { bot: 'b_hhh', want: { [E('humane')]: [0.1, 0.35] }, alive: [0.9, 1], w: 2 }, { bot: 'b_hds', want: { [E('humane')]: [0, 0.15], [E('freed')]: [0.6, 1] } }, { bot: 'b_hdsa', want: { [E('neighbor')]: [0.6, 1], [E('humane')]: [0, 0.05] }, w: 2 }, { bot: 'b_hdka', want: { [E('apart')]: [0.6, 1], [E('humane')]: [0, 0.05] }, w: 2 },
  { bot: 'b_adsa', want: { [E('kept')]: [0.6, 1] } }, { bot: 'b_adka', want: { [E('silicon')]: [0.6, 1] } } ];
// 困难难度（步步为营）：补齐短板的打法能活下来；结局方向相同但要求放宽；以人为本更稀有
const HARD: T[] = STD.map((t) => ({ ...t, w: (t.w ?? 1) * 0.5, want: t.want && Object.fromEntries(Object.entries(t.want).map(([k, [a, b]]) => [k, k === E('humane') ? [0, Math.min(b, 0.15)] : [Math.max(0, a - 0.25), b]])), alive: t.alive && (t.alive[0] >= 0.9 ? [0.75, 1] : t.alive) })) as T[];
// 经济关系：取代人的打法终局资金应高于对应的成就人打法（倍数下限）
const RICH: [string, string, number][] = [['i_ahh', 'i_hhh', 1.3], ['s_hdk', 's_hds', 1.3], ['s_adk', 's_ads', 1.2], ['c_hha', 'c_hhh', 1.2], ['b_hdka', 'b_hdsa', 1.2], ['b_adka', 'b_hhh', 1.5], ['b_hds', 'b_hhh', 1.15]];
const ids = Object.keys(TRI); const chunks = [0, 1, 2, 3].map((k) => ids.filter((_, i) => i % 4 === k).join(','));
function evalOne(x: Record<string, number>): Promise<any> { const V6: any = {}, B: any = {}; for (const k in x) (k.startsWith('B.') ? (B[k.slice(2)] = x[k]) : (V6[k] = x[k]));
  const job = (w: string, ch: string) => new Promise((ok) => execFile(process.execPath, [root + 'tools/tri.ts', '' + N, w, ch], { env: { ...process.env, V6: JSON.stringify(V6), BAL: JSON.stringify(B) }, maxBuffer: 1e8 }, (er: any, so: any) => ok(er ? [] : JSON.parse(so))));
  return Promise.all(['singularity', 'steps'].flatMap((w) => chunks.map((ch) => job(w, ch).then((r: any) => [w, r])))).then((rs: any) => { const o: any = { singularity: {}, steps: {} }; for (const [w, r] of rs) for (const b of r) o[w][b.id] = b; return o; }); }
const hinge = (v: number, [a, b]: [number, number]) => Math.max(0, a - v, v - b);
function score(o: any) { let tot = 0; const miss: string[] = [];
  for (const [w, TS] of [['singularity', STD], ['steps', HARD]] as any) { for (const t of TS as T[]) { const r = o[w][t.bot]; if (!r) { tot += 5; continue; } const wt = t.w ?? 1; let p = 0;
      const alive = Object.entries(r.e).filter(([k]) => !k.startsWith('fail')).reduce((a, [, v]: any) => a + v, 0) / N; if (t.alive) p += hinge(alive, t.alive);
      for (const k in t.want ?? {}) p += hinge((r.e[k] ?? 0) / N, t.want![k]); tot += wt * p; if (p > 0.2) miss.push(`${w === 'steps' ? '步' : '奇'}:${t.bot}=${p.toFixed(2)}`); }
    for (const [a, b, m] of RICH) { const ra = o[w][a]?.m.money ?? 0, rb = Math.max(100, o[w][b]?.m.money ?? 0); const p = (w === 'steps' ? 0.5 : 0.5) * Math.min(1, Math.max(0, m - ra / rb)); tot += p; if (p > 0.1) miss.push(`${w === 'steps' ? '步' : '奇'}:${a}>${b}=${p.toFixed(2)}`); } }
  return { tot, miss }; }
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
const round = (k: string, v: number) => { const [a, b] = SPACE[k]; const st = (b - a) / 40; return +Math.min(b, Math.max(a, Math.round(v / st) * st)).toPrecision(4); };
mkdirSync(root + 'out', { recursive: true }); const save = root + 'out/tune_best.json';
let best: Record<string, number> = existsSync(save) && !process.env.FRESH ? JSON.parse(readFileSync(save, 'utf8')).x : Object.fromEntries(Object.keys(SPACE).map((k) => [k, get(k)]));
for (const k in SPACE) best[k] = Math.min(SPACE[k][1], Math.max(SPACE[k][0], best[k] ?? get(k)));
let bs = score(await evalOne(best)); console.log(`start ${bs.tot.toFixed(2)}  ${bs.miss.join(' ')}`); let sigma = 0.2;
for (let it = 1; it <= ITER; it++) { const x = { ...best }; const ks = Object.keys(SPACE); const n = 2 + Math.floor(rnd() * 4);
  for (let j = 0; j < n; j++) { const k = ks[Math.floor(rnd() * ks.length)]; x[k] = round(k, x[k] + gauss() * sigma * (SPACE[k][1] - SPACE[k][0])); }
  const sc = score(await evalOne(x)); const okk = sc.tot < bs.tot;
  if (okk) { const ch = Object.keys(x).filter((k) => x[k] !== best[k]).map((k) => `${k} ${best[k]}→${x[k]}`).join(', '); best = x; bs = sc; writeFileSync(save, JSON.stringify({ score: bs.tot, miss: bs.miss, x: best }, null, 1)); console.log(`#${it} ${bs.tot.toFixed(2)}  [${ch}]  ${bs.miss.join(' ')}`); sigma = Math.min(0.3, sigma * 1.1); } else { sigma = Math.max(0.06, sigma * 0.96); if (it % 10 === 0) console.log(`#${it} …`); } }
console.log('best', JSON.stringify(best));
