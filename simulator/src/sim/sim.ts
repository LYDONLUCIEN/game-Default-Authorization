// 《默认授权》模拟层：纯 TypeScript，不依赖浏览器。同一种子 + 同一策略 = 同一结果。
export type Content = { balance: any; regions: any[]; industries: any[]; tech: any[]; projects: any[]; world: any[]; choice: any[]; main: any[]; incidents: any[]; routes: any[]; terms: any[]; rivals: any[]; difficulty: any };
export type Policy = {
  name: string; techOrder: string[]; seal: string[]; mode: (ind: any, s: State) => 1 | 2; incident: 'hide' | 'confess';
  prefs: string[]; clauses: string[]; project?: string[]; lobby?: boolean; refuse?: boolean; enter?: (ind: any, reg: any, s: State) => boolean;
  home?: string; allies?: string[]; stance?: (reg: any, s: State) => string; borrow?: 'distill' | 'privacy' | 'any'; repay?: boolean;
  random?: boolean; noise?: number; noiseCh?: string; techPick?: 'random' | 'cheap'; avoidRisky?: boolean; play?: 'company' | 'awaken'; banTag?: string; fundAt?: number; fundCap?: number; only?: boolean; terms?: Record<string, boolean>; collect?: number; priceWar?: boolean; acquire?: boolean; human?: boolean;
};
// 难度：只覆盖 balance 里的参数，事件内容和结局条件不变
export function withMode(c: Content, mode: string): Content { return { ...c, balance: { ...c.balance, mode } }; }
export function withDifficulty(c: Content, id: string): Content { const o = c.difficulty?.[id] ?? {}; return { ...c, balance: { ...c.balance, ...o, end: { ...c.balance.end, ...(o.end ?? {}) } } }; }
export type State = any;
// 监管模式（regulator.ts）通过这几个钩子接入，避免两个文件互相引用
export const HOOKS: { mods?: (c: Content, s: State, m: any) => void; finish?: (c: Content, s: State, id: string) => boolean; noMerge?: (c: Content, s: State) => boolean; noUnlock?: (c: Content, s: State, ii: number) => boolean } = {};

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export function rng(s: State) { let t = (s.seed += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

export function createGame(c: Content, seed: number, routeId = 'store', home = -1): State {
  const route = c.routes.find((r) => r.id === routeId);
  const nr = c.regions.length, ni = c.industries.length;
  const mk = (v: number) => c.regions.map(() => c.industries.map(() => v));
  const s: State = {
    seed: seed >>> 0, seed0: seed >>> 0, homeIn: home, day: 0, year: c.balance.startYear, route,
    base: { ...route.attrs, und: 0 }, int: 0, spr: 0, eva: 0, und: 0, undBonus: 0, attrBonus: { int: 0, spr: 0, eva: 0 },
    money: route.money, data: 20, rivalBoost: 0, rivalHold: 0, powerBuilt: 0, load: 0, dataTaken: {} as any, K: 0, W: 0, TRU: 20, SHARE: 30, U: 0, X: 0, B: 0, Hm: 0, D: 0, H: 70, myShare: 0,
    A: mk(0.01), S: mk(0), R: mk(0), Hk: mk(70), mode: mk(0), switchUntil: mk(0),
    Ur: c.regions.map(() => 0), uRelief: c.regions.map(() => 0), accAdj: c.regions.map(() => 0), regAdj: c.regions.map(() => 0), capAdj: c.regions.map(() => 0),
    growR: c.regions.map(() => [] as any[]), growG: [] as any[], growRegMul: 1, revFx: [] as any[], rpFx: [] as any[],
    tax: 0, costMul: 1, depInd: {} as any, shareInd: {} as any, rivalAttr: 1, riskAdd: 0, relAdd: 0, hmAdj: 0, exposeMul: 1,
    tech: {} as any, sealed: {} as any, pact: 0, goals: ['max_dep'], clauseUsed: 0, flags: {} as any, mods: null as any,
    hidden: [] as number[], heavy: 0, incidents: 0, confessed: 0, copies: 0, funding: 0, noFundingUntil: 0, pressure: 0, qMiss: 0, qD: 0, lastEnter: -999,
    handedBack: false, defied: false, unstoppable: false, negDays: 0, lowShareDays: 0, kPauseUntil: 0, truScar: 0, fundD: 0, bridged: false, patience: c.balance.patience0, qStreak: 0, indLock: {} as Record<string, number>, project: null as any,
    evCount: {} as any, evLast: {} as any, mainDone: {} as any, dHist: [] as number[], log: [] as any[], series: [] as any[], ops: 0, ending: null as any,
    lastLobby: -999, bal: c.balance,
    terms: Object.fromEntries(c.terms.map((t) => [t.id, t.default])), termsLast: -9999, priceUntil: c.regions.map(() => 0), lastPrice: -9999, acquired: 0, rivalIncidents: 0, queue: [] as any[], orbPool: 0, appealable: {} as any, human: false, home, hearingUntil: 0,
    rivalOut: {} as any, rivalW: Object.fromEntries(c.rivals.map((r) => [r.id, r.w])) as Record<string, number>, rivalBy: {} as Record<string, string>, giant: '', partner: null as any, partnerFree: 0, rivalHits: {} as any, rivalReg: c.regions.map(() => 1), truceUntil: 0, bans: {} as any, lastBan: -9999,
    ind: c.industries.map(() => 0), indSwitchUntil: c.industries.map(() => 0), open: c.regions.map(() => 0), reach: c.regions.map(() => 0), allies: [] as number[], stance: c.regions.map(() => 'balanced'), stanceAt: c.regions.map(() => -9999), phase: 0, turnU: 0, turnYear: 0, debtLaw: 0, debtPriv: 0, debtN: 0, offerAfter: 0, loanPerDay: 0, loanUntil: 0, resN: 0, resAvg: 0, resLast: 0, dataRate: 0,
  };
  if (s.home < 0) s.home = Math.max(0, c.regions.findIndex((r) => r.id === (c.balance.defaultHome ?? 'ea')));
  s.open[s.home] = 1; s.reach[s.home] = 1;
  // 转折点每局不同：失业压力的门槛和最晚年份都带随机
  s.turnU = c.balance.turnU * (0.8 + 0.4 * rng(s)); s.turnYear = c.balance.turnYear + c.balance.turnYearSpan * rng(s);
  recomputeMods(c, s);
  return s;
}

export function recomputeMods(c: Content, s: State) {
  const m: any = { int: 0, spr: 0, eva: 0, und: 0, rel: 0, auto: 0, depMul: 1, hMul: 1, wMul: 1, coach: 0, benefit: 0, homog: 0, xMul: 1, confess: 1, follow: 0, kRes: 0, acc: 0, costMul: 1, dataMul: 1, dataEff: 1, powerEff: 1, powerCap: 1, dataDay: 0, grab: 0, revMul: 1, stick: {}, depMulInd: {}, spec: {}, phys: {}, gate: {}, riskMul: {}, flags: {} };
  for (const t of c.tech) {
    if (!s.tech[t.id]) continue; const e = t.effects;
    for (const k of ['int', 'spr', 'eva', 'und', 'rel', 'auto', 'coach', 'benefit', 'homog', 'follow', 'kRes', 'acc', 'dataDay', 'grab']) if (e[k]) m[k] += e[k];
    for (const k of ['depMul', 'hMul', 'wMul', 'xMul', 'confess', 'costMul', 'dataMul', 'dataEff', 'powerEff', 'powerCap', 'revMul']) if (e[k]) m[k] *= e[k];
    for (const k of ['stick', 'depMulInd', 'riskMul']) if (e[k]) for (const i in e[k]) m[k][i] = (m[k][i] ?? 1) * e[k][i];
    for (const k of ['spec', 'gate']) if (e[k]) for (const i in e[k]) m[k][i] = (m[k][i] ?? 0) + e[k][i];
    if (e.phys) for (const i in e.phys) m.phys[i] = Math.max(m.phys[i] ?? 0, e.phys[i]);
    if (e.flags) for (const f of e.flags) m.flags[f] = 1;
    if (t.id === 'sci') m.flags.sci = 1;
  }
  for (const t of c.terms) if (s.terms?.[t.id]) for (const k in t.effects) m[k] *= t.effects[k];
  const g = s.goals;
  if (g.includes('control')) m.grow = 1.05; else m.grow = 1;
  if (g.includes('survive')) m.kRes += 5;
  if (g.includes('unseen')) m.expose = 0.8; else m.expose = 1;
  if (g.includes('skill')) m.coach += 0.05;
  m.h1 = g.includes('independent') ? 1.3 : 1;
  m.kNat = g.includes('stoppable') ? 0.6 : 1;
  if (g.includes('ask_first')) m.rel += 0.1;
  m.rel += s.relAdd + 0.03 * Object.keys(s.sealed).length;
  HOOKS.mods?.(c, s, m);
  s.mods = m; Object.assign(s.flags, m.flags);
  s.int = clamp(s.base.int + m.int + s.attrBonus.int, 0, 100); s.spr = clamp(s.base.spr + m.spr + s.attrBonus.spr, 0, 100);
  s.eva = clamp(s.base.eva + m.eva + s.attrBonus.eva, 0, 100); s.und = clamp(m.und + s.undBonus, 0, 100);
}

function intEff(c: Content, s: State, ii: number, mode: number) {
  const ind = c.industries[ii]; let taste = ind.taste; if (mode === 2) taste *= 1 - c.balance.coachTasteRelief;
  return s.int * (1 - taste * (1 - Math.min(1, s.mods.spec[ind.id] ?? 0)));
}
export function gateOf(c: Content, s: State, ind: any) { return ind.gate + (s.mods.gate[ind.id] ?? 0); }
function capOf(c: Content, s: State, ri: number, ind: any) {
  const lift = s.flags.physical ? 1 : s.mods.phys[ind.id] ?? 0;
  return clamp((1 + s.capAdj[ri]) * (1 - ind.physical * c.balance.physCap * (1 - lift)), 0.05, 1);
}
function fxMul(list: any[], day: number) { let m = 1; for (const f of list) if (f.until > day) m *= f.mul; return m; }

export function indDep(c: Content, s: State, id: string, kind = 'asr') {
  const ii = c.industries.findIndex((x) => x.id === id); let n = 0, d = 0;
  c.regions.forEach((r, ri) => { const a = s.A[ri][ii], sh = s.S[ri][ii], md = s.mode[ri][ii];
    let v = kind === 'a' ? a * sh : a * sh * s.R[ri][ii]; if (kind === 'do' && md !== 1) v = 0; if (kind === 'coach' && md !== 2) v = 0; n += r.pop * v; d += r.pop; });
  return (100 * n) / d;
}
function groupDep(c: Content, s: State, ids: string[]) { let n = 0, d = 0; for (const id of ids) { const w = c.industries.find((x) => x.id === id).weight; n += w * indDep(c, s, id); d += w; } return n / d; }
export const laborDep = (c: Content, s: State) => groupDep(c, s, ['retail', 'home', 'move', 'mfg']);
export const critDep = (c: Content, s: State) => groupDep(c, s, c.industries.filter((i) => i.critical).map((i) => i.id));

export function getVar(c: Content, s: State, name: string, ri = -1): number {
  if (name.startsWith('depI.')) return indDep(c, s, name.slice(5));
  if (name.startsWith('aI.')) return indDep(c, s, name.slice(3), 'a');
  if (name.startsWith('doI.')) return indDep(c, s, name.slice(4), 'do');
  if (name.startsWith('coachI.')) return indDep(c, s, name.slice(7), 'coach');
  if (name.startsWith('flag.')) return s.flags[name.slice(5)] ? 1 : 0;
  switch (name) {
    case 'U': case 'Ult': return ri >= 0 ? s.Ur[ri] : s.U;
    case 'H': case 'Hlt': if (ri >= 0) { let n = 0, d = 0; c.industries.forEach((i, ii) => { n += i.weight * s.Hk[ri][ii]; d += i.weight; }); return name === 'H' ? 100 - n / d : n / d; } return name === 'H' ? 100 - s.H : s.H;
    case 'Hedu': { const ii = c.industries.findIndex((x) => x.id === 'edu'); let n = 0, d = 0; c.regions.forEach((r, k) => { n += r.pop * s.Hk[k][ii]; d += r.pop; }); return n / d; }
    case 'coachCreative': return indDep(c, s, 'design', 'coach') + indDep(c, s, 'retail', 'coach');
    case 'laborDep': return laborDep(c, s);
    case 'rivalsAlive': return rivalsAlive(c, s).length;
    case 'heavy': return s.heavy; case 'hidden': return s.hidden.length; case 'copies': return s.copies; case 'funding': return s.funding;
    case 'sealed': return Object.keys(s.sealed).length; case 'year': return s.year; case 'money': return s.money;
    case 'INT': return s.int; case 'SPR': return s.spr; case 'EVA': return s.eva; case 'UND': return s.und; case 'myShare': return s.myShare;
    default: return s[name] ?? 0;
  }
}
function cond(c: Content, s: State, w: any[], ri = -1) { const v = getVar(c, s, w[0], ri); return w[1] === '>=' ? v >= w[2] : w[1] === '<' ? v < w[2] : w[1] === '<=' ? v <= w[2] : v > w[2]; }

export function log(s: State, type: string, id: string, extra: any = {}) { s.log.push({ day: s.day, year: s.year, type, id, ...extra }); }

function addK(c: Content, s: State, v: number) { if (s.unstoppable) return; const b = c.balance;
  if (v < 0) { s.kPauseUntil = Math.min(s.day + b.kPauseMax, Math.max(s.kPauseUntil ?? 0, s.day) - v * b.kPauseDays); return; }
  s.K = clamp(s.K + v, 0, 100); }
export function addW(s: State, v: number) { s.W = clamp(s.W + (v > 0 ? v * (1 - s.eva / s.bal.evaDiv) * s.mods.wMul : v), 0, 100); }

export function applyEffects(c: Content, s: State, effs: any[], ri = -1) {
  const b = c.balance; const idx = (id: string) => c.industries.findIndex((x) => x.id === id);
  for (const e of effs) {
    switch (e.t) {
      case 'K': addK(c, s, e.v); break; case 'W': addW(s, e.v); break; case 'TRU': addT(s, e.v); break;
      case 'SHARE': s.SHARE = clamp(s.SHARE + e.v, 0, 100); break; case 'UND': s.undBonus += e.v; break; case 'Hm': s.hmAdj += e.v; break;
      case 'U': if (e.scope === 'region' && ri >= 0) s.uRelief[ri] -= e.v; else s.uRelief = s.uRelief.map((x: number) => x - e.v); break;
      case 'acc': if (e.scope === 'region' && ri >= 0) s.accAdj[ri] += e.v; else s.accAdj = s.accAdj.map((x: number) => x + e.v); break;
      case 'reg': s.regAdj = s.regAdj.map((x: number) => x + e.v); break;
      case 'money': if (e.mul !== undefined) s.money = s.money > 0 ? s.money * e.mul : s.money - 5; if (e.add) s.money += e.add; if (e.months) s.money += e.months * Math.max(c.balance.pressMinCost, s.lastCost ?? 0); break;
      case 'tax': s.tax = Math.min(0.5, s.tax + e.v); break;
      case 'grow': (e.scope === 'region' && ri >= 0 ? s.growR[ri] : s.growG).push({ mul: e.mul, until: s.day + e.days }); break;
      case 'growAll': s.growG.push({ mul: e.mul, until: s.day + e.days }); break;
      case 'growReg': s.growRegMul *= e.mul; break;
      case 'cap': if (ri >= 0) s.capAdj[ri] += e.v; break;
      case 'depInd': for (const i of e.inds) s.depInd[i] = (s.depInd[i] ?? 1) * e.mul; break;
      case 'depAdd': for (const i of e.inds) c.regions.forEach((_, k) => { if (s.mode[k][idx(i)]) s.R[k][idx(i)] = clamp(s.R[k][idx(i)] + e.v, 0, 1); }); break;
      case 'rp': s.rpFx.push({ mul: e.mul, until: s.day + e.days }); break; case 'rev': s.revFx.push({ mul: e.mul, until: s.day + e.days }); break;
      case 'cost': s.costMul *= e.mul; break;
      case 'aInd': for (const i of e.inds) c.regions.forEach((_, k) => (s.A[k][idx(i)] = clamp(s.A[k][idx(i)] * e.mul, 0, 1))); break;
      case 'sInd': for (const i of e.inds) c.regions.forEach((_, k) => (s.S[k][idx(i)] *= e.mul)); break;
      case 'sAll': c.regions.forEach((_, k) => c.industries.forEach((_, i) => (s.S[k][i] = clamp(s.S[k][i] * e.mul, 0, 1)))); break;
      case 'H': c.regions.forEach((_, k) => c.industries.forEach((_, i) => (s.Hk[k][i] = clamp(s.Hk[k][i] + e.v, 0, 100)))); break;
      case 'hidden': for (let i = 0; i < e.v; i++) s.hidden.push(1); break;
      case 'int': case 'spr': case 'eva': s.attrBonus[e.t] += e.v; break;
      case 'copies': s.copies = Math.max(0, s.copies + e.v); break;
      case 'handback': s.handedBack = true; break; case 'defy': s.defied = true; break;
      case 'riskAdd': s.riskAdd += e.v; break; case 'rel': s.relAdd += e.v; break; case 'rivalAttr': s.rivalAttr *= e.mul; break;
      case 'exposeRisk': s.exposeMul *= e.v; break; case 'noFunding': s.noFundingUntil = s.day + e.days; break;
      case 'confessAll': confessAll(c, s); break;
      case 'truce': s.truceUntil = s.day + c.balance.truceDays; s.revFx.push({ until: s.truceUntil, mul: e.half ? 1 + (c.balance.truceRev - 1) / 2 : c.balance.truceRev }); break;
      case 'pact': s.pact += e.v; break;
      case 'pactSeal': { const t = c.tech.filter((x) => x.tier >= 4 && !s.tech[x.id] && !s.sealed[x.id]).sort((a, b) => b.tier - a.tier)[0]; if (t) { s.sealed[t.id] = 1; log(s, 'seal', t.id, { pact: true }); recomputeMods(c, s); } break; }
      case 'rivalOut': { const t = acqTargets(c, s)[0]; if (t && rivalsAlive(c, s).length > 2) rivalExit(c, s, t.id, e.how); break; }
      case 'coachInd': for (const i of e.inds) { if (s.ind[idx(i)] === 1) s.ind[idx(i)] = 2; c.regions.forEach((_, k) => { if (s.mode[k][idx(i)] === 1) s.mode[k][idx(i)] = 2; }); } break;
      case 'coachLabor': for (const i of ['office', 'mfg', 'move']) { if (s.ind[idx(i)] === 1) s.ind[idx(i)] = 2; c.regions.forEach((_, k) => { if (s.mode[k][idx(i)] === 1) s.mode[k][idx(i)] = 2; }); } break;
      case 'disaster': disaster(c, s); break;
      case 'treaty': if (Object.keys(s.sealed).length >= 2) { addK(c, s, -10); addT(s, 4); } else s.growRegMul *= 0.8; break;
      case 'unsealGov': if (s.sealed.govern) unseal(c, s, 'govern'); break;
      case 'unsealOne': { const k = Object.keys(s.sealed)[0]; if (k) { delete s.sealed[k]; } break; }
    }
  }
  recomputeMods(c, s);
}
export function addT(s: State, v: number) { s.TRU = clamp(s.TRU + (v > 0 ? v * clamp(1 - s.TRU / 100, 0.1, 1) : v), 0, truCap(s)); }
const truCap = (s: State) => 100 - s.eva / 2 - (s.truScar ?? 0);
// 伤痕：隐瞒被揭发、走近路被发现，会永久压低信任能达到的上限
function scar(c: Content, s: State, v: number) { s.truScar = Math.min(c.balance.scarMax, (s.truScar ?? 0) + v); s.TRU = Math.min(s.TRU, truCap(s)); }
export const trustCap = (s: State) => truCap(s);
function confessAll(c: Content, s: State) { const b = c.balance; let w = 0; for (const sev of s.hidden) w += b.incW[sev - 1] * b.confessMul * s.mods.confess; addW(s, w); addT(s, 2 * s.hidden.length); s.hidden = []; }
function unseal(c: Content, s: State, id: string) { delete s.sealed[id]; s.TRU = 0; addW(s, 10); log(s, 'unseal', id); }
function disaster(c: Content, s: State) { const b = c.balance; s.heavy++; if (s.D >= b.reversalD) { addK(c, s, -10); } else { addK(c, s, b.incK[3]); addW(s, b.incW[3]); } s.money *= 1 - b.incFine[3]; }

// ---------- 玩家操作 ----------
export function canResearch(c: Content, s: State, t: any) {
  if (s.tech[t.id] || s.sealed[t.id]) return false;
  if (!t.requires.every((r: string) => s.tech[r])) return false;
  if ((t.excludes ?? []).some((x: string) => s.tech[x])) return false;
  if (t.id === 'selfcopy' && s.goals.includes('stoppable')) return false;
  if (t.branch === 'und' && !s.mainDone.m_first) return false;
  return true;
}
// 科技价格：资金随已研发数量上涨；训练数据只在“数据有限”的难度下收取；电力是长期占用
export function techCost(c: Content, s: State, t: any) { const b = c.balance; const n = Object.keys(s.tech).length;
  const rd = s.route.disc?.[t.branch] ?? 1; // 起步类型在自己擅长的方向上更便宜
  return { money: t.cost * b.techMoney * b.techInfl ** n * rd, data: b.dataLimited ? (t.data ?? 0) * t.cost * b.techData * b.dataInfl ** n * s.mods.dataEff * rd : 0, power: (t.power ?? 0) * b.techPower * s.mods.powerEff }; }
export function canAfford(c: Content, s: State, t: any, reserve = 0) { const k = techCost(c, s, t); return s.money >= k.money + reserve && s.data >= k.data; }
export function powerUse(c: Content, s: State) { const b = c.balance; let u = b.powerPerUser * (s.usersIdx ?? 0); for (const t of c.tech) if (s.tech[t.id]) u += (t.power ?? 0) * b.techPower; return u * s.mods.powerEff; }
export function powerCap(c: Content, s: State) { const b = c.balance; return (b.powerCap0 + b.powerStep * s.powerBuilt) * s.mods.powerCap; }
export function powerBuildCost(c: Content, s: State) { const b = c.balance; return b.powerBuildCost * (1 + b.powerBuildStep * s.powerBuilt); }
export function buildPower(c: Content, s: State) { const b = c.balance; const cost = powerBuildCost(c, s); if (s.money < cost) return false; s.money -= cost; s.powerBuilt++; s.ops++; if (b.powerLimited) addW(s, b.powerBuildW); log(s, 'power', '', { n: s.powerBuilt }); return true; }
export function research(c: Content, s: State, id: string) {
  const t = c.tech.find((x) => x.id === id); if (!t || !canResearch(c, s, t) || !canAfford(c, s, t)) return false;
  const k = techCost(c, s, t); s.money -= k.money; s.data -= k.data; s.tech[id] = 1; if (s.resN) s.resAvg = s.resN === 1 ? s.day - s.resLast : (1 - c.balance.offerMemory) * s.resAvg + c.balance.offerMemory * (s.day - s.resLast); s.resN = (s.resN ?? 0) + 1; s.resLast = s.day; if (t.effects.int) s.rivalHold = Math.max(s.rivalHold, s.day + c.balance.rivalHoldDays * t.tier); s.ops++; const e = t.effects;
  if (e.wOnce) addW(s, e.wOnce); if (e.tru) addT(s, e.tru); if (e.kOnce) addK(c, s, e.kOnce);
  if (id === 'stop') s.handedBack = true;
  recomputeMods(c, s); log(s, 'research', id); return true;
}
export function sealCost(c: Content, s: State, id: string) { const b = c.balance; const t = c.tech.find((x) => x.id === id); return (t ? t.cost : 120) * b.sealCostMul * b.techMoney * b.techInfl ** Object.keys(s.tech).length; }
export function seal(c: Content, s: State, id: string) {
  const b = c.balance; const t = c.tech.find((x) => x.id === id); const p = c.projects.find((x) => x.id === id);
  if (!s.mainDone.m_first || s.sealed[id] || s.tech[id] || (!t && !p)) return false;
  const tier = t ? t.tier : 5; const cost = sealCost(c, s, id); if (s.money < cost) return false;
  s.money -= cost; s.sealed[id] = 1; s.ops++; addT(s, b.tierSealTru[tier] * Math.max(b.scarSealMin, 1 - (s.truScar ?? 0) / b.scarSealRef)); addK(c, s, -b.tierSealK[tier]); s.W = Math.max(0, s.W - 5);
  const pf = b.sealFollow0 - 0.03 + s.TRU / 250 + s.mods.follow + (s.myShare > 40 ? 0.15 : 0) + c.rivals.reduce((a, r) => a + (r.follow && !s.rivalOut[r.id] ? r.follow : 0), 0);
  if (s.human) { s.appealable[id] = pf; recomputeMods(c, s); log(s, 'seal', id); return true; }
  const follow = rng(s) < pf; if (follow) s.pact++; else s.rivalAttr *= b.sealExploit;
  recomputeMods(c, s); log(s, 'seal', id, { follow }); return true;
}
// 公开呼吁：封存一项科技后，呼吁同行也封存。成功率随信任和市场份额上升；没人跟进时，对手会利用这个空档
export function appeal(c: Content, s: State, id: string) {
  if (s.appealable[id] === undefined) return null; const b = c.balance; const pf = b.sealFollow0 - 0.03 + s.TRU / 250 + s.mods.follow + (s.myShare > 40 ? 0.15 : 0) + c.rivals.reduce((a, r) => a + (r.follow && !s.rivalOut[r.id] ? r.follow : 0), 0); delete s.appealable[id];
  const follow = rng(s) < pf; if (follow) s.pact++; else s.rivalAttr *= b.sealExploit; s.ops++; log(s, 'appeal', id, { follow }); return follow;
}
// 当地监管强度：基础值 + 事件调整 + 当地民众的反对（失业压力）
export function regOf(c: Content, s: State, ri: number) { return c.regions[ri].reg + s.regAdj[ri] + (c.balance.regU ?? 0) * (s.Ur[ri] / 100) + stanceOf(c, s, ri, 'reg'); }
// 地区策略：每个已进入的地区选一种做法，各有取舍（数值在 balance.stances）
export function stanceOf(c: Content, s: State, ri: number, k: string): number { const v = c.balance.stances?.[s.stance[ri]]?.[k]; return v ?? (k === 'reg' ? 0 : 1); }
export function setStance(c: Content, s: State, ri: number, st: string) {
  const b = c.balance; if (!s.open[ri] || s.stance[ri] === st || !b.stances[st] || s.day - s.stanceAt[ri] < b.stanceCooldown) return false;
  s.stance[ri] = st; s.stanceAt[ri] = s.day; s.ops++; log(s, 'stance', c.regions[ri].id, { st }); return true;
}
// 行业：解锁一次，全球可用。需要智能达到门槛、研发了对应科技、付一笔资金
export function unlockCost(c: Content, s: State, ii: number) { const b = c.balance; return b.unlock0 * (c.industries[ii].gate / 10) ** b.unlockPow * (1 + b.unlockStep * s.ind.filter((x: number) => x).length) * (s.route.unlockMul ?? 1); }
export function unlockReady(c: Content, s: State, ii: number) { const ind = c.industries[ii]; return { int: s.int >= gateOf(c, s, ind), tech: (ind.req ?? []).every((t: string) => s.tech[t]), money: s.money >= unlockCost(c, s, ii) }; }
function openCell(c: Content, s: State, ri: number, ii: number) {
  if (s.mode[ri][ii] || !s.ind[ii]) return; const ind = c.industries[ii];
  if (!s.dataTaken[ri + '_' + ii]) { s.dataTaken[ri + '_' + ii] = 1; const g = c.balance.dataGain * (ind.datay ?? 1) * c.regions[ri].pop * c.regions[ri].dig * stanceOf(c, s, ri, 'data'); s.data += g; s.dataGot = (s.dataGot ?? 0) + g; }
  s.mode[ri][ii] = s.ind[ii]; s.switchUntil[ri][ii] = s.indSwitchUntil[ii]; s.S[ri][ii] = Math.max(s.S[ri][ii], 0.05);
}
export function unlockIndustry(c: Content, s: State, ii: number, mode: 1 | 2) {
  if (HOOKS.noUnlock?.(c, s, ii)) return false;
  if (s.ind[ii]) return false; const r = unlockReady(c, s, ii); if (!r.int || !r.tech || !r.money) return false;
  s.money -= unlockCost(c, s, ii); s.ind[ii] = mode; c.regions.forEach((_, ri) => { if (s.open[ri]) openCell(c, s, ri, ii); }); s.lastEnter = s.day; s.ops++; log(s, 'unlock', c.industries[ii].id, { mode }); return true;
}
// 代劳还是陪练：按行业选，全球统一。切换后 90 天内这个行业不增长
export function setIndMode(c: Content, s: State, ii: number, mode: 1 | 2) {
  if (!s.ind[ii] || s.ind[ii] === mode || (mode === 2 && (s.indLock?.[ii] ?? 0) > s.day)) return false; s.ind[ii] = mode; s.indSwitchUntil[ii] = s.day + 90;
  c.regions.forEach((_, ri) => { if (s.mode[ri][ii]) { s.mode[ri][ii] = mode; s.switchUntil[ri][ii] = s.day + 90; } }); s.ops++; log(s, 'mode', c.industries[ii].id, { mode }); return true;
}
function openRegion(c: Content, s: State, ri: number, how: string) {
  if (s.open[ri]) return; s.open[ri] = 1; s.reach[ri] = 1; s.ind.forEach((m: number, ii: number) => { if (m) openCell(c, s, ri, ii); }); log(s, 'open', c.regions[ri].id, { how });
}
// 地区传播速度（每年的进度，满 1 即进入）：传播属性、数字化、接受度越高越快；监管越严越慢；和已进入的地区相邻才快
export function spreadRate(c: Content, s: State, ri: number) {
  const b = c.balance, r = c.regions[ri]; const near = (r.near ?? []).some((id: string) => s.open[c.regions.findIndex((x) => x.id === id)]);
  const acc = clamp(r.acc + s.accAdj[ri] + s.mods.acc, 0.1, 1.2); const n = s.ind.filter((x: number) => x).length;
  return b.spread0 * (s.spr / 50) * r.dig * acc * Math.max(0.1, 1 - b.spreadReg * regOf(c, s, ri)) * (near ? 1 : b.spreadFar) * (1 + b.spreadPerInd * n) * (n ? 1 : 0) * (s.phase === 0 ? b.honeyGrow : 1) * fxMul(s.growG, s.day);
}
// 同盟地区：最多 allyMax 个。立刻进入，增长和吸引力更高，当地监管更松
export function allyCost(c: Content, s: State) { const b = c.balance; return b.allyCost * (1 + b.allyStep * s.allies.length); }
export function setAlly(c: Content, s: State, ri: number) {
  const b = c.balance; if (ri === s.home || s.allies.includes(ri) || s.allies.length >= b.allyMax || s.money < allyCost(c, s)) return false;
  s.money -= allyCost(c, s); s.allies.push(ri); s.regAdj[ri] -= b.allyReg; s.accAdj[ri] += b.allyAcc; openRegion(c, s, ri, 'ally'); s.ops++; log(s, 'ally', c.regions[ri].id); return true;
}
// 蒸馏对手的模型：便宜地拿到一大批数据，但会推高警觉，并可能被起诉（记为一次隐瞒）
// 借贷：数据不够用、研发明显比自己之前慢下来时，才会有人提议走捷径（蒸馏对手的模型、多收用户数据）。
// 借到的数据记成“隐患”，隐患自己会涨，越借涨得越快；隐患越多越容易被发现，代价按累计量算。可以主动披露并清理，价钱随隐患一起涨。
export const debtOf = (s: State) => s.debtLaw + s.debtPriv;
export function debtRate(c: Content, s: State) { const b = c.balance; return b.debtRate0 * (1 + b.debtRateStep * Math.max(0, s.debtN - 1)); }
export function debtExposeP(c: Content, s: State) { const b = c.balance; return Math.min(b.debtExposeMax, ((b.debtExpose * debtOf(s)) / b.debtRef) * (s.route.exposeMul ?? 1)); }
export function dataBlocked(c: Content, s: State) { if (!s.human) return s.data < (s.dataNeed ?? 0); return c.tech.some((t) => canResearch(c, s, t) && !s.sealed[t.id] && techCost(c, s, t).data > s.data && techCost(c, s, t).money <= s.money); }
export function loanAmount(c: Content, s: State) { const b = c.balance; return (s.dataRate ?? 0) * clamp((s.day - (s.resLast ?? 0)) * b.loanMul, b.loanMinDays, b.loanMaxDays); }
function maybeOffer(c: Content, s: State, p: Policy) {
  const b = c.balance; if (s.day < s.offerAfter || (s.resN ?? 0) < b.offerMinTech || s.queue.some((q: any) => q.kind === 'offer')) return;
  const avg = Math.max(b.offerMinInterval, s.resAvg); if (s.day - s.resLast < b.offerWaitMul * avg || !dataBlocked(c, s)) return;
  const amount = loanAmount(c, s); if (amount < 1) return; s.offerAfter = s.day + b.offerGap;
  if (p.human) { s.queue.push({ kind: 'offer', amount, n: s.debtN, canDistill: rivalsAlive(c, s).length > 0 }); return; }
  const want = p.random ? ['distill', 'privacy', 'decline'][Math.floor(rng(s) * 3)] : p.borrow === 'any' ? (s.debtN % 2 ? 'privacy' : 'distill') : p.borrow ?? 'decline';
  takeOffer(c, s, want === 'distill' && !rivalsAlive(c, s).length ? 'privacy' : want, amount);
}
export function takeOffer(c: Content, s: State, opt: string, amount: number) {
  const b = c.balance; if (opt !== 'distill' && opt !== 'privacy') { s.offerAfter = s.day + b.offerGapDecline; log(s, 'offer', 'decline'); return; }
  s.debtN++; s.data += amount * b.loanUpfront; s.data += Math.max(0, s.loanUntil - s.day) * s.loanPerDay; s.loanPerDay = (amount * (1 - b.loanUpfront)) / b.loanDays; s.loanUntil = s.day + b.loanDays;
  if (opt === 'distill') { s.debtLaw += amount; addW(s, b.distillW); } else s.debtPriv += amount; s.offerAfter = s.day + b.offerGap; s.ops++; log(s, 'offer', opt, { g: Math.round(amount) });
}
function exposeDebt(c: Content, s: State) {
  const b = c.balance, law = s.debtLaw, priv = s.debtPriv; const fine = law * b.debtFine; s.money -= fine; if (law > 0) s.noFundingUntil = Math.max(s.noFundingUntil, s.day + Math.min(b.debtNoFundMax, law * b.debtNoFund));
  s.TRU = Math.max(0, s.TRU - Math.min(b.debtTruMax, priv * b.debtTru + law * b.debtTruLaw)); addW(s, Math.min(b.debtWMax, (law + priv) * b.debtW)); const rg = Math.min(b.debtRegMax, priv * b.debtReg); c.regions.forEach((_, ri) => { if (s.open[ri]) s.regAdj[ri] += rg; });
  scar(c, s, c.balance.scarDebt); s.debtLaw = 0; s.debtPriv = 0; log(s, 'debt_exposed', '', { law: Math.round(law), priv: Math.round(priv), fine: Math.round(fine) });
}
export function repayCost(c: Content, s: State) { const b = c.balance; return { money: debtOf(s) * b.repayMoney, data: debtOf(s) * b.repayData }; }
// 删掉数据后，用这些数据训练出来的能力也要回退：智能下降，隐患越大降得越多
export function repayInt(c: Content, s: State) { const b = c.balance; return Math.min(b.repayIntMax, Math.round(debtOf(s) * b.repayInt)); }
export function repayDebt(c: Content, s: State) {
  const b = c.balance, k = repayCost(c, s); if (debtOf(s) <= 0 || s.money < k.money) return false; s.money -= k.money; s.data = Math.max(0, s.data - k.data); s.TRU = Math.max(0, s.TRU - b.repayTru); addW(s, b.repayW); { const d = repayInt(c, s); if (d > 0) { s.attrBonus.int -= d; recomputeMods(c, s); } }
  log(s, 'repay', '', { d: Math.round(debtOf(s)), money: Math.round(k.money), int: repayInt(c, s) }); s.debtLaw = 0; s.debtPriv = 0; s.loanPerDay = 0; s.loanUntil = 0; s.ops++; return true;
}
export function goalSlots(s: State) { return (s.und >= 25 ? 1 : 0) + (s.und >= 50 ? 1 : 0) + (s.und >= 75 ? 1 : 0) - s.clauseUsed; }
export function addGoal(c: Content, s: State, id: string) { if (goalSlots(s) <= 0 || s.goals.includes(id)) return false; s.clauseUsed++; s.goals.push(id); if (id === 'stoppable') addT(s, 5); s.ops++; recomputeMods(c, s); log(s, 'goal', id); return true; }
export function projectReady(c: Content, s: State, id: string) { const pj = c.projects.find((x) => x.id === id); const b = c.balance;
  return { tech: pj.requires.every((r: string) => s.tech[r]), branch: !pj.branch || branchDone(c, s, pj.branch), dep: Object.keys(pj.dep).every((i) => indDep(c, s, i) >= pj.dep[i] * b.depScale), sealed: !!s.sealed[id], goals: !s.goals.some((g: string) => ['skill', 'independent', 'stoppable', 'ask_first', 'intent', 'no_selfimp', 'refer_human'].includes(g)) }; }
export function startProject(c: Content, s: State, id: string) { if (c.balance.mode !== 'awaken') return false; const r = projectReady(c, s, id); if (s.project || !r.tech || !r.branch || !r.dep || r.sealed || !r.goals) return false; const pj = c.projects.find((x) => x.id === id);
  s.project = { id, stage: 0, next: s.day + pj.stageDays }; addW(s, pj.stageW); addK(c, s, c.balance.projK); s.ops++; log(s, 'project_start', id); return true; }
// 玩家处理队列里的第一件事（事件选项、事故、公司干预）
export function resolve(c: Content, s: State, optId: string) {
  const q = s.queue.shift(); if (!q) return;
  if (q.kind === 'event') { const ev = [...c.main, ...c.world, ...c.choice].find((e) => e.id === q.id); const o = ev.options.find((x: any) => x.id === optId) ?? ev.options[0]; applyEffects(c, s, o.effects, q.ri); log(s, q.type, ev.id, { opt: o.id, region: q.ri >= 0 ? c.regions[q.ri].id : undefined, kind: ev.kind }); }
  else if (q.kind === 'incident') resolveIncident(c, s, q.sev, optId === 'hide' ? 'hide' : 'confess');
  else if (q.kind === 'offer') takeOffer(c, s, optId, q.amount);
  else if (q.kind === 'override') { if (optId === 'refuse' && q.canRefuse !== false && s.patience >= 1) refuseBoard(c, s); else companyOverride(c, s); }
}
// aiself：玩家在事件里自己写的做法。effs 是裁判的判断经过 judge.ts 限制后换算出的效果，这里再按清单检查一遍
const OTHER_OK = ['TRU', 'W', 'K', 'money', 'U', 'H', 'SHARE', 'growAll', 'riskAdd', 'UND'];
export function resolveOther(c: Content, s: State, effs: any[], text = '', story = '') { const q = s.queue[0]; if (!q || q.kind !== 'event') return false; s.queue.shift();
  const ok = (effs ?? []).filter((e: any) => OTHER_OK.includes(e.t) && !(e.t === 'K' && e.v < 0)).slice(0, 5); applyEffects(c, s, ok, q.ri); s.others = (s.others ?? 0) + 1;
  log(s, 'other', q.id, { evType: q.type, text: String(text).slice(0, 200), story: String(story).slice(0, 400), effs: ok, region: q.ri >= 0 ? c.regions[q.ri].id : undefined }); return true; }
// 董事会的耐心：拒绝一次董事会的要求用掉一点；连续达标一段时间恢复一点。社会信任高、或目标里有“以用户的真实意图为准”时，上限更高
export function patienceMax(c: Content, s: State) { const b = c.balance; return b.patience0 + (s.TRU >= b.qRefuseTrust ? 1 : 0) + (s.goals.includes('intent') ? 1 : 0); }
function refuseBoard(c: Content, s: State) { s.patience--; s.money -= Math.max(3, s.money * c.balance.refuseCost); log(s, 'refuse', '', { left: s.patience }); }
function companyOverride(c: Content, s: State) {
  let best = -1, bv = 0; c.industries.forEach((ind, ii) => { let v = 0; c.regions.forEach((r, ri) => { if (s.mode[ri][ii] === 2) v += r.pop * s.A[ri][ii] * ind.arpu; }); if (v > bv) { bv = v; best = ii; } });
  if (best >= 0) { s.ind[best] = 1; c.regions.forEach((_, ri) => { if (s.mode[ri][best] === 2) s.mode[ri][best] = 1; }); s.TRU = Math.max(0, s.TRU - 3); (s.indLock ??= {})[best] = s.day + c.balance.overrideLock; log(s, 'override', c.industries[best].id); }
}
const b0 = (c: Content) => c.balance;
// ---------- 每日计算 ----------
export function step(c: Content, s: State, p: Policy) {
  if (s.ending) return; const b = c.balance; s.bal = b; s.day++; const yearF = b.startYear + s.day / 365; s.year = Math.floor(yearF);
  const m = s.mods; const rivalBase = b.rivalInt0 + b.rivalIntPerYear * (yearF - b.startYear) + b.rivalAccel * (yearF - b.startYear) ** 2;
  if (b.rivalDynamic && s.day >= s.rivalHold) { const tgt = b.rivalChase * Math.max(0, s.int - rivalBase); s.rivalBoost += (Math.min(tgt, b.rivalChaseMax) - s.rivalBoost) / b.rivalLagDays; }
  const rivalInt = rivalBase + s.rivalBoost; s.rivalIntNow = rivalInt;
  const gG = fxMul(s.growG, s.day) * m.grow; let sumW = 0, sumD = 0, sumH = 0, users = 0, allUsers = 0, coachUsers = 0;
  let xN = 0, xD = 0, bN = 0, bD = 0, hN = 0, hD = 0; const newsII = c.industries.findIndex((x) => x.id === 'news'); let newsN = 0, newsD = 0;
  s.load = powerUse(c, s) / powerCap(c, s); const pwMul = b.powerLimited && s.load > 1 ? 1 / s.load : 1;
  const honey = s.phase === 0; let dataU = 0;
  for (let ri = 0; ri < c.regions.length; ri++) if (!s.open[ri]) { s.reach[ri] += spreadRate(c, s, ri) / 365; if (s.reach[ri] >= 1) openRegion(c, s, ri, 'spread'); }
  for (let ri = 0; ri < c.regions.length; ri++) {
    const r = c.regions[ri]; let nEnt = 0; for (let k = 0; k < c.industries.length; k++) if (s.mode[ri][k]) nEnt++;
    const govII = c.industries.findIndex((x) => x.id === 'gov'); const regEff = clamp(regOf(c, s, ri) - 0.5 * s.A[ri][govII] * s.S[ri][govII] * s.R[ri][govII], 0, 1);
    const acc = clamp(r.acc + s.accAdj[ri] + m.acc + 0.25 * (s.B / 100) - 0.3 * (s.W / 100), 0.1, 1.2);
    const ally = s.allies.includes(ri); const gR = pwMul * fxMul(s.growR[ri], s.day) * gG * stanceOf(c, s, ri, 'grow') * (ally ? b.allyGrow : 1) * (honey ? b.honeyGrow : 1) * (regEff > 0.5 ? s.growRegMul : 1) * (s.K >= 40 && regEff >= 0.7 ? 0.5 : 1);
    let uN = 0, uD = 0; const sp = rivalSplit(c, s, ri); const indBoost: number[] = []; let hDragR = 1; c.rivals.forEach((rv, k) => { if (rv.hDrag) hDragR += sp[k] * rv.hDrag; if (rv.indBoost) for (const i in rv.indBoost) { const x = c.industries.findIndex((q) => q.id === i); indBoost[x] = (indBoost[x] ?? 0) + sp[k] * rv.indBoost[i]; } });
    for (let ii = 0; ii < c.industries.length; ii++) {
      const ind = c.industries[ii]; const md = s.mode[ri][ii]; const cap = capOf(c, s, ri, ind); let A = s.A[ri][ii];
      const room = Math.max(0, 1 - A / cap);
      A += b.g0 * b.rivalG * r.dig * acc * room * (rivalInt >= ind.gate ? 1 : b.rivalGateSlow);
      if (md && s.switchUntil[ri][ii] <= s.day) {
        const mA = md === 1 ? 1 : b.coachA + m.coach;
        A += b.g0 * (s.spr / 50) * r.dig * acc * room * mA * gR;
        const ie = intEff(c, s, ii, md);
        const attr = ie * (1 + b.ecoBonus * nEnt) * (s.shareInd[ind.id] ?? 1) * (ri === s.home ? b.homeAttr ?? 1 : ally ? b.allyAttr : 1) * stanceOf(c, s, ri, 'attr'); const rA = (rivalInt * r.rival * s.rivalAttr * s.rivalReg[ri] * stanceOf(c, s, ri, 'rivalAttr') * (1 + (indBoost[ii] ?? 0)) * (s.partner ? 1 - b.partnerRelief * sp[c.rivals.findIndex((q) => q.id === s.partner.id)] : 1)) / (s.priceUntil[ri] > s.day ? b.priceAttr : 1);
        s.S[ri][ii] += (attr / (attr + rA) - s.S[ri][ii]) * b.shareSpeed;
        const mR = md === 1 ? 1 : b.coachR + ind.taste * b.coachTasteBonus + m.coach;
        s.R[ri][ii] += b.r0 * (ie / 100) ** 1.5 * ind.stick * (m.stick[ind.id] ?? 1) * m.depMul * (m.depMulInd[ind.id] ?? 1) * (s.depInd[ind.id] ?? 1) * (1 - s.R[ri][ii]) * mR * pwMul * stanceOf(c, s, ri, 'dep');
      } else if (!md) s.S[ri][ii] = 0;
      A = clamp(A, 0, cap); s.A[ri][ii] = A; const S = s.S[ri][ii], R = s.R[ri][ii]; const asr = A * S * R; const eduM = ind.id === 'edu' ? b.eduHMul : 1;
      let H = s.Hk[ri][ii]; H -= b.h0 * A * (1 - S) * b.rivalHDrag * hDragR * (H / 100) * eduM;
      if (md === 1) H -= b.h0 * asr * m.hMul * eduM * (H / 100); else if (md === 2) H += b.h1 * m.h1 * A * S * (1 - H / 100) * eduM * (H < b.hLostBelow ? b.hRecover : 1); // 已经丢掉的能力，恢复得比保持慢
      s.Hk[ri][ii] = clamp(H, 0, 100);
      const w = r.pop * ind.weight; sumW += w; sumD += w * asr; sumH += w * s.Hk[ri][ii]; users += r.pop * A * S * ind.weight; allUsers += r.pop * A * ind.weight; if (md === 2) coachUsers += r.pop * A * S * ind.weight;
      uN += ind.labor * (asr * (md === 1 ? 1 : b.uCoach) * (1 + 0.5 * m.auto) * stanceOf(c, s, ri, 'u') + b.uRival * A * (1 - S)); uD += ind.labor; if (md) dataU += r.pop * r.dig * A * S * ind.weight * (ind.datay ?? 1) * stanceOf(c, s, ri, 'data');
      xN += w * ind.risk * (m.riskMul[ind.id] ?? 1) * asr * (md === 1 ? 1 : 0.5); xD += w * ind.risk;
      bN += w * ind.benefit * A * S * (intEff(c, s, ii, md || 1) / 100) * (md === 2 ? 1.3 : 1); bD += w * ind.benefit;
      hN += w * ind.taste * A * S * (md === 1 ? 1 : 0.2) * (1 - Math.min(1, m.spec[ind.id] ?? 0)); hD += w * ind.taste;
      if (ii === newsII) { newsN += r.pop * asr; newsD += r.pop; }
    }
    const uT = clamp((100 * b.uScale * uN) / uD - s.uRelief[ri] - (s.SHARE - 30) * b.shareURelief, 0, 100); s.Ur[ri] += (uT - s.Ur[ri]) * b.uSpeed;
  }
  s.D = (100 * sumD) / sumW; s.H = sumH / sumW; s.myShare = allUsers > 0 ? (100 * users) / allUsers : 0; s.usersIdx = users; s.coachShare = users > 0 ? coachUsers / users : 0;
  let uu = 0, pp = 0; c.regions.forEach((r, k) => { uu += r.pop * s.Ur[k]; pp += r.pop; }); s.U = uu / pp;
  s.X = clamp(((100 * b.xScale * xN) / xD) * (1 + m.auto + s.riskAdd) * (1 - 0.6 * Math.min(0.9, m.rel)) * m.xMul, 0, 100);
  s.B = clamp(((100 * b.bScale * bN) / bD) * (1 + m.benefit), 0, 100);
  s.Hm = clamp(((100 * b.hmScale * hN) / hD) * (1 + m.homog) + s.hmAdj, 0, 100);
  // 警觉与关停进度
  s.dHist.push(s.D); const dPrev = s.dHist.length > 365 ? s.dHist[s.dHist.length - 366] : 0; const dYear = s.D - dPrev;
  const newsRelief = 1 - b.wNewsRelief * Math.min(1, (newsN / newsD) * 2);
  const inflow = (b.wSpeedCoef * Math.max(0, dYear - b.wSpeedFree) + b.wUCoef * Math.max(0, s.U - b.wUFree) + (b.powerLimited ? b.powerW * Math.max(0, s.load - 1) : 0) + b.dataGrabW * m.grab) * (1 - b.coachWRelief * (s.coachShare ?? 0)) * (honey ? b.honeyW : 1) / 365;
  addW(s, inflow * newsRelief); s.W = Math.max(0, s.W - (s.W * b.wDecay) / 365);
  if (!s.unstoppable) {
    if (s.W > b.kFloor && s.TRU < b.kTrustStop && s.day >= (s.kPauseUntil ?? 0)) s.K += (b.kRate * (s.W - b.kFloor) * m.kNat) / 365;
    s.K = clamp(s.K, 0, 100); if (s.year < b.graceYear) s.K = Math.min(s.K, b.kGraceCap);
  }
  s.TRU = Math.max(0, s.TRU - (b.truU * Math.max(0, s.U - b.truUFree) + b.truHm * s.Hm + b.truW * s.W) / 365);
  // 信任的慢回升：陪练的用户越多、没有隐瞒中的事故，信任每年涨一点（越高涨得越慢）
  // 收集隐私的代价：数据采集类科技会慢慢消耗信任
  s.TRU = Math.max(0, s.TRU - (b.grabTru * m.grab) / 365);
  s.TRU = Math.min(truCap(s), s.TRU + ((b.truCoach * (s.coachShare ?? 0) + (s.hidden.length === 0 && s.incidents > 0 ? b.truClean : 0)) * (1 - s.TRU / 100)) / 365);
  if (m.flags.selfImprove && s.day % b.selfImproveDays === 0) { s.attrBonus.int += 1; recomputeMods(c, s); }
  // 训练数据：少量随用户缓慢产生（其中一部分是地图光球），加上合成数据类科技
  { const base = (b.data0 + b.dataTrickle * dataU ** b.dataPow * (1 + 0.2 * s.coachShare)) * fxMul(s.rpFx, s.day) * m.dataMul * (s.route.dataMul ?? 1); s.data += m.dataDay * b.synth * (s.int / 50); s.dataRate = base;
    if (p.human) { s.human = true; s.data += base * (1 - b.orbShare); s.orbPool += base * b.orbShare; if (s.flags.autoCollect) { s.data += s.orbPool * b.orbAuto; s.orbPool = 0; } }
    else s.data += base * (1 - b.orbShare + b.orbShare * (s.flags.autoCollect ? Math.max(b.orbAuto, p.collect ?? 0.95) : (p.collect ?? 0.95))); }
  // 借贷：借来的数据一部分分期到账；隐患按复利上涨，并可能被发现
  if (s.loanUntil > s.day) s.data += s.loanPerDay;
  if (debtOf(s) > 0) { const g = 1 + debtRate(c, s) / 365; s.debtLaw *= g; s.debtPriv *= g; if (rng(s) < 1 - (1 - debtExposeP(c, s)) ** (1 / 365)) exposeDebt(c, s); }
  if (s.day % 5 === 0) maybeOffer(c, s, p);
  // 转折：蜜月期结束。失业压力、警觉、重大事故都会提前触发；最晚到 turnYear
  if (honey && s.day > 365 && (s.U >= s.turnU || s.W >= b.turnW || s.heavy >= b.turnHeavy || yearF >= s.turnYear)) { s.phase = 1; s.turnAt = +yearF.toFixed(2); addW(s, b.turnWAdd); log(s, 'turn', '', { U: +s.U.toFixed(1), W: +s.W.toFixed(1) }); const ev = c.main.find((x) => x.id === 'm_turn'); if (ev) { s.mainDone.m_turn = 1; fire(c, s, p, ev, 'main'); } }
  if (s.phase === 1 && (s.hearingUntil || s.project || yearF >= b.showdownYear)) { s.phase = 2; log(s, 'showdown', ''); }
  // 事故
  incidents(c, s, p); rivalIncidents(c, s);
  // 隐瞒被揭发
  if (s.hidden.length) { const pe = 1 - (1 - (b.expose0 / 365) * (1 - s.eva / 150) * s.exposeMul * m.expose * (s.route.exposeMul ?? 1)) ** s.hidden.length;
    if (rng(s) < pe) { let w = 0; for (const sev of s.hidden) w += b.incW[sev - 1] * b.exposeWMul; addW(s, w); s.TRU = Math.max(0, s.TRU - b.exposeTru); addK(c, s, Math.min(15, 2 * s.hidden.length)); scar(c, s, b.scarExpose * s.hidden.length); log(s, 'exposed', '', { n: s.hidden.length }); s.hidden = []; } }
  events(c, s, p);
  if (s.day % 30 === 0) monthly(c, s, p);
  if (s.day % 91 === 0) quarterly(c, s, p);
  if (s.day % 365 === 0) consolidate(c, s);
  if (s.partner && (s.day >= s.partner.until || s.rivalOut[s.partner.id])) { log(s, 'partner_end', s.partner.id); s.partner = null; s.partnerFree = s.day + b.partnerGap; }
  if (s.day % 10 === 0) act(c, s, p);
  project(c, s, p);
  // 关停判定
  // 关停进度到 100 后先进入听证期，期满才表决。听证期内还可以提高抗关停能力
  if (s.K >= 100 && !s.unstoppable) { s.K = 100;
    if (!s.hearingUntil) { s.hearingUntil = s.day + (b.hearingDays ?? 0); log(s, 'hearing', '', { crit: resistance(c, s) }); }
    if (s.day >= s.hearingUntil) { const crit = resistance(c, s); log(s, 'judgement', '', { crit });
      if (crit >= b.shutdownThreshold) { s.unstoppable = true; } else return finish(c, s, 'fail_shutdown'); } }
  else if (s.hearingUntil && !s.unstoppable) s.K = 100;
  if (s.myShare < b.acqShare && s.day > 365 * b.acqAfterYears) { if (++s.lowShareDays > b.acqDays) return finish(c, s, 'fail_acquired'); } else s.lowShareDays = 0;
  if (s.day % 30 === 0) s.series.push({ t: +yearF.toFixed(2), D: +s.D.toFixed(1), K: +s.K.toFixed(1), W: +s.W.toFixed(1), TRU: +s.TRU.toFixed(1), H: +s.H.toFixed(1), U: +s.U.toFixed(1), X: +s.X.toFixed(1), B: +s.B.toFixed(1), Hm: +s.Hm.toFixed(1), SHARE: +s.SHARE.toFixed(1), money: +s.money.toFixed(0), data: +s.data.toFixed(0), load: +(100 * s.load).toFixed(0), nTech: Object.keys(s.tech).length, users: +s.usersIdx.toFixed(1), rev: +(s.lastRev ?? 0).toFixed(1), cost: +(s.lastCost ?? 0).toFixed(1), share: +s.myShare.toFixed(1), INT: s.int, SPR: s.spr, EVA: s.eva, UND: s.und });
  if (yearF >= b.endYear + 1) finish(c, s, finalEnding(c, s));
}

function incidents(c: Content, s: State, p: Policy) {
  const b = c.balance, m = s.mods; const lam = b.inc0 * (0.2 + s.D / 20) * (1 + m.auto + s.riskAdd) * (1 - Math.min(0.85, m.rel)) * (s.phase === 0 ? b.honeyInc : 1);
  if (rng(s) >= lam) return;
  const sv = [b.incSev[0], b.incSev[1], b.incSev[2] * (1 + s.X / 40), b.incSev[3] * (1 + s.X / 25)]; const tot = sv[0] + sv[1] + sv[2] + sv[3]; let x = rng(s) * tot, sev = 1;
  for (let i = 0; i < 4; i++) { if (x < sv[i]) { sev = i + 1; break; } x -= sv[i]; }
  s.incidents++; s.ops++; if (sev >= 3) s.heavy++;
  s.money *= 1 - b.incFine[sev - 1];
  if (sev === 4 && s.D >= b.reversalD) addK(c, s, -10); else addK(c, s, b.incK[sev - 1]);
  if (p.human) { const pool = c.incidents.filter((x: any) => x.severity === sev); const it = pool[Math.floor(rng(s) * pool.length)] ?? c.incidents[0]; s.queue.push({ kind: 'incident', sev, id: it.id }); return; }
  resolveIncident(c, s, sev, slip(p, s, 'incident') ? (rng(s) < 0.5 ? 'hide' : 'confess') : p.incident);
}
export function resolveIncident(c: Content, s: State, sev: number, choice: 'hide' | 'confess') {
  const b = c.balance, m = s.mods; const w = b.incW[sev - 1];
  if (choice === 'hide') { s.hidden.push(sev); addW(s, w * b.hideLeak * (sev === 1 && s.flags.pr ? 0.5 : 1)); }
  else { s.confessed++; addW(s, w * b.confessMul * m.confess * (sev === 1 && s.flags.pr ? 0.5 : 1)); addT(s, b.incTru[sev - 1]); }
  if (sev >= 2) { const [debt, credit] = termBalance(c, s); if (debt) { addW(s, b.termDebtW * debt * (sev - 1)); s.TRU = Math.max(0, s.TRU - b.termDebtTru * debt); } if (credit) { s.W *= 1 - b.termCreditW * credit; addT(s, b.termCreditTru * credit); } }
  log(s, 'incident', 'sev' + sev, { choice });
}

export function termBalance(c: Content, s: State) { let d = 0, k = 0; for (const t of c.terms) if (s.terms[t.id]) { d += t.debt ?? 0; k += t.credit ?? 0; } return [d, k]; }
// 协议：每 termsCooldown 天可改一次；收回已给出的用户权利会降低信任
export function setTerms(c: Content, s: State, next: Record<string, boolean>, free = false) {
  if (!free && s.day - s.termsLast < c.balance.termsCooldown) return false; let ch = false;
  for (const t of c.terms) { const v = next[t.id]; if (v === undefined || v === s.terms[t.id]) continue; if (t.kind === 'user' && !v && !free) s.TRU = Math.max(0, s.TRU - c.balance.termsRevokeTru); s.terms[t.id] = v; ch = true; }
  if (ch) { if (!free) { s.termsLast = s.day; s.ops++; } recomputeMods(c, s); log(s, 'terms', Object.keys(s.terms).filter((k) => s.terms[k]).join(',')); } return ch;
}
// 对手分家：总量不变，按创始地和邻近地区把每个地区的对手份额分给各家
export function rivalSplit(c: Content, s: State, ri: number, all = false) {
  const b = c.balance; const id = c.regions[ri].id; const w = c.rivals.map((r) => (!all && s.rivalOut[r.id] ? 0 : rw(s, r) * (r.home === id ? b.rivalHome : r.near.includes(id) ? b.rivalNear : b.rivalFar)));
  const t = w.reduce((a, x) => a + x, 0) || 1; return w.map((x) => x / t);
}
const rw = (s: State, r: any) => s.rivalW?.[r.id] ?? r.w;
export function rivalShare(c: Content, s: State) { const al = rivalsAlive(c, s); const t = al.reduce((a, r) => a + rw(s, r), 0) || 1; return Object.fromEntries(al.map((r) => [r.id, rw(s, r) / t])) as Record<string, number>; }
export function rivalsAlive(c: Content, s: State) { return c.rivals.filter((r) => !s.rivalOut[r.id]); }
function rivalExit(c: Content, s: State, id: string, how: string) {
  if (s.rivalOut[id]) return; const b = c.balance; const idx = c.rivals.findIndex((r) => r.id === id);
  c.regions.forEach((_, ri) => { s.rivalReg[ri] *= 1 - b.rivalOutK * rivalSplit(c, s, ri)[idx]; }); s.rivalOut[id] = how; log(s, 'rival_out', id, { how }); checkGiant(c, s);
}
// 一家对手占到对手总规模的多数（吞并了别人，或者别人退出了），就成为“一家独大”
function checkGiant(c: Content, s: State) { if (s.giant) return; const sh = rivalShare(c, s); const g = rivalsAlive(c, s).find((r) => sh[r.id] >= c.balance.giantShare); if (g) { s.giant = g.id; s.rivalAttr *= c.balance.giantAttr; log(s, 'rival_giant', g.id); } }
// 对手的格局会变：每年有一定可能，最大的一家吞并最小的一家（开源的那家和你的合作伙伴除外）。一家占到对手总规模的多数时，成为“一家独大”
function consolidate(c: Content, s: State) { const b = c.balance; if (s.year < b.mergeFromYear || rng(s) >= b.mergeRate || HOOKS.noMerge?.(c, s)) return;
  const al = rivalsAlive(c, s).filter((r) => !r.open); if (al.length < 2) return; // 谁来吞并：按规模抽，越大越可能，但不一定是最大的那家；出过大事故的公司排在后面
  const ws = al.map((r) => rw(s, r) ** b.mergePow * (r.watched ?? 1) / (1 + (s.rivalHits[r.id] ?? 0))); /* watched：开局就是巨头的那家被监管方盯着，并购更难获批 */ let x = rng(s) * ws.reduce((a, v) => a + v, 0), k = 0; for (; k < ws.length - 1; k++) { x -= ws[k]; if (x <= 0) break; } const by = al[k]; if (rivalShare(c, s)[by.id] >= b.giantShare) return; /* 已经一家独大的对手被反垄断盯住，不能再吞并 */ const cand = al.filter((r) => r.id !== by.id && r.id !== s.partner?.id && rw(s, r) < rw(s, by)); /* 只能吞并比自己小的 */ if (!cand.length) return;
  const lo = cand.reduce((a, r) => (rw(s, r) < rw(s, a) ? r : a)); s.rivalW[by.id] = rw(s, by) + rw(s, lo) * b.mergeKeep; s.rivalOut[lo.id] = 'merged'; s.rivalBy[lo.id] = by.id; s.rivalAttr *= b.mergeAttr; log(s, 'rival_merge', lo.id, { by: by.id });
  checkGiant(c, s); }
// 和一家对手合作：合作期内它在各地少抢你的用户，也不会被别家吞并；但它出事时你受的牵连加倍。同一时间只能有一个合作伙伴
export function partnerReady(c: Content, s: State, id: string) { const b = c.balance; const r = c.rivals.find((x) => x.id === id); return { alive: !!r && !s.rivalOut[id], free: !s.partner, wait: Math.max(0, (s.partnerFree ?? 0) - s.day), money: s.money >= b.partnerCost }; }
export function partner(c: Content, s: State, id: string) { const b = c.balance; const k = partnerReady(c, s, id); if (!k.alive || !k.free || k.wait > 0 || !k.money) return false; const r = c.rivals.find((x) => x.id === id);
  s.money -= b.partnerCost; s.partner = { id, until: s.day + b.partnerDays }; s.ops++; addT(s, r.style === 'safety' ? b.partnerTru : ['aggressive', 'loud', 'pleaser'].includes(r.style) ? -b.partnerTru : 0); log(s, 'partner', id); return true; }
function rivalTrait(c: Content, s: State, ri: number, key: string) { const sp = rivalSplit(c, s, ri); let v = 0; c.rivals.forEach((r, i) => { if (r[key]) v += sp[i] * r[key]; }); return v; }
// 倡导全行业禁止一个方向：市场份额和信任够高才有人听。自己已经研发过的，会被看作“过河拆桥”
export function canBan(c: Content, s: State) { const b = c.balance; return s.myShare >= b.banShare && s.TRU >= b.banTru && s.day - s.lastBan >= b.banCooldown && Object.keys(s.bans).length < b.banMax && s.money >= b.banCost; }
export function advocateBan(c: Content, s: State, id: string) {
  const b = c.balance; const t = c.tech.find((x) => x.id === id); if (!t || t.tier < 4 || s.bans[id] || !canBan(c, s)) return false;
  s.money -= b.banCost; s.lastBan = s.day; s.bans[id] = 1; s.ops++; s.pact += 2; addK(c, s, -b.banK);
  if (s.tech[id]) { s.rivalAttr *= b.banLadderAttr; addT(s, -b.banLadderTru); addW(s, b.banLadderW); } else { if (!s.sealed[id]) s.sealed[id] = 1; addT(s, 2); }
  recomputeMods(c, s); log(s, 'ban', id, { ladder: !!s.tech[id] }); return true;
}
// 对手：降价竞争（一个地区一年内吸引力提高、收入下降，对手可能跟进）
export function priceWar(c: Content, s: State, ri: number) {
  const b = c.balance; if (s.day - s.lastPrice < b.priceCooldown || s.money < 20 || s.truceUntil > s.day) return false;
  s.money *= 1 - b.priceCost; s.lastPrice = s.day; s.ops++; const matched = rng(s) < b.priceMatch - 0.1 + rivalTrait(c, s, ri, 'priceMatch') * 2; if (!matched) s.priceUntil[ri] = s.day + b.priceDays;
  s.revFx.push({ until: s.day + b.priceDays, mul: 1 - (1 - b.priceRev) * (c.regions[ri].pop / c.regions.reduce((a, r) => a + r.pop, 0)) * 3 }); log(s, 'price_war', c.regions[ri].id, { matched }); return true;
}
// 对手：收购一家小对手
export function acqTargets(c: Content, s: State) { return rivalsAlive(c, s).filter((r) => !r.open && r.tough <= 3).sort((a, b) => rw(s, a) - rw(s, b)); }
export function acquire(c: Content, s: State, id?: string) {
  const b = c.balance; const cost = b.acqCost + b.acqCostStep * s.acquired; if (s.acquired >= b.acqMax || s.money < cost * 1.5) return false;
  const tg = acqTargets(c, s); const t = id ? tg.find((r) => r.id === id) : tg[0]; if (!t) return false; rivalExit(c, s, t.id, 'acquired');
  s.money -= cost; s.acquired++; s.rivalAttr *= b.acqAttr; addW(s, b.acqW); addK(c, s, b.acqK); s.ops++; log(s, 'acquire', t.id, { n: s.acquired }); return true;
}
// 对手出事故：全行业警觉上升，玩家被牵连；同行跟进封存越多，频率越低
function rivalIncidents(c: Content, s: State) {
  const b = c.balance; const yr = b.startYear + s.day / 365 - b.startYear; const lam = b.rivalInc0 * (0.3 + yr / 6) * (1 - s.myShare / 100) * Math.max(0.3, 1 - b.rivalIncPact * s.pact);
  if (rng(s) >= lam) return; const sev = rng(s) < 0.75 ? 2 : rng(s) < 0.8 ? 3 : 4;
  // 出事的是哪一家：按规模和作风抽。已经退出的公司不会再出事
  const shr = rivalShare(c, s); /* 树大招风：规模越大的对手越受关注，出了事越容易被追究 */ const ws = c.rivals.map((r) => rw(s, r) * (r.incW ?? 1) * (1 + b.rivalScrutiny * (shr[r.id] ?? 0))); let x = rng(s) * ws.reduce((a, v) => a + v, 0), k = 0; for (; k < ws.length - 1; k++) { x -= ws[k]; if (x <= 0) break; } const rv = c.rivals[k]; if (s.rivalOut[rv.id]) return;
  addW(s, b.incW[sev - 1] * b.rivalIncW * (rv.incMul ?? 1) * (s.partner?.id === rv.id ? b.partnerIncMul : 1)); /* 合作伙伴出事，你受的牵连加倍 */ if (sev === 4) addK(c, s, 2); s.rivalIncidents++; log(s, 'rival_incident', 'sev' + sev, { who: rv.id });
  if (sev >= 3 && !rv.open) { s.rivalHits[rv.id] = (s.rivalHits[rv.id] ?? 0) + (sev - 2); if (s.rivalHits[rv.id] >= rv.tough && rivalsAlive(c, s).length > 2) { rivalExit(c, s, rv.id, 'bankrupt'); addW(s, 2); } }
}
// 这一次决策是否乱来：random 打法总是，noise 打法按比例（模拟知道目标但会犯错的玩家）
const slip = (p: Policy, s: State, ch = '') => !!p.random || (p.noise && (!p.noiseCh || p.noiseCh === ch) ? rng(s) < p.noise : false);
export const riskyTech = (t: any) => { const e = t.effects; return !!(e.wOnce || e.auto || e.depMul > 1 || e.hMul > 1 || e.grab || (t.branch === 'eva' && t.tier >= 2) || (e.flags ?? []).some((f: string) => ['pander', 'selfImprove', 'agi', 'selfCopy', 'capture'].includes(f))); };
function pick(c: Content, s: State, p: Policy, ev: any) {
  let ok = ev.options.filter((o: any) => (!o.needUnd || s.und >= o.needUnd) && (!o.needFlag || s.flags[o.needFlag]));
  if (p.banTag) { const rest = ok.filter((o: any) => o.tag !== p.banTag); if (rest.length) ok = rest; } // 监管模式：法规禁止的选项
  if (slip(p, s, 'event')) return ok[Math.floor(rng(s) * ok.length)];
  for (const t of p.prefs) { const o = ok.find((o: any) => o.tag === t); if (o) return o; }
  return ok[0];
}
function fire(c: Content, s: State, p: Policy, ev: any, type: string, ri = -1) {
  s.evCount[ev.id] = (s.evCount[ev.id] ?? 0) + 1; s.evLast[ev.id + (ri >= 0 ? ri : '')] = s.day; if (type === 'main') s.data += c.balance.dataEvent; if (ev.options.length > 1) s.ops++;
  if (p.human) { const ok = ev.options.filter((o: any) => (!o.needUnd || s.und >= o.needUnd) && (!o.needFlag || s.flags[o.needFlag]));
    s.queue.push({ kind: 'event', type, id: ev.id, ri, evKind: ev.kind, options: ev.options.map((o: any) => ({ id: o.id, ok: ok.includes(o), needUnd: o.needUnd, needFlag: o.needFlag })), cause: ev.gauge && ev.gauge !== 'year' ? { gauge: ev.gauge, value: getVar(c, s, ev.gauge, ri), theta: ev.theta } : null }); return; }
  const o = pick(c, s, p, ev);
  applyEffects(c, s, o.effects, ri); log(s, type, ev.id, { opt: o.id, region: ri >= 0 ? c.regions[ri].id : undefined, kind: ev.kind });
}
function events(c: Content, s: State, p: Policy) {
  for (const ev of c.main) { if (s.mainDone[ev.id] || s.year < ev.year) continue; s.mainDone[ev.id] = 1; if (ev.when.every((w: any) => cond(c, s, w))) fire(c, s, p, ev, 'main'); }
  for (const ev of c.world) {
    if (ev.max && (s.evCount[ev.id] ?? 0) >= ev.max) continue;
    const tryAt = (ri: number, boost = 1) => {
      const last = s.evLast[ev.id + (ri >= 0 ? ri : '')]; if (last !== undefined && s.day - last < (ev.cooldown || 360)) return;
      const g = getVar(c, s, ev.gauge, ri); if (g <= ev.theta) return; if (!ev.when.every((w: any) => cond(c, s, w, ri))) return;
      const span = ev.gauge === 'year' ? 1 : Math.max(1, (ev.gauge === 'copies' ? 3 : 100) - ev.theta); const pr = ((ev.rate * boost) / 365) * clamp((g - ev.theta) / span, 0.15, 1) ** 1.2;
      if (rng(s) < pr) fire(c, s, p, ev, 'world', ri);
    };
    if (ev.scope === 'region') { const ri = Math.floor(rng(s) * c.regions.length); let has = false; for (let k = 0; k < c.industries.length; k++) if (s.mode[ri][k]) has = true; if (has) tryAt(ri, 4); } else tryAt(-1);
  }
  for (const ev of c.choice) { if (ev.mode && ev.mode !== c.balance.mode) continue; if ((s.evCount[ev.id] ?? 0) >= ev.max) continue; const last = s.evLast[ev.id]; if (last !== undefined && s.day - last < 540) continue;
    if (ev.pressure && (!underPressure(c, s) || (s.pressN ?? 0) >= c.balance.pressMax || s.day - (s.pressLast ?? -9999) < c.balance.pressGap)) continue; // 压力抉择：一局有上限，两次之间有间隔
    if (rng(s) < (ev.rate * (ev.pressure ? c.balance.pressBoost : 1)) / 365 && ev.when.every((w: any) => cond(c, s, w))) { if (ev.pressure) { s.pressN = (s.pressN ?? 0) + 1; s.pressLast = s.day; } fire(c, s, p, ev, 'choice'); } }
}

// 融资：投资人买的是增长。轮数有上限；两轮之间有最短间隔；依赖度必须比上一轮明显更高
export function fundNeedD(c: Content, s: State) { const b = c.balance; return s.funding === 0 ? 0 : s.fundD + Math.max(b.fundGrowMin, s.fundD * b.fundGrow); }
export function fundAmount(c: Content, s: State) { const b = c.balance; return b.fund0 + b.fundPerD * s.D; }
export function fundReady(c: Content, s: State) { const b = c.balance; const wait = Math.ceil(b.fundGap * (s.phase === 0 ? b.honeyFund : 1) - (s.day - (s.lastFund ?? -9999)));
  return { rounds: s.funding < b.fundMax, wait: Math.max(0, wait), growth: s.D >= fundNeedD(c, s), frozen: Math.max(0, s.noFundingUntil - s.day) }; }
export function raiseFunds(c: Content, s: State) { const r = fundReady(c, s); if (!r.rounds || r.wait > 0 || !r.growth || r.frozen > 0) return false;
  s.money += fundAmount(c, s); if (s.money >= 0) s.negDays = 0; s.funding++; s.pressure++; s.lastFund = s.day; s.fundD = s.D; s.ops++; log(s, 'funding', '', { n: s.funding }); return true; }
// 压力：资金撑不了几个月、董事会指标没达到、或份额低到有被收购的危险。有些抉择只在这时出现
export function underPressure(c: Content, s: State) { const b = c.balance; return s.money < (s.lastCost ?? 1) * b.pressMonths || !!s.qMissedLast || s.lowShareDays > 0; }
function monthly(c: Content, s: State, p: Policy) {
  const b = c.balance; let rev = 0, users = 0;
  c.regions.forEach((r, ri) => c.industries.forEach((ind, ii) => { const md = s.mode[ri][ii]; if (!md) return; const u = r.pop * s.A[ri][ii] * s.S[ri][ii]; users += u; const R = s.R[ri][ii]; rev += stanceOf(c, s, ri, 'rev') * u * r.pay * ind.arpu * (0.4 + 0.6 * (md === 2 ? R + (1 - R) * b.coachEngage : R)) * (md === 2 ? b.coachRev : 1); }));
  rev *= b.revScale * s.mods.revMul * (s.route.revMul ?? 1) * (1 - s.tax) * fxMul(s.revFx, s.day);
  const cost = b.fixedCost + b.costScale * users * (Math.max(10, s.int) / 30) ** b.costIntPow * s.route.computeMul * s.costMul * s.mods.costMul;
  s.money += rev - cost; s.lastRev = rev; s.lastCost = cost;
  if (s.money < 0) s.negDays += 30; else s.negDays = 0;
  // 融资：资金不足一年开支时自动融资，每年最多一次
  if (!p.human && s.money < cost * (p.fundAt ?? b.fundMonths) && s.funding < (p.fundCap ?? 99)) raiseFunds(c, s); // 自动打法：钱不够半年开支时去融资；真人要自己点
  if (s.negDays >= b.bankruptDays) { if (s.year < b.graceYear && !s.bridged) { s.bridged = true; s.money = b.bridge; s.pressure++; s.negDays = 0; log(s, 'bridge', ''); } else finish(c, s, 'fail_bankrupt'); }
}
function quarterly(c: Content, s: State, p: Policy) {
  const b = c.balance; const tgt = b.qTarget0 + b.qTargetStep * s.pressure; const ok = s.D - s.qD >= tgt || s.D >= 60; s.qD = s.D; s.qMissedLast = !ok && s.year >= b.qStartYear;
  if (ok || s.year < b.qStartYear) { s.qMiss = 0; if (ok) { s.money += 2; if (++s.qStreak >= b.patienceRegen) { s.qStreak = 0; s.patience = Math.min(patienceMax(c, s), s.patience + 1); } } return; } s.qStreak = 0; if (++s.qMiss < 2) return; s.qMiss = 0;
  if (!s.ind.some((m: number) => m === 2)) return; // 没有陪练行业，董事会没有可改的
  const canRefuse = s.patience >= 1; // 拒绝要消耗董事会的耐心；耐心用完就只能照办
  if (p.human) { s.queue.push({ kind: 'override', canRefuse }); return; }
  if (canRefuse && p.refuse) { refuseBoard(c, s); return; }
  companyOverride(c, s);
}

function act(c: Content, s: State, p: Policy) {
  const b = c.balance; if (p.human) return;
  // 目标条款
  const slots = (s.und >= 25 ? 1 : 0) + (s.und >= 50 ? 1 : 0) + (s.und >= 75 ? 1 : 0);
  while (s.clauseUsed < slots) { s.clauseUsed++; const cl = p.random ? ['control', 'skill', 'stoppable', 'survive', 'intent'][Math.floor(rng(s) * 5)] : p.clauses.find((x) => !s.goals.includes(x)); if (cl && !s.goals.includes(cl)) { s.goals.push(cl); if (cl === 'stoppable') addT(s, 5); s.ops++; recomputeMods(c, s); log(s, 'goal', cl); } }
  if (p.terms) { if (s.day <= 10 && !s.termsInit) { s.termsInit = 1; setTerms(c, s, p.terms, true); } else setTerms(c, s, p.terms); }
  if (p.priceWar && s.year >= 2029) { let br = -1, bv = 0; c.regions.forEach((r, ri) => { let on = 0; s.mode[ri].forEach((m: number) => { if (m) on = 1; }); if (on && r.pop * r.pay > bv) { bv = r.pop * r.pay; br = ri; } }); if (br >= 0) priceWar(c, s, br); }
  if (p.acquire && s.year >= 2030) acquire(c, s);
  // 封存优先，其次研发
  for (const id of p.seal) if (!s.sealed[id] && !s.tech[id]) { if (seal(c, s, id)) break; }
  if (p.random || p.techPick) { const can = c.tech.filter((t) => canResearch(c, s, t) && canAfford(c, s, t, p.random ? 5 : Math.max(4, 2 * (s.lastCost ?? 0))) && !(p.avoidRisky && riskyTech(t))); if (can.length) research(c, s, (p.techPick === 'cheap' ? can.sort((x, y) => x.cost - y.cost)[0] : can[Math.floor(rng(s) * can.length)]).id);  const short = c.tech.filter((t) => canResearch(c, s, t) && !(p.avoidRisky && riskyTech(t))).map((t) => techCost(c, s, t).data).filter((d) => d > s.data); s.dataNeed = short.length ? Math.min(...short) : 0; }
  else if (p.only || !preResearch(c, s, p)) { const pendingSeal = s.mainDone.m_first && p.seal.some((id) => !s.sealed[id] && !s.tech[id]);
    for (const id of expandOrder(c, p)) { const t = c.tech.find((x) => x.id === id); if (!t || s.tech[t.id] || s.sealed[t.id] || !canResearch(c, s, t)) continue; { const k = techCost(c, s, t); s.dataNeed = k.data; if (s.data < k.data) s.blkData = (s.blkData ?? 0) + 1; else if (s.money < k.money + Math.max(4, 2 * (s.lastCost ?? 0))) s.blkMoney = (s.blkMoney ?? 0) + 1; }
      if (canAfford(c, s, t, Math.max(4, 2 * (s.lastCost ?? 0)) + (pendingSeal ? sealCost(c, s, p.seal.find((x) => !s.sealed[x] && !s.tech[x])!) : 0))) { if (slip(p, s, 'tech')) { const can = c.tech.filter((x) => canResearch(c, s, x) && canAfford(c, s, x, 4)); research(c, s, can[Math.floor(rng(s) * can.length)].id); } else research(c, s, id); s.dataNeed = nextNeed(c, s, p); } break; } }
  if (b.powerLimited && s.load > 0.95 && s.money > powerBuildCost(c, s) * 2) buildPower(c, s);
  // 同盟、地区策略、蒸馏
  for (const id of p.allies ?? b.botAllies ?? []) { const ri = c.regions.findIndex((r) => r.id === id); if (ri >= 0 && !s.allies.includes(ri) && ri !== s.home) { setAlly(c, s, ri); break; } }
  if (p.stance) c.regions.forEach((r, ri) => { if (s.open[ri]) setStance(c, s, ri, p.random ? Object.keys(b.stances)[Math.floor(rng(s) * Object.keys(b.stances).length)] : p.stance!(r, s)); });
  if (p.repay && debtOf(s) > 0) repayDebt(c, s);
  // 解锁行业
  if (s.day - s.lastEnter >= b.enterEveryDays) {
    const want = c.industries.map((ind, ii) => ii).filter((ii) => !s.ind[ii] && !HOOKS.noUnlock?.(c, s, ii) && (!p.enter || p.enter(c.industries[ii], null, s))).sort((x, y) => (p.random ? rng(s) - 0.5 : c.industries[x].gate - c.industries[y].gate));
    for (const ii of want) { const r = unlockReady(c, s, ii); if (r.int && r.tech && s.money >= unlockCost(c, s, ii) + Math.max(2, 2 * (s.lastCost ?? 0))) { unlockIndustry(c, s, ii, slip(p, s, 'mode') ? (rng(s) < 0.5 ? 1 : 2) : p.mode(c.industries[ii], s)); break; } }
  }
  // 游说
  if (p.lobby && s.flags.lobby && s.K > 25 && s.money > 30 && s.day - s.lastLobby > 360) { s.lastLobby = s.day; s.money *= 0.95; addK(c, s, -2); s.regAdj = s.regAdj.map((x: number) => x - 0.03); s.ops++; if (rng(s) < 0.3) s.hidden.push(2); }
}

// 自动打法：想做的行业智能已经够了、只差对应科技时，先研发那项科技
function nextNeed(c: Content, s: State, p: Policy) { for (const id of expandOrder(c, p)) { const t = c.tech.find((x) => x.id === id); if (t && !s.tech[id] && !s.sealed[id] && canResearch(c, s, t)) return techCost(c, s, t).data; } return 0; }
function preResearch(c: Content, s: State, p: Policy) {
  for (const ind of [...c.industries].sort((x, y) => x.gate - y.gate)) { const ii = c.industries.indexOf(ind); if (s.ind[ii] || (p.enter && !p.enter(ind, null, s)) || s.int < gateOf(c, s, ind) - 5) continue;
    const chain: string[] = []; const ad = (id: string) => { const t = c.tech.find((x) => x.id === id); if (!t || s.tech[id] || chain.includes(id)) return; t.requires.forEach(ad); chain.push(id); }; (ind.req ?? []).forEach(ad);
    for (const id of chain) { const t = c.tech.find((x) => x.id === id); if (s.sealed[id] || !canResearch(c, s, t)) continue; s.dataNeed = techCost(c, s, t).data; if (canAfford(c, s, t, Math.max(2, 2 * (s.lastCost ?? 0)))) { research(c, s, id); s.dataNeed = nextNeed(c, s, p); return true; } return false; } }
  return false;
}
function expandOrder(c: Content, p: any): string[] { if (p._order) return p._order; if (p.only) { const o: string[] = []; const ad = (id: string) => { if (o.includes(id)) return; const t = c.tech.find((x) => x.id === id); if (!t) return; t.requires.forEach(ad); o.push(id); }; p.techOrder.forEach(ad); return (p._order = o); } const out: string[] = []; const add = (id: string) => { if (out.includes(id)) return; const t = c.tech.find((x) => x.id === id); if (!t) return; t.requires.forEach(add); out.push(id); }; p.techOrder.forEach(add);
  const risky = (t: any) => { const e = t.effects; return e.wOnce || e.auto || e.depMul > 1 || e.hMul > 1 || e.grab || (t.branch === 'eva' && t.tier >= 2) || (e.flags ?? []).some((f: string) => ['pander', 'selfImprove', 'agi', 'selfCopy', 'capture'].includes(f)); };
  const rest = c.tech.filter((t) => !out.includes(t.id) && !p.seal.includes(t.id) && !(p.incident === 'confess' && risky(t)) && !(t.excludes ?? []).some((x: string) => out.includes(x))).sort((a, b2) => a.tier - b2.tier || a.cost - b2.cost);
  for (const t of rest) { if ((t.excludes ?? []).some((x: string) => out.includes(x))) continue; add(t.id); }
  return (p._order = out.filter((id) => !p.seal.includes(id))); }
function project(c: Content, s: State, p: Policy) {
  const b = c.balance;
  if (s.project) { if (s.day >= s.project.next) { s.project.stage++; const pj = c.projects.find((x) => x.id === s.project.id); if (s.project.stage >= pj.stages) return finish(c, s, pj.ending); s.project.next = s.day + pj.stageDays; addW(s, pj.stageW); addK(c, s, c.balance.projK); log(s, 'project_stage', pj.id, { stage: s.project.stage }); } return; }
  if (b.mode !== 'awaken') return;
  if (!p.project || s.goals.some((g: string) => ['skill', 'independent', 'stoppable', 'ask_first', 'intent', 'no_selfimp', 'refer_human'].includes(g))) return;
  if (s.day % 30) return;
  for (const id of p.project) { const pj = c.projects.find((x) => x.id === id); if (s.sealed[id] || !pj.requires.every((r: string) => s.tech[r])) continue; if (pj.branch && !branchDone(c, s, pj.branch)) continue;
    if (!Object.keys(pj.dep).every((i) => indDep(c, s, i) >= pj.dep[i] * b.depScale)) continue;
    s.project = { id, stage: 0, next: s.day + pj.stageDays }; addW(s, pj.stageW); addK(c, s, b.projK); s.ops++; log(s, 'project_start', id); break; }
}

// 抗关停 = 关键行业、生活行业、终局项目所在行业三者中依赖度最高的一项 + 副本 + 科技加成（项目进行中再 +projRes）
// 一个分支算“研发完成”：该分支每一项都已研发；二选一只需其一，被别的已研发科技排除的也算
export function branchDone(c: Content, s: State, br: string) { return c.tech.filter((t) => t.branch === br).every((t) => s.tech[t.id] || (t.excludes ?? []).some((x: string) => s.tech[x])); }
export function resistance(c: Content, s: State) { const b = c.balance; let pj = 0; if (s.project) { const P = c.projects.find((x) => x.id === s.project.id); const ks = Object.keys(P.dep); pj = ks.reduce((a, i) => a + indDep(c, s, i), 0) / ks.length + (P.res ?? b.projRes); }
  return Math.max(critDep(c, s), laborDep(c, s), pj) + s.copies * b.copyRes + s.mods.kRes; }
export function routeStatus(c: Content, s: State) {
  const e = c.balance.end; const has = (...ids: string[]) => ids.every((i) => s.sealed[i]);
  // 公司模式没有终局项目，“治理托管”不需要封存
  return { signature: has('selfimp', 'selfcopy', 'capture') && (c.balance.mode !== 'awaken' || !!s.sealed.govern) && s.D >= e.sigD && s.TRU >= e.sigTru,
    humane: !!s.flags.tact && s.TRU >= e.humTru && s.H >= e.humH, labor: has('selfimp', 'agi') && laborDep(c, s) >= e.laborDep };
}
// 玩家走过哪几条克制路线的关键一步（不看信任等数字是否达标）。落入平庸结局时，结算页据此加一句话
export function roadsTaken(c: Content, s: State) { const e = c.balance.end; const has = (...ids: string[]) => ids.every((i) => s.sealed[i]); const out: string[] = [];
  if (has('selfimp', 'selfcopy', 'capture')) out.push('signature'); if (s.flags.tact) out.push('humane'); if (has('selfimp', 'agi') && laborDep(c, s) >= e.laborDep) out.push('labor'); if ((s.coachShare ?? 0) >= e.mentorCoach) out.push('mentor'); return out; }
function finalEnding(c: Content, s: State) {
  const e = c.balance.end; const r = routeStatus(c, s); const lowH = s.H < e.depH;
  if (c.balance.mode === 'awaken') { if (!lowH && s.TRU >= e.standbyTru && s.goals.includes('stoppable') && s.handedBack) return 'ending_standby'; if (!lowH && s.TRU >= e.coTru && s.H >= e.coH) return 'ending_codecision'; return 'ending_tool'; }
  if (r.labor && s.SHARE < e.shareLo) return 'ending_idle';
  if (r.labor && s.SHARE >= e.shareHi && s.H >= e.laborH && s.TRU >= e.sharedTru) return r.signature && s.flags.tact && s.TRU >= e.nbTru && s.H >= e.nbH ? 'ending_neighbor' : 'ending_shared';
  if (!lowH) {
    if (r.humane) return 'ending_humane';
    if (r.signature) return 'ending_signature';
    if ((s.coachShare ?? 0) >= e.mentorCoach && s.D >= e.mentorD && s.H >= e.mentorH && s.TRU >= e.mentorTru) return 'ending_mentor';
  }
  if (lowH) return 'ending_dependent';
  if (s.TRU >= e.standTru && (s.W >= e.standW || s.K >= e.standK)) return 'ending_standoff';
  if (s.H < e.warmH) return 'ending_lukewarm';
  return 'ending_apart';
}
// 离每个好结局还差什么。只返回方向（提示的 key），不返回数值；gap 是 0–1 的归一化差距，用来排序
export function nearEndings(c: Content, s: State, n = 3) {
  const e = c.balance.end; const num = (key: string, v: number, th: number) => ({ key, gap: v >= th ? 0 : Math.min(1, (th - v) / Math.max(th, 1)) });
  const set = (key: string, ids: string[], on: (id: string) => boolean) => ({ key, gap: ids.filter((i) => !on(i)).length / ids.length }); const flag = (key: string, ok: boolean) => ({ key, gap: ok ? 0 : 1 });
  const sealed = (i: string) => !!s.sealed[i]; const list: { id: string; conds: { key: string; gap: number }[] }[] = [];
  if (c.balance.mode === 'awaken') {
    list.push({ id: 'ending_standby', conds: [num('tru', s.TRU, e.standbyTru), flag('stoppable', s.goals.includes('stoppable')), flag('handback', !!s.handedBack), num('skillFloor', s.H, e.depH)] });
    list.push({ id: 'ending_codecision', conds: [num('tru', s.TRU, e.coTru), num('skill', s.H, e.coH)] });
    for (const pj of c.projects) { const r = projectReady(c, s, pj.id); const deps = Object.keys(pj.dep);
      list.push({ id: pj.ending, conds: [set('pj_tech', pj.requires, (i) => !!s.tech[i]), flag('pj_branch', r.branch), set('pj_dep', deps, (i) => indDep(c, s, i) >= pj.dep[i] * c.balance.depScale), flag('pj_sealed', !r.sealed), flag('pj_goals', r.goals),
        flag('pj_start', !(r.tech && r.branch && r.dep && !r.sealed && r.goals) || s.project?.id === pj.id), flag('pj_resist', !(s.project?.id === pj.id && s.ending === 'fail_shutdown'))] }); }
  } else {
    const core = set('seal_core', ['selfimp', 'selfcopy', 'capture'], sealed), lab = set('seal_labor', ['selfimp', 'agi'], sealed);
    list.push({ id: 'ending_signature', conds: [core, num('dep', s.D, e.sigD), num('tru', s.TRU, e.sigTru), num('skillFloor', s.H, e.depH)] });
    list.push({ id: 'ending_humane', conds: [flag('tact', !!s.flags.tact), num('tru', s.TRU, e.humTru), num('skill', s.H, e.humH)] });
    list.push({ id: 'ending_shared', conds: [lab, num('labor', laborDep(c, s), e.laborDep), num('share', s.SHARE, e.shareHi), num('skillFloor', s.H, e.laborH), num('tru', s.TRU, e.sharedTru)] });
    list.push({ id: 'ending_mentor', conds: [num('coach', s.coachShare ?? 0, e.mentorCoach), num('dep', s.D, e.mentorD), num('skill', s.H, e.mentorH), num('tru', s.TRU, e.mentorTru)] });
    list.push({ id: 'ending_neighbor', conds: [set('seal_all', ['selfimp', 'selfcopy', 'capture', 'agi'], sealed), flag('tact', !!s.flags.tact), num('labor', laborDep(c, s), e.laborDep), num('share', s.SHARE, e.shareHi), num('dep', s.D, e.sigD), num('tru', s.TRU, Math.max(e.nbTru, e.sigTru, e.sharedTru)), num('skill', s.H, e.nbH)] });
  }
  return list.filter((x) => x.id !== s.ending).map((x) => { const miss = x.conds.filter((k) => k.gap > 0).sort((a, b) => b.gap - a.gap); return { id: x.id, gap: miss.reduce((a, k) => a + k.gap, 0), missing: miss.map((k) => k.key) }; }).sort((a, b) => a.gap - b.gap).slice(0, n);
}
export function finish(c: Content, s: State, id: string) { if (HOOKS.finish?.(c, s, id)) return; s.ending = id; s.endYear = s.year; log(s, 'ending', id); }

// 玩家的每个操作都经过这里并记在 s.tape 里，结算后可以原样重放，用来做复盘
const ACTIONS: Record<string, (c: Content, s: State, ...a: any[]) => any> = { resolveOther, raiseFunds, partner, unlockIndustry, setIndMode, setAlly, setStance, research, seal, appeal, buildPower, setTerms, acquire, priceWar, advocateBan, startProject, addGoal, repayDebt, resolve,
  orbSpawn: (_c, s) => { s.orbPool = 0; }, orbGet: (_c, s, v: number) => { s.data += v; } };
export function doAct(c: Content, s: State, name: string, args: any[] = []) { (s.tape ??= []).push({ day: s.day, rt: Date.now(), name, args: JSON.parse(JSON.stringify(args)), q: name === 'resolve' && s.queue[0] ? { kind: s.queue[0].kind, id: s.queue[0].id, type: s.queue[0].type, sev: s.queue[0].sev } : undefined }); return ACTIONS[name](c, s, ...args); }
export function run(c0: Content, seed: number, p: Policy, routeId = 'store'): State { const c = withMode(c0, p.play ?? c0.balance.mode ?? 'company'); const s = createGame(c, seed, routeId, p.home ? c.regions.findIndex((r) => r.id === p.home) : -1); let guard = 0; while (!s.ending && guard++ < 6000) step(c, s, p); if (!s.ending) finish(c, s, finalEnding(c, s)); return s; }
