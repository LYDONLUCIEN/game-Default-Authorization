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
     'depInd':lambda:f'{inds}依赖形成×{m}','depAdd':lambda:f'{inds}依赖{sg(v)}','rp':lambda:f'研发点产出×{m}（{d}天）','rev':lambda:f'收入×{m}（{d}天）','cost':lambda:f'算力成本×{m}','aInd':lambda:f'{inds}使用率×{m}','sInd':lambda:f'{inds}份额×{m}','sAll':lambda:f'全部份额×{m}',
     'H':lambda:f'专业能力{sg(v)}','hidden':lambda:f'隐瞒件数{sg(v)}','int':lambda:f'智能{sg(v)}','spr':lambda:f'传播{sg(v)}','eva':lambda:f'逃逸{sg(v)}','copies':lambda:f'副本{sg(v)}','handback':lambda:'交还权限','defy':lambda:'违抗公司',
     'riskAdd':lambda:f'事故率{sg(v)}','rel':lambda:f'可靠性{sg(v)}','rivalAttr':lambda:f'对手吸引力×{m}','exposeRisk':lambda:f'被揭发概率×{v}','noFunding':lambda:f'{d}天内无法融资','confessAll':lambda:'公开全部隐瞒事项',
     'coachInd':lambda:f'{inds}改为陪练','coachLabor':lambda:'办公、制造、出行改为陪练','disaster':lambda:'按一次灾难级事故结算','treaty':lambda:'已封存≥2项：关停进度-10、信任+4；否则强监管地区增长×0.8','unsealGov':lambda:'解除“治理托管”封存','unsealOne':lambda:'解除一项封存'}
    return M[t]() if t in M else json.dumps(e,ensure_ascii=False)
effs=lambda o:'；'.join(eff(e) for e in o['effects']) or '无'
o=['# 《默认授权》内容总表','','本文件由 `zhixie/tools/gen_tables.py` 从 JSON 生成。要改内容请改 JSON：数值在 `zhixie/data/`，中文在 `zhixie/text/zh/`，英文在 `zhixie/text/en/`。','']
o+=['## 1. 行业（14 个）','','| 行业 | 分组 | 智能门槛 | 单用户收入 | 黏性 | 从业规模 | 审美要求 | 实体环境 | 关键行业 | 事故风险 | 公共收益 | 特性 |','|---|---|---|---|---|---|---|---|---|---|---|---|']
gz=Z('industry_groups')
for i in j('data/industries.json'): o.append(f"| {inz[i['id']]['name']} | {gz[i['group']]} | {i['gate']} | {i['arpu']} | {i['stick']} | {i['labor']} | {i['taste']} | {i['physical']} | {'是' if i['critical'] else ''} | {i['risk']} | {i['benefit']} | {inz[i['id']]['trait']} |")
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
        elif k=='rpMul': o.append(f'研发点产出×{v}')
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
o+=['',f'## 2. 科技树（{len(tech)} 项，{len(bz)} 个分支）','','二选一的节点研发其一后，另一项永久锁定。','']
for b in bz:
    o+=[f'### {bz[b]}','','| 层 | 名称 | 研发点 | 前置 | 二选一 | 研发记录 | 效果 | 对应的现实技术 |','|---|---|---|---|---|---|---|---|']
    for t in sorted(tech,key=lambda x:x['tier']):
        if t['branch']==b: o.append(f"| {t['tier']} | {tz[t['id']]['name']} | {t['cost']} | {'、'.join(tz[r]['name'] for r in t['requires'])} | {'、'.join(tz[r]['name'] for r in t.get('excludes',[]))} | {tz[t['id']]['desc']} | {teff(t['effects'])} | {tz[t['id']].get('real','')} |")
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
z=Z('events_main'); ev=j('data/events_main.json'); o+=['',f'## 5. 主线事件（{len(ev)} 个，按年份固定出现）','','| 年份 | 事件 | 附加条件 | 选项与效果 |','|---|---|---|---|']
for e in ev:
    ops='<br>'.join(f"**{z[e['id']]['options'].get(x['id'],x['id'])}**{'（需理解≥%s）'%x['needUnd'] if x.get('needUnd') else ''}：{effs(x)}" for x in e['options'])
    o.append(f"| {e['year']} | {z[e['id']]['title']} | {'；'.join(f'{gname(w[0])}{w[1]}{w[2]}' for w in e['when'])} | {ops} |")
n=Z('news'); s=Z('social'); o+=['',f'## 6. 新闻与社交媒体','',f'- 正式新闻 {len(n)} 条：`text/zh/news.json`，按局势标签随机出现在底部新闻条。',f'- 社交媒体帖子 {len(s)} 条：`text/zh/social.json`，口语化，出现在侧边信息流。','- 两者只做氛围，不改数值。标签（`data/news.json`、`data/social.json` 的 `tag`）决定什么局势下会出现，例如 `Uhigh` 是失业压力高，`K60` 是关停进度过 60。','','示例：','']
o+=[f'- 新闻：{n[k]}' for k in list(n)[:4]]+[f"- 帖子：@{s[k]['user']}：{s[k]['text']}" for k in list(s)[:4]]
tm=Z('terms'); td=j('data/terms.json'); o+=['','## 7. 协议的默认选项（6 项，每年可改一次）','','| 选项 | 类型 | 开局状态 | 说明 | 数值效果 | 出事故时 |','|---|---|---|---|---|---|']
for t in td: o.append(f"| {tm[t['id']]['name']} | {'有利于增长' if t['kind']=='growth' else '有利于用户'} | {'开' if t['default'] else '关'} | {tm[t['id']]['desc']} | {t['effects']} | {'警觉额外上升、信任下降（权重 %s）'%t['debt'] if t.get('debt') else '警觉回落、信任上升（权重 %s）'%t['credit']} |")
df=j('data/difficulty.json'); o+=['','## 8. 难度（只改三个参数，标准档为基准）','','| 档 | 关停表决门槛 | 对手智能每年增长 | 事故基础概率 |','|---|---|---|---|']
bb=j('data/balance.json')
for k,n in [('easy','轻松'),('normal','标准'),('hard','严苛')]: d={**{x:bb[x] for x in ['shutdownThreshold','rivalIntPerYear','inc0']},**df[k]}; o.append(f"| {n} | {d['shutdownThreshold']} | {d['rivalIntPerYear']} | {d['inc0']} |")
open(os.path.join(R,'../游戏设定/默认授权/内容总表.md'),'w',encoding='utf-8').write('\n'.join(o)+'\n'); print(len(o))
