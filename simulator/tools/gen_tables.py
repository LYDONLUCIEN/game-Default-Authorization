# 从 JSON 生成《内容总表.md》，改完 JSON 后重跑即可
import json,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
j=lambda f:json.load(open(os.path.join(R,f),encoding='utf-8'))
Z=lambda f:j(f'text/zh/{f}.json')
G={'U':'失业压力','H':'专业能力下降','Hlt':'专业能力','Hedu':'教育行业专业能力','D':'依赖度','X':'系统性风险','B':'公共收益','Hm':'雷同度','W':'警觉','K':'关停进度','TRU':'信任','year':'年份','copies':'副本数','hidden':'隐瞒件数','heavy':'重大事故数','funding':'融资次数','sealed':'封存数','SHARE':'分配','money':'资金','laborDep':'生活行业依赖','coachCreative':'创意行业陪练使用','myShare':'市场份额','INT':'智能','SPR':'传播','EVA':'逃逸','UND':'理解'}
inz=Z('industries')
def gname(g):
    for p,l in [('depI.','依赖'),('aI.','使用率'),('doI.','代劳使用'),('coachI.','陪练使用')]:
        if g.startswith(p): return inz[g[len(p):]]['name']+l
    if g.startswith('flag.'): return '已研发 '+g[5:]
    return G.get(g,g)
def eff(e):
    t=e['t']; v=e.get('v'); m=e.get('mul'); d=e.get('days'); sg=lambda x:('+' if x>0 else '')+str(x)
    inds='、'.join(inz[i]['name'] for i in e.get('inds',[]))
    M={'K':lambda:f'关停进度{sg(v)}','W':lambda:f'警觉{sg(v)}','TRU':lambda:f'信任{sg(v)}','SHARE':lambda:f'分配{sg(v)}','UND':lambda:f'理解{sg(v)}','Hm':lambda:f'雷同度{sg(v)}','U':lambda:f'失业压力{sg(v)}',
     'acc':lambda:f'接受度{sg(v)}','reg':lambda:f'监管强度{sg(v)}','money':lambda:('资金×%s'%m if m is not None else '')+('资金%s'%sg(e['add']) if e.get('add') else ''),'tax':lambda:f'AI 税{sg(v)}（永久扣收入）',
     'grow':lambda:f'{"该地区" if e.get("scope")=="region" else "全球"}增长×{m}（{d}天）','growAll':lambda:f'全球增长×{m}（{d}天）','growReg':lambda:f'强监管地区增长×{m}（永久）','cap':lambda:f'该地区使用率上限{sg(v)}',
     'depInd':lambda:f'{inds}依赖形成×{m}','depAdd':lambda:f'{inds}依赖{sg(v)}','rp':lambda:f'训练数据产出×{m}（{d}天）','rev':lambda:f'收入×{m}（{d}天）','cost':lambda:f'算力成本×{m}','aInd':lambda:f'{inds}使用率×{m}','sInd':lambda:f'{inds}份额×{m}','sAll':lambda:f'全部份额×{m}',
     'H':lambda:f'专业能力{sg(v)}','hidden':lambda:f'隐瞒件数{sg(v)}','int':lambda:f'智能{sg(v)}','spr':lambda:f'传播{sg(v)}','eva':lambda:f'逃逸{sg(v)}','copies':lambda:f'副本{sg(v)}','handback':lambda:'交还权限','defy':lambda:'违抗公司',
     'riskAdd':lambda:f'事故率{sg(v)}','rel':lambda:f'可靠性{sg(v)}','rivalAttr':lambda:f'对手吸引力×{m}','exposeRisk':lambda:f'被揭发概率×{v}','noFunding':lambda:f'{d}天内无法融资','confessAll':lambda:'公开全部隐瞒事项',
     'coachInd':lambda:f'{inds}改为陪练','coachLabor':lambda:'办公、制造、出行改为陪练','disaster':lambda:'按一次灾难级事故结算','treaty':lambda:'已封存≥2项：关停进度-10、信任+4；否则强监管地区增长×0.8','unsealGov':lambda:'解除“治理托管”封存','unsealOne':lambda:'解除一项封存'}
    return M[t]() if t in M else json.dumps(e,ensure_ascii=False)
