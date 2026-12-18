// 监管模式（第一版）：玩家是全球的监管方。世界和公司照常模拟，行业龙头由一种自动打法驱动；玩家通过法规、行业准入、审计和培养人才来影响它
import { HOOKS, createGame, step, finish, log, addW, rng, getVar, recomputeMods, setIndMode, type Content, type State } from './sim.ts';
import { BOTS } from './bots.ts';

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const isReg = (c: Content) => c.balance.mode === 'regulator';
const lerp = (v: number | undefined, k: number) => (v === undefined ? 1 : 1 + (v - 1) * k);
const LEADERS = ['grow', 'grow', 'mixed', 'mixed', 'laborShare'];

export type RegPolicy = { save?: boolean; name: string; laws: string[]; access?: (ind: any) => number; train?: boolean; audit?: boolean; pick?: (ev: any) => string };

// ---------- 法规怎么作用到世界上 ----------
HOOKS.mods = (c, s, m) => { if (!isReg(c) || !s.reg) return; const R = c.balance.reg, g = s.reg, k = g.eff; let grow = 1;
  for (const L of (c as any).laws) { if (!g.laws[L.id]) continue; const e = L.effects;
    m.xMul *= lerp(e.xMul, k); m.dataMul *= lerp(e.dataMul, k); m.hMul *= lerp(e.hMul, k); m.h1 *= lerp(e.hGain, k); grow *= lerp(e.grow, 1); if (e.benefit) m.benefit += e.benefit * k; if (e.kPause) m.kNat *= lerp(0.6, k); }
  c.industries.forEach((ind, ii) => { const l = g.access[ii]; if (!l) return; m.depMulInd[ind.id] = (m.depMulInd[ind.id] ?? 1) * lerp(R.accessDep[l], k); m.riskMul[ind.id] = (m.riskMul[ind.id] ?? 1) * lerp(R.accessRisk[l], k); grow *= R.accessGrow[l]; });
  grow *= 1 + g.growAdj; g.lawGrow = grow; m.grow *= grow; m.benefit += g.benefitAdj; };
// 准入设为“暂停”的行业，公司不能再新进入
HOOKS.noUnlock = (c, s, ii) => isReg(c) && !!s.reg && s.reg.access[ii] >= 3 && s.reg.eff >= 0.5;
HOOKS.noMerge = (c, s) => isReg(c) && !!s.reg?.laws.merger && s.reg.eff >= 0.5;
HOOKS.finish = (c, s, id) => { if (!isReg(c) || id.startsWith('reg_')) return false;
  if (id === 'fail_shutdown') { finish(c, s, 'reg_ban'); return true; }
  if (id === 'fail_bankrupt' || id === 'fail_acquired') { s.money = 60; s.negDays = 0; s.lowShareDays = 0; s.funding = Math.max(0, s.funding - 2); log(s, 'leader_rescue', id); return true; } // 龙头倒下，由另一家公司接手
  finish(c, s, regFinal(c, s)); return true; };

// 那些直接改状态的效果（税、失业救济、收益分配、对手吸引力、揭发概率）：记下已经加上的量，变化时只补差额
function applyDirect(c: Content, s: State) { const g = s.reg, k = g.eff; const want = { tax: 0, uRelief: g.uReliefAdj, share: 0, rivalAttr: 1, expose: 1 };
  for (const L of (c as any).laws) { if (!g.laws[L.id]) continue; const e = L.effects; if (e.tax) want.tax += e.tax * k; if (e.uRelief) want.uRelief += e.uRelief * k; if (e.share) want.share += e.share * k; if (e.rivalAttr) want.rivalAttr *= lerp(e.rivalAttr, k); if (e.expose) want.expose *= lerp(e.expose, k); }
  const a = g.applied; s.tax = clamp(s.tax + want.tax - a.tax, 0, 0.5); s.uRelief = s.uRelief.map((x: number) => x + want.uRelief - a.uRelief); s.SHARE = clamp(s.SHARE + want.share - a.share, 0, 100); s.rivalAttr *= want.rivalAttr / a.rivalAttr; s.exposeMul *= want.expose / a.expose; g.applied = want; recomputeMods(c, s); }

