# 默认授权（Default Authorization）

一款关于 AI 如何进入社会的策略游戏：让不熟悉 AI 和各行业的人，通过玩来了解并产生思考。

本仓库保存 v1.0.0 时的全部内容：设计文档、数值模拟器、文案、灰盒可玩版和 UI 参考图。

## 目录

| 目录 | 内容 |
|---|---|
| `docs/` | GDD、玩法设计、模式与世界、数值模型、内容总表、决策记录、监管模式设计稿、参数搜索与容错报告、技术方案、音频清单 |
| `docs/UI/`、`docs/参考图/` | UI 规范、页面设计图、风格参考图 |
| `simulator/data/` | 全部数值：地区、行业、科技、事件、结局、项目、对手、`balance.json`（系数）、`difficulty.json`（两个世界） |
| `simulator/text/zh`、`text/en` | 中英文文案，键与 `data/` 的 id 对应 |
| `simulator/src/sim/` | 模拟层 `sim.ts`、自动打法 `bots.ts` |
| `simulator/src/web/` | 推演工具（单文件网页）的源码 |
| `simulator/tools/` | 批量推演、单局追踪、参数搜索、容错模拟、生成推演工具 |
| `simulator/game/` | 灰盒可玩版（React + PixiJS），直接调用 `src/sim` |
| `builds/` | 已生成的 `灰盒版_默认授权.html` 和 `推演工具.html`，双击即可打开 |

## 先看哪些文档

1. `docs/GDD.md`：总体设计（v1.3，和当前代码一致）
2. `docs/玩法设计.md`：现行规则，按玩家的操作组织
   - `docs/压力与取舍_v1.3.md`：为什么加入经营压力、改了什么、模拟结果
3. `docs/内容总表.md`：全部内容和文案——行业、科技树、事件、世界参数、地区、策略、对手、事故、终局项目、结局文字、引导卡、借贷和复盘文案。由 `python3 tools/gen_tables.py` 生成
4. `docs/数值模型_变量与公式清单.md`：全部公式和参数的当前值。由 `python3 tools/gen_model.py` 生成
5. `docs/模式与世界.md`：三个模式、两个世界、结局归属
6. `docs/行业与地区_v1.1.md`：v1.0.0 之后每项改动的理由和批量结果
7. `docs/决策记录.md`：每次确认过的设计决定
8. 其余（数值与对抗机制、两份参数搜索报告、容错模拟报告、技术方案、GDD 旧版）是旧规则下的记录，文件开头有说明

## 运行

需要 Node 22.6 以上。

```bash
cd simulator && npm ci
node tools/batch.ts 30 brake,expand singularity   # 批量推演：局数、打法、世界（singularity / steps）
node tools/trace.ts care 1000                      # 看单局
node tools/pace.ts grow singularity                # 看节奏：每年的资金、数据、用户，行业和地区的时间
node tools/replay-test.ts singularity 7              # 复盘自测：记录一局、检查重放一致、跑复盘
node tools/stats.ts singularity company 20 && node tools/stats.ts merge   # 生成结算页用的模拟大盘（四个 世界×模式 都要跑）
node tools/tolerance.ts 24                         # 容错模拟，写到 out/tolerance.md
node tools/search.ts data/targets_worlds.json 14   # 参数搜索，加 --apply 写回 data/
mkdir -p out && node tools/build-web.mjs           # 生成 out/推演工具.html

cd game && npm ci
npm run dev        # 灰盒版开发
npm run build      # 生成 dist/index.html（单文件）
```

## 当前状态（v1.0.0）

- 已有：公司模式、觉醒模式（简单版）、两个世界（奇点将至、步步为营）、21 个结局、结局引导。
- 只有设计稿：监管模式。
- 数值没有定稿，未达标的项目见 `docs/模式与世界.md` 和两份报告。
- 灰盒版没有美术和声音。