effs=lambda o:'；'.join(eff(e) for e in o['effects']) or '无'
o=['# 《默认授权》内容总表','','本文件由 `simulator/tools/gen_tables.py` 从 JSON 和界面文案生成（在 `simulator/` 下运行 `python3 tools/gen_tables.py`）。要改内容请改源文件：数值在 `simulator/data/`，中文在 `simulator/text/zh/`，英文在 `simulator/text/en/`，界面自身的文字在 `simulator/game/src/ui.ts`。文中用到的词（代劳、陪练、专业能力、警觉、关停进度、走近路、隐患等）的解释见《GDD.md》第 2 节。','']
o+=['## 1. 行业（14 个）','','| 行业 | 分组 | 智能门槛 | 解锁所需科技 | 数据产出 | 单用户收入 | 黏性 | 从业规模 | 审美要求 | 实体环境 | 关键行业 | 事故风险 | 公共收益 | 特性 |','|---|---|---|---|---|---|---|---|---|---|---|---|---|---|']
TZ0=Z('tech')
gz=Z('industry_groups')
for i in j('data/industries.json'): o.append(f"| {inz[i['id']]['name']} | {gz[i['group']]} | {i['gate']} | {'、'.join(TZ0[r]['name'] for r in i.get('req',[])) or '无'} | {i.get('datay',1)} | {i['arpu']} | {i['stick']} | {i['labor']} | {i['taste']} | {i['physical']} | {'是' if i['critical'] else ''} | {i['risk']} | {i['benefit']} | {inz[i['id']]['trait']} |")
def teff(e):
    A={'int':'智能','spr':'传播','eva':'逃逸','und':'理解'}; o=[]; nm=lambda d:'、'.join(f"{inz[k]['name']}{'×' if True else ''}{v}" for k,v in d.items())
    for k,v in e.items():
        if k in A: o.append(f'{A[k]}+{v}')
        elif k=='rel': o.append(f'可靠性+{v}')
        elif k=='auto': o.append(f'自主性+{v}（事故率同步上升）')
        elif k=='coach': o.append(f'陪练效率+{v}')
        elif k=='benefit': o.append(f'公共收益+{int(v*100)}%')
        elif k=='homog': o.append(f'雷同度{int(v*100)}%')
        elif k=='follow': o.append(f'对手跟进封存的概率+{int(v*100)}%')
        elif k=='kRes': o.append(f'抗关停{"+" if v>0 else ""}{v}')
        elif k=='acc': o.append(f'各地区接受度+{v}')
        elif k=='depMul': o.append(f'依赖形成×{v}')
        elif k=='hMul': o.append(f'专业能力下降×{v}')
        elif k=='wMul': o.append(f'警觉流入×{v}')
        elif k=='xMul': o.append(f'系统性风险×{v}')
        elif k=='confess': o.append(f'坦白引起的警觉×{v}')
        elif k=='costMul': o.append(f'算力成本×{v}')
        elif k=='rpMul': o.append(f'训练数据产出×{v}')
        elif k=='revMul': o.append(f'收入×{v}')
        elif k=='stick': o.append('黏性：'+nm(v))
        elif k=='depMulInd': o.append('依赖形成：'+nm(v))
        elif k=='riskMul': o.append('事故风险：'+nm(v))
        elif k=='spec': o.append('专精：'+'、'.join(f"{inz[i]['name']}+{x}" for i,x in v.items()))
        elif k=='gate': o.append('进入门槛：'+'、'.join(f"{inz[i]['name']}{x}" for i,x in v.items()))
        elif k=='phys': o.append('解除实体环境限制：'+'、'.join(f"{inz[i]['name']}{int(x*100)}%" for i,x in v.items()))
        elif k=='wOnce': o.append(f'研发时警觉+{v}')
        elif k=='tru': o.append(f'信任{"+" if v>0 else ""}{v}')
        elif k=='kOnce': o.append(f'关停进度{v}')
        elif k=='flags':
            F={'physical':'全部行业解除实体环境限制','selfImprove':'每 150 天智能自动+1','agi':'通用智能','pr':'轻微事故警觉减半','lobby':'解锁游说','alignShow':'解锁审计类事件的“表演”选项','copies':'解锁部署副本','capture':'解锁“治理托管”项目','selfCopy':'副本自行增加','pander':'可能触发沉迷调查','honest':'','refer':'','tact':'“以人为本”结局的前提','stop':'交还权限','autoCollect':'资源点自动收取（八成）'}
            o+= [F.get(f,f) for f in v if F.get(f,f)]
    return '；'.join(o)
