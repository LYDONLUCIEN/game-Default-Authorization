// 浏览器端加载内容：数值来自 data/，文案来自 text/zh 和 text/en
import type { Content } from '../../src/sim/sim.ts';
const data = import.meta.glob('../../data/*.json', { eager: true, import: 'default' }) as Record<string, any>;
const zh = import.meta.glob('../../text/zh/*.json', { eager: true, import: 'default' }) as Record<string, any>;
const en = import.meta.glob('../../text/en/*.json', { eager: true, import: 'default' }) as Record<string, any>;
const pick = (m: Record<string, any>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k.split('/').pop()!.replace('.json', ''), v]));
const D = pick(data);
export const content: Content = JSON.parse(JSON.stringify({ balance: D.balance, regions: D.regions, industries: D.industries, tech: D.tech, projects: D.projects, world: D.events_world, choice: D.events_choice, main: D.events_main, incidents: D.incidents, routes: D.routes, terms: D.terms, rivals: D.rivals, difficulty: D.difficulty, laws: D.laws, regEvents: D.events_reg }));
export const raw = D;
export const TEXT: Record<string, Record<string, any>> = { zh: pick(zh), en: pick(en) };
export type Lang = 'zh' | 'en';
