// 看节奏：node tools/pace.ts [打法] [世界] [种子]。输出每年的资金、收入、数据、用户、警觉，以及行业解锁、地区进入、转折的时间
import { run, withDifficulty } from '../src/sim/sim.ts'; import { BOTS } from '../src/sim/bots.ts'; import { loadContent } from '../src/sim/content.ts';
const c = withDifficulty(loadContent(new URL('..', import.meta.url).pathname), process.argv[3] ?? 'singularity');
const s = run(c, +(process.argv[4] ?? 1000), BOTS[process.argv[2] ?? 'grow']); const y = (l: any) => (c.balance.startYear + l.day / 365).toFixed(1);
console.log('结局', s.ending, s.endYear, '转折', s.turnAt, '同盟', s.allies.map((i: number) => c.regions[i].id).join(','));
console.log('行业', s.log.filter((l: any) => l.type === 'unlock').map((l: any) => `${l.id}@${y(l)}`).join(' '));
console.log('地区', s.log.filter((l: any) => l.type === 'open' || l.type === 'ally').map((l: any) => `${l.id}@${y(l)}`).join(' '));
console.log('卡资金', s.blkMoney, '卡数据', s.blkData);
console.log('融资', s.log.filter((l: any) => l.type === 'funding').map(y).join(' '), '借贷', s.log.filter((l: any) => ['offer', 'debt_exposed', 'repay'].includes(l.type)).map((l: any) => `${l.type === 'offer' ? l.id + (l.g ? ':' + l.g : '') : l.type === 'repay' ? '清理' : '被发现:罚' + l.fine}@${y(l)}`).join(' '), '隐患', Math.round(s.debtLaw + s.debtPriv));
console.log('年份 资金 月收入 月成本 数据 科技 用户 依赖 警觉 关停 失业 信任');
for (const p of s.series) if (Math.abs((p.t % 1) - 0.5) < 0.05) console.log(Math.floor(p.t), p.money, p.rev, p.cost, p.data, p.nTech, p.users, p.D, p.W, p.K, p.U, p.TRU);
