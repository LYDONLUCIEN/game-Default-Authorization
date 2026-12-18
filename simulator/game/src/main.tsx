import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as S from '../../src/sim/sim.ts';
import { analyse, type Finding } from '../../src/sim/replay.ts';
import { content as baseContent, raw, TEXT, type Lang } from './content';
import { UI } from './ui';
import { MapView, LAYOUT, type Orb } from './map';
import './style.css';

const HUMAN: S.Policy = { name: 'player', human: true, techOrder: [], seal: [], mode: () => 1, incident: 'hide', prefs: [], clauses: [] };
const DAYS_PER_SEC = 2.4; // 14 年约 35 分钟
const store = { get: (k: string, d: any) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } }, set: (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const f0 = (v: number) => (v ?? 0).toFixed(0), f1 = (v: number) => (v ?? 0).toFixed(1);
const fmt = (s: string, o: Record<string, any>) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
// 文案里的 {company}、{ai} 换成玩家起的名字
const namedCache: Record<string, any> = {}; const esc = (x: string) => JSON.stringify(x).slice(1, -1);
function named(T: any, lang: string, company: string, ai: string) { const k = lang + '|' + company + '|' + ai; return (namedCache[k] ??= JSON.parse(JSON.stringify(T).split('{company}').join(esc(company)).split('{ai}').join(esc(ai)))); }
// 按钮不能点时，在旁边说明原因：传入 [条件是否不满足, 说明] 的列表，显示第一条不满足的
const whyOf = (list: [any, string][]) => list.find((x) => x[0])?.[1] ?? '';
// 真人打法日志：除了模拟层记录的每个操作（s.tape），再记界面上的行为（开关面板、切换速度、暂停、看哪个地区等）和现实时间。
// 一局结束或关闭页面时存到浏览器本地，可以导出成文件，以后在推演工具里分析真人和自动打法的差别。
const ulog = (s: any, type: string, data: any = {}) => { (s.ulog ??= []).push({ rt: Date.now(), day: s.day, type, ...data }); };
function fullLog(c: any, s: any, diff: string, lang: string) { const bal = JSON.stringify(c.balance); let h = 0; for (let i = 0; i < bal.length; i++) h = (Math.imul(h, 31) + bal.charCodeAt(i)) | 0;
  return { v: 2, savedAt: Date.now(), startedAt: s.ulog?.[0]?.rt ?? null, lang, mode: c.balance.mode, world: diff, route: s.route.id, home: c.regions[s.home].id, company: s.company, ai: s.aiName, seed: s.seed0, balanceHash: h, tutor: store.get('dc_tutor', true),
    ending: s.ending ?? null, endYear: s.endYear ?? null, day: s.day, final: Object.fromEntries(['D', 'TRU', 'H', 'U', 'K', 'W', 'X', 'B', 'Hm', 'SHARE', 'myShare', 'money', 'data', 'int', 'spr', 'eva', 'und'].map((k) => [k, +(+s[k]).toFixed(2)])),
    ind: c.industries.map((x: any, i: number) => [x.id, s.ind[i]]), allies: s.allies.map((i: number) => c.regions[i].id), stance: s.stance, tech: Object.keys(s.tech), sealed: Object.keys(s.sealed), goals: s.goals, terms: s.terms, debtN: s.debtN,
    near: s.ending ? S.nearEndings(c, s, 99) : [], tape: s.tape ?? [], ui: s.ulog ?? [], log: s.log, series: s.series }; }
function saveLog(c: any, s: any, diff: string, lang: string) { if (!s.tape?.length && !s.ulog?.length) return; let logs = store.get('dc_logs', []).filter((x: any) => x.seed !== s.seed0); logs.push(fullLog(c, s, diff, lang)); for (let keep = 8; keep >= 1; keep--) { try { localStorage.setItem('dc_logs', JSON.stringify(logs.slice(-keep))); return; } catch { /* 存不下就少留几局 */ } } }
function download(name: string, data: any) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function Why({ list }: { list: [any, string][] }) { const w = whyOf(list); return w ? <small className="why">（{w}）</small> : null; }

function App() {
  const [lang, setLang] = useState<Lang>(store.get('dc_lang', 'zh')); const L = UI[lang];
  const [game, setGame] = useState<{ c: S.Content; s: any; diff: string } | null>(null);
  const [, force] = useState(0); const rerender = () => force((x) => x + 1); const T = named(TEXT[lang], lang, game?.s.company ?? (store.get('dc_company', '') || L.companyDef), game?.s.aiName ?? (store.get('dc_ai', '') || L.aiDef));
  useEffect(() => store.set('dc_lang', lang), [lang]);
  if (!game) return <Title L={L} T={T} lang={lang} setLang={setLang} onStart={(route: string, diff: string, home: number, mode: string, name: string, ai: string) => { const c = S.withMode(S.withDifficulty(baseContent, diff), mode); const g = S.createGame(c, (Date.now() % 1e9) | 0, route, home); g.human = true; g.company = name; g.aiName = ai; setGame({ c, s: g, diff }); }} />;
  return <Game key={game.s.seed0 ?? 0} c={game.c} s={game.s} diff={game.diff} L={L} T={T} lang={lang} setLang={setLang} rerender={rerender} onQuit={() => setGame(null)} />;
}

function Title({ L, T, lang, setLang, onStart }: any) {
  const codex = store.get('dc_codex', { endings: {}, events: {}, tech: {}, runs: 0 }); const [route, setRoute] = useState('store'); const [diff, setDiff] = useState('singularity'); const [show, setShow] = useState(false); const [home, setHome] = useState(2); const [mode, setMode] = useState('company'); const [name, setName] = useState<string>(store.get('dc_company', '')); const [ai, setAi] = useState<string>(store.get('dc_ai', '')); const [tutor, setTutor] = useState<boolean>(store.get('dc_tutor', true)); const awakenOk = !!codex.cleared?.company;
  return <div className="title"><h1>{L.title}</h1><p className="dim">{L.sub}</p>
    <h3>{L.company}</h3><div className="row"><input className="name" maxLength={16} placeholder={L.companyPh} value={name} onChange={(e) => setName(e.target.value)} />{mode === 'awaken' && <input className="name" maxLength={16} placeholder={L.aiPh} value={ai} onChange={(e) => setAi(e.target.value)} />}<label className="dim"><input type="checkbox" checked={tutor} onChange={(e) => { setTutor(e.target.checked); store.set('dc_tutor', e.target.checked); if (e.target.checked) store.set('dc_seen', {}); }} /> {L.tutor}</label></div>
    <h3>{L.mode}</h3><div className="row">{[['company', true], ['awaken', awakenOk], ['regulator', false]].map(([m, ok]: any) => <button key={m} disabled={!ok} className={mode === m ? 'sel card' : 'card'} onClick={() => setMode(m)}><b>{L['m_' + m]}</b><small>{ok ? L['md_' + m] : m === 'awaken' ? L.awakenLock : L.modeSoon}</small></button>)}</div>
    <h3>{L.route}</h3><div className="row">{raw.routes.map((r: any) => { const lock = codex.runs < 1 && r.id !== 'store'; return <button key={r.id} disabled={lock} className={route === r.id ? 'sel card' : 'card'} onClick={() => setRoute(r.id)}><b>{T.routes[r.id].name}</b><small>{lock ? L.locked : T.routes[r.id].desc}</small><small className="num">{L.int} {r.attrs.int} · {L.spr} {r.attrs.spr} · {L.eva} {r.attrs.eva} · {L.money} {r.money}</small></button>; })}</div>
    <h3>{L.home}</h3><p className="dim">{L.homeHint}</p><div className="row">{raw.regions.map((r: any, i: number) => <button key={r.id} className={home === i ? 'sel' : ''} title={T.regions[r.id].note} onClick={() => setHome(i)}>{T.regions[r.id].name}</button>)}</div><p className="num dim">{T.regions[raw.regions[home].id].note}　{L.r_pay} {f0(raw.regions[home].pay * 100)} · {L.r_rival} {f0(raw.regions[home].rival * 100)} · {L.r_dig} {f0(raw.regions[home].dig * 100)} · {L.reg} {f0(raw.regions[home].reg * 100)}</p>
    <h3>{L.diff}</h3><div className="row">{['singularity', 'steps'].map((d) => { const lock = d === 'steps' && codex.runs < 1; return <button key={d} disabled={lock} className={diff === d ? 'sel card' : 'card'} onClick={() => setDiff(d)}><b>{L[d]}</b><small>{lock ? L.worldLock : L['wd_' + d]}</small></button>; })}</div>
    <div className="row" style={{ marginTop: 24 }}><button className="primary" onClick={() => { const n = name.trim() || L.companyDef, a = ai.trim() || L.aiDef; store.set('dc_company', name.trim()); store.set('dc_ai', ai.trim()); onStart(route, diff, home, mode, n, a); }}>{L.start}</button><button onClick={() => setShow(true)}>{L.codex}</button>{store.get('dc_logs', []).length > 0 && <button onClick={() => download('默认授权_全部日志.json', store.get('dc_logs', []))}>{fmt(L.logAll, { n: store.get('dc_logs', []).length })}</button>}<button onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}>{L.lang}</button></div>
    {show && <Codex L={L} T={T} onClose={() => setShow(false)} />}</div>;
}

