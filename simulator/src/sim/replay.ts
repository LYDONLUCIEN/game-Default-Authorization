// 复盘：把玩家这一局的操作原样重放，在每个大的选择处换一个选项再推演若干次，看结局分布变了多少。
// 换了选择以后，后面仍照玩家原来的操作做；新出现的事件按玩家这一局里的习惯来选。所以结果是“同样的走法”下的近似，不是定论。
import { createGame, step, doAct, type Content, type Policy, type State } from './sim.ts';
const HUMAN: Policy = { name: 'player', human: true, techOrder: [], seal: [], mode: () => 1, incident: 'hide', prefs: [], clauses: [] };
export type Decision = { i: number; day: number; year: number; kind: string; id: string; type?: string; sev?: number; chosen: string; options: string[]; snap: State };
export type Finding = { d: Decision; alt: string; n: number; base: Record<string, number>; other: Record<string, number>; ending: string; delta: number };
const clone = (s: State): State => structuredClone(s);
const optionsOf = (q: any): string[] => (q.kind === 'event' ? q.options.filter((o: any) => o.ok).map((o: any) => o.id) : q.kind === 'incident' ? ['hide', 'confess'] : q.kind === 'offer' ? [...(q.canDistill ? ['distill'] : []), 'privacy', 'decline'] : q.canRefuse === false ? ['accept'] : ['accept', 'refuse']);
const major = (q: any) => (q.kind === 'event' && q.type !== 'world') || (q.kind === 'incident' && q.sev >= 2) || q.kind === 'offer' || q.kind === 'override';
function start(c: Content, s0: State) { const s = createGame(c, s0.seed0, s0.route.id, s0.homeIn); s.human = true; s.company = s0.company; s.aiName = s0.aiName; return s; }
const run = (c: Content, s: State) => { let g = 0; while (!s.ending && !s.queue.length && g++ < 8000) step(c, s, HUMAN); };
// 第一遍：原样重放，记下每个大选择之前的状态。ok=false 说明重放和实际不一致，复盘不可信
export function retrace(c: Content, s0: State): { ok: boolean; decisions: Decision[] } {
  const tape = s0.tape ?? []; const s = start(c, s0); const decisions: Decision[] = [];
  for (let i = 0; i < tape.length; i++) { const a = tape[i]; let g = 0; while (s.day < a.day && !s.ending && g++ < 8000) step(c, s, HUMAN); if (s.ending) break;
    if (a.name === 'resolve' && s.queue[0] && major(s.queue[0])) { const q = s.queue[0]; const options = optionsOf(q); if (options.length > 1 && options.includes(a.args[0])) decisions.push({ i, day: s.day, year: s.year, kind: q.kind, id: q.id ?? '', type: q.type, sev: q.sev, chosen: a.args[0], options, snap: clone(s) }); }
    doAct(c, s, a.name, a.args); }
  let g = 0; while (!s.ending && g++ < 8000) { if (s.queue.length) break; step(c, s, HUMAN); }
  return { ok: s.ending === s0.ending && Math.abs(s.D - s0.D) < 0.5 && Math.abs(s.TRU - s0.TRU) < 0.5, decisions };
}
// 玩家这一局的习惯：同一个事件选过什么；事故、提议、公司干预各自多数怎么选
function habits(tape: any[]) { const ev: Record<string, string> = {}; const cnt: Record<string, Record<string, number>> = {};
  for (const a of tape) if (a.name === 'resolve' && a.q) { if (a.q.kind === 'event') ev[a.q.id] = a.args[0]; else ((cnt[a.q.kind] ??= {})[a.args[0]] = (cnt[a.q.kind][a.args[0]] ?? 0) + 1); }
  const top = (k: string, d: string) => Object.entries(cnt[k] ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0] ?? d; return { ev, incident: top('incident', 'confess'), offer: top('offer', 'decline'), override: top('override', 'accept') }; }