// ---------- 读数 ----------
export function regStaff(c: Content, s: State) { const R = c.balance.reg, g = s.reg; let bonus = 0, used = 0, upkeep = 0, cap = 0;
  for (const L of (c as any).laws) if (g.laws[L.id]) { used += L.staff; bonus += L.effects.staff ?? 0; upkeep += L.effects.upkeep ?? 0; cap += L.effects.capture ?? 0; }
  g.access.forEach((l: number) => { used += R.accessStaff[l]; });
  const have = Math.max(0, (R.staff0 + bonus + g.staffBonus - g.staffLost) * clamp(s.H / R.staffH, 0.4, 1.2)); return { used, have, upkeep, capMul: Math.max(0.1, 1 + cap), eff: used > 0 ? clamp(have / used, 0, 1) : 1 }; }
export function industryRev(s: State) { return (s.lastRev ?? 0) / Math.max(0.08, s.myShare / 100); }
export function regIncome(c: Content, s: State) { const R = c.balance.reg; return R.budgetBase + R.budgetRev * industryRev(s) * (1 + 4 * s.reg.applied.tax) - regStaff(c, s).upkeep * R.upkeepMul; }
export function lawReady(c: Content, s: State, id: string) { const g = s.reg; const L = (c as any).laws.find((x: any) => x.id === id); return { req: L.req.filter((r: string) => !g.laws[r]), opinion: g.opinion >= L.opinion, budget: g.budget >= L.budget }; }

// ---------- 玩家的操作 ----------
export function passLaw(c: Content, s: State, id: string) { const g = s.reg; const L = (c as any).laws.find((x: any) => x.id === id); if (!L || g.laws[id]) return false; const r = lawReady(c, s, id); if (r.req.length || !r.opinion || !r.budget) return false;
  g.opinion -= L.opinion; g.budget -= L.budget; g.laws[id] = s.day; if (L.effects.cred) g.cred = clamp(g.cred + L.effects.cred, 0, 100); s.ops++; refresh(c, s); log(s, 'law', id); return true; }
export function repealLaw(c: Content, s: State, id: string) { const g = s.reg; if (!g.laws[id] || (c as any).laws.some((x: any) => g.laws[x.id] && x.req.includes(id))) return false;
  delete g.laws[id]; g.cred = clamp(g.cred - c.balance.reg.credRepeal, 0, 100); s.ops++; refresh(c, s); log(s, 'repeal', id); return true; }
export function setAccess(c: Content, s: State, ii: number, level: number) { const R = c.balance.reg, g = s.reg; const cur = g.access[ii]; if (level === cur || level < 0 || level > 3) return false;
  if (level > cur) { const cost = R.accessOpinion[level] - R.accessOpinion[cur]; if (g.opinion < cost) return false; g.opinion -= cost; } else g.cred = clamp(g.cred - 2, 0, 100); // 放松要付公信力
  g.access[ii] = level; s.ops++; refresh(c, s); log(s, 'access', c.industries[ii].id, { level }); return true; }
export function trainStaff(c: Content, s: State) { const R = c.balance.reg, g = s.reg; if (g.budget < R.trainCost) return false; g.budget -= R.trainCost; g.staffBonus += R.trainGain; s.ops++; refresh(c, s); log(s, 'train', ''); return true; }
export function auditReady(c: Content, s: State) { const R = c.balance.reg, g = s.reg; return { wait: Math.max(0, g.lastAudit + R.auditGap - s.day), budget: g.budget >= R.auditCost }; }
export function audit(c: Content, s: State, free = false) { const R = c.balance.reg, g = s.reg; if (!free) { const r = auditReady(c, s); if (r.wait > 0 || !r.budget) return false; g.budget -= R.auditCost; g.lastAudit = s.day; s.ops++; }
  const n = s.hidden.length; if (n) { s.hidden = []; g.found += n; g.opinion = clamp(g.opinion + 4 * n, 0, 100); g.cred = clamp(g.cred + R.foundCred * n, 0, 100); s.TRU = Math.max(0, s.TRU - 3); addW(s, 3 * n); } log(s, 'audit', '', { n }); return true; }
