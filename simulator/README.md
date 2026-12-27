# 默认授权 · 数值原型

- `data/`：数值（行业、地区、科技、事件、结局、`balance.json` 全部系数）
- `text/zh/`、`text/en/`：中英文文案，键与 `data/` 的 id 一一对应
- `src/sim/sim.ts`：模拟层；`src/sim/bots.ts`：自动打法
- `tools/batch.ts`：批量推演　`node tools/batch.ts 100 expand,care`
- `tools/trace.ts`：看单局　`node tools/trace.ts care 1000`
- `tools/tri.ts`：三问打法批量推演　`node tools/tri.ts 12 steps`
- `tools/tune.ts`：目标驱动搜参（目标表在文件里的 STD、HARD、RICH）　`node tools/tune.ts 80 6`，结果在 `out/tune_best.json`
- `tools/build-web.mjs`：生成 `out/推演工具_v0.7.0.html`（单文件，双击打开）
- `tools/gen_tables.py`：从 JSON 生成《内容总表.md》

需要 Node 22.6 以上。