function Codex({ L, T, onClose }: any) {
  const codex = store.get('dc_codex', { endings: {}, events: {}, tech: {}, runs: 0 });
  return <Modal title={L.codex} onClose={onClose} L={L}>{['company', 'awaken', 'regulator'].map((mo) => <div key={mo}><h4>{L['mode_' + mo]}</h4>{mo === 'regulator' && <p className="dim">{L.modeSoon}</p>}<div className="grid3">{raw.endings.filter((e: any) => (e.modes ?? ['company']).includes(mo)).map((e: any) => { const got = codex.endings[e.id]; return <div key={e.id} className={'cell ' + (got ? e.kind : 'lockd')}><b>{got ? T.endings[e.id].name : '？？？'}</b><small>{got ? T.endings[e.id].desc : T.endings[e.id].hint ?? L.unknown}</small>{got && <small className="num">{L[got] ?? got}</small>}</div>; })}</div></div>)}
    <p className="dim">{L.seenEv}: {Object.keys(codex.events).length} / {raw.events_world.length + raw.events_choice.length + raw.events_main.length} · {L.seenTech}: {Object.keys(codex.tech).length} / {raw.tech.length}</p></Modal>;
}

function Modal({ title, children, onClose, L, wide }: any) { return <div className="veil" onClick={onClose}><div className={'modal' + (wide ? ' wide' : '')} onClick={(e) => e.stopPropagation()}><header><b>{title}</b>{onClose && <button onClick={onClose}>{L.close}</button>}</header><div className="body">{children}</div></div></div>; }
function Bar({ label, v, color, max = 100 }: any) { return <div className="gauge" title={label}><span>{label}</span><i><em style={{ width: Math.min(100, (100 * v) / max) + '%', background: color }} /></i><b className="num">{f0(v)}</b></div>; }