export function regResolve(c: Content, s: State, optId: string) { const q = s.queue[0]; if (!q || q.kind !== 'reg') return false; const ev = (c as any).regEvents.find((x: any) => x.id === q.id); const o = ev.options.find((x: any) => x.id === optId) ?? ev.options[0];
  s.queue.shift(); const g = s.reg, f = o.fx; const add = (k: string, v: number) => { g[k] = clamp(g[k] + v, 0, 100); };
  if (f.capture) add('capture', f.capture); if (f.cred) add('cred', f.cred); if (f.opinion) add('opinion', f.opinion); if (f.budget) g.budget += f.budget; if (f.staffLoss) g.staffLost += f.staffLoss; if (f.staffFree) g.staffBonus += f.staffFree;
  if (f.audit) audit(c, s, true); if (f.uRelief) g.uReliefAdj += f.uRelief; if (f.grow) g.growAdj += f.grow; if (f.benefit) g.benefitAdj += f.benefit; if (f.xAdd) s.riskAdd = Math.max(-0.5, s.riskAdd + f.xAdd); if (f.W) addW(s, f.W);
  if (f.hBoost) s.Hk = s.Hk.map((row: number[]) => row.map((h) => Math.min(100, h + f.hBoost))); refresh(c, s); log(s, 'reg_choice', q.id, { opt: o.id }); return true; }
function refresh(c: Content, s: State) { s.reg.eff = regStaff(c, s).eff; applyDirect(c, s); }

// ---------- 开局和每天 ----------
export function createRegGame(c: Content, seed: number): State { const R = c.balance.reg; const s = createGame(c, seed, 'store', -1);
  s.reg = { leader: '', opinion: R.opinion0, budget: R.budget0, cred: R.cred0, capture: R.capture0, laws: {} as Record<string, number>, access: c.industries.map(() => 0), eff: 1, staffLost: 0, staffBonus: 0, lastAudit: -9999, found: 0, missed: 0, hollowDays: 0, chokeDays: 0, growAdj: 0, benefitAdj: 0, uReliefAdj: 0, lawGrow: 1, logSeen: 0, heavy0: 0, evLast: {} as Record<string, number>, applied: { tax: 0, uRelief: 0, share: 0, rivalAttr: 1, expose: 1 } };
  s.reg.leader = LEADERS[Math.floor(rng(s) * LEADERS.length)]; const P = BOTS[s.reg.leader]; let guard = 0;
  while (!s.ending && s.year < R.startYear && guard++ < 3000) step(c, s, P); // 开局前的几年：没有监管方，公司自己发展
  s.reg.heavy0 = s.heavy; s.reg.logSeen = s.log.length; s.reg.day0 = s.day; s.queue = []; refresh(c, s); return s; }