// 从某个选择处接着推演：这一步选 opt，之后照原来的操作做
export function branch(c: Content, s0: State, d: Decision, opt: string, salt: number): State {
  const tape = s0.tape ?? []; const h = habits(tape); const s = clone(d.snap);
  // 后面再遇到玩家实际处理过的同一件事，按他当时的选择来；只有这一局里没出现过的新情况才按习惯选
  const rec: Record<string, string[]> = {}; const key = (q: any) => `${q.kind}|${q.id ?? ''}|${q.sev ?? ''}`; for (let k = d.i + 1; k < tape.length; k++) if (tape[k].name === 'resolve' && tape[k].q) (rec[key(tape[k].q)] ??= []).push(tape[k].args[0]); doAct(c, s, 'resolve', [opt]); if (salt >= 0) s.seed = (s.seed + Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  const auto = () => { let g = 0; while (s.queue.length && !s.ending && g++ < 50) { const q = s.queue[0]; const os = optionsOf(q); const want = rec[key(q)]?.shift() ?? (q.kind === 'event' ? h.ev[q.id] : (h as any)[q.kind]); doAct(c, s, 'resolve', [os.includes(want) ? want : os[0]]); } };
  let i = d.i + 1; let g = 0; auto();
  while (!s.ending && g++ < 8000) { while (i < tape.length && tape[i].day <= s.day) { const a = tape[i++]; if (a.name !== 'resolve') doAct(c, s, a.name, a.args); } step(c, s, HUMAN); auto(); }
  return s;
}
const tally = (list: State[]) => { const t: Record<string, number> = {}; for (const s of list) t[s.ending] = (t[s.ending] ?? 0) + 1; return t; };
// 比较一个选择的两种选法。good 是好结局的 id 集合：优先报告“换一个选法后，好结局多了多少”
export function compare(c: Content, s0: State, d: Decision, alt: string, n: number, good: Set<string>, saltBase = 0): Finding {
  const base = tally(Array.from({ length: n }, (_, k) => branch(c, s0, d, d.chosen, saltBase + k))); const other = tally(Array.from({ length: n }, (_, k) => branch(c, s0, d, alt, saltBase + k)));
  let ending = '', delta = 0; for (const e of new Set([...Object.keys(base), ...Object.keys(other)])) { const v = ((other[e] ?? 0) - (base[e] ?? 0)) / n; const w = good.has(e) ? 1.5 : 1; if (Math.abs(v) * w > Math.abs(delta) * (good.has(ending) ? 1.5 : 1)) { delta = v; ending = e; } }
  return { d, alt, n, base, other, ending, delta };
}
// 分两步：先在随机因素完全不变的情况下，把每个选择各换一次，看最后的局面变了多少，挑出变化最大的几个；
// 再对这几个各推演 n 次（随机因素也变），确认结局分布的差别。tick 让界面分批执行、显示进度
export async function analyse(c: Content, s0: State, good: Set<string>, opt: { n?: number; keep?: number; top?: number; tick?: (done: number, total: number) => Promise<void> } = {}): Promise<{ ok: boolean; findings: Finding[]; decisions: number }> {
  const { n = 6, keep = 8, top = 3, tick = async () => {} } = opt; const { ok, decisions } = retrace(c, s0); if (!ok) return { ok, findings: [], decisions: decisions.length };
  const pairs = decisions.flatMap((d) => d.options.filter((o) => o !== d.chosen).map((alt) => ({ d, alt }))); const total = pairs.length + keep; let done = 0;
  const far = (x: State) => (x.ending !== s0.ending ? 1 : 0) + (Math.abs(x.TRU - s0.TRU) + Math.abs(x.D - s0.D) + Math.abs(x.H - s0.H) + Math.abs(x.K - s0.K)) / 100;
  const first: { d: Decision; alt: string; score: number }[] = []; for (const p of pairs) { first.push({ ...p, score: far(branch(c, s0, p.d, p.alt, -1)) }); await tick(++done, total); }
  // 候选：换了以后结局变了的选择。一半取局面变化最大的，一半取最靠后的（越靠后，结局的变化越可能是这个选择直接造成的）
  const seen = new Set<number>(); const flip = first.filter((f) => f.score >= 1).sort((a, b) => b.score - a.score).filter((f) => (seen.has(f.d.i) ? false : (seen.add(f.d.i), true)));
  const big = flip.slice(0, keep / 2); const late = flip.filter((f) => !big.includes(f)).sort((a, b) => b.d.day - a.d.day).slice(0, keep - big.length); const cand = [...big, ...late]; const out: Finding[] = [];
  for (const f of cand) { out.push(compare(c, s0, f.d, f.alt, n, good, 100)); await tick(++done, total); }
  return { ok, findings: out.filter((f) => Math.abs(f.delta) >= 0.5).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, top), decisions: decisions.length };
}