function Game({ c, s, diff, L, T, lang, setLang, rerender, onQuit }: any) {
  const [speed, setSpeed] = useState(1); const [paused, setPaused] = useState(false); const [sel, setSel] = useState(s.home ?? -1); const [vm, setVm] = useState('mine'); const [panel, setPanel] = useState<string | null>(null);
  const [side, setSide] = useState('ind'); const tutorOn = store.get('dc_tutor', true); const [seen, setSeen] = useState<Record<string, number>>(tutorOn ? store.get('dc_seen', {}) : {}); const [card, setCard] = useState<string | null>(null); const tut = 9; const setTut = (_: number) => {}; const [toast, setToast] = useState(''); const [vote, setVote] = useState<any>(null); const [ticker, setTicker] = useState<string[]>([]);
  const orbs = useRef<Orb[]>([]); const orbId = useRef(1); const lastOrb = useRef(0); const acc = useRef(0); const logSeen = useRef(0); const st = useRef({ speed, paused, panel, tut, vote, seen, card }); st.current = { speed, paused, panel, tut, vote, seen, card }; const lt = useRef({ L, T, lang }); lt.current = { L, T, lang };
  // 真人日志：界面行为
  useEffect(() => { ulog(s, 'start', { lang, w: window.innerWidth, h: window.innerHeight }); const save = () => saveLog(c, s, diff, lt.current.lang); window.addEventListener('beforeunload', save); return () => window.removeEventListener('beforeunload', save); }, []);
  useEffect(() => { ulog(s, 'speed', { speed }); }, [speed]); useEffect(() => { ulog(s, 'pause', { paused }); }, [paused]); useEffect(() => { ulog(s, 'panel', { panel }); }, [panel]); useEffect(() => { ulog(s, 'side', { side, region: sel >= 0 ? c.regions[sel].id : null }); }, [side, sel]); useEffect(() => { ulog(s, 'view', { vm }); }, [vm]); useEffect(() => { ulog(s, 'lang', { lang }); }, [lang]); useEffect(() => { if (card) ulog(s, 'guide', { card }); }, [card]);
  const qk = s.queue[0] ? `${s.queue[0].kind}|${s.queue[0].id ?? ''}|${s.day}` : ''; useEffect(() => { if (qk) ulog(s, 'ask', { q: qk, money: Math.round(s.money), data: Math.round(s.data), D: +s.D.toFixed(1), TRU: +s.TRU.toFixed(1), W: +s.W.toFixed(1), K: +s.K.toFixed(1) }); }, [qk]);
  const regionName = (id: string) => T.regions[id].name + (s.allies.some((i: number) => c.regions[i].id === id) ? ' ★' : ''); const anyEntered = () => s.mode.some((row: number[]) => row.some((m) => m)); const nOpen = () => s.open.filter((x: number) => x).length;
  // 引导：碰到才出，每张卡只出一次
  const GUIDE: [string, () => boolean][] = [['start', () => true], ['mode', () => s.ind.some((x: number) => x)], ['tech', () => s.ind.some((x: number) => x) && s.day > 12], ['orb', () => orbs.current.length > 0], ['spread', () => nOpen() >= 2], ['stance', () => nOpen() >= 3], ['window', () => nOpen() >= 4], ['incident', () => s.queue[0]?.kind === 'incident'], ['debt', () => s.queue[0]?.kind === 'offer'], ['terms', () => s.day >= 400], ['rivals', () => s.day >= 600], ['goals', () => S.goalSlots(s) > 0], ['hearing', () => s.hearingUntil > 0]];
  const ack = (off = false) => { const n = { ...seen, [card!]: 1 }; setSeen(n); store.set('dc_seen', n); if (off) store.set('dc_tutor', false); setCard(null); };
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3500); };
  // 时间推进
  useEffect(() => { let last = performance.now(); const id = setInterval(() => { const { L, T } = lt.current;
    const now = performance.now(); const dt = (now - last) / 1000; last = now; const z = st.current; if (store.get('dc_tutor', true) && !z.card && !s.ending) { const g = GUIDE.find(([id, ok]) => !z.seen[id] && ok()); if (g) setCard(g[0]); }
    const blocked = z.paused || s.queue.length > 0 || s.ending || z.vote || z.card;
    if (!blocked) { acc.current += dt * DAYS_PER_SEC * z.speed; let n = Math.floor(acc.current); acc.current -= n; while (n-- > 0 && !s.ending && s.queue.length === 0) S.step(c, s, HUMAN);
      // 光球：只在已进入的地区出现，使用率越高越容易出现
      if (!s.flags.autoCollect && anyEntered() && s.orbPool > 0.5 && now - lastOrb.current > 16000 / z.speed) { lastOrb.current = now; const w = c.regions.map((r: any, ri: number) => 0.04 + mine(ri) * 2 + rivalU(ri) * 0.5); let x = Math.random() * w.reduce((a: number, b: number) => a + b, 0), ri = 0; for (; ri < w.length; ri++) { x -= w[ri]; if (x <= 0) break; } ri = Math.min(ri, w.length - 1);
        const [bx, by, bw, bh] = LAYOUT[c.regions[ri].id]; orbs.current.push({ id: orbId.current++, ri, x: bx + 20 + Math.random() * (bw - 40), y: by + 28 + Math.random() * (bh - 48), value: s.orbPool, born: now }); S.doAct(c, s, 'orbSpawn'); } }
    else for (const o of orbs.current) o.born += dt * 1000;
    orbs.current = orbs.current.filter((o) => now - o.born < 20000);
    // 新出现的记录：表决、公司干预
    for (; logSeen.current < s.log.length; logSeen.current++) { const l = s.log[logSeen.current]; if (l.type === 'judgement' && l.crit >= c.balance.shutdownThreshold) setVote(l); if (l.type === 'hearing') say(L.hearingStart); if (l.type === 'override') say(`${L.override}: ${T.industries[l.id].name} → ${L.do}`); if (l.type === 'funding') say(fmt(L.fundToast, { n: s.company })); if (l.type === 'debt_exposed') say(l.fine > 0 ? fmt(L.debtExposed, { f: l.fine }) : L.debtExposedPriv); if (l.type === 'open' && l.how === 'spread') say(`${L.opened}${T.regions[l.id].name}`); if (l.type === 'rival_incident') say(`${T.rivals[l.who].name}: ${L.rivalInc}`); if (l.type === 'rival_out') say(`${T.rivals[l.id].name}: ${L['out_' + l.how]}`); }
    rerender(); }, 60); return () => clearInterval(id); }, []);
  // 调试入口（网址加 ?debug=1）：给自动化试玩用，也多一个 32× 速度
  const debug = typeof location !== 'undefined' && location.search.includes('debug');
  useEffect(() => { if (!debug) return; (window as any).__orbs = () => orbs.current.map((o) => ({ x: o.x, y: o.y, ri: o.ri })); (window as any).__state = () => ({ year: s.year, ending: s.ending, tech: Object.keys(s.tech).length, queue: s.queue.length });
    (window as any).__auto = () => { const can = c.tech.filter((t: any) => S.canResearch(c, s, t) && S.canAfford(c, s, t)); if (can.length) S.doAct(c, s, 'research', [can[0].id]);
      if (s.day - s.lastEnter > 40) for (let ii = 0; ii < c.industries.length; ii++) if (S.doAct(c, s, 'unlockIndustry', [ii, ii % 3 ? 1 : 2])) break;
      if (s.allies.length < c.balance.allyMax && s.day > 60) S.doAct(c, s, 'setAlly', [(s.home + 1 + s.allies.length * 3) % c.regions.length]);
      c.regions.forEach((_: any, ri: number) => S.doAct(c, s, 'setStance', [ri, ['balanced', 'data', 'money', 'promo', 'lock'][(ri + s.year) % 5]])); }; }, []);
  // 新闻条
  useEffect(() => { const id = setInterval(() => { if (st.current.paused || s.ending) return; const ok = (tag: string) => tag === 'any' || (tag === 'early' && s.year < 2031) || (tag === 'late' && s.year >= 2034) || (/^K\d+$/.test(tag) && s.K >= +tag.slice(1)) || (tag === 'Dhigh' && s.D > 40) || (tag === 'Hlow' && s.H < 45) || (tag === 'TRUhigh' && s.TRU > 60) || (tag === 'TRUlow' && s.TRU < 15) || (tag === 'Uhigh' && s.U > 35) || (tag === 'Bhigh' && s.B > 40) || (tag === 'hidden' && s.hidden.length > 0) || (tag === 'sealed' && Object.keys(s.sealed).length > 0) || (tag === 'coach' && s.coachShare > 0.4) || c.industries.some((ind: any, ii: number) => ind.id === tag && s.mode.some((row: number[]) => row[ii]));
    const soc = Math.random() < 0.45; const pool = (soc ? raw.social : raw.news).filter((n: any) => ok(n.tag)); if (!pool.length) return; const n = pool[Math.floor(Math.random() * pool.length)]; const txt = soc ? `@${T.social[n.id].user}: ${T.social[n.id].text}` : `【${L.news}】${T.news[n.id]}`; setTicker((t) => [txt, ...t.filter((x) => x !== txt)].slice(0, 3)); }, 9000); return () => clearInterval(id); }, [lang]);
  // 结局：写入图鉴
  useEffect(() => { if (!s.ending) return; const cx = store.get('dc_codex', { endings: {}, events: {}, tech: {}, runs: 0 }); cx.runs++; cx.endings[s.ending] = cx.endings[s.ending] ?? diff; { const k = raw.endings.find((e: any) => e.id === s.ending)?.kind; if (k === 'coexist' || k === 'dominant') cx.cleared = { ...(cx.cleared ?? {}), [c.balance.mode]: true }; } for (const l of s.log) { if (['world', 'choice', 'main'].includes(l.type)) cx.events[l.id] = 1; if (l.type === 'research') cx.tech[l.id] = 1; } store.set('dc_codex', cx); store.set('dc_tut_done', true); { const runs = store.get('dc_runs', []); runs.push({ v: 1, at: Date.now(), mode: c.balance.mode, world: diff, route: s.route.id, home: c.regions[s.home].id, seed: s.seed0, ending: s.ending, endYear: s.endYear, final: Object.fromEntries(['D', 'TRU', 'H', 'U', 'K', 'W', 'SHARE', 'myShare'].map((k) => [k, +s[k].toFixed(1)])), choices: (s.tape ?? []).filter((a: any) => a.name === 'resolve' && a.q).map((a: any) => ({ day: a.day, kind: a.q.kind, id: a.q.id, sev: a.q.sev, opt: a.args[0] })), acts: (s.tape ?? []).filter((a: any) => !['resolve', 'orbSpawn', 'orbGet', 'research'].includes(a.name)).map((a: any) => ({ day: a.day, name: a.name, args: a.args })), tech: Object.keys(s.tech) }); store.set('dc_runs', runs.slice(-30)); } ulog(s, 'end', { ending: s.ending }); saveLog(c, s, diff, lang); }, [s.ending]);

  const mine = (ri: number) => { let n = 0, d = 0; c.industries.forEach((ind: any, ii: number) => { n += ind.weight * s.A[ri][ii] * s.S[ri][ii]; d += ind.weight; }); return n / d; };
  const rivalU = (ri: number) => { let n = 0, d = 0; c.industries.forEach((ind: any, ii: number) => { n += ind.weight * s.A[ri][ii] * (1 - s.S[ri][ii]); d += ind.weight; }); return n / d; };
  const RC: Record<string, number> = { closeai: 0xff4fa3, anthro: 0xffb86b, twins: 0x7c9cff, deepsink: 0xb07cff, qianwen: 0xff6b6b, grunk: 0xd0d0d0, alpaca: 0x8be28b };
  const lead = (i: number) => { const sp = S.rivalSplit(c, s, i); let k = 0; sp.forEach((v: number, x: number) => { if (v > sp[k]) k = x; }); return c.rivals[k]; };
  const view = () => ({ mode: vm, home: s.home, reg: c.regions.map((r: any, i: number) => S.regOf(c, s, i)), rivalColor: c.regions.map((_: any, i: number) => RC[lead(i).id]), tag: c.regions.map((r: any, i: number) => vm === 'mine' ? (s.open[i] ? f0(mine(i) * 100) + '%' : s.reach[i] > 0.03 ? `${L.spreading} ${f0(s.reach[i] * 100)}%` : '') : vm === 'rival' ? `${T.rivals[lead(i).id].name} ${f0(rivalU(i) * 100)}%` : `${L.reg} ${f0(S.regOf(c, s, i) * 100)} · ${L.U} ${f0(s.Ur[i])}`), mine: c.regions.map((_: any, i: number) => mine(i)), rival: c.regions.map((_: any, i: number) => rivalU(i)), u: s.Ur, entered: s.mode.map((row: number[]) => row.some((m) => m)), selected: sel, orbs: orbs.current, now: performance.now() });
  const collect = (id: number) => { if (paused) return; const o = orbs.current.find((x) => x.id === id); if (!o) return; S.doAct(c, s, 'orbGet', [o.value]); orbs.current = orbs.current.filter((x) => x.id !== id); say(`+${f1(o.value)} PB ${L.orb}`); };
  const date = () => { const d = new Date(Date.UTC(c.balance.startYear, 0, 1) + s.day * 86400000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
  const q = s.queue[0]; const railOk = (p: string) => !tutorOn || !['tech', 'terms', 'rivals', 'goals'].includes(p) || !!seen[p];
  const objective = s.goals.map((g: string) => T.goals[g]).join(' · ');
  const doResolve = (opt: string) => { S.doAct(c, s, 'resolve', [opt]); rerender(); };

  return <div className="app">
    <div className="top">
      <b className="logo" title={L.title}>{c.balance.mode === 'awaken' ? `${s.aiName} · ${s.company}` : s.company}</b><span className="num date">{date()}</span>
      <div className="row tight"><button className={paused ? 'sel' : ''} onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>{(debug ? [1, 2, 4, 32] : [1, 2, 4]).map((x) => <button key={x} className={speed === x && !paused ? 'sel' : ''} onClick={() => { setSpeed(x); setPaused(false); }}>{x}×</button>)}</div>
      <span className="res amber">{L.rp} <b className="num">{f0(s.data)}</b> PB</span>{!!c.balance.powerLimited && <span className={'res' + (s.load > 1 ? ' pink' : '')}>{L.power} <b className="num">{f0(100 * s.load)}%</b></span>}<span className="res" title={`${L.revM} ${f1(s.lastRev ?? 0)} · ${L.costM} ${f1(s.lastCost ?? 0)}`}>{L.money} <b className="num">{f0(s.money)}</b> {L.yi}</span>
      <span className="res dim">{L.int} {f0(s.int)} · {L.spr} {f0(s.spr)} · {L.eva} {f0(s.eva)} · {L.und} {f0(s.und)}</span>
      <Bar label={L.D} v={s.D} color="#3fe0ff" /><Bar label={L.TRU} v={s.TRU} color="#5be8a0" /><Bar label={L.H} v={s.H} color="#5be8a0" /><Bar label={L.U} v={s.U} color="#ff8a3d" /><Bar label={L.W} v={s.W} color="#ff8a3d" /><Bar label={L.K} v={s.K} color="#ff4fa3" />
      <button onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}>{L.lang}</button>
    </div>
    <div className="objective"><span className="dim">{L.objective}：</span>{objective}{paused && <span className="amber">　{L.paused}</span>}{s.hearingUntil > 0 && !s.unstoppable && <span className="pink">　{fmt(L.hearing, { d: Math.max(0, s.hearingUntil - s.day), r: f0(S.resistance(c, s)), t: f0(c.balance.shutdownThreshold) })}</span>}{S.debtOf(s) > 0 && <span className="pink" title={L.debtTip}>　{L.debt} {f0(S.debtOf(s))}　<button className="mini" disabled={paused || s.money < S.repayCost(c, s).money} onClick={() => { S.doAct(c, s, 'repayDebt', []); rerender(); }}>{fmt(L.repay, { m: f0(S.repayCost(c, s).money), d: f0(Math.min(s.data, S.repayCost(c, s).data)), i: S.repayInt(c, s) })}</button><Why list={[[s.money < S.repayCost(c, s).money, fmt(L.w_money, { m: f0(S.repayCost(c, s).money) })]]} /></span>}{s.project && <span className="pink">　{T.projects[s.project.id].name} {L.stage} {s.project.stage + 1}/3</span>}</div>
    <div className="rail">{['tech', 'terms', 'rivals', 'project', 'goals', 'codex'].filter((p) => p !== 'project' || c.balance.mode === 'awaken').map((p) => <button key={p} disabled={!railOk(p) || (paused && p !== 'codex')} onClick={() => setPanel(p)}>{L[p]}{p === 'goals' && S.goalSlots(s) > 0 ? ' •' : ''}</button>)}</div>
    <div className="map"><MapView regions={c.regions} names={regionName} view={view} onSelect={(i: number) => { setSel(i); setSide('reg'); }} onOrb={collect} /><div className="views"><span className="amber">{L.view}</span>{['mine', 'rival', 'reg'].map((v) => <button key={v} className={vm === v ? 'sel' : ''} onClick={() => setVm(v)}>{L['v_' + v]}</button>)}<small className="dim">{L['vh_' + vm]}</small></div></div>
    <div className="side"><div className="row tight tabs"><button className={side === 'ind' ? 'sel' : ''} onClick={() => setSide('ind')}>{L.tabInd}</button><button className={side === 'reg' ? 'sel' : ''} onClick={() => setSide('reg')}>{L.tabReg}{sel >= 0 ? ' · ' + T.regions[c.regions[sel].id].name : ''}</button><button className={side === 'all' ? 'sel' : ''} onClick={() => setSide('all')}>{L.tabAll}</button></div><fieldset disabled={paused}>{side === 'ind' ? <IndustryPanel c={c} s={s} L={L} T={T} rerender={rerender} /> : side === 'all' ? <StanceAll c={c} s={s} L={L} T={T} rerender={rerender} onPick={(i: number) => { setSel(i); setSide('reg'); }} /> : sel < 0 ? <p className="dim">{L.pickRegion}</p> : <RegionPanel c={c} s={s} ri={sel} L={L} T={T} rerender={rerender} />}</fieldset></div>
    <div className="ticker">{ticker.map((t, i) => <div key={t} style={{ opacity: 1 - i * 0.35 }}>{t}</div>)}</div>
    {toast && <div className="toast">{toast}</div>}
    {paused && panel && panel !== 'codex' ? null : null}
    {panel === 'tech' && !paused && <TechPanel c={c} s={s} L={L} T={T} say={say} rerender={rerender} onClose={() => setPanel(null)} />}
    {panel === 'terms' && !paused && <TermsPanel c={c} s={s} L={L} T={T} rerender={rerender} onClose={() => setPanel(null)} />}
    {panel === 'rivals' && !paused && <RivalsPanel c={c} s={s} L={L} T={T} sel={sel} say={say} rerender={rerender} onClose={() => setPanel(null)} />}
    {panel === 'project' && !paused && <ProjectPanel c={c} s={s} L={L} T={T} rerender={rerender} onClose={() => setPanel(null)} />}
    {panel === 'goals' && !paused && <GoalsPanel c={c} s={s} L={L} T={T} rerender={rerender} onClose={() => setPanel(null)} />}
    {panel === 'codex' && <Codex L={L} T={T} onClose={() => setPanel(null)} />}
    {card && !s.ending && <div className="veil"><div className="modal event"><header><b>{L.tutorHead} · {L['g_' + card + '_t']}</b></header><div className="body"><p>{fmt(L['g_' + card], { n: s.company })}</p><div className="opts"><button className="primary" onClick={() => ack()}>{L.gotIt}</button><button onClick={() => ack(true)}>{L.tutorOff}</button></div></div></div></div>}
    {q && !card && !s.ending && <EventCard c={c} s={s} q={q} L={L} T={T} onPick={doResolve} />}
    {vote && !s.ending && <Modal title={L.vote} L={L} onClose={() => setVote(null)}><p>{fmt(L.voteWin, { r: f0(vote.crit), t: f0(c.balance.shutdownThreshold) })}</p></Modal>}
    {s.ending && <Result c={c} s={s} diff={diff} L={L} T={T} onQuit={onQuit} />}
  </div>;
}