const cond = (c: Content, s: State, w: any[]) => { const v = getVar(c, s, w[0]); return w[1] === '>=' ? v >= w[2] : w[1] === '<' ? v < w[2] : w[1] === '<=' ? v <= w[2] : v > w[2]; };
export function regStep(c: Content, s: State, rp?: RegPolicy) { const R = c.balance.reg, g = s.reg; if (s.ending) return;
  const base = BOTS[g.leader]; // 事故通报义务生效后，公司在随机事故和事件里都不能再选隐瞒
  const P = g.laws.report && g.eff >= 0.5 ? { ...base, incident: 'confess' as const, banTag: 'hide' } : base;
  step(c, s, P); if (s.ending) return;
  // 公司那边发生的事，传到监管方这里
  for (; g.logSeen < s.log.length; g.logSeen++) { const l = s.log[g.logSeen];
    if (l.type === 'incident') { const sev = +String(l.id).replace('sev', '') || 1; g.opinion = clamp(g.opinion + R.opInc[sev - 1], 0, 100); if (sev >= 3) g.cred = clamp(g.cred - R.credIncident, 0, 100); }
    if (l.type === 'exposed') { g.missed += l.n; g.cred = clamp(g.cred - R.missCred * l.n, 0, 100); g.opinion = clamp(g.opinion + 5 * l.n, 0, 100); } // 你没查出来，是别人揭发的
    if (l.type === 'debt_exposed') { g.cred = clamp(g.cred - R.missCred, 0, 100); g.opinion = clamp(g.opinion + 6, 0, 100); } }
  g.opinion = clamp(g.opinion + (R.opW * s.W + R.opU * s.U - R.opDecay * g.opinion) / 365, 0, 100);
  const st = regStaff(c, s); g.capture = clamp(g.capture + ((R.capEva * s.eva + R.capMoney * Math.max(0, s.money)) * st.capMul) / 365, 0, 100);
  if (s.hidden.length === 0 && s.U < 30) g.cred = clamp(g.cred + R.credDrift / 365, 0, 100);
  if (s.day % 30 === 0) { g.budget += regIncome(c, s); if (g.budget < 0) { g.budget = 0; g.cred = clamp(g.cred - 1, 0, 100); } g.staffLost += R.staffPoach * s.D;
    if (Math.abs(st.eff - g.eff) > 0.02) refresh(c, s);
    c.industries.forEach((_, ii) => { if (g.access[ii] >= 1 && s.ind[ii] === 1 && g.eff >= 0.5) { if (s.indLock) s.indLock[ii] = 0; setIndMode(c, s, ii, 2); } }); }
  // 结局
  if (s.unstoppable) return finish(c, s, 'reg_late'); if (g.capture >= 100) return finish(c, s, 'reg_captured'); if (g.cred <= 0) return finish(c, s, 'reg_replaced');
  g.hollowDays = st.used > 0 && st.eff < R.hollowEff ? g.hollowDays + 1 : 0; if (g.hollowDays >= R.hollowDays) return finish(c, s, 'reg_hollow');
  g.chokeDays = g.lawGrow < R.chokeGrow ? g.chokeDays + 1 : 0; if (g.chokeDays >= R.chokeDays) return finish(c, s, 'reg_ban');
  // 监管方自己的事件
  if (!s.queue.length) for (const ev of (c as any).regEvents) { const last = g.evLast[ev.id]; if (last !== undefined && s.day - last < 720) continue; if (rng(s) < ev.rate / 365 && ev.when.every((w: any) => cond(c, s, w))) { g.evLast[ev.id] = s.day; s.queue.push({ kind: 'reg', id: ev.id }); break; } }
  if (rp) regAct(c, s, rp);
}
export function regFinal(c: Content, s: State) { const E = c.balance.reg.end, g = s.reg;
  if (g.laws.treaty && g.cred >= E.cogovCred && g.capture < E.cogovCapture && s.TRU >= E.cogovTru) return 'reg_cogov';
  if (g.laws.model && s.SHARE >= E.publicShare && g.cred >= E.publicCred) return 'reg_public';
  if (s.D >= E.orderD && s.heavy - g.heavy0 <= E.orderHeavy && s.H >= E.orderH && s.U <= E.orderU) return 'reg_order';
  if (s.D >= E.lukeD && s.H < E.lukeH) return 'reg_lukewarm'; return 'reg_chase'; }
// 结算页用：三个好结局各差什么
export function regNear(c: Content, s: State) { const E = c.balance.reg.end, g = s.reg; const m = (list: [boolean, string][]) => list.filter((x) => !x[0]).map((x) => x[1]);
  return [{ id: 'reg_order', missing: m([[s.D >= E.orderD, 'rdep'], [s.heavy - g.heavy0 <= E.orderHeavy, 'heavy'], [s.H >= E.orderH, 'rh'], [s.U <= E.orderU, 'ru']]) },
    { id: 'reg_cogov', missing: m([[!!g.laws.treaty, 'treaty'], [g.cred >= E.cogovCred, 'cred'], [g.capture < E.cogovCapture, 'capture'], [s.TRU >= E.cogovTru, 'rtru']]) },
    { id: 'reg_public', missing: m([[!!g.laws.model, 'model'], [s.SHARE >= E.publicShare, 'rshare'], [g.cred >= E.publicCred, 'cred']]) }]; }