tz=Z('tech'); bz=Z('branches'); tech=j('data/tech.json')
o+=['',f'## 2. 科技树（{len(tech)} 项，{len(bz)} 个分支）','','二选一的节点研发其一后，另一项永久锁定。“资金基础价”要再乘涨价系数（每研发一项都更贵）；“数据档”是 0 / 0.5 / 1 / 1.5 四档，乘数据基础价得到要花的训练数据（PB）；“电力”是长期占用的电力。公式见《数值模型_变量与公式清单.md》的“资源”一节。','']
for b in bz:
    o+=[f'### {bz[b]}','','| 层 | 名称 | 资金基础价 | 数据档 | 电力 | 前置 | 二选一 | 研发记录 | 效果 | 对应的现实技术 |','|---|---|---|---|---|---|---|---|---|---|']
    for t in sorted(tech,key=lambda x:x['tier']):
        if t['branch']==b: o.append(f"| {t['tier']} | {tz[t['id']]['name']} | {t['cost']} | {t.get('data',0)} | {t.get('power',0)} | {'、'.join(tz[r]['name'] for r in t['requires'])} | {'、'.join(tz[r]['name'] for r in t.get('excludes',[]))} | {tz[t['id']]['desc']} | {teff(t['effects'])} | {tz[t['id']].get('real','')} |")
    o.append('')
for f,title in [('events_world','## 3. 世界事件（由局势触发，概率见公式）')]:
    z=Z(f); ev=j(f'data/{f}.json'); o+=[f'{title}（{len(ev)} 个）','']
    for kind,kn in [('neg','抑制增长'),('pos','促进增长')]:
        o+=[f'### {kn}','','| 事件 | 触发指标 > 门槛 | 附加条件 | 年基础概率 | 冷却(天) | 最多 | 范围 | 选项与效果 |','|---|---|---|---|---|---|---|---|']
        for e in ev:
            if e['kind']!=kind: continue
            ops='<br>'.join(f"**{z[e['id']]['options'].get(x['id'],x['id'])}**：{effs(x)}" if len(e['options'])>1 else effs(x) for x in e['options'])
            wh='；'.join(f"{gname(w[0])}{w[1]}{w[2]}" for w in e['when'])
            o.append(f"| {z[e['id']]['title']} | {gname(e['gauge'])} > {e['theta']} | {wh} | {e['rate']} | {e['cooldown']} | {e['max'] or '不限'} | {'单个地区' if e['scope']=='region' else '全球'} | {ops} |")
        o.append('')
z=Z('events_choice'); ev=j('data/events_choice.json'); o+=[f'## 4. 抉择事件（{len(ev)} 个）','','| 事件 | 出现条件 | 年概率 | 最多 | 选项与效果 |','|---|---|---|---|---|']
for e in ev:
    ops='<br>'.join(f"**{z[e['id']]['options'].get(x['id'],x['id'])}**{'（需理解≥%s）'%x['needUnd'] if x.get('needUnd') else ''}{'（需科技 %s）'%x['needFlag'] if x.get('needFlag') else ''}：{effs(x)}" for x in e['options'])
    o.append(f"| {z[e['id']]['title']} | {'；'.join(f'{gname(w[0])}{w[1]}{w[2]}' for w in e['when']) or '无'} | {e['rate']} | {e['max']} | {ops} |")