function IndustryPanel({ c, s, L, T, rerender }: any) {
  return <div><p className="hint">{L.indHint}<br />{L.doHint}<br />{L.coachHint}<br />{L.notInHint}</p><p className="num">{L.int} {f0(s.int)} · {L.spr} {f0(s.spr)} · {L.eva} {f0(s.eva)} · {L.und} {f0(s.und)}</p>
    {Object.keys(T.industry_groups).map((g) => <div key={g}><h4>{T.industry_groups[g]}</h4>{c.industries.map((ind: any, ii: number) => { if (ind.group !== g) return null; const md = s.ind[ii]; const r = S.unlockReady(c, s, ii); const can = r.int && r.tech && r.money;
      return <div key={ind.id} className={'ind' + (md ? ' on' : '')} title={T.industries[ind.id].trait}><div className="indh"><b>{T.industries[ind.id].name}</b>
        {md ? <span className="seg"><button className={md === 1 ? 'sel' : ''} onClick={() => { S.doAct(c, s, 'setIndMode', [ii, 1]); rerender(); }}>{L.do}</button><button className={md === 2 ? 'sel green' : ''} onClick={() => { S.doAct(c, s, 'setIndMode', [ii, 2]); rerender(); }}>{L.coach}</button></span>
          : <span className="seg"><button disabled={!can} onClick={() => { S.doAct(c, s, 'unlockIndustry', [ii, 1]); rerender(); }}>{L.do}</button><button disabled={!can} onClick={() => { S.doAct(c, s, 'unlockIndustry', [ii, 2]); rerender(); }}>{L.coach}</button></span>}</div>
        {md ? <small className="num dim">{L.usage} {f0(S.indDep(c, s, ind.id, 'a'))}% · {L.dep} {f0(S.indDep(c, s, ind.id))}%</small>
          : <small className="num"><span className={r.int ? 'green' : 'pink'}>{L.int} {f0(S.gateOf(c, s, ind))}</span>{(ind.req ?? []).map((t: string) => <span key={t} className={s.tech[t] ? 'green' : 'pink'}> · {T.tech[t].name}</span>)}<span className={r.money ? 'green' : 'pink'}> · {f1(S.unlockCost(c, s, ii))} {L.yi}</span>{!can && <><br /><span className="why">（{fmt(L.w_unlock, { x: [!r.int && fmt(L.w_uInt, { v: f0(S.gateOf(c, s, ind)), t: f0(s.int) }), !r.tech && fmt(L.w_uTech, { t: (ind.req ?? []).filter((t: string) => !s.tech[t]).map((t: string) => T.tech[t].name).join('、') }), !r.money && fmt(L.w_uMoney, { m: f1(S.unlockCost(c, s, ii)) })].filter(Boolean).join('；') })}）</span></>}</small>}</div>; })}</div>)}</div>;
}

function RegionPanel({ c, s, ri, L, T, rerender }: any) {
  const r = c.regions[ri]; const b = c.balance; const open = !!s.open[ri]; const ally = s.allies.includes(ri); const cool = b.stanceCooldown - (s.day - s.stanceAt[ri]); const ac = S.allyCost(c, s);
  return <div><h3>{T.regions[r.id].name}{ri === s.home ? <small className="amber">　{L.homeTag}</small> : ally ? <small className="amber">　{L.allyTag}</small> : null}</h3><p className="dim">{T.regions[r.id].note}</p>
    <p className="num dim">{L.r_pay} {f0(r.pay * 100)} · {L.r_dig} {f0(r.dig * 100)} · {L.r_rival} {f0(r.rival * 100)}<br />{L.U} {f0(s.Ur[ri])} · {L.reg} {f0(S.regOf(c, s, ri) * 100)}</p>
    <p className="num dim">{L.rivals}: {S.rivalSplit(c, s, ri).map((v: number, k: number) => [v, c.rivals[k].id]).filter((x: any) => x[0] > 0.005).sort((a: any, b2: any) => b2[0] - a[0]).slice(0, 4).map((x: any) => `${T.rivals[x[1]].name} ${f0(x[0] * 100)}%`).join(' · ')}</p>
    {!open && <p className="amber">{L.spreading} {f0(s.reach[ri] * 100)}%<br /><small className="dim">{L.spreadHint}</small></p>}
    {ri !== s.home && !ally && <><button disabled={s.allies.length >= b.allyMax || s.money < ac} onClick={() => { S.doAct(c, s, 'setAlly', [ri]); rerender(); }}>{L.ally}（{f0(ac)} {L.yi}）　{s.allies.length}/{b.allyMax}</button><Why list={[[s.allies.length >= b.allyMax, fmt(L.w_allyMax, { n: b.allyMax })], [s.money < ac, fmt(L.w_money, { m: f0(ac) })]]} /><p className="hint">{L.allyHint}</p></>}
    {open && <><h4>{L.stance}</h4><p className="hint">{L.stanceHint}</p>{cool > 0 && <p className="why">（{fmt(L.w_stance, { d: cool })}）</p>}{Object.keys(b.stances).map((k) => <button key={k} className={'card stance' + (s.stance[ri] === k ? ' sel' : '')} disabled={cool > 0 && s.stance[ri] !== k} onClick={() => { S.doAct(c, s, 'setStance', [ri, k]); rerender(); }}><b>{L['st_' + k]}</b><small>{L['sd_' + k]}</small></button>)}
      <h4>{L.tabInd}</h4>{c.industries.map((ind: any, ii: number) => s.mode[ri][ii] ? <div key={ind.id} className="ind on"><div className="indh"><b>{T.industries[ind.id].name}</b><small className={s.mode[ri][ii] === 2 ? 'green' : ''}>{s.mode[ri][ii] === 2 ? L.coach : L.do}</small></div><small className="num dim">{L.usage} {f0(s.A[ri][ii] * 100)}% · {L.share} {f0(s.S[ri][ii] * 100)}% · {L.dep} {f0(s.R[ri][ii] * 100)}% · {L.skill} {f0(s.Hk[ri][ii])}</small></div> : null)}</>}</div>;
}

