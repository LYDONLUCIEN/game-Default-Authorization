// 参数搜索：node tools/search.ts [目标文件] [轮数] [--apply]
// 目标文件写明：要调的参数和范围、每种打法的目标（结局比例、通关率、结束年份的区间）。
// 程序从当前参数出发，每轮并行试 8 组随机改动，保留离目标最近的一组。
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { run, withDifficulty } from '../src/sim/sim.ts';
import { BOTS } from '../src/sim/bots.ts';
import { loadContent } from '../src/sim/content.ts';
const root = new URL('..', import.meta.url).pathname;
const kinds: any = Object.fromEntries(JSON.parse(readFileSync(root + 'data/endings.json', 'utf8')).map((e: any) => [e.id, e.kind]));
const get = (c: any, path: string) => { if (path.startsWith('difficulty.')) { const [, d, k] = path.split('.'); return c.difficulty[d][k] ?? c.balance[k]; } if (path.startsWith('projects.')) { const [, id, k] = path.split('.'); return c.projects.find((p: any) => p.id === id)[k]; } return path.split('.').reduce((o, k) => o[k], c.balance); };
const set = (c: any, path: string, v: number) => { if (path.startsWith('difficulty.')) { const [, d, k] = path.split('.'); c.difficulty[d][k] = v; return; } if (path.startsWith('projects.')) { const [, id, k] = path.split('.'); c.projects.find((p: any) => p.id === id)[k] = v; return; } const ks = path.split('.'); const last = ks.pop()!; ks.reduce((o, k) => o[k], c.balance)[last] = v; };
export function evaluate(spec: any, params: Record<string, number>, over: any = {}) {
  const c: any = loadContent(root); Object.assign(c.balance, over); for (const k in params) set(c, k, params[k]);
  // 每条目标可以写 diff（singularity 奇点将至 / steps 步步为营），不写就是 singularity。同一种打法在不同难度下分别统计
  // noise：每次决策有这么大的比例随便选（模拟会犯错的玩家）。ratio：true 时取“有 noise 的比例 ÷ 不犯错时的比例 × 100”
  const keyOf = (t: any, nz = t.noise ?? 0) => t.bot + '@' + (t.diff ?? 'singularity') + '@' + nz; const keys = [...new Set(spec.targets.flatMap((t: any) => (t.ratio ? [keyOf(t), keyOf(t, 0)] : [keyOf(t)])))] as string[]; const stats: any = {};
  for (const key of keys) { const [id, diff, nz] = key.split('@'); const cd = withDifficulty(c, diff); const pol: any = +nz ? { ...BOTS[id], noise: +nz, _order: undefined } : BOTS[id]; const ends: any = {}; const yrs: number[] = []; let win = 0, early = 0, tech = 0; const evN: any = {}, evY: any = {};
    for (let i = 0; i < spec.seeds; i++) { const s = run(cd, 1000 + i * 7919, pol); ends[s.ending] = (ends[s.ending] ?? 0) + 1; yrs.push(s.endYear); tech += Object.keys(s.tech).length; if (['dominant', 'coexist'].includes(kinds[s.ending])) win++; if (s.endYear < 2033) early++;
      const seen: any = {}; for (const l of s.log) if (!seen[l.id] && ['main', 'world', 'choice', 'judgement', 'project_start'].includes(l.type)) { const k = l.type === 'judgement' ? 'judgement' : l.type === 'project_start' ? 'project_start' : l.id; if (seen[k]) continue; seen[k] = 1; evN[k] = (evN[k] ?? 0) + 1; (evY[k] ??= []).push(l.year); } }
    yrs.sort((a, b) => a - b); const pct: any = {}; for (const e in ends) pct[e] = (100 * ends[e]) / spec.seeds; const ev: any = {}; for (const k in evN) { evY[k].sort((a: number, b: number) => a - b); ev[k] = { pct: (100 * evN[k]) / spec.seeds, year: evY[k][Math.floor(evY[k].length / 2)] }; }
    stats[key] = { win: (100 * win) / spec.seeds, early: (100 * early) / spec.seeds, endYear: yrs[Math.floor(yrs.length / 2)], tech: tech / spec.seeds, ends: pct, ev }; }
  let loss = 0; const miss: string[] = [];
  const rows: any[] = [];
  for (const t of spec.targets) { const st = stats[keyOf(t)]; const m = t.metric as string; const val = (st: any) => (m === 'win' ? st.win : (st.ends[m] ?? 0));
    // 指标：win 通关率、early 2033 年前结束、endYear 结束年份中位数、tech 平均研发数、ev:事件 出现比例、evYear:事件 首次出现年份中位数、其余为结局 id 的比例
    const v = t.ratio ? (100 * val(st)) / Math.max(val(stats[keyOf(t, 0)]), 100 / spec.seeds) : m === 'win' ? st.win : m === 'early' ? st.early : m === 'endYear' ? st.endYear : m === 'tech' ? st.tech : m.startsWith('ev:') ? (st.ev[m.slice(3)]?.pct ?? 0) : m.startsWith('evYear:') ? (st.ev[m.slice(7)]?.year ?? 0) : (st.ends[m] ?? 0);
    const scale = m === 'endYear' || m.startsWith('evYear:') ? 1 : m === 'tech' ? 3 : 10; const d = v < (t.min ?? -1e9) ? (t.min - v) / scale : v > (t.max ?? 1e9) ? (v - t.max) / scale : 0;
    if (d > 0) { loss += (t.weight ?? 1) * d; miss.push(`${t.bot}${t.diff ? '@' + t.diff : ''}${t.noise ? '~错' + t.noise * 100 + '%' : ''}.${t.metric}${t.ratio ? '（相对不犯错）' : ''}=${+v.toFixed(1)} 目标[${t.min ?? ''},${t.max ?? ''}]`); }
    rows.push({ bot: t.bot, diff: t.diff ?? 'singularity', noise: t.noise, ratio: t.ratio, metric: m, value: +v.toFixed(1), min: t.min, max: t.max, ok: d === 0 }); }
  return { loss, stats, miss, rows };
}
if (process.send) { process.on('message', (m: any) => { const r = evaluate(m.spec, m.params, m.over); process.send!({ id: m.id, loss: r.loss, miss: r.miss, stats: r.stats, rows: r.rows }); }); }
else {
  const specFile = process.argv[2] ?? root + 'data/targets.json'; const rounds = +(process.argv[3] ?? 10); const apply = process.argv.includes('--apply');
  const spec = JSON.parse(readFileSync(specFile, 'utf8')); const c0: any = loadContent(root); const names = Object.keys(spec.params);
  let best: Record<string, number> = Object.fromEntries(names.map((n) => [n, get(c0, n)]));
  const W = 8; const workers = Array.from({ length: W }, () => fork(new URL(import.meta.url).pathname));
  const evalMany = (list: Record<string, number>[]) => Promise.all(list.map((params, i) => new Promise<any>((res) => { const w = workers[i]; w.once('message', (m: any) => res({ ...m, params })); w.send({ id: i, spec, params, over: spec.over ?? {} }); })));
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());
  let [cur] = await evalMany([best]); const start = cur.loss; console.log(`起点 偏差 ${cur.loss.toFixed(2)}`); cur.miss.forEach((m: string) => console.log('   ' + m)); let step = 0.2;
  for (let r = 1; r <= rounds && cur.loss > 0; r++) {
    const cands = Array.from({ length: W }, () => { const p = { ...best }; const n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const nm = names[Math.floor(rnd() * names.length)]; const [lo, hi] = spec.params[nm]; p[nm] = +Math.min(hi, Math.max(lo, p[nm] + gauss() * step * (hi - lo))).toPrecision(3); } return p; });
    const res = await evalMany(cands); res.sort((a, b) => a.loss - b.loss);
    if (res[0].loss < cur.loss) { cur = res[0]; best = res[0].params; } else step = Math.max(0.05, step * 0.8);
    console.log(`第 ${r} 轮 偏差 ${cur.loss.toFixed(2)}  ${names.filter((n) => best[n] !== get(c0, n)).map((n) => `${n}=${best[n]}`).join(' ')}`);
  }
  console.log('\n未达标：'); cur.miss.forEach((m: string) => console.log('   ' + m)); if (!cur.miss.length) console.log('   无');
  writeFileSync(root + 'out/search.json', JSON.stringify({ params: best, loss: cur.loss, miss: cur.miss, stats: cur.stats }, null, 1));
  const tag = (specFile.split('/').pop() ?? 'targets').replace('.json', ''); const DN: any = { singularity: '奇点将至', steps: '步步为营' };
  writeFileSync(root + `out/report_${tag}.md`, [`# 参数搜索报告：${tag}`, '', `每种打法 ${spec.seeds} 局，${rounds} 轮。偏差 ${start.toFixed(2)} → ${cur.loss.toFixed(2)}；${cur.rows.filter((x: any) => x.ok).length} / ${cur.rows.length} 条目标达标。`, '', '## 目标对照', '', '| 打法 | 世界 | 指标 | 目标 | 结果 | 达标 |', '|---|---|---|---|---|---|', ...cur.rows.map((x: any) => `| ${BOTS[x.bot].name} | ${DN[x.diff]} | ${x.metric}${x.noise ? '，决策出错 ' + x.noise * 100 + '%' : ''}${x.ratio ? '（相对不犯错时的百分比）' : ''} | ${x.min ?? ''} – ${x.max ?? ''} | ${x.value} | ${x.ok ? '是' : '**否**'} |`), '', '## 参数', '', '| 参数 | 范围 | 起点 | 结果 |', '|---|---|---|---|', ...names.map((n) => `| ${n} | ${spec.params[n].join(' – ')} | ${get(c0, n)} | ${best[n] !== get(c0, n) ? '**' + best[n] + '**' : best[n]} |`)].join('\n') + '\n');
  if (apply) { const bal = JSON.parse(readFileSync(root + 'data/balance.json', 'utf8')); const pj = JSON.parse(readFileSync(root + 'data/projects.json', 'utf8')); const cc = { balance: bal, projects: pj }; const df = JSON.parse(readFileSync(root + 'data/difficulty.json', 'utf8')); (cc as any).difficulty = df; for (const n of names) set(cc, n, best[n]); writeFileSync(root + 'data/difficulty.json', JSON.stringify(df, null, 1)); writeFileSync(root + 'data/balance.json', JSON.stringify(bal, null, 2)); writeFileSync(root + 'data/projects.json', JSON.stringify(pj, null, 2)); console.log('已写回 data/'); }
  workers.forEach((w) => w.kill());
}