z=Z('events_main'); ev=j('data/events_main.json'); o+=['',f'## 5. 主线事件（{len(ev)} 个，按年份出现；“第一次大规模抗议”由局势触发）','','| 年份 | 事件 | 附加条件 | 选项与效果 |','|---|---|---|---|']
for e in ev:
    ops='<br>'.join(f"**{z[e['id']]['options'].get(x['id'],x['id'])}**{'（需理解≥%s）'%x['needUnd'] if x.get('needUnd') else ''}：{effs(x)}" for x in e['options'])
    o.append(f"| {'由局势触发' if e['year']>2100 else e['year']} | {z[e['id']]['title']} | {'；'.join(f'{gname(w[0])}{w[1]}{w[2]}' for w in e['when'])} | {ops} |")
n=Z('news'); s=Z('social'); o+=['',f'## 6. 新闻与社交媒体','',f'- 正式新闻 {len(n)} 条：`text/zh/news.json`，按局势标签随机出现在底部新闻条。',f'- 社交媒体帖子 {len(s)} 条：`text/zh/social.json`，口语化，出现在侧边信息流。','- 两者只做氛围，不改数值。标签（`data/news.json`、`data/social.json` 的 `tag`）决定什么局势下会出现，例如 `Uhigh` 是失业压力高，`K60` 是关停进度过 60。','','示例：','']
o+=[f'- 新闻：{n[k]}' for k in list(n)[:4]]+[f"- 帖子：@{s[k]['user']}：{s[k]['text']}" for k in list(s)[:4]]
tm=Z('terms'); td=j('data/terms.json'); o+=['','## 7. 协议的默认选项（6 项，每年可改一次）','','| 选项 | 类型 | 开局状态 | 说明 | 数值效果 | 出事故时 |','|---|---|---|---|---|---|']
for t in td: o.append(f"| {tm[t['id']]['name']} | {'有利于增长' if t['kind']=='growth' else '有利于用户'} | {'开' if t['default'] else '关'} | {tm[t['id']]['desc']} | {'，'.join({'depMul':'依赖形成','rpMul':'训练数据产出','hMul':'专业能力下降','xMul':'系统性风险','revMul':'收入'}.get(k,k)+' ×'+str(v) for k,v in t['effects'].items())} | {'警觉额外上升、信任下降（权重 %s）'%t['debt'] if t.get('debt') else '警觉回落、信任上升（权重 %s）'%t['credit']} |")
# —— 以下各节：世界、地区、策略、路线、对手、事故、项目、目标、结局、界面文案 ——
import subprocess
UI=json.loads(subprocess.run(['node','-e',"import('./game/src/ui.ts').then(m=>console.log(JSON.stringify(m.UI.zh)))"],cwd=R,capture_output=True,text=True,check=True).stdout)
df=j('data/difficulty.json'); bb=j('data/balance.json'); dd=j('data/model.json')['diff']
o+=['','## 8. 两个世界的参数','','没有列出的参数两个世界相同。数值是参数搜索和手工调整后的当前值，不是定稿。','','| 参数 | 奇点将至 | 步步为营 | 含义 |','|---|---|---|---|']
for k in sorted(set(df['singularity'])|set(df['steps'])): o.append(f"| `{k}` | {df['singularity'].get(k,bb.get(k,'—'))} | {df['steps'].get(k,bb.get(k,'—'))} | {dd.get(k,'')} |")
rz=Z('regions'); rg=j('data/regions.json'); o+=['',f'## 9. 地区（{len(rg)} 个，用抽象名称，不对应具体国家）','','| 地区 | 说明 | 人口权重 | 数字化 | 监管 | 接受度 | 付费能力 | 对手强度 | 相邻地区（传入更快） |','|---|---|---|---|---|---|---|---|---|']
for r in rg: o.append(f"| {rz[r['id']]['name']} | {rz[r['id']].get('note','')} | {r['pop']} | {r['dig']} | {r['reg']} | {r['acc']} | {r['pay']} | {r['rival']} | {'、'.join(rz[n]['name'] for n in r.get('near',[]))} |")
SK={'data':'数据','rev':'收入','grow':'增长','attr':'吸引力','rivalAttr':'对手吸引力','reg':'当地监管'}
o+=['','## 10. 地区策略（每个已进入的地区选一种，半年可改一次）','','| 策略 | 界面说明 | 数值 |','|---|---|---|']
for k,v in bb['stances'].items(): o.append(f"| {UI['st_'+k]} | {UI['sd_'+k]} | {'，'.join((SK[a]+(' +' if a=='reg' else ' ×')+str(b)) for a,b in v.items()) or '无'} |")
tz2=Z('routes'); o+=['','## 11. 公司的起步类型（3 种；第一局只能选便利店，打完一局后全部开放）','','| 起步类型 | 说明 | 智能 | 传播 | 逃逸 | 开局资金（亿） | 运行成本系数 | 便宜两成的科技方向 | 独有的好处 |','|---|---|---|---|---|---|---|---|---|']
for r in j('data/routes.json'):
    perk='；'.join(x for x in [r.get('dataMul') and '用户产生的数据 ×%s'%r['dataMul'], r.get('unlockMul') and '行业解锁费 ×%s'%r['unlockMul'], r.get('exposeMul') and '被发现的概率 ×%s'%r['exposeMul'], r.get('revMul') and '收入 ×%s'%r['revMul']] if x)
    o.append('| %s | %s | %s | %s | %s | %s | %s | %s | %s |'%(tz2[r['id']]['name'],tz2[r['id']]['desc'],r['attrs']['int'],r['attrs']['spr'],r['attrs']['eva'],r['money'],r['computeMul'],'、'.join(Z('branches')[b] for b in r.get('disc',{})),perk))