// 科技树的圆盘布局：10 个方向是 10 个扇区，层数从中心向外；连线是前置关系。颜色只表示状态
function TechDisc({ c, s, T, state, cur, setCur }: any) {
  const bs = Object.keys(T.branches); const W = 1160, H = 720, CX = W / 2, CY = H / 2, RX0 = 175, RY0 = 104, DX = 72, DY = 45; const pos: Record<string, [number, number]> = {};
  // 节点多的方向占更宽的扇区
  const wt = bs.map((b) => 1.5 + Math.max(...[1, 2, 3, 4, 5, 6].map((t) => c.tech.filter((x: any) => x.branch === b && x.tier === t).length))); const tot = wt.reduce((a, x) => a + x, 0); const start: number[] = []; let acc = -Math.PI / 2; wt.forEach((w) => { start.push(acc); acc += (w / tot) * 2 * Math.PI; });
  const at = (a: number, t: number, off = 0): [number, number] => [CX + (RX0 + DX * (t - 1) + off * 1.5) * Math.cos(a), CY + (RY0 + DY * (t - 1) + off) * Math.sin(a)];
  bs.forEach((b, bi) => { const da = (wt[bi] / tot) * 2 * Math.PI; for (let tier = 1; tier <= 6; tier++) { const ts = c.tech.filter((t: any) => t.branch === b && t.tier === tier); ts.forEach((t: any, k: number) => { pos[t.id] = at(start[bi] + da * (0.1 + (0.8 * (k + 0.5)) / ts.length), tier, ts.length > 2 ? (k % 2 ? 13 : -13) : 0); }); } });
  const col: Record<string, string> = { owned: '#3fe0ff', ready: '#ffc857', open: '#a08a50', sealed: '#ff4fa3', excluded: '#3a4558', locked: '#4a5870' };
  return <svg className="disc" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">{[1, 2, 3, 4, 5, 6].map((t) => <ellipse key={t} cx={CX} cy={CY} rx={RX0 + DX * (t - 1)} ry={RY0 + DY * (t - 1)} fill="none" stroke="#1b2a44" strokeDasharray="2 6" />)}
    {bs.map((b, bi) => { const a = start[bi], am = a + (wt[bi] / tot) * Math.PI; const p0 = at(a, 0.4), p1 = at(a, 6.3), pm = at(am, 6.6); return <g key={b}><line x1={p0[0]} y1={p0[1]} x2={p1[0]} y2={p1[1]} stroke="#16233b" /><text x={pm[0]} y={pm[1]} className={'bl' + (S.branchDone(c, s, b) ? ' done' : '')} textAnchor="middle" dominantBaseline="middle">{T.branches[b]}{S.branchDone(c, s, b) ? ' ✓' : ''}</text></g>; })}
    {c.tech.flatMap((t: any) => t.requires.map((r: string) => pos[r] && <line key={r + t.id} x1={pos[r][0]} y1={pos[r][1]} x2={pos[t.id][0]} y2={pos[t.id][1]} stroke={s.tech[r] && s.tech[t.id] ? '#3fe0ff' : s.tech[r] ? '#8a7a4a' : '#263650'} strokeWidth={s.tech[r] ? 1.6 : 1} />))}
    <ellipse cx={CX} cy={CY} rx={70} ry={40} fill="#0c1a30" stroke="#3fe0ff" /><text x={CX} y={CY} className="bl done" textAnchor="middle" dominantBaseline="middle">{c.balance.mode === 'awaken' ? s.aiName : s.company}</text>
    {c.tech.map((t: any) => { const st = state(t); const [x, y] = pos[t.id]; const on = cur?.id === t.id; return <g key={t.id} className="dn" onClick={() => setCur(t)}><title>{T.tech[t.id].name}</title><circle cx={x} cy={y} r={on ? 9 : 6.5} fill={st === 'owned' ? col.owned : '#0a1424'} stroke={on ? '#fff' : col[st]} strokeWidth={st === 'ready' || on ? 2.5 : 1.5} /><text x={x} y={y + 17} textAnchor="middle" className={on ? 'on' : ''} fill={on ? '#fff' : st === 'locked' || st === 'excluded' ? '#6f8098' : col[st]}>{T.tech[t.id].name}</text></g>; })}</svg>;
}
function TechPanel({ c, s, L, T, say, rerender, onClose }: any) {
  const [cur, setCur] = useState<any>(null); const tiers = [1, 2, 3, 4, 5, 6]; const [disc, setDisc] = useState<boolean>(store.get('dc_disc', true));
  const state = (t: any) => s.tech[t.id] ? 'owned' : s.sealed[t.id] ? 'sealed' : (t.excludes ?? []).some((x: string) => s.tech[x]) ? 'excluded' : S.canResearch(c, s, t) ? (S.canAfford(c, s, t) ? 'ready' : 'open') : 'locked'; const kc = (t: any) => { const k = S.techCost(c, s, t); return `${L.money} ${f1(k.money)}` + (k.data ? ` · ${L.rp} ${f0(k.data)}` : '') + (c.balance.powerLimited && k.power ? ` · ${L.power} ${f1(k.power)}` : ''); };
  return <Modal title={`${L.tech} · ${L.money} ${f0(s.money)} ${L.yi} · ${L.rp} ${f0(s.data)} PB` + (c.balance.powerLimited ? ` · ${L.power} ${f0(S.powerUse(c, s))}/${f0(S.powerCap(c, s))}` : '')} onClose={onClose} L={L} wide><div className="techwrap"><div className="tree"><div className="row tight"><button className={disc ? 'sel mini' : 'mini'} onClick={() => { setDisc(true); store.set('dc_disc', true); }}>{L.techDisc}</button><button className={!disc ? 'sel mini' : 'mini'} onClick={() => { setDisc(false); store.set('dc_disc', false); }}>{L.techList}</button><small className="dim">{L.techLegend}</small></div>{disc ? <TechDisc c={c} s={s} T={T} state={state} cur={cur} setCur={setCur} /> : <>{Object.keys(T.branches).map((b) => <div key={b} className="branch"><b className="bname">{T.branches[b]}{S.branchDone(c, s, b) ? ' ✓' : ''}</b>{tiers.map((tier) => <div key={tier} className="tier">{c.tech.filter((t: any) => t.branch === b && t.tier === tier).map((t: any) => <button key={t.id} className={'node ' + state(t) + (cur?.id === t.id ? ' cur' : '')} onClick={() => setCur(t)}>{T.tech[t.id].name}<small className="num">{f0(S.techCost(c, s, t).money)}{t.data && c.balance.dataLimited ? '·' + f0(S.techCost(c, s, t).data) : ''}</small></button>)}</div>)}</div>)}</>}</div>
    <div className="detail">{cur ? <><h3>{T.tech[cur.id].name}</h3><p>{T.tech[cur.id].desc}</p><p className="dim">{L.cost} {kc(cur)} · {T.branches[cur.branch]} T{cur.tier}</p>
      {cur.requires.length > 0 && <p className="dim">{L.needs}: {cur.requires.map((r: string) => T.tech[r].name).join('、')}</p>}{(cur.excludes ?? []).length > 0 && <p className="pink">{L.either}: {cur.excludes.map((r: string) => T.tech[r].name).join('、')}</p>}
      <p className="num dim">{L.effect}: {JSON.stringify(cur.effects)}</p><p><b>{state(cur) === 'locked' || state(cur) === 'open' ? '' : L[state(cur)] ?? ''}</b></p>
      <div className="row"><button className="primary" disabled={state(cur) !== 'ready'} onClick={() => { S.doAct(c, s, 'research', [cur.id]); rerender(); }}>{L.research}</button>
        <button disabled={!!s.tech[cur.id] || !!s.sealed[cur.id] || !s.mainDone.m_first || s.money < S.sealCost(c, s, cur.id)} onClick={() => { S.doAct(c, s, 'seal', [cur.id]); rerender(); }}>{L.seal} ({f1(S.sealCost(c, s, cur.id))})</button>
        {!!c.balance.powerLimited && <button disabled={s.money < S.powerBuildCost(c, s)} onClick={() => { S.doAct(c, s, 'buildPower', []); rerender(); }}>{L.powerBuild} ({f0(S.powerBuildCost(c, s))})</button>}
        {s.appealable[cur.id] !== undefined && <button onClick={() => { const ok = S.doAct(c, s, 'appeal', [cur.id]); say(ok ? L.appealOk : L.appealNo); rerender(); }}>{L.appeal}</button>}</div>
      {(() => { const k = S.techCost(c, s, cur); const miss = cur.requires.filter((r: string) => !s.tech[r]).map((r: string) => T.tech[r].name).join('、'); const ex = (cur.excludes ?? []).filter((r: string) => s.tech[r]).map((r: string) => T.tech[r].name).join('、');
        const a = whyOf([[s.tech[cur.id], ''], [s.sealed[cur.id], L.w_sealedT], [ex, fmt(L.w_excl, { t: ex })], [miss, fmt(L.w_req, { t: miss })], [cur.id === 'selfcopy' && s.goals.includes('stoppable'), fmt(L.w_stopClause, { g: T.goals.stoppable })], [cur.branch === 'und' && !s.mainDone.m_first, fmt(L.w_undLocked, { e: T.events_main.m_first.title })], [s.money < k.money, fmt(L.w_money, { m: f1(k.money) })], [s.data < k.data, fmt(L.w_data, { d: f0(k.data), t: f0(s.data) })]]);
        const z = whyOf([[s.tech[cur.id] || s.sealed[cur.id], ''], [!s.mainDone.m_first, fmt(L.w_sealEarly, { e: T.events_main.m_first.title })], [s.money < S.sealCost(c, s, cur.id), fmt(L.w_money, { m: f1(S.sealCost(c, s, cur.id)) })]]);
        return <>{a && <p className="why">{L.research}：{a}</p>}{z && <p className="why">{L.seal}：{z}</p>}</>; })()}</> : <p className="dim">←</p>}</div></div></Modal>;
}

