import { readFileSync } from 'node:fs';
import type { Content } from './sim.ts';
export function loadContent(root: string): Content { const j = (f: string) => JSON.parse(readFileSync(`${root}/data/${f}.json`, 'utf8'));
  return { balance: j('balance'), regions: j('regions'), industries: j('industries'), tech: j('tech'), projects: j('projects'), world: j('events_world'), choice: j('events_choice'), main: j('events_main'), incidents: j('incidents'), routes: j('routes'), terms: j('terms'), rivals: j('rivals'), difficulty: j('difficulty'), laws: j('laws'), regEvents: j('events_reg') }; }