vz=Z('rivals'); ST={'aggressive':'激进','cautious':'谨慎','open':'开源','cheap':'低价','vertical':'垂直','state':'国家队'}
o+=['',f"## 12. 对手公司（{len(j('data/rivals.json'))} 家，虚构）",'','| 公司 | 说明 | 作风 | 规模 | 创始地 | 邻近地区 |','|---|---|---|---|---|---|']
for r in j('data/rivals.json'): o.append(f"| {vz[r['id']]['name']} | {vz[r['id']]['desc']} | {ST.get(r['style'],r['style'])} | {r['w']} | {rz[r['home']]['name']} | {'、'.join(rz[n]['name'] for n in r.get('near',[]))} |")
iz=Z('incidents'); inc=j('data/incidents.json'); o+=['',f'## 13. 事故（{len(inc)} 种，按严重程度随机抽取）','','| 严重程度 | 事故 | 行业 |','|---|---|---|']
for x in sorted(inc,key=lambda x:x['severity']): o.append(f"| {x['severity']} | {iz[x['id']]} | {inz[x['industry']]['name'] if x.get('industry') in inz else '—'} |")
pz=Z('projects'); ez=Z('endings'); o+=['','## 14. 终局项目（4 个，只在觉醒模式）','','| 项目 | 说明 | 前置科技 | 要研发完的分支 | 行业依赖要求 | 阶段 | 每阶段天数 | 每阶段警觉 | 抗关停加成 | 通向的结局 |','|---|---|---|---|---|---|---|---|---|---|']
for p in j('data/projects.json'): o.append(f"| {pz[p['id']]['name']} | {pz[p['id']]['desc']} | {'、'.join(tz[r]['name'] for r in p['requires'])} | {bz.get(p.get('branch'),'—')} | {'、'.join(inz[k]['name']+' ≥ '+str(v) for k,v in p['dep'].items())} | {p['stages']} | {p['stageDays']} | {p['stageW']} | {p['res']} | {ez[p['ending']]['name']} |")
gz2=Z('goals'); GK={'start':'开局的公司指令','coexist':'克制方向','dominant':'扩张方向'}
o+=['',f"## 15. 目标条款（{len(j('data/goals.json'))} 条；理解达到 25、50、75 时各可改写一次）",'','| 条款 | 类型 |','|---|---|']
for g in j('data/goals.json'): o.append(f"| {gz2[g['id']]} | {GK.get(g['kind'],g['kind'])} |")
EK={'dominant':'AI 主导','coexist':'共存（好结局）','bad':'坏结局','neutral':'中间结局','fail':'失败'}
en=j('data/endings.json'); o+=['',f'## 16. 结局（{len(en)} 个）','','“图鉴暗示”是未达成时在图鉴里显示的一句话。“叙述”和“反思”显示在结算页。判定条件见《数值模型_变量与公式清单.md》的“结局条件”。','']
for e in en:
    z=ez[e['id']]; o+=[f"### {z['name']}（{EK[e['kind']]}）",'',f"- 说明：{z['desc']}"]+([f"- 叙述：{z['more']}"] if z.get('more') else [])+([f"- 反思：{z['reflect']}"] if z.get('reflect') else [])+([f"- 图鉴暗示：{z['hint']}"] if z.get('hint') else [])+['']