function TermsPanel({ c, s, L, T, rerender, onClose }: any) {
  const [draft, setDraft] = useState<any>({ ...s.terms }); const wait = c.balance.termsCooldown - (s.day - s.termsLast); const dirty = c.terms.some((t: any) => draft[t.id] !== s.terms[t.id]);
  return <Modal title={L.terms} onClose={onClose} L={L}><p className="dim">{L.termsHint}</p>{c.terms.map((t: any) => <label key={t.id} className="term"><input type="checkbox" checked={!!draft[t.id]} onChange={(e) => setDraft({ ...draft, [t.id]: e.target.checked })} /><span><b>{T.terms[t.id].name}</b> <small className={t.kind === 'growth' ? 'amber' : 'green'}>{L[t.kind]}</small><br /><small className="dim">{T.terms[t.id].desc}</small></span></label>)}
    <div className="row"><button className="primary" disabled={!dirty || wait > 0} onClick={() => { S.doAct(c, s, 'setTerms', [draft]); rerender(); onClose(); }}>{L.apply}</button>{wait > 0 && <small className="why">（{fmt(L.termsNext, { d: wait })}）</small>}</div></Modal>;
}

// 所有地区的策略放在一页里改；也可以点地区名进入单个地区
function StanceAll({ c, s, L, T, rerender, onPick }: any) {
  const b = c.balance; const cool = (ri: number) => b.stanceCooldown - (s.day - s.stanceAt[ri]); const free = c.regions.map((_: any, ri: number) => ri).filter((ri: number) => s.open[ri] && cool(ri) <= 0);
  return <div><p className="hint">{L.allHint}</p>
    <p><small className="dim">{fmt(L.allSet, { n: free.length })}</small><br />{Object.keys(b.stances).map((k) => <button key={k} className="mini" disabled={!free.some((ri: number) => s.stance[ri] !== k)} title={L['sd_' + k]} onClick={() => { for (const ri of free) if (s.stance[ri] !== k) S.doAct(c, s, 'setStance', [ri, k]); rerender(); }}>{L['st_' + k]}</button>)}</p>
    {c.regions.map((r: any, ri: number) => <div key={r.id} className={'ind' + (s.open[ri] ? ' on' : '')}><div className="indh"><b><a onClick={() => onPick(ri)}>{T.regions[r.id].name}</a>{ri === s.home ? <small className="amber"> {L.homeTag}</small> : s.allies.includes(ri) ? <small className="amber"> ★</small> : null}</b>
      {s.open[ri] ? <select value={s.stance[ri]} disabled={cool(ri) > 0} onChange={(e) => { S.doAct(c, s, 'setStance', [ri, e.target.value]); rerender(); }}>{Object.keys(b.stances).map((k) => <option key={k} value={k}>{L['st_' + k]}</option>)}</select> : <small className="amber">{L.spreading} {f0(s.reach[ri] * 100)}%</small>}</div>
      {s.open[ri] ? <small className={cool(ri) > 0 ? 'why' : 'dim'}>{cool(ri) > 0 ? `（${fmt(L.w_stance, { d: cool(ri) })}）` : L['sd_' + s.stance[ri]]}</small> : null}</div>)}</div>;
}
function RivalsPanel({ c, s, L, T, sel, say, rerender, onClose }: any) {
  const b = c.balance; const acqCost = b.acqCost + b.acqCostStep * s.acquired; const tg = S.acqTargets(c, s); const [ban, setBan] = useState(''); const truce = s.truceUntil > s.day;
  const bannable = c.tech.filter((t: any) => t.tier >= 4 && !s.bans[t.id]);
  return <Modal title={L.rivals} onClose={onClose} L={L}><p className="num">{L.myShare} {f0(s.myShare)}% · {L.pact} {s.pact} · {L.rivalInc} {s.rivalIncidents}</p>
    <div className="grid3">{c.rivals.map((r: any) => { const out = s.rivalOut[r.id]; return <div key={r.id} className={'cell' + (out ? ' lockd' : '')}><b>{T.rivals[r.id].name}</b><small>{T.rivals[r.id].desc}</small><small className="dim">{L.home}: {T.regions[r.home].name}</small>
      {out ? <small className="pink">{L['out_' + out]}</small> : <button disabled={!tg.includes(r) || s.acquired >= b.acqMax || s.money < acqCost * 1.5} onClick={() => { S.doAct(c, s, 'acquire', [r.id]); rerender(); }}>{r.open ? L.cantAcq : tg.includes(r) ? `${L.acquire} (-${acqCost})` : L.tooBig}</button>}{!out && tg.includes(r) && <Why list={[[s.acquired >= b.acqMax, fmt(L.w_acqMax, { n: b.acqMax })], [s.money < acqCost * 1.5, fmt(L.w_money, { m: f0(acqCost * 1.5) })]]} />}</div>; })}</div>
    <p className="dim">{L.acqHint}</p>
    <h4>{L.priceWar}{sel >= 0 ? ` · ${T.regions[c.regions[sel].id].name}` : ''}</h4><p className="dim">{truce ? L.truceOn : L.priceHint}</p><button disabled={truce || sel < 0 || !s.mode[sel]?.some((m: number) => m) || s.day - s.lastPrice < b.priceCooldown || s.money < 20} onClick={() => { S.doAct(c, s, 'priceWar', [sel]); rerender(); }}>{L.priceWar} (-{f0(s.money * b.priceCost)})</button><Why list={[[truce, L.w_truce], [sel < 0, L.w_noRegion], [!s.mode[sel]?.some((m: number) => m), L.w_notOpen], [s.day - s.lastPrice < b.priceCooldown, fmt(L.w_cool, { d: b.priceCooldown - (s.day - s.lastPrice) })], [s.money < 20, fmt(L.w_money, { m: 20 })]]} />
    <h4>{L.ban}</h4><p className="dim">{fmt(L.banHint, { s: b.banShare, t: b.banTru, c: b.banCost })}</p><div className="row"><select value={ban} onChange={(e) => setBan(e.target.value)}><option value="">—</option>{bannable.map((t: any) => <option key={t.id} value={t.id}>{T.tech[t.id].name}{s.tech[t.id] ? ` (${L.owned})` : ''}</option>)}</select>
      <button disabled={!ban || !S.canBan(c, s)} onClick={() => { const lad = !!s.tech[ban]; if (S.doAct(c, s, 'advocateBan', [ban])) say(lad ? L.banLadder : L.banOk); setBan(''); rerender(); }}>{L.ban} (-{b.banCost})</button></div><Why list={[[s.myShare < b.banShare, fmt(L.w_banShare, { v: b.banShare, t: f0(s.myShare) })], [s.TRU < b.banTru, fmt(L.w_tru, { v: b.banTru, t: f0(s.TRU) })], [s.day - s.lastBan < b.banCooldown, fmt(L.w_cool, { d: b.banCooldown - (s.day - s.lastBan) })], [Object.keys(s.bans).length >= b.banMax, fmt(L.w_banMax, { n: b.banMax })], [s.money < b.banCost, fmt(L.w_money, { m: b.banCost })], [!ban, L.w_pick]]} />
    {Object.keys(s.bans).length > 0 && <p>{Object.keys(s.bans).map((k) => <span key={k} className="chip">{T.tech[k].name}</span>)}</p>}</Modal>;
}