// ---------- 监管方的自动打法（批量测试用） ----------
const ALL = ['report', 'test', 'retrain', 'literacy', 'consent', 'redteam', 'whistle', 'merger', 'tax', 'exam', 'compute', 'model', 'liability', 'halt', 'share', 'interop', 'notrain', 'treaty', 'cap'];
export const RBOTS: Record<string, RegPolicy> = {
  lax: { name: '放任（什么都不做）', laws: [] },
  balanced: { name: '均衡（先透明和安全，再分配和公共能力）', laws: ['report', 'test', 'retrain', 'literacy', 'consent', 'redteam', 'whistle', 'merger', 'tax', 'exam', 'compute', 'model', 'liability', 'treaty'], train: true, audit: true, access: (i) => (['edu', 'med'].includes(i.id) ? 1 : 0), pick: (ev) => ev.options[ev.options.length > 2 ? 1 : 0].id },
  strict: { name: '从严（能立的法都立，关键行业人工复核）', laws: ALL, train: true, audit: true, access: (i) => (['med', 'gov', 'infra', 'fin'].includes(i.id) ? 2 : 1), pick: (ev) => ev.options[ev.options.length - 1].id },
  safety: { name: '只管安全', laws: ['test', 'redteam', 'report', 'halt', 'whistle', 'liability', 'cap'], train: true, audit: true, pick: (ev) => ev.options[0].id },
  welfare: { name: '只管民生（分配、教育、公共模型）', laws: ['retrain', 'literacy', 'tax', 'exam', 'compute', 'share', 'model'], train: true, pick: (ev) => ev.options[0].id },
  open: { name: '先透明和问责，再谈国际协议', laws: ['report', 'whistle', 'merger', 'interop', 'liability', 'compute', 'model', 'treaty', 'test', 'retrain'], train: true, audit: true, pick: (ev) => ev.options[ev.options.length > 2 ? 1 : ev.options.length - 1].id },
  commons: { name: '先建公共能力和分配', laws: ['compute', 'retrain', 'tax', 'model', 'share', 'report', 'literacy'], train: true, audit: true, pick: (ev) => ev.options[ev.options.length > 2 ? 1 : 0].id },
  cogov: { name: '直奔共治（先通报和收税，再问责、公共模型、国际协议；留着预算立法）', laws: ['report', 'retrain', 'tax', 'whistle', 'compute', 'liability', 'model', 'treaty', 'literacy', 'test'], save: true, train: true, audit: true, pick: (ev) => ev.options[ev.options.length > 2 ? 1 : 0].id },
  cozy: { name: '和公司走得近', laws: ['test', 'consent'], pick: (ev) => ev.options[0].id },
};
function regAct(c: Content, s: State, rp: RegPolicy) { const g = s.reg;
  if (s.queue[0]?.kind === 'reg') regResolve(c, s, rp.pick ? rp.pick((c as any).regEvents.find((x: any) => x.id === s.queue[0].id)) : 'x');
  if (s.day % 15) return; const st = regStaff(c, s);
  const nx = rp.laws.find((id) => !g.laws[id]); const need = nx ? (c as any).laws.find((x: any) => x.id === nx).staff : 0;
  if (rp.train && (st.eff < 0.95 || st.have - st.used < need) && g.budget >= c.balance.reg.trainCost + (rp.save && nx ? (c as any).laws.find((x: any) => x.id === nx).budget : 10)) trainStaff(c, s); if (rp.audit && s.hidden.length) audit(c, s);
  const next = rp.laws.find((id) => !g.laws[id]); if (next && st.have - st.used >= (c as any).laws.find((x: any) => x.id === next).staff - 0.5) passLaw(c, s, next);
  if (rp.access) c.industries.forEach((ind, ii) => { const want = rp.access!(ind); if (s.ind[ii] && g.access[ii] < want) setAccess(c, s, ii, g.access[ii] + 1); });
}
export function runReg(c0: Content, seed: number, rp: RegPolicy): State { const c = { ...c0, balance: { ...c0.balance, mode: 'regulator' } }; const s = createRegGame(c, seed); let guard = 0; while (!s.ending && guard++ < 6000) regStep(c, s, rp); if (!s.ending) finish(c, s, regFinal(c, s)); return s; }