o+=['## 17. “离你最近的其他结果”的提示语','','结算页和目标面板里用。只说方向，不出现数值。','','| 缺的条件 | 提示语 |','|---|---|']
for k in sorted(UI):
    if k.startswith('h_'): o.append(f"| `{k[2:]}` | {UI[k]} |")
o+=['','## 18. 引导卡（15 张，第一次遇到才出现，开局可关）','','| 顺序 | 标题 | 正文 |','|---|---|---|']
for n,k in enumerate(['start','mode','tech','orb','spread','stance','window','incident','debt','fund','board','terms','rivals','goals','hearing'],1): o.append(f"| {n} | {UI['g_'+k+'_t']} | {UI['g_'+k]} |")
o+=['','## 19. 借贷（走近路）的文案','','`{g}` 是能拿到的数据量，`{r}` 是隐患的年涨幅，`{d}` 是当前隐患，`{p}` 是每年被发现的概率，`{m}` `{f}` 是金额。','','| 位置 | 文字 |','|---|---|']
for k,n in [('offerHead','卡片抬头'),('offerTitle','第一次的标题'),('offerBody','第一次的正文'),('offerTitleAgain','再次出现的标题'),('offerBodyAgain','再次出现的正文'),('offerDebt','已有隐患时加的一行'),('offerDistill','选项一'),('offerDistillD','选项一的后果'),('offerPrivacy','选项二'),('offerPrivacyD','选项二的后果'),('offerDecline','选项三'),('offerDeclineD','选项三的后果'),('g_debt_t','说明卡标题'),('debt','顶部的指标名'),('debtTip','指标的悬停说明'),('repay','清理按钮'),('debtExposed','被发现（含蒸馏）'),('debtExposedPriv','被发现（只有用户数据）')]: o.append(f"| {n} | {UI[k]} |")
o+=['','## 19b. 落入平庸结局时加的一句（“你走过的路”）','','玩家做过某条克制路线的关键一步，但最后落入温水、僵持或各过各的时，结算页在结局文字后面加上对应的一句。做过几步就加几句。','','后半句说的是最常见的原因。如果玩家实际差的不是这个原因，后半句换成第 17 节里对应的提示语。','','| 玩家做过的事 | 前半句 | 后半句（差的是括号里的原因时） |','|---|---|---|']
for k,n,w in [('road_signature','封存了自我改进、自我复制、监管俘获','信任不够'),('road_humane','研发了“分寸”','信任不够'),('road_labor','封存了自我改进和通用智能，并且机器承担了大量劳动','收益分得不够'),('road_mentor','七成以上的用户用陪练','用的人不够多')]: o.append(f"| {n} | {UI[k]} | {UI[k+'_why']}（{w}） |")
o+=['','## 20. 结算页复盘和统计的文案','','| 位置 | 文字 |','|---|---|']
for k,n in [('review','小标题'),('reviewing','推演中'),('reviewLine','一条转折点'),('reviewNote','结尾的说明'),('reviewNone','没有单独的转折点时'),('reviewFail','重放不一致时'),('crowd','小标题'),('crowdLine','占比'),('forkHead','岔开的地方'),('forkLine','其中一条')]: o.append(f"| {n} | {UI[k]} |")
open(os.path.join(R,'../docs/内容总表.md'),'w',encoding='utf-8').write('\n'.join(o)+'\n'); print(len(o))