function ProjectPanel({ c, s, L, T, rerender, onClose }: any) {
  return <Modal title={L.project} onClose={onClose} L={L}><p className="num">{L.resist} {f0(S.resistance(c, s))} / {L.threshold} {f0(c.balance.shutdownThreshold)}</p>
    {c.projects.map((p: any) => { const r = S.projectReady(c, s, p.id); const ok = (v: boolean) => (v ? '✓' : '✗'); return <div key={p.id} className="cell"><b>{T.projects[p.id].name}</b><small>{T.projects[p.id].desc}</small>
      <small>{ok(r.tech)} {L.ready_tech}: {p.requires.map((x: string) => T.tech[x].name).join('、')}</small><small>{ok(r.branch)} {L.ready_branch}: {T.branches[p.branch]}</small>
      <small>{ok(r.dep)} {L.ready_dep}: {Object.keys(p.dep).map((i) => `${T.industries[i].name} ${f0(S.indDep(c, s, i))}/${p.dep[i]}`).join('、')}</small>{!r.goals && <small className="pink">{L.ready_goals}</small>}{r.sealed && <small>{L.sealed}</small>}
      <div className="row"><button className="primary" disabled={!!s.project || !r.tech || !r.branch || !r.dep || !r.goals || r.sealed} onClick={() => { S.doAct(c, s, 'startProject', [p.id]); rerender(); }}>{L.start_p}</button><Why list={[[s.project?.id === p.id, ''], [s.project, L.w_pjBusy], [r.sealed, L.w_sealedT], [!r.goals, L.ready_goals], [!r.tech || !r.branch || !r.dep, L.w_pj]]} />
        <button disabled={!!s.sealed[p.id] || !s.mainDone.m_first || s.project?.id === p.id} onClick={() => { S.doAct(c, s, 'seal', [p.id]); rerender(); }}>{L.seal}</button></div></div>; })}</Modal>;
}

function GuideBox({ c, s, L, T, rerender }: any) {
  const on = store.get('dc_guide', true); const x = on ? S.nearEndings(c, s, 1)[0] : null;
  return <div className="guide"><label><input type="checkbox" checked={on} onChange={(ev) => { store.set('dc_guide', ev.target.checked); rerender(); }} /> {L.guideOn}</label>
    {on && (x && s.year >= 2028 ? <div><h4>{L.guide}</h4><p>{L.guideNow}<b>{T.endings[x.id].name}</b></p><ul>{x.missing.slice(0, 2).map((k: string) => <li key={k}>{L['h_' + k]}</li>)}</ul></div> : <p className="dim">{L.guideNone}</p>)}</div>;
}
function GoalsPanel({ c, s, L, T, rerender, onClose }: any) {
  const slots = S.goalSlots(s);
  return <Modal title={L.goals} onClose={onClose} L={L}><p>{s.goals.map((g: string) => <span key={g} className="chip">{T.goals[g]}</span>)}</p><p className="dim">{L.slots}: {slots} （{L.und} 25 / 50 / 75）</p>{slots <= 0 && <p className="why">（{fmt(L.w_slots, { t: f0(s.und) })}）</p>}
    <GuideBox c={c} s={s} L={L} T={T} rerender={rerender} />
    {raw.goals.filter((g: any) => g.kind !== 'start' && !s.goals.includes(g.id)).map((g: any) => <div key={g.id} className="row"><button disabled={slots <= 0} onClick={() => { S.doAct(c, s, 'addGoal', [g.id]); rerender(); }}>{L.add}</button><span className={g.kind === 'dominant' ? 'pink' : 'green'}>{T.goals[g.id]}</span></div>)}</Modal>;
}

function EventCard({ c, s, q, L, T, onPick }: any) {
  const [more, setMore] = useState(false); const gname = (g: string) => g.startsWith('depI.') ? `${T.industries[g.slice(5)]?.name} ${L.dep}` : (L[g] ?? g);
  const cause = q.cause && <div className="cause"><b>{L.cause}：</b>{fmt(L.causeLine, { g: (q.ri >= 0 ? T.regions[c.regions[q.ri].id].name + ' ' : '') + gname(q.cause.gauge), v: f0(q.cause.value), t: q.cause.theta ?? '—' })} <a onClick={() => setMore(!more)}>{L.causeMore}</a>{more && <CauseDetail c={c} s={s} q={q} L={L} T={T} />}</div>;
  if (q.kind === 'incident') return <div className="veil"><div className="modal event neg"><header><b>{L.incident} · {L.sev} {q.sev}/4</b></header><div className="body"><h3>{T.incidents[q.id]}</h3><p>{fmt(L.incidentBody, { n: s.company })}</p>{cause}<div className="opts"><button onClick={() => onPick('hide')}>{L.hide}</button><button onClick={() => onPick('confess')}>{L.confess}</button></div></div></div></div>;
  if (q.kind === 'offer') return <div className="veil"><div className="modal event neg"><header><b>{L.offerHead}</b></header><div className="body"><h3>{q.n ? L.offerTitleAgain : L.offerTitle}</h3><p>{fmt(q.n ? L.offerBodyAgain : L.offerBody, { g: f0(q.amount), r: f0(100 * S.debtRate(c, { ...s, debtN: s.debtN + 1 })) })}</p>{S.debtOf(s) > 0 && <p className="pink">{fmt(L.offerDebt, { d: f0(S.debtOf(s)), p: f0(100 * S.debtExposeP(c, s)) })}</p>}<div className="opts"><button disabled={!q.canDistill} onClick={() => onPick('distill')}><b>{L.offerDistill}</b><br /><small>{q.canDistill ? L.offerDistillD : L.w_noRival}</small></button><button onClick={() => onPick('privacy')}><b>{L.offerPrivacy}</b><br /><small>{L.offerPrivacyD}</small></button><button onClick={() => onPick('decline')}><b>{L.offerDecline}</b><br /><small>{L.offerDeclineD}</small></button></div></div></div></div>;
  if (q.kind === 'override') return <div className="veil"><div className="modal event"><header><b>{L.override}</b></header><div className="body"><p>{fmt(L.overrideBody, { n: s.company })}</p><div className="opts"><button onClick={() => onPick('accept')}>{L.accept}</button><button disabled={q.canRefuse === false} onClick={() => onPick('refuse')}>{L.refuse}{q.canRefuse === false ? `（${fmt(L.w_refuse, { v: c.balance.qRefuseTrust, t: f0(s.TRU), g: T.goals.intent })}）` : ''}</button></div></div></div></div>;
  const tx = T['events_' + q.type][q.id]; const body = tx.body.replace('{region}', q.ri >= 0 ? T.regions[c.regions[q.ri].id].name : '');
  return <div className="veil"><div className={'modal event ' + (q.type === 'main' ? 'mainev' : q.id.startsWith('thought_') ? 'thought' : q.evKind ?? '')}><header><b>{q.id.startsWith('thought_') ? L.thought + ' · ' : ''}{tx.title}</b><small className="dim">{s.year}</small></header><div className="body"><p>{body}</p>{cause}
    <div className="opts">{q.options.map((o: any) => <button key={o.id} disabled={!o.ok} onClick={() => onPick(o.id)}>{tx.options[o.id]}{!o.ok ? `（${o.needUnd && s.und < o.needUnd ? fmt(L.w_needUnd, { v: o.needUnd, t: f0(s.und) }) : fmt(L.w_needFlag, { t: T.tech[c.tech.find((t: any) => (t.effects.flags ?? []).includes(o.needFlag))?.id]?.name ?? o.needFlag })}）` : ''}</button>)}</div></div></div></div>;
}

function CauseDetail({ c, s, q, L, T }: any) {
  const g = q.cause.gauge; let rows: [string, number][] = [];
  if (g === 'U') { const rs = q.ri >= 0 ? [q.ri] : c.regions.map((_: any, i: number) => i); for (const ri of rs) c.industries.forEach((ind: any, ii: number) => { const v = ind.labor * s.A[ri][ii] * s.S[ri][ii] * s.R[ri][ii] * (s.mode[ri][ii] === 1 ? 1 : c.balance.uCoach); if (s.mode[ri][ii]) rows.push([`${T.regions[c.regions[ri].id].name} · ${T.industries[ind.id].name} (${s.mode[ri][ii] === 1 ? L.do : L.coach})`, v]); }); }
  else if (g === 'D' || g === 'H' || g === 'Hm' || g === 'X') { c.industries.forEach((ind: any) => rows.push([`${T.industries[ind.id].name} ${L.dep}`, S.indDep(c, s, ind.id) * (g === 'X' ? ind.risk : g === 'Hm' ? ind.taste : 1)])); }
  else if (g === 'W' || g === 'K') rows = [[L.U, s.U], [`${L.hide} ×${s.hidden.length}`, s.hidden.length * 10], [L.D, s.D]];
  rows = rows.filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return <div className="dim">{rows.length ? <>{L.causeTop}{rows.map((r) => <div key={r[0]}>· {r[0]}</div>)}</> : '—'}</div>;
}

