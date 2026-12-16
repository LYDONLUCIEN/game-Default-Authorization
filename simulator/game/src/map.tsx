// 灰盒地图：每个大区一个方块。青色越亮 = 你的使用率越高；品红 = 对手；橙色边 = 失业压力高。
import { useEffect, useRef } from 'react';
import { Application, Graphics, Text, Container } from 'pixi.js';
export const LAYOUT: Record<string, [number, number, number, number]> = {
  na: [40, 80, 230, 150], latam: [150, 260, 150, 200], isl: [330, 400, 70, 50], neu: [440, 20, 130, 70], weu: [420, 100, 120, 100], eeu: [550, 100, 130, 100],
  me: [560, 210, 120, 90], af: [430, 215, 120, 230], ea: [760, 90, 170, 130], sa: [690, 230, 100, 120], sea: [800, 240, 130, 90], oce: [830, 360, 140, 90],
};
export type Orb = { id: number; ri: number; x: number; y: number; value: number; born: number };
type Props = { regions: any[]; names: (id: string) => string; view: () => { mine: number[]; rival: number[]; u: number[]; entered: boolean[]; selected: number; orbs: Orb[]; now: number; mode: string; reg: number[]; tag: string[]; home: number; rivalColor: number[] }; onSelect: (ri: number) => void; onOrb: (id: number) => void };
export function MapView({ regions, names, view, onSelect, onOrb }: Props) {
  const host = useRef<HTMLDivElement>(null); const cb = useRef({ view, onSelect, onOrb, names }); cb.current = { view, onSelect, onOrb, names };
  useEffect(() => {
    const app = new Application(); let dead = false; let cleanup = () => {};
    (async () => {
      await app.init({ resizeTo: host.current!, background: 0x060a1c, antialias: true }); if (dead) { app.destroy(true); return; }
      host.current!.appendChild(app.canvas); const root = new Container(); app.stage.addChild(root);
      const base = new Graphics(), flow = new Graphics(), orbG = new Container(); root.addChild(base, flow, orbG);
      const labels = regions.map((r) => { const t = new Text({ text: '', style: { fill: 0xe8f1fa, fontSize: 13, fontFamily: 'sans-serif' } }); root.addChild(t); return t; });
      const hits = regions.map((r, ri) => { const [x, y, w, h] = LAYOUT[r.id]; const g = new Graphics().rect(x, y, w, h).fill({ color: 0xffffff, alpha: 0.001 }); g.eventMode = 'static'; g.cursor = 'pointer'; g.on('pointertap', () => cb.current.onSelect(ri)); root.addChildAt(g, 1); return g; });
      const dots = regions.map((r) => { const [x, y, w, h] = LAYOUT[r.id]; let sd = r.id.charCodeAt(0) * 131 + r.id.length * 17; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; }; return Array.from({ length: 60 }, () => [x + 8 + rnd() * (w - 16), y + 8 + rnd() * (h - 16)]); });
      const orbSprites = new Map<number, Graphics>(); let t = 0;
      app.ticker.add((tk) => {
        t += tk.deltaMS / 1000; const v = cb.current.view(); const sc = Math.min(app.screen.width / 1000, app.screen.height / 480); root.scale.set(sc); root.x = (app.screen.width - 1000 * sc) / 2; root.y = (app.screen.height - 480 * sc) / 2;
        base.clear(); flow.clear(); flow.visible = v.mode === 'mine';
        regions.forEach((r, ri) => { const [x, y, w, h] = LAYOUT[r.id];
          base.rect(x, y, w, h).fill({ color: 0x0b1533 });
          if (v.mode === 'mine') { if (v.rival[ri] > 0.005) base.rect(x, y, w, h).fill({ color: 0xff4fa3, alpha: Math.min(0.45, v.rival[ri] * 0.9) });
            if (v.mine[ri] > 0.001) base.rect(x, y, w, h).fill({ color: 0x3fe0ff, alpha: Math.min(0.75, 0.08 + v.mine[ri] * 1.6) });
            const n = Math.min(60, Math.round(v.mine[ri] * 160)); for (let k = 0; k < n; k++) base.circle(dots[ri][k][0], dots[ri][k][1], 1.6).fill({ color: 0xbff6ff, alpha: 0.5 + 0.4 * Math.sin(t * 2 + k) }); }
          else if (v.mode === 'rival') base.rect(x, y, w, h).fill({ color: v.rivalColor[ri], alpha: Math.min(0.85, 0.05 + v.rival[ri] * 1.6) });
          else base.rect(x, y, w, h).fill({ color: 0x8a5cff, alpha: Math.min(0.85, v.reg[ri] * 0.7) });
          if (ri === v.home) base.rect(x + 3, y + 3, w - 6, h - 6).stroke({ color: 0xffffff, alpha: 0.5, width: 1 });
          base.rect(x, y, w, h).stroke({ color: ri === v.selected ? 0x3fe0ff : v.u[ri] > 40 ? 0xff8a3d : 0x2a4c9a, width: ri === v.selected ? 3 : v.u[ri] > 40 ? 2 : 1 });
          labels[ri].text = cb.current.names(r.id) + '\n' + v.tag[ri]; labels[ri].x = x + 6; labels[ri].y = y + 4; });
        // 数据线：已进入的地区之间
        const en = regions.map((_, i) => i).filter((i) => v.entered[i]);
        for (let a = 0; a < en.length; a++) for (let b = a + 1; b < en.length; b++) { if ((a + b) % 2 && en.length > 4) continue; const A = LAYOUT[regions[en[a]].id], B = LAYOUT[regions[en[b]].id]; const x1 = A[0] + A[2] / 2, y1 = A[1] + A[3] / 2, x2 = B[0] + B[2] / 2, y2 = B[1] + B[3] / 2; const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 40;
          flow.moveTo(x1, y1).quadraticCurveTo(mx, my, x2, y2).stroke({ color: 0x3fe0ff, alpha: 0.18, width: 1 });
          const p = (t * 0.25 + a * 0.37 + b * 0.11) % 1; const q = (a + b) % 3 === 0 ? 1 - p : p; const px = (1 - q) * (1 - q) * x1 + 2 * (1 - q) * q * mx + q * q * x2, py = (1 - q) * (1 - q) * y1 + 2 * (1 - q) * q * my + q * q * y2; flow.circle(px, py, 2).fill({ color: 0xffffff, alpha: 0.9 }); }
        // 光球
        const live = new Set(v.orbs.map((o) => o.id));
        for (const [id, g] of orbSprites) if (!live.has(id)) { orbG.removeChild(g); g.destroy(); orbSprites.delete(id); }
        for (const o of v.orbs) { let g = orbSprites.get(o.id); if (!g) { g = new Graphics().circle(0, 0, 13).fill({ color: 0xffc857 }).circle(0, 0, 18).stroke({ color: 0xffc857, alpha: 0.5, width: 2 }); g.eventMode = 'static'; g.cursor = 'pointer'; const id = o.id; g.on('pointertap', (e) => { e.stopPropagation(); cb.current.onOrb(id); }); g.x = o.x; g.y = o.y; orbG.addChild(g); orbSprites.set(o.id, g); }
          const age = (v.now - o.born) / 1000; g.alpha = age > 15 ? 0.35 + 0.35 * Math.abs(Math.sin(t * 6)) : 1; g.scale.set(1 + 0.12 * Math.sin(t * 4 + o.id)); }
      });
      cleanup = () => app.destroy(true, { children: true });
    })();
    return () => { dead = true; cleanup(); };
  }, []);
  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />;
}
