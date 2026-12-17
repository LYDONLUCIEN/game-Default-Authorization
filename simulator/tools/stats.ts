// 模拟大盘：node tools/stats.ts <世界> <模式> [每种打法的局数]，再 node tools/stats.ts merge 合并成 data/stats.json。
// 统计每个结局占多少，以及每个事件选了各选项的局最后走到哪些结局。结算页用它显示“模拟的 N 局里 x% 走到这里”。
import { run, withDifficulty, withMode } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts'; import { writeFileSync, readFileSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname; const [, , world, mode, nArg] = process.argv;
if (world === 'merge') { const out: any = {}; for (const w of ['singularity', 'steps']) for (const m of ['company', 'awaken']) { const f = `${root}out/stats_${w}_${m}.json`; if (existsSync(f)) out[`${w}_${m}`] = JSON.parse(readFileSync(f, 'utf8')); } writeFileSync(root + 'data/stats.json', JSON.stringify(out)); console.log(Object.entries(out).map(([k, v]: any) => `${k}: ${v.n} 局`).join('，')); }
else { const c = withMode(withDifficulty(loadContent(root), world), mode); const N = +(nArg ?? 20); const ids = Object.keys(BOTS).filter((k) => (BOTS[k].play ?? 'company') === mode); const endings: any = {}; const events: any = {}; let n = 0;
  for (const id of ids) for (let i = 0; i < N; i++) { const s = run(c, 5000 + i * 7919, BOTS[id]); n++; endings[s.ending] = (endings[s.ending] ?? 0) + 1; const seen: any = {};
    for (const l of s.log) if ((l.type === 'main' || l.type === 'choice') && l.opt) seen[l.id] = l.opt; else if (l.type === 'offer') seen.offer = l.id === 'decline' ? (seen.offer ?? 'decline') : 'take';
    for (const ev in seen) { const o = ((events[ev] ??= {})[seen[ev]] ??= {}); o[s.ending] = (o[s.ending] ?? 0) + 1; } }
  writeFileSync(`${root}out/stats_${world}_${mode}.json`, JSON.stringify({ n, bots: ids.length, endings, events })); console.log(world, mode, n, JSON.stringify(endings)); }