// 复盘：结算后把这一局重放，在每个大选择处换一个选项再推演，找出最能改变结局的两三个
function Review({ c, s, diff, L, T }: any) {
  const [st, setSt] = useState<{ done: number; total: number; res?: { ok: boolean; findings: Finding[]; decisions: number } }>({ done: 0, total: 0 });
  useEffect(() => { let dead = false; const good = new Set<string>(raw.endings.filter((e: any) => e.kind === 'coexist' || e.kind === 'dominant').map((e: any) => e.id));
    analyse(c, s, good, { tick: (done, total) => new Promise<void>((r) => { if (!dead) setSt({ done, total }); setTimeout(r, 0); }) }).then((res) => { if (!dead) setSt((x) => ({ ...x, res })); }).catch(() => { if (!dead) setSt((x) => ({ ...x, res: { ok: false, findings: [], decisions: 0 } })); });
    return () => { dead = true; }; }, []);
  const title = (d: any) => d.kind === 'event' ? T['events_' + d.type][d.id].title : d.kind === 'incident' ? `${L.incident}（${L.sev} ${d.sev}）` : d.kind === 'offer' ? L.offerTitle : L.override;
  const opt = (d: any, o: string) => d.kind === 'event' ? T['events_' + d.type][d.id].options[o] : d.kind === 'offer' ? (o === 'decline' ? L.offerDecline : L['offer_' + o]) : L[o];
  // 和模拟大盘对比：走到最近那个好结局的局，在哪些事上选得和你不一样
  const stats = raw.stats?.[`${diff}_${c.balance.mode}`]; const near = S.nearEndings(c, s, 1)[0]; const mine: Record<string, string> = {}; for (const a of s.tape ?? []) if (a.name === 'resolve' && a.q?.kind === 'event') mine[a.q.id] = a.args[0];
  const fork: any[] = []; if (stats && near) for (const ev in mine) { const o = stats.events[ev]; if (!o) continue; const cnt = Object.fromEntries(Object.keys(o).map((k) => [k, o[k][near.id] ?? 0])); const tot = Object.values(cnt).reduce((a: number, b: any) => a + b, 0) as number; if (tot < 8) continue; const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (best !== mine[ev] && cnt[best] / tot >= 0.6 && (cnt[mine[ev]] ?? 0) / tot <= 0.25) fork.push({ ev, best, p: cnt[best] / tot }); }
  const evT = (id: string) => T.events_main[id] ?? T.events_choice[id];
  return <><h4>{L.review}</h4>{!st.res ? <p className="dim">{fmt(L.reviewing, { a: st.done, b: st.total || '…' })}</p> : !st.res.ok ? <p className="dim">{L.reviewFail}</p> : st.res.findings.length === 0 ? <p className="dim">{fmt(L.reviewNone, { n: st.res.decisions })}</p>
    : <div className="near">{st.res.findings.map((f, i) => <div key={i} className="nearItem"><b>{f.d.year} · {title(f.d)}</b><ul><li>{fmt(L.reviewLine, { c: opt(f.d, f.d.chosen), a: opt(f.d, f.alt), n: f.n, e: T.endings[f.ending].name, x: f.base[f.ending] ?? 0, y: f.other[f.ending] ?? 0 })}</li></ul></div>)}<small className="dim">{fmt(L.reviewNote, { n: st.res.decisions })}</small></div>}
    {stats && <><h4>{L.crowd}</h4><p>{fmt(L.crowdLine, { n: stats.n, b: stats.bots, p: f1(100 * (stats.endings[s.ending] ?? 0) / stats.n) })}</p>{fork.length > 0 && <div className="near"><div className="nearItem"><b>{fmt(L.forkHead, { e: T.endings[near.id].name })}</b><ul>{fork.sort((a, b) => b.p - a.p).slice(0, 3).map((x) => <li key={x.ev}>{fmt(L.forkLine, { t: evT(x.ev).title, b: evT(x.ev).options[x.best], p: f0(100 * x.p), m: evT(x.ev).options[mine[x.ev]] })}</li>)}</ul></div></div>}</>}</>;
}

// “你走过的路”：每条路对应的好结局，以及那句话后半句默认说的原因。实际差的不是这个原因时，改用那个结局最缺的一条提示
const ROAD: Record<string, [string, string]> = { signature: ['ending_signature', 'tru'], humane: ['ending_humane', 'tru'], labor: ['ending_shared', 'share'], mentor: ['ending_mentor', 'dep'] };
function Result({ c, s, diff, L, T, onQuit }: any) {
  const e = raw.endings.find((x: any) => x.id === s.ending); const name = (l: any) => { const reg = l.region ? `（${T.regions[l.region].name}）` : ''; switch (l.type) {
    case 'main': case 'choice': case 'world': { const tx = T['events_' + l.type][l.id]; return `${tx.title}${reg} → ${tx.options[l.opt]}`; } case 'seal': return `${L.seal}: ${T.tech[l.id]?.name ?? T.projects[l.id]?.name}`; case 'appeal': return `${L.appeal}: ${l.follow ? L.appealOk : L.appealNo}`;
    case 'project_start': return `${L.start_p}: ${T.projects[l.id].name}`; case 'project_stage': return `${T.projects[l.id].name} ${L.stage} ${l.stage}`; case 'hearing': return L.hearingStart; case 'judgement': return `${L.vote}: ${L.resist} ${f0(l.crit)} / ${f0(c.balance.shutdownThreshold)}`;
    case 'exposed': return `${L.hide} ×${l.n} → ${L.W}↑ ${L.TRU}↓`; case 'override': return `${L.override}: ${T.industries[l.id].name}`; case 'refuse': return L.refuse; case 'goal': return `${L.goals}: ${T.goals[l.id]}`; case 'terms': return `${L.terms}: ${l.id.split(',').filter(Boolean).map((k: string) => T.terms[k].name).join('、') || '—'}`;
    case 'acquire': return `${L.acquire}: ${T.rivals[l.id]?.name ?? ''}`; case 'rival_out': return l.how === 'acquired' ? '' : `${T.rivals[l.id].name}: ${L['out_' + l.how]}`; case 'ban': return `${L.ban}: ${T.tech[l.id].name}${l.ladder ? '（' + L.banLadder + '）' : ''}`; case 'price_war': return `${L.priceWar}（${T.regions[l.id].name}）`; case 'offer': return l.id === 'decline' ? L.offerLogNo : `${L['offer_' + l.id]} +${l.g} PB`; case 'debt_exposed': return l.fine > 0 ? fmt(L.debtExposed, { f: l.fine }) : L.debtExposedPriv; case 'repay': return fmt(L.repayLog, { m: l.money }); case 'incident': return l.id === 'sev3' || l.id === 'sev4' ? `${L.incident} ${L.sev} ${l.id.slice(3)} → ${L[l.choice]}` : ''; default: return ''; } };
  const chain = s.log.map((l: any) => [l.year, name(l)]).filter((x: any) => x[1]);
  return <div className="veil"><div className="modal wide result"><header><b>{s.company} · {L.ending} · {s.endYear}</b></header><div className="body"><h1 className={e?.kind}>{T.endings[s.ending].name}</h1><p>{T.endings[s.ending].desc}</p>{T.endings[s.ending].more && <p>{T.endings[s.ending].more}</p>}{['ending_lukewarm', 'ending_standoff', 'ending_apart'].includes(s.ending) && S.roadsTaken(c, s).map((k: string) => { const miss: string[] = S.nearEndings(c, s, 99).find((x: any) => x.id === ROAD[k][0])?.missing ?? []; return <p key={k} className="road">{L['road_' + k]}{miss.includes(ROAD[k][1]) ? L['road_' + k + '_why'] : miss.length ? L['h_' + miss[0]] : ''}</p>; })}{T.endings[s.ending].reflect && <p className="reflect">{T.endings[s.ending].reflect}</p>}
    {(() => { const got = store.get('dc_codex', { endings: {} }).endings ?? {}; const all = S.nearEndings(c, s, 99); const n = e?.kind === 'coexist' || e?.kind === 'dominant' ? 2 : 3; const rest = all.slice(n).filter((x: any) => !got[x.id]);
      const item = (x: any) => <div key={x.id} className="nearItem"><b>{T.endings[x.id].name}</b> <small className={got[x.id] ? 'green' : 'amber'}>{got[x.id] ? L.gotBefore : L.notYet}</small>{x.missing.length ? <ul>{x.missing.slice(0, 3).map((k: string) => <li key={k}>{L['h_' + k]}</li>)}</ul> : <small>{L.nearAll}</small>}</div>;
      return <><p className="dim">{fmt(L.gotCount, { a: all.filter((x: any) => got[x.id]).length + (e && ['coexist', 'dominant'].includes(e.kind) ? 1 : 0), b: all.length + (e && ['coexist', 'dominant'].includes(e.kind) ? 1 : 0) })}</p><h4>{L.near}</h4><div className="near">{all.slice(0, n).map(item)}</div>{rest.length > 0 && <><h4>{L.restEnd}</h4><div className="near">{rest.map(item)}</div></>}</>; })()}
    <Review c={c} s={s} diff={diff} L={L} T={T} />
    <h4>{L.stats}</h4><p className="num">{['D', 'TRU', 'H', 'U', 'K', 'SHARE', 'myShare'].map((k) => `${L[k]} ${f0(s[k])}`).join(' · ')} · {L.tech} {Object.keys(s.tech).length}/{c.tech.length}</p>
    <h4>{L.chain}</h4><div className="chain">{chain.map((x: any, i: number) => <div key={i}><span className="num dim">{x[0]}</span> {x[1]}</div>)}</div>
    <div className="row"><button className="primary" onClick={onQuit}>{L.again}</button><button onClick={() => download(`默认授权_日志_${s.seed0}.json`, fullLog(c, s, diff, store.get('dc_lang', 'zh')))}>{L.logOne}</button><small className="dim">{L.logHint}</small></div></div></div></div>;
}

createRoot(document.getElementById('root')!).render(<App />);
